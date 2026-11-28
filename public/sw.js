/* Nostalgic Tunes service worker: app-shell + media cache with Range support. */
const SHELL_CACHE = 'nt-shell-v1';
const MEDIA_CACHE = 'nt-media-v1';

const isAsset = pathname =>
  pathname.startsWith('/assets/') ||
  /\.(?:js|css|png|svg|ico|webmanifest|json|woff2?)$/i.test(pathname);

const precacheShell = async () => {
  const cache = await caches.open(SHELL_CACHE);
  const urls = new Set(['/', '/manifest.json']);

  try {
    const response = await fetch('/', { cache: 'no-store' });
    if (!response.ok) throw new Error('Could not read index.html');

    const html = await response.text();

    for (const match of html.matchAll(/(?:src|href)="(\/[^"]+)"/g)) {
      const url = match[1];
      // Dev-only module paths change constantly and must stay network-first.
      if (!url.startsWith('/api/') && !url.startsWith('/src/') && !url.startsWith('/@')) {
        urls.add(url);
      }
    }

    await cache.put('/', new Response(html, {
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    }));
  } catch {
    // Offline or unavailable; runtime caching will fill in what is loaded.
  }

  await Promise.allSettled([...urls].map(async url => {
    if (await cache.match(url)) return;
    const response = await fetch(url);
    if (response.ok) await cache.put(url, response);
  }));

  await self.skipWaiting();
};

self.addEventListener('install', event => {
  event.waitUntil(precacheShell());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith('nt-') && key !== SHELL_CACHE && key !== MEDIA_CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

const cacheFirst = async (request, event) => {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response.ok) event.waitUntil(cache.put(request, response.clone()));
  return response;
};

const networkFirst = async (request, event) => {
  const cache = await caches.open(SHELL_CACHE);

  try {
    const response = await fetch(request);
    if (response.ok) event.waitUntil(cache.put('/', response.clone()));
    return response;
  } catch {
    // Any client-side route falls back to the cached SPA entry point.
    return (await cache.match(request)) || (await cache.match('/')) || Response.error();
  }
};

/** Serves a cached file as a 206 when the audio element seeks. */
const withRange = async (request, cached) => {
  const range = request.headers.get('range');
  if (!range) return cached;

  const total = Number(cached.headers.get('Content-Length')) ||
    (await cached.clone().arrayBuffer()).byteLength;
  const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());

  let start;
  let end;

  if (match?.[1]) {
    start = Number(match[1]);
    end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
  } else if (match?.[2]) {
    start = Math.max(0, total - Number(match[2]));
    end = total - 1;
  }

  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= total) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${total}` },
    });
  }

  const body = (await cached.arrayBuffer()).slice(start, end + 1);

  return new Response(body, {
    status: 206,
    headers: {
      'Content-Type': cached.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Length': String(body.byteLength),
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};

const streamFromCache = async (request, event) => {
  const cache = await caches.open(MEDIA_CACHE);
  const cached = await cache.match(request);
  if (cached) return withRange(request, cached);

  const response = await fetch(request);
  // Cache full responses only; partial (206) bodies are not reusable.
  if (response.status === 200 && request.destination === 'media') {
    event.waitUntil(cache.put(request, response.clone()));
  }
  return response;
};

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname === '/api/stream') {
    event.respondWith(streamFromCache(request, event));
    return;
  }

  // Library data, uploads and config must always be fresh.
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, event));
    return;
  }

  if (isAsset(url.pathname)) {
    event.respondWith(cacheFirst(request, event));
  }
});
