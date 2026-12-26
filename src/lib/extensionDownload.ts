import type { MouseEvent } from 'react';

const landing = new URL(window.location.href);
const channels = [
  'google',
  'bing',
  'duckduckgo',
  'reddit',
  'youtube',
  'instagram',
  'facebook',
  'linkedin',
  'whatsapp',
  'telegram',
  'discord',
  'twitter',
  'x',
  'github',
  'producthunt',
  'chatgpt',
  'claude',
  'perplexity'
];

function source() {
  const tag = (
    new URL(window.location.href).searchParams.get('utm_source') ||
    landing.searchParams.get('utm_source') ||
    ''
  ).toLowerCase();
  if (channels.includes(tag) || /^group_[0-9]{1,3}$/.test(tag)) return tag;
  if (!document.referrer) return 'direct-or-unknown';
  const host = new URL(document.referrer).hostname;
  if (host === location.hostname) return 'internal';
  if (host === 't.co') return 'twitter';
  if (host === 't.me') return 'telegram';
  if (host === 'wa.me') return 'whatsapp';
  if (host.endsWith('google.co.in')) return 'google';
  return (
    channels.find((name) =>
      ['com', 'ai', 'me', 'org'].some(
        (tld) =>
          host === name + '.' + tld || host.endsWith('.' + name + '.' + tld)
      )
    ) || 'other-referral'
  );
}

// Keep normal, crawlable ZIP links. Only a browser click adds attribution.
export function markDownload(
  event: MouseEvent<HTMLAnchorElement>,
  placement: 'hub' | 'clipboard' | 'desk' | 'product'
) {
  if (!event.isTrusted || event.defaultPrevented || navigator.webdriver) return;
  const link = event.currentTarget;
  const original = link.getAttribute('href');
  if (!original) return;
  const url = new URL(link.href);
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
