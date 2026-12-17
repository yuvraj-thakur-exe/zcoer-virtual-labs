/**
 * Offline Frosted-Glass DataTable Controller for IITB Beta Labs Mirror (`beta_labs.html`)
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

  function safeUrl(raw) {
    const u = String(raw || '').trim();
    return /^https?:\/\//i.test(u) ? u : '#';
  }

  const tbodyEl = document.getElementById('tbody_beta');
  const searchEl = document.getElementById('iitbTableSearch');
  const pageLenEl = document.getElementById('iitbPageLen');
  const pagerEl = document.getElementById('iitbPager');
  const metaEl = document.getElementById('iitbTableMeta');

  let jsondataBeta = [];
  let page = 1;

  function renderTable() {
    if (!tbodyEl) return;
    const q = searchEl ? searchEl.value.trim().toLowerCase() : '';
    const pageLen = Number(pageLenEl ? pageLenEl.value : 25) || 25;

    const filtered = jsondataBeta.filter((row) => {
      if (!q) return true;
      const hay = `${row.DisciplineName} ${row.LabName} ${row.ExperimentName} ${row.PIC}`.toLowerCase();
      return hay.includes(q);
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / pageLen));
    if (page > totalPages) page = totalPages;
    const start = (page - 1) * pageLen;
    const slice = filtered.slice(start, start + pageLen);

    if (metaEl) {
      metaEl.textContent = `Showing ${filtered.length ? start + 1 : 0}–${Math.min(start + pageLen, filtered.length)} of ${filtered.length.toLocaleString()} beta experiments`;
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
      : '<tr><td colspan="4" style="text-align:center; padding:24px; color:var(--muted);">No beta experiments matched your filter.</td></tr>';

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

  if (searchEl) searchEl.addEventListener('input', () => { page = 1; renderTable(); });
  if (pageLenEl) pageLenEl.addEventListener('change', () => { page = 1; renderTable(); });

  fetch('excel_to_json_beta.json')
    .then((r) => r.json())
    .then((data) => {
      jsondataBeta = Array.isArray(data) ? data : [];
      renderTable();
    })
    .catch(() => {
      if (tbodyEl) tbodyEl.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:24px; color:var(--danger);">Could not load excel_to_json_beta.json offline archive.</td></tr>';
    });
})();
