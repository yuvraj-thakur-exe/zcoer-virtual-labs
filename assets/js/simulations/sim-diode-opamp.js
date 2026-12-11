/**
 * Simulation 9: Analog Electronics Lab — PN Junction Diode V-I & Op-Amp Amplifier Scope
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  const DIODES = {
    si: { name: 'Silicon (1N4007, V_knee = 0.70 V)', is: 1e-12, n: 1.5, vk: 0.7 },
    ge: { name: 'Germanium (1N34A, V_knee = 0.30 V)', is: 2e-6, n: 1.15, vk: 0.3 }
  };

  ZCOER.simulations.diodeOpamp = function (container, onLog, initPreset) {
    let mode = (initPreset && initPreset.mode) || 'diode';
    let diodeType = (initPreset && initPreset.diodeType) || 'si', vs = 1.5, tempK = 300, rLoad = 100;
    let opTopo = (initPreset && initPreset.opTopo) || 'inverting', rfK = 47, rinK = 10, vinAmp = 2.5, vsat = 12;

    container.innerHTML = `
      <div class="sim-shell">
        <div class="sim-controls">
          <div class="sim-group">
            <label class="sim-label-row" for="anaMode"><span>Analog Circuit Module</span></label>
            <select id="anaMode" class="select">
              <option value="diode" ${mode === 'diode' ? 'selected' : ''}>PN Junction Diode Shockley V-I Curve</option>
              <option value="opamp" ${mode === 'opamp' ? 'selected' : ''}>Op-Amp Amplifier &amp; Rail Clipping Scope</option>
            </select>
          </div>

          <div id="diodeCtrls" class="sim-group" style="gap:11px;">
            <div class="sim-group">
              <label class="sim-label-row" for="diodeMat"><span>Semiconductor Material</span></label>
              <select id="diodeMat" class="select">
                ${Object.entries(DIODES).map(([k, d]) => `<option value="${k}">${d.name}</option>`).join('')}
              </select>
            </div>
            <div class="sim-group"><div class="sim-label-row"><span>Bias Source (V_s)</span><span id="dVsVal" class="sim-pill">${vs.toFixed(2)} V</span></div><input id="dVs" type="range" min="-2.0" max="5.0" step="0.05" value="${vs}" /></div>
            <div class="sim-group"><div class="sim-label-row"><span>Series Resistor (R)</span><span id="dRVal" class="sim-pill">${rLoad} Ohm</span></div><input id="dR" type="range" min="47" max="500" step="10" value="${rLoad}" /></div>
            <div class="sim-group"><div class="sim-label-row"><span>Junction Temp (T)</span><span id="dTVal" class="sim-pill">${tempK} K</span></div><input id="dT" type="range" min="250" max="400" step="10" value="${tempK}" /></div>
          </div>

          <div id="opCtrls" class="sim-group" style="display:none; gap:11px;">
            <div class="sim-group">
              <label class="sim-label-row" for="opTopo"><span>Op-Amp Topology (IC 741)</span></label>
              <select id="opTopo" class="select">
                <option value="inverting">Inverting Amplifier (-Rf / Rin)</option>
                <option value="noninv">Non-Inverting Amplifier (1 + Rf / Rin)</option>
              </select>
            </div>
            <div class="sim-group"><div class="sim-label-row"><span>Feedback Rf</span><span id="opRfVal" class="sim-pill">${rfK} kOhm</span></div><input id="opRf" type="range" min="5" max="100" step="1" value="${rfK}" /></div>
            <div class="sim-group"><div class="sim-label-row"><span>Input Rin</span><span id="opRinVal" class="sim-pill">${rinK} kOhm</span></div><input id="opRin" type="range" min="2" max="50" step="1" value="${rinK}" /></div>
            <div class="sim-group"><div class="sim-label-row"><span>Input Peak V_in</span><span id="opVinVal" class="sim-pill">${vinAmp.toFixed(1)} V</span></div><input id="opVin" type="range" min="0.5" max="6.0" step="0.2" value="${vinAmp}" /></div>
            <div class="sim-group"><div class="sim-label-row"><span>Supply Rail (&plusmn;V_sat)</span><span id="opVsatVal" class="sim-pill">&plusmn;${vsat} V</span></div><input id="opVsat" type="range" min="5" max="15" step="1" value="${vsat}" /></div>
          </div>

          <button id="anaLogBtn" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Log Operating Point</button>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div id="anaT1L" class="tel-label">Diode Voltage V_D</div><div id="anaT1" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="anaT2L" class="tel-label">Diode Current I_D</div><div id="anaT2" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="anaT3L" class="tel-label">Thermal V_T</div><div id="anaT3" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="anaT4L" class="tel-label">Bias Region</div><div id="anaT4" class="tel-val">Forward</div></div>
          </div>
          <div class="sim-card">
            <div class="sim-card-head">
              <strong id="anaTitle" style="font-size:14px;">Shockley V-I Curve &amp; Load Line Q-Point</strong>
              <span id="anaBadge" class="badge badge-primary">Active</span>
            </div>
            <canvas id="anaCanvas" class="sim-canvas" style="height:340px;"></canvas>
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#anaCanvas');

    function solveDiodeQPoint(vdSource) {
      const d = DIODES[diodeType];
      const vt = (1.380649e-23 * tempK) / 1.602176e-19;
      if (vdSource <= 0) {
        const idMa = d.is * (Math.exp(vdSource / (d.n * vt)) - 1) * 1000;
        return { vd: vdSource, idMa, vt };
      }
      // Bisection solve: vd + I_d(vd)*R = Vs
      let lo = 0, hi = vdSource;
      for (let i = 0; i < 42; i++) {
        const mid = (lo + hi) / 2;
        const id = d.is * (Math.exp(Math.min(40, mid / (d.n * vt))) - 1);
        const f = mid + id * rLoad - vdSource;
        if (f > 0) hi = mid; else lo = mid;
      }
      const vd = (lo + hi) / 2;
      const idMa = ((vdSource - vd) / rLoad) * 1000;
      return { vd, idMa, vt };
    }

    function drawDiode(ctx, W, H, pal) {
      const q = solveDiodeQPoint(vs);
      container.querySelector('#anaT1L').textContent = 'Diode Voltage V_D';
      container.querySelector('#anaT1').textContent = `${q.vd.toFixed(3)} V`;
      container.querySelector('#anaT2L').textContent = 'Diode Current I_D';
      container.querySelector('#anaT2').textContent = `${q.idMa.toFixed(2)} mA`;
      container.querySelector('#anaT3L').textContent = 'Thermal V_T';
      container.querySelector('#anaT3').textContent = `${(q.vt * 1000).toFixed(2)} mV`;
      container.querySelector('#anaT4L').textContent = 'Bias Region';
      container.querySelector('#anaT4').textContent = vs >= DIODES[diodeType].vk ? 'Conducting' : (vs >= 0 ? 'Sub-Knee' : 'Reverse Cutoff');
      container.querySelector('#anaBadge').textContent = diodeType === 'si' ? 'Silicon PN (0.7V)' : 'Germanium PN (0.3V)';

      const pad = { l: 56, r: 28, t: 28, b: 36 };
      const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;
      const originX = pad.l + plotW * 0.3, originY = pad.t + plotH * 0.78;
      const xScale = plotW / 2.2, yScale = plotH / 55;

      ctx.strokeStyle = pal.grid; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(pad.l, originY); ctx.lineTo(pad.l + plotW, originY); ctx.moveTo(originX, pad.t); ctx.lineTo(originX, pad.t + plotH); ctx.stroke();

      // Shockley exponential curve
      const d = DIODES[diodeType];
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.8; ctx.beginPath();
      for (let i = 0; i <= 140; i++) {
        const v = -0.6 + (i / 140) * 1.6;
        const idMa = Math.min(50, Math.max(-2, d.is * (Math.exp(Math.min(40, v / (d.n * q.vt))) - 1) * 1000));
        const px = originX + v * xScale;
        const py = originY - idMa * yScale;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Load Line when forward biased
      if (vs > 0) {
        const xInt = originX + Math.min(1.1, vs) * xScale;
        const yInt = originY - Math.min(48, (vs / rLoad) * 1000) * yScale;
        ctx.setLineDash([5, 4]); ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(originX, yInt); ctx.lineTo(xInt, originY); ctx.stroke(); ctx.setLineDash([]);
      }

      const qx = originX + Math.min(1.0, Math.max(-0.6, q.vd)) * xScale;
      const qy = originY - Math.min(48, Math.max(-2, q.idMa)) * yScale;
      ctx.fillStyle = '#10b981'; ctx.beginPath(); ctx.arc(qx, qy, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pal.fg; ctx.font = '700 11.5px Cascadia Mono, monospace';
      ctx.fillText(`Q(${q.vd.toFixed(2)}V, ${q.idMa.toFixed(1)}mA)`, Math.min(qx + 10, W - 150), Math.max(pad.t + 16, qy - 8));
    }

    function drawOpAmp(ctx, W, H, pal) {
      const gain = opTopo === 'inverting' ? -(rfK / rinK) : 1 + rfK / rinK;
      const voutIdeal = gain * vinAmp;
      const voutPeak = Math.min(vsat, Math.abs(voutIdeal));
      const clipping = Math.abs(voutIdeal) > vsat;

      container.querySelector('#anaT1L').textContent = 'Closed-Loop Av';
      container.querySelector('#anaT1').textContent = `${gain.toFixed(2)} V/V`;
      container.querySelector('#anaT2L').textContent = 'Ideal Peak V_out';
      container.querySelector('#anaT2').textContent = `${Math.abs(voutIdeal).toFixed(1)} V`;
      container.querySelector('#anaT3L').textContent = 'Clamped V_out';
      container.querySelector('#anaT3').textContent = `${voutPeak.toFixed(1)} V`;
      container.querySelector('#anaT4L').textContent = 'Output State';
      container.querySelector('#anaT4').textContent = clipping ? 'Rail Saturated' : 'Linear Region';
      container.querySelector('#anaBadge').textContent = clipping ? 'CLIPPING ACTIVE' : 'Linear Sinusoid';

      const pad = { l: 54, r: 24, t: 28, b: 36 };
      const plotW = W - pad.l - pad.r, midY = H / 2;
      const yScale = (H - pad.t - pad.b) / 34; // +-17V full vertical range

      ctx.strokeStyle = pal.grid; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(pad.l, midY); ctx.lineTo(pad.l + plotW, midY); ctx.stroke();

      // Supply rails +-Vsat
      ctx.setLineDash([5, 4]); ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 1.4;
      [midY - vsat * yScale, midY + vsat * yScale].forEach((ry) => {
        ctx.beginPath(); ctx.moveTo(pad.l, ry); ctx.lineTo(pad.l + plotW, ry); ctx.stroke();
      });
      ctx.setLineDash([]);

      // Vin trace
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.2; ctx.beginPath();
      for (let i = 0; i <= 180; i++) {
        const ang = (i / 180) * Math.PI * 4;
        const val = vinAmp * Math.sin(ang);
        const x = pad.l + (i / 180) * plotW, y = midY - val * yScale;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Vout trace (clamped at +-vsat)
      ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.8; ctx.beginPath();
      for (let i = 0; i <= 180; i++) {
        const ang = (i / 180) * Math.PI * 4;
        const val = Math.max(-vsat, Math.min(vsat, gain * vinAmp * Math.sin(ang)));
        const x = pad.l + (i / 180) * plotW, y = midY - val * yScale;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = pal.muted; ctx.font = '11.5px Cascadia Mono, monospace';
      ctx.fillText(`+Vsat = +${vsat}V (Clipping Boundary)`, pad.l + 8, midY - vsat * yScale - 6);
      ctx.fillText(`Cyan: V_in (${vinAmp.toFixed(1)}V) | Green: V_out (${gain.toFixed(1)}x)`, pad.l, H - 10);
    }

    function render() {
      const isDiode = mode === 'diode';
      container.querySelector('#diodeCtrls').style.display = isDiode ? 'flex' : 'none';
      container.querySelector('#opCtrls').style.display = isDiode ? 'none' : 'flex';
      container.querySelector('#anaTitle').textContent = isDiode ? 'Shockley V-I Curve & Load Line Q-Point' : 'IC 741 Dual-Trace Scope (V_in vs Clamped V_out)';
      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 700, 340);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);
      if (isDiode) drawDiode(ctx, W, H, pal);
      else drawOpAmp(ctx, W, H, pal);
    }

    container.querySelector('#anaMode').addEventListener('change', (e) => { mode = e.target.value; render(); });
    container.querySelector('#diodeMat').addEventListener('change', (e) => { diodeType = e.target.value; render(); });
    container.querySelector('#dVs').addEventListener('input', (e) => { vs = Number(e.target.value); container.querySelector('#dVsVal').textContent = `${vs.toFixed(2)} V`; render(); });
    container.querySelector('#dR').addEventListener('input', (e) => { rLoad = Number(e.target.value); container.querySelector('#dRVal').textContent = `${rLoad} Ohm`; render(); });
    container.querySelector('#dT').addEventListener('input', (e) => { tempK = Number(e.target.value); container.querySelector('#dTVal').textContent = `${tempK} K`; render(); });

    container.querySelector('#opTopo').addEventListener('change', (e) => { opTopo = e.target.value; render(); });
    container.querySelector('#opRf').addEventListener('input', (e) => { rfK = Number(e.target.value); container.querySelector('#opRfVal').textContent = `${rfK} kOhm`; render(); });
    container.querySelector('#opRin').addEventListener('input', (e) => { rinK = Number(e.target.value); container.querySelector('#opRinVal').textContent = `${rinK} kOhm`; render(); });
    container.querySelector('#opVin').addEventListener('input', (e) => { vinAmp = Number(e.target.value); container.querySelector('#opVinVal').textContent = `${vinAmp.toFixed(1)} V`; render(); });
    container.querySelector('#opVsat').addEventListener('input', (e) => { vsat = Number(e.target.value); container.querySelector('#opVsatVal').textContent = `+-${vsat} V`; render(); });

    container.querySelector('#anaLogBtn').addEventListener('click', () => {
      if (!onLog) return;
      if (mode === 'diode') {
        const q = solveDiodeQPoint(vs);
        onLog({ Module: 'PN Diode', Material: diodeType.toUpperCase(), Vs_V: vs, Vd_V: Number(q.vd.toFixed(3)), Id_mA: Number(q.idMa.toFixed(2)), Temp_K: tempK });
      } else {
        const gain = opTopo === 'inverting' ? -(rfK / rinK) : 1 + rfK / rinK;
        const vout = Math.min(vsat, Math.abs(gain * vinAmp));
        onLog({ Module: `OpAmp-${opTopo}`, Rf_Rin: `${rfK}/${rinK}k`, Gain: Number(gain.toFixed(2)), Vin_V: vinAmp, Vout_Peak_V: Number(vout.toFixed(2)) });
      }
    });

    render();
    const onTheme = () => render();
    global.addEventListener('zcoer-theme-changed', onTheme);
    return () => global.removeEventListener('zcoer-theme-changed', onTheme);
  };
})(window);
