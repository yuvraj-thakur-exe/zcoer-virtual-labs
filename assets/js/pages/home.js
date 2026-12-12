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

    const elDiscs = document.getElementById('kpiDiscs');
    const elLabs = document.getElementById('kpiLabs');
    const elSims = document.getElementById('kpiSims');
    const elCompleted = document.getElementById('kpiCompleted');

    if (elDiscs) elDiscs.textContent = String(stats.disciplineCount);
    if (elLabs) elLabs.textContent = `${stats.labCount} / ${stats.experimentCount.toLocaleString()}`;
    if (elSims) elSims.textContent = `${simCount} + ${repoCount} Repos`;
    if (elCompleted) elCompleted.textContent = `${ZCOER.storage.getCompletedCount()} / ${simCount}`;

    const heroZprnNote = document.getElementById('heroZprnNote');
    const heroZprnCta = document.getElementById('heroZprnCta');
    const authUser = ZCOER.auth && ZCOER.auth.getUser ? ZCOER.auth.getUser() : null;
    if (authUser && heroZprnNote && heroZprnCta) {
      if (authUser.role === 'admin') {
        heroZprnNote.innerHTML = `Active Admin: <strong class="mono">${esc(authUser.zprn)}</strong>`;
        heroZprnCta.textContent = 'Admin (/zeal)';
        heroZprnCta.href = '/index.html/zeal';
      } else if (authUser.role === 'teacher' || authUser.role === 'faculty') {
        heroZprnNote.innerHTML = `Signed in: <strong class="mono">${esc(authUser.zprn)}</strong> (${esc(authUser.fullName)})`;
        heroZprnCta.textContent = 'Presenty Console';
      } else {
        heroZprnNote.innerHTML = `Signed in: <strong class="mono">${esc(authUser.zprn)}</strong> (${esc(authUser.fullName)})`;
        heroZprnCta.textContent = 'My Portfolio';
      }
    }

    const iconMap = {
      featIcon1: ['laptop', 19],
      featIcon2: ['activity', 19],
      featIcon3: ['award', 19],
      featIcon4: ['fileText', 19],
      contactPinIcon: ['mapPin', 17],
      contactMailIcon: ['mail', 17]
    };
    Object.entries(iconMap).forEach(([id, [name, sz]]) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = ZCOER.icon(name, sz);
    });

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
            <a href="${esc(item.href || 'lab.html')}" class="btn btn-secondary btn-sm">Resume ${ZCOER.icon('arrowRight', 13)}</a>
          </article>
        `).join('');
      }
    }

    // Compact ZCOER Academic Branches Quick Jump Row
    const discGrid = document.getElementById('disciplinesGrid');
    if (discGrid && ZCOER.departments) {
      discGrid.innerHTML = ZCOER.departments.map((d) => `
        <a href="labs.html?dept=${encodeURIComponent(d.id)}" class="card card-hover branch-row-card">
          <div class="branch-row-left">
            <span class="icon-well">${ZCOER.icon(d.icon, 18)}</span>
            <div style="min-width:0;">
              <div style="font-size:13.5px; font-weight:700; color:var(--ink);">${esc(d.short)}</div>
              <div style="font-size:12px; color:var(--muted); line-height:1.25; margin-top:1px;">${esc(d.name)}</div>
            </div>
          </div>
          <span style="color:var(--muted); flex-shrink:0;">${ZCOER.icon('chevronRight', 16)}</span>
        </a>
      `).join('');
    }

    // All 11 National Virtual Labs Disciplines Grid + 12th Summary Action Card (Symmetric 4x3)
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
            <a href="lab.html?exp=${encodeURIComponent(d.defaultSim)}" class="btn btn-secondary btn-sm">Open Bench</a>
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
                <div style="font-size:12px; color:var(--muted); margin-top:2px;">All ${stats.disciplineCount} Disciplines · Offline Cached</div>
              </div>
            </div>
            <span class="badge badge-success tnum" style="flex-shrink:0;">${stats.labCount} &middot; ${stats.experimentCount.toLocaleString()}</span>
          </div>
          <p class="line-clamp-2" style="font-size:13px; color:var(--muted); line-height:1.5;">Search across all ${stats.experimentCount.toLocaleString()} experiments, ${simCount} HiDPI interactive benches &amp; ${repoCount} cloned MoE repositories.</p>
          <div style="display:flex; gap:8px; margin-top:auto; padding-top:10px; border-top:1px solid var(--border); flex-wrap:wrap;">
            <a href="labs.html" class="btn btn-primary btn-sm">Open Experiments Table</a>
            <a href="labs.html?source=local-repo" class="btn btn-secondary btn-sm">${repoCount} MoE Repos</a>
          </div>
        </article>
      `;

      broadGrid.innerHTML = discCards + summaryCard;
    }

    // Filterable 17 Interactive Simulators Suite (Compact 6-Card Showcase + Expand Toggle)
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
          <article class="card card-hover" style="padding:16px; display:flex; flex-direction:column; justify-content:space-between; gap:10px;">
            <div>
              <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
                <span class="badge">${esc(e.department)}</span>
                ${done ? '<span class="badge badge-success"><span class="dot"></span> Completed</span>' : `<span class="badge badge-primary">${esc(e.duration)}</span>`}
              </div>
              <h3 style="font-size:15px; font-weight:700; margin:10px 0 6px; color:var(--ink);">${esc(e.title)}</h3>
              <p class="line-clamp-2" style="font-size:13px; color:var(--muted); line-height:1.5;">${esc(e.aim)}</p>
            </div>
            <div style="display:flex; align-items:center; justify-content:space-between; padding-top:10px; border-top:1px solid var(--border);">
              <span style="font-size:12px; color:var(--muted);">${esc(e.difficulty)}</span>
              <a href="lab.html?exp=${encodeURIComponent(e.id)}" class="btn btn-primary btn-sm">Launch ${ZCOER.icon('arrowRight', 13)}</a>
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

    // About Tab Switcher (pulls clean scraped institutional copy when available)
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

    // Consortium Showcase Media Switcher (IITB local assets merged into ZCOER)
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
