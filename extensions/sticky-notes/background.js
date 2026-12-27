importScripts(
  'sync.js',
  'board-core.js',
  'boards.js',
  'note-tools.js',
  'files.js',
  'windows.js',
  'capture.js',
  'pocket-copy.js'
);
acceptCopies();
const scripts = ['note-tools.js', 'common.js', 'content.js'];
const storage = chrome.storage.local;
const trusted = storage.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
const popupURL = chrome.runtime.getURL('popup.html');
const inlineURL = chrome.runtime.getURL('inline.html') + '#';
async function inlineMessage(m, sender) {
  const tab = sender.tab?.id;
  const token = sender.url.slice(inlineURL.length);
  if (
    !tab ||
    !sender.frameId ||
    !sender.documentId ||
    !/^[a-f0-9-]{36}$/.test(token)
  )
    throw Error('Invalid note frame');
  // Check the frame's document identity with the isolated content script. This
  // survives worker restarts and expires when the note closes or navigates.
  const context = await chrome.tabs.sendMessage(
    tab,
    {
      type: 'inlineContext',
      token,
      documentId: sender.documentId,
      bind: m.type === 'bindInline'
    },
    { frameId: 0 }
  );
  if (!context?.id || (m.id && m.id !== context.id))
    throw Error('Editor is no longer attached');
  if (m.type === 'inlineView') {
    return chrome.tabs.sendMessage(
      tab,
      { type: 'inlineView', token, view: m.view },
      { frameId: 0 }
    );
  }
  const id = context.id;
  const note = (await storage.get(id))[id];
  const page = await pageFor(context.href);
  if (!note || note.deleted || !visible(note, page))
    throw Error('Note has moved');
  if (m.type === 'bindInline')
    return { id, token, action: context.action, tabId: tab };
  if (
    ![
      'init',
      'patch',
      'files',
      'target',
      'place',
      'visit',
      'remove',
      'float'
    ].includes(m.type)
  )
    throw Error('Unavailable in a note frame');
  const client = { url: floatURL(id), inlineId: id, tab: sender.tab };
  if (m.type === 'files') return fileCommand(m, client);
  return handle({ ...m, tabId: tab }, client);
}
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
  if (saved && !previous) {
    const { boardPrefs, deviceLink } = await storage.get([
      'boardPrefs',
      'deviceLink'
    ]);
    const board = boardPrefs?.[saved.cloud?.owner || 'device'];
    if (board && board !== 'inbox' && (saved.cloud || deviceLink))
      await queueBoard(saved, board);
  }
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
  if (
    previous?.design?.remind !== note?.design?.remind ||
    previous?.design?.repeat !== note?.design?.repeat ||
    previous?.deleted !== note?.deleted
  )
    await setReminder(note, previous);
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
  return {
    id,
    text: '',
    tone,
    design: { paper: 'rules' },
    pinned: false,
    updated: Date.now(),
    link: null
  };
}

