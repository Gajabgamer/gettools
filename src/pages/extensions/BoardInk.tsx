import React, { useState, useRef, useEffect } from 'react';
import {
  BrushOutlined,
  CreateOutlined,
  BorderColorOutlined,
  DrawOutlined,
  AutoFixNormalOutlined,
  FlareRounded,
  CloseRounded,
  TuneRounded,
  RotateRightRounded,
  ContentCopyRounded,
  LockOutlined,
  LockOpenRounded,
  FlipToFrontRounded,
  FlipToBackRounded
} from '@mui/icons-material';
import { Popover } from '@mui/material';
import type { Rect } from './NoteWorkspace';
import './ink.css';
type Point = [number, number, number];
const brushes = {
  Pen: CreateOutlined,
  Pencil: DrawOutlined,
  Marker: BrushOutlined,
  Highlighter: BorderColorOutlined,
  Eraser: AutoFixNormalOutlined,
  Laser: FlareRounded
};
export type Brush = keyof typeof brushes;
export type Ink = {
  points: Point[];
  color: string;
  width: number;
  opacity: number;
  brush: Brush;
};
type Settings = Omit<Ink, 'points'> & {
  smooth: number;
  partial: boolean;
  attach: boolean;
};
const colors = [
  '#20273c',
  '#525ae7',
  '#009677',
  '#ffbc18',
  '#e24559',
  '#a251d8',
  '#148ace',
  '#ffffff'
];
const widths = [1, 2, 4, 8, 16];
function defaults(brush: Brush, dark: boolean): Settings {
  const shade =
    brush === 'Highlighter' ? 3 : brush === 'Laser' ? 4 : dark ? 7 : 0;
  const base = {
    brush,
    color: colors[shade],
    width: {
      Pen: 2,
      Pencil: 1,
      Marker: 8,
      Highlighter: 16,
      Eraser: 16,
      Laser: 4
    }[brush],
    opacity: brush === 'Highlighter' ? 35 : brush === 'Pencil' ? 68 : 100,
    smooth: 45,
    partial: true,
    attach: false
  };
  try {
    return {
      ...base,
      ...JSON.parse(
        localStorage.getItem('board.ink.' + brush + '.' + dark) || '{}'
      ),
      brush
    };
  } catch {
    return base;
  }
}
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function local(r: Rect): Point[] {
  return r.ink!.points.map(([x, y, p]) => [
    (x * r.w) / 10000,
    (y * r.h) / 10000,
    p
  ]);
}
function bounds(points: Point[]) {
  const x = points.map((p) => p[0]),
    y = points.map((p) => p[1]),
    l = Math.min(...x),
    t = Math.min(...y);
  return { l, t, w: Math.max(...x) - l, h: Math.max(...y) - t };
}
function pack(points: Point[], ink: Ink, r: Rect): Rect {
  const { l, t, w, h } = bounds(points),
    pad = ink.width / 2 + 2;
  const box = { x: l - pad, y: t - pad, w: w + 2 * pad, h: h + 2 * pad };
  const count = Math.min(256, points.length);
  const scaled = Array.from({ length: count }, (_, i): Point => {
    const [x, y, p] =
      points[Math.round((i * (points.length - 1)) / Math.max(1, count - 1))];
    return [
      Math.round(((x - box.x) * 10000) / box.w),
      Math.round(((y - box.y) * 10000) / box.h),
      p
    ];
  });
  return { ...r, ...box, ink: { ...ink, points: scaled } };
}
// Pressure bands use the same vector segments in SVG and downloaded images.
function segments(points: Point[], width: number) {
  const bands = new Map<number, string>();
  let a = points[0];
  for (const b of points) {
    const size = (width * (a[2] + b[2])) / 200;
    bands.set(
      size,
      (bands.get(size) || '') +
        'M' +
        a[0] +
        ' ' +
        a[1] +
        'L' +
        b[0] +
        ' ' +
        b[1]
    );
    a = b;
  }
  return bands;
}
export function paintInk(ctx: CanvasRenderingContext2D, r: Rect) {
  const i = r.ink!;
  ctx.lineCap = 'round';
  ctx.strokeStyle = i.color;
  ctx.globalAlpha = i.opacity / 100;
  for (const [size, path] of segments(local(r), i.width)) {
    ctx.lineWidth = size;
    ctx.stroke(new Path2D(path));
  }
}
export const InkImage = React.memo(function InkImage({ r }: { r: Rect }) {
  const i = r.ink!,
    p = local(r);
  return (
    <svg
      width="100%"
      height="100%"
      style={{ overflow: 'visible', pointerEvents: 'none', display: 'block' }}
      strokeLinecap="round"
      fill="none"
      opacity={i.opacity / 100}
    >
      <polyline
        points={p.map((v) => v.slice(0, 2).join(',')).join(' ')}
        stroke="transparent"
        strokeWidth={Math.max(12, i.width)}
        pointerEvents="stroke"
      />
      {Array.from(segments(p, i.width), ([size, path]) => (
        <path
          key={size}
          strokeWidth={size}
          d={path}
          stroke={i.color}
          pointerEvents="stroke"
        />
      ))}
    </svg>
  );
});
function interpolate(a: Point, b: Point, t: number): Point {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, b[2]];
}
function sample(points: Point[], step: number) {
  const result = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      n = Math.max(1, Math.min(1024, Math.ceil(distance(a, b) / step)));
    for (let j = 1; j <= n; j++) result.push(interpolate(a, b, j / n));
  }
  return result;
}
export function applyInk(
  nodes: Record<string, Rect>,
  board: string,
  z: number,
  points: Point[],
  s: Settings
) {
  const next = { ...nodes },
    ids = Object.keys(nodes).filter((k) => nodes[k].board === board);
  if (s.brush === 'Eraser') {
    const size = Math.max(4, s.width),
      grid = new Map<string, Point[]>();
    for (const p of sample(points, size / 2)) {
      const key = Math.floor(p[0] / size) + ',' + Math.floor(p[1] / size);
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key)!.push(p);
    }
    let changed = false;
    const { l, t, w, h } = bounds(points);
    for (const id of ids) {
      const r = nodes[id],
        ink = r.ink;
      if (!ink || r.locked) continue;
      const radius = (size + ink.width) / 2,
        n = Math.ceil(radius / size);
      if (
        r.x > l + w + radius ||
        r.y > t + h + radius ||
        r.x + r.w < l - radius ||
        r.y + r.h < t - radius
      )
        continue;
      function hit(p: Point) {
        const x = Math.floor(p[0] / size),
          y = Math.floor(p[1] / size);
        for (let a = x - n; a <= x + n; a++)
          for (let b = y - n; b <= y + n; b++)
            if (grid.get(a + ',' + b)?.some((q) => distance(p, q) <= radius))
              return true;
        return false;
      }
      const pieces: Point[][] = [];
      let part: Point[] = [],
        cut = false;
      for (const p of sample(
        local(r).map(([x, y, v]) => [x + r.x, y + r.y, v]),
        radius / 2
      )) {
        if (hit(p)) {
          cut = true;
          if (!s.partial) break;
          if (part.length) pieces.push(part);
          part = [];
        } else part.push(p);
      }
      if (!cut) continue;
      changed = true;
      delete next[id];
      if (part.length) pieces.push(part);
      if (s.partial)
        pieces.forEach(
          (p, j) => (next[j ? crypto.randomUUID() : id] = pack(p, ink, r))
        );
    }
    return changed ? next : null;
  }
  const { brush, width, color, opacity } = s;
  const r = pack(
    points,
    { brush, width, color, opacity, points: [] },
    {
      board,
      x: 0,
      y: 0,
      w: 0,
      h: 0,
      z,
      lane: 0,
      locked: false,
      kind: 'ink',
      tone: 0,
      label: brush
    }
  );
  if (s.attach) {
    const id = ids
      .sort((a, b) => nodes[b].z - nodes[a].z)
      .find((k) => {
        const m = nodes[k],
          [x, y] = points[0];
        return (
          m.kind === 'media' &&
          !m.locked &&
          x >= m.x &&
          x <= m.x + m.w &&
          y >= m.y &&
          y <= m.y + m.h
        );
      });
    if (id) {
      r.group = nodes[id].group || crypto.randomUUID();
      next[id] = { ...nodes[id], group: r.group };
    }
  }
  next[crypto.randomUUID()] = r;
  return next;
}
function straighten(p: Point[]): Point[] {
  const a = p[0],
    b = p[p.length - 1],
    { l, t, w, h } = bounds(p);
  if (distance(a, b) > 0.23 * Math.hypot(w, h) || Math.min(w, h) < 6)
    return [a, b];
  const corners: Point[] = [
    [l, t, 100],
    [l + w, t, 100],
    [l + w, t + h, 100],
    [l, t + h, 100],
    [l, t, 100]
  ];
  if (
    corners.every((c) => p.some((q) => distance(c, q) < Math.min(w, h) * 0.12))
  )
    return corners;
  return Array.from({ length: 65 }, (_, j) => [
    l + (w * (1 + Math.cos((j * Math.PI) / 32))) / 2,
    t + (h * (1 + Math.sin((j * Math.PI) / 32))) / 2,
    100
  ]);
}
type Camera = { x: number; y: number; z: number };
export function InkLayer({
  host,
  view,
  brush,
  dark,
  close,
  pick,
  save
}: {
  host: React.RefObject<HTMLDivElement | null>;
  view: Camera;
  brush: Brush;
  dark: boolean;
  close: () => void;
  pick: (b: Brush) => void;
  save: (p: Point[], s: Settings) => void;
}) {
  const [s, set] = useState(() => defaults(brush, dark)),
    [open, show] = useState(false);
  const preview = useRef<SVGSVGElement>(null),
    current = useRef({ view, s, save });
  current.current = { view, s, save };
  function update(p: Partial<Settings>) {
    const value = { ...s, ...p };
    set(value);
    try {
      localStorage.setItem(
        'board.ink.' + brush + '.' + dark,
        JSON.stringify(value)
      );
    } catch {}
  }
  useEffect(() => {
    const el = host.current!,
      svg = preview.current!,
      path = svg.querySelector('path')!;
    let id = -1,
      pts: Point[] = [],
      timer = 0,
      fade = 0,
      snap = false,
      straight = false,
      frame = 0;
    function render() {
      frame = 0;
      const { view: v, s } = current.current;
      const raw = straight
        ? [pts[0], pts[pts.length - 1]]
        : snap
          ? straighten(pts)
          : pts;
      svg.style.opacity = '1';
      path.setAttribute(
        'transform',
        'translate(' + -v.x + ' ' + -v.y + ') scale(' + v.z + ')'
      );
      path.setAttribute(
        'd',
        'M' +
          raw.map((p) => p[0] + ' ' + p[1]).join(' L') +
          (raw.length === 1 ? 'l.01 0' : '')
      );
      path.setAttribute('stroke-width', String(s.width));
    }
    function cancel() {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      frame = 0;
      id = -1;
      pts = [];
      snap = false;
      path.removeAttribute('d');
      el.removeAttribute('data-stylus');
    }
    function move(e: PointerEvent) {
      if (id !== e.pointerId) return;
      const b = el.getBoundingClientRect(),
        { view: v, s } = current.current;
      const samples = e.getCoalescedEvents?.();
      for (const q of samples?.length ? samples : [e]) {
        const a = pts.at(-1),
          p: Point = [
            (q.clientX - b.left + v.x) / v.z,
            (q.clientY - b.top + v.y) / v.z,
            q.pointerType === 'pen' && q.pressure
              ? Math.round(q.pressure * 10) * 10 + 30
              : 100
          ];
        if (a && distance(a, p) * v.z < 1) continue;
        if (pts.length < 12000)
          pts.push(
            a && s.brush !== 'Eraser' && e.type !== 'pointerup'
              ? interpolate(a, p, 1 - s.smooth * 0.007)
              : p
          );
      }
      clearTimeout(timer);
      straight = e.shiftKey;
      snap = false;
      if (pts.length > 2 && !['Laser', 'Eraser'].includes(s.brush))
        timer = window.setTimeout(() => {
          snap = true;
          render();
        }, 520);
      if (!frame) frame = requestAnimationFrame(render);
    }
    function down(e: PointerEvent) {
      if (e.button || id !== -1 || el.classList.contains('nw-hand')) return;
      if (e.pointerType === 'pen') el.dataset.stylus = 'yes';
      clearTimeout(fade);
      id = e.pointerId;
      el.setPointerCapture(id);
      e.preventDefault();
      move(e);
    }
    function up(e: PointerEvent) {
      if (e.pointerId !== id) return;
      if (!snap && !straight) move(e);
      const { s, save } = current.current;
      if (s.brush === 'Laser') {
        cancelAnimationFrame(frame);
        render();
        svg.style.opacity = '0';
        fade = window.setTimeout(cancel, 500);
        id = -1;
        pts = [];
        el.removeAttribute('data-stylus');
        return;
      }
      const points = straight
        ? [pts[0], pts[pts.length - 1]]
        : snap
          ? straighten(pts)
          : pts;
      cancel();
      if (points.length) save(points, s);
    }
    const lost = (e: PointerEvent) => {
      if (id === e.pointerId) cancel();
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', lost);
    el.addEventListener('lostpointercapture', lost);
    el.addEventListener('board-cancel', cancel);
    return () => {
      cancel();
      clearTimeout(fade);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', lost);
      el.removeEventListener('lostpointercapture', lost);
      el.removeEventListener('board-cancel', cancel);
    };
  }, [host]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.ctrlKey ||
        e.metaKey ||
        (e.target as Element).closest('input,textarea,[contenteditable=true]')
      )
        return;
      if (['[', ']'].includes(e.key))
        update({
          width:
            widths[
              Math.min(
                4,
                Math.max(0, widths.indexOf(s.width) + (e.key === '[' ? -1 : 1))
              )
            ]
        });
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  const erase = brush === 'Eraser';
  return (
    <>
      <svg className="ink-preview" ref={preview}>
        <path
          fill="none"
          stroke={erase ? '#8395b5' : s.color}
          opacity={erase ? 0.55 : s.opacity / 100}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <section className="ink-panel bw-float" aria-label="Drawing tools">
        <div className="ink-row">
          {(Object.keys(brushes) as Brush[]).map((b) => {
            const Icon = brushes[b];
            return (
              <button
                key={b}
                aria-label={b}
                title={b}
                aria-pressed={b === brush}
                onClick={() => pick(b)}
              >
                <Icon />
              </button>
            );
          })}
          <button aria-label="Close drawing tools" onClick={close}>
            <CloseRounded />
          </button>
        </div>
        {erase ? (
          <div className="ink-row">
            {[true, false].map((p) => (
              <button
                key={String(p)}
                aria-pressed={s.partial === p}
                onClick={() => update({ partial: p })}
              >
                {p ? 'Partial' : 'Whole stroke'}
              </button>
            ))}
          </div>
        ) : (
          <div className="ink-row">
            {colors.map((c) => (
              <button
                key={c}
                title={c}
                aria-label={'Ink ' + c}
                onClick={() => update({ color: c })}
                aria-pressed={s.color === c}
              >
                <i style={{ background: c }} />
              </button>
            ))}
            <input
              type="color"
              aria-label="Custom ink"
              value={s.color}
              onChange={(e) => update({ color: e.target.value })}
            />
          </div>
        )}
        <div className="ink-row">
          {widths.map((w) => (
            <button
              aria-label={w + ' px'}
              key={w}
              aria-pressed={s.width === w}
              onClick={() => update({ width: w })}
            >
              <i
                style={{
                  width: w + 2,
                  height: w + 2,
                  background: 'currentColor'
                }}
              />
            </button>
          ))}
          <button
            aria-label="Brush settings"
            aria-expanded={open}
            onClick={() => show(!open)}
          >
            <TuneRounded />
          </button>
        </div>
        {open && (
          <>
            <svg width="100%" height="34">
              <path
                d="M14 22 Q38 0 85 18 T200 10"
                fill="none"
                stroke={s.color}
                strokeWidth={s.width}
                opacity={s.opacity / 100}
                strokeLinecap="round"
              />
            </svg>
            <label>
              Opacity
              <input
                type="range"
                min="10"
                value={s.opacity}
                onChange={(e) => update({ opacity: +e.target.value })}
              />
            </label>
            <label>
              Smoothing
              <input
                type="range"
                value={s.smooth}
                onChange={(e) => update({ smooth: +e.target.value })}
              />
            </label>
            <label>
              Group with image
              <input
                type="checkbox"
                checked={s.attach}
                onChange={(e) => update({ attach: e.target.checked })}
              />
            </label>
            <small>
              Hold to straighten or snap a shape. Shift draws a line.
            </small>
          </>
        )}
      </section>
    </>
  );
}
export function InkEdit({
  r,
  apply,
  top,
  bottom
}: {
  r: Rect;
  apply: (r: Rect, copy?: boolean) => void;
  top: number;
  bottom: number;
}) {
  const [anchor, show] = useState<HTMLElement>();
  const i = r.ink!;
  const color = useRef<HTMLInputElement>(null);
  function rotate() {
    const points = local(r).map(
      ([x, y, p]): Point => [
        r.x + r.w / 2 + r.h / 2 - y,
        r.y + r.h / 2 + x - r.w / 2,
        p
      ]
    );
    apply(pack(points, i, r));
  }
  return (
    <>
      <button aria-label="Edit drawing" onClick={(e) => show(e.currentTarget)}>
        <TuneRounded />
      </button>
      <Popover
        open={!!anchor}
        anchorEl={anchor}
        onClose={() => show(undefined)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <div className="ink-row ink-edit">
          <input
            type="color"
            aria-label="Drawing color"
            disabled={r.locked}
            ref={color}
            defaultValue={i.color}
          />
          <button
            disabled={r.locked}
            onClick={() => {
              if (color.current)
                apply({ ...r, ink: { ...i, color: color.current.value } });
              show(undefined);
            }}
          >
            Apply
          </button>
          <button title="Rotate" disabled={r.locked} onClick={rotate}>
            <RotateRightRounded />
          </button>
          <button
            title="Duplicate"
            onClick={() => {
              show(undefined);
              apply(
                {
                  ...r,
                  x: r.x + 20,
                  y: r.y + 20,
                  z: top,
                  group: undefined,
                  locked: false
                },
                true
              );
            }}
          >
            <ContentCopyRounded />
          </button>
          <button
            title="Bring to front"
            disabled={r.locked}
            onClick={() => apply({ ...r, z: top })}
          >
            <FlipToFrontRounded />
          </button>
          <button
            title="Send to back"
            disabled={r.locked}
            onClick={() => apply({ ...r, z: bottom })}
          >
            <FlipToBackRounded />
          </button>
          <button
            title={r.locked ? 'Unlock' : 'Lock'}
            onClick={() => apply({ ...r, locked: !r.locked })}
          >
            {r.locked ? <LockOutlined /> : <LockOpenRounded />}
          </button>
        </div>
      </Popover>
    </>
  );
}
