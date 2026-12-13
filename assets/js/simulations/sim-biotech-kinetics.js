/**
 * Simulation 17: Biotechnology & Biomedical — Michaelis-Menten Enzyme Kinetics & Logistic Growth
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  ZCOER.simulations.biotechKinetics = function (container, onLog, initPreset) {
    let mode = (initPreset && initPreset.mode) || 'enzyme';
    let vMax = 80, km = 15, subS = 20;
    let rRate = 0.65, carryK = 1000, n0 = 25;

    container.innerHTML = `
      <div class="sim-shell">
        <div class="sim-controls">
          <div class="sim-group">
            <label class="sim-label-row" for="bioMode"><span>Biotech Module</span></label>
            <select id="bioMode" class="select">
              <option value="enzyme" ${mode === 'enzyme' ? 'selected' : ''}>Michaelis-Menten Enzyme Kinetics</option>
              <option value="growth" ${mode === 'growth' ? 'selected' : ''}>Microbial Logistic Population Growth</option>
            </select>
          </div>
          <div id="enzCtrls" class="sim-group" style="gap:11px;">
            <div class="sim-group"><label class="sim-label-row" for="bioV"><span>V_max (umol/min)</span><span id="bioVVal" class="sim-pill">${vMax}</span></label><input id="bioV" type="range" min="20" max="150" step="5" value="${vMax}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="bioK"><span>Michaelis Km (mM)</span><span id="bioKVal" class="sim-pill">${km}</span></label><input id="bioK" type="range" min="5" max="60" step="2" value="${km}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="bioS"><span>Substrate [S] (mM)</span><span id="bioSVal" class="sim-pill">${subS}</span></label><input id="bioS" type="range" min="2" max="100" step="2" value="${subS}" /></div>
          </div>
          <div id="grwCtrls" class="sim-group" style="display:none; gap:11px;">
            <div class="sim-group"><label class="sim-label-row" for="bioR"><span>Intrinsic Rate (r/hr)</span><span id="bioRVal" class="sim-pill">${rRate.toFixed(2)}</span></label><input id="bioR" type="range" min="0.2" max="1.4" step="0.05" value="${rRate}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="bioCap"><span>Carrying Cap (K)</span><span id="bioCapVal" class="sim-pill">${carryK}</span></label><input id="bioCap" type="range" min="200" max="2000" step="100" value="${carryK}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="bioN"><span>Inoculum (N0)</span><span id="bioNVal" class="sim-pill">${n0}</span></label><input id="bioN" type="range" min="5" max="200" step="5" value="${n0}" /></div>
          </div>
          <button id="bioLogBtn" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Log Biotech Run</button>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div id="bioT1L" class="tel-label">Velocity V0</div><div id="bioT1" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="bioT2L" class="tel-label">% Saturation</div><div id="bioT2" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="bioT3L" class="tel-label">Km Anchor</div><div id="bioT3" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="bioT4L" class="tel-label">1 / V0</div><div id="bioT4" class="tel-val">0</div></div>
          </div>
          <div id="bioTrainerHost"></div>

          <div class="sim-card">
            <div class="sim-card-head"><strong id="bioTitle" style="font-size:14px;">Michaelis-Menten Hyperbolic Saturation Curve V0 vs [S]</strong><span id="bioBadge" class="badge badge-primary">Biochemistry</span></div>
            <canvas id="bioCanvas" class="sim-canvas" style="height:290px;"></canvas>
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#bioCanvas');
    const trainerHost = container.querySelector('#bioTrainerHost');
    let trainer = null;

    function buildBioTrainer() {
      const svg = ZCOER.bench.svg;
      const isEnz = mode === 'enzyme';
      trainer = ZCOER.bench.createInstrumentSetup(trainerHost, {
        title: isEnz ? 'Quartz Cuvette, UV-Vis Spectrophotometer & Assay Stopwatch' : 'Shaker Incubator, OD600 Probe & Growth Stopwatch Bench',
        hasStopwatch: true,
        viewBox: '0 0 820 205',
        maxHeight: 214,
        instructions: [
          'Click "1. Prepare Sample Quartz Cuvette" with substrate / bacterial inoculum.',
          'Click "2. Blank & Zero UV-Vis Spectrophotometer" at 405nm / 600nm.',
          'Click "3. Arm Incubation Stopwatch", then Verify Instruments -> Start Assay -> Take Reading.'
        ],
        instruments: [
          { id: 'cuvette', label: isEnz ? 'Prepare Sample Cuvette' : 'Load Inoculum Bioreactor', hint: isEnz ? `[S]=${subS}mM` : `N0=${n0}, r=${rRate}/hr` },
          { id: 'spectro', label: isEnz ? 'Zero 405nm Spectrophotometer' : 'Zero OD600 Colorimeter', hint: 'Calibrate optical blank (OD=0.00)' },
          { id: 'timer', label: 'Assay Incubation Stopwatch', hint: 'Time reaction / doubling rate' }
        ],
        renderArt: (st) => {
          const live = st.running;
          const v0 = (vMax * subS) / (km + subS);
          const dbl = Math.LN2 / rRate;
          const aC = st.armed.has('cuvette'), aS = st.armed.has('spectro'), aT = st.armed.has('timer');
          return `
            <g data-bk-inst-toggle="cuvette" style="cursor:pointer;">
              <rect x="48" y="54" width="136" height="92" rx="8" fill="${aC ? '#ecfdf5' : '#f8fafc'}" stroke="${aC ? '#059669' : '#94a3b8'}" stroke-width="2"/>
              <text x="116" y="80" text-anchor="middle" fill="#047857" font-size="10.5" font-weight="800">${isEnz ? 'QUARTZ CUVETTE' : 'BIOREACTOR'}</text>
              <text x="116" y="102" text-anchor="middle" fill="#0f172a" font-size="10">${isEnz ? `[S] = ${subS} mM` : `N0=${n0}, K=${carryK}`}</text>
              <text x="116" y="128" text-anchor="middle" fill="${aC ? '#047857' : '#64748b'}" font-size="9" font-weight="700">${aC ? 'SAMPLE LOADED' : 'CLICK TO LOAD'}</text>
            </g>
            <g data-bk-inst-toggle="spectro">
              ${svg.profilerUnit(222, 54, 240, isEnz ? 'UV-VIS 405nm SPECTRO' : 'OD600 TURBIDITY SENSOR', live ? (isEnz ? `V0 = ${v0.toFixed(1)}` : `td = ${dbl.toFixed(2)} hr`) : (aS ? 'BLANK 0.000' : 'UNCALIBRATED'), isEnz ? `Km=${km}mM | Vmax=${vMax}` : `Growth r=${rRate}/hr`, aS, live)}
            </g>
            <g data-bk-inst-toggle="timer">
              ${svg.stopwatch(512, 58, 'ASSAY TIMER', `${(st.elapsedSec || 0).toFixed(1)}s`, live && !st.timerHeld, aT)}
            </g>
            <rect x="646" y="56" width="138" height="82" rx="8" fill="#0f172a" stroke="#334155" stroke-width="1.6"/>
            <text x="715" y="78" text-anchor="middle" fill="#94a3b8" font-size="9.5" font-weight="800">${isEnz ? '1 / V0 RECIPROCAL' : 'SATURATION'}</text>
            <text x="715" y="106" text-anchor="middle" fill="${live ? '#34d399' : '#64748b'}" font-family="JetBrains Mono, monospace" font-size="13.5" font-weight="800">${live ? (isEnz ? (1 / v0).toFixed(4) : `${((n0 / carryK) * 100).toFixed(1)}%`) : '---'}</text>
            <text x="715" y="124" text-anchor="middle" fill="#cbd5e1" font-size="9">Wet-Lab Bench</text>
          `;
        },
        tableTitle: isEnz ? 'Enzyme Substrate Velocity Observation Table' : 'Microbial Growth Doubling Observation Table',
        columns: isEnz ? ['Vmax', 'Km (mM)', '[S] (mM)', 'Velocity V0', '1/V0'] : ['Rate r', 'Cap K', 'N0', 'Doubling td (hr)'],
        readMeasurement: () => {
          if (isEnz) {
            const v0 = (vMax * subS) / (km + subS);
            return { cells: [vMax, km, subS, v0.toFixed(2), (1 / v0).toFixed(4)], log: { Mode: 'Michaelis-Menten', Vmax: vMax, Km: km, Substrate_S: subS, V0: Number(v0.toFixed(2)) } };
          }
          const dbl = (Math.LN2 / rRate).toFixed(2);
          return { cells: [rRate.toFixed(2), carryK, n0, dbl], log: { Mode: 'Logistic-Growth', r: rRate, Capacity_K: carryK, Inoculum_N0: n0, Doubling_hr: Number(dbl) } };
        },
        onLog,
        onStateChange: () => render()
      });
    }

    function render() {
      const isEnz = mode === 'enzyme';
      container.querySelector('#enzCtrls').style.display = isEnz ? 'flex' : 'none';
      container.querySelector('#grwCtrls').style.display = isEnz ? 'none' : 'flex';
      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 700, 290);
      if (trainer) trainer.updateArt();
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);

      const pad = { l: 56, r: 26, t: 28, b: 36 };
      const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;
      ctx.strokeStyle = pal.grid; ctx.lineWidth = 1;
      for (let i = 0; i <= 5; i++) {
        const y = pad.t + (i / 5) * plotH;
        ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + plotW, y); ctx.stroke();
      }

      if (isEnz) {
        const v0 = (vMax * subS) / (km + subS);
        const sat = (v0 / vMax) * 100;
        container.querySelector('#bioT1L').textContent = 'Velocity V0'; container.querySelector('#bioT1').textContent = `${v0.toFixed(1)} uM/m`;
        container.querySelector('#bioT2L').textContent = 'Saturation'; container.querySelector('#bioT2').textContent = `${sat.toFixed(1)} %`;
        container.querySelector('#bioT3L').textContent = 'Half Vmax ([S]=Km)'; container.querySelector('#bioT3').textContent = `${(vMax / 2).toFixed(1)}`;
        container.querySelector('#bioT4L').textContent = 'Lineweaver 1/V0'; container.querySelector('#bioT4').textContent = (1 / v0).toFixed(4);
        container.querySelector('#bioTitle').textContent = 'Michaelis-Menten Saturation Curve V0 vs [S]';
        container.querySelector('#bioBadge').textContent = subS >= km ? 'Approaching Vmax' : 'First-Order Slope';

        // Vmax asymptote
        ctx.setLineDash([5, 4]); ctx.strokeStyle = '#10b981';
        const yVmax = pad.t + plotH * 0.1;
        ctx.beginPath(); ctx.moveTo(pad.l, yVmax); ctx.lineTo(pad.l + plotW, yVmax); ctx.stroke(); ctx.setLineDash([]);

        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.8; ctx.beginPath();
        const maxS = 100;
        for (let i = 0; i <= 140; i++) {
          const s = (i / 140) * maxS;
          const vel = (vMax * s) / (km + s);
          const px = pad.l + (s / maxS) * plotW, py = pad.t + plotH - (vel / vMax) * (plotH * 0.9);
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();

        const cx = pad.l + (subS / maxS) * plotW, cy = pad.t + plotH - (v0 / vMax) * (plotH * 0.9);
        ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = pal.fg; ctx.font = '700 11px Cascadia Mono, monospace';
        ctx.fillText(`([S]=${subS}, V0=${v0.toFixed(1)})`, Math.min(cx + 8, W - 140), Math.max(pad.t + 16, cy - 8));
      } else {
        const doublings = Math.LN2 / rRate;
        const inflectionT = Math.log((carryK - n0) / n0) / rRate;
        container.querySelector('#bioT1L').textContent = 'Carrying Cap K'; container.querySelector('#bioT1').textContent = carryK;
        container.querySelector('#bioT2L').textContent = 'Doubling Time'; container.querySelector('#bioT2').textContent = `${doublings.toFixed(2)} hr`;
        container.querySelector('#bioT3L').textContent = 'Inflection (K/2)'; container.querySelector('#bioT3').textContent = `${Math.max(0, inflectionT).toFixed(1)} hr`;
        container.querySelector('#bioT4L').textContent = 'Phase Mode'; container.querySelector('#bioT4').textContent = 'Sigmoid Logistic';
        container.querySelector('#bioTitle').textContent = 'Microbial Population N(t) Logistic Curve (Lag -> Log -> Stationary)';
        container.querySelector('#bioBadge').textContent = `r = ${rRate.toFixed(2)} /hr`;

        ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.8; ctx.beginPath();
        const tMax = 16;
        for (let i = 0; i <= 140; i++) {
          const t = (i / 140) * tMax;
          const nt = carryK / (1 + ((carryK - n0) / n0) * Math.exp(-rRate * t));
          const px = pad.l + (t / tMax) * plotW, py = pad.t + plotH - (nt / carryK) * (plotH * 0.92);
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.fillStyle = pal.muted; ctx.font = '11.5px Cascadia Mono, monospace';
        ctx.fillText(`N(t) = K / (1 + ((K-N0)/N0) * e^-rt) | Peak growth at t=${Math.max(0, inflectionT).toFixed(1)} hr`, pad.l, H - 12);
      }
    }

    container.querySelector('#bioMode').addEventListener('change', (e) => { mode = e.target.value; buildBioTrainer(); render(); });
    container.querySelector('#bioV').addEventListener('input', (e) => { vMax = Number(e.target.value); container.querySelector('#bioVVal').textContent = vMax; render(); });
    container.querySelector('#bioK').addEventListener('input', (e) => { km = Number(e.target.value); container.querySelector('#bioKVal').textContent = km; render(); });
    container.querySelector('#bioS').addEventListener('input', (e) => { subS = Number(e.target.value); container.querySelector('#bioSVal').textContent = subS; render(); });
    container.querySelector('#bioR').addEventListener('input', (e) => { rRate = Number(e.target.value); container.querySelector('#bioRVal').textContent = rRate.toFixed(2); render(); });
    container.querySelector('#bioCap').addEventListener('input', (e) => { carryK = Number(e.target.value); container.querySelector('#bioCapVal').textContent = carryK; render(); });
    container.querySelector('#bioN').addEventListener('input', (e) => { n0 = Number(e.target.value); container.querySelector('#bioNVal').textContent = n0; render(); });
    container.querySelector('#bioLogBtn').addEventListener('click', () => {
      if (!trainer.takeReading()) trainer.renderAll();
    });

    buildBioTrainer();
    render();
    return ZCOER.canvas.bindLifecycle(render);
  };
})(window);
