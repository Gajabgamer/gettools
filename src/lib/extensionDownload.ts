import { discover, type Placement } from './extensionDiscovery';
import { LIVE_EXTENSIONS } from '../data/extensions';
import type { MouseEvent } from 'react';

import { source } from './extensionSource';
// Keep normal, crawlable ZIP links. Only a browser click adds attribution.
export function markDownload(
  event: MouseEvent<HTMLAnchorElement>,
  placement: Placement
) {
  if (!event.isTrusted || event.defaultPrevented || navigator.webdriver) return;
  const link = event.currentTarget;
  const original = link.getAttribute('href');
  if (!original) return;
  const url = new URL(link.href);
  const item = LIVE_EXTENSIONS.find((ext) => ext.downloadUrl === url.pathname);
  if (item) discover('intent', item.slug, placement);
  const key = 'extension-click:' + url.pathname;
  let token = crypto.randomUUID() as string;
  try {
    const existing = sessionStorage.getItem(key);
    if (existing) token = existing;
    else sessionStorage.setItem(key, token);
  } catch {
    // Downloads still work with storage disabled.
  }
  url.searchParams.set('click', token);
  url.searchParams.set('via', placement);
  url.searchParams.set('source', source());
  link.href = url.href;
  const marked = link.href;
  setTimeout(() => {
    if (link.href === marked) link.setAttribute('href', original);
  }, 0);
}
