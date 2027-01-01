const API_BASE = 'https://toolso.me';
const el = (id) => document.getElementById(id);

let loadedImg = null;
let loadedName = 'image';
let origBytes = 0;
let resultBlob = null;
let resultName = 'toolsome-compressed.jpg';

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

function fmtKb(bytes) {
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;
}

function loadBlob(blob, name) {
  showError('');
  resultBlob = null;
  el('btn-download').disabled = true;
  el('btn-send-phone').disabled = true;
  el('phone-result').classList.add('hidden');

  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    loadedImg = img;
    loadedName = (name || 'image').replace(/\.[^.]+$/, '');
    origBytes = blob.size;
    el('preview-img').src = url;
    el('orig-info').textContent = `Original: ${img.naturalWidth}×${
      img.naturalHeight
    } · ${fmtKb(origBytes)}`;
    el('out-info').textContent = 'Pick a preset or click Compress & Preview';
    el('preview-box').classList.remove('hidden');
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    showError('Could not decode this image file.');
  };
  img.src = url;
}

function canvasToBlob(canvas, mime, quality) {
  return new Promise((resolve) =>
    canvas.toBlob((b) => resolve(b), mime, quality)
  );
}

async function processImage() {
  if (!loadedImg) {
    showError('Load or paste an image first.');
    return;
  }
  showError('');
  const mime = el('out-format').value;
  const targetKb = Number(el('target-kb').value) || 0;
  const maxW = Number(el('max-w').value) || 0;
  const maxH = Number(el('max-h').value) || 0;

  let w = loadedImg.naturalWidth;
  let h = loadedImg.naturalHeight;
  if (maxW > 0 && w > maxW) {
    h = Math.round((h * maxW) / w);
    w = maxW;
  }
  if (maxH > 0 && h > maxH) {
    w = Math.round((w * maxH) / h);
    h = maxH;
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const draw = (dw, dh) => {
    canvas.width = Math.max(16, dw);
    canvas.height = Math.max(16, dh);
    if (mime === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(loadedImg, 0, 0, canvas.width, canvas.height);
  };

  draw(w, h);

  let blob;
  if (mime === 'image/png' || targetKb <= 0) {
    blob = await canvasToBlob(canvas, mime, 0.84);
    while (targetKb > 0 && blob && blob.size > targetKb * 1024 && w > 120) {
      w = Math.round(w * 0.85);
      h = Math.round(h * 0.85);
      draw(w, h);
      blob = await canvasToBlob(canvas, mime, 0.84);
    }
  } else {
    const targetBytes = targetKb * 1024;
    let lo = 0.2;
    let hi = 0.94;
    blob = await canvasToBlob(canvas, mime, 0.85);

    for (let pass = 0; pass < 3; pass += 1) {
      if (blob && blob.size <= targetBytes) break;
      let best = null;
      for (let i = 0; i < 7; i += 1) {
        const mid = (lo + hi) / 2;
        const cand = await canvasToBlob(canvas, mime, mid);
        if (cand && cand.size <= targetBytes) {
          best = cand;
          lo = mid;
        } else {
          hi = mid;
        }
      }
      if (best) {
        blob = best;
        break;
      }
      w = Math.round(w * 0.8);
      h = Math.round(h * 0.8);
      draw(w, h);
      lo = 0.25;
      hi = 0.9;
      blob = await canvasToBlob(canvas, mime, 0.65);
    }
  }

  if (!blob) {
    showError('Compression failed.');
    return;
  }

  const ext =
    mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  resultBlob = blob;
  resultName = `${loadedName}-${Math.round(blob.size / 1024)}kb.${ext}`;

  const previewUrl = URL.createObjectURL(blob);
  el('preview-img').src = previewUrl;
  const savedPct = origBytes
    ? Math.max(0, Math.round((1 - blob.size / origBytes) * 100))
    : 0;
  el('out-info').textContent = `Output: ${canvas.width}×${
    canvas.height
  } · ${fmtKb(blob.size)} (${savedPct}% smaller)`;
  el('btn-download').disabled = false;
  el('btn-send-phone').disabled = false;
}

el('drop-zone').addEventListener('click', () => el('file-input').click());
el('drop-zone').addEventListener('dragover', (e) => e.preventDefault());
el('drop-zone').addEventListener('drop', (e) => {
  e.preventDefault();
  const f = e.dataTransfer?.files?.[0];
  if (f) loadBlob(f, f.name);
});
el('file-input').addEventListener('change', (e) => {
  const f = e.target.files?.[0];
  if (f) loadBlob(f, f.name);
});
document.addEventListener('paste', (e) => {
  const items = e.clipboardData?.items;
  if (!items) return;
  for (const item of items) {
    if (item.type.startsWith('image/')) {
      const f = item.getAsFile();
      if (f) {
        loadBlob(f, f.name || 'pasted-image');
        return;
      }
    }
  }
});

document.querySelectorAll('[data-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const p = btn.dataset.preset;
    el('out-format').value = 'image/jpeg';
    if (p === '50kb') {
      el('target-kb').value = '50';
      el('max-w').value = '1000';
      el('max-h').value = '';
    } else if (p === '100kb') {
      el('target-kb').value = '100';
      el('max-w').value = '1400';
      el('max-h').value = '';
    } else if (p === '200kb') {
      el('target-kb').value = '200';
      el('max-w').value = '1600';
      el('max-h').value = '';
    } else if (p === 'passport') {
      el('target-kb').value = '50';
      el('max-w').value = '600';
      el('max-h').value = '600';
    } else if (p === 'sig') {
      el('target-kb').value = '20';
      el('max-w').value = '300';
      el('max-h').value = '100';
    }
    if (loadedImg) void processImage();
  });
});

