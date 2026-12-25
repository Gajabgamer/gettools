import { askLocal } from './answers';
import { it, expect } from 'vitest';
import { execute, stepsOf, Step } from './pipeline';
import { localPlan } from './workflows';
const latest: Step = {
  op: 'dedupe',
  mode: 'latest',
  columns: ['ID'],
  column: 'Date'
};
it('uses actual dates while preserving ambiguous keys and invalid dates', () => {
  const h = ['ID', 'Date', 'Label'];
  const result = execute(
    [
      h,
      ['A', '2026-01-02', 'new'],
      ['A', '2026-01-01', 'old'],
      ['B', '2026-01-01', 'one'],
      ['B', '2026-01-01', 'two'],
      ['C', 'undated', 'a'],
      ['C', '2025-12-31', 'b'],
      ['', '2025-01-01', 'z'],
      ['', '2025-12-01', 'y']
    ],
    [latest]
  );
  expect(result.out.slice(1).map((r) => r[2])).toEqual([
    'new',
    'one',
    'two',
    'a',
    'b',
    'z',
    'y'
  ]);
  expect(result.conflicts).toHaveLength(2);
  expect(result.indexes).toEqual([1, 3, 4, 5, 6, 7, 8]);
});
it('requires a date and key', () => {
  expect(
    execute([['Date', 'ID']], [{ ...latest, columns: [] }]).problem
  ).toBeTruthy();
  expect(
    execute([['Date', 'ID']], [{ ...latest, column: 'Nope' }]).problem
  ).toBeTruthy();
});
it('parses 100 combinations of local instructions without losing order or heading bindings', () => {
  for (const h of [
    'Name',
    'Full Name',
    'Company',
    'Customer',
    'City',
    'Email',
    'Job Title',
    'Team',
    'Name 1',
    'Order ID'
  ]) {
    for (const cmd of [
      'uppercase',
      'lowercase',
      'title case',
      'sentence case',
      'flag missing'
    ]) {
      for (const mode of ['asc', 'desc']) {
        const plan = stepsOf(
          localPlan('trim; ' + cmd + ' ' + h + '; sort by ' + h + ' ' + mode, [
            h,
            'Status'
          ])
        );
        expect(plan.map((s) => s.op)).toEqual([
          'trim',
          cmd === 'flag missing' ? 'flag' : 'case',
          'sort'
        ]);
        expect(plan[1].column).toBe(h);
        expect(plan[2]).toEqual({ op: 'sort', columns: [h], mode });
      }
    }
  }
});

it('calculates on the preview without silently ignoring nonnumeric values', () => {
  const rows = [
    ['ID', 'Price'],
    ['0001', '20'],
    ['0002', '10'],
    ['0003', '']
  ];
  expect(askLocal(rows, 'How many Price are missing?')).toContain('1 blank');
  expect(askLocal(rows, 'average of Price')).toContain('15');
  expect(() => askLocal([...rows, ['4', 'pending']], 'sum Price')).toThrow();
});
