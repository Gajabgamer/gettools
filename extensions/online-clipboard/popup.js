const API_BASE = 'https://toolso.me';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_RECENT = 5;
const el = (id) => document.getElementById(id);

let selectedTtl = '15m';
let pendingImageFile = null;
let pendingImageUrl = '';
let sentState = null;
let retrievedState = null;
let timerId = null;

function showError(msg) {
  const box = el('error-box');
  if (!msg) {
    box.textContent = '';
    box.classList.add('hidden');
    return;
  }
  box.textContent = msg;
  box.classList.remove('hidden');
}

function formatCountdown(ms) {
  if (ms <= 0) return 'Expired';
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m ${String(s).padStart(2, '0')}s`;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function flashButton(btn, tempText) {
  const orig = btn.textContent;
  btn.textContent = tempText;
  setTimeout(() => {
    btn.textContent = orig;
  }, 1500);
}

function updateSendButtonLabel() {
  el('send-label').textContent = pendingImageFile ? 'Send image' : 'Send';
}

function clearPendingImage() {
  pendingImageFile = null;
  if (pendingImageUrl) {
    URL.revokeObjectURL(pendingImageUrl);
    pendingImageUrl = '';
  }
  el('pasted-image-box').classList.add('hidden');
  el('pasted-image-preview').removeAttribute('src');
  el('image-file-input').value = '';
  updateSendButtonLabel();
}

function setPendingImage(file) {
  if (!file.type.startsWith('image/')) {
    showError('Select or paste an image file (PNG, JPG, WebP, GIF).');
    return;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    showError('Image must be 5 MB or smaller.');
    return;
  }
  clearPendingImage();
  pendingImageFile = file;
  pendingImageUrl = URL.createObjectURL(file);
  el('pasted-image-preview').src = pendingImageUrl;
  el('pasted-image-name').textContent = file.name || 'screenshot.png';
  el('pasted-image-size').textContent = formatBytes(file.size);
  el('pasted-image-box').classList.remove('hidden');
  showError('');
  updateSendButtonLabel();
}

function switchTab(mode) {
  ['send', 'retrieve', 'recent'].forEach((id) => {
    const active = id === mode;
    el(`tab-${id}`).classList.toggle('active', active);
    el(`tab-${id}`).setAttribute('aria-selected', String(active));
    el(`panel-${id}`).classList.toggle('hidden', !active);
  });
  showError('');
  if (mode === 'retrieve') el('retrieve-input').focus();
  if (mode === 'recent') void renderRecentList();
}

function startCountdownLoop() {
  if (timerId) clearInterval(timerId);
  const tick = () => {
    const now = Date.now();
    if (sentState?.expiresAt) {
      const burnText = sentState.burnAfterRead
        ? ' · Deletes after reading'
        : '';
      el('sent-countdown').textContent = `Expires in ${formatCountdown(
        sentState.expiresAt - now
      )}${burnText}`;
    }
    if (retrievedState?.expiresAt && !retrievedState.burned) {
      el('retrieved-countdown').textContent = `Expires in ${formatCountdown(
        retrievedState.expiresAt - now
      )}`;
    }
  };
  tick();
  timerId = setInterval(tick, 1000);
}

async function saveRecentClip(state) {
  if (!chrome.storage?.session) return;
  const saved = await chrome.storage.session.get(['recentClips']);
  const list = Array.isArray(saved.recentClips) ? saved.recentClips : [];
  const next = [
    state,
    ...list.filter((c) => c.code !== state.code && c.expiresAt > Date.now())
  ].slice(0, MAX_RECENT);
  await chrome.storage.session.set({
    lastSentClip: state,
    recentClips: next,
    lastError: ''
  });
}

async function removeRecentClip(code) {
  if (!chrome.storage?.session) return;
  const saved = await chrome.storage.session.get([
    'recentClips',
    'lastSentClip'
  ]);
  const list = Array.isArray(saved.recentClips) ? saved.recentClips : [];
  const next = list.filter((c) => c.code !== code);
  const patch = { recentClips: next };
  if (saved.lastSentClip?.code === code) patch.lastSentClip = null;
  await chrome.storage.session.set(patch);
}

async function renderRecentList() {
  const wrap = el('recent-list');
  const empty = el('recent-empty');
  wrap.replaceChildren();
  if (!chrome.storage?.session) {
    empty.classList.remove('hidden');
    return;
  }
  const saved = await chrome.storage.session.get(['recentClips']);
  const now = Date.now();
  const active = (
    Array.isArray(saved.recentClips) ? saved.recentClips : []
  ).filter((c) => c.expiresAt > now);
  if (active.length === 0) {
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');
  for (const item of active) {
    const row = document.createElement('div');
    row.className = 'file-row';

    const meta = document.createElement('div');
    meta.className = 'file-meta';
    const pin = document.createElement('div');
    pin.className = 'recent-pin';
    pin.textContent = `${item.code.slice(0, 3)} ${item.code.slice(3)}`;
    const desc = document.createElement('div');
    desc.className = 'muted';
    desc.textContent = `${
      item.kind === 'image' ? 'Image' : 'Text'
    } · ${formatCountdown(item.expiresAt - now)}`;
    meta.appendChild(pin);
    meta.appendChild(desc);

    const viewBtn = document.createElement('button');
    viewBtn.type = 'button';
    viewBtn.className = 'btn-chip';
    viewBtn.textContent = 'QR';
    viewBtn.addEventListener('click', () => {
      switchTab('send');
      void renderSentCard(item);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn-danger-text';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', async () => {
      await deleteClip(item.code);
      await removeRecentClip(item.code);
      await renderRecentList();
    });

    row.appendChild(meta);
    row.appendChild(viewBtn);
    row.appendChild(delBtn);
    wrap.appendChild(row);
  }
}

async function renderSentCard(data) {
  sentState = data;
  el('send-form').classList.add('hidden');
  el('send-result').classList.remove('hidden');

  el('sent-badge').textContent = data.encrypted
    ? 'Ready · End-to-End Encrypted'
    : data.kind === 'image'
      ? 'Image Ready to Retrieve'
      : 'Ready to Retrieve';

  const pinWrap = el('sent-pin');
  pinWrap.replaceChildren();
  String(data.code)
    .split('')
    .forEach((digit, idx) => {
      if (idx === 3) {
        const sep = document.createElement('span');
        sep.className = 'pin-sep';
        sep.setAttribute('aria-hidden', 'true');
        pinWrap.appendChild(sep);
      }
      const box = document.createElement('span');
      box.className = 'pin-digit';
      box.textContent = digit;
      pinWrap.appendChild(box);
    });

  el('sent-encrypt-note').classList.toggle('hidden', !data.encrypted);

  const shareLink =
    data.shareLink || `${API_BASE}/online-clipboard?code=${data.code}`;
  sentState.shareLink = shareLink;

  try {
    const qrUrl = await globalThis.GTQRCode.toDataURL(shareLink, {
      width: 288,
      margin: 1,
      color: { dark: '#101319', light: '#FFFFFF' }
    });
    el('sent-qr').src = qrUrl;
  } catch {
    el('sent-qr').removeAttribute('src');
  }

  startCountdownLoop();
}

async function resetSendView() {
  sentState = null;
  el('send-result').classList.add('hidden');
  el('send-form').classList.remove('hidden');
  el('send-text').value = '';
  clearPendingImage();
  showError('');
  if (chrome.storage?.session) {
    await chrome.storage.session.remove(['lastSentClip', 'lastError']);
  }
}

async function handleSend() {
  const plainText = el('send-text').value;
  if (!pendingImageFile && !plainText.trim()) {
    showError('Enter text or paste/attach an image before sending.');
    return;
  }

  const encrypt = el('opt-encrypt').checked;
  const burnAfterRead = el('opt-burn').checked;
  const btn = el('btn-send');

  showError('');
  btn.disabled = true;
  el('send-label').textContent = pendingImageFile
    ? 'Uploading image...'
    : 'Sending...';

  try {
    let cryptoKey = null;
    let keyString = '';
    if (encrypt) {
      const generated = await globalThis.ClipCrypto.generateClipKey();
      cryptoKey = generated.key;
      keyString = generated.keyString;
    }

    let payloadText = plainText;
    if (encrypt && plainText.trim()) {
      payloadText = await globalThis.ClipCrypto.encryptText(
        cryptoKey,
        plainText
      );
    }

    const kind = pendingImageFile ? 'image' : 'text';
    const res = await fetch(`${API_BASE}/api/clip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind,
        text: payloadText,
        encrypted: encrypt,
        burnAfterRead,
        ttl: selectedTtl,
        expectedFiles: pendingImageFile ? 1 : 0
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.code) {
      throw new Error(data.error || 'Could not send clipboard item.');
    }

    if (pendingImageFile) {
      const rawBytes = new Uint8Array(await pendingImageFile.arrayBuffer());
      const uploadBytes = encrypt
        ? await globalThis.ClipCrypto.encryptBytes(cryptoKey, rawBytes)
        : rawBytes;
      const upRes = await fetch(`${API_BASE}/api/clip/${data.code}/file`, {
        method: 'PUT',
        headers: {
          'X-Upload-Token': data.uploadToken,
          'X-File-Name': encodeURIComponent(
            pendingImageFile.name || 'screenshot.png'
          ),
          'X-File-Mime': pendingImageFile.type || 'image/png',
          ...(encrypt ? { 'X-File-Encrypted': '1' } : {})
        },
        body: uploadBytes
      });
      if (!upRes.ok) {
        const errData = await upRes.json().catch(() => ({}));
        await deleteClip(data.code);
        throw new Error(errData.error || 'Image upload failed.');
      }
    }

    const shareLink = encrypt
      ? `${API_BASE}/online-clipboard?code=${data.code}#key=${keyString}`
      : `${API_BASE}/online-clipboard?code=${data.code}`;

    const state = {
      code: data.code,
      kind,
      label: pendingImageFile
        ? pendingImageFile.name || 'screenshot.png'
        : plainText.slice(0, 40),
      expiresAt: Number(data.expiresAt),
      encrypted: encrypt,
      burnAfterRead,
      shareLink
    };

    clearPendingImage();
    await saveRecentClip(state);
    await renderSentCard(state);
  } catch (err) {
    showError(err instanceof Error ? err.message : 'Failed to send clip.');
  } finally {
    btn.disabled = false;
    updateSendButtonLabel();
  }
}

