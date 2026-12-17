/**
 * ZCOER Virtual Labs — Liquid Glass Motion, Morphing Pill Indicators & View Transitions Engine
 * GPU-friendly optical spotlight, shape-morphing ambient aurora, and sliding pill geometry.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  function prefersReducedMotion() {
    try {
      return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch { return false; }
  }

  function transitionUpdate(fn) {
    if (typeof fn !== 'function') return;
    if (prefersReducedMotion() || typeof document.startViewTransition !== 'function') {
      fn();
      return;
    }
    try {
      document.startViewTransition(() => {
        fn();
      });
    } catch {
      fn();
    }
  }

  function mountAuroraMesh() {
    if (document.body && document.body.classList.contains('fs-page')) return;
    if (document.getElementById('zcAuroraStage')) return;
    const stage = document.createElement('div');
    stage.id = 'zcAuroraStage';
    stage.className = 'zc-aurora-stage';
    stage.setAttribute('aria-hidden', 'true');
    stage.innerHTML = `
      <div class="zc-aurora-orb zc-orb-1"></div>
      <div class="zc-aurora-orb zc-orb-2"></div>
      <div class="zc-aurora-orb zc-orb-3"></div>
    `;
    document.body.prepend(stage);
  }

  function wireSpotlight() {
    if (prefersReducedMotion()) return;
    if (global.__zcSpotlightBound) return;
    global.__zcSpotlightBound = true;

    const SEL = '.glass-card, .card, .how-step, .feature-card, .stat-card, .bento-tile';
    document.addEventListener('pointermove', (e) => {
      const card = e.target && e.target.closest ? e.target.closest(SEL) : null;
      if (!card) return;
      const r = card.getBoundingClientRect();
      if (!r.width || !r.height) return;
      card.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(1)}px`);
      card.style.setProperty('--my', `${(e.clientY - r.top).toFixed(1)}px`);
    }, { passive: true });
  }

  function syncMorphContainer(container) {
    if (!container || container.offsetParent === null) return;
    const active = container.querySelector('.filter-pill.active, .morph-tab.active');
    let glider = container.querySelector(':scope > .morph-glider');
    if (!active || active.offsetParent === null) {
      if (glider) glider.style.opacity = '0';
      return;
    }
    if (!container.classList.contains('morph-group')) {
      container.classList.add('morph-group');
    }
    if (!glider) {
      glider = document.createElement('span');
      glider.className = 'morph-glider';
      glider.setAttribute('aria-hidden', 'true');
      container.prepend(glider);
    }
    const left = active.offsetLeft;
    const top = active.offsetTop;
    const w = active.offsetWidth;
    const h = active.offsetHeight;
    if (w > 0 && h > 0) {
      glider.style.width = `${w}px`;
      glider.style.height = `${h}px`;
      glider.style.transform = `translate3d(${left}px, ${top}px, 0)`;
      glider.style.opacity = '1';
    }
  }

  function wireMorphTabs() {
    const syncAll = () => {
      document.querySelectorAll('.filter-pills, .morph-tabs').forEach(syncMorphContainer);
    };
    syncAll();
    requestAnimationFrame(syncAll);
    setTimeout(syncAll, 120);

    if (!global.__zcMorphObserver) {
      global.__zcMorphObserver = new MutationObserver(() => {
        requestAnimationFrame(syncAll);
      });
      global.__zcMorphObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'style']
      });
      global.addEventListener('resize', () => requestAnimationFrame(syncAll), { passive: true });
    }
  }

  function wireScrollReveals() {
    const nodes = document.querySelectorAll('[data-reveal]');
    if (!nodes.length) return;
    if (prefersReducedMotion() || typeof global.IntersectionObserver !== 'function') {
      nodes.forEach((n) => n.classList.add('is-revealed'));
      return;
    }
    const vh = global.innerHeight || 900;
    const io = new global.IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.remove('zc-reveal-pending');
          en.target.classList.add('is-revealed');
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.04, rootMargin: '0px 0px -16px 0px' });
    nodes.forEach((n) => {
      const r = n.getBoundingClientRect();
      if (r.top > vh * 0.95) {
        n.classList.add('zc-reveal-pending');
        io.observe(n);
      } else {
        n.classList.add('is-revealed');
      }
    });
  }

  function init() {
    mountAuroraMesh();
    wireSpotlight();
    wireMorphTabs();
    wireScrollReveals();
  }

  ZCOER.transition = transitionUpdate;
  ZCOER.motion = { init, syncMorphTabs: wireMorphTabs, prefersReducedMotion };
})(window);
