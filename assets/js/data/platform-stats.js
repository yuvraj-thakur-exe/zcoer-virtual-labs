/**
 * ZCOER Virtual Labs — Single Canonical Source of Truth for Platform Metrics
 * Synced automatically by scripts/build-indexes.js
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  ZCOER.platformStats = {
    totalLabs: 2469,
    interactiveCount: 16,
    instituteCount: 17,
    consortiumCount: 2436,
    suiteCount: 271,
    disciplineCount: 10,
    branchCount: 12,
    categoryCount: 43,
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
