/**
 * ZCOER Virtual Labs — Open Access Roster, Offline Lecture & Presenty Manager
 * Zero login, zero password gates, zero signup barriers. Works seamlessly across Express SQLite & Static Firebase Hosting.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  const OFFLINE_CRED_KEY = 'zcoer_offline_zprn_vault_v1';
  const OFFLINE_DEL_KEY = 'zcoer_offline_zprn_deleted_v1';
  const OFFLINE_LECTURES_KEY = 'zcoer_offline_lectures_v1';
  const OFFLINE_PRESENTY_KEY = 'zcoer_offline_presenty_v1';

  const OPEN_STARTER_ROSTER = {
    ZPRN2024CS001: { fullName: 'Aarav Sharma', department: 'Computer Engineering', division: 'SE-A / B1', role: 'student' },
    ZPRN2024EC002: { fullName: 'Diya Deshmukh', department: 'E&TC Engineering', division: 'SE-A / B2', role: 'student' },
    ZPRN2024EE003: { fullName: 'Rohan Kulkarni', department: 'Electrical Engineering', division: 'TE-A / E1', role: 'student' },
    ZPRN2024ME004: { fullName: 'Sneha Patil', department: 'Mechanical Engineering', division: 'SE-B / M2', role: 'student' },
    'FAC-ZCOER-01': { fullName: 'Prof. Virtual Labs Coordinator', department: 'ZCOER Academic Cell', division: 'Faculty', role: 'faculty', email: 'coordinator@zcoer.in', subjects: 'All Virtual Labs' }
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

  function readJson(k, fallback) {
    try {
      const raw = localStorage.getItem(k);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }

  function writeJson(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }

  function canCallApi() {
    return !ZCOER.isStaticHosting() && (!global.navigator || global.navigator.onLine !== false);
  }

  function listLocalRoster() {
    const map = {};
    const del = readJson(OFFLINE_DEL_KEY, {});
    Object.entries(OPEN_STARTER_ROSTER).forEach(([z, s]) => {
      if (!del[z]) map[z] = Object.assign({ zprn: z, approvalStatus: 'approved' }, s);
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

  function getOpenProfile() {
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

  ZCOER.auth = {
    getUser: function () { return null; },
    getToken: function () { return null; },

    getAdminOverview: async function () {
      if (canCallApi()) {
        try {
          const resp = await fetch('/api/admin/overview');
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
        pendingTeachers: [],
        approvedTeachers: teachers,
        rejectedTeachers: [],
        students,
        lectures: enrichedLecs,
        counts: {
          pendingTeachers: 0,
          approvedTeachers: teachers.length,
          students: students.length,
          lectures: lecs.length,
          presentyMarks: pres.filter((p) => p.status === 'Present').length
        }
      };
    },

    exportGovernanceSnapshot: function () {
      return {
        app: 'zcoer-virtual-labs-governance',
        exportedAt: new Date().toISOString(),
        lectures: ensureLocalLectures(),
        presenty: readJson(OFFLINE_PRESENTY_KEY, [])
      };
    },

    importGovernanceSnapshot: function (jsonText) {
      const parsed = JSON.parse(String(jsonText || ''));
      if (!parsed || parsed.app !== 'zcoer-virtual-labs-governance') {
        throw new Error('Invalid ZCOER Snapshot file.');
      }
      if (Array.isArray(parsed.lectures)) writeJson(OFFLINE_LECTURES_KEY, parsed.lectures);
      if (Array.isArray(parsed.presenty)) writeJson(OFFLINE_PRESENTY_KEY, parsed.presenty);
      return { ok: true };
    }
  };

  // ---------- Open Lab Lecture & Student Presenty Manager ----------
  ZCOER.lectures = {
    list: async function () {
      const actor = getOpenProfile();
      if (canCallApi()) {
        try {
          const resp = await fetch('/api/lectures');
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
      const actor = { zprn: payload.teacherZprn || 'FAC-ZCOER-01', fullName: payload.teacherName || 'ZCOER Faculty', department: 'Engineering' };
      if (canCallApi()) {
        try {
          const resp = await fetch('/api/lectures', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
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
      if (canCallApi()) {
        try {
          const resp = await fetch(`/api/lectures/${encodeURIComponent(lectureId)}/report`);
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
        rows.push({
          zprn: stu.zprn,
          studentName: p ? p.studentName : stu.fullName,
          department: p ? p.department : stu.department,
          division: p ? p.division : stu.division,
          status: p ? p.status : 'Absent',
          experimentsCompleted: p ? (p.experimentsCompleted || 0) : 0,
          observationsLogged: p ? (p.observationsLogged || 0) : 0,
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
      const actor = getOpenProfile();
      const p = payload || {};
      const body = Object.assign({
        studentZprn: actor.zprn,
        studentName: actor.fullName,
        department: actor.department,
        division: actor.division,
        status: 'Present',
        experimentsCompleted: 0,
        observationsLogged: 0,
        markedVia: 'Open Workbench'
      }, p);

      if (canCallApi()) {
        try {
          const resp = await fetch(`/api/lectures/${encodeURIComponent(lectureId)}/presenty`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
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
        markedVia: body.markedVia || 'Open Workbench',
        markedAt: new Date().toISOString()
      };
      if (idx >= 0) pres[idx] = rec; else pres.push(rec);
      writeJson(OFFLINE_PRESENTY_KEY, pres);
      return { ok: true, record: rec };
    },

    markAllPresenty: async function (lectureId, status) {
      const norm = status === 'Absent' ? 'Absent' : 'Present';
      if (canCallApi()) {
        try {
          const resp = await fetch(`/api/lectures/${encodeURIComponent(lectureId)}/presenty/bulk`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: norm })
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
      if (canCallApi()) {
        try {
          const resp = await fetch(`/api/lectures/${encodeURIComponent(lectureId)}`, { method: 'DELETE' });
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
