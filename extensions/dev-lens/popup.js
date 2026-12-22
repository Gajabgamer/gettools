const el = (id) => document.getElementById(id);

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

function flash(btn, text) {
  const orig = btn.textContent;
  btn.textContent = text;
  setTimeout(() => {
    btn.textContent = orig;
  }, 1200);
}

function switchTab(active) {
  ['json', 'jwt', 'time', 'color'].forEach((id) => {
    const isSel = id === active;
    el(`tab-${id}`).classList.toggle('active', isSel);
    el(`panel-${id}`).classList.toggle('hidden', !isSel);
  });
  showError('');
}

['json', 'jwt', 'time', 'color'].forEach((id) => {
  el(`tab-${id}`).addEventListener('click', () => switchTab(id));
});

/* ---- JSON ---- */
function runJson(spaces) {
  showError('');
  const status = el('json-status');
  const raw = el('json-input').value.trim();
  if (!raw) {
    status.className = 'pill-neutral';
    status.textContent = 'Empty';
    return;
  }
  try {
    const parsed = JSON.parse(raw);
    el('json-input').value =
      spaces === 0
        ? JSON.stringify(parsed)
        : JSON.stringify(parsed, null, spaces);
    status.className = 'pill-ok';
    status.textContent = 'Valid JSON';
  } catch (err) {
    status.className = 'pill-danger';
    status.textContent = 'Invalid';
    showError(err instanceof Error ? err.message : 'Invalid JSON.');
  }
}

el('btn-json-2').addEventListener('click', () => runJson(2));
el('btn-json-4').addEventListener('click', () => runJson(4));
el('btn-json-min').addEventListener('click', () => runJson(0));
el('btn-json-copy').addEventListener('click', async () => {
  await navigator.clipboard.writeText(el('json-input').value);
  flash(el('btn-json-copy'), 'Copied!');
});

/* ---- JWT / Base64 ---- */
function b64UrlDecode(str) {
  const norm = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = (4 - (norm.length % 4)) % 4;
  const bin = atob(norm + '='.repeat(pad));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function fmtRelative(diffMs) {
  const abs = Math.abs(diffMs);
  const mins = Math.floor(abs / 60000);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 48) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d`;
}

el('btn-jwt-decode').addEventListener('click', () => {
  showError('');
  const status = el('jwt-status');
  const out = el('jwt-output');
  const token = el('jwt-input')
    .value.trim()
    .replace(/^Bearer\s+/i, '');
  const parts = token.split('.');
  if (parts.length < 2) {
    status.className = 'pill-danger';
    status.textContent = 'Not a JWT';
    showError('JWT should have 2 or 3 dot-separated parts.');
    return;
  }
  try {
    const header = JSON.parse(b64UrlDecode(parts[0]));
    const payload = JSON.parse(b64UrlDecode(parts[1]));
    if (typeof payload.exp === 'number') {
      const diff = payload.exp * 1000 - Date.now();
      if (diff <= 0) {
        status.className = 'pill-danger';
        status.textContent = `Expired ${fmtRelative(diff)} ago`;
      } else {
        status.className = 'pill-ok';
        status.textContent = `Valid · ${fmtRelative(diff)} left`;
      }
    } else {
      status.className = 'pill-neutral';
      status.textContent = 'No exp claim';
    }
    out.textContent = JSON.stringify({ header, payload }, null, 2);
    out.classList.remove('hidden');
  } catch {
    status.className = 'pill-danger';
    status.textContent = 'Decode error';
    showError('Could not decode JWT header or payload.');
  }
});

el('btn-b64-enc').addEventListener('click', () => {
  showError('');
  const raw = el('jwt-input').value;
  const bytes = new TextEncoder().encode(raw);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  el('jwt-output').textContent = btoa(bin);
  el('jwt-output').classList.remove('hidden');
  el('jwt-status').className = 'pill-ok';
  el('jwt-status').textContent = 'Encoded';
});

el('btn-b64-dec').addEventListener('click', () => {
  showError('');
  try {
    el('jwt-output').textContent = b64UrlDecode(el('jwt-input').value.trim());
    el('jwt-output').classList.remove('hidden');
    el('jwt-status').className = 'pill-ok';
    el('jwt-status').textContent = 'Decoded';
  } catch {
    el('jwt-status').className = 'pill-danger';
    el('jwt-status').textContent = 'Invalid B64';
    showError('Input is not valid Base64.');
  }
});

/* ---- Time ---- */
function updateLiveEpoch() {
  const ms = Date.now();
  el('live-epoch-s').textContent = String(Math.floor(ms / 1000));
  el('live-epoch-ms').textContent = String(ms);
}
updateLiveEpoch();
setInterval(updateLiveEpoch, 1000);

el('copy-epoch-s').addEventListener('click', async () => {
  await navigator.clipboard.writeText(el('live-epoch-s').textContent);
  el('live-epoch-s').textContent = 'Copied!';
  setTimeout(updateLiveEpoch, 900);
});
el('copy-epoch-ms').addEventListener('click', async () => {
  await navigator.clipboard.writeText(el('live-epoch-ms').textContent);
  el('live-epoch-ms').textContent = 'Copied!';
  setTimeout(updateLiveEpoch, 900);
});

el('btn-time-convert').addEventListener('click', () => {
  showError('');
  const raw = el('time-input').value.trim();
  const out = el('time-output');
  if (!raw) return;
  let d;
  if (/^-?\d+$/.test(raw)) {
    const n = Number(raw);
    d = new Date(raw.length >= 12 ? n : n * 1000);
  } else {
    d = new Date(raw);
  }
  if (Number.isNaN(d.getTime())) {
    showError('Unrecognized timestamp or date format.');
    return;
  }
  out.textContent = [
    `UTC:   ${d.toUTCString()}`,
    `ISO:   ${d.toISOString()}`,
    `Local: ${d.toLocaleString()}`,
    `Sec:   ${Math.floor(d.getTime() / 1000)}`,
    `Ms:    ${d.getTime()}`
  ].join('\n');
  out.classList.remove('hidden');
});

/* ---- Color Eyedropper ---- */
function hexToRgbHsl(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
    else if (max === gn) h = ((bn - rn) / d + 2) / 6;
    else h = ((rn - gn) / d + 4) / 6;
  }
  return {
    hex: `#${clean.toUpperCase()}`,
    rgb: `rgb(${r}, ${g}, ${b})`,
    hsl: `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(
      l * 100
    )}%)`
  };
}

