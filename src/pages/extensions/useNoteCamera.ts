import { useLayoutEffect, useRef, useState, useCallback } from 'react';
export type View = { x: number; y: number; z: number; w: number; h: number };
type Point = { x: number; y: number };
const start: View = { x: 0, y: 0, z: 1, w: 820, h: 520 };
const clamp = (x: number) => Math.max(0.00001, Math.min(4, x));
function around(v: View, at: Point, z: number, to = at) {
  z = clamp(z);
  return {
    ...v,
    x: ((v.x + at.x) * z) / v.z - to.x,
    y: ((v.y + at.y) * z) / v.z - to.y,
    z
  };
}
// x and y are screen offsets from the board origin. Only card positions sync.
export function useNoteCamera(
  key: string,
  enabled: boolean,
  wire: boolean,
  record?: (before: View, after: View, burst: boolean) => void
) {
  const canvas = useRef<HTMLDivElement>(null);
  const [view, set] = useState(start),
    current = useRef(start),
    linking = useRef(wire);
  linking.current = wire;
  const edge = useRef<(x: number, y: number, step?: () => void) => void>(
    () => {}
  );
  const listener = useRef(record);
  listener.current = record;
  const go = useCallback((next: View, intent?: 'burst' | 'zoom') => {
    if (![next.x, next.y, next.z].every(Number.isFinite)) return;
    const v = current.current;
    if (
      intent &&
      (v.z !== next.z ||
        (intent === 'zoom' && (v.x !== next.x || v.y !== next.y)))
    )
      listener.current?.(v, next, intent === 'burst');
    current.current = next;
    set(next);
  }, []);
  useLayoutEffect(() => {
    const el = canvas.current;
    if (!el || !enabled) return;
    const store = 'desk.camera.' + key;
    let v = start;
    try {
      const d = JSON.parse(localStorage.getItem(store) || 'null');
      if (d && [d.x, d.y, d.z].every(Number.isFinite))
        v = { ...start, x: d.x, y: d.y, z: clamp(d.z) };
    } catch {
      /* private browsing */
    }
    go({ ...v, w: el.clientWidth, h: el.clientHeight });
    const save = () => {
      try {
        localStorage.setItem(store, JSON.stringify(current.current));
      } catch {
        /* view is optional */
      }
    };
    const ro = new ResizeObserver(() =>
      go({ ...current.current, w: el.clientWidth, h: el.clientHeight })
    );
    ro.observe(el);
    let space = false,
      frame = 0;
    const points = new Map<number, Point>();
    const local = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const wheel = (e: WheelEvent) => {
      const t = e.target as HTMLElement;
      if (
        e.defaultPrevented ||
        t.closest('video,audio,iframe,.ns-expanded,.ns-view,dialog,.nw-writing')
      )
        return;
      const body = t.closest('.dn-body,.bp-inner');
      const pinch = e.ctrlKey || e.metaKey;
      if (body && !pinch && body.scrollHeight > body.clientHeight + 2) return;
      e.preventDefault();
      if (el.classList.contains('nw-handling')) return;
      const a = current.current,
        m = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? a.h : 1;
      // Treat small sideways drift as part of a vertical scroll. Keep
      // diagonal trackpad gestures and Shift + wheel available for panning.
      if (
        pinch ||
        (!e.shiftKey && Math.abs(e.deltaY) > 2 * Math.abs(e.deltaX))
      ) {
        const rate = pinch ? 0.005 : Math.log(1.2) / 100;
        const step = Math.max(-0.7, Math.min(0.7, -e.deltaY * m * rate));
        go(around(a, local(e), a.z * Math.exp(step)), 'burst');
        return;
      }
      go({
        ...a,
        x: a.x + (e.shiftKey ? e.deltaY || e.deltaX : e.deltaX) * m,
        y: a.y + (e.shiftKey ? 0 : e.deltaY) * m
      });
    };
    const keyDown = (e: KeyboardEvent) => {
      if (
        e.code !== 'Space' ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        !el.matches(':hover') ||
        (e.target as HTMLElement).closest(
          'button,input,textarea,select,[contenteditable=true],dialog,[role=dialog]'
        )
      )
        return;
      space = true;
      el.classList.add('nw-hand');
      e.preventDefault();
    };
    const reset = () => {
      space = false;
      el.classList.remove('nw-hand');
    };
    const keyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') reset();
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    edge.current = (x, y, step) => {
      stop();
      const r = el.getBoundingClientRect();
      const speed = (p: number, len: number) =>
        Math.max(
          -12,
          Math.min(
            12,
            p < 36 ? (p - 36) * 0.35 : p > len - 36 ? (p - len + 36) * 0.35 : 0
          )
        );
      const dx = speed(x - r.left, r.width),
        dy = speed(y - r.top, r.height);
      if (!dx && !dy) return;
      const move = () => {
        if (!step && !linking.current) return;
        const a = current.current;
        go({ ...a, x: a.x + dx, y: a.y + dy });
        step?.();
        frame = requestAnimationFrame(move);
      };
      frame = requestAnimationFrame(move);
    };
    let primary: PointerEvent | undefined;
    const down = (e: PointerEvent) => {
      if (el.dataset.stylus && e.pointerType === 'touch') {
        e.stopImmediatePropagation();
        return;
      }
      if (
        ![0, 1].includes(e.button) ||
        (e.target as HTMLElement).closest('dialog,.ns-expanded')
      )
        return;
      if (
        e.pointerType === 'touch' &&
        !e.isPrimary &&
        primary &&
        !points.size
      ) {
        el.dispatchEvent(new Event('board-cancel'));
        try {
          el.setPointerCapture(primary.pointerId);
          points.set(primary.pointerId, local(primary));
        } catch {
          primary = undefined;
        }
      }
      if (e.pointerType === 'touch' && e.isPrimary) primary = e;
      if (
        !space &&
        !e.button &&
        !points.size &&
        (el.classList.contains('bw-select') ||
          el.classList.contains('bw-draw') ||
          (e.shiftKey && !el.classList.contains('bw-pan')))
      )
        return;
      if (
        !el.classList.contains('bw-pan') &&
        !space &&
        !e.button &&
        !points.size &&
        (e.target as HTMLElement).closest(
          'article,g,button,input,a,video,audio'
        )
      )
        return;
      e.preventDefault();
      e.stopPropagation();
      el.setPointerCapture(e.pointerId);
      points.set(e.pointerId, local(e));
      el.classList.add('nw-moving');
      stop();
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId === primary?.pointerId) primary = e;
      const a = current.current,
        old = points.get(e.pointerId);
      if (!old) {
        if (linking.current && !points.size) edge.current(e.clientX, e.clientY);
        return;
      }
      const p = local(e);
      points.set(e.pointerId, p);
      const second = Array.from(points).find(([id]) => id !== e.pointerId)?.[1];
      if (second) {
        const dist = (t: Point) =>
          Math.max(1, Math.hypot(t.x - second.x, t.y - second.y));
        const mid = (t: Point) => ({
          x: (t.x + second.x) / 2,
          y: (t.y + second.y) / 2
        });
        go(around(a, mid(old), (a.z * dist(p)) / dist(old), mid(p)), 'burst');
      } else go({ ...a, x: a.x + old.x - p.x, y: a.y + old.y - p.y });
    };
    const end = (e: PointerEvent) => {
      if (e.type === 'lostpointercapture' && e.target !== el) return;
      if (primary?.pointerId === e.pointerId) primary = undefined;
      points.delete(e.pointerId);
      if (!points.size) el.classList.remove('nw-moving');
    };
    const leave = () => {
      if (linking.current) stop();
    };
    const blur = () => {
      reset();
      primary = undefined;
      points.clear();
      stop();
      el.classList.remove('nw-moving');
    };
    const preventPanClick = (e: MouseEvent) => {
      if (e.detail && (space || el.classList.contains('bw-pan'))) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    el.addEventListener('click', preventPanClick, true);
    el.addEventListener('dblclick', preventPanClick, true);
    el.addEventListener('pointerdown', down, true);
    el.addEventListener('pointermove', move);
    el.addEventListener('lostpointercapture', end);
    el.addEventListener('pointerup', end, true);
    el.addEventListener('pointercancel', end, true);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
    window.addEventListener('blur', blur);
    window.addEventListener('pagehide', save);
    return () => {
      save();
      blur();
      ro.disconnect();
      el.removeEventListener('click', preventPanClick, true);
      el.removeEventListener('dblclick', preventPanClick, true);
      el.removeEventListener('pointerdown', down, true);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('lostpointercapture', end);
      el.removeEventListener('pointerup', end, true);
      el.removeEventListener('pointercancel', end, true);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('keyup', keyUp);
      window.removeEventListener('blur', blur);
      window.removeEventListener('pagehide', save);
    };
  }, [key, enabled, go]);
  return {
    canvas,
    view,
    current,
    edge,
    go,
    magnify: (z: number) =>
      go(around(view, { x: view.w / 2, y: view.h / 2 }, z), 'zoom')
  };
}
