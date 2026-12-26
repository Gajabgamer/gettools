import { deadline, fields } from '../../src/pages/extensions/todo/model';

const origin = 'https://toolso.me';
const deskURL = origin + '/extensions/desk';
const local = chrome.storage.local;
const ready = local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
const session = chrome.storage.session;
const blank = () => ({ items: [], automatic: false, held: {} });
let queue = Promise.resolve();
async function load() {
  await ready;
  return (await local.get('board')).board ?? blank();
}
function write(fn) {
  const job = queue.then(async () => {
    const state = await load();
    const result = await fn(state);
    await local.set({ board: state });
    await scheduleAlarm(state.items);
    return result;
  });
  queue = job.catch(() => {});
  return job;
}
function visible(state) {
  const { items, desk, automatic, last, status } = state;
  return {
    tasks: items.filter((t) => !t.cloud?.purge).map(({ cloud, ...t }) => t),
    local: items.filter((t) => !t.cloud).map((t) => t.id),
    account: desk?.account,
    automatic,
    last,
    status,
    pending: items.filter((t) => t.cloud?.op).length
  };
}
async function scheduleAlarm(items) {
  const clocks = items.map((t) => t.timer).filter(Boolean);
  const timer =
    clocks
      .sort((a, b) => (deadline(a) || Infinity) - (deadline(b) || Infinity))
      .find((c) => deadline(c) > Date.now()) || clocks[0];
  const end = deadline(timer);
  const expired = end && end <= Date.now();
  const alarm = await chrome.alarms.get('focus');
  if (end && !expired) {
    if (alarm?.scheduledTime !== end)
      await chrome.alarms.create('focus', { when: end });
  } else if (alarm) await chrome.alarms.clear('focus');
  await chrome.action.setBadgeBackgroundColor({ color: '#087562' });
  await chrome.action.setBadgeText({
    text: expired ? 'Done' : timer ? (timer.started ? '▶' : 'Ⅱ') : ''
  });
  if (expired && (await local.get('notified')).notified !== end) {
    await local.set({ notified: end });
    if (
      (await local.get('notify')).notify &&
      (await chrome.permissions.contains({ permissions: ['notifications'] }))
    ) {
      await chrome.notifications
        .create('focus', {
          type: 'basic',
          title: 'Toolso.me To-Do',
          iconUrl: 'icons/icon-128.png',
          message:
            timer.mode === 'break'
              ? 'Break finished.'
              : 'Focus session complete.'
        })
        .catch(() => {});
    }
  }
}
function mark(t, patch, purge = false) {
  return {
    ...t,
    cloud: {
      op: crypto.randomUUID(),
      patch: { ...t.cloud?.patch, ...patch },
      purge
    }
  };
}
let timer,
  flight,
  again = false;
