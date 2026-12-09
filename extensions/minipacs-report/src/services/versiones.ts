import { DicomMetadataStore } from '@ohif/core';
import { esInformeTID2005, predecesoresDe } from '../dicom/leerTID2005';

// Versiones de un informe. Cada version nueva (editar o firmar) dice adentro a cual reemplaza
// (Predecessor Documents Sequence). Si la version vieja no se pudo anular en el PACS, igual se
// sabe cual es la vigente: la que ningun otro informe del estudio reemplaza.

// Todos nuestros informes del estudio que OHIF ya tiene cargados
export function informesDelEstudio(StudyInstanceUID: string) {
  const estudio = DicomMetadataStore.getStudy(StudyInstanceUID);
  return (estudio?.series ?? []).flatMap(s => s.instances ?? []).filter(esInformeTID2005);
}

// SOPInstanceUID reemplazado -> el informe que lo reemplaza
export function reemplazosDelEstudio(StudyInstanceUID: string): Map<string, any> {
  const reemplazos = new Map();
  for (const informe of informesDelEstudio(StudyInstanceUID)) {
    for (const uid of predecesoresDe(informe)) {
      reemplazos.set(uid, informe);
    }
  }
  return reemplazos;
}
