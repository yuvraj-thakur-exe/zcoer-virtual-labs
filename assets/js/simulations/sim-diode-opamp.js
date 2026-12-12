/**
 * Simulation 9: Analog Electronics Lab & Virtual Instruments Bench
 * Modules: PN Junction Diode V-I, Half/Full-Wave Rectifier + Filter CRO,
 *          Zener Voltage Regulator, and IC 741 Op-Amp Dual-Trace Scope
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  const DIODES = {
    si: { name: 'Silicon (1N4007, V_knee = 0.70 V)', is: 1e-12, n: 1.5, vk: 0.7 },
    ge: { name: 'Germanium (1N34A, V_knee = 0.30 V)', is: 2e-6, n: 1.15, vk: 0.3 }
  };

  const ANALOG_MODES = [
    { id: 'diode', short: 'PN Diode V-I' },
    { id: 'rectifier', short: 'Half / Full Rectifier' },
    { id: 'zener', short: 'Zener Regulator' },
    { id: 'opamp', short: 'Op-Amp IC 741 CRO' }
  ];

  ZCOER.simulations.diodeOpamp = function (container, onLog, initPreset) {
    let mode = (initPreset && initPreset.mode) || 'diode';
    if (!ANALOG_MODES.some((m) => m.id === mode)) mode = 'diode';

    let diodeType = (initPreset && initPreset.diodeType) || 'si', vs = 1.5, tempK = 300, rLoad = 100;
    let rectType = (initPreset && initPreset.rectType) || 'full', recVp = 12, recRL = 470, recC = 100;
    let zenVs = 12, zenVz = 5.1, zenRs = 150, zenRL = 470;
    let opTopo = (initPreset && initPreset.opTopo) || 'inverting', rfK = 47, rinK = 10, vinAmp = 2.5, vsat = 12;

    container.innerHTML = `
      <div class="sim-subtopics-strip" style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:12px;">
        ${ANALOG_MODES.map((m) => `
          <button type="button" class="btn btn-sm ${m.id === mode ? 'btn-primary' : 'btn-secondary'}" data-ana-tab="${m.id}">${m.short}</button>
        `).join('')}
      </div>

      <div class="sim-shell">
        <div class="sim-controls">
          <div class="sim-group">
            <label class="sim-label-row" for="anaMode"><span>Analog Circuit Module</span></label>
            <select id="anaMode" class="select">
              <option value="diode" ${mode === 'diode' ? 'selected' : ''}>PN Junction Diode Shockley V-I Curve</option>
              <option value="rectifier" ${mode === 'rectifier' ? 'selected' : ''}>Half-Wave &amp; Full-Wave Bridge Rectifier</option>
              <option value="zener" ${mode === 'zener' ? 'selected' : ''}>Zener Diode Voltage Regulator</option>
              <option value="opamp" ${mode === 'opamp' ? 'selected' : ''}>Op-Amp IC 741 Amplifier &amp; CRO Scope</option>
            </select>
          </div>

          <div id="diodeCtrls" class="sim-group" style="gap:11px;">
            <div class="sim-group">
              <label class="sim-label-row" for="diodeMat"><span>Semiconductor Material</span></label>
              <select id="diodeMat" class="select">
                ${Object.entries(DIODES).map(([k, d]) => `<option value="${k}" ${k === diodeType ? 'selected' : ''}>${d.name}</option>`).join('')}
              </select>
            </div>
            <div class="sim-group"><label class="sim-label-row" for="dVs"><span>DC Bias Source (V_s)</span><span id="dVsVal" class="sim-pill">${vs.toFixed(2)} V</span></label><input id="dVs" type="range" min="-2.0" max="5.0" step="0.05" value="${vs}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="dR"><span>Series Resistor (R)</span><span id="dRVal" class="sim-pill">${rLoad} Ohm</span></label><input id="dR" type="range" min="47" max="500" step="10" value="${rLoad}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="dT"><span>Junction Temp (T)</span><span id="dTVal" class="sim-pill">${tempK} K</span></label><input id="dT" type="range" min="250" max="400" step="10" value="${tempK}" /></div>
          </div>

          <div id="rectCtrls" class="sim-group" style="display:none; gap:11px;">
            <div class="sim-group">
              <label class="sim-label-row" for="recType"><span>Rectifier Configuration</span></label>
              <select id="recType" class="select">
                <option value="half" ${rectType === 'half' ? 'selected' : ''}>Half-Wave Rectifier (1 Diode)</option>
                <option value="full" ${rectType === 'full' ? 'selected' : ''}>Full-Wave Bridge Rectifier (4 Diodes)</option>
              </select>
            </div>
            <div class="sim-group"><label class="sim-label-row" for="recVp"><span>AC Secondary Peak (Vp)</span><span id="recVpVal" class="sim-pill">${recVp} V</span></label><input id="recVp" type="range" min="5" max="24" step="1" value="${recVp}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="recRL"><span>Load Resistor R_L</span><span id="recRLVal" class="sim-pill">${recRL} Ohm</span></label><input id="recRL" type="range" min="100" max="2000" step="50" value="${recRL}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="recC"><span>Shunt Filter C (0=None)</span><span id="recCVal" class="sim-pill">${recC} uF</span></label><input id="recC" type="range" min="0" max="470" step="10" value="${recC}" /></div>
          </div>

          <div id="zenCtrls" class="sim-group" style="display:none; gap:11px;">
            <div class="sim-group">
              <label class="sim-label-row" for="zenVz"><span>Zener Breakdown V_z</span></label>
              <select id="zenVz" class="select">
                <option value="5.1" ${zenVz === 5.1 ? 'selected' : ''}>1N4733A (Vz = 5.1 V)</option>
                <option value="6.8" ${zenVz === 6.8 ? 'selected' : ''}>1N4736A (Vz = 6.8 V)</option>
                <option value="9.1" ${zenVz === 9.1 ? 'selected' : ''}>1N4739A (Vz = 9.1 V)</option>
              </select>
            </div>
            <div class="sim-group"><label class="sim-label-row" for="zenVs"><span>Unregulated Input V_in</span><span id="zenVsVal" class="sim-pill">${zenVs} V</span></label><input id="zenVs" type="range" min="3" max="20" step="0.5" value="${zenVs}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="zenRs"><span>Series Dropper R_s</span><span id="zenRsVal" class="sim-pill">${zenRs} Ohm</span></label><input id="zenRs" type="range" min="50" max="470" step="10" value="${zenRs}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="zenRL"><span>Load Resistor R_L</span><span id="zenRLVal" class="sim-pill">${zenRL} Ohm</span></label><input id="zenRL" type="range" min="100" max="1500" step="50" value="${zenRL}" /></div>
          </div>

          <div id="opCtrls" class="sim-group" style="display:none; gap:11px;">
            <div class="sim-group">
              <label class="sim-label-row" for="opTopo"><span>Op-Amp Topology (IC 741)</span></label>
              <select id="opTopo" class="select">
                <option value="inverting" ${opTopo === 'inverting' ? 'selected' : ''}>Inverting Amplifier (-Rf / Rin)</option>
                <option value="noninv" ${opTopo === 'noninv' ? 'selected' : ''}>Non-Inverting Amplifier (1 + Rf / Rin)</option>
              </select>
            </div>
            <div class="sim-group"><label class="sim-label-row" for="opRf"><span>Feedback Rf</span><span id="opRfVal" class="sim-pill">${rfK} kOhm</span></label><input id="opRf" type="range" min="5" max="100" step="1" value="${rfK}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="opRin"><span>Input Rin</span><span id="opRinVal" class="sim-pill">${rinK} kOhm</span></label><input id="opRin" type="range" min="2" max="50" step="1" value="${rinK}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="opVin"><span>Function Gen V_in</span><span id="opVinVal" class="sim-pill">${vinAmp.toFixed(1)} V</span></label><input id="opVin" type="range" min="0.5" max="6.0" step="0.2" value="${vinAmp}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="opVsat"><span>Supply Rail (&plusmn;V_sat)</span><span id="opVsatVal" class="sim-pill">&plusmn;${vsat} V</span></label><input id="opVsat" type="range" min="5" max="15" step="1" value="${vsat}" /></div>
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

          <div class="sim-card bg-blueprint">
            <div class="sim-card-head">
              <strong id="anaCircTitle" style="font-size:14px;">Live Circuit Diagram &amp; Digital Bench Meters</strong>
              <span class="badge badge-primary">Live Instruments</span>
            </div>
            <div id="anaCircuitSvg" style="padding:8px 12px;"></div>
          </div>

          <div class="sim-card">
            <div class="sim-card-head">
              <strong id="anaTitle" style="font-size:14px;">Shockley V-I Curve &amp; Load Line Q-Point</strong>
              <span id="anaBadge" class="badge badge-primary">Active</span>
            </div>
            <canvas id="anaCanvas" class="sim-canvas" style="height:290px;"></canvas>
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

    function solveZener() {
      const vOpen = zenVs * (zenRL / (zenRs + zenRL));
      const conducting = vOpen > zenVz;
      const vl = conducting ? zenVz : vOpen;
      const isMa = ((zenVs - vl) / zenRs) * 1000;
      const ilMa = (vl / zenRL) * 1000;
      const izMa = Math.max(0, isMa - ilMa);
      return { vl, isMa, ilMa, izMa, conducting };
    }

    function drawDiode(ctx, W, H, pal) {
      const q = solveDiodeQPoint(vs);
      const rdOhm = Math.abs(q.idMa) > 0.05 ? (DIODES[diodeType].n * q.vt) / (Math.abs(q.idMa) * 1e-3) : Infinity;

      container.querySelector('#anaT1L').textContent = 'Voltmeter V_D';
      container.querySelector('#anaT1').textContent = `${q.vd.toFixed(3)} V`;
      container.querySelector('#anaT2L').textContent = 'Ammeter I_D';
      container.querySelector('#anaT2').textContent = `${q.idMa.toFixed(2)} mA`;
      container.querySelector('#anaT3L').textContent = 'Dyn. r_d';
      container.querySelector('#anaT3').textContent = Number.isFinite(rdOhm) ? `${rdOhm.toFixed(1)} Ohm` : 'Open';
      container.querySelector('#anaT4L').textContent = 'Bias State';
      container.querySelector('#anaT4').textContent = vs >= DIODES[diodeType].vk ? 'Conducting' : (vs >= 0 ? 'Sub-Knee' : 'Reverse Cutoff');
      container.querySelector('#anaBadge').textContent = diodeType === 'si' ? 'Silicon PN (0.7V)' : 'Germanium PN (0.3V)';
      container.querySelector('#anaCircTitle').textContent = 'PN Junction Biasing Circuit with Series Ammeter & Shunt Voltmeter';

      container.querySelector('#anaCircuitSvg').innerHTML = `
        <svg viewBox="0 0 620 124" width="100%" style="max-height:122px; display:block;">
          <rect x="44" y="24" width="440" height="76" fill="none" stroke="var(--border-strong)" stroke-width="2" />
          <circle cx="44" cy="62" r="18" fill="var(--surface-solid)" stroke="var(--primary)" stroke-width="2" />
          <text x="44" y="66" text-anchor="middle" fill="var(--primary)" font-size="10.5" font-weight="800">${vs.toFixed(1)}V</text>
          <rect x="112" y="13" width="76" height="22" rx="4" fill="var(--surface-solid)" stroke="var(--warning)" stroke-width="1.8" />
          <text x="150" y="28" text-anchor="middle" fill="var(--ink)" font-size="10" font-weight="700">R=${rLoad}Ω</text>
          <circle cx="242" cy="24" r="16" fill="var(--surface-solid)" stroke="var(--success)" stroke-width="2" />
          <text x="242" y="28" text-anchor="middle" fill="var(--success)" font-size="10.5" font-weight="800">mA</text>
          <text x="242" y="52" text-anchor="middle" fill="var(--success)" font-size="10" font-weight="700">${q.idMa.toFixed(2)} mA</text>
          <!-- Diode Symbol -->
          <polygon points="342,14 366,24 342,34" fill="var(--primary)" stroke="var(--primary)" stroke-width="1.5" />
          <line x1="366" y1="13" x2="366" y2="35" stroke="var(--primary)" stroke-width="2.5" />
          <text x="354" y="50" text-anchor="middle" fill="var(--ink)" font-size="9.5" font-weight="700">${diodeType.toUpperCase()} Diode</text>
          <!-- Parallel Voltmeter across Diode -->
          <line x1="322" y1="24" x2="322" y2="74" stroke="var(--border-strong)" stroke-width="1.6" stroke-dasharray="3 2" />
          <line x1="386" y1="24" x2="386" y2="74" stroke="var(--border-strong)" stroke-width="1.6" stroke-dasharray="3 2" />
          <line x1="322" y1="74" x2="386" y2="74" stroke="var(--border-strong)" stroke-width="1.6" />
          <circle cx="354" cy="74" r="14" fill="var(--surface-solid)" stroke="var(--accent)" stroke-width="2" />
          <text x="354" y="78" text-anchor="middle" fill="var(--accent)" font-size="10.5" font-weight="800">V</text>
          <rect x="506" y="22" width="102" height="78" rx="8" fill="var(--surface-solid)" stroke="var(--border-strong)" stroke-width="1.5" />
          <text x="557" y="42" text-anchor="middle" fill="var(--muted)" font-size="9.5" font-weight="700">DMM METER</text>
          <text x="557" y="62" text-anchor="middle" fill="var(--primary)" font-size="11.5" font-weight="800">Vd=${q.vd.toFixed(2)} V</text>
          <text x="557" y="82" text-anchor="middle" fill="var(--success)" font-size="11.5" font-weight="800">Id=${q.idMa.toFixed(1)} mA</text>
        </svg>
      `;

      const pad = { l: 56, r: 28, t: 24, b: 32 };
      const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;
      const originX = pad.l + plotW * 0.3, originY = pad.t + plotH * 0.78;
      const xScale = plotW / 2.2, yScale = plotH / 55;

      ctx.strokeStyle = pal.grid; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(pad.l, originY); ctx.lineTo(pad.l + plotW, originY); ctx.moveTo(originX, pad.t); ctx.lineTo(originX, pad.t + plotH); ctx.stroke();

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

      if (vs > 0) {
        const xInt = originX + Math.min(1.1, vs) * xScale;
        const yInt = originY - Math.min(48, (vs / rLoad) * 1000) * yScale;
        ctx.setLineDash([5, 4]); ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(originX, yInt); ctx.lineTo(xInt, originY); ctx.stroke(); ctx.setLineDash([]);
      }

      const qx = originX + Math.min(1.0, Math.max(-0.6, q.vd)) * xScale;
      const qy = originY - Math.min(48, Math.max(-2, q.idMa)) * yScale;
      ctx.fillStyle = '#10b981'; ctx.beginPath(); ctx.arc(qx, qy, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pal.fg; ctx.font = '700 11.5px JetBrains Mono, monospace';
      ctx.fillText(`Q(${q.vd.toFixed(2)}V, ${q.idMa.toFixed(1)}mA)`, Math.min(qx + 10, W - 150), Math.max(pad.t + 16, qy - 8));
    }

    function drawRectifier(ctx, W, H, pal) {
      const drop = rectType === 'full' ? 1.4 : 0.7;
      const vPeakLoad = Math.max(0, recVp - drop);
      const isFull = rectType === 'full';
      const freq = 50;
      const rippleVpp = recC > 0 ? Math.min(vPeakLoad * 0.85, (vPeakLoad / recRL) / ((isFull ? 2 : 1) * freq * (recC * 1e-6))) : vPeakLoad;
      const vDc = recC > 0 ? Math.max(0, vPeakLoad - rippleVpp / 2) : (isFull ? (2 * vPeakLoad) / Math.PI : vPeakLoad / Math.PI);
      const gamma = vDc > 0.05 ? ((recC > 0 ? (rippleVpp / (2 * Math.sqrt(3))) / vDc : (isFull ? 0.482 : 1.21))) : 0;
      const piv = isFull ? recVp : recVp;

      container.querySelector('#anaT1L').textContent = 'DC Output V_dc'; container.querySelector('#anaT1').textContent = `${vDc.toFixed(2)} V`;
      container.querySelector('#anaT2L').textContent = 'Ripple Factor'; container.querySelector('#anaT2').textContent = gamma.toFixed(3);
      container.querySelector('#anaT3L').textContent = 'Peak Load Vp'; container.querySelector('#anaT3').textContent = `${vPeakLoad.toFixed(1)} V`;
      container.querySelector('#anaT4L').textContent = 'Diode PIV'; container.querySelector('#anaT4').textContent = `${piv.toFixed(1)} V`;
      container.querySelector('#anaBadge').textContent = recC > 0 ? `C=${recC} uF Filtered` : 'Unfiltered Output';
      container.querySelector('#anaCircTitle').textContent = `${isFull ? 'Full-Wave Bridge' : 'Half-Wave'} Rectifier + CRO Bench (${recC} uF Filter)`;

      container.querySelector('#anaCircuitSvg').innerHTML = `
        <svg viewBox="0 0 620 120" width="100%" style="max-height:118px; display:block;">
          <circle cx="52" cy="60" r="20" fill="var(--surface-solid)" stroke="var(--primary)" stroke-width="2" />
          <text x="52" y="57" text-anchor="middle" fill="var(--primary)" font-size="10" font-weight="800">${recVp}V AC</text>
          <text x="52" y="70" text-anchor="middle" fill="var(--muted)" font-size="8.5">50 Hz</text>
          <line x1="72" y1="44" x2="152" y2="44" stroke="var(--border-strong)" stroke-width="2" />
          <line x1="72" y1="76" x2="152" y2="76" stroke="var(--border-strong)" stroke-width="2" />
          <rect x="152" y="24" width="128" height="72" rx="8" fill="var(--surface-solid)" stroke="var(--warning)" stroke-width="2" />
          <text x="216" y="54" text-anchor="middle" fill="var(--ink)" font-size="11" font-weight="800">${isFull ? '4-DIODE BRIDGE' : '1N4007 DIODE'}</text>
          <text x="216" y="72" text-anchor="middle" fill="var(--muted)" font-size="9.5">${isFull ? '2-Diode Drop (1.4V)' : 'Half-Cycle Blocking'}</text>
          <line x1="280" y1="44" x2="438" y2="44" stroke="var(--border-strong)" stroke-width="2" />
          <line x1="280" y1="76" x2="438" y2="76" stroke="var(--border-strong)" stroke-width="2" />
          ${recC > 0 ? `<line x1="336" y1="44" x2="336" y2="55" stroke="var(--success)" stroke-width="2"/><line x1="322" y1="55" x2="350" y2="55" stroke="var(--success)" stroke-width="2.5"/><line x1="322" y1="64" x2="350" y2="64" stroke="var(--success)" stroke-width="2.5"/><line x1="336" y1="64" x2="336" y2="76" stroke="var(--success)" stroke-width="2"/><text x="336" y="92" text-anchor="middle" fill="var(--success)" font-size="9.5" font-weight="700">C=${recC}uF</text>` : ''}
          <rect x="410" y="36" width="56" height="48" rx="5" fill="var(--surface-solid)" stroke="var(--accent)" stroke-width="2" />
          <text x="438" y="64" text-anchor="middle" fill="var(--ink)" font-size="10" font-weight="700">RL=${recRL}Ω</text>
          <rect x="496" y="22" width="112" height="76" rx="8" fill="var(--surface-solid)" stroke="var(--border-strong)" stroke-width="1.5" />
          <text x="552" y="42" text-anchor="middle" fill="var(--muted)" font-size="9.5" font-weight="700">DC VOLTMETER</text>
          <text x="552" y="64" text-anchor="middle" fill="var(--success)" font-size="13" font-weight="800">${vDc.toFixed(2)} V</text>
          <text x="552" y="84" text-anchor="middle" fill="var(--primary)" font-size="10" font-weight="700">Ripple: ${gamma.toFixed(2)}</text>
        </svg>
      `;

      const pad = { l: 54, r: 24, t: 26, b: 32 };
      const plotW = W - pad.l - pad.r, midY = H * 0.56;
      const yScale = (H * 0.42) / Math.max(12, recVp);

      ctx.strokeStyle = pal.grid; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(pad.l, midY); ctx.lineTo(pad.l + plotW, midY); ctx.stroke();

      // AC Secondary Reference (dashed cyan)
      ctx.setLineDash([4, 3]); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.6; ctx.beginPath();
      for (let i = 0; i <= 200; i++) {
        const ang = (i / 200) * Math.PI * 4;
        const v = recVp * Math.sin(ang);
        const x = pad.l + (i / 200) * plotW, y = midY - v * yScale;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke(); ctx.setLineDash([]);

      // Rectified & Filtered Load Output (solid emerald)
      ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.8; ctx.beginPath();
      let capV = 0;
      const dt = 0.0002;
      const tau = Math.max(1e-4, recRL * (recC * 1e-6));
      for (let i = 0; i <= 200; i++) {
        const ang = (i / 200) * Math.PI * 4;
        const s = Math.sin(ang);
        const raw = isFull ? Math.max(0, Math.abs(recVp * s) - drop) : Math.max(0, recVp * s - drop);
        let vOut = raw;
        if (recC > 0) {
          capV = Math.max(raw, capV * Math.exp(-dt / tau));
          vOut = capV;
        }
        const x = pad.l + (i / 200) * plotW, y = midY - vOut * yScale;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = pal.muted; ctx.font = '11.5px JetBrains Mono, monospace';
      ctx.fillText(`Cyan Dashed: AC V_in (${recVp}V pk) | Green Solid: V_out (Vdc=${vDc.toFixed(2)}V, γ=${gamma.toFixed(2)})`, pad.l, H - 10);
    }

    function drawZener(ctx, W, H, pal) {
      const z = solveZener();
      container.querySelector('#anaT1L').textContent = 'Output V_L'; container.querySelector('#anaT1').textContent = `${z.vl.toFixed(2)} V`;
      container.querySelector('#anaT2L').textContent = 'Source I_s'; container.querySelector('#anaT2').textContent = `${z.isMa.toFixed(1)} mA`;
      container.querySelector('#anaT3L').textContent = 'Zener I_z'; container.querySelector('#anaT3').textContent = `${z.izMa.toFixed(1)} mA`;
      container.querySelector('#anaT4L').textContent = 'Regulator State'; container.querySelector('#anaT4').textContent = z.conducting ? 'Regulating (Locked)' : 'Below Breakdown';
      container.querySelector('#anaBadge').textContent = z.conducting ? `Clamped at ${zenVz} V` : 'Unregulated';
      container.querySelector('#anaCircTitle').textContent = `Zener Shunt Voltage Regulator Schematic (Vz = ${zenVz} V)`;

      container.querySelector('#anaCircuitSvg').innerHTML = `
        <svg viewBox="0 0 620 120" width="100%" style="max-height:118px; display:block;">
          <rect x="44" y="24" width="430" height="74" fill="none" stroke="var(--border-strong)" stroke-width="2" />
          <line x1="292" y1="24" x2="292" y2="98" stroke="var(--border-strong)" stroke-width="2" />
          <circle cx="44" cy="61" r="18" fill="var(--surface-solid)" stroke="var(--primary)" stroke-width="2" />
          <text x="44" y="65" text-anchor="middle" fill="var(--primary)" font-size="10.5" font-weight="800">${zenVs}V</text>
          <rect x="134" y="13" width="76" height="22" rx="4" fill="var(--surface-solid)" stroke="var(--warning)" stroke-width="1.8" />
          <text x="172" y="28" text-anchor="middle" fill="var(--ink)" font-size="10" font-weight="700">Rs=${zenRs}Ω</text>
          <!-- Reverse Biased Zener Symbol -->
          <polygon points="282,74 302,74 292,52" fill="${z.conducting ? '#10b981' : 'var(--muted)'}" />
          <polyline points="280,48 284,52 300,52 304,56" fill="none" stroke="${z.conducting ? '#10b981' : 'var(--muted)'}" stroke-width="2.2" />
          <text x="336" y="64" fill="var(--ink)" font-size="9.5" font-weight="700">Vz=${zenVz}V</text>
          <rect x="444" y="40" width="60" height="42" rx="5" fill="var(--surface-solid)" stroke="var(--accent)" stroke-width="2" />
          <text x="474" y="65" text-anchor="middle" fill="var(--ink)" font-size="10" font-weight="700">RL=${zenRL}Ω</text>
          <rect x="520" y="22" width="90" height="76" rx="8" fill="var(--surface-solid)" stroke="var(--border-strong)" stroke-width="1.5" />
          <text x="565" y="42" text-anchor="middle" fill="var(--muted)" font-size="9" font-weight="700">LOAD METER</text>
          <text x="565" y="63" text-anchor="middle" fill="var(--success)" font-size="12" font-weight="800">VL=${z.vl.toFixed(2)}V</text>
          <text x="565" y="82" text-anchor="middle" fill="var(--primary)" font-size="10" font-weight="700">Iz=${z.izMa.toFixed(1)}mA</text>
        </svg>
      `;

      const pad = { l: 54, r: 24, t: 24, b: 34 };
      const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;
      ctx.strokeStyle = pal.grid; ctx.beginPath(); ctx.moveTo(pad.l, pad.t + plotH); ctx.lineTo(pad.l + plotW, pad.t + plotH); ctx.stroke();

      ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.8; ctx.beginPath();
      for (let i = 0; i <= 100; i++) {
        const vin = 2 + (i / 100) * 18;
        const vo = Math.min(zenVz, vin * (zenRL / (zenRs + zenRL)));
        const x = pad.l + ((vin - 2) / 18) * plotW, y = pad.t + plotH - (vo / 12) * plotH;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      const curX = pad.l + ((zenVs - 2) / 18) * plotW, curY = pad.t + plotH - (z.vl / 12) * plotH;
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(curX, curY, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pal.fg; ctx.font = '700 11.5px JetBrains Mono, monospace';
      ctx.fillText(`(${zenVs}V, ${z.vl.toFixed(2)}V)`, Math.min(curX + 10, W - 130), Math.max(pad.t + 18, curY - 8));
      ctx.fillStyle = pal.muted;
      ctx.fillText(`Line Regulation Sweep V_in (2 -> 20 V) | Flat Plateau at V_z = ${zenVz} V`, pad.l, H - 10);
    }

    function drawOpAmp(ctx, W, H, pal) {
      const gain = opTopo === 'inverting' ? -(rfK / rinK) : 1 + rfK / rinK;
      const voutIdeal = gain * vinAmp;
      const voutPeak = Math.min(vsat, Math.abs(voutIdeal));
      const clipping = Math.abs(voutIdeal) > vsat;

      container.querySelector('#anaT1L').textContent = 'Closed-Loop Av'; container.querySelector('#anaT1').textContent = `${gain.toFixed(2)} V/V`;
      container.querySelector('#anaT2L').textContent = 'Ideal Peak V_out'; container.querySelector('#anaT2').textContent = `${Math.abs(voutIdeal).toFixed(1)} V`;
      container.querySelector('#anaT3L').textContent = 'Clamped V_out'; container.querySelector('#anaT3').textContent = `${voutPeak.toFixed(1)} V`;
      container.querySelector('#anaT4L').textContent = 'CRO Status'; container.querySelector('#anaT4').textContent = clipping ? 'Rail Saturated' : 'Linear Region';
      container.querySelector('#anaBadge').textContent = clipping ? 'CLIPPING ACTIVE' : 'Linear Sinusoid';
      container.querySelector('#anaCircTitle').textContent = `IC 741 ${opTopo === 'inverting' ? 'Inverting' : 'Non-Inverting'} Schematic & Dual-Channel CRO`;

      container.querySelector('#anaCircuitSvg').innerHTML = `
        <svg viewBox="0 0 620 120" width="100%" style="max-height:118px; display:block;">
          <circle cx="48" cy="64" r="18" fill="var(--surface-solid)" stroke="var(--primary)" stroke-width="2" />
          <text x="48" y="68" text-anchor="middle" fill="var(--primary)" font-size="10" font-weight="800">${vinAmp.toFixed(1)}V~</text>
          <line x1="66" y1="64" x2="112" y2="64" stroke="var(--border-strong)" stroke-width="2" />
          <rect x="112" y="54" width="66" height="20" rx="4" fill="var(--surface-solid)" stroke="var(--warning)" stroke-width="1.8" />
          <text x="145" y="68" text-anchor="middle" fill="var(--ink)" font-size="9.5" font-weight="700">Rin=${rinK}k</text>
          <line x1="178" y1="64" x2="232" y2="64" stroke="var(--border-strong)" stroke-width="2" />
          <!-- Feedback Rf -->
          <path d="M 206 64 V 24 H 364 V 70" fill="none" stroke="var(--border-strong)" stroke-width="1.8" />
          <rect x="252" y="14" width="70" height="20" rx="4" fill="var(--surface-solid)" stroke="var(--accent)" stroke-width="1.8" />
          <text x="287" y="28" text-anchor="middle" fill="var(--ink)" font-size="9.5" font-weight="700">Rf=${rfK}k</text>
          <!-- OpAmp Triangle -->
          <polygon points="232,42 232,98 320,70" fill="var(--surface-solid)" stroke="var(--primary)" stroke-width="2.2" />
          <text x="254" y="64" fill="var(--ink)" font-size="12" font-weight="800">${opTopo === 'inverting' ? '-' : '+'}</text>
          <text x="254" y="86" fill="var(--ink)" font-size="12" font-weight="800">${opTopo === 'inverting' ? '+' : '-'}</text>
          <text x="286" y="74" text-anchor="middle" fill="var(--primary)" font-size="10" font-weight="800">741</text>
          <line x1="320" y1="70" x2="430" y2="70" stroke="#10b981" stroke-width="2.4" />
          <rect x="440" y="24" width="166" height="72" rx="8" fill="var(--surface-solid)" stroke="var(--border-strong)" stroke-width="1.5" />
          <text x="523" y="44" text-anchor="middle" fill="var(--muted)" font-size="9.5" font-weight="700">CRO CH-A / CH-B</text>
          <text x="523" y="64" text-anchor="middle" fill="var(--primary)" font-size="11.5" font-weight="800">Gain Av = ${gain.toFixed(2)}</text>
          <text x="523" y="82" text-anchor="middle" fill="var(--success)" font-size="11" font-weight="800">Vout = &plusmn;${voutPeak.toFixed(1)} V</text>
        </svg>
      `;

      const pad = { l: 54, r: 24, t: 24, b: 32 };
      const plotW = W - pad.l - pad.r, midY = H / 2;
      const yScale = (H - pad.t - pad.b) / 34;

      ctx.strokeStyle = pal.grid; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(pad.l, midY); ctx.lineTo(pad.l + plotW, midY); ctx.stroke();

      ctx.setLineDash([5, 4]); ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 1.4;
      [midY - vsat * yScale, midY + vsat * yScale].forEach((ry) => {
        ctx.beginPath(); ctx.moveTo(pad.l, ry); ctx.lineTo(pad.l + plotW, ry); ctx.stroke();
      });
      ctx.setLineDash([]);

      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.2; ctx.beginPath();
      for (let i = 0; i <= 180; i++) {
        const ang = (i / 180) * Math.PI * 4;
        const val = vinAmp * Math.sin(ang);
        const x = pad.l + (i / 180) * plotW, y = midY - val * yScale;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.8; ctx.beginPath();
      for (let i = 0; i <= 180; i++) {
        const ang = (i / 180) * Math.PI * 4;
        const val = Math.max(-vsat, Math.min(vsat, gain * vinAmp * Math.sin(ang)));
        const x = pad.l + (i / 180) * plotW, y = midY - val * yScale;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = pal.muted; ctx.font = '11.5px JetBrains Mono, monospace';
      ctx.fillText(`+Vsat = +${vsat}V | Cyan: V_in (${vinAmp.toFixed(1)}V) | Green: V_out (${gain.toFixed(1)}x)`, pad.l, H - 10);
    }

    function render() {
      container.querySelectorAll('[data-ana-tab]').forEach((b) => {
        b.className = `btn btn-sm ${b.getAttribute('data-ana-tab') === mode ? 'btn-primary' : 'btn-secondary'}`;
      });
      container.querySelector('#anaMode').value = mode;
      container.querySelector('#diodeCtrls').style.display = mode === 'diode' ? 'flex' : 'none';
      container.querySelector('#rectCtrls').style.display = mode === 'rectifier' ? 'flex' : 'none';
      container.querySelector('#zenCtrls').style.display = mode === 'zener' ? 'flex' : 'none';
      container.querySelector('#opCtrls').style.display = mode === 'opamp' ? 'flex' : 'none';

      const titles = {
        diode: 'Shockley V-I Curve & Load Line Q-Point',
        rectifier: 'Dual-Trace CRO: AC Input vs Rectified & Filtered Output',
        zener: 'Zener Line Regulation Characteristic Curve',
        opamp: 'IC 741 Dual-Trace CRO (V_in vs Clamped V_out)'
      };
      container.querySelector('#anaTitle').textContent = titles[mode] || titles.diode;

      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 700, 290);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);
      if (mode === 'diode') drawDiode(ctx, W, H, pal);
      else if (mode === 'rectifier') drawRectifier(ctx, W, H, pal);
      else if (mode === 'zener') drawZener(ctx, W, H, pal);
      else drawOpAmp(ctx, W, H, pal);
    }

    container.querySelectorAll('[data-ana-tab]').forEach((b) => {
      b.addEventListener('click', () => { mode = b.getAttribute('data-ana-tab'); render(); });
    });
    container.querySelector('#anaMode').addEventListener('change', (e) => { mode = e.target.value; render(); });
    container.querySelector('#diodeMat').addEventListener('change', (e) => { diodeType = e.target.value; render(); });
    container.querySelector('#dVs').addEventListener('input', (e) => { vs = Number(e.target.value); container.querySelector('#dVsVal').textContent = `${vs.toFixed(2)} V`; render(); });
    container.querySelector('#dR').addEventListener('input', (e) => { rLoad = Number(e.target.value); container.querySelector('#dRVal').textContent = `${rLoad} Ohm`; render(); });
    container.querySelector('#dT').addEventListener('input', (e) => { tempK = Number(e.target.value); container.querySelector('#dTVal').textContent = `${tempK} K`; render(); });

    container.querySelector('#recType').addEventListener('change', (e) => { rectType = e.target.value; render(); });
    container.querySelector('#recVp').addEventListener('input', (e) => { recVp = Number(e.target.value); container.querySelector('#recVpVal').textContent = `${recVp} V`; render(); });
    container.querySelector('#recRL').addEventListener('input', (e) => { recRL = Number(e.target.value); container.querySelector('#recRLVal').textContent = `${recRL} Ohm`; render(); });
    container.querySelector('#recC').addEventListener('input', (e) => { recC = Number(e.target.value); container.querySelector('#recCVal').textContent = `${recC} uF`; render(); });

    container.querySelector('#zenVz').addEventListener('change', (e) => { zenVz = Number(e.target.value); render(); });
    container.querySelector('#zenVs').addEventListener('input', (e) => { zenVs = Number(e.target.value); container.querySelector('#zenVsVal').textContent = `${zenVs} V`; render(); });
    container.querySelector('#zenRs').addEventListener('input', (e) => { zenRs = Number(e.target.value); container.querySelector('#zenRsVal').textContent = `${zenRs} Ohm`; render(); });
    container.querySelector('#zenRL').addEventListener('input', (e) => { zenRL = Number(e.target.value); container.querySelector('#zenRLVal').textContent = `${zenRL} Ohm`; render(); });

    container.querySelector('#opTopo').addEventListener('change', (e) => { opTopo = e.target.value; render(); });
    container.querySelector('#opRf').addEventListener('input', (e) => { rfK = Number(e.target.value); container.querySelector('#opRfVal').textContent = `${rfK} kOhm`; render(); });
    container.querySelector('#opRin').addEventListener('input', (e) => { rinK = Number(e.target.value); container.querySelector('#opRinVal').textContent = `${rinK} kOhm`; render(); });
    container.querySelector('#opVin').addEventListener('input', (e) => { vinAmp = Number(e.target.value); container.querySelector('#opVinVal').textContent = `${vinAmp.toFixed(1)} V`; render(); });
    container.querySelector('#opVsat').addEventListener('input', (e) => { vsat = Number(e.target.value); container.querySelector('#opVsatVal').textContent = `+-${vsat} V`; render(); });

    container.querySelector('#anaLogBtn').addEventListener('click', () => {
      if (!onLog) return;
      if (mode === 'diode') {
        const q = solveDiodeQPoint(vs);
        onLog({ Module: 'PN Diode', Material: diodeType.toUpperCase(), Vs_V: vs, Vd_V: Number(q.vd.toFixed(3)), Id_mA: Number(q.idMa.toFixed(2)) });
      } else if (mode === 'rectifier') {
        const drop = rectType === 'full' ? 1.4 : 0.7;
        const vPk = Math.max(0, recVp - drop);
        const vDc = recC > 0 ? Math.max(0, vPk - (vPk / recRL) / (2 * (rectType === 'full' ? 100 : 50) * recC * 1e-6)) : (rectType === 'full' ? (2 * vPk) / Math.PI : vPk / Math.PI);
        onLog({ Module: `Rectifier-${rectType}`, Vp_V: recVp, C_uF: recC, RL_Ohm: recRL, Vdc_V: Number(vDc.toFixed(2)) });
      } else if (mode === 'zener') {
        const z = solveZener();
        onLog({ Module: 'Zener-Reg', Vz_V: zenVz, Vin_V: zenVs, VL_V: Number(z.vl.toFixed(2)), Iz_mA: Number(z.izMa.toFixed(1)) });
      } else {
        const gain = opTopo === 'inverting' ? -(rfK / rinK) : 1 + rfK / rinK;
        const vout = Math.min(vsat, Math.abs(gain * vinAmp));
        onLog({ Module: `OpAmp-${opTopo}`, Rf_Rin: `${rfK}/${rinK}k`, Gain: Number(gain.toFixed(2)), Vin_V: vinAmp, Vout_Peak_V: Number(vout.toFixed(2)) });
      }
    });

    render();
    return ZCOER.canvas.bindLifecycle(render);
  };
})(window);
