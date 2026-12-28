/**
 * ZCOER Virtual Labs — Opt-In Offline Pack Manager, IndexedDB & Local Backup Engine
 * Registers the Service Worker without silent 48 MB background downloads.
 * Full lab-pack caching is triggered explicitly via downloadFullPack() and respects Save-Data.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  const CACHE_NAME = 'zcoer-vlabs-pc-v74';
  const PACK_KEY = 'zcoer_pc_pack_version';
  const IDB_NAME = 'zcoer_vlabs_pc_db';
  const IDB_STORE = 'lab_packs';
  let abortController = null;

  function openIdb() {
    return new Promise((resolve) => {
      if (!global.indexedDB) return resolve(null);
      const req = global.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) req.result.createObjectStore(IDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
  }

  async function savePackMeta(meta) {
    try {
      localStorage.setItem(PACK_KEY, CACHE_NAME);
      localStorage.setItem('zcoer_pc_pack_meta', JSON.stringify(meta));
      const db = await openIdb();
      if (db) {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(meta, 'complete_manifest');
      }
    } catch (e) {}
  }

  async function registerServiceWorkerOnly() {
    if (global.location.protocol === 'file:') return;
    if ('serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
        if (reg && reg.update) reg.update().catch(() => {});
      } catch (e) {}
    }
  }

  async function downloadFullPack(onProgress) {
    if (global.location.protocol === 'file:') return { ok: false, reason: 'file-protocol' };
    if (navigator.connection && navigator.connection.saveData) {
      return { ok: false, reason: 'save-data-enabled' };
    }
    abortController = new AbortController();
    const signal = abortController.signal;

    try {
      const isStatic = ZCOER.isStaticHosting && ZCOER.isStaticHosting();
      let resp = await fetch(isStatic ? '/offline-manifest.json' : '/api/offline/manifest', { signal });
      if (!resp.ok && !isStatic) resp = await fetch('/offline-manifest.json', { signal });
      if (!resp.ok) return { ok: false, reason: 'manifest-unavailable' };

      const manifest = await resp.json();
      const rawUrls = manifest.files || [];
      // Deduplicate canonical URLs so we don't fetch duplicate HTML copies
      const urls = Array.from(new Set(rawUrls.filter((u) => !u.includes('/index.html/zeal'))));
      const cache = global.caches ? await caches.open(CACHE_NAME) : null;
      if (!cache) return { ok: false, reason: 'cache-api-unavailable' };

      let done = 0;
      for (let i = 0; i < urls.length; i += 8) {
        if (signal.aborted) return { ok: false, reason: 'cancelled', done, total: urls.length };
        const slice = urls.slice(i, i + 8);
        await Promise.all(
          slice.map(async (u) => {
            if (signal.aborted) return;
            try {
              const existing = await cache.match(u);
              if (existing && !existing.redirected) { done++; return; }
              const r = await fetch(u, { cache: 'reload', signal });
              if (r.ok) {
                const toCache = r.redirected
                  ? new Response(await r.arrayBuffer(), { status: r.status, statusText: r.statusText, headers: new Headers(r.headers) })
                  : r.clone();
                await cache.put(u, toCache);
                done++;
              }
            } catch (e) {}
          })
        );
        if (onProgress) onProgress({ done, total: urls.length, totalMB: manifest.totalMB });
      }

      const meta = {
        version: CACHE_NAME,
        cachedAt: new Date().toISOString(),
        fileCount: done,
        expectedCount: urls.length,
        totalMB: manifest.totalMB
      };
      await savePackMeta(meta);
      return { ok: true, ...meta };
    } catch (e) {
      return { ok: false, reason: e.name === 'AbortError' ? 'cancelled' : 'error' };
    } finally {
      abortController = null;
    }
  }

  function cancelFullPackDownload() {
    if (abortController) abortController.abort();
  }

  function exportAllPcBackup() {
    const bundle = {
      exportedAt: new Date().toISOString(),
      app: 'ZCOER Virtual Labs PC Backup',
      browserStorage: ZCOER.storage ? ZCOER.storage.getState() : {}
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ZCOER-Virtual-Labs-Backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function restorePcBackup(file, onDone) {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (parsed.browserStorage) {
          if (ZCOER.storage && ZCOER.storage.importState) ZCOER.storage.importState(parsed.browserStorage);
          else localStorage.setItem('zcoer_vl_student_state_v1', JSON.stringify(parsed.browserStorage));
          const isStatic = ZCOER.isStaticHosting && ZCOER.isStaticHosting();
          if (!isStatic && global.location.protocol !== 'file:') {
            const obsMap = parsed.browserStorage.observations || {};
            const flatObs = [];
            Object.entries(obsMap).forEach(([expId, rows]) => {
              (rows || []).forEach((r) => flatObs.push({ exp_id: expId, payload: r }));
            });
            if (flatObs.length) {
              await fetch('/api/pc/restore', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ observations: flatObs })
              });
            }
          }
        }
        if (onDone) onDone(true, 'PC backup restored! Reloading...');
        setTimeout(() => global.location.reload(), 700);
      } catch (e) {
        if (onDone) onDone(false, 'Invalid backup file.');
      }
    };
    reader.readAsText(file);
  }

  ZCOER.offlinePc = {
    init: function () {
      if (typeof global.requestIdleCallback === 'function') global.requestIdleCallback(registerServiceWorkerOnly, { timeout: 1500 });
      else setTimeout(registerServiceWorkerOnly, 350);
    },
    downloadFullPack,
    cancelDownload: cancelFullPackDownload,
    exportBackup: exportAllPcBackup,
    restoreBackup: restorePcBackup
  };
})(window);
