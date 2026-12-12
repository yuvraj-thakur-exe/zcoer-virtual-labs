/**
 * ZCOER Virtual Labs — HiDPI Canvas Utility with Calibrated Instrument Palette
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
      let cs = null;
      try { cs = global.getComputedStyle(document.documentElement); } catch (e) {}
      const readVar = (name, fb) => (cs ? (cs.getPropertyValue(name).trim() || fb) : fb);
      return {
        bg: isDark ? '#0F172A' : '#FFFFFF',
        fg: isDark ? '#F1F5F9' : '#0F172A',
        muted: isDark ? '#94A3B8' : '#64748B',
        grid: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.065)',
        primary: readVar('--primary', isDark ? '#3B82F6' : '#1D4ED8'),
        accent: readVar('--accent', isDark ? '#14B8A6' : '#0F766E'),
        tertiary: readVar('--warning', isDark ? '#F59E0B' : '#B45309')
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
      global.addEventListener('zcoer-theme-change', onTheme);
      return function () {
        clearTimeout(timer);
        global.removeEventListener('resize', onResize);
        global.removeEventListener('zcoer-theme-change', onTheme);
        if (typeof cleanupExtra === 'function') cleanupExtra();
      };
    }
  };
})(window);
