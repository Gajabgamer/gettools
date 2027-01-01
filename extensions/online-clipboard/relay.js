// Shared by the browser action, its service worker, and the phone inbox.
const extension = location.protocol === 'chrome-extension:';
const connectedApp =
  !extension &&
  typeof renderRelayApp === 'function' &&
  !!globalThis.chrome?.runtime?.id;
const shared = extension || connectedApp;
async function profile(op, value) {
  const message = { type: 'relay-profile', op, value };
  if (extension && typeof document === 'undefined')
    return navigator.locks.request('relay-profile', () =>
      writeProfile(message)
    );
  const response = await chrome.runtime.sendMessage(message);
  if (!response || response.error)
    throw Error(response?.error || 'Reload Relay to reconnect the extension.');
  return response.result;
}
const originURL = extension ? 'https://toolso.me' : location.origin;
const webApp = originURL + '/relay/app';
const randomID = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
    n.toString(16).padStart(2, '0')
  ).join('');
const storage = {
  async get(key, session = false) {
    if (connectedApp && key === 'pending') return profile('invitation');
    if (connectedApp && key === 'recentClips') return profile('history');
    if (
      extension ||
      (connectedApp &&
        !session &&
        ['devices', 'destination', 'name'].includes(key))
    )
      return (await chrome.storage[session ? 'session' : 'local'].get(key))[
        key
      ];
    return JSON.parse(
      (session ? sessionStorage : localStorage).getItem('relay:' + key) ||
        'null'
    );
  },
  async set(key, value, session = false) {
    if (connectedApp && key === 'pending') return profile('invitation', value);
    if (
      extension ||
      (connectedApp && !session && ['destination', 'name'].includes(key))
    )
      return chrome.storage[session ? 'session' : 'local'].set({
        [key]: value
      });
    (session ? sessionStorage : localStorage).setItem(
      'relay:' + key,
      JSON.stringify(value)
    );
  }
};
async function request(url, options = {}) {
  const res = await fetch(originURL + url, {
    ...options,
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(45000)
  });
  if (!res.ok) {
    const err = new Error(
      (await res.json().catch(() => null))?.error ||
        'Transfer unavailable. Try again.'
    );
    err.status = res.status;
    throw err;
  }
  return res;
}
async function relay(pair, action, data = {}, headers = {}) {
  const res = await request('/api/relay', {
    method: 'POST',
    headers: {
      'Relay-Action': action,
      'Relay-Token': pair.token,
      'Relay-Id': pair.id || '',
      ...headers
    },
    body: action === 'send' ? data : JSON.stringify(data)
  });
  return action === 'open' ? res.arrayBuffer() : res.json();
}
const pairs = async () => (await storage.get('devices')) || [];
const maxFile = 5 * 1024 * 1024;
function validate(text, files) {
  if (!text.trim() && !files.length) throw Error('Add text or a file first.');
  if (new TextEncoder().encode(text).length > 102400)
    throw Error('Text exceeds 100 KB.');
  if (
    files.length > 3 ||
    files.reduce((sum, f) => sum + f.size, 0) > 2 * maxFile
  )
    throw Error('Choose up to 3 files, 10 MB total.');
  for (const file of files) {
    if (file.name.length > 255)
      throw Error('Shorten the filename to 255 characters.');
    if (file.size > maxFile || !file.size)
      throw Error('Choose a non-empty file up to 5 MB.');
    if (
      /\.(html?|xhtml|svg|exe|bat|cmd|com|scr|apk|msi|ps1|[cm]?js|vbs|jar|dll|sh)[.\s]*$/i.test(
        file.name
      )
    )
      throw Error('This file type is blocked.');
  }
}
// Length-prefixed metadata and original file bytes are encrypted together, including filenames.
async function sendPrivate(pair, id, text, files, ttl, once) {
  validate(text, files);
  const meta = new TextEncoder().encode(
    JSON.stringify({
      id,
      text,
      files: files.map(({ name, type, size }) => ({ name, type, size }))
    })
  );
  const prefix = new DataView(new ArrayBuffer(4));
  prefix.setUint32(0, meta.length);
  const body = await new Blob([prefix, meta, ...files]).arrayBuffer();
  const key = await ClipCrypto.importClipKey(pair.key);
  const encrypted = await ClipCrypto.encryptBytes(key, new Uint8Array(body));
  return relay(pair, 'send', encrypted, {
    'Relay-Message': id,
    'Relay-Ttl': ttl,
    'Relay-Once': once ? '1' : '0'
  });
}
async function readPrivate(pair, id) {
  const key = await ClipCrypto.importClipKey(pair.key);
  const bytes = await ClipCrypto.decryptBytes(
    key,
    new Uint8Array(await relay(pair, 'open', { id }))
  );
  let offset = 4 + new DataView(bytes.buffer).getUint32(0);
  const meta = JSON.parse(new TextDecoder().decode(bytes.subarray(4, offset)));
  if (meta.id !== id || !Array.isArray(meta.files) || meta.files.length > 3)
    throw Error('Invalid delivery.');
  const files = meta.files.map(({ size, name, type }) => {
    if (
      !Number.isSafeInteger(size) ||
      size < 1 ||
      size > maxFile ||
      offset + size > bytes.length
    )
      throw Error('Invalid attachment.');
    const part = bytes.subarray(offset, offset + size);
    offset += size;
    return new File([part], name, { type });
  });
  validate(meta.text, files);
  return { text: meta.text, files };
}
async function sendPublic(text, files, ttl, burnAfterRead, encrypted) {
  validate(text, files);
  const keys = encrypted ? await ClipCrypto.generateClipKey() : null;
  const kind = !files.length
    ? 'text'
    : files.every((f) => f.type.startsWith('image/'))
      ? 'image'
      : 'file';
  const payload =
    encrypted && text ? await ClipCrypto.encryptText(keys.key, text) : text;
  const created = await (
    await request('/api/clip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: payload,
        encrypted,
        kind,
        ttl,
        burnAfterRead,
        expectedFiles: files.length
      })
    })
  ).json();
  const { code, expiresAt } = created;
  try {
    for (const file of files) {
      const body = encrypted
        ? await ClipCrypto.encryptBytes(
            keys.key,
            new Uint8Array(await file.arrayBuffer())
          )
        : file;
      await request('/api/clip/' + code + '/file', {
        method: 'PUT',
        body,
        headers: {
          'X-Upload-Token': created.uploadToken,
          'X-File-Name': encodeURIComponent(file.name),
          'X-File-Mime': file.type || 'application/octet-stream',
          'X-File-Encrypted': encrypted ? '1' : '0'
        }
      });
    }
  } catch (e) {
    await request('/api/clip/' + code, { method: 'DELETE' }).catch(() => {});
    throw e;
  }
  return {
    code,
    expiresAt,
    kind,
    encrypted,
    burnAfterRead,
    label: files[0]?.name || text.slice(0, 40),
    shareLink:
      originURL +
      '/online-clipboard?code=' +
      code +
      (encrypted ? '#key=' + keys.keyString : '')
  };
}
async function remember(item) {
  if (shared) return profile('recent', { add: [item] });
  const list = (await storage.get('recentClips', true)) || [];
  await storage.set(
    'recentClips',
    [
      item,
      ...list.filter((i) => i.code !== item.code && i.expiresAt > Date.now())
    ].slice(0, 5),
    true
  );
}
// Short-lived local handoff between the popup and the full-size editor.
async function draft(id, value) {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open('RelayDrafts', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('pending');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('pending', 'readwrite'),
        store = tx.objectStore('pending');
      let result;
      if (value) store.put({ ...value, until: Date.now() + 300000 }, id);
      else if (id) {
        const req = store.get(id);
        req.onsuccess = () => {
          if (req.result?.until > Date.now()) result = req.result;
        };
        store.delete(id);
      } else {
        const cursor = store.openCursor();
        cursor.onsuccess = () => {
          const row = cursor.result;
          if (row) {
            if (row.value.until < Date.now()) row.delete();
            row.continue();
          }
        };
      }
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
async function showDraft(payload) {
  const id = randomID();
  await draft(id, payload);
  await chrome.tabs.create({
    url: chrome.runtime.getURL('popup.html?draft=' + id)
  });
}