function request(delay = 600) {
  clearTimeout(timer);
  timer = setTimeout(() => void sync(), delay);
}
async function remote(token, action, fields = {}) {
  const r = await fetch(origin + '/api/tasks', {
    method: 'POST',
    redirect: 'error',
    cache: 'no-store',
    credentials: 'omit',
    headers: {
      'X-Desk': '1',
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + token
    },
    body: JSON.stringify({ action, ...fields }),
    signal: AbortSignal.timeout(12000)
  });
  if (r.ok || r.status === 409) return r.json();
  throw Object.assign(Error('Desk unavailable'), { status: r.status });
}
function current(s, desk) {
  return s.desk?.token === desk.token;
}
async function call(desk, action, data) {
  try {
    return await remote(desk.token, action, data);
  } catch (e) {
    if (e.status !== 401) throw e;
    const fresh = await remote(desk.refresh, 'refresh');
    await write((s) => {
      if (!current(s, desk)) throw Error('Disconnected');
      s.desk = fresh;
      Object.assign(desk, fresh);
    });
    return remote(desk.token, action, data);
  }
}
async function disconnect(desk) {
  await write((s) => {
    if (!current(s, desk)) return;
    const pending = s.items.filter((t) => t.cloud?.op);
    if (pending.length) s.held[desk.account] = pending;
    s.items = s.items.filter((t) => !t.cloud);
    delete s.desk;
    delete s.cursor;
    delete s.last;
    delete s.status;
    delete s.warning;
    s.automatic = false;
  });
  await chrome.alarms.clear('sync');
}
function localCopy(t) {
  return {
    ...t,
    id: crypto.randomUUID(),
    rev: 0,
    title: ('Review · ' + t.title).slice(0, 350),
    deleted: false,
    timer: null,
    cloud: undefined
  };
}
async function push(desk, t) {
  const { op, patch, purge } = t.cloud;
  let response;
  try {
    // A user can empty trash while the initial delete is still queued.
    if (purge && patch.deleted) {
      response = await call(desk, 'save', {
        id: t.id,
        base: t.rev,
        op: t.cloud.beforePurge,
        patch
      });
    }
    if (!response?.error) {
      response = await call(desk, purge ? 'purge' : 'save', {
        id: t.id,
        base: response?.task?.rev ?? t.rev,
        op,
        patch
      });
    }
  } catch (e) {
    if (![400, 413, 422].includes(e.status)) throw e;
    response = { error: e.status };
  }
  await write((s) => {
    if (!current(s, desk)) return;
    const i = s.items.findIndex((x) => x.id === t.id),
      latest = s.items[i];
    if (!latest?.cloud) return;
    const saved = response.task;
    if (response.error) {
      s.items.splice(i, 1);
      if (!purge) s.items.unshift(localCopy(latest));
      if (saved) s.items.push({ ...saved, cloud: {} });
      delete s.cursor;
      s.warning =
        response.reason === 'timer'
          ? 'Another timer is active. Review the local task copy.'
          : 'A change needs review. Check local copies and Desk capacity.';
    } else if (response.removed) s.items.splice(i, 1);
    else if (latest.cloud.op === op) s.items[i] = { ...saved, cloud: {} };
    else {
      // Rebase edits that landed while the previous write was in flight.
      const patch = Object.fromEntries(
        Object.entries(fields(latest)).filter(
          ([k, v]) => JSON.stringify(t[k]) !== JSON.stringify(v)
        )
      );
      const rebased = { ...saved, ...patch, cloud: {} };
      s.items[i] =
        Object.keys(patch).length || latest.cloud.purge
          ? mark(rebased, patch, latest.cloud.purge)
          : rebased;
      again = true;
    }
  });
}
async function cycle() {
  const { desk, items } = await load();
  if (!desk) return;
  try {
    // Commit a queued stop before starting the next task's timer.
    const pending = items
      .filter((t) => t.cloud?.op)
      .sort((a, b) => Number(!!a.timer) - Number(!!b.timer));
    for (const t of pending) await push(desk, t);
    const before = await load();
    if (!current(before, desk)) return;
    const result = await call(desk, 'pull', { cursor: before.cursor });
    await write((s) => {
      if (!current(s, desk)) return;
      const incoming = new Map(result.tasks.map((t) => [t.id, t]));
      const merged = [];
      for (const item of s.items) {
        const newer = incoming.get(item.id);
        incoming.delete(item.id);
        if (!item.cloud || item.cloud.op) merged.push(item);
        else if (newer) merged.push({ ...newer, cloud: {} });
        else if (!result.full) merged.push(item);
      }
      for (const t of incoming.values()) merged.push({ ...t, cloud: {} });
      s.items = merged;
      s.cursor = result.cursor;
      s.status = 'Synced';
      s.last = Date.now();
    });
  } catch (e) {
    if (e.status === 401) await disconnect(desk);
    else
      await write((s) => {
        if (current(s, desk)) s.status = 'Waiting to sync';
      });
  }
}
function sync() {
  if (flight) {
    again = true;
    return flight;
  }
  flight = cycle().finally(() => {
    flight = null;
    if (again) {
      again = false;
      request(250);
    }
  });
  return flight;
}
async function command(m) {
  if (m.type === 'read') {
    const state = await load();
    return { ...visible(state), warning: state.warning };
  }
  if (m.type === 'login') {
    if ((await load()).desk) throw Error('Already connected.');
    const verifier = base64(crypto.getRandomValues(new Uint8Array(32)));
    const tab = await chrome.tabs.create({ url: deskURL + '#connect-todo' });
    await session.set({
      pair: { tab: tab.id, verifier, expires: Date.now() + 300000 }
    });
    return;
  }
  if (m.type === 'refresh') {
    request(10);
    return;
  }
  if (m.type === 'logout') {
    if (flight) await flight;
    const s = await load();
    if (!s.desk || s.desk.account !== m.account)
      throw Error('Check your account.');
    if (s.items.some((t) => t.cloud?.op))
      throw Error('Sync pending edits before disconnecting.');
    try {
      await call(s.desk, 'logout');
    } catch (e) {
      if (e.status !== 401) throw e;
    }
    await disconnect(s.desk);
    return;
  }
  return write((s) => {
    if (s.desk?.account !== m.account)
      throw Error('Account changed. Reopen To-Do.');
    if (m.type === 'dismiss') {
      delete s.warning;
      return;
    }
    if (m.type === 'select' && s.desk) {
      if (
        s.items.some((t) => t.cloud && t.timer) &&
        s.items.some((t) => !t.cloud && t.timer && m.ids.includes(t.id))
      )
        throw Error('Stop one timer before syncing the other.');
      s.automatic = !!m.automatic;
      s.items = s.items.map((t) =>
        !t.cloud && !t.deleted && m.ids.includes(t.id) ? mark(t, fields(t)) : t
      );
      request(10);
      return;
    }
    if (m.type !== 'change') throw Error('Unknown command');
    const { task, patch, purge } = m.command;
    const idx = s.items.findIndex((t) => t.id === task.id),
      old = s.items[idx];
    if (
      old
        ? old.updated !== task.updated || old.rev !== task.rev
        : task.rev !== 0 || !patch.title
    )
      throw Error('Task changed. Review the latest version.');
    if (purge && !old?.deleted) throw Error('Move to trash first.');
    const next = {
      ...(old || task),
      ...patch,
      updated: Math.max(Date.now(), (old?.updated || 0) + 1)
    };
    if (
      next.timer &&
      s.items.some((t) => t.id !== next.id && t.timer) &&
      !old?.timer
    )
      throw Error('Stop the active timer first.');
    const cloud = old?.cloud || (!old && s.automatic && s.desk);
    if (cloud) request();
    if (old?.cloud?.purge) throw Error('Deletion is pending.');
    if (purge && !cloud) s.items.splice(idx, 1);
    else if (purge) {
      const removed = mark(next, {}, true);
      removed.cloud.beforePurge = old.cloud.op;
      s.items[idx] = removed;
    } else if (old) s.items[idx] = cloud ? mark(next, patch, purge) : next;
    else s.items.unshift(cloud ? mark(next, fields(next)) : next);
  });
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (
    sender.id !== chrome.runtime.id ||
    !sender.url?.startsWith(chrome.runtime.getURL('popup.html'))
  )
    return;
  command(m).then(
    (value) => reply({ value }),
    (e) => reply({ error: e.message })
  );
  return true;
});
const base64 = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('/', '_')
    .replaceAll('+', '-')
    .replaceAll('=', '');
