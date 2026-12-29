// Only trusted extension UI may opt in. Never export account records, page
// addresses, device positions, Pocket contents, or extension credentials.
const boardApp = deskOrigin + '/board';
function boardDocument(url) {
  const page = url?.split('#')[0];
  return (
    page === deskUrl + '?app=1' ||
    page === boardApp ||
    (page?.startsWith(boardApp + '/') &&
      /^(inbox|[a-f0-9-]{36})$/.test(page.slice(boardApp.length + 1)))
  );
}
const emptyIndex = {
  boards: [{ id: 'inbox', name: 'My board' }],
  membership: {},
  rev: 0
};
const boardStore = (owner) => 'boardIndex:' + owner;
const purgeKey = (id) => 'boardPurge:' + id;
const moveKey = (id) => 'boardMove:' + id;
async function queueBoard(n, board, name) {
  const owner = n.cloud?.owner || 'device';
  const m = { op: crypto.randomUUID(), owner, id: n.id, board, name };
  await storage.set({ [moveKey(n.id)]: m });
  if (n.cloud) requestSync(10);
}
async function syncBoards(desk) {
  const data = await storage.get(null);
  let index;
  for (const [key, m] of Object.entries(data)) {
    if (
      !key.startsWith('boardMove:') ||
      m.owner !== desk.account ||
      data[m.id]?.cloud?.owner !== desk.account ||
      data[m.id].cloud.op
    )
      continue;
    const result = await callDesk(desk, 'boardMove', m);
    if (result.error) {
      await schedule(async () => {
        if ((await storage.get(key))[key]?.op === m.op)
          await storage.remove(key);
        await storage.set({
          boardIssue: 'Board unavailable. Choose a different board.'
        });
      });
      continue;
    }
    index = result;
    await schedule(async () => {
      if ((await storage.get(key))[key]?.op === m.op) await storage.remove(key);
    });
  }
  index ??= await callDesk(desk, 'boardIndex');
  if (index?.boards)
    await schedule(async () => {
      if ((await storage.get('desk')).desk?.account === desk.account)
        await storage.set({ [boardStore(desk.account)]: index });
    });
}
function boardState(data) {
  const local = data.deviceLink
    ? structuredClone(data[boardStore('device')] || emptyIndex)
    : null;
  const synced = data.desk
    ? structuredClone(data[boardStore(data.desk.account)] || emptyIndex)
    : null;
  for (const [key, m] of Object.entries(data)) {
    if (!key.startsWith('boardMove:')) continue;
    const index =
      m.owner === 'device'
        ? local
        : m.owner === data.desk?.account
          ? synced
          : null;
    if (!index) continue;
    index.membership[m.id] = m.board;
    if (m.name && !index.boards.some((b) => b.id === m.board))
      index.boards.push({ id: m.board, name: m.name });
  }
  return {
    local,
    synced,
    prefs: data.boardPrefs || {},
    issue: data.boardIssue
  };
}
// Discard the registered ID on navigation even without broad tabs access.
function forgetBoardTab(tab) {
  void schedule(async () => {
    const { boardTab } = await chrome.storage.session.get('boardTab');
    if (boardTab?.id === tab) await chrome.storage.session.remove('boardTab');
  });
}
chrome.tabs.onRemoved.addListener(forgetBoardTab);
chrome.tabs.onUpdated.addListener((id, change) => {
  if (change.status === 'loading') forgetBoardTab(id);
});
async function openBoard(m) {
  const data = await storage.get(null);
  const n = m.id ? data[m.id] : null;
  if (m.id && (!isRecord(n) || n.deleted)) throw Error('Save the note first.');
  const owner =
    n?.cloud?.owner ||
    (!n && data.desk && !m.local ? data.desk.account : 'device');
  if (m.board) {
    if (!n || (owner === 'device' && !data.deviceLink))
      throw Error('Connect this browser first.');
    await queueBoard(n, m.board, m.name);
  }
  if (n?.cloud) requestSync(10);
  const session = chrome.storage.session;
  const { boardTab } = await session.get('boardTab');
  const candidate = boardTab
    ? await chrome.tabs.get(boardTab.id).catch(() => null)
    : null;
  const tab =
    candidate &&
    (!candidate.url ||
      (boardDocument(candidate.url) && candidate.url.startsWith(boardApp)))
      ? candidate
      : null;
  const target =
    tab ||
    (await chrome.tabs.create({
      url: boardApp + (owner === 'device' ? '#device' : '')
    }));
  await session.set({
    boardIntent: {
      tab: target.id,
      id: n?.id,
      board: m.board || data[boardStore(owner)]?.membership[n?.id],
      owner,
      expires: Date.now() + 30000
    }
  });
  if (tab) {
    await chrome.tabs.update(tab.id, { active: true });
    await chrome.windows.update(tab.windowId, { focused: true });
  }
}
async function deviceSnapshot(data) {
  const items = [],
    moves = [],
    purged = [];
  for (const [key, v] of Object.entries(data)) {
    if (key.startsWith('boardMove:') && v.owner === 'device') moves.push(v);
    if (key.startsWith('boardPurge:')) purged.push(key.slice(11));
    const trash = key.startsWith('trash:');
    const n = trash ? v.record : v;
    if (!isRecord(n) || n.cloud || (!trash && key !== n.id)) continue;
    const patch = { ...fields(n), deleted: trash };
    items.push({
      id: n.id,
      updated: trash ? v.until - 30 * 86400000 : n.updated,
      patch,
      stamp: await digest(JSON.stringify(patch)),
      receipt: data.boardReceipt?.[n.id]
    });
  }
  const manifest = await noteFiles.inventory('device');
  const files = Object.fromEntries(
    items.filter((n) => manifest[n.id]).map((n) => [n.id, manifest[n.id]])
  );
  return { install: data.deviceLink, items, moves, purged, files };
}
async function importDevice(data, m) {
  if (
    !noteLink.validIndex(m.index) ||
    !Array.isArray(m.notes) ||
    m.notes.length > 300
  )
    throw Error('Invalid board');
  const notes = m.notes.map(noteLink.validated);
  if (notes.some((n) => !n)) throw Error('Invalid note');
  const current = await deviceSnapshot(data);
  if ((await digest(JSON.stringify(current))) !== m.version)
    return { retry: true };
  const receipt = {};
  for (const n of notes) {
    const old = data[n.id],
      bin = data['trash:' + n.id];
    if (old?.cloud || data['held:' + data.desk?.account + ':' + n.id]) continue;
    receipt[n.id] = {
      rev: n.rev,
      stamp: await digest(JSON.stringify(fields(n)))
    };
    if (n.deleted && bin) continue;
    const { cloud, ...note } = fromServer(n, old || bin?.record, 'device');
    delete note.deleted;
    if (n.deleted) {
      await trashLocal(note, n.updated);
    } else {
      if (bin) await restoreLocal(n.id);
      if (!old || JSON.stringify(fields(old)) !== JSON.stringify(fields(note)))
        await persist(note, old || bin?.record);
    }
  }
  for (const id of m.removed) {
    if (!current.items.some((n) => n.id === id)) continue;
    if (data[id]) await persist(null, data[id]);
    await destroyLocal(id, false);
    await noteFiles.clearNote('device', id);
  }
  if (JSON.stringify(data.boardReceipt) !== JSON.stringify(receipt))
    await storage.set({ boardReceipt: receipt });
  await storage.remove([
    ...current.purged.map(purgeKey),
    ...current.moves
      .filter((v) => m.applied.includes(v.op) || m.failed.includes(v.op))
      .map((v) => moveKey(v.id))
  ]);
  const issue = m.failed.length
    ? 'Board unavailable. Choose a different board.'
    : '';
  if (
    data.boardIssue !== issue ||
    JSON.stringify(data[boardStore('device')]) !== JSON.stringify(m.index)
  )
    await storage.set({ [boardStore('device')]: m.index, boardIssue: issue });
  return { ok: true, ids: Object.keys(receipt) };
}
chrome.runtime.onMessageExternal.addListener((m, sender, respond) => {
  if (
    sender.id ||
    sender.frameId !== 0 ||
    sender.origin !== deskOrigin ||
    !boardDocument(sender.url) ||
    !sender.tab?.id ||
    m?.type !== 'localBoard'
  )
    return;
  schedule(async () => {
    await trusted;
    const tab = sender.tab.id;
    const session = chrome.storage.session;
    if (m.action === 'hello') {
      const { boardTab } = await session.get('boardTab');
      if (sender.url.startsWith(boardApp) && boardTab?.id !== tab)
        await session.set({ boardTab: { id: tab } });
      const { boardIntent } = await session.get('boardIntent');
      if (boardIntent?.tab === tab && boardIntent.expires > Date.now()) {
        await session.remove('boardIntent');
        return { intent: boardIntent };
      }
      return {};
    }
    const data = await storage.get(null);
    if (!data.deviceLink) return { disabled: true };
    if (m.action === 'file') {
      const n = data[m.id] || data['trash:' + m.id]?.record;
      if (!n || n.id !== m.id || n.cloud || data.deviceLink !== m.install)
        return { disabled: true };
      if (!m.remove && !m.put)
        return {
          file: await noteFiles.localTransfer('device', m.id, m.fileId)
        };
      await noteFiles.applyTransfer('device', m.id, m.fileId, m.put);
      await storage.set({ boardMedia: { id: m.id, changed: Date.now() } });
      return { ok: true };
    }
    if (m.action === 'commit') return importDevice(data, m);
    if (m.action !== 'read') return {};
    const snapshot = await deviceSnapshot(data);
    const version = await digest(JSON.stringify(snapshot));
    if (m.version === version) return { unchanged: true };
    return { snapshot, version };
  }).then(respond, (e) => respond({ error: e.message }));
  return true;
});
