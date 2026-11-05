import { aplicarComandos, darFormato, partirEnSalto, quitarAdelantado, unirAlTexto } from './FormatoDictado';

const dictar = (texto: string, anterior = '') => unirAlTexto(anterior, darFormato(texto));

describe('comandos', () => {
  test.each([
    ['derrame punto', 'derrame.'],
    ['derrame coma edema', 'derrame, edema'],
    ['derrame signo de exclamación', 'derrame!'],
    ['derrame signo de interrogación', 'derrame?'],
    ['derrame signo de interrogacion', 'derrame?'],
    ['uno nueva línea dos', 'uno\ndos'],
    ['uno nueva linea dos', 'uno\ndos'],
    ['uno nuevo párrafo dos', 'uno\n\ndos'],
    ['uno punto y aparte dos', 'uno.\ndos'],
    ['derrame Punto', 'derrame.'],
    ['conclusión dos puntos normal', 'conclusión: normal'],
    ['derrame punto y coma edema', 'derrame; edema'],
    ['literal dos puntos', 'dos puntos'],
    ['literal punto y coma', 'punto y coma'],
    ['punto', '.'],
    ['coma', ','],
    ['L4 guion L5', 'L4-L5'],
    ['L4 guión L5', 'L4-L5'],
    ['nombre guion bajo archivo', 'nombre_archivo'],
    ['literal guion', 'guion'],
    ['signo guion', '-'],
    ['signo guión', '-'],
    ['L4 signo guion L5', 'L4-L5'],
    ['literal signo guion', 'signo guion'],
    ['literal guion bajo', 'guion bajo'],
    ['signo punto', '.'],
    ['signo coma', ','],
    ['derrame signo coma edema', 'derrame, edema'],
    ['Signo Punto', '.'],
    ['literal signo coma', 'signo coma'],
    ['literal signo punto', 'signo punto'],
    ['signo de Murphy', 'signo de Murphy'],
  ])('%s', (entrada, salida) => {
    expect(aplicarComandos(entrada)).toBe(salida);
  });

  test('palabras que solo contienen un comando no cambian', () => {
    expect(aplicarComandos('contrapunto y comadreja')).toBe('contrapunto y comadreja');
  });
});

describe('literal y excepciones', () => {
  test.each([
    ['terminamos acá y literal punto', 'terminamos acá y punto'],
    ['paciente literal coma', 'paciente coma'],
    ['literal nueva línea', 'nueva línea'],
    ['literal derrame', 'literal derrame'],
    ['paciente en coma', 'paciente en coma'],
    ['punto de fuga', 'punto de fuga'],
    ['el examen coma sigue', 'el examen, sigue'],
  ])('%s', (entrada, salida) => {
    expect(aplicarComandos(entrada)).toBe(salida);
  });
});

describe('mayusculas y union al informe', () => {
  test.each([
    ['se observa derrame coma sin fracturas punto', '', 'Se observa derrame, sin fracturas.'],
    ['se observa derrame', 'Sin antecedentes,', 'Sin antecedentes, se observa derrame'],
    ['se observa derrame', 'Sin antecedentes.', 'Sin antecedentes. Se observa derrame'],
    ['derrame nueva línea sin fracturas', '', 'Derrame\nSin fracturas'],
    ['derrame nuevo párrafo sin fracturas', '', 'Derrame\n\nSin fracturas'],
    ['derrame punto y aparte sin fracturas', '', 'Derrame.\nSin fracturas'],
    ['sin fracturas', 'Derrame\n', 'Derrame\nSin fracturas'],
    ['coma sigue', 'Derrame', 'Derrame, sigue'],
    ['punto', 'Derrame', 'Derrame.'],
    ['derrame leve coma sin fracturas punto', '', 'Derrame leve, sin fracturas.'],
    ['rodilla derecha dos puntos sin lesiones punto y aparte', '', 'Rodilla derecha: sin lesiones.\n'],
    ['guion', 'L4', 'L4-'],
    ['L5', 'L4-', 'L4-L5'],
    ['signo punto', 'Derrame', 'Derrame.'],
    ['signo coma', 'Derrame', 'Derrame,'],
    ['coma', 'Derrame', 'Derrame,'],
    ['dos puntos', 'Conclusión', 'Conclusión:'],
    ['normal', 'Conclusión:', 'Conclusión: normal'],
    ['nueva línea', 'Derrame', 'Derrame\n'],
  ])('%s | %s', (dictado, anterior, salida) => {
    expect(dictar(dictado, anterior)).toBe(salida);
  });

  test('no toca lo que ya estaba en el informe', () => {
    expect(dictar('sigue', 'editado a mano. sin mayuscula,')).toBe('editado a mano. sin mayuscula, sigue');
  });

  test('sin punto automatico', () => {
    expect(dictar('se observa derrame')).toBe('Se observa derrame');
  });

  test('frase vacia no cambia el informe', () => {
    expect(dictar('', 'Derrame')).toBe('Derrame');
  });
});

describe('adelanto por salto de linea', () => {
  test('parte en el ultimo salto', () => {
    expect(partirEnSalto('uno\ndos\ntres')).toEqual({ cerrado: 'uno\ndos\n', abierto: 'tres' });
    expect(partirEnSalto('uno')).toEqual({ cerrado: '', abierto: 'uno' });
  });

  test('el final no repite lo adelantado', () => {
    const adelantado = partirEnSalto(darFormato('derrame nueva línea')).cerrado;
    const final = darFormato('derrame nueva línea sin fracturas');
    expect(quitarAdelantado(final, adelantado)).toBe('Sin fracturas');
  });

  test('sin adelanto devuelve todo', () => {
    expect(quitarAdelantado('derrame', '')).toBe('derrame');
  });

  test('si el motor corrigio lo adelantado, corta por los saltos', () => {
    expect(quitarAdelantado('derrame articulado\nSin fracturas', 'derrame articular\n')).toBe('Sin fracturas');
  });

  test('si el motor quito el salto, no pierde lo dictado', () => {
    expect(quitarAdelantado('derrame articulado', 'derrame articular\n')).toBe('derrame articulado');
  });

  test('recorrido completo sin duplicar', () => {
    const adelantado = partirEnSalto(darFormato('derrame articular nueva línea')).cerrado;
    let informe = unirAlTexto('', adelantado);
    informe = unirAlTexto(informe, quitarAdelantado(darFormato('derrame articular nueva línea sin fracturas'), adelantado));
    expect(informe).toBe('Derrame articular\nSin fracturas');
  });
});
