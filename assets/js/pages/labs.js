/**
 * ZCOER Virtual Labs — Paginated Local-First Directory Controller (labs.html)
 * Loads compact labs-index.json via IndexedDB, paginates both suites (15/page) and flat rows (25/page),
 * and fetches suite JSON details lazily on expand.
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

    const { branches, branchMeta, discMeta, discOrder, items, groups, stats } = unified;
    if (ZCOER.applyCanonicalStats) ZCOER.applyCanonicalStats(document, stats);

    const branchShort = (b) => (branchMeta[b] ? branchMeta[b].short : String(b || '').toUpperCase());

    const params = new URLSearchParams(global.location.search);
    const srcParam = params.get('source') || '';
    let activeTab = srcParam === 'bookmarks' ? 'bookmarks' : (srcParam === 'completed' ? 'completed' : (srcParam === 'recent' ? 'recent' : 'all'));
    let activeType = params.get('type') || (srcParam === 'native' ? 'interactive' : (srcParam === 'local-repo' ? 'institute' : 'all'));
    let activeBranch = params.get('branch') || params.get('dept') || 'all';
    let activeDisc = params.get('disc') || 'all';
    let activeCat = params.get('cat') || 'all';
    let activeInst = params.get('inst') || 'all';
    let layout = params.get('layout') === 'table' ? 'table' : 'cards';
    let searchTerm = params.get('q') || '';
    const SUITE_PAGE_SIZE = 15;
    let tablePageSize = 25;
    let currentPage = 1;

    const deptPills = document.getElementById('deptPills');
    const branchSelect = document.getElementById('branchFilterSelect');
    const catSelect = document.getElementById('catFilterSelect');
    const typeSelect = document.getElementById('typeFilterSelect');
    const instSelect = document.getElementById('instFilterSelect');
    const searchInput = document.getElementById('labsSearchInput');
    const countBadge = document.getElementById('labsCountBadge');
    const heading = document.getElementById('labsHeading');
    const descEl = document.getElementById('labsDesc');
    const crumbEl = document.getElementById('labsBreadcrumb');
    const layoutWrap = document.getElementById('layoutSwitchWrap');
    const clearBtn = document.getElementById('labsClearBtn');
    const progressFill = document.getElementById('labsProgressFill');
    const progressLabel = document.getElementById('labsProgressLabel');

    if (branchSelect) {
      branchSelect.innerHTML = '<option value="all">All 11 Branches</option>' +
        branches.map((b) => `<option value="${esc(b.id)}">${esc(b.short)} (${esc(b.name)})</option>`).join('');
      branchSelect.value = activeBranch;
    }
    if (searchInput && searchTerm) searchInput.value = searchTerm;
    if (typeSelect) typeSelect.value = activeType;
    if (instSelect) instSelect.value = activeInst;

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
        setOrDel('inst', activeInst, 'all');
        setOrDel('layout', layout, 'cards');
        if (searchTerm.trim()) u.searchParams.set('q', searchTerm.trim());
        else u.searchParams.delete('q');
        global.history.replaceState({}, '', u.toString());
      } catch {}
    }

    function updateHeaderMeta(crumbTitle, descText) {
      if (crumbEl) {
        crumbEl.innerHTML = `<a href="index.html">Home</a><span class="breadcrumb-sep">/</span><a href="labs.html">All Labs</a><span class="breadcrumb-sep">/</span><span class="breadcrumb-current">${esc(crumbTitle)}</span>`;
      }
      if (descEl && descText) descEl.textContent = descText;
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
        if (t === 'all') btn.textContent = `All Labs (${stats.totalLabs.toLocaleString()})`;
        else if (t === 'completed') btn.textContent = `Completed (${doneCount})`;
        else if (t === 'bookmarks') btn.textContent = `Bookmarked (${bmCount})`;
        else if (t === 'recent') btn.textContent = `Recent (${recentCount})`;
      });
      if (progressFill && progressLabel) {
        const pct = stats.totalLabs ? Math.min(100, Math.round((doneCount / stats.totalLabs) * 1000) / 10) : 0;
        progressFill.style.width = `${pct}%`;
        progressLabel.textContent = `${doneCount.toLocaleString()} / ${stats.totalLabs.toLocaleString()} (${pct}%)`;
      }
      if (clearBtn) {
        const dirty = activeTab === 'all' && (activeBranch !== 'all' || activeDisc !== 'all' || activeCat !== 'all' || activeType !== 'all' || activeInst !== 'all' || Boolean(searchTerm.trim()));
        clearBtn.style.display = dirty ? 'inline-flex' : 'none';
      }
    }

    function matchesFilters(item, opts) {
      const skipDisc = opts && opts.skipDisc;
      const skipCat = opts && opts.skipCat;
      const instQ = activeInst === 'all' ? '' : activeInst.toLowerCase();

      if (activeBranch !== 'all' && !item.branches.includes(activeBranch)) return false;
      if (activeType !== 'all' && item.kind !== activeType) return false;
      if (instQ && !(item.pic || '').toLowerCase().includes(instQ)) return false;
      if (!skipDisc && activeDisc !== 'all' && item.discId !== activeDisc) return false;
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

    function renderBranchChips(list, limit) {
      if (!Array.isArray(list) || !list.length) return '';
      const max = limit || 4;
      const shown = list.slice(0, max);
      const extra = list.length - shown.length;
      return shown.map((b) => `<span style="font-size:10.5px; font-weight:600; padding:1px 6px; border-radius:4px; border:1px solid var(--border); background:var(--bg-subtle); color:var(--ink-2); white-space:nowrap;">${esc(branchShort(b))}</span>`).join('') +
        (extra > 0 ? `<span style="font-size:10.5px; font-weight:600; padding:1px 5px; color:var(--muted);">+${extra}</span>` : '');
    }

    function kindBadge(item) {
      if (item.kind === 'interactive') return '<span class="badge badge-success" style="font-size:10.5px; padding:1px 6px;">Interactive Engine</span>';
      if (item.kind === 'institute' || item.localRepo) return '<span class="badge badge-accent" style="font-size:10.5px; padding:1px 6px;">Institute Sim</span>';
      return '<span class="badge" style="font-size:10.5px; padding:1px 6px;">Consortium Guide</span>';
    }

    function populateCatSelect() {
      if (!catSelect) return;
      const counts = {};
      for (const it of items) {
        if (!matchesFilters(it, { skipCat: true })) continue;
        counts[it.category] = (counts[it.category] || 0) + 1;
      }
      const cats = Object.keys(counts).sort();
      if (activeCat !== 'all' && !counts[activeCat]) activeCat = 'all';
      catSelect.innerHTML = `<option value="all">All Categories (${cats.length})</option>` +
        cats.map((c) => `<option value="${esc(c)}" ${activeCat === c ? 'selected' : ''}>${esc(c)} (${counts[c]})</option>`).join('');
    }

    function renderDiscPills() {
      if (!deptPills) return;
      const counts = { all: 0 };
      for (const it of items) {
        if (!matchesFilters(it, { skipDisc: true })) continue;
        counts.all++;
        counts[it.discId] = (counts[it.discId] || 0) + 1;
      }
      const html = [`<button type="button" class="filter-pill ${activeDisc === 'all' ? 'active' : ''}" data-disc="all">All Disciplines (${counts.all.toLocaleString()})</button>`];
      discOrder.forEach((id) => {
        const c = counts[id] || 0;
        if (!c) return;
        const d = discMeta[id];
        html.push(`<button type="button" class="filter-pill ${activeDisc === id ? 'active' : ''}" data-disc="${esc(id)}">${esc(d.short)} (${c})</button>`);
      });
      deptPills.innerHTML = html.join('');
      deptPills.querySelectorAll('[data-disc]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeDisc = btn.getAttribute('data-disc');
          activeCat = 'all';
          currentPage = 1;
          syncUrl();
          render();
        });
      });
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

    function buildLabRowHtml(item, idxPrefix) {
      const done = isItemDone(item);
      const pinned = ZCOER.storage ? ZCOER.storage.isBookmarked(item.id) : false;
      const simHref = `${item.href}${item.href.includes('?') ? '&' : '?'}unit=simulation`;
      return `
        <div class="exp-row">
          <div style="min-width:0; flex:1;">
            <div style="font-size:13.5px; font-weight:600; color:var(--ink); display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
              <span>${idxPrefix ? `<span class="mono" style="color:var(--muted); margin-right:6px;">${esc(idxPrefix)}</span>` : ''}${esc(item.name)}</span>
              ${kindBadge(item)}
              ${done ? `<span class="badge badge-success" style="font-size:10.5px; padding:1px 6px;">${ZCOER.icon('check', 10)} Completed</span>` : ''}
            </div>
            <div style="font-size:12px; color:var(--muted); margin-top:3px; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <span>${esc(item.groupName)} &middot; <strong style="color:var(--ink-2);">${esc(item.pic)}</strong></span>
              ${renderBranchChips(item.branches, 4)}
            </div>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap; flex-shrink:0; align-items:center;">
            <button type="button" class="icon-btn pin-exp-btn" style="width:32px; height:32px; color:${pinned ? 'var(--primary)' : 'var(--muted)'};"
              data-pin-id="${esc(item.id)}" data-pin-title="${esc(item.name)}" data-pin-sub="${esc(item.groupName + ' · ' + item.pic)}" data-pin-href="${esc(item.href)}" title="Bookmark lab" aria-label="Bookmark lab">
              ${ZCOER.icon(pinned ? 'bookmarkFilled' : 'bookmark', 14)}
            </button>
            <a href="${esc(simHref)}" class="btn btn-secondary btn-sm">Workbench</a>
            <a href="${esc(item.href)}" class="btn btn-primary btn-sm">Open ${ZCOER.icon('arrowRight', 13)}</a>
          </div>
        </div>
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

    function updateHeadingAndCrumb() {
      const branchObj = activeBranch !== 'all' ? branchMeta[activeBranch] : null;
      const discObj = activeDisc !== 'all' ? discMeta[activeDisc] : null;
      if (branchObj && discObj) {
        heading.textContent = `${branchObj.name} — ${discObj.short} Labs`;
        updateHeaderMeta(`${branchObj.short} / ${discObj.name}`, branchObj.desc);
      } else if (branchObj) {
        heading.textContent = `${branchObj.name} — Labs`;
        updateHeaderMeta(branchObj.name, branchObj.desc);
      } else if (discObj) {
        heading.textContent = `${discObj.name} — Labs`;
        updateHeaderMeta(discObj.name, 'Unified labs organized by discipline, suite, and branch.');
      } else if (activeCat !== 'all') {
        heading.textContent = `${activeCat} — Labs`;
        updateHeaderMeta(activeCat, `Labs categorized under ${activeCat}.`);
      } else {
        heading.textContent = `All ${stats.totalLabs.toLocaleString()} Virtual Labs`;
        updateHeaderMeta('All Branches & Categories', `Unified across ${stats.branchCount} branches and ${stats.categoryCount} categories.`);
      }
    }

    function renderSimpleList(title, subtitle, emptyText, listItems) {
      heading.textContent = title;
      updateHeaderMeta(title, subtitle);
      countBadge.textContent = `${listItems.length} shown`;
      if (!listItems.length) {
        outputHost.innerHTML = `<div class="card" style="padding:28px; text-align:center; color:var(--muted);">${emptyText}</div>`;
        return;
      }
      outputHost.innerHTML = `<div class="card" style="padding:12px; display:flex; flex-direction:column; gap:6px;">${listItems.join('')}</div>`;
      wirePinButtons(outputHost);
    }

    function renderTable(matched) {
      updateHeadingAndCrumb();
      countBadge.textContent = `${matched.length.toLocaleString()} labs`;
      if (!matched.length) {
        outputHost.innerHTML = `<div class="card" style="padding:28px; text-align:center; color:var(--muted);">
          <p style="margin-bottom:12px;">No labs match your active filters.</p>
          <button id="resetLabsBtn" type="button" class="btn btn-secondary btn-sm">Reset Filters</button>
        </div>`;
        document.getElementById('resetLabsBtn')?.addEventListener('click', resetAllFilters);
        return;
      }

      const totalPages = Math.max(1, Math.ceil(matched.length / tablePageSize));
      if (currentPage > totalPages) currentPage = totalPages;
      const startIdx = (currentPage - 1) * tablePageSize;
      const slice = matched.slice(startIdx, startIdx + tablePageSize);

      outputHost.innerHTML = `
        <div class="card" style="padding:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin-bottom:12px;">
            <div style="font-size:13px; color:var(--muted);">
              Showing <strong class="tnum">${startIdx + 1}&ndash;${Math.min(startIdx + slice.length, matched.length)}</strong> of <strong class="tnum">${matched.length.toLocaleString()}</strong> labs
            </div>
            <label style="display:inline-flex; align-items:center; gap:8px; font-size:12.5px; color:var(--muted);">
              <span>Rows</span>
              <select id="dtPageSizeSelect" class="select" style="width:auto; height:30px; font-size:12.5px; padding:2px 8px;">
                ${[10, 25, 50, 100].map((n) => `<option value="${n}" ${n === tablePageSize ? 'selected' : ''}>${n}</option>`).join('')}
              </select>
            </label>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Lab Name</th>
                  <th>Suite &amp; Category</th>
                  <th>Branches</th>
                  <th>Institute</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                ${slice.map((it, idx) => `
                  <tr>
                    <td class="mono tnum">${startIdx + idx + 1}</td>
                    <td>
                      <div style="font-weight:600; color:var(--ink);">${esc(it.name)}</div>
                      <div style="margin-top:4px;">${kindBadge(it)}</div>
                    </td>
                    <td>
                      <div style="font-size:12.5px; font-weight:600;">${esc(it.groupName)}</div>
                      <div style="font-size:11.5px; color:var(--muted);">${esc(it.category)}</div>
                    </td>
                    <td><div style="display:flex; gap:4px; flex-wrap:wrap;">${renderBranchChips(it.branches, 3)}</div></td>
                    <td>${esc(it.pic)}</td>
                    <td><a href="${esc(it.href)}" class="btn btn-primary btn-sm">Open</a></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin-top:12px;">
            <span class="tnum" style="font-size:12.5px; color:var(--muted);">Page ${currentPage} of ${totalPages}</span>
            <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
              ${buildPageButtons(currentPage, totalPages)}
            </div>
          </div>
        </div>
      `;

      outputHost.querySelector('#dtPageSizeSelect')?.addEventListener('change', (e) => {
        tablePageSize = Number(e.target.value) || 25;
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

    function renderGroupedSuites(matched) {
      updateHeadingAndCrumb();
      countBadge.textContent = `${matched.length.toLocaleString()} labs`;
      if (!matched.length) {
        outputHost.innerHTML = `<div class="card" style="padding:28px; text-align:center; color:var(--muted);">
          <p style="margin-bottom:12px;">No labs match your active filters.</p>
          <button id="resetLabsBtn" type="button" class="btn btn-secondary btn-sm">Reset Filters</button>
        </div>`;
        document.getElementById('resetLabsBtn')?.addEventListener('click', resetAllFilters);
        return;
      }

      // Separate standalone direct interactive/institute labs from consortium suites
      const directLabs = matched.filter((it) => it.kind !== 'consortium');
      const matchedSet = new Set(matched);
      const suiteBlocks = [];
      groups.forEach((grp) => {
        const sub = grp.labs.filter((ex) => matchedSet.has(ex));
        if (sub.length) suiteBlocks.push({ grp, matchingLabs: sub });
      });

      const totalPages = Math.max(1, Math.ceil(suiteBlocks.length / SUITE_PAGE_SIZE));
      if (currentPage > totalPages) currentPage = totalPages;
      const startIdx = (currentPage - 1) * SUITE_PAGE_SIZE;
      const visibleSuites = suiteBlocks.slice(startIdx, startIdx + SUITE_PAGE_SIZE);

      const directHtml = (currentPage === 1 && directLabs.length) ? `
        <section style="margin-bottom:20px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <span class="badge badge-success">Built-In Interactive Engines &amp; Institute Simulators (${directLabs.length})</span>
          </div>
          <div class="card" style="padding:10px; display:flex; flex-direction:column; gap:6px;">
            ${directLabs.map((it) => buildLabRowHtml(it, '')).join('')}
          </div>
        </section>
      ` : '';

      const suiteMap = new Map(visibleSuites.map(({ grp, matchingLabs }) => [grp.id, { grp, matchingLabs }]));
      const suitesHtml = visibleSuites.length ? `
        <div style="display:flex; flex-direction:column; gap:10px;">
          ${visibleSuites.map(({ grp, matchingLabs }) => `
            <details class="suite-card" data-suite-id="${esc(grp.id)}">
              <summary class="suite-summary">
                <div style="min-width:0; flex:1;">
                  <div style="font-size:14.5px; font-weight:700; color:var(--ink);">${esc(grp.name)}</div>
                  <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; font-size:12px; color:var(--muted); margin-top:4px;">
                    <span><strong>${esc(grp.pic)}</strong> &middot; ${esc(grp.category)} &middot; ${matchingLabs.length} modules</span>
                    ${renderBranchChips(grp.branches, 4)}
                  </div>
                </div>
                <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
                  <span class="badge badge-primary tnum">${matchingLabs.length} Labs</span>
                  <span class="badge">${esc(grp.discShort)}</span>
                </div>
              </summary>
              <div class="suite-body" data-suite-body="${esc(grp.id)}"></div>
            </details>
          `).join('')}
        </div>
      ` : '';

      const pagerHtml = suiteBlocks.length > SUITE_PAGE_SIZE ? `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin-top:16px;">
          <span class="tnum" style="font-size:12.5px; color:var(--muted);">Suites ${startIdx + 1}&ndash;${Math.min(startIdx + visibleSuites.length, suiteBlocks.length)} of ${suiteBlocks.length} (Page ${currentPage}/${totalPages})</span>
          <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">${buildPageButtons(currentPage, totalPages)}</div>
        </div>
      ` : '';

      outputHost.innerHTML = directHtml + suitesHtml + pagerHtml;
      wirePinButtons(outputHost);

      outputHost.querySelectorAll('details.suite-card').forEach((det) => {
        det.addEventListener('toggle', async () => {
          if (!det.open) return;
          const sid = det.getAttribute('data-suite-id');
          const bodyEl = det.querySelector(`[data-suite-body="${sid}"]`);
          if (!bodyEl || bodyEl.dataset.loaded === '1') return;
          bodyEl.dataset.loaded = '1';
          const rec = suiteMap.get(sid);
          if (!rec) return;

          const { grp, matchingLabs } = rec;
          const details = ZCOER.fetchSuiteDetails ? await ZCOER.fetchSuiteDetails(grp.id) : null;
          const intro = details && details.intro
            ? `<div style="padding:10px 12px; margin-bottom:10px; border-radius:var(--r-sm); background:var(--surface); border:1px solid var(--border); font-size:12.5px; color:var(--ink-2);">${esc(details.intro)}</div>`
            : '';

          bodyEl.innerHTML = `
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:10px; flex-wrap:wrap;">
              <span style="font-size:12.5px; color:var(--muted);">Coordinator: <strong style="color:var(--ink);">${esc(grp.pic)}</strong> &middot; Discipline: <strong style="color:var(--ink);">${esc(grp.discName)}</strong></span>
              ${grp.labUrl ? `<a href="${esc(grp.labUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">Official Portal ${ZCOER.icon('externalLink', 13)}</a>` : ''}
            </div>
            ${intro}
            <div style="display:flex; flex-direction:column; gap:6px;">
              ${matchingLabs.map((it, idx) => buildLabRowHtml(it, `${idx + 1}.`)).join('')}
            </div>
          `;
          wirePinButtons(bodyEl);
        });
      });

      outputHost.querySelectorAll('[data-page]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = Number(btn.getAttribute('data-page'));
          if (p >= 1 && p <= totalPages) {
            currentPage = p;
            renderGroupedSuites(matched);
            global.scrollTo({ top: 0, behavior: 'smooth' });
          }
        });
      });
    }

    function render() {
      updateTabLabels();
      const showControls = activeTab === 'all';
      [branchSelect, catSelect, typeSelect, instSelect, layoutWrap, deptPills].forEach((el) => {
        if (el) el.style.display = showControls ? '' : 'none';
      });
      document.querySelectorAll('[data-layout]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-layout') === layout);
      });

      if (activeTab === 'completed') {
        const done = items.filter((it) => isItemDone(it));
        return renderSimpleList('Completed Labs', 'Practicals marked completed on this device.', 'No labs marked completed yet. Open any workbench and click Mark Completed.', done.map((it) => buildLabRowHtml(it, '')));
      }
      if (activeTab === 'bookmarks') {
        const bms = ZCOER.storage ? ZCOER.storage.getBookmarks() : [];
        return renderSimpleList('Bookmarked Labs', 'Saved quick-launch labs on this device.', 'No bookmarked labs yet. Click the bookmark icon on any lab card.', bms.map((b) => `
          <div class="exp-row">
            <div>
              <div style="font-size:13.5px; font-weight:600; color:var(--ink);">${esc(b.title)}</div>
              <div style="font-size:12px; color:var(--muted);">${esc(b.subtitle || '')}</div>
            </div>
            <a href="${esc(b.href || 'lab.html')}" class="btn btn-primary btn-sm">Open ${ZCOER.icon('arrowRight', 13)}</a>
          </div>
        `));
      }
      if (activeTab === 'recent') {
        const rec = ZCOER.storage ? ZCOER.storage.getRecent() : [];
        return renderSimpleList('Recently Opened Labs', 'Last 25 practicals opened on this device.', 'No recent labs opened yet.', rec.map((r) => `
          <div class="exp-row">
            <div>
              <div style="font-size:13.5px; font-weight:600; color:var(--ink);">${esc(r.title)}</div>
              <div style="font-size:12px; color:var(--muted);">${esc(r.subtitle || '')}</div>
            </div>
            <a href="${esc(r.href || 'lab.html')}" class="btn btn-primary btn-sm">Resume ${ZCOER.icon('arrowRight', 13)}</a>
          </div>
        `));
      }

      populateCatSelect();
      renderDiscPills();
      const matched = items.filter((it) => matchesFilters(it));
      if (layout === 'table') renderTable(matched);
      else renderGroupedSuites(matched);
    }

    function resetAllFilters() {
      activeTab = 'all';
      activeBranch = 'all';
      activeDisc = 'all';
      activeCat = 'all';
      activeType = 'all';
      activeInst = 'all';
      searchTerm = '';
      currentPage = 1;
      if (branchSelect) branchSelect.value = 'all';
      if (catSelect) catSelect.value = 'all';
      if (typeSelect) typeSelect.value = 'all';
      if (instSelect) instSelect.value = 'all';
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
          currentPage = 1;
          syncUrl();
          render();
        }, 120);
      });
    }

    branchSelect?.addEventListener('change', () => { activeBranch = branchSelect.value; currentPage = 1; syncUrl(); render(); });
    catSelect?.addEventListener('change', () => { activeCat = catSelect.value; currentPage = 1; syncUrl(); render(); });
    typeSelect?.addEventListener('change', () => { activeType = typeSelect.value; currentPage = 1; syncUrl(); render(); });
    instSelect?.addEventListener('change', () => { activeInst = instSelect.value; currentPage = 1; syncUrl(); render(); });
    clearBtn?.addEventListener('click', resetAllFilters);

    render();
  });
})(window);
