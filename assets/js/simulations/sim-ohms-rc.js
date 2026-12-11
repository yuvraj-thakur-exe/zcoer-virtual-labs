/**
 * Simulation 3: Ohm's Law, RC Transients & Series RLC Resonance Studio
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  ZCOER.simulations.ohmsRc = function (container, onLog, initPreset) {
    let mode = (initPreset && initPreset.mode) || 'rlc-series', vs = 12, rOhm = 220, cUf = 10, lMh = 25, freqHz = 318;

    container.innerHTML = `
      <div class="sim-shell">
        <div class="sim-controls">
          <div class="sim-group">
            <label class="sim-label-row" for="elecMode"><span>Analysis Mode</span></label>
            <select id="elecMode" class="select">
              <option value="rlc-series" ${mode === 'rlc-series' ? 'selected' : ''}>Series RLC AC Resonance Analyzer</option>
              <option value="rc-charge" ${mode === 'rc-charge' ? 'selected' : ''}>RC Step Charging Oscilloscope</option>
              <option value="rc-discharge" ${mode === 'rc-discharge' ? 'selected' : ''}>RC Discharging Oscilloscope</option>
              <option value="ohms-dc" ${mode === 'ohms-dc' ? 'selected' : ''}>DC Ohm's Law V-I Linearity</option>
            </select>
          </div>
          <div class="sim-group">
            <label class="sim-label-row" for="vsSlider"><span>Supply Voltage (V_s)</span><span id="vsVal" class="sim-pill">${vs} V</span></label>
            <input id="vsSlider" type="range" min="1" max="24" step="0.5" value="${vs}" />
          </div>
          <div class="sim-group">
            <label class="sim-label-row" for="rSlider"><span>Resistance (R)</span><span id="rVal" class="sim-pill">${rOhm} Ohm</span></label>
            <input id="rSlider" type="range" min="50" max="2500" step="10" value="${rOhm}" />
          </div>
          <div class="sim-group" id="cGroup">
            <label class="sim-label-row" for="cSlider"><span>Capacitance (C)</span><span id="cVal" class="sim-pill">${cUf} uF</span></label>
            <input id="cSlider" type="range" min="2" max="200" step="2" value="${cUf}" />
          </div>
          <div class="sim-group" id="lGroup">
            <label class="sim-label-row" for="lSlider"><span>Inductance (L)</span><span id="lVal" class="sim-pill">${lMh} mH</span></label>
            <input id="lSlider" type="range" min="5" max="150" step="5" value="${lMh}" />
          </div>
          <div class="sim-group" id="fGroup">
            <label class="sim-label-row" for="fSlider"><span>AC Frequency (f)</span><span id="fVal" class="sim-pill">${freqHz} Hz</span></label>
            <input id="fSlider" type="range" min="50" max="1200" step="5" value="${freqHz}" />
          </div>
          <div class="sim-card" style="padding:10px;">
            <div style="font-size:12px; font-weight:700; margin-bottom:6px; color:var(--muted);">Live Circuit Topology</div>
            <div id="elecCircuitSvg"></div>
          </div>
          <button id="elecLogBtn" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Log Measurement</button>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div id="tel1L" class="tel-label">Current |I|</div><div id="tel1" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="tel2L" class="tel-label">Impedance Z</div><div id="tel2" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="tel3L" class="tel-label">Resonant f0</div><div id="tel3" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="tel4L" class="tel-label">Phase / Q</div><div id="tel4" class="tel-val">0</div></div>
          </div>
          <div class="sim-card">
            <div class="sim-card-head">
              <strong id="elecTitle" style="font-size:14px;">Series RLC Frequency Response &amp; AC Phasor</strong>
              <div style="display:flex; gap:8px;">
                <span class="badge"><span class="dot" style="color:#38bdf8"></span> Magnitude / V</span>
                <span class="badge"><span class="dot" style="color:#10b981"></span> Current I(t)/I(f)</span>
              </div>
            </div>
            <canvas id="elecCanvas" class="sim-canvas" style="height:330px;"></canvas>
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#elecCanvas');

    function draw() {
      const C = cUf * 1e-6;
      const L = lMh * 1e-3;
      const w = 2 * Math.PI * freqHz;
      const xl = w * L;
      const xc = 1 / (w * C);
      const z = Math.sqrt(rOhm * rOhm + Math.pow(xl - xc, 2));
      const iRmsMa = (vs / z) * 1000;
      const phiDeg = (Math.atan2(xl - xc, rOhm) * 180) / Math.PI;
      const f0 = 1 / (2 * Math.PI * Math.sqrt(L * C));
      const Q = (1 / rOhm) * Math.sqrt(L / C);
      const tau = rOhm * C;
      const iMaxDcMa = (vs / rOhm) * 1000;

      container.querySelector('#cGroup').style.display = mode === 'ohms-dc' ? 'none' : 'flex';
      container.querySelector('#lGroup').style.display = mode === 'rlc-series' ? 'flex' : 'none';
      container.querySelector('#fGroup').style.display = mode === 'rlc-series' ? 'flex' : 'none';

      if (mode === 'rlc-series') {
        container.querySelector('#tel1L').textContent = 'AC Current |I|';
        container.querySelector('#tel1').textContent = `${iRmsMa.toFixed(2)} mA`;
        container.querySelector('#tel2L').textContent = 'Impedance |Z|';
        container.querySelector('#tel2').textContent = `${z.toFixed(1)} Ohm`;
        container.querySelector('#tel3L').textContent = 'Resonance f0';
        container.querySelector('#tel3').textContent = `${f0.toFixed(1)} Hz`;
        container.querySelector('#tel4L').textContent = 'Phase / Q';
        container.querySelector('#tel4').textContent = `${phiDeg.toFixed(1)} deg | Q=${Q.toFixed(2)}`;
      } else {
        container.querySelector('#tel1L').textContent = 'Peak Current';
        container.querySelector('#tel1').textContent = `${iMaxDcMa.toFixed(2)} mA`;
        container.querySelector('#tel2L').textContent = 'Time Constant (tau)';
        container.querySelector('#tel2').textContent = `${(tau * 1000).toFixed(1)} ms`;
        container.querySelector('#tel3L').textContent = '5-tau Settling';
        container.querySelector('#tel3').textContent = `${(tau * 5000).toFixed(1)} ms`;
        container.querySelector('#tel4L').textContent = 'Peak Power';
        container.querySelector('#tel4').textContent = `${(((vs * vs) / rOhm) * 1000).toFixed(1)} mW`;
      }

      container.querySelector('#elecCircuitSvg').innerHTML = `
        <svg viewBox="0 0 260 110" width="100%" height="96">
          <rect x="34" y="18" width="192" height="72" fill="none" stroke="var(--border-strong)" stroke-width="2" />
          <circle cx="34" cy="54" r="15" fill="var(--surface-solid)" stroke="var(--primary)" stroke-width="2" />
          <text x="34" y="58" text-anchor="middle" fill="var(--primary)" font-size="9.5" font-weight="700">${vs}V${mode === 'rlc-series' ? ' AC' : ''}</text>
          <rect x="82" y="8" width="54" height="20" rx="4" fill="var(--surface-solid)" stroke="var(--accent)" stroke-width="2" />
          <text x="109" y="21" text-anchor="middle" fill="var(--ink)" font-size="9.5" font-weight="700">${rOhm} Ohm</text>
          ${mode === 'rlc-series' ? `
            <rect x="150" y="8" width="54" height="20" rx="4" fill="var(--surface-solid)" stroke="var(--warning)" stroke-width="2" />
            <text x="177" y="21" text-anchor="middle" fill="var(--warning)" font-size="9.5" font-weight="700">${lMh}mH</text>
          ` : ''}
          ${mode === 'ohms-dc'
            ? `<text x="226" y="58" text-anchor="middle" fill="var(--success)" font-size="10" font-weight="700">DC</text>`
            : `<rect x="210" y="42" width="32" height="24" rx="4" fill="var(--surface-solid)" stroke="var(--success)" stroke-width="2" />
               <text x="226" y="58" text-anchor="middle" fill="var(--success)" font-size="9.5" font-weight="700">${cUf}uF</text>`}
        </svg>
      `;

      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 700, 330);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);

      const pad = { l: 58, r: 26, t: 28, b: 40 };
      const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;

      ctx.strokeStyle = pal.grid;
      ctx.lineWidth = 1;
      for (let i = 0; i <= 5; i++) {
        const y = pad.t + (i / 5) * plotH;
        ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + plotW, y); ctx.stroke();
      }

      if (mode === 'rlc-series') {
        container.querySelector('#elecTitle').textContent = 'Series RLC Resonance Curve I(f) & Impedance Marker';
        const fMin = 40, fMax = 1200;
        const iMaxRes = (vs / rOhm) * 1000;

        // Current resonance curve I(f)
        ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.8; ctx.beginPath();
        for (let k = 0; k <= 180; k++) {
          const fk = fMin + (k / 180) * (fMax - fMin);
          const wk = 2 * Math.PI * fk;
          const zk = Math.sqrt(rOhm * rOhm + Math.pow(wk * L - 1 / (wk * C), 2));
          const ikMa = (vs / zk) * 1000;
          const x = pad.l + (k / 180) * plotW;
          const y = pad.t + plotH - (ikMa / (iMaxRes * 1.12)) * plotH;
          if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Resonant vertical dashed marker
        if (f0 >= fMin && f0 <= fMax) {
          const x0 = pad.l + ((f0 - fMin) / (fMax - fMin)) * plotW;
          ctx.setLineDash([5, 4]); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(x0, pad.t); ctx.lineTo(x0, pad.t + plotH); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#38bdf8'; ctx.font = '700 11px Cascadia Mono, monospace';
          ctx.fillText(`f0=${f0.toFixed(1)}Hz`, Math.min(x0 + 6, W - 95), pad.t + 16);
        }

        // Active frequency dot
        const curX = pad.l + ((freqHz - fMin) / (fMax - fMin)) * plotW;
        const curY = pad.t + plotH - (iRmsMa / (iMaxRes * 1.12)) * plotH;
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath(); ctx.arc(curX, curY, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = pal.fg; ctx.font = '700 11px Cascadia Mono, monospace';
        ctx.fillText(`f=${freqHz}Hz (${iRmsMa.toFixed(1)}mA)`, Math.min(curX + 8, W - 135), Math.max(pad.t + 30, curY - 8));
        ctx.fillStyle = pal.muted; ctx.font = '12px Segoe UI, sans-serif';
        ctx.fillText('Frequency f (40 Hz -> 1200 Hz)', pad.l, H - 12);
      } else if (mode === 'ohms-dc') {
        container.querySelector('#elecTitle').textContent = "Ohm's Law V-I Characteristic (Linear Load Line)";
        const x1 = pad.l, y1 = pad.t + plotH;
        const x2 = pad.l + plotW * (vs / 24), y2 = pad.t + plotH - (iMaxDcMa / 240) * plotH;
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, Math.max(pad.t, y2)); ctx.stroke();
        ctx.fillStyle = '#10b981'; ctx.beginPath(); ctx.arc(x2, Math.max(pad.t, y2), 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = pal.fg; ctx.font = '600 12px Cascadia Mono, monospace';
        ctx.fillText(`(${vs} V, ${iMaxDcMa.toFixed(1)} mA)`, Math.min(x2 + 10, W - 150), Math.max(pad.t + 18, y2));
        ctx.fillStyle = pal.muted; ctx.fillText('Voltage Sweep V_s (0 -> 24 V)', pad.l, H - 12);
      } else {
        container.querySelector('#elecTitle').textContent = mode === 'rc-charge' ? 'RC Step Charging (0 -> 5 tau)' : 'RC Capacitor Discharging (0 -> 5 tau)';
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.6; ctx.beginPath();
        for (let k = 0; k <= 120; k++) {
          const u = (k / 120) * 5;
          const vRatio = mode === 'rc-charge' ? 1 - Math.exp(-u) : Math.exp(-u);
          const x = pad.l + (k / 120) * plotW, y = pad.t + plotH - vRatio * plotH;
          if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.2; ctx.beginPath();
        for (let k = 0; k <= 120; k++) {
          const u = (k / 120) * 5;
          const iRatio = Math.exp(-u);
          const x = pad.l + (k / 120) * plotW, y = pad.t + plotH - iRatio * plotH;
          if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        const xTau = pad.l + 0.2 * plotW;
        ctx.setLineDash([5, 4]); ctx.strokeStyle = pal.muted;
        ctx.beginPath(); ctx.moveTo(xTau, pad.t); ctx.lineTo(xTau, pad.t + plotH); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = pal.muted; ctx.font = '12px Segoe UI, sans-serif';
        ctx.fillText('1 tau (63.2%)', xTau + 6, pad.t + 16);
        ctx.fillText('Time t (0 -> 5 tau)', pad.l, H - 12);
      }
    }

    container.querySelector('#elecMode').addEventListener('change', (e) => { mode = e.target.value; draw(); });
    container.querySelector('#vsSlider').addEventListener('input', (e) => { vs = Number(e.target.value); container.querySelector('#vsVal').textContent = `${vs} V`; draw(); });
    container.querySelector('#rSlider').addEventListener('input', (e) => { rOhm = Number(e.target.value); container.querySelector('#rVal').textContent = `${rOhm} Ohm`; draw(); });
    container.querySelector('#cSlider').addEventListener('input', (e) => { cUf = Number(e.target.value); container.querySelector('#cVal').textContent = `${cUf} uF`; draw(); });
    container.querySelector('#lSlider').addEventListener('input', (e) => { lMh = Number(e.target.value); container.querySelector('#lVal').textContent = `${lMh} mH`; draw(); });
    container.querySelector('#fSlider').addEventListener('input', (e) => { freqHz = Number(e.target.value); container.querySelector('#fVal').textContent = `${freqHz} Hz`; draw(); });
    container.querySelector('#elecLogBtn').addEventListener('click', () => {
      const C = cUf * 1e-6, L = lMh * 1e-3, w = 2 * Math.PI * freqHz;
      const z = Math.sqrt(rOhm * rOhm + Math.pow(w * L - 1 / (w * C), 2));
      if (onLog) {
        if (mode === 'rlc-series') {
          const f0 = 1 / (2 * Math.PI * Math.sqrt(L * C));
          onLog({ Mode: 'RLC-AC', Vs_V: vs, R_Ohm: rOhm, f_Hz: freqHz, f0_Hz: Number(f0.toFixed(1)), Z_Ohm: Number(z.toFixed(1)), I_mA: Number(((vs / z) * 1000).toFixed(2)) });
        } else {
          onLog({ Mode: mode, Vs_V: vs, R_Ohm: rOhm, C_uF: mode === 'ohms-dc' ? '-' : cUf, Tau_ms: Number((rOhm * C * 1000).toFixed(1)), I_max_mA: Number(((vs / rOhm) * 1000).toFixed(2)) });
        }
      }
    });

    draw();
    return ZCOER.canvas.bindLifecycle(draw);
  };
})(window);
