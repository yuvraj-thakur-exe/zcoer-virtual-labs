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
    `);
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
      INSERT OR IGNORE INTO zprn_accounts (zprn, full_name, department, division, role, password_hash, must_change_password, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?)
    `);
    for (const a of starterAccounts) {
      stmt.run(a.zprn, a.fullName, a.department, a.division, a.role, hashPassword(a.pass), now);
    }
  }

  upsertZprnAccount({ zprn, fullName, department, division, role, password, mustChangePassword }) {
    const cleanZprn = String(zprn || '').trim().toUpperCase();
    if (!cleanZprn || !password) throw new Error('zprn and password are required');
    const now = new Date().toISOString();
    const pwHash = hashPassword(password);
    this.db.prepare(`
      INSERT INTO zprn_accounts (zprn, full_name, department, division, role, password_hash, must_change_password, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(zprn) DO UPDATE SET
        full_name = excluded.full_name,
        department = excluded.department,
        division = excluded.division,
        role = excluded.role,
        password_hash = excluded.password_hash,
        must_change_password = excluded.must_change_password
    `).run(
      cleanZprn,
      String(fullName || cleanZprn).trim(),
      String(department || 'Engineering').trim(),
      String(division || 'Div A').trim(),
      role === 'faculty' ? 'faculty' : 'student',
      pwHash,
      mustChangePassword ? 1 : 0,
      now
    );
    return { zprn: cleanZprn, fullName: fullName || cleanZprn, department: department || 'Engineering', division: division || 'Div A', role: role === 'faculty' ? 'faculty' : 'student' };
  }

  authenticateZprn(zprn, password) {
    this.db.prepare('DELETE FROM zprn_sessions WHERE expires_at <= ?').run(Date.now());
    const cleanZprn = String(zprn || '').trim().toUpperCase();
    const row = this.db.prepare('SELECT * FROM zprn_accounts WHERE zprn = ?').get(cleanZprn);
    if (!row || !verifyPassword(password, row.password_hash)) return null;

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
        mustChangePassword: Boolean(row.must_change_password)
      }
    };
  }

  getZprnSession(token) {
    if (!token) return null;
    const sess = this.db.prepare('SELECT zprn, expires_at FROM zprn_sessions WHERE token = ?').get(String(token));
    if (!sess) return null;
    if (sess.expires_at <= Date.now()) {
      this.db.prepare('DELETE FROM zprn_sessions WHERE token = ?').run(String(token));
      return null;
    }
    const row = this.db.prepare('SELECT zprn, full_name, department, division, role, must_change_password FROM zprn_accounts WHERE zprn = ?').get(sess.zprn);
    if (!row) return null;
    return {
      zprn: row.zprn,
      fullName: row.full_name,
      department: row.department,
      division: row.division,
      role: row.role,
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
    return { observations: obs, nodalRequests: nodal, bugReports: bugs, ratings, cacheKeys, accounts };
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
