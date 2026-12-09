import React, { useState } from 'react';
import { Button } from '@ohif/ui-next';
import type { MotivoAnulacion } from '../services/ReportService';
import { LARGO_TITULO } from '../dicom/generarTID2005';

// Dialogos de confirmacion con la ventana de OHIF (uiDialogService): mismo estilo que el visor.
// Cada funcion devuelve una promesa con la respuesta; cerrar con la X, Esc o Cancelar = no.

function preguntar<T>(
  servicesManager,
  id: string,
  title: string,
  content,
  contentProps,
  siCierra: T
): Promise<T> {
  const { uiDialogService } = servicesManager.services;
  return new Promise<T>(resolve => {
    let respondido = false;
    const responder = (valor: T) => {
      if (!respondido) {
        respondido = true;
        uiDialogService.hide(id);
        resolve(valor);
      }
    };
    uiDialogService.show({
      id,
      title,
      content,
      contentProps: { ...contentProps, responder },
      shouldCloseOnEsc: true,
      onClose: () => responder(siCierra),
    });
  });
}

// "Anular": devuelve el motivo elegido, o null si no se confirma
export function confirmarAnulacion(
  servicesManager,
  fecha: string
): Promise<MotivoAnulacion | null> {
  return preguntar<MotivoAnulacion | null>(
    servicesManager,
    'minipacs-anular-informe',
    'Anular informe',
    ContenidoAnular,
    { fecha },
    null
  );
}

function ContenidoAnular({ fecha, responder }) {
  const [motivo, setMotivo] = useState<MotivoAnulacion>('calidad');
  return (
    <div className="text-foreground flex flex-col gap-3 text-base">
      <p>
        El informe del {fecha} deja de verse en el estudio. Queda registrado en el PACS (no se
        borra).
      </p>
      <fieldset className="flex flex-col gap-1">
        <legend className="text-muted-foreground mb-1 text-sm">Motivo</legend>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            checked={motivo === 'calidad'}
            onChange={() => setMotivo('calidad')}
          />
          Error en el informe
        </label>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            checked={motivo === 'seguridad'}
            onChange={() => setMotivo('seguridad')}
          />
          Paciente equivocado
        </label>
      </fieldset>
      <div className="mt-2 flex justify-end gap-2">
        <Button
          variant="secondary"
          onClick={() => responder(null)}
        >
          Cancelar
        </Button>
        <Button
          variant="destructive"
          onClick={() => responder(motivo)}
        >
          Anular
        </Button>
      </div>
    </div>
  );
}

// Al guardar (borrador o firmado): pide el titulo, que viene sugerido y el medico cambia si quiere.
// Al firmar, la misma ventana avisa que despues no se puede modificar. null = cancelo.
export function pedirTitulo(
  servicesManager,
  sugerido: string,
  firmar: boolean
): Promise<string | null> {
  return preguntar<string | null>(
    servicesManager,
    'minipacs-titulo-informe',
    firmar ? 'Firmar informe' : 'Guardar informe',
    ContenidoTitulo,
    { sugerido, firmar },
    null
  );
}

function ContenidoTitulo({ sugerido, firmar, responder }) {
  const [titulo, setTitulo] = useState(sugerido);
  const listo = titulo.trim().length > 0;
  return (
    <form
      className="text-foreground flex flex-col gap-3 text-base"
      onSubmit={e => {
        e.preventDefault();
        if (listo) {
          responder(titulo.trim());
        }
      }}
    >
      <label className="flex flex-col gap-1">
        <span className="text-muted-foreground text-sm">Título del informe</span>
        <input
          autoFocus
          value={titulo}
          maxLength={LARGO_TITULO}
          onChange={e => setTitulo(e.target.value)}
          className="border-input bg-background rounded border p-2 text-base"
        />
        <span className="text-muted-foreground self-end text-xs">
          {titulo.length} / {LARGO_TITULO}
        </span>
      </label>
      {firmar && <p>Una vez firmado, el informe no se puede editar ni anular.</p>}
      <div className="mt-2 flex justify-end gap-2">
        <Button
          type="button"
          variant="secondary"
          onClick={() => responder(null)}
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          variant="default"
          disabled={!listo}
        >
          {firmar ? 'Firmar' : 'Guardar'}
        </Button>
      </div>
    </form>
  );
}
