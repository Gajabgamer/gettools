const API_BASE = 'https://gettools.tech';
const el = (id) => document.getElementById(id);
const canvas = el('canvas');
const ctx = canvas.getContext('2d');

let mode = 'redact';
let history = [];
let startX = 0;
let startY = 0;
let dragging = false;
let snapshot = null;

function setStatus(msg) {
  el('status').textContent = msg;
}

function pushUndo() {
  history.push(canvas.toDataURL('image/png'));
  if (history.length > 15) history.shift();
  el('btn-undo').disabled = false;
}

function setMode(m) {
  mode = m;
  ['redact', 'blur', 'crop'].forEach((k) => {
    el(`tool-${k}`).classList.toggle('active', k === m);
  });
}

el('tool-redact').addEventListener('click', () => setMode('redact'));
el('tool-blur').addEventListener('click', () => setMode('blur'));
el('tool-crop').addEventListener('click', () => setMode('crop'));

el('btn-undo').addEventListener('click', () => {
  if (history.length === 0) return;
  const prev = history.pop();
  el('btn-undo').disabled = history.length === 0;
  const img = new Image();
  img.onload = () => {
    canvas.width = img.width;
    canvas.height = img.height;
    ctx.drawImage(img, 0, 0);
  };
  img.src = prev;
});

function getCoords(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: Math.round(((e.clientX - rect.left) / rect.width) * canvas.width),
    y: Math.round(((e.clientY - rect.top) / rect.height) * canvas.height)
  };
}

canvas.addEventListener('mousedown', (e) => {
  const p = getCoords(e);
  startX = p.x;
  startY = p.y;
  dragging = true;
  snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
});

canvas.addEventListener('mousemove', (e) => {
  if (!dragging || !snapshot) return;
  ctx.putImageData(snapshot, 0, 0);
  const p = getCoords(e);
  const x = Math.min(startX, p.x);
  const y = Math.min(startY, p.y);
  const w = Math.abs(p.x - startX);
  const h = Math.abs(p.y - startY);
  ctx.save();
  ctx.strokeStyle = mode === 'crop' ? '#4d61da' : '#ef4444';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
});

canvas.addEventListener('mouseup', (e) => {
  if (!dragging || !snapshot) return;
  dragging = false;
  ctx.putImageData(snapshot, 0, 0);
  const p = getCoords(e);
  const x = Math.min(startX, p.x);
  const y = Math.min(startY, p.y);
  const w = Math.abs(p.x - startX);
  const h = Math.abs(p.y - startY);
  if (w < 6 || h < 6) return;

  pushUndo();

  if (mode === 'redact') {
    ctx.fillStyle = '#0F1219';
    ctx.fillRect(x, y, w, h);
    setStatus('Redacted area.');
  } else if (mode === 'blur') {
    // Clean pixelation blur (works identically across all Chromium versions)
    const block = 12;
    const temp = document.createElement('canvas');
    temp.width = Math.max(1, Math.floor(w / block));
    temp.height = Math.max(1, Math.floor(h / block));
    const tctx = temp.getContext('2d');
    tctx.drawImage(canvas, x, y, w, h, 0, 0, temp.width, temp.height);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(temp, 0, 0, temp.width, temp.height, x, y, w, h);
    ctx.restore();
    setStatus('Blurred area.');
  } else if (mode === 'crop') {
    const cropped = ctx.getImageData(x, y, w, h);
    canvas.width = w;
    canvas.height = h;
    ctx.putImageData(cropped, 0, 0);
    setStatus(`Cropped to ${w}×${h}.`);
  }
});

function toBlob() {
  return new Promise((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
}

el('btn-copy').addEventListener('click', async () => {
  const blob = await toBlob();
  if (!blob) return;
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
  setStatus('Copied PNG to clipboard!');
});

el('btn-download').addEventListener('click', async () => {
  const blob = await toBlob();
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  chrome.downloads.download({
    url,
    filename: `gettools-snap-${Date.now()}.png`,
    saveAs: true
  });
});

el('btn-send').addEventListener('click', async () => {
  const btn = el('btn-send');
  btn.disabled = true;
  btn.textContent = 'Sending...';
  try {
    const blob = await toBlob();
    if (!blob) throw new Error('Empty image.');
    if (blob.size > 5 * 1024 * 1024) {
      throw new Error('Screenshot exceeds 5 MB. Crop it smaller first.');
    }
    const createRes = await fetch(`${API_BASE}/api/clip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'image',
        text: '',
        encrypted: false,
        burnAfterRead: false,
        ttl: '15m',
        expectedFiles: 1
      })
    });
    const created = await createRes.json().catch(() => ({}));
    if (!createRes.ok || !created.code)
      throw new Error(created.error || 'Failed.');
    const upRes = await fetch(`${API_BASE}/api/clip/${created.code}/file`, {
      method: 'PUT',
      headers: {
        'X-Upload-Token': created.uploadToken,
        'X-File-Name': encodeURIComponent('quicksnap.png'),
        'X-File-Mime': 'image/png'
      },
      body: blob
    });
    if (!upRes.ok) throw new Error('Upload failed.');
    setStatus(
      `Sent! PIN: ${created.code.slice(0, 3)} ${created.code.slice(3)} (15 min)`
    );
  } catch (err) {
    setStatus(err instanceof Error ? err.message : 'Send failed.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Send to Phone (PIN)';
  }
});

(async function boot() {
  const data = await chrome.storage.session.get(['quickSnapDataUrl']);
  if (!data.quickSnapDataUrl) {
    setStatus('No screenshot loaded.');
    return;
  }
  const img = new Image();
  img.onload = () => {
    canvas.width = img.width;
    canvas.height = img.height;
    ctx.drawImage(img, 0, 0);
    setStatus(`${img.width}×${img.height} ready — drag on image to edit.`);
  };
  img.src = data.quickSnapDataUrl;
})();
