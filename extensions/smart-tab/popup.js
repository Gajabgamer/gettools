const API_BASE = 'https://toolso.me';
const el = (id) => document.getElementById(id);

const TRACKING_PARAMS = new Set([
  'fbclid',
  'gclid',
  'dclid',
  'gbraid',
  'wbraid',
  'msclkid',
  'yclid',
  'mc_cid',
  'mc_eid',
  'igshid',
  'igsh',
  'si',
  's',
  't',
  'ref_src',
  'ref_url',
  'vero_conv',
  'vero_id',
  '_hsenc',
  '_hsmi',
  'mkt_tok',
  'oly_anon_id',
  'oly_enc_id'
]);

let cleanActiveUrl = '';
let sentPinCode = '';
let shelfPinCode = '';
let shelfLink = '';
let openTabs = [];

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

function flashButton(btn, tempText) {
  const orig = btn.textContent;
  btn.textContent = tempText;
  setTimeout(() => {
    btn.textContent = orig;
  }, 1400);
}

function stripTrackers(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { clean: rawUrl, removed: 0 };
    }
    let removed = 0;
    for (const key of Array.from(parsed.searchParams.keys())) {
      const lower = key.toLowerCase();
      // Keep YouTube timestamp `t` if on youtube.com / youtu.be
      const isYoutubeTime =
        lower === 't' &&
        (parsed.hostname.includes('youtube.com') ||
          parsed.hostname.includes('youtu.be'));
      if (isYoutubeTime) continue;

      if (lower.startsWith('utm_') || TRACKING_PARAMS.has(lower)) {
        parsed.searchParams.delete(key);
        removed += 1;
      }
    }
    return { clean: parsed.toString(), removed };
  } catch {
    return { clean: rawUrl, removed: 0 };
  }
}

function switchTab(name) {
  const isShare = name === 'share';
  el('tab-share').classList.toggle('active', isShare);
  el('tab-share').setAttribute('aria-selected', String(isShare));
  el('tab-pack').classList.toggle('active', !isShare);
  el('tab-pack').setAttribute('aria-selected', String(!isShare));
  el('panel-share').classList.toggle('hidden', !isShare);
  el('panel-pack').classList.toggle('hidden', isShare);
  showError('');
  if (!isShare) void loadWindowTabs();
}

async function loadActiveTab() {
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true
    });
    const raw = tab?.url || 'https://toolso.me';
    const { clean, removed } = stripTrackers(raw);
    cleanActiveUrl = clean;
    el('clean-url-box').textContent = clean;

    const badge = el('tracker-badge');
    if (removed > 0) {
      badge.className = 'pill-ok';
      badge.textContent = `Cleaned · removed ${removed} tracker${
        removed === 1 ? '' : 's'
      }`;
    } else {
      badge.className = 'pill-neutral';
      badge.textContent = 'No tracking params found';
    }

    const qrUrl = await globalThis.GTQRCode.toDataURL(clean, {
      width: 288,
      margin: 1,
      color: { dark: '#101319', light: '#FFFFFF' }
    });
    el('tab-qr').src = qrUrl;
  } catch {
    showError('Could not read the current tab URL.');
  }
}

function renderPinBoxesInto(containerId, code) {
  const wrap = el(containerId);
  wrap.replaceChildren();
  String(code)
    .split('')
    .forEach((digit, idx) => {
      if (idx === 3) {
        const sep = document.createElement('span');
        sep.className = 'pin-sep';
        wrap.appendChild(sep);
      }
      const box = document.createElement('span');
      box.className = 'pin-digit';
      box.textContent = digit;
      wrap.appendChild(box);
    });
}

function renderPinBoxes(code) {
  renderPinBoxesInto('sent-pin-boxes', code);
}

