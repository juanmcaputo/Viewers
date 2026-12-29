import React from 'react';
import { AboutModal } from '@ohif/ui-next';
import detect from 'browser-detect';

/**
 * Ventana "Acerca de" de RecaPACS. Reemplaza a la de OHIF
 * (extensions/default/src/customizations/aboutModalCustomization.tsx), en la que se basa.
 *
 * Usa las mismas piezas visuales de OHIF (AboutModal de @ohif/ui-next), asi queda con
 * el mismo estilo y la paleta violeta.
 *
 * Licencia: OHIF es MIT. Su aviso de copyright viaja en el archivo LICENSE del fork;
 * aca ademas se aclara "Basado en OHIF Viewer".
 *
 * TEXTOS PROVISORIOS: nombre, version y contacto a definir.
 */

// Version de RecaPACS que se muestra (provisoria)
const VERSION_RECAPACS = '1.0';

function AcercaDeRecaPacs() {
  const { os, version, name } = detect();
  const navegador = `${name[0].toUpperCase()}${name.substr(1)} ${version}`;
  // Version de OHIF sobre la que esta armado (la pone el build: 3.12.17)
  const versionOhif = (process.env.VERSION_NUMBER || '').split('-')[0];

  return (
    <AboutModal className="w-[400px]">
      <img
        src="/assets/minipacs/RecaPacs-logo-header.png"
        alt="RecaPACS"
        className="mx-auto mb-3 h-[40px] w-auto"
      />
      <AboutModal.ProductName>RecaPACS</AboutModal.ProductName>
      <AboutModal.ProductVersion>{VERSION_RECAPACS}</AboutModal.ProductVersion>

      <AboutModal.Body>
        <AboutModal.DetailItem
          label="Navegador y sistema"
          value={`${navegador}, ${os}`}
        />
        <AboutModal.DetailItem
          label="Basado en"
          value={`OHIF Viewer ${versionOhif}`}
        />
        <div className="text-muted-foreground text-center text-[12px]">
          (c) Open Health Imaging Foundation, licencia MIT
        </div>
      </AboutModal.Body>
    </AboutModal>
  );
}

// Lo que usa el menu de la barra (ViewerHeader.tsx): texto de la opcion y titulo de la ventana
AcercaDeRecaPacs.menuTitle = 'Acerca de RecaPACS';
AcercaDeRecaPacs.title = 'Acerca de RecaPACS';

export default AcercaDeRecaPacs;
