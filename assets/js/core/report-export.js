/**
 * ZCOER Virtual Labs — Lab Journal & Observation Report Exporter (HTML / Print / CSV)
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  ZCOER.report = {
    downloadHtmlReport: function (exp, profile, observations, conclusionNote) {
      const headers = observations.length ? Object.keys(observations[0]) : [];
      const tableHtml = observations.length
        ? `<table><thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${observations
            .map((row) => `<tr>${headers.map((h) => `<td>${esc(row[h])}</td>`).join('')}</tr>`).join('')}</tbody></table>`
        : '<p><em>No simulation readings were recorded in this session.</em></p>';

      const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><title>ZCOER Lab Report - ${esc(exp.title)}</title>
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 36px; line-height: 1.55; }
  .header { border-bottom: 2px solid #1d4ed8; padding-bottom: 12px; margin-bottom: 20px; }
  .inst { font-size: 13px; font-weight: 700; color: #1d4ed8; text-transform: uppercase; letter-spacing: 0.04em; }
  h1 { font-size: 22px; margin: 6px 0; }
  .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 20px; background: #f8fafc; border: 1px solid #e2e8f0; padding: 14px; border-radius: 8px; margin-bottom: 20px; font-size: 13px; }
  h2 { font-size: 16px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin-top: 22px; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
  th { background: #f1f5f9; }
  .footer { margin-top: 32px; font-size: 12px; color: #64748b; display: flex; justify-content: space-between; border-top: 1px solid #e2e8f0; padding-top: 10px; }
</style></head>
<body>
  <div class="header">
    <div class="inst">Zeal College of Engineering &amp; Research (ZCOER), Pune &mdash; Virtual Labs</div>
    <h1>${esc(exp.title)}</h1>
    <div style="font-size:13px; color:#475569;">${esc(exp.department)} &middot; ${esc(exp.labName)}</div>
  </div>
  <div class="meta-grid">
    <div><strong>Student Name:</strong> ${esc(profile.name || '________________________')}</div>
    <div><strong>PRN / Roll No.:</strong> ${esc(profile.prn || '________________')}</div>
    <div><strong>Department:</strong> ${esc(profile.department || exp.department)}</div>
    <div><strong>Division / Batch:</strong> ${esc(profile.division || '________')}</div>
    <div><strong>Date Generated:</strong> ${esc(new Date().toLocaleString())}</div>
    <div><strong>Experiment ID:</strong> ${esc(exp.id)}</div>
  </div>
  <h2>1. Aim</h2><p>${esc(exp.aim)}</p>
  <h2>2. Simulation Observations</h2>${tableHtml}
  <h2>3. Inference &amp; Conclusion</h2><p>${esc(conclusionNote || 'Experiment completed using ZCOER Virtual Labs.')}</p>
  <div class="footer"><span>Generated via ZCOER Virtual Labs</span><span>Faculty Signature: ________________________</span></div>
</body></html>`;

      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ZCOER-Lab-Report-${exp.id}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },

    downloadCsvObservations: function (expId, observations) {
      if (!observations || !observations.length) return;
      const headers = Object.keys(observations[0]);
      const lines = [
        headers.join(','),
        ...observations.map((row) => headers.map((h) => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(','))
      ];
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ZCOER-Observations-${expId}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };
})(window);
