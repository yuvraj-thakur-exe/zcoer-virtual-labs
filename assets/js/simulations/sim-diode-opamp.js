/**
 * Simulation 9: Analog Electronics Lab & Virtual Instruments Bench
 * All 6 modules feature interactive circuit terminal wiring (Instructions, Check Connections,
 * Start, Reset), live digital meters/CRO, and On-Bench Observation Reading Tables:
 * 1) PN Junction Diode V-I | 2) Half/Full-Wave Rectifier | 3) Zener Regulator
 * 4) Op-Amp IC 741 CRO   | 5) Anti-Log Amplifier     | 6) Logarithmic Amplifier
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

  ZCOER.simulations.diodeOpamp = function (container, onLog, initPreset) {
    let mode = (initPreset && initPreset.mode) || 'diode';
    if (!ANALOG_MODES.some((m) => m.id === mode)) mode = 'diode';

    let diodeType = (initPreset && initPreset.diodeType) || 'si', vs = 1.5, tempK = 300, rLoad = 100;
    let rectType = (initPreset && initPreset.rectType) || 'full', recVp = 12, recRL = 470, recC = 100;
    let zenVs = 12, zenVz = 5.1, zenRs = 150, zenRL = 470;
    let opTopo = (initPreset && initPreset.opTopo) || 'inverting', rfK = 47, rinK = 10, vinAmp = 2.5, vsat = 12;
    let logVin = 0.42, logRfK = 100, logTempC = 27;

    container.innerHTML = `
      <div class="sim-subtopics-strip" style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:8px;">
        ${ANALOG_MODES.map((m) => `
          <button type="button" class="btn btn-sm ${m.id === mode ? 'btn-primary' : 'btn-secondary'}" data-ana-tab="${m.id}">${m.short}</button>
        `).join('')}
      </div>

      <div class="sim-shell">
        <div class="sim-controls">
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
              <label class="sim-label-row" for="logVinSlider"><span id="logVinLbl">Input Voltage (V_in)</span><span id="logVinVal" class="sim-pill">${logVin.toFixed(2)} V</span></label>
              <input id="logVinSlider" type="range" min="0.10" max="0.72" step="0.02" value="${logVin}" />
            </div>
            <div class="sim-group">
              <label class="sim-label-row" for="logRfSlider"><span>Resistor R (Feedback / Input)</span><span id="logRfVal" class="sim-pill">${logRfK} kOhm</span></label>
              <input id="logRfSlider" type="range" min="10" max="220" step="10" value="${logRfK}" />
            </div>
            <div class="sim-group">
              <label class="sim-label-row" for="logTempSlider"><span>Ambient Temp (T)</span><span id="logTempVal" class="sim-pill">${logTempC} &deg;C</span></label>
              <input id="logTempSlider" type="range" min="15" max="65" step="2" value="${logTempC}" />
            </div>
          </div>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div id="anaT1L" class="tel-label">Meter 1</div><div id="anaT1" class="tel-val">---</div></div>
            <div class="tel-cell"><div id="anaT2L" class="tel-label">Meter 2</div><div id="anaT2" class="tel-val">---</div></div>
            <div class="tel-cell"><div id="anaT3L" class="tel-label">Derived Metric</div><div id="anaT3" class="tel-val">---</div></div>
            <div class="tel-cell"><div id="anaT4L" class="tel-label">Bench State</div><div id="anaT4" class="tel-val">Wire First</div></div>
          </div>

          <div id="anaTrainerHost"></div>

          <div class="sim-card">
            <div class="sim-card-head">
              <strong id="anaTitle" style="font-size:14px;">Characteristic Curve &amp; Oscilloscope</strong>
              <span id="anaBadge" class="badge badge-primary">Awaiting Start</span>
            </div>
            <canvas id="anaCanvas" class="sim-canvas" style="height:215px;"></canvas>
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#anaCanvas');
    const trainerHost = container.querySelector('#anaTrainerHost');
    let trainer = null;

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
        if (mid + id * rLoad - vdSource > 0) hi = mid; else lo = mid;
      }
      const vd = (lo + hi) / 2;
      const idMa = ((vdSource - vd) / rLoad) * 1000;
      return { vd, idMa, vt };
    }

    function solveRectifier() {
      const drop = rectType === 'full' ? 1.4 : 0.7;
      const isFull = rectType === 'full';
      const vPeakLoad = Math.max(0, recVp - drop);
      const rippleVpp = recC > 0 ? Math.min(vPeakLoad * 0.85, (vPeakLoad / recRL) / ((isFull ? 2 : 1) * 50 * (recC * 1e-6))) : vPeakLoad;
      const vDc = recC > 0 ? Math.max(0, vPeakLoad - rippleVpp / 2) : (isFull ? (2 * vPeakLoad) / Math.PI : vPeakLoad / Math.PI);
      const gamma = vDc > 0.05 ? (recC > 0 ? (rippleVpp / (2 * Math.sqrt(3))) / vDc : (isFull ? 0.482 : 1.21)) : 0;
      return { drop, isFull, vPeakLoad, vDc, gamma };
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

    function solveOpAmp() {
      const gain = opTopo === 'inverting' ? -(rfK / rinK) : 1 + rfK / rinK;
      const voutIdeal = gain * vinAmp;
      const voutPeak = Math.min(vsat, Math.abs(voutIdeal));
      return { gain, voutIdeal, voutPeak, clipping: Math.abs(voutIdeal) > vsat };
    }

    function solveLogFamily() {
      const isAnti = mode === 'antilog-wire';
      const vt = (1.380649e-23 * (logTempC + 273.15)) / 1.602176e-19;
      const n = 1.65, Is = 1.2e-9, rfOhm = logRfK * 1000;
      if (isAnti) {
        const idAmp = Is * (Math.exp(Math.min(28, logVin / (n * vt))) - 1);
        const vOut = -Math.max(-13.5, Math.min(13.5, idAmp * rfOhm));
        return { vin: logVin, vOut, iMa: idAmp * 1000, saturated: Math.abs(vOut) >= 13.49 };
      }
      const vinLog = Math.max(0.05, logVin * 10);
      const iIn = vinLog / rfOhm;
      const vOut = -Math.max(-13.5, Math.min(13.5, n * vt * Math.log(Math.max(1.01, iIn / Is))));
      return { vin: vinLog, vOut, iMa: iIn * 1000, saturated: false };
    }

    function buildTrainerSpec() {
      const svg = ZCOER.bench.svg;
      const edgeKey = ZCOER.bench.edgeKey;

      if (mode === 'diode') {
        return {
          title: 'PN Junction Diode Biasing & Milliammeter Test Rig',
          viewBox: '0 0 820 220',
          maxHeight: 228,
          instructions: [
            'Connect Regulated DC Supply (+) Pin 1 to Series Ammeter (+) Pin 2.',
            'Connect Series Ammeter (-) Pin 3 to Anode side of Diode Pin 4.',
            'Connect Shunt Voltmeter Red (+) Pin 5 to Pin 4 and Black (-) Pin 6 to Cathode Reference Pin 7.'
          ],
          autoWires: [['1', '2'], ['3', '4'], ['5', '4'], ['6', '7']],
          required: [['1', '2'], ['3', '4'], ['5', '4'], ['6', '7']],
          pins: [
            { id: '1', x: 148, y: 74, color: '#dc2626', lx: 148, ly: 61 },
            { id: '2', x: 210, y: 74, color: '#2563eb', lx: 210, ly: 61 },
            { id: '3', x: 302, y: 74, color: '#0f172a', lx: 302, ly: 61 },
            { id: '4', x: 468, y: 74, color: '#dc2626', lx: 468, ly: 61 },
            { id: '5', x: 562, y: 158, color: '#dc2626', lx: 576, ly: 152 },
            { id: '6', x: 530, y: 158, color: '#0f172a', lx: 516, ly: 152 },
            { id: '7', x: 584, y: 184, color: '#0f172a', lx: 584, ly: 202 }
          ],
          renderArt: (st) => {
            const q = solveDiodeQPoint(vs);
            const live = st.running;
            return `
              ${svg.dcSource(130, 128, `Vs=${vs.toFixed(1)}V`)}
              <line x1="130" y1="74" x2="148" y2="74" stroke="#111827" stroke-width="2.2"/>
              <line x1="130" y1="74" x2="130" y2="113" stroke="#111827" stroke-width="2.2"/>
              <line x1="130" y1="143" x2="130" y2="184" stroke="#111827" stroke-width="2.2"/>
              <line x1="130" y1="184" x2="584" y2="184" stroke="#111827" stroke-width="2.2"/>
              ${svg.dmm(210, 46, 'Milliammeter Id', live ? `${q.idMa.toFixed(1)}mA` : '--- mA', 210, 108, 302, 108).replace(/<line[\s\S]*$/m, '')}
              ${svg.resistorH(386, 74, `R=${rLoad}Ω`, 'Limiter')}
              <line x1="302" y1="74" x2="468" y2="74" stroke="#111827" stroke-width="2.2"/>
              <line x1="468" y1="74" x2="584" y2="74" stroke="#111827" stroke-width="2.2"/>
              <line x1="584" y1="74" x2="584" y2="184" stroke="#111827" stroke-width="2.2"/>
              <polygon points="502,62 502,86 528,74" fill="#1f2937"/><line x1="528" y1="60" x2="528" y2="88" stroke="#1f2937" stroke-width="3"/>
              <text x="515" y="102" text-anchor="middle" fill="#0f172a" font-size="10.5" font-weight="700">${diodeType.toUpperCase()} PN</text>
              ${svg.dmm(500, 104, 'Voltmeter Vd', live ? `${q.vd.toFixed(3)} V` : '--- V', 530, 158, 562, 158)}
            `;
          },
          tableTitle: 'PN Diode Forward/Reverse V-I Reading Table',
          columns: ['Material', 'Supply Vs (V)', 'R (Ohm)', 'Diode Vd (V)', 'Diode Id (mA)'],
          readMeasurement: () => {
            const q = solveDiodeQPoint(vs);
            return {
              cells: [diodeType.toUpperCase(), vs.toFixed(2), rLoad, q.vd.toFixed(3), q.idMa.toFixed(2)],
              log: { Module: 'PN Diode', Material: diodeType.toUpperCase(), Vs_V: vs, Vd_V: Number(q.vd.toFixed(3)), Id_mA: Number(q.idMa.toFixed(2)) }
            };
          },
          onLog,
          onStateChange: () => draw()
        };
      }

      if (mode === 'rectifier') {
        return {
          title: `${rectType === 'full' ? 'Full-Wave Bridge' : 'Half-Wave'} Rectifier & Filter Trainer`,
          viewBox: '0 0 820 220',
          maxHeight: 228,
          instructions: [
            'Connect Transformer AC Out (Pin 1) to Rectifier Bridge AC Input (Pin 2).',
            'Connect Rectifier DC (+) Out (Pin 3) to Shunt Filter / Load R_L (Pin 4).',
            'Connect DC Voltmeter Red (Pin 5) to Pin 4 and Black (Pin 6) to Common Ground (Pin 7).'
          ],
          autoWires: [['1', '2'], ['3', '4'], ['5', '4'], ['6', '7']],
          required: [['1', '2'], ['3', '4'], ['5', '4'], ['6', '7']],
          pins: [
            { id: '1', x: 146, y: 78, color: '#dc2626', lx: 146, ly: 64 },
            { id: '2', x: 224, y: 78, color: '#2563eb', lx: 224, ly: 64 },
            { id: '3', x: 376, y: 78, color: '#dc2626', lx: 376, ly: 64 },
            { id: '4', x: 468, y: 78, color: '#059669', lx: 468, ly: 64 },
            { id: '5', x: 642, y: 158, color: '#dc2626', lx: 656, ly: 152 },
            { id: '6', x: 610, y: 158, color: '#0f172a', lx: 596, ly: 152 },
            { id: '7', x: 468, y: 184, color: '#0f172a', lx: 468, ly: 202 }
          ],
          renderArt: (st) => {
            const r = solveRectifier();
            const live = st.running;
            const bridgeSvg = r.isFull
              ? `
                <polygon points="300,44 352,92 300,140 248,92" fill="#f8fafc" stroke="#475569" stroke-width="2"/>
                <line x1="224" y1="78" x2="248" y2="92" stroke="#111827" stroke-width="2"/>
                <line x1="352" y1="92" x2="376" y2="78" stroke="#111827" stroke-width="2"/>
                <circle cx="248" cy="92" r="3" fill="#1d4ed8"/><circle cx="352" cy="92" r="3" fill="#dc2626"/>
                <polygon points="270,63 279,72 282,57" fill="#1f2937"/>
                <polygon points="322,63 331,72 318,74" fill="#1f2937"/>
                <polygon points="270,120 279,111 282,126" fill="#1f2937"/>
                <polygon points="322,120 331,111 318,109" fill="#1f2937"/>
                <text x="300" y="96" text-anchor="middle" fill="#0f172a" font-size="9.5" font-weight="800">4-D Bridge</text>
                <text x="300" y="156" text-anchor="middle" fill="#64748b" font-size="9.5">1N4007 x 4 (1.4V drop)</text>
              `
              : `
                <line x1="224" y1="78" x2="376" y2="78" stroke="#111827" stroke-width="2.2"/>
                <polygon points="286,65 286,91 314,78" fill="#1f2937"/>
                <line x1="314" y1="63" x2="314" y2="93" stroke="#1f2937" stroke-width="3.2"/>
                <text x="300" y="108" text-anchor="middle" fill="#0f172a" font-size="10.5" font-weight="800">1N4007 Diode (0.7V)</text>
              `;
            const capSvg = recC > 0
              ? `
                <line x1="528" y1="78" x2="528" y2="118" stroke="#111827" stroke-width="2"/>
                <line x1="514" y1="118" x2="542" y2="118" stroke="#059669" stroke-width="3"/>
                <line x1="514" y1="128" x2="542" y2="128" stroke="#059669" stroke-width="3"/>
                <line x1="528" y1="128" x2="528" y2="184" stroke="#111827" stroke-width="2"/>
                <line x1="468" y1="78" x2="528" y2="78" stroke="#111827" stroke-width="2"/>
                <line x1="468" y1="184" x2="528" y2="184" stroke="#111827" stroke-width="2"/>
                <text x="528" y="108" text-anchor="middle" fill="#059669" font-size="10" font-weight="800">C=${recC}uF</text>
              `
              : `<text x="528" y="128" text-anchor="middle" fill="#64748b" font-size="10" font-weight="700">No Filter</text>`;
            return `
              <circle cx="114" cy="116" r="24" fill="#ffffff" stroke="#1d4ed8" stroke-width="2.2"/>
              <text x="114" y="114" text-anchor="middle" fill="#1d4ed8" font-size="11" font-weight="800">${recVp}V~</text>
              <text x="114" y="128" text-anchor="middle" fill="#64748b" font-size="9">50Hz AC</text>
              <line x1="114" y1="78" x2="146" y2="78" stroke="#111827" stroke-width="2.2"/>
              <line x1="114" y1="78" x2="114" y2="92" stroke="#111827" stroke-width="2.2"/>
              <line x1="114" y1="140" x2="114" y2="184" stroke="#111827" stroke-width="2.2"/>
              <line x1="114" y1="184" x2="468" y2="184" stroke="#111827" stroke-width="2.2"/>
              ${bridgeSvg}
              <rect x="442" y="104" width="52" height="44" rx="5" fill="#f1f5f9" stroke="#334155" stroke-width="1.8"/>
              <text x="468" y="130" text-anchor="middle" fill="#0f172a" font-size="10" font-weight="800">RL=${recRL}Ω</text>
              <line x1="468" y1="78" x2="468" y2="104" stroke="#111827" stroke-width="2.2"/>
              <line x1="468" y1="148" x2="468" y2="184" stroke="#111827" stroke-width="2.2"/>
              ${capSvg}
              ${svg.dmm(580, 104, 'DC Voltmeter', live ? `${r.vDc.toFixed(2)} V` : '--- V', 610, 158, 642, 158)}
            `;
          },
          tableTitle: 'Rectifier DC Output & Ripple Observation Table',
          columns: ['Config', 'Vp AC (V)', 'Filter C (uF)', 'RL (Ohm)', 'Vdc (V)', 'Ripple'],
          readMeasurement: () => {
            const r = solveRectifier();
            return {
              cells: [rectType.toUpperCase(), recVp, recC, recRL, r.vDc.toFixed(2), r.gamma.toFixed(3)],
              log: { Module: `Rectifier-${rectType}`, Vp_V: recVp, C_uF: recC, RL_Ohm: recRL, Vdc_V: Number(r.vDc.toFixed(2)), Ripple: Number(r.gamma.toFixed(3)) }
            };
          },
          onLog,
          onStateChange: () => draw()
        };
      }

      if (mode === 'zener') {
        return {
          title: `Zener Shunt Voltage Regulator Trainer (Vz = ${zenVz} V)`,
          viewBox: '0 0 820 220',
          maxHeight: 228,
          instructions: [
            'Connect Unregulated DC (+) Pin 1 through Dropper Resistor R_s to Pin 2.',
            'Connect Zener Cathode Node (Pin 3) to Load Resistor R_L Top (Pin 4).',
            'Connect Load Voltmeter Red (Pin 5) to Pin 4 and Black (Pin 6) to Ground Pin 7.'
          ],
          autoWires: [['1', '2'], ['3', '4'], ['5', '4'], ['6', '7']],
          required: [['1', '2'], ['3', '4'], ['5', '4'], ['6', '7']],
          pins: [
            { id: '1', x: 148, y: 78, color: '#dc2626', lx: 148, ly: 64 },
            { id: '2', x: 204, y: 78, color: '#2563eb', lx: 204, ly: 64 },
            { id: '3', x: 356, y: 78, color: '#059669', lx: 356, ly: 64 },
            { id: '4', x: 468, y: 78, color: '#dc2626', lx: 468, ly: 64 },
            { id: '5', x: 642, y: 158, color: '#dc2626', lx: 656, ly: 152 },
            { id: '6', x: 610, y: 158, color: '#0f172a', lx: 596, ly: 152 },
            { id: '7', x: 468, y: 184, color: '#0f172a', lx: 468, ly: 202 }
          ],
          renderArt: (st) => {
            const z = solveZener();
            const live = st.running;
            return `
              ${svg.dcSource(128, 128, `Vin=${zenVs}V`)}
              <line x1="128" y1="78" x2="148" y2="78" stroke="#111827" stroke-width="2.2"/>
              <line x1="128" y1="78" x2="128" y2="113" stroke="#111827" stroke-width="2.2"/>
              <line x1="128" y1="143" x2="128" y2="184" stroke="#111827" stroke-width="2.2"/>
              <line x1="128" y1="184" x2="468" y2="184" stroke="#111827" stroke-width="2.2"/>
              ${svg.resistorH(280, 78, `Rs=${zenRs}Ω`, 'Dropper')}
              <line x1="356" y1="78" x2="356" y2="184" stroke="#111827" stroke-width="2.2"/>
              <polygon points="344,142 368,142 356,118" fill="${live && z.conducting ? '#059669' : '#64748b'}"/>
              <polyline points="342,114 346,118 366,118 370,122" fill="none" stroke="#0f172a" stroke-width="2.4"/>
              <text x="394" y="136" fill="#0f172a" font-size="10.5" font-weight="700">Vz=${zenVz}V</text>
              <rect x="442" y="106" width="52" height="44" rx="5" fill="#f1f5f9" stroke="#334155" stroke-width="1.8"/>
              <text x="468" y="132" text-anchor="middle" fill="#0f172a" font-size="10" font-weight="800">RL=${zenRL}Ω</text>
              <line x1="468" y1="78" x2="468" y2="106" stroke="#111827" stroke-width="2.2"/>
              <line x1="468" y1="150" x2="468" y2="184" stroke="#111827" stroke-width="2.2"/>
              ${svg.dmm(580, 104, 'Load Meter VL', live ? `${z.vl.toFixed(2)} V` : '--- V', 610, 158, 642, 158)}
            `;
          },
          tableTitle: 'Zener Line & Load Regulation Reading Table',
          columns: ['Vz (V)', 'Input Vin', 'Rs / RL', 'Load VL (V)', 'Iz (mA)'],
          readMeasurement: () => {
            const z = solveZener();
            return {
              cells: [zenVz, zenVs, `${zenRs}/${zenRL}`, z.vl.toFixed(2), z.izMa.toFixed(1)],
              log: { Module: 'Zener-Reg', Vz_V: zenVz, Vin_V: zenVs, VL_V: Number(z.vl.toFixed(2)), Iz_mA: Number(z.izMa.toFixed(1)) }
            };
          },
          onLog,
          onStateChange: () => draw()
        };
      }

      if (mode === 'opamp') {
        const isInv = opTopo === 'inverting';
        return {
          title: `IC 741 ${isInv ? 'Inverting' : 'Non-Inverting'} Amplifier & CRO Patch Bench`,
          viewBox: '0 0 820 228',
          maxHeight: 236,
          instructions: [
            isInv
              ? 'Inverting: Connect Input Voltmeter Red (Pin 1) to Vin->Rin (Pin 3) and Black (Pin 2) to GND Pin 4.'
              : 'Non-Inverting: Connect Input Voltmeter Red (Pin 1) to (+) Input Pin 3 and Black (Pin 2) to GND Pin 4.',
            'Connect CRO Probe CH-2 Red (Pin 5) to IC 741 Output Pin 7 and Black (Pin 6) to GND Pin 8.'
          ],
          autoWires: [['1', '3'], ['2', '4'], ['5', '7'], ['6', '8']],
          validate: (pairs) => {
            const ok = pairs.has(edgeKey('1', '3')) && (pairs.has(edgeKey('2', '4')) || pairs.has(edgeKey('2', '8')))
              && pairs.has(edgeKey('5', '7')) && (pairs.has(edgeKey('6', '8')) || pairs.has(edgeKey('6', '4')));
            return ok
              ? { ok: true, msg: 'BNC Probes & DMM Verified! Click Start to drive IC 741 CRO traces.' }
              : { ok: false, msg: 'Connect Input DMM (1->3, 2->4) and Output CRO Probe (5->7, 6->8).' };
          },
          pins: [
            { id: '1', x: 146, y: 174, color: '#dc2626', lx: 159, ly: 168 },
            { id: '2', x: 114, y: 174, color: '#0f172a', lx: 101, ly: 168 },
            { id: '3', x: 244, y: 122, color: '#dc2626', lx: 256, ly: 140 },
            { id: '4', x: isInv ? 424 : 284, y: 152, color: '#0f172a', lx: isInv ? 436 : 296, ly: 166 },
            { id: '5', x: 740, y: 164, color: '#dc2626', lx: 754, ly: 156 },
            { id: '6', x: 708, y: 164, color: '#0f172a', lx: 694, ly: 156 },
            { id: '7', x: 616, y: 122, color: '#dc2626', lx: 594, ly: 154 },
            { id: '8', x: 616, y: 178, color: '#0f172a', lx: 594, ly: 178 }
          ],
          renderArt: (st) => {
            const op = solveOpAmp();
            const live = st.running;
            const ampWiring = isInv
              ? `
                <line x1="244" y1="122" x2="466" y2="122" stroke="#111827" stroke-width="2.2"/>
                ${svg.resistorH(336, 122, `Rin=${rinK}k`, 'Input R')}
                <path d="M 386 122 V 40 H 558 V 136" fill="none" stroke="#111827" stroke-width="2.2"/>
                ${svg.resistorH(472, 40, `Rf=${rfK}k`, 'Feedback R')}
                <polygon points="466,96 466,176 550,136" fill="#ffffff" stroke="#111827" stroke-width="2.5"/>
                <text x="476" y="128" fill="#111827" font-size="14" font-weight="800">-</text>
                <text x="476" y="156" fill="#111827" font-size="14" font-weight="800">+</text>
                <line x1="424" y1="152" x2="466" y2="152" stroke="#111827" stroke-width="2.2"/>
                ${svg.ground(424, 152, 'GND')}
              `
              : `
                <line x1="244" y1="122" x2="466" y2="122" stroke="#111827" stroke-width="2.2"/>
                <text x="272" y="112" fill="#1d4ed8" font-size="10" font-weight="700">Vin -> (+)</text>
                <line x1="284" y1="152" x2="466" y2="152" stroke="#111827" stroke-width="2.2"/>
                ${svg.resistorH(358, 152, `Rin=${rinK}k`, 'Ground R')}
                ${svg.ground(284, 152, 'GND')}
                <path d="M 420 152 V 198 H 560 V 136" fill="none" stroke="#111827" stroke-width="2.2"/>
                ${svg.resistorH(492, 198, `Rf=${rfK}k`, '')}
                <text x="492" y="218" text-anchor="middle" fill="#475569" font-size="10" font-weight="600">Feedback R</text>
                <polygon points="466,96 466,176 550,136" fill="#ffffff" stroke="#111827" stroke-width="2.5"/>
                <text x="476" y="128" fill="#111827" font-size="14" font-weight="800">+</text>
                <text x="476" y="156" fill="#111827" font-size="14" font-weight="800">-</text>
              `;
            return `
              ${svg.dmm(82, 102, 'Input Vpk', live ? `${vinAmp.toFixed(1)} V~` : '--- V', 114, 174, 146, 174)}
              ${svg.dmm(676, 92, 'CRO Output Vpk', live ? `${op.voutPeak.toFixed(1)} V` : '--- V', 708, 164, 740, 164)}
              ${ampWiring}
              <text x="512" y="140" text-anchor="middle" fill="#1d4ed8" font-size="11.5" font-weight="800">IC 741</text>
              ${svg.ground(616, 178, 'GND')}
              <line x1="550" y1="136" x2="616" y2="136" stroke="#111827" stroke-width="2.2"/>
              <line x1="616" y1="122" x2="616" y2="136" stroke="#111827" stroke-width="2.2"/>
            `;
          },
          tableTitle: 'IC 741 Amplifier Gain & Output Reading Table',
          columns: ['Topology', 'Rf / Rin', 'Gain Av', 'Vin (V)', 'Vout Peak (V)', 'State'],
          readMeasurement: () => {
            const op = solveOpAmp();
            return {
              cells: [opTopo, `${rfK}/${rinK}k`, op.gain.toFixed(2), vinAmp.toFixed(1), op.voutPeak.toFixed(2), op.clipping ? 'Clipped' : 'Linear'],
              log: { Module: `OpAmp-${opTopo}`, Rf_Rin: `${rfK}/${rinK}k`, Gain: Number(op.gain.toFixed(2)), Vin_V: vinAmp, Vout_Peak_V: Number(op.voutPeak.toFixed(2)) }
            };
          },
          onLog,
          onStateChange: () => draw()
        };
      }

      // Anti-Log Amplifier OR Log Amplifier Trainer (Pins 1..8)
      const isAnti = mode === 'antilog-wire';
      const diodeArt = (x, y) => `
        <line x1="${x - 28}" y1="${y}" x2="${x + 28}" y2="${y}" stroke="#64748b" stroke-width="2.4"/>
        <rect x="${x - 16}" y="${y - 9}" width="32" height="18" rx="3" fill="#1f2937" stroke="#111827"/>
        <rect x="${x + 6}" y="${y - 9}" width="5" height="18" fill="#cbd5e1"/>
        <polygon points="${x - 6},${y - 5} ${x - 6},${y + 5} ${x + 3},${y}" fill="#94a3b8"/>
        <text x="${x}" y="${y - 14}" text-anchor="middle" fill="#0f172a" font-size="10.5" font-weight="700">1N4007 (+ to -)</text>
        <text x="${x}" y="${y + 22}" text-anchor="middle" fill="#0f172a" font-size="11.5" font-family="Georgia, serif">Diode</text>
      `;

      return {
        title: isAnti ? 'Anti-Log Amplifier (IC 741 + 1N4007 Diode + Voltmeters)' : 'Logarithmic Amplifier (IC 741 + Feedback 1N4007 + Voltmeters)',
        viewBox: '0 0 820 228',
        maxHeight: 238,
        instructions: [
          'Connect Input Voltmeter Red pin 1 -> Input Voltage pin 3, and Black pin 2 -> Ground pin 4 (or 8).',
          'Connect Output Voltmeter Red pin 5 -> Output pin 7, and Black pin 6 -> Ground pin 8 (or 4).',
          'Click Check Connections, then Start and vary V_in to populate the Observation Table.'
        ],
        autoWires: [['1', '3'], ['2', '4'], ['5', '7'], ['6', '8']],
        validate: (pairs) => {
          const wrong = pairs.has(edgeKey('2', '3')) || pairs.has(edgeKey('6', '7')) || pairs.has(edgeKey('1', '7')) || pairs.has(edgeKey('5', '3'));
          if (wrong) return { ok: false, msg: 'Reverse polarity or crossed lead! Red (+): 1->3 & 5->7. Black (-): 2->4 & 6->8.' };
          const ok = pairs.has(edgeKey('1', '3'))
            && (pairs.has(edgeKey('2', '4')) || pairs.has(edgeKey('2', '8')))
            && pairs.has(edgeKey('5', '7'))
            && (pairs.has(edgeKey('6', '8')) || pairs.has(edgeKey('6', '4')));
          return ok
            ? { ok: true, msg: 'Connections Verified! Click Start to power IC 741 & Voltmeters.' }
            : { ok: false, msg: 'Connect Input Voltmeter (1->3, 2->4) and Output Voltmeter (5->7, 6->8).' };
        },
        pins: [
          { id: '1', x: 158, y: 174, color: '#dc2626', lx: 170, ly: 168 },
          { id: '2', x: 126, y: 174, color: '#0f172a', lx: 114, ly: 168 },
          { id: '3', x: 254, y: 118, color: '#dc2626', lx: 266, ly: 136 },
          { id: '4', x: 432, y: 150, color: '#0f172a', lx: 444, ly: 164 },
          { id: '5', x: 740, y: 156, color: '#dc2626', lx: 754, ly: 150 },
          { id: '6', x: 708, y: 156, color: '#0f172a', lx: 694, ly: 150 },
          { id: '7', x: 616, y: 118, color: '#dc2626', lx: 594, ly: 152 },
          { id: '8', x: 616, y: 176, color: '#0f172a', lx: 596, ly: 172 }
        ],
        renderArt: (st) => {
          const s = solveLogFamily();
          const live = st.running;
          return `
            ${svg.dmm(94, 102, 'Input Voltmeter', live ? `${s.vin.toFixed(2)} V` : '--- V', 126, 174, 158, 174)}
            ${svg.dmm(676, 84, 'Output Voltmeter', live ? `${s.vOut.toFixed(3)} V` : '--- V', 708, 156, 740, 156)}
            <text x="254" y="84" text-anchor="middle" fill="#0f172a" font-size="11.5" font-family="Georgia, serif">Input Voltage</text>
            <line x1="254" y1="118" x2="254" y2="142" stroke="#111827" stroke-width="2"/>
            ${svg.dcSource(254, 157, '')}
            ${svg.ground(254, 172, 'Ground')}
            <line x1="254" y1="118" x2="472" y2="118" stroke="#111827" stroke-width="2.4"/>
            ${isAnti ? diodeArt(332, 118) : svg.resistorH(332, 118, `${logRfK}k ohms`, 'Resistor')}
            <path d="M 384 118 V 38 H 558 V 134" fill="none" stroke="#111827" stroke-width="2.4"/>
            ${isAnti ? svg.resistorH(472, 38, `${logRfK}k ohms`, 'Resistor') : diodeArt(472, 38)}
            <line x1="432" y1="150" x2="472" y2="150" stroke="#111827" stroke-width="2.4"/>
            ${svg.ground(432, 150, 'Ground')}
            <polygon points="472,88 472,180 552,134" fill="#ffffff" stroke="#111827" stroke-width="2.5"/>
            <text x="480" y="124" fill="#111827" font-size="15" font-weight="800">-</text>
            <text x="480" y="156" fill="#111827" font-size="14" font-weight="800">+</text>
            <text x="514" y="139" text-anchor="middle" fill="#0f172a" font-size="11.5" font-weight="800">IC 741</text>
            <text x="530" y="170" fill="#0f172a" font-size="11.5" font-family="Georgia, serif">Op-Amp</text>
            <line x1="552" y1="134" x2="616" y2="134" stroke="#111827" stroke-width="2.4"/>
            <line x1="616" y1="118" x2="616" y2="134" stroke="#111827" stroke-width="2.4"/>
            <text x="616" y="102" text-anchor="middle" fill="#0f172a" font-size="11.5" font-family="Georgia, serif">Output Voltage</text>
            ${svg.ground(616, 176, 'Ground')}
          `;
        },
        tableTitle: isAnti ? 'Anti-Log Amplifier Observation Readings Table' : 'Logarithmic Amplifier Observation Readings Table',
        columns: ['Mode', 'R (kOhm)', 'Temp (C)', 'Input Vin (V)', 'Output Vout (V)', 'Id (mA)'],
        readMeasurement: () => {
          const s = solveLogFamily();
          return {
            cells: [isAnti ? 'Anti-Log' : 'Log', logRfK, logTempC, s.vin.toFixed(2), s.vOut.toFixed(3), s.iMa.toFixed(3)],
            log: { Module: isAnti ? 'Anti-Log Amp' : 'Log Amp', R_kOhm: logRfK, Vin_V: Number(s.vin.toFixed(2)), Vout_V: Number(s.vOut.toFixed(3)), Id_mA: Number(s.iMa.toFixed(3)) }
          };
        },
        onLog,
        onStateChange: () => draw()
      };
    }

    function initTrainer() {
      trainer = ZCOER.bench.createTrainer(trainerHost, buildTrainerSpec());
    }

    function draw() {
      const live = trainer ? trainer.isRunning() : false;
      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 700, 260);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);

      if (mode === 'diode') {
        const q = solveDiodeQPoint(vs);
        const rdOhm = Math.abs(q.idMa) > 0.05 ? (DIODES[diodeType].n * q.vt) / (Math.abs(q.idMa) * 1e-3) : Infinity;
        container.querySelector('#anaT1L').textContent = 'Voltmeter V_D'; container.querySelector('#anaT1').textContent = live ? `${q.vd.toFixed(3)} V` : '---';
        container.querySelector('#anaT2L').textContent = 'Ammeter I_D'; container.querySelector('#anaT2').textContent = live ? `${q.idMa.toFixed(2)} mA` : '---';
        container.querySelector('#anaT3L').textContent = 'Dyn. r_d'; container.querySelector('#anaT3').textContent = live ? (Number.isFinite(rdOhm) ? `${rdOhm.toFixed(1)} Ohm` : 'Open') : '---';
        container.querySelector('#anaT4L').textContent = 'Bias State'; container.querySelector('#anaT4').textContent = live ? (vs >= DIODES[diodeType].vk ? 'Conducting' : (vs >= 0 ? 'Sub-Knee' : 'Reverse')) : 'Wire Circuit';
        container.querySelector('#anaBadge').textContent = live ? 'Silicon/Ge Curve Live' : 'Awaiting Start';

        const pad = { l: 56, r: 28, t: 22, b: 30 };
        const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;
        const originX = pad.l + plotW * 0.3, originY = pad.t + plotH * 0.78;
        const xScale = plotW / 2.2, yScale = plotH / 55;
        ctx.strokeStyle = pal.grid; ctx.beginPath(); ctx.moveTo(pad.l, originY); ctx.lineTo(pad.l + plotW, originY); ctx.moveTo(originX, pad.t); ctx.lineTo(originX, pad.t + plotH); ctx.stroke();

        ctx.fillStyle = pal.muted; ctx.font = '10.5px JetBrains Mono, monospace';
        ctx.fillText('0V', originX + 4, originY + 13);
        ctx.fillText('+0.7V', originX + 0.7 * xScale - 14, originY + 13);
        ctx.fillText('I_D (mA)', pad.l + 4, pad.t + 12);
        ctx.fillText('V_D (Volts)', W - 82, H - 8);

        if (!live) {
          ZCOER.bench.drawLockedPlot(ctx, W, H, pal, 'Diode Test Rig Unpowered (0 Connections / OFF)', 'Connect pins 1↔2, 3↔4, 5↔4, 6↔7 above -> Check Connections -> Start to plot V-I.');
        } else {
          const d = DIODES[diodeType];
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.6; ctx.beginPath();
          for (let i = 0; i <= 140; i++) {
            const v = -0.6 + (i / 140) * 1.6;
            const idMa = Math.min(50, Math.max(-2, d.is * (Math.exp(Math.min(40, v / (d.n * q.vt))) - 1) * 1000));
            const px = originX + v * xScale, py = originY - idMa * yScale;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
          const qx = originX + Math.min(1.0, Math.max(-0.6, q.vd)) * xScale;
          const qy = originY - Math.min(48, Math.max(-2, q.idMa)) * yScale;
          ctx.fillStyle = '#10b981'; ctx.beginPath(); ctx.arc(qx, qy, 6, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = pal.fg; ctx.font = '700 10.5px JetBrains Mono, monospace';
          ctx.fillText(`(${q.vd.toFixed(2)}V, ${q.idMa.toFixed(1)}mA)`, Math.min(qx + 8, W - 130), Math.max(pad.t + 14, qy - 8));
        }
      } else if (mode === 'rectifier') {
        const r = solveRectifier();
        container.querySelector('#anaT1L').textContent = 'DC Output V_dc'; container.querySelector('#anaT1').textContent = live ? `${r.vDc.toFixed(2)} V` : '---';
        container.querySelector('#anaT2L').textContent = 'Ripple Factor'; container.querySelector('#anaT2').textContent = live ? r.gamma.toFixed(3) : '---';
        container.querySelector('#anaT3L').textContent = 'Peak Load Vp'; container.querySelector('#anaT3').textContent = live ? `${r.vPeakLoad.toFixed(1)} V` : '---';
        container.querySelector('#anaT4L').textContent = 'Bench State'; container.querySelector('#anaT4').textContent = live ? (recC > 0 ? 'Filtered DC' : 'Pulsating') : 'Wire Circuit';
        container.querySelector('#anaBadge').textContent = live ? `C=${recC} uF CRO` : 'Awaiting Start';

        const pad = { l: 54, r: 24, t: 22, b: 28 };
        const plotW = W - pad.l - pad.r, midY = H * 0.56, yScale = (H * 0.42) / Math.max(12, recVp);
        ctx.strokeStyle = pal.grid; ctx.beginPath(); ctx.moveTo(pad.l, midY); ctx.lineTo(pad.l + plotW, midY); ctx.stroke();
        if (!live) {
          ZCOER.bench.drawLockedPlot(ctx, W, H, pal, 'Rectifier CRO Unpowered', 'Connect 1↔2, 3↔4, 5↔4, 6↔7 above -> Check Connections -> Start to view waveform.');
        } else {
          ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.6; ctx.beginPath();
          let capV = 0; const tau = Math.max(1e-4, recRL * (recC * 1e-6));
          for (let i = 0; i <= 200; i++) {
            const ang = (i / 200) * Math.PI * 4, s = Math.sin(ang);
            const raw = r.isFull ? Math.max(0, Math.abs(recVp * s) - r.drop) : Math.max(0, recVp * s - r.drop);
            let vOut = raw;
            if (recC > 0) { capV = Math.max(raw, capV * Math.exp(-0.0002 / tau)); vOut = capV; }
            const x = pad.l + (i / 200) * plotW, y = midY - vOut * yScale;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      } else if (mode === 'zener') {
        const z = solveZener();
        container.querySelector('#anaT1L').textContent = 'Output V_L'; container.querySelector('#anaT1').textContent = live ? `${z.vl.toFixed(2)} V` : '---';
        container.querySelector('#anaT2L').textContent = 'Source I_s'; container.querySelector('#anaT2').textContent = live ? `${z.isMa.toFixed(1)} mA` : '---';
        container.querySelector('#anaT3L').textContent = 'Zener I_z'; container.querySelector('#anaT3').textContent = live ? `${z.izMa.toFixed(1)} mA` : '---';
        container.querySelector('#anaT4L').textContent = 'Regulator'; container.querySelector('#anaT4').textContent = live ? (z.conducting ? 'Locked Vz' : 'Unregulated') : 'Wire Circuit';
        container.querySelector('#anaBadge').textContent = live ? `Vz=${zenVz} V` : 'Awaiting Start';

        const pad = { l: 54, r: 24, t: 22, b: 30 };
        const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;
        ctx.strokeStyle = pal.grid; ctx.beginPath(); ctx.moveTo(pad.l, pad.t + plotH); ctx.lineTo(pad.l + plotW, pad.t + plotH); ctx.stroke();
        if (!live) {
          ZCOER.bench.drawLockedPlot(ctx, W, H, pal, 'Zener Regulator Rig Unpowered', 'Connect pins 1↔2, 3↔4, 5↔4, 6↔7 above -> Check Connections -> Start to plot.');
        } else {
          ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.6; ctx.beginPath();
          for (let i = 0; i <= 100; i++) {
            const vin = 2 + (i / 100) * 18, vo = Math.min(zenVz, vin * (zenRL / (zenRs + zenRL)));
            const x = pad.l + ((vin - 2) / 18) * plotW, y = pad.t + plotH - (vo / 12) * plotH;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
          const curX = pad.l + ((zenVs - 2) / 18) * plotW, curY = pad.t + plotH - (z.vl / 12) * plotH;
          ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(curX, curY, 6, 0, Math.PI * 2); ctx.fill();
        }
      } else if (mode === 'opamp') {
        const op = solveOpAmp();
        container.querySelector('#anaT1L').textContent = 'Closed Gain Av'; container.querySelector('#anaT1').textContent = live ? `${op.gain.toFixed(2)} V/V` : '---';
        container.querySelector('#anaT2L').textContent = 'Clamped V_out'; container.querySelector('#anaT2').textContent = live ? `${op.voutPeak.toFixed(1)} V` : '---';
        container.querySelector('#anaT3L').textContent = 'Ideal Peak'; container.querySelector('#anaT3').textContent = live ? `${Math.abs(op.voutIdeal).toFixed(1)} V` : '---';
        container.querySelector('#anaT4L').textContent = 'CRO Status'; container.querySelector('#anaT4').textContent = live ? (op.clipping ? 'Clipped Rail' : 'Linear Wave') : 'Wire Probes';
        container.querySelector('#anaBadge').textContent = live ? 'Dual-Trace CRO' : 'Awaiting Start';

        const pad = { l: 54, r: 24, t: 20, b: 26 }, plotW = W - pad.l - pad.r, midY = H / 2, yScale = (H - pad.t - pad.b) / 34;
        ctx.strokeStyle = pal.grid; ctx.beginPath(); ctx.moveTo(pad.l, midY); ctx.lineTo(pad.l + plotW, midY); ctx.stroke();
        if (!live) {
          ZCOER.bench.drawLockedPlot(ctx, W, H, pal, 'Op-Amp CRO Probes Disconnected', 'Connect 1↔3, 2↔4, 5↔7, 6↔8 above -> Check Connections -> Start to display wave.');
        } else {
          ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.6; ctx.beginPath();
          for (let i = 0; i <= 180; i++) {
            const ang = (i / 180) * Math.PI * 4, val = Math.max(-vsat, Math.min(vsat, op.gain * vinAmp * Math.sin(ang)));
            const x = pad.l + (i / 180) * plotW, y = midY - val * yScale;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      } else {
        const isAnti = mode === 'antilog-wire';
        const sol = solveLogFamily();
        container.querySelector('#anaT1L').textContent = 'Input Voltmeter'; container.querySelector('#anaT1').textContent = live ? `${sol.vin.toFixed(2)} V` : '---';
        container.querySelector('#anaT2L').textContent = 'Output Voltmeter'; container.querySelector('#anaT2').textContent = live ? `${sol.vOut.toFixed(3)} V` : '---';
        container.querySelector('#anaT3L').textContent = 'Diode Current I_d'; container.querySelector('#anaT3').textContent = live ? `${sol.iMa.toFixed(3)} mA` : '---';
        container.querySelector('#anaT4L').textContent = 'Bench State'; container.querySelector('#anaT4').textContent = live ? (sol.saturated ? 'Saturated Rail' : 'Running Active') : 'Wire Circuit';
        container.querySelector('#anaBadge').textContent = isAnti ? 'Exponential Transfer' : 'Logarithmic Transfer';

        const pad = { l: 56, r: 24, t: 22, b: 32 }, plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;
        ctx.strokeStyle = pal.grid; ctx.beginPath(); ctx.moveTo(pad.l, pad.t + plotH); ctx.lineTo(pad.l + plotW, pad.t + plotH); ctx.moveTo(pad.l, pad.t); ctx.lineTo(pad.l, pad.t + plotH); ctx.stroke();
        if (!live) {
          ZCOER.bench.drawLockedPlot(ctx, W, H, pal, `${isAnti ? 'Anti-Log' : 'Log'} IC 741 Bench Unpowered`, 'Connect pins 1↔3, 2↔4, 5↔7, 6↔8 -> Check Connections -> Start to plot.');
        } else {
          const vt = (1.380649e-23 * (logTempC + 273.15)) / 1.602176e-19, n = 1.65, Is = 1.2e-9, rfOhm = logRfK * 1000;
          ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.6; ctx.beginPath();
          for (let i = 0; i <= 120; i++) {
            const xFrac = i / 120, vinV = isAnti ? (0.05 + xFrac * 0.70) : (0.1 + xFrac * 7.4);
            const voAbs = isAnti
              ? Math.min(13.5, Is * (Math.exp(Math.min(28, vinV / (n * vt))) - 1) * rfOhm)
              : Math.min(13.5, Math.max(0, n * vt * Math.log(Math.max(1.01, (vinV / rfOhm) / Is))));
            const px = pad.l + xFrac * plotW, py = pad.t + plotH - (voAbs / 14) * plotH;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
          const curFrac = isAnti ? (sol.vin - 0.05) / 0.70 : (sol.vin - 0.1) / 7.4;
          const qx = pad.l + Math.max(0, Math.min(1, curFrac)) * plotW, qy = pad.t + plotH - (Math.abs(sol.vOut) / 14) * plotH;
          ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(qx, qy, 6, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (trainer) trainer.updateArt();
    }

    function switchMode(nextMode) {
      mode = nextMode;
      container.querySelectorAll('[data-ana-tab]').forEach((b) => {
        b.className = `btn btn-sm ${b.getAttribute('data-ana-tab') === mode ? 'btn-primary' : 'btn-secondary'}`;
      });
      container.querySelector('#diodeCtrls').style.display = mode === 'diode' ? 'flex' : 'none';
      container.querySelector('#rectCtrls').style.display = mode === 'rectifier' ? 'flex' : 'none';
      container.querySelector('#zenCtrls').style.display = mode === 'zener' ? 'flex' : 'none';
      container.querySelector('#opCtrls').style.display = mode === 'opamp' ? 'flex' : 'none';
      const isLog = mode === 'antilog-wire' || mode === 'log-wire';
      container.querySelector('#logWireCtrls').style.display = isLog ? 'flex' : 'none';
      if (isLog) {
        container.querySelector('#logVinLbl').textContent = mode === 'antilog-wire' ? 'Input Voltage (0.1..0.72V)' : 'Input Scaled V_in (x10)';
        container.querySelector('#logVinVal').textContent = `${(mode === 'antilog-wire' ? logVin : logVin * 10).toFixed(2)} V`;
      }
      const titles = {
        diode: 'Shockley V-I Curve & Load Line Q-Point',
        rectifier: 'CRO Waveform: Filtered / Unfiltered Rectified Output',
        zener: 'Zener Line Regulation Characteristic Curve',
        opamp: 'IC 741 Dual-Trace CRO (Clamped V_out)',
        'antilog-wire': 'Anti-Logarithmic Transfer Plot |V_out| vs V_in',
        'log-wire': 'Logarithmic Transfer Plot |V_out| vs V_in'
      };
      container.querySelector('#anaTitle').textContent = titles[mode] || titles.diode;
      trainer = ZCOER.bench.createTrainer(trainerHost, buildTrainerSpec());
      draw();
    }

    container.querySelectorAll('[data-ana-tab]').forEach((b) => b.addEventListener('click', () => switchMode(b.getAttribute('data-ana-tab'))));
    container.querySelector('#diodeMat').addEventListener('change', (e) => { diodeType = e.target.value; draw(); });
    container.querySelector('#dVs').addEventListener('input', (e) => { vs = Number(e.target.value); container.querySelector('#dVsVal').textContent = `${vs.toFixed(2)} V`; draw(); });
    container.querySelector('#dR').addEventListener('input', (e) => { rLoad = Number(e.target.value); container.querySelector('#dRVal').textContent = `${rLoad} Ohm`; draw(); });
    container.querySelector('#dT').addEventListener('input', (e) => { tempK = Number(e.target.value); container.querySelector('#dTVal').textContent = `${tempK} K`; draw(); });

    container.querySelector('#recType').addEventListener('change', (e) => { rectType = e.target.value; draw(); });
    container.querySelector('#recVp').addEventListener('input', (e) => { recVp = Number(e.target.value); container.querySelector('#recVpVal').textContent = `${recVp} V`; draw(); });
    container.querySelector('#recRL').addEventListener('input', (e) => { recRL = Number(e.target.value); container.querySelector('#recRLVal').textContent = `${recRL} Ohm`; draw(); });
    container.querySelector('#recC').addEventListener('input', (e) => { recC = Number(e.target.value); container.querySelector('#recCVal').textContent = `${recC} uF`; draw(); });

    container.querySelector('#zenVz').addEventListener('change', (e) => { zenVz = Number(e.target.value); draw(); });
    container.querySelector('#zenVs').addEventListener('input', (e) => { zenVs = Number(e.target.value); container.querySelector('#zenVsVal').textContent = `${zenVs} V`; draw(); });
    container.querySelector('#zenRs').addEventListener('input', (e) => { zenRs = Number(e.target.value); container.querySelector('#zenRsVal').textContent = `${zenRs} Ohm`; draw(); });
    container.querySelector('#zenRL').addEventListener('input', (e) => { zenRL = Number(e.target.value); container.querySelector('#zenRLVal').textContent = `${zenRL} Ohm`; draw(); });

    container.querySelector('#opTopo').addEventListener('change', (e) => { opTopo = e.target.value; initTrainer(); draw(); });
    container.querySelector('#opRf').addEventListener('input', (e) => { rfK = Number(e.target.value); container.querySelector('#opRfVal').textContent = `${rfK} kOhm`; draw(); });
    container.querySelector('#opRin').addEventListener('input', (e) => { rinK = Number(e.target.value); container.querySelector('#opRinVal').textContent = `${rinK} kOhm`; draw(); });
    container.querySelector('#opVin').addEventListener('input', (e) => { vinAmp = Number(e.target.value); container.querySelector('#opVinVal').textContent = `${vinAmp.toFixed(1)} V`; draw(); });
    container.querySelector('#opVsat').addEventListener('input', (e) => { vsat = Number(e.target.value); container.querySelector('#opVsatVal').textContent = `+-${vsat} V`; draw(); });

    container.querySelector('#logVinSlider').addEventListener('input', (e) => {
      logVin = Number(e.target.value);
      const disp = mode === 'antilog-wire' ? logVin : logVin * 10;
      container.querySelector('#logVinVal').textContent = `${disp.toFixed(2)} V`;
      draw();
    });
    container.querySelector('#logRfSlider').addEventListener('input', (e) => { logRfK = Number(e.target.value); container.querySelector('#logRfVal').textContent = `${logRfK} kOhm`; draw(); });
    container.querySelector('#logTempSlider').addEventListener('input', (e) => { logTempC = Number(e.target.value); container.querySelector('#logTempVal').textContent = `${logTempC} °C`; draw(); });

    switchMode(mode);
    return ZCOER.canvas.bindLifecycle(draw);
  };
})(window);
