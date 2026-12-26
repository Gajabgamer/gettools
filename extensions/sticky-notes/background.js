importScripts('sync.js', 'note-tools.js');
const scripts = ['note-tools.js', 'common.js', 'content.js'];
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
// Only a device-local entry may contain an exact return address. Never pass
// these entries to displayNote, the sync library or the export pipeline.
const addressKey = (id) => 'return:' + id;
const visitKey = (id) => 'visit:' + id;
const pendingKey = (id) => 'reveal:' + id;
const patternFor = (origin) => {
  const u = new URL(origin);
  return u.protocol + '//' + u.hostname + '/*';
};
async function allowed(pattern) {
  return (
    !!pattern &&
    pattern !== syncPattern &&
    chrome.permissions.contains({ origins: [pattern] })
  );
}
function pageTitle(tab) {
  const title = tab.title || '';
  if (
    !tab.url ||
    /[?#]|(?:\w+\.)+\w+\//.test(title) ||
    decodeURIPath(tab.url).includes(title.trim())
  )
    return '';
  return noteTools.shortLabel(title, 36);
}
function decodeURIPath(url) {
  try {
    return decodeURI(url);
  } catch {
    return url;
  }
}
function linkPolicy(href) {
  const u = new URL(href);
  if (
    u.username ||
    u.password ||
    /token|passw|oauth|reset|secret|session|signature|authcode|[?&](?:key|code|sig)=|[a-z\d_-]{48}/i.test(
      href
    ) ||
    href.length > 2048
  )
    return 'blocked';
  return u.search || u.hash ? 'exact' : 'simple';
}
async function capture(n, tabId, confirmExact = false, force = false) {
  if (!n.link?.key) return;
  const { remember } = await storage.get('remember');
  if (!remember && !force) return;
  const tab = await chrome.tabs.get(tabId);
  const page = await pageFor(tab.url);
  if (!visible(n, page)) return;
  const policy = linkPolicy(tab.url);
  if (policy === 'blocked' || (policy === 'exact' && !confirmExact)) return;
  await storage.set({ [addressKey(n.id)]: { href: tab.url, key: page.key } });
}
async function reconcile() {
  const patterns = new Set(
    (await records())
      .filter((n) => n.link && !n.deleted)
      .map((n) => patternFor(n.link.origin))
  );
  const granted = new Set();
  for (const p of patterns) if (await allowed(p)) granted.add(p);
  const registrations = await chrome.scripting.getRegisteredContentScripts();
  const ids = registrations
    .filter((r) => !granted.has(r.matches[0]) || r.js.join() !== scripts.join())
    .map((r) => r.id);
  if (ids.length) await chrome.scripting.unregisterContentScripts({ ids });
  for (const pattern of granted)
    if (
      !registrations.some(
        (r) => r.matches[0] === pattern && !ids.includes(r.id)
      )
    )
      await register(pattern);
}
async function revoke() {
  await reconcile();
  for (const [id, watch] of Object.entries(
    await chrome.storage.session.get(null)
  )) {
    if (!/^\d+$/.test(id) || (await allowed(watch.pattern))) continue;
    await chrome.tabs
      .sendMessage(Number(id), { type: 'hide' }, { frameId: 0 })
      .catch(() => {});
    await chrome.storage.session.remove(id);
  }
}
async function revisit(n, tabId, homepage, manual) {
  if (!n.link) throw Error('This note is no longer attached.');
  const pattern = patternFor(n.link.origin);
  const active = await chrome.tabs.get(tabId);
  if (visible(n, await pageFor(active.url))) {
    await inject(tabId);
    await chrome.tabs.sendMessage(
      tabId,
      { type: 'refresh', open: n.id },
      { frameId: 0 }
    );
    return;
  }
  const permitted = await allowed(pattern);
  if (permitted) {
    for (const tab of await chrome.tabs.query({
      url: pattern,
      currentWindow: true
    })) {
      if (!visible(n, await pageFor(tab.url))) continue;
      await chrome.tabs.update(tab.id, { active: true });
      await inject(tab.id);
      await chrome.tabs.sendMessage(
        tab.id,
        { type: 'refresh', open: n.id },
        { frameId: 0 }
      );
      return;
    }
  }
  const key = addressKey(n.id);
  const href =
    n.link.kind === 'site' || homepage
      ? n.link.origin + '/'
      : (await storage.get(key))[key]?.href;
  if (
    !href ||
    (!homepage &&
      (!visible(n, await pageFor(href)) || linkPolicy(href) === 'blocked'))
  )
    return { missing: true };
  if (manual) {
    await chrome.tabs.create({ url: href });
    return;
  }
  if (!permitted && !homepage)
    return { permission: pattern, syncHost: pattern === syncPattern };
  if (homepage) {
    await chrome.tabs.create({ url: href });
    return;
  }
  await reconcile();
  const tab = await chrome.tabs.create({ url: 'about:blank', active: false });
  await chrome.storage.session.set({
    [pendingKey(tab.id)]: { id: n.id, expires: Date.now() + 30000 }
  });
  await chrome.tabs.update(tab.id, { active: true, url: href });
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
  if (
    previous?.link &&
    (!note?.link ||
      note.deleted ||
      note.link.key !== previous.link.key ||
      note.link.origin !== previous.link.origin)
  )
    await storage.remove([addressKey(id), visitKey(id)]);
  if (
    previous?.link?.origin !== note?.link?.origin ||
    (previous?.deleted !== note?.deleted && note?.link)
  )
    await reconcile();
  const watchers = await chrome.storage.session.get(null);
  for (const [key, page] of Object.entries(watchers)) {
    if (!/^\d+$/.test(key)) continue;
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
  if (sender.url?.split('#')[0] === chrome.runtime.getURL('sync.html')) {
    if (m.type === 'access') return reconcile();
    return syncCommand(m);
  }
  const popup = sender.url === popupURL;
  const tabId = popup ? m.tabId : sender.tab?.id;
  let page;
  if (!popup) {
    if (!tabId || sender.frameId !== 0) throw Error('Unsupported frame');
    page = await pageFor(m.href);
    if (!page || sender.origin !== page.origin) throw Error('Page changed');
    if (m.type === 'read') {
      await chrome.storage.session.set({ [tabId]: page });
      const key = pendingKey(tabId);
      const pending = (await chrome.storage.session.get(key))[key];
      const notes = (await allNotes()).filter((n) => visible(n, page));
      if (pending) await chrome.storage.session.remove(key);
      let open = pending?.expires > Date.now() ? pending.id : undefined;
      let visit;
      if (!open && m.arrival && notes.length && (await allowed(page.pattern))) {
        const flags = await storage.get(notes.map((n) => visitKey(n.id)));
        visit = notes.find((n) => flags[visitKey(n.id)])?.id;
        open = visit;
      }
      return { notes, open, visit };
    }
  } else if (
    ['init', 'place', 'restoreSite', 'show', 'remember'].includes(m.type)
  ) {
    const tab = await chrome.tabs.get(tabId);
    page = await pageFor(tab.url);
    if (page) page.policy = linkPolicy(tab.url);
    if (m.type === 'init') {
      const data = await storage.get(null);
      const { desk } = data;
      if (desk && !m.snapshot) requestSync(50);
      return {
        connected: !!desk,
        syncHost: page?.pattern === syncPattern,
        page,
        automatic: await allowed(page?.pattern),
        defaults: data.noteDefaults || {},
        remember: !!data.remember,
        allSites: await chrome.permissions.contains({
          origins: ['https://*/*', 'http://*/*']
        }),
        notes: (await allNotes()).map((n) => ({
          ...n,
          visit: !!data[visitKey(n.id)],
          canReturn: !!data[addressKey(n.id)],
          here: !!visible(n, page)
        }))
      };
    }
    if (!page || page.key !== m.key)
      throw Error('Page changed. Reopen Sticky Notes.');
    if (m.type === 'remember') {
      const n = (await storage.get(m.id))[m.id];
      if (!n || !visible(n, page)) throw Error('Open the attached page first.');
      return capture(n, tabId, m.exact, true);
    }
    if (m.type === 'restoreSite') {
      await reconcile();
      if (m.enabled) {
        await inject(tabId);
        await chrome.tabs.sendMessage(
          tabId,
          { type: 'resume' },
          { frameId: 0 }
        );
      }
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
          create: m.create,
          exact: m.exact,
          font: m.font,
          size: m.size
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
  if (popup && m.type === 'revisit' && previous)
    return revisit(previous, tabId, m.homepage, m.manual);
  if (popup && m.type === 'forget') return storage.remove(addressKey(m.id));
  if (popup && m.type === 'visit' && previous?.link) {
    const key = visitKey(m.id);
    if (!m.enabled) return storage.remove(key);
    if (!(await allowed(patternFor(previous.link.origin))))
      throw Error('Enable Show on revisits on this site first.');
    return storage.set({ [key]: true });
  }
  if (!popup && m.type === 'revealed') return storage.remove(visitKey(m.id));
  if (m.type === 'repick' && !popup && previous) {
    await chrome.tabs.sendMessage(
      tabId,
      { type: 'pick', id: m.id, key: page.key, create: false },
      { frameId: 0 }
    );
    return;
  }
  if (m.type === 'share' && previous) {
    await chrome.tabs.create({
      url: chrome.runtime.getURL('share.html#' + m.id)
    });
    return;
  }
  if (m.type === 'defaults')
    return (await storage.get('noteDefaults')).noteDefaults || {};
  if (popup && m.type === 'remove' && previous)
    return storeNote(null, previous);
  if (popup && m.type === 'undo' && !previous) {
    if (m.note.synced) throw Error('Restore this note in Desk.');
    const { here, canReturn, visit, ...rest } = m.note;
    await persist(rest);
    return rest;
  }
  if (!previous && !m.create)
    throw Error('Note no longer exists. Reopen Sticky Notes.');
  const note = previous ? { ...previous } : fresh(m.id, m.tone);
  if (!previous) {
    Object.assign(note, (await storage.get('noteDefaults')).noteDefaults);
    if (['clean', 'hand', 'mono', 'serif'].includes(m.font)) note.font = m.font;
    if (['small', 'regular', 'large'].includes(m.size)) note.size = m.size;
  }
  if (m.type === 'patch') {
    const { title, font, size } = m.patch;
    if (typeof title === 'string') {
      note.title = title.trim().slice(0, 120);
      note.updated = Date.now();
    }
    if (['clean', 'hand', 'mono', 'serif'].includes(font)) note.font = font;
    if (['small', 'regular', 'large'].includes(size)) note.size = size;
    if (m.asDefault && font && size)
      await storage.set({ noteDefaults: { font: note.font, size: note.size } });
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
          ...appearance(previous),
          text: previous.text,
          review: true
        });
      }
      note.text = text;
      note.updated = Date.now();
    }
    if (Number.isInteger(tone)) note.tone = tone;
    if (popup && typeof pinned === 'boolean') note.pinned = pinned;
    if (popup && m.patch.link === null) {
      note.link = null;
      delete note.suggestion;
    }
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
    const tab = await chrome.tabs.get(tabId);
    const heading = pageTitle(tab);
    const label = noteTools.shortLabel(m.label || '', 28);
    note.suggestion =
      kind === 'site'
        ? new URL(page.origin).host
        : [label, heading !== label ? heading : ''].filter(Boolean).join(' · ');
    await storeNote(note, previous, tabId);
    await capture(note, tabId, m.exact);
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
chrome.tabs.onUpdated.addListener((id, info) => {
  if (info.status === 'complete')
    schedule(async () => {
      const key = pendingKey(id);
      const pending = (await chrome.storage.session.get(key))[key];
      if (!pending) return;
      const tab = await chrome.tabs.get(id).catch(() => null);
      if (!tab || tab.url === 'about:blank' || tab.status === 'loading') return;
      const n = (await storage.get(pending.id))[pending.id];
      if (!n || !visible(n, await pageFor(tab.url)))
        await chrome.storage.session.remove(key);
    });
});
chrome.tabs.onRemoved.addListener((id) =>
  chrome.storage.session.remove([String(id), pendingKey(id)])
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
chrome.permissions.onRemoved.addListener(() => schedule(revoke));
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== 'sticky') return;
  schedule(async () => {
    const page = await pageFor(tab.url);
    if (!page) return;
    await inject(tab.id);
    const note = fresh(crypto.randomUUID());
    Object.assign(note, (await storage.get('noteDefaults')).noteDefaults);
    note.suggestion = pageTitle(tab);
    note.text = info.selectionText || '';
    note.link = { kind: 'page', origin: page.origin, key: page.key };
    await storeNote(note, null, tab.id);
    await capture(note, tab.id);
    await chrome.tabs.sendMessage(
      tab.id,
      { type: 'refresh', open: note.id },
      { frameId: 0 }
    );
  }).catch(() => {});
});
