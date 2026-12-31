// The build supplies SHELL, HEADERS, FILES and VERSION. Only versioned public assets enter Cache Storage.
const prefix = self.location.pathname === '/desk/sw.js' ? 'toolsome-workspace-' : 'toolsome-desk-shell-';
const bucket = prefix + VERSION;
self.addEventListener('push', (event) => {
  const data = event.data?.json();
  if (
    !data ||
    !['custom', 'break', 'focus'].includes(data.type) ||
    typeof data.id !== 'string'
  )
    return;
  event.waitUntil(
    self.registration.showNotification(
      data.type === 'focus'
        ? 'Focus complete'
        : data.type === 'break'
          ? 'Break over'
          : 'Time’s up',
      {
        body: 'Open Timer to continue.',
        tag: 'timer-' + data.id,
        requireInteraction: true,
        icon: '/images/desk/app-192.png',
        data: { timer: true, rev: data.rev }
      }
    )
  );
});
self.addEventListener('notificationclick', (event) => {
  if (!event.notification.data?.timer) return;
  event.notification.close();
  event.waitUntil(
    (async () => {
      const url = new URL('/desk/app#timer', self.location.origin);
      const windows = await self.clients.matchAll({ type: 'window' });
      const client = windows.find(
        (w) => new URL(w.url).pathname === url.pathname
      );
      if (!client) return self.clients.openWindow(url.href);
      await client.focus();
      client.postMessage({ type: 'open-timer' });
    })()
  );
});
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
  if (request.mode === 'navigate' && url.pathname === '/desk/app') {
    event.respondWith(offlineDesk());
    return;
  }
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
