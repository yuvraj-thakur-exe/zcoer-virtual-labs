/**
 * ZCOER Virtual Labs — Zero-Login Local-First Persistent Student Storage
 * Stores Observations, Notes, Step Checklists, Completion, Bookmarks & Recent locally on device
 * with in-memory fast reads, cross-tab sync, bounded history, and quota-warning banner.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  const STATE_KEY = 'zcoer_vl_student_state_v1';
  const MAX_RECENT = 25;
  const MAX_OBS_PER_LAB = 250;

  const DEFAULT_STATE = {
    profile: { name: '', prn: '', department: 'Computer Engineering', division: '' },
    completed: {},
    observations: {},
    notes: {},
    results: {},
    stepChecks: {},
    feedback: [],
    bookmarks: {},
    recent: []
  };

  let memState = null;

  function cloneEmpty() {
    return {
      profile: Object.assign({}, DEFAULT_STATE.profile),
      completed: {},
      observations: {},
      notes: {},
      results: {},
      stepChecks: {},
      feedback: [],
      bookmarks: {},
      recent: []
    };
  }

  function showQuotaWarning() {
    if (global.__zcoerQuotaWarned || typeof document === 'undefined' || !document.body) return;
    global.__zcoerQuotaWarned = true;
    const bar = document.createElement('div');
    bar.role = 'alert';
    bar.style.cssText = 'position:fixed;bottom:16px;right:16px;z-index:200;max-width:360px;padding:12px 16px;border-radius:10px;background:#FEF3C7;color:#92400E;border:1px solid #F59E0B;font-size:13px;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,0.16);display:flex;gap:10px;align-items:center;';
    bar.innerHTML = '<span>Browser storage is nearly full. Export a backup (.json) from the Report tab to avoid losing observations.</span>';
    const cls = document.createElement('button');
    cls.type = 'button';
    cls.textContent = 'Dismiss';
    cls.style.cssText = 'border:1px solid #D97706;background:#FFFBEB;color:#92400E;border-radius:6px;padding:4px 8px;font-size:12px;font-weight:700;cursor:pointer;flex-shrink:0;';
    cls.onclick = () => bar.remove();
    bar.appendChild(cls);
    document.body.appendChild(bar);
  }

  function load(forceRead) {
    if (memState && !forceRead) return memState;
    try {
      const raw = localStorage.getItem(STATE_KEY);
      const p = raw ? JSON.parse(raw) : {};
      memState = {
        profile: Object.assign({}, DEFAULT_STATE.profile, p.profile || {}),
        completed: p.completed || {},
        observations: p.observations || {},
        notes: p.notes || {},
        results: p.results || {},
        stepChecks: p.stepChecks || {},
        feedback: Array.isArray(p.feedback) ? p.feedback : [],
        bookmarks: p.bookmarks || {},
        recent: Array.isArray(p.recent) ? p.recent : []
      };
      return memState;
    } catch {
      memState = cloneEmpty();
      return memState;
    }
  }

  function save(state) {
    memState = state;
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch {
      showQuotaWarning();
    }
  }

  if (global.addEventListener) {
    global.addEventListener('storage', (e) => {
      if (e.key === STATE_KEY) {
        load(true);
        global.dispatchEvent(new CustomEvent('zcoer-storage-sync'));
      }
    });
  }

  ZCOER.storage = {
    getState: () => load(false),
    setProfile: function (profile) {
      const s = load();
      s.profile = Object.assign({}, s.profile, profile);
      save(s);
      return s.profile;
    },
    getObservations: function (expId) { return load().observations[expId] || []; },
    addObservation: function (expId, row) {
      const s = load();
      if (!s.observations[expId]) s.observations[expId] = [];
      if (s.observations[expId].length >= MAX_OBS_PER_LAB) {
        s.observations[expId].shift();
      }
      s.observations[expId].push(Object.assign({ recordedAt: new Date().toLocaleTimeString() }, row));
      save(s);
      return s.observations[expId];
    },
    clearObservations: function (expId) {
      const s = load();
      s.observations[expId] = [];
      save(s);
    },
    removeObservation: function (expId, index) {
      const s = load();
      const rows = s.observations[expId];
      if (Array.isArray(rows) && index >= 0 && index < rows.length) {
        rows.splice(index, 1);
        save(s);
      }
      return s.observations[expId] || [];
    },
    getNote: function (expId) { return load().notes[expId] || ''; },
    setNote: function (expId, txt) {
      const s = load();
      s.notes[expId] = txt;
      save(s);
    },
    getResult: function (expId) { return load().results[expId] || ''; },
    setResult: function (expId, txt) {
      const s = load();
      s.results[expId] = txt;
      save(s);
    },
    getStepChecks: function (expId) { return load().stepChecks[expId] || {}; },
    toggleStepCheck: function (expId, key) {
      const s = load();
      if (!s.stepChecks[expId]) s.stepChecks[expId] = {};
      if (s.stepChecks[expId][key]) delete s.stepChecks[expId][key];
      else s.stepChecks[expId][key] = true;
      save(s);
      return s.stepChecks[expId];
    },
    resetStepChecks: function (expId) {
      const s = load();
      delete s.stepChecks[expId];
      save(s);
    },
    isCompleted: function (expId) { return Boolean(load().completed[expId]); },
    toggleCompleted: function (expId) {
      const s = load();
      if (s.completed[expId]) delete s.completed[expId];
      else s.completed[expId] = new Date().toISOString();
      save(s);
      return Boolean(s.completed[expId]);
    },
    getCompletedCount: function () { return Object.keys(load().completed).length; },
    getTotalObservationCount: function () {
      const obs = load().observations || {};
      return Object.values(obs).reduce((acc, rows) => acc + (Array.isArray(rows) ? rows.length : 0), 0);
    },
    isBookmarked: function (id) { return Boolean(load().bookmarks[id]); },
    toggleBookmark: function (item) {
      const s = load();
      if (s.bookmarks[item.id]) delete s.bookmarks[item.id];
      else s.bookmarks[item.id] = Object.assign({ savedAt: new Date().toISOString() }, item);
      save(s);
      return Boolean(s.bookmarks[item.id]);
    },
    getBookmarks: function () { return Object.values(load().bookmarks); },
    recordRecent: function (item) {
      if (!item || !item.id) return;
      const s = load();
      s.recent = [Object.assign({ openedAt: new Date().toISOString() }, item)].concat(
        (s.recent || []).filter((r) => r.id !== item.id)
      ).slice(0, MAX_RECENT);
      save(s);
    },
    getRecent: function () { return load().recent || []; },
    addFeedback: function (entry) {
      const s = load();
      s.feedback.push(Object.assign({ createdAt: new Date().toISOString() }, entry));
      if (s.feedback.length > 50) s.feedback.shift();
      save(s);
      return s.feedback;
    },
    getFeedbackFor: function (expId) {
      return (load().feedback || []).filter((f) => f && f.expId === expId);
    },
    importState: function (nextState) {
      if (!nextState || typeof nextState !== 'object') return;
      save({
        profile: Object.assign({}, DEFAULT_STATE.profile, nextState.profile || {}),
        completed: nextState.completed || {},
        observations: nextState.observations || {},
        notes: nextState.notes || {},
        results: nextState.results || {},
        stepChecks: nextState.stepChecks || {},
        feedback: Array.isArray(nextState.feedback) ? nextState.feedback : [],
        bookmarks: nextState.bookmarks || {},
        recent: Array.isArray(nextState.recent) ? nextState.recent.slice(0, MAX_RECENT) : []
      });
    }
  };
})(window);
