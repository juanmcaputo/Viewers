import dcmjs from 'dcmjs';
import { DicomMetadataStore } from '@ohif/core';
import { generarTID2005, InformeAnterior } from '../dicom/generarTID2005';
import { generarPdfEncapsulado } from '../dicom/generarPdfEncapsulado';
import { estudioActivo, datosDelEstudio } from './datosDelEstudio';

const { naturalizeDataset, denaturalizeDataset } = dcmjs.data.DicomMetaDictionary;

const ID_PANEL = '@minipacs/extension-report.panelModule.report';

// Motivos de anulacion: codigos DICOM de las notas de rechazo (IOCM, CID 7011)
const MOTIVOS = {
  calidad: '113001^DCM', // Rejected for Quality Reasons: error en el informe
  seguridad: '113037^DCM', // Rejected for Patient Safety Reasons: paciente equivocado
} as const;
export type MotivoAnulacion = keyof typeof MOTIVOS;

// Si falla la anulacion de la version vieja (al editar o firmar) se reintenta antes de avisar
const REINTENTOS = 3;
const ESPERA_MS = 2000;
const esperar = (ms: number) => new Promise(r => setTimeout(r, ms));

// Lo que el panel necesita saber: si se esta editando un informe y si quedo una anulacion sin hacer
export interface EstadoInformes {
  edicion: { instancia; texto: string; fecha: string } | null;
  anulacionPendiente: { instancia; motivo: MotivoAnulacion } | null;
  // Sube cada vez que se anula o firma desde el visor: el panel vuelve a su estado original
  reinicio: number;
}

const esFirmado = instancia => instancia?.VerificationFlag === 'VERIFIED';

// Lo minimo del informe viejo que va en Predecessor Documents Sequence
const anterior = (inst): InformeAnterior => ({
  StudyInstanceUID: inst.StudyInstanceUID,
  SeriesInstanceUID: inst.SeriesInstanceUID,
  SOPInstanceUID: inst.SOPInstanceUID,
  SOPClassUID: inst.SOPClassUID,
});

// "APELLIDO^Nombre" en el formato que venga (texto, { Alphabetic } o lista), para comparar
function nombreDICOM(valor): string {
  const v = Array.isArray(valor) ? valor[0] : valor;
  const texto = typeof v === 'string' ? v : v?.Alphabetic;
  return String(texto ?? '')
    .trim()
    .toUpperCase();
}

export class ReportService {
  // Registrado como servicio de OHIF (index.ts, preRegistration): el panel y el visor de
  // informes usan la MISMA instancia (servicesManager.services.minipacsReportService).
  static REGISTRATION = {
    name: 'minipacsReportService',
    altName: 'MinipacsReportService',
    create: ({ servicesManager, extensionManager }) =>
      new ReportService(servicesManager, extensionManager),
  };

  private estado: EstadoInformes = { edicion: null, anulacionPendiente: null, reinicio: 0 };
  private oyentes = new Set<(e: EstadoInformes) => void>();

  constructor(
    private servicesManager,
    private extensionManager
  ) {}

  // --- Aviso al panel ---

  suscribir(oyente: (e: EstadoInformes) => void): () => void {
    this.oyentes.add(oyente);
    oyente(this.estado);
    return () => this.oyentes.delete(oyente);
  }

  private cambiar(parcial: Partial<EstadoInformes>) {
    this.estado = { ...this.estado, ...parcial };
    this.oyentes.forEach(o => o(this.estado));
  }

  // --- Guardar ---

  // Guarda lo escrito en el panel: borrador o firmado. Si se esta editando un informe, la version
  // nueva dice a cual reemplaza y, recien guardada, se anula la vieja.
  async guardarInforme(texto: string, { firmar = false, titulo = '' } = {}): Promise<string> {
    const viejo = this.estado.edicion?.instancia;
    const uid = await this.guardarVersion(
      texto,
      estudioActivo(this.servicesManager),
      firmar,
      titulo,
      viejo
    );
    this.cambiar({ edicion: null });
    if (viejo) {
      await this.anularVersionVieja(viejo);
    }
    return uid;
  }

  // Firmar un borrador desde el visor: version FIRMADA con el mismo texto que reemplaza al borrador,
  // y despues se anula el borrador. Un informe firmado no se edita ni se anula.
  async firmarInforme(borrador, texto: string, titulo = ''): Promise<string> {
    await this.asegurarModificable(borrador);
    const uid = await this.guardarVersion(texto, borrador.StudyInstanceUID, true, titulo, borrador);
    if (this.estado.edicion?.instancia?.SOPInstanceUID === borrador.SOPInstanceUID) {
      this.cambiar({ edicion: null });
    }
    await this.anularVersionVieja(borrador);
    this.reiniciarPanel();
    return uid;
  }