let currentColor = hexToRgbHsl('#4D61DA');

function applyColor(hex) {
  currentColor = hexToRgbHsl(hex);
  el('color-preview').style.background = currentColor.hex;
  el('val-hex').textContent = currentColor.hex;
  el('val-rgb').textContent = currentColor.rgb;
  el('val-hsl').textContent = currentColor.hsl;
}

async function renderSwatches() {
  const saved = await chrome.storage.local.get(['devlensSwatches']);
  const list = Array.isArray(saved.devlensSwatches)
    ? saved.devlensSwatches
    : ['#4D61DA', '#101319', '#16A34A', '#EA580C'];
  const wrap = el('swatches');
  wrap.replaceChildren();
  for (const hex of list.slice(0, 8)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch-btn';
    b.style.background = hex;
    b.title = hex;
    b.addEventListener('click', () => applyColor(hex));
    wrap.appendChild(b);
  }
}

el('btn-eyedropper').addEventListener('click', async () => {
  showError('');
  if (typeof window.EyeDropper !== 'function') {
    showError('EyeDropper API is not supported in this browser.');
    return;
  }
  try {
    const dropper = new window.EyeDropper();
    const res = await dropper.open();
    if (!res?.sRGBHex) return;
    applyColor(res.sRGBHex);
    await navigator.clipboard.writeText(currentColor.hex);
    const saved = await chrome.storage.local.get(['devlensSwatches']);
    const list = Array.isArray(saved.devlensSwatches)
      ? saved.devlensSwatches
      : [];
    const next = [
      currentColor.hex,
      ...list.filter((c) => c !== currentColor.hex)
    ].slice(0, 8);
    await chrome.storage.local.set({ devlensSwatches: next });
    await renderSwatches();
    flash(el('btn-eyedropper'), `Picked ${currentColor.hex}`);
  } catch {
    // User pressed Escape
  }
});

document.querySelectorAll('[data-copy]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const key = btn.dataset.copy;
    await navigator.clipboard.writeText(currentColor[key]);
    flash(btn, 'Copied!');
  });
});

void renderSwatches();
