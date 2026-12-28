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
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(raw) {
    const u = String(raw || '').trim();
    if (!u) return '';
    if (/^(javascript|data|vbscript):/i.test(u.replace(/\s+/g, ''))) return '';
    if (/^https?:\/\//i.test(u) || u.startsWith('/') || (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(u) && !u.startsWith('//'))) {
      return u;
    }
    return '';
  }

  function renderHeader(activePage) {
    const headerEl = document.getElementById('site-header');
    if (!headerEl) return;

    const isFile = global.location && global.location.protocol === 'file:';
    const homeHref = isFile ? 'index.html' : '/';
    const labsHref = isFile ? 'labs.html' : '/labs';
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
                <a href="${labsHref}" style="color:var(--primary); font-weight:700;">All 2,469 Labs &rarr;</a>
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
                <a href="labs.html?dept=chem" class="nav-mega-item" role="menuitem">
                  <span class="nav-mega-icon">${ZCOER.icon('flask', 15)}</span>
                  <div style="min-width:0;">
                    <div style="font-size:13px; font-weight:700; color:var(--ink);">Chemical Engineering</div>
                    <div style="font-size:11.5px; color:var(--muted);">Process &amp; Thermal Labs</div>
                  </div>
                </a>
                <a href="labs.html?dept=fe" class="nav-mega-item" role="menuitem">
                  <span class="nav-mega-icon">${ZCOER.icon('atom', 15)}</span>
                  <div style="min-width:0;">
                    <div style="font-size:13px; font-weight:700; color:var(--ink);">Engineering Sciences (FE)</div>
                    <div style="font-size:11.5px; color:var(--muted);">Physics, Chem &amp; Math</div>
                  </div>
                </a>
              </div>
            </div>
          </div>
          <a class="nav-link ${activePage === 'labs' ? 'active' : ''}" href="${labsHref}">${ZCOER.icon('layers', 15)}<span>All Labs</span></a>
          <a class="nav-link ${activePage === 'compiler' ? 'active' : ''}" href="${cmpHref}">${ZCOER.icon('code', 15)}<span>Compiler</span></a>
          <a class="nav-link" href="${aboutHref}"><span>About</span></a>
        </nav>

        <div class="header-actions">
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
          <nav class="mobile-drawer-nav" aria-label="Mobile Menu Links">
            <a class="mobile-drawer-link ${activePage === 'home' ? 'active' : ''}" href="${homeHref}">${ZCOER.icon('compass', 16)}<span>Home</span></a>
            <a class="mobile-drawer-link ${activePage === 'labs' ? 'active' : ''}" href="${labsHref}">${ZCOER.icon('layers', 16)}<span>All Labs Directory</span></a>
            <a class="mobile-drawer-link ${activePage === 'compiler' ? 'active' : ''}" href="${cmpHref}">${ZCOER.icon('code', 16)}<span>Virtual Compiler IDE</span></a>
            <a class="mobile-drawer-link ${activePage === 'zeal' ? 'active' : ''}" href="${isFile ? 'zeal.html?tab=formulas' : '/zeal?tab=formulas'}">${ZCOER.icon('bookOpen', 16)}<span>Formulas &amp; Reference</span></a>
            <a class="mobile-drawer-link" href="${aboutHref}">${ZCOER.icon('award', 16)}<span>About Consortium</span></a>
          </nav>
          <div style="border-top:1px solid var(--border); padding-top:12px;">
            <div style="font-size:11.5px; font-weight:700; text-transform:uppercase; letter-spacing:0.06em; color:var(--muted); margin-bottom:8px;">Departments</div>
            <div style="display:flex; flex-direction:column; gap:2px;">
              ${depts.map((d) => `<a class="mobile-drawer-link" style="font-size:13px; padding:7px 10px;" href="labs.html?dept=${encodeURIComponent(d.id)}">${ZCOER.icon(d.icon, 14)}<span>${escapeHtml(d.name)}</span></a>`).join('')}
              <a class="mobile-drawer-link" style="font-size:13px; padding:7px 10px;" href="labs.html?dept=chem">${ZCOER.icon('flask', 14)}<span>Chemical Engineering</span></a>
              <a class="mobile-drawer-link" style="font-size:13px; padding:7px 10px;" href="labs.html?dept=fe">${ZCOER.icon('atom', 14)}<span>Engineering Sciences (FE)</span></a>
            </div>
          </div>
        </aside>
      `;
      document.body.appendChild(drawerBackdrop);
    }

    const mobileBtn = document.getElementById('mobileMenuBtn');
    const drawerClose = document.getElementById('mobileDrawerCloseBtn');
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
    if (drawerClose) drawerClose.addEventListener('click', () => { closeDrawer(); if (mobileBtn) mobileBtn.focus(); });
    drawerBackdrop.addEventListener('click', (e) => { if (e.target === drawerBackdrop) closeDrawer(); });
    drawerBackdrop.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeDrawer));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawerBackdrop.classList.contains('open')) {
        closeDrawer();
        if (mobileBtn) mobileBtn.focus();
      }
    });

    const themeBtn = document.getElementById('themeToggleBtn');
    if (themeBtn) themeBtn.addEventListener('click', () => ZCOER.theme.toggle());

    ZCOER.theme.init();
    if (ZCOER.motion) ZCOER.motion.init();
    if (ZCOER.offlinePc) ZCOER.offlinePc.init();
  }

  function renderFooter() {
    const footerEl = document.getElementById('site-footer');
    if (!footerEl) return;

    const stats = ZCOER.vlabStats || { disciplineCount: 10, labCount: 271, experimentCount: 2436 };
    const simCount = Object.keys(ZCOER.experiments || {}).length || 16;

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
              <li><a href="labs.html">All 2,469 Virtual Labs</a></li>
              <li><a href="labs.html?source=native">Interactive Labs (${simCount})</a></li>
              <li><a href="labs.html?source=local-repo">Institute Simulators (17)</a></li>
              <li><a href="compiler.html">Web Code IDE (57 Environments)</a></li>
              <li><a href="zeal.html?tab=formulas">Engineering Formulas &amp; Reference</a></li>
              <li><a href="aim.html">Lab Workbench</a></li>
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
            <h4 class="footer-head">Consortium &amp; Resources</h4>
            <ul class="footer-links">
              <li><a href="labs.html?source=local-repo">Institute Simulators</a></li>
              <li><a href="labs.html?dept=fe">Engineering Sciences (FE)</a></li>
              <li><a href="labs.html?disc=math">Mathematics Labs</a></li>
              <li><a href="https://github.com/virtual-labs" target="_blank" rel="noopener">MoE Virtual Labs GitHub</a></li>
              <li><a href="https://iitb.vlabs.co.in/" target="_blank" rel="noopener">IIT Bombay Virtual Labs</a></li>
              <li><a href="https://zcoer.in/" target="_blank" rel="noopener">ZCOER Official Website</a></li>
            </ul>
          </div>
        </div>
        <div class="footer-bottom">
          <span>&copy; 2026 Zeal College of Engineering &amp; Research (ZCOER), Pune &mdash; Open Engineering Laboratories</span>
          <span>2,469 Virtual Labs &middot; Aligned with MoE Virtual Labs Phase-3</span>
        </div>
      </div>
    `;
  }

  ZCOER.escapeHtml = escapeHtml;
  ZCOER.safeUrl = safeUrl;
  ZCOER.shell = { init: (activePage) => { renderHeader(activePage); renderFooter(); } };
})(window);
