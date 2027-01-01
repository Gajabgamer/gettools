import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const read = (file) => readFileSync(join('dist', file), 'utf8');
const origin = (process.env.SITE_URL || 'https://toolso.me').replace(
  /\/+$/,
  ''
);
assert.notEqual(new URL(origin).hostname, 'gettools.tech', 'Remove the old SITE_URL override before deployment');
assert.equal((process.env.VITE_SITE_URL || 'https://toolso.me').replace(/\/+$/, ''), origin, 'Client and static origins differ');
assert.ok(read('robots.txt').includes('Sitemap: ' + origin + '/sitemap.xml'), 'robots.txt sitemap origin mismatch');
assert.match(read('migrate.html'), /content="noindex"/);
const urls = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(
  (m) => m[1]
);
const routes = new Set(urls.map((url) => new URL(url).pathname));
assert(
  routes.has('/') && routes.size === urls.length,
  'Missing root or duplicate sitemap paths'
);
const links = new Map();
const titles = new Map();
const descriptions = new Map();
const errors = [];
for (const url of urls) {
  const route = new URL(url).pathname;
  const html = read(join(route, 'index.html'));
  const head = html.split('</head>')[0];
  const check = (condition, label) => {
    if (!condition) errors.push(route + ' ' + label);
  };
  const one = (pattern, label) => {
    const matches = [...head.matchAll(pattern)];
    check(matches.length === 1 && matches[0][1].trim(), label);
    return matches[0]?.[1];
  };
  check(
    url === origin + route && (route === '/' || !route.endsWith('/')),
    'unexpected URL'
  );
  check(
    one(/<link rel="canonical"[^>]*href="([^"]*)"/g, 'canonical') === url,
    'canonical mismatch'
  );
  check(!/noindex/i.test(head), 'noindex');
  // Catch UTF-8 punctuation decoded as Windows-1252, including double encoding.
  check(
    !/\uFFFD|\u00C2\u00B7|\u00C3[\u00A2\u201A\u2014]|\u00E2\u20AC/u.test(html),
    'garbled punctuation in page text or metadata'
  );
  const title = one(/<title>(.*?)<\/title>/gs, 'title');
  const desc = one(
    /<meta name="description"[^>]*content="([^"]*)"/g,
    'description'
  );
  for (const [map, key] of [
    [titles, title],
    [descriptions, desc]
  ]) {
    check(!map.has(key), 'duplicate metadata with ' + map.get(key));
    map.set(key, route);
  }
  check(
    one(/<meta property="og:title"[^>]*content="([^"]*)"/g, 'og:title') ===
      title,
    'social title'
  );
  check(
    one(
      /<meta property="og:description"[^>]*content="([^"]*)"/g,
      'og:description'
    ) === desc,
    'social description'
  );
  const schema = JSON.parse(
    one(
      /<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs,
      'JSON-LD'
    )
  );
  check(
    schema['@graph']?.length && schema['@graph'].every((n) => n['@type']),
    'schema graph'
  );
  check((html.match(/<h1[ >]/gi) || []).length === 1, 'H1 count');
  if (route === '/') {
    const website = schema['@graph'].find(node => node['@type'] === 'WebSite');
    const publisher = schema['@graph'].find(node => node['@type'] === 'Organization');
    check(website?.name === 'Toolso.me' && website?.alternateName?.includes('Toolsome'), 'site name and alias');
    check(publisher?.alternateName?.includes('Toolsome') && website?.publisher?.['@id'] === publisher?.['@id'], 'publisher identity');
    check(html.includes('<title>Toolsome (Toolso.me)') && html.includes('<h2>About Toolsome</h2>'), 'visible Toolsome name');
  }
  const targets = new Set();
  for (const [, href] of html.matchAll(/<a\b[^>]*?href="([^"]+)"/gi)) {
    const target = new URL(href, url);
    if (target.origin !== origin) continue;
    const path = target.pathname;
    if (routes.has(path)) targets.add(path);
    else
      check(
        (path === '/relay/app' && existsSync(join('dist','relay','app.html'))) ||
        (['/desk/app','/board'].includes(path) && existsSync(join('dist','desk-app.html'))) ||
        (existsSync(join('dist', path)) && /\.\w+$/.test(path)),
        'broken link ' + path
      );
  }
  links.set(route, targets);
}
const seen = new Set(['/']);
for (const route of seen)
  for (const target of links.get(route)) seen.add(target);
for (const route of routes)
  if (!seen.has(route)) errors.push('Orphan ' + route);
assert.match(read('404.html'), /content="noindex"/);
assert.doesNotMatch(read('404.html'), /rel="canonical"/);
if (errors.length) throw Error(errors.join('\n'));
console.log('SEO checks passed for ' + routes.size + ' routes');
