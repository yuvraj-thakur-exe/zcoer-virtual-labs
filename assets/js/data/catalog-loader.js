/**
 * ZCOER Virtual Labs — Local-First IndexedDB Catalog & Experiment Metadata Loader
 * Eliminates blocking 1.8 MB JS payloads by loading compact labs-index.json into IndexedDB once
 * and hydrating full suite details (/assets/data/experiments/<id>.json) on demand.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  const ASSET_ROOT = (global.location && global.location.protocol !== 'file:') ? '/' : '';
  const DB_NAME = 'zcoer_vlabs_catalog_v3';
  const STORE_NAME = 'kv';
  const INDEX_CACHE_KEY = 'labs-index-v3';

  let inflightCatalog = null;
  const memSuites = new Map();
  let cachedUnified = null;

  function openIdb() {
    return new Promise((resolve) => {
      if (!global.indexedDB) { resolve(null); return; }
      try {
        const req = global.indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async function idbGet(key) {
    const db = await openIdb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async function idbSet(key, val) {
    const db = await openIdb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(val, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  function hydrateIndexPayload(raw) {
    if (!raw || raw.v !== 3 || !Array.isArray(raw.items)) return null;
    const KIND_NAMES = ['interactive', 'institute', 'consortium'];
    const KIND_BADGES = ['Interactive Lab', 'Institute Sim', 'Virtual Lab'];
    const cats = raw.categories || [];
    const sims = raw.sims || [''];
    const groupIds = raw.groupIds || [];
    const discMeta = {};
    const discOrder = [];
    (raw.disciplines || []).forEach((d) => {
      discMeta[d.id] = d;
      discOrder.push(d.id);
    });
    const branches = raw.branches || [];
    const branchMeta = Object.fromEntries(branches.map((b) => [b.id, b]));
    const rawGroups = raw.groups || {};
    const groupsMap = {};
    const groups = [];

    groupIds.forEach((gid) => {
      const g = rawGroups[gid];
      if (!g) return;
      const d = discMeta[g.d] || { id: g.d, short: g.d.toUpperCase(), name: g.d, icon: 'layers', url: '' };
      const grp = {
        id: gid,
        name: g.n,
        labUrl: g.u || '',
        pic: g.p,
        defaultSim: sims[g.s] || '',
        discId: d.id,
        discName: d.name,
        discShort: d.short,
        discIcon: d.icon,
        discUrl: d.url || '',
        category: cats[g.c] || 'General',
        branches: Array.isArray(g.b) ? g.b : ['fe'],
        labs: []
      };
      groupsMap[gid] = grp;
      groups.push(grp);
    });

    const items = raw.items.map((row) => {
      // Grouped consortium item tuple length === 5
      if (row.length === 5) {
        const [name, gIdx, relUrl, sIdx, localRepo] = row;
        const gid = groupIds[gIdx];
        const grp = groupsMap[gid];
        const base = (grp.labUrl || '').replace(/\/+$/, '');
        const officialUrl = relUrl.startsWith('^') ? `${base}${relUrl.slice(1)}` : (relUrl || grp.labUrl);
        const simId = sims[sIdx] || grp.defaultSim || null;
        const seq = grp.labs.length + 1;
        const id = `${gid}__${seq}`;
        const href = localRepo
          ? `${ASSET_ROOT}lab.html?repo=${encodeURIComponent(localRepo)}`
          : `${ASSET_ROOT}lab.html?exp=${encodeURIComponent(simId || 'sorting-algo')}&refTitle=${encodeURIComponent(name)}&refLab=${encodeURIComponent(grp.name)}&refLabId=${encodeURIComponent(gid)}&refPic=${encodeURIComponent(grp.pic)}&refDisc=${encodeURIComponent(grp.discName)}&refUrl=${encodeURIComponent(officialUrl)}`;
        const entry = {
          id,
          expId: localRepo || '',
          name,
          groupId: gid,
          groupName: grp.name,
          groupUrl: grp.labUrl,
          desc: '',
          discId: grp.discId,
          discName: grp.discName,
          discShort: grp.discShort,
          discIcon: grp.discIcon,
          category: grp.category,
          branches: grp.branches,
          pic: grp.pic,
          kind: 'consortium',
          badge: localRepo ? 'Institute Sim' : 'Consortium Lab',
          href,
          officialUrl,
          simId,
          localRepo: localRepo || null
        };
        grp.labs.push(entry);
        return entry;
      }

      // Standalone (interactive or institute) tuple length === 12
      const [id, name, groupName, desc, discId, cIdx, labBranches, pic, kindCode, sIdx, localRepo, officialUrl] = row;
      const d = discMeta[discId] || { id: discId, short: discId.toUpperCase(), name: discId, icon: 'layers' };
      const kind = KIND_NAMES[kindCode] || 'consortium';
      const simId = sims[sIdx] || null;
      const href = kind === 'interactive'
        ? `${ASSET_ROOT}lab.html?exp=${encodeURIComponent(id.replace(/^native:/, ''))}`
        : `${ASSET_ROOT}lab.html?repo=${encodeURIComponent(localRepo)}`;
      return {
        id,
        expId: kind === 'interactive' ? id.replace(/^native:/, '') : localRepo,
        name,
        groupId: `${kind}:${id}`,
        groupName,
        groupUrl: '',
        desc: desc || '',
        discId: d.id,
        discName: d.name,
        discShort: d.short,
        discIcon: d.icon,
        category: cats[cIdx] || 'Engineering Labs',
        branches: labBranches,
        pic,
        kind,
        badge: KIND_BADGES[kindCode] || 'Interactive Lab',
        href,
        officialUrl: officialUrl || '',
        simId,
        localRepo: localRepo || null
      };
    });

    const stats = Object.assign({}, raw.stats, { totalLabs: items.length });
    ZCOER.branches = branches;
    ZCOER.branchMeta = branchMeta;
    ZCOER.vlabStats = {
      disciplineCount: stats.disciplineCount,
      labCount: stats.suiteCount,
      experimentCount: stats.consortiumCount
    };

    const result = {
      branches,
      branchMeta,
      discMeta,
      discOrder,
      items,
      groups,
      groupsMap,
      stats,
      countByBranch(branchId) {
        let total = 0;
        let interactive = 0;
        let institute = 0;
        let consortium = 0;
        for (const it of items) {
          if (branchId !== 'all' && !it.branches.includes(branchId)) continue;
          total++;
          if (it.kind === 'interactive') interactive++;
          else if (it.kind === 'institute') institute++;
          else consortium++;
        }
        return { total, interactive, institute, consortium };
      }
    };
    ZCOER.getUnifiedLabs = () => result;
    return result;
  }

  ZCOER.ensureCatalog = async function () {
    if (cachedUnified) return cachedUnified;
    if (typeof ZCOER.getUnifiedLabs === 'function' && ZCOER.vlabCatalog) {
      cachedUnified = ZCOER.getUnifiedLabs();
      return cachedUnified;
    }
    if (inflightCatalog) return inflightCatalog;

    inflightCatalog = (async () => {
      const localRecord = await idbGet(INDEX_CACHE_KEY);
      if (localRecord && localRecord.payload && localRecord.payload.v === 3) {
        const hydrated = hydrateIndexPayload(localRecord.payload);
        if (hydrated) {
          cachedUnified = hydrated;
          const ageMs = Date.now() - (localRecord.savedAt || 0);
          if (ageMs > 12 * 3600 * 1000 && global.navigator && global.navigator.onLine !== false) {
            fetch(`${ASSET_ROOT}assets/data/labs-index.json`).then((r) => r.ok ? r.json() : null).then((fresh) => {
              if (fresh && fresh.v === 3) idbSet(INDEX_CACHE_KEY, { savedAt: Date.now(), payload: fresh });
            }).catch(() => {});
          }
          return hydrated;
        }
      }

      const resp = await fetch(`${ASSET_ROOT}assets/data/labs-index.json`);
      if (!resp.ok) throw new Error(`Catalog index HTTP ${resp.status}`);
      const json = await resp.json();
      const hydrated = hydrateIndexPayload(json);
      if (!hydrated) throw new Error('Invalid labs-index.json format');
      cachedUnified = hydrated;
      idbSet(INDEX_CACHE_KEY, { savedAt: Date.now(), payload: json });
      return hydrated;
    })();

    try {
      return await inflightCatalog;
    } finally {
      inflightCatalog = null;
    }
  };

  ZCOER.fetchSuiteDetails = async function (labId) {
    if (!labId) return null;
    if (ZCOER.vlabLabDetails && ZCOER.vlabLabDetails[labId]) return ZCOER.vlabLabDetails[labId];
    if (memSuites.has(labId)) return memSuites.get(labId);

    const idbKey = `suite:${labId}`;
    const stored = await idbGet(idbKey);
    if (stored) {
      memSuites.set(labId, stored);
      return stored;
    }

    const safeId = String(labId).replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeId) return null;
    try {
      const resp = await fetch(`${ASSET_ROOT}assets/data/experiments/${safeId}.json`);
      if (!resp.ok) return null;
      const data = await resp.json();
      memSuites.set(labId, data);
      idbSet(idbKey, data);
      return data;
    } catch {
      return null;
    }
  };
})(window);
