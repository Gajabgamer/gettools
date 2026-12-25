const pending = new Map();
const destination = 'https://toolso.me/tables#capture';
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (
    sender.url === chrome.runtime.getURL('popup.html') &&
    Array.isArray(msg.grid)
  ) {
    chrome.tabs
      .create({ url: 'about:blank', active: false })
      .then((tab) => {
        pending.set(tab.id, msg.grid);
        setTimeout(() => pending.delete(tab.id), 25000);
        return chrome.tabs.update(tab.id, { url: destination, active: true });
      })
      .then(() => reply(true))
      .catch(() => reply(false));
    return true;
  }
  if (
    sender.url?.split('#')[0] === 'https://toolso.me/tables' &&
    sender.frameId === 0 &&
    msg.request === 'capture'
  ) {
    const id = sender.tab.id;
    reply(pending.get(id) || null);
    pending.delete(id);
  }
});
chrome.tabs.onRemoved.addListener((id) => pending.delete(id));