  private async guardarVersion(
    texto: string,
    StudyInstanceUID: string,
    firmado: boolean,
    titulo: string,
    viejo?
  ) {
    const dataset = generarTID2005({
      texto,
      estudio: datosDelEstudio(StudyInstanceUID),
      medicoAutor: await this.medicoAutor(),
      firmado,
      titulo,
      predecesor: viejo ? anterior(viejo) : undefined,
    });
    await this.enviarYRefrescar(dataset, StudyInstanceUID);
    await this.mostrarInforme(dataset.SOPInstanceUID);
    return dataset.SOPInstanceUID;
  }

  // El informe recien guardado (borrador o firmado) se abre en el recuadro activo, en la ventana de
  // ver el informe. OHIF arma su display set unos instantes despues de recibir la instancia: se espera.
  private async mostrarInforme(sop: string) {
    const { displaySetService, viewportGridService } = this.servicesManager.services;
    for (let intento = 0; intento < 20; intento++) {
      const ds = displaySetService
        .getActiveDisplaySets()
        .find(d => (d.instance?.SOPInstanceUID ?? d.SOPInstanceUID) === sop);
      if (ds) {
        viewportGridService.setDisplaySetsForViewport({
          viewportId: viewportGridService.getActiveViewportId(),
          displaySetInstanceUIDs: [ds.displaySetInstanceUID],
        });
        return;
      }
      await esperar(100);
    }
  }

