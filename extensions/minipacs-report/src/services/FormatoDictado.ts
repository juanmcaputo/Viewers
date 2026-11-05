// Procesa el texto que entrega cualquier motor de voz:
//   - aplicarComandos: palabras de comando -> signos y saltos, sin mayusculas
//   - darFormato: comandos y mayusculas dentro de la frase
//   - partirEnSalto y quitarAdelantado: lo cerrado por un salto entra al cuadro sin esperar
//     a que el motor confirme la frase
//   - unirAlTexto: pega al informe; decide la primera letra segun como termino lo anterior
// "literal" antes de un comando escribe la palabra tal cual. Un salto de linea cierra la
// frase anterior, pero no agrega punto: el punto lo dicta el medico.

// Lo que muestra la ayuda del panel: [titulo, [lo que se dice, lo que escribe]]
export const AYUDA_COMANDOS: [string, [string, string][]][] = [
  ['Dentro de una frase se reconocen:', [['punto', '.'], ['coma', ','], ['guion', '-']]],
  ['Aislados, luego de una pausa, diga:', [['signo punto', '.'], ['signo coma', ','], ['signo guion', '-']]],
  [
    'Otros comandos',
    [
      ['dos puntos', ':'],
      ['punto y coma', ';'],
      ['guion bajo', '_'],
      ['signo de exclamación', '!'],
      ['signo de interrogación', '?'],
      ['nueva línea', 'salto'],
      ['nuevo párrafo', 'línea en blanco'],
      ['punto y aparte', '. y salto'],
    ],
  ],
];

const sinAcentos = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '');

// Que escribe cada comando
const COMANDOS: Record<string, string> = {
  'punto y aparte': '.\n',
  'punto y coma': ';',
  'dos puntos': ':',
  'guion bajo': '_',
  guion: '-',
  'signo punto': '.', // Chrome no entrega "punto", "coma" ni "guion" solos, despues de una pausa
  'signo coma': ',',
  'signo guion': '-',
  punto: '.',
  coma: ',',
  'signo de exclamación': '!',
  'signo de interrogación': '?',
  'nueva línea': '\n',
  'nuevo párrafo': '\n\n',
};

// La misma tabla para buscar lo dictado, con o sin acentos
const SIGNOS = Object.fromEntries(Object.entries(COMANDOS).map(([palabra, signo]) => [sinAcentos(palabra), signo]));

// Excepciones: "punto de fuga" y "en coma" no son comandos
const PATRON =
  /(?<!\p{L})(literal\s+)?(signo gui[oó]n|gui[oó]n bajo|gui[oó]n|signo punto|signo coma|punto y aparte|punto y coma|dos puntos|punto(?!\s+de(?!\p{L}))|(?<!(?<!\p{L})en\s)coma|signo de exclamaci[oó]n|signo de interrogaci[oó]n|nueva l[ií]nea|nuevo p[aá]rrafo)(?!\p{L})/giu;

export function aplicarComandos(texto: string): string {
  return texto
    .replace(PATRON, (_todo, literal, palabra) =>
      literal ? palabra : SIGNOS[sinAcentos(palabra).toLowerCase()]
    )
    .replace(/[ \t]+([.,;:!?])/g, '$1') // sin espacio antes del signo
    .replace(/[ \t]*([-_])[ \t]*/g, '$1') // guiones pegados: L4-L5
    .replace(/[ \t]*\n[ \t]*/g, '\n') // sin espacios alrededor del salto
    .replace(/^[ \t]+|[ \t]+$/g, ''); // solo espacios: los saltos de los extremos se conservan
}

// Mayuscula despues de . ! ? o salto, y al principio si la frase abre una oracion
function ponerMayusculas(frase: string, empiezaOracion: boolean): string {
  const subir = (_todo: string, antes: string, letra: string) => antes + letra.toUpperCase();
  const interior = frase.replace(/([.!?\n]\s*)(\p{Ll})/gu, subir);
  return empiezaOracion ? interior.replace(/^(\s*)(\p{Ll})/u, subir) : interior;
}

// Texto de cualquier motor. La primera letra la decide unirAlTexto.
export function darFormato(texto: string): string {
  return ponerMayusculas(aplicarComandos(texto), false);
}

// Separa lo cerrado por un salto de linea de lo que se sigue dictando
export function partirEnSalto(texto: string): { cerrado: string; abierto: string } {
  const corte = texto.lastIndexOf('\n') + 1;
  return { cerrado: texto.slice(0, corte), abierto: texto.slice(corte) };
}

// Saca del texto final lo que ya entro al cuadro. Si el motor corrigio esa parte, se
// corta por la misma cantidad de saltos. Si ya no estan, se devuelve todo: mejor
// repetir que perder lo dictado.
export function quitarAdelantado(final: string, adelantado: string): string {
  if (!adelantado || final.startsWith(adelantado)) {
    return final.slice(adelantado.length);
  }
  let corte = 0;
  for (let i = adelantado.split('\n').length - 1; i > 0; i--) {
    const salto = final.indexOf('\n', corte);
    if (salto < 0) {
      return corte ? final.slice(corte) : final;
    }
    corte = salto + 1;
  }
  return final.slice(corte);
}

// Pega la frase al informe. Lo que ya estaba no se toca.
export function unirAlTexto(anterior: string, frase: string): string {
  if (!frase) {
    return anterior;
  }
  const empiezaOracion = !anterior.trim() || /[.!?\n]\s*$/.test(anterior);
  const separador = !anterior || /[\n_-]$/.test(anterior) || /^[.,;:!?\n_-]/.test(frase) ? '' : ' ';
  return anterior + separador + ponerMayusculas(frase, empiezaOracion);
}
