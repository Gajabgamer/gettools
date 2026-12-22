const el = (id) => document.getElementById(id);

function showErr(msg) {
  el('error-box').textContent = msg;
  el('error-box').classList.remove('hidden');
}

async function captureVisible() {
  return chrome.tabs.captureVisibleTab(undefined, { format: 'png' });
}

el('btn-capture-edit').addEventListener('click', async () => {
  try {
    const dataUrl = await captureVisible();
    await chrome.storage.session.set({ quickSnapDataUrl: dataUrl });
    await chrome.tabs.create({ url: chrome.runtime.getURL('editor.html') });
  } catch (err) {
    showErr(err instanceof Error ? err.message : 'Cannot capture this page.');
  }
});

el('btn-capture-copy').addEventListener('click', async () => {
  try {
    const dataUrl = await captureVisible();
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    el('btn-capture-copy').textContent = 'Copied PNG!';
    setTimeout(() => {
      el('btn-capture-copy').textContent = 'Instant Capture & Copy PNG';
    }, 1500);
  } catch (err) {
    showErr(err instanceof Error ? err.message : 'Capture/copy failed.');
  }
});
