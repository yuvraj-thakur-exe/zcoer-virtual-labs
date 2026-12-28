/**
 * ZCOER Virtual Labs — Organized 3-Level Directory Controller (labs.html)
 * Level 1 (Default): Clean 11-Department Card Grid + 6 Featured Simulators (no endless vertical list)
 * Level 2 (Branch / Category / Search): Scoped Built-In Benches Grid + Paginated Suite Tiles (12/page)
 * Level 3 (Suite View): Focused Lab Suite experiments grid + lazy-loaded suite overview
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  document.addEventListener('DOMContentLoaded', async function () {
    ZCOER.shell.init('labs');
    const esc = ZCOER.escapeHtml;
    const outputHost = document.getElementById('labsOutputHost');

    let unified = null;
    try {
      unified = await ZCOER.ensureCatalog();
    } catch {
      outputHost.innerHTML = `
        <div class="card" style="padding:28px; text-align:center;">
          <h2 style="font-size:16px; font-weight:700; margin-bottom:6px;">Unable to load catalog index</h2>
          <p style="font-size:13.5px; color:var(--muted); margin-bottom:14px;">Check your connection or local server, then try again.</p>
          <button type="button" class="btn btn-primary btn-sm" onclick="location.reload()">Try Again</button>
        </div>
      `;
      return;
    }

    const { branches, branchMeta, discMeta, items, groups, groupsMap, stats } = unified;
    if (ZCOER.applyCanonicalStats) ZCOER.applyCanonicalStats(document, stats);

    const branchShort = (b) => (branchMeta[b] ? branchMeta[b].short : String(b || '').toUpperCase());

    const params = new URLSearchParams(global.location.search);
    const srcParam = params.get('source') || '';
    let activeTab = srcParam === 'bookmarks' ? 'bookmarks' : (srcParam === 'completed' ? 'completed' : (srcParam === 'recent' ? 'recent' : 'all'));
    let activeType = params.get('type') || (srcParam === 'native' ? 'built-in' : (srcParam === 'local-repo' ? 'institute' : 'all'));
    let activeBranch = params.get('branch') || params.get('dept') || 'all';
    let activeDisc = params.get('disc') || 'all';
    let activeCat = params.get('cat') || 'all';
    let activeSuiteId = params.get('suite') || '';
    let layout = params.get('layout') === 'table' ? 'table' : 'cards';
    let searchTerm = params.get('q') || '';
    const SUITE_PAGE_SIZE = 12;
    const BENCH_PAGE_SIZE = 9;
    let tablePageSize = 20;
    let currentPage = 1;

    const deptPills = document.getElementById('deptPills');
    const branchSelect = document.getElementById('branchFilterSelect');
    const catSelect = document.getElementById('catFilterSelect');
    const typeSelect = document.getElementById('typeFilterSelect');
    const searchInput = document.getElementById('labsSearchInput');
    const countBadge = document.getElementById('labsCountBadge');
    const heading = document.getElementById('labsHeading');
    const descEl = document.getElementById('labsDesc');
    const crumbEl = document.getElementById('labsBreadcrumb');
    const layoutWrap = document.getElementById('layoutSwitchWrap');
    const clearBtn = document.getElementById('labsClearBtn');
    const progressLabel = document.getElementById('labsProgressLabel');

    if (branchSelect) {
      branchSelect.innerHTML = `<option value="all">All ${branches.length} Branches</option>` +
        branches.map((b) => `<option value="${esc(b.id)}">${esc(b.short)} (${esc(b.name)})</option>`).join('');
      branchSelect.value = activeBranch;
    }
    if (searchInput && searchTerm) searchInput.value = searchTerm;
    if (typeSelect) typeSelect.value = activeType;

    function syncUrl() {
      try {
        const u = new URL(global.location.href);
        const setOrDel = (k, v, def) => (v && v !== def ? u.searchParams.set(k, v) : u.searchParams.delete(k));
        setOrDel('source', activeTab, 'all');
        setOrDel('type', activeType, 'all');
        setOrDel('dept', activeBranch, 'all');
        u.searchParams.delete('branch');
        setOrDel('disc', activeDisc, 'all');
        setOrDel('cat', activeCat, 'all');
        setOrDel('suite', activeSuiteId, '');
        setOrDel('layout', layout, 'cards');
        if (searchTerm.trim()) u.searchParams.set('q', searchTerm.trim());
        else u.searchParams.delete('q');
        global.history.replaceState({}, '', u.toString());
      } catch {}
    }

    function isItemDone(item) {
      if (!ZCOER.storage) return false;
      return Boolean(ZCOER.storage.isCompleted(item.id) || (item.expId && ZCOER.storage.isCompleted(item.expId)));
    }

    function countCompleted() {
      let done = 0;
      for (const it of items) if (isItemDone(it)) done++;
      return done;
    }

    function updateTabLabels() {
      const bmCount = ZCOER.storage ? ZCOER.storage.getBookmarks().length : 0;
      const recentCount = ZCOER.storage ? ZCOER.storage.getRecent().length : 0;
      const doneCount = countCompleted();
      document.querySelectorAll('[data-tab]').forEach((btn) => {
        const t = btn.getAttribute('data-tab');
        btn.classList.toggle('active', t === activeTab);
        if (t === 'all') btn.textContent = `Explore (${stats.totalLabs.toLocaleString()})`;
        else if (t === 'completed') btn.textContent = `Completed (${doneCount})`;
        else if (t === 'bookmarks') btn.textContent = `Saved (${bmCount})`;
        else if (t === 'recent') btn.textContent = `Recent (${recentCount})`;
      });
      if (progressLabel) {
        const pct = stats.totalLabs ? Math.min(100, Math.round((doneCount / stats.totalLabs) * 1000) / 10) : 0;
        progressLabel.textContent = `${doneCount.toLocaleString()} / ${stats.totalLabs.toLocaleString()} completed (${pct}%)`;
      }
      if (clearBtn) {
        const dirty = activeTab === 'all' && (activeBranch !== 'all' || activeDisc !== 'all' || activeCat !== 'all' || activeType !== 'all' || Boolean(activeSuiteId) || Boolean(searchTerm.trim()));
        clearBtn.style.display = dirty ? 'inline-flex' : 'none';
      }
    }

    function matchesFilters(item, opts) {
      const skipCat = opts && opts.skipCat;
      if (activeBranch !== 'all' && !item.branches.includes(activeBranch)) return false;
      if (activeType === 'built-in') {
        if (item.kind !== 'interactive' && item.kind !== 'institute') return false;
      } else if (activeType !== 'all' && item.kind !== activeType) {
        return false;
      }
      if (activeDisc !== 'all' && item.discId !== activeDisc) return false;
      if (!skipCat && activeCat !== 'all' && item.category !== activeCat) return false;

      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const hit = item.name.toLowerCase().includes(q)
          || item.groupName.toLowerCase().includes(q)
          || (item.pic || '').toLowerCase().includes(q)
          || (item.discName || '').toLowerCase().includes(q)
          || (item.category || '').toLowerCase().includes(q)
          || (item.desc || '').toLowerCase().includes(q)
          || item.branches.some((b) => b.toLowerCase().includes(q) || branchShort(b).toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    }

    function kindBadge(item) {
      if (item.kind === 'interactive') return '<span class="badge badge-success" style="font-size:10.5px; padding:1px 6px;">Interactive Bench</span>';
      if (item.kind === 'institute' || item.localRepo) return '<span class="badge badge-accent" style="font-size:10.5px; padding:1px 6px;">Institute Sim</span>';
      return '<span class="badge" style="font-size:10.5px; padding:1px 6px;">Lab Module</span>';
    }

    function renderBranchChips(list, limit) {
      if (!Array.isArray(list) || !list.length) return '';
      const max = limit || 3;
      const shown = list.slice(0, max);
      const extra = list.length - shown.length;
      return shown.map((b) => `<span style="font-size:10.5px; font-weight:600; padding:1px 6px; border-radius:4px; border:1px solid var(--border); background:var(--bg-subtle); color:var(--ink-2); white-space:nowrap;">${esc(branchShort(b))}</span>`).join('') +
        (extra > 0 ? `<span style="font-size:10.5px; font-weight:600; padding:1px 5px; color:var(--muted);">+${extra}</span>` : '');
    }

    function populateCatSelectAndPills() {
      const counts = {};
      for (const it of items) {
        if (!matchesFilters(it, { skipCat: true })) continue;
        counts[it.category] = (counts[it.category] || 0) + 1;
      }
      const cats = Object.keys(counts).sort();
      if (activeCat !== 'all' && !counts[activeCat]) activeCat = 'all';
      if (catSelect) {
        catSelect.innerHTML = `<option value="all">All Categories (${cats.length})</option>` +
          cats.map((c) => `<option value="${esc(c)}" ${activeCat === c ? 'selected' : ''}>${esc(c)} (${counts[c]})</option>`).join('');
      }
      if (deptPills) {
        const showStrip = (activeBranch !== 'all' || activeDisc !== 'all') && !activeSuiteId && cats.length > 1;
        deptPills.style.display = showStrip ? 'inline-flex' : 'none';
        if (showStrip) {
          deptPills.innerHTML = `<button type="button" class="filter-pill ${activeCat === 'all' ? 'active' : ''}" data-cat="all">All Topics (${cats.length})</button>` +
            cats.slice(0, 8).map((c) => `<button type="button" class="filter-pill ${activeCat === c ? 'active' : ''}" data-cat="${esc(c)}">${esc(c)} (${counts[c]})</button>`).join('');
          deptPills.querySelectorAll('[data-cat]').forEach((btn) => {
            btn.addEventListener('click', () => {
              activeCat = btn.getAttribute('data-cat');
              if (catSelect) catSelect.value = activeCat;
              currentPage = 1;
              syncUrl();
              render();
            });
          });
        }
      }
    }

    function wirePinButtons(scope) {
      scope.querySelectorAll('.pin-exp-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = {
            id: btn.getAttribute('data-pin-id'),
            title: btn.getAttribute('data-pin-title'),
            subtitle: btn.getAttribute('data-pin-sub'),
            href: btn.getAttribute('data-pin-href')
          };
          const pinned = ZCOER.storage.toggleBookmark(item);
          btn.innerHTML = ZCOER.icon(pinned ? 'bookmarkFilled' : 'bookmark', 14);
          btn.style.color = pinned ? 'var(--primary)' : 'var(--muted)';
          updateTabLabels();
        });
      });
    }

    function buildLabCardHtml(item, idxPrefix) {
      const done = isItemDone(item);
      const pinned = ZCOER.storage ? ZCOER.storage.isBookmarked(item.id) : false;
      const simHref = `${item.href}${item.href.includes('?') ? '&' : '?'}unit=simulation`;
      return `
        <article class="card card-hover lab-grid-card">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
              <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                ${kindBadge(item)}
                ${done ? `<span class="badge badge-success" style="font-size:10.5px; padding:1px 6px;">${ZCOER.icon('check', 10)} Done</span>` : ''}
              </div>
              <button type="button" class="icon-btn pin-exp-btn" style="width:28px; height:28px; color:${pinned ? 'var(--primary)' : 'var(--muted)'};"
                data-pin-id="${esc(item.id)}" data-pin-title="${esc(item.name)}" data-pin-sub="${esc(item.groupName + ' · ' + item.pic)}" data-pin-href="${esc(item.href)}" title="Bookmark lab" aria-label="Bookmark lab">
                ${ZCOER.icon(pinned ? 'bookmarkFilled' : 'bookmark', 14)}
              </button>
            </div>
            <h3 style="font-size:14.5px; font-weight:700; color:var(--ink); line-height:1.35;">
              ${idxPrefix ? `<span class="mono" style="color:var(--primary); margin-right:5px;">${esc(idxPrefix)}</span>` : ''}${esc(item.name)}
            </h3>
            <p class="line-clamp-2" style="font-size:12px; color:var(--muted); margin-top:4px;">${esc(item.desc || item.groupName)} &middot; <strong style="color:var(--ink-2);">${esc(item.pic)}</strong></p>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding-top:10px; border-top:1px solid var(--border); flex-wrap:wrap;">
            <div style="display:flex; gap:4px; flex-wrap:wrap;">${renderBranchChips(item.branches, 2)}</div>
            <div style="display:flex; gap:6px;">
              <a href="${esc(simHref)}" class="btn btn-secondary btn-sm">Workbench</a>
              <a href="${esc(item.href)}" class="btn btn-primary btn-sm">Open ${ZCOER.icon('arrowRight', 13)}</a>
            </div>
          </div>
        </article>
      `;
    }

    function buildPageButtons(cur, total) {
      if (total <= 1) return '';
      const pages = new Set([1, total, cur - 1, cur, cur + 1]);
      if (cur <= 3) { pages.add(2); pages.add(3); pages.add(4); }
      if (cur >= total - 2) { pages.add(total - 1); pages.add(total - 2); }
      const sorted = Array.from(pages).filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);

      let html = `<button type="button" class="btn btn-secondary btn-sm" data-page="${cur - 1}" ${cur <= 1 ? 'disabled' : ''}>Prev</button>`;
      let prev = 0;
      for (const n of sorted) {
        if (prev && n - prev > 1) html += '<span style="padding:0 4px; color:var(--muted); font-size:12px;">&hellip;</span>';
        html += `<button type="button" class="btn ${n === cur ? 'btn-primary' : 'btn-secondary'} btn-sm tnum" data-page="${n}">${n}</button>`;
        prev = n;
      }
      html += `<button type="button" class="btn btn-secondary btn-sm" data-page="${cur + 1}" ${cur >= total ? 'disabled' : ''}>Next</button>`;
      return html;
    }

    function setBreadcrumb(parts) {
      if (!crumbEl) return;
      const html = ['<a href="index.html">Home</a>'];
      parts.forEach((p, i) => {
        html.push('<span class="breadcrumb-sep">/</span>');
        if (p.action && i < parts.length - 1) {
          html.push(`<button type="button" data-crumb="${esc(p.action)}" style="background:none;border:none;padding:0;font:inherit;color:var(--primary);cursor:pointer;font-weight:600;">${esc(p.label)}</button>`);
        } else {
          html.push(`<span class="breadcrumb-current">${esc(p.label)}</span>`);
        }
      });
      crumbEl.innerHTML = html.join('');
      crumbEl.querySelectorAll('[data-crumb]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const act = btn.getAttribute('data-crumb');
          if (act === 'root') resetAllFilters();
          else if (act === 'branch') { activeSuiteId = ''; currentPage = 1; syncUrl(); render(); }
        });
      });
    }

    // Level 1: Department Grid + Featured Benches (Never a vertical list wall)
    function renderOverview() {
      heading.textContent = 'Engineering Labs Directory';
      if (descEl) descEl.textContent = `Select any of the ${branches.length} ZCOER engineering branches to browse its organized lab suites and interactive simulators.`;
      setBreadcrumb([{ label: 'All Branches' }]);
      countBadge.textContent = `${branches.length} Branches`;

      const branchCardsHtml = branches.map((b) => {
        const bc = unified.countByBranch(b.id);
        const suiteCnt = groups.filter((g) => g.branches.includes(b.id)).length;
        return `
          <button type="button" class="card card-hover branch-card" data-pick-branch="${esc(b.id)}" style="text-align:left; cursor:pointer; width:100%;">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:12px;">
              <div style="display:flex; align-items:center; gap:12px; min-width:0;">
                <span class="disc-icon">${ZCOER.icon(b.icon, 20)}</span>
                <div style="min-width:0;">
                  <h3 style="font-size:15.5px; font-weight:700; color:var(--ink); line-height:1.25;">${esc(b.name)}</h3>
                  <div style="font-size:12px; font-weight:600; color:var(--primary); margin-top:2px;">${suiteCnt} Lab Suites &middot; ${bc.interactive + bc.institute} Benches</div>
                </div>
              </div>
              <span style="color:var(--muted); flex-shrink:0;">${ZCOER.icon('arrowRight', 16)}</span>
            </div>
            <p class="line-clamp-2" style="font-size:12.5px; color:var(--muted); line-height:1.5;">${esc(b.desc)}</p>
          </button>
        `;
      }).join('');

      const featuredIds = ['kirchhoff-kcl-kvl', 'sorting-algo', 'logic-gates', 'cantilever-beam', 'linear-regression-ml', 'planar-2dof-robot'];
      const featuredItems = featuredIds.map((id) => items.find((it) => it.expId === id)).filter(Boolean);

      outputHost.innerHTML = `
        <section style="margin-bottom:28px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:12px; flex-wrap:wrap;">
            <h2 style="font-size:17px; font-weight:800; color:var(--ink);">1. Browse by Department (${branches.length})</h2>
            <span style="font-size:12.5px; color:var(--muted);">Click a department folder to view its lab suites</span>
          </div>
          <div class="grid-3">${branchCardsHtml}</div>
        </section>

        <section>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:12px; flex-wrap:wrap;">
            <h2 style="font-size:17px; font-weight:800; color:var(--ink);">2. Featured Interactive Benches</h2>
            <button type="button" id="viewAllBenchesBtn" class="btn btn-secondary btn-sm">View All ${stats.interactiveCount + stats.instituteCount} Built-In Simulators ${ZCOER.icon('arrowRight', 13)}</button>
          </div>
          <div class="grid-3">${featuredItems.map((it) => buildLabCardHtml(it, '')).join('')}</div>
        </section>
      `;

      wirePinButtons(outputHost);
      outputHost.querySelectorAll('[data-pick-branch]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeBranch = btn.getAttribute('data-pick-branch');
          if (branchSelect) branchSelect.value = activeBranch;
          currentPage = 1;
          syncUrl();
          render();
          global.scrollTo({ top: 0, behavior: 'smooth' });
        });
      });
      outputHost.querySelector('#viewAllBenchesBtn')?.addEventListener('click', () => {
        activeType = 'built-in';
        if (typeSelect) typeSelect.value = 'built-in';
        currentPage = 1;
        syncUrl();
        render();
        global.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    // Level 3: Focused Suite Experiments View (8-12 cards max, never giant list)
    async function renderSuiteDetail(suiteId) {
      const grp = groupsMap && groupsMap[suiteId];
      if (!grp) {
        activeSuiteId = '';
        syncUrl();
        return render();
      }
      const bObj = activeBranch !== 'all' ? branchMeta[activeBranch] : null;
      heading.textContent = grp.name;
      if (descEl) descEl.textContent = `${grp.pic} · ${grp.category} · ${grp.labs.length} Virtual Lab Modules`;
      countBadge.textContent = `${grp.labs.length} Modules`;
      setBreadcrumb([
        { label: 'All Branches', action: 'root' },
        ...(bObj ? [{ label: bObj.name, action: 'branch' }] : []),
        { label: grp.name }
      ]);

      outputHost.innerHTML = `
        <div class="card suite-hero">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap;">
            <div>
              <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:6px;">
                <span class="badge badge-primary">${esc(grp.category)}</span>
                <span class="badge">${esc(grp.pic)}</span>
                ${renderBranchChips(grp.branches, 4)}
              </div>
              <p id="suiteIntroText" style="font-size:13.5px; color:var(--ink-2); max-width:74ch; margin:0;">Loading suite syllabus overview...</p>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" id="backFromSuiteBtn" class="btn btn-secondary btn-sm">&larr; Back to ${bObj ? esc(bObj.short) : 'Suites'}</button>
              ${grp.labUrl ? `<a href="${esc(grp.labUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">Official Portal ${ZCOER.icon('externalLink', 13)}</a>` : ''}
            </div>
          </div>
        </div>
        <div class="grid-2">${grp.labs.map((it, idx) => buildLabCardHtml(it, `${idx + 1}.`)).join('')}</div>
      `;

      wirePinButtons(outputHost);
      outputHost.querySelector('#backFromSuiteBtn')?.addEventListener('click', () => {
        activeSuiteId = '';
        syncUrl();
        render();
      });

      if (ZCOER.fetchSuiteDetails) {
        const details = await ZCOER.fetchSuiteDetails(grp.id);
        const introEl = document.getElementById('suiteIntroText');
        if (introEl) {
          introEl.textContent = (details && details.intro) ? details.intro : `${grp.name} coordinated by ${grp.pic}. Choose any numbered module below to launch the interactive workbench.`;
        }
      }
    }

    // Level 2: Scoped Department / Category / Search Grid
    function renderFilteredCards(matched) {
      const bObj = activeBranch !== 'all' ? branchMeta[activeBranch] : null;
      const dObj = activeDisc !== 'all' ? discMeta[activeDisc] : null;

      if (bObj) {
        heading.textContent = `${bObj.name} — Labs & Suites`;
        if (descEl) descEl.textContent = bObj.desc;
        setBreadcrumb([{ label: 'All Branches', action: 'root' }, ...(activeCat !== 'all' ? [{ label: bObj.name, action: 'branch' }, { label: activeCat }] : [{ label: bObj.name }])]);
      } else if (searchTerm.trim()) {
        heading.textContent = `Search Results for "${searchTerm.trim()}"`;
        if (descEl) descEl.textContent = `${matched.length.toLocaleString()} matching modules across ZCOER branches.`;
        setBreadcrumb([{ label: 'All Branches', action: 'root' }, { label: 'Search Results' }]);
      } else if (activeType === 'built-in' || activeType === 'interactive' || activeType === 'institute') {
        heading.textContent = activeType === 'interactive' ? 'Interactive Physics & Circuit Benches' : (activeType === 'institute' ? 'Institute Simulator Packages' : 'All Built-In Simulators');
        if (descEl) descEl.textContent = `${matched.length} local browser simulation workbenches with calibrated controls and report export.`;
        setBreadcrumb([{ label: 'All Branches', action: 'root' }, { label: heading.textContent }]);
      } else {
        heading.textContent = dObj ? `${dObj.name} Labs` : (activeCat !== 'all' ? activeCat : 'Filtered Virtual Labs');
        if (descEl) descEl.textContent = 'Select a lab suite or interactive bench below.';
        setBreadcrumb([{ label: 'All Branches', action: 'root' }, { label: heading.textContent }]);
      }

      countBadge.textContent = `${matched.length.toLocaleString()} Labs`;

      if (!matched.length) {
        outputHost.innerHTML = `<div class="card" style="padding:28px; text-align:center; color:var(--muted);">
          <p style="margin-bottom:12px;">No labs match your active filters.</p>
          <button id="resetLabsBtn" type="button" class="btn btn-secondary btn-sm">Back to All Departments</button>
        </div>`;
        document.getElementById('resetLabsBtn')?.addEventListener('click', resetAllFilters);
        return;
      }

      const directLabs = matched.filter((it) => it.kind !== 'consortium');
      const matchedSet = new Set(matched);
      const suiteBlocks = [];
      groups.forEach((grp) => {
        const sub = grp.labs.filter((ex) => matchedSet.has(ex));
        if (sub.length) suiteBlocks.push({ grp, matchingLabs: sub });
      });

      const backStrip = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:14px; flex-wrap:wrap;">
          <button type="button" id="backToDeptsBtn" class="btn btn-secondary btn-sm">&larr; All ${branches.length} Departments</button>
          <span style="font-size:12.5px; color:var(--muted);">
            Showing ${directLabs.length ? `${directLabs.length} built-in benches` : ''}${directLabs.length && suiteBlocks.length ? ' &middot; ' : ''}${suiteBlocks.length ? `${suiteBlocks.length} lab suites` : ''}
          </span>
        </div>
      `;

      // Dedicated built-in only view or search without suites -> paginate bench grid (9/page)
      if (!suiteBlocks.length) {
        const totalPages = Math.max(1, Math.ceil(directLabs.length / BENCH_PAGE_SIZE));
        if (currentPage > totalPages) currentPage = totalPages;
        const start = (currentPage - 1) * BENCH_PAGE_SIZE;
        const pageBenches = directLabs.slice(start, start + BENCH_PAGE_SIZE);
        outputHost.innerHTML = `
          ${backStrip}
          <div class="grid-3">${pageBenches.map((it) => buildLabCardHtml(it, '')).join('')}</div>
          ${totalPages > 1 ? `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:16px; flex-wrap:wrap; gap:10px;">
              <span class="tnum" style="font-size:12.5px; color:var(--muted);">Showing ${start + 1}&ndash;${Math.min(start + pageBenches.length, directLabs.length)} of ${directLabs.length}</span>
              <div style="display:flex; gap:6px;">${buildPageButtons(currentPage, totalPages)}</div>
            </div>
          ` : ''}
        `;
      } else {
        const totalPages = Math.max(1, Math.ceil(suiteBlocks.length / SUITE_PAGE_SIZE));
        if (currentPage > totalPages) currentPage = totalPages;
        const startIdx = (currentPage - 1) * SUITE_PAGE_SIZE;
        const visibleSuites = suiteBlocks.slice(startIdx, startIdx + SUITE_PAGE_SIZE);

        const directSection = (currentPage === 1 && directLabs.length) ? `
          <section style="margin-bottom:24px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
              <h2 style="font-size:15.5px; font-weight:800; color:var(--ink);">Built-In Interactive &amp; Institute Benches (${directLabs.length})</h2>
              ${directLabs.length > 6 ? `<button type="button" id="branchShowBenchesBtn" class="btn btn-secondary btn-sm">See All ${directLabs.length}</button>` : ''}
            </div>
            <div class="grid-3">${directLabs.slice(0, 6).map((it) => buildLabCardHtml(it, '')).join('')}</div>
          </section>
        ` : '';

        const suitesSection = `
          <section>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-wrap:wrap; gap:8px;">
              <h2 style="font-size:15.5px; font-weight:800; color:var(--ink);">Laboratory Suites (${suiteBlocks.length})</h2>
              <span class="tnum" style="font-size:12px; color:var(--muted);">Page ${currentPage} of ${totalPages}</span>
            </div>
            <div class="grid-3">
              ${visibleSuites.map(({ grp, matchingLabs }) => `
                <button type="button" class="card card-hover suite-tile" data-open-suite="${esc(grp.id)}">
                  <div>
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
                      <span class="badge badge-primary" style="font-size:10.5px;">${esc(grp.category)}</span>
                      <span class="badge tnum" style="font-size:10.5px;">${matchingLabs.length} Labs</span>
                    </div>
                    <h3 style="font-size:14.5px; font-weight:700; color:var(--ink); line-height:1.35;">${esc(grp.name)}</h3>
                  </div>
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding-top:10px; border-top:1px solid var(--border); font-size:12px; color:var(--muted); width:100%;">
                    <strong>${esc(grp.pic)}</strong>
                    <span style="color:var(--primary); font-weight:700;">Open Suite &rarr;</span>
                  </div>
                </button>
              `).join('')}
            </div>
          </section>
        `;

        const pagerHtml = suiteBlocks.length > SUITE_PAGE_SIZE ? `
          <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin-top:18px;">
            <span class="tnum" style="font-size:12.5px; color:var(--muted);">Suites ${startIdx + 1}&ndash;${Math.min(startIdx + visibleSuites.length, suiteBlocks.length)} of ${suiteBlocks.length}</span>
            <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">${buildPageButtons(currentPage, totalPages)}</div>
          </div>
        ` : '';

        outputHost.innerHTML = backStrip + directSection + suitesSection + pagerHtml;
      }

      wirePinButtons(outputHost);
      outputHost.querySelector('#backToDeptsBtn')?.addEventListener('click', resetAllFilters);
      outputHost.querySelector('#branchShowBenchesBtn')?.addEventListener('click', () => {
        activeType = 'built-in';
        if (typeSelect) typeSelect.value = 'built-in';
        currentPage = 1;
        syncUrl();
        render();
      });
      outputHost.querySelectorAll('[data-open-suite]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeSuiteId = btn.getAttribute('data-open-suite');
          syncUrl();
          render();
          global.scrollTo({ top: 0, behavior: 'smooth' });
        });
      });
      outputHost.querySelectorAll('[data-page]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = Number(btn.getAttribute('data-page'));
          if (p >= 1) {
            currentPage = p;
            renderFilteredCards(matched);
            global.scrollTo({ top: 0, behavior: 'smooth' });
          }
        });
      });
    }

    function renderTable(matched) {
      heading.textContent = 'Labs Compact Table';
      if (descEl) descEl.textContent = `${matched.length.toLocaleString()} matching modules across ZCOER Virtual Labs.`;
      setBreadcrumb([{ label: 'All Branches', action: 'root' }, { label: 'Table View' }]);
      countBadge.textContent = `${matched.length.toLocaleString()} Labs`;

      if (!matched.length) {
        outputHost.innerHTML = `<div class="card" style="padding:28px; text-align:center; color:var(--muted);">No labs match your active filters.</div>`;
        return;
      }

      const totalPages = Math.max(1, Math.ceil(matched.length / tablePageSize));
      if (currentPage > totalPages) currentPage = totalPages;
      const startIdx = (currentPage - 1) * tablePageSize;
      const slice = matched.slice(startIdx, startIdx + tablePageSize);

      outputHost.innerHTML = `
        <div class="card" style="padding:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin-bottom:10px;">
            <span class="tnum" style="font-size:12.5px; color:var(--muted);">Showing <strong>${startIdx + 1}&ndash;${Math.min(startIdx + slice.length, matched.length)}</strong> of <strong>${matched.length.toLocaleString()}</strong></span>
            <label style="display:inline-flex; align-items:center; gap:6px; font-size:12px; color:var(--muted);">
              <span>Rows</span>
              <select id="dtPageSizeSelect" class="select" style="width:auto; height:28px; font-size:12px; padding:2px 8px;">
                ${[15, 20, 40, 80].map((n) => `<option value="${n}" ${n === tablePageSize ? 'selected' : ''}>${n}</option>`).join('')}
              </select>
            </label>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>#</th><th>Experiment / Lab</th><th>Suite &amp; Category</th><th>Branches</th><th>Institute</th><th>Action</th></tr></thead>
              <tbody>
                ${slice.map((it, idx) => `
                  <tr>
                    <td class="mono tnum">${startIdx + idx + 1}</td>
                    <td><div style="font-weight:600; color:var(--ink);">${esc(it.name)}</div><div style="margin-top:3px;">${kindBadge(it)}</div></td>
                    <td><div style="font-size:12.5px; font-weight:600;">${esc(it.groupName)}</div><div style="font-size:11.5px; color:var(--muted);">${esc(it.category)}</div></td>
                    <td><div style="display:flex; gap:4px; flex-wrap:wrap;">${renderBranchChips(it.branches, 2)}</div></td>
                    <td>${esc(it.pic)}</td>
                    <td><a href="${esc(it.href)}" class="btn btn-primary btn-sm">Open</a></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-top:12px; flex-wrap:wrap;">
            <span class="tnum" style="font-size:12px; color:var(--muted);">Page ${currentPage} of ${totalPages}</span>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">${buildPageButtons(currentPage, totalPages)}</div>
          </div>
        </div>
      `;
      outputHost.querySelector('#dtPageSizeSelect')?.addEventListener('change', (e) => {
        tablePageSize = Number(e.target.value) || 20;
        currentPage = 1;
        renderTable(matched);
      });
      outputHost.querySelectorAll('[data-page]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = Number(btn.getAttribute('data-page'));
          if (p >= 1 && p <= totalPages) {
            currentPage = p;
            renderTable(matched);
            global.scrollTo({ top: 0, behavior: 'smooth' });
          }
        });
      });
    }

    function renderSimpleList(title, subtitle, emptyText, cardsHtml) {
      heading.textContent = title;
      if (descEl) descEl.textContent = subtitle;
      setBreadcrumb([{ label: 'All Branches', action: 'root' }, { label: title }]);
      countBadge.textContent = `${cardsHtml.length} Saved`;
      if (!cardsHtml.length) {
        outputHost.innerHTML = `<div class="card" style="padding:28px; text-align:center; color:var(--muted);">${emptyText}</div>`;
        return;
      }
      outputHost.innerHTML = `<div class="grid-3">${cardsHtml.join('')}</div>`;
      wirePinButtons(outputHost);
    }

    function render() {
      updateTabLabels();
      const showControls = activeTab === 'all';
      [branchSelect, catSelect, typeSelect, layoutWrap].forEach((el) => {
        if (el) el.style.display = showControls ? '' : 'none';
      });
      if (deptPills && !showControls) deptPills.style.display = 'none';
      document.querySelectorAll('[data-layout]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-layout') === layout);
      });

      if (activeTab === 'completed') {
        const done = items.filter((it) => isItemDone(it));
        return renderSimpleList('Completed Labs', 'Practicals marked completed on this device.', 'No labs marked completed yet. Open any workbench and click Mark Completed.', done.map((it) => buildLabCardHtml(it, '')));
      }
      if (activeTab === 'bookmarks') {
        const bms = ZCOER.storage ? ZCOER.storage.getBookmarks() : [];
        return renderSimpleList('Saved Bookmarks', 'Bookmarked labs on this device.', 'No bookmarked labs yet. Click the bookmark icon on any lab card.', bms.map((b) => `
          <article class="card card-hover lab-grid-card">
            <div>
              <span class="badge badge-primary">Saved</span>
              <h3 style="font-size:14.5px; font-weight:700; margin-top:8px;">${esc(b.title)}</h3>
              <p style="font-size:12px; color:var(--muted); margin-top:4px;">${esc(b.subtitle || '')}</p>
            </div>
            <div style="padding-top:10px; border-top:1px solid var(--border); display:flex; justify-content:flex-end;">
              <a href="${esc(b.href || 'lab.html')}" class="btn btn-primary btn-sm">Open ${ZCOER.icon('arrowRight', 13)}</a>
            </div>
          </article>
        `));
      }
      if (activeTab === 'recent') {
        const rec = ZCOER.storage ? ZCOER.storage.getRecent() : [];
        return renderSimpleList('Recently Opened Labs', 'Last 25 labs opened on this device.', 'No recent labs opened yet.', rec.map((r) => `
          <article class="card card-hover lab-grid-card">
            <div>
              <span class="badge badge-accent">Recent</span>
              <h3 style="font-size:14.5px; font-weight:700; margin-top:8px;">${esc(r.title)}</h3>
              <p style="font-size:12px; color:var(--muted); margin-top:4px;">${esc(r.subtitle || '')}</p>
            </div>
            <div style="padding-top:10px; border-top:1px solid var(--border); display:flex; justify-content:flex-end;">
              <a href="${esc(r.href || 'lab.html')}" class="btn btn-primary btn-sm">Resume ${ZCOER.icon('arrowRight', 13)}</a>
            </div>
          </article>
        `));
      }

      if (activeSuiteId && layout === 'cards') {
        return renderSuiteDetail(activeSuiteId);
      }

      populateCatSelectAndPills();
      const isDefaultOverview =
        activeBranch === 'all' &&
        activeDisc === 'all' &&
        activeCat === 'all' &&
        activeType === 'all' &&
        !activeSuiteId &&
        !searchTerm.trim() &&
        layout === 'cards';

      if (isDefaultOverview) {
        return renderOverview();
      }

      const matched = items.filter((it) => matchesFilters(it));
      if (layout === 'table') renderTable(matched);
      else renderFilteredCards(matched);
    }

    function resetAllFilters() {
      activeTab = 'all';
      activeBranch = 'all';
      activeDisc = 'all';
      activeCat = 'all';
      activeType = 'all';
      activeSuiteId = '';
      searchTerm = '';
      currentPage = 1;
      if (branchSelect) branchSelect.value = 'all';
      if (catSelect) catSelect.value = 'all';
      if (typeSelect) typeSelect.value = 'all';
      if (searchInput) searchInput.value = '';
      syncUrl();
      render();
    }

    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.getAttribute('data-tab');
        currentPage = 1;
        syncUrl();
        render();
      });
    });

    document.querySelectorAll('[data-layout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        layout = btn.getAttribute('data-layout');
        activeSuiteId = '';
        currentPage = 1;
        syncUrl();
        render();
      });
    });

    let searchTimer = null;
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
          searchTerm = searchInput.value;
          activeSuiteId = '';
          currentPage = 1;
          syncUrl();
          render();
        }, 120);
      });
    }

    branchSelect?.addEventListener('change', () => { activeBranch = branchSelect.value; activeCat = 'all'; activeSuiteId = ''; currentPage = 1; syncUrl(); render(); });
    catSelect?.addEventListener('change', () => { activeCat = catSelect.value; activeSuiteId = ''; currentPage = 1; syncUrl(); render(); });
    typeSelect?.addEventListener('change', () => { activeType = typeSelect.value; activeSuiteId = ''; currentPage = 1; syncUrl(); render(); });
    clearBtn?.addEventListener('click', resetAllFilters);

    render();
  });
})(window);