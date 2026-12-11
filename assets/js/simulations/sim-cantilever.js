/**
 * Simulation 4: Cantilever & Simply Supported Beam Deflection, SFD & BMD
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  const MATERIALS = {
    steel: { name: 'Structural Steel (E=200 GPa, Sy=250 MPa)', E_GPa: 200, yieldMpa: 250 },
    aluminum: { name: 'Aluminum 6061 (E=69 GPa, Sy=240 MPa)', E_GPa: 69, yieldMpa: 240 },
    castIron: { name: 'Cast Iron (E=110 GPa, Sy=130 MPa)', E_GPa: 110, yieldMpa: 130 },
    timber: { name: 'Teak Timber (E=12 GPa, Sy=45 MPa)', E_GPa: 12, yieldMpa: 45 }
  };

  ZCOER.simulations.cantilever = function (container, onLog, initPreset) {
    let support = (initPreset && initPreset.support) || 'cantilever', matKey = 'steel', L = 2.0, loadRatio = support === 'simply' ? 0.5 : 1.0, loadN = 2500, bMm = 60, dMm = 80;

    container.innerHTML = `
      <div class="sim-shell">
        <div class="sim-controls">
          <div class="sim-group">
            <label class="sim-label-row" for="beamSupport"><span>Beam Configuration</span></label>
            <select id="beamSupport" class="select">
              <option value="cantilever" ${support === 'cantilever' ? 'selected' : ''}>Cantilever Beam (Fixed-Free)</option>
              <option value="simply" ${support === 'simply' ? 'selected' : ''}>Simply Supported Beam (Pin-Roller)</option>
            </select>
          </div>
          <div class="sim-group">
            <label class="sim-label-row" for="beamMat"><span>Material</span></label>
            <select id="beamMat" class="select">${Object.entries(MATERIALS).map(([k, m]) => `<option value="${k}">${m.name}</option>`).join('')}</select>
          </div>
          <div class="sim-group"><label class="sim-label-row" for="beamL"><span>Span Length (L)</span><span id="beamLVal" class="sim-pill">${L.toFixed(1)} m</span></label><input id="beamL" type="range" min="0.8" max="4.0" step="0.1" value="${L}" /></div>
          <div class="sim-group"><label class="sim-label-row" for="beamA"><span>Load Position (a / L)</span><span id="beamAVal" class="sim-pill">1.00 L</span></label><input id="beamA" type="range" min="0.2" max="1.0" step="0.05" value="${loadRatio}" /></div>
          <div class="sim-group"><label class="sim-label-row" for="beamP"><span>Point Load (P)</span><span id="beamPVal" class="sim-pill">${loadN} N</span></label><input id="beamP" type="range" min="200" max="10000" step="100" value="${loadN}" /></div>
          <div class="sim-group"><label class="sim-label-row" for="beamB"><span>Width (b)</span><span id="beamBVal" class="sim-pill">${bMm} mm</span></label><input id="beamB" type="range" min="20" max="150" step="5" value="${bMm}" /></div>
          <div class="sim-group"><label class="sim-label-row" for="beamD"><span>Depth (d)</span><span id="beamDVal" class="sim-pill">${dMm} mm</span></label><input id="beamD" type="range" min="20" max="200" step="5" value="${dMm}" /></div>
          <button id="beamLogBtn" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Log Structural Trial</button>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div class="tel-label">Max Deflection</div><div id="telDefl" class="tel-val">0 mm</div></div>
            <div class="tel-cell"><div class="tel-label">Max Moment</div><div id="telMom" class="tel-val">0 N.m</div></div>
            <div class="tel-cell"><div class="tel-label">Bending Stress</div><div id="telStress" class="tel-val">0 MPa</div></div>
            <div class="tel-cell"><div class="tel-label">Factor of Safety</div><div id="telFos" class="tel-val">0.00x</div></div>
          </div>
          <div class="sim-card">
            <div class="sim-card-head"><strong style="font-size:14px;">Elastic Curve, Cross-Section, SFD &amp; BMD</strong><div style="display:flex; gap:6px; align-items:center;"><span id="telIxx" class="badge badge-primary">I = 0 cm^4</span><span id="beamSafeBadge" class="badge badge-success">SAFE</span></div></div>
            <canvas id="beamCanvas" class="sim-canvas" style="height:360px;"></canvas>
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#beamCanvas');

    function compute() {
      const E = MATERIALS[matKey].E_GPa * 1e9, b = bMm / 1000, d = dMm / 1000;
      const I = (b * Math.pow(d, 3)) / 12;
      const effRatio = support === 'simply' ? Math.min(0.9, Math.max(0.1, loadRatio)) : loadRatio;
      const a = effRatio * L, rem = L - a;

      let deltaM = 0, mMax = 0, rA = loadN, rB = 0;
      if (support === 'cantilever') {
        deltaM = (loadN * a * a * (3 * L - a)) / (6 * E * I);
        mMax = loadN * a;
      } else {
        rA = (loadN * rem) / L;
        rB = (loadN * a) / L;
        mMax = (loadN * a * rem) / L;
        // Max deflection estimate via Macaulay integration
        const maxSide = Math.max(a, rem);
        const minSide = Math.min(a, rem);
        deltaM = (loadN * minSide * Math.pow(L * L - minSide * minSide, 1.5)) / (9 * Math.sqrt(3) * E * I * L);
        if (deltaM <= 0) deltaM = (loadN * Math.pow(L, 3)) / (48 * E * I);
        void maxSide;
      }
      const sigmaMpa = ((mMax * (d / 2)) / I) / 1e6;
      const yieldMpa = MATERIALS[matKey].yieldMpa;
      const fos = yieldMpa / Math.max(0.01, sigmaMpa);
      return { I, I_cm4: I * 1e8, deltaMm: deltaM * 1000, mMax, sigmaMpa, yieldMpa, fos, a, rA, rB, E };
    }

    function draw() {
      const res = compute();
      container.querySelector('#telDefl').textContent = `${res.deltaMm.toFixed(2)} mm`;
      container.querySelector('#telMom').textContent = `${res.mMax.toFixed(0)} N.m`;
      container.querySelector('#telStress').textContent = `${res.sigmaMpa.toFixed(2)} MPa`;
      container.querySelector('#telFos').textContent = `${res.fos >= 99 ? '>99' : res.fos.toFixed(2)}x`;
      container.querySelector('#telIxx').textContent = support === 'simply'
        ? `RA=${res.rA.toFixed(0)}N | I=${res.I_cm4.toFixed(0)}cm4`
        : `I=${res.I_cm4.toFixed(1)} cm^4`;
      const safeBadge = container.querySelector('#beamSafeBadge');
      if (safeBadge) {
        if (res.fos < 1.0) {
          safeBadge.textContent = 'YIELDING FAILURE';
          safeBadge.style.cssText = 'background:rgba(220,38,38,0.14); color:#dc2626; border-color:rgba(220,38,38,0.3);';
        } else if (res.fos < 1.5) {
          safeBadge.textContent = 'MARGINAL (FoS < 1.5)';
          safeBadge.style.cssText = 'background:rgba(217,119,6,0.14); color:#d97706; border-color:rgba(217,119,6,0.3);';
        } else {
          safeBadge.textContent = 'SAFE DESIGN';
          safeBadge.style.cssText = '';
          safeBadge.className = 'badge badge-success';
        }
      }

      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 700, 360);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);

      const x0 = 76, spanPx = 430 * (L / 4.0), beamY = 74;
      const loadX = x0 + (res.a / L) * spanPx;

      // Cross-section inset
      ctx.strokeStyle = pal.grid;
      ctx.strokeRect(560, 18, 118, 110);
      ctx.fillStyle = pal.muted; ctx.font = '600 11px Segoe UI, sans-serif';
      ctx.fillText('Cross-Section', 580, 34);
      const cw = Math.max(14, (bMm / 150) * 52), ch = Math.max(14, (dMm / 200) * 62);
      ctx.fillStyle = 'rgba(29, 78, 216, 0.16)'; ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 1.8;
      ctx.fillRect(619 - cw / 2, 80 - ch / 2, cw, ch);
      ctx.strokeRect(619 - cw / 2, 80 - ch / 2, cw, ch);
      ctx.fillStyle = pal.muted; ctx.font = '10.5px Cascadia Mono, monospace';
      ctx.fillText(`${bMm}x${dMm}mm`, 584, 122);

      // Supports
      if (support === 'cantilever') {
        ctx.fillStyle = isDark ? '#334155' : '#cbd5e1';
        ctx.fillRect(x0 - 20, beamY - 34, 20, 68);
        ctx.strokeStyle = pal.fg; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x0, beamY - 36); ctx.lineTo(x0, beamY + 36); ctx.stroke();
      } else {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.moveTo(x0, beamY + 2); ctx.lineTo(x0 - 11, beamY + 20); ctx.lineTo(x0 + 11, beamY + 20); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x0 + spanPx, beamY + 2); ctx.lineTo(x0 + spanPx - 11, beamY + 20); ctx.lineTo(x0 + spanPx + 11, beamY + 20); ctx.closePath(); ctx.fill();
      }

      // Dashed undeformed reference
      ctx.setLineDash([4, 4]); ctx.strokeStyle = pal.grid; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x0, beamY); ctx.lineTo(x0 + spanPx, beamY); ctx.stroke();
      ctx.setLineDash([]);

      // Elastic deflection curve
      const visualDefl = Math.min(44, Math.max(4, res.deltaMm * 1.45));
      ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath();
      for (let k = 0; k <= 64; k++) {
        const u = k / 64;
        const px = x0 + u * spanPx;
        let shape = 0;
        if (support === 'cantilever') {
          const ua = res.a / L;
          shape = u <= ua ? ((u * u * (3 * ua - u)) / (ua * ua * (3 - ua) + 1e-6)) : ((ua * ua * (3 * u - ua)) / (ua * ua * (3 - ua) + 1e-6));
          shape = Math.min(1.2, shape * (res.a / L));
        } else {
          shape = Math.sin(Math.PI * u);
        }
        const py = beamY + visualDefl * shape;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Load Arrow
      ctx.strokeStyle = '#dc2626'; ctx.fillStyle = '#dc2626'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(loadX, beamY - 40); ctx.lineTo(loadX, beamY - 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(loadX - 5, beamY - 12); ctx.lineTo(loadX, beamY - 2); ctx.lineTo(loadX + 5, beamY - 12); ctx.closePath(); ctx.fill();
      ctx.font = '700 11.5px Cascadia Mono, monospace';
      ctx.fillText(`P=${loadN}N`, Math.min(loadX + 6, 480), beamY - 24);

      // Shear Force Diagram (SFD)
      const sfdBase = 195;
      ctx.strokeStyle = pal.grid; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x0, sfdBase); ctx.lineTo(x0 + spanPx, sfdBase); ctx.stroke();
      ctx.fillStyle = 'rgba(16, 185, 129, 0.18)'; ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2;
      if (support === 'cantilever') {
        ctx.fillRect(x0, sfdBase - 30, loadX - x0, 30);
        ctx.strokeRect(x0, sfdBase - 30, loadX - x0, 30);
      } else {
        const hPos = 28 * (res.rA / loadN);
        const hNeg = 28 * (res.rB / loadN);
        ctx.fillRect(x0, sfdBase - hPos, loadX - x0, hPos);
        ctx.strokeRect(x0, sfdBase - hPos, loadX - x0, hPos);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.16)'; ctx.strokeStyle = '#ef4444';
        ctx.fillRect(loadX, sfdBase, (x0 + spanPx) - loadX, hNeg);
        ctx.strokeRect(loadX, sfdBase, (x0 + spanPx) - loadX, hNeg);
      }
      ctx.fillStyle = pal.fg; ctx.font = '600 11.5px Segoe UI, sans-serif';
      ctx.fillText(`Shear Force Diagram (SFD)`, x0, sfdBase - 36);

      // Bending Moment Diagram (BMD)
      const bmdBase = 310;
      ctx.strokeStyle = pal.grid; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x0, bmdBase); ctx.lineTo(x0 + spanPx, bmdBase); ctx.stroke();
      ctx.fillStyle = 'rgba(217, 119, 6, 0.18)'; ctx.strokeStyle = '#d97706'; ctx.lineWidth = 2;
      ctx.beginPath();
      if (support === 'cantilever') {
        ctx.moveTo(x0, bmdBase);
        ctx.lineTo(x0, bmdBase - 50);
        ctx.lineTo(loadX, bmdBase);
      } else {
        ctx.moveTo(x0, bmdBase);
        ctx.lineTo(loadX, bmdBase - 50);
        ctx.lineTo(x0 + spanPx, bmdBase);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = pal.fg; ctx.fillText(`Bending Moment Diagram (M_max = ${res.mMax.toFixed(0)} N.m)`, x0, bmdBase - 56);
    }

    container.querySelector('#beamSupport').addEventListener('change', (e) => { support = e.target.value; draw(); });
    container.querySelector('#beamMat').addEventListener('change', (e) => { matKey = e.target.value; draw(); });
    container.querySelector('#beamL').addEventListener('input', (e) => { L = Number(e.target.value); container.querySelector('#beamLVal').textContent = `${L.toFixed(1)} m`; draw(); });
    container.querySelector('#beamA').addEventListener('input', (e) => { loadRatio = Number(e.target.value); container.querySelector('#beamAVal').textContent = `${loadRatio.toFixed(2)} L`; draw(); });
    container.querySelector('#beamP').addEventListener('input', (e) => { loadN = Number(e.target.value); container.querySelector('#beamPVal').textContent = `${loadN} N`; draw(); });
    container.querySelector('#beamB').addEventListener('input', (e) => { bMm = Number(e.target.value); container.querySelector('#beamBVal').textContent = `${bMm} mm`; draw(); });
    container.querySelector('#beamD').addEventListener('input', (e) => { dMm = Number(e.target.value); container.querySelector('#beamDVal').textContent = `${dMm} mm`; draw(); });
    container.querySelector('#beamLogBtn').addEventListener('click', () => {
      const r = compute();
      if (onLog) onLog({
        Beam: support === 'cantilever' ? 'Cantilever' : 'Simply-Supported',
        Material: matKey,
        Span_m: L,
        Load_N: loadN,
        MaxMom_Nm: Number(r.mMax.toFixed(0)),
        Deflection_mm: Number(r.deltaMm.toFixed(2)),
        Stress_MPa: Number(r.sigmaMpa.toFixed(2)),
        FactorOfSafety: Number(r.fos.toFixed(2))
      });
    });

    draw();
    return ZCOER.canvas.bindLifecycle(draw);
  };
})(window);
