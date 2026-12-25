import { RE2JS } from 're2js';
import type { Grid, Rules } from './engine';

export const labels = {
  trim: 'Trim spaces',
  dedupe: 'Remove duplicates',
  case: 'Change case',
  replace: 'Find and replace',
  regex: 'Regex replace',
  prefix: 'Add prefix',
  suffix: 'Add suffix',
  join: 'Combine columns',
  constant: 'Add fixed column',
  split: 'Split column',
  fill: 'Fill empty cells',
  date: 'Format dates',
  money: 'Format currency',
  inr: 'Clean INR prices',
  phone: 'Normalize phone',
  email: 'Normalize email',
  filter: 'Filter rows',
  sort: 'Sort rows',
  shuffle: 'Shuffle rows',
  flag: 'Flag missing values'
};
export type Op = keyof typeof labels;
export const tests = [
  'equals',
  'not equal',
  'contains',
  'starts with',
  'empty',
  'not empty',
  'greater than',
  'less than'
];
export const currencies = [
  'USD',
  'EUR',
  'GBP',
  'INR',
  'JPY',
  'CAD',
  'AUD',
  'BRL'
];
export const locales = [
  'en-US',
  'en-IN',
  'de-DE',
  'fr-FR',
  'en-GB',
  'pt-BR',
  'ja-JP'
];
export type Step = {
  op: Op;
  column?: string;
  columns?: string[];
  value?: string;
  find?: string;
  name?: string;
  mode?: string;
  flags?: string;
  locale?: string;
  off?: boolean;
  when?: string;
  test?: string;
  match?: string;
  seed?: number;
};
export type Decision = 'first' | 'last' | 'both' | 'merge';
export type Conflict = {
  side: string;
  id: string;
  rows: Grid;
  headers: string[];
  indices: number[];
  mergeable: boolean;
  decision?: Decision;
};
export function stepsOf(r: Rules): Step[] {
  if (r.steps) return r.steps;
  const s: Step[] = [];
  if (r.trim) s.push({ op: 'trim' });
  if (r.price) s.push({ op: 'inr', column: r.price });
  if (r.stock)
    s.push({
      op: 'replace',
      column: r.stock,
      find: r.find,
      value: r.replacement,
      mode: 'whole'
    });
  if (r.unique) s.push({ op: 'dedupe' });
  if (r.required) s.push({ op: 'flag', column: r.required });
  if (r.sort)
    s.push({
      op: 'sort',
      columns: [r.sort],
      mode: r.descending ? 'desc' : 'asc'
    });
  return s;
}
export function matches(v: string, test = 'equals', target = '') {
  switch (test) {
    case 'empty':
      return !v.trim();
    case 'not empty':
      return !!v.trim();
    case 'contains':
      return v.includes(target);
    case 'starts with':
      return v.startsWith(target);
    case 'not equal':
      return v !== target;
    case 'greater than':
    case 'less than':
      return (
        !!v.trim() &&
        !!target.trim() &&
        Number.isFinite(+v) &&
        Number.isFinite(+target) &&
        (test === 'greater than' ? +v > +target : +v < +target)
      );
    case 'equals':
      return v === target;
    default:
      throw Error('Unknown condition.');
  }
}
const formats = ['YMD', 'DMY', 'MDY'];
export function convertDate(text: string, source = 'YMD', target = 'YMD') {
  const a = text.trim().split(/[./-]/);
  if (a.length !== 3 || a.some((v) => !/^\d+$/.test(v))) return;
  const [y, m, d] = ['Y', 'M', 'D'].map((c) => a[source.indexOf(c)]);
  if (!y || y.length !== 4 || !m || !d || m.length > 2 || d.length > 2) return;
  const date = new Date(Date.UTC(+y, +m - 1, +d));
  if (
    date.getUTCFullYear() !== +y ||
    date.getUTCMonth() !== +m - 1 ||
    date.getUTCDate() !== +d
  )
    return;
  const parts: Record<string, string> = {
    Y: y,
    M: m.padStart(2, '0'),
    D: d.padStart(2, '0')
  };
  return target
    .split('')
    .map((c) => parts[c])
    .join(target === 'YMD' ? '-' : '/');
}
function currencyFormatter(s: Step) {
  const currency = s.mode || 'USD',
    locale = s.locale || 'en-US';
  const formatter = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 6
  });
  const parts = formatter.formatToParts(12345.1);
  const symbol = parts.find((v) => v.type === 'currency')!.value;
  const comma = parts.find((v) => v.type === 'decimal')?.value === ',';
  return (text: string) => {
    const v = text.trim().replace(symbol, '').replace(currency, '').trim();
    const pattern = comma
      ? locale === 'fr-FR'
        ? /^-?(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:,\d{1,6})?$/
        : /^-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,6})?$/
      : /^-?(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,6})?$/;
    if (!pattern.test(v) || v.replace(/\D/g, '').length > 15) return;
    return formatter.format(
      Number(
        comma ? v.replace(/[.\s]/g, '').replace(',', '.') : v.replace(/,/g, '')
      )
    );
  };
}
export function validateStep(s: Step) {
  if (!s || !Object.hasOwn(labels, s.op) || typeof s.op !== 'string')
    throw Error('Unknown operation.');
  for (const [k, v] of Object.entries(s)) {
    if (k === 'columns') {
      if (
        !Array.isArray(v) ||
        v.length > 100 ||
        v.some((x) => typeof x !== 'string') ||
        new Set(v).size !== v.length
      )
        throw Error('Choose distinct columns.');
    } else if (k === 'off') {
      if (typeof v !== 'boolean') throw Error('Invalid toggle.');
    } else if (k === 'seed') {
      if (!Number.isSafeInteger(v)) throw Error('Invalid seed.');
    } else if (
      ![
        'op',
        'column',
        'name',
        'value',
        'find',
        'mode',
        'locale',
        'flags',
        'when',
        'test',
        'match'
      ].includes(k) ||
      typeof v !== 'string' ||
      v.length > 500
    )
      throw Error('Check step options and field lengths.');
  }
  if (s.test && !tests.includes(s.test)) throw Error('Invalid condition.');
  const modes: Partial<Record<Op, string[]>> = {
    date: formats,
    money: currencies,
    case: ['upper', 'lower', 'title', 'sentence'],
    replace: ['whole', 'literal', 'exact'],
    dedupe: ['latest', 'review', 'first', 'last', 'both', 'merge'],
    sort: ['asc', 'desc'],
    filter: tests
  };
  if (s.mode && !modes[s.op]?.includes(s.mode))
    throw Error('Invalid operation setting.');
  if (s.op === 'date' && s.value && !formats.includes(s.value))
    throw Error('Choose a date format.');
  if (s.locale && !locales.includes(s.locale))
    throw Error('Choose a supported locale.');
  if (s.flags && !/^[gim]*$/.test(s.flags)) throw Error('Use g, i or m flags.');
}
function transformer(s: Step) {
  const val = s.value ?? '',
    find = s.find ?? '';
  if (['regex', 'replace', 'split'].includes(s.op) && !find)
    throw Error('Enter the text or pattern to match.');
  const re =
    s.op === 'regex'
      ? RE2JS.compile(
          find,
          (s.flags?.includes('i') ? RE2JS.CASE_INSENSITIVE : 0) |
            (s.flags?.includes('m') ? RE2JS.MULTILINE : 0)
        )
      : null;
  const format = s.op === 'money' ? currencyFormatter(s) : undefined;
  return (v: string): string | undefined => {
    switch (s.op) {
      case 'trim':
        return v.trim();
      case 'fill':
        return v.trim() ? v : val;
      case 'prefix':
        return v ? val + v : v;
      case 'suffix':
        return v ? v + val : v;
      case 'case':
        return s.mode === 'lower'
          ? v.toLowerCase()
          : s.mode === 'title'
            ? v
                .toLowerCase()
                .replace(/(^|[\s-])\p{L}/gu, (x) => x.toUpperCase())
            : s.mode === 'sentence'
              ? v.toLowerCase().replace(/\p{L}/u, (x) => x.toUpperCase())
              : v.toUpperCase();
      case 'replace':
        return s.mode === 'literal'
          ? v.split(find).join(val)
          : s.mode === 'exact'
            ? v === find
              ? val
              : v
            : v.toLowerCase() === find.toLowerCase()
              ? val
              : v;
      case 'regex': {
        if (v.length > 16000 || find.length > 160 || val.length > 160)
          throw Error('Use shorter values for regex replacement.');
        const m = re!.matcher(v);
        return (s.flags ?? 'g').includes('g')
          ? m.replaceAll(val)
          : m.replaceFirst(val);
      }
      case 'inr':
        return !v || v === '—'
          ? ''
          : /^(?:₹\s*|INR\s*)?-?(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d+)?$/i.test(
                v
              )
            ? v.replace(/^(?:₹\s*|INR\s*)/i, '').replace(/,/g, '')
            : undefined;
      case 'money':
        return v ? format!(v) : v;
      case 'date':
        return v ? convertDate(v, s.mode, s.value) : v;
      case 'email':
        return !v || emailOK(v.trim()) ? v.trim().toLowerCase() : undefined;
      case 'phone':
        return !v || phoneOK(v) ? v.trim().replace(/[^\d+]/g, '') : undefined;
      default:
        return v;
    }
  };
}
export const emailOK = (s: string) =>
  /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(s);
