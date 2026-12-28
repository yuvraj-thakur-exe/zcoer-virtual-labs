/**
 * ZCOER Virtual Labs — Lightweight View Transitions & Reduced-Motion Helper
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  function prefersReducedMotion() {
    try {
      return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch {
      return false;
    }
  }

  function transitionUpdate(fn) {
    if (typeof fn !== 'function') return;
    if (prefersReducedMotion() || typeof document.startViewTransition !== 'function') {
      fn();
      return;
    }
    try {
      document.startViewTransition(() => { fn(); });
    } catch {
      fn();
    }
  }

  ZCOER.motion = {
    init: function () {},
    transitionUpdate,
    syncMorphContainer: function () {}
  };
})(window);
