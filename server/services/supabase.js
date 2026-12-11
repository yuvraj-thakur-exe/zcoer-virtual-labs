/**
 * Phase 3: PC-First Storage Service (Local SQLite Primary + Optional Supabase Sync)
 * Saves all observations, requests, feedback, and ratings directly to data/zcoer-vlabs.db on PC.
 * Mirrors to Supabase Postgres ONLY if SUPABASE_URL + credentials are explicitly configured.
 */
const { createClient } = require('@supabase/supabase-js');
const config = require('../config');
const localDb = require('./local-db');

class StorageService {
  constructor() {
    this.client = null;
    this.mode = 'pc-sqlite-primary';
    this.lastError = null;

    if (config.supabase.url && (config.supabase.serviceRoleKey || config.supabase.publishableKey)) {
      try {
        const key = config.supabase.serviceRoleKey || config.supabase.publishableKey;
        this.client = createClient(config.supabase.url, key, {
          auth: { persistSession: false, autoRefreshToken: false }
        });
        this.mode = 'pc-sqlite+supabase-cloud';
      } catch (err) {
        this.lastError = err.message;
        this.mode = 'pc-sqlite-primary';
      }
    }
  }

  async addObservation(record) {
    const saved = localDb.addObservation({
      exp_id: record.expId,
      student_name: record.studentName,
      prn: record.prn,
      owner_uid: record.ownerUid,
      payload: record.payload
    });

    let cloudSynced = false;
    if (this.client) {
      try {
        const { error } = await this.client.from('lab_observations').insert({
          exp_id: saved.exp_id,
          student_name: saved.student_name,
          prn: saved.prn,
          owner_uid: saved.owner_uid,
          payload: saved.payload
        });
        if (!error) cloudSynced = true;
        else this.lastError = error.message;
      } catch (err) {
        this.lastError = err.message;
      }
    }

    return { storage: cloudSynced ? 'pc-sqlite+supabase' : 'pc-sqlite', row: saved };
  }

  async listObservations(expId, prn) {
    const rows = localDb.listObservations(expId, prn);
    return { storage: 'pc-sqlite', rows };
  }

  async addNodalRequest(reqBody) {
    const row = localDb.addNodalRequest({
      name: String(reqBody.name || '').trim(),
      department: String(reqBody.department || '').trim(),
      email: String(reqBody.email || '').trim(),
      message: String(reqBody.message || '').trim()
    });

    if (this.client) {
      try {
        await this.client.from('nodal_requests').insert({
          name: row.name,
          department: row.department,
          email: row.email,
          message: row.message,
          status: row.status
        });
      } catch (err) {
        this.lastError = err.message;
      }
    }
    return { storage: 'pc-sqlite', row };
  }

  async addBugReport(reqBody) {
    const row = localDb.addBugReport({
      exp_id: String(reqBody.expId || 'general'),
      message: String(reqBody.message || '').trim(),
      viewport: String(reqBody.viewport || '')
    });

    if (this.client) {
      try {
        await this.client.from('bug_reports').insert({
          exp_id: row.exp_id,
          message: row.message,
          viewport: row.viewport
        });
      } catch (err) {
        this.lastError = err.message;
      }
    }
    return { storage: 'pc-sqlite', row };
  }

  async addRating(reqBody) {
    const ratingVal = Math.max(1, Math.min(5, Number(reqBody.rating || 5)));
    const row = localDb.addRating({
      exp_id: String(reqBody.expId || 'general'),
      rating: ratingVal,
      comment: String(reqBody.comment || '')
    });

    if (this.client) {
      try {
        await this.client.from('experiment_ratings').insert({
          exp_id: row.exp_id,
          rating: row.rating,
          comment: row.comment
        });
      } catch (err) {
        this.lastError = err.message;
      }
    }
    return { storage: 'pc-sqlite', row };
  }

  getStatus() {
    return {
      configured: Boolean(config.supabase.url),
      mode: this.mode,
      sqlitePath: 'data/zcoer-vlabs.db',
      migrationFile: 'supabase/migrations/0001_zcoer_vlabs_core.sql',
      localCounts: localDb.getCounts(),
      lastError: this.lastError
    };
  }
}

module.exports = new StorageService();
