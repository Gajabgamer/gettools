importScripts('sync.js');
const scripts = ['common.js', 'content.js'];
const storage = chrome.storage.local;
const trusted = storage.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
const popupURL = chrome.runtime.getURL('popup.html');
const visible = (note, page) =>
  note.link &&
  page &&
  note.link.origin === page.origin &&
  (note.link.kind === 'site' || note.link.key === page.key);

async function digest(value) {
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(value)
  );
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('');
}

// Match exact routes (including query and fragment) without saving full URLs.
async function pageFor(href) {
  if (!/^https?:\/\//.test(href)) return null;
  const url = new URL(href);
  if (
    [
      'chromewebstore.google.com',
      'chrome.google.com',
      'microsoftedge.microsoft.com'
    ].includes(url.hostname)
  )
    return null;
  return {
    origin: url.origin,
    key: await digest(url.href),
    pattern: url.protocol + '//' + url.hostname + '/*'
  };
}

async function register(pattern) {
  const id = 'sticky-' + (await digest(pattern));
  if (
    (await chrome.scripting.getRegisteredContentScripts({ ids: [id] })).length
  )
    return;
  await chrome.scripting.registerContentScripts([
    { id, matches: [pattern], js: scripts, runAt: 'document_idle' }
  ]);
}
async function reconcile() {
  const { origins = [] } = await chrome.permissions.getAll();
  const granted = origins.filter(
    (x) => x !== syncPattern && /^https?:\/\/[^*]+\/\*$/.test(x)
  );
  const registrations = await chrome.scripting.getRegisteredContentScripts();
  const ids = registrations
    .filter((x) => !granted.includes(x.matches[0]))
    .map((x) => x.id);
  if (ids.length) await chrome.scripting.unregisterContentScripts({ ids });
  for (const pattern of granted) await register(pattern);
}

async function inject(tabId) {
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: scripts });
  } catch {
    throw Error(
      'Cannot place notes here. Open a regular web page and try again.'
    );
  }
}

async function allNotes() {
  return (await records()).filter((n) => !n.deleted).map(displayNote);
}

// Only the worker writes notes. Fields are patched independently so dragging
// a note in one tab cannot overwrite the text being edited in another.
async function storeNote(note, previous, source) {
  const saved = await prepareChange(note, previous);
  await persist(saved, previous, source);
  if (saved?.cloud?.op) requestSync();
  return saved && displayNote(saved);
}
async function persist(note, previous, source) {
  const id = note?.id ?? previous.id;
  if (note) await storage.set({ [id]: note });
  else await storage.remove(id);
  const watchers = await chrome.storage.session.get(null);
  for (const [key, page] of Object.entries(watchers)) {
    const tabId = Number(key);
    if (
      tabId === source ||
      !(visible(previous || {}, page) || visible(note || {}, page))
    )
      continue;
    chrome.tabs
      .sendMessage(tabId, { type: 'refresh' }, { frameId: 0 })
      .catch(() => {});
  }
  return note;
}

function fresh(id, tone = 0) {
  return { id, text: '', tone, pinned: false, updated: Date.now(), link: null };
}

