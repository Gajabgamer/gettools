globalThis.Snap = {
  async capture(source) {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true
    });
    if (!/^https?:/.test(tab?.url || ''))
      throw Error('Open a regular web page to take a snap.');
    if (source && (tab.id !== source.id || tab.url !== source.url))
      throw Error('The original tab changed. Start a new capture.');
    const data = await chrome.tabs.captureVisibleTab(tab.windowId, {
      format: 'png'
    });
    const [current] = await chrome.tabs.query({
      active: true,
      windowId: tab.windowId
    });
    if (current?.id !== tab.id || current.url !== tab.url)
      throw Error('The tab changed. Try again.');
    return data;
  },
  crop(canvas, x, y, w, h) {
    const ctx = canvas.getContext('2d'),
      image = ctx.getImageData(x, y, w, h);
    canvas.width = w;
    canvas.height = h;
    ctx.putImageData(image, 0, 0);
  },
  redact(context, x, y, w, h) {
    context.fillStyle = '#0f1219';
    context.fillRect(x, y, w, h);
  }
};
