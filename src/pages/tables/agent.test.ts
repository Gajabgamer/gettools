// @vitest-environment node
import { afterEach, describe, it, expect, vi } from 'vitest';
import {
  executePlan,
  observe,
  profile,
  validateCalls,
  Source,
  Call
} from './agent';
import { loop } from './agentLoop';
const source: Source = {
  grid: [
    ['ID', 'Depot', 'Qty', 'Cost'],
    ['A', 'north ', '2', '4'],
    ['B', 'west', '5', '7'],
    ['C', 'west', '2', '2']
  ],
  keys: ['ID'],
  selection: 'B2:B3'
};
const input = JSON.stringify(source);
const opts = {
  source,
  history: [],
  mode: 'smart' as const,
  signal: new AbortController().signal,
  event: () => {},
  instruction: 'Prepare a report'
};
afterEach(() => {
  vi.unstubAllGlobals();
  expect(JSON.stringify(source)).toBe(input);
});
describe('Spreadsheet agent', () => {
  it('keeps values local in smart mode', () => {
    expect(JSON.stringify(profile(source))).not.toContain('north');
    for (const op of ['read', 'frequencies', 'search'])
      expect(() =>
        observe(source.grid, { op, column: 'Depot' }, 'smart')
      ).toThrow();
    expect(
      observe(
        source.grid,
        { op: 'read', columns: ['Depot'], row: 3, limit: 1 },
        'full'
      )
    ).toEqual({ fields: ['Depot'], row: 3, rows: [['west']] });
  });
  it('executes scoped edits, calculations and sort in order', () => {
    const result = executePlan(source, [
      { op: 'rangeTransform', mode: 'upper', range: 'selection' },
      {
        op: 'assign',
        column: 'Depot',
        when: 'Cost',
        test: 'greater than',
        match: '5',
        value: 'VIP'
      },
      {
        op: 'calculate',
        columns: ['Cost', 'Qty'],
        name: 'Amount',
        mode: 'multiply'
      },
      { op: 'sort', columns: ['Amount'], mode: 'desc' }
    ]);
    expect(result.grid.slice(1).map((r) => [r[1], r[4]])).toEqual([
      ['VIP', '35'],
      ['NORTH ', '8'],
      ['west', '4']
    ]);
    expect(result.changed).toBe(5);
    expect(result.moved).toBe(2);
  });
  it('reconciles grouped worksheet rows without losing data', () => {
    const { parts } = executePlan(source, [
      { op: 'trim' },
      { op: 'sheets', column: 'Depot', mode: 'values' }
    ]);
    expect(parts?.map((p) => p.rows.length)).toEqual([2, 3]);
  });
  it('blocks unsafe, unknown, ambiguous or out-of-scope operations', () => {
    const bad: Call[] = [
      { op: 'eval' },
      { op: 'edit', range: 'C1', value: 'x' },
      { op: 'case', mode: 'upper', column: 'Imaginary' },
      { op: 'trim', columns: ['Depot'] },
      { op: 'dedupe', mode: 'first' },
      { op: 'assign', column: 'Qty', value: '2' },
      { op: 'filter', column: 'Qty', mode: 'equals' },
      { op: 'ledger' },
      { op: 'edit', range: 'C5', value: 'x' }
    ];
    for (const s of bad) expect(() => validateCalls([s], source)).toThrow();
    expect(() =>
      validateCalls(
        [
          { op: 'sort', columns: ['ID'], mode: 'desc' },
          { op: 'edit', range: 'selection', value: 'x' }
        ],
        source
      )
    ).toThrow();
  });
  it('stops on conflicting keys and invalid calculations', () => {
    expect(() =>
      executePlan(source, [
        { op: 'dedupe', columns: ['Depot'], mode: 'review' }
      ])
    ).toThrow(/Conflicting/);
    expect(() =>
      executePlan(source, [
        { op: 'calculate', name: 'Bad', columns: ['Qty', 'Depot'], mode: 'add' }
      ])
    ).toThrow();
  });
  it('feeds tool errors back and accepts a corrected proposal without executing it', async () => {
    const raw = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          kind: 'inspect',
          message: '',
          steps: [{ op: 'read', column: 'Depot' }]
        })
      )
      .mockResolvedValueOnce(
        Response.json({
          kind: 'plan',
          message: '',
          steps: [{ op: 'trim', column: 'Invalid' }]
        })
      )
      .mockResolvedValueOnce(
        Response.json({
          kind: 'plan',
          message: 'Trim',
          steps: [{ op: 'trim', column: 'Depot' }]
        })
      );
    vi.stubGlobal('fetch', raw);
    expect((await loop(opts)).steps[0].column).toBe('Depot');
    expect(raw.mock.calls[2][1].body).toContain('Row access disabled');
    expect(raw.mock.calls[2][1].body).toContain('Unknown column');
    expect(raw.mock.calls[2][1].body).not.toContain('north');
  });
  it('never submits verification samples or worksheet names in smart mode', async () => {
    const steps = [
      { op: 'trim' },
      { op: 'sheets', column: 'Depot', mode: 'values' }
    ];
    const report = executePlan(source, steps);
    const raw = vi
      .fn()
      .mockResolvedValue(
        Response.json({ kind: 'verified', message: 'Done', steps: [] })
      );
    vi.stubGlobal('fetch', raw);
    await loop({ ...opts, report, proposal: { steps, message: 'Group' } });
    expect(raw.mock.calls[0][1].body).not.toContain('north');
    expect(raw.mock.calls[0][1].body).toContain('worksheetSizes');
  });
  it('stops before a cancelled request', async () => {
    const ctrl = new AbortController();
    ctrl.abort();
    const raw = vi.fn();
    vi.stubGlobal('fetch', raw);
    await expect(loop({ ...opts, signal: ctrl.signal })).rejects.toThrow();
    expect(raw).not.toHaveBeenCalled();
  });
});
