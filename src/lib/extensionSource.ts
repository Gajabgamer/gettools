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

export function source() {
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
