/**
 * PC-First Local SQLite Database (built-in Node.js node:sqlite)
 * Runs 100% locally on PC at data/zcoer-vlabs.db with ZPRN Student & Faculty Authentication.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const config = require('../config');

const DB_PATH = path.join(config.dataDir, 'zcoer-vlabs.db');

function hashPassword(plain, existingSalt) {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(plain), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(plain, stored) {
  const parts = String(stored || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(String(plain), salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

class LocalDatabase {
  constructor() {
    if (!fs.existsSync(config.dataDir)) {
      fs.mkdirSync(config.dataDir, { recursive: true });
    }
    this.db = new DatabaseSync(DB_PATH);
    this.db.exec('PRAGMA busy_timeout = 5000;');
    this._initSchema();
    this._seedDefaultZprnAccounts();
  }

  _initSchema() {
    this.db.exec(`
      PRAGMA journal_mode = WAL;

      CREATE TABLE IF NOT EXISTS observations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        exp_id TEXT NOT NULL,
        student_name TEXT,
        prn TEXT,
        owner_uid TEXT,
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_obs_exp ON observations(exp_id);
      CREATE INDEX IF NOT EXISTS idx_obs_prn ON observations(prn);

      CREATE TABLE IF NOT EXISTS zprn_accounts (
        zprn TEXT PRIMARY KEY,
        full_name TEXT NOT NULL,
        department TEXT NOT NULL,
        division TEXT NOT NULL DEFAULT 'Div A',
        role TEXT NOT NULL DEFAULT 'student',
        password_hash TEXT NOT NULL,
        must_change_password INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS zprn_sessions (
        token TEXT PRIMARY KEY,
        zprn TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_sess_zprn ON zprn_sessions(zprn);

      CREATE TABLE IF NOT EXISTS nodal_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        department TEXT NOT NULL,
        email TEXT NOT NULL,
        message TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'saved-on-pc',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS bug_reports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        exp_id TEXT NOT NULL,
        message TEXT NOT NULL,
        viewport TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS experiment_ratings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        exp_id TEXT NOT NULL,
        rating INTEGER NOT NULL,
        comment TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS pc_cache_entries (
        cache_key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL,
        expires_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS telemetry_counters (
        counter_key TEXT PRIMARY KEY,
        count INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS admin_config (
        admin_id TEXT PRIMARY KEY,
        pass_hash TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS lab_lectures (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        department TEXT NOT NULL,
        division TEXT NOT NULL DEFAULT 'All Batches',
        experiment_id TEXT DEFAULT '',
        lecture_date TEXT NOT NULL,
        time_slot TEXT NOT NULL DEFAULT '10:30 AM - 12:30 PM',
        teacher_zprn TEXT NOT NULL,
        teacher_name TEXT NOT NULL,
        attendance_code TEXT NOT NULL DEFAULT 'ZCOER',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS lab_presenty (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        lecture_id INTEGER NOT NULL,
        student_zprn TEXT NOT NULL,
        student_name TEXT NOT NULL,
        department TEXT NOT NULL,
        division TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Present',
        experiments_completed INTEGER NOT NULL DEFAULT 0,
        observations_logged INTEGER NOT NULL DEFAULT 0,
        marked_via TEXT NOT NULL DEFAULT 'Student Check-In',
        marked_at TEXT NOT NULL,
        UNIQUE(lecture_id, student_zprn)
      );
      CREATE INDEX IF NOT EXISTS idx_pres_lec ON lab_presenty(lecture_id);
      CREATE INDEX IF NOT EXISTS idx_pres_stu ON lab_presenty(student_zprn);
    `);

    const cols = new Set(this.db.prepare('PRAGMA table_info(zprn_accounts)').all().map((c) => c.name));
    if (!cols.has('approval_status')) this.db.exec("ALTER TABLE zprn_accounts ADD COLUMN approval_status TEXT NOT NULL DEFAULT 'approved'");
    if (!cols.has('email')) this.db.exec("ALTER TABLE zprn_accounts ADD COLUMN email TEXT DEFAULT ''");
    if (!cols.has('subjects')) this.db.exec("ALTER TABLE zprn_accounts ADD COLUMN subjects TEXT DEFAULT ''");
  }

  _seedDefaultZprnAccounts() {
    const starterAccounts = [
      { zprn: 'ZPRN2024CS001', fullName: 'Aarav Sharma', department: 'Computer Engineering', division: 'SE-A / B1', role: 'student', pass: 'Zcoer@2024' },
      { zprn: 'ZPRN2024EC002', fullName: 'Diya Deshmukh', department: 'E&TC Engineering', division: 'SE-A / B2', role: 'student', pass: 'Zcoer@2024' },
      { zprn: 'ZPRN2024EE003', fullName: 'Rohan Kulkarni', department: 'Electrical Engineering', division: 'TE-A / E1', role: 'student', pass: 'Zcoer@2024' },
      { zprn: 'ZPRN2024ME004', fullName: 'Sneha Patil', department: 'Mechanical Engineering', division: 'SE-B / M2', role: 'student', pass: 'Zcoer@2024' },
      { zprn: 'FAC-ZCOER-01', fullName: 'Prof. Virtual Labs Coordinator', department: 'ZCOER Academic Cell', division: 'Faculty', role: 'faculty', pass: 'Zeal@Faculty1' }
    ];
    const now = new Date().toISOString();
    const stmt = this.db.prepare(`
      INSERT OR IGNORE INTO zprn_accounts (zprn, full_name, department, division, role, password_hash, must_change_password, approval_status, email, subjects, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, 'approved', '', '', ?)
    `);
    for (const a of starterAccounts) {
      stmt.run(a.zprn, a.fullName, a.department, a.division, a.role, hashPassword(a.pass), now);
    }

    const envAdminPass = process.env.ZCOER_ADMIN_PASS || '';
    if (!envAdminPass && process.env.NODE_ENV === 'production') {
      console.warn('[SECURITY] ZCOER_ADMIN_PASS is not set in production. Set a strong secret in environment variables before exposing admin endpoints.');
    }
    const adminPass = envAdminPass || 'ZealAdmin@2026';
    this.db.prepare('INSERT OR IGNORE INTO admin_config (admin_id, pass_hash, updated_at) VALUES (?, ?, ?)').run('ZCOER-ADMIN', hashPassword(adminPass), now);

    const lecCount = this.db.prepare('SELECT COUNT(*) AS c FROM lab_lectures').get().c;
    if (lecCount === 0) {
      const today = now.slice(0, 10);
      const info = this.db.prepare(`
        INSERT INTO lab_lectures (title, department, division, experiment_id, lecture_date, time_slot, teacher_zprn, teacher_name, attendance_code, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run('KCL, KVL & Circuit Analysis Practical', 'Electrical & Electronics Engineering', 'SE-A / B1', 'kirchhoff-kcl-kvl', today, '10:30 AM - 12:30 PM', 'FAC-ZCOER-01', 'Prof. Virtual Labs Coordinator', 'ZCOER1', now);
      const lecId = Number(info.lastInsertRowid);
      const presStmt = this.db.prepare(`
        INSERT OR IGNORE INTO lab_presenty (lecture_id, student_zprn, student_name, department, division, status, experiments_completed, observations_logged, marked_via, marked_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      presStmt.run(lecId, 'ZPRN2024CS001', 'Aarav Sharma', 'Computer Engineering', 'SE-A / B1', 'Present', 2, 4, 'Lab Workbench', now);
      presStmt.run(lecId, 'ZPRN2024EC002', 'Diya Deshmukh', 'E&TC Engineering', 'SE-A / B2', 'Present', 1, 2, 'Lab Workbench', now);
      presStmt.run(lecId, 'ZPRN2024EE003', 'Rohan Kulkarni', 'Electrical Engineering', 'TE-A / E1', 'Absent', 0, 0, 'Roll Call', now);
    }
  }

  upsertZprnAccount({ zprn, fullName, department, division, role, password, mustChangePassword, approvalStatus, email, subjects }) {
    const cleanZprn = String(zprn || '').trim().toUpperCase();
    if (!cleanZprn || !password) throw new Error('zprn and password are required');
    const now = new Date().toISOString();
    const pwHash = hashPassword(password);
    const normRole = role === 'faculty' || role === 'teacher' ? role : 'student';
    const normStatus = approvalStatus || 'approved';
    this.db.prepare(`
      INSERT INTO zprn_accounts (zprn, full_name, department, division, role, password_hash, must_change_password, approval_status, email, subjects, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(zprn) DO UPDATE SET
        full_name = excluded.full_name,
        department = excluded.department,
        division = excluded.division,
        role = excluded.role,
        password_hash = excluded.password_hash,
        must_change_password = excluded.must_change_password,
        approval_status = excluded.approval_status,
        email = excluded.email,
        subjects = excluded.subjects
    `).run(
      cleanZprn,
      String(fullName || cleanZprn).trim(),
      String(department || 'Engineering').trim(),
      String(division || 'Div A').trim(),
      normRole,
      pwHash,
      mustChangePassword ? 1 : 0,
      normStatus,
      String(email || '').trim(),
      String(subjects || '').trim(),
      now
    );
    return { zprn: cleanZprn, fullName: fullName || cleanZprn, department: department || 'Engineering', division: division || 'Div A', role: normRole, approvalStatus: normStatus };
  }

  _issueSessionForRow(row) {
    const token = crypto.randomBytes(24).toString('hex');
    const now = new Date().toISOString();
    const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
    this.db.prepare('INSERT INTO zprn_sessions (token, zprn, expires_at, created_at) VALUES (?, ?, ?, ?)').run(token, row.zprn, expiresAt, now);
    return {
      token,
      user: {
        zprn: row.zprn,
        fullName: row.full_name,
        department: row.department,
        division: row.division,
        role: row.role,
        approvalStatus: row.approval_status || 'approved',
        email: row.email || '',
        subjects: row.subjects || '',
        mustChangePassword: Boolean(row.must_change_password)
      }
    };
  }

  authenticateZprn(zprn, password) {
    this.db.prepare('DELETE FROM zprn_sessions WHERE expires_at <= ?').run(Date.now());
    const cleanZprn = String(zprn || '').trim().toUpperCase();
    const row = this.db.prepare('SELECT * FROM zprn_accounts WHERE zprn = ?').get(cleanZprn);
    if (!row || !verifyPassword(password, row.password_hash)) return null;
    if ((row.role === 'teacher' || row.role === 'faculty') && row.approval_status !== 'approved') {
      return { blocked: true, approvalStatus: row.approval_status, error: row.approval_status === 'rejected' ? 'Teacher registration was declined by ZCOER Admin.' : 'Teacher account is pending confirmation at /zeal (/index.html/zeal).' };
    }
    return this._issueSessionForRow(row);
  }

  loginOrActivateStudent({ zprn, password, fullName, department, division }) {
    this.db.prepare('DELETE FROM zprn_sessions WHERE expires_at <= ?').run(Date.now());
    const cleanZprn = String(zprn || '').trim().toUpperCase();
    if (!cleanZprn || !password) return { ok: false, status: 400, error: 'ZPRN No. and Password are required.' };
    const row = this.db.prepare('SELECT * FROM zprn_accounts WHERE zprn = ?').get(cleanZprn);
    if (row) {
      if (row.role !== 'student') {
        return { ok: false, status: 403, error: 'Teacher/Coordinator IDs must sign in on the Teacher Login tab.' };
      }
      if (!verifyPassword(password, row.password_hash)) {
        return { ok: false, status: 401, error: 'Invalid ZPRN Number or Password.' };
      }
      return { ok: true, isNew: false, ...this._issueSessionForRow(row) };
    }
    if (String(password).length < 6) {
      return { ok: false, status: 400, error: 'First-time ZPRN activation requires a password of at least 6 characters.' };
    }
    this.upsertZprnAccount({
      zprn: cleanZprn,
      fullName: fullName || cleanZprn,
      department: department || 'Computer Engineering',
      division: division || 'Div A',
      role: 'student',
      password,
      approvalStatus: 'approved'
    });
    const createdRow = this.db.prepare('SELECT * FROM zprn_accounts WHERE zprn = ?').get(cleanZprn);
    return { ok: true, isNew: true, ...this._issueSessionForRow(createdRow) };
  }

  registerTeacher({ zprn, fullName, email, department, subjects, password }) {
    const cleanZprn = String(zprn || '').trim().toUpperCase();
    if (!cleanZprn || !fullName || !password) throw new Error('Teacher ID, Full Name, and Password are required.');
    if (String(password).length < 6) throw new Error('Password must be at least 6 characters.');
    const existing = this.db.prepare('SELECT role, approval_status FROM zprn_accounts WHERE zprn = ?').get(cleanZprn);
    if (existing && (existing.role === 'teacher' || existing.role === 'faculty') && existing.approval_status === 'approved') {
      throw new Error('Teacher ID is already approved. Sign in on Teacher Login.');
    }
    if (existing && existing.role === 'student') {
      throw new Error('This ID is registered as a Student ZPRN. Use a Teacher/Staff ID (e.g. TCH-ZCOER-101).');
    }
    return this.upsertZprnAccount({
      zprn: cleanZprn,
      fullName,
      department: department || 'Computer Engineering',
      division: 'Faculty',
      role: 'teacher',
      password,
      approvalStatus: 'pending',
      email,
      subjects
    });
  }

  authenticateAdmin(adminId, passcode) {
    this.db.prepare('DELETE FROM zprn_sessions WHERE expires_at <= ?').run(Date.now());
    const cleanId = String(adminId || 'ZCOER-ADMIN').trim().toUpperCase();
    const row = this.db.prepare('SELECT * FROM admin_config WHERE admin_id = ?').get(cleanId);
    if (!row || !verifyPassword(passcode, row.pass_hash)) return null;
    const token = crypto.randomBytes(24).toString('hex');
    const now = new Date().toISOString();
    const expiresAt = Date.now() + 12 * 60 * 60 * 1000;
    this.db.prepare('INSERT INTO zprn_sessions (token, zprn, expires_at, created_at) VALUES (?, ?, ?, ?)').run(token, `ADMIN:${cleanId}`, expiresAt, now);
    return {
      token,
      user: { zprn: cleanId, fullName: 'ZCOER Principal / Admin Console', department: 'Administration', division: 'Admin', role: 'admin' }
    };
  }

  changeAdminPasscode(adminId, oldPasscode, newPasscode) {
    if (!newPasscode || String(newPasscode).length < 8) throw new Error('New admin passcode must be at least 8 characters.');
    const cleanId = String(adminId || 'ZCOER-ADMIN').trim().toUpperCase();
    const row = this.db.prepare('SELECT * FROM admin_config WHERE admin_id = ?').get(cleanId);
    if (!row || !verifyPassword(oldPasscode, row.pass_hash)) return false;
    this.db.prepare('UPDATE admin_config SET pass_hash = ?, updated_at = ? WHERE admin_id = ?').run(hashPassword(newPasscode), new Date().toISOString(), cleanId);
    this.db.prepare('DELETE FROM zprn_sessions WHERE zprn = ?').run(`ADMIN:${cleanId}`);
    return true;
  }

  setTeacherApprovalStatus(teacherZprn, status) {
    const clean = String(teacherZprn || '').trim().toUpperCase();
    if (!['approved', 'rejected', 'pending'].includes(status)) throw new Error('Invalid status');
    if (clean === 'FAC-ZCOER-01' && status !== 'approved') throw new Error('Cannot disable primary coordinator');
    const info = this.db.prepare("UPDATE zprn_accounts SET approval_status = ? WHERE zprn = ? AND role IN ('teacher', 'faculty')").run(status, clean);
    if (status !== 'approved') {
      this.db.prepare('DELETE FROM zprn_sessions WHERE zprn = ?').run(clean);
    }
    return info.changes > 0;
  }

  getAdminOverview() {
    const teachers = this.db.prepare("SELECT zprn, full_name, department, division, role, approval_status, email, subjects, created_at FROM zprn_accounts WHERE role IN ('teacher', 'faculty') ORDER BY CASE approval_status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, created_at DESC").all().map((r) => ({
      zprn: r.zprn, fullName: r.full_name, department: r.department, role: r.role, approvalStatus: r.approval_status, email: r.email || '', subjects: r.subjects || '', createdAt: r.created_at
    }));
    const students = this.db.prepare("SELECT zprn, full_name, department, division, created_at FROM zprn_accounts WHERE role = 'student' ORDER BY created_at DESC LIMIT 200").all().map((s) => ({
      zprn: s.zprn, fullName: s.full_name, department: s.department, division: s.division, createdAt: s.created_at
    }));
    const lectures = this.listLabLectures({});
    const presentCount = this.db.prepare("SELECT COUNT(*) AS c FROM lab_presenty WHERE status = 'Present'").get().c;
    return {
      pendingTeachers: teachers.filter((t) => t.approvalStatus === 'pending'),
      approvedTeachers: teachers.filter((t) => t.approvalStatus === 'approved'),
      rejectedTeachers: teachers.filter((t) => t.approvalStatus === 'rejected'),
      students,
      lectures,
      counts: {
        pendingTeachers: teachers.filter((t) => t.approvalStatus === 'pending').length,
        approvedTeachers: teachers.filter((t) => t.approvalStatus === 'approved').length,
        students: students.length,
        lectures: lectures.length,
        presentyMarks: presentCount
      }
    };
  }

  createLabLecture({ title, department, division, experimentId, lectureDate, timeSlot, teacherZprn, teacherName, attendanceCode }) {
    if (!title || !department) throw new Error('Lecture title and department are required.');
    const now = new Date().toISOString();
    const dateStr = lectureDate || now.slice(0, 10);
    const code = String(attendanceCode || ('ZCR' + Math.floor(100 + Math.random() * 900))).toUpperCase();
    const info = this.db.prepare(`
      INSERT INTO lab_lectures (title, department, division, experiment_id, lecture_date, time_slot, teacher_zprn, teacher_name, attendance_code, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(String(title).trim(), String(department).trim(), String(division || 'All Batches').trim(), String(experimentId || '').trim(), dateStr, String(timeSlot || '10:30 AM - 12:30 PM').trim(), String(teacherZprn).toUpperCase(), String(teacherName || teacherZprn).trim(), code, now);
    return this.db.prepare('SELECT * FROM lab_lectures WHERE id = ?').get(Number(info.lastInsertRowid));
  }

  listLabLectures({ department }) {
    const sql = department
      ? 'SELECT * FROM lab_lectures WHERE department = ? ORDER BY lecture_date DESC, id DESC LIMIT 100'
      : 'SELECT * FROM lab_lectures ORDER BY lecture_date DESC, id DESC LIMIT 100';
    const rows = department ? this.db.prepare(sql).all(department) : this.db.prepare(sql).all();
    return rows.map((l) => {
      const pres = this.db.prepare("SELECT COUNT(*) AS c FROM lab_presenty WHERE lecture_id = ? AND status = 'Present'").get(l.id).c;
      const tot = this.db.prepare('SELECT COUNT(*) AS c FROM lab_presenty WHERE lecture_id = ?').get(l.id).c;
      return {
        id: l.id,
        title: l.title,
        department: l.department,
        division: l.division,
        experimentId: l.experiment_id || '',
        lectureDate: l.lecture_date,
        timeSlot: l.time_slot,
        teacherZprn: l.teacher_zprn,
        teacherName: l.teacher_name,
        attendanceCode: l.attendance_code,
        presentCount: pres,
        totalMarked: tot,
        createdAt: l.created_at
      };
    });
  }

  markStudentPresenty({ lectureId, studentZprn, studentName, department, division, status, experimentsCompleted, observationsLogged, markedVia }) {
    const cleanZprn = String(studentZprn || '').trim().toUpperCase();
    const lid = Number(lectureId);
    if (!lid || !cleanZprn) throw new Error('lectureId and studentZprn are required.');
    const normStatus = status === 'Absent' ? 'Absent' : 'Present';
    const now = new Date().toISOString();
    const obsCount = Number.isFinite(observationsLogged)
      ? observationsLogged
      : this.db.prepare('SELECT COUNT(*) AS c FROM observations WHERE prn = ?').get(cleanZprn).c;
    this.db.prepare(`
      INSERT INTO lab_presenty (lecture_id, student_zprn, student_name, department, division, status, experiments_completed, observations_logged, marked_via, marked_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(lecture_id, student_zprn) DO UPDATE SET
        student_name = excluded.student_name,
        department = excluded.department,
        division = excluded.division,
        status = excluded.status,
        experiments_completed = MAX(lab_presenty.experiments_completed, excluded.experiments_completed),
        observations_logged = MAX(lab_presenty.observations_logged, excluded.observations_logged),
        marked_via = excluded.marked_via,
        marked_at = excluded.marked_at
    `).run(lid, cleanZprn, String(studentName || cleanZprn), String(department || 'Engineering'), String(division || 'Div A'), normStatus, Number(experimentsCompleted || 0), obsCount, String(markedVia || 'Student Check-In'), now);
    return { lectureId: lid, studentZprn: cleanZprn, status: normStatus, markedAt: now };
  }

  getLecturePresentyReport(lectureId) {
    const l = this.db.prepare('SELECT * FROM lab_lectures WHERE id = ?').get(Number(lectureId));
    if (!l) return null;
    const explicit = this.db.prepare('SELECT * FROM lab_presenty WHERE lecture_id = ?').all(l.id);
    const expMap = {};
    explicit.forEach((p) => { expMap[p.student_zprn] = p; });
    const students = this.db.prepare("SELECT zprn, full_name, department, division FROM zprn_accounts WHERE role = 'student' ORDER BY zprn ASC").all();
    const obsByPrn = {};
    this.db.prepare('SELECT prn, COUNT(*) AS c FROM observations WHERE prn IS NOT NULL GROUP BY prn').all().forEach((o) => { obsByPrn[o.prn] = o.c; });

    const seen = new Set();
    const rows = [];
    students.forEach((s) => {
      seen.add(s.zprn);
      const p = expMap[s.zprn];
      rows.push({
        zprn: s.zprn,
        studentName: p ? p.student_name : s.full_name,
        department: p ? p.department : s.department,
        division: p ? p.division : s.division,
        status: p ? p.status : 'Absent',
        experimentsCompleted: p ? p.experiments_completed : 0,
        observationsLogged: Math.max(p ? p.observations_logged : 0, obsByPrn[s.zprn] || 0),
        markedVia: p ? p.marked_via : 'Not Checked In',
        markedAt: p ? p.marked_at : ''
      });
    });
    explicit.forEach((p) => {
      if (!seen.has(p.student_zprn)) {
        rows.push({
          zprn: p.student_zprn, studentName: p.student_name, department: p.department, division: p.division,
          status: p.status, experimentsCompleted: p.experiments_completed, observationsLogged: p.observations_logged,
          markedVia: p.marked_via, markedAt: p.marked_at
        });
      }
    });
    const presentCount = rows.filter((r) => r.status === 'Present').length;
    const totalStudents = rows.length;
    return {
      lecture: {
        id: l.id, title: l.title, department: l.department, division: l.division,
        experimentId: l.experiment_id || '', lectureDate: l.lecture_date, timeSlot: l.time_slot,
        teacherZprn: l.teacher_zprn, teacherName: l.teacher_name, attendanceCode: l.attendance_code
      },
      rows,
      summary: {
        totalStudents,
        presentCount,
        absentCount: Math.max(0, totalStudents - presentCount),
        attendancePct: totalStudents ? Math.round((presentCount / totalStudents) * 100) : 0
      }
    };
  }

  bulkMarkStudentPresenty(lectureId, status, markedVia) {
    const lid = Number(lectureId);
    const l = this.db.prepare('SELECT id FROM lab_lectures WHERE id = ?').get(lid);
    if (!l) return 0;
    const students = this.db.prepare("SELECT zprn, full_name, department, division FROM zprn_accounts WHERE role = 'student'").all();
    this.db.exec('BEGIN');
    try {
      for (const s of students) {
        this.markStudentPresenty({
          lectureId: lid,
          studentZprn: s.zprn,
          studentName: s.full_name,
          department: s.department,
          division: s.division,
          status: status === 'Absent' ? 'Absent' : 'Present',
          markedVia: markedVia || 'Bulk Roll Call'
        });
      }
      this.db.exec('COMMIT');
      return students.length;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  deleteLabLecture(lectureId) {
    const lid = Number(lectureId);
    this.db.prepare('DELETE FROM lab_presenty WHERE lecture_id = ?').run(lid);
    const info = this.db.prepare('DELETE FROM lab_lectures WHERE id = ?').run(lid);
    return info.changes > 0;
  }

  getZprnSession(token) {
    if (!token) return null;
    const sess = this.db.prepare('SELECT zprn, expires_at FROM zprn_sessions WHERE token = ?').get(String(token));
    if (!sess) return null;
    if (sess.expires_at <= Date.now()) {
      this.db.prepare('DELETE FROM zprn_sessions WHERE token = ?').run(String(token));
      return null;
    }
    if (String(sess.zprn).startsWith('ADMIN:')) {
      return { zprn: sess.zprn.slice(6), fullName: 'ZCOER Principal / Admin Console', department: 'Administration', division: 'Admin', role: 'admin', approvalStatus: 'approved' };
    }
    const row = this.db.prepare('SELECT zprn, full_name, department, division, role, approval_status, email, subjects, must_change_password FROM zprn_accounts WHERE zprn = ?').get(sess.zprn);
    if (!row) return null;
    if ((row.role === 'teacher' || row.role === 'faculty') && row.approval_status !== 'approved') return null;
    return {
      zprn: row.zprn,
      fullName: row.full_name,
      department: row.department,
      division: row.division,
      role: row.role,
      approvalStatus: row.approval_status || 'approved',
      email: row.email || '',
      subjects: row.subjects || '',
      mustChangePassword: Boolean(row.must_change_password)
    };
  }

  deleteZprnSession(token) {
    if (!token) return;
    this.db.prepare('DELETE FROM zprn_sessions WHERE token = ?').run(String(token));
  }

  changeZprnPassword(zprn, oldPassword, newPassword) {
    const cleanZprn = String(zprn || '').trim().toUpperCase();
    if (!newPassword || String(newPassword).length < 6) throw new Error('New password must be at least 6 characters.');
    const row = this.db.prepare('SELECT * FROM zprn_accounts WHERE zprn = ?').get(cleanZprn);
    if (!row || !verifyPassword(oldPassword, row.password_hash)) return false;
    this.db.prepare('UPDATE zprn_accounts SET password_hash = ?, must_change_password = 0 WHERE zprn = ?').run(hashPassword(newPassword), cleanZprn);
    return true;
  }

  listZprnRoster() {
    return this.db.prepare('SELECT zprn, full_name, department, division, role, created_at FROM zprn_accounts ORDER BY role DESC, zprn ASC').all().map((r) => ({
      zprn: r.zprn,
      fullName: r.full_name,
      department: r.department,
      division: r.division,
      role: r.role,
      createdAt: r.created_at
    }));
  }

  bulkUpsertZprnAccounts(records) {
    if (!Array.isArray(records)) throw new Error('accounts array is required');
    const results = [];
    this.db.exec('BEGIN');
    try {
      for (const rec of records) {
        if (!rec || !rec.zprn || !rec.password) continue;
        results.push(this.upsertZprnAccount(rec));
      }
      this.db.exec('COMMIT');
      return results;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  importRosterCsvText(csvText) {
    const lines = String(csvText || '').trim().split(/\r?\n/).filter(Boolean);
    const records = [];
    for (let i = 0; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      if (i === 0 && cols[0].toLowerCase() === 'zprn') continue;
      const [zprn, fullName, department, division, role, password] = cols;
      if (!zprn || !password) continue;
      records.push({ zprn, fullName, department, division, role: role || 'student', password, mustChangePassword: true });
    }
    return this.bulkUpsertZprnAccounts(records);
  }

  deleteZprnAccount(zprn) {
    const cleanZprn = String(zprn || '').trim().toUpperCase();
    if (!cleanZprn || cleanZprn === 'FAC-ZCOER-01') {
      throw new Error('Cannot remove primary coordinator account.');
    }
    this.db.prepare('DELETE FROM zprn_sessions WHERE zprn = ?').run(cleanZprn);
    const info = this.db.prepare('DELETE FROM zprn_accounts WHERE zprn = ?').run(cleanZprn);
    return info.changes > 0;
  }

  addObservation(entry) {
    const createdAt = entry.created_at || new Date().toISOString();
    const stmt = this.db.prepare(`
      INSERT INTO observations (exp_id, student_name, prn, owner_uid, payload_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const info = stmt.run(
      String(entry.exp_id || 'unknown'),
      entry.student_name || null,
      entry.prn || null,
      entry.owner_uid || null,
      JSON.stringify(entry.payload || {}),
      createdAt
    );
    return {
      id: Number(info.lastInsertRowid),
      exp_id: String(entry.exp_id || 'unknown'),
      student_name: entry.student_name || null,
      prn: entry.prn || null,
      owner_uid: entry.owner_uid || null,
      payload: entry.payload || {},
      created_at: createdAt
    };
  }

  listObservations(expId, prn) {
    let rows;
    if (expId && prn) {
      rows = this.db.prepare('SELECT * FROM observations WHERE exp_id = ? AND prn = ? ORDER BY id DESC LIMIT 100').all(expId, prn);
    } else if (expId) {
      rows = this.db.prepare('SELECT * FROM observations WHERE exp_id = ? ORDER BY id DESC LIMIT 100').all(expId);
    } else if (prn) {
      rows = this.db.prepare('SELECT * FROM observations WHERE prn = ? ORDER BY id DESC LIMIT 100').all(prn);
    } else {
      rows = this.db.prepare('SELECT * FROM observations ORDER BY id DESC LIMIT 100').all();
    }
    return rows.map((r) => ({
      id: r.id,
      exp_id: r.exp_id,
      student_name: r.student_name,
      prn: r.prn,
      owner_uid: r.owner_uid,
      payload: JSON.parse(r.payload_json || '{}'),
      created_at: r.created_at
    }));
  }

  addNodalRequest(entry) {
    const createdAt = new Date().toISOString();
    const info = this.db
      .prepare('INSERT INTO nodal_requests (name, department, email, message, status, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(entry.name, entry.department || '', entry.email, entry.message, 'saved-on-pc', createdAt);
    return { id: Number(info.lastInsertRowid), ...entry, status: 'saved-on-pc', created_at: createdAt };
  }

  addBugReport(entry) {
    const createdAt = new Date().toISOString();
    const info = this.db
      .prepare('INSERT INTO bug_reports (exp_id, message, viewport, created_at) VALUES (?, ?, ?, ?)')
      .run(entry.exp_id || 'general', entry.message, entry.viewport || '', createdAt);
    return { id: Number(info.lastInsertRowid), ...entry, created_at: createdAt };
  }

  addRating(entry) {
    const createdAt = new Date().toISOString();
    const info = this.db
      .prepare('INSERT INTO experiment_ratings (exp_id, rating, comment, created_at) VALUES (?, ?, ?, ?)')
      .run(entry.exp_id || 'general', entry.rating, entry.comment || '', createdAt);
    return { id: Number(info.lastInsertRowid), ...entry, created_at: createdAt };
  }

  getCache(key) {
    const row = this.db.prepare('SELECT value_json, expires_at FROM pc_cache_entries WHERE cache_key = ?').get(key);
    if (!row) return null;
    if (row.expires_at <= Date.now()) {
      this.db.prepare('DELETE FROM pc_cache_entries WHERE cache_key = ?').run(key);
      return null;
    }
    return JSON.parse(row.value_json);
  }

  setCache(key, value, ttlSeconds) {
    const expiresAt = Date.now() + ttlSeconds * 1000;
    this.db.prepare(`
      INSERT INTO pc_cache_entries (cache_key, value_json, expires_at)
      VALUES (?, ?, ?)
      ON CONFLICT(cache_key) DO UPDATE SET value_json = excluded.value_json, expires_at = excluded.expires_at
    `).run(key, JSON.stringify(value), expiresAt);
  }

  deleteCache(key) {
    this.db.prepare('DELETE FROM pc_cache_entries WHERE cache_key = ?').run(key);
  }

  flushCache() {
    this.db.exec('DELETE FROM pc_cache_entries');
  }

  incrementCounter(key) {
    const now = new Date().toISOString();
    this.db.prepare(`
      INSERT INTO telemetry_counters (counter_key, count, updated_at)
      VALUES (?, 1, ?)
      ON CONFLICT(counter_key) DO UPDATE SET count = count + 1, updated_at = excluded.updated_at
    `).run(key, now);
    const row = this.db.prepare('SELECT count FROM telemetry_counters WHERE counter_key = ?').get(key);
    return row ? row.count : 1;
  }

  getCounts() {
    const obs = this.db.prepare('SELECT COUNT(*) AS c FROM observations').get().c;
    const nodal = this.db.prepare('SELECT COUNT(*) AS c FROM nodal_requests').get().c;
    const bugs = this.db.prepare('SELECT COUNT(*) AS c FROM bug_reports').get().c;
    const ratings = this.db.prepare('SELECT COUNT(*) AS c FROM experiment_ratings').get().c;
    const cacheKeys = this.db.prepare('SELECT COUNT(*) AS c FROM pc_cache_entries').get().c;
    const accounts = this.db.prepare('SELECT COUNT(*) AS c FROM zprn_accounts').get().c;
    const lectures = this.db.prepare('SELECT COUNT(*) AS c FROM lab_lectures').get().c;
    const presenty = this.db.prepare("SELECT COUNT(*) AS c FROM lab_presenty WHERE status = 'Present'").get().c;
    return { observations: obs, nodalRequests: nodal, bugReports: bugs, ratings, cacheKeys, accounts, lectures, presenty };
  }

  exportBackup() {
    return {
      exportedAt: new Date().toISOString(),
      app: 'zcoer-virtual-labs',
      observations: this.listObservations(null),
      nodalRequests: this.db.prepare('SELECT * FROM nodal_requests ORDER BY id DESC').all(),
      bugReports: this.db.prepare('SELECT * FROM bug_reports ORDER BY id DESC').all(),
      ratings: this.db.prepare('SELECT * FROM experiment_ratings ORDER BY id DESC').all()
    };
  }

  importBackup(backup) {
    if (!backup || typeof backup !== 'object') throw new Error('Invalid backup object.');
    let imported = 0;
    if (Array.isArray(backup.observations)) {
      for (const o of backup.observations.slice(0, 200)) {
        this.addObservation({
          exp_id: o.exp_id || o.expId || 'restored',
          student_name: o.student_name,
          prn: o.prn,
          payload: o.payload || {},
          created_at: o.created_at
        });
        imported++;
      }
    }
    return { imported };
  }

  getDbPath() {
    return DB_PATH;
  }
}

module.exports = new LocalDatabase();
