import { DurableObject } from 'cloudflare:workers';
import { buildPushPayload } from '@block65/webcrypto-web-push';
import { validSubscription } from './timer.mjs';

const ttl = new Map([
  ['15m', 900000],
  ['1h', 3600000],
  ['24h', 86400000]
]);
const idPattern = /^[a-f0-9]{64}$/;
const limit = 10 * 1024 * 1024 + 640000;
const chunk = 96 * 1024;
const json = (body, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (error, status = 400) => json({ error }, status);
const secret = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
    n.toString(16).padStart(2, '0')
  ).join('');
const label = (value) =>
  typeof value === 'string'
    ? value
        .replace(/[\p{C}]/gu, '')
        .trim()
        .slice(0, 32)
    : '';

export function relayRoute(request, env, allow) {
  const action = request.headers.get('Relay-Action');
  if (
    request.method !== 'POST' ||
    ![
      'create',
      'claim',
      'status',
      'approve',
      'remove',
      'send',
      'open',
      'cancel',
      'push',
      'rename'
    ].includes(action)
  )
    return fail('Unknown action.');
  const heavy = action === 'send' || action === 'create';
  if (
    !allow(
      request.headers.get('CF-Connecting-IP'),
      'relay-' + (heavy ? 'write' : 'read'),
      heavy ? 25 : 480,
      60000
    )
  )
    return fail('Please try again in a minute.', 429);
  const length = Number(request.headers.get('content-length'));
  if (!length || length > (action === 'send' ? limit : 8192))
    return fail('Invalid request size.', 413);
  // Pair IDs are allocated here so a deleted pair cannot be recreated by ID.
  const id = action === 'create' ? secret() : request.headers.get('Relay-Id');
  if (!idPattern.test(id)) return fail('Invalid pairing.');
  const stub = env.RELAY_PAIRS.get(env.RELAY_PAIRS.idFromName(id));
  const headers = new Headers(request.headers);
  headers.set('Relay-Id', id);
  return stub.fetch('https://private/pair', {
    method: 'POST',
    body: request.body,
    headers
  });
}

function discard(kv, item) {
  for (let i = 0; i < item.parts; i++) kv.delete(item.id + i);
  item.parts = 0;
}
function clean(kv, pair, now) {
  pair.messages = pair.messages.filter((item) => {
    if (item.until > now) return true;
    discard(kv, item);
    return false;
  });
}