async function handle(m, sender) {
  await trusted;
  if (sender.url === chrome.runtime.getURL('sync.html')) return syncCommand(m);
  const popup = sender.url === popupURL;
  const tabId = popup ? m.tabId : sender.tab?.id;
  let page;
  if (!popup) {
    if (!tabId || sender.frameId !== 0) throw Error('Unsupported frame');
    page = await pageFor(m.href);
    if (!page || sender.origin !== page.origin) throw Error('Page changed');
    if (m.type === 'read') {
      await chrome.storage.session.set({ [tabId]: page });
      return (await allNotes())
        .filter((n) => visible(n, page))
        .map((n) => ({ ...n, here: true }));
    }
  } else if (['init', 'place', 'restoreSite', 'show'].includes(m.type)) {
    page = await pageFor((await chrome.tabs.get(tabId)).url);
    if (m.type === 'init') {
      const { origins = [] } = await chrome.permissions.getAll();
      const { desk } = await storage.get('desk');
      if (desk && !m.snapshot) requestSync(50);
      return {
        connected: !!desk,
        syncHost: page?.pattern === syncPattern,
        page,
        automatic: !!page && origins.includes(page.pattern),
        notes: (await allNotes()).map((n) => ({
          ...n,
          here: !!visible(n, page)
        }))
      };
    }
    if (!page || page.key !== m.key)
      throw Error('Page changed. Reopen Sticky Notes.');
    if (m.type === 'restoreSite') {
      await reconcile();
      if (m.enabled) await inject(tabId);
      return;
    }
    await inject(tabId);
    if (m.type === 'show') {
      await chrome.tabs.sendMessage(
        tabId,
        { type: 'refresh', open: m.id },
        { frameId: 0 }
      );
      return;
    }
    if (m.kind === 'element') {
      await chrome.tabs.sendMessage(
        tabId,
        {
          type: 'pick',
          id: m.id,
          tone: m.tone,
          key: page.key,
          create: m.create
        },
        { frameId: 0 }
      );
      return;
    }
  }
  if (typeof m.id !== 'string' || !/^([a-f0-9-]{36})$/i.test(m.id))
    throw Error('Invalid note');
  const previous = (await storage.get(m.id))[m.id];
  if (previous?.deleted && popup && m.type === 'undo')
    return storeNote({ ...previous, deleted: false }, previous);
  if (previous?.deleted) throw Error('Note moved to trash.');
  if (!popup && m.type !== 'anchor' && !visible(previous || {}, page))
    throw Error('Note has moved');
  if (popup && m.type === 'remove' && previous)
    return storeNote(null, previous);
  if (popup && m.type === 'undo' && !previous) {
    if (m.note.synced) throw Error('Restore this note in Desk.');
    const { here, ...rest } = m.note;
    await persist(rest);
    return rest;
  }
  if (!previous && !m.create)
    throw Error('Note no longer exists. Reopen Sticky Notes.');
  const note = previous ? { ...previous } : fresh(m.id, m.tone);
  if (m.type === 'patch') {
    const { text, tone, pinned, position } = m.patch;
    if (typeof text === 'string') {
      if (
        previous?.cloud &&
        typeof m.before === 'string' &&
        m.before !== previous.text &&
        text !== previous.text
      ) {
        await persist({
          ...fresh(crypto.randomUUID(), previous.tone),
          text: previous.text,
          review: true
        });
      }
      note.text = text;
      note.updated = Date.now();
    }
    if (Number.isInteger(tone)) note.tone = tone;
    if (popup && typeof pinned === 'boolean') note.pinned = pinned;
    if (popup && m.patch.link === null) note.link = null;
    if (!popup && position) note.link = { ...note.link, position };
    return storeNote(note, previous, popup ? undefined : tabId);
  }
  if (
    (popup && m.type === 'place') ||
    (!popup && m.type === 'anchor' && page.key === m.key)
  ) {
    const kind = popup ? m.kind : 'element';
    note.link = {
      origin: page.origin,
      kind,
      key: kind === 'site' ? null : page.key,
      target: popup ? null : m.target
    };
    await storeNote(note, previous, tabId);
    chrome.tabs
      .sendMessage(tabId, { type: 'refresh', open: note.id }, { frameId: 0 })
      .catch(() => {});
    return;
  }
  throw Error('Page changed. Try again.');
}

let queue = Promise.resolve();
function schedule(fn) {
  const next = queue.then(fn);
  queue = next.catch(() => {});
  return next;
}
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  schedule(() => handle(message, sender)).then(
    (value) => respond({ ok: true, value }),
    (e) => respond({ ok: false, error: e.message })
  );
  return true;
});
chrome.tabs.onRemoved.addListener((id) =>
  chrome.storage.session.remove(String(id))
);
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'sticky',
      title: 'Add a sticky note to this page',
      contexts: ['page', 'selection', 'link', 'image'],
      documentUrlPatterns: ['http://*/*', 'https://*/*']
    });
  });
  schedule(reconcile);
});
chrome.runtime.onStartup.addListener(() => schedule(reconcile));
chrome.runtime.onStartup.addListener(() => requestSync(50));
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === 'desk-sync') requestSync(50);
});
chrome.permissions.onAdded.addListener(() => schedule(reconcile));
chrome.permissions.onRemoved.addListener(() => schedule(reconcile));
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== 'sticky') return;
  schedule(async () => {
    const page = await pageFor(tab.url);
    if (!page) return;
    await inject(tab.id);
    const note = fresh(crypto.randomUUID());
    note.text = info.selectionText || '';
    note.link = { kind: 'page', origin: page.origin, key: page.key };
    await storeNote(note, null, tab.id);
    await chrome.tabs.sendMessage(
      tab.id,
      { type: 'refresh', open: note.id },
      { frameId: 0 }
    );
  }).catch(() => {});
});
