import type { Range } from './context';
import type { Grid } from './engine';
import { letter } from './Grid';

export function address(r: Range) {
  const start = letter(r.left) + (r.top + 1);
  return r.top === r.bottom && r.left === r.right
    ? start
    : start + ':' + letter(r.right) + (r.bottom + 1);
}

export function cellAction(
  prompt: string,
  grid: Grid,
  selection?: Range,
  scoped = false
) {
  const q = prompt
    .trim()
    .replace(/[.?]$/, '')
    .replace(/^(?:please |i want |can you |could you )+/i, '');
  const ref = q.match(
    /^(?:(?:set|change|update|clear|empty|make)\s+)?(?:(.*?)\s+cell\s+|cell\s+)?([a-z]{1,3}\d+|\d+[a-z]{1,3})(?:\s+(?:to|as|=)\s+(.+))?$/i
  );
  let target = selection;
  let raw: string | undefined;
  let fill = false;
  const blanks = q.match(
    /^(?:it has )?(?:(?:fill|change|set|replace)(?: all)? )?(?:the )?(?:empty|missing|blank) (?:cells|columns|values)(?:,? i want (?:that|them) to be changed)? (?:to|with) (.+)$/i
  );
  if (ref) {
    const [, head, coord, value] = ref;
    const left =
      [...coord.toUpperCase().replace(/\d/g, '')].reduce(
        (n, c) => n * 26 + c.charCodeAt(0) - 64,
        0
      ) - 1;
    const top = Number(coord.replace(/\D/g, '')) - 1;
    if (top < 1 || top >= grid.length || left >= grid[0].length)
      throw Error(
        'Choose a data cell inside the visible grid. Row 1 contains headings.'
      );
    if (head && grid[0][left].toLowerCase() !== head.toLowerCase())
      throw Error(
        'That address is in ' +
          grid[0][left] +
          '. Check the column and try again.'
      );
    if (
      scoped &&
      (!selection ||
        top < selection.top ||
        top > selection.bottom ||
        left < selection.left ||
        left > selection.right)
    )
      throw Error('That cell is outside the selection.');
    target = { grid, left, right: left, top, bottom: top };
    raw = /^(clear|empty) /i.test(q) ? 'null' : value;
  } else if (blanks) {
    raw = blanks[1];
    fill = true;
    if (!target && !scoped)
      target = {
        grid,
        top: 1,
        bottom: grid.length - 1,
        left: 0,
        right: grid[0].length - 1
      };
  } else {
    const change = q.match(
      /^(?:(?:set|change|update|make|replace)\s+)?(?:it|that|this|them|(?:the )?(?:selected )?(?:cells?|selection|values?))(?: to be changed| changed)? (?:to|with|as) (.+)$/i
    );
    if (change) raw = change[1];
    else if (
      /^(clear|empty) (it|this|(?:the )?(?:selected )?(cells?|selection))$/i.test(
        q
      )
    )
      raw = 'null';
    else if (selection && /^(?:set|change) to /i.test(q))
      raw = q.replace(/^(?:set|change) to /i, '');
    else return;
  }
  if (!target || target.grid !== grid)
    throw Error(
      'Select the cells to edit or specify an address, like “Set C5 to TBD”.'
    );
  if (!raw) return { target, ask: true as const };
  if (!/^("[^"]*"|'[^']*'|[^\s;]+)$/u.test(raw))
    throw Error(
      'Put multi-word values in quotes, for example “Set C5 to "Pending review"”.'
    );
  const value = /^(null|blank|empty)$/i.test(raw)
    ? ''
    : raw.replace(/^(["'])(.*)\1$/, '$2');
  return { target, value, fill, ask: false as const };
}

export function patchCells(
  data: Grid,
  ids: number[] | undefined,
  target: Range,
  value: string,
  fill: boolean
) {
  const { grid, top, bottom, left, right } = target;
  const copy = data.slice();
  let count = 0;
  for (let r = top; r <= bottom; r++) {
    const id = ids ? ids[r - 1] : r;
    for (let c = left; c <= right; c++) {
      const old = grid[r][c];
      if ((fill && old.trim()) || old === value) continue;
      if (!id || !data[id] || data[0][c] !== grid[0][c] || data[id][c] !== old)
        throw Error(
          'This cell is calculated by a recipe. Edit its source or adjust the recipe first.'
        );
      if (copy[id] === data[id]) copy[id] = data[id].slice();
      copy[id][c] = value;
      count++;
    }
  }
  return { copy, count };
}
