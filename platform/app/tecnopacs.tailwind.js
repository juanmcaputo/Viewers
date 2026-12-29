/**
 * Paleta violeta TecnoPACS (colores fijos de las pantallas viejas de OHIF).
 *
 * Se carga como ULTIMO preset en platform/app/tailwind.config.js, despues de
 * ../ui/tailwind.config.js y ../ui-next/tailwind.config.js.
 *
 * Va en theme.extend.colors (no en theme.colors): Tailwind MEZCLA estos valores
 * con los de OHIF y solo pisa los nombres que aparecen aca. Lo que no se nombra
 * (grises, rojos, verdes, blanco, etc.) queda como en OHIF.
 *
 * Para volver a un color original: borrar su linea. Para volver todo al azul:
 * sacar el require de este archivo en platform/app/tailwind.config.js.
 *
 * Las pantallas nuevas (ui-next) usan variables CSS: esas estan en
 * src/tecnopacs-violeta.css.
 *
 * Documentacion: Documentacion/Mejoras-cambios-OHIF/Paleta-violeta/PALETA_VIOLETA.md
 */
module.exports = {
  // OBLIGATORIO: un preset sin "presets" vuelve a cargar la configuracion de fabrica de
  // Tailwind, que le gana a la de OHIF en espacios, alturas de linea, letras, etc.
  // (se enciman los carteles del visor, por ejemplo "W: L:"). Ver getAllConfigs de tailwindcss.
  presets: [],
  theme: {
    extend: {
      colors: {
        aqua: {
          pale: '#c3a3dc', // era #7bb2ce
        },
        primary: {
          light: '#c58cf0', // era #5acce6
          main: '#6a2c9e', // era #0944b3
          dark: '#1a0a26', // era #090c29
          active: '#a35ee0', // era #348cfd
        },
        inputfield: {
          main: '#5a3a8f', // era #3a3f99
          disabled: '#3d1a5e', // era #2b166b
          focus: '#c58cf0', // era #5acce6
        },
        secondary: {
          light: '#5a3a8f', // era #3a3f99
          main: '#3d1a5e', // era #2b166b
          dark: '#2a0f3a', // era #041c4a
        },
        indigo: {
          dark: '#1e0b30', // era #0b1a42
        },
        common: {
          active: '#4a2470', // era #2c3074
        },
        bkg: {
          low: '#0d0512', // era #050615
          med: '#1a0a26', // era #090C29
          full: '#2a0f3a', // era #041C4A
        },
        info: {
          secondary: '#c3a3dc', // era #7BB2CE
        },
        actions: {
          primary: '#a35ee0', // era #348CFD
          highlight: '#c58cf0', // era #5ACCE6
          hover: 'rgba(163, 94, 224, 0.2)', // era rgba(52, 140, 253, 0.2)
        },
        customblue: {
          10: '#1c0b2e', // era #0A163F
          20: '#25103d', // era #0B1F54
          30: '#30144f', // era #09286e
          40: '#3a185e', // era #0E307F
          50: '#461c70', // era #0F3A94
          80: '#7a35b8', // era #1454D4
          100: '#f0dcff', // era #c4fdff
          200: '#d08cff', // era #38daff
          300: '#2e1a45', // era #1D204D
          400: '#b09cc4', // era #90A0C1
        },
        customgray: {
          100: '#2e2238', // era #262943
        },
      },
    },
  },
};
