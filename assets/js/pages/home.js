/**
 * ZCOER Virtual Labs — Portal Home Controller (index.html)
 * Uses IndexedDB-cached labs-index.json via catalog-loader.js (zero blocking heavy payloads).
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  document.addEventListener('DOMContentLoaded', async function () {
    ZCOER.shell.init('home');
    if (ZCOER.applyCanonicalStats) ZCOER.applyCanonicalStats();
    const esc = ZCOER.escapeHtml;

    const iconMap = {
      heroSearchIcon: ['search', 17],
      contactPinIcon: ['mapPin', 17],
      contactMailIcon: ['mail', 17]
    };
    Object.entries(iconMap).forEach(([id, [name, sz]]) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = ZCOER.icon(name, sz);
    });

    // Live Interactive Preview Deck in Hero
    const deckTabsHost = document.getElementById('heroDeckTabs');
    const deckStage = document.getElementById('heroDeckStage');
    if (deckTabsHost && deckStage) {
      let activeDeck = 'kcl';
      let logicA = 1;
      let logicB = 0;
      const sortFrames = [
        [34, 82, 26, 94, 52, 68, 44],
        [34, 26, 82, 52, 94, 44, 68],
        [26, 34, 52, 82, 44, 68, 94],
        [26, 34, 44, 52, 68, 82, 94]
      ];
      let sortIdx = 0;

      function renderHeroDeck() {
        if (activeDeck === 'kcl') {
          deckStage.innerHTML = `
            <div style="display:flex; flex-direction:column; gap:12px;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <span class="mono" style="font-size:11.5px; color:#93C5FD; font-weight:700;">NODAL BENCH // KCL &amp; KVL ANALYZER</span>
                <span class="badge" style="background:rgba(16,185,129,0.18); color:#34D399; border-color:rgba(16,185,129,0.35);">Balanced</span>
              </div>
              <svg viewBox="0 0 360 110" width="100%" style="max-height:110px;">
                <rect x="18" y="20" width="324" height="72" rx="10" fill="none" stroke="rgba(148,163,184,0.35)" stroke-width="2" />
                <circle cx="18" cy="56" r="14" fill="#0F172A" stroke="#38BDF8" stroke-width="2"/>
                <text x="18" y="60" text-anchor="middle" fill="#E0F2FE" font-size="11" font-family="monospace" font-weight="700">12V</text>
                <rect x="92" y="10" width="66" height="20" rx="5" fill="#1E293B" stroke="#60A5FA" stroke-width="1.5"/>
                <text x="125" y="24" text-anchor="middle" fill="#93C5FD" font-size="10" font-family="monospace">R1 100&#937;</text>
                <rect x="206" y="10" width="66" height="20" rx="5" fill="#1E293B" stroke="#60A5FA" stroke-width="1.5"/>
                <text x="239" y="24" text-anchor="middle" fill="#93C5FD" font-size="10" font-family="monospace">R2 200&#937;</text>
                <circle cx="180" cy="20" r="5" fill="#34D399"/>
                <line x1="180" y1="20" x2="180" y2="92" stroke="#34D399" stroke-width="2" stroke-dasharray="4 3"/>
                <rect x="150" y="46" width="60" height="22" rx="5" fill="#064E3B" stroke="#34D399" stroke-width="1.5"/>
                <text x="180" y="61" text-anchor="middle" fill="#A7F3D0" font-size="10" font-family="monospace">Vn 8.0V</text>
              </svg>
              <div style="display:grid; grid-template-columns:repeat(3,1fr); gap:8px; font-family:var(--font-mono); font-size:11.5px;">
                <div style="padding:7px 9px; border-radius:7px; background:rgba(255,255,255,0.06);">Node Vn <strong style="display:block; color:#38BDF8;">8.00 V</strong></div>
                <div style="padding:7px 9px; border-radius:7px; background:rgba(255,255,255,0.06);">Loop &#931;V <strong style="display:block; color:#34D399;">0.00 V</strong></div>
                <div style="padding:7px 9px; border-radius:7px; background:rgba(255,255,255,0.06);">Pin Test <strong style="display:block; color:#FBBF24;">Ready</strong></div>
              </div>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:8px; border-top:1px solid #1E293B;">
              <span style="font-size:12px; color:#94A3B8;">Interactive pin wiring &amp; multimeter</span>
              <a href="lab.html?exp=kirchhoff-kcl-kvl&unit=simulation" class="btn btn-primary btn-sm">Launch Bench ${ZCOER.icon('arrowRight', 13)}</a>
            </div>
          `;
        } else if (activeDeck === 'sort') {
          const vals = sortFrames[sortIdx % sortFrames.length];
          deckStage.innerHTML = `
            <div style="display:flex; flex-direction:column; gap:10px;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <span class="mono" style="font-size:11.5px; color:#93C5FD; font-weight:700;">ALGORITHM TRACE // MERGE &amp; QUICK SORT</span>
                <button type="button" id="heroSortStepBtn" class="btn btn-secondary btn-sm" style="height:26px; font-size:11px; color:#F8FAFC; background:#1E293B; border-color:#334155;">Step Trace</button>
              </div>
              <div class="hero-deck-bars">
                ${vals.map((v, idx) => `<div class="hero-deck-bar ${sortIdx === 3 || idx < sortIdx ? 'is-accent' : (idx === sortIdx ? 'is-pivot' : '')}" style="height:${v}%;" title="${v}"></div>`).join('')}
              </div>
              <div class="mono" style="font-size:11.5px; color:#CBD5E1;">Array: [${vals.join(', ')}] &middot; Complexity: O(n log n)</div>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:8px; border-top:1px solid #1E293B;">
              <span style="font-size:12px; color:#94A3B8;">Pseudocode trace + 5 algorithms</span>
              <a href="lab.html?exp=sorting-algo&unit=simulation" class="btn btn-primary btn-sm">Launch Bench ${ZCOER.icon('arrowRight', 13)}</a>
            </div>
          `;
          deckStage.querySelector('#heroSortStepBtn')?.addEventListener('click', () => {
            sortIdx = (sortIdx + 1) % sortFrames.length;
            renderHeroDeck();
          });
        } else if (activeDeck === 'logic') {
          const outY = (logicA ^ logicB);
          deckStage.innerHTML = `
            <div style="display:flex; flex-direction:column; gap:12px;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <span class="mono" style="font-size:11.5px; color:#93C5FD; font-weight:700;">DIGITAL IC 7486 // LIVE XOR BENCH</span>
                <span class="mono" style="font-size:11.5px; color:${outY ? '#34D399' : '#94A3B8'};">Y = A &#8853; B = ${outY}</span>
              </div>
              <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:12px; border-radius:10px; background:#0B1221; border:1px solid #1E293B;">
                <div style="display:flex; flex-direction:column; gap:6px;">
                  <button type="button" id="heroGateA" class="btn btn-sm" style="height:28px; font-family:var(--font-mono); background:${logicA ? '#059669' : '#1E293B'}; color:#fff; border:1px solid #334155;">Input A = ${logicA}</button>
                  <button type="button" id="heroGateB" class="btn btn-sm" style="height:28px; font-family:var(--font-mono); background:${logicB ? '#059669' : '#1E293B'}; color:#fff; border:1px solid #334155;">Input B = ${logicB}</button>
                </div>
                <span class="mono" style="font-size:13px; color:#93C5FD;">[7486 XOR] &rarr;</span>
                <div class="mono" style="padding:10px 14px; border-radius:8px; background:${outY ? 'rgba(16,185,129,0.22)' : 'rgba(148,163,184,0.12)'}; border:1px solid ${outY ? '#34D399' : '#334155'}; font-weight:700; color:${outY ? '#34D399' : '#CBD5E1'};">LED Y = ${outY}</div>
              </div>
              <span style="font-size:11.5px; color:#94A3B8;">Click Input A or B above to toggle signal propagation live.</span>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:8px; border-top:1px solid #1E293B;">
              <span style="font-size:12px; color:#94A3B8;">Gates, Adders, MUX &amp; waveforms</span>
              <a href="lab.html?exp=logic-gates&unit=simulation" class="btn btn-primary btn-sm">Launch Bench ${ZCOER.icon('arrowRight', 13)}</a>
            </div>
          `;
          deckStage.querySelector('#heroGateA')?.addEventListener('click', () => { logicA = logicA ? 0 : 1; renderHeroDeck(); });
          deckStage.querySelector('#heroGateB')?.addEventListener('click', () => { logicB = logicB ? 0 : 1; renderHeroDeck(); });
        } else {
          deckStage.innerHTML = `
            <div style="display:flex; flex-direction:column; gap:10px;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <span class="mono" style="font-size:11.5px; color:#93C5FD; font-weight:700;">WEB VS CODE IDE // 57 ENVIRONMENTS</span>
                <span class="badge" style="background:rgba(56,189,248,0.18); color:#7DD3FC; border-color:rgba(56,189,248,0.35);">Redis Cached</span>
              </div>
              <pre class="mono" style="margin:0; padding:11px 12px; border-radius:8px; background:#0B1221; border:1px solid #1E293B; font-size:11.5px; line-height:1.5; color:#E2E8F0; overflow:hidden;"><span style="color:#4ADE80;">student@zcoer-lab:~$</span> gcc main.c -o out &amp;&amp; ./out
Enter two integers: <span style="color:#FBBF24;">17 25</span>
<span style="color:#38BDF8;">Sum: 42</span>  <span style="color:#94A3B8;">[Exit 0 &middot; Deduped]</span></pre>
              <div style="font-size:11.5px; color:#94A3B8;">C, C++, Python 3, Java 21, JS, TS, SQLite WASM &amp; live HTML/CSS preview.</div>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:8px; border-top:1px solid #1E293B;">
              <span style="font-size:12px; color:#94A3B8;">Zero install multi-file IDE &amp; Terminal</span>
              <a href="compiler.html" class="btn btn-primary btn-sm">Open Compiler ${ZCOER.icon('arrowRight', 13)}</a>
            </div>
          `;
        }
      }

      deckTabsHost.querySelectorAll('[data-deck]').forEach((btn) => {
        btn.addEventListener('click', () => {
          deckTabsHost.querySelectorAll('[data-deck]').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          activeDeck = btn.getAttribute('data-deck') || 'kcl';
          renderHeroDeck();
        });
      });
      renderHeroDeck();
    }

    // Hero search -> navigate cleanly into Labs Directory or open Ctrl+K
    const heroForm = document.getElementById('heroSearchForm');
    const heroInput = document.getElementById('heroSearchInput');
    if (heroForm && heroInput) {
      heroForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = heroInput.value.trim();
        global.location.href = q ? `labs.html?q=${encodeURIComponent(q)}` : 'labs.html';
      });
    }

    // Recent & Bookmarks Quick Resume
    const recentSec = document.getElementById('recentBookmarksSection');
    const recentGrid = document.getElementById('recentBookmarksGrid');
    if (recentSec && recentGrid && ZCOER.storage) {
      const combined = [];
      const seen = new Set();
      ZCOER.storage.getBookmarks().forEach((b) => { if (!seen.has(b.id)) { seen.add(b.id); combined.push({ ...b, kind: 'Bookmarked' }); } });
      ZCOER.storage.getRecent().forEach((r) => { if (!seen.has(r.id)) { seen.add(r.id); combined.push({ ...r, kind: 'Recent' }); } });
      if (combined.length) {
        recentSec.style.display = 'block';
        recentGrid.innerHTML = combined.slice(0, 4).map((item) => `
          <article class="card card-hover" style="padding:14px; display:flex; flex-direction:column; justify-content:space-between; gap:10px;">
            <div>
              <span class="badge ${item.kind === 'Bookmarked' ? 'badge-primary' : 'badge-accent'}">${ZCOER.icon(item.kind === 'Bookmarked' ? 'bookmarkFilled' : 'clock', 12)} ${esc(item.kind)}</span>
              <h3 style="font-size:14px; font-weight:700; margin-top:8px;">${esc(item.title)}</h3>
              <div style="font-size:12px; color:var(--muted); margin-top:2px;">${esc(item.subtitle || '')}</div>
            </div>
            <a href="${esc(item.href || 'lab.html')}" class="btn btn-secondary btn-sm">Resume ${ZCOER.icon('arrowRight', 13)}</a>
          </article>
        `).join('');
      }
    }

    // Featured Interactive Workbenches (from preloaded experiments.js)
    const featuredGrid = document.getElementById('featuredBenchesGrid');
    if (featuredGrid && ZCOER.experiments) {
      const picks = ['kirchhoff-kcl-kvl', 'sorting-algo', 'logic-gates', 'cantilever-beam', 'linear-regression-ml', 'dc-motor-load', 'planar-2dof-robot', 'crypto-arch']
        .map((id) => ZCOER.experiments[id])
        .filter(Boolean);
      featuredGrid.innerHTML = picks.map((e) => `
        <article class="card card-hover lab-grid-card">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:8px;">
              <span class="badge badge-primary">${esc(e.department.split('&')[0].trim())}</span>
              <span class="mono" style="font-size:11px; color:var(--muted);">${esc(e.duration || '30 mins')}</span>
            </div>
            <h3 style="font-size:14.5px; font-weight:700; color:var(--ink); line-height:1.35;">${esc(e.title)}</h3>
            <p class="line-clamp-2" style="font-size:12.5px; color:var(--muted); margin-top:6px;">${esc(e.aim)}</p>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:10px; border-top:1px solid var(--border);">
            <span style="font-size:11.5px; color:var(--muted);">${esc(e.difficulty || 'Interactive')}</span>
            <a href="lab.html?exp=${encodeURIComponent(e.id)}&unit=simulation" class="btn btn-primary btn-sm">Launch ${ZCOER.icon('arrowRight', 13)}</a>
          </div>
        </article>
      `).join('');
    }

    // Render 12 Engineering Branches asynchronously from compact IndexedDB-cached index
    const discGrid = document.getElementById('disciplinesGrid');
    if (discGrid) {
      discGrid.innerHTML = '<div style="grid-column:1/-1; padding:18px; text-align:center; color:var(--muted); font-size:13.5px;">Loading 12 engineering branches from local index...</div>';
      try {
        const u = await ZCOER.ensureCatalog();
        if (ZCOER.applyCanonicalStats) ZCOER.applyCanonicalStats(document, u.stats);
        discGrid.innerHTML = u.branches.map((b) => {
          const bc = u.countByBranch(b.id);
          return `
            <a href="labs.html?dept=${encodeURIComponent(b.id)}" class="card card-hover branch-card">
              <div style="display:flex; align-items:center; justify-content:space-between; gap:12px;">
                <div style="display:flex; align-items:center; gap:12px; min-width:0;">
                  <span class="disc-icon">${ZCOER.icon(b.icon, 20)}</span>
                  <div style="min-width:0;">
                    <h3 style="font-size:15.5px; font-weight:700; color:var(--ink); line-height:1.25;">${esc(b.name)}</h3>
                    <div style="font-size:12px; font-weight:600; color:var(--primary); margin-top:2px;">${bc.total.toLocaleString()} Labs &middot; ${bc.interactive + bc.institute} Benches</div>
                  </div>
                </div>
                <span style="color:var(--muted); flex-shrink:0;">${ZCOER.icon('arrowRight', 16)}</span>
              </div>
              <p class="line-clamp-2" style="font-size:13px; color:var(--muted); line-height:1.55;">${esc(b.desc)}</p>
            </a>
          `;
        }).join('');
      } catch {
        discGrid.innerHTML = `
          <div class="card" style="grid-column:1/-1; padding:20px; text-align:center;">
            <p style="font-size:13.5px; color:var(--muted); margin-bottom:10px;">Unable to load unified branch index.</p>
            <a href="labs.html" class="btn btn-primary btn-sm">Open Directory</a>
          </div>
        `;
      }
    }

    // About Tab Switcher
    const aboutCopy = {
      overview: 'ZCOER Virtual Labs delivers interactive physical modeling, browser code execution, and structured practical workflows directly on student workstations without login walls or lab bottlenecks.',
      features: 'Powered by an IndexedDB-cached local search index, dynamic on-demand simulator modules, Service Worker asset caching, and Redis-deduplicated compiler execution for 180+ simultaneous classroom users.',
      objectives: 'Provide unified access across 12 engineering branches and 43 categories with consistent aim, equations, checklists, calibrated instruments, and printable PDF reports.'
    };
    const aboutBody = document.getElementById('aboutTabBody');
    document.querySelectorAll('#aboutTabBar [data-about]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#aboutTabBar [data-about]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const key = btn.getAttribute('data-about');
        if (aboutBody && aboutCopy[key]) aboutBody.textContent = aboutCopy[key];
      });
    });

    // Consortium Media Switcher
    const iitbImg = document.getElementById('iitbShowcaseImg');
    document.querySelectorAll('[data-iitbview]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-iitbview]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const view = btn.getAttribute('data-iitbview');
        if (iitbImg) {
          iitbImg.src = view === 'map' ? 'assets/images/iitb/nodal-map.png' : 'assets/images/iitb/home-img.jpeg';
          iitbImg.alt = view === 'map' ? 'Virtual Labs National Nodal Centers Map' : 'Virtual Labs Interactive Engineering Showcase';
        }
      });
    });

    // Nodal Form
    const form = document.getElementById('nodalContactForm');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
          type: 'nodal-inquiry',
          name: document.getElementById('ncName').value,
          department: document.getElementById('ncDept').value,
          email: document.getElementById('ncEmail').value,
          message: document.getElementById('ncMsg').value
        };
        ZCOER.storage.addFeedback(payload);
        if (ZCOER.cloud) await ZCOER.cloud.submitNodalRequest(payload);
        const st = document.getElementById('ncStatus');
        st.textContent = 'Request saved cleanly on your device.';
        st.style.display = 'block';
        form.reset();
      });
    }
  });
})(window);
