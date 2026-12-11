/**
 * ZCOER Virtual Labs — College ZPRN & Password Authentication Bridge
 * Works seamlessly across PC SQLite Server (/api/auth/*) AND Static Firebase Hosting CDN (PC Vault)
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  const SESSION_KEY = 'zcoer_auth_session_v1';
  const OFFLINE_CRED_KEY = 'zcoer_offline_zprn_vault_v1';
  const OFFLINE_DEL_KEY = 'zcoer_offline_zprn_deleted_v1';

  const OFFLINE_STARTER = {
    ZPRN2024CS001: { fullName: 'Aarav Sharma', department: 'Computer Engineering', division: 'SE-A / B1', role: 'student', pass: 'Zcoer@2024' },
    ZPRN2024EC002: { fullName: 'Diya Deshmukh', department: 'E&TC Engineering', division: 'SE-A / B2', role: 'student', pass: 'Zcoer@2024' },
    ZPRN2024EE003: { fullName: 'Rohan Kulkarni', department: 'Electrical Engineering', division: 'TE-A / E1', role: 'student', pass: 'Zcoer@2024' },
    ZPRN2024ME004: { fullName: 'Sneha Patil', department: 'Mechanical Engineering', division: 'SE-B / M2', role: 'student', pass: 'Zcoer@2024' },
    'FAC-ZCOER-01': { fullName: 'Prof. Virtual Labs Coordinator', department: 'ZCOER Academic Cell', division: 'Faculty', role: 'faculty', pass: 'Zeal@Faculty1' }
  };

  ZCOER.isStaticHosting = function () {
    const loc = global.location || {};
    if (loc.protocol === 'file:') return true;
    const host = String(loc.hostname || '').toLowerCase();
    const port = String(loc.port || '');
    if (/\.(web\.app|firebaseapp\.com|github\.io)$/i.test(host)) return true;
    if ((host === 'localhost' || host === '127.0.0.1') && port === '5000') return true;
    return false;
  };

  function encodePass(p) {
    return btoa(unescape(encodeURIComponent(String(p || ''))));
  }

  function readSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function writeSession(sess) {
    try {
      if (!sess) localStorage.removeItem(SESSION_KEY);
      else localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
      global.dispatchEvent(new CustomEvent('zcoer-auth-change', { detail: { session: sess } }));
    } catch (e) {}
  }

  function readVault() {
    try { return JSON.parse(localStorage.getItem(OFFLINE_CRED_KEY) || '{}'); } catch (e) { return {}; }
  }

  function readDeleted() {
    try { return JSON.parse(localStorage.getItem(OFFLINE_DEL_KEY) || '{}'); } catch (e) { return {}; }
  }

  function saveOfflineVault(zprn, password, user) {
    try {
      const clean = String(zprn || '').trim().toUpperCase();
      const vault = readVault();
      vault[clean] = { user, passHash: encodePass(password) };
      localStorage.setItem(OFFLINE_CRED_KEY, JSON.stringify(vault));
      const del = readDeleted();
      if (del[clean]) { delete del[clean]; localStorage.setItem(OFFLINE_DEL_KEY, JSON.stringify(del)); }
    } catch (e) {}
  }

  function tryOfflineAuth(zprn, password) {
    const clean = String(zprn || '').trim().toUpperCase();
    const del = readDeleted();
    if (del[clean]) return null;
    const vault = readVault();
    const rec = vault[clean];
    if (rec && rec.passHash === encodePass(password)) {
      return { token: `offline-${clean}-${Date.now()}`, user: rec.user };
    }
    const st = OFFLINE_STARTER[clean];
    if (!rec && st && st.pass === password) {
      return {
        token: `offline-${clean}-${Date.now()}`,
        user: { zprn: clean, fullName: st.fullName, department: st.department, division: st.division, role: st.role }
      };
    }
    return null;
  }

  function listLocalRoster() {
    const map = {};
    const del = readDeleted();
    Object.entries(OFFLINE_STARTER).forEach(([z, s]) => {
      if (!del[z]) map[z] = { zprn: z, fullName: s.fullName, department: s.department, division: s.division, role: s.role };
    });
    Object.entries(readVault()).forEach(([z, rec]) => {
      if (!del[z] && rec && rec.user) map[z] = rec.user;
    });
    return Object.values(map).sort((a, b) => (a.role === b.role ? a.zprn.localeCompare(b.zprn) : a.role === 'faculty' ? -1 : 1));
  }

  function canCallApi() {
    return !ZCOER.isStaticHosting() && (!global.navigator || global.navigator.onLine !== false);
  }

  ZCOER.auth = {
    getSession: readSession,
    getUser: function () { const s = readSession(); return s ? s.user : null; },
    getToken: function () { const s = readSession(); return s ? s.token : null; },

    login: async function (zprn, password) {
      const cleanZprn = String(zprn || '').trim().toUpperCase();
      if (!cleanZprn || !password) return { ok: false, error: 'Enter your ZPRN No. and Password.' };

      if (canCallApi()) {
        try {
          const resp = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ zprn: cleanZprn, password })
          });
          if (resp.status === 401 || resp.status === 400) {
            const errData = await resp.json().catch(() => ({}));
            return { ok: false, error: errData.error || 'Invalid ZPRN Number or Password.' };
          }
          if (resp.ok) {
            const data = await resp.json();
            if (data.ok) {
              writeSession({ token: data.token, user: data.user });
              saveOfflineVault(cleanZprn, password, data.user);
              return { ok: true, user: data.user };
            }
          }
        } catch (e) {}
      }

      const offlineRes = tryOfflineAuth(cleanZprn, password);
      if (offlineRes) {
        writeSession(offlineRes);
        return { ok: true, user: offlineRes.user, offline: true };
      }
      return { ok: false, error: 'Invalid ZPRN Number or Password.' };
    },

    logout: async function () {
      const s = readSession();
      if (s && s.token && !String(s.token).startsWith('offline-') && canCallApi()) {
        try {
          await fetch('/api/auth/logout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.token}` }
          });
        } catch (e) {}
      }
      writeSession(null);
    },

    changePassword: async function (oldPassword, newPassword) {
      const s = readSession();
      if (!s) return { ok: false, error: 'Sign in with your ZPRN first.' };
      if (!newPassword || String(newPassword).length < 6) {
        return { ok: false, error: 'New password must be at least 6 characters.' };
      }
      if (canCallApi() && !String(s.token).startsWith('offline-')) {
        try {
          const resp = await fetch('/api/auth/change-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.token}` },
            body: JSON.stringify({ oldPassword, newPassword })
          });
          const data = await resp.json();
          if (resp.ok && data.ok) saveOfflineVault(s.user.zprn, newPassword, s.user);
          return data;
        } catch (e) {}
      }
      const verified = tryOfflineAuth(s.user.zprn, oldPassword);
      if (!verified) return { ok: false, error: 'Current password is incorrect.' };
      saveOfflineVault(s.user.zprn, newPassword, s.user);
      return { ok: true, message: 'Password updated locally on PC Vault.' };
    },

    listRoster: async function () {
      const s = readSession();
      if (!s) return { ok: false, accounts: [] };
      if (canCallApi() && !String(s.token).startsWith('offline-')) {
        try {
          const resp = await fetch('/api/auth/roster', { headers: { Authorization: `Bearer ${s.token}` } });
          if (resp.ok) return await resp.json();
        } catch (e) {}
      }
      return { ok: true, accounts: listLocalRoster() };
    },

    upsertStudentAccount: async function (payload) {
      const s = readSession();
      if (!s || s.user.role !== 'faculty') return { ok: false, error: 'Faculty session required.' };
      if (canCallApi() && !String(s.token).startsWith('offline-')) {
        try {
          const resp = await fetch('/api/auth/roster', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.token}` },
            body: JSON.stringify(payload)
          });
          const data = await resp.json();
          if (resp.ok && data.ok) saveOfflineVault(data.account.zprn, payload.password, data.account);
          return data;
        } catch (e) {}
      }
      const cleanZprn = String(payload.zprn || '').trim().toUpperCase();
      if (!cleanZprn || !payload.password) return { ok: false, error: 'ZPRN and password are required.' };
      const account = {
        zprn: cleanZprn,
        fullName: String(payload.fullName || cleanZprn).trim(),
        department: String(payload.department || 'Engineering').trim(),
        division: String(payload.division || 'Div A').trim(),
        role: payload.role === 'faculty' ? 'faculty' : 'student'
      };
      saveOfflineVault(cleanZprn, payload.password, account);
      return { ok: true, account };
    },

    bulkImportRosterCsv: async function (csvText) {
      const s = readSession();
      if (!s || s.user.role !== 'faculty') return { ok: false, error: 'Faculty session required.' };
      if (canCallApi() && !String(s.token).startsWith('offline-')) {
        try {
          const resp = await fetch('/api/auth/roster/bulk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.token}` },
            body: JSON.stringify({ csv: csvText })
          });
          const data = await resp.json();
          if (resp.ok && data.ok && Array.isArray(data.accounts)) return data;
        } catch (e) {}
      }
      const lines = String(csvText || '').trim().split(/\r?\n/).filter(Boolean);
      const imported = [];
      for (let i = 0; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        if (i === 0 && cols[0].toLowerCase() === 'zprn') continue;
        const [zprn, fullName, department, division, role, password] = cols;
        if (!zprn || !password) continue;
        const res = await this.upsertStudentAccount({ zprn, fullName, department, division, role, password });
        if (res.ok) imported.push(res.account);
      }
      return { ok: true, count: imported.length, accounts: imported };
    },

    deleteRosterAccount: async function (zprn) {
      const s = readSession();
      if (!s || s.user.role !== 'faculty') return { ok: false, error: 'Faculty session required.' };
      const target = String(zprn || '').trim().toUpperCase();
      if (target === 'FAC-ZCOER-01' || target === s.user.zprn) {
        return { ok: false, error: 'Cannot remove primary coordinator or signed-in account.' };
      }
      if (canCallApi() && !String(s.token).startsWith('offline-')) {
        try {
          const resp = await fetch(`/api/auth/roster/${encodeURIComponent(target)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${s.token}` }
          });
          const data = await resp.json();
          if (resp.ok && data.ok) {
            const vault = readVault(); delete vault[target]; localStorage.setItem(OFFLINE_CRED_KEY, JSON.stringify(vault));
          }
          return data;
        } catch (e) {}
      }
      const vault = readVault();
      delete vault[target];
      localStorage.setItem(OFFLINE_CRED_KEY, JSON.stringify(vault));
      const del = readDeleted();
      del[target] = true;
      localStorage.setItem(OFFLINE_DEL_KEY, JSON.stringify(del));
      return { ok: true, deleted: true, zprn: target };
    }
  };
})(window);
