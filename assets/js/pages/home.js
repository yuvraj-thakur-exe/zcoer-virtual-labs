/**
 * ZCOER Virtual Labs — Portal Home Controller (index.html)
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  document.addEventListener('DOMContentLoaded', function () {
    ZCOER.shell.init('home');
    const esc = ZCOER.escapeHtml;

    const stats = ZCOER.vlabStats || { disciplineCount: 10, labCount: 271, experimentCount: 2436 };
    const simCount = Object.keys(ZCOER.experiments || {}).length;
    const repoCount = (ZCOER.upstreamExperiments || []).length;

    const iconMap = {
      heroSearchIcon: ['search', 17],
      featIcon1: ['laptop', 19],
      featIcon2: ['activity', 19],
      featIcon3: ['code', 19],
      featIcon4: ['fileText', 19],
      contactPinIcon: ['mapPin', 17],
      contactMailIcon: ['mail', 17]
    };
    Object.entries(iconMap).forEach(([id, [name, sz]]) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = ZCOER.icon(name, sz);
    });

    const statExps = document.getElementById('statExpsVal');
    if (statExps) statExps.textContent = stats.experimentCount.toLocaleString();

    // Morphing Interactive STEM Preview Deck in Hero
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
            <div class="hero-deck-visual" style="gap:12px;">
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
            <div style="position:relative; z-index:1; display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:8px; border-top:1px solid rgba(255,255,255,0.1);">
              <span style="font-size:12px; color:#94A3B8;">Interactive pin wiring &amp; multimeter</span>
              <a href="aim.html?exp=kirchhoff-kcl-kvl" class="btn btn-primary btn-sm">Launch Bench ${ZCOER.icon('arrowRight', 13)}</a>
            </div>
          `;
        } else if (activeDeck === 'sort') {
          const vals = sortFrames[sortIdx % sortFrames.length];
          deckStage.innerHTML = `
            <div class="hero-deck-visual" style="gap:10px;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <span class="mono" style="font-size:11.5px; color:#93C5FD; font-weight:700;">ALGORITHM TRACE // MERGE &amp; QUICK SORT</span>
                <button type="button" id="heroSortStepBtn" class="btn btn-secondary btn-sm" style="height:26px; font-size:11px; color:#F8FAFC; background:rgba(255,255,255,0.12); border-color:rgba(255,255,255,0.2);">Step Trace</button>
              </div>
              <div class="hero-deck-bars">
                ${vals.map((v, idx) => `<div class="hero-deck-bar ${sortIdx === 3 || idx < sortIdx ? 'is-accent' : (idx === sortIdx ? 'is-pivot' : '')}" style="height:${v}%;" title="${v}"></div>`).join('')}
              </div>
              <div class="mono" style="font-size:11.5px; color:#CBD5E1;">Array: [${vals.join(', ')}] &middot; Complexity: O(n log n)</div>
            </div>
            <div style="position:relative; z-index:1; display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:8px; border-top:1px solid rgba(255,255,255,0.1);">
              <span style="font-size:12px; color:#94A3B8;">Pseudocode line trace + 5 algorithms</span>
              <a href="aim.html?exp=sorting-algo" class="btn btn-primary btn-sm">Launch Bench ${ZCOER.icon('arrowRight', 13)}</a>
            </div>
          `;
          deckStage.querySelector('#heroSortStepBtn')?.addEventListener('click', () => {
            sortIdx = (sortIdx + 1) % sortFrames.length;
            renderHeroDeck();
          });
        } else if (activeDeck === 'logic') {
          const outY = (logicA ^ logicB);
          deckStage.innerHTML = `
            <div class="hero-deck-visual" style="gap:12px;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <span class="mono" style="font-size:11.5px; color:#93C5FD; font-weight:700;">DIGITAL IC 7486 // LIVE XOR BENCH</span>
                <span class="mono" style="font-size:11.5px; color:${outY ? '#34D399' : '#94A3B8'};">Y = A &#8853; B = ${outY}</span>
              </div>
              <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:12px; border-radius:10px; background:rgba(255,255,255,0.06);">
                <div style="display:flex; flex-direction:column; gap:6px;">
                  <button type="button" id="heroGateA" class="btn btn-sm" style="height:28px; font-family:var(--font-mono); background:${logicA ? '#059669' : '#1E293B'}; color:#fff; border:1px solid rgba(255,255,255,0.2);">Input A = ${logicA}</button>
                  <button type="button" id="heroGateB" class="btn btn-sm" style="height:28px; font-family:var(--font-mono); background:${logicB ? '#059669' : '#1E293B'}; color:#fff; border:1px solid rgba(255,255,255,0.2);">Input B = ${logicB}</button>
                </div>
                <span class="mono" style="font-size:13px; color:#93C5FD;">&#91;7486 XOR&#93; &rarr;</span>
                <div class="mono" style="padding:10px 14px; border-radius:8px; background:${outY ? 'rgba(16,185,129,0.22)' : 'rgba(148,163,184,0.12)'}; border:1px solid ${outY ? '#34D399' : 'rgba(148,163,184,0.3)'}; font-weight:700; color:${outY ? '#34D399' : '#CBD5E1'};">LED Y = ${outY}</div>
              </div>
              <span style="font-size:11.5px; color:#94A3B8;">Click Input A or B above to toggle live signal propagation.</span>
            </div>
            <div style="position:relative; z-index:1; display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:8px; border-top:1px solid rgba(255,255,255,0.1);">
              <span style="font-size:12px; color:#94A3B8;">Gates, Adders, MUX &amp; timing waveforms</span>
              <a href="aim.html?exp=logic-gates" class="btn btn-primary btn-sm">Launch Bench ${ZCOER.icon('arrowRight', 13)}</a>
            </div>
          `;
          deckStage.querySelector('#heroGateA')?.addEventListener('click', () => { logicA = logicA ? 0 : 1; renderHeroDeck(); });
          deckStage.querySelector('#heroGateB')?.addEventListener('click', () => { logicB = logicB ? 0 : 1; renderHeroDeck(); });
        } else {
          deckStage.innerHTML = `
            <div class="hero-deck-visual" style="gap:10px;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <span class="mono" style="font-size:11.5px; color:#93C5FD; font-weight:700;">CLOUD + WASM VS CODE COMPILER</span>
                <span class="badge" style="background:rgba(56,189,248,0.18); color:#7DD3FC; border-color:rgba(56,189,248,0.35);">57 Environments</span>
              </div>
              <pre class="mono" style="margin:0; padding:11px 12px; border-radius:8px; background:rgba(0,0,0,0.42); border:1px solid rgba(255,255,255,0.08); font-size:11.5px; line-height:1.5; color:#E2E8F0; overflow:hidden;"><span style="color:#4ADE80;">student@zcoer-lab:~$</span> gcc main.c -o out &amp;&amp; ./out
Enter two integers: <span style="color:#FBBF24;">17 25</span>
<span style="color:#38BDF8;">Sum: 42</span>  <span style="color:#94A3B8;">[Exit 0 &middot; Redis Cached]</span></pre>
              <div style="font-size:11.5px; color:#94A3B8;">Supports C, C++, Python 3, Java 21, JS, TS, SQL &amp; multi-file HTML Preview.</div>
            </div>
            <div style="position:relative; z-index:1; display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:8px; border-top:1px solid rgba(255,255,255,0.1);">
              <span style="font-size:12px; color:#94A3B8;">Zero install multi-file IDE &amp; Bash</span>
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

    // Inline Hero Live Search Bar
    const heroForm = document.getElementById('heroSearchForm');
    const heroInput = document.getElementById('heroSearchInput');
    const heroResults = document.getElementById('heroSearchResults');

    function buildHeroMatches(qRaw) {
      const q = (qRaw || '').trim().toLowerCase();
      if (!q) return '';
      const hits = [];

      Object.values(ZCOER.experiments || {}).forEach((e) => {
        if (hits.length < 3 && (e.title.toLowerCase().includes(q) || e.department.toLowerCase().includes(q))) {
          hits.push({
            title: e.title,
            sub: `${e.department} · Interactive Bench`,
            badge: 'Sim',
            badgeCls: 'badge-primary',
            href: `aim.html?exp=${encodeURIComponent(e.id)}`
          });
        }
      });

      (ZCOER.upstreamExperiments || []).forEach((u) => {
        if (hits.length < 5 && (u.title.toLowerCase().includes(q) || u.institute.toLowerCase().includes(q))) {
          hits.push({
            title: u.title,
            sub: `${u.institute} · Institute Simulator`,
            badge: 'Sim',
            badgeCls: 'badge-accent',
            href: `aim.html?repo=${encodeURIComponent(u.repo)}`
          });
        }
      });

      if (hits.length < 8) {
        outer: for (const d of (ZCOER.vlabCatalog || [])) {
          for (const lab of (d.labs || [])) {
            for (const ex of (lab.experiments || [])) {
              if (ex.name.toLowerCase().includes(q) || lab.name.toLowerCase().includes(q)) {
                hits.push({
                  title: ex.name,
                  sub: `${d.short} · ${lab.name} (${lab.pic})`,
                  badge: 'VLab',
                  badgeCls: 'badge-success',
                  href: ex.localRepo
                    ? `aim.html?repo=${encodeURIComponent(ex.localRepo)}`
                    : `aim.html?exp=${encodeURIComponent(ex.simId)}&refTitle=${encodeURIComponent(ex.name)}&refLab=${encodeURIComponent(lab.name)}&refLabId=${encodeURIComponent(lab.id)}&refPic=${encodeURIComponent(lab.pic)}&refDisc=${encodeURIComponent(d.name)}&refUrl=${encodeURIComponent(ex.url)}`
                });
                if (hits.length >= 8) break outer;
              }
            }
          }
        }
      }

      if (!hits.length) {
        return `<div style="padding:14px 12px; font-size:13px; color:var(--muted);">No quick matches for "${esc(qRaw)}". Press Enter to search full ${stats.experimentCount.toLocaleString()}-experiment directory.</div>`;
      }

      return hits.map((h) => `
        <a class="cmd-item" href="${esc(h.href)}" role="option">
          <div style="min-width:0;">
            <div style="font-size:13.5px; font-weight:600; color:var(--ink); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(h.title)}</div>
            <div style="font-size:12px; color:var(--muted);">${esc(h.sub)}</div>
          </div>
          <span class="badge ${h.badgeCls}">${esc(h.badge)}</span>
        </a>
      `).join('');
    }

    if (heroInput && heroResults) {
      heroInput.addEventListener('input', () => {
        const html = buildHeroMatches(heroInput.value);
        if (html) {
          heroResults.innerHTML = html;
          heroResults.classList.add('open');
        } else {
          heroResults.classList.remove('open');
        }
      });
      document.addEventListener('click', (e) => {
        if (!heroForm.parentElement.contains(e.target)) heroResults.classList.remove('open');
      });
    }
    if (heroForm && heroInput) {
      heroForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = heroInput.value.trim();
        global.location.href = q ? `labs.html?q=${encodeURIComponent(q)}` : 'labs.html';
      });
    }

    // Recently Opened & Bookmarked Quick Workspace Strip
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
            <a href="${esc(item.href || 'aim.html')}" class="btn btn-secondary btn-sm">Resume ${ZCOER.icon('arrowRight', 13)}</a>
          </article>
        `).join('');
      }
    }

    function renderDepartmentDirectories() {
      const discGrid = document.getElementById('disciplinesGrid');
      const curStats = ZCOER.vlabStats || stats;
      if (discGrid && ZCOER.departments) {
        const allLabs = (ZCOER.vlabCatalog || []).flatMap((c) => c.labs || []);
        const countByBranch = (branchId) => {
          const matched = allLabs.filter((l) => Array.isArray(l.branches) && l.branches.includes(branchId));
          return { labs: matched.length, exps: matched.reduce((s, l) => s + (l.experiments?.length || 0), 0) };
        };
        const deptCards = ZCOER.departments.map((d) => {
          const bc = countByBranch(d.id);
          const countLabel = bc.labs ? `${bc.labs} Labs · ${bc.exps.toLocaleString()} Exps` : 'Interactive Workbench';
          return `
            <a href="labs.html?dept=${encodeURIComponent(d.id)}" class="card card-hover" style="padding:18px; display:flex; flex-direction:column; justify-content:space-between; gap:12px;">
              <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:12px;">
                <div style="display:flex; align-items:center; gap:12px; min-width:0;">
                  <span class="disc-icon">${ZCOER.icon(d.icon, 20)}</span>
                  <div style="min-width:0;">
                    <h3 style="font-size:15.5px; font-weight:700; color:var(--ink); line-height:1.25;">${esc(d.name)}</h3>
                    <div style="font-size:12px; font-weight:600; color:var(--primary); margin-top:2px;">${esc(countLabel)}</div>
                  </div>
                </div>
                <span class="dept-card-arrow">${ZCOER.icon('arrowRight', 16)}</span>
              </div>
              <p class="line-clamp-2" style="font-size:13px; color:var(--muted); line-height:1.55;">${esc(d.desc)}</p>
            </a>
          `;
        });

        const chemCount = countByBranch('chem');
        const chemLabel = chemCount.labs ? `${chemCount.labs} Labs &middot; ${chemCount.exps.toLocaleString()} Exps` : 'Chemical &amp; Process Labs';
        const chemCard = `
          <a href="labs.html?dept=chem" class="card card-hover" style="padding:18px; display:flex; flex-direction:column; justify-content:space-between; gap:12px;">
            <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:12px;">
              <div style="display:flex; align-items:center; gap:12px; min-width:0;">
                <span class="disc-icon">${ZCOER.icon('flask', 20)}</span>
                <div style="min-width:0;">
                  <h3 style="font-size:15.5px; font-weight:700; color:var(--ink); line-height:1.25;">Chemical Engineering</h3>
                  <div style="font-size:12px; font-weight:600; color:var(--primary); margin-top:2px;">${chemLabel}</div>
                </div>
              </div>
              <span class="dept-card-arrow">${ZCOER.icon('arrowRight', 16)}</span>
            </div>
            <p class="line-clamp-2" style="font-size:13px; color:var(--muted); line-height:1.55;">Process control, mass &amp; heat transfer, thermodynamics, fluid mechanics, and applied chemistry labs.</p>
          </a>
        `;

        const feCount = countByBranch('fe');
        const feLabel = feCount.labs ? `${feCount.labs} Labs &middot; ${feCount.exps.toLocaleString()} Exps` : 'Physics, Chemistry &amp; FE Math';
        const feCard = `
          <a href="labs.html?dept=fe" class="card card-hover" style="padding:18px; display:flex; flex-direction:column; justify-content:space-between; gap:12px;">
            <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:12px;">
              <div style="display:flex; align-items:center; gap:12px; min-width:0;">
                <span class="disc-icon">${ZCOER.icon('atom', 20)}</span>
                <div style="min-width:0;">
                  <h3 style="font-size:15.5px; font-weight:700; color:var(--ink); line-height:1.25;">Engineering Sciences (FE)</h3>
                  <div style="font-size:12px; font-weight:600; color:var(--primary); margin-top:2px;">${feLabel}</div>
                </div>
              </div>
              <span class="dept-card-arrow">${ZCOER.icon('arrowRight', 16)}</span>
            </div>
            <p class="line-clamp-2" style="font-size:13px; color:var(--muted); line-height:1.55;">First-year foundation labs covering Engineering Physics, Mathematics, Optics, Solid State &amp; Applied Chemistry.</p>
          </a>
        `;

        discGrid.innerHTML = [...deptCards, chemCard, feCard].join('');
      }

      // All 10 Active National Virtual Labs Disciplines Grid + Full Matrix Summary Card
      const broadGrid = document.getElementById('broadDisciplinesGrid');
      if (broadGrid && ZCOER.vlabCatalog) {
        const discCards = ZCOER.vlabCatalog.map((d) => `
          <article class="card card-hover" style="padding:16px; display:flex; flex-direction:column; gap:10px;">
            <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:10px;">
              <div style="display:flex; align-items:center; gap:11px; min-width:0;">
                <a href="labs.html?disc=${encodeURIComponent(d.id)}" class="disc-icon" aria-label="${esc(d.name)}">
                  ${ZCOER.icon(d.icon, 20)}
                </a>
                <div style="min-width:0;">
                  <h3 style="font-size:15px; font-weight:700; line-height:1.25;">${esc(d.name)}</h3>
                  <div style="font-size:12px; color:var(--muted); margin-top:2px;">${esc(d.short)} Track</div>
                </div>
              </div>
              <span class="badge badge-primary tnum" style="flex-shrink:0;">${d.labCount} &middot; ${d.expCount}</span>
            </div>
            <p class="line-clamp-2" style="font-size:13px; color:var(--muted); line-height:1.5;">${esc(d.desc)}</p>
            <div style="display:flex; gap:8px; margin-top:auto; padding-top:10px; border-top:1px solid var(--border); flex-wrap:wrap;">
              <a href="labs.html?disc=${encodeURIComponent(d.id)}" class="btn btn-primary btn-sm">Browse ${d.labCount} Labs</a>
              <a href="aim.html?exp=${encodeURIComponent(d.defaultSim)}" class="btn btn-secondary btn-sm">Open Bench</a>
            </div>
          </article>
        `).join('');

        const summaryCard = `
          <article class="card card-hover" style="padding:16px; display:flex; flex-direction:column; gap:10px; background:var(--glass-subtle); border-style:dashed;">
            <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:10px;">
              <div style="display:flex; align-items:center; gap:11px; min-width:0;">
                <a href="labs.html" class="disc-icon" aria-label="Complete Directory">
                  ${ZCOER.icon('layers', 20)}
                </a>
                <div style="min-width:0;">
                  <h3 style="font-size:15px; font-weight:700; line-height:1.25;">Full Consortium Matrix</h3>
                  <div style="font-size:12px; color:var(--muted); margin-top:2px;">All ${curStats.disciplineCount} Disciplines &middot; National Catalog</div>
                </div>
              </div>
              <span class="badge badge-success tnum" style="flex-shrink:0;">${curStats.labCount} &middot; ${curStats.experimentCount.toLocaleString()}</span>
            </div>
            <p class="line-clamp-2" style="font-size:13px; color:var(--muted); line-height:1.5;">Search across all ${curStats.experimentCount.toLocaleString()} experiments, ${simCount} HiDPI interactive benches &amp; ${repoCount} institute simulators.</p>
            <div style="display:flex; gap:8px; margin-top:auto; padding-top:10px; border-top:1px solid var(--border); flex-wrap:wrap;">
              <a href="labs.html" class="btn btn-primary btn-sm">Open Experiments Table</a>
              <a href="labs.html?source=local-repo" class="btn btn-secondary btn-sm">${repoCount} Institute Sims</a>
            </div>
          </article>
        `;

        broadGrid.innerHTML = discCards + summaryCard;
      }
    }

    renderDepartmentDirectories();
    ZCOER.onCatalogReady = function () {
      const s = ZCOER.vlabStats || stats;
      if (statExps) statExps.textContent = s.experimentCount.toLocaleString();
      renderDepartmentDirectories();
      if (heroInput && heroInput.value.trim() && heroResults) {
        heroResults.innerHTML = buildHeroMatches(heroInput.value);
      }
    };

    // Filterable 17 Interactive Simulators Suite
    const featuredGrid = document.getElementById('featuredLabsGrid');
    const simsMoreWrap = document.getElementById('homeSimsMoreWrap');
    const FEATURED_PRIORITY = ['kirchhoff-kcl-kvl', 'sorting-algo', 'diode-opamp', 'bst-graph', 'planar-2dof-robot', 'fluid-bernoulli'];
    const simGroupMap = {
      comp: 'cs', it: 'cs', aids: 'cs', aiml: 'cs',
      entc: 'ee', ece: 'ee', elec: 'ee',
      mech: 'mech', civil: 'mech',
      chem: 'sci', sci: 'sci'
    };
    let activeSimGroup = 'all';
    let showAllSims = false;

    function renderSimGrid() {
      if (!featuredGrid || !ZCOER.experiments) return;
      const allMatching = Object.values(ZCOER.experiments).filter((e) => {
        if (activeSimGroup === 'all') return true;
        return (simGroupMap[e.deptId] || 'sci') === activeSimGroup;
      });
      const prioritized = activeSimGroup === 'all' && !showAllSims
        ? [
            ...FEATURED_PRIORITY.map((id) => ZCOER.experiments[id]).filter(Boolean),
            ...allMatching.filter((e) => !FEATURED_PRIORITY.includes(e.id))
          ].slice(0, 6)
        : allMatching;

      featuredGrid.innerHTML = prioritized.map((e) => {
        const done = ZCOER.storage.isCompleted(e.id);
        return `
          <article class="card card-hover" style="padding:18px; display:flex; flex-direction:column; justify-content:space-between; gap:12px;">
            <div>
              <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
                <span class="badge">${esc(e.department)}</span>
                ${done ? '<span class="badge badge-success"><span class="dot"></span> Completed</span>' : `<span class="badge badge-primary">${esc(e.duration)}</span>`}
              </div>
              <h3 style="font-size:15.5px; font-weight:700; margin:10px 0 6px; color:var(--ink);">${esc(e.title)}</h3>
              <p class="line-clamp-2" style="font-size:13px; color:var(--muted); line-height:1.55;">${esc(e.aim)}</p>
            </div>
            <div style="display:flex; align-items:center; justify-content:space-between; padding-top:10px; border-top:1px solid var(--border);">
              <span style="font-size:12px; color:var(--muted);">${esc(e.difficulty)}</span>
              <a href="aim.html?exp=${encodeURIComponent(e.id)}" class="btn btn-primary btn-sm">Launch Lab ${ZCOER.icon('arrowRight', 13)}</a>
            </div>
          </article>
        `;
      }).join('');

      if (simsMoreWrap) {
        if (activeSimGroup === 'all' && allMatching.length > 6) {
          simsMoreWrap.innerHTML = `
            <button id="toggleAllSimsBtn" type="button" class="btn btn-secondary btn-sm">
              ${showAllSims ? 'Collapse to 6 Flagship Benches' : `Show All ${allMatching.length} Interactive Benches (${allMatching.length - 6} More)`}
            </button>
            <a href="labs.html?source=native" class="btn btn-ghost btn-sm">Open Benches in Directory ${ZCOER.icon('arrowRight', 13)}</a>
          `;
          document.getElementById('toggleAllSimsBtn').addEventListener('click', () => {
            showAllSims = !showAllSims;
            renderSimGrid();
          });
        } else {
          simsMoreWrap.innerHTML = '';
        }
      }
    }

    document.querySelectorAll('#homeSimFilterPills [data-simgrp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#homeSimFilterPills [data-simgrp]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeSimGroup = btn.getAttribute('data-simgrp');
        if (ZCOER.transition) ZCOER.transition(renderSimGrid);
        else renderSimGrid();
      });
    });
    renderSimGrid();

    // About Tab Switcher
    const secInfo = ZCOER.vlabOfficialSections || {};
    const aboutCopy = {
      overview: secInfo.overview || 'Virtual Labs deliver physical modeling, interactive apparatus simulations, and measured engineering behaviors directly on student workstations without equipment scarcity or setup overhead.',
      features: secInfo.features || 'Each workbench pairs governing equations and structured step-by-step procedures with calibrated live telemetry readouts, offline persistence, local PC backup/restore, and printable HTML/PDF lab reports.',
      objectives: secInfo.objectives || 'Provide structured practical simulation access across 10 engineering and science disciplines for UG and PG courses with instant web search across 271 organized national labs.',
      philosophy: secInfo.philosophy || 'Hardware limits or remote campus constraints should never block experimentation. Interactive simulation models convert mathematical equations into observable visual intuition at zero equipment risk.'
    };
    const aboutBody = document.getElementById('aboutTabBody');
    if (aboutBody && aboutCopy.overview) aboutBody.textContent = aboutCopy.overview;
    document.querySelectorAll('#aboutTabBar [data-about]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#aboutTabBar [data-about]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const key = btn.getAttribute('data-about');
        if (aboutBody && aboutCopy[key]) aboutBody.textContent = aboutCopy[key];
      });
    });

    // Consortium Showcase Media Switcher
    const iitbImg = document.getElementById('iitbShowcaseImg');
    document.querySelectorAll('[data-iitbview]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-iitbview]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const view = btn.getAttribute('data-iitbview');
        if (iitbImg) {
          iitbImg.src = view === 'map' ? 'assets/images/iitb/nodal-map.png' : 'assets/images/iitb/home-img.jpeg';
          iitbImg.alt = view === 'map' ? 'Virtual Labs National Nodal Centers Map' : 'Virtual Labs IIT Bombay Interactive Lab Environment';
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
        st.textContent = 'Request saved cleanly on your PC.';
        st.style.display = 'block';
        form.reset();
      });
    }
  });
})(window);
