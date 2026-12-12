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
    { id: 'opamp', short: 'Op-Amp IC 741 CRO' },
    { id: 'antilog-wire', short: 'Anti-Log Amp (Wire)' },
    { id: 'log-wire', short: 'Log Amp (Wire)' }
  ];

  const WIRE_COLORS = ['#dc2626', '#111827', '#2563eb', '#059669', '#d97706', '#7c3aed'];

  function edgeKey(a, b) {
    return a < b ? `${a}-${b}` : `${b}-${a}`;
  }

  ZCOER.simulations.diodeOpamp = function (container, onLog, initPreset) {
    let mode = (initPreset && initPreset.mode) || 'diode';
    if (!ANALOG_MODES.some((m) => m.id === mode)) mode = 'diode';

    let diodeType = (initPreset && initPreset.diodeType) || 'si', vs = 1.5, tempK = 300, rLoad = 100;
    let rectType = (initPreset && initPreset.rectType) || 'full', recVp = 12, recRL = 470, recC = 100;
    let zenVs = 12, zenVz = 5.1, zenRs = 150, zenRL = 470;
    let opTopo = (initPreset && initPreset.opTopo) || 'inverting', rfK = 47, rinK = 10, vinAmp = 2.5, vsat = 12;

    // Interactive Anti-Log & Log Amplifier Voltmeter Wiring Bench state
    let logVin = 0.42, logRfK = 100, logTempC = 27;
    let logWires = [];
    let selectedPin = null;
    let showInstructions = false;
    let logCheckedOk = false;
    let logRunning = false;
    let logStatusMsg = 'Wire Input Voltmeter (1+, 2-) across Input Voltage (3, GND) and Output Voltmeter (5+, 6-) across Output (7, 8).';
    let logStatusKind = 'info';

    const LOG_PINS = [
      { id: '1', x: 162, y: 184, color: '#dc2626', lx: 175, ly: 176, comp: 'Vin+ Meter' },
      { id: '2', x: 130, y: 184, color: '#0f172a', lx: 117, ly: 176, comp: 'Vin- Meter' },
      { id: '3', x: 254, y: 126, color: '#dc2626', lx: 266, ly: 145, comp: 'V_in +' },
      { id: '4', x: 432, y: 158, color: '#0f172a', lx: 444, ly: 173, comp: 'OpAmp + GND' },
      { id: '5', x: 742, y: 164, color: '#dc2626', lx: 755, ly: 156, comp: 'Vout+ Meter' },
      { id: '6', x: 710, y: 164, color: '#0f172a', lx: 697, ly: 156, comp: 'Vout- Meter' },
      { id: '7', x: 616, y: 126, color: '#dc2626', lx: 592, ly: 158, comp: 'V_out' },
      { id: '8', x: 616, y: 184, color: '#0f172a', lx: 598, ly: 178, comp: 'Ref GND' }
    ];

    function validateLogWires() {
      const pairs = new Set(logWires.map((w) => edgeKey(w.a, w.b)));
      const hasInPos = pairs.has(edgeKey('1', '3'));
      const hasInGnd = pairs.has(edgeKey('2', '4')) || pairs.has(edgeKey('2', '8'));
      const hasOutPos = pairs.has(edgeKey('5', '7'));
      const hasOutGnd = pairs.has(edgeKey('6', '8')) || pairs.has(edgeKey('6', '4'));
      const wrongPol = pairs.has(edgeKey('2', '3')) || pairs.has(edgeKey('6', '7')) || pairs.has(edgeKey('1', '7')) || pairs.has(edgeKey('5', '3'));
      if (wrongPol) return { ok: false, msg: 'Incorrect polarity or crossed meter lead! Red (+): 1->3 and 5->7. Black (-): 2->4/8 and 6->8/4.' };
      if (hasInPos && hasInGnd && hasOutPos && hasOutGnd) {
        return { ok: true, msg: 'Connections Verified! Both Input & Output Voltmeters properly wired. Click Start to power IC 741.' };
      }
      const missing = [];
      if (!hasInPos) missing.push('1-3 (Input V+ Red)');
      if (!hasInGnd) missing.push('2-4 or 2-8 (Input V- GND)');
      if (!hasOutPos) missing.push('5-7 (Output V+ Red)');
      if (!hasOutGnd) missing.push('6-8 or 6-4 (Output V- GND)');
      return { ok: false, msg: `Missing meter connections: ${missing.join(', ')}.` };
    }

    function solveLogFamily() {
      const isAnti = mode === 'antilog-wire';
      const vt = (1.380649e-23 * (logTempC + 273.15)) / 1.602176e-19;
      const n = 1.65;
      const Is = 1.2e-9; // 1N4007 effective forward scale current (A)
      const rfOhm = logRfK * 1000;
      if (isAnti) {
        const idAmp = Is * (Math.exp(Math.min(28, logVin / (n * vt))) - 1);
        const vOut = -Math.max(-13.5, Math.min(13.5, idAmp * rfOhm));
        return { vin: logVin, vOut, iMa: idAmp * 1000, saturated: Math.abs(vOut) >= 13.49, vt };
      }
      const vinLog = Math.max(0.05, logVin * 10); // Log amp sweep 0.5V .. 7.5V
      const iIn = vinLog / rfOhm;
      const vOut = -Math.max(-13.5, Math.min(13.5, n * vt * Math.log(Math.max(1.01, iIn / Is))));
      return { vin: vinLog, vOut, iMa: iIn * 1000, saturated: false, vt };
    }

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
              <option value="antilog-wire" ${mode === 'antilog-wire' ? 'selected' : ''}>Anti-Log Amplifier (IC 741 + Voltmeters)</option>
              <option value="log-wire" ${mode === 'log-wire' ? 'selected' : ''}>Logarithmic Amplifier (IC 741 + Voltmeters)</option>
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

          <div id="logWireCtrls" class="sim-group" style="display:none; gap:11px;">
            <div class="sim-group">
              <label class="sim-label-row" for="logVinSlider">
                <span id="logVinLbl">Input Voltage (V_in)</span>
                <span id="logVinVal" class="sim-pill">${logVin.toFixed(2)} V</span>
              </label>
              <input id="logVinSlider" type="range" min="0.10" max="0.72" step="0.02" value="${logVin}" />
            </div>
            <div class="sim-group">
              <label class="sim-label-row" for="logRfSlider">
                <span>Resistor R (Feedback / Input)</span>
                <span id="logRfVal" class="sim-pill">${logRfK} kOhm</span>
              </label>
              <input id="logRfSlider" type="range" min="10" max="220" step="10" value="${logRfK}" />
            </div>
            <div class="sim-group">
              <label class="sim-label-row" for="logTempSlider">
                <span>Ambient Temp (T)</span>
                <span id="logTempVal" class="sim-pill">${logTempC} &deg;C</span>
              </label>
              <input id="logTempSlider" type="range" min="15" max="65" step="2" value="${logTempC}" />
            </div>
            <p style="font-size:12px; color:var(--muted); line-height:1.45;">Click numbered pins <code class="mono">1..8</code> on the schematic to wire the yellow Input &amp; Output Voltmeters, then click <strong>Check Connections</strong> and <strong>Start</strong>.</p>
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

          <div class="sim-card bg-blueprint" id="anaCircuitCard">
            <div class="sim-card-head" id="anaDefHead">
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

    function drawLogAmpWireBench(ctx, W, H, pal) {
      const isAnti = mode === 'antilog-wire';
      const sol = solveLogFamily();
      const inDisp = logRunning ? `${sol.vin.toFixed(2)} V` : '--- V';
      const outDisp = logRunning ? `${sol.vOut.toFixed(3)} V` : '--- V';

      container.querySelector('#anaT1L').textContent = 'Input Voltmeter';
      container.querySelector('#anaT1').textContent = logRunning ? `${sol.vin.toFixed(2)} V` : 'Unpowered';
      container.querySelector('#anaT2L').textContent = 'Output Voltmeter';
      container.querySelector('#anaT2').textContent = logRunning ? `${sol.vOut.toFixed(3)} V` : 'Wire First';
      container.querySelector('#anaT3L').textContent = 'Diode Current I_d';
      container.querySelector('#anaT3').textContent = logRunning ? `${sol.iMa.toFixed(3)} mA` : '0.000 mA';
      container.querySelector('#anaT4L').textContent = 'Bench State';
      container.querySelector('#anaT4').textContent = logRunning ? (sol.saturated ? 'Saturated Rail' : 'Running Active') : (logCheckedOk ? 'Ready (Click Start)' : 'Wiring Mode');
      container.querySelector('#anaBadge').textContent = isAnti ? 'Exponential Transfer' : 'Logarithmic Transfer';

      const statusCol = logStatusKind === 'success' ? 'badge-success' : (logStatusKind === 'danger' ? 'badge-danger' : 'badge-primary');
      const wiresSvg = logWires.map((w, idx) => {
        const p1 = LOG_PINS.find((p) => p.id === w.a);
        const p2 = LOG_PINS.find((p) => p.id === w.b);
        if (!p1 || !p2) return '';
        const mx = (p1.x + p2.x) / 2;
        const drop = Math.max(26, Math.abs(p1.x - p2.x) * 0.18 + (idx % 3) * 14);
        const cy = Math.max(p1.y, p2.y) + drop;
        return `<path data-wire-idx="${idx}" d="M ${p1.x} ${p1.y} Q ${mx} ${Math.min(248, cy)} ${p2.x} ${p2.y}" fill="none" stroke="${w.color}" stroke-width="3.2" stroke-linecap="round" style="cursor:pointer;"><title>Click wire ${w.a}-${w.b} to disconnect</title></path>`;
      }).join('');

      const pinSvg = LOG_PINS.map((p) => {
        const isSel = selectedPin === p.id;
        return `
          <g data-log-pin="${p.id}" style="cursor:pointer;">
            <circle cx="${p.x}" cy="${p.y}" r="${isSel ? 12 : 9}" fill="transparent" />
            <circle cx="${p.x}" cy="${p.y}" r="${isSel ? 7.5 : 6}" fill="${isSel ? '#3b82f6' : p.color}" stroke="#ffffff" stroke-width="1.8" />
            <text x="${p.lx}" y="${p.ly}" text-anchor="middle" fill="#0284c7" font-size="12" font-weight="800">${p.id}</text>
          </g>
        `;
      }).join('');

      // Input & Feedback component art (Diode vs Resistor placement changes cleanly between Anti-Log & Log)
      const diodeArtX = (x, y) => `
        <line x1="${x - 28}" y1="${y}" x2="${x + 28}" y2="${y}" stroke="#64748b" stroke-width="2.5"/>
        <rect x="${x - 16}" y="${y - 9}" width="32" height="18" rx="3" fill="#1f2937" stroke="#111827" stroke-width="1"/>
        <rect x="${x - 11}" y="${y - 9}" width="5" height="18" fill="#cbd5e1"/>
        <text x="${x}" y="${y - 16}" text-anchor="middle" fill="#0f172a" font-size="11" font-weight="700">1N4007</text>
        <text x="${x}" y="${y + 24}" text-anchor="middle" fill="#0f172a" font-size="12" font-family="Georgia, serif">Diode</text>
      `;
      const resArtX = (x, y) => `
        <line x1="${x - 32}" y1="${y}" x2="${x + 32}" y2="${y}" stroke="#64748b" stroke-width="2.4"/>
        <rect x="${x - 20}" y="${y - 7}" width="40" height="14" rx="5" fill="#e6cfa3" stroke="#b49a6a" stroke-width="1.2"/>
        <rect x="${x - 13}" y="${y - 7}" width="3.5" height="14" fill="#92400e"/>
        <rect x="${x - 6}" y="${y - 7}" width="3.5" height="14" fill="#111827"/>
        <rect x="${x + 2}" y="${y - 7}" width="3.5" height="14" fill="#eab308"/>
        <rect x="${x + 11}" y="${y - 7}" width="3.5" height="14" fill="#ca8a04"/>
        <text x="${x}" y="${y - 14}" text-anchor="middle" fill="#0f172a" font-size="11" font-weight="700">${logRfK}k ohms</text>
        <text x="${x}" y="${y + 22}" text-anchor="middle" fill="#0f172a" font-size="12.5" font-family="Georgia, serif">Resistor</text>
      `;
      const dmmSvg = (x, y, title, valTxt, pLeft, pRight) => `
        <g>
          <text x="${x + 48}" y="${y - 6}" text-anchor="middle" fill="#0f172a" font-size="11.5" font-weight="700">${title}</text>
          <rect x="${x}" y="${y}" width="96" height="58" rx="6" fill="#eab308" stroke="#ca8a04" stroke-width="1.6"/>
          <rect x="${x + 7}" y="${y + 7}" width="66" height="44" rx="3" fill="#cbd5e1" stroke="#475569" stroke-width="1.2"/>
          <text x="${x + 40}" y="${y + 34}" text-anchor="middle" fill="#0f172a" font-family="JetBrains Mono, monospace" font-size="13" font-weight="800">${valTxt}</text>
          <circle cx="${x + 84}" cy="${y + 16}" r="5" fill="#b45309" stroke="#78350f"/><text x="${x + 84}" y="${y + 19}" text-anchor="middle" fill="#fff" font-size="7" font-weight="800">A</text>
          <circle cx="${x + 84}" cy="${y + 30}" r="5" fill="#b45309" stroke="#78350f"/><text x="${x + 84}" y="${y + 33}" text-anchor="middle" fill="#fff" font-size="7" font-weight="800">V</text>
          <circle cx="${x + 84}" cy="${y + 44}" r="5" fill="#b45309" stroke="#78350f"/><text x="${x + 84}" y="${y + 47}" text-anchor="middle" fill="#fff" font-size="7" font-weight="800">R</text>
          <line x1="${pLeft.x}" y1="${y + 58}" x2="${pLeft.x}" y2="${pLeft.y - 6}" stroke="#0f172a" stroke-width="2.2"/>
          <line x1="${pRight.x}" y1="${y + 58}" x2="${pRight.x}" y2="${pRight.y - 6}" stroke="#dc2626" stroke-width="2.2"/>
        </g>
      `;

      container.querySelector('#anaCircuitSvg').innerHTML = `
        <div class="circuit-bench-header" style="margin:-8px -12px 10px; border-radius:6px 6px 0 0;">
          <span class="circuit-bench-title">${isAnti ? 'Anti-Log Amplifier' : 'Logarithmic Amplifier'}</span>
          <div style="display:flex; gap:8px; align-items:center;">
            <span class="badge ${statusCol}" style="background:#ffffff; color:#0f172a; font-size:11px;">${logRunning ? 'LIVE DMM ACTIVE' : (logCheckedOk ? 'VERIFIED' : `${logWires.length} Wires`)}</span>
            <button type="button" id="logInstBtn" class="btn btn-crimson btn-sm">Instructions</button>
          </div>
        </div>
        ${showInstructions ? `
          <div class="card" style="padding:12px 14px; margin-bottom:10px; border-left:4px solid #dc2626; background:var(--bg-subtle); font-size:12.5px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
              <strong>Connection Instructions (${isAnti ? 'Anti-Log Amplifier' : 'Logarithmic Amplifier'})</strong>
              <button type="button" id="logAutoWireBtn" class="btn btn-primary btn-sm">Auto-Wire Connections</button>
            </div>
            <ol style="padding-left:18px; line-height:1.6; margin:0; color:var(--ink-2);">
              <li>Connect Input Voltmeter Red pin <code class="mono">1</code> &rarr; Input Voltage pin <code class="mono">3</code>, and Black pin <code class="mono">2</code> &rarr; Ground pin <code class="mono">4</code> (or <code class="mono">8</code>).</li>
              <li>Connect Output Voltmeter Red pin <code class="mono">5</code> &rarr; Output pin <code class="mono">7</code>, and Black pin <code class="mono">6</code> &rarr; Ground pin <code class="mono">8</code> (or <code class="mono">4</code>).</li>
              <li>Click <strong>Check Connections</strong> (red button), then click <strong>Start</strong> and vary <code class="mono">V_in</code> to trace the transfer curve.</li>
            </ol>
          </div>
        ` : ''}
        <div style="background:#ffffff; border:1px solid #cbd5e1; border-radius:6px; padding:8px 10px 4px; overflow-x:auto;">
          <svg viewBox="0 0 820 250" width="100%" style="min-width:600px; max-height:255px; display:block;">
            ${dmmSvg(98, 108, 'Input Voltmeter', inDisp, LOG_PINS[1], LOG_PINS[0])}
            ${dmmSvg(678, 88, 'Output Voltmeter', outDisp, LOG_PINS[5], LOG_PINS[4])}

            <!-- Input Source Stack at Pin 3 -->
            <text x="254" y="88" text-anchor="middle" fill="#0f172a" font-size="13" font-family="Georgia, serif">Input</text>
            <text x="254" y="104" text-anchor="middle" fill="#0f172a" font-size="13" font-family="Georgia, serif">Voltage</text>
            <line x1="254" y1="126" x2="254" y2="152" stroke="#111827" stroke-width="2.2"/>
            <circle cx="254" cy="166" r="14" fill="#ffffff" stroke="#111827" stroke-width="2"/>
            <text x="254" y="164" text-anchor="middle" fill="#111827" font-size="11" font-weight="800">+</text>
            <text x="254" y="176" text-anchor="middle" fill="#111827" font-size="12" font-weight="800">-</text>
            <line x1="254" y1="180" x2="254" y2="198" stroke="#111827" stroke-width="2.2"/>
            <line x1="242" y1="198" x2="266" y2="198" stroke="#111827" stroke-width="2"/>
            <line x1="246" y1="204" x2="262" y2="204" stroke="#111827" stroke-width="2"/>
            <line x1="250" y1="210" x2="258" y2="210" stroke="#111827" stroke-width="2"/>
            <text x="254" y="226" text-anchor="middle" fill="#0f172a" font-size="12" font-family="Georgia, serif">Ground</text>

            <!-- Signal wire Pin 3 -> Input Element -> OpAmp (-) -->
            <line x1="254" y1="126" x2="472" y2="126" stroke="#111827" stroke-width="2.4"/>
            ${isAnti ? diodeArtX(332, 126) : resArtX(332, 126)}

            <!-- Feedback Loop -->
            <path d="M 384 126 V 42 H 558 V 142" fill="none" stroke="#111827" stroke-width="2.4"/>
            ${isAnti ? resArtX(472, 42) : diodeArtX(472, 42)}

            <!-- Non-Inverting Pin 4 Ground -->
            <line x1="432" y1="158" x2="472" y2="158" stroke="#111827" stroke-width="2.4"/>
            <line x1="432" y1="158" x2="432" y2="198" stroke="#111827" stroke-width="2.2"/>
            <line x1="420" y1="198" x2="444" y2="198" stroke="#111827" stroke-width="2"/>
            <line x1="424" y1="204" x2="440" y2="204" stroke="#111827" stroke-width="2"/>
            <line x1="428" y1="210" x2="436" y2="210" stroke="#111827" stroke-width="2"/>
            <text x="432" y="226" text-anchor="middle" fill="#0f172a" font-size="12" font-family="Georgia, serif">Ground</text>

            <!-- IC 741 Triangle -->
            <polygon points="472,96 472,188 552,142" fill="#ffffff" stroke="#111827" stroke-width="2.6"/>
            <text x="480" y="131" fill="#111827" font-size="15" font-weight="800">-</text>
            <text x="480" y="164" fill="#111827" font-size="14" font-weight="800">+</text>
            <text x="514" y="147" text-anchor="middle" fill="#0f172a" font-size="12" font-weight="800">IC 741</text>
            <text x="530" y="178" fill="#0f172a" font-size="12" font-family="Georgia, serif">Op-Amp</text>

            <!-- Output Line to Pin 7 + Ground Pin 8 -->
            <line x1="552" y1="142" x2="616" y2="142" stroke="#111827" stroke-width="2.4"/>
            <line x1="616" y1="126" x2="616" y2="142" stroke="#111827" stroke-width="2.4"/>
            <text x="616" y="106" text-anchor="middle" fill="#0f172a" font-size="13" font-family="Georgia, serif">Output</text>
            <text x="616" y="120" text-anchor="middle" fill="#0f172a" font-size="13" font-family="Georgia, serif">Voltage</text>
            <line x1="616" y1="184" x2="616" y2="202" stroke="#111827" stroke-width="2"/>
            <line x1="604" y1="202" x2="628" y2="202" stroke="#111827" stroke-width="2"/>
            <line x1="608" y1="208" x2="624" y2="208" stroke="#111827" stroke-width="2"/>
            <line x1="612" y1="214" x2="620" y2="214" stroke="#111827" stroke-width="2"/>
            <text x="576" y="216" text-anchor="end" fill="#0f172a" font-size="12" font-family="Georgia, serif">Ground</text>

            ${wiresSvg}
            ${pinSvg}
          </svg>
        </div>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-top:10px;">
          <span style="font-size:12.5px; color:${logStatusKind === 'danger' ? 'var(--danger)' : (logStatusKind === 'success' ? 'var(--success)' : 'var(--muted)')}; font-weight:600;">${logStatusMsg}</span>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" id="logCheckBtn" class="btn btn-crimson btn-sm">Check Connections</button>
            <button type="button" id="logStartBtn" class="btn ${logCheckedOk ? 'btn-success' : 'btn-slate-disabled'} btn-sm" ${logCheckedOk ? '' : 'disabled'}>${logRunning ? 'Running Live' : 'Start'}</button>
            <button type="button" id="logResetBtn" class="btn btn-amber btn-sm">Reset</button>
          </div>
        </div>
      `;

      // Bind interactive wiring & bench buttons
      container.querySelector('#logInstBtn').addEventListener('click', () => { showInstructions = !showInstructions; render(); });
      const autoBtn = container.querySelector('#logAutoWireBtn');
      if (autoBtn) {
        autoBtn.addEventListener('click', () => {
          logWires = [
            { a: '1', b: '3', color: '#dc2626' },
            { a: '2', b: '4', color: '#111827' },
            { a: '5', b: '7', color: '#dc2626' },
            { a: '6', b: '8', color: '#111827' }
          ];
          selectedPin = null;
          const res = validateLogWires();
          logCheckedOk = res.ok;
          logStatusMsg = res.msg;
          logStatusKind = res.ok ? 'success' : 'danger';
          render();
        });
      }
      container.querySelectorAll('[data-log-pin]').forEach((el) => {
        el.addEventListener('click', () => {
          const pinId = el.getAttribute('data-log-pin');
          if (!selectedPin) {
            selectedPin = pinId;
            logStatusMsg = `Selected terminal ${pinId}. Click another terminal to complete wire.`;
            logStatusKind = 'info';
          } else if (selectedPin === pinId) {
            selectedPin = null;
          } else {
            const k = edgeKey(selectedPin, pinId);
            if (!logWires.some((w) => edgeKey(w.a, w.b) === k)) {
              logWires.push({ a: selectedPin, b: pinId, color: WIRE_COLORS[logWires.length % WIRE_COLORS.length] });
            }
            selectedPin = null;
            logCheckedOk = false;
            logRunning = false;
          }
          render();
        });
      });
      container.querySelectorAll('[data-wire-idx]').forEach((el) => {
        el.addEventListener('click', () => {
          const i = Number(el.getAttribute('data-wire-idx'));
          logWires.splice(i, 1);
          logCheckedOk = false;
          logRunning = false;
          render();
        });
      });
      container.querySelector('#logCheckBtn').addEventListener('click', () => {
        const res = validateLogWires();
        logCheckedOk = res.ok;
        if (!res.ok) logRunning = false;
        logStatusMsg = res.msg;
        logStatusKind = res.ok ? 'success' : 'danger';
        render();
      });
      container.querySelector('#logStartBtn').addEventListener('click', () => {
        if (!logCheckedOk) return;
        logRunning = true;
        logStatusMsg = `Live Sweep Active! Vary Input Voltage (V_in) slider on left to measure V_out.`;
        logStatusKind = 'success';
        render();
      });
      container.querySelector('#logResetBtn').addEventListener('click', () => {
        logWires = [];
        selectedPin = null;
        logCheckedOk = false;
        logRunning = false;
        logStatusKind = 'info';
        logStatusMsg = 'Reset complete. Click pins 1..8 to connect Input & Output Voltmeters.';
        render();
      });

      // Plot transfer curve below circuit bench
      const pad = { l: 56, r: 24, t: 22, b: 34 };
      const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;
      ctx.strokeStyle = pal.grid; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(pad.l, pad.t + plotH); ctx.lineTo(pad.l + plotW, pad.t + plotH); ctx.moveTo(pad.l, pad.t); ctx.lineTo(pad.l, pad.t + plotH); ctx.stroke();

      const vt = (1.380649e-23 * (logTempC + 273.15)) / 1.602176e-19;
      const n = 1.65, Is = 1.2e-9, rfOhm = logRfK * 1000;
      ctx.strokeStyle = logRunning ? '#10b981' : '#94a3b8';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const xFrac = i / 120;
        const vinV = isAnti ? (0.05 + xFrac * 0.70) : (0.1 + xFrac * 7.4);
        const voAbs = isAnti
          ? Math.min(13.5, Is * (Math.exp(Math.min(28, vinV / (n * vt))) - 1) * rfOhm)
          : Math.min(13.5, Math.max(0, n * vt * Math.log(Math.max(1.01, (vinV / rfOhm) / Is))));
        const px = pad.l + xFrac * plotW;
        const py = pad.t + plotH - (voAbs / 14) * plotH;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();

      if (logRunning) {
        const curFrac = isAnti ? (sol.vin - 0.05) / 0.70 : (sol.vin - 0.1) / 7.4;
        const qx = pad.l + Math.max(0, Math.min(1, curFrac)) * plotW;
        const qy = pad.t + plotH - (Math.abs(sol.vOut) / 14) * plotH;
        ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(qx, qy, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = pal.fg; ctx.font = '700 11.5px JetBrains Mono, monospace';
        ctx.fillText(`(${sol.vin.toFixed(2)}V, ${sol.vOut.toFixed(2)}V)`, Math.min(qx + 8, W - 135), Math.max(pad.t + 16, qy - 8));
      }

      ctx.fillStyle = pal.muted; ctx.font = '11.5px JetBrains Mono, monospace';
      ctx.fillText(isAnti ? 'V_in (0.05 -> 0.75 V) vs |V_out| Exponential Curve' : 'V_in (0.1 -> 7.5 V) vs |V_out| Logarithmic Curve', pad.l, H - 10);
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
      const isLogMode = mode === 'antilog-wire' || mode === 'log-wire';
      container.querySelector('#logWireCtrls').style.display = isLogMode ? 'flex' : 'none';
      container.querySelector('#anaDefHead').style.display = isLogMode ? 'none' : 'flex';
      if (isLogMode) {
        container.querySelector('#logVinLbl').textContent = mode === 'antilog-wire' ? 'Input Voltage (0.1..0.72V)' : 'Input Scaled V_in (x10)';
        const dispV = mode === 'antilog-wire' ? logVin : logVin * 10;
        container.querySelector('#logVinVal').textContent = `${dispV.toFixed(2)} V`;
      }

      const titles = {
        diode: 'Shockley V-I Curve & Load Line Q-Point',
        rectifier: 'Dual-Trace CRO: AC Input vs Rectified & Filtered Output',
        zener: 'Zener Line Regulation Characteristic Curve',
        opamp: 'IC 741 Dual-Trace CRO (V_in vs Clamped V_out)',
        'antilog-wire': 'Anti-Logarithmic Transfer Plot |V_out| vs V_in',
        'log-wire': 'Logarithmic Transfer Plot |V_out| vs V_in'
      };
      container.querySelector('#anaTitle').textContent = titles[mode] || titles.diode;

      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 700, 290);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);
      if (mode === 'diode') drawDiode(ctx, W, H, pal);
      else if (mode === 'rectifier') drawRectifier(ctx, W, H, pal);
      else if (mode === 'zener') drawZener(ctx, W, H, pal);
      else if (mode === 'opamp') drawOpAmp(ctx, W, H, pal);
      else drawLogAmpWireBench(ctx, W, H, pal);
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

    container.querySelector('#logVinSlider').addEventListener('input', (e) => { logVin = Number(e.target.value); render(); });
    container.querySelector('#logRfSlider').addEventListener('input', (e) => { logRfK = Number(e.target.value); container.querySelector('#logRfVal').textContent = `${logRfK} kOhm`; render(); });
    container.querySelector('#logTempSlider').addEventListener('input', (e) => { logTempC = Number(e.target.value); container.querySelector('#logTempVal').textContent = `${logTempC} °C`; render(); });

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
      } else if (mode === 'antilog-wire' || mode === 'log-wire') {
        const s = solveLogFamily();
        onLog({ Module: mode === 'antilog-wire' ? 'Anti-Log Amp' : 'Log Amp', R_kOhm: logRfK, Vin_V: Number(s.vin.toFixed(2)), Vout_V: Number(s.vOut.toFixed(3)), Id_mA: Number(s.iMa.toFixed(3)) });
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
