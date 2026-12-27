// Extension pages own floating editors. Their lifetime is independent of the page.
const floats = chrome.storage.session;
const floatKey = (id) => 'float:' + id;
const floatURL = (id) => chrome.runtime.getURL('popup.html#float=' + id);
async function activeWebTab() {
  const normal = await chrome.windows
    .getLastFocused({ windowTypes: ['normal'] })
    .catch(() => null);
  if (!normal) return;
  const [tab] = await chrome.tabs.query({ active: true, windowId: normal.id });
  return tab;
}
async function openEditor(id, area, action = 'read') {
  const sessionLaunch = action === 'quickSession';
  const intent = { type: 'focusEditor', id, action };
  if (sessionLaunch) {
    const { quickSession } = await floats.get('quickSession');
    if (quickSession) {
      const tab = await chrome.tabs.get(quickSession.tab).catch(() => null);
      if (tab?.url?.startsWith(chrome.runtime.getURL('popup.html#float=')))
        return quickSession;
      await floats.remove('quickSession');
    }
  }
  const key = floatKey(id),
    session = await floats.get(key);
  const old = session[key];
  if (old) {
    const tab = await chrome.tabs.get(old.tab).catch(() => null);
    if (tab?.url === floatURL(id)) {
      if (sessionLaunch) return old;
      await chrome.windows.update(tab.windowId, {
        focused: true,
        state: 'normal'
      });
      await chrome.runtime.sendMessage(intent).catch(() => {});
      return;
    }
  }
  const areas = (await storage.get('noteBounds')).noteBounds || {};
  const bounds = areas[id] || {};
  const quick = !(await storage.get(id))[id]?.link;
  if (bounds.width && area?.width && area?.height) {
    bounds.width = Math.min(area.width, bounds.width);
    bounds.height = Math.min(area.height, bounds.height);
    bounds.left = Math.max(
      area.left || 0,
      Math.min(bounds.left, (area.left || 0) + area.width - bounds.width)
    );
    bounds.top = Math.max(
      area.top || 0,
      Math.min(bounds.top, (area.top || 0) + area.height - bounds.height)
    );
  }
  if (
    action?.attached &&
    Number.isFinite(area?.x) &&
    Number.isFinite(area?.y)
  ) {
    bounds.left = Math.max(
      area.left,
      Math.min(
        Math.round(area.x),
        area.left + area.width - (bounds.width || 384)
      )
    );
    bounds.top = Math.max(
      area.top,
      Math.min(
        Math.round(area.y),
        area.top + area.height - (bounds.height || 410)
      )
    );
  }
  await floats.set({ ['intent:' + id]: action });
  const win = await chrome.windows.create({
    type: 'popup',
    url: floatURL(id),
    ...(sessionLaunch
      ? { state: 'minimized', focused: false }
      : {
          focused: true,
          width: bounds.width || (quick ? 312 : 384),
          height: bounds.height || (quick ? 222 : 356),
          ...bounds
        })
  });
  const host = { window: win.id, tab: win.tabs[0].id };
  await floats.set({ [key]: host });
  if (sessionLaunch) return host;
}
chrome.windows.onBoundsChanged.addListener(async (win) => {
  if (win.type !== 'popup' || win.state !== 'normal') return;
  const row = Object.entries(await floats.get(null)).find(
    ([key, v]) => key.startsWith('float:') && v.window === win.id
  );
  if (!row) return;
  const { left, top, width, height } = win;
  if ((await floats.get('resizing:' + win.id))['resizing:' + win.id]) return;
  const { noteBounds = {} } = await storage.get('noteBounds');
  const id = row[0].slice(6);
  await storage.set({
    noteBounds: {
      ...Object.fromEntries(Object.entries(noteBounds).slice(-100)),
      [id]: {
        left,
        top,
        width: Math.max(248, width),
        height: Math.max(180, height)
      }
    }
  });
});
chrome.windows.onRemoved.addListener(async (win) => {
  await floats.remove('resizing:' + win);
  for (const [k, v] of Object.entries(await floats.get(null)))
    if ((k.startsWith('float:') || k === 'quickSession') && v.window === win)
      await floats.remove(k);
});
async function trashLocal(n, when = Date.now()) {
  // Keep the note in a separate key so autosync cannot re-import it.
  const key = 'trash:' + n.id;
  const address = (await storage.get(addressKey(n.id)))[addressKey(n.id)];
  await storage.set({
    [key]: { record: n, address, until: when + 30 * 86400000 }
  });
  await persist(null, n);
  await chrome.alarms.create('clean-trash', { periodInMinutes: 1440 });
}
async function restoreLocal(id) {
  const key = 'trash:' + id,
    data = await storage.get([key, id]);
  const saved = data[key];
  if (!saved || data[id]) throw Error('This note is no longer in Trash.');
  await persist(saved.record);
  if (saved.address) await storage.set({ [addressKey(id)]: saved.address });
  await storage.remove(key);
  return saved.record;
}
async function destroyLocal(id, signal = true) {
  const key = 'trash:' + id;
  if (!(await storage.get(key))[key]) return;
  if (signal && (await storage.get('deviceLink')).deviceLink)
    await storage.set({ [purgeKey(id)]: true });
  await noteFiles.clearNote('device', id);
  await storage.remove(key);
}
async function cleanTrash() {
  for (const [key, entry] of Object.entries(await storage.get(null)))
    if (key.startsWith('trash:') && entry.until <= Date.now())
      await destroyLocal(key.slice(6));
}
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === 'clean-trash') schedule(cleanTrash);
});
chrome.runtime.onStartup.addListener(() => schedule(cleanTrash));
