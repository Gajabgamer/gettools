import type { Grid } from './engine';
export const metrics = [
  'sum',
  'average',
  'minimum',
  'maximum',
  'missing',
  'distinct',
  'rows'
];
export function answer(rows: Grid, metric: string, column: string) {
  if (metric === 'rows')
    return (
      (rows.length - 1).toLocaleString() + ' data rows in the current table.'
    );
  const i = rows[0].indexOf(column);
  if (i < 0 || !metrics.includes(metric))
    throw Error('Choose a column by its exact heading.');
  const values = rows.slice(1).map((r) => r[i].trim());
  const filled = values.filter(Boolean);
  if (metric === 'missing')
    return (
      column +
      ' · ' +
      (values.length - filled.length).toLocaleString() +
      ' blank cells.'
    );
  if (metric === 'distinct')
    return (
      column +
      ' · ' +
      new Set(filled).size.toLocaleString() +
      ' distinct nonblank values.'
    );
  if (
    !filled.length ||
    filled.some(
      (v) =>
        !/^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(v) ||
        Math.abs(Number(v)) > Number.MAX_SAFE_INTEGER
    )
  )
    throw Error('Use a plain numeric column. Clean currencies or text first.');
  const numbers = filled.map(Number);
  const total = numbers.reduce((a, b) => a + b, 0);
  const result =
    metric === 'minimum'
      ? numbers.reduce((a, b) => Math.min(a, b))
      : metric === 'maximum'
        ? numbers.reduce((a, b) => Math.max(a, b))
        : metric === 'average'
          ? total / numbers.length
          : total;
  if (!Number.isFinite(result) || Math.abs(result) > Number.MAX_SAFE_INTEGER)
    throw Error('Result exceeds the supported numeric range.');
  return (
    column +
    ' · ' +
    metric +
    ' = ' +
    result.toLocaleString(undefined, { maximumFractionDigits: 8 }) +
    ' across ' +
    numbers.length +
    ' filled cells.'
  );
}
export function askLocal(rows: Grid, prompt: string) {
  const q = prompt.trim().replace(/[?]$/, '').toLowerCase();
  if (
    /^(how many rows( are there| in this (sheet|table))?|count rows|row count)$/.test(
      q
    )
  )
    return answer(rows, 'rows', '');
  for (const h of rows[0]) {
    const col = h.toLowerCase();
    if (rows[0].filter((v) => v.toLowerCase() === col).length !== 1) continue;
    for (const m of metrics.slice(0, -1)) {
      if (
        [
          m + ' ' + col,
          m + ' of ' + col,
          'count ' + m + ' ' + col,
          'how many ' + col + ' are ' + m,
          'how many ' + m + ' ' + col + ' values'
        ].includes(q)
      )
        return answer(rows, m, h);
    }
  }
}
