// A companion may submit a copy. It cannot list, read or delete files.
const stickyID = 'nbmaahjadljjfedhbpgjkonehinpgppj',
  pocketID = 'ldaapfcpmlkdainpkcojlkiifckhmbne';
const peer = chrome.runtime.id === stickyID ? pocketID : stickyID;
const recipient = peer === stickyID ? 'Sticky Notes' : 'Pocket extension';
async function sendCopy(payload) {
  const response = await chrome.runtime
    .sendMessage(peer, { type: 'copyToPocket', ...payload })
    .catch(() => null);
  if (!response?.ok)
    throw Error(
      response?.error ||
        'Install and enable ' + recipient + ' in this profile first.'
    );
}
function acceptCopies() {
  chrome.runtime.onMessageExternal.addListener((m, sender, respond) => {
    if (
      sender.id !== peer ||
      sender.url?.split('#')[0] !==
        'chrome-extension://' + peer + '/popup.html' ||
      m?.type !== 'copyToPocket'
    )
      return;
    noteFiles.receive(m).then(
      () => respond({ ok: true }),
      (err) => respond({ error: err.message })
    );
    return true;
  });
}
