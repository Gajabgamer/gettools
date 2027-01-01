import { edit } from './studio.js';
import { createRemoteJWKSet, jwtVerify } from 'jose';

const origin = 'https://toolso.me';
const issuer = 'https://square-bar-0fa1.cloudflareaccess.com';
const audience =
  'b1d6a7d63b5917334e089a9ec540e3ca676c2f746a001a20e355107351003530';
const ownerDigest =
  '59a50a584bee15d1997e0362de6386493a69434408e2386ca240195da534e06f';
const keys = createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer));
const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://pd.w.org; connect-src 'self' https://pd.w.org; font-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'"
};
const reply = (data, status = 200, headers = {}) =>
  Response.json(data, { status, headers: { ...privateHeaders, ...headers } });
const deny = () => reply({ error: 'Access denied' }, 403);
async function hash(value) {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(value)
  );
  return Array.from(new Uint8Array(digest), (x) =>
    x.toString(16).padStart(2, '0')
  ).join('');
}

export async function ownerRoute(request, env, stub) {
  const url = new URL(request.url);
  if (url.origin !== origin) return deny();
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) return deny();
  let expires;
  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer,
      audience,
      algorithms: ['RS256'],
      requiredClaims: ['exp', 'email']
    });
    if (
      typeof payload.email !== 'string' ||
      (await hash(payload.email.toLowerCase())) !== ownerDigest
    )
      return deny();
    expires = payload.exp * 1000;
  } catch {
    return deny();
  }
  const studio = url.pathname === '/admin/studio/api';
  if (
    ['/admin/analytics', '/admin/studio'].includes(url.pathname) &&
    request.method === 'GET'
  ) {
    const page = await env.ASSETS.fetch(origin + '/owner');
    if (!page.ok) return reply({}, 503);
    return new Response(page.body, {
      headers: { ...privateHeaders, 'Content-Type': 'text/html; charset=utf-8' }
    });
  }
  if (
    (!studio && url.pathname !== '/admin/analytics/api') ||
    request.method !== 'POST' ||
    request.headers.get('origin') !== origin ||
    request.headers.get('content-type') !== 'application/json' ||
    Number(request.headers.get('content-length') || Infinity) >
      (studio ? 900000 : 32768)
  )
    return deny();
  return stub.fetch('https://clip.internal/internal/owner', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Owner-Area': studio ? 'studio' : 'analytics',
      'X-Owner-Expires': String(expires)
    },
    body: await request.text()
  });
}

// This handler runs only inside the existing stats singleton.
export async function ownerAction(request, store, env) {
  const body = await request.json().catch(() => null);
  if (!body?.action) return deny();
  const { sql } = store;
  const expires = Number(request.headers.get('X-Owner-Expires'));
  if (!Number.isFinite(expires) || expires <= Date.now()) return deny();
  if (body.action === 'status') return reply({ current: true, expires });
  if (typeof body.action === 'string' && body.action.startsWith('studio.')) {
    if (request.headers.get('X-Owner-Area') !== 'studio') return deny();
    try {
      return await edit(body, store, env, reply);
    } catch {
      return reply(
        { error: 'Could not complete the action. Please retry.' },
        500
      );
    }
  }
  if (body.action === 'report') {
    const exists = sql
      .exec(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='ext_sources'"
      )
      .toArray().length;
    const rows = exists
      ? sql
          .exec(
            "SELECT day,slug,source,via,country,downloads FROM ext_sources WHERE day>=date('now','start of month','-23 months') ORDER BY day"
          )
          .toArray()
      : [];
    const discovery=sql.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ext_discovery'").toArray().length
      ? sql.exec("SELECT day,slug,via,source,country,stage,events FROM ext_discovery WHERE day>=date('now','start of month','-23 months') ORDER BY day").toArray()
      : [];
    const totals = sql.exec('SELECT slug,downloads FROM ext_stats').toArray();
    return reply({
      rows,
      discovery,
      totals,
      asOf: new Date().toISOString(),
      expires
    });
  }
  return deny();
}
