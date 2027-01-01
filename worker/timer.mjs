import {
  apply,
  blank,
  deadline,
  settle
} from '../src/pages/extensions/timer/clock.ts';
import { buildPushPayload } from '@block65/webcrypto-web-push';
const key = 'standalone:timer';
const subscriptionKey = (id) => 'push:timer:' + id;
const providers = new Set([
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com'
]);
export function validSubscription(sub) {
  try {
    const u = new URL(sub.endpoint);
    return (
      sub.endpoint.length < 2048 &&
      u.protocol === 'https:' &&
      !u.port &&
      !u.username &&
      !u.password &&
      !u.hash &&
      (providers.has(u.hostname) ||
        u.hostname.endsWith('.push.apple.com') ||
        u.hostname.endsWith('.notify.windows.com')) &&
      /^[A-Za-z0-9_-]{87}$/.test(sub.keys.p256dh) &&
      /^[A-Za-z0-9_-]{22}$/.test(sub.keys.auth)
    );
  } catch {
    return false;
  }
}
export function dropPush(kv, id) {
  kv.delete(subscriptionKey(id));
}
export function timerAction(kv, data, now, id, ext, env) {
  const { action, owner, command } = data;
  if (typeof owner !== 'string' || !/^[-a-f0-9]{36}$/.test(owner))
    return { error: 400 };
  const pushKey =
    (!ext && env.TIMER_VAPID_PRIVATE_KEY && env.TIMER_VAPID_PUBLIC_KEY) ||
    undefined;
  const pushId = subscriptionKey(id);
  if (action === 'subscribe') {
    if (!pushKey || !validSubscription(data.subscription))
      return { error: 400 };
    const { endpoint, keys } = data.subscription;
    kv.put(pushId, {
      owner,
      endpoint,
      keys: { auth: keys.auth, p256dh: keys.p256dh }
    });
  } else if (action === 'unsubscribe') dropPush(kv, id);
  else if (!['pull', 'command'].includes(action)) return { error: 400 };
  const before = kv.get(key) || blank();
  let timer = settle(before, now);
  if (action === 'command') {
    if (data.rev !== timer.rev) return { error: 409 };
    if (command?.type === 'start' && timer.id && !timer.finished)
      return { error: 409 };
    try {
      timer = apply(timer, command, now, owner);
    } catch {
      return { error: 400 };
    }
    if (
      timer.owner === owner &&
      (command.type === 'start' || command.type === 'transfer')
    )
      kv.put('timer:origin', id);
    if (!timer.id) kv.delete('timer:origin');
  }
  if (before !== timer) kv.put(key, timer);
  const push = kv.get(pushId)?.owner === owner;
  const pushFailed =
    push && timer.finished && kv.get('timer:failed') === timer.id;
  return { timer, now, pushKey, push, pushFailed };
}
export function nextTimer(kv) {
  const state = kv.get(key);
  if (!state?.id || kv.get('timer:sent') === state.id) return Infinity;
  return state.ended || deadline(state) || Infinity;
}
export async function finishTimer(kv, env, now) {
  const raw = kv.get(key);
  if (!raw?.id) return;
  const s = settle(raw, now);
  if (!s.finished || kv.get('timer:sent') === s.id) return;
  kv.put(key, s);
  kv.put('timer:sent', s.id);
  const id = kv.get('timer:origin'),
    sub = kv.get(subscriptionKey(id));
  if (
    !sub ||
    sub.owner !== s.owner ||
    now - s.ended > 60000 ||
    !(kv.get('s:' + id)?.expires > now)
  )
    return;
  try {
    const request = await buildPushPayload(
      {
        data: { id: s.id, rev: s.rev, type: s.mode },
        options: { ttl: 45, urgency: 'high' }
      },
      sub,
      {
        publicKey: env.TIMER_VAPID_PUBLIC_KEY,
        privateKey: env.TIMER_VAPID_PRIVATE_KEY,
        subject: 'https://toolso.me'
      }
    );
    if (
      kv.get(key)?.rev !== s.rev ||
      kv.get(subscriptionKey(id))?.endpoint !== sub.endpoint
    )
      return;
    const response = await fetch(sub.endpoint, {
      ...request,
      redirect: 'error',
      signal: AbortSignal.timeout(9000)
    });
    if (!response.ok) {
      kv.put('timer:failed', s.id);
      if (
        [404, 410].includes(response.status) &&
        kv.get(subscriptionKey(id))?.endpoint === sub.endpoint
      )
        dropPush(kv, id);
    }
  } catch {
    kv.put('timer:failed', s.id);
  }
}