function parseCodeAndKey(rawInput, rawKey) {
  const input = String(rawInput || '').trim();
  let code = '';
  let keyString = String(rawKey || '').trim();
  const urlCodeMatch = input.match(/[?&]code=(\d{6})/);
  const urlKeyMatch = (input + ' ' + keyString).match(
    /#?key=([A-Za-z0-9\-_]+)/
  );
  if (urlCodeMatch) {
    code = urlCodeMatch[1];
  } else {
    code = input.replace(/\D/g, '').slice(0, 6);
  }
  if (urlKeyMatch) {
    keyString = urlKeyMatch[1];
  }
  return { code, keyString };
}

async function downloadFile(fileMeta, code, keyString, btn) {
  btn.disabled = true;
  const orig = btn.textContent;
  btn.textContent = 'Working...';
  try {
    const res = await fetch(
      `${API_BASE}/api/clip/${code}/file/${encodeURIComponent(fileMeta.id)}`
    );
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'File unavailable or expired.');
    }
    const buf = new Uint8Array(await res.arrayBuffer());
    let finalBytes = buf;
    if (keyString) {
      const key = await globalThis.ClipCrypto.importClipKey(keyString);
      finalBytes = await globalThis.ClipCrypto.decryptBytes(key, buf);
    }
    const blob = new Blob([finalBytes], {
      type: fileMeta.mimeType || 'application/octet-stream'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileMeta.name || 'download';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (err) {
    showError(err instanceof Error ? err.message : 'Download failed.');
  } finally {
    btn.disabled = false;
    btn.textContent = orig;
  }
}

async function handleRetrieve() {
  const { code, keyString } = parseCodeAndKey(
    el('retrieve-input').value,
    el('retrieve-key').value
  );
  if (code.length !== 6) {
    showError('Enter a valid 6-digit PIN or full Toolso.me share link.');
    return;
  }

  const btn = el('btn-retrieve');
  showError('');
  el('retrieve-result').classList.add('hidden');
  btn.disabled = true;
  el('retrieve-label').textContent = 'Loading...';

  try {
    const res = await fetch(`${API_BASE}/api/clip/${code}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Code not found or expired.');
    }

    let text = data.text || '';
    if (data.encrypted && !keyString) {
      el('retrieve-key-wrap').classList.remove('hidden');
      throw new Error(
        'This clip is end-to-end encrypted. Paste the #key=... or full share link below.'
      );
    }
    if (data.encrypted && text) {
      const cryptoKey = await globalThis.ClipCrypto.importClipKey(keyString);
      text = await globalThis.ClipCrypto.decryptText(cryptoKey, text);
    }

    retrievedState = {
      code: data.code,
      text,
      encrypted: Boolean(data.encrypted),
      burned: Boolean(data.burned),
      expiresAt: Number(data.expiresAt),
      files: Array.isArray(data.files) ? data.files : [],
      keyString
    };

    el('retrieved-status').textContent = retrievedState.burned
      ? 'Burned & deleted'
      : retrievedState.encrypted
        ? 'Decrypted'
        : 'Retrieved';
    el('retrieved-countdown').textContent = retrievedState.burned
      ? 'Deleted after this read'
      : '';

    const hasText = Boolean(retrievedState.text);
    el('retrieved-text').textContent = retrievedState.text;
    el('retrieved-text').classList.toggle('hidden', !hasText);
    el('retrieved-text-actions').classList.toggle('hidden', !hasText);

    const filesWrap = el('retrieved-files');
    filesWrap.replaceChildren();
    for (const f of retrievedState.files) {
      const row = document.createElement('div');
      row.className = 'file-row';
      const meta = document.createElement('div');
      meta.className = 'file-meta';
      const name = document.createElement('div');
      name.className = 'file-name';
      name.textContent = f.name || 'file';
      const size = document.createElement('div');
      size.className = 'muted';
      size.textContent = formatBytes(Number(f.sizeBytes) || 0);
      meta.appendChild(name);
      meta.appendChild(size);

      const dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'btn-outline';
      dlBtn.textContent = 'Download';
      dlBtn.addEventListener(
        'click',
        () => void downloadFile(f, retrievedState.code, keyString, dlBtn)
      );
      row.appendChild(meta);
      row.appendChild(dlBtn);
      filesWrap.appendChild(row);
    }

    el('btn-delete-retrieved').classList.toggle(
      'hidden',
      retrievedState.burned
    );
    el('retrieve-result').classList.remove('hidden');
    startCountdownLoop();
  } catch (err) {
    showError(err instanceof Error ? err.message : 'Could not retrieve clip.');
  } finally {
    btn.disabled = false;
    el('retrieve-label').textContent = 'Retrieve';
  }
}

async function deleteClip(code) {
  try {
    await fetch(`${API_BASE}/api/clip/${code}`, { method: 'DELETE' });
  } catch {
    // Ignore cleanup errors
  }
}

// Wire events
el('tab-send').addEventListener('click', () => switchTab('send'));
el('tab-retrieve').addEventListener('click', () => switchTab('retrieve'));
el('tab-recent').addEventListener('click', () => switchTab('recent'));

el('expiry').addEventListener('change', () => {
  selectedTtl = el('expiry').value;
});
el('btn-attach').addEventListener('click', () =>
  el('image-file-input').click()
);
const options = el('options');
document.addEventListener('click', (e) => {
  if (!options.contains(e.target) || e.target.closest('a'))
    options.open = false;
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && options.open) {
    options.open = false;
    options.querySelector('summary').focus();
  }
});

// Ctrl+V screenshot paste anywhere inside Send panel
document.addEventListener('paste', (e) => {
  if (el('panel-send').classList.contains('hidden')) return;
  const items = e.clipboardData?.items;
  if (!items) return;
  for (const item of items) {
    if (item.type.startsWith('image/')) {
      const file = item.getAsFile();
      if (file) {
        e.preventDefault();
        setPendingImage(file);
        return;
      }
    }
  }
});

el('image-file-input').addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) setPendingImage(file);
});

el('btn-clear-image').addEventListener('click', () => clearPendingImage());

el('btn-current-tab').addEventListener('click', async () => {
  showError('');
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true
    });
    if (tab?.url) {
      el('send-text').value = tab.url;
      el('send-text').focus();
    }
  } catch {
    showError('Could not read the active tab URL.');
  }
});

el('btn-paste-send').addEventListener('click', async () => {
  showError('');
  try {
    const txt = await navigator.clipboard.readText();
    if (!txt) {
      showError('Your text clipboard is empty. For screenshots, press Ctrl+V.');
      return;
    }
    el('send-text').value = txt;
    el('send-text').focus();
  } catch {
    showError('Paste directly inside the box with Ctrl+V.');
  }
});

el('btn-send').addEventListener('click', () => void handleSend());

el('btn-copy-pin').addEventListener('click', async () => {
  if (!sentState) return;
  await navigator.clipboard.writeText(sentState.code);
  flashButton(el('btn-copy-pin'), 'Copied!');
});

el('btn-copy-link').addEventListener('click', async () => {
  if (!sentState) return;
  await navigator.clipboard.writeText(sentState.shareLink);
  flashButton(el('btn-copy-link'), 'Copied!');
});

el('btn-delete-sent').addEventListener('click', async () => {
  if (sentState) {
    await deleteClip(sentState.code);
    await removeRecentClip(sentState.code);
  }
  await resetSendView();
});

el('btn-send-another').addEventListener('click', () => void resetSendView());

el('btn-retrieve').addEventListener('click', () => void handleRetrieve());
el('retrieve-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') void handleRetrieve();
});

el('btn-copy-retrieved').addEventListener('click', async () => {
  if (!retrievedState?.text) return;
  await navigator.clipboard.writeText(retrievedState.text);
  flashButton(el('btn-copy-retrieved'), 'Copied!');
});

el('btn-download-txt').addEventListener('click', () => {
  if (!retrievedState?.text) return;
  const blob = new Blob([retrievedState.text], {
    type: 'text/plain;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `toolsome-clip-${retrievedState.code}.txt`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

el('btn-delete-retrieved').addEventListener('click', async () => {
  if (!retrievedState) return;
  await deleteClip(retrievedState.code);
  await removeRecentClip(retrievedState.code);
  retrievedState = null;
  el('retrieve-result').classList.add('hidden');
  el('retrieve-input').value = '';
  el('retrieve-key').value = '';
  showError('');
});

(async function boot() {
  if (chrome.action?.setBadgeText) {
    chrome.action.setBadgeText({ text: '' });
  }
  if (chrome.storage?.session) {
    const saved = await chrome.storage.session.get([
      'lastSentClip',
      'lastError'
    ]);
    if (saved.lastError) {
      showError(saved.lastError);
      await chrome.storage.session.remove('lastError');
    }
    if (saved.lastSentClip && saved.lastSentClip.expiresAt > Date.now()) {
      await renderSentCard(saved.lastSentClip);
    } else if (saved.lastSentClip) {
      await chrome.storage.session.remove('lastSentClip');
    }
  }
})();
