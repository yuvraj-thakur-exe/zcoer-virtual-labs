/**
 * Simulation 15: Signals, DSP Modulation (AM/FM/BPSK) & 2nd-Order Control Step Response
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  ZCOER.simulations.signalDsp = function (container, onLog, initPreset) {
    let mode = (initPreset && initPreset.mode) || 'control';
    let zeta = 0.35, wn = 4.5;
    let modType = (initPreset && initPreset.modType) || 'AM', modIndex = 0.8, fcHz = 12;

    container.innerHTML = `
      <div class="sim-shell">
        <div class="sim-controls">
          <div class="sim-group">
            <label class="sim-label-row" for="sigMode"><span>Signals / Control Mode</span></label>
            <select id="sigMode" class="select">
              <option value="control" ${mode === 'control' ? 'selected' : ''}>2nd-Order Control System Step Response</option>
              <option value="mod" ${mode === 'mod' ? 'selected' : ''}>AM / FM / BPSK Signal Modulation Scope</option>
            </select>
          </div>
          <div id="ctrlGroup" class="sim-group" style="gap:11px;">
            <div class="sim-group"><label class="sim-label-row" for="sigZ"><span>Damping Ratio (&zeta;)</span><span id="sigZVal" class="sim-pill">${zeta.toFixed(2)}</span></label><input id="sigZ" type="range" min="0.05" max="1.6" step="0.05" value="${zeta}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="sigW"><span>Natural Freq (&omega;n)</span><span id="sigWVal" class="sim-pill">${wn.toFixed(1)} rad/s</span></label><input id="sigW" type="range" min="1.5" max="10.0" step="0.5" value="${wn}" /></div>
          </div>
          <div id="modGroup" class="sim-group" style="display:none; gap:11px;">
            <div class="sim-group">
              <label class="sim-label-row" for="sigModType"><span>Modulation Scheme</span></label>
              <select id="sigModType" class="select">
                <option value="AM" ${modType === 'AM' ? 'selected' : ''}>Amplitude Modulation (AM)</option>
                <option value="FM" ${modType === 'FM' ? 'selected' : ''}>Frequency Modulation (FM)</option>
                <option value="BPSK" ${modType === 'BPSK' ? 'selected' : ''}>Binary Phase-Shift Keying (5G BPSK)</option>
              </select>
            </div>
            <div class="sim-group"><label class="sim-label-row" for="sigM"><span>Modulation Index</span><span id="sigMVal" class="sim-pill">${modIndex.toFixed(2)}</span></label><input id="sigM" type="range" min="0.2" max="1.5" step="0.05" value="${modIndex}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="sigFc"><span>Carrier Cycles (f_c)</span><span id="sigFcVal" class="sim-pill">${fcHz}</span></label><input id="sigFc" type="range" min="6" max="24" step="1" value="${fcHz}" /></div>
          </div>
          <button id="sigLogBtn" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Log Signal Metrics</button>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div id="sgT1L" class="tel-label">Damping Regime</div><div id="sgT1" class="tel-val">Underdamped</div></div>
            <div class="tel-cell"><div id="sgT2L" class="tel-label">Overshoot (%Mp)</div><div id="sgT2" class="tel-val">0 %</div></div>
            <div class="tel-cell"><div id="sgT3L" class="tel-label">Settling Time (2%)</div><div id="sgT3" class="tel-val">0 s</div></div>
            <div class="tel-cell"><div id="sgT4L" class="tel-label">Peak Time (tp)</div><div id="sgT4" class="tel-val">0 s</div></div>
          </div>
          <div id="sigTrainerHost"></div>

          <div class="sim-card">
            <div class="sim-card-head"><strong id="sigTitle" style="font-size:14px;">Unit Step Response y(t)</strong><span id="sigBadge" class="badge badge-primary">Transfer Function</span></div>
            <canvas id="sigCanvas" class="sim-canvas" style="height:290px;"></canvas>
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#sigCanvas');
    const trainerHost = container.querySelector('#sigTrainerHost');
    let trainer = null;

    function buildSigTrainer() {
      const svg = ZCOER.bench.svg;
      const isCtrl = mode === 'control';
      trainer = ZCOER.bench.createInstrumentSetup(trainerHost, {
        title: isCtrl ? '2nd-Order Step Generator & Dual-Channel DSO Capture Bench' : `${modType} RF Modulator & Benchtop Spectrum DSO Monitor`,
        viewBox: '0 0 820 205',
        maxHeight: 214,
        instructions: [
          'Click "1. Arm Function / RF Signal Source" to initialize baseband / step stimulus.',
          'Click "2. Calibrate DSO Timebase & Scale" on CH1/CH2 channels.',
          'Click "3. Lock Edge Trigger Level", then Verify Instruments -> Start Capture -> Take Reading.'
        ],
        instruments: [
          { id: 'gen', label: isCtrl ? 'Enable Step u(t) Generator' : `Set ${modType} Carrier Generator`, hint: isCtrl ? `wn=${wn}, zeta=${zeta}` : `fc=${fcHz}Hz, m=${modIndex}` },
          { id: 'probe', label: 'Calibrate DSO Timebase', hint: 'Set 2 ms/div vertical probe gain' },
          { id: 'trigger', label: 'Lock DSO Trigger Level', hint: 'Stabilize envelope / overshoot trace' }
        ],
        renderArt: (st) => {
          const live = st.running;
          const mp = zeta < 1 ? Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta)) * 100 : 0;
          const aG = st.armed.has('gen'), aP = st.armed.has('probe'), aT = st.armed.has('trigger');
          return `
            <g data-bk-inst-toggle="gen" style="cursor:pointer;">
              <rect x="52" y="56" width="166" height="90" rx="8" fill="${aG ? '#eff6ff' : '#f8fafc'}" stroke="${aG ? '#1d4ed8' : '#94a3b8'}" stroke-width="2"/>
              <text x="135" y="82" text-anchor="middle" fill="#1d4ed8" font-size="10.5" font-weight="800">${isCtrl ? 'STEP STIMULUS u(t)' : `${modType} SYNTHESIZER`}</text>
              <text x="135" y="104" text-anchor="middle" fill="#0f172a" font-size="10">${isCtrl ? `wn=${wn} rad/s, zeta=${zeta}` : `Carrier ${fcHz}Hz | m=${modIndex}`}</text>
              <text x="135" y="128" text-anchor="middle" fill="${aG ? '#15803d' : '#64748b'}" font-size="9" font-weight="700">${aG ? 'SOURCE ARMED' : 'CLICK TO ARM'}</text>
            </g>
            <g data-bk-inst-toggle="probe">
              ${svg.profilerUnit(264, 56, 206, 'DSO CHANNEL & TIMEBASE', aP ? 'CH1/CH2 2ms/div' : 'UNSET', '1x/10x Attenuator Calibrated', aP, live)}
            </g>
            <g data-bk-inst-toggle="trigger">
              ${svg.profilerUnit(516, 56, 246, 'DIGITAL STORAGE OSCILLOSCOPE', live ? (isCtrl ? `%Mp = ${mp.toFixed(1)}%` : `${modType} LOCKED`) : (aT ? 'TRIG ARMED' : 'CLICK TRIGGER'), isCtrl ? `ts = ${(4 / (Math.min(zeta, 1.2) * wn)).toFixed(2)} s` : `Mod Index m = ${modIndex}`, aT, live)}
            </g>
          `;
        },
        tableTitle: isCtrl ? 'Control Step Response Observation Table' : 'Modulation & Carrier Observation Table',
        columns: isCtrl ? ['Zeta', 'Omega_n (rad/s)', '%Mp Overshoot', 'Settling ts (s)'] : ['Scheme', 'Mod Index', 'Carrier fc (Hz)', 'Envelope'],
        readMeasurement: () => {
          if (isCtrl) {
            const mp = zeta < 1 ? Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta)) * 100 : 0;
            const ts = (4 / (Math.min(zeta, 1.2) * wn)).toFixed(2);
            return { cells: [zeta.toFixed(2), wn.toFixed(1), `${mp.toFixed(1)}%`, `${ts} s`], log: { Mode: '2nd-Order-Step', Zeta: zeta, Wn: wn, Overshoot_Pct: Number(mp.toFixed(1)), Settling_s: Number(ts) } };
          }
          const env = modType === 'AM' ? (modIndex > 1 ? 'Overmodulated' : 'Clean AM') : 'Constant Env';
          return { cells: [modType, modIndex.toFixed(2), fcHz, env], log: { Mode: `Modulation-${modType}`, Index: modIndex, CarrierCycles: fcHz } };
        },
        onLog,
        onStateChange: () => render()
      });
    }

    function stepValue(t) {
      if (t <= 0) return 0;
      if (zeta < 0.999) {
        const wd = wn * Math.sqrt(1 - zeta * zeta);
        const phi = Math.atan2(Math.sqrt(1 - zeta * zeta), zeta);
        return 1 - (Math.exp(-zeta * wn * t) / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * t + phi);
      }
      if (Math.abs(zeta - 1) <= 0.02) {
        return 1 - Math.exp(-wn * t) * (1 + wn * t);
      }
      const s1 = -wn * (zeta - Math.sqrt(zeta * zeta - 1));
      const s2 = -wn * (zeta + Math.sqrt(zeta * zeta - 1));
      return 1 + (s1 * Math.exp(s2 * t) - s2 * Math.exp(s1 * t)) / (s2 - s1);
    }

    function render() {
      const isCtrl = mode === 'control';
      container.querySelector('#ctrlGroup').style.display = isCtrl ? 'flex' : 'none';
      container.querySelector('#modGroup').style.display = isCtrl ? 'none' : 'flex';
      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 700, 290);
      if (trainer) trainer.updateArt();
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);

      const pad = { l: 54, r: 24, t: 28, b: 36 };
      const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;

      ctx.strokeStyle = pal.grid; ctx.lineWidth = 1;
      for (let i = 0; i <= 5; i++) {
        const y = pad.t + (i / 5) * plotH;
        ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + plotW, y); ctx.stroke();
      }

      if (isCtrl) {
        const regime = zeta < 0.98 ? 'Underdamped' : (zeta <= 1.02 ? 'Critically Damped' : 'Overdamped');
        const mp = zeta < 1 ? Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta)) * 100 : 0;
        const ts = 4 / (Math.min(zeta, 1.2) * wn);
        const tp = zeta < 1 ? Math.PI / (wn * Math.sqrt(1 - zeta * zeta)) : 0;

        container.querySelector('#sgT1L').textContent = 'Regime'; container.querySelector('#sgT1').textContent = regime;
        container.querySelector('#sgT2L').textContent = 'Overshoot %Mp'; container.querySelector('#sgT2').textContent = `${mp.toFixed(1)} %`;
        container.querySelector('#sgT3L').textContent = 'Settling (2%)'; container.querySelector('#sgT3').textContent = `${ts.toFixed(2)} s`;
        container.querySelector('#sgT4L').textContent = 'Peak Time tp'; container.querySelector('#sgT4').textContent = tp ? `${tp.toFixed(2)} s` : 'No Peak';
        container.querySelector('#sigTitle').textContent = '2nd-Order Closed-Loop Unit Step Response y(t)';
        container.querySelector('#sigBadge').textContent = `zeta = ${zeta.toFixed(2)}`;

        const yMax = 1.9;
        const yRef = pad.t + plotH - (1.0 / yMax) * plotH;
        ctx.setLineDash([5, 4]); ctx.strokeStyle = '#10b981'; ctx.beginPath(); ctx.moveTo(pad.l, yRef); ctx.lineTo(pad.l + plotW, yRef); ctx.stroke(); ctx.setLineDash([]);

        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.8; ctx.beginPath();
        const tSpan = 4.0;
        for (let i = 0; i <= 180; i++) {
          const t = (i / 180) * tSpan;
          const x = pad.l + (i / 180) * plotW, y = pad.t + plotH - (stepValue(t) / yMax) * plotH;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.fillStyle = pal.muted; ctx.font = '11.5px Cascadia Mono, monospace';
        ctx.fillText('Target Unit Step r(t)=1.0 | G(s) = wn^2 / (s^2 + 2*zeta*wn*s + wn^2)', pad.l, H - 12);
      } else {
        container.querySelector('#sgT1L').textContent = 'Scheme'; container.querySelector('#sgT1').textContent = modType;
        container.querySelector('#sgT2L').textContent = 'Mod Index'; container.querySelector('#sgT2').textContent = modIndex.toFixed(2);
        container.querySelector('#sgT3L').textContent = 'Carrier Cycles'; container.querySelector('#sgT3').textContent = `${fcHz} Hz`;
        container.querySelector('#sgT4L').textContent = 'Envelope'; container.querySelector('#sgT4').textContent = modType === 'AM' ? (modIndex > 1 ? 'Overmodulated' : 'Clean AM') : 'Constant';
        container.querySelector('#sigTitle').textContent = `${modType} Modulated Carrier & Baseband Signal`;
        container.querySelector('#sigBadge').textContent = 'RF / DSP Scope';

        const midY = pad.t + plotH / 2, amp = plotH * 0.4;
        // Baseband faint
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.7)'; ctx.lineWidth = 1.6; ctx.beginPath();
        for (let i = 0; i <= 260; i++) {
          const t = i / 260;
          const bit = Math.floor(t * 4) % 2 === 0 ? 1 : -1;
          const mVal = modType === 'BPSK' ? bit : Math.sin(2 * Math.PI * 2 * t);
          const x = pad.l + t * plotW, y = midY - mVal * amp * 0.55;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Carrier modulated wave
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.1; ctx.beginPath();
        for (let i = 0; i <= 320; i++) {
          const t = i / 320;
          let yv = 0;
          if (modType === 'AM') yv = (1 + modIndex * Math.sin(2 * Math.PI * 2 * t)) * Math.sin(2 * Math.PI * fcHz * t) * 0.55;
          else if (modType === 'FM') yv = Math.sin(2 * Math.PI * fcHz * t + modIndex * 4 * Math.sin(2 * Math.PI * 2 * t)) * 0.85;
          else {
            const bit = Math.floor(t * 4) % 2 === 0 ? 1 : -1;
            yv = bit * Math.sin(2 * Math.PI * fcHz * t) * 0.85;
          }
          const x = pad.l + t * plotW, y = midY - yv * amp;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.fillStyle = pal.muted; ctx.font = '11.5px Cascadia Mono, monospace';
        ctx.fillText('Amber: Baseband Message | Cyan: Modulated Waveform', pad.l, H - 12);
      }
    }

    container.querySelector('#sigMode').addEventListener('change', (e) => { mode = e.target.value; buildSigTrainer(); render(); });
    container.querySelector('#sigZ').addEventListener('input', (e) => { zeta = Number(e.target.value); container.querySelector('#sigZVal').textContent = zeta.toFixed(2); render(); });
    container.querySelector('#sigW').addEventListener('input', (e) => { wn = Number(e.target.value); container.querySelector('#sigWVal').textContent = `${wn.toFixed(1)} rad/s`; render(); });
    container.querySelector('#sigModType').addEventListener('change', (e) => { modType = e.target.value; render(); });
    container.querySelector('#sigM').addEventListener('input', (e) => { modIndex = Number(e.target.value); container.querySelector('#sigMVal').textContent = modIndex.toFixed(2); render(); });
    container.querySelector('#sigFc').addEventListener('input', (e) => { fcHz = Number(e.target.value); container.querySelector('#sigFcVal').textContent = fcHz; render(); });
    container.querySelector('#sigLogBtn').addEventListener('click', () => {
      if (!trainer.takeReading()) trainer.renderAll();
    });

    buildSigTrainer();
    render();
    return ZCOER.canvas.bindLifecycle(render);
  };
})(window);
