const sources = new Set([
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
  'perplexity',
  'internal',
  'other-referral'
]);

export function downloadEvent(request, response, slug) {
  const { cf, headers } = request;
  const params = new URL(request.url).searchParams;
  const click = params.get('click') || '';
  const via = params.get('via');
  const agent = headers.get('user-agent') || '';
  if (
    request.method !== 'GET' ||
    response.status !== 200 ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(
      click
    ) ||
    !(
      via === 'hub' ||
      (via === 'clipboard' && slug === 'online-clipboard') ||
      (['sticky-notes', 'to-do', 'timer'].includes(slug) &&
        (via === 'product' || via === 'desk'))
    ) ||
    cf?.verifiedBotCategory ||
    cf?.botManagement?.verifiedBot ||
    !agent ||
    /bot|crawler|spider|headless|preview|slurp|curl|wget|python-requests/i.test(
      agent
    ) ||
    headers.has('range') ||
    headers.has('purpose') ||
    headers.has('sec-purpose') ||
    (headers.has('sec-fetch-site') &&
      headers.get('sec-fetch-site') !== 'same-origin')
  )
    return null;
  const source = params.get('source') || '';
  return {
    slug,
    click,
    via,
    source:
      sources.has(source) || /^group_[0-9]{1,3}$/.test(source)
        ? source
        : 'direct-or-unknown',
    country: /^[A-Z]{2}$/.test(cf?.country || '') ? cf.country : 'unknown'
  };
}
