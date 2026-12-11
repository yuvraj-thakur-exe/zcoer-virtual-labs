/**
 * Simulation 14: Chemical Kinetics, Arrhenius Rate Law & Henderson-Hasselbalch Buffer Equilibrium
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  ZCOER.simulations.kineticsThermo = function (container, onLog, initPreset) {
    let mode = (initPreset && initPreset.mode) || 'kinetics';
    let order = (initPreset && initPreset.order) || 1;
    let tempC = 45, eaKj = 52, c0 = 1.0;
    let pKa = 4.76, ratioSaltAcid = 1.2, addAcidMl = 0;

    container.innerHTML = `
      <div class="sim-shell">
        <div class="sim-controls">
          <div class="sim-group">
            <label class="sim-label-row" for="chMode"><span>Chemical Module</span></label>
            <select id="chMode" class="select">
              <option value="kinetics" ${mode === 'kinetics' ? 'selected' : ''}>Arrhenius Reaction Kinetics &amp; Half-Life</option>
              <option value="buffer" ${mode === 'buffer' ? 'selected' : ''}>Henderson-Hasselbalch Buffer &amp; pH Curve</option>
            </select>
          </div>
          <div id="chKinCtrls" class="sim-group" style="gap:11px;">
            <div class="sim-group">
              <label class="sim-label-row" for="chOrder"><span>Reaction Order</span></label>
              <select id="chOrder" class="select">
                <option value="0" ${order === 0 ? 'selected' : ''}>Zero Order ([A] = [A]0 - kt)</option>
                <option value="1" ${order === 1 ? 'selected' : ''}>First Order ([A] = [A]0 e^-kt)</option>
                <option value="2" ${order === 2 ? 'selected' : ''}>Second Order (1/[A] = 1/[A]0 + kt)</option>
              </select>
            </div>
            <div class="sim-group"><label class="sim-label-row" for="chT"><span>Temperature (T)</span><span id="chTVal" class="sim-pill">${tempC} C</span></label><input id="chT" type="range" min="10" max="110" step="2" value="${tempC}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="chEa"><span>Activation Energy (Ea)</span><span id="chEaVal" class="sim-pill">${eaKj} kJ/mol</span></label><input id="chEa" type="range" min="25" max="90" step="1" value="${eaKj}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="chC0"><span>Initial [A]0</span><span id="chC0Val" class="sim-pill">${c0.toFixed(2)} M</span></label><input id="chC0" type="range" min="0.2" max="2.0" step="0.1" value="${c0}" /></div>
          </div>
          <div id="chBufCtrls" class="sim-group" style="display:none; gap:11px;">
            <div class="sim-group"><label class="sim-label-row" for="chPka"><span>Buffer System pKa</span><span id="chPkaVal" class="sim-pill">${pKa.toFixed(2)}</span></label><input id="chPka" type="range" min="2.0" max="9.5" step="0.1" value="${pKa}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="chRat"><span>[Base]/[Acid] Ratio</span><span id="chRatVal" class="sim-pill">${ratioSaltAcid.toFixed(2)}</span></label><input id="chRat" type="range" min="0.1" max="5.0" step="0.1" value="${ratioSaltAcid}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="chAdd"><span>Strong Titrant Perturbation</span><span id="chAddVal" class="sim-pill">${addAcidMl} mL</span></label><input id="chAdd" type="range" min="-15" max="15" step="1" value="${addAcidMl}" /></div>
          </div>
          <button id="chLogBtn" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Log Chemical Point</button>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div id="chT1L" class="tel-label">Rate Constant k</div><div id="chT1" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="chT2L" class="tel-label">Half-Life t_1/2</div><div id="chT2" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="chT3L" class="tel-label">[A] at 30s</div><div id="chT3" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="chT4L" class="tel-label">Temp (Kelvin)</div><div id="chT4" class="tel-val">0 K</div></div>
          </div>
          <div class="sim-card">
            <div class="sim-card-head"><strong id="chTitle" style="font-size:14px;">Reactant [A] vs Product [B] Concentration Profile</strong><span id="chBadge" class="badge badge-primary">Arrhenius</span></div>
            <canvas id="chCanvas" class="sim-canvas" style="height:340px;"></canvas>
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#chCanvas');

    function calcRate() {
      const T = tempC + 273.15;
      const k = 1.2e7 * Math.exp((-eaKj * 1000) / (8.314 * T));
      let tHalf = 0;
      if (order === 0) tHalf = c0 / (2 * k);
      else if (order === 1) tHalf = Math.LN2 / k;
      else tHalf = 1 / (k * c0);
      return { T, k, tHalf };
    }

    function concAt(tSec, k) {
      if (order === 0) return Math.max(0, c0 - k * tSec);
      if (order === 1) return c0 * Math.exp(-k * tSec);
      return c0 / (1 + c0 * k * tSec);
    }

    function calcBuffer() {
      const baseMol = Math.max(0.01, 0.1 * ratioSaltAcid + addAcidMl * 0.004);
      const acidMol = Math.max(0.01, 0.1 - addAcidMl * 0.004);
      const pH = pKa + Math.log10(baseMol / acidMol);
      return { pH: Math.min(13.5, Math.max(0.5, pH)), baseMol, acidMol };
    }

    function render() {
      const isKin = mode === 'kinetics';
      container.querySelector('#chKinCtrls').style.display = isKin ? 'flex' : 'none';
      container.querySelector('#chBufCtrls').style.display = isKin ? 'none' : 'flex';
      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 700, 340);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);

      const pad = { l: 56, r: 26, t: 28, b: 38 };
      const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;

      ctx.strokeStyle = pal.grid; ctx.lineWidth = 1;
      for (let i = 0; i <= 5; i++) {
        const y = pad.t + (i / 5) * plotH;
        ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + plotW, y); ctx.stroke();
      }

      if (isKin) {
        const { T, k, tHalf } = calcRate();
        const c30 = concAt(30, k);
        container.querySelector('#chT1L').textContent = 'Rate Const k';
        container.querySelector('#chT1').textContent = k.toExponential(2);
        container.querySelector('#chT2L').textContent = 'Half-Life t1/2';
        container.querySelector('#chT2').textContent = `${tHalf.toFixed(1)} s`;
        container.querySelector('#chT3L').textContent = '[A] at t=30s';
        container.querySelector('#chT3').textContent = `${c30.toFixed(3)} M`;
        container.querySelector('#chT4L').textContent = 'Abs Temp';
        container.querySelector('#chT4').textContent = `${T.toFixed(1)} K`;
        container.querySelector('#chTitle').textContent = 'Reactant Decay [A](t) & Product Formation [B](t)';
        container.querySelector('#chBadge').textContent = `Order ${order}`;

        const tMax = Math.max(60, Math.min(240, tHalf * 4));
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.8; ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const t = (i / 120) * tMax;
          const x = pad.l + (i / 120) * plotW, y = pad.t + plotH - (concAt(t, k) / c0) * plotH;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.5; ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const t = (i / 120) * tMax;
          const prod = c0 - concAt(t, k);
          const x = pad.l + (i / 120) * plotW, y = pad.t + plotH - (prod / c0) * plotH;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.fillStyle = pal.muted; ctx.font = '11.5px Cascadia Mono, monospace';
        ctx.fillText(`Cyan: [A](t) | Green: [B](t) | Half-life t1/2 = ${tHalf.toFixed(1)}s`, pad.l, H - 12);
      } else {
        const b = calcBuffer();
        container.querySelector('#chT1L').textContent = 'Buffer pH';
        container.querySelector('#chT1').textContent = b.pH.toFixed(2);
        container.querySelector('#chT2L').textContent = 'Buffer Range';
        container.querySelector('#chT2').textContent = `${(pKa - 1).toFixed(1)} - ${(pKa + 1).toFixed(1)}`;
        container.querySelector('#chT3L').textContent = 'Base [A-] eq';
        container.querySelector('#chT3').textContent = `${b.baseMol.toFixed(3)} mol`;
        container.querySelector('#chT4L').textContent = 'Acid [HA] eq';
        container.querySelector('#chT4').textContent = `${b.acidMol.toFixed(3)} mol`;
        container.querySelector('#chTitle').textContent = 'Henderson-Hasselbalch Titration Buffer Capacity Curve';
        container.querySelector('#chBadge').textContent = Math.abs(b.pH - pKa) <= 1 ? 'High Buffer Zone' : 'Exhausted';

        // Buffer zone shading pKa +/- 1
        const yTop = pad.t + plotH - ((Math.min(14, pKa + 1)) / 14) * plotH;
        const yBot = pad.t + plotH - ((Math.max(0, pKa - 1)) / 14) * plotH;
        ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
        ctx.fillRect(pad.l, yTop, plotW, yBot - yTop);

        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.8; ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const pert = -15 + (i / 120) * 30;
          const bM = Math.max(0.01, 0.1 * ratioSaltAcid + pert * 0.004);
          const aM = Math.max(0.01, 0.1 - pert * 0.004);
          const phVal = Math.min(13.5, Math.max(0.5, pKa + Math.log10(bM / aM)));
          const px = pad.l + (i / 120) * plotW, py = pad.t + plotH - (phVal / 14) * plotH;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();

        const cx = pad.l + ((addAcidMl + 15) / 30) * plotW;
        const cy = pad.t + plotH - (b.pH / 14) * plotH;
        ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = pal.fg; ctx.font = '700 11px Cascadia Mono, monospace';
        ctx.fillText(`pH=${b.pH.toFixed(2)}`, Math.min(cx + 8, W - 90), Math.max(pad.t + 16, cy - 8));
      }
    }

    container.querySelector('#chMode').addEventListener('change', (e) => { mode = e.target.value; render(); });
    container.querySelector('#chOrder').addEventListener('change', (e) => { order = Number(e.target.value); render(); });
    container.querySelector('#chT').addEventListener('input', (e) => { tempC = Number(e.target.value); container.querySelector('#chTVal').textContent = `${tempC} C`; render(); });
    container.querySelector('#chEa').addEventListener('input', (e) => { eaKj = Number(e.target.value); container.querySelector('#chEaVal').textContent = `${eaKj} kJ/mol`; render(); });
    container.querySelector('#chC0').addEventListener('input', (e) => { c0 = Number(e.target.value); container.querySelector('#chC0Val').textContent = `${c0.toFixed(2)} M`; render(); });
    container.querySelector('#chPka').addEventListener('input', (e) => { pKa = Number(e.target.value); container.querySelector('#chPkaVal').textContent = pKa.toFixed(2); render(); });
    container.querySelector('#chRat').addEventListener('input', (e) => { ratioSaltAcid = Number(e.target.value); container.querySelector('#chRatVal').textContent = ratioSaltAcid.toFixed(2); render(); });
    container.querySelector('#chAdd').addEventListener('input', (e) => { addAcidMl = Number(e.target.value); container.querySelector('#chAddVal').textContent = `${addAcidMl} mL`; render(); });

    container.querySelector('#chLogBtn').addEventListener('click', () => {
      if (!onLog) return;
      if (mode === 'kinetics') {
        const { k, tHalf } = calcRate();
        onLog({ Mode: `Order-${order}`, Temp_C: tempC, Ea_kJ: eaKj, k: Number(k.toExponential(2)), HalfLife_s: Number(tHalf.toFixed(2)) });
      } else {
        const b = calcBuffer();
        onLog({ Mode: 'Buffer-pH', pKa, Ratio: ratioSaltAcid, Perturb_mL: addAcidMl, pH: Number(b.pH.toFixed(2)) });
      }
    });

    render();
    return ZCOER.canvas.bindLifecycle(render);
  };
})(window);
