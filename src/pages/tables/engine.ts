import Papa from 'papaparse';

export type Grid = string[][];
export type Rules = {
  trim: boolean;
  unique: boolean;
  price: string;
  stock: string;
  required?: string;
  sort?: string;
  descending?: boolean;
  find: string;
  replacement: string;
};
export type Recipe = {
  name: string;
  headers: string[];
  key: string;
  secondary?: string;
  rules: Rules;
  version: 1;
};
export const empty: Rules = {
  trim: false,
  unique: false,
  price: '',
  find: 'Available',
  replacement: 'In stock',
  stock: ''
};
export const weekOne =
  'SKU,Product,Price,Availability\n0012,Stand,"₹1,299",In stock\n0012,Stand,"₹1,299",In stock\n0013,Cable,₹499,Available\n0014,Hub,—,Sold out\n0015,Case,₹600,In stock';
export const weekTwo =
  'Item ID,Product,Price,Availability\n0014,Hub,₹899,Available\n0012,Stand,"₹1,199",In stock\n0016,Sleeve,₹350,In stock\n0013,Cable,₹499,In stock';
export function parse(text: string, delimiter = ''): Grid {
  if (text.length > 5000000) throw Error('Choose a file under 5 MB.');
  const result = Papa.parse<string[]>(
    text.replace(/^\uFEFF/, '').replace(/(?:\r?\n|\r)$/, ''),
    {
      delimiter,
      delimitersToGuess: [',', '\t', ';', '|'],
      skipEmptyLines: false
    }
  );
  if (result.errors.length)
    throw Error(
      'Check quotes and select a separator. ' + result.errors[0].message
    );
  const [header, ...rows] = result.data;
  if (!header || !rows.length || header.length < 2)
    throw Error('Include a header and at least one data row with two columns.');
  const cols = header.map((x) => x.trim());
  if (cols.some((x) => !x) || new Set(cols).size !== cols.length)
    throw Error('Use distinct, non-empty column names.');
  if (
    cols.length > 100 ||
    rows.length > 20000 ||
    rows.length * cols.length > 250000
  )
    throw Error(
      'Use up to 20,000 rows, 100 columns and 250,000 cells per table.'
    );
  const bad = rows.findIndex((row) => row.length !== cols.length);
  if (bad !== -1)
    throw Error(
      'Record ' +
        (bad + 2) +
        ' has ' +
        rows[bad].length +
        ' fields. Expected ' +
        cols.length +
        '. Check the separator or empty lines.'
    );
  return [cols, ...rows];
}
export function recommend(headers: string[]): Rules {
  return {
    ...empty,
    trim: true,
    unique: true,
    price: headers.find((x) => /^(price|amount|cost|inr)$/i.test(x)) || '',
    stock: headers.find((x) => /^(availability|stock|status)$/i.test(x)) || ''
  };
}
export function clean([headers, ...rows]: Grid, rules: Rules) {
  let removed = 0,
    changed = 0,
    missing = 0,
    invalid = 0;
  const seen = new Set<string>();
  const out: Grid = [headers],
    indexes: number[] = [];
  const price = headers.indexOf(rules.price),
    stock = headers.indexOf(rules.stock);
  rows.forEach((row, i) => {
    const fingerprint = JSON.stringify(row);
    if (rules.unique && seen.has(fingerprint)) {
      removed++;
      return;
    }
    seen.add(fingerprint);
    const next = row.map((cell, col) => {
      let value = rules.trim ? cell.trim() : cell;
      if (col === price && value) {
        if (value === '—') value = '';
        else if (
          /^(?:₹\s*|INR\s*)?-?(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d+)?$/i.test(
            value
          )
        )
          value = value.replace(/^(?:₹\s*|INR\s*)/i, '').replace(/,/g, '');
        else invalid++;
      }
      if (
        col === stock &&
        rules.find &&
        value.toLowerCase() === rules.find.toLowerCase()
      )
        value = rules.replacement;
      if (!value) missing++;
      if (value !== cell) changed++;
      return value;
    });
    indexes.push(i + 1);
    out.push(next);
  });
  const required = headers.indexOf(rules.required || '');
  const sort = headers.indexOf(rules.sort || '');
  const flagged =
    required < 0
      ? 0
      : out.slice(1).filter((row) => !row[required].trim()).length;
  if (sort >= 0) {
    const collator = new Intl.Collator('en', {
      numeric: true,
      sensitivity: 'base'
    });
    const numeric = out
      .slice(1)
      .every((row) => !row[sort] || /^-?\d+(?:\.\d+)?$/.test(row[sort]));
    const order = indexes
      .map((_, i) => i)
      .sort(
        (a, b) =>
          (numeric && out[a + 1][sort] && out[b + 1][sort]
            ? Number(out[a + 1][sort]) - Number(out[b + 1][sort])
            : collator.compare(out[a + 1][sort], out[b + 1][sort])) *
          (rules.descending ? -1 : 1)
      );
    return {
      out: [headers, ...order.map((i) => out[i + 1])],
      indexes: order.map((i) => indexes[i]),
      removed,
      changed,
      missing,
      invalid,
      flagged
    };
  }
  return { out, indexes, removed, changed, missing, invalid, flagged };
}
export function align(data: Grid, headers: string[], mapping: string[]): Grid {
  if (
    mapping.length !== headers.length ||
    mapping.some((x) => !data[0].includes(x)) ||
    new Set(mapping).size !== headers.length ||
    headers.length !== data[0].length
  )
    throw Error(
      'Match every column exactly once. Both tables need the same number of columns.'
    );
  const idx = mapping.map((x) => data[0].indexOf(x));
  return [headers, ...data.slice(1).map((row) => idx.map((i) => row[i]))];
}
export function compare(a: Grid, b: Grid, key: string, secondary = '') {
  const k2 = a[0].indexOf(secondary);
  if (secondary && (secondary === key || k2 < 0))
    throw Error('Select two distinct comparison columns.');
  const k = a[0].indexOf(key);
  if (k < 0 || JSON.stringify(a[0]) !== JSON.stringify(b[0]))
    throw Error('Match the columns and choose a key first.');
  const map = (data: Grid, label: string) => {
    const found = new Map<string, string[]>();
    for (const row of data.slice(1)) {
      const identity = secondary ? JSON.stringify([row[k], row[k2]]) : row[k];
      if (
        !row[k].trim() ||
        (secondary && !row[k2].trim()) ||
        found.has(identity)
      )
        throw Error(
          label +
            ' has a blank or repeated ' +
            key +
            (secondary ? ' and ' + secondary : '') +
            '. Choose a unique key or resolve duplicates.'
        );
      found.set(identity, row);
    }
    return found;
  };
  const old = map(a, 'First table'),
    next = map(b, 'Second table');
  const report: Grid = [['Status', 'Key', 'Column', 'Before', 'After']];
  const totals = { added: 0, removed: 0, changed: 0, unchanged: 0 };
  for (const [id, row] of old) {
    const newer = next.get(id);
    if (!newer) {
      totals.removed++;
      report.push(['Removed', id, 'Entire row', JSON.stringify(row), '']);
      continue;
    }
    const changes = row
      .map((v, i) => (v === newer[i] ? -1 : i))
      .filter((i) => i >= 0);
    if (changes.length) totals.changed++;
    else totals.unchanged++;
    for (const i of changes)
      report.push(['Changed', id, a[0][i], row[i], newer[i]]);
  }
  for (const [id, row] of next)
    if (!old.has(id)) {
      totals.added++;
      report.push(['Added', id, 'Entire row', '', JSON.stringify(row)]);
    }
  return { totals, report };
}
export const csv = (grid: Grid, delimiter = ',') =>
  Papa.unparse(grid, {
    delimiter,
    escapeFormulae: /^[\s\uFEFF]*[=+@-]|^[\t\r]/
  });
