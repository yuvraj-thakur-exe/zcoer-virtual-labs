/**
 * ZCOER Virtual Labs — Persistent Student Storage (Observations, Notes, Progress, Bookmarks, Recent)
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  const STATE_KEY = 'zcoer_vl_student_state_v1';

  const DEFAULT_STATE = {
    profile: { name: '', prn: '', department: 'Computer Engineering', division: '' },
    completed: {},
    observations: {},
    notes: {},
    feedback: [],
    bookmarks: {},
    recent: []
  };

  function load() {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULT_STATE));
      const p = JSON.parse(raw);
      return {
        profile: Object.assign({}, DEFAULT_STATE.profile, p.profile || {}),
        completed: p.completed || {},
        observations: p.observations || {},
        notes: p.notes || {},
        feedback: Array.isArray(p.feedback) ? p.feedback : [],
        bookmarks: p.bookmarks || {},
        recent: Array.isArray(p.recent) ? p.recent : []
      };
    } catch (e) {
      return JSON.parse(JSON.stringify(DEFAULT_STATE));
    }
  }

  function save(state) {
    try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (e) {}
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
    getNote: function (expId) { return load().notes[expId] || ''; },
    setNote: function (expId, txt) {
      const s = load();
      s.notes[expId] = txt;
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
    }
  };
})(window);
