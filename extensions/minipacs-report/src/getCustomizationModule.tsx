import AcercaDeRecaPacs from './customizations/AcercaDeRecaPacs';

/**
 * Personalizaciones de MiniPACS sobre OHIF.
 *
 * Paquete 'global': CustomizationService.init lo guarda en la lista GLOBAL, que
 * getCustomization mira ANTES que la DEFAULT de OHIF. Pisa solo los nombres de aca;
 * el resto sigue saliendo de extensions/default/src/getCustomizationModule.tsx.
 */
export default function getCustomizationModule() {
  return [
    {
      name: 'global',
      value: {
        // Ventana "Acerca de" del menu de la barra (ViewerHeader.tsx)
        'ohif.aboutModal': AcercaDeRecaPacs,
      },
    },
  ];
}
