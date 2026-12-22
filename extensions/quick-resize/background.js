chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'gt-quick-resize',
      title: 'Resize / Compress with GetTools QuickResize',
      contexts: ['image']
    });
  });
});

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== 'gt-quick-resize' || !info.srcUrl) return;
  await chrome.storage.session.set({ pendingImageUrl: info.srcUrl });
  await chrome.action.setBadgeBackgroundColor({ color: '#4D61DA' });
  await chrome.action.setBadgeText({ text: '1' });
  if (typeof chrome.action.openPopup === 'function') {
    try {
      await chrome.action.openPopup();
    } catch {
      // Badge stays visible so user clicks toolbar icon
    }
  }
});
