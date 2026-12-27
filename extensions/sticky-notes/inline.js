// Only a frame created by the extension's active top-level note can start the editor.
(async () => {
  if (window === top) return;
  const reply = await chrome.runtime.sendMessage({ type: 'bindInline' });
  if (!reply?.ok || !reply.value?.id) return;
  globalThis.inlineNote = reply.value;
  for (const file of [
    'note-tools.js',
    'files.js',
    'pocket-copy.js',
    'common.js',
    'popup.js'
  ]) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.onload = resolve;
      script.onerror = reject;
      script.src = chrome.runtime.getURL(file);
      document.head.append(script);
    });
  }
})().catch(() => {});