  // Titulo que se sugiere al guardar: "Firmado · 04/12 11:30 · Gomez" (el medico lo cambia si quiere)
  async tituloSugerido(firmar: boolean): Promise<string> {
    const d = new Date();
    const dos = (n: number) => String(n).padStart(2, '0');
    const fecha = `${dos(d.getDate())}/${dos(d.getMonth() + 1)} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
    let apellido = '';
    try {
      apellido = (await this.medicoAutor()).split('^')[0].trim();
    } catch {
      // sin medico identificado: el error sale al guardar
    }
    return [firmar ? 'Firmado' : 'Borrador', fecha, apellido].filter(Boolean).join(' · ');
  }

  // Adjuntar PDF: lo guarda como DICOM Encapsulated PDF en el estudio abierto
  async adjuntarPdf(archivo: File, titulo?: string): Promise<string> {
    const StudyInstanceUID = estudioActivo(this.servicesManager);
    const dataset = await generarPdfEncapsulado(archivo, datosDelEstudio(StudyInstanceUID), titulo);
    await this.enviarYRefrescar(dataset, StudyInstanceUID);
    return dataset.SOPInstanceUID;
  }

  // --- Editar ---

  // Boton "Editar" del visor: abre el panel con el texto cargado. Al guardar se reemplaza el borrador.
  async empezarEdicion(instancia, texto: string, fecha: string) {
    await this.asegurarModificable(instancia);
    this.cambiar({ edicion: { instancia, texto, fecha } });
    this.servicesManager.services.panelService.activatePanel(ID_PANEL, true);
  }

  cancelarEdicion() {
    this.cambiar({ edicion: null });
  }

  // --- Anular ---

  // Boton "Anular" del visor (solo borradores): el informe deja de verse; en el PACS queda rechazado.
  async anularInforme(instancia, motivo: MotivoAnulacion = 'calidad') {
    await this.asegurarModificable(instancia);
    await this.rechazar(instancia, motivo);
    this.reiniciarPanel();
  }

  // Anular o firmar desde el visor: el panel de la derecha vuelve a su estado original
  // (cuadro vacio, sin carteles de edicion ni mensajes)
  private reiniciarPanel() {
    this.cambiar({ edicion: null, reinicio: this.estado.reinicio + 1 });
  }

  // La version nueva ya esta guardada: si la vieja no se puede anular, se reintenta y, si sigue
  // fallando, queda pendiente (el panel ofrece reintentar y el visor la marca REEMPLAZADO).
  private async anularVersionVieja(viejo) {
    for (let intento = 1; ; intento++) {
      try {
        await this.rechazar(viejo, 'calidad');
        return;
      } catch (error) {
        if (intento >= REINTENTOS) {
          this.cambiar({ anulacionPendiente: { instancia: viejo, motivo: 'calidad' } });
          const aviso = new Error(
            `Se guardó la versión nueva, pero no se pudo anular la anterior (${error.message}). ` +
              'Quedan las dos en el estudio: la anterior se muestra como REEMPLAZADA.'
          );
          (aviso as Error & { versionGuardada?: boolean }).versionGuardada = true;
          throw aviso;
        }
        await esperar(ESPERA_MS);
      }
    }
  }

  async reintentarAnulacion() {
    const pendiente = this.estado.anulacionPendiente;
    if (!pendiente) {
      return;
    }
    await this.rechazar(pendiente.instancia, pendiente.motivo);
    this.cambiar({ anulacionPendiente: null });
  }

  // Rechazo IOCM de dcm4chee: oculta el informe sin borrarlo (queda la traza y se puede recuperar).
  // POST {qidoRoot}/studies/{estudio}/series/{serie}/instances/{informe}/reject/{codigo}
  private async rechazar(inst, motivo: MotivoAnulacion) {
    const [dataSource] = this.extensionManager.getActiveDataSource();
    const raiz = dataSource.getConfig().qidoRoot;
    const url =
      `${raiz}/studies/${inst.StudyInstanceUID}/series/${inst.SeriesInstanceUID}` +
      `/instances/${inst.SOPInstanceUID}/reject/${encodeURIComponent(MOTIVOS[motivo])}`;
    const auth = this.servicesManager.services.userAuthenticationService.getAuthorizationHeader();
    const respuesta = await fetch(url, { method: 'POST', headers: { ...(auth ?? {}) } });

    // 404: ya no esta (lo anulo otro o un intento anterior): el objetivo esta cumplido
    if (!respuesta.ok && respuesta.status !== 404) {
      if (respuesta.status === 403 && !auth?.Authorization) {
        throw new Error(
          'desde el acceso por el portal (pase) todavía no se pueden anular informes'
        );
      }
      throw new Error(`el PACS respondió ${respuesta.status}`);
    }
    this.quitarDeOhif(inst);
  }

  // Que OHIF lo saque de la lista de series sin recargar. El recuadro que lo mostraba vuelve a las
  // imagenes del estudio (como al abrirlo): si quedara apuntando a un informe que ya no existe, el
  // panel no sabria cual es el estudio abierto ("No hay un estudio abierto en el visor").
  private quitarDeOhif(inst) {
    const { displaySetService, viewportGridService } = this.servicesManager.services;
    const sopDe = ds => ds.instance?.SOPInstanceUID ?? ds.SOPInstanceUID;
    const quitar = displaySetService
      .getActiveDisplaySets()
      .filter(ds => sopDe(ds) === inst.SOPInstanceUID)
      .map(ds => ds.displaySetInstanceUID);

    const recuadros = [...viewportGridService.getState().viewports.entries()]
      .filter(([, v]) => v.displaySetInstanceUIDs?.some(uid => quitar.includes(uid)))
      .map(([viewportId]) => viewportId);

    quitar.forEach(uid => displaySetService.deleteDisplaySet(uid));
    const [dataSource] = this.extensionManager.getActiveDataSource();
    dataSource.deleteStudyMetadataPromise(inst.StudyInstanceUID);

    if (recuadros.length) {
      const activos = displaySetService.getActiveDisplaySets();
      const sucesor = activos.find(
        ds =>
          ds.StudyInstanceUID === inst.StudyInstanceUID &&
          !ds.unsupported &&
          !ds.excludeFromThumbnailBrowser &&
          !['SR', 'KO', 'PR', 'DOC'].includes(ds.Modality)
      );
      recuadros.forEach(viewportId =>
        viewportGridService.setDisplaySetsForViewport({
          viewportId,
          displaySetInstanceUIDs: sucesor ? [sucesor.displaySetInstanceUID] : [],
        })
      );
    }
  }

  // --- Controles ---

  // Solo se modifica un BORRADOR, y solo lo modifica el medico que lo hizo
  private async asegurarModificable(inst) {
    if (esFirmado(inst)) {
      throw new Error('Un informe firmado no se puede editar ni anular');
    }
    const autor = nombreDICOM(
      inst.AuthorObserverSequence?.[0]?.PersonName ?? inst.AuthorObserverSequence?.PersonName
    );
    if (autor && autor !== nombreDICOM(await this.medicoAutor())) {
      throw new Error('Solo el médico que hizo el informe puede modificarlo');
    }
  }

  // Envia el dataset al PACS y actualiza el estudio en OHIF
  private async enviarYRefrescar(dataset, StudyInstanceUID: string): Promise<void> {
    const [dataSource] = this.extensionManager.getActiveDataSource();
    await dataSource.store.dicom(dataset); // STOW-RS a dcm4chee

    // Que OHIF se entere sin recargar (igual que storeMeasurements de OHIF).
    // OHIF espera el formato que produce dcmjs al leer del PACS (secuencias con
    // atajos, ej. seq.CodeMeaning): sin esto los nombres de los items salen vacios.
    dataSource.deleteStudyMetadataPromise(StudyInstanceUID);
    const { _meta, ...sinMeta } = dataset;
    DicomMetadataStore.addInstances([naturalizeDataset(denaturalizeDataset(sinMeta))], true);
  }

  // El medico: el usuario logueado en Keycloak (lo guarda OHIF al iniciar sesion) o, si entro desde el
  // portal por el servicio de pase (sin Keycloak), el nombre que da GET /pase/yo (SERVICIO_PASE.md, seccion 3)
  private async medicoAutor(): Promise<string> {
    const perfil = this.servicesManager.services.userAuthenticationService.getUser()?.profile;
    if (perfil?.family_name) {
      return `${perfil.family_name}^${perfil.given_name ?? ''}`;
    }
    const nombre = perfil?.name ?? perfil?.preferred_username;
    if (nombre) {
      return nombre;
    }
    const respuesta = await fetch('/pase/yo', { credentials: 'same-origin' });
    if (respuesta.ok) {
      const { nombre: dado, apellido } = await respuesta.json();
      if (apellido) {
        return `${apellido}^${dado ?? ''}`;
      }
    }
    throw new Error('No se pudo identificar al médico: volvé a iniciar sesión');
  }
}
