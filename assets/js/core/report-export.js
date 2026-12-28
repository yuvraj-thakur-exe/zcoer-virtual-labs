/**
 * ZCOER Virtual Labs — Lab Journal & Observation Report Exporter (HTML / Print / CSV)
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  const SNAP_PREFIX = 'zcoer_exp_snap_';

  function inlineCssVarsForPrint(markup) {
    return String(markup || '')
      .replace(/var\(--ink-2\)/g, '#334155')
      .replace(/var\(--ink\)/g, '#0f172a')
      .replace(/var\(--muted\)/g, '#475569')
      .replace(/var\(--primary\)/g, '#1d4ed8')
      .replace(/var\(--accent\)/g, '#2563eb')
      .replace(/var\(--crimson\)/g, '#be123c')
      .replace(/var\(--success\)/g, '#059669')
      .replace(/var\(--warning\)/g, '#d97706')
      .replace(/var\(--danger\)/g, '#dc2626')
      .replace(/var\(--surface-solid\)/g, '#ffffff')
      .replace(/var\(--surface\)/g, '#ffffff')
      .replace(/var\(--bg-subtle\)/g, '#f1f5f9')
      .replace(/var\(--bg\)/g, '#f8fafc')
      .replace(/var\(--border-strong\)/g, '#94a3b8')
      .replace(/var\(--border\)/g, '#cbd5e1')
      .replace(/var\(--grid-line\)/g, '#e2e8f0');
  }

  function getExperimentSnapshot(expId) {
    if (!expId) return null;
    try {
      const raw = localStorage.getItem(SNAP_PREFIX + expId);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveExperimentSnapshot(expId, data) {
    if (!expId || !data) return false;
    try {
      localStorage.setItem(SNAP_PREFIX + expId, JSON.stringify(data));
      return true;
    } catch {
      try {
        const slim = { ...data, canvasPng: '' };
        localStorage.setItem(SNAP_PREFIX + expId, JSON.stringify(slim));
        return true;
      } catch {
        return false;
      }
    }
  }

  function clearExperimentSnapshot(expId) {
    if (!expId) return;
    try { localStorage.removeItem(SNAP_PREFIX + expId); } catch {}
  }

  function captureSimulationSnapshot(expId, mountEl, expTitle) {
    if (!expId || !mountEl) return false;
    const prev = getExperimentSnapshot(expId) || {};
    let svgMarkup = '';
    const svgs = Array.from(mountEl.querySelectorAll('svg'));
    const primarySvg = svgs.find((s) => s.closest('.bk-trainer-card, #wireBoardSvg, #icBoardSvg, #gateSvg')) || svgs[0];
    if (primarySvg) {
      try {
        const clone = primarySvg.cloneNode(true);
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        clone.removeAttribute('data-bk-svg');
        const ser = new XMLSerializer().serializeToString(clone);
        if (ser.length < 180000) svgMarkup = inlineCssVarsForPrint(ser);
      } catch {}
    }

    let canvasPng = '';
    const cv = mountEl.querySelector('canvas.sim-canvas') || mountEl.querySelector('canvas');
    if (cv && cv.width > 0 && cv.height > 0) {
      try {
        canvasPng = cv.toDataURL('image/png');
      } catch {}
    }

    if (!svgMarkup && !canvasPng) return false;
    return saveExperimentSnapshot(expId, {
      ...prev,
      svgMarkup: svgMarkup || prev.svgMarkup || '',
      canvasPng: canvasPng || prev.canvasPng || '',
      label: expTitle || prev.label || 'Experiment Simulation',
      capturedAt: new Date().toISOString()
    });
  }

  function buildFallbackDiagramSvg(exp) {
    const mod = String((exp && (exp.simModule || exp.id)) || '').toLowerCase();
    const title = esc((exp && exp.title) || 'Virtual Laboratory Experiment');
    const dept = esc((exp && exp.department) || 'Engineering');
    const isCircuit = /(diode|opamp|ohm|kirch|motor|logic|signal)/.test(mod);
    const blockSvg = isCircuit
      ? `
        <rect x="40" y="34" width="110" height="62" rx="8" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2"/>
        <text x="95" y="61" text-anchor="middle" fill="#1d4ed8" font-size="11" font-weight="700">Source / Input</text>
        <text x="95" y="79" text-anchor="middle" fill="#475569" font-size="10">Excitation Bench</text>
        <line x1="150" y1="65" x2="215" y2="65" stroke="#0f172a" stroke-width="2.2"/>
        <rect x="215" y="28" width="150" height="74" rx="8" fill="#ffffff" stroke="#0f172a" stroke-width="2"/>
        <text x="290" y="60" text-anchor="middle" fill="#0f172a" font-size="11.5" font-weight="800">Test Circuit / DUT</text>
        <text x="290" y="78" text-anchor="middle" fill="#475569" font-size="9.5">${title.slice(0, 26)}</text>
        <line x1="365" y1="65" x2="430" y2="65" stroke="#0f172a" stroke-width="2.2"/>
        <rect x="430" y="34" width="110" height="62" rx="8" fill="#ecfdf5" stroke="#059669" stroke-width="2"/>
        <text x="485" y="61" text-anchor="middle" fill="#059669" font-size="11" font-weight="700">Meter / Scope</text>
        <text x="485" y="79" text-anchor="middle" fill="#475569" font-size="10">Observed Output</text>
      `
      : `
        <rect x="52" y="32" width="128" height="64" rx="8" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2"/>
        <text x="116" y="60" text-anchor="middle" fill="#1d4ed8" font-size="11" font-weight="700">Parameters</text>
        <text x="116" y="78" text-anchor="middle" fill="#475569" font-size="10">Controlled Inputs</text>
        <line x1="180" y1="64" x2="225" y2="64" stroke="#0f172a" stroke-width="2.2"/>
        <rect x="225" y="26" width="140" height="76" rx="8" fill="#ffffff" stroke="#0f172a" stroke-width="2"/>
        <text x="295" y="59" text-anchor="middle" fill="#0f172a" font-size="11.5" font-weight="800">${dept.slice(0, 22)}</text>
        <text x="295" y="78" text-anchor="middle" fill="#475569" font-size="9.5">Apparatus Engine</text>
        <line x1="365" y1="64" x2="410" y2="64" stroke="#0f172a" stroke-width="2.2"/>
        <rect x="410" y="32" width="128" height="64" rx="8" fill="#ecfdf5" stroke="#059669" stroke-width="2"/>
        <text x="474" y="60" text-anchor="middle" fill="#059669" font-size="11" font-weight="700">Telemetry</text>
        <text x="474" y="78" text-anchor="middle" fill="#475569" font-size="10">Logged Readings</text>
      `;
    return `<svg viewBox="0 0 580 124" width="100%" style="max-height:140px; display:block; background:#ffffff; border:1px solid #cbd5e1; border-radius:6px;">${blockSvg}</svg>`;
  }

  function buildExperimentFigureHtml(exp) {
    const snap = getExperimentSnapshot(exp && exp.id);
    if (snap && snap.customImageDataUrl) {
      return `
        <div class="rep-figure-card" style="margin:12px 0; padding:12px; border:1px solid #cbd5e1; border-radius:8px; background:#ffffff; page-break-inside:avoid;">
          <div style="font-size:11.5px; font-weight:700; text-transform:uppercase; color:#475569; margin-bottom:8px;">Experiment Setup &amp; Attached Visual</div>
          <img src="${snap.customImageDataUrl}" alt="Experiment snapshot for ${esc(exp && exp.title)}" style="max-width:100%; max-height:360px; display:block; margin:0 auto; border-radius:6px; border:1px solid #e2e8f0;" />
        </div>
      `;
    }
    if (snap && (snap.svgMarkup || snap.canvasPng)) {
      return `
        <div class="rep-figure-card" style="margin:12px 0; padding:12px; border:1px solid #cbd5e1; border-radius:8px; background:#ffffff; page-break-inside:avoid;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
            <span style="font-size:11.5px; font-weight:700; text-transform:uppercase; color:#475569;">Experiment Circuit / Apparatus &amp; Simulation Capture</span>
            ${snap.capturedAt ? `<span style="font-size:11px; color:#64748b;">Captured ${esc(new Date(snap.capturedAt).toLocaleTimeString())}</span>` : ''}
          </div>
          ${snap.svgMarkup ? `<div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:6px; padding:6px; overflow:hidden; margin-bottom:${snap.canvasPng ? '10px' : '0'};">${snap.svgMarkup}</div>` : ''}
          ${snap.canvasPng ? `<img src="${snap.canvasPng}" alt="Simulation graph for ${esc(exp && exp.title)}" style="max-width:100%; max-height:240px; display:block; margin:0 auto; border-radius:6px; border:1px solid #e2e8f0;" />` : ''}
        </div>
      `;
    }
    return `
      <div class="rep-figure-card" style="margin:12px 0; padding:12px; border:1px solid #cbd5e1; border-radius:8px; background:#ffffff; page-break-inside:avoid;">
        <div style="font-size:11.5px; font-weight:700; text-transform:uppercase; color:#475569; margin-bottom:8px;">Experiment Block Schematic (${esc((exp && exp.title) || 'Practical')})</div>
        ${buildFallbackDiagramSvg(exp)}
      </div>
    `;
  }

  function buildObservationPlotSvg(observations) {
    if (!Array.isArray(observations) || observations.length < 2) return '';
    const keys = Object.keys(observations[0]).filter((k) => k !== 'recordedAt');
    const numCols = keys.filter((k) => observations.every((r) => !Number.isNaN(parseFloat(r[k])) && Number.isFinite(Number(r[k]))));
    if (!numCols.length) return '';
    const yCol = numCols[numCols.length - 1];
    const xCol = numCols.length >= 2 ? numCols[0] : null;
    const pts = observations.map((r, i) => ({ x: xCol ? Number(r[xCol]) : (i + 1), y: Number(r[yCol]) }));
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const W = 560, H = 165, pad = { l: 48, r: 18, t: 18, b: 28 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const px = (v) => pad.l + (maxX > minX ? ((v - minX) / (maxX - minX)) * pw : pw * 0.5);
    const py = (v) => pad.t + ph - (maxY > minY ? ((v - minY) / (maxY - minY)) * ph : ph * 0.5);
    const sortedPts = [...pts].sort((a, b) => a.x - b.x);
    const pathD = sortedPts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${px(p.x).toFixed(1)} ${py(p.y).toFixed(1)}`).join(' ');
    const fmtAxis = (c) => String(c || '').replace(/_/g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2');
    return `
      <div style="margin:12px 0; padding:10px 12px; border:1px solid #cbd5e1; border-radius:8px; background:#f8fafc;">
        <div style="font-size:11.5px; font-weight:700; text-transform:uppercase; color:#475569; margin-bottom:6px;">
          Observation Plot: ${esc(fmtAxis(yCol))} vs ${esc(xCol ? fmtAxis(xCol) : 'Trial #')}
        </div>
        <svg viewBox="0 0 ${W} ${H}" width="100%" style="max-height:165px; display:block;">
          <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${pad.t + ph}" stroke="#94a3b8" stroke-width="1.2"/>
          <line x1="${pad.l}" y1="${pad.t + ph}" x2="${pad.l + pw}" y2="${pad.t + ph}" stroke="#94a3b8" stroke-width="1.2"/>
          <path d="${pathD}" fill="none" stroke="#2563eb" stroke-width="2.4" stroke-linejoin="round"/>
          ${sortedPts.map((p) => `<circle cx="${px(p.x).toFixed(1)}" cy="${py(p.y).toFixed(1)}" r="4" fill="#1d4ed8" stroke="#ffffff" stroke-width="1.4"/>`).join('')}
          <text x="${pad.l}" y="${H - 6}" font-size="10" fill="#64748b">${xCol ? minX : 'Trial 1'}</text>
          <text x="${pad.l + pw}" y="${H - 6}" text-anchor="end" font-size="10" fill="#64748b">${xCol ? maxX : `Trial ${pts.length}`}</text>
          <text x="6" y="${pad.t + 8}" font-size="10" fill="#64748b">${maxY.toFixed(2)}</text>
          <text x="6" y="${pad.t + ph}" font-size="10" fill="#64748b">${minY.toFixed(2)}</text>
        </svg>
      </div>
    `;
  }

  ZCOER.report = {
    buildObservationPlotSvg,
    getExperimentSnapshot,
    saveExperimentSnapshot,
    clearExperimentSnapshot,
    captureSimulationSnapshot,
    buildExperimentFigureHtml,
    downloadHtmlReport: function (exp, profile, observations, conclusionNote, isCompleted, extraOpts) {
      const opts = extraOpts || {};
      const includeDetails = opts.includeDetails !== false;
      const headers = observations.length ? Object.keys(observations[0]) : [];
      const fmtHdr = (h) => String(h || '').replace(/_/g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
      const tableHtml = observations.length
        ? `<table><thead><tr><th>#</th>${headers.map((h) => `<th>${esc(fmtHdr(h))}</th>`).join('')}</tr></thead><tbody>${observations
            .map((row, idx) => `<tr><td>${idx + 1}</td>${headers.map((h) => `<td>${esc(row[h])}</td>`).join('')}</tr>`).join('')}</tbody></table>`
        : '<p><em>No simulation readings were recorded in this session.</em></p>';

      const objHtml = (includeDetails && Array.isArray(exp.objectives) && exp.objectives.length)
        ? `<h2>2. Learning Objectives</h2><ul>${exp.objectives.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>`
        : '';
      const procHtml = (includeDetails && Array.isArray(exp.procedure) && exp.procedure.length)
        ? `<h2>${objHtml ? '3' : '2'}. Procedure Followed</h2><ol>${exp.procedure.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>`
        : '';
      const nextIdx = (objHtml ? 1 : 0) + (procHtml ? 1 : 0) + 2;
      const figureHtml = buildExperimentFigureHtml(exp);
      const statsRows = Array.isArray(opts.numericStats) && opts.numericStats.length
        ? `<div style="margin:12px 0;"><strong>Observed Reading Statistics:</strong><table style="margin-top:6px;"><thead><tr><th>Parameter</th><th>Samples</th><th>Min</th><th>Max</th><th>Mean</th></tr></thead><tbody>${opts.numericStats.map((st) => `<tr><td>${esc(fmtHdr(st.col))}</td><td>${st.count}</td><td>${esc(st.min)}</td><td>${esc(st.max)}</td><td>${esc(st.mean)}</td></tr>`).join('')}</tbody></table></div>`
        : '';
      const resultHtml = opts.resultSummary
        ? `<p><strong>Result / Summary:</strong> ${esc(opts.resultSummary)}</p>`
        : '';

      const generatedAt = new Date().toLocaleString();
      const statusBadge = isCompleted
        ? '<span class="status-pill ok">Practical Completed</span>'
        : '<span class="status-pill prog">In Progress</span>';

      const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><title>ZCOER Lab Report - ${esc(exp.title)}</title>
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 36px; line-height: 1.55; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 2.5px solid #2541b2; padding-bottom: 14px; margin-bottom: 20px; }
  .crest { display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 10px; background: #2541b2; color: #fff; flex-shrink: 0; }
  .inst { font-size: 12.5px; font-weight: 700; color: #2541b2; text-transform: uppercase; letter-spacing: 0.05em; }
  h1 { font-size: 21px; margin: 4px 0; }
  .status-pill { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; }
  .status-pill.ok { background: #ecfdf5; color: #059669; border: 1px solid #a7f3d0; }
  .status-pill.prog { background: #eff6ff; color: #2541b2; border: 1px solid #bfdbfe; }
  .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 20px; background: #f8fafc; border: 1px solid #cbd5e1; padding: 14px; border-radius: 8px; margin-bottom: 20px; font-size: 13px; }
  h2 { font-size: 15.5px; color: #1e293b; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin-top: 22px; }
  ol, ul { padding-left: 22px; font-size: 13px; }
  li { margin-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
  th { background: #f1f5f9; font-size: 12px; text-transform: uppercase; }
  .sign-grid { margin-top: 40px; display: grid; grid-template-columns: 1fr 1fr; gap: 36px; border-top: 1px solid #cbd5e1; padding-top: 18px; font-size: 12.5px; color: #475569; }
  .sign-line { margin-top: 28px; border-top: 1px dashed #94a3b8; padding-top: 4px; font-weight: 600; color: #0f172a; }
  .footer { margin-top: 22px; font-size: 12px; color: #64748b; display: flex; justify-content: space-between; }
  @media print { body { margin: 18mm; } }
</style></head>
<body>
  <div class="header">
    <div style="display:flex; gap:14px; align-items:center;">
      <div class="crest" aria-hidden="true">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2v7.31"/><path d="M14 9.3V1.99"/><path d="M8.5 2h7"/><path d="M14 9.3a6.5 6.5 0 1 1-4 0"/><path d="M5.52 16h12.96"/></svg>
      </div>
      <div>
        <div class="inst">Zeal College of Engineering &amp; Research (ZCOER), Pune &mdash; Virtual Labs</div>
        <h1>${esc(exp.title)}</h1>
        <div style="font-size:13px; color:#475569;">${esc(exp.department)} &middot; ${esc(exp.labName)}</div>
      </div>
    </div>
    <div>${statusBadge}</div>
  </div>
  <div class="meta-grid">
    <div><strong>Student Name:</strong> ${esc(profile.name || '________________________')}</div>
    <div><strong>ZPRN No.:</strong> ${esc(profile.prn || '________________')}</div>
    <div><strong>Department:</strong> ${esc(profile.department || exp.department)}</div>
    <div><strong>Division / Batch:</strong> ${esc(profile.division || '________')}</div>
    <div><strong>Experiment ID:</strong> ${esc(exp.id)}</div>
    <div><strong>Observations Logged:</strong> ${observations.length} trial row(s)</div>
  </div>
  <h2>1. Aim &amp; Objective</h2><p>${esc(exp.aim)}</p>
  ${objHtml}
  ${procHtml}
  <h2>${nextIdx}. Experiment Diagram / Simulation Visual</h2>${figureHtml}
  <h2>${nextIdx + 1}. Simulation Observations &amp; Statistical Analysis</h2>${statsRows}${buildObservationPlotSvg(observations)}${tableHtml}
  <h2>${nextIdx + 2}. Result, Inference &amp; Conclusion</h2>${resultHtml}<p>${esc(conclusionNote || 'Experiment completed and verified using ZCOER Virtual Labs workbench.')}</p>
  <div class="sign-grid">
    <div><div class="sign-line">Student Signature (${esc(profile.prn || 'ZPRN')})</div></div>
    <div><div class="sign-line">Practical Lab In-Charge / Faculty Coordinator</div></div>
  </div>
  <div class="footer"><span>ZCOER Virtual Labs &mdash; Practical Submission Record</span><span>Generated: ${esc(generatedAt)}</span></div>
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
      // Neutralize Excel formula injection (cells starting with =, +, -, @) and wrap quotes cleanly
      const safeCsvCell = (val) => {
        const s = String(val ?? '');
        const guarded = /^[=+\-@]/.test(s) ? `'${s}` : s;
        return `"${guarded.replace(/"/g, '""')}"`;
      };
      const headers = Object.keys(observations[0]);
      const lines = [
        headers.map(safeCsvCell).join(','),
        ...observations.map((row) => headers.map((h) => safeCsvCell(row[h])).join(','))
      ];
      const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ZCOER-Observations-${expId}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },

    downloadPortfolioHtml: function (experimentsMap, state) {
      const profile = (state && state.profile) || {};
      const exps = Object.values(experimentsMap || {});
      const completed = (state && state.completed) || {};
      const obsMap = (state && state.observations) || {};
      const notes = (state && state.notes) || {};
      const activeExps = exps.filter((e) => completed[e.id] || (obsMap[e.id] && obsMap[e.id].length));
      const list = activeExps.length ? activeExps : exps;

      const sections = list.map((exp, idx) => {
        const rows = obsMap[exp.id] || [];
        const cols = rows.length ? Object.keys(rows[0]) : [];
        const tbl = rows.length
          ? `<table><thead><tr><th>#</th>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) => `<tr><td>${i + 1}</td>${cols.map((c) => `<td>${esc(r[c])}</td>`).join('')}</tr>`).join('')}</tbody></table>`
          : '<p><em>No logged readings yet.</em></p>';
        return `<section class="exp-block">
          <h3>${idx + 1}. ${esc(exp.title)} <span class="badge">${completed[exp.id] ? 'Completed' : 'Logged'}</span></h3>
          <div style="font-size:12.5px; color:#475569; margin-bottom:6px;">${esc(exp.department)} &middot; ${esc(exp.labName)}</div>
          <p><strong>Aim:</strong> ${esc(exp.aim)}</p>
          ${tbl}
          ${notes[exp.id] ? `<p style="margin-top:8px;"><strong>Conclusion:</strong> ${esc(notes[exp.id])}</p>` : ''}
        </section>`;
      }).join('');

      const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><title>ZCOER Complete Practical Journal - ${esc(profile.prn || 'Student')}</title>
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 36px; line-height: 1.5; }
  .header { border-bottom: 2.5px solid #2541b2; padding-bottom: 12px; margin-bottom: 18px; }
  .inst { font-size: 12.5px; font-weight: 700; color: #2541b2; text-transform: uppercase; letter-spacing: 0.05em; }
  .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 20px; background: #f8fafc; border: 1px solid #cbd5e1; padding: 12px; border-radius: 8px; margin-bottom: 20px; font-size: 13px; }
  .exp-block { border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px; margin-bottom: 16px; page-break-inside: avoid; }
  .badge { font-size: 11px; padding: 2px 8px; border-radius: 99px; background: #eff6ff; color: #2541b2; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
  th { background: #f1f5f9; }
</style></head><body>
  <div class="header">
    <div class="inst">Zeal College of Engineering &amp; Research (ZCOER), Pune &mdash; Consolidated Practical Portfolio</div>
    <h1 style="font-size:21px; margin:4px 0;">Combined Virtual Lab Journal</h1>
  </div>
  <div class="meta-grid">
    <div><strong>Student Name:</strong> ${esc(profile.name || 'Student')}</div>
    <div><strong>ZPRN No.:</strong> ${esc(profile.prn || '________________')}</div>
    <div><strong>Department:</strong> ${esc(profile.department || 'Engineering')}</div>
    <div><strong>Completed Benches:</strong> ${Object.keys(completed).length} / ${exps.length}</div>
  </div>
  ${sections}
</body></html>`;

      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ZCOER-Practical-Portfolio-${profile.prn || 'Student'}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },

    downloadLecturePresentyHtml: function (lecture, rows, summary) {
      const trs = (rows || []).map((r, i) => `<tr>
        <td>${i + 1}</td>
        <td style="font-family:monospace; font-weight:700;">${esc(r.zprn)}</td>
        <td>${esc(r.studentName)}</td>
        <td>${esc(r.department)}</td>
        <td>${esc(r.division)}</td>
        <td>${esc(r.experimentsCompleted)}</td>
        <td>${esc(r.observationsLogged)}</td>
        <td>${esc(r.markedVia)}</td>
        <td style="font-weight:700; color:${r.status === 'Present' ? '#059669' : '#e11d48'};">${esc(r.status)}</td>
      </tr>`).join('');

      const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><title>ZCOER Lab Lecture Presenty Report - ${esc(lecture.title)}</title>
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 34px; line-height: 1.5; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2.5px solid #2541b2; padding-bottom: 12px; margin-bottom: 16px; }
  .inst { font-size: 12.5px; font-weight: 700; color: #2541b2; text-transform: uppercase; letter-spacing: 0.05em; }
  .meta-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px 16px; background: #f8fafc; border: 1px solid #cbd5e1; padding: 12px; border-radius: 8px; margin-bottom: 16px; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12.5px; }
  th, td { border: 1px solid #cbd5e1; padding: 7px 9px; text-align: left; }
  th { background: #f1f5f9; font-size: 11.5px; text-transform: uppercase; }
  .sign { margin-top: 42px; display: flex; justify-content: space-between; font-size: 12.5px; color: #475569; }
  .sign div { border-top: 1px dashed #94a3b8; padding-top: 5px; width: 240px; text-align: center; }
  @media print { body { margin: 16mm; } }
</style></head><body>
  <div class="header">
    <div>
      <div class="inst">Zeal College of Engineering &amp; Research (ZCOER), Pune &mdash; Virtual Labs</div>
      <h1 style="font-size:20px; margin:4px 0;">Lab Lecture &amp; Student Presenty Report</h1>
      <div style="font-size:13.5px; font-weight:600;">${esc(lecture.title)}</div>
    </div>
    <div style="text-align:right; font-size:12.5px;">
      <div><strong>Date:</strong> ${esc(lecture.lectureDate)}</div>
      <div><strong>Time:</strong> ${esc(lecture.timeSlot)}</div>
      <div><strong>Attendance:</strong> ${summary.presentCount}/${summary.totalStudents} (${summary.attendancePct}%)</div>
    </div>
  </div>
  <div class="meta-grid">
    <div><strong>Faculty:</strong> ${esc(lecture.teacherName)} (${esc(lecture.teacherZprn)})</div>
    <div><strong>Department:</strong> ${esc(lecture.department)}</div>
    <div><strong>Division / Batch:</strong> ${esc(lecture.division)}</div>
    <div><strong>Present Students:</strong> ${summary.presentCount}</div>
    <div><strong>Absent Students:</strong> ${summary.absentCount}</div>
    <div><strong>Generated At:</strong> ${esc(new Date().toLocaleString())}</div>
  </div>
  <table>
    <thead><tr><th>Sr</th><th>ZPRN No.</th><th>Student Name</th><th>Department</th><th>Division</th><th>Completed Labs</th><th>Readings</th><th>Marked Via</th><th>Presenty</th></tr></thead>
    <tbody>${trs}</tbody>
  </table>
  <div class="sign"><div>Faculty In-Charge (${esc(lecture.teacherName)})</div><div>HOD / ZCOER Academic Coordinator</div></div>
</body></html>`;

      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url;
      a.download = `ZCOER-Presenty-Report-${lecture.lectureDate}-${lecture.id}.html`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
    },

    downloadLecturePresentyCsv: function (lecture, rows) {
      const headers = ['ZPRN', 'StudentName', 'Department', 'Division', 'CompletedLabs', 'ObservationsLogged', 'MarkedVia', 'PresentyStatus', 'MarkedAt'];
      const lines = [headers.join(',')].concat(
        (rows || []).map((r) => [r.zprn, r.studentName, r.department, r.division, r.experimentsCompleted, r.observationsLogged, r.markedVia, r.status, r.markedAt]
          .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      );
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url;
      a.download = `ZCOER-Presenty-${lecture.lectureDate}-${lecture.id}.csv`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
    }
  };
})(window);
