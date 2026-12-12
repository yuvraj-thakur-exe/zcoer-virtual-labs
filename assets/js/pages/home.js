/**
 * ZCOER Virtual Labs — Portal Home Controller (index.html)
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  document.addEventListener('DOMContentLoaded', function () {
    ZCOER.shell.init('home');
    const esc = ZCOER.escapeHtml;

    const stats = ZCOER.vlabStats || { disciplineCount: 11, labCount: 306, experimentCount: 2788 };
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
            href: `simulation.html?exp=${encodeURIComponent(e.id)}`
          });
        }
      });

      (ZCOER.upstreamExperiments || []).forEach((u) => {
        if (hits.length < 5 && (u.title.toLowerCase().includes(q) || u.institute.toLowerCase().includes(q))) {
          hits.push({
            title: u.title,
            sub: `${u.institute} · Cloned MoE Repository`,
            badge: 'Repo',
            badgeCls: 'badge-accent',
            href: `simulation.html?repo=${encodeURIComponent(u.repo)}`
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
                    ? `simulation.html?repo=${encodeURIComponent(ex.localRepo)}`
                    : `simulation.html?exp=${encodeURIComponent(ex.simId)}&refTitle=${encodeURIComponent(ex.name)}&refLab=${encodeURIComponent(lab.name)}&refLabId=${encodeURIComponent(lab.id)}&refPic=${encodeURIComponent(lab.pic)}&refDisc=${encodeURIComponent(d.name)}&refUrl=${encodeURIComponent(ex.url)}`
                });
                if (hits.length >= 8) break outer;
              }
            }
          }
        }
      }

      if (!hits.length) {
        return `<div style="padding:14px 12px; font-size:13px; color:var(--muted);">No quick matches for "${esc(qRaw)}". Press Enter to search full 2,788-experiment directory.</div>`;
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
            <a href="${esc(item.href || 'simulation.html')}" class="btn btn-secondary btn-sm">Resume ${ZCOER.icon('arrowRight', 13)}</a>
          </article>
        `).join('');
      }
    }

    // ZCOER Departments Directory Grid (clean 3-col cards with dynamic lab/exp counts & hover arrows)
    const discGrid = document.getElementById('disciplinesGrid');
    if (discGrid && ZCOER.departments) {
      const catById = Object.fromEntries((ZCOER.vlabCatalog || []).map((c) => [c.id, c]));
      const deptCards = ZCOER.departments.map((d) => {
        const cat = catById[d.broadId];
        const countLabel = cat ? `${cat.labCount} Labs · ${cat.expCount} Exps` : 'Interactive Workbench';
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

      const phyCat = catById['phy-sci'];
      const chemCat = catById['chem-sci'];
      const feLabs = (phyCat ? phyCat.labCount : 0) + (chemCat ? chemCat.labCount : 0);
      const feExps = (phyCat ? phyCat.expCount : 0) + (chemCat ? chemCat.expCount : 0);
      const feCard = `
        <a href="labs.html?disc=phy-sci" class="card card-hover" style="padding:18px; display:flex; flex-direction:column; justify-content:space-between; gap:12px;">
          <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:12px;">
            <div style="display:flex; align-items:center; gap:12px; min-width:0;">
              <span class="disc-icon">${ZCOER.icon('atom', 20)}</span>
              <div style="min-width:0;">
                <h3 style="font-size:15.5px; font-weight:700; color:var(--ink); line-height:1.25;">Engineering Sciences (FE)</h3>
                <div style="font-size:12px; font-weight:600; color:var(--primary); margin-top:2px;">${feLabs} Labs &middot; ${feExps} Exps</div>
              </div>
            </div>
            <span class="dept-card-arrow">${ZCOER.icon('arrowRight', 16)}</span>
          </div>
          <p class="line-clamp-2" style="font-size:13px; color:var(--muted); line-height:1.55;">First-year foundation labs covering Engineering Physics, Physical Optics, Solid State &amp; Applied Chemistry.</p>
        </a>
      `;

      discGrid.innerHTML = [...deptCards, feCard].join('');
    }

    // All 11 National Virtual Labs Disciplines Grid + Full Matrix Summary Card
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
            <a href="simulation.html?exp=${encodeURIComponent(d.defaultSim)}" class="btn btn-secondary btn-sm">Open Bench</a>
          </div>
        </article>
      `).join('');

      const summaryCard = `
        <article class="card card-hover" style="padding:16px; display:flex; flex-direction:column; gap:10px; background:var(--bg-subtle); border-style:dashed;">
          <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:10px;">
            <div style="display:flex; align-items:center; gap:11px; min-width:0;">
              <a href="labs.html" class="disc-icon" aria-label="Complete Directory">
                ${ZCOER.icon('layers', 20)}
              </a>
              <div style="min-width:0;">
                <h3 style="font-size:15px; font-weight:700; line-height:1.25;">Full Consortium Matrix</h3>
                <div style="font-size:12px; color:var(--muted); margin-top:2px;">All ${stats.disciplineCount} Disciplines &middot; National Catalog</div>
              </div>
            </div>
            <span class="badge badge-success tnum" style="flex-shrink:0;">${stats.labCount} &middot; ${stats.experimentCount.toLocaleString()}</span>
          </div>
          <p class="line-clamp-2" style="font-size:13px; color:var(--muted); line-height:1.5;">Search across all ${stats.experimentCount.toLocaleString()} experiments, ${simCount} HiDPI interactive benches &amp; ${repoCount} MoE institute simulators.</p>
          <div style="display:flex; gap:8px; margin-top:auto; padding-top:10px; border-top:1px solid var(--border); flex-wrap:wrap;">
            <a href="labs.html" class="btn btn-primary btn-sm">Open Experiments Table</a>
            <a href="labs.html?source=local-repo" class="btn btn-secondary btn-sm">${repoCount} MoE Repos</a>
          </div>
        </article>
      `;

      broadGrid.innerHTML = discCards + summaryCard;
    }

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
              <a href="simulation.html?exp=${encodeURIComponent(e.id)}" class="btn btn-primary btn-sm">Launch Lab ${ZCOER.icon('arrowRight', 13)}</a>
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
        renderSimGrid();
      });
    });
    renderSimGrid();

    // About Tab Switcher
    const secInfo = ZCOER.vlabOfficialSections || {};
    const aboutCopy = {
      overview: secInfo.overview || 'Virtual Labs deliver physical modeling, interactive apparatus simulations, and measured engineering behaviors directly on student workstations without equipment scarcity or setup overhead.',
      features: secInfo.features || 'Each workbench pairs governing equations and structured step-by-step procedures with calibrated live telemetry readouts, offline persistence, local PC backup/restore, and printable HTML/PDF lab reports.',
      objectives: secInfo.objectives || 'Provide structured practical simulation access across all 11 engineering and science disciplines for UG and PG courses with rapid offline search across 306 national labs.',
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
