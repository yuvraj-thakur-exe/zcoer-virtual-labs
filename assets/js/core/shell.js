/**
 * ZCOER Virtual Labs — Unified Navigation Shell, Command Search & Footer
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function buildAuthPillHtml() {
    let profileName = '';
    try {
      const st = ZCOER.storage ? ZCOER.storage.getState() : null;
      profileName = st && st.profile && st.profile.name ? st.profile.name.trim() : '';
    } catch (e) {}
    const isFile = global.location && global.location.protocol === 'file:';
    const reportsHref = isFile ? 'login.html' : '/reports';
    return `<a href="${reportsHref}" class="pill-btn" aria-label="Open Portfolio and Lab Reports" title="Open Progress, Profile & Lab Attendance Log">
      ${ZCOER.icon('fileText', 15)}
      <span>${profileName ? escapeHtml(profileName.split(/\s+/)[0]) : 'Reports'}</span>
    </a>`;
  }

  function renderHeader(activePage) {
    const headerEl = document.getElementById('site-header');
    if (!headerEl) return;

    const isFile = global.location && global.location.protocol === 'file:';
    const links = [
      { id: 'home', href: isFile ? 'index.html' : '/', label: 'Portal', icon: 'compass' },
      { id: 'labs', href: isFile ? 'labs.html' : '/labs', label: 'Directory', icon: 'layers' },
      { id: 'lab', href: isFile ? 'simulation.html' : '/simulation', label: 'Workbench', icon: 'flask' },
      { id: 'compiler', href: isFile ? 'compiler.html' : '/compiler', label: 'Compiler', icon: 'code' }
    ];

    headerEl.className = 'site-header';
    headerEl.innerHTML = `
      <div class="container header-inner">
        <a href="index.html" class="brand-link" aria-label="ZCOER Virtual Labs Home">
          <span class="brand-crest-wrap">
            <img src="assets/images/zes-logo.png" alt="Zeal Education Society Pune Crest" class="brand-crest-img" />
            <img src="assets/images/vlabs-logo.png" alt="Virtual Labs MoE Logo" class="brand-crest-img" />
          </span>
          <span class="brand-text">
            <span class="brand-title">ZCOER <span class="brand-title-extra">Virtual </span>Labs</span>
            <span class="brand-subtitle">Zeal College of Engineering &amp; Research, Pune</span>
          </span>
        </a>

        <nav id="primaryNav" class="nav-links" aria-label="Primary Navigation">
          ${links.map((l) => `<a class="nav-link ${activePage === l.id ? 'active' : ''}" href="${l.href}">${ZCOER.icon(l.icon, 15)}<span>${l.label}</span></a>`).join('')}
        </nav>

        <div class="header-actions">
          <button id="cmdSearchBtn" type="button" class="pill-btn" aria-label="Search 2700+ experiments and labs">
            ${ZCOER.icon('search', 15)}
            <span>Search</span>
            <span class="kbd">Ctrl K</span>
          </button>
          <span id="headerAuthHost">${buildAuthPillHtml()}</span>
          <button id="themeToggleBtn" type="button" class="icon-btn" aria-label="Toggle theme"></button>
          <button id="mobileMenuBtn" type="button" class="icon-btn mobile-menu-btn" aria-label="Toggle menu">
            ${ZCOER.icon('menu', 17)}
          </button>
        </div>
      </div>
    `;

    const mobileBtn = document.getElementById('mobileMenuBtn');
    const navEl = document.getElementById('primaryNav');
    if (mobileBtn && navEl) mobileBtn.addEventListener('click', () => navEl.classList.toggle('mobile-open'));

    const themeBtn = document.getElementById('themeToggleBtn');
    if (themeBtn) themeBtn.addEventListener('click', () => ZCOER.theme.toggle());

    ZCOER.theme.init();

    if (ZCOER.offlinePc) ZCOER.offlinePc.init();
    initCommandSearch();

    if (!global._zcoerShellAuthBound) {
      global._zcoerShellAuthBound = true;
      const syncPill = () => {
        const authHost = document.getElementById('headerAuthHost');
        if (authHost) authHost.innerHTML = buildAuthPillHtml();
      };
      global.addEventListener('zcoer-auth-change', syncPill);
      global.addEventListener('zcoer-profile-change', syncPill);
    }
  }

  function renderFooter() {
    const footerEl = document.getElementById('site-footer');
    if (!footerEl) return;

    const stats = ZCOER.vlabStats || { disciplineCount: 11, labCount: 306, experimentCount: 2788 };

    footerEl.className = 'site-footer';
    footerEl.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div>
            <div class="brand-link" style="margin-bottom: 12px;">
              <span class="brand-crest-wrap">
                <img src="assets/images/zes-logo.png" alt="Zeal Education Society Pune Crest" class="brand-crest-img" />
                <img src="assets/images/iitb/iitb-logo.png" alt="IIT Bombay Virtual Labs Logo" class="brand-crest-img" />
                <img src="assets/images/iitb/vlabs-logo2.png" alt="MoE Virtual Labs Wordmark" class="brand-crest-img" />
              </span>
              <span class="brand-text">
                <span class="brand-title">ZCOER Virtual Labs</span>
                <span class="brand-subtitle">Autonomous | NAAC A+ | SPPU Affiliated</span>
              </span>
            </div>
            <p style="font-size:13px; color:var(--muted); max-width:340px; line-height:1.6;">
              Zeal Education Society's Zeal College of Engineering &amp; Research, Survey No. 39,
              Narhe-Dhayari Road, Narhe, Pune 411041, Maharashtra, India.
            </p>
          </div>
          <div>
            <h4 class="footer-head">Portal Navigation</h4>
            <ul class="footer-links">
              <li><a href="index.html">Institute Portal</a></li>
              <li><a href="labs.html">${stats.labCount} Labs (${stats.experimentCount.toLocaleString()} Exps)</a></li>
              <li><a href="labs.html?source=native">17 Interactive Simulators</a></li>
              <li><a href="labs.html?source=local-repo">17 MoE Institute Labs</a></li>
              <li><a href="compiler.html">Virtual Code Compiler (C/C++/Py/Java)</a></li>
              <li><a href="login.html">Progress, Reports &amp; Presenty</a></li>
            </ul>
          </div>
          <div>
            <h4 class="footer-head">Featured Benches</h4>
            <ul class="footer-links">
              <li><a href="simulation.html?exp=kirchhoff-kcl-kvl">KCL, KVL &amp; Thevenin Lab</a></li>
              <li><a href="simulation.html?exp=bst-graph">BST &amp; Dijkstra Graphs</a></li>
              <li><a href="simulation.html?exp=diode-opamp">Diode V-I &amp; Op-Amp</a></li>
              <li><a href="simulation.html?exp=fluid-bernoulli">Bernoulli Venturi Flow</a></li>
            </ul>
          </div>
          <div>
            <h4 class="footer-head">Ecosystem</h4>
            <ul class="footer-links">
              <li><a href="https://github.com/virtual-labs" target="_blank" rel="noopener">MoE Virtual Labs GitHub</a></li>
              <li><a href="https://iitb.vlabs.co.in/" target="_blank" rel="noopener">IIT Bombay Virtual Labs</a></li>
              <li><a href="https://iitb.vlabs.co.in/outreachportal/" target="_blank" rel="noopener">IITB Outreach Portal</a></li>
              <li><a href="https://vlabsdev.in/" target="_blank" rel="noopener">VLabsDev Portal</a></li>
              <li><a href="https://zcoer.in/" target="_blank" rel="noopener">ZCOER Official Website</a></li>
            </ul>
          </div>
        </div>
        <div class="footer-bottom">
          <span>ZCOER Virtual Labs &mdash; Open Engineering Laboratories (${stats.experimentCount.toLocaleString()} Experiments across ${stats.disciplineCount} Disciplines)</span>
          <span>Aligned with MoE Virtual Labs Phase-3</span>
        </div>
      </div>
    `;
  }

  function initCommandSearch() {
    let modal = document.getElementById('cmdModalBackdrop');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cmdModalBackdrop';
      modal.className = 'modal-backdrop';
      modal.innerHTML = `
        <div class="modal-panel" role="dialog" aria-modal="true" aria-label="Search ZCOER Virtual Labs">
          <div class="cmd-head">
            ${ZCOER.icon('search', 17)}
            <input id="cmdSearchInput" class="cmd-input" type="text" placeholder="Search 2,700+ experiments, 300+ labs, or ZCOER benches..." aria-label="Search 2,700+ experiments, 300+ labs, or ZCOER benches" autocomplete="off" />
            <button id="cmdCloseBtn" type="button" class="icon-btn" aria-label="Close search">${ZCOER.icon('close', 15)}</button>
          </div>
          <div id="cmdSearchResults" class="cmd-results"></div>
        </div>
      `;
      document.body.appendChild(modal);
    }

    const trigger = document.getElementById('cmdSearchBtn');
    const closeBtn = document.getElementById('cmdCloseBtn');
    const input = document.getElementById('cmdSearchInput');
    const resultsBox = document.getElementById('cmdSearchResults');

    function renderResults(query) {
      const q = (query || '').trim().toLowerCase();
      const experiments = Object.values(ZCOER.experiments || {});
      const upstream = ZCOER.upstreamExperiments || [];
      const platform = ZCOER.upstreamPlatformRepos || [];
      const catalog = ZCOER.vlabCatalog || [];

      const expMatches = experiments
        .filter((e) => !q || e.title.toLowerCase().includes(q) || e.department.toLowerCase().includes(q) || e.labName.toLowerCase().includes(q))
        .slice(0, 4);

      const upstreamMatches = upstream
        .filter((u) => !q || u.title.toLowerCase().includes(q) || u.repo.toLowerCase().includes(q) || u.institute.toLowerCase().includes(q))
        .slice(0, 3);

      const vlabMatches = [];
      const vlabLabMatches = [];
      if (q) {
        outer: for (const disc of catalog) {
          for (const lab of disc.labs) {
            if (lab.name.toLowerCase().includes(q) || lab.pic.toLowerCase().includes(q)) {
              if (vlabLabMatches.length < 4) vlabLabMatches.push({ disc, lab });
            }
            for (const ex of lab.experiments) {
              if (ex.name.toLowerCase().includes(q) || lab.name.toLowerCase().includes(q)) {
                vlabMatches.push({ disc, lab, ex });
                if (vlabMatches.length >= 8 && vlabLabMatches.length >= 4) break outer;
              }
            }
          }
        }
      }

      const rows = [];
      const compilerTargets = [
        { lang: 'c', label: 'Virtual Compiler — C (GCC 13)', keys: 'c gcc compiler code ide' },
        { lang: 'cpp', label: 'Virtual Compiler — C++ 17 (STL)', keys: 'cpp c++ g++ stl compiler code' },
        { lang: 'python', label: 'Virtual Compiler — Python 3 (Cloud + WASM)', keys: 'python py pyodide compiler code' },
        { lang: 'java', label: 'Virtual Compiler — Java 21 (OpenJDK)', keys: 'java jdk compiler code' },
        { lang: 'javascript', label: 'Virtual Compiler — JavaScript (Offline Worker)', keys: 'js javascript node offline compiler code' },
        { lang: 'sql', label: 'Virtual Compiler — SQL (SQLite 3)', keys: 'sql database sqlite dbms compiler' },
        { lang: 'web', label: 'Virtual Compiler — HTML / CSS / JS Live Preview', keys: 'html css web preview compiler' }
      ];
      compilerTargets
        .filter((t) => (!q && t.lang === 'python') || (q && (t.label.toLowerCase().includes(q) || t.keys.includes(q))))
        .slice(0, 2)
        .forEach((t) => {
          rows.push(`<a class="cmd-item" href="compiler.html?lang=${encodeURIComponent(t.lang)}">
            <div><div style="font-size:13.5px; font-weight:600;">${escapeHtml(t.label)}</div><div style="font-size:12px; color:var(--muted);">Zero-Install Browser IDE &middot; Instant Execution</div></div>
            <span class="badge badge-success">Compiler</span></a>`);
        });
      expMatches.forEach((e) => {
        rows.push(`<a class="cmd-item" href="simulation.html?exp=${encodeURIComponent(e.id)}">
          <div><div style="font-size:13.5px; font-weight:600;">${escapeHtml(e.title)}</div><div style="font-size:12px; color:var(--muted);">${escapeHtml(e.department)} &middot; ${escapeHtml(e.labName)}</div></div>
          <span class="badge badge-primary">Interactive Sim</span></a>`);
      });
      vlabMatches.forEach(({ disc, lab, ex }) => {
        const href = ex.localRepo
          ? `simulation.html?repo=${encodeURIComponent(ex.localRepo)}`
          : `simulation.html?exp=${encodeURIComponent(ex.simId)}&refTitle=${encodeURIComponent(ex.name)}&refLab=${encodeURIComponent(lab.name)}&refLabId=${encodeURIComponent(lab.id)}&refPic=${encodeURIComponent(lab.pic)}&refDisc=${encodeURIComponent(disc.name)}&refUrl=${encodeURIComponent(ex.url)}`;
        rows.push(`<a class="cmd-item" href="${href}">
          <div><div style="font-size:13.5px; font-weight:600;">${escapeHtml(ex.name)}</div><div style="font-size:12px; color:var(--muted);">${escapeHtml(disc.short)} &middot; ${escapeHtml(lab.name)} (${escapeHtml(lab.pic)})</div></div>
          <span class="badge badge-success">VLab Exp</span></a>`);
      });
      vlabLabMatches.forEach(({ disc, lab }) => {
        rows.push(`<a class="cmd-item" href="labs.html?disc=${encodeURIComponent(disc.id)}&q=${encodeURIComponent(lab.name)}">
          <div><div style="font-size:13.5px; font-weight:600;">${escapeHtml(lab.name)}</div><div style="font-size:12px; color:var(--muted);">${escapeHtml(disc.name)} &middot; ${lab.experiments.length} experiments (${escapeHtml(lab.pic)})</div></div>
          <span class="badge badge-accent">VLab (${lab.experiments.length})</span></a>`);
      });
      upstreamMatches.forEach((u) => {
        rows.push(`<a class="cmd-item" href="simulation.html?repo=${encodeURIComponent(u.repo)}">
          <div><div style="font-size:13.5px; font-weight:600;">${escapeHtml(u.title)}</div><div style="font-size:12px; color:var(--muted);">${escapeHtml(u.institute)} &middot; ${escapeHtml(u.repo)}</div></div>
          <span class="badge badge-accent">MoE Sim</span></a>`);
      });

      resultsBox.innerHTML = rows.length
        ? rows.join('')
        : '<div style="padding:24px; text-align:center; font-size:13.5px; color:var(--muted);">No matching labs or experiments found across 2,700+ entries.</div>';
    }

    function openModal() { modal.classList.add('open'); renderResults(''); setTimeout(() => input.focus(), 20); }
    function closeModal() { modal.classList.remove('open'); input.value = ''; }

    if (trigger) trigger.addEventListener('click', openModal);
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
    input.addEventListener('input', () => renderResults(input.value));

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (modal.classList.contains('open')) closeModal(); else openModal();
      } else if (e.key === 'Escape' && modal.classList.contains('open')) {
        closeModal();
      }
    });
  }

  ZCOER.escapeHtml = escapeHtml;
  ZCOER.shell = { init: (activePage) => { renderHeader(activePage); renderFooter(); } };
})(window);
