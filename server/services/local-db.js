/**
 * PC-First Local SQLite Database (built-in Node.js node:sqlite)
 * Runs 100% locally on the user's PC at data/zcoer-vlabs.db with zero external database setup.
 */
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const config = require('../config');

const DB_PATH = path.join(config.dataDir, 'zcoer-vlabs.db');

class LocalDatabase {
  constructor() {
    if (!fs.existsSync(config.dataDir)) {
      fs.mkdirSync(config.dataDir, { recursive: true });
    }
    this.db = new DatabaseSync(DB_PATH);
    this._initSchema();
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

  listObservations(expId) {
    const rows = expId
      ? this.db.prepare('SELECT * FROM observations WHERE exp_id = ? ORDER BY id DESC LIMIT 100').all(expId)
      : this.db.prepare('SELECT * FROM observations ORDER BY id DESC LIMIT 100').all();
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
    return { observations: obs, nodalRequests: nodal, bugReports: bugs, ratings, cacheKeys };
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
