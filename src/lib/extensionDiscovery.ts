import {
  useCallback,
  useEffect,
  useRef,
  type RefObject,
  type SyntheticEvent
} from 'react';
import { useLocation } from 'react-router-dom';
import { source } from './extensionSource';

export const placements = [
  'home',
  'hub',
  'clipboard',
  'desk',
  'board',
  'image',
  'screenshot',
  'text',
  'developer',
  'search',
  'product'
] as const;
export type Placement = (typeof placements)[number];
type Stage = 'view' | 'open' | 'detail' | 'intent';

// Analytics never receives content, full URLs, search terms or device IDs.
export function discover(stage: Stage, slug: string, via: Placement) {
  if (
    !slug ||
    slug === 'board' ||
    navigator.webdriver ||
    (navigator as Navigator & { globalPrivacyControl?: boolean })
      .globalPrivacyControl ||
    navigator.doNotTrack === '1'
  )
    return;
  try {
    void fetch('/api/stats/discovery', {
      method: 'POST',
      keepalive: true,
      credentials: 'omit',
      referrerPolicy: 'origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stage, slug, via, source: source() })
    }).catch(() => {});
  } catch {
    /* Offline or restricted storage */
  }
}

export function usePromotion(
  slug: string,
  via: Placement,
  ref: RefObject<HTMLElement | null>,
  enabled = true
) {
  const seen = useRef(new Set<string>());
  const view = useCallback(() => {
    if (!enabled || !slug || seen.current.has(slug)) return;
    seen.current.add(slug);
    discover('view', slug, via);
  }, [enabled, slug, via]);
  useEffect(() => {
    const el = ref.current;
    if (
      !enabled ||
      !el ||
      !slug ||
      seen.current.has(slug) ||
      !window.IntersectionObserver
    )
      return;
    let visible = false,
      timer = 0;
    function check() {
      clearTimeout(timer);
      if (visible && !document.hidden) timer = window.setTimeout(view, 750);
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.intersectionRatio >= 0.5;
        check();
      },
      { threshold: 0.5 }
    );
    io.observe(el);
    document.addEventListener('visibilitychange', check);
    return () => {
      io.disconnect();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [ref, enabled, slug, view]);
  return (e: SyntheticEvent) => {
    if (enabled && e.isTrusted && !e.defaultPrevented) {
      view();
      discover('open', slug, via);
    }
  };
}

export function useProductView(slug?: string, fallback: Placement = 'product') {
  const { state, key } = useLocation();
  const via: Placement = placements.includes(state?.placement)
    ? state.placement
    : fallback;
  const last = useRef('');
  useEffect(() => {
    const id = key + ':' + slug;
    if (slug && last.current !== id) {
      last.current = id;
      discover('detail', slug, via);
    }
  }, [slug, key, via]);
  return via;
}
