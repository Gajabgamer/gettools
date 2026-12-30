import React, { useLayoutEffect, useRef } from 'react';
import type { Rect } from './NoteWorkspace';

export function BoardAnchor({
  items,
  view,
  children,
  panel = false
}: {
  items: Rect[];
  view: { x: number; y: number; z: number };
  children: React.ReactNode;
  panel?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!,
      stage = el.closest('.nw-work') || el.closest('.nw')!,
      canvas = stage.querySelector('.nw-canvas')!;
    function position() {
      const box = canvas.getBoundingClientRect(),
        vv = window.visualViewport;
      const W = vv?.width || innerWidth,
        H = vv?.height || innerHeight,
        x = vv?.offsetLeft || 0,
        y = vv?.offsetTop || 0;
      const left = Math.max(box.left, x + 12),
        right = Math.min(box.right, x + W - 12),
        top = Math.max(box.top, y + 12),
        bottom = Math.min(box.bottom, y + H - 12);
      const l = Math.max(
          left,
          Math.min(...items.map((r) => box.left + r.x * view.z - view.x))
        ),
        t = Math.max(
          top,
          Math.min(...items.map((r) => box.top + r.y * view.z - view.y))
        ),
        r = Math.min(
          right,
          Math.max(
            ...items.map((r) => box.left + (r.x + r.w) * view.z - view.x)
          )
        ),
        b = Math.min(
          bottom,
          Math.max(...items.map((r) => box.top + (r.y + r.h) * view.z - view.y))
        );
      el.style.visibility = (l >= r || t >= b) && !panel ? 'hidden' : 'visible';
      const w = el.offsetWidth,
        h = el.offsetHeight,
        c = (l + r - w) / 2,
        m = (t + b - h) / 2;
      const avoid = Array.from(
        document.querySelectorAll(
          '.bw-float:not(.bw-context),.nw-zoom,.nw-mini,.bp-clock,.bw-object[data-object="frame"] .bw-label'
        )
      ).map((a) => a.getBoundingClientRect());
      const above = t - h - 10 - (items[0]?.kind === 'frame' ? 16 : 0);
      const candidates = [
        [c, above],
        [c, b + 10],
        [r + 10, m],
        [l - w - 10, m],
        [l, above],
        [r - w, above],
        [l, b + 10],
        [r - w, b + 10]
      ];
      const loc = candidates
        .map(([a, d]) => [
          Math.max(left, Math.min(right - w, a)),
          Math.max(top, Math.min(bottom - h, d))
        ])
        .find(
          ([a, d]) =>
            (a + w <= l - 9 || a >= r + 9 || d + h <= t - 9 || d >= b + 9) &&
            avoid.every(
              (o) =>
                a + w + 4 <= o.left ||
                a >= o.right + 4 ||
                d + h + 4 <= o.top ||
                d >= o.bottom + 4
            )
        );
      const dock = document.querySelector('.bw-dock')?.getBoundingClientRect();
      const foot = Math.min(
        bottom,
        dock && dock.width > dock.height ? dock.top - 8 : bottom - 54
      );
      const [a, d] =
        panel && W < 600
          ? [x + (W - w) / 2, y + H - h - 6]
          : loc || [x + (W - w) / 2, Math.max(top, foot - h)];
      el.style.left = a + 'px';
      el.style.top = d + 'px';
    }
    position();
    const ro = new ResizeObserver(position);
    ro.observe(el);
    ro.observe(canvas);
    window.visualViewport?.addEventListener('resize', position);
    window.visualViewport?.addEventListener('scroll', position);
    return () => {
      ro.disconnect();
      window.visualViewport?.removeEventListener('resize', position);
      window.visualViewport?.removeEventListener('scroll', position);
    };
  });
  return (
    <div
      ref={ref}
      role={panel ? 'dialog' : 'toolbar'}
      aria-label={panel ? 'Object style' : 'Selection actions'}
      className={'bw-float bw-context' + (panel ? ' dj-style' : '')}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {children}
    </div>
  );
}
