document.querySelector('strong').textContent = decodeURIComponent(
  location.hash.slice(1)
);
document.querySelector('button').onclick = async () => {
  try {
    await chrome.action.openPopup();
  } catch {
    await chrome.tabs.create({ url: chrome.runtime.getURL('popup.html') });
  }
  window.close();
};
setTimeout(() => window.close(), 30000);
