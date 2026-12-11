/**
 * Simulation 10: Electrical Machines Lab — Separately Excited DC Motor Load & Speed-Torque Bench
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  ZCOER.simulations.dcMotor = function (container, onLog) {
    let va = 220, ifAmp = 1.0, loadTorque = 18.0, raOhm = 1.2;
    const Kf = 1.38; // V*s/(rad*A) machine flux constant
    const Prot = 240; // core + windage losses (W)

    container.innerHTML = `
      <div class="sim-shell">
        <div class="sim-controls">
          <div class="sim-group"><div class="sim-label-row"><span>Armature Voltage (V_a)</span><span id="dcVaVal" class="sim-pill">${va} V</span></div><input id="dcVa" type="range" min="100" max="240" step="10" value="${va}" /></div>
          <div class="sim-group"><div class="sim-label-row"><span>Field Current (I_f)</span><span id="dcIfVal" class="sim-pill">${ifAmp.toFixed(2)} A</span></div><input id="dcIf" type="range" min="0.5" max="1.4" step="0.05" value="${ifAmp}" /></div>
          <div class="sim-group"><div class="sim-label-row"><span>Brake Load Torque (T_L)</span><span id="dcTqVal" class="sim-pill">${loadTorque.toFixed(1)} N.m</span></div><input id="dcTq" type="range" min="2" max="42" step="1" value="${loadTorque}" /></div>
          <div class="sim-group"><div class="sim-label-row"><span>Armature Resistance (R_a)</span><span id="dcRaVal" class="sim-pill">${raOhm.toFixed(1)} Ohm</span></div><input id="dcRa" type="range" min="0.4" max="3.0" step="0.2" value="${raOhm}" /></div>
          <p style="font-size:12px; color:var(--muted); line-height:1.45;">Lower I_f weakens magnetic flux (Speed rises); raise T_L on brake drum to trace armature current droop and peak efficiency.</p>
          <button id="dcLogBtn" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Log Load Reading</button>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div class="tel-label">Rotor Speed (N)</div><div id="dcTelN" class="tel-val">0 RPM</div></div>
            <div class="tel-cell"><div class="tel-label">Armature Current (I_a)</div><div id="dcTelIa" class="tel-val">0 A</div></div>
            <div class="tel-cell"><div class="tel-label">Back EMF (E_b)</div><div id="dcTelEb" class="tel-val">0 V</div></div>
            <div class="tel-cell"><div class="tel-label">Efficiency (&eta;)</div><div id="dcTelEff" class="tel-val">0 %</div></div>
          </div>
          <div class="sim-card">
            <div class="sim-card-head">
              <strong style="font-size:14px;">Speed-Current &amp; Efficiency Characteristic Curves</strong>
              <div style="display:flex; gap:8px;">
                <span class="badge"><span class="dot" style="color:#38bdf8"></span> Speed N (RPM)</span>
                <span class="badge"><span class="dot" style="color:#10b981"></span> Efficiency (%)</span>
              </div>
            </div>
            <canvas id="dcCanvas" class="sim-canvas" style="height:340px;"></canvas>
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#dcCanvas');

    function calcPoint(tq) {
      const kPhi = Kf * ifAmp;
      const ia = Math.max(0.5, tq / kPhi + Prot / va);
      const eb = Math.max(5, va - ia * raOhm);
      const omega = eb / kPhi;
      const rpm = (60 * omega) / (2 * Math.PI);
      const pOut = tq * omega;
      const pIn = va * ia + 220 * ifAmp * 0.25;
      const eff = Math.min(94, Math.max(0, (pOut / (pOut + ia * ia * raOhm + Prot)) * 100));
      return { ia, eb, rpm, pOut, pIn, eff };
    }

    function draw() {
      const op = calcPoint(loadTorque);
      container.querySelector('#dcTelN').textContent = `${op.rpm.toFixed(0)} RPM`;
      container.querySelector('#dcTelIa').textContent = `${op.ia.toFixed(2)} A`;
      container.querySelector('#dcTelEb').textContent = `${op.eb.toFixed(1)} V`;
      container.querySelector('#dcTelEff').textContent = `${op.eff.toFixed(1)} %`;

      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 700, 340);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);

      const pad = { l: 56, r: 54, t: 28, b: 38 };
      const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;

      ctx.strokeStyle = pal.grid; ctx.lineWidth = 1;
      for (let i = 0; i <= 5; i++) {
        const y = pad.t + (i / 5) * plotH;
        ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + plotW, y); ctx.stroke();
      }

      const maxTq = 44, maxRpm = 2600;

      // Speed N vs Torque
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.8; ctx.beginPath();
      for (let k = 0; k <= 80; k++) {
        const tq = 1 + (k / 80) * (maxTq - 1);
        const pt = calcPoint(tq);
        const x = pad.l + (tq / maxTq) * plotW;
        const y = pad.t + plotH - Math.min(1, pt.rpm / maxRpm) * plotH;
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Efficiency vs Torque
      ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.8; ctx.beginPath();
      for (let k = 0; k <= 80; k++) {
        const tq = 1 + (k / 80) * (maxTq - 1);
        const pt = calcPoint(tq);
        const x = pad.l + (tq / maxTq) * plotW;
        const y = pad.t + plotH - (pt.eff / 100) * plotH;
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Active operating point vertical guide
      const curX = pad.l + (loadTorque / maxTq) * plotW;
      ctx.setLineDash([5, 4]); ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(curX, pad.t); ctx.lineTo(curX, pad.t + plotH); ctx.stroke();
      ctx.setLineDash([]);

      const yN = pad.t + plotH - Math.min(1, op.rpm / maxRpm) * plotH;
      const yEff = pad.t + plotH - (op.eff / 100) * plotH;
      ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(curX, yN, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#10b981'; ctx.beginPath(); ctx.arc(curX, yEff, 5.5, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = pal.fg; ctx.font = '700 11px Cascadia Mono, monospace';
      ctx.fillText(`N=${op.rpm.toFixed(0)}rpm`, Math.min(curX + 8, W - 130), Math.max(pad.t + 16, yN - 8));
      ctx.fillText(`eta=${op.eff.toFixed(1)}%`, Math.min(curX + 8, W - 130), Math.max(pad.t + 30, yEff - 8));
      ctx.fillStyle = pal.muted; ctx.font = '12px Segoe UI, sans-serif';
      ctx.fillText('Mechanical Shaft Torque T_L (2 -> 42 N.m)', pad.l, H - 12);
    }

    container.querySelector('#dcVa').addEventListener('input', (e) => { va = Number(e.target.value); container.querySelector('#dcVaVal').textContent = `${va} V`; draw(); });
    container.querySelector('#dcIf').addEventListener('input', (e) => { ifAmp = Number(e.target.value); container.querySelector('#dcIfVal').textContent = `${ifAmp.toFixed(2)} A`; draw(); });
    container.querySelector('#dcTq').addEventListener('input', (e) => { loadTorque = Number(e.target.value); container.querySelector('#dcTqVal').textContent = `${loadTorque.toFixed(1)} N.m`; draw(); });
    container.querySelector('#dcRa').addEventListener('input', (e) => { raOhm = Number(e.target.value); container.querySelector('#dcRaVal').textContent = `${raOhm.toFixed(1)} Ohm`; draw(); });
    container.querySelector('#dcLogBtn').addEventListener('click', () => {
      const op = calcPoint(loadTorque);
      if (onLog) onLog({ Va_V: va, If_A: ifAmp, Torque_Nm: loadTorque, Ia_A: Number(op.ia.toFixed(2)), Eb_V: Number(op.eb.toFixed(1)), Speed_RPM: Math.round(op.rpm), Eff_Pct: Number(op.eff.toFixed(1)) });
    });

    draw();
    const onTheme = () => draw();
    global.addEventListener('zcoer-theme-changed', onTheme);
    return () => global.removeEventListener('zcoer-theme-changed', onTheme);
  };
})(window);
