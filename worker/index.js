import {stickyPlayer} from './sticky-player.js';
import { tables } from './tables.js';
import { journal } from './journal.js';
import { ownerRoute } from './owner.js';
import { discoveryEvent,downloadEvent } from './download-event.mjs';
import { servePage } from './domains.js';
import { boardPath } from './board-route.mjs';
import { notesRoute, privateDesk } from './notes.js';
export { NoteBook } from './notes.js';
import { relayRoute } from './relay.js';
export { RelayPair } from './relay.js';
export { ClipStore } from './clip-store.js';

const MAX_TEXT_BYTES = 100 * 1024; // 100 KB (ciphertext overhead allowed below)
const MAX_ENCRYPTED_TEXT_BYTES = 150 * 1024;
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TTLS = new Map([
  ['15m', 15 * 60 * 1000],
  ['1h', 60 * 60 * 1000],
  ['24h', 24 * 60 * 60 * 1000]
]);

const BLOCKED_EXTENSIONS = new Set([
  'html',
  'htm',
  'xhtml',
  'svg',
  'exe',
  'bat',
  'cmd',
  'com',
  'scr',
  'apk',
  'msi',
  'ps1',
  'js',
  'mjs',
  'cjs',
  'vbs',
  'jar',
  'dll',
  'sh'
]);

// Lightweight per-isolate rate limiter (burst protection)
const rateBuckets = new Map();
function allowRate(ip, action, limit, windowMs) {
  const key = `${ip || 'unknown'}:${action}`;
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now >= entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

function jsonRes(status, data) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

function generateSixDigitPin() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(100000 + (buf[0] % 900000));
}

function generateUploadToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function getFileExtension(name) {
  const clean = String(name || '')
    .trim()
    .toLowerCase();
  const dot = clean.lastIndexOf('.');
  if (dot === -1 || dot === clean.length - 1) return '';
  return clean.slice(dot + 1);
}

function getRoomStub(env, code) {
  const id = env.CLIP_STORE.idFromName(`clip:${code}`);
  return env.CLIP_STORE.get(id);
}

const EXTENSION_ZIP_TO_SLUG = new Map([
  ['/downloads/toolsome-timer-extension.zip', 'timer'],
  ['/downloads/toolsome-to-do-extension.zip', 'to-do'],
  ['/downloads/toolsome-sticky-notes-extension.zip', 'sticky-notes'],
  ['/downloads/toolsome-tables-extension.zip', 'tables'],
  ['/downloads/toolsome-online-clipboard-extension.zip', 'online-clipboard'],
  ['/downloads/toolsome-smarttab-extension.zip', 'smart-tab'],
  ['/downloads/toolsome-devlens-extension.zip', 'dev-lens'],
  ['/downloads/toolsome-quickresize-extension.zip', 'quick-resize'],
  ['/downloads/toolsome-plainpaste-extension.zip', 'plain-paste'],
  ['/downloads/toolsome-secretscrub-extension.zip', 'secret-scrub'],
  ['/downloads/toolsome-quickcite-extension.zip', 'quick-cite'],
  ['/downloads/toolsome-cleanread-extension.zip', 'clean-read'],
  ['/downloads/toolsome-quicksnap-extension.zip', 'quick-snap'],
  ['/downloads/toolsome-pagelens-extension.zip', 'page-lens'],
  ['/downloads/toolsome-mockgen-extension.zip', 'mock-gen']
]);

const extensionSlugs = new Set(EXTENSION_ZIP_TO_SLUG.values());

function getStatsStub(env) {
  const id = env.CLIP_STORE.idFromName('stats:extensions');
  return env.CLIP_STORE.get(id);
}

