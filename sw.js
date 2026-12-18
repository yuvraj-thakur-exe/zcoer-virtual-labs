/**
 * ZCOER Virtual Labs — Automatic PC-First Service Worker (Offline Ready)
 */
const CACHE_NAME = 'zcoer-vlabs-pc-v63';
const CORE_PRECACHE = [
  '/',
  '/ide',
  '/compiler',
  '/compiler.html',
  '/assets/vendor/sqljs/sql-wasm.js',
  '/assets/vendor/sqljs/sql-wasm.wasm',
  '/index.html',
  '/labs',
  '/labs.html',
  '/lab',
  '/lab.html',
  '/simulation.html',
  '/sim-fullscreen',
  '/sim-fullscreen.html',
  '/aim.html',
  '/theory.html',
  '/procedure.html',
  '/report.html',
  '/references.html',
  '/compiler',
  '/compiler.html',
  '/ide',
  '/ide.html',
  '/zeal',
  '/zeal.html',
  '/repos',
  '/mirrors',
  '/index.html/zeal',
  '/404.html',
  '/favicon.ico',
  '/manifest.webmanifest',
  '/offline-manifest.json',
  '/offline-mirror/manifest.json',
  '/offline-mirror/iitb/index.html',
  '/offline-mirror/iitb/beta_labs.html',
  '/offline-mirror/iitb/discipline.html',
  '/offline-mirror/iitb/excel_to_json.json',
  '/offline-mirror/iitb/excel_to_json_beta.json',
  '/offline-mirror/iitb/assets/js/main_ts/discipline.js',
  '/offline-mirror/iitb/assets/js/main_ts/beta_discipline.js',
  '/lab-descriptor.json',
  '/assets/css/app.css',
  '/assets/css/workbench.css',
  '/assets/css/compiler.css',
  '/assets/images/zes-logo.png',
  '/assets/images/vlabs-logo.png',
  '/assets/images/iitb/iitb-logo.png',
  '/assets/images/iitb/vlabs-logo2.png',
  '/assets/images/iitb/home-img.jpeg',
  '/assets/images/iitb/nodal-map.png',
  '/assets/images/icon-192.png',
  '/assets/images/icon-512.png',
  '/assets/vendor/jquery.min.js',
  '/assets/vendor/plotly.min.js',
  '/assets/vendor/bootstrap5.min.css',
  '/assets/vendor/bootstrap3.min.css',
  '/assets/vendor/bootstrap3.min.js',
  '/assets/vendor/katex.min.css',
  '/assets/vendor/fontawesome.min.css',
  '/assets/vendor/driver.min.css',
  '/assets/vendor/driver.min.js',
  '/assets/vendor/codemirror/codemirror.min.css',
  '/assets/vendor/codemirror/material-darker.min.css',
  '/assets/vendor/codemirror/show-hint.min.css',
  '/assets/vendor/codemirror/codemirror.min.js',
  '/assets/vendor/codemirror/clike.min.js',
  '/assets/vendor/codemirror/python.min.js',
  '/assets/vendor/codemirror/javascript.min.js',
  '/assets/vendor/codemirror/sql.min.js',
  '/assets/vendor/codemirror/xml.min.js',
  '/assets/vendor/codemirror/css.min.js',
  '/assets/vendor/codemirror/htmlmixed.min.js',
  '/assets/vendor/codemirror/active-line.min.js',
  '/assets/vendor/codemirror/matchbrackets.min.js',
  '/assets/vendor/codemirror/closebrackets.min.js',
  '/assets/vendor/codemirror/comment.min.js',
  '/assets/vendor/codemirror/show-hint.min.js',
  '/assets/vendor/codemirror/searchcursor.min.js',
  '/assets/vendor/codemirror/foldgutter.min.css',
  '/assets/vendor/codemirror/foldcode.min.js',
  '/assets/vendor/codemirror/foldgutter.min.js',
  '/assets/vendor/codemirror/brace-fold.min.js',
  '/assets/vendor/codemirror/indent-fold.min.js',
  '/assets/vendor/codemirror/comment-fold.min.js',
  '/assets/js/core/theme.js',
  '/assets/js/core/icons.js',
  '/assets/js/core/motion.js',
  '/assets/js/core/canvas.js',
  '/assets/js/core/bench-kit.js',
  '/assets/js/core/auth.js',
  '/assets/js/core/storage.js',
  '/assets/js/core/cache-store.js',
  '/assets/js/core/cloud-sync.js',
  '/assets/js/core/offline-pc.js',
  '/assets/js/core/shell.js',
  '/assets/js/core/report-export.js',
  '/assets/js/data/curriculum.js',
  '/assets/js/data/experiments.js',
  '/assets/js/data/vlab-catalog.js',
  '/assets/js/data/vlab-lab-details.js',
  '/assets/js/data/snippets.js',
  '/assets/js/data/languages.js',
  '/assets/js/pages/home.js',
  '/assets/js/pages/labs.js',
  '/assets/js/pages/lab.js',
  '/assets/js/pages/compiler.js',
  '/assets/js/pages/zeal.js',
  '/assets/js/simulations/sim-sorting.js',
  '/assets/js/simulations/sim-bst-graph.js',
  '/assets/js/simulations/sim-logic-gates.js',
  '/assets/js/simulations/sim-diode-opamp.js',
  '/assets/js/simulations/sim-ohms-rc.js',
  '/assets/js/simulations/sim-dc-motor.js',
  '/assets/js/simulations/sim-cantilever.js',
  '/assets/js/simulations/sim-ml-regression.js',
  '/assets/js/simulations/sim-robot-arm.js',
  '/assets/js/simulations/sim-pumps-fluid.js',
  '/assets/js/simulations/sim-optics-wave.js',
  '/assets/js/simulations/sim-linear-algebra.js',
  '/assets/js/simulations/sim-kinetics-thermo.js',
  '/assets/js/simulations/sim-signal-dsp.js',
  '/assets/js/simulations/sim-crypto-arch.js',
  '/assets/js/simulations/sim-biotech-kinetics.js',
  '/assets/js/simulations/sim-kirchhoff-circuits.js'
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
          } catch (e) { }
        })
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js') return;

  if (url.pathname.startsWith('/api/sim-telemetry')) {
    event.respondWith(
      fetch(req).catch(() => new Response(JSON.stringify({ ok: true, local: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      }))
    );
    return;
  }

  // Handle non-auth API writes gracefully offline while letting /api/auth/* fail over to local offline vault
  if (req.method !== 'GET') {
    if (url.pathname.startsWith('/api/')) {
      const isAuth = url.pathname.startsWith('/api/auth/');
      event.respondWith(
        fetch(req).catch(() =>
          new Response(JSON.stringify({ ok: !isAuth, offline: true }), {
            status: isAuth ? 503 : 200,
            headers: { 'Content-Type': 'application/json' }
          })
        )
      );
    }
    return;
  }

  if (url.pathname.startsWith('/api/') && !url.pathname.startsWith('/api/labs') && !url.pathname.startsWith('/api/repos')) {
    return;
  }

  const isFreshCore =
    req.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname.endsWith('.html') ||
    url.pathname.startsWith('/assets/css/') ||
    url.pathname.startsWith('/assets/js/core/') ||
    url.pathname.startsWith('/assets/js/pages/') ||
    url.pathname.startsWith('/assets/js/simulations/');

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      if (isFreshCore) {
        try {
          const networkResp = await fetch(req);
          if (networkResp && networkResp.ok) {
            const clean = await normalizeResponse(networkResp.clone());
            cache.put(req, clean);
            return networkResp.redirected && req.mode === 'navigate'
              ? normalizeResponse(networkResp)
              : networkResp;
          }
        } catch (err) { /* Fall through cleanly to offline cache below */ }
        const cached = await cache.match(req, { ignoreSearch: url.pathname.endsWith('.html') || !url.pathname.includes('.') });
        if (cached) return normalizeResponse(cached);
        if (req.mode === 'navigate') {
          const fallback = await cache.match('/');
          if (fallback) return normalizeResponse(fallback);
        }
        return new Response('Offline cache missing for requested document.', { status: 503, statusText: 'Service Unavailable' });
      }

      const cached = await cache.match(req, { ignoreSearch: url.pathname.endsWith('.html') || !url.pathname.includes('.') });
      if (cached) return normalizeResponse(cached);
      try {
        const networkResp = await fetch(req);
        if (networkResp && networkResp.ok) {
          const clean = await normalizeResponse(networkResp.clone());
          cache.put(req, clean);
          return networkResp.redirected && req.mode === 'navigate'
            ? normalizeResponse(networkResp)
            : networkResp;
        }
        return networkResp;
      } catch (err) {
        if (req.mode === 'navigate') {
          const fallback = await cache.match('/');
          if (fallback) return normalizeResponse(fallback);
        }
        throw err;
      }
    })
  );
});
