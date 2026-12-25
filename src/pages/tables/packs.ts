import type { Grid } from './engine';
import type { Part } from './worksheets';
export const packs = {
  json: 'JSON Export Flattener',
  sku: 'E-commerce SKU Sheet',
  ledger: 'Invoice / Ledger Reconciliation'
};
export type Pack = keyof typeof packs;
export type Config = {
  kind: Pack;
  fields: Record<string, string>;
  mode: string;
  keys?: string[];
  path?: string;
  tolerance?: string;
};
export type Job = { grid: Grid; config: Config; other?: Grid; ids?: number[] };
export type Output = {
  parts: Part[];
  tools: string[];
  issues: number;
  changes: string;
  paths?: string[];
};
export function detect(grid: Grid) {
  return grid[0].filter(
    (h, i) =>
      /json/i.test(h) ||
      grid
        .slice(1, 31)
        .some(
          (r) => /^\s*[[{]/.test(r[i]) && r[i].length < 50000 && valid(r[i])
        )
  );
}
function valid(s: string) {
  try {
    return !!JSON.parse(s);
  } catch {
    return false;
  }
}
export const matchers = {
  json: /json/i,
  parent: /^(id|record.?id|order.?id|request.?id)$/i,
  sku: /^(sku|product.?code|item.?id)$/i,
  variant: /^variant(.?id)?$/i,
  price: /^(unit.?price|price|cost)$/i,
  quantity: /^(qty|quantity|stock)$/i,
  currency: /^(currency(.?code)?|ccy)$/i,
  invoice: /^(invoice(.?(id|number|no|#))?|reference|ref|bill.?no)$/i,
  vendor: /^(vendor|supplier|vendor.?id|supplier.?id)$/i,
  amount: /^(amount|total|balance|invoice.?amount)$/i
};
export function defaults(heads: string[], prefix = '') {
  return Object.fromEntries(
    Object.entries(matchers).map(([key, re]) => {
      const matches = heads.filter((h) => re.test(h.trim()));
      return [prefix + key, matches.length === 1 ? matches[0] : ''];
    })
  );
}
export function intent(
  text: string,
  grid: Grid,
  selected: string[]
): Config | undefined {
  const f = defaults(grid[0]);
  const kind = /reconcil|ledger|invoice.*match/i.test(text)
    ? 'ledger'
    : /sku.*(clean|check|pack|sheet|audit)|(clean|check|audit).*sku/i.test(text)
      ? 'sku'
      : /json|flatten|expand.*(?:array|steps)|count steps/i.test(text)
        ? 'json'
        : undefined;
  if (!kind) return;
  if (kind === 'json') {
    const candidates = detect(grid);
    f.json =
      candidates.find((h) => text.toLowerCase().includes(h.toLowerCase())) ||
      candidates.find((h) => selected.includes(h)) ||
      (candidates.length === 1 ? candidates[0] : '');
  }
  return {
    kind,
    fields: f,
    mode: /first/i.test(text)
      ? 'first'
      : /last/i.test(text)
        ? 'last'
        : /count/i.test(text) && !/expand|flatten|sheet|extract/i.test(text)
          ? 'count'
          : 'all'
  };
}
const field = (g: Grid, h: string, key: string) => {
  const i = g[0].indexOf(h);
  if (i < 0) throw Error('Choose a column for ' + key + '.');
  return i;
};
const part = (name: string, rows: Grid): Part => ({ name, rows });
function withReview(list: Part[], review: Grid) {
  return review.length > 1 ? [...list, part('Review', review)] : list;
}
function jsonValue(raw: string) {
  JSON.parse(raw);
  // Preserve number lexemes, including IDs beyond Number.MAX_SAFE_INTEGER.
  return JSON.parse(
    raw.replace(/"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g, (v) =>
      v[0] === '"' ? v : JSON.stringify(v)
    )
  );
}
function flatten(v: unknown, key: string, map: Map<string, string>, depth = 0) {
  if (depth > 12 || map.size > 100) throw Error('Too many nested fields');
  if (
    v !== null &&
    typeof v === 'object' &&
    !Array.isArray(v) &&
    Object.keys(v).length
  ) {
    for (const [k, child] of Object.entries(v)) {
      const segment = k.replace(/\\/g, '\\\\').replace(/\./g, '\\.') || '\\0';
      flatten(child, key ? key + '.' + segment : segment, map, depth + 1);
    }
  } else
    map.set(
      key || 'value',
      v === null
        ? 'null'
        : typeof v === 'object'
          ? JSON.stringify(v)
          : v === ''
            ? '""'
            : String(v)
    );
}
function unique(headers: string[], h: string) {
  let name = h,
    i = 2;
  while (headers.includes(name)) name = h + '_' + i++;
  headers.push(name);
  return name;
}
function jsonPack({ grid: g, config: c, ids }: Job): Output {
  const col = field(g, c.fields.json, 'JSON'),
    parent = g[0].indexOf(c.fields.parent);
  const headers = g[0].slice(),
    review: Grid = [['Source row', 'Reason']],
    records: Grid = [headers];
  unique(headers, 'step_count');
  const paths = new Set<string>(),
    items: {
      id: string;
      parent: string;
      index: number;
      map: Map<string, string>;
      r: number;
    }[] = [];
  let total = 0;
  for (let i = 1; i < g.length; i++) {
    const row = g[i],
      id = String((ids?.[i - 1] ?? i) + 1),
      raw = row[col].trim();
    const out = [...row, ''];
    records.push(out);
    if (!raw) {
      review.push([id, 'Blank JSON']);
      continue;
    }
    try {
      let value: unknown = jsonValue(raw);
      if (c.path)
        for (const token of c.path.replace(/^\//, '').split('/')) {
          const k = token.replace(/~1/g, '/').replace(/~0/g, '~');
          if (!value || typeof value !== 'object' || !Object.hasOwn(value, k))
            throw Error('Missing path');
          value = (value as Record<string, unknown>)[k];
        }
      if (value === null || typeof value !== 'object')
        throw Error('Expected an object or array');
      const arr = Array.isArray(value) ? value : [value];
      out[out.length - 1] = String(arr.length);
      if (c.mode === 'count' || !arr.length) continue;
      const start =
        c.mode === 'last'
          ? arr.length - 1
          : c.mode === 'index'
            ? Number(c.fields.index) - 1
            : 0;
      if (!Number.isInteger(start) || start < 0 || start >= arr.length)
        throw Error('Index out of range');
      const stop = c.mode === 'all' ? arr.length : start + 1;
      if (items.length + stop - start > 20000)
        throw RangeError(
          'Expansion exceeds 20,000 rows. Count items or select one index.'
        );
      const batch: typeof items = [];
      for (let j = start; j < stop; j++) {
        const map = new Map<string, string>();
        flatten(arr[j], '', map);
        for (const k of map.keys()) {
          paths.add(k);
          if (paths.size > 97)
            throw RangeError('Over 97 keys. Choose a narrower JSON path.');
        }
        total += map.size;
        if (total > 250000)
          throw RangeError('Expansion exceeds the cell budget.');
        batch.push({ id, parent: row[parent] ?? '', index: j + 1, map, r: i });
      }
      items.push(...batch);
    } catch (e) {
      if (e instanceof RangeError) throw e;
      review.push([
        id,
        e instanceof SyntaxError ? 'Invalid JSON' : (e as Error).message
      ]);
    }
  }
  const keys = c.keys ?? [...paths];
  if (keys.some((k) => !paths.has(k)))
    throw Error('A selected key is missing. Refresh the fields before replay.');
  const all = c.mode === 'all';
  const dest = all
    ? ['source_row', ...(parent >= 0 ? ['parent_id'] : []), 'step_index']
    : headers;
  keys.forEach((k) => unique(dest, k));
  if (
    dest.length > 100 ||
    headers.length > 100 ||
    records.length * headers.length +
      (all ? (items.length + 1) * dest.length : 0) >
      250000
  )
    throw Error('Output exceeds table limits. Select fewer keys.');
  const steps: Grid = [dest];
  if (!all)
    records.slice(1).forEach((row) => {
      while (row.length < headers.length) row.push('');
    });
  const missing = new Set<string>();
  for (const v of items) {
    const cells = keys.map((k) => {
      if (!v.map.has(k)) missing.add(v.id);
      return v.map.get(k) ?? '';
    });
    if (all)
      steps.push([
        v.id,
        ...(parent >= 0 ? [v.parent] : []),
        String(v.index),
        ...cells
      ]);
    else records[v.r].splice(g[0].length + 1, keys.length, ...cells);
  }
  missing.forEach((id) => review.push([id, 'One or more keys missing']));
  const parts = withReview(
    [part('Records', records), ...(all ? [part('Steps', steps)] : [])],
    review
  );
  return {
    parts,
    paths: [...paths],
    issues: review.length - 1,
    changes: all
      ? items.length + ' steps generated'
      : headers.length - g[0].length + ' columns added',
    tools: [
      'Parse ' + c.fields.json,
      'Count items',
      ...(c.mode === 'count'
        ? []
        : [
            all ? 'Expand in source order' : 'Extract ' + c.mode,
            keys.length + ' keys'
          ]),
      'Check missing and malformed values'
    ]
  };
}
const decimal = (v: string) => {
  if (!/^[+-]?\d{1,25}(?:\.\d{1,8})?$/.test(v.trim())) return;
  const [whole, frac = ''] = v.trim().replace(/^[+-]/, '').split('.');
  return (
    BigInt(whole + frac.padEnd(8, '0')) *
    (v.trim().startsWith('-') ? BigInt(-1) : BigInt(1))
  );
};
function fmt(n: bigint) {
  const s = n.toString().replace('-', '').padStart(9, '0');
  return (
    (n < BigInt(0) ? '-' : '') +
    s.slice(0, -8) +
    '.' +
    s.slice(-8).replace(/0{1,6}$/, '')
  );
}
function skuPack({ grid: g, config: c, ids }: Job): Output {
  const f = c.fields,
    i = field(g, f.sku, 'SKU'),
    v = g[0].indexOf(f.variant),
    p = g[0].indexOf(f.price),
    q = g[0].indexOf(f.quantity),
    cc = g[0].indexOf(f.currency);
  const result: Grid = [g[0]],
    review: Grid = [['Source row', 'Reason', ...g[0]]];
  let edits = 0;
  const rows = g.slice(1).map((row) =>
    row.map((s) => {
      if (s.trim() !== s) edits++;
      return s.trim();
    })
  );
  const key = (row: string[]) => JSON.stringify([row[i], row[v]]);
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(key(row), (counts.get(key(row)) || 0) + 1);
  rows.forEach((r, j) => {
    const flags = [];
    if (!r[i]) flags.push('Missing SKU');
    if (v >= 0 && !r[v]) flags.push('Missing variant');
    if (counts.get(key(r))! > 1) flags.push('Repeated SKU / variant');
    if (p >= 0 && (decimal(r[p]) === undefined || decimal(r[p])! < BigInt(0)))
      flags.push('Check price');
    if (q >= 0 && !/^\d+$/.test(r[q])) flags.push('Check quantity');
    if (cc >= 0 && !/^[A-Z]{3}$/.test(r[cc])) flags.push('Check currency');
    if (p >= 0 && cc < 0) flags.push('No currency mapped');
    if (flags.length)
      review.push([String((ids?.[j] ?? j + 1) + 1), flags.join(', '), ...r]);
    else result.push(r);
  });
  return {
    parts: withReview([part('Catalogue', result)], review),
    issues: review.length - 1,
    changes: edits + ' cells trimmed',
    tools: [
      'Trim whitespace',
      'Check SKU and variant identity',
      'Validate mapped fields',
      'Isolate exceptions'
    ]
  };
}
function ledger({ grid, config: c, other, ids }: Job): Output {
  if (!other) throw Error('Add the ledger file to compare.');
  const tol = decimal(c.tolerance || '0');
  if (tol === undefined || tol < BigInt(0))
    throw Error('Use a nonnegative tolerance with up to eight decimals.');
  const totals = new Map<string, bigint[]>();
  const h = [
    'Invoice',
    'Vendor',
    'Currency',
    'Invoice amount',
    'Ledger amount',
    'Difference',
    'Invoice row',
    'Ledger row'
  ];
  const match: Grid = [h],
    diff: Grid = [h],
    left: Grid = [h],
    right: Grid = [h],
    review: Grid = [
      [
        'Side',
        'Source row',
        'Invoice',
        'Vendor',
        'Currency',
        'Amount',
        'Reason'
      ]
    ];
  function group(g: Grid, n: number) {
    const label = n ? 'Ledger' : 'Invoices';
    const [a, b, d, e] = ['invoice', 'vendor', 'currency', 'amount'].map((k) =>
      field(g, c.fields[(n ? 'other_' : '') + k], label + ' ' + k)
    );
    if (new Set([a, b, d, e]).size < 4)
      throw Error('Map each field to a different column.');
    const groups = new Map<string, string[][]>();
    g.slice(1).forEach((r, j) => {
      const key = [r[a].trim(), r[b].trim(), r[d].trim()],
        id = JSON.stringify(key);
      const source = String((n ? j + 1 : ids?.[j] ?? j + 1) + 1);
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id)!.push([...key, r[e], source]);
      const val = decimal(r[e]);
      if (val !== undefined && /^[A-Z]{3}$/.test(key[2])) {
        if (!totals.has(key[2])) totals.set(key[2], [BigInt(0), BigInt(0)]);
        totals.get(key[2])![n] += val;
      }
    });
    return groups;
  }
  const a = group(grid, 0),
    b = group(other, 1);
  for (const id of new Set([...a.keys(), ...b.keys()])) {
    const l = a.get(id) || [],
      r = b.get(id) || [],
      key = (l[0] || r[0]).slice(0, 3);
    const invalid =
      !key[0] ||
      !key[1] ||
      !/^[A-Z]{3}$/.test(key[2]) ||
      [...l, ...r].some((x) => decimal(x[3]) === undefined);
    if (invalid || l.length > 1 || r.length > 1) {
      [l, r].forEach((rows, n) =>
        rows.forEach((row) =>
          review.push([
            n ? 'Ledger' : 'Invoices',
            row[4],
            ...key,
            row[3],
            invalid ? 'Check key, currency or amount' : 'Ambiguous duplicate'
          ])
        )
      );
      continue;
    }
    const delta =
      l.length && r.length ? decimal(l[0][3])! - decimal(r[0][3])! : undefined;
    const dest = !l.length
      ? right
      : !r.length
        ? left
        : delta! > tol || delta! < -tol
          ? diff
          : match;
    dest.push([
      ...key,
      l[0]?.[3] ?? '',
      r[0]?.[3] ?? '',
      delta === undefined ? '' : fmt(delta),
      l[0]?.[4] ?? '',
      r[0]?.[4] ?? ''
    ]);
  }
  const sums: Grid = [
    ['Currency', 'Invoice total', 'Ledger total', 'Difference'],
    ...[...totals].map(([cc, [a, b]]) => [cc, fmt(a), fmt(b), fmt(a - b)])
  ];
  return {
    parts: withReview(
      [
        part('Matched', match),
        part('Differences', diff),
        part('Invoice only', left),
        part('Ledger only', right),
        part('Totals', sums)
      ],
      review
    ),
    issues: left.length + right.length + diff.length + review.length - 4,
    changes: match.length - 1 + ' matched pairs',
    tools: [
      'Match invoice, vendor and currency',
      'Compare exact decimal amounts',
      'Total valid amounts per currency including duplicates'
    ]
  };
}
export const registry = { json: jsonPack, sku: skuPack, ledger };
export function runPack(job: Job) {
  const out = registry[job.config.kind](job);
  let cells = 0,
    chars = 0;
  for (const part of out.parts)
    for (const row of part.rows) {
      cells += row.length;
      for (const v of row) chars += v.length;
      if (cells > 250000 || chars > 12000000)
        throw Error('Output too large. Reduce rows or keys.');
    }
  return out;
}
