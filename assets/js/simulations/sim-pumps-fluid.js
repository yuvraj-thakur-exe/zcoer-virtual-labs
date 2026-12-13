/**
 * Simulation 11: Fluid Mechanics & Hydraulics — Bernoulli Venturi Meter & Reynolds Flow
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  const FLUIDS = {
    water: { name: 'Water (20 C, rho=998 kg/m^3)', rho: 998, mu: 0.001002 },
    oil: { name: 'Lubricating Oil (rho=880 kg/m^3)', rho: 880, mu: 0.065 },
    glycerin: { name: 'Glycerin Mix (rho=1120 kg/m^3)', rho: 1120, mu: 0.032 },
    air: { name: 'Dry Air (rho=1.225 kg/m^3)', rho: 1.225, mu: 1.81e-5 }
  };

  ZCOER.simulations.fluidBernoulli = function (container, onLog) {
    const reduceMotion = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let fluidKey = 'water', d1Mm = 120, d2Mm = 55, v1 = 1.6, phase = 0, rafId = null, running = !reduceMotion;

    container.innerHTML = `
      <div class="sim-shell">
        <div class="sim-controls">
          <div class="sim-group">
            <label class="sim-label-row" for="flFluid"><span>Working Fluid</span></label>
            <select id="flFluid" class="select">${Object.entries(FLUIDS).map(([k, f]) => `<option value="${k}">${f.name}</option>`).join('')}</select>
          </div>
          <div class="sim-group"><label class="sim-label-row" for="flD1"><span>Inlet Diameter (D1)</span><span id="flD1Val" class="sim-pill">${d1Mm} mm</span></label><input id="flD1" type="range" min="80" max="180" step="5" value="${d1Mm}" /></div>
          <div class="sim-group"><label class="sim-label-row" for="flD2"><span>Throat Diameter (D2)</span><span id="flD2Val" class="sim-pill">${d2Mm} mm</span></label><input id="flD2" type="range" min="25" max="${d1Mm - 10}" step="5" value="${d2Mm}" /></div>
          <div class="sim-group"><label class="sim-label-row" for="flV1"><span>Inlet Velocity (v1)</span><span id="flV1Val" class="sim-pill">${v1.toFixed(1)} m/s</span></label><input id="flV1" type="range" min="0.2" max="5.0" step="0.1" value="${v1}" /></div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button id="flPlayBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon(running ? 'pause' : 'play', 14)} ${running ? 'Pause Flow' : 'Resume Flow'}</button>
            <button id="flLogBtn" type="button" class="btn btn-success btn-sm" style="flex:1;">${ZCOER.icon('plus', 14)} Log Fluid Reading</button>
          </div>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div class="tel-label">Flow Rate (Q)</div><div id="flTelQ" class="tel-val">0 L/s</div></div>
            <div class="tel-cell"><div class="tel-label">Throat Vel (v2)</div><div id="flTelV2" class="tel-val">0 m/s</div></div>
            <div class="tel-cell"><div class="tel-label">Pressure Drop</div><div id="flTelDp" class="tel-val">0 kPa</div></div>
            <div class="tel-cell"><div class="tel-label">Reynolds (Re)</div><div id="flTelRe" class="tel-val">0</div></div>
          </div>
          <div id="flTrainerHost"></div>

          <div class="sim-card">
            <div class="sim-card-head">
              <strong style="font-size:14px;">Venturi Meter &amp; Piezometric Head Columns</strong>
              <span id="flBadge" class="badge badge-primary">Turbulent</span>
            </div>
            <canvas id="flCanvas" class="sim-canvas" style="height:290px;"></canvas>
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#flCanvas');
    const trainerHost = container.querySelector('#flTrainerHost');
    let trainer = null;

    const svg = ZCOER.bench.svg;
    trainer = ZCOER.bench.createInstrumentSetup(trainerHost, {
      title: 'Venturi Hydraulics Bench, U-Tube Manometer & Collecting Tank Stopwatch',
      hasStopwatch: true,
      viewBox: '0 0 820 205',
      maxHeight: 214,
      instructions: [
        'Click "1. Open Pump & Inlet Gate Valve" to flood Venturi pipe with working fluid.',
        'Click "2. Bleed & Zero Differential U-Tube Manometer" to eliminate air bubbles across P1-P2 taps.',
        'Click "3. Position Collecting Tank & Stopwatch" to measure discharge time & Q, then Verify & Start.'
      ],
      instruments: [
        { id: 'valve', label: 'Open Pump & Gate Valve', hint: `Flood ${fluidKey} at ${v1.toFixed(1)} m/s` },
        { id: 'manometer', label: 'Bleed U-Tube Manometer', hint: 'Zero differential pressure head' },
        { id: 'timer', label: 'Collecting Tank Stopwatch', hint: 'Time volumetric discharge rate' }
      ],
      renderArt: (st) => {
        const r = compute();
        const live = st.running;
        const armedV = st.armed.has('valve');
        const armedM = st.armed.has('manometer');
        const armedT = st.armed.has('timer');
        return `
          <g data-bk-inst-toggle="valve" style="cursor:pointer;">
            <circle cx="84" cy="96" r="28" fill="${armedV ? '#eff6ff' : '#f8fafc'}" stroke="${armedV ? '#1d4ed8' : '#94a3b8'}" stroke-width="2.2"/>
            <text x="84" y="93" text-anchor="middle" fill="#1d4ed8" font-size="10.5" font-weight="800">PUMP</text>
            <text x="84" y="108" text-anchor="middle" fill="#64748b" font-size="9">${v1.toFixed(1)} m/s</text>
            <polygon points="154,70 250,70 292,84 344,70 404,70 404,120 344,120 292,106 250,120 154,120" fill="${armedV ? '#e0f2fe' : '#f1f5f9'}" stroke="${armedV ? '#0284c7' : '#94a3b8'}" stroke-width="2"/>
            <text x="206" y="99" text-anchor="middle" fill="#0f172a" font-size="10" font-weight="800">D1=${d1Mm}mm</text>
            <text x="300" y="99" text-anchor="middle" fill="#0369a1" font-size="9.5" font-weight="800">d2=${r.effD2}</text>
          </g>
          <g data-bk-inst-toggle="manometer">
            ${svg.uManometer(444, 48, 'DIFF MANOMETER', live ? r.dpKpa * 0.7 : 0, live ? `${r.dpKpa.toFixed(2)} kPa` : (armedM ? '0.00 kPa' : 'AIR TRAP'), armedM)}
          </g>
          <g data-bk-inst-toggle="timer">
            ${svg.stopwatch(592, 58, 'FLOW TIMER', `${(st.elapsedSec || 0).toFixed(1)}s`, live && !st.timerHeld, armedT)}
          </g>
          <rect x="702" y="54" width="96" height="84" rx="8" fill="#0f172a" stroke="#334155" stroke-width="1.6"/>
          <text x="750" y="76" text-anchor="middle" fill="#94a3b8" font-size="9.5" font-weight="800">FLOW RATE Q</text>
          <text x="750" y="104" text-anchor="middle" fill="${live ? '#34d399' : '#64748b'}" font-family="JetBrains Mono, monospace" font-size="13.5" font-weight="800">${live ? `${r.qLs.toFixed(2)} L/s` : '--- L/s'}</text>
          <text x="750" y="124" text-anchor="middle" fill="#cbd5e1" font-size="9">${r.regime}</text>
        `;
      },
      tableTitle: 'Bernoulli Venturi & Manometer Observation Table',
      columns: ['Fluid', 'D1/D2 (mm)', 'Inlet v1', 'Throat v2', 'Flow Q (L/s)', 'dP (kPa)', 'Re'],
      readMeasurement: () => {
        const r = compute();
        return {
          cells: [fluidKey.toUpperCase(), `${d1Mm}/${r.effD2}`, v1.toFixed(1), r.v2.toFixed(2), r.qLs.toFixed(2), r.dpKpa.toFixed(2), Math.round(r.re)],
          log: { Fluid: fluidKey.toUpperCase(), D1_D2_mm: `${d1Mm}/${r.effD2}`, Q_Ls: Number(r.qLs.toFixed(2)), v2_ms: Number(r.v2.toFixed(2)), dP_kPa: Number(r.dpKpa.toFixed(2)), Re: Math.round(r.re), Regime: r.regime }
        };
      },
      onTick: () => drawFrame(),
      onLog,
      onStateChange: () => { if (!running) drawFrame(); }
    });

    function compute() {
      const f = FLUIDS[fluidKey];
      const effD2 = Math.min(d1Mm - 10, d2Mm);
      const a1 = Math.PI * Math.pow((d1Mm / 1000) / 2, 2);
      const a2 = Math.PI * Math.pow((effD2 / 1000) / 2, 2);
      const qM3s = a1 * v1;
      const v2 = qM3s / a2;
      const dpPa = 0.5 * f.rho * (v2 * v2 - v1 * v1);
      const dhM = dpPa / (Math.max(1, f.rho) * 9.81);
      const re = (f.rho * v2 * (effD2 / 1000)) / f.mu;
      const regime = re < 2100 ? 'Laminar' : (re < 4000 ? 'Transitional' : 'Turbulent');
      return { qLs: qM3s * 1000, v2, dpKpa: dpPa / 1000, dhM, re, regime, effD2 };
    }

    function drawFrame() {
      const r = compute();
      container.querySelector('#flTelQ').textContent = `${r.qLs.toFixed(2)} L/s`;
      container.querySelector('#flTelV2').textContent = `${r.v2.toFixed(2)} m/s`;
      container.querySelector('#flTelDp').textContent = `${r.dpKpa.toFixed(2)} kPa`;
      container.querySelector('#flTelRe').textContent = r.re >= 10000 ? r.re.toExponential(2) : Math.round(r.re);
      const badge = container.querySelector('#flBadge');
      badge.textContent = `${r.regime} Flow`;
      badge.className = `badge ${r.regime === 'Laminar' ? 'badge-success' : (r.regime === 'Transitional' ? 'badge-warning' : 'badge-primary')}`;

      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 700, 340);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);

      const cy = 225;
      const r1px = (d1Mm / 180) * 58;
      const r2px = (r.effD2 / 180) * 58;

      // Piezometer columns (H1 higher at inlet, H2 lower at throat)
      const col1X = 165, col2X = 350;
      const h1Px = 115;
      const dropPx = Math.min(88, Math.max(8, (r.dpKpa / 35) * 90));
      const h2Px = h1Px - dropPx;

      [ [col1X, h1Px, `h1 (P1)`], [col2X, h2Px, `h2 (P2)`] ].forEach(([cx, hPx, lbl]) => {
        ctx.strokeStyle = pal.grid; ctx.lineWidth = 2;
        ctx.strokeRect(cx - 12, cy - r1px - 135, 24, 135);
        ctx.fillStyle = fluidKey === 'oil' ? 'rgba(245,158,11,0.5)' : 'rgba(56,189,248,0.52)';
        ctx.fillRect(cx - 10, cy - (cx === col1X ? r1px : r2px) - hPx, 20, hPx);
        ctx.fillStyle = pal.muted; ctx.font = '600 11px Cascadia Mono, monospace';
        ctx.fillText(lbl, cx - 22, cy - r1px - 142);
      });

      // Venturi tube silhouette
      const xStart = 55, xConv1 = 220, xThroat = 320, xDiv1 = 380, xEnd = 645;
      ctx.fillStyle = isDark ? 'rgba(30, 58, 138, 0.36)' : 'rgba(59, 130, 246, 0.14)';
      ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(xStart, cy - r1px);
      ctx.lineTo(xConv1, cy - r1px);
      ctx.lineTo(xThroat, cy - r2px);
      ctx.lineTo(xDiv1, cy - r2px);
      ctx.lineTo(485, cy - r1px);
      ctx.lineTo(xEnd, cy - r1px);
      ctx.lineTo(xEnd, cy + r1px);
      ctx.lineTo(485, cy + r1px);
      ctx.lineTo(xDiv1, cy + r2px);
      ctx.lineTo(xThroat, cy + r2px);
      ctx.lineTo(xConv1, cy + r1px);
      ctx.lineTo(xStart, cy + r1px);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Animated tracer particles
      if (running) phase = (phase + v1 * 1.4) % 580;
      ctx.fillStyle = '#10b981';
      for (let lane = -2; lane <= 2; lane++) {
        for (let p = 0; p < 5; p++) {
          const u = ((p * 116 + phase) % 580) / 580;
          const x = xStart + 10 + u * (xEnd - xStart - 20);
          let localR = r1px;
          if (x > xConv1 && x <= xThroat) localR = r1px - ((x - xConv1) / (xThroat - xConv1)) * (r1px - r2px);
          else if (x > xThroat && x <= xDiv1) localR = r2px;
          else if (x > xDiv1 && x <= 485) localR = r2px + ((x - xDiv1) / (485 - xDiv1)) * (r1px - r2px);
          const jitter = r.regime === 'Laminar' ? 0 : Math.sin(u * 35 + lane) * 3.5;
          const py = cy + (lane / 3.1) * localR * 0.8 + jitter;
          ctx.beginPath(); ctx.arc(x, py, 3, 0, Math.PI * 2); ctx.fill();
        }
      }

      ctx.fillStyle = pal.fg; ctx.font = '700 12px Cascadia Mono, monospace';
      ctx.fillText(`dH = ${(r.dhM * 1000).toFixed(1)} mm (${fluidKey.toUpperCase()})`, 415, 58);
      if (running) {
        rafId = requestAnimationFrame(drawFrame);
      } else {
        rafId = null;
      }
    }

    const d2Input = container.querySelector('#flD2');
    const playBtn = container.querySelector('#flPlayBtn');
    const unbind = ZCOER.canvas.bindLifecycle(() => { if (!running) drawFrame(); });

    container.querySelector('#flFluid').addEventListener('change', (e) => { fluidKey = e.target.value; if (trainer) trainer.updateArt(); if (!running) drawFrame(); });
    container.querySelector('#flD1').addEventListener('input', (e) => {
      d1Mm = Number(e.target.value);
      container.querySelector('#flD1Val').textContent = `${d1Mm} mm`;
      const maxD2 = d1Mm - 10;
      d2Input.max = String(maxD2);
      if (d2Mm > maxD2) {
        d2Mm = maxD2;
        d2Input.value = String(d2Mm);
        container.querySelector('#flD2Val').textContent = `${d2Mm} mm`;
      }
      if (trainer) trainer.updateArt();
      if (!running) drawFrame();
    });
    d2Input.addEventListener('input', (e) => { d2Mm = Number(e.target.value); container.querySelector('#flD2Val').textContent = `${d2Mm} mm`; if (trainer) trainer.updateArt(); if (!running) drawFrame(); });
    container.querySelector('#flV1').addEventListener('input', (e) => { v1 = Number(e.target.value); container.querySelector('#flV1Val').textContent = `${v1.toFixed(1)} m/s`; if (trainer) trainer.updateArt(); if (!running) drawFrame(); });
    playBtn.addEventListener('click', () => {
      running = !running;
      playBtn.innerHTML = `${ZCOER.icon(running ? 'pause' : 'play', 14)} ${running ? 'Pause Flow' : 'Resume Flow'}`;
      if (running) drawFrame();
      else if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    });
    container.querySelector('#flLogBtn').addEventListener('click', () => {
      if (!trainer.takeReading()) trainer.renderAll();
    });

    drawFrame();
    return () => { running = false; if (rafId) cancelAnimationFrame(rafId); unbind(); };
  };
})(window);
