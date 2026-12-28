/**
 * ZCOER Virtual Labs — Unified Navigation Shell, 12-Branch Mega-Menu, Mobile Drawer,
 * Global Ctrl+K Command Palette & Live Network Status Badge (Zero Login Required)
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  const ROOT = (global.location && global.location.protocol !== 'file:') ? '/' : '';

  const DEFAULT_BRANCHES = [
    { id: 'comp', short: 'COMP', name: 'Computer Engineering', icon: 'code' },
    { id: 'it', short: 'IT', name: 'Information Technology', icon: 'network' },
    { id: 'aids', short: 'AI&DS', name: 'AI & Data Science', icon: 'brain' },
    { id: 'aiml', short: 'AI&ML', name: 'AI & Machine Learning', icon: 'activity' },
    { id: 'entc', short: 'E&TC', name: 'E&TC Engineering', icon: 'radio' },
    { id: 'ece', short: 'E&CE', name: 'Electronics & Computer', icon: 'cpu' },
    { id: 'elec', short: 'ELEC', name: 'Electrical Engineering', icon: 'zap' },
    { id: 'mech', short: 'MECH', name: 'Mechanical Engineering', icon: 'cog' },
    { id: 'robo', short: 'ROBO', name: 'Robotics & Automation', icon: 'bot' },
    { id: 'civil', short: 'CIVIL', name: 'Civil Engineering', icon: 'building' },
    // [Deferred Chemistry Lab] { id: 'chem', short: 'CHEM', name: 'Chemical Engineering', icon: 'flask' },
    { id: 'fe', short: 'FE', name: 'Engineering Sciences (FE)', icon: 'atom' }
  ];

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

  function getBranches() {
    if (Array.isArray(ZCOER.branches) && ZCOER.branches.length >= 10) return ZCOER.branches;
    const base = ZCOER.departments || [];
    const seen = new Set(base.map((b) => b.id));
    return base.concat(DEFAULT_BRANCHES.filter((b) => !seen.has(b.id)));
  }

  function mountCommandPalette() {
    if (document.getElementById('cmdPaletteBackdrop')) return;
    const backdrop = document.createElement('div');
    backdrop.id = 'cmdPaletteBackdrop';
    backdrop.className = 'cmd-backdrop';
    backdrop.innerHTML = `
      <div class="cmd-modal" role="dialog" aria-modal="true" aria-label="Quick Search Labs &amp; Compiler">
        <div class="cmd-head">
          <span style="color:var(--muted); display:inline-flex;">${ZCOER.icon('search', 17)}</span>
          <input id="cmdSearchInput" class="cmd-input" type="text" placeholder="Search 2,216 labs, simulations, or compiler languages (e.g. KCL, Sorting, C++)..." autocomplete="off" aria-label="Quick search input" />
          <button id="cmdCloseBtn" type="button" class="icon-btn" style="width:28px; height:28px;" aria-label="Close search">${ZCOER.icon('close', 14)}</button>
        </div>
        <div id="cmdResultsList" class="cmd-list" role="listbox"></div>
        <div class="cmd-foot">
          <span>Type to search across all 12 branches &amp; interactive engines (IndexedDB offline ready)</span>
          <span class="mono">ESC to close</span>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);

    const input = document.getElementById('cmdSearchInput');
    const list = document.getElementById('cmdResultsList');
    const closeBtn = document.getElementById('cmdCloseBtn');
    let searchTimer = null;

    function openPalette() {
      backdrop.classList.add('open');
      input.value = '';
      renderMatches('');
      setTimeout(() => input.focus(), 20);
      if (ZCOER.ensureCatalog) {
        ZCOER.ensureCatalog().then(() => {
          if (backdrop.classList.contains('open')) renderMatches(input.value);
        }).catch(() => {});
      }
    }

    function closePalette() {
      backdrop.classList.remove('open');
    }

    async function renderMatches(query) {
      const q = String(query || '').trim().toLowerCase();
      let items = [];
      try {
        const unified = ZCOER.getUnifiedLabs ? ZCOER.getUnifiedLabs() : (ZCOER.ensureCatalog ? await ZCOER.ensureCatalog() : null);
        if (unified && Array.isArray(unified.items)) {
          if (!q) {
            items = unified.items.filter((it) => it.kind === 'interactive').slice(0, 8)
              .concat(unified.items.filter((it) => it.kind === 'institute').slice(0, 4));
          } else {
            const matched = [];
            for (const it of unified.items) {
              const hay = `${it.name} ${it.groupName} ${it.category} ${it.pic} ${it.discName}`.toLowerCase();
              if (hay.includes(q)) {
                matched.push(it);
                if (matched.length >= 24) break;
              }
            }
            matched.sort((a, b) => (a.kind === 'interactive' ? -1 : 1) - (b.kind === 'interactive' ? -1 : 1));
            items = matched.slice(0, 14);
          }
        }
      } catch {}

      if (!items.length) {
        list.innerHTML = `<div style="padding:20px; text-align:center; font-size:13px; color:var(--muted);">${q ? `No labs matched "${escapeHtml(q)}". Press Enter to search full directory.` : 'Loading 2,216 unified labs index...'}</div>`;
        return;
      }

      list.innerHTML = items.map((it) => `
        <a href="${escapeHtml(safeUrl(it.href) || `${ROOT}labs.html`)}" class="cmd-item" role="option">
          <div style="min-width:0;">
            <div style="font-size:13.5px; font-weight:600; color:var(--ink); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(it.name)}</div>
            <div style="font-size:11.5px; color:var(--muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(it.groupName)} &middot; ${escapeHtml(it.category)}</div>
          </div>
          <span class="badge ${it.kind === 'interactive' ? 'badge-primary' : (it.kind === 'institute' ? 'badge-accent' : '')}">${escapeHtml(it.badge || 'Lab')}</span>
        </a>
      `).join('');
    }

    input.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => renderMatches(input.value), 80);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && input.value.trim()) {
        const firstLink = list.querySelector('a.cmd-item');
        if (firstLink) {
          global.location.href = firstLink.getAttribute('href');
        } else {
          global.location.href = `${ROOT}labs.html?q=${encodeURIComponent(input.value.trim())}`;
        }
      }
    });
    closeBtn.addEventListener('click', closePalette);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closePalette(); });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (backdrop.classList.contains('open')) closePalette();
        else openPalette();
      } else if (e.key === 'Escape' && backdrop.classList.contains('open')) {
        closePalette();
      }
    });

    ZCOER.openSearchPalette = openPalette;
  }

  function renderHeader(activePage) {
    const headerEl = document.getElementById('site-header');
    if (!headerEl) return;

    const isFile = global.location && global.location.protocol === 'file:';
    const homeHref = isFile ? 'index.html' : '/';
    const labsHref = isFile ? 'labs.html' : '/labs';
    const cmpHref = isFile ? 'compiler.html' : '/compiler';
    const refHref = isFile ? 'zeal.html?tab=formulas' : '/zeal?tab=formulas';
    const aboutHref = `${homeHref}#about`;
    const depts = getBranches();
    const totalCount = (ZCOER.platformStats && ZCOER.platformStats.totalLabs) || 2216;

    headerEl.className = 'site-header';
    headerEl.innerHTML = `
      <div class="container header-inner">
        <a href="${homeHref}" class="brand-link" aria-label="ZCOER Virtual Labs Home">
          <span class="brand-crest-wrap">
            <img src="${ROOT}assets/images/zes-logo.png" alt="Zeal Education Society Pune Crest" class="brand-crest-img" />
            <img src="${ROOT}assets/images/vlabs-logo.png" alt="Virtual Labs MoE Logo" class="brand-crest-img" />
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
                <span>11 ZCOER Engineering Branches</span>
                <div style="display:flex; gap:12px; align-items:center;">
                  ${!isFile ? `<a href="/virtual-labs/" style="color:var(--ink); font-weight:700;">Virtual Labs Hub</a>` : ''}
                  <a href="${labsHref}" style="color:var(--primary); font-weight:700;">All <span data-stat="totalLabs">${totalCount.toLocaleString()}</span> Labs &rarr;</a>
                </div>
              </div>
              <div class="nav-mega-grid">
                ${depts.map((d) => `
                  <a href="${ROOT}labs.html?dept=${encodeURIComponent(d.id)}" class="nav-mega-item" role="menuitem">
                    <span class="nav-mega-icon">${ZCOER.icon(d.icon, 15)}</span>
                    <div style="min-width:0;">
                      <div style="font-size:13px; font-weight:700; color:var(--ink); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(d.name)}</div>
                      <div style="font-size:11.5px; color:var(--muted);">${escapeHtml(d.short)} Track</div>
                    </div>
                  </a>
                `).join('')}
              </div>
            </div>
          </div>
          <a class="nav-link ${activePage === 'labs' ? 'active' : ''}" href="${labsHref}">${ZCOER.icon('layers', 15)}<span>All Labs</span></a>
          <a class="nav-link ${activePage === 'compiler' ? 'active' : ''}" href="${cmpHref}">${ZCOER.icon('code', 15)}<span>Compiler IDE</span></a>
          <a class="nav-link ${activePage === 'zeal' ? 'active' : ''}" href="${refHref}">${ZCOER.icon('bookOpen', 15)}<span>Reference</span></a>
          <a class="nav-link" href="${aboutHref}"><span>About</span></a>
        </nav>

        <div class="header-actions">
          <button id="cmdTriggerBtn" type="button" class="cmd-trigger-btn" title="Quick Search Labs (Ctrl+K)" aria-label="Search labs">
            ${ZCOER.icon('search', 14)}
            <span class="cmd-trigger-label">Search labs...</span>
            <kbd class="cmd-trigger-kbd">Ctrl K</kbd>
          </button>
          <span id="netStatusPill" class="net-status-pill" title="Browser local cache &amp; network status">
            <span class="net-status-dot"></span>
            <span class="net-status-text">Local Ready</span>
          </span>
          <button id="themeToggleBtn" type="button" class="icon-btn" aria-label="Toggle theme"></button>
          <button id="mobileMenuBtn" type="button" class="icon-btn mobile-menu-btn" aria-label="Open navigation menu" aria-expanded="false">
            ${ZCOER.icon('menu', 18)}
          </button>
        </div>
      </div>
    `;

    mountCommandPalette();

    const cmdBtn = document.getElementById('cmdTriggerBtn');
    if (cmdBtn && ZCOER.openSearchPalette) {
      cmdBtn.addEventListener('click', () => ZCOER.openSearchPalette());
    }

    const netPill = document.getElementById('netStatusPill');
    function syncNetPill() {
      if (!netPill) return;
      const online = !global.navigator || global.navigator.onLine !== false;
      netPill.classList.toggle('is-offline', !online);
      const txtEl = netPill.querySelector('.net-status-text');
      if (txtEl) txtEl.textContent = online ? 'Online · Cached' : 'Offline Mode';
    }
    syncNetPill();
    global.addEventListener('online', syncNetPill);
    global.addEventListener('offline', syncNetPill);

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

    // Slide-Over Mobile Drawer (no duplicate branches)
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
            <a class="mobile-drawer-link ${activePage === 'zeal' ? 'active' : ''}" href="${refHref}">${ZCOER.icon('bookOpen', 16)}<span>Formulas &amp; Reference</span></a>
            <a class="mobile-drawer-link" href="${aboutHref}">${ZCOER.icon('award', 16)}<span>About Consortium</span></a>
          </nav>
          <div style="border-top:1px solid var(--border); padding-top:12px;">
            <div style="font-size:11.5px; font-weight:700; text-transform:uppercase; letter-spacing:0.06em; color:var(--muted); margin-bottom:8px;">11 Engineering Branches</div>
            <div style="display:flex; flex-direction:column; gap:2px;">
              ${depts.map((d) => `<a class="mobile-drawer-link" style="font-size:13px; padding:7px 10px;" href="${ROOT}labs.html?dept=${encodeURIComponent(d.id)}">${ZCOER.icon(d.icon, 14)}<span>${escapeHtml(d.name)}</span></a>`).join('')}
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
    if (ZCOER.applyCanonicalStats) ZCOER.applyCanonicalStats(headerEl);
  }

  function renderFooter() {
    const footerEl = document.getElementById('site-footer');
    if (!footerEl) return;

    const ps = ZCOER.platformStats || { totalLabs: 2216, interactiveCount: 15, instituteCount: 16, branchCount: 11 };

    footerEl.className = 'site-footer';
    footerEl.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div>
            <div class="brand-link" style="margin-bottom: 12px;">
              <span class="brand-crest-wrap">
                <img src="${ROOT}assets/images/zes-logo.png" alt="Zeal Education Society Pune Crest" class="brand-crest-img" />
                <img src="${ROOT}assets/images/iitb/iitb-logo.png" alt="IIT Bombay Virtual Labs Logo" class="brand-crest-img" />
                <img src="${ROOT}assets/images/iitb/vlabs-logo2.png" alt="MoE Virtual Labs Wordmark" class="brand-crest-img" />
              </span>
              <span class="brand-text">
                <span class="brand-title">ZCOER Virtual Labs</span>
                <span class="brand-subtitle">Autonomous | NAAC A+ | SPPU Affiliated</span>
              </span>
            </div>
            <p style="font-size:13px; color:var(--muted); max-width:350px; line-height:1.65;">
              Zeal Education Society's Zeal College of Engineering &amp; Research, Survey No. 39,
              Narhe-Dhayari Road, Narhe, Pune 411041, Maharashtra, India. Open access, zero login required.
            </p>
          </div>
          <div>
            <h4 class="footer-head">Portal Navigation</h4>
            <ul class="footer-links">
              <li><a href="${ROOT}index.html">Portal Home</a></li>
              <li><a href="${ROOT}labs.html">All <span data-stat="totalLabs">${ps.totalLabs.toLocaleString()}</span> Virtual Labs</a></li>
              <li><a href="${ROOT}labs.html?source=native">Interactive Engines (<span data-stat="interactiveCount">${ps.interactiveCount}</span>)</a></li>
              <li><a href="${ROOT}labs.html?source=local-repo">Institute Simulators (<span data-stat="instituteCount">${ps.instituteCount}</span>)</a></li>
              <li><a href="${ROOT}compiler.html">Web Code IDE (<span data-stat="compilerEnvs">${ps.compilerEnvs || 57}</span> Environments)</a></li>
              <li><a href="${ROOT}zeal.html?tab=formulas">Engineering Equations &amp; Reference</a></li>
              <li><a href="${ROOT}lab.html">Lab Workbench</a></li>
            </ul>
          </div>
          <div>
            <h4 class="footer-head">Departments</h4>
            <ul class="footer-links">
              <li><a href="${ROOT}labs.html?dept=comp">Computer Engineering</a></li>
              <li><a href="${ROOT}labs.html?dept=aids">AI &amp; Data Science / AI &amp; ML</a></li>
              <li><a href="${ROOT}labs.html?dept=entc">E&amp;TC Engineering</a></li>
              <li><a href="${ROOT}labs.html?dept=mech">Mechanical &amp; Robotics</a></li>
              <li><a href="${ROOT}labs.html?dept=elec">Electrical Engineering</a></li>
              <li><a href="${ROOT}labs.html?dept=civil">Civil &amp; Engineering Sciences</a></li>
            </ul>
          </div>
          <div>
            <h4 class="footer-head">Consortium &amp; Open Source</h4>
            <ul class="footer-links">
              <li><a href="${ROOT}labs.html?dept=fe">Engineering Sciences (FE)</a></li>
              <li><a href="${ROOT}labs.html?disc=math">Mathematics Labs</a></li>
              <li><a href="https://github.com/virtual-labs" target="_blank" rel="noopener">MoE Virtual Labs GitHub</a></li>
              <li><a href="https://iitb.vlabs.co.in/" target="_blank" rel="noopener">IIT Bombay Virtual Labs</a></li>
              <li><a href="https://zcoer.in/" target="_blank" rel="noopener">ZCOER Official Website</a></li>
            </ul>
          </div>
        </div>
        <div class="footer-bottom">
          <span>&copy; 2026 Zeal College of Engineering &amp; Research (ZCOER), Pune &mdash; Open Engineering Laboratories</span>
          <span><span data-stat="totalLabs">${ps.totalLabs.toLocaleString()}</span> Unified Labs &middot; <span data-stat="branchCount">${ps.branchCount}</span> Branches &middot; Zero-Login Offline Ready</span>
        </div>
      </div>
    `;
    if (ZCOER.applyCanonicalStats) ZCOER.applyCanonicalStats(footerEl);
  }

  ZCOER.escapeHtml = escapeHtml;
  ZCOER.safeUrl = safeUrl;
  ZCOER.shell = { init: (activePage) => { renderHeader(activePage); renderFooter(); } };
})(window);