async function recordDownload(env, event) {
  const result = await getStatsStub(env).fetch(
    'https://clip.internal/internal/stats/inc',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(event)
    }
  );
  if (!result.ok) throw new Error('Stats unavailable');
  if ((await result.json()).counted) {
    const { slug, source, via, country } = event;
    console.log({ event: 'extension_download', slug, source, via, country });
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    // Keep published ZIP links and installed clients working on both domains.
    if (
      url.pathname.startsWith('/downloads/gettools-') &&
      url.pathname.endsWith('.zip')
    ) {
      url.pathname = url.pathname.replace(
        '/downloads/gettools-',
        '/downloads/toolsome-'
      );
      request = new Request(url, request);
    }
    const pathname = url.pathname;
    if (/^\/(voice(?:\/.*)?|audio\/(?:speech-to-text|audio-to-text|voice-recorder|language-detector)|video\/(?:video-to-text|subtitle-generator|subtitle-editor))$/.test(pathname)) {
      const asset=await env.ASSETS.fetch(request);
      const headers=new Headers(asset.headers);
      headers.set('Permissions-Policy','camera=(), microphone=(self), geolocation=()');
      if(pathname.startsWith('/voice/studio')){
        headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' https://huggingface.co https://*.huggingface.co https://*.hf.co; media-src 'self' blob:; img-src 'self' data:; style-src 'self' 'unsafe-inline'; worker-src 'self'; frame-ancestors 'self'; base-uri 'none'; object-src 'none'");
      }
      return new Response(asset.body,{status:asset.status,headers});
    }
    if (pathname === '/api/relay') return relayRoute(request, env, allowRate);
    if (pathname === '/relay' || pathname.startsWith('/relay/')) {
      if (pathname === '/relay') return Response.redirect(url.origin + '/relay/app' + url.search,302);
      const asset = await env.ASSETS.fetch(request);
      const headers = new Headers(asset.headers);
      headers.set('X-Robots-Tag','noindex');
      headers.set('Permissions-Policy','camera=(), microphone=(self), geolocation=()');
      headers.set('Referrer-Policy','no-referrer');
      headers.set('Cache-Control','no-cache');
      headers.set('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'");
      return new Response(asset.body,{status:asset.status,headers});
    }
    if(pathname==='/extensions/sticky-player') return stickyPlayer();

    if (['/api/notes', '/api/notes/files', '/api/tasks', '/api/timer'].includes(pathname)) {
      const ip = request.headers.get('CF-Connecting-IP');
      return notesRoute(request, env, (auth) =>
        allowRate(ip, auth ? 'notes-login' : 'notes', auth ? 20 : 180, 60000)
      );
    }
    if (/^\/desk-app(?:\.html|\/)?$/.test(pathname)) {
      return Response.redirect(
        url.origin + '/desk/app#tasks',
        302
      );
    }
    if (
      (boardPath.test(pathname) || pathname === '/desk/app' ||
        (pathname === '/extensions/desk' && url.searchParams.get('app') === '1')) &&
      ['GET', 'HEAD'].includes(request.method)
    ) {
      if (
        ['gettools.tech', 'www.gettools.tech', 'www.toolso.me'].includes(
          url.hostname
        )
      )
        return Response.redirect(
          'https://toolso.me' + pathname + url.search,
          301
        );
      const app = await env.ASSETS.fetch(
        new Request(new URL('/desk-app', url), request)
      );
      return privateDesk(app);
    }
    if (/^\/extensions\/desk\/?$/.test(pathname)) {
      return privateDesk(await servePage(request, env));
    }

    if (pathname === '/api/tables/plan') {
      if (
        !allowRate(request.headers.get('CF-Connecting-IP'), 'tables', 15, 60000)
      )
        return new Response(null, { status: 429 });
      return tables(request, env, () =>
        getStatsStub(env).fetch(
          'https://clip.internal/internal/tables-budget',
          { method: 'POST' }
        )
      );
    }
    if (pathname.startsWith('/admin/')) {
      if (
        !allowRate(request.headers.get('CF-Connecting-IP'), 'owner', 60, 60000)
      ) {
        return jsonRes(429, {});
      }
      return ownerRoute(request, env, getStatsStub(env));
    }
    if (/^\/owner(?:\.html)?\/?$/i.test(pathname)) return jsonRes(404, {});

    if (
      (url.origin === 'https://toolso.me' ||
        (['localhost','127.0.0.1'].includes(url.hostname) && pathname.startsWith('/api/blog'))) &&
      request.method === 'GET' &&
      /^\/(?:sitemap\.xml|(?:api\/)?blog(?:\/[a-z0-9-]+)?|blog-covers\/[a-z0-9-]+\.webp)$/.test(
        pathname
      )
    ) {
      try {
        const page = await journal(request, env, getStatsStub(env));
        if (page) return page;
      } catch {
        if (pathname.startsWith('/api/blog')) return jsonRes(503, {});
        console.warn('journal_read_failed');
      }
    }
    if (pathname === '/api/stats/discovery') {
      if (!allowRate(request.headers.get('CF-Connecting-IP'), 'discovery', 120, 60000)) return jsonRes(429,{});
      const event = await discoveryEvent(request,extensionSlugs);
      if (!event) return jsonRes(400,{});
      ctx.waitUntil(getStatsStub(env).fetch('https://clip.internal/internal/stats/discovery',{
        method:'POST',body:JSON.stringify(event)
      }).catch(()=>console.warn('extension_discovery_failed')));
      return new Response(null,{status:204,headers:{'Cache-Control':'no-store'}});
    }

    // Public read-only extension download counts
    if (request.method === 'GET' && pathname === '/api/stats/extensions') {
      const stub = getStatsStub(env);
      const res = await stub.fetch('https://clip.internal/internal/stats/get');
      const data = await res.json().catch(() => ({ counts: {} }));
      return new Response(JSON.stringify(data), {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store'
        }
      });
    }

    // Serve the same asset to everyone. Analytics must never gate delivery.
    if (request.method === 'GET' && EXTENSION_ZIP_TO_SLUG.has(pathname)) {
      const response = await env.ASSETS.fetch(request);
      const event = downloadEvent(
        request,
        response,
        EXTENSION_ZIP_TO_SLUG.get(pathname)
      );
      if (event) {
        ctx.waitUntil(
          recordDownload(env, event).catch(() =>
            console.warn('extension_download_stats_failed')
          )
        );
      }
      return response;
    }

    // Only intercept /api/clip/* routes; everything else serves static assets untouched
    if (!pathname.startsWith('/api/clip')) {
      return servePage(request, env);
    }

    const ip = request.headers.get('CF-Connecting-IP') || 'local';

    // POST /api/clip — Create clip (text, image, or file session)
    if (request.method === 'POST' && pathname === '/api/clip') {
      if (!allowRate(ip, 'create', 25, 60_000)) {
        return jsonRes(429, {
          error: 'Too many requests. Please wait a minute.'
        });
      }

      let body;
      try {
        body = await request.json();
      } catch {
        return jsonRes(400, { error: 'Invalid JSON request.' });
      }

      const kind = ['text', 'image', 'file'].includes(body.kind)
        ? body.kind
        : 'text';
      const encrypted = Boolean(body.encrypted);
      const burnAfterRead = Boolean(body.burnAfterRead);
      const ttlKey = ALLOWED_TTLS.has(body.ttl) ? body.ttl : '15m';
      const ttlMs = ALLOWED_TTLS.get(ttlKey);
      const expiresAt = Date.now() + ttlMs;
      const textContent = typeof body.text === 'string' ? body.text : '';
      const expectedFiles = Number(body.expectedFiles) || 0;

      if (kind === 'text' && !textContent.trim()) {
        return jsonRes(400, {
          error: 'Please enter some text before sending.'
        });
      }

      const textBytes = new TextEncoder().encode(textContent).byteLength;
      const textLimit = encrypted ? MAX_ENCRYPTED_TEXT_BYTES : MAX_TEXT_BYTES;
      if (textBytes > textLimit) {
        return jsonRes(413, { error: 'Text exceeds the 100 KB limit.' });
      }
      if (expectedFiles < 0 || expectedFiles > 3) {
        return jsonRes(400, { error: 'Up to 3 files allowed per clip.' });
      }

      const uploadToken = generateUploadToken();

      // Retry up to 12 times in case of a rare active 6-digit PIN collision
      for (let attempt = 0; attempt < 12; attempt += 1) {
        const code = generateSixDigitPin();
        const stub = getRoomStub(env, code);
        const createRes = await stub.fetch(
          'https://clip.internal/internal/create',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              code,
              kind,
              textContent,
              encrypted,
              burnAfterRead,
              uploadToken,
              expectedFiles,
              expiresAt
            })
          }
        );
        if (createRes.status === 409) continue;
        return createRes;
      }

      return jsonRes(503, {
        error: 'Could not allocate a free PIN. Please try again.'
      });
    }

    // Match /api/clip/:code and /api/clip/:code/file(/:fileId)
    const clipMatch = pathname.match(
      /^\/api\/clip\/(\d{6})(?:\/(file)(?:\/([a-zA-Z0-9]+))?)?$/
    );
    if (!clipMatch) {
      return jsonRes(400, {
        error: 'Invalid clipboard code. Enter a 6-digit number.'
      });
    }

    const [, code, subResource, fileId] = clipMatch;
    const stub = getRoomStub(env, code);

    // PUT /api/clip/:code/file — Attach an image or file
    if (request.method === 'PUT' && subResource === 'file' && !fileId) {
      if (!allowRate(ip, 'upload', 30, 60_000)) {
        return jsonRes(429, {
          error: 'Too many uploads. Please wait a minute.'
        });
      }

      const uploadToken = request.headers.get('X-Upload-Token') || '';
      const rawName = decodeURIComponent(
        request.headers.get('X-File-Name') || 'file'
      );
      const isEncrypted = request.headers.get('X-File-Encrypted') === '1';

      // Block dangerous executable/inline script extensions in unencrypted mode
      const ext = getFileExtension(rawName);
      if (!isEncrypted && BLOCKED_EXTENSIONS.has(ext)) {
        return jsonRes(400, {
          error: `File type ".${ext}" is blocked for safety.`
        });
      }

      const contentLen = Number(request.headers.get('Content-Length') || '0');
      if (contentLen > MAX_FILE_BYTES + 1024 * 64) {
        return jsonRes(413, { error: 'Each file must be 5 MB or smaller.' });
      }

      const forwardHeaders = new Headers({
        'X-Upload-Token': uploadToken,
        'X-File-Name': encodeURIComponent(rawName),
        'X-File-Mime':
          request.headers.get('X-File-Mime') || 'application/octet-stream'
      });

      return stub.fetch('https://clip.internal/internal/file', {
        method: 'PUT',
        headers: forwardHeaders,
        body: request.body
      });
    }

    // GET /api/clip/:code/file/:fileId — Download attachment
    if (request.method === 'GET' && subResource === 'file' && fileId) {
      if (!allowRate(ip, 'download', 60, 60_000)) {
        return jsonRes(429, { error: 'Too many requests. Please slow down.' });
      }
      return stub.fetch(
        `https://clip.internal/internal/file/${encodeURIComponent(fileId)}`,
        {
          method: 'GET'
        }
      );
    }

    // GET /api/clip/:code — Retrieve clip metadata & text
    if (request.method === 'GET' && !subResource) {
      if (!allowRate(ip, 'get', 60, 60_000)) {
        return jsonRes(429, {
          error: 'Too many lookups. Please wait a minute.'
        });
      }
      return stub.fetch('https://clip.internal/internal/get', {
        method: 'GET'
      });
    }

    // DELETE /api/clip/:code — Immediately wipe clip
    if (request.method === 'DELETE' && !subResource) {
      return stub.fetch('https://clip.internal/internal/delete', {
        method: 'DELETE'
      });
    }

    return jsonRes(404, { error: 'Not found' });
  }
};
