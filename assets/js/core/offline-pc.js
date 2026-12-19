/**
 * ZCOER Virtual Labs — Silent Automatic PC Cache, IndexedDB & Local Backup Engine
 * Automatically caches the complete lab suite + cloned simulations on the PC without UI buttons or prompts.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  const CACHE_NAME = 'zcoer-vlabs-pc-v69';
  const PACK_KEY = 'zcoer_pc_pack_version';
  const IDB_NAME = 'zcoer_vlabs_pc_db';
  const IDB_STORE = 'lab_packs';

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

  async function autoPreloadAllLabsToPC() {
    if (global.location.protocol === 'file:') return;
    if ('serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
        if (reg && reg.update) reg.update().catch(() => {});
      } catch (e) {}
    }

    // Keep /ide & /compiler snappy by letting sw.js precache only core IDE assets instead of 995 unrelated lab files
    const p = String((global.location && global.location.pathname) || '').toLowerCase();
    if (p === '/ide' || p === '/ide.html' || p === '/compiler' || p === '/compiler.html') return;

    // Already warmed up on this PC for current version -> skip redundant manifest work
    try {
      if (localStorage.getItem(PACK_KEY) === CACHE_NAME && global.caches) {
        const cache = await caches.open(CACHE_NAME);
        if ((await cache.keys()).length >= 25) return;
      }
    } catch (e) {}

    try {
      const isStatic = ZCOER.isStaticHosting && ZCOER.isStaticHosting();
      let resp = await fetch(isStatic ? '/offline-manifest.json' : '/api/offline/manifest');
      if (!resp.ok && !isStatic) resp = await fetch('/offline-manifest.json');
      if (!resp.ok) return;
      const manifest = await resp.json();
      const urls = manifest.files || [];
      const cache = global.caches ? await caches.open(CACHE_NAME) : null;
      if (!cache) return;

      let done = 0;
      for (let i = 0; i < urls.length; i += 16) {
        const slice = urls.slice(i, i + 16);
        await Promise.all(
          slice.map(async (u) => {
            try {
              const existing = await cache.match(u);
              if (existing && !existing.redirected) { done++; return; }
              const r = await fetch(u, { cache: 'reload' });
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
      }

      await savePackMeta({
        version: CACHE_NAME,
        cachedAt: new Date().toISOString(),
        fileCount: done,
        totalMB: manifest.totalMB
      });
    } catch (e) {}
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
      const start = () => { autoPreloadAllLabsToPC(); };
      if (typeof global.requestIdleCallback === 'function') global.requestIdleCallback(start, { timeout: 1500 });
      else setTimeout(start, 350);
    },
    exportBackup: exportAllPcBackup,
    restoreBackup: restorePcBackup
  };
})(window);
