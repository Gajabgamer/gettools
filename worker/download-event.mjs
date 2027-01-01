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

function validPlacement(via, slug) {
  if (['hub', 'home', 'product', 'search'].includes(via)) return true;
  const destinations = new Map([
    ['desk', ['sticky-notes', 'to-do', 'timer']],
    ['clipboard', ['online-clipboard']],
    ['board', ['sticky-notes']],
    ['image', ['quick-resize']],
    ['text', ['plain-paste']],
    ['screenshot', ['quick-snap']],
    ['developer', ['dev-lens']]
  ]);
  return destinations.get(via)?.includes(slug) || false;
}

export async function discoveryEvent(request, slugs) {
  const { headers, cf } = request;
  const ua = headers.get('user-agent');
  if (
    request.method !== 'POST' ||
    headers.get('origin') !== new URL(request.url).origin ||
    headers.get('content-type') !== 'application/json' ||
    !headers.has('content-length') ||
    Number(headers.get('content-length')) > 384 ||
    cf?.verifiedBotCategory ||
    cf?.botManagement?.verifiedBot ||
    !ua ||
    /bot|crawler|spider|headless|preview|slurp|curl|wget|python-requests/i.test(
      ua
    )
  )
    return null;
  const { stage, slug, via, source } =
    (await request.json().catch(() => null)) || {};
  if (
    !['view', 'open', 'detail', 'intent'].includes(stage) ||
    !validPlacement(via, slug) ||
    !(
      slugs.has(slug) ||
      (slug === 'catalog' && ['view', 'open'].includes(stage))
    ) ||
    typeof source !== 'string'
  )
    return null;
  return { stage, slug, via, ...attribution(source, cf) };
}
function attribution(source, cf) {
  return {
    source:
      sources.has(source) || /^group_[0-9]{1,3}$/.test(source)
        ? source
        : 'direct-or-unknown',
    country: /^[A-Z]{2}$/.test(cf?.country || '') ? cf.country : 'unknown'
  };
}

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
    !validPlacement(via, slug) ||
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
    ...attribution(source, cf)
  };
}
