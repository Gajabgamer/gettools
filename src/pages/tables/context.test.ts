import { it, expect } from 'vitest';
import { attachment } from './context';
const grid = [
  ['ID', 'Status'],
  ['001', 'Done'],
  ['002', ''],
  ['003', 'Done']
];
it('shares no cells in private or summary context', () => {
  expect(attachment('private', grid)).toBeUndefined();
  expect(attachment('summary', grid)).toEqual({
    mode: 'summary',
    headers: grid[0],
    rowCount: 3,
    columns: [
      { missing: 0, numeric: 3, distinct: 3 },
      { missing: 1, numeric: 0, distinct: 1 }
    ]
  });
});
it('uses the visible grid for ranges and the whole preview only for full context', () => {
  const range = {
    grid: [grid[0], grid[2]],
    top: 1,
    bottom: 1,
    left: 0,
    right: 0
  };
  expect(attachment('selection', grid, range)).toEqual({
    mode: 'selection',
    headers: ['ID'],
    rows: [['002']]
  });
  expect(attachment('sheet', grid, range)?.rows).toEqual(grid.slice(1));
  expect(() => attachment('selection', grid)).toThrow();
});
it('blocks oversized requests rather than silently truncating', () => {
  expect(() => attachment('sheet', Array(2002).fill(grid[0]))).toThrow();
});