el('btn-process').addEventListener('click', () => void processImage());

el('btn-download').addEventListener('click', () => {
  if (!resultBlob) return;
  const url = URL.createObjectURL(resultBlob);
  chrome.downloads.download({ url, filename: resultName, saveAs: true });
});

el('btn-send-phone').addEventListener('click', async () => {
  if (!resultBlob) return;
  if (resultBlob.size > 5 * 1024 * 1024) {
    showError('Online Clipboard limit is 5 MB per image.');
    return;
  }
  const btn = el('btn-send-phone');
  btn.disabled = true;
  btn.textContent = 'Sending...';
  try {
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
    if (!createRes.ok || !created.code) {
      throw new Error(created.error || 'Could not start upload.');
    }
    const upRes = await fetch(`${API_BASE}/api/clip/${created.code}/file`, {
      method: 'PUT',
      headers: {
        'X-Upload-Token': created.uploadToken,
        'X-File-Name': encodeURIComponent(resultName),
        'X-File-Mime': resultBlob.type || 'image/jpeg'
      },
      body: resultBlob
    });
    if (!upRes.ok) throw new Error('Upload failed.');
    el('phone-pin-pill').textContent = `PIN: ${created.code.slice(
      0,
      3
    )} ${created.code.slice(3)} (15 min)`;
    el('phone-result').classList.remove('hidden');
  } catch (err) {
    showError(err instanceof Error ? err.message : 'Send failed.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Send compressed image to Phone (PIN)';
  }
});

(async function boot() {
  if (chrome.action?.setBadgeText) chrome.action.setBadgeText({ text: '' });
  const saved = await chrome.storage.session.get(['pendingImageUrl']);
  if (saved.pendingImageUrl) {
    await chrome.storage.session.remove('pendingImageUrl');
    try {
      const res = await fetch(saved.pendingImageUrl);
      if (!res.ok) throw new Error('Blocked');
      const blob = await res.blob();
      loadBlob(blob, 'web-image');
    } catch {
      showError(
        'Site blocked direct fetch. Save or copy the image and press Ctrl+V here.'
      );
    }
  }
})();

connectRelay("btn-send-phone",async()=>resultBlob);
