import { useRef, useState, useEffect } from 'react';
import type { Grid } from './engine';
import type { Step } from './pipeline';
export const letter = (n: number): string =>
  (n >= 26 ? letter(Math.floor(n / 26) - 1) : '') +
  String.fromCharCode(65 + (n % 26));
export function Spreadsheet({
  rows,
  json = [],
  pack,
  locate,
  raw,
  ids,
  change,
  add,
  ask,
  select,
  jump
}: {
  json?: string[];
  pack?: (column: string, mode: string) => void;
  locate?: number;
  rows: Grid;
  raw: Grid;
  ids: number[];
  change?: (r: number, c: number, values: Grid) => void;
  add: (s: Step) => void;
  ask: () => void;
  select: (s: string[], range: import('./context').Range) => void;
  jump: number;
}) {
  const host = useRef<HTMLDivElement>(null),
    bar = useRef<HTMLInputElement>(null);
  const [pos, set] = useState([1, 0, 1, 0]),
    [widths, size] = useState<Record<number, number>>({}),
    [top, scroll] = useState(0),
    [height, measure] = useState(700);
  const [row, col, end, last] = pos;
  const r = Math.min(row, rows.length - 1),
    c = Math.min(col, rows[0].length - 1);
  const width = (i: number) => widths[i] || 160;
  const a = Math.max(1, Math.min(r, end)),
    b = Math.min(rows.length - 1, Math.max(r, end)),
    x = Math.min(c, last),
    y = Math.min(rows[0].length - 1, Math.max(c, last));
  function move(i: number, j: number, extend = false, follow = true) {
    i = Math.max(1, Math.min(rows.length - 1, i));
    j = Math.max(0, Math.min(rows[0].length - 1, j));
    set(extend ? [r, c, i, j] : [i, j, i, j]);
    select(
      rows[0].slice(
        extend ? Math.min(c, j) : j,
        1 + (extend ? Math.max(c, j) : j)
      ),
      {
        grid: rows,
        top: extend ? Math.min(r, i) : i,
        bottom: extend ? Math.max(r, i) : i,
        left: extend ? Math.min(c, j) : j,
        right: extend ? Math.max(c, j) : j
      }
    );
    const h = host.current;
    if (!h || !follow) return;
    const left = rows[0].slice(0, j).reduce((v, _, k) => v + width(k), 0);
    if (left < h.scrollLeft) h.scrollLeft = left;
    else if (left + width(j) > h.scrollLeft + h.clientWidth - 50)
      h.scrollLeft = left + width(j) - h.clientWidth + 50;
    if ((i - 1) * 32 < h.scrollTop) h.scrollTop = (i - 1) * 32;
    else if (i * 32 > h.scrollTop + h.clientHeight - 64)
      h.scrollTop = i * 32 - h.clientHeight + 64;
  }
  useEffect(() => {
    const o = new ResizeObserver(([e]) => measure(e.contentRect.height));
    o.observe(host.current!);
    return () => o.disconnect();
  }, []);
  const different = (i: number, j: number) =>
    raw[ids[i - 1]]?.[j] !== rows[i][j];
  useEffect(() => {
    if (locate) {
      const i = ids.indexOf(locate - 1);
      if (i >= 0) move(i + 1, 0);
      return;
    }
    if (!jump) return;
    for (let i = 1; i < rows.length; i++) {
      const j = rows[i].findIndex((_, k) => different(i, k));
      if (j >= 0) {
        move(i, j);
        return;
      }
    }
    move(1, 0);
    // A jump is an explicit command. Recomputing a preview must not move focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jump, locate]);
  const start = Math.max(1, Math.floor(top / 32) - 3),
    stop = Math.min(rows.length, start + Math.ceil(height / 32) + 8);
  const value = rows[r]?.[c] ?? '';
  const selected = () => rows.slice(a, b + 1).map((v) => v.slice(x, y + 1));
  const cells = (b - a + 1) * (y - x + 1);
  const nums = cells > 1 && cells <= 50000 ? selected().flat() : [];
  function edit(v?: string) {
    if (!change || !r) return;
    bar.current!.focus();
    bar.current!.select();
    if (v !== undefined) bar.current!.value = v;
  }
  return (
    <>
      <div className="ts-value">
        <b>
          {letter(c)}
          {r + 1}
        </b>
        <input
          key={JSON.stringify([c, r, value])}
          ref={bar}
          aria-label="Cell value"
          readOnly={!change || !r}
          defaultValue={value}
          onBlur={(e) => {
            if (change && r && e.target.value !== value)
              change(r, c, [[e.target.value]]);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') e.currentTarget.value = value;
            if (['Escape', 'Enter'].includes(e.key)) host.current?.focus();
          }}
        />
        {nums.length > 0 && nums.every((n) => /^-?\d+(\.\d+)?$/.test(n)) && (
          <small>
            Sum {nums.reduce((v, n) => v + Number(n), 0).toLocaleString()} · Avg{' '}
            {(nums.reduce((v, n) => v + Number(n), 0) / cells).toLocaleString()}
          </small>
        )}
      </div>
      <div
        className="ts-sheet"
        tabIndex={0}
        ref={host}
        aria-label="Spreadsheet"
        onScroll={(e) => scroll(e.currentTarget.scrollTop)}
        onCopy={(e) => {
          e.preventDefault();
          e.clipboardData.setData(
            'text/plain',
            selected()
              .map((v) => v.join('\t'))
              .join('\n')
          );
        }}
        onPaste={(e) => {
          if (!change || !r) return;
          e.preventDefault();
          change(
            r,
            c,
            e.clipboardData
              .getData('text/plain')
              .replace(/\r/g, '')
              .replace(/\n$/, '')
              .split('\n')
              .map((v) => v.split('\t'))
          );
        }}
        onKeyDown={(e) => {
          if (e.target !== host.current || e.ctrlKey || e.metaKey) return;
          const k = e.key;
          if (
            k.startsWith('Arrow') ||
            (k === 'Tab' && !e.shiftKey && c < rows[0].length - 1)
          ) {
            e.preventDefault();
            move(
              (e.shiftKey ? end : r) +
                (k === 'ArrowUp' ? -1 : k === 'ArrowDown' ? 1 : 0),
              (e.shiftKey ? last : c) +
                (k === 'ArrowLeft'
                  ? -1
                  : k === 'ArrowRight' || k === 'Tab'
                    ? 1
                    : 0),
              e.shiftKey
            );
          } else if (k === 'Enter' || k === 'F2') edit();
          else if (k.length === 1 && change) {
            e.preventDefault();
            edit(k);
          }
        }}
      >
        <table style={{ width: rows[0].reduce((v, _, i) => v + width(i), 48) }}>
          <thead>
            <tr>
              <th>#</th>
              {rows[0].map((h, i) => (
                <th
                  key={i}
                  style={{ width: width(i) }}
                  className={c === i ? 'ts-active' : ''}
                  onClick={() => {
                    move(1, i);
                    set([1, i, rows.length - 1, i]);
                    select([h], {
                      grid: rows,
                      top: 1,
                      bottom: rows.length - 1,
                      left: i,
                      right: i
                    });
                  }}
                >
                  {letter(i)}
                  <span
                    className="ts-resize"
                    onClick={(e) => e.stopPropagation()}
                    onDoubleClick={() =>
                      size({
                        ...widths,
                        [i]: Math.min(
                          460,
                          Math.max(
                            110,
                            ...rows
                              .slice(0, 500)
                              .map((v) => v[i].length * 8 + 42)
                          )
                        )
                      })
                    }
                    onPointerDown={(e) => {
                      const left = e.clientX,
                        w = width(i);
                      e.currentTarget.setPointerCapture(e.pointerId);
                      e.currentTarget.onpointermove = (v) => {
                        if (v.buttons)
                          size({
                            ...widths,
                            [i]: Math.min(
                              700,
                              Math.max(95, w + v.clientX - left)
                            )
                          });
                      };
                    }}
                  />
                </th>
              ))}
            </tr>
            <tr>
              <th>1</th>
              {rows[0].map((h, i) => (
                <th key={i} title={h}>
                  <select
                    aria-label={'Actions for ' + h}
                    value=""
                    onChange={(e) => {
                      const mode = e.target.value;
                      move(1, i);
                      if (mode.startsWith('json:')) pack?.(h, mode.slice(5));
                      else if (mode === 'ask') ask();
                      else if (mode === 'empty' || mode === 'not empty')
                        add({ op: 'filter', column: h, mode });
                      else add({ op: 'sort', columns: [h], mode });
                    }}
                  >
                    <option value="">⌄</option>
                    <option value="asc">Sort ascending</option>
                    <option value="desc">Sort descending</option>
                    <option value="not empty">Keep filled</option>
                    <option value="empty">Keep empty</option>
                    {json.includes(h) && (
                      <optgroup label="JSON tools">
                        <option value="json:count">Count items</option>
                        <option value="json:first">
                          Extract keys · first item
                        </option>
                        <option value="json:all">Expand to rows</option>
                      </optgroup>
                    )}
                    <option value="ask">Ask Tables</option>
                  </select>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {start > 1 && <tr style={{ height: (start - 1) * 32 }} />}
            {rows.slice(start, stop).map((v, k) => {
              const i = k + start;
              return (
                <tr key={i}>
                  <td>{i + 1}</td>
                  {v.map((s, j) => (
                    <td
                      key={j}
                      title={s}
                      className={[
                        different(i, j) ? 'ts-diff' : '',
                        i >= a && i <= b && j >= x && j <= y ? 'ts-mark' : '',
                        i === r && j === c ? 'ts-cursor' : ''
                      ].join(' ')}
                      onMouseDown={(e) => {
                        if (e.button) return;
                        e.preventDefault();
                        host.current?.focus();
                        move(i, j, e.shiftKey, false);
                      }}
                      onMouseEnter={(e) => {
                        if (e.buttons === 1) move(i, j, true, false);
                      }}
                      onDoubleClick={() => edit()}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        move(i, j);
                        ask();
                      }}
                    >
                      {s}
                    </td>
                  ))}
                </tr>
              );
            })}
            {stop < rows.length && (
              <tr style={{ height: (rows.length - stop) * 32 }} />
            )}
          </tbody>
        </table>
        {rows.length === 1 && <p>No matching rows</p>}
      </div>
    </>
  );
}
