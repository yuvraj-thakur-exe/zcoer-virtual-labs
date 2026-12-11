/**
 * ZCOER Virtual Labs — Light / Dark Theme Switcher
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  const KEY = 'zcoer_vl_theme';

  function preferred() {
    const saved = localStorage.getItem(KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    return global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function apply(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(KEY, theme);
    const btn = document.getElementById('themeToggleBtn');
    if (btn && ZCOER.icon) {
      btn.innerHTML = theme === 'dark' ? ZCOER.icon('sun', 18) : ZCOER.icon('moon', 18);
      btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    }
    global.dispatchEvent(new CustomEvent('zcoer-theme-change', { detail: { theme } }));
  }

  ZCOER.theme = {
    get: preferred,
    set: apply,
    toggle: function () {
      const curr = document.documentElement.getAttribute('data-theme') || preferred();
      apply(curr === 'dark' ? 'light' : 'dark');
    },
    init: function () { apply(preferred()); }
  };

  document.documentElement.setAttribute('data-theme', preferred());
})(window);
