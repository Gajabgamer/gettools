const API_BASE = 'https://gettools.tech';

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
      id: 'gt-send-page',
      title: 'Send current page URL to GetTools Clipboard',
      contexts: ['page']
    });
  });
});

async function sendQuickClip(text) {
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
    expiresAt: Number(data.expiresAt) || Date.now() + 15 * 60 * 1000,
    encrypted: false,
    burnAfterRead: false,
    shareLink: `${API_BASE}/online-clipboard?code=${data.code}`
  };
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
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

  try {
    const sent = await sendQuickClip(payload);
    await chrome.storage.session.set({
      lastSentClip: sent,
      lastError: ''
    });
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
      // Fallback: badge stays visible until user clicks the toolbar icon.
    }
  }
});
