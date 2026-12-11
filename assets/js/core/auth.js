/**
 * ZCOER Virtual Labs — College ZPRN & Password Authentication Bridge
 * Supports PC SQLite Backend (/api/auth/*) + Offline Session Persistence
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  const SESSION_KEY = 'zcoer_auth_session_v1';
  const OFFLINE_CRED_KEY = 'zcoer_offline_zprn_vault_v1';

  const OFFLINE_STARTER = {
    ZPRN2024CS001: { fullName: 'Aarav Sharma', department: 'Computer Engineering', division: 'SE-A / B1', role: 'student', pass: 'Zcoer@2024' },
    ZPRN2024EC002: { fullName: 'Diya Deshmukh', department: 'E&TC Engineering', division: 'SE-A / B2', role: 'student', pass: 'Zcoer@2024' },
    ZPRN2024EE003: { fullName: 'Rohan Kulkarni', department: 'Electrical Engineering', division: 'TE-A / E1', role: 'student', pass: 'Zcoer@2024' },
    ZPRN2024ME004: { fullName: 'Sneha Patil', department: 'Mechanical Engineering', division: 'SE-B / M2', role: 'student', pass: 'Zcoer@2024' },
    'FAC-ZCOER-01': { fullName: 'Prof. Virtual Labs Coordinator', department: 'ZCOER Academic Cell', division: 'Faculty', role: 'faculty', pass: 'Zeal@Faculty1' }
  };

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

  function saveOfflineVault(zprn, password, user) {
    try {
      const vault = JSON.parse(localStorage.getItem(OFFLINE_CRED_KEY) || '{}');
      vault[zprn] = { user, passHash: btoa(unescape(encodeURIComponent(password))) };
      localStorage.setItem(OFFLINE_CRED_KEY, JSON.stringify(vault));
    } catch (e) {}
  }

  function tryOfflineAuth(zprn, password) {
    const clean = String(zprn || '').trim().toUpperCase();
    try {
      const vault = JSON.parse(localStorage.getItem(OFFLINE_CRED_KEY) || '{}');
      const rec = vault[clean];
      if (rec && rec.passHash === btoa(unescape(encodeURIComponent(password)))) {
        return { token: `offline-${clean}-${Date.now()}`, user: rec.user };
      }
    } catch (e) {}
    const st = OFFLINE_STARTER[clean];
    if (st && st.pass === password) {
      return {
        token: `offline-${clean}-${Date.now()}`,
        user: { zprn: clean, fullName: st.fullName, department: st.department, division: st.division, role: st.role }
      };
    }
    return null;
  }

  ZCOER.auth = {
    getSession: readSession,
    getUser: function () { const s = readSession(); return s ? s.user : null; },
    getToken: function () { const s = readSession(); return s ? s.token : null; },

    login: async function (zprn, password) {
      const cleanZprn = String(zprn || '').trim().toUpperCase();
      if (!cleanZprn || !password) return { ok: false, error: 'Enter your ZPRN No. and Password.' };

      if (global.location.protocol !== 'file:' && (!global.navigator || global.navigator.onLine !== false)) {
        try {
          const resp = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ zprn: cleanZprn, password })
          });
          const data = await resp.json();
          if (resp.ok && data.ok) {
            writeSession({ token: data.token, user: data.user });
            saveOfflineVault(cleanZprn, password, data.user);
            return { ok: true, user: data.user };
          }
          if (resp.status === 401 || resp.status === 400) {
            return { ok: false, error: data.error || 'Invalid ZPRN Number or Password.' };
          }
        } catch (e) {
          // Offline network -> fall back to PC offline vault cleanly
        }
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
      if (s && s.token && global.location.protocol !== 'file:') {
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
      const resp = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.token}` },
        body: JSON.stringify({ oldPassword, newPassword })
      });
      const data = await resp.json();
      if (resp.ok && data.ok) {
        saveOfflineVault(s.user.zprn, newPassword, s.user);
      }
      return data;
    },

    listRoster: async function () {
      const s = readSession();
      if (!s) return { ok: false, accounts: [] };
      const resp = await fetch('/api/auth/roster', { headers: { Authorization: `Bearer ${s.token}` } });
      return await resp.json();
    },

    upsertStudentAccount: async function (payload) {
      const s = readSession();
      if (!s) return { ok: false, error: 'Faculty session required.' };
      const resp = await fetch('/api/auth/roster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.token}` },
        body: JSON.stringify(payload)
      });
      return await resp.json();
    },

    bulkImportRosterCsv: async function (csvText) {
      const s = readSession();
      if (!s) return { ok: false, error: 'Faculty session required.' };
      const resp = await fetch('/api/auth/roster/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.token}` },
        body: JSON.stringify({ csv: csvText })
      });
      return await resp.json();
    },

    deleteRosterAccount: async function (zprn) {
      const s = readSession();
      if (!s) return { ok: false, error: 'Faculty session required.' };
      const resp = await fetch(`/api/auth/roster/${encodeURIComponent(zprn)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${s.token}` }
      });
      return await resp.json();
    }
  };
})(window);
