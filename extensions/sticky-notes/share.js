// Open previews from a webpage in a trusted extension tab.
(async () => {
  const id = location.hash.slice(1);
  const note = (await chrome.storage.local.get(id))[id];
  if (!note?.id || note.deleted) {
    document.querySelector('p').textContent = 'Note unavailable.';
    return;
  }
  noteTools.shareNote(document.body, note);
  document
    .querySelector('dialog')
    .addEventListener('close', () => window.close());
})();
