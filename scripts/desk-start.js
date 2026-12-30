// The build replaces this literal with the matching content-hashed module.
// Run separately so a failed import cannot disable the recovery controls.
(() => {
  const entry = '__WORKSPACE_MODULE__';
  const panel = document.getElementById('desk-loading');
  if (/^\/board(?:\/|$)/.test(location.pathname)) panel.dataset.board = '';
  try {
    const theme = localStorage.getItem('desk-theme');
    if (theme === 'dark' || theme === 'light')
      document.documentElement.style.colorScheme = theme;
    if (localStorage.getItem('desk.rail') === 'small') panel.dataset.small = '';
  } catch {
    /* Use the device theme. */
  }
  const status = panel.querySelector('p');
  const retry = panel.querySelector('button');
  const product = /^\/boards?(?:\/|$)/.test(location.pathname)
    ? 'Board'
    : 'Desk';
  const message = (text) => {
    if (!panel.isConnected) return;
    status.textContent = text;
    panel.classList.add('gt-stalled');
  };
  status.textContent = 'Opening ' + product + '…';
  retry.previousElementSibling.remove();
  retry.hidden = false;
  retry.addEventListener('click', () => location.reload());
  const timer = setTimeout(
    () => message(product + ' is taking longer than usual.'),
    12000
  );
  async function start() {
    try {
      await import(entry);
    } catch {
      if (!panel.isConnected) return;
      status.textContent = 'Reconnecting to ' + product + '…';
      try {
        // Failed imports are cached by URL within a document.
        await import(entry + '?retry=' + Date.now());
      } catch {
        clearTimeout(timer);
        message(
          'Couldn’t open ' + product + '. Check your connection and try again.'
        );
      }
    }
  }
  void start();
})();
