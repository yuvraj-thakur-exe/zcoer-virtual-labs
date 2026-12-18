/**
 * ZCOER Virtual Labs — 271 Labs & 2,436 Experiments Directory (labs.html)
 * Organized by ZCOER Branch, Discipline, Subject Category & Institute.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  document.addEventListener('DOMContentLoaded', function () {
    ZCOER.shell.init('labs');
    const esc = ZCOER.escapeHtml;

    const params = new URLSearchParams(global.location.search);
    let activeDisc = params.get('disc') || 'all';
    let activeDept = params.get('dept') || '';
    let activeBranch = params.get('branch') || activeDept || 'all';
    let activeCat = params.get('cat') || 'all';

    let activeSource = params.get('source') || 'vlab';
    if (activeSource === 'iitb') activeSource = 'vlab';
    let activeInst = 'all';
    let vlabLayout = params.get('layout')
      ? (params.get('layout') === 'cards' ? 'cards' : 'table')
      : ((activeBranch !== 'all' || activeCat !== 'all') ? 'cards' : 'table');
    let flatLayout = params.get('layout') === 'table' ? 'table' : 'cards';
    let activeStatus = 'all';
    let activeYear = 'all';
    let searchTerm = params.get('q') || '';
    let pageSize = 25;
    let currentPage = 1;

    const BRANCH_META = {
      comp: { short: 'COMP', name: 'Computer Engineering', desc: 'Data structures, algorithms, AI/ML, OS, databases, computer architecture, networks & cybersecurity labs.' },
      it: { short: 'IT', name: 'Information Technology', desc: 'Software systems, databases, web/cloud engineering, networks, security & algorithms labs.' },
      aids: { short: 'AI&DS', name: 'AI & Data Science', desc: 'Machine learning, deep learning, NLP, probability, statistics, queuing, linear algebra & data science labs.' },
      aiml: { short: 'AI&ML', name: 'AI & Machine Learning', desc: 'Neural networks, pattern recognition, soft computing, ML/DL, NLP & statistical modeling labs.' },
      entc: { short: 'E&TC', name: 'E&TC Engineering', desc: 'Digital & analog electronics, VLSI, embedded systems, DSP, communications, 5G & microwave labs.' },
      ece: { short: 'E&CE', name: 'Electronics & Computer', desc: 'Analog/digital ICs, microcontrollers, VLSI, computer architecture, OS & embedded interfacing labs.' },
      elec: { short: 'ELEC', name: 'Electrical Engineering', desc: 'Circuits, KCL/KVL, measurements, electrical machines, drives, power electronics, power systems & control labs.' },
      mech: { short: 'MECH', name: 'Mechanical Engineering', desc: 'Mechanics, vibrations, CAD/CAM, fluid mechanics, thermodynamics, manufacturing & metallurgy labs.' },
      robo: { short: 'ROBO', name: 'Robotics & Automation', desc: 'Kinematics, dynamics, control systems, sensors, PLCs, mechatronics, drones & automation labs.' },
      civil: { short: 'CIVIL', name: 'Civil Engineering', desc: 'Structural analysis, concrete, geotechnical, surveying, GIS, hydraulics, environmental & transport labs.' },
      chem: { short: 'CHEM', name: 'Chemical Engineering', desc: 'Process control, reaction engineering, mass/heat transfer, unit operations & applied chemistry labs.' },
      fe: { short: 'FE', name: 'Engineering Sciences (FE)', desc: 'First-year foundation labs in Engineering Physics, Chemistry, Mathematics, Basic Electrical & Prototyping.' }
    };
    const branchShort = (b) => (BRANCH_META[b] ? BRANCH_META[b].short : String(b || '').toUpperCase());

    const deptPills = document.getElementById('deptPills');
    const branchSelect = document.getElementById('branchFilterSelect');
    const catSelect = document.getElementById('catFilterSelect');
    const instSelect = document.getElementById('instFilterSelect');
    const yearWrap = document.getElementById('yearFilterWrap');
    const statusWrap = document.getElementById('statusFilterWrap');
    const searchInput = document.getElementById('labsSearchInput');
    const countBadge = document.getElementById('labsCountBadge');
    const outputHost = document.getElementById('labsOutputHost');
    const heading = document.getElementById('labsHeading');
    const descEl = document.getElementById('labsDesc');
    const crumbEl = document.getElementById('labsBreadcrumb');
    const liveRow = document.getElementById('liveGithubRow');
    const liveInput = document.getElementById('liveGithubInput');
    const layoutWrap = document.getElementById('layoutSwitchWrap');

    if (searchTerm && searchInput) searchInput.value = searchTerm;
    if (branchSelect) branchSelect.value = activeBranch;

    const nativeCount = Object.keys(ZCOER.experiments || {}).length;
    const repoCount = (ZCOER.upstreamExperiments || []).length;
    const vlabStats = ZCOER.vlabStats || { disciplineCount: 10, labCount: 271, experimentCount: 2436 };

    function labMatchesBranch(lab) {
      return activeBranch === 'all' || (Array.isArray(lab.branches) && lab.branches.includes(activeBranch));
    }

    function labMatchesInst(lab, instQ) {
      return !instQ || (lab.pic || '').toLowerCase().includes(instQ);
    }

    function populateCategorySelect() {
      if (!catSelect) return;
      const instQ = activeInst === 'all' ? '' : activeInst.toLowerCase();
      const counts = new Map();
      (ZCOER.vlabCatalog || []).forEach((disc) => {
        if (activeDisc !== 'all' && disc.id !== activeDisc) return;
        (disc.labs || []).forEach((lab) => {
          if (!labMatchesBranch(lab) || !labMatchesInst(lab, instQ)) return;
          const cat = lab.category || 'General';
          counts.set(cat, (counts.get(cat) || 0) + 1);
        });
      });
      if (activeCat !== 'all' && !counts.has(activeCat)) activeCat = 'all';
      const sorted = Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
      const totalLabs = sorted.reduce((s, [, c]) => s + c, 0);
      catSelect.innerHTML = `<option value="all">All Categories (${totalLabs})</option>` +
        sorted.map(([cat, cnt]) => `<option value="${esc(cat)}">${esc(cat)} (${cnt})</option>`).join('');
      catSelect.value = activeCat;
    }

    function renderBranchChips(branches, limit) {
      if (!Array.isArray(branches) || !branches.length) return '';
      const max = limit || 4;
      const shown = branches.slice(0, max);
      const extra = branches.length - shown.length;
      return shown.map((b) => `<span style="font-size:10.5px; font-weight:600; padding:1px 6px; border-radius:4px; border:1px solid var(--border); background:var(--bg-subtle); color:var(--ink-2); white-space:nowrap;">${esc(branchShort(b))}</span>`).join('') +
        (extra > 0 ? `<span style="font-size:10.5px; font-weight:600; padding:1px 5px; border-radius:4px; color:var(--muted); white-space:nowrap;" title="${esc(branches.slice(max).map(branchShort).join(', '))}">+${extra}</span>` : '');
    }

    function resetAllVlabFilters() {
      activeDisc = 'all';
      activeBranch = 'all';
      activeDept = '';
      activeCat = 'all';
      activeInst = 'all';
      searchTerm = '';
      currentPage = 1;
      if (searchInput) searchInput.value = '';
      if (branchSelect) branchSelect.value = 'all';
      if (instSelect) instSelect.value = 'all';
      populateCategorySelect();
      renderFilterPills();
      render();
    }

    function updateHeaderMeta(crumbTitle, descText) {
      if (crumbEl) {
        crumbEl.innerHTML = `<a href="index.html">Home</a><span class="breadcrumb-sep">/</span><a href="labs.html">Departments &amp; Labs</a><span class="breadcrumb-sep">/</span><span class="breadcrumb-current">${esc(crumbTitle)}</span>`;
      }
      if (descEl && descText) descEl.textContent = descText;
    }

    function updateTabLabels() {
      const bmCount = ZCOER.storage ? ZCOER.storage.getBookmarks().length : 0;
      document.querySelectorAll('[data-src]').forEach((btn) => {
        const s = btn.getAttribute('data-src');
        if (s === 'vlab') btn.textContent = `All ${vlabStats.labCount} Labs (${vlabStats.experimentCount.toLocaleString()})`;
        else if (s === 'native') btn.textContent = `Interactive Benches (${nativeCount})`;
        else if (s === 'local-repo') btn.textContent = `Institute Simulators (${repoCount})`;
        else if (s === 'bookmarks') btn.textContent = `Bookmarked (${bmCount})`;
      });
    }

    function syncLayoutButtons() {
      const curLayout = activeSource === 'vlab' ? vlabLayout : flatLayout;
      const cardBtn = document.querySelector('[data-layout="cards"]');
      const tblBtn = document.querySelector('[data-layout="table"]');
      if (cardBtn) {
        cardBtn.textContent = activeSource === 'vlab' ? 'Grouped Labs' : 'Cards View';
        cardBtn.classList.toggle('active', curLayout === 'cards');
      }
      if (tblBtn) {
        tblBtn.textContent = activeSource === 'vlab' ? 'Experiments Table' : 'Table View';
        tblBtn.classList.toggle('active', curLayout === 'table');
      }
    }

    function renderFilterPills() {
      if (activeSource === 'vlab') {
        const instQ = activeInst === 'all' ? '' : activeInst.toLowerCase();
        const discSlices = (ZCOER.vlabCatalog || []).map((d) => {
          const matchingLabs = (d.labs || []).filter((lab) => labMatchesBranch(lab) && labMatchesInst(lab, instQ));
          const expSum = matchingLabs.reduce((s, l) => s + (l.experiments?.length || 0), 0);
          return { id: d.id, short: d.short, labs: matchingLabs.length, exps: expSum };
        }).filter((d) => (activeBranch === 'all' && !instQ) || d.labs > 0);

        if (activeDisc !== 'all' && !discSlices.some((d) => d.id === activeDisc)) {
          activeDisc = 'all';
        }
        const totalLabs = discSlices.reduce((s, d) => s + d.labs, 0);
        const allLabel = (activeBranch === 'all' && !instQ)
          ? `All ${vlabStats.disciplineCount} Disciplines (${vlabStats.labCount})`
          : `All Matching (${totalLabs})`;
        const discs = [{ id: 'all', label: allLabel }].concat(
          discSlices.map((d) => ({ id: d.id, label: `${d.short} (${d.labs} · ${d.exps})` }))
        );
        deptPills.innerHTML = discs
          .map((p) => `<button type="button" class="filter-pill ${activeDisc === p.id ? 'active' : ''}" data-disc="${esc(p.id)}">${esc(p.label)}</button>`)
          .join('');
        deptPills.querySelectorAll('[data-disc]').forEach((b) => {
          b.addEventListener('click', () => {
            activeDisc = b.getAttribute('data-disc');
            currentPage = 1;
            populateCategorySelect();
            renderFilterPills();
            render();
          });
        });
      } else if (activeSource === 'native' || activeSource === 'local-repo') {
        const curDept = activeDept || 'all';
        const pills = [{ id: 'all', short: 'All Branches' }].concat(ZCOER.departments.map((d) => ({ id: d.id, short: d.short })));
        deptPills.innerHTML = pills
          .map((p) => `<button type="button" class="filter-pill ${curDept === p.id ? 'active' : ''}" data-dept="${esc(p.id)}">${esc(p.short)}</button>`)
          .join('');
        deptPills.querySelectorAll('[data-dept]').forEach((b) => {
          b.addEventListener('click', () => {
            const v = b.getAttribute('data-dept');
            activeDept = v === 'all' ? '' : v;
            activeBranch = activeDept || 'all';
            if (branchSelect) branchSelect.value = activeBranch;
            renderFilterPills();
            render();
          });
        });
      } else {
        deptPills.innerHTML = '';
      }
    }

    function wirePinButtons(containerEl) {
      containerEl.querySelectorAll('.pin-exp-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = {
            id: btn.getAttribute('data-pin-id'),
            title: btn.getAttribute('data-pin-title'),
            subtitle: btn.getAttribute('data-pin-sub'),
            href: btn.getAttribute('data-pin-href')
          };
          const nowPinned = ZCOER.storage.toggleBookmark(item);
          btn.style.color = nowPinned ? 'var(--primary)' : 'var(--muted)';
          btn.innerHTML = ZCOER.icon(nowPinned ? 'bookmarkFilled' : 'bookmark', 14);
          updateTabLabels();
        });
      });
    }

    function buildLabBodyHtml(disc, lab, matchingExps) {
      const details = (ZCOER.vlabLabDetails || {})[lab.id];
      const introBox = details && details.intro
        ? `<div style="padding:10px 12px; margin-bottom:10px; border-radius:var(--r-sm); background:var(--surface); border:1px solid var(--border); font-size:12.5px; color:var(--ink-2); line-height:1.55;"><strong style="color:var(--ink);">Official Introduction:</strong> ${esc(details.intro)}</div>`
        : '';
      return `
        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:10px; padding-bottom:10px; border-bottom:1px solid var(--border); flex-wrap:wrap;">
          <div style="display:flex; flex-direction:column; gap:5px; min-width:0;">
            <span style="font-size:12.5px; color:var(--muted);">PIC: <strong style="color:var(--ink);">${esc(lab.pic)}</strong> &middot; Category: <strong style="color:var(--ink);">${esc(lab.category || 'General')}</strong></span>
            <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">${renderBranchChips(lab.branches, 8)}</div>
          </div>
          <div style="display:flex; gap:8px;">
            <a href="aim.html?exp=${encodeURIComponent(lab.defaultSim)}&refLab=${encodeURIComponent(lab.name)}&refLabId=${encodeURIComponent(lab.id)}&refPic=${encodeURIComponent(lab.pic)}&refDisc=${encodeURIComponent(disc.name)}&refUrl=${encodeURIComponent(lab.labUrl)}" class="btn btn-primary btn-sm">Launch Lab Workbench</a>
            <a href="${esc(lab.labUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">Nodal Site ${ZCOER.icon('externalLink', 13)}</a>
          </div>
        </div>
        ${introBox}
        <div style="display:flex; flex-direction:column; gap:4px;">
          ${matchingExps.map((ex, idx) => {
            const simObj = ZCOER.experiments[ex.simId];
            const normUrl = String(ex.url || '').trim().replace(/\/+$/, '').toLowerCase();
            const hasSummary = Boolean(ZCOER.vlabExpDetails && ZCOER.vlabExpDetails[normUrl]);
            const wbHref = `aim.html?exp=${encodeURIComponent(ex.simId)}&refTitle=${encodeURIComponent(ex.name)}&refLab=${encodeURIComponent(lab.name)}&refLabId=${encodeURIComponent(lab.id)}&refPic=${encodeURIComponent(lab.pic)}&refDisc=${encodeURIComponent(disc.name)}&refUrl=${encodeURIComponent(ex.url)}`;
            const pinned = ZCOER.storage && ZCOER.storage.isBookmarked(ex.id);
            return `
              <div class="exp-row">
                <div style="min-width:0; flex:1;">
                  <div style="font-size:13.5px; font-weight:600; color:var(--ink);">
                    <span class="mono" style="color:var(--muted); margin-right:6px;">${idx + 1}.</span>${esc(ex.name)}
                  </div>
                  <div style="font-size:12px; color:var(--muted); margin-top:2px;">
                    Sim Workbench: <span style="color:var(--primary); font-weight:600;">${esc(simObj ? simObj.title : ex.simId)}</span>${hasSummary ? ' &middot; <span style="color:var(--success); font-weight:600;">Full Aim &amp; Theory</span>' : ''}
                  </div>
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap; flex-shrink:0; align-items:center;">
                  <button type="button" class="icon-btn pin-exp-btn" style="width:32px; height:32px; color:${pinned ? 'var(--primary)' : 'var(--muted)'};"
                    data-pin-id="${esc(ex.id)}" data-pin-title="${esc(ex.name)}" data-pin-sub="${esc(lab.name + ' · ' + lab.pic)}" data-pin-href="${esc(wbHref)}" title="Bookmark experiment" aria-label="Bookmark experiment">
                    ${ZCOER.icon(pinned ? 'bookmarkFilled' : 'bookmark', 14)}
                  </button>
                  ${ex.localRepo ? `<a href="aim.html?repo=${encodeURIComponent(ex.localRepo)}" class="btn btn-secondary btn-sm">Interactive Sim</a>` : ''}
                  <a href="${wbHref}" class="btn btn-primary btn-sm">Start Experiment ${ZCOER.icon('arrowRight', 13)}</a>
                  <a href="${esc(ex.url)}" target="_blank" rel="noopener" class="btn btn-ghost btn-sm" title="Official Virtual Labs Page" aria-label="Official Virtual Labs Page">${ZCOER.icon('externalLink', 13)}</a>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }

    function buildPageButtons(cur, total) {
      if (total <= 1) return '';
      const pages = new Set([1, total, cur - 1, cur, cur + 1]);
      if (cur <= 3) { pages.add(2); pages.add(3); pages.add(4); }
      if (cur >= total - 2) { pages.add(total - 1); pages.add(total - 2); }
      const sorted = Array.from(pages).filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);

      let html = `<button type="button" class="btn btn-secondary btn-sm" data-page="${cur - 1}" ${cur <= 1 ? 'disabled' : ''}>Previous</button>`;
      let prev = 0;
      for (const n of sorted) {
        if (prev && n - prev > 1) html += `<span style="padding:0 4px; color:var(--muted); font-size:12px;">&hellip;</span>`;
        html += `<button type="button" class="btn ${n === cur ? 'btn-primary' : 'btn-secondary'} btn-sm tnum" data-page="${n}">${n}</button>`;
        prev = n;
      }
      html += `<button type="button" class="btn btn-secondary btn-sm" data-page="${cur + 1}" ${cur >= total ? 'disabled' : ''}>Next</button>`;
      return html;
    }

    const labRegistry = new Map();

    function renderVlabDirectory() {
      const q = searchTerm.trim().toLowerCase();
      const instQ = activeInst === 'all' ? '' : activeInst.toLowerCase();
      const catalog = (ZCOER.vlabCatalog || []).filter((d) => activeDisc === 'all' || d.id === activeDisc);

      const discTitleObj = (ZCOER.vlabCatalog || []).find((d) => d.id === activeDisc);
      const branchTitleObj = activeBranch !== 'all' ? BRANCH_META[activeBranch] : null;
      if (branchTitleObj && discTitleObj) {
        heading.textContent = `${branchTitleObj.name} — ${discTitleObj.short}`;
        updateHeaderMeta(`${branchTitleObj.short} / ${discTitleObj.name}`, branchTitleObj.desc);
      } else if (branchTitleObj) {
        heading.textContent = `${branchTitleObj.name} — Virtual Labs`;
        updateHeaderMeta(branchTitleObj.name, branchTitleObj.desc);
      } else if (discTitleObj) {
        heading.textContent = `${discTitleObj.name} (${discTitleObj.labCount} Labs · ${discTitleObj.expCount} Exps)`;
        updateHeaderMeta(discTitleObj.name, discTitleObj.desc);
      } else if (activeCat !== 'all') {
        heading.textContent = `${activeCat} — Virtual Labs`;
        updateHeaderMeta(activeCat, `Curated engineering & science virtual labs under ${activeCat}.`);
      } else {
        heading.textContent = `${vlabStats.labCount} Labs & ${vlabStats.experimentCount.toLocaleString()} Experiments`;
        updateHeaderMeta(`All ${vlabStats.disciplineCount} Disciplines`, `Browse all ${vlabStats.disciplineCount} active disciplines organized by ZCOER branch and subject category, with ${nativeCount} HiDPI benches and ${repoCount} institute simulators.`);
      }

      const matchesLabQuery = (disc, lab) => {
        if (!q) return true;
        if (lab.name.toLowerCase().includes(q)) return true;
        if ((lab.pic || '').toLowerCase().includes(q)) return true;
        if ((disc.name || '').toLowerCase().includes(q)) return true;
        if ((lab.category || '').toLowerCase().includes(q)) return true;
        if (Array.isArray(lab.branches) && lab.branches.some((b) => b.toLowerCase().includes(q) || branchShort(b).toLowerCase().includes(q))) return true;
        return false;
      };

      if (vlabLayout === 'table') {
        const flatExps = [];
        const matchedLabSet = new Set();
        for (const disc of catalog) {
          for (const lab of disc.labs) {
            if (!labMatchesBranch(lab) || !labMatchesInst(lab, instQ)) continue;
            if (activeCat !== 'all' && (lab.category || 'General') !== activeCat) continue;
            const labOrPicMatches = matchesLabQuery(disc, lab);
            for (const ex of lab.experiments) {
              if (labOrPicMatches || ex.name.toLowerCase().includes(q)) {
                matchedLabSet.add(lab.id);
                flatExps.push({ disc, lab, ex });
              }
            }
          }
        }

        countBadge.textContent = `${matchedLabSet.size} labs · ${flatExps.length.toLocaleString()} experiments`;

        if (!flatExps.length) {
          outputHost.innerHTML = `<div class="card" style="padding:28px; text-align:center; color:var(--muted);">
            <p style="margin-bottom:12px;">No labs or experiments match the active branch, category, search, or institute filter.</p>
            <button id="resetVlabFiltersBtn" type="button" class="btn btn-secondary btn-sm">Reset Filters</button>
          </div>`;
          const rst = document.getElementById('resetVlabFiltersBtn');
          if (rst) rst.addEventListener('click', resetAllVlabFilters);
          return;
        }

        const totalPages = Math.max(1, Math.ceil(flatExps.length / pageSize));
        if (currentPage > totalPages) currentPage = totalPages;
        const startIdx = (currentPage - 1) * pageSize;
        const slice = flatExps.slice(startIdx, startIdx + pageSize);
        const startShow = startIdx + 1;
        const endShow = startIdx + slice.length;

        outputHost.innerHTML = `
          <div class="card" style="overflow:hidden;">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:12px 16px; border-bottom:1px solid var(--border); background:var(--bg-subtle); flex-wrap:wrap;">
              <div style="display:flex; align-items:center; gap:8px; font-size:13px; color:var(--ink-2);">
                <label for="vlabPageSizeSelect" style="font-weight:600;">Show</label>
                <select id="vlabPageSizeSelect" class="select tnum" style="width:auto; min-width:74px; padding:4px 8px;" aria-label="Show entries per page">
                  ${[10, 25, 50, 100].map((n) => `<option value="${n}" ${pageSize === n ? 'selected' : ''}>${n}</option>`).join('')}
                </select>
                <span>entries</span>
              </div>
              <div class="tnum" style="font-size:12.5px; color:var(--muted); font-weight:500;">
                Showing <strong>${startShow.toLocaleString()}</strong> to <strong>${endShow.toLocaleString()}</strong> of <strong>${flatExps.length.toLocaleString()}</strong> experiments
              </div>
            </div>

            <div class="table-wrap" style="border:none; border-radius:0;">
              <table class="data-table">
                <thead>
                  <tr>
                    <th style="width:19%;">Discipline / Category</th>
                    <th style="width:24%;">Lab / Branches</th>
                    <th style="width:31%;">Experiment</th>
                    <th style="width:12%;">PIC</th>
                    <th style="width:14%;">Workbench</th>
                  </tr>
                </thead>
                <tbody>
                  ${slice.map(({ disc, lab, ex }) => {
                    const wbHref = ex.localRepo
                      ? `aim.html?repo=${encodeURIComponent(ex.localRepo)}`
                      : `aim.html?exp=${encodeURIComponent(ex.simId)}&refTitle=${encodeURIComponent(ex.name)}&refLab=${encodeURIComponent(lab.name)}&refLabId=${encodeURIComponent(lab.id)}&refPic=${encodeURIComponent(lab.pic)}&refDisc=${encodeURIComponent(disc.name)}&refUrl=${encodeURIComponent(ex.url)}`;
                    const pinned = ZCOER.storage && ZCOER.storage.isBookmarked(ex.id);
                    return `
                      <tr>
                        <td>
                          <a href="labs.html?disc=${encodeURIComponent(disc.id)}" class="badge badge-primary" style="white-space:normal; text-align:left; line-height:1.3;">${esc(disc.name)}</a>
                          <div style="font-size:11.5px; color:var(--muted); margin-top:4px; line-height:1.3;">${esc(lab.category || 'General')}</div>
                        </td>
                        <td>
                          <div style="font-weight:600; color:var(--ink);">${esc(lab.name)}</div>
                          <div style="display:flex; align-items:center; gap:4px; flex-wrap:wrap; margin-top:5px;">
                            ${renderBranchChips(lab.branches, 4)}
                            <a href="${esc(lab.labUrl)}" target="_blank" rel="noopener" style="font-size:11px; color:var(--muted); display:inline-flex; align-items:center; gap:2px; margin-left:3px;">Site ${ZCOER.icon('externalLink', 10)}</a>
                          </div>
                        </td>
                        <td>
                          <a href="${wbHref}" style="font-weight:600; color:var(--primary); display:inline-block; line-height:1.4;">${esc(ex.name)}</a>
                        </td>
                        <td>
                          <span class="badge" style="white-space:nowrap;">${esc(lab.pic)}</span>
                        </td>
                        <td>
                          <div style="display:flex; align-items:center; gap:5px;">
                            <button type="button" class="icon-btn pin-exp-btn" style="width:30px; height:30px; color:${pinned ? 'var(--primary)' : 'var(--muted)'};"
                              data-pin-id="${esc(ex.id)}" data-pin-title="${esc(ex.name)}" data-pin-sub="${esc(lab.name + ' · ' + lab.pic)}" data-pin-href="${esc(wbHref)}" title="Bookmark experiment" aria-label="Bookmark experiment">
                              ${ZCOER.icon(pinned ? 'bookmarkFilled' : 'bookmark', 13)}
                            </button>
                            <a href="${wbHref}" class="btn btn-primary btn-sm">Launch</a>
                          </div>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>

            <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:12px 16px; border-top:1px solid var(--border); background:var(--bg-subtle); flex-wrap:wrap;">
              <div class="tnum" style="font-size:12.5px; color:var(--muted);">Page <strong>${currentPage}</strong> of <strong>${totalPages}</strong></div>
              <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">${buildPageButtons(currentPage, totalPages)}</div>
            </div>
          </div>
        `;

        wirePinButtons(outputHost);
        const psSelect = document.getElementById('vlabPageSizeSelect');
        if (psSelect) {
          psSelect.addEventListener('change', (e) => {
            pageSize = Number(e.target.value) || 25;
            currentPage = 1;
            renderVlabDirectory();
          });
        }
        outputHost.querySelectorAll('[data-page]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const p = Number(btn.getAttribute('data-page'));
            if (p >= 1 && p <= totalPages && p !== currentPage) {
              currentPage = p;
              renderVlabDirectory();
              outputHost.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
          });
        });
        return;
      }

      labRegistry.clear();
      let totalMatchedLabs = 0;
      let totalMatchedExps = 0;

      const sectionsHtml = catalog.map((disc) => {
        const byCategory = new Map();
        let discLabTotal = 0;
        for (const lab of disc.labs) {
          if (!labMatchesBranch(lab) || !labMatchesInst(lab, instQ)) continue;
          if (activeCat !== 'all' && (lab.category || 'General') !== activeCat) continue;
          const labMatches = matchesLabQuery(disc, lab);
          const matchingExps = lab.experiments.filter((ex) => labMatches || ex.name.toLowerCase().includes(q));
          if (!matchingExps.length) continue;

          totalMatchedLabs++;
          discLabTotal++;
          totalMatchedExps += matchingExps.length;

          const startOpen = Boolean(q) && totalMatchedLabs <= 6;
          labRegistry.set(lab.id, { disc, lab, matchingExps, rendered: startOpen });

          const cardHtml = `
            <article class="card lab-accordion ${startOpen ? 'open' : ''}" data-lab-id="${esc(lab.id)}">
              <button type="button" class="lab-acc-head" aria-expanded="${startOpen ? 'true' : 'false'}">
                <div style="display:flex; align-items:center; gap:12px; min-width:0;">
                  <span class="lab-acc-chev">${ZCOER.icon('chevronRight', 18)}</span>
                  <div style="min-width:0;">
                    <div style="font-size:14.5px; font-weight:700; color:var(--ink);">${esc(lab.name)}</div>
                    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; font-size:12px; color:var(--muted); margin-top:3px;">
                      <span>Coordinator: <strong>${esc(lab.pic)}</strong> &middot; ${matchingExps.length} of ${lab.experiments.length} experiments</span>
                      ${renderBranchChips(lab.branches, 4)}
                    </div>
                  </div>
                </div>
                <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
                  <span class="badge badge-primary tnum">${matchingExps.length} Exps</span>
                  <span class="badge">${esc(disc.short)}</span>
                </div>
              </button>
              <div class="lab-acc-body">${startOpen ? buildLabBodyHtml(disc, lab, matchingExps) : ''}</div>
            </article>
          `;
          const catName = lab.category || 'General';
          if (!byCategory.has(catName)) byCategory.set(catName, { exps: 0, cards: [] });
          const grp = byCategory.get(catName);
          grp.exps += matchingExps.length;
          grp.cards.push(cardHtml);
        }

        if (!discLabTotal) return '';
        const catGroupsHtml = Array.from(byCategory.entries())
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([catName, grp]) => `
            <div style="margin-bottom:14px;">
              <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:6px 10px; margin-bottom:8px; border-left:3px solid var(--primary); background:var(--bg-subtle); border-radius:0 var(--r-sm) var(--r-sm) 0;">
                <span style="font-size:12.5px; font-weight:700; color:var(--ink); letter-spacing:0.01em;">${esc(catName)}</span>
                <span class="tnum" style="font-size:11.5px; font-weight:600; color:var(--muted);">${grp.cards.length} lab${grp.cards.length === 1 ? '' : 's'} &middot; ${grp.exps} exp${grp.exps === 1 ? '' : 's'}</span>
              </div>
              <div style="display:flex; flex-direction:column; gap:8px;">
                ${grp.cards.join('')}
              </div>
            </div>
          `).join('');

        return `
          <section style="margin-bottom:28px;">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:12px; flex-wrap:wrap;">
              <div style="display:flex; align-items:center; gap:10px;">
                <span class="badge badge-primary">${ZCOER.icon(disc.icon, 14)} ${esc(disc.name)}</span>
                <span style="font-size:13px; color:var(--muted);">${discLabTotal} lab${discLabTotal === 1 ? '' : 's'} &middot; ${byCategory.size} categor${byCategory.size === 1 ? 'y' : 'ies'}</span>
              </div>
              <a href="${esc(disc.url)}" target="_blank" rel="noopener" class="btn btn-ghost btn-sm">Discipline Reference ${ZCOER.icon('externalLink', 13)}</a>
            </div>
            ${catGroupsHtml}
          </section>
        `;
      }).filter(Boolean).join('');

      countBadge.textContent = `${totalMatchedLabs} labs · ${totalMatchedExps.toLocaleString()} experiments`;

      if (!sectionsHtml) {
        outputHost.innerHTML = `<div class="card" style="padding:28px; text-align:center; color:var(--muted);">
          <p style="margin-bottom:12px;">No labs or experiments match the active branch, category, search, or institute filter.</p>
          <button id="resetVlabFiltersBtn" type="button" class="btn btn-secondary btn-sm">Reset Filters</button>
        </div>`;
        const rst = document.getElementById('resetVlabFiltersBtn');
        if (rst) rst.addEventListener('click', resetAllVlabFilters);
        return;
      }

      outputHost.innerHTML = sectionsHtml;
      wirePinButtons(outputHost);

      outputHost.querySelectorAll('.lab-acc-head').forEach((btn) => {
        btn.addEventListener('click', () => {
          const card = btn.closest('.lab-accordion');
          const labId = card.getAttribute('data-lab-id');
          const rec = labRegistry.get(labId);
          if (rec && !rec.rendered) {
            const bodyEl = card.querySelector('.lab-acc-body');
            bodyEl.innerHTML = buildLabBodyHtml(rec.disc, rec.lab, rec.matchingExps);
            wirePinButtons(bodyEl);
            rec.rendered = true;
          }
          const open = card.classList.toggle('open');
          btn.setAttribute('aria-expanded', String(open));
        });
      });
    }

    function renderBookmarks() {
      const bms = ZCOER.storage ? ZCOER.storage.getBookmarks() : [];
      heading.textContent = 'Bookmarked Virtual Experiments';
      countBadge.textContent = `${bms.length} bookmarked`;
      if (!bms.length) {
        outputHost.innerHTML = '<div class="card" style="padding:28px; text-align:center; color:var(--muted);">No bookmarked experiments yet. Click any Bookmark icon inside the directory or Lab Workbench to pin labs for quick access.</div>';
        return;
      }
      outputHost.innerHTML = `<div class="grid-3">${bms.map((b) => `
        <article class="card card-hover" style="padding:18px; display:flex; flex-direction:column; justify-content:space-between; gap:12px;">
          <div>
            <span class="badge badge-primary">${ZCOER.icon('bookmarkFilled', 12)} Pinned</span>
            <h3 style="font-size:15px; font-weight:700; margin:10px 0 4px;">${esc(b.title)}</h3>
            <p style="font-size:12.5px; color:var(--muted);">${esc(b.subtitle || '')}</p>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; padding-top:10px; border-top:1px solid var(--border);">
            <button type="button" class="btn btn-ghost btn-sm rm-bm-btn" data-bm-id="${esc(b.id)}">Remove</button>
            <a href="${esc(b.href || 'aim.html')}" class="btn btn-primary btn-sm">Launch ${ZCOER.icon('arrowRight', 13)}</a>
          </div>
        </article>
      `).join('')}</div>`;
      outputHost.querySelectorAll('.rm-bm-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          ZCOER.storage.toggleBookmark({ id: btn.getAttribute('data-bm-id') });
          updateTabLabels();
          renderBookmarks();
        });
      });
    }

    function buildFlatRows() {
      const rows = [];
      const labYearByExp = {};
      (ZCOER.labs || []).forEach((l) => {
        if (l.featuredExpId && l.semester) {
          labYearByExp[l.featuredExpId] = l.semester.startsWith('TE') ? 'TE' : 'SE';
        }
      });
      Object.values(ZCOER.experiments).forEach((e) => {
        const lvl = /advanced|hard/i.test(e.difficulty || '') ? 'TE' : (labYearByExp[e.id] || 'SE');
        rows.push({
          id: e.id,
          deptId: e.deptId,
          discipline: e.department,
          lab: e.labName,
          title: e.title,
          aim: e.aim,
          year: lvl,
          difficulty: e.difficulty || 'Interactive',
          completed: Boolean(ZCOER.storage && ZCOER.storage.isCompleted(e.id)),
          obsCount: ZCOER.storage ? ZCOER.storage.getObservations(e.id).length : 0,
          sourceLabel: 'ZCOER Interactive Bench',
          sourceType: 'native',
          href: `aim.html?exp=${encodeURIComponent(e.id)}`
        });
      });
      (ZCOER.upstreamExperiments || []).forEach((u) => {
        const d = ZCOER.departments.find((x) => x.id === u.deptId);
        rows.push({
          deptId: u.deptId,
          discipline: d ? d.name : u.deptId.toUpperCase(),
          lab: u.repo,
          title: u.title,
          aim: u.aim,
          sourceLabel: `${u.institute} (Local MoE)`,
          sourceType: 'local-repo',
          href: `aim.html?repo=${encodeURIComponent(u.repo)}`
        });
      });
      return rows;
    }

    function filterFlatRows() {
      const q = searchTerm.trim().toLowerCase();
      return buildFlatRows().filter((r) => {
        const matchDept = !activeDept || r.deptId === activeDept ||
          (activeDept === 'it' && r.deptId === 'comp') ||
          (activeDept === 'aiml' && r.deptId === 'aids') ||
          (activeDept === 'ece' && r.deptId === 'entc') ||
          (activeDept === 'civil' && r.deptId === 'mech' && r.sourceType === 'native');
        const matchSrc = r.sourceType === activeSource;
        const matchYear = activeSource !== 'native' || activeYear === 'all' || r.year === activeYear;
        const matchStatus = activeSource !== 'native' || activeStatus === 'all' || (activeStatus === 'completed' ? r.completed : !r.completed);
        const matchQ = !q || r.discipline.toLowerCase().includes(q) || r.lab.toLowerCase().includes(q) || r.title.toLowerCase().includes(q) || r.sourceLabel.toLowerCase().includes(q);
        return matchDept && matchSrc && matchYear && matchStatus && matchQ;
      });
    }

    async function runLiveGithubSearch() {
      const q = (liveInput.value || 'ph3-exp').trim();
      countBadge.textContent = 'Querying GitHub...';
      updateHeaderMeta('Live GitHub Repositories', 'Searching open-source repositories under github.com/virtual-labs.');
      outputHost.innerHTML = `<div class="grid-3">${[1, 2, 3].map(() => `<div class="card" style="padding:18px; display:flex; flex-direction:column; gap:10px;"><div class="skeleton-line" style="width:45%;"></div><div class="skeleton-line" style="width:85%; height:18px;"></div><div class="skeleton-line" style="width:100%;"></div><div class="skeleton-line" style="width:70%;"></div></div>`).join('')}</div>`;
      try {
        const resp = await fetch(`https://api.github.com/search/repositories?q=${encodeURIComponent(`org:virtual-labs ${q}`)}&sort=stars&order=desc&per_page=18`);
        const data = await resp.json();
        const items = data.items || [];
        countBadge.textContent = `${items.length} GitHub results`;
        outputHost.innerHTML = `<div class="grid-3">${items.map((r) => `
          <article class="card card-hover" style="padding:18px; display:flex; flex-direction:column; justify-content:space-between; gap:12px;">
            <div>
              <div style="display:flex; justify-content:space-between; gap:8px;">
                <span class="badge">${esc(r.language || 'HTML/JS')}</span>
                <span class="badge badge-primary">${r.stargazers_count} stars</span>
              </div>
              <h3 class="mono" style="font-size:15px; font-weight:700; margin:10px 0 6px;">${esc(r.name)}</h3>
              <p class="line-clamp-2" style="font-size:13px; color:var(--muted);">${esc(r.description || 'MoE Virtual Labs public repo')}</p>
            </div>
            <div style="display:flex; gap:8px; padding-top:10px; border-top:1px solid var(--border);">
              <a href="${esc(r.html_url)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">GitHub</a>
              ${r.has_pages ? `<a href="https://virtual-labs.github.io/${encodeURIComponent(r.name)}/" target="_blank" rel="noopener" class="btn btn-primary btn-sm">Live Sim</a>` : ''}
            </div>
          </article>
        `).join('')}</div>`;
      } catch (e) {
        countBadge.textContent = 'Offline — switched to local catalog';
        activeSource = 'vlab';
        render();
      }
    }

    function render() {
      updateTabLabels();
      syncLayoutButtons();
      liveRow.style.display = activeSource === 'github-live' ? 'flex' : 'none';
      if (branchSelect) branchSelect.style.display = activeSource === 'vlab' ? 'inline-block' : 'none';
      if (catSelect) catSelect.style.display = activeSource === 'vlab' ? 'inline-block' : 'none';
      if (instSelect) instSelect.style.display = activeSource === 'vlab' ? 'inline-block' : 'none';
      if (yearWrap) yearWrap.style.display = activeSource === 'native' ? 'flex' : 'none';
      if (statusWrap) statusWrap.style.display = activeSource === 'native' ? 'flex' : 'none';
      if (layoutWrap) layoutWrap.style.display = (activeSource === 'vlab' || activeSource === 'native' || activeSource === 'local-repo') ? 'flex' : 'none';

      if (activeSource === 'github-live') { runLiveGithubSearch(); return; }
      if (activeSource === 'vlab') { renderVlabDirectory(); return; }
      if (activeSource === 'bookmarks') { updateHeaderMeta('Bookmarked Experiments', 'Saved virtual experiments pinned on this workstation.'); renderBookmarks(); return; }

      const dObj = ZCOER.departments.find((d) => d.id === activeDept);
      heading.textContent = dObj ? `${dObj.name} — Virtual Labs` : (activeSource === 'native' ? `ZCOER Interactive Benches (${nativeCount})` : `Institute Simulators (${repoCount})`);
      updateHeaderMeta(
        dObj ? dObj.name : (activeSource === 'native' ? 'Interactive Benches' : 'Institute Simulators'),
        dObj ? dObj.desc : (activeSource === 'native' ? 'Interactive hardware, circuit, mechanics, and algorithm workbenches.' : 'Integrated Phase-3 institute simulation modules from partner IITs and IIITs.')
      );

      const rows = filterFlatRows();
      countBadge.textContent = `${rows.length} experiment${rows.length === 1 ? '' : 's'}`;

      if (!rows.length) {
        outputHost.innerHTML = `<div class="card" style="padding:28px; text-align:center; color:var(--muted);">
          <p style="margin-bottom:12px;">No experiments match the active filters.</p>
          <button id="resetFlatFiltersBtn" type="button" class="btn btn-secondary btn-sm">Clear Filters</button>
        </div>`;
        const rst = document.getElementById('resetFlatFiltersBtn');
        if (rst) rst.addEventListener('click', () => {
          activeDept = ''; activeStatus = 'all'; searchTerm = '';
          if (searchInput) searchInput.value = '';
          document.querySelectorAll('[data-status]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-status') === 'all'));
          renderFilterPills(); render();
        });
        return;
      }

      if (flatLayout === 'table') {
        outputHost.innerHTML = `
          <div class="card" style="padding:0; overflow:hidden;">
            <div class="table-wrap" style="border:none; border-radius:0;">
              <table class="data-table">
                <thead><tr><th>Discipline</th><th>Lab / Repo</th><th>Experiment</th><th>Source / Institute</th><th>Action</th></tr></thead>
                <tbody>
                  ${rows.map((r) => `
                    <tr>
                      <td style="font-weight:600; color:var(--ink);">${esc(r.discipline)}</td>
                      <td class="mono" style="font-size:12.5px;">${esc(r.lab)}</td>
                      <td style="font-weight:600; color:var(--ink);">${esc(r.title)}</td>
                      <td>
                        <span class="badge ${r.sourceType === 'native' ? 'badge-primary' : 'badge-accent'}">${esc(r.sourceLabel)}</span>
                        ${r.completed ? `<span class="badge badge-success" style="margin-left:4px;">${ZCOER.icon('check', 11)} Done</span>` : ''}
                        ${r.obsCount ? `<span class="mono" style="margin-left:6px; font-size:12px; color:var(--muted);">${r.obsCount} obs</span>` : ''}
                      </td>
                      <td><a href="${esc(r.href)}" class="btn btn-primary btn-sm">Open ${ZCOER.icon('arrowRight', 13)}</a></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;
      } else {
        outputHost.innerHTML = `<div class="grid-3">${rows.map((r, idx) => `
          <article class="card card-hover" style="padding:18px; display:flex; flex-direction:column; justify-content:space-between; gap:12px;">
            <div>
              <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
                <span class="badge ${r.sourceType === 'native' ? 'badge-primary' : 'badge-accent'}"><span class="mono">#${String(idx + 1).padStart(2, '0')}</span> &middot; ${esc(r.sourceLabel)}</span>
                <div style="display:flex; gap:6px; align-items:center;">
                  ${r.year ? `<span class="badge">${esc(r.year)}</span>` : ''}
                  ${r.obsCount ? `<span class="mono" style="font-size:12px; color:var(--muted);">${r.obsCount} obs</span>` : ''}
                  ${r.completed ? `<span class="badge badge-success">${ZCOER.icon('check', 11)} Completed</span>` : ''}
                </div>
              </div>
              <h3 style="font-size:15.5px; font-weight:700; margin:10px 0 6px; color:var(--ink);">${esc(r.title)}</h3>
              <p class="line-clamp-2" style="font-size:13px; color:var(--muted); line-height:1.55;">${esc(r.aim)}</p>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; padding-top:10px; border-top:1px solid var(--border);">
              <span style="font-size:12px; color:var(--muted);">${esc(r.discipline)}</span>
              <a href="${esc(r.href)}" class="btn btn-primary btn-sm">Start Experiment ${ZCOER.icon('arrowRight', 13)}</a>
            </div>
          </article>
        `).join('')}</div>`;
      }
    }

    document.querySelectorAll('[data-src]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-src') === activeSource);
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-src]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeSource = btn.getAttribute('data-src');
        currentPage = 1;
        const doUpdate = () => { renderFilterPills(); render(); };
        if (ZCOER.transition) ZCOER.transition(doUpdate);
        else doUpdate();
      });
    });

    document.querySelectorAll('[data-layout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextLayout = btn.getAttribute('data-layout');
        if (activeSource === 'vlab') vlabLayout = nextLayout;
        else flatLayout = nextLayout;
        currentPage = 1;
        if (ZCOER.transition) ZCOER.transition(render);
        else render();
      });
    });

    document.querySelectorAll('[data-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-status]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeStatus = btn.getAttribute('data-status');
        render();
      });
    });

    document.querySelectorAll('[data-year]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-year]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeYear = btn.getAttribute('data-year');
        render();
      });
    });

    if (branchSelect) {
      branchSelect.addEventListener('change', (e) => {
        activeBranch = e.target.value;
        activeDept = activeBranch === 'all' ? '' : activeBranch;
        currentPage = 1;
        renderFilterPills();
        populateCategorySelect();
        render();
      });
    }
    if (catSelect) {
      catSelect.addEventListener('change', (e) => {
        activeCat = e.target.value;
        currentPage = 1;
        render();
      });
    }
    if (instSelect) {
      instSelect.addEventListener('change', (e) => {
        activeInst = e.target.value;
        currentPage = 1;
        renderFilterPills();
        populateCategorySelect();
        render();
      });
    }
    searchInput.addEventListener('input', (e) => { searchTerm = e.target.value; currentPage = 1; render(); });
    document.getElementById('liveGithubBtn').addEventListener('click', runLiveGithubSearch);
    liveInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') runLiveGithubSearch(); });

    renderFilterPills();
    populateCategorySelect();
    render();
  });
})(window);
