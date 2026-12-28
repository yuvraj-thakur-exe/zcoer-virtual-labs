/**
 * ZCOER Virtual Labs — Unified All Labs Directory (labs.html)
 * Combines ZCOER Interactive Labs (16), Institute Simulators (17), and National Consortium Labs (2,436)
 * into ONE unified section organized by Branch, Discipline, and Subject Category.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  document.addEventListener('DOMContentLoaded', function () {
    ZCOER.shell.init('labs');
    const esc = ZCOER.escapeHtml;
    const unified = ZCOER.getUnifiedLabs();
    const { branchMeta, discMeta, discOrder, items, groups, stats } = unified;
    const branchShort = (b) => (branchMeta[b] ? branchMeta[b].short : String(b || '').toUpperCase());

    const params = new URLSearchParams(global.location.search);
    const srcParam = params.get('source') || '';
    let activeTab = srcParam === 'bookmarks' ? 'bookmarks' : (srcParam === 'completed' ? 'completed' : 'all');
    let activeType = params.get('type') || (srcParam === 'native' ? 'interactive' : (srcParam === 'local-repo' ? 'institute' : 'all'));
    let activeBranch = params.get('branch') || params.get('dept') || 'all';
    let activeDisc = params.get('disc') || 'all';
    let activeCat = params.get('cat') || 'all';
    let activeInst = 'all';
    let layout = params.get('layout') === 'table' ? 'table' : 'cards';
    let searchTerm = params.get('q') || '';
    let pageSize = 25;
    let currentPage = 1;

    const deptPills = document.getElementById('deptPills');
    const catQuickPills = document.getElementById('catQuickPills');
    const branchSelect = document.getElementById('branchFilterSelect');
    const catSelect = document.getElementById('catFilterSelect');
    const typeSelect = document.getElementById('typeFilterSelect');
    const instSelect = document.getElementById('instFilterSelect');
    const searchInput = document.getElementById('labsSearchInput');
    const countBadge = document.getElementById('labsCountBadge');
    const outputHost = document.getElementById('labsOutputHost');
    const heading = document.getElementById('labsHeading');
    const descEl = document.getElementById('labsDesc');
    const crumbEl = document.getElementById('labsBreadcrumb');
    const layoutWrap = document.getElementById('layoutSwitchWrap');
    const expandAllBtn = document.getElementById('labsExpandAllBtn');
    const collapseAllBtn = document.getElementById('labsCollapseAllBtn');
    const clearBtn = document.getElementById('labsClearBtn');
    const progressFill = document.getElementById('labsProgressFill');
    const progressLabel = document.getElementById('labsProgressLabel');

    if (searchTerm && searchInput) searchInput.value = searchTerm;
    if (branchSelect) branchSelect.value = activeBranch;
    if (typeSelect) typeSelect.value = activeType;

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
      if (!ZCOER.storage) return 0;
      let done = 0;
      for (const it of items) if (isItemDone(it)) done++;
      return done;
    }

    function updateTabLabels() {
      const bmCount = ZCOER.storage ? ZCOER.storage.getBookmarks().length : 0;
      const doneCount = countCompleted();
      document.querySelectorAll('[data-tab]').forEach((btn) => {
        const t = btn.getAttribute('data-tab');
        btn.classList.toggle('active', t === activeTab);
        if (t === 'all') btn.textContent = `All Labs (${stats.totalLabs.toLocaleString()})`;
        else if (t === 'completed') btn.textContent = `Completed (${doneCount})`;
        else if (t === 'bookmarks') btn.textContent = `Bookmarked (${bmCount})`;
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

    function syncLayoutButtons() {
      document.querySelectorAll('[data-layout]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-layout') === layout);
      });
    }

    function matchesFilters(item, opts) {
      const skipDisc = opts && opts.skipDisc;
      const skipCat = opts && opts.skipCat;
      const skipQ = opts && opts.skipQ;
      const instQ = activeInst === 'all' ? '' : activeInst.toLowerCase();

      if (activeBranch !== 'all' && !item.branches.includes(activeBranch)) return false;
      if (activeType !== 'all' && item.kind !== activeType) return false;
      if (instQ && !(item.pic || '').toLowerCase().includes(instQ)) return false;
      if (!skipDisc && activeDisc !== 'all' && item.discId !== activeDisc) return false;
      if (!skipCat && activeCat !== 'all' && item.category !== activeCat) return false;

      if (!skipQ && searchTerm.trim()) {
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

    function renderBranchChips(branches, limit) {
      if (!Array.isArray(branches) || !branches.length) return '';
      const max = limit || 4;
      const shown = branches.slice(0, max);
      const extra = branches.length - shown.length;
      return shown.map((b) => `<span style="font-size:10.5px; font-weight:600; padding:1px 6px; border-radius:4px; border:1px solid var(--border); background:var(--bg-subtle); color:var(--ink-2); white-space:nowrap;">${esc(branchShort(b))}</span>`).join('') +
        (extra > 0 ? `<span style="font-size:10.5px; font-weight:600; padding:1px 5px; border-radius:4px; color:var(--muted); white-space:nowrap;" title="${esc(branches.slice(max).map(branchShort).join(', '))}">+${extra}</span>` : '');
    }

    function kindBadge(item) {
      if (item.kind === 'interactive') return '<span class="badge badge-success" style="font-size:10.5px; padding:1px 6px;">Interactive Lab</span>';
      if (item.kind === 'institute') return '<span class="badge badge-accent" style="font-size:10.5px; padding:1px 6px;">Institute Sim</span>';
      return item.localRepo ? '<span class="badge badge-accent" style="font-size:10.5px; padding:1px 6px;">Institute Sim</span>' : '';
    }

    function populateCategorySelect() {
      if (!catSelect) return;
      const counts = new Map();
      for (const it of items) {
        if (!matchesFilters(it, { skipCat: true, skipQ: true })) continue;
        counts.set(it.category, (counts.get(it.category) || 0) + 1);
      }
      if (activeCat !== 'all' && !counts.has(activeCat)) activeCat = 'all';
      const sorted = Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
      const total = sorted.reduce((s, [, c]) => s + c, 0);
      catSelect.innerHTML = `<option value="all">All Categories (${total.toLocaleString()})</option>` +
        sorted.map(([cat, cnt]) => `<option value="${esc(cat)}">${esc(cat)} (${cnt})</option>`).join('');
      catSelect.value = activeCat;

      if (catQuickPills) {
        if (activeTab === 'all' && (activeBranch !== 'all' || activeDisc !== 'all') && sorted.length > 1 && sorted.length <= 14) {
          catQuickPills.style.display = 'flex';
          catQuickPills.innerHTML = `<button type="button" class="filter-pill ${activeCat === 'all' ? 'active' : ''}" data-qcat="all">All Categories</button>` +
            sorted.map(([cat, cnt]) => `<button type="button" class="filter-pill ${activeCat === cat ? 'active' : ''}" data-qcat="${esc(cat)}">${esc(cat)} (${cnt})</button>`).join('');
          catQuickPills.querySelectorAll('[data-qcat]').forEach((b) => {
            b.addEventListener('click', () => {
              activeCat = b.getAttribute('data-qcat');
              catSelect.value = activeCat;
              currentPage = 1;
              renderFilterPills();
              populateCategorySelect();
              render();
            });
          });
        } else {
          catQuickPills.style.display = 'none';
          catQuickPills.innerHTML = '';
        }
      }
    }

    function renderFilterPills() {
      if (activeTab !== 'all') { deptPills.innerHTML = ''; return; }
      const counts = new Map();
      for (const it of items) {
        if (!matchesFilters(it, { skipDisc: true, skipCat: true, skipQ: true })) continue;
        counts.set(it.discId, (counts.get(it.discId) || 0) + 1);
      }
      const discSlices = discOrder
        .filter((id) => counts.get(id) > 0)
        .map((id) => ({ id, short: discMeta[id].short, count: counts.get(id) }));

      if (activeDisc !== 'all' && !discSlices.some((d) => d.id === activeDisc)) activeDisc = 'all';
      const total = discSlices.reduce((s, d) => s + d.count, 0);
      const pills = [{ id: 'all', label: `All (${total.toLocaleString()})` }].concat(
        discSlices.map((d) => ({ id: d.id, label: `${d.short} (${d.count})` }))
      );
      deptPills.innerHTML = pills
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
    }

    function resetAllFilters() {
      activeTab = 'all';
      activeType = 'all';
      activeBranch = 'all';
      activeDisc = 'all';
      activeCat = 'all';
      activeInst = 'all';
      searchTerm = '';
      currentPage = 1;
      if (searchInput) searchInput.value = '';
      if (branchSelect) branchSelect.value = 'all';
      if (typeSelect) typeSelect.value = 'all';
      if (instSelect) instSelect.value = 'all';
      updateTabLabels();
      populateCategorySelect();
      renderFilterPills();
      render();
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

    function buildLabRowHtml(item, idxPrefix) {
      const pinned = ZCOER.storage && ZCOER.storage.isBookmarked(item.id);
      const normUrl = String(item.officialUrl || '').trim().replace(/\/+$/, '').toLowerCase();
      const hasSummary = Boolean(normUrl && ZCOER.vlabExpDetails && ZCOER.vlabExpDetails[normUrl]);
      const badgeHtml = kindBadge(item);
      const done = isItemDone(item);
      const simHref = item.href.replace(/^aim\.html/, 'simulation.html');
      return `
        <div class="exp-row">
          <div style="min-width:0; flex:1;">
            <div style="font-size:13.5px; font-weight:600; color:var(--ink); display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
              <span>${idxPrefix ? `<span class="mono" style="color:var(--muted); margin-right:6px;">${esc(idxPrefix)}</span>` : ''}${esc(item.name)}</span>
              ${badgeHtml}
              ${done ? `<span class="badge badge-success" style="font-size:10.5px; padding:1px 6px;">${ZCOER.icon('check', 10)} Completed</span>` : ''}
            </div>
            <div style="font-size:12px; color:var(--muted); margin-top:3px; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <span>${esc(item.groupName)} &middot; <strong style="color:var(--ink-2);">${esc(item.pic)}</strong></span>
              ${hasSummary ? '<span style="color:var(--success); font-weight:600;">Full Aim &amp; Theory</span>' : ''}
              ${item.kind !== 'consortium' ? renderBranchChips(item.branches, 5) : ''}
            </div>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap; flex-shrink:0; align-items:center;">
            <button type="button" class="icon-btn pin-exp-btn" style="width:32px; height:32px; color:${pinned ? 'var(--primary)' : 'var(--muted)'};"
              data-pin-id="${esc(item.id)}" data-pin-title="${esc(item.name)}" data-pin-sub="${esc(item.groupName + ' · ' + item.pic)}" data-pin-href="${esc(item.href)}" title="Bookmark lab" aria-label="Bookmark lab">
              ${ZCOER.icon(pinned ? 'bookmarkFilled' : 'bookmark', 14)}
            </button>
            <a href="${esc(simHref)}" class="btn btn-secondary btn-sm" title="Jump directly to interactive simulation">Sim</a>
            <a href="${esc(item.href)}" class="btn btn-primary btn-sm">Launch Lab ${ZCOER.icon('arrowRight', 13)}</a>
            ${item.officialUrl ? `<a href="${esc(item.officialUrl)}" target="_blank" rel="noopener" class="btn btn-ghost btn-sm" title="Official Lab Reference" aria-label="Official Lab Reference">${ZCOER.icon('externalLink', 13)}</a>` : ''}
          </div>
        </div>
      `;
    }

    function buildGroupBodyHtml(grp, matchingLabs) {
      const details = (ZCOER.vlabLabDetails || {})[grp.id];
      const introBox = details && details.intro
        ? `<div style="padding:10px 12px; margin-bottom:10px; border-radius:var(--r-sm); background:var(--surface); border:1px solid var(--border); font-size:12.5px; color:var(--ink-2); line-height:1.55;"><strong style="color:var(--ink);">Overview:</strong> ${esc(details.intro)}</div>`
        : '';
      return `
        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:10px; padding-bottom:10px; border-bottom:1px solid var(--border); flex-wrap:wrap;">
          <div style="display:flex; flex-direction:column; gap:5px; min-width:0;">
            <span style="font-size:12.5px; color:var(--muted);">Coordinator: <strong style="color:var(--ink);">${esc(grp.pic)}</strong> &middot; Category: <strong style="color:var(--ink);">${esc(grp.category)}</strong></span>
            <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">${renderBranchChips(grp.branches, 8)}</div>
          </div>
          <div style="display:flex; gap:8px;">
            <a href="aim.html?exp=${encodeURIComponent(grp.defaultSim)}&refLab=${encodeURIComponent(grp.name)}&refLabId=${encodeURIComponent(grp.id)}&refPic=${encodeURIComponent(grp.pic)}&refDisc=${encodeURIComponent(grp.discName)}&refUrl=${encodeURIComponent(grp.labUrl)}" class="btn btn-primary btn-sm">Launch Lab Workbench</a>
            ${grp.labUrl ? `<a href="${esc(grp.labUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">Nodal Site ${ZCOER.icon('externalLink', 13)}</a>` : ''}
          </div>
        </div>
        ${introBox}
        <div style="display:flex; flex-direction:column; gap:4px;">
          ${matchingLabs.map((it, idx) => buildLabRowHtml(it, `${idx + 1}.`)).join('')}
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

    const groupRegistry = new Map();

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
        updateHeaderMeta(discObj.name, discObj.desc || 'Unified labs organized by branch and subject category.');
      } else if (activeCat !== 'all') {
        heading.textContent = `${activeCat} — Labs`;
        updateHeaderMeta(activeCat, `All labs grouped under ${activeCat}.`);
      } else {
        heading.textContent = `All ${stats.totalLabs.toLocaleString()} Virtual Labs`;
        updateHeaderMeta('All Branches & Categories', `All interactive labs, institute simulators, and consortium labs combined in one section across ${stats.branchCount} branches and ${stats.categoryCount} categories.`);
      }
    }

    function renderCompleted() {
      const doneItems = items.filter((it) => isItemDone(it));
      heading.textContent = 'Completed Labs';
      updateHeaderMeta('Completed', 'Labs marked completed on this device.');
      countBadge.textContent = `${doneItems.length} completed`;
      if (!doneItems.length) {
        outputHost.innerHTML = '<div class="card" style="padding:28px; text-align:center; color:var(--muted);">No labs marked completed yet. Open any lab workbench and click <strong>Mark Completed</strong> to track your progress here.</div>';
        return;
      }
      outputHost.innerHTML = `<div class="card" style="padding:10px 14px; display:flex; flex-direction:column; gap:6px;">${doneItems.map((it) => buildLabRowHtml(it, '')).join('')}</div>`;
      wirePinButtons(outputHost);
    }

    function renderBookmarks() {
      const bms = ZCOER.storage ? ZCOER.storage.getBookmarks() : [];
      heading.textContent = 'Bookmarked Labs';
      updateHeaderMeta('Bookmarked', 'Labs pinned on this device for quick launch.');
      countBadge.textContent = `${bms.length} bookmarked`;
      if (!bms.length) {
        outputHost.innerHTML = '<div class="card" style="padding:28px; text-align:center; color:var(--muted);">No bookmarked labs yet. Click any bookmark icon inside the Labs directory to pin labs here.</div>';
        return;
      }
      outputHost.innerHTML = `<div class="grid-3">${bms.map((b) => `
        <article class="card card-hover" style="padding:18px; display:flex; flex-direction:column; justify-content:space-between; gap:12px;">
          <div>
            <span class="badge badge-primary">${ZCOER.icon('bookmarkFilled', 12)} Pinned Lab</span>
            <h3 style="font-size:15px; font-weight:700; margin:10px 0 4px;">${esc(b.title)}</h3>
            <p style="font-size:12.5px; color:var(--muted);">${esc(b.subtitle || '')}</p>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; padding-top:10px; border-top:1px solid var(--border);">
            <button type="button" class="btn btn-ghost btn-sm rm-bm-btn" data-bm-id="${esc(b.id)}">Remove</button>
            <a href="${esc(b.href || 'aim.html')}" class="btn btn-primary btn-sm">Launch Lab ${ZCOER.icon('arrowRight', 13)}</a>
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

    function renderUnifiedTable() {
      const rankKind = (k) => (k === 'interactive' ? 0 : (k === 'institute' ? 1 : 2));
      const matched = items.filter((it) => matchesFilters(it));
      matched.sort((a, b) => {
        const da = discOrder.indexOf(a.discId);
        const db = discOrder.indexOf(b.discId);
        if (da !== db) return da - db;
        const rk = rankKind(a.kind) - rankKind(b.kind);
        if (rk !== 0) return rk;
        const cc = a.category.localeCompare(b.category);
        if (cc !== 0) return cc;
        return a.name.localeCompare(b.name);
      });

      countBadge.textContent = `${matched.length.toLocaleString()} lab${matched.length === 1 ? '' : 's'}`;

      if (!matched.length) {
        outputHost.innerHTML = `<div class="card" style="padding:28px; text-align:center; color:var(--muted);">
          <p style="margin-bottom:12px;">No labs match the active branch, category, type, search, or institute filter.</p>
          <button id="resetLabsBtn" type="button" class="btn btn-secondary btn-sm">Reset Filters</button>
        </div>`;
        document.getElementById('resetLabsBtn')?.addEventListener('click', resetAllFilters);
        return;
      }

      const totalPages = Math.max(1, Math.ceil(matched.length / pageSize));
      if (currentPage > totalPages) currentPage = totalPages;
      const startIdx = (currentPage - 1) * pageSize;
      const slice = matched.slice(startIdx, startIdx + pageSize);

      outputHost.innerHTML = `
        <div class="card" style="overflow:hidden;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:12px 16px; border-bottom:1px solid var(--border); background:var(--bg-subtle); flex-wrap:wrap;">
            <div style="display:flex; align-items:center; gap:8px; font-size:13px; color:var(--ink-2);">
              <label for="labsPageSizeSelect" style="font-weight:600;">Show</label>
              <select id="labsPageSizeSelect" class="select tnum" style="width:auto; min-width:74px; padding:4px 8px;" aria-label="Show labs per page">
                ${[10, 25, 50, 100].map((n) => `<option value="${n}" ${pageSize === n ? 'selected' : ''}>${n}</option>`).join('')}
              </select>
              <span>labs</span>
            </div>
            <div class="tnum" style="font-size:12.5px; color:var(--muted); font-weight:500;">
              Showing <strong>${(startIdx + 1).toLocaleString()}</strong> to <strong>${(startIdx + slice.length).toLocaleString()}</strong> of <strong>${matched.length.toLocaleString()}</strong> labs
            </div>
          </div>

          <div class="table-wrap" style="border:none; border-radius:0;">
            <table class="data-table">
              <thead>
                <tr>
                  <th style="width:19%;">Discipline / Category</th>
                  <th style="width:24%;">Branch &amp; Lab Group</th>
                  <th style="width:31%;">Lab</th>
                  <th style="width:12%;">Coordinator</th>
                  <th style="width:14%;">Action</th>
                </tr>
              </thead>
              <tbody>
                ${slice.map((item) => {
                  const pinned = ZCOER.storage && ZCOER.storage.isBookmarked(item.id);
                  const bHtml = kindBadge(item);
                  return `
                    <tr>
                      <td>
                        <a href="labs.html?disc=${encodeURIComponent(item.discId)}" class="badge badge-primary" style="white-space:normal; text-align:left; line-height:1.3;">${esc(item.discName)}</a>
                        <div style="font-size:11.5px; color:var(--muted); margin-top:4px; line-height:1.3;">${esc(item.category)}</div>
                      </td>
                      <td>
                        <div style="font-weight:600; color:var(--ink);">${esc(item.groupName)}</div>
                        <div style="display:flex; align-items:center; gap:4px; flex-wrap:wrap; margin-top:5px;">
                          ${renderBranchChips(item.branches, 4)}
                          ${item.groupUrl ? `<a href="${esc(item.groupUrl)}" target="_blank" rel="noopener" style="font-size:11px; color:var(--muted); display:inline-flex; align-items:center; gap:2px; margin-left:3px;">Site ${ZCOER.icon('externalLink', 10)}</a>` : ''}
                        </div>
                      </td>
                      <td>
                        <a href="${esc(item.href)}" style="font-weight:600; color:var(--primary); display:inline-block; line-height:1.4;">${esc(item.name)}</a>
                        ${bHtml ? `<div style="margin-top:4px;">${bHtml}</div>` : ''}
                      </td>
                      <td><span class="badge" style="white-space:nowrap;">${esc(item.pic)}</span></td>
                      <td>
                        <div style="display:flex; align-items:center; gap:5px;">
                          <button type="button" class="icon-btn pin-exp-btn" style="width:30px; height:30px; color:${pinned ? 'var(--primary)' : 'var(--muted)'};"
                            data-pin-id="${esc(item.id)}" data-pin-title="${esc(item.name)}" data-pin-sub="${esc(item.groupName + ' · ' + item.pic)}" data-pin-href="${esc(item.href)}" title="Bookmark lab" aria-label="Bookmark lab">
                            ${ZCOER.icon(pinned ? 'bookmarkFilled' : 'bookmark', 13)}
                          </button>
                          <a href="${esc(item.href)}" class="btn btn-primary btn-sm">Launch</a>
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
      document.getElementById('labsPageSizeSelect')?.addEventListener('change', (e) => {
        pageSize = Number(e.target.value) || 25;
        currentPage = 1;
        renderUnifiedTable();
      });
      outputHost.querySelectorAll('[data-page]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = Number(btn.getAttribute('data-page'));
          if (p >= 1 && p <= totalPages && p !== currentPage) {
            currentPage = p;
            renderUnifiedTable();
            outputHost.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      });
    }

    function renderUnifiedGrouped() {
      groupRegistry.clear();
      const qActive = Boolean(searchTerm.trim());
      const byDisc = new Map();
      let totalMatchedLabs = 0;

      function ensureCat(discId, catName) {
        if (!byDisc.has(discId)) byDisc.set(discId, new Map());
        const cm = byDisc.get(discId);
        if (!cm.has(catName)) cm.set(catName, { labCount: 0, directLabs: [], suites: [] });
        return cm.get(catName);
      }

      // 1. Place Interactive & Institute Simulator Labs inside their exact Discipline + Category
      for (const it of items) {
        if (it.kind === 'consortium') continue;
        if (!matchesFilters(it)) continue;
        const bucket = ensureCat(it.discId, it.category);
        bucket.directLabs.push(it);
        bucket.labCount++;
        totalMatchedLabs++;
      }

      // 2. Place Consortium Lab Groups (and their individual labs) inside the exact same Discipline + Category
      for (const grp of groups) {
        const matchingLabs = grp.labs.filter((it) => matchesFilters(it));
        if (!matchingLabs.length) continue;
        const bucket = ensureCat(grp.discId, grp.category);
        bucket.suites.push({ grp, matchingLabs });
        bucket.labCount += matchingLabs.length;
        totalMatchedLabs += matchingLabs.length;
      }

      countBadge.textContent = `${totalMatchedLabs.toLocaleString()} lab${totalMatchedLabs === 1 ? '' : 's'}`;

      if (!totalMatchedLabs) {
        outputHost.innerHTML = `<div class="card" style="padding:28px; text-align:center; color:var(--muted);">
          <p style="margin-bottom:12px;">No labs match the active branch, category, type, search, or institute filter.</p>
          <button id="resetLabsBtn" type="button" class="btn btn-secondary btn-sm">Reset Filters</button>
        </div>`;
        document.getElementById('resetLabsBtn')?.addEventListener('click', resetAllFilters);
        return;
      }

      let openCount = 0;
      const sectionsHtml = discOrder
        .filter((discId) => byDisc.has(discId))
        .map((discId) => {
          const d = discMeta[discId];
          const catMap = byDisc.get(discId);
          const discLabTotal = Array.from(catMap.values()).reduce((s, b) => s + b.labCount, 0);

          const catBlocks = Array.from(catMap.entries())
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([catName, bucket]) => {
              const directHtml = bucket.directLabs.length
                ? `<div class="card" style="padding:8px 12px; display:flex; flex-direction:column; gap:6px; margin-bottom:${bucket.suites.length ? '8px' : '0'};">
                    ${bucket.directLabs.map((it) => buildLabRowHtml(it, '')).join('')}
                  </div>`
                : '';

              const suiteHtml = bucket.suites.map(({ grp, matchingLabs }) => {
                const startOpen = qActive && openCount < 6;
                if (startOpen) openCount++;
                groupRegistry.set(grp.id, { grp, matchingLabs, rendered: startOpen });
                return `
                  <article class="card lab-accordion ${startOpen ? 'open' : ''}" data-lab-id="${esc(grp.id)}">
                    <button type="button" class="lab-acc-head" aria-expanded="${startOpen ? 'true' : 'false'}">
                      <div style="display:flex; align-items:center; gap:12px; min-width:0;">
                        <span class="lab-acc-chev">${ZCOER.icon('chevronRight', 18)}</span>
                        <div style="min-width:0;">
                          <div style="font-size:14.5px; font-weight:700; color:var(--ink);">${esc(grp.name)}</div>
                          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; font-size:12px; color:var(--muted); margin-top:3px;">
                            <span>Coordinator: <strong>${esc(grp.pic)}</strong> &middot; ${matchingLabs.length} of ${grp.labs.length} labs</span>
                            ${renderBranchChips(grp.branches, 4)}
                          </div>
                        </div>
                      </div>
                      <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
                        <span class="badge badge-primary tnum">${matchingLabs.length} Lab${matchingLabs.length === 1 ? '' : 's'}</span>
                        <span class="badge">${esc(d.short)}</span>
                      </div>
                    </button>
                    <div class="lab-acc-body">${startOpen ? buildGroupBodyHtml(grp, matchingLabs) : ''}</div>
                  </article>
                `;
              }).join('');

              return `
                <div style="margin-bottom:14px;">
                  <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:6px 10px; margin-bottom:8px; border-left:3px solid var(--primary); background:var(--bg-subtle); border-radius:0 var(--r-sm) var(--r-sm) 0;">
                    <span style="font-size:12.5px; font-weight:700; color:var(--ink); letter-spacing:0.01em;">${esc(catName)}</span>
                    <span class="tnum" style="font-size:11.5px; font-weight:600; color:var(--muted);">${bucket.labCount.toLocaleString()} lab${bucket.labCount === 1 ? '' : 's'}</span>
                  </div>
                  ${directHtml}
                  ${suiteHtml ? `<div style="display:flex; flex-direction:column; gap:8px;">${suiteHtml}</div>` : ''}
                </div>
              `;
            }).join('');

          return `
            <section style="margin-bottom:28px;">
              <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:12px; flex-wrap:wrap;">
                <div style="display:flex; align-items:center; gap:10px;">
                  <span class="badge badge-primary">${ZCOER.icon(d.icon, 14)} ${esc(d.name)}</span>
                  <span style="font-size:13px; color:var(--muted);">${discLabTotal.toLocaleString()} labs &middot; ${catMap.size} categor${catMap.size === 1 ? 'y' : 'ies'}</span>
                </div>
                ${d.url ? `<a href="${esc(d.url)}" target="_blank" rel="noopener" class="btn btn-ghost btn-sm">Discipline Reference ${ZCOER.icon('externalLink', 13)}</a>` : ''}
              </div>
              ${catBlocks}
            </section>
          `;
        }).join('');

      outputHost.innerHTML = sectionsHtml;
      wirePinButtons(outputHost);

      outputHost.querySelectorAll('.lab-acc-head').forEach((btn) => {
        btn.addEventListener('click', () => {
          const card = btn.closest('.lab-accordion');
          const labId = card.getAttribute('data-lab-id');
          const rec = groupRegistry.get(labId);
          if (rec && !rec.rendered) {
            const bodyEl = card.querySelector('.lab-acc-body');
            bodyEl.innerHTML = buildGroupBodyHtml(rec.grp, rec.matchingLabs);
            wirePinButtons(bodyEl);
            rec.rendered = true;
          }
          const open = card.classList.toggle('open');
          btn.setAttribute('aria-expanded', String(open));
        });
      });
    }

    function render() {
      updateTabLabels();
      syncLayoutButtons();
      const showControls = activeTab === 'all';
      if (branchSelect) branchSelect.style.display = showControls ? 'inline-block' : 'none';
      if (catSelect) catSelect.style.display = showControls ? 'inline-block' : 'none';
      if (typeSelect) typeSelect.style.display = showControls ? 'inline-block' : 'none';
      if (instSelect) instSelect.style.display = showControls ? 'inline-block' : 'none';
      if (layoutWrap) layoutWrap.style.display = showControls ? 'flex' : 'none';

      if (activeTab === 'all') {
        if (expandAllBtn) expandAllBtn.style.display = layout === 'cards' ? 'inline-flex' : 'none';
        if (collapseAllBtn) collapseAllBtn.style.display = layout === 'cards' ? 'inline-flex' : 'none';
      } else {
        if (expandAllBtn) expandAllBtn.style.display = 'none';
        if (collapseAllBtn) collapseAllBtn.style.display = 'none';
        if (catQuickPills) catQuickPills.style.display = 'none';
      }

      if (activeTab === 'bookmarks') { renderBookmarks(); syncUrl(); return; }
      if (activeTab === 'completed') { renderCompleted(); syncUrl(); return; }
      updateHeadingAndCrumb();
      if (layout === 'table') renderUnifiedTable();
      else renderUnifiedGrouped();
      syncUrl();
    }

    function syncUrl() {
      if (!global.history || !global.history.replaceState) return;
      const u = new URL(global.location.href);
      u.search = '';
      if (activeTab !== 'all') u.searchParams.set('source', activeTab);
      if (activeBranch !== 'all') u.searchParams.set('dept', activeBranch);
      if (activeDisc !== 'all') u.searchParams.set('disc', activeDisc);
      if (activeCat !== 'all') u.searchParams.set('cat', activeCat);
      if (activeType !== 'all') u.searchParams.set('type', activeType);
      if (activeInst !== 'all') u.searchParams.set('inst', activeInst);
      if (layout === 'table') u.searchParams.set('layout', 'table');
      if (searchTerm.trim()) u.searchParams.set('q', searchTerm.trim());
      global.history.replaceState({}, '', u.pathname + u.search);
    }

    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.getAttribute('data-tab');
        currentPage = 1;
        const doUpdate = () => { renderFilterPills(); render(); };
        if (ZCOER.transition) ZCOER.transition(doUpdate);
        else doUpdate();
      });
    });

    document.querySelectorAll('[data-layout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        layout = btn.getAttribute('data-layout');
        currentPage = 1;
        if (ZCOER.transition) ZCOER.transition(render);
        else render();
      });
    });

    branchSelect?.addEventListener('change', (e) => {
      activeBranch = e.target.value;
      currentPage = 1;
      renderFilterPills();
      populateCategorySelect();
      render();
    });
    catSelect?.addEventListener('change', (e) => {
      activeCat = e.target.value;
      currentPage = 1;
      render();
    });
    typeSelect?.addEventListener('change', (e) => {
      activeType = e.target.value;
      currentPage = 1;
      renderFilterPills();
      populateCategorySelect();
      render();
    });
    instSelect?.addEventListener('change', (e) => {
      activeInst = e.target.value;
      currentPage = 1;
      renderFilterPills();
      populateCategorySelect();
      render();
    });
    let searchDebounceTimer = null;
    searchInput?.addEventListener('input', (e) => {
      searchTerm = e.target.value;
      currentPage = 1;
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(() => {
        updateTabLabels();
        render();
      }, 120);
    });
    clearBtn?.addEventListener('click', resetAllFilters);

    expandAllBtn?.addEventListener('click', () => {
      outputHost.querySelectorAll('.lab-accordion').forEach((card) => {
        const labId = card.getAttribute('data-lab-id');
        const rec = groupRegistry.get(labId);
        if (rec && !rec.rendered) {
          const bodyEl = card.querySelector('.lab-acc-body');
          bodyEl.innerHTML = buildGroupBodyHtml(rec.grp, rec.matchingLabs);
          wirePinButtons(bodyEl);
          rec.rendered = true;
        }
        card.classList.add('open');
        card.querySelector('.lab-acc-head')?.setAttribute('aria-expanded', 'true');
      });
    });

    collapseAllBtn?.addEventListener('click', () => {
      outputHost.querySelectorAll('.lab-accordion').forEach((card) => {
        card.classList.remove('open');
        card.querySelector('.lab-acc-head')?.setAttribute('aria-expanded', 'false');
      });
    });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInput?.focus();
        searchInput?.select();
      } else if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
        if (tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
          e.preventDefault();
          searchInput?.focus();
        }
      }
    });

    renderFilterPills();
    populateCategorySelect();
    render();
  });
})(window);
