import type { Grid } from './engine';
export type Range = {
  grid: Grid;
  top: number;
  bottom: number;
  left: number;
  right: number;
};
export type Mode = 'private' | 'summary' | 'selection' | 'sheet';
export function attachment(mode: Mode, grid: Grid, range?: Range) {
  if (mode === 'private') return;
  if (mode === 'summary') {
    const columns = grid[0].map((_, i) => {
      let missing = 0,
        numeric = 0;
      const seen = new Set<string>();
      for (let row = 1; row < grid.length; row++) {
        const cell = grid[row][i].trim();
        if (!cell) missing++;
        else {
          seen.add(cell);
          if (/^-?\d+(?:\.\d+)?$/.test(cell)) numeric++;
        }
      }
      return { missing, numeric, distinct: seen.size };
    });
    return { mode, headers: grid[0], rowCount: grid.length - 1, columns };
  }
  if (mode === 'selection' && !range)
    throw Error('Select cells in the grid first.');
  const {
    grid: source,
    top,
    bottom,
    left,
    right
  } = mode === 'selection'
    ? range!
    : {
        grid,
        top: 1,
        bottom: grid.length - 1,
        left: 0,
        right: grid[0].length - 1
      };
  if (
    top < 1 ||
    bottom < top ||
    bottom >= source.length ||
    left < 0 ||
    right < left ||
    right >= source[0].length
  )
    throw Error('Select at least one data cell.');
  if ((bottom - top + 1) * (right - left + 1) > 4000)
    throw Error(
      'Over 4,000 cells. Select a smaller range or use Smart context.'
    );
  return {
    mode,
    headers: source[0].slice(left, right + 1),
    rows: source.slice(top, bottom + 1).map((r) => r.slice(left, right + 1))
  };
}
