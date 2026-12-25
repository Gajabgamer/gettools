import { edit } from './studio.js';
import {
  generateRegistrationOptions,
  generateAuthenticationOptions,
  verifyRegistrationResponse,
  verifyAuthenticationResponse
} from '@simplewebauthn/server';

const rpID = 'toolso.me';
const origin = 'https://' + rpID;
const cookie = '__Host-toolsomeOwner';
const hours = 8;
const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'"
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
  const session = (request.headers.get('cookie') || '')
    .split(';')
    .map((x) => x.trim())
    .find((x) => x.startsWith(cookie + '='))
    ?.slice(cookie.length + 1);
  return stub.fetch('https://clip.internal/internal/owner', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Owner-Area': studio ? 'studio' : 'analytics',
      'X-Owner-Session': session ? await hash(session) : ''
    },
    body: await request.text()
  });
}

// This handler runs only inside the existing stats singleton.
export async function ownerAction(request, store, env) {
  const body = await request.json().catch(() => null);
  if (!body?.action) return deny();
  const { sql } = store;
  const kv = store.kv;
  const owner = kv.get('owner');
  const session = kv.get('ownerSession');
  const current = !!(
    owner &&
    session &&
    session.expires > Date.now() &&
    session.digest === request.headers.get('X-Owner-Session')
  );
  const makeCookie = (value, age) => ({
    'Set-Cookie':
      cookie +
      '=' +
      value +
      '; Max-Age=' +
      age +
      '; Path=/; Secure; HttpOnly; SameSite=Strict'
  });
  if (body.action === 'status')
    return reply({
      registered: !!owner,
      current,
      expires: current ? session.expires : undefined
    });
  if (body.action === 'logout') {
    if (current) kv.delete('ownerSession');
    return reply({}, 200, makeCookie('', 0));
  }
  if (typeof body.action === 'string' && body.action.startsWith('studio.')) {
    if (!current || request.headers.get('X-Owner-Area') !== 'studio')
      return deny();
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
    if (!current) return reply({}, 401);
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
    const totals = sql.exec('SELECT slug,downloads FROM ext_stats').toArray();
    return reply({
      rows,
      totals,
      asOf: new Date().toISOString(),
      expires: session.expires
    });
  }
  if (!['begin', 'finish'].includes(body.action)) return deny();
  if (
    !owner &&
    (!env.OWNER_SETUP_HASH ||
      typeof body.code !== 'string' ||
      (await hash(body.code)) !== env.OWNER_SETUP_HASH)
  )
    return deny();
  try {
    if (body.action === 'begin') {
      const options = owner
        ? await generateAuthenticationOptions({
            rpID,
            userVerification: 'required'
          })
        : await generateRegistrationOptions({
            rpID,
            rpName: 'Toolso.me',
            userName: 'Toolso.me owner',
            authenticatorSelection: {
              residentKey: 'required',
              userVerification: 'required'
            }
          });
      const pending = (kv.get('pending') || [])
        .filter((p) => p.until > Date.now())
        .slice(-31);
      kv.put('pending', [
        ...pending,
        {
          challenge: options.challenge,
          register: !owner,
          until: Date.now() + 180000
        }
      ]);
      return reply({ options, register: !owner });
    }
    const pending = kv.get('pending') || [];
    const p = pending.find(
      (x) =>
        x.challenge === body.challenge &&
        x.register === !owner &&
        x.until > Date.now()
    );
    if (!p) return deny();
    kv.put(
      'pending',
      pending.filter((x) => x !== p)
    );
    const expected = {
      response: body.response,
      expectedOrigin: origin,
      expectedRPID: rpID,
      expectedChallenge: p.challenge,
      requireUserVerification: true
    };
    let credential;
    if (owner) {
      if (body.response.id !== owner.id) return deny();
      const check = await verifyAuthenticationResponse({
        ...expected,
        credential: owner
      });
      if (!check.verified) return deny();
      credential = { ...owner, counter: check.authenticationInfo.newCounter };
    } else {
      const check = await verifyRegistrationResponse(expected);
      if (!check.verified) return deny();
      credential = check.registrationInfo.credential;
    }
    const token = crypto.randomUUID() + crypto.randomUUID();
    const digest = await hash(token);
    // Recheck after async verification. There is no public re-enrollment path.
    const nowOwner = kv.get('owner');
    if (nowOwner?.id !== owner?.id || nowOwner?.counter !== owner?.counter)
      return deny();
    store.transactionSync(() => {
      kv.put('owner', credential);
      kv.put('ownerSession', { digest, expires: Date.now() + hours * 3600000 });
      kv.delete('pending');
    });
    return reply({}, 200, makeCookie(token, hours * 3600));
  } catch {
    return deny();
  }
}
