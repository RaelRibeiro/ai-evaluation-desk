function csvCell(value: unknown): string {
  if (typeof value === 'number') return String(value);
  const raw = String(value ?? '');
  const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(raw) ? "'" + raw : raw;
  return '"' + safe.replaceAll('"', '""') + '"';
}

const columns = ['id', 'artifact', 'accuracy', 'completeness', 'usability', 'feedback', 'decision', 'source', 'expected', 'observed'];

export function reviewCsv(records: Record<string, unknown>[]): string {
  const rows = records.map((row) => columns.map((key) => csvCell(row[key])).join(','));
  return '\ufeff' + [columns.join(','), ...rows].join('\r\n') + '\r\n';
}
