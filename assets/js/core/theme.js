/**
 * ZCOER Virtual Labs — Architectural Light & Dark Theme Controller
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  const THEME_KEY = 'zcoer_vl_theme';
  const META_LIGHT = '#1D4ED8';
  const META_DARK = '#0B0F17';

  function preferredTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    return global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function updateMetaThemeColor(theme) {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? META_DARK : META_LIGHT);
  }

  function apply(theme) {
    const nextTheme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', nextTheme);
    document.documentElement.removeAttribute('data-palette');
    localStorage.setItem(THEME_KEY, nextTheme);
    updateMetaThemeColor(nextTheme);

    const btn = document.getElementById('themeToggleBtn');
    if (btn && ZCOER.icon) {
      btn.innerHTML = nextTheme === 'dark' ? ZCOER.icon('sun', 17) : ZCOER.icon('moon', 17);
      btn.setAttribute('aria-label', nextTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
      btn.setAttribute('title', nextTheme === 'dark' ? 'Light mode' : 'Dark mode');
    }
    global.dispatchEvent(new CustomEvent('zcoer-theme-change', { detail: { theme: nextTheme } }));
  }

  ZCOER.theme = {
    get: preferredTheme,
    set: apply,
    toggle: function () {
      const curr = document.documentElement.getAttribute('data-theme') || preferredTheme();
      apply(curr === 'dark' ? 'light' : 'dark');
    },
    init: function () { apply(preferredTheme()); }
  };

  document.documentElement.setAttribute('data-theme', preferredTheme());
})(window);
