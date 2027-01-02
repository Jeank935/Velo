// Celdas que Excel interpretaría como fórmula (inyección CSV).
const INICIO_FORMULA = /^[=+\-@\t\r]/;

function celda(valor: unknown): string {
  if (valor === null || valor === undefined) return '';
  let texto =
    valor instanceof Date ? valor.toISOString() : typeof valor === 'object' ? JSON.stringify(valor) : String(valor as string | number | boolean);
  if (typeof valor === 'string' && INICIO_FORMULA.test(texto)) texto = `'${texto}`;
  return `"${texto.replaceAll('"', '""')}"`;
}

/** Filas → CSV con encabezado, separador coma, CRLF y BOM para que Excel lea UTF-8. */
export function aCsv(filas: Record<string, unknown>[]): string {
  if (filas.length === 0) return '﻿';
  const columnas = Object.keys(filas[0]);
  const lineas = [columnas.map(celda).join(','), ...filas.map((fila) => columnas.map((c) => celda(fila[c])).join(','))];
  return '﻿' + lineas.join('\r\n');
}