async function loadWindowTabs() {
  try {
    const tabs = await chrome.tabs.query({ currentWindow: true });
    openTabs = tabs
      .filter((t) => t.url && /^https?:\/\//i.test(t.url))
      .map((t) => ({
        title: (t.title || t.url || '').trim(),
        url: stripTrackers(t.url).clean
      }));

    el('tab-count').textContent = `${openTabs.length} tab${
      openTabs.length === 1 ? '' : 's'
    }`;
    const list = el('tabs-list');
    list.replaceChildren();

    if (openTabs.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'muted';
      empty.textContent = 'No HTTP/HTTPS tabs open in this window.';
      list.appendChild(empty);
      return;
    }

    for (const item of openTabs) {
      const row = document.createElement('div');
      row.className = 'tab-item';
      const title = document.createElement('div');
      title.className = 'tab-title';
      title.textContent = item.title;
      const url = document.createElement('div');
      url.className = 'tab-url';
      url.textContent = item.url;
      row.appendChild(title);
      row.appendChild(url);
      list.appendChild(row);
    }
  } catch {
    showError('Could not list open tabs.');
  }
}

el('tab-share').addEventListener('click', () => switchTab('share'));
el('tab-pack').addEventListener('click', () => switchTab('pack'));

el('btn-copy-clean').addEventListener('click', async () => {
  if (!cleanActiveUrl) return;
  await navigator.clipboard.writeText(cleanActiveUrl);
  flashButton(el('btn-copy-clean'), 'Copied!');
});

el('btn-send-phone').addEventListener('click', async () => {
  if (!cleanActiveUrl) return;
  const btn = el('btn-send-phone');
  showError('');
  btn.disabled = true;
  btn.textContent = 'Sending...';
  try {
    const res = await fetch(`${API_BASE}/api/clip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'text',
        text: cleanActiveUrl,
        encrypted: false,
        burnAfterRead: false,
        ttl: '15m',
        expectedFiles: 0
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.code) {
      throw new Error(data.error || 'Could not send link.');
    }
    sentPinCode = data.code;
    renderPinBoxes(data.code);
    el('sent-pin-wrap').classList.remove('hidden');
  } catch (err) {
    showError(err instanceof Error ? err.message : 'Failed to send to phone.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Send to Phone';
  }
});

el('btn-copy-pin').addEventListener('click', async () => {
  if (!sentPinCode) return;
  await navigator.clipboard.writeText(sentPinCode);
  flashButton(el('btn-copy-pin'), 'Copied!');
});

el('btn-copy-md').addEventListener('click', async () => {
  const md = openTabs
    .map((t) => `- [${t.title.replace(/\]/g, '')}](${t.url})`)
    .join('\n');
  await navigator.clipboard.writeText(md);
  flashButton(el('btn-copy-md'), 'Copied!');
});

el('btn-copy-urls').addEventListener('click', async () => {
  const txt = openTabs.map((t) => t.url).join('\n');
  await navigator.clipboard.writeText(txt);
  flashButton(el('btn-copy-urls'), 'Copied!');
});

el('btn-copy-csv').addEventListener('click', async () => {
  const escCsv = (s) => `"${String(s).replace(/"/g, '""')}"`;
  const csv = [
    'Title,URL',
    ...openTabs.map((t) => `${escCsv(t.title)},${escCsv(t.url)}`)
  ].join('\n');
  await navigator.clipboard.writeText(csv);
  flashButton(el('btn-copy-csv'), 'Copied!');
});

el('btn-share-shelf').addEventListener('click', async () => {
  if (openTabs.length === 0) {
    showError('No open HTTP/HTTPS tabs to share.');
    return;
  }
  const btn = el('btn-share-shelf');
  showError('');
  btn.disabled = true;
  btn.textContent = 'Saving...';
  try {
    const mdPack = [
      `# TabShelf Bookmark Pack (${openTabs.length} tabs)`,
      '',
      ...openTabs.map((t) => `- [${t.title.replace(/\]/g, '')}](${t.url})`)
    ].join('\n');
    const res = await fetch(`${API_BASE}/api/clip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'text',
        text: mdPack,
        encrypted: false,
        burnAfterRead: false,
        ttl: '24h',
        expectedFiles: 0
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.code) {
      throw new Error(data.error || 'Could not create TabShelf pack.');
    }
    shelfPinCode = data.code;
    shelfLink = `${API_BASE}/online-clipboard?code=${data.code}`;
    renderPinBoxesInto('shelf-pin-boxes', data.code);
    el('shelf-result').classList.remove('hidden');
  } catch (err) {
    showError(err instanceof Error ? err.message : 'Failed to share tabs.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Share Pack';
  }
});

el('btn-copy-shelf-pin').addEventListener('click', async () => {
  if (!shelfPinCode) return;
  await navigator.clipboard.writeText(shelfPinCode);
  flashButton(el('btn-copy-shelf-pin'), 'Copied!');
});

el('btn-copy-shelf-link').addEventListener('click', async () => {
  if (!shelfLink) return;
  await navigator.clipboard.writeText(shelfLink);
  flashButton(el('btn-copy-shelf-link'), 'Copied!');
});

el('btn-open-urls').addEventListener('click', async () => {
  showError('');
  const raw = el('open-urls-input').value.trim();
  const btn = el('btn-open-urls');

  let urls = [];
  if (/^\d{6}$/.test(raw)) {
    btn.disabled = true;
    btn.textContent = 'Loading PIN...';
    try {
      const res = await fetch(`${API_BASE}/api/clip/${raw}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.text) {
        throw new Error(data.error || 'TabShelf PIN not found or expired.');
      }
      urls = [...String(data.text).matchAll(/https?:\/\/[^\s)>\]]+/gi)].map(
        (m) => m[0]
      );
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Could not load PIN.');
      btn.disabled = false;
      btn.textContent = 'Open URLs / Load PIN';
      return;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Open URLs / Load PIN';
    }
  } else {
    urls = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => /^https?:\/\//i.test(l));
  }

  urls = Array.from(new Set(urls));
  if (urls.length === 0) {
    showError('Paste http(s) URLs or a valid 6-digit TabShelf PIN.');
    return;
  }
  const capped = urls.slice(0, 20);
  for (const url of capped) {
    await chrome.tabs.create({ url, active: false });
  }
  flashButton(
    btn,
    `Opened ${capped.length} tab${capped.length === 1 ? '' : 's'}`
  );
});

void loadActiveTab();

connectRelay("btn-send-phone",async()=>cleanActiveUrl);

connectRelay('btn-share-shelf',async()=> openTabs.map(t=>t.title+'\n'+t.url).join('\n\n'));
