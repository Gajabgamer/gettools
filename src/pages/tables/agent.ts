import { clean, empty, Grid } from './engine';
import { answer } from './answers';
import { inspect } from './quality';
import { labels, Step, validateStep, tests, matches } from './pipeline';
import { partition, Part } from './worksheets';
import { defaults, detect, runPack } from './packs';
import { readTools, writeTools, outputTools } from './agentTools.mjs';

export type Call = Omit<Step, 'op'> & {
  op: string;
  range?: string;
  row?: number;
  limit?: number;
  fields?: Record<string, string>;
};
export type Proposal = { message: string; steps: Call[] };
export type Mode = 'smart' | 'full';
export type Source = {
  grid: Grid;
  selection?: string;
  other?: Grid;
  keys: string[];
};
export function profile({ grid, selection, other, keys }: Source) {
  const q = inspect(grid, keys);
  return {
    headers: grid[0],
    rows: grid.length - 1,
    types: q.types,
    selection,
    keys: keys.filter(Boolean),
    jsonColumns: detect(grid),
    issues: Object.fromEntries(Array.from(q.issues, ([k, v]) => [k, v.size])),
    flaggedRows: q.affected,
    secondHeaders: other?.[0],
    secondRows: other ? other.length - 1 : undefined
  };
}
function column(g: Grid, h?: string) {
  const i = g[0].indexOf(h || '');
  if (i < 0) throw Error('Choose an exact column heading.');
  return i;
}
export function observe(g: Grid, s: Call, mode: Mode) {
  if (!Object.hasOwn(readTools, s.op)) throw Error('Unknown inspection tool.');
  if (s.op === 'metric') return answer(g, s.mode || '', s.column || '');
  if (s.op !== 'profile' && mode !== 'full')
    throw Error('Row access disabled. Use counts and metrics.');
  if (s.op === 'profile' || s.op === 'read') {
    const fields = s.columns ?? (s.column ? [s.column] : g[0].slice(0, 12));
    if (!Array.isArray(fields) || !fields.length || fields.length > 12)
      throw Error('Choose 1 to 12 headings.');
    const indices = fields.map((h) => column(g, h));
    if (s.op === 'profile')
      return indices.map((i) => {
        let missing = 0,
          numeric = 0,
          spaces = 0;
        const seen = new Set<string>();
        for (let r = 1; r < g.length; r++) {
          const v = g[r][i].trim();
          if (!v) missing++;
          else seen.add(v);
          if (/^[+-]?\d+(\.\d+)?$/.test(v)) numeric++;
          if (v !== g[r][i]) spaces++;
        }
        return {
          column: g[0][i],
          missing,
          numeric,
          spaces,
          distinct: seen.size
        };
      });
    const row = Number(s.row ?? 2),
      limit = Number(s.limit ?? 5);
    if (
      !Number.isInteger(row) ||
      row < 2 ||
      row > g.length ||
      !Number.isInteger(limit) ||
      limit < 1
    )
      throw Error('Check the row number and limit.');
    return {
      fields,
      row,
      rows: g
        .slice(row - 1, row - 1 + Math.min(12, limit))
        .map((r) => indices.map((i) => r[i].slice(0, 100)))
    };
  }
  const i = column(g, s.column);
  if (s.op === 'search') {
    if (!s.find || typeof s.find !== 'string')
      throw Error('Specify search text.');
    const found = [];
    for (let r = 1; r < g.length && found.length < 10; r++)
      if (g[r][i].toLowerCase().includes(s.find.toLowerCase()))
        found.push([r + 1, g[r][i].slice(0, 120)]);
    return found;
  }
  const counts = new Map<string, number>();
  for (let r = 1; r < g.length; r++)
    counts.set(g[r][i], (counts.get(g[r][i]) || 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([v, n]) => [v.slice(0, 120), n]);
}
export function bounds(text: string, g: Grid) {
  const parts = text.toUpperCase().split(':');
  if (parts.length > 2) throw Error('Use one rectangular range.');
  const points = parts.map((p) => {
    const m = /^([A-Z]{1,2})(\d+)$/.exec(p);
    if (!m) throw Error('Use an A1 address.');
    const c = [...m[1]].reduce((v, k) => 26 * v + k.charCodeAt(0) - 64, 0) - 1,
      r = +m[2] - 1;
    if (c >= g[0].length || r < 1 || r >= g.length)
      throw Error('Address outside the data rows.');
    return { r, c };
  });
  const a = points[0],
    b = points[1] || a;
  if (a.c > b.c || a.r > b.r) throw Error('Reversed range.');
  return { a, b };
}
export function validateCalls(steps: Call[], source: Source) {
  if (!Array.isArray(steps) || steps.length < 1 || steps.length > 12)
    throw Error('Use 1–12 tools.');
  let heads = source.grid[0].slice(),
    moved = false;
  for (const s of steps) {
    if (typeof s?.op !== 'string' || !Object.hasOwn(writeTools, s.op))
      throw Error('Unsupported tool.');
    const { op } = s;
    if (
      s.columns &&
      (!Array.isArray(s.columns) || s.columns.some((h) => !heads.includes(h)))
    )
      throw Error('Check column headings.');
    if (s.column && !heads.includes(s.column)) throw Error('Unknown column.');
    if (
      s.when &&
      (!heads.includes(s.when) ||
        !tests.includes(s.test || '') ||
        (!['empty', 'not empty'].includes(s.test!) &&
          typeof s.match !== 'string'))
    )
      throw Error('Check the condition.');
    if ((s.test || s.match) && !s.when)
      throw Error('Conditional edits need a when heading.');
    if (!Object.hasOwn(labels, op)) {
      const allowed =
        op === 'assign'
          ? ['column', 'value', 'when', 'test', 'match']
          : op === 'rangeTransform'
            ? ['range', 'mode', 'value']
            : op === 'edit'
              ? ['range', 'value']
              : op === 'calculate'
                ? ['columns', 'mode', 'name']
                : ['fields', 'column', 'mode'];
      if (Object.keys(s).some((k) => k !== 'op' && !allowed.includes(k)))
        throw Error('Unsupported parameters for ' + op);
    }
    if (outputTools.includes(op)) {
      if (steps.at(-1) !== s) throw Error('Workbook export must be last.');
      if (op === 'ledger' && !source.other)
        throw Error('Load a second table for reconciliation.');
      if (
        s.fields &&
        Object.values(s.fields).some((x) => typeof x !== 'string')
      )
        throw Error('Check field mapping.');
      if (
        op === 'sheets' &&
        (!['values', 'status', 'blanks'].includes(s.mode || '') ||
          (!s.column && s.mode !== 'blanks'))
      )
        throw Error('Specify grouping mode and column.');
      if (
        op === 'json' &&
        (!s.column ||
          !['all', 'count', 'first', 'last'].includes(s.mode || 'all'))
      )
        throw Error('Specify JSON column and extraction mode.');
    } else if (op === 'assign') {
      if (
        !s.column ||
        !s.when ||
        typeof s.value !== 'string' ||
        s.value.length > 500
      )
        throw Error(
          'Conditional assignment needs column, value and condition.'
        );
    } else if (op === 'edit' || op === 'rangeTransform') {
      if (
        moved ||
        (op === 'rangeTransform' &&
          !['upper', 'lower', 'trim', 'fill'].includes(s.mode || '')) ||
        ((op === 'edit' || s.mode === 'fill') &&
          (typeof s.value !== 'string' || s.value.length > 500)) ||
        typeof s.range !== 'string'
      )
        throw Error('Use edit before moving rows with range and value.');
      bounds(
        s.range === 'selection' ? source.selection || '' : s.range,
        source.grid
      );
    } else if (op === 'calculate') {
      if (
        !s.name?.trim() ||
        heads.includes(s.name) ||
        s.columns?.length !== 2 ||
        !['add', 'subtract', 'multiply', 'divide'].includes(s.mode || '')
      )
        throw Error('Use two numeric columns, a mode and a new heading.');
      heads.push(s.name);
    } else {
      if (s.off !== undefined || s.seed !== undefined || s.range !== undefined)
        throw Error('Unexpected step options.');
      if (op === 'dedupe' && s.mode && !['review', 'latest'].includes(s.mode))
        throw Error('Use review or latest for duplicates.');
      if (['sort', 'filter', 'dedupe'].includes(op)) moved = true;
      if (['case', 'sort', 'filter', 'date', 'money'].includes(op) && !s.mode)
        throw Error('Provide mode for ' + op);
      if (
        [
          'fill',
          'replace',
          'prefix',
          'suffix',
          'constant',
          'regex',
          'date'
        ].includes(op) &&
        typeof s.value !== 'string'
      )
        throw Error('Provide a value for ' + op);
      if (s.columns?.length && !['join', 'sort', 'dedupe'].includes(op))
        throw Error('Use one column per operation.');
      if (
        op === 'filter' &&
        !['empty', 'not empty'].includes(s.mode!) &&
        typeof s.value !== 'string'
      )
        throw Error('Provide a filter value.');
      if (op === 'dedupe' && s.column && s.mode !== 'latest')
        throw Error('Use columns for deduplication keys.');
      if (s.column && ['sort', 'join'].includes(op))
        throw Error('Use columns instead of column.');
      validateStep(s as Step);
      const result = clean([heads], { ...empty, steps: [s as Step] });
      if (result.problem) throw Error(result.problem);
      heads = result.out[0];
    }
  }
}
export type Report = {
  grid: Grid;
  parts?: Part[];
  stats: { op: string; affected: number; invalid: number; rows: number }[];
  beforeFlagged: number;
  changed: number;
  removed: number;
  moved: number;
  examples: string[];
  after: ReturnType<typeof profile>;
};
export function executePlan(
  source: Source,
  steps: Call[],
  progress?: (n: number) => void
): Report {
  validateCalls(steps, source);
  let grid = source.grid,
    ids = grid.slice(1).map((_, i) => i + 1),
    parts: Part[] | undefined;
  const stats: Report['stats'] = [];
  for (const [n, s] of steps.entries()) {
    progress?.(n);
    let affected = 0,
      invalid = 0;
    const original = grid;
    if (s.op === 'assign') {
      const c = column(grid, s.column),
        condition = column(grid, s.when);
      if (grid.length * s.value!.length > 12000000)
        throw Error('Assignment too large.');
      grid = grid.map((row, i) => {
        if (
          !i ||
          !matches(row[condition], s.test, s.match) ||
          row[c] === s.value
        )
          return row;
        const copy = row.slice();
        copy[c] = s.value!;
        affected++;
        return copy;
      });
    } else if (s.op === 'edit' || s.op === 'rangeTransform') {
      const { a, b } = bounds(
        s.range === 'selection' ? source.selection! : s.range!,
        grid
      );
      if ((b.r - a.r + 1) * (b.c - a.c + 1) * (s.value?.length ?? 0) > 12000000)
        throw Error('Edit too large.');
      grid = grid.slice();
      for (let r = a.r; r <= b.r; r++) {
        grid[r] = grid[r].slice();
        for (let c = a.c; c <= b.c; c++) {
          const old = grid[r][c];
          const v =
            s.mode === 'upper'
              ? old.toUpperCase()
              : s.mode === 'lower'
                ? old.toLowerCase()
                : s.mode === 'trim'
                  ? old.trim()
                  : s.mode === 'fill' && old.trim()
                    ? old
                    : s.value!;
          if (old !== v) affected++;
          grid[r][c] = v;
        }
      }
    } else if (s.op === 'calculate') {
      const [i, j] = s.columns!.map((h) => column(grid, h));
      grid = grid.map((row, r) => {
        if (!r) return [...row, s.name!];
        const a = row[i].trim(),
          b = row[j].trim();
        if (!a || !b) return [...row, ''];
        const value =
          s.mode === 'add'
            ? +a + +b
            : s.mode === 'subtract'
              ? +a - +b
              : s.mode === 'multiply'
                ? +a * +b
                : +a / +b;
        if (
          ![a, b].every((x) => /^[+-]?\d+(\.\d+)?$/.test(x)) ||
          !Number.isFinite(value) ||
          Math.abs(value) > Number.MAX_SAFE_INTEGER
        )
          throw Error(
            'Non-numeric, unsafe or undefined calculation at row ' + (r + 1)
          );
        affected++;
        return [...row, String(Number(value.toPrecision(15)))];
      });
    } else if (s.op === 'sheets') {
      parts = partition(grid, s.column || '', s.mode!);
      affected = parts.reduce((n, p) => n + p.rows.length - 1, 0);
      if (affected !== grid.length - 1)
        throw Error('Row reconciliation failed.');
    } else if (outputTools.includes(s.op)) {
      const result = runPack({
        grid,
        ids,
        other: source.other,
        config: {
          kind: s.op as 'json' | 'sku' | 'ledger',
          mode: s.mode || 'all',
          fields: {
            ...defaults(grid[0]),
            ...defaults(source.other?.[0] || [], 'other_'),
            ...s.fields,
            ...(s.op === 'json' ? { json: s.column! } : {})
          }
        }
      });
      parts = result.parts;
      affected = parts.length;
      invalid = result.issues;
    } else {
      const result = clean(grid, { ...empty, steps: [s as Step] });
      if (result.problem) throw Error(result.problem);
      if (result.conflicts.some((c) => !c.decision))
        throw Error(
          'Conflicting keys require review. Preserve conflicting records.'
        );
      grid = result.out;
      ids = result.indexes.map((i) => ids[i - 1]);
      affected = result.counts[0];
      invalid = result.invalid;
    }
    if (
      grid.length < 2 ||
      grid[0].length > 100 ||
      grid[0].length * (grid.length - 1) > 250000 ||
      grid.some((r) => r.length !== grid[0].length)
    )
      throw Error('Empty or invalid table dimensions.');
    if (!['dedupe', 'filter'].includes(s.op) && grid.length !== original.length)
      throw Error('Unexpected row loss.');
    stats.push({ op: s.op, affected, invalid, rows: grid.length - 1 });
  }
  const examples: string[] = [];
  let changed = 0,
    moved = 0,
    size = 0;
  const sourceOrder = ids.slice().sort((a, b) => a - b);
  ids.forEach((id, i) => {
    if (id !== sourceOrder[i]) moved++;
    grid[i + 1].forEach((v, c) => {
      size += v.length;
      if (v !== source.grid[id][c]) {
        changed++;
        if (examples.length < 6)
          examples.push(
            'Row ' +
              (id + 1) +
              ' · ' +
              grid[0][c] +
              ' · ' +
              JSON.stringify(source.grid[id][c]?.slice(0, 60) ?? '') +
              ' → ' +
              JSON.stringify(v.slice(0, 60))
          );
      }
    });
  });
  if (size > 12000000 || new Set(ids).size !== ids.length)
    throw Error('Output too large or identity check failed.');
  return {
    grid,
    parts,
    stats,
    changed,
    moved,
    examples,
    beforeFlagged: inspect(source.grid, source.keys).affected,
    removed: source.grid.length - grid.length,
    after: profile({ ...source, grid, selection: undefined })
  };
}
