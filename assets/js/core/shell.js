/**
 * ZCOER Virtual Labs — Unified Navigation Shell, Departments Mega-Menu, Mobile Drawer, Command Search & Footer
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

  function renderHeader(activePage) {
    const headerEl = document.getElementById('site-header');
    if (!headerEl) return;

    const isFile = global.location && global.location.protocol === 'file:';
    const homeHref = isFile ? 'index.html' : '/';
    const labsHref = isFile ? 'labs.html' : '/labs';
    const wbHref = isFile ? 'aim.html' : '/aim';
    const cmpHref = isFile ? 'compiler.html' : '/compiler';
    const aboutHref = `${homeHref}#about`;
    const depts = ZCOER.departments || [];

    headerEl.className = 'site-header';
    headerEl.innerHTML = `
      <div class="container header-inner">
        <a href="${homeHref}" class="brand-link" aria-label="ZCOER Virtual Labs Home">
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
          <a class="nav-link ${activePage === 'home' ? 'active' : ''}" href="${homeHref}">${ZCOER.icon('compass', 15)}<span>Home</span></a>
          <div class="nav-dropdown" id="navDeptDropdown">
            <button type="button" id="navDeptBtn" class="nav-link ${activePage === 'departments' ? 'active' : ''}" aria-expanded="false" aria-haspopup="true">
              <span>Departments</span>
              ${ZCOER.icon('chevronDown', 14)}
            </button>
            <div class="nav-mega" role="menu" aria-label="ZCOER Engineering Departments">
              <div class="nav-mega-head">
                <span>ZCOER Academic Departments</span>
                <a href="${labsHref}" style="color:var(--primary); font-weight:700;">All 11 Disciplines &rarr;</a>
              </div>
              <div class="nav-mega-grid">
                ${depts.map((d) => `
                  <a href="labs.html?dept=${encodeURIComponent(d.id)}" class="nav-mega-item" role="menuitem">
                    <span class="nav-mega-icon">${ZCOER.icon(d.icon, 15)}</span>
                    <div style="min-width:0;">
                      <div style="font-size:13px; font-weight:700; color:var(--ink); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(d.name)}</div>
                      <div style="font-size:11.5px; color:var(--muted);">${escapeHtml(d.short)} Track</div>
                    </div>
                  </a>
                `).join('')}
                <a href="labs.html?disc=phy-sci" class="nav-mega-item" role="menuitem">
                  <span class="nav-mega-icon">${ZCOER.icon('atom', 15)}</span>
                  <div style="min-width:0;">
                    <div style="font-size:13px; font-weight:700; color:var(--ink);">Engineering Sciences (FE)</div>
                    <div style="font-size:11.5px; color:var(--muted);">Physics &amp; Chemistry Labs</div>
                  </div>
                </a>
              </div>
            </div>
          </div>
          <a class="nav-link ${activePage === 'labs' ? 'active' : ''}" href="${labsHref}">${ZCOER.icon('layers', 15)}<span>All Labs</span></a>
          <a class="nav-link ${activePage === 'lab' ? 'active' : ''}" href="${wbHref}">${ZCOER.icon('flask', 15)}<span>Workbench</span></a>
          <a class="nav-link ${activePage === 'compiler' ? 'active' : ''}" href="${cmpHref}">${ZCOER.icon('code', 15)}<span>Compiler</span></a>
          <a class="nav-link" href="${aboutHref}"><span>About</span></a>
        </nav>

        <div class="header-actions">
          <button id="cmdSearchBtn" type="button" class="pill-btn" aria-label="Search 2700+ experiments and labs">
            ${ZCOER.icon('search', 15)}
            <span>Search</span>
            <span class="kbd">Ctrl K</span>
          </button>
          <button id="themeToggleBtn" type="button" class="icon-btn" aria-label="Toggle theme"></button>
          <button id="mobileMenuBtn" type="button" class="icon-btn mobile-menu-btn" aria-label="Open navigation menu" aria-expanded="false">
            ${ZCOER.icon('menu', 17)}
          </button>
        </div>
      </div>
    `;

    // Mega-Menu toggling
    const deptDropdown = document.getElementById('navDeptDropdown');
    const deptBtn = document.getElementById('navDeptBtn');
    if (deptDropdown && deptBtn) {
      deptBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = deptDropdown.classList.toggle('open');
        deptBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      });
      document.addEventListener('click', (e) => {
        if (!deptDropdown.contains(e.target)) {
          deptDropdown.classList.remove('open');
          deptBtn.setAttribute('aria-expanded', 'false');
        }
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          deptDropdown.classList.remove('open');
          deptBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }

    // Slide-Over Mobile Drawer
    let drawerBackdrop = document.getElementById('mobileDrawerBackdrop');
    if (!drawerBackdrop) {
      drawerBackdrop = document.createElement('div');
      drawerBackdrop.id = 'mobileDrawerBackdrop';
      drawerBackdrop.className = 'mobile-drawer-backdrop';
      drawerBackdrop.innerHTML = `
        <aside class="mobile-drawer" role="dialog" aria-modal="true" aria-label="Mobile Navigation">
          <div class="mobile-drawer-head">
            <span style="font-size:14px; font-weight:800; color:var(--ink);">ZCOER Virtual Labs</span>
            <button type="button" id="mobileDrawerCloseBtn" class="icon-btn" aria-label="Close navigation menu">${ZCOER.icon('close', 16)}</button>
          </div>
          <button type="button" id="mobileDrawerSearchBtn" class="pill-btn" style="width:100%; justify-content:space-between;">
            <span style="display:inline-flex; align-items:center; gap:8px;">${ZCOER.icon('search', 15)} Search Experiments &amp; Labs</span>
            <span class="kbd">Ctrl K</span>
          </button>
          <nav class="mobile-drawer-nav" aria-label="Mobile Menu Links">
            <a class="mobile-drawer-link ${activePage === 'home' ? 'active' : ''}" href="${homeHref}">${ZCOER.icon('compass', 16)}<span>Home</span></a>
            <a class="mobile-drawer-link ${activePage === 'labs' ? 'active' : ''}" href="${labsHref}">${ZCOER.icon('layers', 16)}<span>All Labs Directory</span></a>
            <a class="mobile-drawer-link ${activePage === 'lab' ? 'active' : ''}" href="${wbHref}">${ZCOER.icon('flask', 16)}<span>Interactive Workbench</span></a>
            <a class="mobile-drawer-link ${activePage === 'compiler' ? 'active' : ''}" href="${cmpHref}">${ZCOER.icon('code', 16)}<span>Virtual Compiler IDE</span></a>
            <a class="mobile-drawer-link ${activePage === 'zeal' ? 'active' : ''}" href="${isFile ? 'zeal.html?tab=formulas' : '/zeal?tab=formulas'}">${ZCOER.icon('bookOpen', 16)}<span>Formulas &amp; Reference</span></a>
            <a class="mobile-drawer-link" href="${aboutHref}">${ZCOER.icon('award', 16)}<span>About Consortium</span></a>
          </nav>
          <div style="border-top:1px solid var(--border); padding-top:12px;">
            <div style="font-size:11.5px; font-weight:700; text-transform:uppercase; letter-spacing:0.06em; color:var(--muted); margin-bottom:8px;">Departments</div>
            <div style="display:flex; flex-direction:column; gap:2px;">
              ${depts.map((d) => `<a class="mobile-drawer-link" style="font-size:13px; padding:7px 10px;" href="labs.html?dept=${encodeURIComponent(d.id)}">${ZCOER.icon(d.icon, 14)}<span>${escapeHtml(d.name)}</span></a>`).join('')}
              <a class="mobile-drawer-link" style="font-size:13px; padding:7px 10px;" href="labs.html?disc=phy-sci">${ZCOER.icon('atom', 14)}<span>Engineering Sciences (FE)</span></a>
            </div>
          </div>
        </aside>
      `;
      document.body.appendChild(drawerBackdrop);
    }

    const mobileBtn = document.getElementById('mobileMenuBtn');
    const drawerClose = document.getElementById('mobileDrawerCloseBtn');
    const drawerSearchBtn = document.getElementById('mobileDrawerSearchBtn');
    const closeDrawer = () => {
      drawerBackdrop.classList.remove('open');
      if (mobileBtn) mobileBtn.setAttribute('aria-expanded', 'false');
    };
    if (mobileBtn) {
      mobileBtn.addEventListener('click', () => {
        const open = drawerBackdrop.classList.toggle('open');
        mobileBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }
    if (drawerClose) drawerClose.addEventListener('click', closeDrawer);
    drawerBackdrop.addEventListener('click', (e) => { if (e.target === drawerBackdrop) closeDrawer(); });
    drawerBackdrop.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeDrawer));

    const themeBtn = document.getElementById('themeToggleBtn');
    if (themeBtn) themeBtn.addEventListener('click', () => ZCOER.theme.toggle());

    ZCOER.theme.init();
    if (ZCOER.offlinePc) ZCOER.offlinePc.init();
    initCommandSearch(drawerSearchBtn, closeDrawer);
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
            <p style="font-size:13px; color:var(--muted); max-width:350px; line-height:1.65;">
              Zeal Education Society's Zeal College of Engineering &amp; Research, Survey No. 39,
              Narhe-Dhayari Road, Narhe, Pune 411041, Maharashtra, India.
            </p>
          </div>
          <div>
            <h4 class="footer-head">Portal Navigation</h4>
            <ul class="footer-links">
              <li><a href="index.html">Portal Home</a></li>
              <li><a href="labs.html">${stats.labCount} Labs (${stats.experimentCount.toLocaleString()} Exps)</a></li>
              <li><a href="labs.html?source=native">17 Interactive Simulators</a></li>
              <li><a href="compiler.html">Virtual Code Compiler (C/C++/Py/Java)</a></li>
              <li><a href="zeal.html?tab=formulas">Engineering Formulas &amp; Reference</a></li>
              <li><a href="aim.html">Experiment Workbench</a></li>
            </ul>
          </div>
          <div>
            <h4 class="footer-head">Departments</h4>
            <ul class="footer-links">
              <li><a href="labs.html?dept=comp">Computer Engineering</a></li>
              <li><a href="labs.html?dept=aids">AI &amp; Data Science / AI &amp; ML</a></li>
              <li><a href="labs.html?dept=entc">E&amp;TC Engineering</a></li>
              <li><a href="labs.html?dept=mech">Mechanical &amp; Robotics</a></li>
              <li><a href="labs.html?dept=civil">Civil &amp; Electrical Engg.</a></li>
            </ul>
          </div>
          <div>
            <h4 class="footer-head">Ecosystem &amp; Mirrors</h4>
            <ul class="footer-links">
              <li><a href="offline-mirror/iitb/index.html">IITB VLab Clone (Offline)</a></li>
              <li><a href="offline-mirror/iitb/discipline.html">IITB Directory Table Clone</a></li>
              <li><a href="offline-mirror/iitb/beta_labs.html">IITB Beta Labs Table</a></li>
              <li><a href="https://github.com/virtual-labs" target="_blank" rel="noopener">MoE Virtual Labs GitHub</a></li>
              <li><a href="https://iitb.vlabs.co.in/" target="_blank" rel="noopener">IIT Bombay Virtual Labs</a></li>
              <li><a href="https://zcoer.in/" target="_blank" rel="noopener">ZCOER Official Website</a></li>
            </ul>
          </div>
        </div>
        <div class="footer-bottom">
          <span>&copy; 2026 Zeal College of Engineering &amp; Research (ZCOER), Pune &mdash; Open Engineering Laboratories</span>
          <span>${stats.experimentCount.toLocaleString()} Experiments &middot; Aligned with MoE Virtual Labs Phase-3</span>
        </div>
      </div>
    `;
  }

  function initCommandSearch(extraTriggerBtn, onBeforeOpen) {
    let modal = document.getElementById('cmdModalBackdrop');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cmdModalBackdrop';
      modal.className = 'modal-backdrop';
      modal.innerHTML = `
        <div class="modal-panel" role="dialog" aria-modal="true" aria-label="Search ZCOER Virtual Labs">
          <div class="cmd-head">
            ${ZCOER.icon('search', 17)}
            <input id="cmdSearchInput" class="cmd-input" type="text" placeholder="Search 2,700+ experiments, 300+ labs, or compiler languages..." aria-label="Search 2,700+ experiments, 300+ labs, or compiler languages" autocomplete="off" />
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
        rows.push(`<a class="cmd-item" href="aim.html?exp=${encodeURIComponent(e.id)}">
          <div><div style="font-size:13.5px; font-weight:600;">${escapeHtml(e.title)}</div><div style="font-size:12px; color:var(--muted);">${escapeHtml(e.department)} &middot; ${escapeHtml(e.labName)}</div></div>
          <span class="badge badge-primary">Interactive Sim</span></a>`);
      });
      vlabMatches.forEach(({ disc, lab, ex }) => {
        const href = ex.localRepo
          ? `aim.html?repo=${encodeURIComponent(ex.localRepo)}`
          : `aim.html?exp=${encodeURIComponent(ex.simId)}&refTitle=${encodeURIComponent(ex.name)}&refLab=${encodeURIComponent(lab.name)}&refLabId=${encodeURIComponent(lab.id)}&refPic=${encodeURIComponent(lab.pic)}&refDisc=${encodeURIComponent(disc.name)}&refUrl=${encodeURIComponent(ex.url)}`;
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
        rows.push(`<a class="cmd-item" href="aim.html?repo=${encodeURIComponent(u.repo)}">
          <div><div style="font-size:13.5px; font-weight:600;">${escapeHtml(u.title)}</div><div style="font-size:12px; color:var(--muted);">${escapeHtml(u.institute)} &middot; ${escapeHtml(u.repo)}</div></div>
          <span class="badge badge-accent">MoE Sim</span></a>`);
      });

      resultsBox.innerHTML = rows.length
        ? rows.join('')
        : '<div style="padding:24px; text-align:center; font-size:13.5px; color:var(--muted);">No matching labs or experiments found across 2,700+ entries.</div>';
    }

    function openModal() {
      if (typeof onBeforeOpen === 'function') onBeforeOpen();
      modal.classList.add('open');
      renderResults('');
      setTimeout(() => input.focus(), 20);
      if (!ZCOER.vlabCatalog && ZCOER.cacheStore && ZCOER.cacheStore.ensureScriptsLoaded) {
        const needed = [];
        if (!ZCOER.experiments) needed.push('assets/js/data/experiments.js');
        needed.push('assets/js/data/vlab-catalog.js');
        ZCOER.cacheStore.ensureScriptsLoaded(needed).then(() => {
          if (modal.classList.contains('open')) renderResults(input.value);
        });
      }
    }
    function closeModal() { modal.classList.remove('open'); input.value = ''; }

    if (trigger) trigger.addEventListener('click', openModal);
    if (extraTriggerBtn) extraTriggerBtn.addEventListener('click', openModal);
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
    input.addEventListener('input', () => renderResults(input.value));

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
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
