// Run before the UI loads so Chrome's install prompt is available on a user gesture.
if (
  location.pathname === '/extensions/desk' &&
  document.documentElement.dataset.privateDesk === 'yes'
) {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    window.deskPrompt = event;
    window.dispatchEvent(new Event('desk-install-state'));
  });
  window.addEventListener('appinstalled', () => {
    delete window.deskPrompt;
    window.deskInstalled = true;
    window.dispatchEvent(new Event('desk-install-state'));
  });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .register('/extensions/desk-sw.js', {
        scope: '/extensions/desk',
        updateViaCache: 'none'
      })
      .catch(() => window.dispatchEvent(new Event('desk-install-error')));
  }
}