export async function download(
  grid: Grid,
  format: string,
  report?: Grid,
  filename?: string
) {
  let content: Blob;
  if (format === 'xlsx') {
    const x = await import('xlsx');
    const wb = x.utils.book_new();
    const sheet = (rows: Grid, name: string) => {
      if (rows.some((row) => row.some((v) => v.length > 32767)))
        throw Error('A cell exceeds the Excel limit. Choose JSON or CSV.');
      x.utils.book_append_sheet(wb, x.utils.aoa_to_sheet(rows), name);
    };
    sheet(grid, 'Data');
    if (report) sheet(report, 'Changes');
    content = new Blob([x.write(wb, { type: 'array', bookType: 'xlsx' })]);
  } else if (format === 'md') {
    const lines = grid.map(
      (row) =>
        '| ' +
        row
          .map((v) =>
            v
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;')
              .replace(/\|/g, '&#124;')
              .replace(/\r?\n/g, '<br>')
          )
          .join(' | ') +
        ' |'
    );
    lines.splice(1, 0, '| ' + grid[0].map(() => '---').join(' | ') + ' |');
    content = new Blob([lines.join('\n')], { type: 'text/markdown' });
  } else if (format === 'json') {
    content = new Blob(
      [
        JSON.stringify(
          grid
            .slice(1)
            .map((row) =>
              Object.fromEntries(grid[0].map((col, i) => [col, row[i]]))
            ),
          null,
          2
        )
      ],
      { type: 'application/json' }
    );
  } else
    content = new Blob(['\uFEFF', csv(grid, format === 'tsv' ? '\t' : ',')], {
      type: 'text/plain;charset=utf-8'
    });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(content);
  a.download =
    'toolso-me-' +
    (grid[0][0] === 'Status' ? 'report' : 'table') +
    '.' +
    format;
  if (filename) a.download = filename + '.' + format;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
