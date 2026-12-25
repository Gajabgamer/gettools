if (location.pathname === '/tables' && location.hash === '#capture') {
  let sent = false;
  window.addEventListener('message', async (e) => {
    if (
      sent ||
      e.source !== window ||
      e.origin !== location.origin ||
      e.data !== 'tables:ready'
    )
      return;
    sent = true;
    const grid = await chrome.runtime.sendMessage({ request: 'capture' });
    window.postMessage({ type: 'tables:import', grid }, location.origin);
  });
}
