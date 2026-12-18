/**
 * ZCOER Virtual Labs — Smart LocalStorage + Redis Cache & Multi-Instance Workspace Store
 * Enables instant 0ms VS Code workspace boot, LRU compile-result caching, Redis sync, and lazy catalog loading.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  const LEGACY_DRAFTS_KEY = 'zcoer_compiler_v2';
  const LEGACY_VFS_KEY = 'zcoer_compiler_vfs_v1';
  const WS_INDEX_KEY = 'zcoer_ide_ws_index_v1';
  const WS_DATA_PREFIX = 'zcoer_ide_ws_data_';
  const EXEC_CACHE_KEY = 'zcoer_cmp_exec_cache_v2';
  const EXEC_CACHE_LEGACY = 'zcoer_cmp_exec_cache_v1';
  const EXEC_TTL_MS = 60 * 60 * 1000;
  const EXEC_MAX_ENTRIES = 40;
  try { global.localStorage.removeItem(EXEC_CACHE_LEGACY); } catch {}

  function isPoisonedExec(res) {
    if (!res || typeof res !== 'object') return true;
    const err = String(res.stderr || '');
    const eng = String(res.engine || '');
    return /OCI runtime error|crun:\s*clone:|Resource temporarily unavailable/i.test(err) || /wandbox/i.test(eng) || res.aborted;
  }

  const syncTimers = new Map();
  const scriptPromises = new Map();

  function hasBackend() {
    const isStatic = ZCOER.isStaticHosting && ZCOER.isStaticHosting();
    return !isStatic && global.location && global.location.protocol !== 'file:' && (!global.navigator || global.navigator.onLine !== false);
  }

  function readJson(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  }

  function writeJson(key, val) {
    try {
      global.localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch { return false; }
  }

  function hashKey(langId, code, stdin) {
    const str = `${langId}\0${String(code || '')}\0${String(stdin || '')}`;
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 ^= (c + i);
      h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
    }
    return `${langId}_${h1.toString(16)}_${h2.toString(16)}_${str.length}`;
  }

  function normalizeWsId(raw) {
    return String(raw || 'default').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 48) || 'default';
  }

  function normalizeVfs(raw) {
    const p = raw && typeof raw === 'object' ? raw : {};
    return {
      dirs: p.dirs && typeof p.dirs === 'object' ? Object.assign({ '~': true }, p.dirs) : { '~': true },
      files: p.files && typeof p.files === 'object' ? p.files : {},
      bins: p.bins && typeof p.bins === 'object' ? p.bins : {},
      collapsed: p.collapsed && typeof p.collapsed === 'object' ? p.collapsed : {},
      hiddenBuiltins: p.hiddenBuiltins && typeof p.hiddenBuiltins === 'object' ? p.hiddenBuiltins : {}
    };
  }

  function ensureWorkspaceIndex() {
    let idx = readJson(WS_INDEX_KEY, null);
    if (!idx || typeof idx !== 'object' || !idx.items || !idx.items.default) {
      const legacyDrafts = readJson(LEGACY_DRAFTS_KEY, {});
      const legacyVfs = normalizeVfs(readJson(LEGACY_VFS_KEY, null));
      const now = Date.now();
      idx = {
        activeId: 'default',
        order: ['default'],
        items: {
          default: { id: 'default', name: 'practical-workspace', updatedAt: now }
        }
      };
      writeJson(WS_INDEX_KEY, idx);
      if (!readJson(`${WS_DATA_PREFIX}default`, null)) {
        writeJson(`${WS_DATA_PREFIX}default`, {
          id: 'default',
          name: 'practical-workspace',
          activeLang: 'c',
          activeVfsPath: null,
          openTabKeys: [],
          drafts: legacyDrafts,
          vfs: legacyVfs,
          settings: { tabSize: 2, wordWrap: false },
          updatedAt: now
        });
      }
    }
    return idx;
  }

  ZCOER.cacheStore = {
    getExec(langId, code, stdin) {
      const store = readJson(EXEC_CACHE_KEY, {});
      const k = hashKey(langId, code, stdin);
      const entry = store[k];
      if (!entry) return null;
      if (Date.now() - entry.ts > EXEC_TTL_MS || isPoisonedExec(entry.res)) {
        delete store[k];
        writeJson(EXEC_CACHE_KEY, store);
        return null;
      }
      entry.lastUsed = Date.now();
      writeJson(EXEC_CACHE_KEY, store);
      return Object.assign({}, entry.res, {
        cached: true,
        cacheSource: 'LocalStorage',
        elapsedMs: 1
      });
    },

    setExec(langId, code, stdin, res) {
      if (!res || typeof res !== 'object' || isPoisonedExec(res)) return;
      const store = readJson(EXEC_CACHE_KEY, {});
      const k = hashKey(langId, code, stdin);
      store[k] = {
        ts: Date.now(),
        lastUsed: Date.now(),
        res: {
          engine: res.engine,
          exitCode: res.exitCode,
          elapsedMs: res.elapsedMs,
          stdout: res.stdout || '',
          stderr: res.stderr || ''
        }
      };
      const keys = Object.keys(store);
      if (keys.length > EXEC_MAX_ENTRIES) {
        keys.sort((a, b) => (store[a].lastUsed || 0) - (store[b].lastUsed || 0));
        for (let i = 0; i < keys.length - EXEC_MAX_ENTRIES; i++) {
          delete store[keys[i]];
        }
      }
      writeJson(EXEC_CACHE_KEY, store);
    },

    clearExec() {
      try { global.localStorage.removeItem(EXEC_CACHE_KEY); } catch {}
    },

    getExecCount() {
      return Object.keys(readJson(EXEC_CACHE_KEY, {})).length;
    },

    async executeViaRedis(langId, code, stdin, force = false, userSignal = null) {
      if (!hasBackend()) return null;
      const timeoutSig = typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(12000) : null;
      const sig = userSignal && timeoutSig && typeof AbortSignal.any === 'function'
        ? AbortSignal.any([userSignal, timeoutSig])
        : (userSignal || timeoutSig || undefined);
      try {
        const res = await fetch('/api/ide/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ langId, code, stdin, force }),
          signal: sig
        });
        if (!res.ok) return null;
        return await res.json();
      } catch (err) {
        if (userSignal && userSignal.aborted) throw err;
        return null;
      }
    },

    listWorkspaces() {
      const idx = ensureWorkspaceIndex();
      return idx.order
        .filter((id) => idx.items[id])
        .map((id) => idx.items[id]);
    },

    getActiveWorkspaceId() {
      const idx = ensureWorkspaceIndex();
      return idx.activeId || 'default';
    },

    setActiveWorkspaceId(wsId) {
      const id = normalizeWsId(wsId);
      const idx = ensureWorkspaceIndex();
      if (idx.items[id]) {
        idx.activeId = id;
        writeJson(WS_INDEX_KEY, idx);
      }
      return idx.activeId;
    },

    loadWorkspace(wsId) {
      const idx = ensureWorkspaceIndex();
      const id = normalizeWsId(wsId || idx.activeId || 'default');
      if (!idx.items[id]) {
        idx.items[id] = { id, name: id === 'default' ? 'practical-workspace' : id, updatedAt: Date.now() };
        if (!idx.order.includes(id)) idx.order.push(id);
        writeJson(WS_INDEX_KEY, idx);
      }
      const raw = readJson(`${WS_DATA_PREFIX}${id}`, null);
      if (raw && typeof raw === 'object') {
        raw.vfs = normalizeVfs(raw.vfs);
        raw.drafts = raw.drafts && typeof raw.drafts === 'object' ? raw.drafts : {};
        raw.openTabKeys = Array.isArray(raw.openTabKeys) ? raw.openTabKeys : [];
        raw.settings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
        return raw;
      }
      const fresh = {
        id,
        name: idx.items[id].name,
        activeLang: 'c',
        activeVfsPath: null,
        openTabKeys: [],
        drafts: id === 'default' ? readJson(LEGACY_DRAFTS_KEY, {}) : {},
        vfs: id === 'default' ? normalizeVfs(readJson(LEGACY_VFS_KEY, null)) : normalizeVfs(null),
        settings: { tabSize: 2, wordWrap: false },
        updatedAt: Date.now()
      };
      writeJson(`${WS_DATA_PREFIX}${id}`, fresh);
      return fresh;
    },

    saveWorkspace(wsId, payload) {
      const id = normalizeWsId(wsId);
      const idx = ensureWorkspaceIndex();
      const now = Date.now();
      const cleanPayload = Object.assign({}, payload, { id, updatedAt: now });
      if (!idx.items[id]) {
        idx.items[id] = { id, name: cleanPayload.name || id, updatedAt: now };
        if (!idx.order.includes(id)) idx.order.push(id);
      } else {
        idx.items[id].updatedAt = now;
        if (cleanPayload.name) idx.items[id].name = cleanPayload.name;
      }
      writeJson(WS_INDEX_KEY, idx);
      writeJson(`${WS_DATA_PREFIX}${id}`, cleanPayload);
      if (id === 'default') {
        writeJson(LEGACY_DRAFTS_KEY, cleanPayload.drafts || {});
        writeJson(LEGACY_VFS_KEY, cleanPayload.vfs || normalizeVfs(null));
      }

      if (hasBackend()) {
        clearTimeout(syncTimers.get(id));
        syncTimers.set(id, setTimeout(() => {
          fetch(`/api/ide/workspace/${encodeURIComponent(id)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(cleanPayload)
          }).catch(() => {});
        }, 900));
      }
      return cleanPayload;
    },

    createWorkspace(name) {
      const cleanName = String(name || '').trim() || `workspace-${Date.now().toString(36)}`;
      const baseSlug = normalizeWsId(cleanName.toLowerCase().replace(/\s+/g, '-'));
      const idx = ensureWorkspaceIndex();
      let id = baseSlug;
      let n = 2;
      while (idx.items[id]) id = `${baseSlug.slice(0, 40)}-${n++}`;
      const now = Date.now();
      idx.items[id] = { id, name: cleanName, updatedAt: now };
      idx.order.push(id);
      idx.activeId = id;
      writeJson(WS_INDEX_KEY, idx);
      const data = {
        id,
        name: cleanName,
        activeLang: 'c',
        activeVfsPath: null,
        openTabKeys: [],
        drafts: {},
        vfs: normalizeVfs(null),
        settings: { tabSize: 2, wordWrap: false },
        updatedAt: now
      };
      this.saveWorkspace(id, data);
      return data;
    },

    renameWorkspace(wsId, nextName) {
      const id = normalizeWsId(wsId);
      const cleanName = String(nextName || '').trim();
      if (!cleanName) return false;
      const idx = ensureWorkspaceIndex();
      if (!idx.items[id]) return false;
      idx.items[id].name = cleanName;
      idx.items[id].updatedAt = Date.now();
      writeJson(WS_INDEX_KEY, idx);
      const data = this.loadWorkspace(id);
      data.name = cleanName;
      this.saveWorkspace(id, data);
      return true;
    },

    deleteWorkspace(wsId) {
      const id = normalizeWsId(wsId);
      if (id === 'default') return false;
      const idx = ensureWorkspaceIndex();
      delete idx.items[id];
      idx.order = idx.order.filter((x) => x !== id);
      if (idx.activeId === id) idx.activeId = 'default';
      writeJson(WS_INDEX_KEY, idx);
      try { global.localStorage.removeItem(`${WS_DATA_PREFIX}${id}`); } catch {}
      if (hasBackend()) {
        fetch(`/api/ide/workspace/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
      }
      return true;
    },

    async syncWorkspaceFromRedis(wsId, onNewerRemote) {
      if (!hasBackend()) return null;
      const id = normalizeWsId(wsId);
      const local = this.loadWorkspace(id);
      try {
        const res = await fetch(`/api/ide/workspace/${encodeURIComponent(id)}`);
        if (!res.ok) return null;
        const body = await res.json();
        if (body && body.workspace && Number(body.workspace.updatedAt || 0) > Number(local.updatedAt || 0)) {
          body.workspace.vfs = normalizeVfs(body.workspace.vfs);
          writeJson(`${WS_DATA_PREFIX}${id}`, body.workspace);
          if (typeof onNewerRemote === 'function') onNewerRemote(body.workspace);
          return { synced: 'remote-newer', source: res.headers.get('X-Cache') || 'Redis' };
        }
        return { synced: 'local-current', source: res.headers.get('X-Cache') || 'LocalStorage' };
      } catch {
        return null;
      }
    },

    ensureScriptsLoaded(urls) {
      return Promise.all((urls || []).map((url) => {
        if (scriptPromises.has(url)) return scriptPromises.get(url);
        const p = new Promise((resolve) => {
          const s = document.createElement('script');
          s.src = url;
          s.async = true;
          s.onload = () => resolve(true);
          s.onerror = () => resolve(false);
          document.head.appendChild(s);
        });
        scriptPromises.set(url, p);
        return p;
      }));
    }
  };
})(window);
