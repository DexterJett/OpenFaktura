export function csvEscape(value: string | number | boolean | null | undefined): string {
  const raw = value == null ? '' : String(value)
  if (/[;"\n\r]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`
  }
  return raw
}

export function toCsv(headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>): string {
  const lines = [headers.map(csvEscape).join(';'), ...rows.map((row) => row.map(csvEscape).join(';'))]
  return `\uFEFF${lines.join('\r\n')}\r\n`
}

export function formatCsvNumber(value: number): string {
  return value.toFixed(2).replace('.', ',')
}
