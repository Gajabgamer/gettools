// Capture runs only after a toolbar click, in the active regular web tab.
async function runInTab(tabId, func, args = []) {
  const [result] = await chrome.scripting.executeScript({
    target: { tabId },
    func,
    args
  });
  return result?.result;
}
async function verifyTab(tabId, key) {
  const tab = await chrome.tabs.get(tabId);
  if (!tab.active || (await pageFor(tab.url))?.key !== key)
    throw Error('The page changed. No snapshot was saved.');
  return tab;
}
async function takeSnapshot(m) {
  const { tabId, key, kind } = m;
  const tab = await verifyTab(tabId, key);
  if (
    !['selection', 'area', 'full', 'screen', 'image', 'snapshot'].includes(kind)
  )
    throw Error('Unknown capture');
  const id = m.id || crypto.randomUUID();
  const before = (await storage.get(id))[id];
  if (m.id && (!before || before.deleted))
    throw Error('Reopen the note first.');
  const note =
    before ||
    Object.assign(fresh(id), (await storage.get('noteDefaults')).noteDefaults);
  if (!before) note.title = pageTitle(tab) || new URL(tab.url).hostname;
  let blob;
  if (kind === 'selection') {
    const text = await runInTab(tabId, () =>
      window.getSelection()?.toString()?.trim()
    );
    if (!text) throw Error('Select text on this page first.');
    note.text = text.slice(0, 12000);
  } else {
    let crop = m.crop;
    if (kind === 'area' && !crop) {
      crop = await runInTab(
        tabId,
        () =>
          new Promise((resolve) => {
            const el = document.createElement('div');
            el.style.cssText =
              'position:fixed;inset:0;z-index:2147483647;cursor:crosshair;background:#1623404d;touch-action:none';
            const box = document.createElement('div');
            box.style.cssText =
              'position:absolute;outline:2px solid #596ade;background:#ffffff55;pointer-events:none';
            el.append(box);
            const hint = document.createElement('span');
            hint.style.cssText =
              'position:absolute;top:14px;left:50%;transform:translateX(-50%);border-radius:8px;background:#192033;color:white;font:14px system-ui;padding:10px 18px;pointer-events:none';
            hint.textContent = 'Drag to capture · Esc to cancel';
            el.append(hint);
            document.documentElement.append(el);
            let start, rect;
            const timer = setTimeout(() => finish(null), 60000);
            function cancel(e) {
              if (e.key === 'Escape') {
                e.stopImmediatePropagation();
                finish(null);
              }
            }
            function finish(value) {
              clearTimeout(timer);
              el.remove();
              window.removeEventListener('keydown', cancel, true);
              requestAnimationFrame(() =>
                requestAnimationFrame(() => resolve(value))
              );
            }
            window.addEventListener('keydown', cancel, true);
            el.onpointerdown = (e) => {
              e.preventDefault();
              el.setPointerCapture(e.pointerId);
              start = [e.clientX, e.clientY];
              hint.hidden = true;
            };
            el.onpointermove = (e) => {
              if (!start) return;
              const x = Math.min(start[0], e.clientX),
                y = Math.min(start[1], e.clientY),
                w = Math.abs(start[0] - e.clientX),
                h = Math.abs(start[1] - e.clientY);
              rect = { x, y, w, h };
              Object.assign(box.style, {
                left: x + 'px',
                top: y + 'px',
                width: w + 'px',
                height: h + 'px'
              });
            };
            el.onpointerup = () =>
              finish(rect?.w > 4 && rect?.h > 4 ? rect : null);
            el.onpointercancel = () => finish(null);
          })
      );
      if (!crop) return;
    }
    const info = await runInTab(tabId, () => ({
      w: innerWidth,
      h: innerHeight,
      scale: devicePixelRatio,
      height: document.documentElement.scrollHeight,
      x: scrollX,
      y: scrollY
    }));
    const full = kind === 'full';
    if (!info || !info.w || !info.h)
      throw Error('Open a regular website first.');
    if (full && info.height > info.h * 40)
      throw Error('Page too long. Capture a smaller area.');
    const target = crop || {
      x: 0,
      y: 0,
      w: info.w,
      h: full ? Math.max(info.h, info.height) : info.h
    };
    const ratio = Math.min(
      info.scale || 1,
      2,
      Math.sqrt(20000000 / (target.w * target.h)),
      16000 / target.h,
      16000 / target.w
    );
    const canvas = new OffscreenCanvas(
        Math.round(target.w * ratio),
        Math.round(target.h * ratio)
      ),
      ctx = canvas.getContext('2d');
    try {
      for (let y = 0; y < target.h; y += info.h) {
        let top = 0;
        if (full)
          top = await runInTab(
            tabId,
            async (v) => {
              window.scrollTo({ left: 0, top: v, behavior: 'instant' });
              await new Promise((done) =>
                requestAnimationFrame(() => requestAnimationFrame(done))
              );
              return scrollY;
            },
            [y]
          );
        if (y) await new Promise((resolve) => setTimeout(resolve, 600));
        await verifyTab(tabId, key);
        const data = await chrome.tabs.captureVisibleTab(tab.windowId, {
          format: 'png'
        });
        await verifyTab(tabId, key);
        const image = await createImageBitmap(await (await fetch(data)).blob());
        const sx = image.width / info.w,
          sy = image.height / info.h;
        const height = Math.min(target.h - y, info.h);
        if (full && (top > y + 1 || y - top + height > info.h + 1))
          throw Error('Page could not be scrolled. Try a visible capture.');
        ctx.drawImage(
          image,
          target.x * sx,
          (target.y + y - top) * sy,
          target.w * sx,
          height * sy,
          0,
          Math.round(y * ratio),
          canvas.width,
          Math.round((y + height) * ratio) - Math.round(y * ratio)
        );
        image.close();
      }
    } finally {
      if (full)
        await verifyTab(tabId, key)
          .then(() =>
            runInTab(
              tabId,
              (x, y) =>
                window.scrollTo({ left: x, top: y, behavior: 'instant' }),
              [info.x, info.y]
            )
          )
          .catch(() => {});
    }
    blob = await canvas.convertToBlob({ type: 'image/png' });
    if (blob.size > 20000000)
      blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.92 });
  }
  await schedule(async () => {
    await verifyTab(tabId, key);
    const saved = (await storage.get(id))[id];
    if (m.id && (!saved || saved.deleted)) throw Error('The note moved.');
    if (!saved) await storeNote(note, null);
    const n = (await storage.get(id))[id];
    if (blob)
      await noteFiles.addLocal(
        n.cloud?.owner || 'device',
        id,
        blob,
        'Capture ' +
          new Date().toISOString().slice(0, 19).replaceAll(':', '-') +
          (blob.type === 'image/png' ? '.png' : '.webp'),
        kind === 'snapshot'
          ? linkPolicy(tab.url) === 'simple'
            ? tab.url
            : new URL(tab.url).origin
          : undefined
      );
    await openEditor(id);
    if (before)
      chrome.runtime.sendMessage({ type: 'mediaChanged', id }).catch(() => {});
  });
}
async function notifyError(error) {
  if (error)
    await chrome.notifications.create({
      type: 'basic',
      title: 'Sticky Notes',
      message: error.message || 'Capture failed.',
      iconUrl: 'icons/icon-128.png'
    });
}
function alarmId(n) {
  return 'note-time:' + n.id;
}
async function setReminder(n, previous) {
  if (previous?.design?.remind) await chrome.alarms.clear(alarmId(previous));
  if (!n || n.deleted || !n.design?.remind) return;
  const { remind, repeat } = n.design;
  const period = repeat === 'weekly' ? 10080 : repeat === 'daily' ? 1440 : 0;
  const last = (await storage.get('ring:' + n.id))['ring:' + n.id] || 0;
  let when = remind;
  if (when <= last) {
    if (!period) return;
    when += Math.ceil((last + 1 - when) / (period * 60000)) * period * 60000;
  }
  if (period && when < Date.now())
    when += Math.floor((Date.now() - when) / (period * 60000)) * period * 60000;
  await chrome.alarms.create(alarmId(n), {
    when: Math.max(Date.now() + 500, when),
    ...(period ? { periodInMinutes: period } : {})
  });
}
chrome.alarms.onAlarm.addListener(async (a) => {
  if (!a.name.startsWith('note-time:')) return;
  const id = a.name.slice(10),
    n = (await storage.get(id))[id];
  if (!n?.design?.remind || n.deleted) return;
  await storage.set({ ['ring:' + id]: Date.now() });
  await chrome.notifications.create(a.name, {
    type: 'basic',
    title: 'Sticky Notes',
    message: noteTools.name(n),
    iconUrl: 'icons/icon-128.png',
    silent: !n.design.sound,
    requireInteraction: true
  });
});
chrome.notifications.onClicked.addListener(async (key) => {
  if (!key.startsWith('note-time:')) return;
  const id = key.slice(10),
    n = (await storage.get(id))[id];
  if (n && !n.deleted) await openEditor(id);
  await chrome.notifications.clear(key);
});
chrome.runtime.onStartup.addListener(async () => {
  const data = await storage.get(['restoreWindows', 'boardPrefs']);
  if (data.boardPrefs?.reopen === false) return;
  for (const n of await records()) {
    await setReminder(n);
    if (!n.deleted && !n.link && data.restoreWindows?.includes(n.id))
      await openEditor(n.id);
  }
});
