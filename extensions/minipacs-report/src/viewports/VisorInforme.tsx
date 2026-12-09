import React, { useEffect, useState } from 'react';
import { Button } from '@ohif/ui-next';
import { leerTID2005, InformeLeido } from '../dicom/leerTID2005';
import { reemplazosDelEstudio } from '../services/versiones';
import { confirmarAnulacion, pedirTitulo } from '../dialogs/confirmaciones';

// Visor de nuestros informes (TID 2005), en castellano.
// Borrador: Editar, Firmar y Anular. Firmado: no se toca. Reemplazado por otra version: aviso.
export default function VisorInforme({ displaySets, extensionManager, servicesManager }) {
  const instancia = displaySets[0]?.instance;
  const reportService = servicesManager.services.minipacsReportService;
  const [informe, setInforme] = useState<InformeLeido>(() => leerTID2005(instancia));
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  // OHIF REUTILIZA este visor al abrir otro informe en el mismo recuadro: solo
  // cambia displaySets. Por eso se vuelve a leer cada vez que cambia la
  // instancia (si no, queda el texto del primer informe abierto).
  // Ademas, si el PACS mando algun texto aparte (texto largo, BulkDataURI), lo
  // trae y lo decodifica como UTF-8.
  useEffect(() => {
    const leido = leerTID2005(instancia);
    setInforme(leido);
    setMensaje(null);

    const pendientes = leido.secciones.filter(s => s.bulkDataURI);
    if (!pendientes.length) {
      return;
    }
    // Si se cambia de informe mientras se trae el texto, se descarta
    let vigente = true;
    const [dataSource] = extensionManager.getActiveDataSource();
    Promise.all(
      leido.secciones.map(async s => {
        if (!s.bulkDataURI) {
          return s;
        }
        try {
          const datos = await dataSource.retrieve.bulkDataURI({
            BulkDataURI: s.bulkDataURI,
            StudyInstanceUID: instancia.StudyInstanceUID,
            SeriesInstanceUID: instancia.SeriesInstanceUID,
            SOPInstanceUID: instancia.SOPInstanceUID,
          });
          return { ...s, texto: new TextDecoder('utf-8').decode(datos), bulkDataURI: undefined };
        } catch {
          return {
            ...s,
            texto: '(no se pudo cargar el texto del informe)',
            bulkDataURI: undefined,
          };
        }
      })
    ).then(secciones => {
      if (vigente) {
        setInforme({ ...leido, secciones });
      }
    });
    return () => {
      vigente = false;
    };
  }, [instancia]);

  const estudio = [...informe.modalidades, ...informe.regiones].join(' · ') || '-';

  // Si otro informe del estudio dice reemplazar a este (la anulacion de esta version fallo)
  const reemplazo = instancia
    ? reemplazosDelEstudio(instancia.StudyInstanceUID).get(instancia.SOPInstanceUID)
    : null;
  const fechaReemplazo = reemplazo ? leerTID2005(reemplazo).fecha : '';

  const textoCompleto = informe.secciones.map(s => s.texto).join('\n\n');
  const cargando = informe.secciones.some(s => s.bulkDataURI);
  const modificable = !informe.firmado && !reemplazo;

  // Ejecuta una accion del informe mostrando el resultado abajo de los botones
  const accion = async (hacer: () => Promise<unknown>, ok?: string) => {
    setOcupado(true);
    setMensaje(null);
    try {
      await hacer();
      if (ok) {
        setMensaje({ tipo: 'ok', texto: ok });
      }
    } catch (error) {
      setMensaje({ tipo: 'error', texto: error?.message || 'No se pudo completar la acción.' });
    } finally {
      setOcupado(false);
    }
  };

  const editar = () =>
    accion(() => reportService.empezarEdicion(instancia, textoCompleto, informe.fecha));

  const firmar = async () => {
    const titulo = await pedirTitulo(
      servicesManager,
      await reportService.tituloSugerido(true),
      true
    );
    if (titulo !== null) {
      await accion(
        () => reportService.firmarInforme(instancia, textoCompleto, titulo),
        'Informe firmado.'
      );
    }
  };

  const anular = async () => {
    const motivo = await confirmarAnulacion(servicesManager, informe.fecha);
    if (motivo) {
      await accion(() => reportService.anularInforme(instancia, motivo), 'Informe anulado.');
    }
  };

  return (
    <div className="h-full w-full overflow-auto p-6 text-white">
      <div className="border-input flex items-baseline justify-between border-b pb-2">
        <h2 className="text-xl">{instancia?.SeriesDescription || 'Informe Especialista'}</h2>
        <span className="text-muted-foreground text-sm">
          {informe.preliminar ? 'PRELIMINAR' : 'FINAL'} ·{' '}
          {informe.firmado ? 'firmado' : 'sin firmar'}
        </span>
      </div>

      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Paciente</dt>
        <dd>
          {informe.paciente}
          {informe.pacienteID ? ` (${informe.pacienteID})` : ''}
        </dd>
        <dt className="text-muted-foreground">Fecha</dt>
        <dd>{informe.fecha}</dd>
        <dt className="text-muted-foreground">Médico</dt>
        <dd>{informe.autor}</dd>
        <dt className="text-muted-foreground">Estudio</dt>
        <dd>{estudio}</dd>
      </dl>

      <h3 className="mt-6 text-lg">Informe</h3>
      {informe.secciones.map((s, i) => (
        <div
          key={i}
          className="mt-2"
        >
          {/* con una sola seccion no se repite el titulo; con varias, si */}
          {informe.secciones.length > 1 && <h4 className="font-bold">{s.titulo}</h4>}
          <p className="whitespace-pre-wrap">{s.bulkDataURI ? 'Cargando...' : s.texto}</p>
        </div>
      ))}

      {reemplazo && (
        <p className="mt-6 rounded border border-yellow-500 p-2 text-sm text-yellow-500">
          REEMPLAZADO por la versión del {fechaReemplazo}. Esta versión no se pudo anular en el
          PACS: la vigente es la nueva.
        </p>
      )}
      {informe.firmado && !reemplazo && (
        <p className="text-muted-foreground mt-6 text-sm">
          Informe firmado: no se puede editar ni anular.
        </p>
      )}
      {modificable && (
        <div className="mt-6 flex gap-2">
          <Button
            variant="secondary"
            onClick={editar}
            disabled={ocupado || cargando}
          >
            Editar
          </Button>
          <Button
            variant="default"
            onClick={firmar}
            disabled={ocupado || cargando}
          >
            Firmar
          </Button>
          <Button
            variant="destructive"
            onClick={anular}
            disabled={ocupado}
          >
            Anular
          </Button>
        </div>
      )}
      {mensaje && (
        <p className={`mt-2 text-sm ${mensaje.tipo === 'ok' ? 'text-green-500' : 'text-red-500'}`}>
          {mensaje.texto}
        </p>
      )}
    </div>
  );
}
