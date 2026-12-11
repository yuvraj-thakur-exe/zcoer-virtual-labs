/**
 * ZCOER Virtual Labs — HiDPI Canvas Utility with Responsive Resize Support
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  ZCOER.canvas = {
    setup: function (canvas, logicalW, logicalH) {
      const dpr = Math.min(global.devicePixelRatio || 1, 2.5);
      canvas.width = Math.round(logicalW * dpr);
      canvas.height = Math.round(logicalH * dpr);
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { ctx, W: logicalW, H: logicalH, isDark: document.documentElement.getAttribute('data-theme') === 'dark' };
    },
    palette: function (isDark) {
      return {
        bg: isDark ? '#0f172a' : '#ffffff',
        fg: isDark ? '#f1f5f9' : '#0f172a',
        muted: isDark ? '#94a3b8' : '#64748b',
        grid: isDark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.07)'
      };
    },
    bindLifecycle: function (drawFn, cleanupExtra) {
      let timer = null;
      const onResize = () => {
        clearTimeout(timer);
        timer = setTimeout(drawFn, 80);
      };
      const onTheme = () => drawFn();
      global.addEventListener('resize', onResize);
      global.addEventListener('zcoer-theme-changed', onTheme);
      return function () {
        clearTimeout(timer);
        global.removeEventListener('resize', onResize);
        global.removeEventListener('zcoer-theme-changed', onTheme);
        if (typeof cleanupExtra === 'function') cleanupExtra();
      };
    }
  };
})(window);
