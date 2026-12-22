const API_BASE = 'https://gettools.tech';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_RECENT = 5;

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'gt-send-selection',
      title: 'Send selection to GetTools Clipboard',
      contexts: ['selection']
    });
    chrome.contextMenus.create({
      id: 'gt-send-link',
      title: 'Send link to GetTools Clipboard',
      contexts: ['link']
    });
    chrome.contextMenus.create({
      id: 'gt-send-image',
      title: 'Send image to GetTools Clipboard',
      contexts: ['image']
    });
    chrome.contextMenus.create({
      id: 'gt-send-page',
      title: 'Send current page URL to GetTools Clipboard',
      contexts: ['page']
    });
  });
});

async function saveRecentClip(sent) {
  const existing = await chrome.storage.session.get(['recentClips']);
  const list = Array.isArray(existing.recentClips) ? existing.recentClips : [];
  const next = [
    sent,
    ...list.filter(
      (item) => item.code !== sent.code && item.expiresAt > Date.now()
    )
  ].slice(0, MAX_RECENT);
  await chrome.storage.session.set({
    lastSentClip: sent,
    recentClips: next,
    lastError: ''
  });
}

async function sendTextClip(text) {
  const res = await fetch(`${API_BASE}/api/clip`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      kind: 'text',
      text,
      encrypted: false,
      burnAfterRead: false,
      ttl: '15m',
      expectedFiles: 0
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.code) {
    throw new Error(data.error || 'Could not send clip.');
  }
  return {
    code: data.code,
    kind: 'text',
    label: text.slice(0, 40),
    expiresAt: Number(data.expiresAt) || Date.now() + 15 * 60 * 1000,
    encrypted: false,
    burnAfterRead: false,
    shareLink: `${API_BASE}/online-clipboard?code=${data.code}`
  };
}

async function sendImageFromUrl(srcUrl) {
  let imgRes;
  try {
    imgRes = await fetch(srcUrl);
  } catch {
    throw new Error(
      'This site blocked direct image reading. Copy the image and press Ctrl+V inside the popup.'
    );
  }
  if (!imgRes.ok) {
    throw new Error(
      'Could not fetch image (site may block direct access). Copy it and press Ctrl+V inside the popup.'
    );
  }
  const blob = await imgRes.blob();
  if (!blob.type.startsWith('image/')) {
    throw new Error('Selected item is not a supported image.');
  }
  if (blob.size > MAX_IMAGE_BYTES) {
    throw new Error('Image exceeds the 5 MB limit.');
  }

  const ext =
    blob.type === 'image/jpeg'
      ? 'jpg'
      : blob.type === 'image/webp'
        ? 'webp'
        : blob.type === 'image/gif'
          ? 'gif'
          : 'png';
  const fileName = `shared-image.${ext}`;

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
  if (!createRes.ok || !created.code || !created.uploadToken) {
    throw new Error(created.error || 'Could not start image upload.');
  }

  const upRes = await fetch(`${API_BASE}/api/clip/${created.code}/file`, {
    method: 'PUT',
    headers: {
      'X-Upload-Token': created.uploadToken,
      'X-File-Name': encodeURIComponent(fileName),
      'X-File-Mime': blob.type
    },
    body: blob
  });
  if (!upRes.ok) {
    const err = await upRes.json().catch(() => ({}));
    await fetch(`${API_BASE}/api/clip/${created.code}`, {
      method: 'DELETE'
    }).catch(() => {});
    throw new Error(err.error || 'Image upload failed.');
  }

  return {
    code: created.code,
    kind: 'image',
    label: fileName,
    expiresAt: Number(created.expiresAt) || Date.now() + 15 * 60 * 1000,
    encrypted: false,
    burnAfterRead: false,
    shareLink: `${API_BASE}/online-clipboard?code=${created.code}`
  };
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  try {
    let sent;
    if (info.menuItemId === 'gt-send-image' && info.srcUrl) {
      sent = await sendImageFromUrl(info.srcUrl);
    } else {
      let payload = '';
      if (info.menuItemId === 'gt-send-selection') {
        payload = info.selectionText || '';
      } else if (info.menuItemId === 'gt-send-link') {
        payload = info.linkUrl || '';
      } else if (info.menuItemId === 'gt-send-page') {
        payload = info.pageUrl || tab?.url || '';
      }
      payload = String(payload).trim();
      if (!payload) return;
      sent = await sendTextClip(payload);
    }

    await saveRecentClip(sent);
    await chrome.action.setBadgeBackgroundColor({ color: '#4D61DA' });
    await chrome.action.setBadgeText({ text: 'PIN' });
  } catch (err) {
    await chrome.storage.session.set({
      lastError: err instanceof Error ? err.message : 'Failed to send clip.'
    });
    await chrome.action.setBadgeBackgroundColor({ color: '#DC2626' });
    await chrome.action.setBadgeText({ text: '!' });
  }

  if (typeof chrome.action.openPopup === 'function') {
    try {
      await chrome.action.openPopup();
    } catch {
      // Badge stays visible so user can click toolbar icon.
    }
  }
});
