const version = 'voice-studio-9';
const files = [
  'studio.html',
  'boot.js',
  'controls.js',
  'studio.js',
  'engine.js',
  'captions.js',
  'subtitle-editor.js',
  'studio.css',
  'recognize.js',
  'input.js',
  'tinyasr.wasm',
  'packs.json',
  'dm-sans.woff2',
  'sanscript.js'
];
const root = new URL('./', self.location.href).pathname;
self.addEventListener('install', (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      for (const file of files) {
        const res = await fetch(root + file, { cache: 'reload' });
        if (!res.ok) throw Error('Offline file unavailable');
        await cache.put(
          root + file,
          new Response(res.body, { headers: res.headers })
        );
      }
      await self.skipWaiting();
    })()
  )
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const old of await caches.keys())
        if (old.startsWith('voice-studio-') && old !== version)
          await caches.delete(old);
      await self.clients.claim();
    })()
  )
);
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (
    u.origin !== self.location.origin ||
    !u.pathname.startsWith(root) ||
    e.request.method !== 'GET'
  )
    return;
  let file = u.pathname.slice(root.length);
  if (file === 'studio') file = 'studio.html';
  if (!files.includes(file)) return;
  e.respondWith(
    caches
      .open(version)
      .then(
        async (cache) => (await cache.match(root + file)) || fetch(e.request)
      )
  );
});
