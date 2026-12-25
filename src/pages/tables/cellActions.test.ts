import { describe, expect, it } from 'vitest';
import { address, cellAction, patchCells } from './cellActions';

const grid = [
  ['ID', 'Price'],
  ['1', '-'],
  ['2', ''],
  ['3', '-']
];
const single = { grid, top: 3, bottom: 3, left: 1, right: 1 };
describe('Local cell edits', () => {
  it('resolves reversed addresses without treating them as replacement text', () => {
    expect(cellAction('price cell 4b', grid)).toEqual({
      target: single,
      ask: true
    });
    expect(address(single)).toBe('B4');
    expect(cellAction('Set B4 to TBD', grid)).toMatchObject({
      value: 'TBD',
      target: single
    });
  });
  it('separates empty CSV fields and literal null', () => {
    expect(
      cellAction('i want it to be changed to null', grid, single)
    ).toMatchObject({ value: '' });
    expect(cellAction('Set it to "null"', grid, single)).toMatchObject({
      value: 'null'
    });
  });
  it('rejects headers, stale ranges, mismatched columns and out-of-scope targets', () => {
    for (const q of ['clear B1', 'clear B20', 'ID cell B4', 'clear B2'])
      expect(() => cellAction(q, grid, single, true)).toThrow();
    expect(() => cellAction('clear it', grid.slice(), single)).toThrow();
  });
  it('uses source row identities in a sorted, filtered view', () => {
    const view = [grid[0], grid[3], grid[1]];
    const result = patchCells(
      grid,
      [3, 1],
      { ...single, grid: view, top: 1, bottom: 1 },
      '',
      false
    );
    expect(result.copy.map((r) => r[1])).toEqual(['Price', '-', '', '']);
    expect(grid[3][1]).toBe('-');
    expect(result.count).toBe(1);
  });
  it('only fills blank cells within a range', () => {
    const result = patchCells(
      grid,
      undefined,
      { ...single, top: 1 },
      'TBD',
      true
    );
    expect(result.copy.map((r) => r[1])).toEqual(['Price', '-', 'TBD', '-']);
    expect(result.count).toBe(1);
  });
});
