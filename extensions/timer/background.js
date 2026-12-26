import {
  apply,
  blank,
  deadline,
  defaults,
  settle,
  title
} from '../../src/pages/extensions/timer/clock';
import { customTone } from '../../src/pages/extensions/timer/tones';

const site = 'https://toolso.me',
  desk = site + '/extensions/desk',
  local = chrome.storage.local;
const ready = local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
let queue = Promise.resolve();
function serialize(run) {
  const job = queue.then(async () => {
    await ready;
    return run();
  });
  queue = job.catch(() => {});
  return job;
}
async function sound(prefs) {
  if (!customTone(prefs)) return;
  if (
    !(
      await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] })
    ).length
  ) {
    await chrome.offscreen.createDocument({
      url: 'sound.html',
      reasons: ['AUDIO_PLAYBACK'],
      justification: 'Play the user-selected Timer completion cue.'
    });
  }
  if (!(await chrome.runtime.sendMessage({ type: 'play-cue', prefs }))?.ok)
    throw Error('Sound unavailable. Check browser audio.');
}
async function alert(prefs, text, tag, test = false) {
  const failures = [];
  const visual = async () => {
    if (prefs.floating) {
      const last = await chrome.windows.getLastFocused().catch(() => null);
      const bounds =
        last && last.width >= 380
          ? {
              left: last.left + last.width - 380,
              top: last.top + 60
            }
          : {};
      await chrome.windows.create({
        url:
          chrome.runtime.getURL('banner.html') + '#' + encodeURIComponent(text),
        type: 'popup',
        width: 354,
        height: 156,
        focused: false,
        ...bounds
      });
      return;
    }
    if (!prefs.alerts) return;
    if (
      !(await chrome.permissions.contains({
        permissions: ['notifications']
      })) ||
      (await chrome.notifications.getPermissionLevel()) !== 'granted'
    )
      throw Error('Notifications blocked. Check browser and system settings.');
    const id = 'timer-' + (test ? crypto.randomUUID() : tag);
    await chrome.notifications.create(id, {
      type: 'basic',
      iconUrl: 'icons/icon-128.png',
      title: text,
      message: test
        ? 'Check the banner and selected sound.'
        : 'Open Timer to continue.',
      silent: prefs.tone !== 'System default',
      requireInteraction: !test,
      priority: 2
    });
  };
  for (const result of await Promise.allSettled([visual(), sound(prefs)]))
    if (result.status === 'rejected')
      failures.push(result.reason?.message || 'Alert unavailable');
  await local.set({ alertError: failures.join(' ') });
  return failures.join(' ');
}
async function remote(token, action, body = {}) {
  const r = await fetch(site + '/api/timer', {
    method: 'POST',
    credentials: 'omit',
    redirect: 'error',
    headers: {
      'Content-Type': 'application/json',
      'X-Desk': '1',
      Authorization: 'Bearer ' + token
    },
    body: JSON.stringify({ action, ...body }),
    signal: AbortSignal.timeout(8000)
  });
  if (!r.ok)
    throw Object.assign(
      Error(
        r.status === 409
          ? 'Timer changed. Refresh and try again.'
          : r.status === 401
            ? 'Reconnect Timer to Desk.'
            : 'Desk unavailable.'
      ),
      { status: r.status }
    );
  return r.json();
}
async function send(auth, action, body) {
  try {
    return await remote(auth.token, action, body);
  } catch (e) {
    if (e.status !== 401) throw e;
    try {
      const next = await remote(auth.refresh, 'refresh');
      await local.set({ auth: next });
      return await remote(next.token, action, body);
    } catch (err) {
      if (err.status === 401) {
        await local.remove(['auth', 'cloud']);
        await chrome.alarms.clear('sync');
      }
      throw err;
    }
  }
}
async function schedule(s, now) {
  const end = deadline(s);
  const previous = await chrome.alarms.get('finish');
  const when = end && Date.now() + end - now;
  if (!when) {
    if (previous) await chrome.alarms.clear('finish');
  } else if (!previous || Math.abs(previous.scheduledTime - when) > 750)
    await chrome.alarms.create('finish', { when });
  await chrome.action.setBadgeBackgroundColor({ color: '#ff792b' });
  await chrome.action.setBadgeText({
    text: s.finished ? 'Done' : !s.id ? '' : s.started ? 'ON' : 'II'
  });
  await chrome.action.setTitle({
    title:
      'Toolso.me Timer' +
      (s.finished
        ? ' · ' + title(s.mode)
        : s.id
          ? s.started
            ? ' · Running'
            : ' · Paused'
          : '')
  });
}
async function command(m) {
  const db = await local.get([
    'timer',
    'prefs',
    'owner',
    'auth',
    'cloud',
    'alertError',
    'notified'
  ]);
  const prefs = { ...defaults, ...db.prefs },
    owner = db.owner || crypto.randomUUID();
  if (!db.owner) await local.set({ owner });
  if (m.type === 'prefs') {
    await local.set({ prefs: m.prefs, alertError: '' });
    return;
  }
  if (m.type === 'preview') return sound(prefs);
  if (m.type === 'test') return alert(prefs, 'Timer test', 'test', true);
  if (m.type === 'connect') {
    if (db.timer?.id && !db.timer.finished)
      throw Error('Reset your local timer before connecting.');
    const verifier = base64(crypto.getRandomValues(new Uint8Array(32)));
    const tab = await chrome.tabs.create({ url: desk + '#connect-timer' });
    await chrome.storage.session.set({
      pair: { tab: tab.id, verifier, expires: Date.now() + 180000 }
    });
    return;
  }
  if (m.type === 'disconnect') {
    if (db.auth) await send(db.auth, 'logout');
    await local.remove(['auth', 'cloud']);
    await chrome.alarms.clear('sync');
    db.auth = null;
  }
  let timer = db.timer || blank(),
    now = Date.now(),
    error = '';
  if (db.auth) {
    try {
      const result = await send(db.auth, m.command ? 'command' : 'pull', {
        owner,
        command: m.command,
        rev: m.rev
      });
      timer = result.timer;
      now = result.now;
      if (timer.rev !== db.cloud?.rev) await local.set({ cloud: timer });
      if (!(await chrome.alarms.get('sync')))
        await chrome.alarms.create('sync', { periodInMinutes: 1 });
    } catch (e) {
      if (m.command) throw e;
      return {
        timer: db.cloud || blank(),
        now,
        owner,
        prefs,
        shared: true,
        error: e.message,
        alertError: db.alertError
      };
    }
  } else {
    const before = timer;
    timer = settle(timer, now);
    if (m.command) {
      if (m.rev !== timer.rev) throw Error('Timer changed. Try again.');
      timer = apply(timer, m.command, now, owner);
    }
    if (before !== timer) await local.set({ timer });
  }
  await schedule(timer, now);
  if (timer.finished && timer.owner === owner && db.notified !== timer.id) {
    await local.set({ notified: timer.id });
    if (timer.ended && Math.abs(now - timer.ended) < 120000) {
      db.alertError = await alert(prefs, title(timer.mode), timer.id);
    }
  }
  return {
    timer,
    owner,
    prefs,
    shared: !!db.auth,
    now,
    alertError: db.alertError,
    error
  };
}
chrome.runtime.onMessage.addListener((m, s, respond) => {
  if (
    s.id !== chrome.runtime.id ||
    s.url !== chrome.runtime.getURL('popup.html')
  )
    return;
  serialize(() => command(m)).then(
    (value) => respond({ value }),
    (err) => respond({ error: err.message })
  );
  return true;
});
const base64 = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
chrome.runtime.onMessageExternal.addListener((m, s, respond) => {
  if (
    s.id ||
    s.frameId !== 0 ||
    s.origin !== site ||
    s.url?.split('#')[0] !== desk
  )
    return;
  serialize(async () => {
    const { pair } = await chrome.storage.session.get('pair');
    const { auth, timer } = await local.get(['auth', 'timer']);
    if (
      !pair ||
      pair.tab !== s.tab?.id ||
      Date.now() > pair.expires ||
      auth ||
      (timer?.id && !timer.finished)
    )
      return;
    if (m.type === 'challenge')
      return {
        ok: true,
        challenge: base64(
          new Uint8Array(
            await crypto.subtle.digest(
              'SHA-256',
              new TextEncoder().encode(pair.verifier)
            )
          )
        )
      };
    if (m.type !== 'authorize' || typeof m.code !== 'string') return;
    const next = await remote(m.code, 'exchange', { verifier: pair.verifier });
    await chrome.storage.session.remove('pair');
    await local.set({ auth: next });
    await chrome.alarms.create('sync', { periodInMinutes: 1 });
    await command({ type: 'read' });
    return { ok: true };
  }).then(
    (v) => respond(v || { ok: false }),
    () => respond({ ok: false })
  );
  return true;
});
const wake = () =>
  serialize(() => command({ type: 'read' })).catch(() =>
    local.set({ alertError: 'Timer unavailable. Reopen Timer to retry.' })
  );
chrome.alarms.onAlarm.addListener(wake);
chrome.runtime.onStartup.addListener(wake);
chrome.runtime.onInstalled.addListener(wake);
async function openTimer(id) {
  await chrome.notifications.clear(id);
  try {
    await chrome.action.openPopup();
  } catch {
    await chrome.tabs.create({ url: chrome.runtime.getURL('popup.html') });
  }
}
function registerClick() {
  const clicks = chrome.notifications?.onClicked;
  if (clicks && !clicks.hasListener(openTimer)) clicks.addListener(openTimer);
}
registerClick();
chrome.permissions.onAdded.addListener((grant) => {
  registerClick();
  if (grant.permissions?.includes('notifications'))
    void serialize(async () => {
      const { prefs } = await local.get('prefs');
      await local.set({
        prefs: { ...defaults, ...prefs, alerts: true },
        alertError: ''
      });
    });
});
chrome.permissions.onRemoved.addListener((grant) => {
  if (grant.permissions?.includes('notifications'))
    void serialize(async () => {
      const { prefs } = await local.get('prefs');
      await local.set({ prefs: { ...defaults, ...prefs, alerts: false } });
    });
});
