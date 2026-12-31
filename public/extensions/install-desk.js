// The startup module can fail before it binds its own retry button.
// A plain empty link drops the hash that identifies a device-only board.
document.addEventListener('click', (event) => {
  if (event.target.closest?.('#desk-loading a.gt-primary')) {
    event.preventDefault();
    location.reload();
  }
});

// Run before the UI loads so Chrome's install prompt is available on a user gesture.
if (
  ['/extensions/desk', '/desk/app'].includes(location.pathname) &&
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
    const current = location.pathname === '/desk/app';
    navigator.serviceWorker
      .register(current ? '/desk/sw.js' : '/extensions/desk-sw.js', {
        scope: current ? '/desk/' : '/extensions/desk',
        updateViaCache: 'none'
      })
      .catch(() => window.dispatchEvent(new Event('desk-install-error')));
  }
}