chrome.runtime.onMessageExternal.addListener((m, sender, respond) => {
  if (
    sender.id ||
    sender.frameId !== 0 ||
    sender.origin !== origin ||
    sender.url?.split('#')[0] !== deskURL
  )
    return;
  (async () => {
    const { pair } = await session.get('pair');
    if (
      !pair ||
      sender.tab?.id !== pair.tab ||
      Date.now() > pair.expires ||
      (await load()).desk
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
    const desk = await remote(m.code, 'exchange', { verifier: pair.verifier });
    await write((s) => {
      if (s.desk) throw Error('Already connected.');
      s.desk = desk;
      s.items.push(...(s.held[desk.account] || []));
      delete s.held[desk.account];
    });
    await session.remove('pair');
    await chrome.alarms.create('sync', { periodInMinutes: 1 });
    request(10);
    return { ok: true };
  })().then(
    (v) => respond(v || { ok: false }),
    () => respond({ ok: false })
  );
  return true;
});
async function wake() {
  const state = await load();
  await scheduleAlarm(state.items);
  if (state.desk) {
    await chrome.alarms.create('sync', { periodInMinutes: 1 });
    request(10);
  }
  await chrome.alarms.create('trash', { periodInMinutes: 1440 });
  await cleanTrash(state);
}
async function cleanTrash(state) {
  const expired = state.items.some(
    (t) => t.deleted && !t.cloud && Date.now() - t.updated >= 30 * 86400000
  );
  if (expired)
    await write((s) => {
      s.items = s.items.filter(
        (t) => !t.deleted || t.cloud || Date.now() - t.updated < 30 * 86400000
      );
    });
}
chrome.alarms.onAlarm.addListener(async (a) => {
  if (a.name === 'focus') await scheduleAlarm((await load()).items);
  if (a.name === 'sync') await sync();
  if (a.name === 'trash') await cleanTrash(await load());
});
chrome.runtime.onInstalled.addListener(wake);
chrome.runtime.onStartup.addListener(wake);
