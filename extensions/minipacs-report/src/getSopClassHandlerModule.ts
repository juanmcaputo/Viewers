import { utils } from '@ohif/core';
import { esInformeTID2005 } from './dicom/leerTID2005';
import { reemplazosDelEstudio } from './services/versiones';

const BASIC_TEXT_SR = '1.2.840.10008.5.1.4.1.1.88.11';
const KEY_OBJECT_SELECTION = '1.2.840.10008.5.1.4.1.1.88.59';
const ID = '@minipacs/extension-report.sopClassHandlerModule.informe-tid2005';
const ID_RECHAZO = '@minipacs/extension-report.sopClassHandlerModule.nota-de-rechazo';

// Titulos de las notas de rechazo de IOCM (CID 7011): las deja dcm4chee al anular un objeto
const CODIGOS_RECHAZO = ['113001', '113037', '113038', '113039'];

const primero = x => (Array.isArray(x) ? x[0] : x);
function esNotaDeRechazo(instancia): boolean {
  const titulo = primero(instancia?.ConceptNameCodeSequence);
  return titulo?.CodingSchemeDesignator === 'DCM' && CODIGOS_RECHAZO.includes(titulo?.CodeValue);
}

// Manejador de nuestros informes. En el modo va PRIMERO (modesConfiguration):
// toma solo los Basic Text SR con plantilla TID 2005; cualquier otro SR sigue
// de largo al manejador de SR de OHIF.
// No muestra las versiones que otro informe del estudio reemplaza (si su anulacion fallo).
// OHIF arma la lista serie por serie: si la vieja llega antes que la nueva, igual entra; en ese
// caso el visor la marca REEMPLAZADO.
export default function getSopClassHandlerModule() {
  return [
    {
      name: 'informe-tid2005',
      sopClassUids: [BASIC_TEXT_SR],
      getDisplaySetsFromSeries: instances => {
        const reemplazos = instances.length
          ? reemplazosDelEstudio(instances[0].StudyInstanceUID)
          : new Map();
        return instances
          .filter(esInformeTID2005)
          .filter(instance => !reemplazos.has(instance.SOPInstanceUID))
          .map(instance => ({
            displaySetInstanceUID: utils.guid(),
            SOPClassHandlerId: ID,
            SOPClassUID: instance.SOPClassUID,
            SOPInstanceUID: instance.SOPInstanceUID,
            SeriesInstanceUID: instance.SeriesInstanceUID,
            StudyInstanceUID: instance.StudyInstanceUID,
            Modality: 'SR',
            // En la lista: plumin = firmado, hoja con lapiz = borrador (en el PACS el titulo no cambia)
            SeriesDescription: `${instance.VerificationFlag === 'VERIFIED' ? '✒️' : '📝'} ${
              instance.SeriesDescription || 'Informe'
            }`,
            SeriesNumber: instance.SeriesNumber,
            SeriesDate: instance.SeriesDate,
            label: instance.SeriesDescription || 'Informe',
            instance,
            instances: [instance],
            numImageFrames: 0,
            numInstances: 1,
            isDerivedDisplaySet: true,
            isLoaded: true,
            thumbnailSrc: null,
            sopClassUids: [BASIC_TEXT_SR],
          }));
      },
    },
    {
      // Notas de rechazo (KO): cada "Anular" deja una en el estudio. Se toman aca para que OHIF no
      // las muestre como "KO" con aviso; la entrada existe pero no se ve en la lista de series.
      // Los KO que no son notas de rechazo siguen de largo a los manejadores de OHIF.
      name: 'nota-de-rechazo',
      sopClassUids: [KEY_OBJECT_SELECTION],
      getDisplaySetsFromSeries: instances =>
        instances.filter(esNotaDeRechazo).map(instance => ({
          displaySetInstanceUID: utils.guid(),
          SOPClassHandlerId: ID_RECHAZO,
          SOPClassUID: instance.SOPClassUID,
          SOPInstanceUID: instance.SOPInstanceUID,
          SeriesInstanceUID: instance.SeriesInstanceUID,
          StudyInstanceUID: instance.StudyInstanceUID,
          Modality: 'KO',
          SeriesDescription: 'Nota de rechazo',
          instance,
          instances: [instance],
          numImageFrames: 0,
          numInstances: 1,
          isDerivedDisplaySet: true,
          isLoaded: true,
          excludeFromThumbnailBrowser: true,
          // Que OHIF no la elija para mostrarla al abrir el estudio (HangingProtocolService descarta
          // las "unsupported"); sin esto, si su serie llegaba primero: "Viewport Not Supported Yet"
          unsupported: true,
          sopClassUids: [KEY_OBJECT_SELECTION],
        })),
    },
  ];
}
