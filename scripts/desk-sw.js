// The build supplies SHELL, HEADERS, FILES and VERSION. Only versioned public assets enter Cache Storage.
const prefix = 'toolsome-desk-shell-';
const bucket = prefix + VERSION;
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(bucket);
      await cache.addAll(
        FILES.map(
          (path) =>
            new Request(path, {
              credentials: 'omit',
              cache: 'reload',
              redirect: 'error'
            })
        )
      );
      // Let a refresh pick up local previews while other Desk tabs are open.
      if (['localhost', '127.0.0.1'].includes(self.location.hostname))
        await self.skipWaiting();
    })()
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith(prefix) && name !== bucket)
          await caches.delete(name);
      }
      await self.clients.claim();
    })()
  );
});
function offlineDesk() {
  return new Response(SHELL, {
    headers: {
      ...HEADERS,
      'Content-Type': 'text/html; charset=utf-8',
      'X-Robots-Tag': 'noindex'
    }
  });
}
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate' && url.pathname === '/extensions/desk') {
    // The installed view is a public, build-time shell. Session checks always go to the live API.
    if (url.searchParams.get('app') === '1') event.respondWith(offlineDesk());
    else event.respondWith(fetch(request).catch(offlineDesk));
    return;
  }
  if (!url.search && FILES.includes(url.pathname)) {
    event.respondWith(
      caches
        .open(bucket)
        .then((cache) => cache.match(request))
        .then((hit) => hit || fetch(request))
    );
  }
});
