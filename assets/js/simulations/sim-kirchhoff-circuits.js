/**
 * Simulation 18: Kirchhoff's Laws (KCL / KVL), Wheatstone Bridge & Thevenin Max Power Lab
 * Includes interactive terminal-to-terminal wiring setup, Check Connections, Start,
 * live meters, and an on-bench Observation Readings Table across all 3 modules.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  ZCOER.simulations.kirchhoffLab = function (container, onLog, initPreset) {
    let mode = (initPreset && initPreset.mode) || 'kvl-kcl';
    let vs1 = 12, vs2 = 6, r1 = 200, r2 = 300, r3 = 400;
    let wbVs = 10, wbR1 = 100, wbR2 = 220, wbR3 = 180, wbRx = 440;
    let thV = 12, thR = 150, thRl = 150;

    container.innerHTML = `
      <div class="sim-subtopics-strip" style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:8px;">
        <button type="button" class="btn btn-sm ${mode === 'kvl-kcl' ? 'btn-primary' : 'btn-secondary'}" data-kf-tab="kvl-kcl">KCL &amp; KVL Network (Wire)</button>
        <button type="button" class="btn btn-sm ${mode === 'wheatstone' ? 'btn-primary' : 'btn-secondary'}" data-kf-tab="wheatstone">Wheatstone Bridge Null (Wire)</button>
        <button type="button" class="btn btn-sm ${mode === 'thevenin' ? 'btn-primary' : 'btn-secondary'}" data-kf-tab="thevenin">Thevenin &amp; Max Power (Wire)</button>
      </div>
      <div class="sim-shell">
        <div class="sim-controls">
          <div id="kfLoopCtrls" class="sim-group" style="gap:10px;">
            <div class="sim-group"><label class="sim-label-row" for="kfV1"><span>Left Source (V_s1)</span><span id="kfV1Val" class="sim-pill">${vs1} V</span></label><input id="kfV1" type="range" min="2" max="24" step="1" value="${vs1}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="kfV2"><span>Right Source (V_s2)</span><span id="kfV2Val" class="sim-pill">${vs2} V</span></label><input id="kfV2" type="range" min="0" max="24" step="1" value="${vs2}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="kfR1"><span>Branch R1 (Left)</span><span id="kfR1Val" class="sim-pill">${r1} Ohm</span></label><input id="kfR1" type="range" min="50" max="1000" step="25" value="${r1}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="kfR2"><span>Center Branch R2</span><span id="kfR2Val" class="sim-pill">${r2} Ohm</span></label><input id="kfR2" type="range" min="50" max="1000" step="25" value="${r2}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="kfR3"><span>Branch R3 (Right)</span><span id="kfR3Val" class="sim-pill">${r3} Ohm</span></label><input id="kfR3" type="range" min="50" max="1000" step="25" value="${r3}" /></div>
          </div>

          <div id="kfWbCtrls" class="sim-group" style="display:none; gap:10px;">
            <div class="sim-group"><label class="sim-label-row" for="wbVs"><span>Bridge Excitation (V_s)</span><span id="wbVsVal" class="sim-pill">${wbVs} V</span></label><input id="wbVs" type="range" min="2" max="20" step="1" value="${wbVs}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="wbR1"><span>Ratio Arm R1</span><span id="wbR1Val" class="sim-pill">${wbR1} Ohm</span></label><input id="wbR1" type="range" min="50" max="500" step="10" value="${wbR1}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="wbR2"><span>Fixed Arm R2</span><span id="wbR2Val" class="sim-pill">${wbR2} Ohm</span></label><input id="wbR2" type="range" min="50" max="500" step="10" value="${wbR2}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="wbR3"><span>Variable Decade R3</span><span id="wbR3Val" class="sim-pill">${wbR3} Ohm</span></label><input id="wbR3" type="range" min="50" max="600" step="5" value="${wbR3}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="wbRx"><span>Unknown Arm Rx</span><span id="wbRxVal" class="sim-pill">${wbRx} Ohm</span></label><input id="wbRx" type="range" min="100" max="1000" step="20" value="${wbRx}" /></div>
          </div>

          <div id="kfThCtrls" class="sim-group" style="display:none; gap:10px;">
            <div class="sim-group"><label class="sim-label-row" for="thV"><span>Thevenin V_th</span><span id="thVVal" class="sim-pill">${thV} V</span></label><input id="thV" type="range" min="2" max="24" step="1" value="${thV}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="thR"><span>Thevenin R_th</span><span id="thRVal" class="sim-pill">${thR} Ohm</span></label><input id="thR" type="range" min="50" max="500" step="10" value="${thR}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="thRl"><span>Load Resistor R_L</span><span id="thRlVal" class="sim-pill">${thRl} Ohm</span></label><input id="thRl" type="range" min="10" max="600" step="10" value="${thRl}" /></div>
          </div>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div id="kfT1L" class="tel-label">Node V_A</div><div id="kfT1" class="tel-val">---</div></div>
            <div class="tel-cell"><div id="kfT2L" class="tel-label">Branch I1 / I3</div><div id="kfT2" class="tel-val">---</div></div>
            <div class="tel-cell"><div id="kfT3L" class="tel-label">KCL Residual</div><div id="kfT3" class="tel-val">---</div></div>
            <div class="tel-cell"><div id="kfT4L" class="tel-label">Bench State</div><div id="kfT4" class="tel-val">Wire First</div></div>
          </div>

          <div id="kfTrainerHost"></div>

          <div class="sim-card">
            <div class="sim-card-head"><strong id="kfPlotTitle" style="font-size:14px;">Kirchhoff Balance Bar &amp; Law Proof</strong><span id="kfBadge" class="badge badge-primary">Real-Time Solve</span></div>
            <canvas id="kfCanvas" class="sim-canvas" style="height:210px;"></canvas>
          </div>

          <div id="kfEqBox" class="formula-box" style="margin:0; font-size:12.5px;"></div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#kfCanvas');
    const trainerHost = container.querySelector('#kfTrainerHost');
    let trainer = null;

    function solveKclKvl() {
      const g1 = 1 / r1, g2 = 1 / r2, g3 = 1 / r3;
      const va = (vs1 * g1 + vs2 * g3) / (g1 + g2 + g3);
      const i1 = (vs1 - va) / r1;
      const i3 = (vs2 - va) / r3;
      const i2 = va / r2;
      const kclSum = i1 + i3 - i2;
      const kvl1 = vs1 - i1 * r1 - va;
      const kvl2 = vs2 - i3 * r3 - va;
      return { va, i1, i2, i3, kclSum, kvl1, kvl2 };
    }

    function solveWheatstone() {
      const va = wbVs * (wbR3 / (wbR1 + wbR3));
      const vb = wbVs * (wbRx / (wbR2 + wbRx));
      const vg = va - vb;
      const rTh = (wbR1 * wbR3) / (wbR1 + wbR3) + (wbR2 * wbRx) / (wbR2 + wbRx) + 50;
      const igMa = (vg / rTh) * 1000;
      const rxCalc = (wbR2 * wbR3) / Math.max(1, wbR1);
      return { vg, igMa, rxCalc, balanced: Math.abs(igMa) < 0.35 };
    }

    function solveThevenin() {
      const il = thV / (thR + thRl);
      const vl = il * thRl;
      const pL = il * il * thRl;
      const pMax = (thV * thV) / (4 * thR);
      const eff = (thRl / (thR + thRl)) * 100;
      return { il, vl, pL, pMax, eff };
    }

    function buildTrainerSpec() {
      const svg = ZCOER.bench.svg;
      if (mode === 'kvl-kcl') {
        return {
          title: 'Kirchhoff KCL & KVL Dual-Loop Nodal Wiring Bench',
          viewBox: '0 0 820 242',
          maxHeight: 248,
          instructions: [
            'Connect Left Source V_s1 output Pin 1 to Left Loop Ammeter Pin 2.',
            'Connect Center Node Voltmeter V_A Pin 3 to Node A Junction Pin 4.',
            'Connect Right Source V_s2 output Pin 5 to Right Loop Ammeter Pin 6.',
            'Connect Center Branch R2 return Pin 7 to Common Ground Reference Pin 8, then click Check Connections & Start.'
          ],
          autoWires: [['1', '2'], ['3', '4'], ['5', '6'], ['7', '8']],
          required: [['1', '2'], ['3', '4'], ['5', '6'], ['7', '8']],
          pins: [
            { id: '1', x: 146, y: 84, color: '#dc2626', lx: 146, ly: 70 },
            { id: '2', x: 214, y: 84, color: '#2563eb', lx: 214, ly: 70 },
            { id: '3', x: 356, y: 148, color: '#dc2626', lx: 356, ly: 134 },
            { id: '4', x: 408, y: 66, color: '#0f172a', lx: 394, ly: 58 },
            { id: '5', x: 672, y: 84, color: '#dc2626', lx: 672, ly: 70 },
            { id: '6', x: 604, y: 84, color: '#2563eb', lx: 604, ly: 70 },
            { id: '7', x: 504, y: 186, color: '#059669', lx: 490, ly: 174 },
            { id: '8', x: 568, y: 186, color: '#0f172a', lx: 576, ly: 174 }
          ],
          renderArt: (st) => {
            const s = solveKclKvl();
            const live = st.running;
            const arrows = live
              ? `
                <text x="270" y="76" fill="${s.i1 >= 0 ? '#059669' : '#dc2626'}" font-size="11" font-weight="800">${s.i1 >= 0 ? 'I1 →' : '← I1'}</text>
                <text x="488" y="106" fill="#059669" font-size="11" font-weight="800">I2 ↓</text>
                <text x="614" y="76" fill="${s.i3 >= 0 ? '#059669' : '#dc2626'}" font-size="11" font-weight="800">${s.i3 >= 0 ? '← I3' : 'I3 →'}</text>
              `
              : '';
            return `
              ${svg.dmm(20, 46, 'Ammeter I1', live ? `${(s.i1 * 1000).toFixed(1)}mA` : '--- mA', 50, 128, 82, 128).replace(/<line[\s\S]*$/m, '')}
              ${svg.dcSource(134, 134, '')}
              <text x="155" y="138" fill="#1d4ed8" font-size="10.5" font-weight="700">Vs1=${vs1}V</text>
              <line x1="134" y1="84" x2="146" y2="84" stroke="#111827" stroke-width="2.2"/>
              <line x1="134" y1="84" x2="134" y2="119" stroke="#111827" stroke-width="2.2"/>
              <line x1="134" y1="149" x2="134" y2="186" stroke="#111827" stroke-width="2.2"/>
              <line x1="134" y1="186" x2="408" y2="186" stroke="#111827" stroke-width="2.2"/>
              <line x1="214" y1="84" x2="282" y2="84" stroke="#111827" stroke-width="2.2"/>
              <line x1="342" y1="84" x2="526" y2="84" stroke="#111827" stroke-width="2.2"/>
              <line x1="586" y1="84" x2="604" y2="84" stroke="#111827" stroke-width="2.2"/>
              ${svg.resistorH(312, 84, `R1=${r1}Ω`, 'Left Arm')}
              <circle cx="408" cy="84" r="5" fill="#1d4ed8"/><text x="422" y="76" fill="#1d4ed8" font-size="11" font-weight="800">Node A</text>
              ${svg.dmm(238, 120, 'Node VA', live ? `${s.va.toFixed(2)} V` : '--- V', 266, 186, 298, 186).replace(/<line[\s\S]*$/m, '')}
              <line x1="330" y1="148" x2="356" y2="148" stroke="#dc2626" stroke-width="2"/>
              <circle cx="504" cy="84" r="4" fill="#111827"/>
              <line x1="504" y1="84" x2="504" y2="114" stroke="#111827" stroke-width="2.2"/>
              <line x1="504" y1="138" x2="504" y2="186" stroke="#111827" stroke-width="2.2"/>
              <rect x="472" y="114" width="64" height="24" rx="4" fill="#e6cfa3" stroke="#b49a6a"/><text x="504" y="130" text-anchor="middle" fill="#0f172a" font-size="10" font-weight="700">R2=${r2}Ω</text>
              ${svg.resistorH(556, 84, `R3=${r3}Ω`, 'Right Arm')}
              ${arrows}
              ${svg.dcSource(686, 134, '')}
              <text x="665" y="138" text-anchor="end" fill="#1d4ed8" font-size="10.5" font-weight="700">Vs2=${vs2}V</text>
              <line x1="672" y1="84" x2="686" y2="84" stroke="#111827" stroke-width="2.2"/>
              <line x1="686" y1="84" x2="686" y2="119" stroke="#111827" stroke-width="2.2"/>
              <line x1="686" y1="149" x2="686" y2="186" stroke="#111827" stroke-width="2.2"/>
              <line x1="568" y1="186" x2="686" y2="186" stroke="#111827" stroke-width="2.2"/>
              ${svg.dmm(712, 46, 'Ammeter I3', live ? `${(s.i3 * 1000).toFixed(1)}mA` : '--- mA', 742, 128, 774, 128).replace(/<line[\s\S]*$/m, '')}
              ${svg.ground(408, 186, 'GND')}
            `;
          },
          tableTitle: 'KCL & KVL Observed Readings Table',
          columns: ['Vs1 / Vs2', 'Node VA (V)', 'I1 (mA)', 'I2 (mA)', 'I3 (mA)', 'KCL Sum'],
          readMeasurement: () => {
            const s = solveKclKvl();
            return {
              cells: [`${vs1}V / ${vs2}V`, s.va.toFixed(2), (s.i1 * 1000).toFixed(2), (s.i2 * 1000).toFixed(2), (s.i3 * 1000).toFixed(2), `${(s.kclSum * 1000).toFixed(3)} mA`],
              log: { Theorem: 'KCL+KVL', Vs1_Vs2: `${vs1}V/${vs2}V`, VA_V: Number(s.va.toFixed(2)), I1_mA: Number((s.i1 * 1000).toFixed(2)), I2_mA: Number((s.i2 * 1000).toFixed(2)), I3_mA: Number((s.i3 * 1000).toFixed(2)) }
            };
          },
          onLog,
          onStateChange: () => draw()
        };
      }

      if (mode === 'wheatstone') {
        return {
          title: 'Wheatstone Bridge & Center-Zero Galvanometer Bench',
          viewBox: '0 0 820 220',
          maxHeight: 228,
          instructions: [
            'Connect Top DC Excitation (+) Pin 1 to Bridge Upper Vertex Pin 2.',
            'Connect Bridge Left Node Pin 3 to Galvanometer (+) Pin 4.',
            'Connect Galvanometer (-) Pin 5 to Bridge Right Node Pin 6, then Check Connections & Start.',
            'Vary Decade Resistor R3 until Galvanometer reads 0.00 mA (Balanced Null) and click Take Reading.'
          ],
          autoWires: [['1', '2'], ['3', '4'], ['5', '6']],
          required: [['1', '2'], ['3', '4'], ['5', '6']],
          pins: [
            { id: '1', x: 170, y: 66, color: '#dc2626', lx: 156, ly: 60 },
            { id: '2', x: 410, y: 36, color: '#2563eb', lx: 426, ly: 36 },
            { id: '3', x: 290, y: 112, color: '#dc2626', lx: 274, ly: 108 },
            { id: '4', x: 362, y: 112, color: '#059669', lx: 362, ly: 132 },
            { id: '5', x: 458, y: 112, color: '#0f172a', lx: 458, ly: 132 },
            { id: '6', x: 530, y: 112, color: '#dc2626', lx: 546, ly: 108 }
          ],
          renderArt: (st) => {
            const w = solveWheatstone();
            const live = st.running;
            return `
              ${svg.dcSource(122, 112, `Vs=${wbVs}V`)}
              <line x1="122" y1="66" x2="170" y2="66" stroke="#111827" stroke-width="2.2"/>
              <line x1="122" y1="66" x2="122" y2="97" stroke="#111827" stroke-width="2.2"/>
              <line x1="122" y1="127" x2="122" y2="188" stroke="#111827" stroke-width="2.2"/>
              <line x1="122" y1="188" x2="410" y2="188" stroke="#111827" stroke-width="2.2"/>
              <polygon points="410,36 530,112 410,188 290,112" fill="none" stroke="#1e293b" stroke-width="2.4"/>
              <g transform="translate(350,74) rotate(-32)"><rect x="-18" y="-7" width="36" height="14" rx="4" fill="#e6cfa3" stroke="#b49a6a" stroke-width="1.4"/></g>
              <g transform="translate(470,74) rotate(32)"><rect x="-18" y="-7" width="36" height="14" rx="4" fill="#e6cfa3" stroke="#b49a6a" stroke-width="1.4"/></g>
              <g transform="translate(350,150) rotate(32)"><rect x="-18" y="-7" width="36" height="14" rx="4" fill="#e6cfa3" stroke="#b49a6a" stroke-width="1.4"/></g>
              <g transform="translate(470,150) rotate(-32)"><rect x="-18" y="-7" width="36" height="14" rx="4" fill="#e6cfa3" stroke="#b49a6a" stroke-width="1.4"/></g>
              <text x="326" y="64" text-anchor="end" fill="#1d4ed8" font-size="11" font-weight="800">R1=${wbR1}Ω</text>
              <text x="494" y="64" text-anchor="start" fill="#1d4ed8" font-size="11" font-weight="800">R2=${wbR2}Ω</text>
              <text x="326" y="168" text-anchor="end" fill="#0369a1" font-size="11" font-weight="800">R3=${wbR3}Ω</text>
              <text x="494" y="168" text-anchor="start" fill="#059669" font-size="11" font-weight="800">Rx=${wbRx}Ω</text>
              ${svg.dmm(364, 82, 'Galvanometer (G)', live ? `${w.igMa.toFixed(2)}mA` : '--- mA', 380, 146, 440, 146).replace(/<line[\s\S]*$/m, '')}
              ${svg.dmm(620, 82, 'Bridge Volt Vg', live ? `${w.vg.toFixed(3)} V` : '--- V', 650, 146, 682, 146).replace(/<line[\s\S]*$/m, '')}
            `;
          },
          tableTitle: 'Wheatstone Null Balance Observation Table',
          columns: ['R1 (Ohm)', 'R2 (Ohm)', 'Decade R3', 'Galv Ig (mA)', 'Calc Rx (Ohm)'],
          readMeasurement: () => {
            const w = solveWheatstone();
            return {
              cells: [wbR1, wbR2, wbR3, w.igMa.toFixed(2), w.rxCalc.toFixed(1)],
              log: { Theorem: 'Wheatstone', R1_R2_R3: `${wbR1}/${wbR2}/${wbR3}`, Ig_mA: Number(w.igMa.toFixed(2)), Rx_Calc: Number(w.rxCalc.toFixed(1)) }
            };
          },
          onLog,
          onStateChange: () => draw()
        };
      }

      return {
        title: 'Thevenin Equivalent & Maximum Power Transfer Bench',
        viewBox: '0 0 820 220',
        maxHeight: 228,
        instructions: [
          'Connect R_th Output Pin 1 to Series Milliammeter (+) Pin 2.',
          'Connect Ammeter (-) Pin 3 to Variable Load R_L Top Pin 4.',
          'Connect Load Voltmeter (+) Pin 5 to Pin 4 and Black Pin 6 to Ground Pin 7 (via Pin 7-6 wire).',
          'Click Check Connections, Start, sweep R_L across R_th, and click Take Reading.'
        ],
        autoWires: [['1', '2'], ['3', '4'], ['5', '4'], ['6', '7']],
        required: [['1', '2'], ['3', '4'], ['5', '4'], ['6', '7']],
        pins: [
          { id: '1', x: 332, y: 74, color: '#dc2626', lx: 332, ly: 60 },
          { id: '2', x: 392, y: 74, color: '#2563eb', lx: 392, ly: 60 },
          { id: '3', x: 484, y: 74, color: '#0f172a', lx: 484, ly: 60 },
          { id: '4', x: 556, y: 74, color: '#dc2626', lx: 556, ly: 60 },
          { id: '5', x: 642, y: 152, color: '#dc2626', lx: 656, ly: 146 },
          { id: '6', x: 610, y: 152, color: '#0f172a', lx: 596, ly: 146 },
          { id: '7', x: 556, y: 176, color: '#0f172a', lx: 556, ly: 196 }
        ],
        renderArt: (st) => {
          const t = solveThevenin();
          const live = st.running;
          return `
            ${svg.dcSource(146, 125, `Vth=${thV}V`)}
            <line x1="146" y1="74" x2="218" y2="74" stroke="#111827" stroke-width="2.2"/>
            <line x1="278" y1="74" x2="332" y2="74" stroke="#111827" stroke-width="2.2"/>
            <line x1="146" y1="74" x2="146" y2="110" stroke="#111827" stroke-width="2.2"/>
            <line x1="146" y1="140" x2="146" y2="176" stroke="#111827" stroke-width="2.2"/>
            <line x1="146" y1="176" x2="556" y2="176" stroke="#111827" stroke-width="2.2"/>
            ${svg.resistorH(248, 74, `Rth=${thR}Ω`, 'Thevenin R')}
            ${svg.dmm(392, 12, 'Load Ammeter', live ? `${(t.il * 1000).toFixed(1)}mA` : '--- mA', 392, 74, 484, 74)}
            <line x1="556" y1="74" x2="556" y2="102" stroke="#111827" stroke-width="2.2"/>
            <line x1="556" y1="146" x2="556" y2="176" stroke="#111827" stroke-width="2.2"/>
            <rect x="524" y="102" width="64" height="44" rx="5" fill="#fef3c7" stroke="#d97706" stroke-width="1.8"/>
            <text x="556" y="128" text-anchor="middle" fill="#0f172a" font-size="11" font-weight="800">RL=${thRl}Ω</text>
            ${svg.dmm(582, 82, 'Load Voltmeter', live ? `${t.vl.toFixed(2)} V` : '--- V', 610, 152, 642, 152)}
          `;
        },
        tableTitle: 'Maximum Power Transfer Reading Table',
        columns: ['Rth (Ohm)', 'Load RL', 'IL (mA)', 'VL (V)', 'Power PL (mW)', 'Eff (%)'],
        readMeasurement: () => {
          const t = solveThevenin();
          return {
            cells: [thR, thRl, (t.il * 1000).toFixed(1), t.vl.toFixed(2), (t.pL * 1000).toFixed(1), t.eff.toFixed(1)],
            log: { Theorem: 'Thevenin', Vth_Rth: `${thV}V/${thR}Ohm`, RL_Ohm: thRl, PL_mW: Number((t.pL * 1000).toFixed(1)), Eff_Pct: Number(t.eff.toFixed(1)) }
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
      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 700, 260);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);
      const live = trainer ? trainer.isRunning() : false;

      if (mode === 'kvl-kcl') {
        const s = solveKclKvl();
        container.querySelector('#kfT1L').textContent = 'Node V_A'; container.querySelector('#kfT1').textContent = live ? `${s.va.toFixed(2)} V` : '---';
        container.querySelector('#kfT2L').textContent = 'Branch I1 / I3'; container.querySelector('#kfT2').textContent = live ? `${(s.i1 * 1000).toFixed(1)} / ${(s.i3 * 1000).toFixed(1)} mA` : '---';
        container.querySelector('#kfT3L').textContent = 'KCL Residual'; container.querySelector('#kfT3').textContent = live ? '0.000 mA' : '---';
        container.querySelector('#kfT4L').textContent = 'Bench State'; container.querySelector('#kfT4').textContent = live ? 'Energized' : 'Wire Circuit';
        container.querySelector('#kfPlotTitle').textContent = 'Kirchhoff Potential Drops & Current Balance';
        container.querySelector('#kfBadge').textContent = live ? 'Live Verified' : 'Awaiting Start';
        container.querySelector('#kfBadge').className = `badge ${live ? 'badge-success' : 'badge-primary'}`;

        const bars = [
          { lbl: 'V_s1', val: live ? vs1 : 0, col: '#2563eb' },
          { lbl: 'I1*R1', val: live ? s.i1 * r1 : 0, col: '#f59e0b' },
          { lbl: 'V_A (I2*R2)', val: live ? s.va : 0, col: '#10b981' },
          { lbl: 'I3*R3', val: live ? s.i3 * r3 : 0, col: '#0284c7' },
          { lbl: 'V_s2', val: live ? vs2 : 0, col: '#6366f1' }
        ];
        const maxAbs = Math.max(24, ...bars.map((b) => Math.abs(b.val)));
        const zeroY = H * 0.72, scale = (H * 0.52) / maxAbs;
        ctx.strokeStyle = pal.grid; ctx.beginPath(); ctx.moveTo(40, zeroY); ctx.lineTo(W - 40, zeroY); ctx.stroke();
        if (!live) {
          ZCOER.bench.drawLockedPlot(ctx, W, H, pal, 'Circuit Open (0 Connections / OFF)', 'Follow Step 1..4 above (1↔2, 3↔4, 5↔6, 7↔8), click Check Connections & Start.');
        } else {
          bars.forEach((b, idx) => {
            const bw = 72, bx = 64 + idx * 124;
            const bh = Math.abs(b.val) * scale;
            const by = b.val >= 0 ? zeroY - bh : zeroY;
            ctx.fillStyle = b.col; ctx.fillRect(bx, by, bw, Math.max(4, bh));
            ctx.fillStyle = pal.fg; ctx.font = '700 11px JetBrains Mono, monospace'; ctx.textAlign = 'center';
            ctx.fillText(`${b.val.toFixed(1)}V`, bx + bw / 2, by - 6);
            ctx.fillStyle = pal.muted; ctx.font = '600 11px Plus Jakarta Sans, sans-serif';
            ctx.fillText(b.lbl, bx + bw / 2, H - 14);
          });
          ctx.textAlign = 'left';
        }
        container.querySelector('#kfEqBox').innerHTML = live
          ? `KCL @ Node A: (${(s.i1 * 1000).toFixed(2)} mA) + (${(s.i3 * 1000).toFixed(2)} mA) - (${(s.i2 * 1000).toFixed(2)} mA) = <strong>0.000 mA</strong> | Loop 1: +${vs1}V - ${(s.i1 * r1).toFixed(2)}V - ${s.va.toFixed(2)}V = <strong>0.000 V</strong>`
          : 'Complete all 4 connections (1-2, 3-4, 5-6, 7-8) -> Click <strong>Check Connections</strong> -> Click <strong>Start</strong>.';
      } else if (mode === 'wheatstone') {
        const w = solveWheatstone();
        container.querySelector('#kfT1L').textContent = 'Bridge Diff V_g'; container.querySelector('#kfT1').textContent = live ? `${w.vg.toFixed(3)} V` : '---';
        container.querySelector('#kfT2L').textContent = 'Galvanometer I_g'; container.querySelector('#kfT2').textContent = live ? `${w.igMa.toFixed(2)} mA` : '---';
        container.querySelector('#kfT3L').textContent = 'Ratio Est Rx'; container.querySelector('#kfT3').textContent = live ? `${w.rxCalc.toFixed(1)} Ohm` : '---';
        container.querySelector('#kfT4L').textContent = 'True Target Rx'; container.querySelector('#kfT4').textContent = `${wbRx} Ohm`;
        container.querySelector('#kfPlotTitle').textContent = 'Center-Zero Galvanometer Needle';
        container.querySelector('#kfBadge').textContent = !live ? 'Awaiting Start' : (w.balanced ? 'BALANCED NULL' : 'Unbalanced');
        container.querySelector('#kfBadge').className = `badge ${live && w.balanced ? 'badge-success' : 'badge-warning'}`;

        const cx = W / 2, cy = H * 0.8, rad = 128;
        ctx.strokeStyle = pal.grid; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(cx, cy, rad, Math.PI, 0); ctx.stroke();
        ctx.strokeStyle = '#10b981'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(cx, cy, rad, -Math.PI / 2 - 0.08, -Math.PI / 2 + 0.08); ctx.stroke();
        const norm = live ? Math.max(-1, Math.min(1, w.vg / 3.0)) : 0;
        const ang = -Math.PI / 2 + norm * (Math.PI * 0.42);
        ctx.strokeStyle = !live ? '#94a3b8' : (w.balanced ? '#10b981' : '#ef4444');
        ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ang) * (rad - 16), cy + Math.sin(ang) * (rad - 16)); ctx.stroke();
        ctx.fillStyle = pal.fg; ctx.font = '700 12px JetBrains Mono, monospace'; ctx.textAlign = 'center';
        ctx.fillText(live ? `Ig = ${w.igMa.toFixed(2)} mA | Set R3 = ${Math.round((wbR1 * wbRx) / wbR2)} Ohm for Null` : 'Wire Bridge & Click Start to Energize Galvanometer', cx, H - 12);
        ctx.textAlign = 'left';
        container.querySelector('#kfEqBox').innerHTML = `Balanced Condition: R1 &middot; R_x = R2 &middot; R3 &rArr; Target R3 for Balance = <strong>${((wbR1 * wbRx) / wbR2).toFixed(1)} &Omega;</strong>`;
      } else {
        const t = solveThevenin();
        container.querySelector('#kfT1L').textContent = 'Load Current I_L'; container.querySelector('#kfT1').textContent = live ? `${(t.il * 1000).toFixed(1)} mA` : '---';
        container.querySelector('#kfT2L').textContent = 'Load Power P_L'; container.querySelector('#kfT2').textContent = live ? `${(t.pL * 1000).toFixed(1)} mW` : '---';
        container.querySelector('#kfT3L').textContent = 'Max Power P_max'; container.querySelector('#kfT3').textContent = live ? `${(t.pMax * 1000).toFixed(1)} mW` : '---';
        container.querySelector('#kfT4L').textContent = 'Transfer Eff'; container.querySelector('#kfT4').textContent = live ? `${t.eff.toFixed(1)} %` : '---';
        container.querySelector('#kfPlotTitle').textContent = 'Load Power P_L vs Resistance R_L (Peaks at R_L = R_th)';
        container.querySelector('#kfBadge').textContent = !live ? 'Awaiting Start' : (Math.abs(thRl - thR) <= 15 ? 'MAX POWER MATCHED' : 'Sweep RL = Rth');
        container.querySelector('#kfBadge').className = `badge ${live && Math.abs(thRl - thR) <= 15 ? 'badge-success' : 'badge-primary'}`;

        const pad = { l: 54, r: 24, t: 22, b: 34 };
        const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;
        ctx.strokeStyle = pal.grid; ctx.beginPath(); ctx.moveTo(pad.l, pad.t + plotH); ctx.lineTo(pad.l + plotW, pad.t + plotH); ctx.stroke();
        if (!live) {
          ZCOER.bench.drawLockedPlot(ctx, W, H, pal, 'Thevenin Load Bench Unpowered', 'Follow Step 1..4 above (1↔2, 3↔4, 5↔4, 6↔7), click Check Connections & Start.');
        } else {
          ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.8; ctx.beginPath();
          for (let i = 0; i <= 120; i++) {
            const rl = 5 + (i / 120) * 595;
            const pow = Math.pow(thV / (thR + rl), 2) * rl;
            const px = pad.l + (rl / 600) * plotW, py = pad.t + plotH - (pow / t.pMax) * (plotH * 0.9);
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
          const curX = pad.l + (thRl / 600) * plotW, curY = pad.t + plotH - (t.pL / t.pMax) * (plotH * 0.9);
          ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(curX, curY, 6, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = pal.muted; ctx.font = '11px JetBrains Mono, monospace';
        ctx.fillText(`Peak P_max = ${(t.pMax * 1000).toFixed(1)} mW at R_L = R_th = ${thR} Ohm`, pad.l, H - 10);
        container.querySelector('#kfEqBox').innerHTML = `Maximum Power Transfer: P_max = V_th^2 / (4 R_th) = <strong>${(t.pMax * 1000).toFixed(1)} mW</strong> at <strong>R_L = R_th (${thR} &Omega;)</strong>.`;
      }
      if (trainer) trainer.updateArt();
    }

    const syncControls = () => {
      container.querySelectorAll('[data-kf-tab]').forEach((b) => {
        b.className = `btn btn-sm ${b.getAttribute('data-kf-tab') === mode ? 'btn-primary' : 'btn-secondary'}`;
      });
      container.querySelector('#kfLoopCtrls').style.display = mode === 'kvl-kcl' ? 'flex' : 'none';
      container.querySelector('#kfWbCtrls').style.display = mode === 'wheatstone' ? 'flex' : 'none';
      container.querySelector('#kfThCtrls').style.display = mode === 'thevenin' ? 'flex' : 'none';
      initTrainer();
      draw();
    };

    container.querySelectorAll('[data-kf-tab]').forEach((b) => b.addEventListener('click', () => { mode = b.getAttribute('data-kf-tab'); syncControls(); }));
    container.querySelector('#kfV1').addEventListener('input', (e) => { vs1 = Number(e.target.value); container.querySelector('#kfV1Val').textContent = `${vs1} V`; draw(); });
    container.querySelector('#kfV2').addEventListener('input', (e) => { vs2 = Number(e.target.value); container.querySelector('#kfV2Val').textContent = `${vs2} V`; draw(); });
    container.querySelector('#kfR1').addEventListener('input', (e) => { r1 = Number(e.target.value); container.querySelector('#kfR1Val').textContent = `${r1} Ohm`; draw(); });
    container.querySelector('#kfR2').addEventListener('input', (e) => { r2 = Number(e.target.value); container.querySelector('#kfR2Val').textContent = `${r2} Ohm`; draw(); });
    container.querySelector('#kfR3').addEventListener('input', (e) => { r3 = Number(e.target.value); container.querySelector('#kfR3Val').textContent = `${r3} Ohm`; draw(); });

    container.querySelector('#wbVs').addEventListener('input', (e) => { wbVs = Number(e.target.value); container.querySelector('#wbVsVal').textContent = `${wbVs} V`; draw(); });
    container.querySelector('#wbR1').addEventListener('input', (e) => { wbR1 = Number(e.target.value); container.querySelector('#wbR1Val').textContent = `${wbR1} Ohm`; draw(); });
    container.querySelector('#wbR2').addEventListener('input', (e) => { wbR2 = Number(e.target.value); container.querySelector('#wbR2Val').textContent = `${wbR2} Ohm`; draw(); });
    container.querySelector('#wbR3').addEventListener('input', (e) => { wbR3 = Number(e.target.value); container.querySelector('#wbR3Val').textContent = `${wbR3} Ohm`; draw(); });
    container.querySelector('#wbRx').addEventListener('input', (e) => { wbRx = Number(e.target.value); container.querySelector('#wbRxVal').textContent = `${wbRx} Ohm`; draw(); });

    container.querySelector('#thV').addEventListener('input', (e) => { thV = Number(e.target.value); container.querySelector('#thVVal').textContent = `${thV} V`; draw(); });
    container.querySelector('#thR').addEventListener('input', (e) => { thR = Number(e.target.value); container.querySelector('#thRVal').textContent = `${thR} Ohm`; draw(); });
    container.querySelector('#thRl').addEventListener('input', (e) => { thRl = Number(e.target.value); container.querySelector('#thRlVal').textContent = `${thRl} Ohm`; draw(); });

    syncControls();
    return ZCOER.canvas.bindLifecycle(draw);
  };
})(window);
