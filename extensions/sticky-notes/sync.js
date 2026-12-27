// Imported only by the trusted service worker. No account secrets, raw URLs,
// positions, or page contents are sent through the page messaging channel.
const deskOrigin = 'https://toolso.me';
const syncPattern =
  new URL(deskOrigin).protocol + '//' + new URL(deskOrigin).hostname + '/*';
const deskUrl = deskOrigin + '/extensions/desk';
const statusKey = 'deskStatus';
const isRecord = (n) =>
  n?.id && typeof n.text === 'string' && n.id.length === 36;
async function records() {
  return Object.values(await storage.get(null)).filter(isRecord);
}
function displayNote({ cloud, ...n }) {
  return cloud ? { ...n, synced: true, pending: !!cloud.op } : n;
}
function appearance(n) {
  return {
    title: n.title || '',
    font: n.font || 'clean',
    size: n.size || 'regular',
    ...(n.design ? { design: n.design } : {})
  };
}
function fields(n) {
  const { text, tone, pinned } = n;
  const l = n.link;
  const link =
    n.cloud?.textOnly || !l
      ? null
      : {
          kind: l.kind,
          origin: l.origin,
          key: l.key ?? null,
          target: l.target ?? null
        };
  return { ...appearance(n), text, tone, pinned, link, deleted: !!n.deleted };
}
function enqueue(n, changes) {
  return {
    ...n,
    cloud: {
      ...n.cloud,
      op: crypto.randomUUID(),
      patch: { ...n.cloud.patch, ...changes }
    }
  };
}
async function prepareChange(note, prior) {
  if (!note) {
    if (!prior?.cloud) return null;
    return enqueue({ ...prior, deleted: true }, { deleted: true });
  }
  if (!prior) {
    const { desk } = await storage.get('desk');
    if (desk?.automatic) {
      note.cloud = { owner: desk.account, rev: 0, textOnly: desk.textOnly };
      return enqueue(note, fields(note));
    }
  }
  if (!prior?.cloud) return note;
  const before = fields(prior);
  const diff = Object.fromEntries(
    Object.entries(fields(note)).filter(
      ([k, v]) => JSON.stringify(v) !== JSON.stringify(before[k])
    )
  );
  return Object.keys(diff).length ? enqueue(note, diff) : note;
}
let timer, flight, again;
function requestSync(delay = 900) {
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), delay);
}
async function api(token, action, body = {}) {
  const result = await fetch(
    deskOrigin +
      (action.startsWith('file') ? '/api/notes/files' : '/api/notes'),
    {
      method: 'POST',
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store',
      headers: {
        Authorization: 'Bearer ' + token,
        'X-Desk': '1',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ action, ...body }),
      signal: AbortSignal.timeout(12000)
    }
  );
  if (result.ok || result.status === 409) return result.json();
  throw Object.assign(
    Error(result.status === 413 ? 'File quota reached' : 'Could not sync'),
    { status: result.status }
  );
}
async function status(message) {
  await chrome.storage.session.set({ [statusKey]: message });
}
async function clearAccount(desk) {
  if ((await storage.get('desk')).desk?.token !== desk.token) return;
  for (const n of await records()) {
    if (n.cloud?.owner !== desk.account) continue;
    // Pending work stays isolated until this same account reconnects.
    if (n.cloud.op)
      await storage.set({
        ['held:' + desk.account + ':' + n.id]: { record: n }
      });
    await persist(null, n);
  }
  await storage.remove(['desk', boardStore(desk.account)]);
  await chrome.alarms.clear('desk-sync');
  await status('Disconnected');
}
async function callDesk(desk, action, body) {
  try {
    return await api(desk.token, action, body);
  } catch (e) {
    if (e.status !== 401) throw e;
    const credentials = await api(desk.refresh, 'refresh');
    await schedule(async () => {
      if ((await storage.get('desk')).desk?.token !== desk.token)
        throw Error('Disconnected');
      Object.assign(desk, credentials);
      await storage.set({
        desk: { ...(await storage.get('desk')).desk, ...credentials }
      });
    });
    return api(desk.token, action, body);
  }
}
function fromServer(n, prior, owner) {
  const { rev, ...note } = n;
  const textOnly = prior?.cloud?.textOnly || false;
  if (
    prior?.link &&
    (textOnly ||
      (note.link?.origin === prior.link.origin &&
        note.link?.key === prior.link.key &&
        JSON.stringify(note.link.target) === JSON.stringify(prior.link.target)))
  )
    note.suggestion = prior.suggestion;
  if (textOnly) note.link = prior.link;
  else if (
    note.link &&
    prior?.link?.position &&
    note.link.key === prior.link.key &&
    note.link.origin === prior.link.origin
  )
    note.link.position = prior.link.position;
  return { ...note, cloud: { owner, rev, textOnly } };
}

