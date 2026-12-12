/**
 * ZCOER Virtual Labs — College ZPRN Self-SignIn, Gated Teacher Login, Admin Approval (/zeal) & Lab Presenty
 * Works seamlessly across PC SQLite Server (/api/*) AND Static Firebase Hosting CDN (PC Vault)
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  const SESSION_KEY = 'zcoer_auth_session_v1';
  const OFFLINE_CRED_KEY = 'zcoer_offline_zprn_vault_v1';
  const OFFLINE_DEL_KEY = 'zcoer_offline_zprn_deleted_v1';
  const OFFLINE_ADMIN_KEY = 'zcoer_offline_admin_pass_v1';
  const OFFLINE_LECTURES_KEY = 'zcoer_offline_lectures_v1';
  const OFFLINE_PRESENTY_KEY = 'zcoer_offline_presenty_v1';

  const DEFAULT_ADMIN_PASS = 'ZealAdmin@2026';

  const OFFLINE_STARTER = {
    ZPRN2024CS001: { fullName: 'Aarav Sharma', department: 'Computer Engineering', division: 'SE-A / B1', role: 'student', approvalStatus: 'approved', pass: 'Zcoer@2024' },
    ZPRN2024EC002: { fullName: 'Diya Deshmukh', department: 'E&TC Engineering', division: 'SE-A / B2', role: 'student', approvalStatus: 'approved', pass: 'Zcoer@2024' },
    ZPRN2024EE003: { fullName: 'Rohan Kulkarni', department: 'Electrical Engineering', division: 'TE-A / E1', role: 'student', approvalStatus: 'approved', pass: 'Zcoer@2024' },
    ZPRN2024ME004: { fullName: 'Sneha Patil', department: 'Mechanical Engineering', division: 'SE-B / M2', role: 'student', approvalStatus: 'approved', pass: 'Zcoer@2024' },
    'FAC-ZCOER-01': { fullName: 'Prof. Virtual Labs Coordinator', department: 'ZCOER Academic Cell', division: 'Faculty', role: 'faculty', approvalStatus: 'approved', email: 'coordinator@zcoer.in', subjects: 'All Virtual Labs', pass: 'Zeal@Faculty1' }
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

  function readJson(k, fallback) {
    try {
      const raw = localStorage.getItem(k);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }

  function writeJson(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }

  function readSession() {
    return readJson(SESSION_KEY, null);
  }

  function writeSession(sess) {
    try {
      if (!sess) localStorage.removeItem(SESSION_KEY);
      else localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
      global.dispatchEvent(new CustomEvent('zcoer-auth-change', { detail: { session: sess } }));
    } catch (e) {}
  }

  function saveOfflineVault(zprn, password, user) {
    const clean = String(zprn || '').trim().toUpperCase();
    const vault = readJson(OFFLINE_CRED_KEY, {});
    vault[clean] = {
      user: Object.assign({ approvalStatus: 'approved' }, user, { zprn: clean }),
      passHash: password ? encodePass(password) : (vault[clean] ? vault[clean].passHash : encodePass('Zcoer@2024'))
    };
    writeJson(OFFLINE_CRED_KEY, vault);
    const del = readJson(OFFLINE_DEL_KEY, {});
    if (del[clean]) { delete del[clean]; writeJson(OFFLINE_DEL_KEY, del); }
  }

  function getMergedAccount(zprn) {
    const clean = String(zprn || '').trim().toUpperCase();
    const del = readJson(OFFLINE_DEL_KEY, {});
    if (del[clean]) return null;
    const vault = readJson(OFFLINE_CRED_KEY, {});
    if (vault[clean]) return vault[clean];
    const st = OFFLINE_STARTER[clean];
    if (!st) return null;
    return {
      user: {
        zprn: clean, fullName: st.fullName, department: st.department, division: st.division,
        role: st.role, approvalStatus: st.approvalStatus, email: st.email || '', subjects: st.subjects || ''
      },
      passHash: encodePass(st.pass)
    };
  }

  function tryOfflineAuth(zprn, password, requiredMode) {
    const clean = String(zprn || '').trim().toUpperCase();
    const rec = getMergedAccount(clean);
    if (!rec) return null;
    if (rec.passHash !== encodePass(password)) return { invalidPass: true };
    const u = rec.user;
    if (requiredMode === 'student' && u.role !== 'student') {
      return { blocked: true, error: 'Teacher/Coordinator IDs must sign in on the Teacher Login tab.' };
    }
    if ((u.role === 'teacher' || u.role === 'faculty') && u.approvalStatus !== 'approved') {
      return {
        blocked: true,
        approvalStatus: u.approvalStatus,
        error: u.approvalStatus === 'rejected'
          ? 'Teacher registration was declined by ZCOER Admin.'
          : 'Teacher account pending Admin confirmation at /index.html/zeal.'
      };
    }
    if (requiredMode === 'teacher' && u.role !== 'teacher' && u.role !== 'faculty') {
      return { blocked: true, error: 'Use Student Sign In for student ZPRN accounts.' };
    }
    return { token: `offline-${clean}-${Date.now()}`, user: u };
  }

  function listLocalRoster() {
    const map = {};
    const del = readJson(OFFLINE_DEL_KEY, {});
    Object.entries(OFFLINE_STARTER).forEach(([z, s]) => {
      if (!del[z]) map[z] = { zprn: z, fullName: s.fullName, department: s.department, division: s.division, role: s.role, approvalStatus: s.approvalStatus, email: s.email || '', subjects: s.subjects || '' };
    });
    Object.entries(readJson(OFFLINE_CRED_KEY, {})).forEach(([z, rec]) => {
      if (!del[z] && rec && rec.user) map[z] = Object.assign({ approvalStatus: 'approved' }, rec.user);
    });
    return Object.values(map).sort((a, b) => (a.role === b.role ? a.zprn.localeCompare(b.zprn) : a.role === 'student' ? 1 : -1));
  }

  function ensureLocalLectures() {
    let lecs = readJson(OFFLINE_LECTURES_KEY, null);
    if (Array.isArray(lecs) && lecs.length) return lecs;
    const today = new Date().toISOString().slice(0, 10);
    lecs = [{
      id: 1,
      title: 'KCL, KVL & Circuit Analysis Practical',
      department: 'Electrical & Electronics Engineering',
      division: 'SE-A / B1',
      experimentId: 'kirchhoff-kcl-kvl',
      lectureDate: today,
      timeSlot: '10:30 AM - 12:30 PM',
      teacherZprn: 'FAC-ZCOER-01',
      teacherName: 'Prof. Virtual Labs Coordinator',
      attendanceCode: 'ZCOER1',
      createdAt: new Date().toISOString()
    }];
    writeJson(OFFLINE_LECTURES_KEY, lecs);
    const pres = readJson(OFFLINE_PRESENTY_KEY, null);
    if (!Array.isArray(pres)) {
      const now = new Date().toISOString();
      writeJson(OFFLINE_PRESENTY_KEY, [
        { lectureId: 1, studentZprn: 'ZPRN2024CS001', studentName: 'Aarav Sharma', department: 'Computer Engineering', division: 'SE-A / B1', status: 'Present', experimentsCompleted: 2, observationsLogged: 4, markedVia: 'Lab Workbench', markedAt: now },
        { lectureId: 1, studentZprn: 'ZPRN2024EC002', studentName: 'Diya Deshmukh', department: 'E&TC Engineering', division: 'SE-A / B2', status: 'Present', experimentsCompleted: 1, observationsLogged: 2, markedVia: 'Lab Workbench', markedAt: now },
        { lectureId: 1, studentZprn: 'ZPRN2024EE003', studentName: 'Rohan Kulkarni', department: 'Electrical Engineering', division: 'TE-A / E1', status: 'Absent', experimentsCompleted: 0, observationsLogged: 0, markedVia: 'Roll Call', markedAt: now }
      ]);
    }
    return lecs;
  }

  function canCallApi() {
    return !ZCOER.isStaticHosting() && (!global.navigator || global.navigator.onLine !== false);
  }

  function getStudentMetricsFromStorage(zprn) {
    try {
      const raw = localStorage.getItem(`zcoer_vl_state_${zprn}`);
      if (!raw) return { completed: 0, observations: 0 };
      const p = JSON.parse(raw);
      const comp = Object.keys(p.completed || {}).length;
      const obs = Object.values(p.observations || {}).reduce((a, r) => a + (Array.isArray(r) ? r.length : 0), 0);
      return { completed: comp, observations: obs };
    } catch (e) { return { completed: 0, observations: 0 }; }
  }

  ZCOER.auth = {
    getSession: readSession,
    getUser: function () { const s = readSession(); return s ? s.user : null; },
    getToken: function () { const s = readSession(); return s ? s.token : null; },

    login: async function (zprn, password, opts) {
      const o = opts || {};
      const cleanZprn = String(zprn || '').trim().toUpperCase();
      if (!cleanZprn || !password) return { ok: false, error: 'Enter your ID / ZPRN and Password.' };

      if (canCallApi()) {
        try {
          const resp = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              zprn: cleanZprn, password, mode: o.mode || 'student',
              fullName: o.fullName, department: o.department, division: o.division
            })
          });
          const data = await resp.json().catch(() => ({}));
          if (resp.status === 401 || resp.status === 400 || resp.status === 403) {
            return { ok: false, approvalStatus: data.approvalStatus, error: data.error || 'Authentication failed.' };
          }
          if (resp.ok && data.ok) {
            writeSession({ token: data.token, user: data.user });
            saveOfflineVault(cleanZprn, password, data.user);
            return { ok: true, user: data.user, isNew: Boolean(data.isNew) };
          }
        } catch (e) {}
      }

      const mode = o.mode || 'student';
      const offlineRes = tryOfflineAuth(cleanZprn, password, mode);
      if (offlineRes && offlineRes.blocked) return { ok: false, approvalStatus: offlineRes.approvalStatus, error: offlineRes.error };
      if (offlineRes && offlineRes.invalidPass) return { ok: false, error: 'Invalid ZPRN Number or Password.' };
      if (offlineRes && offlineRes.user) {
        writeSession(offlineRes);
        return { ok: true, user: offlineRes.user, offline: true };
      }

      // First-time student ZPRN self-activation in PC Vault (no teacher pre-registration required!)
      if (mode === 'student') {
        if (String(password).length < 6) {
          return { ok: false, error: 'First-time ZPRN activation requires a password of at least 6 characters.' };
        }
        const user = {
          zprn: cleanZprn,
          fullName: String(o.fullName || cleanZprn).trim(),
          department: String(o.department || 'Computer Engineering').trim(),
          division: String(o.division || 'Div A').trim(),
          role: 'student',
          approvalStatus: 'approved'
        };
        saveOfflineVault(cleanZprn, password, user);
        const sess = { token: `offline-${cleanZprn}-${Date.now()}`, user };
        writeSession(sess);
        return { ok: true, user, isNew: true, offline: true };
      }

      return { ok: false, error: 'Teacher ID not found or incorrect password. Register first if you are a new faculty member.' };
    },

    registerTeacher: async function (payload) {
      const p = payload || {};
      const cleanId = String(p.zprn || '').trim().toUpperCase();
      if (!cleanId || !p.fullName || !p.password) return { ok: false, error: 'Teacher ID, Full Name, and Password are required.' };
      if (String(p.password).length < 6) return { ok: false, error: 'Password must be at least 6 characters.' };

      if (canCallApi()) {
        try {
          const resp = await fetch('/api/auth/teacher/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(p)
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok) return { ok: false, error: data.error || 'Registration failed.' };
          saveOfflineVault(cleanId, p.password, data.account);
          return data;
        } catch (e) {}
      }

      const existing = getMergedAccount(cleanId);
      if (existing && existing.user.role === 'student') {
        return { ok: false, error: 'This ID is active as a Student ZPRN. Use a Teacher ID (e.g. TCH-ZCOER-101).' };
      }
      if (existing && existing.user.approvalStatus === 'approved') {
        return { ok: false, error: 'Teacher ID is already approved. Sign in on Teacher Login.' };
      }
      const account = {
        zprn: cleanId,
        fullName: String(p.fullName).trim(),
        email: String(p.email || '').trim(),
        department: String(p.department || 'Computer Engineering').trim(),
        division: 'Faculty',
        subjects: String(p.subjects || '').trim(),
        role: 'teacher',
        approvalStatus: 'pending',
        createdAt: new Date().toISOString()
      };
      saveOfflineVault(cleanId, p.password, account);
      return { ok: true, account, message: 'Teacher registration submitted! Confirm approval at /index.html/zeal before signing in.' };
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
      if (!s) return { ok: false, error: 'Sign in first.' };
      if (!newPassword || String(newPassword).length < 6) return { ok: false, error: 'New password must be at least 6 characters.' };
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
      if (!verified || verified.invalidPass) return { ok: false, error: 'Current password is incorrect.' };
      saveOfflineVault(s.user.zprn, newPassword, s.user);
      return { ok: true, message: 'Password updated cleanly in PC Vault.' };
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
      if (!s || (s.user.role !== 'faculty' && s.user.role !== 'teacher' && s.user.role !== 'admin')) {
        return { ok: false, error: 'Approved teacher session required.' };
      }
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
        zprn: cleanZprn, fullName: String(payload.fullName || cleanZprn).trim(),
        department: String(payload.department || 'Engineering').trim(), division: String(payload.division || 'Div A').trim(),
        role: payload.role || 'student', approvalStatus: 'approved'
      };
      saveOfflineVault(cleanZprn, payload.password, account);
      return { ok: true, account };
    },

    bulkImportRosterCsv: async function (csvText) {
      const s = readSession();
      if (!s || (s.user.role !== 'faculty' && s.user.role !== 'teacher' && s.user.role !== 'admin')) {
        return { ok: false, error: 'Approved teacher session required.' };
      }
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
      if (!s) return { ok: false, error: 'Auth required.' };
      const target = String(zprn || '').trim().toUpperCase();
      if (target === 'FAC-ZCOER-01' || target === s.user.zprn) return { ok: false, error: 'Protected account.' };
      if (canCallApi() && !String(s.token).startsWith('offline-')) {
        try {
          const resp = await fetch(`/api/auth/roster/${encodeURIComponent(target)}`, {
            method: 'DELETE', headers: { Authorization: `Bearer ${s.token}` }
          });
          const data = await resp.json();
          if (resp.ok && data.ok) { const v = readJson(OFFLINE_CRED_KEY, {}); delete v[target]; writeJson(OFFLINE_CRED_KEY, v); }
          return data;
        } catch (e) {}
      }
      const v = readJson(OFFLINE_CRED_KEY, {}); delete v[target]; writeJson(OFFLINE_CRED_KEY, v);
      const d = readJson(OFFLINE_DEL_KEY, {}); d[target] = true; writeJson(OFFLINE_DEL_KEY, d);
      return { ok: true, deleted: true, zprn: target };
    },

    // ---------- ZCOER Admin Console APIs (/zeal & /index.html/zeal) ----------
    adminLogin: async function (adminId, passcode) {
      const cleanId = String(adminId || 'ZCOER-ADMIN').trim().toUpperCase();
      if (!passcode) return { ok: false, error: 'Enter Admin Passcode.' };
      if (canCallApi()) {
        try {
          const resp = await fetch('/api/admin/login', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ adminId: cleanId, passcode })
          });
          const data = await resp.json().catch(() => ({}));
          if (resp.status === 401 || resp.status === 400) return { ok: false, error: data.error || 'Invalid Admin Passcode.' };
          if (resp.ok && data.ok) {
            writeSession({ token: data.token, user: data.user });
            return { ok: true, user: data.user };
          }
        } catch (e) {}
      }
      const expected = readJson(OFFLINE_ADMIN_KEY, encodePass(DEFAULT_ADMIN_PASS));
      if (cleanId !== 'ZCOER-ADMIN' || encodePass(passcode) !== expected) {
        return { ok: false, error: 'Invalid Admin ID or Passcode.' };
      }
      const user = { zprn: 'ZCOER-ADMIN', fullName: 'ZCOER Principal / Admin Console', department: 'Administration', division: 'Admin', role: 'admin', approvalStatus: 'approved' };
      writeSession({ token: `offline-admin-${Date.now()}`, user });
      return { ok: true, user };
    },

    changeAdminPasscode: async function (oldPasscode, newPasscode) {
      const s = readSession();
      if (!s || s.user.role !== 'admin') return { ok: false, error: 'Admin login required.' };
      if (!newPasscode || String(newPasscode).length < 6) return { ok: false, error: 'Passcode must be at least 6 characters.' };
      if (canCallApi() && !String(s.token).startsWith('offline-')) {
        try {
          const resp = await fetch('/api/admin/change-passcode', {
            method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.token}` },
            body: JSON.stringify({ oldPasscode, newPasscode })
          });
          const data = await resp.json();
          if (resp.ok && data.ok) writeJson(OFFLINE_ADMIN_KEY, encodePass(newPasscode));
          return data;
        } catch (e) {}
      }
      const expected = readJson(OFFLINE_ADMIN_KEY, encodePass(DEFAULT_ADMIN_PASS));
      if (encodePass(oldPasscode) !== expected) return { ok: false, error: 'Current Admin Passcode is incorrect.' };
      writeJson(OFFLINE_ADMIN_KEY, encodePass(newPasscode));
      return { ok: true, message: 'Admin passcode updated cleanly.' };
    },

    getAdminOverview: async function () {
      const s = readSession();
      if (canCallApi()) {
        try {
          const hdrs = s && s.token && !String(s.token).startsWith('offline-') ? { Authorization: `Bearer ${s.token}` } : {};
          const resp = await fetch('/api/admin/overview', { headers: hdrs });
          if (resp.ok) return await resp.json();
        } catch (e) {}
      }
      const all = listLocalRoster();
      const teachers = all.filter((a) => a.role === 'teacher' || a.role === 'faculty');
      const students = all.filter((a) => a.role === 'student');
      const lecs = ensureLocalLectures();
      const pres = readJson(OFFLINE_PRESENTY_KEY, []);
      const enrichedLecs = lecs.map((l) => {
        const rows = pres.filter((p) => Number(p.lectureId) === Number(l.id));
        return Object.assign({}, l, {
          presentCount: rows.filter((r) => r.status === 'Present').length,
          totalMarked: rows.length
        });
      });
      return {
        ok: true,
        pendingTeachers: teachers.filter((t) => t.approvalStatus === 'pending'),
        approvedTeachers: teachers.filter((t) => t.approvalStatus === 'approved'),
        rejectedTeachers: teachers.filter((t) => t.approvalStatus === 'rejected'),
        students,
        lectures: enrichedLecs,
        counts: {
          pendingTeachers: teachers.filter((t) => t.approvalStatus === 'pending').length,
          approvedTeachers: teachers.filter((t) => t.approvalStatus === 'approved').length,
          students: students.length,
          lectures: lecs.length,
          presentyMarks: pres.filter((p) => p.status === 'Present').length
        }
      };
    },

    setTeacherStatus: async function (teacherZprn, status) {
      const s = readSession();
      const clean = String(teacherZprn || '').trim().toUpperCase();
      if (canCallApi()) {
        try {
          const hdrs = { 'Content-Type': 'application/json' };
          if (s && s.token && !String(s.token).startsWith('offline-')) hdrs.Authorization = `Bearer ${s.token}`;
          const resp = await fetch(`/api/admin/teachers/${encodeURIComponent(clean)}/status`, {
            method: 'POST', headers: hdrs,
            body: JSON.stringify({ status })
          });
          const data = await resp.json();
          if (!resp.ok) return data;
        } catch (e) {}
      }
      const vault = readJson(OFFLINE_CRED_KEY, {});
      const rec = getMergedAccount(clean);
      if (rec) {
        rec.user.approvalStatus = status;
        vault[clean] = rec;
        writeJson(OFFLINE_CRED_KEY, vault);
      }
      return { ok: true, zprn: clean, status };
    },

    exportGovernanceSnapshot: function () {
      return {
        app: 'zcoer-virtual-labs-governance',
        exportedAt: new Date().toISOString(),
        vault: readJson(OFFLINE_CRED_KEY, {}),
        deleted: readJson(OFFLINE_DEL_KEY, {}),
        lectures: ensureLocalLectures(),
        presenty: readJson(OFFLINE_PRESENTY_KEY, [])
      };
    },

    importGovernanceSnapshot: function (jsonText) {
      const parsed = JSON.parse(String(jsonText || ''));
      if (!parsed || parsed.app !== 'zcoer-virtual-labs-governance') {
        throw new Error('Invalid ZCOER Governance Snapshot file.');
      }
      if (parsed.vault && typeof parsed.vault === 'object') {
        const cur = readJson(OFFLINE_CRED_KEY, {});
        writeJson(OFFLINE_CRED_KEY, Object.assign({}, cur, parsed.vault));
      }
      if (parsed.deleted && typeof parsed.deleted === 'object') {
        writeJson(OFFLINE_DEL_KEY, Object.assign({}, readJson(OFFLINE_DEL_KEY, {}), parsed.deleted));
      }
      if (Array.isArray(parsed.lectures)) writeJson(OFFLINE_LECTURES_KEY, parsed.lectures);
      if (Array.isArray(parsed.presenty)) writeJson(OFFLINE_PRESENTY_KEY, parsed.presenty);
      return { ok: true };
    }
  };

  // ---------- Open Lab Lecture & Student Presenty Manager ----------
  function getOpenProfile() {
    const s = readSession();
    if (s && s.user) return s.user;
    try {
      const st = ZCOER.storage ? ZCOER.storage.getState() : null;
      const p = (st && st.profile) || {};
      return {
        zprn: String(p.prn || 'GUEST-PC').trim().toUpperCase() || 'GUEST-PC',
        fullName: p.name || 'ZCOER Student',
        department: p.department || 'Computer Engineering',
        division: p.division || 'SE-A',
        role: 'student'
      };
    } catch (e) {
      return { zprn: 'GUEST-PC', fullName: 'ZCOER Student', department: 'Computer Engineering', division: 'SE-A', role: 'student' };
    }
  }

  ZCOER.lectures = {
    list: async function () {
      const s = readSession();
      const actor = getOpenProfile();
      if (canCallApi()) {
        try {
          const hdrs = s && s.token && !String(s.token).startsWith('offline-') ? { Authorization: `Bearer ${s.token}` } : {};
          const resp = await fetch('/api/lectures', { headers: hdrs });
          if (resp.ok) return await resp.json();
        } catch (e) {}
      }
      const lecs = ensureLocalLectures();
      const pres = readJson(OFFLINE_PRESENTY_KEY, []);
      const myPresenty = {};
      const enriched = lecs.map((l) => {
        const rows = pres.filter((p) => Number(p.lectureId) === Number(l.id));
        const mine = rows.find((r) => r.studentZprn === actor.zprn);
        if (mine) myPresenty[l.id] = mine.status;
        return Object.assign({}, l, {
          presentCount: rows.filter((r) => r.status === 'Present').length,
          totalMarked: rows.length
        });
      });
      return { ok: true, lectures: enriched, myPresenty };
    },

    create: async function (payload) {
      const s = readSession();
      const actor = (s && s.user) || { zprn: payload.teacherZprn || 'FAC-ZCOER-01', fullName: payload.teacherName || 'ZCOER Faculty', department: 'Engineering' };
      if (canCallApi()) {
        try {
          const hdrs = { 'Content-Type': 'application/json' };
          if (s && s.token && !String(s.token).startsWith('offline-')) hdrs.Authorization = `Bearer ${s.token}`;
          const resp = await fetch('/api/lectures', { method: 'POST', headers: hdrs, body: JSON.stringify(payload) });
          if (resp.ok) return await resp.json();
        } catch (e) {}
      }
      const lecs = ensureLocalLectures();
      const nextId = lecs.reduce((m, l) => Math.max(m, Number(l.id)), 0) + 1;
      const lec = {
        id: nextId,
        title: String(payload.title || 'Virtual Lab Practical').trim(),
        department: String(payload.department || actor.department).trim(),
        division: String(payload.division || 'All Batches').trim(),
        experimentId: String(payload.experimentId || '').trim(),
        lectureDate: payload.lectureDate || new Date().toISOString().slice(0, 10),
        timeSlot: String(payload.timeSlot || '10:30 AM - 12:30 PM').trim(),
        teacherZprn: actor.zprn,
        teacherName: actor.fullName,
        attendanceCode: String(payload.attendanceCode || ('ZCR' + Math.floor(100 + Math.random() * 900))).toUpperCase(),
        createdAt: new Date().toISOString()
      };
      lecs.unshift(lec);
      writeJson(OFFLINE_LECTURES_KEY, lecs);
      return { ok: true, lecture: lec };
    },

    getReport: async function (lectureId) {
      const s = readSession();
      if (canCallApi()) {
        try {
          const hdrs = s && s.token && !String(s.token).startsWith('offline-') ? { Authorization: `Bearer ${s.token}` } : {};
          const resp = await fetch(`/api/lectures/${encodeURIComponent(lectureId)}/report`, { headers: hdrs });
          if (resp.ok) return await resp.json();
        } catch (e) {}
      }
      const lecs = ensureLocalLectures();
      const lec = lecs.find((l) => Number(l.id) === Number(lectureId)) || lecs[0];
      if (!lec) return { ok: false, error: 'Lecture not found.' };
      const pres = readJson(OFFLINE_PRESENTY_KEY, []).filter((p) => Number(p.lectureId) === Number(lec.id));
      const pMap = {};
      pres.forEach((p) => { pMap[p.studentZprn] = p; });
      const students = listLocalRoster().filter((a) => a.role === 'student');
      const seen = new Set();
      const rows = [];
      students.forEach((stu) => {
        seen.add(stu.zprn);
        const p = pMap[stu.zprn];
        const m = getStudentMetricsFromStorage(stu.zprn);
        rows.push({
          zprn: stu.zprn,
          studentName: p ? p.studentName : stu.fullName,
          department: p ? p.department : stu.department,
          division: p ? p.division : stu.division,
          status: p ? p.status : 'Absent',
          experimentsCompleted: Math.max(p ? (p.experimentsCompleted || 0) : 0, m.completed),
          observationsLogged: Math.max(p ? (p.observationsLogged || 0) : 0, m.observations),
          markedVia: p ? p.markedVia : 'Not Checked In',
          markedAt: p ? p.markedAt : ''
        });
      });
      pres.forEach((p) => {
        if (!seen.has(p.studentZprn)) rows.push(p);
      });
      const presentCount = rows.filter((r) => r.status === 'Present').length;
      const totalStudents = rows.length;
      return {
        ok: true,
        lecture: lec,
        rows,
        summary: {
          totalStudents,
          presentCount,
          absentCount: Math.max(0, totalStudents - presentCount),
          attendancePct: totalStudents ? Math.round((presentCount / totalStudents) * 100) : 0
        }
      };
    },

    markPresenty: async function (lectureId, payload) {
      const s = readSession();
      const actor = getOpenProfile();
      const p = payload || {};
      const m = getStudentMetricsFromStorage(p.studentZprn || actor.zprn);
      const body = Object.assign({
        studentZprn: actor.zprn,
        studentName: actor.fullName,
        department: actor.department,
        division: actor.division,
        status: 'Present',
        experimentsCompleted: m.completed,
        observationsLogged: m.observations,
        markedVia: 'Open Workbench'
      }, p);

      if (canCallApi()) {
        try {
          const hdrs = { 'Content-Type': 'application/json' };
          if (s && s.token && !String(s.token).startsWith('offline-')) hdrs.Authorization = `Bearer ${s.token}`;
          const resp = await fetch(`/api/lectures/${encodeURIComponent(lectureId)}/presenty`, {
            method: 'POST', headers: hdrs,
            body: JSON.stringify(body)
          });
          if (resp.ok) return await resp.json();
        } catch (e) {}
      }

      const pres = readJson(OFFLINE_PRESENTY_KEY, []);
      const idx = pres.findIndex((x) => Number(x.lectureId) === Number(lectureId) && x.studentZprn === String(body.studentZprn).toUpperCase());
      const rec = {
        lectureId: Number(lectureId),
        studentZprn: String(body.studentZprn).toUpperCase(),
        studentName: body.studentName,
        department: body.department,
        division: body.division,
        status: body.status === 'Absent' ? 'Absent' : 'Present',
        experimentsCompleted: body.experimentsCompleted || 0,
        observationsLogged: body.observationsLogged || 0,
        markedVia: body.markedVia || 'Student Check-In',
        markedAt: new Date().toISOString()
      };
      if (idx >= 0) pres[idx] = rec; else pres.push(rec);
      writeJson(OFFLINE_PRESENTY_KEY, pres);
      return { ok: true, record: rec };
    },

    markAllPresenty: async function (lectureId, status) {
      const s = readSession();
      const norm = status === 'Absent' ? 'Absent' : 'Present';
      if (canCallApi()) {
        try {
          const hdrs = { 'Content-Type': 'application/json' };
          if (s && s.token && !String(s.token).startsWith('offline-')) hdrs.Authorization = `Bearer ${s.token}`;
          const resp = await fetch(`/api/lectures/${encodeURIComponent(lectureId)}/presenty/bulk`, {
            method: 'POST', headers: hdrs,
            body: JSON.stringify({ status: norm })
          });
          if (resp.ok) return await resp.json();
        } catch (e) {}
      }
      const students = listLocalRoster().filter((a) => a.role === 'student');
      for (const stu of students) {
        await this.markPresenty(lectureId, {
          studentZprn: stu.zprn, studentName: stu.fullName,
          department: stu.department, division: stu.division,
          status: norm, markedVia: 'Bulk Roll Call'
        });
      }
      return { ok: true, count: students.length };
    },

    deleteLecture: async function (lectureId) {
      const s = readSession();
      if (canCallApi()) {
        try {
          const hdrs = s && s.token && !String(s.token).startsWith('offline-') ? { Authorization: `Bearer ${s.token}` } : {};
          const resp = await fetch(`/api/lectures/${encodeURIComponent(lectureId)}`, {
            method: 'DELETE', headers: hdrs
          });
          if (resp.ok) return await resp.json();
        } catch (e) {}
      }
      const lecs = ensureLocalLectures().filter((l) => Number(l.id) !== Number(lectureId));
      writeJson(OFFLINE_LECTURES_KEY, lecs);
      const pres = readJson(OFFLINE_PRESENTY_KEY, []).filter((p) => Number(p.lectureId) !== Number(lectureId));
      writeJson(OFFLINE_PRESENTY_KEY, pres);
      return { ok: true, deleted: true };
    },

    autoCheckInFromWorkbench: async function (expId) {
      const actor = getOpenProfile();
      if (!actor || !actor.zprn || actor.zprn === 'GUEST-PC') return;
      const listRes = await this.list();
      if (!listRes.ok || !listRes.lectures.length) return;
      const today = new Date().toISOString().slice(0, 10);
      const match = listRes.lectures.find((l) => l.experimentId === expId || l.lectureDate === today) || listRes.lectures[0];
      if (match) {
        await this.markPresenty(match.id, { markedVia: 'Lab Workbench' });
      }
    }
  };
})(window);