export const phoneOK = (s: string) =>
  /^\+?[\d ().-]+$/.test(s.trim()) && /^\d{7,15}$/.test(s.replace(/\D/g, ''));
type Row = { v: string[]; id: number };
export function execute(
  grid: Grid,
  steps: Step[],
  choices: Record<string, Decision> = {},
  side = 'A'
) {
  const headers = grid[0].slice();
  let rows = grid.slice(1).map((v, i) => ({ v: v.slice(), id: i + 1 }));
  const conflicts: Conflict[] = [],
    counts: number[] = [],
    schemas: string[][] = [],
    warnings: string[] = [];
  let removed = 0,
    filtered = 0,
    invalid = 0,
    flagged = 0,
    problem = '',
    at = 0,
    generated = 0;
  const index = (name?: string) => {
    const i = headers.indexOf(name || '');
    if (i < 0)
      throw Error(
        'Select an available column' + (name ? ' instead of ' + name : '') + '.'
      );
    return i;
  };
  try {
    if (steps.length > 40) throw Error('Use at most 40 steps.');
    for (const [n, s] of steps.entries()) {
      at = n;
      schemas.push(headers.slice());
      counts.push(0);
      validateStep(s);
      if (s.off) continue;
      const before = rows.length;
      const cols = (s.columns || []).map(index);
      const condition = s.when ? index(s.when) : -1;
      const active = (r: Row) =>
        condition < 0 || matches(r.v[condition], s.test, s.match);
      if (s.op === 'dedupe') {
        const latest = s.mode === 'latest';
        if (latest && (!cols.length || !s.column))
          throw Error('Choose a key and an ISO date column.');
        const dateIndex = latest ? index(s.column) : -1;
        const groups = new Map<string, Row[]>();
        const exclude = new Set<Row>();
        for (const r of rows) {
          if (!active(r)) continue;
          const cells = cols.length ? cols.map((i) => r.v[i]) : r.v;
          if (cols.length && cells.some((v) => !v.trim())) continue;
          const id = JSON.stringify(cells);
          if (!groups.has(id)) groups.set(id, []);
          groups.get(id)!.push(r);
        }
        for (const group of groups.values()) {
          if (group.length < 2) continue;
          if (latest) {
            const dates = group.map((r) => convertDate(r.v[dateIndex]));
            if (dates.every(Boolean)) {
              const max = dates.reduce((a, b) => (a! > b! ? a : b));
              if (dates.filter((d) => d === max).length === 1) {
                group.forEach((r, i) => {
                  if (dates[i] !== max) exclude.add(r);
                });
                continue;
              }
            }
          }
          const [first] = group;
          const exact = group.every((r) =>
            r.v.every((v, i) => v === first.v[i])
          );
          let decision: Decision | undefined;
          if (!exact) {
            const id = JSON.stringify([side, n, group]);
            const mergeable = headers.every(
              (_, i) =>
                new Set(group.map((r) => r.v[i]).filter((v) => v.trim()))
                  .size <= 1
            );
            decision =
              choices[id] ||
              (!latest && s.mode && s.mode !== 'review'
                ? (s.mode as Decision)
                : undefined);
            if (decision === 'merge' && !mergeable) decision = undefined;
            conflicts.push({
              side,
              id,
              headers,
              rows: group.map((r) => r.v.slice()),
              indices: group.map((r) => r.id),
              decision,
              mergeable
            });
            if (!decision || decision === 'both') continue;
            if (decision === 'merge')
              first.v = first.v.map((v, i) =>
                v.trim() ? v : group.find((r) => r.v[i].trim())?.v[i] || ''
              );
          }
          const keep = decision === 'last' ? group[group.length - 1] : first;
          group.forEach((r) => {
            if (r !== keep) exclude.add(r);
          });
        }
        rows = rows.filter((r) => !exclude.has(r));
        counts[n] = before - rows.length;
        removed += counts[n];
      } else if (s.op === 'filter') {
        const i = index(s.column);
        rows = rows.filter(
          (r) => !active(r) || matches(r.v[i], s.mode, s.value)
        );
        filtered += before - rows.length;
        counts[n] = before - rows.length;
      } else if (s.op === 'sort') {
        if (!cols.length) throw Error('Choose sort columns in priority order.');
        const collator = new Intl.Collator('en', {
          numeric: true,
          sensitivity: 'base'
        });
        const numeric = cols.map((i) =>
          rows.every((r) => !r.v[i] || /^-?\d+(?:\.\d+)?$/.test(r.v[i]))
        );
        const ids = rows.map((r) => r.id);
        rows.sort((a, b) => {
          for (const [j, i] of cols.entries()) {
            const x = a.v[i],
              y = b.v[i];
            const delta =
              numeric[j] && x && y
                ? Number(x) - Number(y)
                : collator.compare(x, y);
            if (delta) return delta * (s.mode === 'desc' ? -1 : 1);
          }
          return 0;
        });
        counts[n] = rows.filter((r, i) => r.id !== ids[i]).length;
      } else if (s.op === 'shuffle') {
        let seed = s.seed ?? 137;
        for (let j = rows.length - 1; j > 0; j--) {
          seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
          const i = Math.floor((seed / 4294967296) * (j + 1));
          [rows[j], rows[i]] = [rows[i], rows[j]];
        }
        counts[n] = rows.length;
      } else if (['join', 'constant', 'split'].includes(s.op)) {
        const names =
          s.op === 'split'
            ? [s.name?.trim(), s.value?.trim()]
            : [s.name?.trim()];
        if (
          names.some((h) => !h || headers.includes(h)) ||
          new Set(names).size !== names.length
        )
          throw Error('Give each new column a unique name.');
        if (s.op === 'join' && cols.length < 2)
          throw Error('Select at least two columns.');
        if (s.op === 'split' && !s.find) throw Error('Enter a separator.');
        const src = s.op === 'split' ? index(s.column) : 0;
        if (
          headers.length + names.length > 100 ||
          (headers.length + names.length) * rows.length > 250000
        )
          throw Error('Adding columns exceeds the table limit.');
        headers.push(...(names as string[]));
        for (const r of rows) {
          const v = r.v[src],
            cut = s.op === 'split' ? v.indexOf(s.find!) : -1;
          const cells = !active(r)
            ? names.map(() => '')
            : s.op === 'constant'
              ? [s.value || '']
              : s.op === 'join'
                ? [cols.map((i) => r.v[i]).join(s.value ?? ' ')]
                : cut < 0
                  ? [v, '']
                  : [v.slice(0, cut), v.slice(cut + s.find!.length)];
          generated += cells.reduce((sum, v) => sum + v.length, 0);
          r.v.push(...cells);
          if (cells.some(Boolean)) counts[n]++;
          if (generated > 12000000)
            throw Error('Result too large. Reduce the number of rows.');
        }
      } else {
        const fields =
          s.op === 'trim' && !s.column
            ? headers.map((_, i) => i)
            : [index(s.column)];
        const fn = transformer(s);
        for (const r of rows) {
          if (!active(r)) continue;
          for (const i of fields) {
            const prev = r.v[i];
            if (s.op === 'flag') {
              if (!prev.trim()) {
                counts[n]++;
                flagged++;
              }
              continue;
            }
            const v = fn(prev);
            if (v === undefined) {
              invalid++;
              if (warnings.length < 5)
                warnings.push('Row ' + r.id + ' · ' + headers[i]);
              continue;
            }
            if (v !== prev) {
              generated += v.length;
              counts[n]++;
              r.v[i] = v;
            }
            if (generated > 12000000)
              throw Error('Result too large. Reduce the number of rows.');
          }
        }
      }
    }
  } catch (e) {
    problem =
      'Step ' +
      (at + 1) +
      ' · ' +
      (e instanceof Error ? e.message : 'Check the options.');
  }
  if (problem) return { ...baseline(grid), problem, schemas, counts };
  let missing = 0,
    changed = 0;
  for (const r of rows)
    r.v.forEach((v, i) => {
      if (!v.trim()) missing++;
      if (v !== grid[r.id][i]) changed++;
    });
  return {
    out: [headers, ...rows.map((r) => r.v)],
    indexes: rows.map((r) => r.id),
    changed,
    missing,
    invalid,
    flagged,
    removed,
    filtered,
    conflicts,
    counts,
    schemas,
    problem,
    warnings
  };
}
function baseline(grid: Grid) {
  return {
    out: grid,
    indexes: grid.slice(1).map((_, i) => i + 1),
    changed: 0,
    missing: 0,
    invalid: 0,
    flagged: 0,
    removed: 0,
    filtered: 0,
    conflicts: [] as Conflict[],
    warnings: [] as string[]
  };
}