export class RelayPair extends DurableObject {
  async fetch(request) {
    const h = request.headers,
      action = h.get('Relay-Action'),
      token = h.get('Relay-Token');
    if (!idPattern.test(token)) return fail('Invalid device.', 403);
    let data;
    try {
      data =
        action === 'send'
          ? new Uint8Array(await request.arrayBuffer())
          : await request.json();
    } catch {
      return fail('Invalid request.');
    }
    if (!data || typeof data !== 'object') return fail('Invalid request.');
    const storage = this.ctx.storage,
      kv = storage.kv,
      now = Date.now();
    let notify,
      next,
      invalidated = false;
    const response = storage.transactionSync(() => {
      let p = kv.get('pair');
      if (action === 'create' && !p) {
        if (!label(data.name)) return fail('Name this device.');
        const ticket = secret();
        p = {
          ticket,
          until: now + 180000,
          active: false,
          sides: [{ token, name: label(data.name), last: now }],
          messages: []
        };
        kv.put('pair', p);
        next = p.until;
        return json({ id: h.get('Relay-Id'), ticket, until: p.until });
      }
      if (!p || (!p.active && now >= p.until))
        return fail('Pairing expired or device removed.', 410);
      let me = p.sides.findIndex((s) => s.token === token);
      if (action === 'claim' && me < 0) {
        if (
          p.active ||
          !p.ticket ||
          p.ticket !== data.ticket ||
          p.sides.length !== 1
        )
          return fail('Invitation used or expired.', 409);
        if (!label(data.name)) return fail('Name this device.');
        delete p.ticket;
        p.sides.push({ token, name: label(data.name), last: now });
        me = 1;
      }
      if (me < 0) return fail('Device is not paired.', 403);
      const self = p.sides[me],
        other = p.sides[1 - me];
      if (action === 'remove') {
        for (const msg of p.messages) discard(kv, msg);
        kv.delete('pair');
        invalidated = true;
        return json({ ok: true });
      }
      if (action === 'approve' && other && !p.active) {
        self.approved = true;
        if (other.approved) {
          p.active = true;
          p.created = now;
          p.until = null;
        }
      }
      const count = p.messages.length;
      clean(kv, p, now);
      if (!p.active && !['approve', 'claim', 'status'].includes(action))
        return fail('Confirm the pairing on both devices.', 409);
      let result;
      if (action === 'rename') {
        if (!label(data.name)) return fail('Choose a device name.');
        self.name = label(data.name);
      }
      if (action === 'push') {
        if (
          data.sub &&
          (!validSubscription(data.sub) || !this.env.RELAY_VAPID_PRIVATE_KEY)
        )
          return fail('Push alerts are unavailable.');
        self.push = data.sub || null;
      }
      if (action === 'send') {
        const id = h.get('Relay-Message'),
          duration = ttl.get(h.get('Relay-Ttl'));
        if (
          !duration ||
          !idPattern.test(id) ||
          data.length < 29 ||
          data.length > limit
        )
          return fail('Invalid delivery.');
        const existing = p.messages.find((m) => m.id === id);
        if (existing?.cancelled)
          return fail('This transfer was cancelled.', 409);
        if (existing)
          return existing.from === me
            ? json({ id, until: existing.until })
            : fail('Message conflict.', 409);
        if (
          p.messages.length >= 30 ||
          p.messages.reduce((n, m) => n + m.parts, 0) * chunk + data.length >
            32 * 1024 * 1024
        )
          return fail(
            'Inbox full. Remove pending items or wait for expiry.',
            409
          );
        const msg = {
          id,
          from: me,
          at: now,
          until: now + duration,
          once: h.get('Relay-Once') === '1',
          parts: 0
        };
        for (let offset = 0; offset < data.length; offset += chunk)
          kv.put(id + msg.parts++, data.slice(offset, offset + chunk));
        p.messages.push(msg);
        notify = other.push;
        result = json({ id, until: msg.until });
      }
      if (action === 'open' || action === 'cancel') {
        const msg = p.messages.find((m) => m.id === data.id);
        if (!msg || !msg.parts)
          return fail('This transfer is no longer available.', 410);
        if (action === 'open') {
          if (me === msg.from)
            return fail('Only the recipient can open this item.', 403);
          const parts = [];
          for (let i = 0; i < msg.parts; i++) parts.push(kv.get(msg.id + i));
          result = new Response(new Blob(parts), {
            headers: {
              'Content-Type': 'application/octet-stream',
              'Cache-Control': 'no-store'
            }
          });
          if (!msg.opened) {
            msg.opened = now;
            p.retrieved = (p.retrieved || 0) + 1;
            if (p.lastOpen && now - p.lastOpen < 7 * 86400000)
              p.repeat = (p.repeat || 0) + 1;
            p.lastOpen = now;
          }
          if (msg.once) discard(kv, msg);
        } else {
          if (me !== msg.from || msg.opened)
            return fail('Only unopened sends can be cancelled.', 409);
          discard(kv, msg);
          msg.cancelled = true;
        }
      }
      const update = action !== 'status' || now - self.last > 60000;
      if (update) self.last = now;
      if (update || p.messages.length !== count) kv.put('pair', p);
      next = p.active ? Math.min(...p.messages.map((m) => m.until)) : p.until;
      return (
        result ||
        json({
          name: self.name,
          peer: other?.name,
          last: other?.last,
          active: p.active,
          approved: !!self.approved,
          until: p.until,
          pushKey: this.env.RELAY_VAPID_PRIVATE_KEY
            ? this.env.RELAY_VAPID_PUBLIC_KEY
            : null,
          messages: p.messages
            .filter((m) => !m.cancelled)
            .map(({ id, at, until, once, from, parts, opened }) => ({
              id,
              at,
              until,
              once,
              opened,
              sent: from === me,
              available: !!parts
            }))
        })
      );
    });
    if (invalidated) await storage.deleteAlarm();
    else if (Number.isFinite(next) && action !== 'status')
      await storage.setAlarm(next);
    if (notify) this.ctx.waitUntil(this.notify(notify));
    return response;
  }
  async alarm() {
    const storage = this.ctx.storage,
      kv = storage.kv,
      p = kv.get('pair');
    if (!p) return;
    if (!p.active && p.until <= Date.now()) {
      kv.delete('pair');
      return;
    }
    clean(kv, p, Date.now());
    kv.put('pair', p);
    const next = p.active
      ? Math.min(...p.messages.map((m) => m.until))
      : p.until;
    if (Number.isFinite(next)) await storage.setAlarm(next);
  }
  async notify(sub) {
    try {
      const payload = await buildPushPayload(
        { data: { type: 'relay' }, options: { ttl: 180, urgency: 'high' } },
        sub,
        {
          publicKey: this.env.RELAY_VAPID_PUBLIC_KEY,
          privateKey: this.env.RELAY_VAPID_PRIVATE_KEY,
          subject: 'https://toolso.me'
        }
      );
      await fetch(sub.endpoint, {
        ...payload,
        redirect: 'error',
        signal: AbortSignal.timeout(8000)
      });
    } catch {
      /* The inbox remains the source of delivery status. */
    }
  }
}