async function upload(desk, n) {
  const { op, rev, patch } = n.cloud;
  const result = await callDesk(desk, 'save', {
    id: n.id,
    op,
    base: rev,
    patch
  });
  await schedule(async () => {
    const local = (await storage.get(n.id))[n.id];
    if (local?.cloud?.owner !== desk.account) return;
    if (result.error === 409) {
      // Preserve both texts. Never implicitly restore a remote tombstone.
      const copy = {
        ...fresh(crypto.randomUUID(), local.tone),
        ...appearance(local),
        pinned: local.pinned,
        text: local.text,
        link: local.link,
        review: true
      };
      await persist(copy);
    }
    const remote = result.note && fromServer(result.note, local, desk.account);
    if (remote && !result.error && local.cloud.op !== op) {
      // A newer local edit arrived while the previous write was in flight.
      const next = fields(local),
        before = fields(n);
      const diff = Object.fromEntries(
        Object.entries(next).filter(
          ([k, v]) => JSON.stringify(v) !== JSON.stringify(before[k])
        )
      );
      const merged = {
        ...remote,
        ...diff,
        suggestion: 'link' in diff ? local.suggestion : remote.suggestion,
        link: 'link' in diff ? local.link : remote.link
      };
      await persist(
        Object.keys(diff).length ? enqueue(merged, diff) : remote,
        local
      );
      again = true;
    } else await persist(remote, local);
  });
}
async function cycle() {
  await trusted;
  const { desk } = await storage.get('desk');
  if (!desk) return;
  try {
    await chrome.alarms.create('desk-sync', { periodInMinutes: 1 });
    await status('Syncing…');
    let skipped = false;
    for (const n of await records()) {
      if (n.cloud?.owner !== desk.account || !n.cloud.op) continue;
      try {
        if (n.cloud.purge) {
          const result = await callDesk(desk, 'purge', {
            id: n.id,
            op: n.cloud.op,
            base: n.cloud.rev
          });
          await schedule(async () => {
            const old = (await storage.get(n.id))[n.id];
            if (old?.cloud?.op !== n.cloud.op) return;
            if (result.note)
              await persist(fromServer(result.note, old, desk.account), old);
            else {
              await persist(null, old);
              await noteFiles.clearNote(desk.account, n.id);
            }
          });
        } else await upload(desk, n);
      } catch (e) {
        if (![400, 413, 422].includes(e.status)) throw e;
        // A rejected edit should never block the rest of the queue or sign-out.
        // Retain the draft locally and pull the last accepted copy, if any.
        await schedule(async () => {
          const latest = (await storage.get(n.id))[n.id];
          if (latest?.cloud?.op !== n.cloud.op) return;
          if (!latest.deleted) {
            await persist({
              ...fresh(crypto.randomUUID(), latest.tone),
              text: latest.text,
              link: latest.link,
              ...appearance(latest),
              pinned: latest.pinned,
              review: true
            });
          }
          await persist(null, latest);
          delete desk.cursor;
        });
        skipped = true;
      }
    }
    await syncBoards(desk).catch(() => {});
    const result = await callDesk(desk, 'pull', { cursor: desk.cursor });
    await schedule(async () => {
      const current = (await storage.get('desk')).desk;
      if (current?.token !== desk.token) return;
      const byId = new Map((await records()).map((n) => [n.id, n]));
      const seen = new Set();
      for (const n of result.notes) {
        seen.add(n.id);
        const old = byId.get(n.id);
        if (
          old &&
          (old.cloud?.owner !== desk.account ||
            old.cloud.op ||
            old.cloud.rev >= n.rev)
        )
          continue;
        await persist(fromServer(n, old, desk.account), old);
      }
      if (result.full)
        for (const old of byId.values()) {
          if (
            old.cloud?.owner === desk.account &&
            !old.cloud.op &&
            !seen.has(old.id)
          ) {
            await persist(null, old);
            await noteFiles.clearNote(desk.account, old.id);
          }
        }
      await storage.set({
        desk: { ...current, cursor: result.cursor, last: Date.now() }
      });
      await status(
        skipped
          ? 'Some notes need review. Check length, placement or account capacity.'
          : 'Synced'
      );
    });
  } catch (e) {
    if (e.status === 401) await schedule(() => clearAccount(desk));
    else await status('Waiting to sync · retrying automatically');
  }
}
function syncNow() {
  if (flight) {
    again = true;
    return flight;
  }
  flight = cycle()
    .catch(() => status('Waiting to sync'))
    .finally(() => {
      flight = null;
      if (again) {
        again = false;
        requestSync(200);
      }
    });
  return flight;
}

