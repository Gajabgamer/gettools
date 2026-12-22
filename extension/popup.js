const API_BASE = 'https://gettools.tech';
const el = (id) => document.getElementById(id);

let selectedTtl = '15m';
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

function switchTab(mode) {
  const isSend = mode === 'send';
  el('tab-send').classList.toggle('active', isSend);
  el('tab-send').setAttribute('aria-selected', String(isSend));
  el('tab-retrieve').classList.toggle('active', !isSend);
  el('tab-retrieve').setAttribute('aria-selected', String(!isSend));
  el('panel-send').classList.toggle('hidden', !isSend);
  el('panel-retrieve').classList.toggle('hidden', isSend);
  showError('');
  if (!isSend) {
    el('retrieve-input').focus();
  }
}

function startCountdownLoop() {
  if (timerId) clearInterval(timerId);
  const tick = () => {
    const now = Date.now();
    if (sentState && sentState.expiresAt) {
      const burnText = sentState.burnAfterRead
        ? ' · Deletes after reading'
        : '';
      el('sent-countdown').textContent = `Expires in ${formatCountdown(
        sentState.expiresAt - now
      )}${burnText}`;
    }
    if (retrievedState && retrievedState.expiresAt && !retrievedState.burned) {
      el('retrieved-countdown').textContent = `Expires in ${formatCountdown(
        retrievedState.expiresAt - now
      )}`;
    }
  };
  tick();
  timerId = setInterval(tick, 1000);
}

async function renderSentCard(data) {
  sentState = data;
  el('send-form').classList.add('hidden');
  el('send-result').classList.remove('hidden');

  el('sent-badge').textContent = data.encrypted
    ? 'Ready · End-to-End Encrypted'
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
      width: 296,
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
  showError('');
  if (chrome.storage?.session) {
    await chrome.storage.session.remove(['lastSentClip', 'lastError']);
  }
}

async function handleSend() {
  const plainText = el('send-text').value;
  if (!plainText.trim()) {
    showError('Enter or paste some text before sending.');
    return;
  }

  const encrypt = el('opt-encrypt').checked;
  const burnAfterRead = el('opt-burn').checked;
  const btn = el('btn-send');

  showError('');
  btn.disabled = true;
  btn.textContent = 'Sending...';

  try {
    let payloadText = plainText;
    let keyString = '';
    if (encrypt) {
      const generated = await globalThis.ClipCrypto.generateClipKey();
      keyString = generated.keyString;
      payloadText = await globalThis.ClipCrypto.encryptText(
        generated.key,
        plainText
      );
    }

    const res = await fetch(`${API_BASE}/api/clip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'text',
        text: payloadText,
        encrypted: encrypt,
        burnAfterRead,
        ttl: selectedTtl,
        expectedFiles: 0
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.code) {
      throw new Error(data.error || 'Could not send clipboard item.');
    }

    const shareLink = encrypt
      ? `${API_BASE}/online-clipboard?code=${data.code}#key=${keyString}`
      : `${API_BASE}/online-clipboard?code=${data.code}`;

    const state = {
      code: data.code,
      expiresAt: Number(data.expiresAt),
      encrypted: encrypt,
      burnAfterRead,
      shareLink
    };

    if (chrome.storage?.session) {
      await chrome.storage.session.set({ lastSentClip: state, lastError: '' });
    }
    await renderSentCard(state);
  } catch (err) {
    showError(err instanceof Error ? err.message : 'Failed to send clip.');
  } finally {
    btn.disabled = false;
    btn.textContent = '↑ Send Text';
  }
}

function parseCodeAndKey(rawInput, rawKey) {
  const input = String(rawInput || '').trim();
  let code = '';
  let keyString = String(rawKey || '').trim();

  // Accept full share link pasted straight into the input box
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
    showError('Enter a valid 6-digit PIN or full GetTools share link.');
    return;
  }

  const btn = el('btn-retrieve');
  showError('');
  el('retrieve-result').classList.add('hidden');
  btn.disabled = true;
  btn.textContent = 'Loading...';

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
      size.className = 'file-size';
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
    btn.textContent = 'Retrieve';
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

document.querySelectorAll('.ttl-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedTtl = btn.dataset.ttl;
    document.querySelectorAll('.ttl-btn').forEach((b) => {
      b.classList.toggle('active', b === btn);
    });
  });
});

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
      showError('Your clipboard is empty.');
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
  if (sentState) await deleteClip(sentState.code);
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
  a.download = `gettools-clip-${retrievedState.code}.txt`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

el('btn-delete-retrieved').addEventListener('click', async () => {
  if (!retrievedState) return;
  await deleteClip(retrievedState.code);
  retrievedState = null;
  el('retrieve-result').classList.add('hidden');
  el('retrieve-input').value = '';
  el('retrieve-key').value = '';
  showError('');
});

// Boot: clear badge and show any clip just created via right-click menu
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
