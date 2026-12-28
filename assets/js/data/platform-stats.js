/**
 * ZCOER Virtual Labs — Single Canonical Source of Truth for Platform Metrics
 * Synced automatically by scripts/build-indexes.js
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  ZCOER.platformStats = {
    totalLabs: 2216,
    interactiveCount: 15,
    instituteCount: 16,
    consortiumCount: 2185,
    suiteCount: 241,
    disciplineCount: 8,
    branchCount: 11,
    categoryCount: 38,
    compilerEnvs: 57,
    localCompilerEnvs: 5,
    liveUrl: 'https://zcoer-virtual-lab.web.app'
  };

  ZCOER.vlabStats = {
    disciplineCount: ZCOER.platformStats.disciplineCount,
    labCount: ZCOER.platformStats.suiteCount,
    experimentCount: ZCOER.platformStats.consortiumCount
  };

  ZCOER.applyCanonicalStats = function (root, overrideStats) {
    const scope = root || document;
    const s = Object.assign({}, ZCOER.platformStats, overrideStats || {});
    scope.querySelectorAll('[data-stat]').forEach((el) => {
      const k = el.getAttribute('data-stat');
      if (k && s[k] !== undefined && s[k] !== null) {
        el.textContent = typeof s[k] === 'number' ? s[k].toLocaleString() : String(s[k]);
      }
    });
  };
})(window);
