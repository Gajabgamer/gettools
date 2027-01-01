importScripts('crypto.js', 'relay.js', 'snap.js', 'profile.js');
async function menus() {
  const devices = await pairs();
  await chrome.contextMenus.removeAll();
  const contexts = ['selection', 'link', 'image', 'page'];
  chrome.contextMenus.create({
    id: 'once',
    title: 'Send once with Relay · PIN',
    contexts
  });
  for (const d of devices)
    chrome.contextMenus.create({
      id: d.id,
      title: 'Send to ' + d.name,
      contexts
    });
}
chrome.runtime.onInstalled.addListener(menus);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.devices) menus();
});
async function badge(text) {
  await chrome.action.setBadgeBackgroundColor({ color: '#495ed5' });
  await chrome.action.setBadgeText({ text });
}
async function failure(e) {
  await storage.set('lastError', e.message, true);
  await badge('!');
  await chrome.action.openPopup?.().catch(() => {});
}
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  try {
    const device = (await pairs()).find((d) => d.id === info.menuItemId);
    if (!device && info.menuItemId !== 'once')
      throw Error('Choose a paired device.');
    let text =
        info.selectionText || info.linkUrl || info.pageUrl || tab?.url || '',
      files = [];
    if (info.srcUrl && info.mediaType === 'image' && !info.selectionText) {
      if (!/^https?:/.test(info.srcUrl))
        throw Error('Paste this image into Relay instead.');
      const response = await fetch(info.srcUrl, {
        credentials: 'omit',
        redirect: 'error'
      });
      const blob = await response.blob();
      if (!response.ok || !/^image\/(png|jpeg|gif|webp)$/.test(blob.type))
        throw Error('Paste this image into Relay instead.');
      files = [
        new File([blob], 'Image.' + blob.type.slice(6), { type: blob.type })
      ];
      text = '';
    }
    if (device) {
      await sendPrivate(device, randomID(), text, files, '15m', false);
      await badge('✓');
    } else {
      const item = await sendPublic(text, files, '15m', false, false);
      await remember(item);
      await storage.set('lastSentClip', item, true);
      await badge('PIN');
      await chrome.action.openPopup?.().catch(() => {});
    }
  } catch (e) {
    await failure(e);
  }
});
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'snap') return;
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true
    });
    const source = { id: tab.id, url: tab.url };
    await showDraft({
      sourceTab: source,
      snap: await (await fetch(await Snap.capture(source))).blob()
    });
  } catch (e) {
    await failure(e);
  }
});
async function poll() {
  await draft();
  const devices = await pairs();
  if (!devices.length) return;
  const results = await Promise.all(
    devices.map((d) => relay(d, 'status').catch(() => null))
  );
  const ids = results.flatMap(
    (r) =>
      r?.messages
        .filter((m) => !m.sent && !m.opened && m.available)
        .map((m) => m.id) || []
  );
  await badge(ids.length ? String(ids.length) : '');
  const known = (await storage.get('known', true)) || [];
  if (
    ids.some((id) => !known.includes(id)) &&
    (await storage.get('alerts')) &&
    (await chrome.permissions.contains({ permissions: ['notifications'] }))
  ) {
    await chrome.notifications.create('inbox', {
      type: 'basic',
      iconUrl: 'icons/icon-128.png',
      title: 'Toolso.me Relay',
      message: 'A transfer is waiting in your inbox.'
    });
  }
  await storage.set('known', ids, true);
}
chrome.alarms.create('inbox', { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === 'inbox') poll().catch(() => {});
});
chrome.notifications?.onClicked.addListener(() =>
  chrome.tabs.create({ url: chrome.runtime.getURL('popup.html?full&inbox') })
);
chrome.runtime.onMessageExternal.addListener((msg, sender, reply) => {
  if (
    !sender.id ||
    (sender.tab?.url &&
      !sender.tab.url.startsWith('chrome-extension://' + sender.id + '/'))
  )
    return;
  navigator.locks
    .request('relay-connect', async () => {
      const clients = (await storage.get('clients')) || {};
      if (msg.action === 'link') {
        const ticket = await storage.get('connector', true);
        if (
          !ticket ||
          ticket.until < Date.now() ||
          ticket.secret !== msg.secret ||
          typeof msg.name !== 'string'
        )
          return {};
        await storage.set('connector', null, true);
        const grant = randomID();
        clients[sender.id] = { name: msg.name.slice(0, 60), grant };
        await storage.set('clients', clients);
        return { grant };
      }
      const client = clients[sender.id];
      if (msg.action !== 'draft' || !client || msg.grant !== client.grant)
        return {};
      const files = [];
      if (msg.data) {
        if (
          msg.data.length > 7100000 ||
          !/^data:image\/(png|jpeg|webp|gif);base64,/.test(msg.data)
        )
          return {};
        const b = await (await fetch(msg.data)).blob();
        files.push(new File([b], 'Image.' + b.type.slice(6), { type: b.type }));
      }
      const text = typeof msg.text === 'string' ? msg.text : '';
      validate(text, files);
      await showDraft({ text, files, source: client.name });
      return { ok: true };
    })
    .then(reply, () => reply({}));
  return true;
});