async function handle(m, sender) {
  await trusted;
  const settings =
    sender.url?.split('#')[0] === chrome.runtime.getURL('sync.html');
  if (
    (settings ||
      sender.url === popupURL ||
      (sender.url?.startsWith(popupURL + '#float=') && !sender.inlineId)) &&
    m.type === 'board'
  )
    return openBoard(m);
  if (settings) {
    if (m.type === 'trashCloud') {
      const n = (await storage.get(m.id))[m.id];
      if (!n?.deleted || !n.cloud || n.cloud.owner !== m.account)
        throw Error('Refresh Trash first.');
      if (n.cloud.purge) throw Error('Permanent deletion is pending sync.');
      if (m.permanent) {
        if (n.cloud.op) throw Error('Sync the deletion first.');
        await storage.set({
          [n.id]: {
            ...n,
            cloud: { ...n.cloud, purge: true, op: crypto.randomUUID() }
          }
        });
      } else await storeNote({ ...n, deleted: false }, n);
      requestSync(10);
      return;
    }
    if (m.type === 'restoreLocal') return restoreLocal(m.id);
    if (m.type === 'destroyLocal') return destroyLocal(m.id);
    if (m.type === 'access') return reconcile();
    return syncCommand(m);
  }
  const floating = sender.url?.startsWith(popupURL + '#float=');
  const popup = sender.url === popupURL || floating;
  if (floating && m.id && sender.url !== floatURL(m.id))
    throw Error('Wrong window');
  const tabId = popup ? m.tabId : sender.tab?.id;
  if (popup && m.type === 'target') {
    const tab = sender.inlineId
      ? await chrome.tabs.get(tabId)
      : await activeWebTab();
    const page = await pageFor(tab?.url);
    if (!page)
      throw Error(
        'Open Sticky Notes from the toolbar on the website you want.'
      );
    return {
      tabId: tab.id,
      page: { ...page, policy: linkPolicy(tab.url) },
      automatic: await allowed(page.pattern)
    };
  }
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
      const { large, focus, motion } =
        (await storage.get('stickyAccess')).stickyAccess || {};
      return { notes, open, visit, access: { large, focus, motion } };
    }
  } else if (
    ['init', 'place', 'restoreSite', 'show', 'remember'].includes(m.type)
  ) {
    const tab =
      floating && m.type === 'init' ? {} : await chrome.tabs.get(tabId);
    page = await pageFor(tab.url);
    if (floating && m.type === 'place' && tab.id !== (await activeWebTab())?.id)
      throw Error('The selected tab changed. Try again.');
    if (page) page.policy = linkPolicy(tab.url);
    if (m.type === 'init') {
      const data = await storage.get(null);
      const { desk } = data;
      if (desk && !m.snapshot) requestSync(50);
      return {
        connected: !!desk,
        ...(!sender.inlineId ? { boards: boardState(data) } : {}),
        newOwner: desk?.automatic ? desk.account : 'device',
        syncHost: page?.pattern === syncPattern,
        page,
        automatic: await allowed(page?.pattern),
        defaults: data.noteDefaults || {},
        remember: !!data.remember,
        allSites: await chrome.permissions.contains({
          origins: ['https://*/*', 'http://*/*']
        }),
        notes: (await allNotes())
          .filter((n) => !sender.inlineId || n.id === sender.inlineId)
          .map((n) => ({
            ...n,
            restore: data.restoreWindows?.includes(n.id),
            owner: data[n.id]?.cloud?.owner || 'device',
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
      if (floating)
        await chrome.windows.update(tab.windowId, { focused: true });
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
  if (!popup && m.type === 'media' && previous) {
    const files = await noteFiles.pageMedia(
      previous.cloud?.owner || 'device',
      previous.id
    );
    return files;
  }
  if (popup && m.type === 'restoreWindow' && previous) {
    const { restoreWindows = [] } = await storage.get('restoreWindows');
    await storage.set({
      restoreWindows: m.enabled
        ? [...new Set([...restoreWindows, m.id])]
        : restoreWindows.filter((id) => id !== m.id)
    });
    return;
  }
  if (m.type === 'float' && previous) {
    if (m.session && sender.url === popupURL && !previous.link)
      return openEditor(previous.id, m.area, 'quickSession');
    if (m.detach && previous.link) {
      const updated = { ...previous, link: null };
      delete updated.suggestion;
      await storeNote(updated, previous);
    }
    return openEditor(
      previous.id,
      m.area,
      m.settings
        ? 'settings'
        : m.edit
          ? { write: true, caret: m.caret, attached: !popup }
          : Number.isInteger(m.play)
            ? m.play
            : 'read'
    );
  }
  if (!popup && m.type === 'placeHere' && previous) {
    if (!['page', 'site', 'element'].includes(m.kind))
      throw Error('Unknown placement');
    const tab = await chrome.tabs.get(tabId);
    if ((await pageFor(tab.url))?.key !== page.key)
      throw Error('The page changed.');
    return handle(
      {
        type: 'place',
        tabId,
        id: previous.id,
        key: page.key,
        kind: m.kind,
        create: false,
        exact: false
      },
      { url: popupURL }
    );
  }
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
  if (m.type === 'defaults')
    return (await storage.get('noteDefaults')).noteDefaults || {};
  if (m.type === 'remove' && previous) {
    if (previous.cloud) return storeNote(null, previous);
    return trashLocal(previous);
  }
  if (popup && m.type === 'undo' && !previous) return restoreLocal(m.id);
  if (!previous && !m.create)
    throw Error('Note no longer exists. Reopen Sticky Notes.');
  const note = previous ? { ...previous } : fresh(m.id, m.tone);
  if (!previous) {
    Object.assign(note, (await storage.get('noteDefaults')).noteDefaults);
    if (['clean', 'hand', 'mono', 'serif'].includes(m.font)) note.font = m.font;
    if (['small', 'regular', 'large'].includes(m.size)) note.size = m.size;
  }
  if (m.type === 'patch') {
    const { title, font, size, design } = m.patch;
    if (design && typeof design === 'object') note.design = design;
    if (typeof title === 'string') {
      note.title = title.trim().slice(0, 120);
      note.updated = Date.now();
    }
    if (['clean', 'hand', 'mono', 'serif'].includes(font)) note.font = font;
    if (['small', 'regular', 'large'].includes(size)) note.size = size;
    if (popup && m.asDefault && font && size)
      await storage.set({
        noteDefaults: {
          ...(await storage.get('noteDefaults')).noteDefaults,
          font: note.font,
          size: note.size
        }
      });
    const { text, tone, pinned, position } = m.patch;
    if (typeof text === 'string') {
      if (
        (previous?.cloud ||
          (previous && (await storage.get('deviceLink')).deviceLink)) &&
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
    if (typeof pinned === 'boolean') note.pinned = pinned;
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
    if (!['site', 'page', 'element'].includes(kind))
      throw Error('Unknown placement');
    note.link = {
      origin: page.origin,
      kind,
      key: kind === 'site' ? null : page.key,
      target: popup ? null : m.target
    };
    const tab = await chrome.tabs.get(tabId);
    if ((await pageFor(tab.url))?.key !== page.key)
      throw Error('The page changed.');
    const heading = pageTitle(tab);
    const label = noteTools.shortLabel(m.label || '', 28);
    note.suggestion =
      kind === 'site'
        ? new URL(page.origin).host
        : [label, heading !== label ? heading : ''].filter(Boolean).join(' · ');
    await storeNote(note, previous, tabId);
    await capture(note, tabId, m.exact);
    chrome.tabs
      .sendMessage(
        tabId,
        { type: 'refresh', open: note.id, write: !previous && !note.text },
        { frameId: 0 }
      )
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
  // Chromium keeps the initial document URL on the message sender after a
  // same-document switch. Use the browser's current tab URL for that popup only.
  if (
    sender.frameId === 0 &&
    sender.url?.startsWith(popupURL + '#float=') &&
    sender.tab?.url?.startsWith(popupURL + '#float=')
  ) {
    sender = { ...sender, url: sender.tab.url };
  }
  if (message.type === 'capture' && sender.url === popupURL) {
    takeSnapshot(message).catch(notifyError);
    respond({ ok: true });
    return;
  }
  if (message.type === 'inlineOutside' || message.type === 'resumeQuick')
    return;
  (sender.url?.startsWith(inlineURL)
    ? schedule(() => inlineMessage(message, sender))
    : message.type === 'files'
      ? fileCommand(message, sender)
      : schedule(() => handle(message, sender))
  ).then(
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
chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== 'local' || !changes.stickyAccess) return;
  for (const key of Object.keys(await chrome.storage.session.get(null))) {
    if (/^\d+$/.test(key))
      chrome.tabs
        .sendMessage(Number(key), { type: 'refresh' }, { frameId: 0 })
        .catch(() => {});
  }
});
chrome.tabs.onRemoved.addListener((id) =>
  chrome.storage.session.remove([String(id), pendingKey(id)])
);
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    for (const [id, title, contexts] of [
      ['image', 'Save image to Sticky Notes', ['image']],
      ['selection', 'Save selected text as Quick Note', ['selection']],
      ['snapshot', 'Save page snapshot', ['page']]
    ]) {
      chrome.contextMenus.create({
        id,
        title,
        contexts,
        documentUrlPatterns: ['http://*/*', 'https://*/*']
      });
    }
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
  if (info.menuItemId !== 'sticky') {
    (async () => {
      const page = await pageFor(tab.url);
      if (!page) return;
      if (info.menuItemId === 'image') {
        const crop = await runInTab(
          tab.id,
          (src) => {
            const matches = Array.from(document.images)
              .filter((im) => im.currentSrc === src || im.src === src)
              .map((im) => im.getBoundingClientRect())
              .filter(
                (r) =>
                  r.x >= 0 &&
                  r.y >= 0 &&
                  r.right <= innerWidth &&
                  r.bottom <= innerHeight &&
                  r.width > 0 &&
                  r.height > 0
              );
            if (!matches.length) return null;
            const { x, y, width: w, height: h } = matches[0];
            return { x, y, w, h };
          },
          [info.srcUrl]
        );
        if (!crop) throw Error('Show the entire image or use Capture area.');
        return takeSnapshot({
          tabId: tab.id,
          key: page.key,
          kind: 'image',
          crop
        });
      }
      return takeSnapshot({
        tabId: tab.id,
        key: page.key,
        kind: info.menuItemId
      });
    })().catch(notifyError);
    return;
  }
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
      { type: 'refresh', open: note.id, write: !note.text },
      { frameId: 0 }
    );
  }).catch(() => {});
});
