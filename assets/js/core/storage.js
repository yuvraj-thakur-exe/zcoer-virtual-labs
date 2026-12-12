/**
 * ZCOER Virtual Labs — Per-ZPRN Isolated Persistent Student Storage
 * Scopes Observations, Notes, Completion Progress, Bookmarks & Recent by logged-in ZPRN No.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  const GUEST_KEY = 'zcoer_vl_student_state_v1';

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

  function getActiveUser() {
    return ZCOER.auth ? ZCOER.auth.getUser() : null;
  }

  function stateKey() {
    const u = getActiveUser();
    return u && u.zprn ? `zcoer_vl_state_${u.zprn}` : GUEST_KEY;
  }

  function mergeUserProfile(profile) {
    const u = getActiveUser();
    if (!u) return profile;
    return Object.assign({}, profile, {
      name: u.fullName || profile.name,
      prn: u.zprn || profile.prn,
      department: u.department || profile.department,
      division: u.division || profile.division
    });
  }

  function load() {
    try {
      const raw = localStorage.getItem(stateKey());
      const p = raw ? JSON.parse(raw) : {};
      return {
        profile: mergeUserProfile(Object.assign({}, DEFAULT_STATE.profile, p.profile || {})),
        completed: p.completed || {},
        observations: p.observations || {},
        notes: p.notes || {},
        results: p.results || {},
        stepChecks: p.stepChecks || {},
        feedback: Array.isArray(p.feedback) ? p.feedback : [],
        bookmarks: p.bookmarks || {},
        recent: Array.isArray(p.recent) ? p.recent : []
      };
    } catch (e) {
      return {
        profile: mergeUserProfile(Object.assign({}, DEFAULT_STATE.profile)),
        completed: {}, observations: {}, notes: {}, results: {}, stepChecks: {}, feedback: [], bookmarks: {}, recent: []
      };
    }
  }

  function save(state) {
    try { localStorage.setItem(stateKey(), JSON.stringify(state)); } catch (e) {}
  }

  ZCOER.storage = {
    getState: load,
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
      ).slice(0, 8);
      save(s);
    },
    getRecent: function () { return load().recent || []; },
    addFeedback: function (entry) {
      const s = load();
      s.feedback.push(Object.assign({ createdAt: new Date().toISOString() }, entry));
      save(s);
      return s.feedback;
    },
    getFeedbackFor: function (expId) {
      return (load().feedback || []).filter((f) => f && f.expId === expId);
    },
    importState: function (nextState) {
      if (!nextState || typeof nextState !== 'object') return;
      save({
        profile: mergeUserProfile(Object.assign({}, DEFAULT_STATE.profile, nextState.profile || {})),
        completed: nextState.completed || {},
        observations: nextState.observations || {},
        notes: nextState.notes || {},
        results: nextState.results || {},
        stepChecks: nextState.stepChecks || {},
        feedback: Array.isArray(nextState.feedback) ? nextState.feedback : [],
        bookmarks: nextState.bookmarks || {},
        recent: Array.isArray(nextState.recent) ? nextState.recent : []
      });
    }
  };
})(window);
