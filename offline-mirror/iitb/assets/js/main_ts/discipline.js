/**
 * Offline Frosted-Glass DataTable Controller for IITB Virtual Labs Mirror (`discipline.html` & `discipline-*.html`)
 * Zero external CDN dependencies (replaces nightly.datatables CDN) with full search, filter & pagination.
 */
(function () {
  'use strict';

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getParameterByName(name) {
    const urlParams = new URLSearchParams(window.location.search);
    const val = urlParams.get(name);
    if (val) return val.split('_').join(' ');
    const p = window.location.pathname || '';
    if (p.includes('discipline-cse')) return 'Computer Science & Engineering';
    if (p.includes('discipline-ece')) return 'Electronics & Communications';
    if (p.includes('discipline-ee')) return 'Electrical Engineering';
    if (p.includes('discipline-me')) return 'Mechanical Engineering';
    if (p.includes('discipline-chemeng')) return 'Chemical Engineering';
    if (p.includes('discipline-bio')) return 'Biotechnology and Biomedical Engineering';
    if (p.includes('discipline-civil')) return 'Civil Engineering';
    if (p.includes('discipline-phys')) return 'Physical Sciences';
    if (p.includes('discipline-chemsci') || p.includes('discipline-chem')) return 'Chemical Sciences';
    return 'All';
  }

  const disEl = document.getElementById('discipline');
  const tbodyEl = document.getElementById('tbody');
  const searchEl = document.getElementById('iitbTableSearch');
  const pageLenEl = document.getElementById('iitbPageLen');
  const pagerEl = document.getElementById('iitbPager');
  const metaEl = document.getElementById('iitbTableMeta');

  if (disEl) disEl.value = getParameterByName('discipline');

  let jsondata = [];
  let page = 1;

  function safeUrl(raw) {
    const u = String(raw || '').trim();
    return /^https?:\/\//i.test(u) ? u : '#';
  }

  function renderTable() {
    if (!tbodyEl) return;
    const disc = disEl ? disEl.value : 'All';
    const q = searchEl ? searchEl.value.trim().toLowerCase() : '';
    const pageLen = Number(pageLenEl ? pageLenEl.value : 25) || 25;

    const filtered = jsondata.filter((row) => {
      if (disc !== 'All' && row.DisciplineName !== disc) return false;
      if (q) {
        const hay = `${row.DisciplineName} ${row.LabName} ${row.ExperimentName} ${row.PIC}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / pageLen));
    if (page > totalPages) page = totalPages;
    const start = (page - 1) * pageLen;
    const slice = filtered.slice(start, start + pageLen);

    if (metaEl) {
      metaEl.textContent = `Showing ${filtered.length ? start + 1 : 0}–${Math.min(start + pageLen, filtered.length)} of ${filtered.length.toLocaleString()} experiments`;
    }

    tbodyEl.innerHTML = slice.length
      ? slice.map((r) => `
          <tr>
            <td><a href="${esc(safeUrl(r.DisciplineURL))}" target="_blank" rel="noopener" style="color:var(--primary); font-weight:600;">${esc(r.DisciplineName)}</a></td>
            <td><a href="${esc(safeUrl(r.LabURL))}" target="_blank" rel="noopener">${esc(r.LabName)}</a></td>
            <td><a href="${esc(safeUrl(r.ExperimentURL))}" target="_blank" rel="noopener" style="font-weight:600; color:var(--ink);">${esc(r.ExperimentName)}</a></td>
            <td><span class="badge">${esc(r.PIC)}</span></td>
          </tr>
        `).join('')
      : '<tr><td colspan="4" style="text-align:center; padding:24px; color:var(--muted);">No experiments matched your search.</td></tr>';

    if (pagerEl) {
      pagerEl.innerHTML = `
        <button type="button" class="btn btn-secondary btn-sm" id="iitbPrevPage" ${page <= 1 ? 'disabled' : ''}>Previous</button>
        <span class="mono" style="font-size:12.5px; color:var(--muted);">Page ${page} / ${totalPages}</span>
        <button type="button" class="btn btn-secondary btn-sm" id="iitbNextPage" ${page >= totalPages ? 'disabled' : ''}>Next</button>
      `;
      pagerEl.querySelector('#iitbPrevPage')?.addEventListener('click', () => { page--; renderTable(); });
      pagerEl.querySelector('#iitbNextPage')?.addEventListener('click', () => { page++; renderTable(); });
    }
  }

  window.filltable = function () {
    page = 1;
    renderTable();
  };

  if (searchEl) searchEl.addEventListener('input', () => { page = 1; renderTable(); });
  if (pageLenEl) pageLenEl.addEventListener('change', () => { page = 1; renderTable(); });

  fetch('excel_to_json.json')
    .then((r) => r.json())
    .then((data) => {
      jsondata = Array.isArray(data) ? data : [];
      renderTable();
    })
    .catch(() => {
      if (tbodyEl) tbodyEl.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:24px; color:var(--danger);">Could not load excel_to_json.json offline archive.</td></tr>';
    });
})();