async function syncCommand(m) {
  const { desk } = await storage.get('desk');
  if (m.type === 'summary') {
    const notes = await records();
    return {
      boards: boardState(await storage.get(null)),
      account: desk?.account,
      last: desk?.last,
      automatic: !!desk?.automatic,
      textOnly: !!desk?.textOnly,
      status: (await chrome.storage.session.get(statusKey))[statusKey],
      pending: notes.filter((n) => n.cloud?.op).length,
      local: notes.filter((n) => !n.cloud),
      count: notes.filter((n) => n.cloud && !n.deleted).length
    };
  }
  if (m.type === 'login' && !desk) {
    const verifier =
      crypto.randomUUID().replaceAll('-', '') +
      crypto.randomUUID().replaceAll('-', '').slice(0, 11);
    const tab = await chrome.tabs.create({ url: deskUrl + '#connect' });
    await chrome.storage.session.set({
      pairing: { tab: tab.id, expires: Date.now() + 300000, verifier }
    });
    return;
  }
  if (!desk || m.account !== desk.account)
    throw Error('Open Sync again to check your account.');
  if (m.type === 'sync') {
    requestSync(10);
    return;
  }
  if (m.type === 'logout') {
    if ((await records()).some((n) => n.cloud?.op))
      throw Error('Sync pending notes before disconnecting.');
    if (flight) throw Error('Sync is running. Try again in a moment.');
    // Never wait for network while holding the local write queue.
    void callDesk(desk, 'logout')
      .then(() => schedule(() => clearAccount(desk)))
      .catch((e) => {
        if (e.status === 401) return schedule(() => clearAccount(desk));
        return status('Could not disconnect. Check your connection.');
      });
    return;
  }
  if (m.type === 'select') {
    const selected = new Set(m.ids);
    for (const n of await records()) {
      if (!selected.has(n.id) || n.cloud) continue;
      delete n.review;
      n.cloud = { owner: desk.account, rev: 0, textOnly: !!m.textOnly };
      await noteFiles.moveOwner('device', desk.account, n.id);
      await persist(enqueue(n, fields(n)), n);
    }
    await storage.set({
      desk: { ...desk, automatic: !!m.automatic, textOnly: !!m.textOnly }
    });
    requestSync(10);
  }
}

const base64 = (bytes) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replaceAll('/', '_')
    .replaceAll('+', '-')
    .replaceAll('=', '');
chrome.runtime.onMessageExternal.addListener((m, sender, respond) => {
  if (
    sender.id ||
    sender.frameId !== 0 ||
    sender.url?.split('#')[0] !== deskUrl ||
    sender.origin !== deskOrigin
  )
    return;
  (async () => {
    const { pairing } = await chrome.storage.session.get('pairing');
    if (
      !pairing ||
      pairing.tab !== sender.tab?.id ||
      pairing.expires < Date.now() ||
      (await storage.get('desk')).desk
    )
      return;
    if (m.type === 'challenge') {
      const challenge = base64(
        await crypto.subtle.digest(
          'SHA-256',
          new TextEncoder().encode(pairing.verifier)
        )
      );
      return { ok: true, challenge };
    }
    if (m.type !== 'authorize' || typeof m.code !== 'string') return;
    const desk = await api(m.code, 'exchange', { verifier: pairing.verifier });
    await schedule(async () => {
      if ((await storage.get('desk')).desk) throw Error('Already connected');
      await chrome.storage.session.remove('pairing');
      await storage.set({ desk });
      for (const [key, value] of Object.entries(await storage.get(null))) {
        if (key.startsWith('held:' + desk.account + ':')) {
          await persist(value.record);
          await storage.remove(key);
        }
      }
    });
    requestSync(20);
    return { ok: true };
  })().then(
    (result) => respond(result || { ok: false }),
    () => respond({ ok: false })
  );
  return true;
});

async function fileCommand(m, sender) {
  if (sender.url !== popupURL && sender.url !== floatURL(m.id))
    throw Error('Open Sticky Notes first.');
  if (!['filePut', 'fileGet', 'fileDelete', 'fileList'].includes(m.action))
    throw Error('Invalid file action.');
  const data = await storage.get(['desk', m.id]);
  const n = data[m.id],
    desk = data.desk;
  if (
    !desk ||
    !n?.cloud?.rev ||
    n.deleted ||
    desk.account !== m.owner ||
    n.cloud.owner !== desk.account
  )
    throw Error('Wait for the note to sync.');
  const result = await callDesk(desk, m.action, {
    ...m.data,
    id: m.id,
    action: m.action
  });
  if ((await storage.get('desk')).desk?.account !== m.owner)
    throw Error('Disconnected.');
  return result;
}
