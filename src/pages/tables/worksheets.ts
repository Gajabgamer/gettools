import type { Grid } from './engine';
export type Part = { name: string; rows: Grid };
export function sheetRequest(q: string) {
  return (
    /\b(?:work\s*)?sheets?\b|\btabs?\b/i.test(q) &&
    (/\b(?:split|group|separate|divide|partition|different|each|per|two|2|multiple|individual|separately)\b/i.test(
      q
    ) ||
      /\bincomplete[d]?\b/i.test(q))
  );
}
function status(v: string) {
  const s = v
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, ' ');
  if (/^(complete|completed)$/.test(s)) return 'Complete';
  if (/^(incomplete|incompleted|not complete|not completed)$/.test(s))
    return 'Incomplete';
  return 'Review';
}
export function suggestColumn(grid: Grid, q: string) {
  const heads = grid[0];
  const named = heads.filter((h) =>
    q.toLowerCase().endsWith('by ' + h.toLowerCase())
  );
  if (named.length === 1) return named[0];
  const candidates = heads.filter((_, i) =>
    grid.some((r, j) => j > 0 && status(r[i]) !== 'Review')
  );
  if (candidates.length === 1 && /complet/i.test(q)) return candidates[0];
  const matching = heads.filter((h) =>
    /\b(status|completion)\b/i.test(h.replace(/_/g, ' '))
  );
  return matching.length === 1 && /status|complet/i.test(q) ? matching[0] : '';
}
export function partition(grid: Grid, heading: string, mode: string): Part[] {
  const col = grid[0].indexOf(heading);
  if (col < 0 && mode !== 'blanks')
    throw Error('Choose the column that identifies each group.');
  const groups = new Map<string, Part>();
  const names = new Set(['history']);
  const get = (label: string) => {
    const key = label.toLowerCase();
    if (!groups.has(key)) {
      if (groups.size >= 50)
        throw Error(
          'This column would create over 50 sheets. Choose a column with fewer different values.'
        );
      const base =
        label
          // Excel forbids control characters in worksheet names.
          // eslint-disable-next-line no-control-regex
          .replace(/[\x00-\x1f\\/:?*[\]]/g, '-')
          .replace(/^'+|'+$/g, '')
          .trim() || 'Blank';
      let suffix = '',
        name = '',
        i = 1;
      do {
        name = base.slice(0, 31 - suffix.length).replace(/'+$/, '') + suffix;
        suffix = ' (' + ++i + ')';
      } while (names.has(name.toLowerCase()));
      names.add(name.toLowerCase());
      groups.set(key, { name, rows: [grid[0]] });
    }
    return groups.get(key)!;
  };
  if (mode !== 'values') {
    get('Complete');
    get('Incomplete');
  }
  for (const row of grid.slice(1)) {
    const label =
      mode === 'blanks'
        ? row.some((v) => !v.trim())
          ? 'Incomplete'
          : 'Complete'
        : mode === 'values'
          ? row[col].trim()
          : status(row[col]);
    get(label).rows.push(row);
  }
  if (mode === 'status' && groups.get('review')?.rows.length === grid.length)
    throw Error(
      'No Complete or Incomplete labels found. Choose another column, split by distinct values, or check for blank cells.'
    );
  if (grid.length < 2) throw Error('There are no rows to split.');
  return [...groups.values()];
}
