import { it, expect } from 'vitest';
import { partition, suggestColumn, sheetRequest } from './worksheets';
const request = 'i need the complete and incomplete to be made in two sheets';
const grid = [
  ['ID', 'Progress'],
  ['001', 'Incomplete'],
  ['002', ' COMPLETE '],
  ['003', 'not completed'],
  ['004', 'pending'],
  ['005', '']
];
it('groups whole labels, retaining unknown and blank statuses', () => {
  expect(sheetRequest(request)).toBe(true);
  expect(suggestColumn(grid, request)).toBe('Progress');
  const groups = partition(grid, 'Progress', 'status');
  expect(groups.map((g) => g.name)).toEqual([
    'Complete',
    'Incomplete',
    'Review'
  ]);
  expect(groups.map((g) => g.rows.slice(1).map((r) => r[0]))).toEqual([
    ['002'],
    ['001', '003'],
    ['004', '005']
  ]);
  expect(partition(grid, '', 'blanks')[1].rows).toEqual([grid[0], grid[5]]);
});
it('sanitizes unique tab names and preserves original cells', () => {
  const groups = partition(
    [['Name'], ['a/b'], ['a:b'], ['History'], [''], ['Blank']],
    'Name',
    'values'
  );
  expect(new Set(groups.map((g) => g.name.toLowerCase())).size).toBe(5);
  expect(groups[0].rows[1][0]).toBe('a/b');
  expect(groups[0].name).toBe('a-b');
  expect(() => partition(grid, 'ID', 'status')).toThrow();
});
