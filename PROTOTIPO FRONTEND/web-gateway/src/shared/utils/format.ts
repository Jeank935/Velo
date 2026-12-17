const numberFmt = new Intl.NumberFormat('es-EC');
const decimalFmt = new Intl.NumberFormat('es-EC', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
});
const currencyFmt = new Intl.NumberFormat('es-EC', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
});

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'Reservado';
  return numberFmt.format(value);
}

export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'Reservado';
  return `${decimalFmt.format(value)} %`;
}

export function formatCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'Reservado';
  return currencyFmt.format(value);
}

export function formatCutDate(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat('es-EC', {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: 'America/Guayaquil',
    }).format(new Date(isoDate));
  } catch {
    return isoDate;
  }
}

export function formatBandText(bandStart: number | null | undefined): string {
  if (bandStart === null || bandStart === undefined) return 'Reservado';
  if (bandStart === 90) return '90 a 100 %';
  return `${bandStart} a <${bandStart + 10} %`;
}

/**
 * Neutraliza fórmulas de hojas de cálculo (OWASP CSV Injection) y escapa RFC 4180.
 */
function sanitizeCsvCell(raw: unknown): string {
  let str = String(raw ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadSafeCsv(filename: string, headers: string[], rows: Array<Array<unknown>>): void {
  const bom = '\uFEFF';
  const csvLines = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((row) => row.map(sanitizeCsvCell).join(',')),
  ];
  const blob = new Blob([bom + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
