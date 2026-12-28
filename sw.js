/**
 * ZCOER Virtual Labs — Lightweight App-Shell Service Worker (Stale-While-Revalidate Data)
 * Precaches only lightweight shell assets (< 1.5 MB); large data/IDE assets are cached on demand.
 */
const CACHE_NAME = 'zcoer-vlabs-pc-v83';
const CORE_PRECACHE = [
  '/',
  '/index.html',
  '/labs',
  '/labs.html',
  '/lab',
  '/lab.html',
  '/404.html',
  '/favicon.ico',
  '/manifest.webmanifest',
  '/assets/css/app.css',
  '/assets/css/workbench.css',
  '/assets/images/zes-logo.png',
  '/assets/images/vlabs-logo.png',
  '/assets/images/icon-192.png',
  '/assets/js/core/theme.js',
  '/assets/js/core/icons.js',
  '/assets/js/core/motion.js',
  '/assets/js/core/canvas.js',
  '/assets/js/core/bench-kit.js',
  '/assets/js/core/storage.js',
  '/assets/js/core/cloud-sync.js',
  '/assets/js/core/offline-pc.js',
  '/assets/js/core/shell.js',
  '/assets/js/core/report-export.js',
  '/assets/js/data/platform-stats.js',
  '/assets/js/data/curriculum.js',
  '/assets/js/data/experiments.js',
  '/assets/js/data/catalog-loader.js',
  '/assets/data/labs-index.json',
  '/assets/js/pages/home.js',
  '/assets/js/pages/labs.js',
  '/assets/js/pages/lab.js'
];

async function normalizeResponse(resp) {
  if (!resp || !resp.redirected) return resp;
  const buf = await resp.arrayBuffer();
  return new Response(buf, {
    status: resp.status,
    statusText: resp.statusText,
    headers: new Headers(resp.headers)
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        CORE_PRECACHE.map(async (url) => {
          try {
            const resp = await fetch(url, { cache: 'reload' });
            if (resp && resp.ok) {
              await cache.put(url, await normalizeResponse(resp));
            }
          } catch (e) {}
        })
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js') return;

  // Never fabricate HTTP 200 success for offline API writes
  if (req.method !== 'GET') {
    if (url.pathname.startsWith('/api/')) {
      event.respondWith(
        fetch(req).catch(() =>
          new Response(JSON.stringify({ ok: false, offline: true, error: 'Offline: changes saved locally on device.' }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' }
          })
        )
      );
    }
    return;
  }

  // Dynamic API reads: network only (no cross-user cache leakage)
  if (url.pathname.startsWith('/api/')) return;

  const isHtmlNav = req.mode === 'navigate' || url.pathname === '/' || url.pathname.endsWith('.html');
  const isStaleWhileRevalidate =
    url.pathname.startsWith('/assets/js/') ||
    url.pathname.startsWith('/assets/css/') ||
    url.pathname.startsWith('/assets/data/');

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      if (isHtmlNav) {
        try {
          const networkResp = await fetch(req);
          if (networkResp && networkResp.ok) {
            cache.put(req, await normalizeResponse(networkResp.clone()));
            return networkResp.redirected ? normalizeResponse(networkResp) : networkResp;
          }
        } catch (err) {}
        const cached = await cache.match(req, { ignoreSearch: true });
        if (cached) return normalizeResponse(cached);
        const offlineDoc = await cache.match('/404.html');
        if (offlineDoc) return normalizeResponse(offlineDoc);
        return new Response('Offline: page not cached.', { status: 503, statusText: 'Service Unavailable' });
      }

      if (isStaleWhileRevalidate) {
        const cached = await cache.match(req);
        const netPromise = fetch(req)
          .then(async (r) => {
            if (r && r.ok) await cache.put(req, await normalizeResponse(r.clone()));
            return r;
          })
          .catch(() => null);
        if (cached) {
          event.waitUntil(netPromise);
          return normalizeResponse(cached);
        }
        const net = await netPromise;
        if (net) return net;
        return new Response('Resource unavailable offline.', { status: 503 });
      }

      const cached = await cache.match(req);
      if (cached) return normalizeResponse(cached);
      const net = await fetch(req);
      if (net && net.ok) await cache.put(req, await normalizeResponse(net.clone()));
      return net;
    })
  );
});
