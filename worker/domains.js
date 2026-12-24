const legacy = new Set(['gettools.tech', 'www.gettools.tech']);
const canonical = 'https://toolso.me';

export async function servePage(request, env) {
  const url = new URL(request.url);
  const old = legacy.has(url.hostname);
  const alias = old || url.hostname === 'www.toolso.me';
  const asset = await env.ASSETS.fetch(request);
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/downloads/')
  )
    return asset;

  if (!alias && url.hostname !== 'toolso.me') {
    const preview = new Response(asset.body, asset);
    preview.headers.set('X-Robots-Tag', 'noindex');
    return preview;
  }

  // Retain the old discovery endpoints while search engines recrawl the move.
  if (
    old &&
    ['/robots.txt', '/sitemap.xml'].includes(url.pathname) &&
    asset.status === 200
  ) {
    return new Response(
      (await asset.text()).replaceAll(canonical, 'https://gettools.tech'),
      {
        headers: {
          'Content-Type': asset.headers.get('Content-Type'),
          'Cache-Control': 'max-age=300'
        }
      }
    );
  }
  if (url.pathname === '/migrate' && url.protocol === 'https:') return asset;
  if ((!alias && url.protocol === 'https:') || asset.status >= 400)
    return asset;

  // Resolve existing path redirects in the same hop. Never take a host from user input.
  const target = new URL(canonical);
  const location = asset.headers.get('Location');
  target.pathname = location ? new URL(location, url).pathname : url.pathname;
  target.search = url.search;
  await asset.body?.cancel();
  return new Response(null, {
    status: 301,
    headers: { Location: target.href, 'Cache-Control': 'max-age=300' }
  });
}
