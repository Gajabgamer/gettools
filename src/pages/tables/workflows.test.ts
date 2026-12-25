import { project, restore } from './workflows';
import { compare } from './engine';
import { describe, it, expect, vi } from 'vitest';
import {
  batchItem,
  append,
  validatePlan,
  localPlan,
  aiPlan,
  readRecipe,
  fromCells
} from './workflows';
import { parse, clean, empty } from './engine';
const headers = ['Code', 'Price', 'Status'];
const recipe = {
  version: 1 as const,
  name: 'Weekly',
  headers,
  key: 'Code',
  rules: { ...empty, trim: true, unique: true }
};
describe('repeatable table workflows', () => {
  it('uses named columns in a new order and rejects incompatible inputs', () => {
    expect(
      batchItem('Status,Price,Code\nok,39,0003\nok,39,0003', recipe).grid
    ).toEqual([headers, ['0003', '39', 'ok']]);
    expect(() => batchItem('Key,Status,Price\n01,x,23', recipe)).toThrow();
  });
  it('pairs sorted output with the correct original record', () => {
    const rules = localPlan(
      'trim; remove duplicates; sort by Code desc; flag missing Price; replace old with new in Status',
      headers
    );
    const result = clean(
      [headers, ['2', '12', 'old'], ['10', '', 'live']],
      rules
    );
    expect(result.indexes).toEqual([2, 1]);
    expect(result.out[2][2]).toBe('new');
    expect(result.flagged).toBe(1);
  });
  it('keeps quoted strings, newlines and identifiers through transfer', () => {
    const source = [headers, ['012', '2.00', 'NY, "open"\nlate']];
    expect(parse(fromCells(source), '\t')).toEqual(source);
    expect(append(source, source)).toEqual([...source, source[1]]);
  });
  it('rejects unsupported recipe steps, invalid versions and missing columns', () => {
    expect(readRecipe(JSON.stringify(recipe))).toEqual(recipe);
    expect(() => validatePlan({ price: 'Not a column' }, headers)).toThrow();
    expect(() => validatePlan({ unknown: true }, headers)).toThrow();
    expect(() =>
      readRecipe(JSON.stringify({ ...recipe, version: 3 }))
    ).toThrow();
    expect(() => localPlan('sort by unknown', headers)).toThrow();
  });
  it('validates an on-device proposal and closes its session', async () => {
    const destroy = vi.fn();
    vi.stubGlobal('LanguageModel', {
      availability: async () => 'available',
      create: async () => ({
        destroy,
        prompt: async () => '{"unique":true,"sort":"Code"}'
      })
    });
    try {
      expect((await aiPlan('sort and remove duplicates', headers)).sort).toBe(
        'Code'
      );
      expect(destroy).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

it('compares by a composite key without merging records', () => {
  const a = [
    ['ID', 'Size', 'Price'],
    ['99', 'S', '1'],
    ['99', 'L', '2']
  ];
  const b = [a[0], ['99', 'L', '4'], a[1]];
  expect(compare(a, b, 'ID', 'Size').totals).toEqual({
    added: 0,
    removed: 0,
    changed: 1,
    unchanged: 1
  });
});
it('round trips a portable snapshot and exports the chosen order', () => {
  const grid = [headers, ['0007', '3.90', 'ok']];
  const saved = restore(JSON.stringify({ grid, recipe }));
  expect(saved.grid).toEqual(grid);
  expect(project(grid, ['Status', 'Code'])).toEqual([
    ['Status', 'Code'],
    ['ok', '0007']
  ]);
});
it('sorts decimal amounts numerically', () => {
  expect(
    clean([['Cost'], ['1.2'], ['1.19'], ['-1.00']], { ...empty, sort: 'Cost' })
      .out
  ).toEqual([['Cost'], ['-1.00'], ['1.19'], ['1.2']]);
});
