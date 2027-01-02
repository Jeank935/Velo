import { aCsv } from './csv.js';

describe('aCsv', () => {
  it('escribe BOM, encabezado y filas separadas por CRLF', () => {
    expect(aCsv([{ a: 1, b: 'x' }, { a: 2, b: null }])).toBe('﻿"a","b"\r\n"1","x"\r\n"2",');
  });

  it('duplica las comillas dentro de un valor', () => {
    expect(aCsv([{ nombre: 'Bodega "Centro"' }])).toBe('﻿"nombre"\r\n"Bodega ""Centro"""');
  });

  it('neutraliza valores que Excel ejecutaría como fórmula', () => {
    expect(aCsv([{ v: '=HYPERLINK("x")' }])).toContain(`"'=HYPERLINK(""x"")"`);
  });

  it('no altera números negativos', () => {
    expect(aCsv([{ lat: -4.1 }])).toBe('﻿"lat"\r\n"-4.1"');
  });

  it('devuelve solo el BOM sin filas', () => {
    expect(aCsv([])).toBe('﻿');
  });
});
