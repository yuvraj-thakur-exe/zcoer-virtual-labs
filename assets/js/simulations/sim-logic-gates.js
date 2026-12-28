/**
 * Simulation 2: Digital Logic Gates (IEEE/ANSI Circuit Symbols), 74xx 14-Pin IC Trainer Breadboard,
 * Multi-Gate Combinational Builder, Truth Table & Timing Waveform Oscilloscope
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  const GATES = {
    AND: { label: 'AND Gate (IC 7408)', short: 'AND', expr: 'Y = A · B', inputs: 2, outLabels: ['Output Y'], fn: (a, b) => [a & b] },
    OR: { label: 'OR Gate (IC 7432)', short: 'OR', expr: 'Y = A + B', inputs: 2, outLabels: ['Output Y'], fn: (a, b) => [a | b] },
    NOT: { label: 'NOT Inverter (IC 7404)', short: 'NOT', expr: "Y = A'", inputs: 1, outLabels: ['Output Y'], fn: (a) => [a ? 0 : 1] },
    NAND: { label: 'NAND Universal (IC 7400)', short: 'NAND', expr: "Y = (A · B)'", inputs: 2, outLabels: ['Output Y'], fn: (a, b) => [(a & b) ? 0 : 1] },
    NOR: { label: 'NOR Universal (IC 7402)', short: 'NOR', expr: "Y = (A + B)'", inputs: 2, outLabels: ['Output Y'], fn: (a, b) => [(a | b) ? 0 : 1] },
    XOR: { label: 'XOR Gate (IC 7486)', short: 'XOR', expr: 'Y = A ⊕ B', inputs: 2, outLabels: ['Output Y'], fn: (a, b) => [a ^ b] },
    XNOR: { label: 'XNOR Gate (IC 74266)', short: 'XNOR', expr: "Y = (A ⊕ B)'", inputs: 2, outLabels: ['Output Y'], fn: (a, b) => [(a ^ b) ? 0 : 1] },
    HALF_ADDER: { label: 'Half Adder (XOR + AND)', short: 'Half Adder', expr: 'S = A ⊕ B, Cout = A · B', inputs: 2, outLabels: ['Sum (S)', 'Carry (C)'], fn: (a, b) => [a ^ b, a & b] },
    FULL_ADDER: { label: 'Full Adder (3-Input)', short: 'Full Adder', expr: 'S = A ⊕ B ⊕ Cin, Cout = AB + Cin(A ⊕ B)', inputs: 3, outLabels: ['Sum (S)', 'Cout'], fn: (a, b, c) => [a ^ b ^ c, (a & b) | (c & (a ^ b))] },
    MUX_4TO1: { label: '4:1 Multiplexer (IC 74153)', short: '4:1 MUX', expr: "Y = S1'S0'D0 + S1'S0D1 + S1S0'D2 + S1S0D3 (D=[0,1,1,0])", inputs: 2, isMux: true, dataVec: [0, 1, 1, 0], outLabels: ['MUX Y'], fn: (s1, s0) => [[0, 1, 1, 0][(s1 << 1) | s0]] }
  };

  // Authentic IEEE/ANSI Gate Shape Paths inside local box (0..74 width, 0..56 height)
  function gateSymbolSvg(kind, strokeCol) {
    if (kind === 'AND' || kind === 'NAND') {
      const bubble = kind === 'NAND' ? `<circle cx="71" cy="28" r="5" fill="var(--surface-solid)" stroke="${strokeCol}" stroke-width="2.4"/>` : '';
      return `<path d="M 8 6 H 38 A 22 22 0 0 1 38 50 H 8 Z" fill="var(--surface-solid)" stroke="${strokeCol}" stroke-width="2.4" stroke-linejoin="round"/>${bubble}`;
    }
    if (kind === 'OR' || kind === 'NOR' || kind === 'XOR' || kind === 'XNOR') {
      const extraArc = (kind === 'XOR' || kind === 'XNOR')
        ? `<path d="M 2 6 Q 14 28 2 50" fill="none" stroke="${strokeCol}" stroke-width="2.4" stroke-linecap="round"/>`
        : '';
      const bubble = (kind === 'NOR' || kind === 'XNOR')
        ? `<circle cx="71" cy="28" r="5" fill="var(--surface-solid)" stroke="${strokeCol}" stroke-width="2.4"/>`
        : '';
      return `${extraArc}<path d="M 10 6 Q 22 28 10 50 Q 42 50 65 28 Q 42 6 10 6 Z" fill="var(--surface-solid)" stroke="${strokeCol}" stroke-width="2.4" stroke-linejoin="round"/>${bubble}`;
    }
    if (kind === 'NOT') {
      return `<polygon points="10,8 58,28 10,48" fill="var(--surface-solid)" stroke="${strokeCol}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="64" cy="28" r="5" fill="var(--surface-solid)" stroke="${strokeCol}" stroke-width="2.4"/>`;
    }
    if (kind === 'MUX_4TO1') {
      return `<polygon points="10,2 64,14 64,42 10,54" fill="var(--surface-solid)" stroke="${strokeCol}" stroke-width="2.4" stroke-linejoin="round"/><text x="36" y="32" text-anchor="middle" fill="${strokeCol}" font-size="11" font-weight="800">MUX</text>`;
    }
    return `<rect x="8" y="6" width="60" height="44" rx="8" fill="var(--surface-solid)" stroke="${strokeCol}" stroke-width="2.4"/>`;
  }

  // Authentic 74xx 14-Pin DIP IC Datasheets for Breadboard Trainer
  const IC_CHIPS = {
    '7408': { code: 'IC 7408', title: 'Quad 2-Input AND Gate', gate: 'AND', inPins: ['P1', 'P2'], outPin: 'P3', reqWires: [['VCC', 'P14'], ['GND', 'P7'], ['SWA', 'P1'], ['SWB', 'P2'], ['P3', 'LED']], pinFns: { P1: '1A', P2: '1B', P3: '1Y', P7: 'GND', P14: 'VCC' }, desc: 'Pin 14 = +5V VCC, Pin 7 = GND. Gate 1 inputs: Pin 1 (1A) & Pin 2 (1B) -> Output Pin 3 (1Y).' },
    '7432': { code: 'IC 7432', title: 'Quad 2-Input OR Gate', gate: 'OR', inPins: ['P1', 'P2'], outPin: 'P3', reqWires: [['VCC', 'P14'], ['GND', 'P7'], ['SWA', 'P1'], ['SWB', 'P2'], ['P3', 'LED']], pinFns: { P1: '1A', P2: '1B', P3: '1Y', P7: 'GND', P14: 'VCC' }, desc: 'Pin 14 = +5V VCC, Pin 7 = GND. Gate 1 inputs: Pin 1 (1A) & Pin 2 (1B) -> Output Pin 3 (1Y).' },
    '7404': { code: 'IC 7404', title: 'Hex 1-Input NOT Inverter', gate: 'NOT', inPins: ['P1'], outPin: 'P2', reqWires: [['VCC', 'P14'], ['GND', 'P7'], ['SWA', 'P1'], ['P2', 'LED']], pinFns: { P1: '1A', P2: '1Y', P7: 'GND', P14: 'VCC' }, desc: 'Pin 14 = +5V VCC, Pin 7 = GND. Gate 1 input: Pin 1 (1A) -> Inverted Output Pin 2 (1Y).' },
    '7400': { code: 'IC 7400', title: 'Quad 2-Input NAND Gate', gate: 'NAND', inPins: ['P1', 'P2'], outPin: 'P3', reqWires: [['VCC', 'P14'], ['GND', 'P7'], ['SWA', 'P1'], ['SWB', 'P2'], ['P3', 'LED']], pinFns: { P1: '1A', P2: '1B', P3: '1Y', P7: 'GND', P14: 'VCC' }, desc: 'Pin 14 = +5V VCC, Pin 7 = GND. Gate 1 inputs: Pin 1 (1A) & Pin 2 (1B) -> Output Pin 3 (1Y).' },
    '7402': { code: 'IC 7402', title: 'Quad 2-Input NOR Gate', gate: 'NOR', inPins: ['P2', 'P3'], outPin: 'P1', reqWires: [['VCC', 'P14'], ['GND', 'P7'], ['SWA', 'P2'], ['SWB', 'P3'], ['P1', 'LED']], pinFns: { P1: '1Y', P2: '1A', P3: '1B', P7: 'GND', P14: 'VCC' }, desc: 'Pin 14 = +5V VCC, Pin 7 = GND. Note 7402 pinout: Output is Pin 1 (1Y), Inputs are Pin 2 (1A) & Pin 3 (1B)!' },
    '7486': { code: 'IC 7486', title: 'Quad 2-Input XOR Gate', gate: 'XOR', inPins: ['P1', 'P2'], outPin: 'P3', reqWires: [['VCC', 'P14'], ['GND', 'P7'], ['SWA', 'P1'], ['SWB', 'P2'], ['P3', 'LED']], pinFns: { P1: '1A', P2: '1B', P3: '1Y', P7: 'GND', P14: 'VCC' }, desc: 'Pin 14 = +5V VCC, Pin 7 = GND. Gate 1 inputs: Pin 1 (1A) & Pin 2 (1B) -> Output Pin 3 (1Y).' }
  };

  const WIRE_COLORS = ['#dc2626', '#111827', '#2563eb', '#059669', '#d97706', '#7c3aed'];

  function edgeKey(a, b) {
    return a < b ? `${a}-${b}` : `${b}-${a}`;
  }

  ZCOER.simulations.logicGates = function (container, onLog, initPreset) {
    let benchMode = (initPreset && ['symbol', 'ic-trainer', 'combinational'].includes(initPreset.benchMode)) ? initPreset.benchMode : 'symbol';
    let gateKey = (initPreset && GATES[initPreset.gate]) ? initPreset.gate : 'AND';
    let icId = gateKey === 'OR' ? '7432' : (gateKey === 'NOT' ? '7404' : (gateKey === 'NAND' ? '7400' : (gateKey === 'NOR' ? '7402' : (gateKey === 'XOR' ? '7486' : '7408'))));
    let combG1 = 'OR', combG2 = 'NOT';
    let inA = 0, inB = 0, inC = 0;
    const muxData = [0, 1, 1, 0];
    const history = [];
    if (benchMode === 'ic-trainer') {
      gateKey = IC_CHIPS[icId].gate;
    }

    // 74xx Breadboard wiring state
    let icWires = [];
    let selectedPin = null;
    let icVerified = false;
    let icStatus = 'Connect +5V (Pin 14), GND (Pin 7), Input Switches, and Output LED, then click Check Connection.';
    let icStatusKind = 'info';

    function activeGateObj() {
      const k = benchMode === 'ic-trainer' ? IC_CHIPS[icId].gate : gateKey;
      return { key: k, g: GATES[k] };
    }

    function evalGate(g, a, b, c) {
      if (g && g.isMux) return [muxData[(a << 1) | b]];
      return g.fn(a, b, c);
    }

    function pushWave() {
      if (benchMode === 'combinational') {
        const g1Out = GATES[combG1].fn(inA, inB, 0)[0];
        const y = GATES[combG2].fn(g1Out, inB, 0)[0];
        history.push({ a: inA, b: inB, c: g1Out, y, y2: 0 });
      } else if (benchMode === 'ic-trainer') {
        const chip = IC_CHIPS[icId], g = GATES[chip.gate];
        const y = icVerified ? evalGate(g, inA, inB, 0)[0] : 0;
        history.push({ a: inA, b: inB, c: 0, y, y2: 0 });
      } else {
        const g = GATES[gateKey];
        const outs = evalGate(g, inA, inB, inC);
        history.push({ a: inA, b: inB, c: inC, y: outs[0], y2: outs[1] || 0 });
      }
      if (history.length > 14) history.shift();
    }

    container.innerHTML = `
      <div class="sim-subtopics-strip" style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:8px;">
        <button type="button" class="btn btn-sm btn-primary" data-dlg-mode="symbol">Logic Gates &amp; Instruments</button>
        <button type="button" class="btn btn-sm btn-secondary" data-dlg-mode="ic-trainer">74xx IC Breadboard Trainer</button>
        <button type="button" class="btn btn-sm btn-secondary" data-dlg-mode="combinational">2-Stage Gate Cascade</button>
      </div>

      <div class="sim-shell">
        <div class="sim-controls">
          <div id="gateSelectWrap" class="sim-group">
            <label class="sim-label-row" for="gateSelect"><span>Digital Gate / IC</span></label>
            <select id="gateSelect" class="select">
              ${Object.entries(GATES).map(([k, g]) => `<option value="${k}" ${k === gateKey ? 'selected' : ''}>${g.label}</option>`).join('')}
            </select>
          </div>

          <div id="icSelectWrap" class="sim-group" style="display:none;">
            <label class="sim-label-row" for="icChipSelect"><span>74xx TTL IC Package</span></label>
            <select id="icChipSelect" class="select">
              ${Object.entries(IC_CHIPS).map(([k, c]) => `<option value="${k}" ${k === icId ? 'selected' : ''}>${c.code} &mdash; ${c.title}</option>`).join('')}
            </select>
          </div>

          <div id="combSelectWrap" class="sim-group" style="display:none; gap:8px;">
            <div class="sim-group">
              <label class="sim-label-row" for="combG1"><span>Stage 1 Gate</span></label>
              <select id="combG1" class="select">
                ${['AND', 'OR', 'NAND', 'NOR', 'XOR'].map((k) => `<option value="${k}" ${k === combG1 ? 'selected' : ''}>${GATES[k].label}</option>`).join('')}
              </select>
            </div>
            <div class="sim-group">
              <label class="sim-label-row" for="combG2"><span>Stage 2 Gate / Output</span></label>
              <select id="combG2" class="select">
                ${['NOT', 'AND', 'OR', 'NAND', 'NOR', 'XOR', 'XNOR'].map((k) => `<option value="${k}" ${k === combG2 ? 'selected' : ''}>${GATES[k].label}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="sim-group">
            <span class="sim-label-row"><span>Input Switch Deck (Click to Vary 0/1)</span></span>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button id="toggleA" type="button" class="logic-toggle">A = 0</button>
              <button id="toggleB" type="button" class="logic-toggle">B = 0</button>
              <button id="toggleC" type="button" class="logic-toggle" style="display:none;">Cin = 0</button>
            </div>
          </div>

          <div id="muxDataGroup" class="sim-group" style="display:none;">
            <span class="sim-label-row"><span>MUX Data Inputs (D0..D3)</span></span>
            <div style="display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:6px;">
              <button id="toggleD0" type="button" class="logic-toggle" style="min-width:0;">D0 = 0</button>
              <button id="toggleD1" type="button" class="logic-toggle is-high" style="min-width:0;">D1 = 1</button>
              <button id="toggleD2" type="button" class="logic-toggle is-high" style="min-width:0;">D2 = 1</button>
              <button id="toggleD3" type="button" class="logic-toggle" style="min-width:0;">D3 = 0</button>
            </div>
          </div>

          <div class="sim-group">
            <label class="sim-label-row" for="vecInput"><span>Enter Binary Input Vector</span><span class="sim-pill" id="vecFormatHint">A,B</span></label>
            <div class="logic-vec-row">
              <input id="vecInput" type="text" class="input mono" maxlength="4" value="00" placeholder="e.g. 01 or 101" aria-label="Binary input vector" style="height:34px; font-size:13px;" />
              <button id="vecApplyBtn" type="button" class="btn btn-primary btn-sm" style="height:34px;">Set</button>
            </div>
          </div>

          <div id="icControlsBox" class="sim-card" style="padding:10px; display:none;">
            <div style="font-size:12px; font-weight:700; margin-bottom:6px; color:var(--muted);">Breadboard Wiring Actions</div>
            <div style="display:flex; flex-direction:column; gap:6px;">
              <button id="icCheckBtn" type="button" class="btn btn-primary btn-sm">Check Connection</button>
              <div style="display:flex; gap:6px;">
                <button id="icAutoBtn" type="button" class="btn btn-secondary btn-sm" style="flex:1;">Auto-Wire</button>
                <button id="icClearBtn" type="button" class="btn btn-secondary btn-sm" style="flex:1;">Reset</button>
              </div>
              <div id="icPinGuide" style="font-size:11.5px; color:var(--muted); line-height:1.45;"></div>
            </div>
          </div>

          <div class="sim-group">
            <span class="sim-label-row"><span>Boolean Equation</span></span>
            <div id="gateExpr" class="formula-box" style="margin:0; font-size:12.5px;"></div>
          </div>

          <button id="gateLogAll" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('checkCircle', 14)} Log Complete Truth Table</button>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div class="tel-label" id="telALabel">Input A</div><div id="telA" class="tel-val">0 (0.00V)</div></div>
            <div class="tel-cell"><div class="tel-label" id="telBLabel">Input B</div><div id="telB" class="tel-val">0 (0.00V)</div></div>
            <div class="tel-cell" id="telCWrap" style="display:none;"><div class="tel-label">Cin / Mid</div><div id="telC" class="tel-val">0</div></div>
            <div class="tel-cell"><div class="tel-label" id="telOut1Label">Output Y</div><div id="telOut1" class="tel-val">0</div></div>
            <div class="tel-cell"><div class="tel-label" id="telOut2Label">Logic Probe DMM</div><div id="telOut2" class="tel-val">0.00 V</div></div>
          </div>

          <div id="symTrainerHost"></div>

          <div id="icBreadboardCard" class="sim-card" style="display:none;">
            <div class="sim-card-head">
              <strong id="icTitle" style="font-size:14px;">14-Pin TTL Breadboard (Click Terminals to Wire)</strong>
              <span id="icBadge" class="badge badge-warn">Wire IC Pins</span>
            </div>
            <div id="icGuideHost" style="margin:10px 14px 0;"></div>
            <div id="icStatusBanner" style="margin:8px 14px 0; padding:8px 12px; border-radius:8px; font-size:12.5px; border:1px solid var(--border); background:var(--bg-subtle);"></div>
            <div id="icBoardSvg" style="padding:10px 12px;"></div>
          </div>

          <div id="symbolSplitGrid" class="grid-2" style="gap:14px;">
            <div class="sim-card bg-blueprint">
              <div class="sim-card-head"><strong id="gateTitle" style="font-size:14px;">Gate Circuit Schematic</strong><span class="badge badge-primary">IEEE Symbol</span></div>
              <div id="gateSvg" style="padding:8px 10px;"></div>
            </div>
            <div class="sim-card">
              <div class="sim-card-head"><strong style="font-size:14px;">Live Truth Table</strong><span class="badge badge-accent">Auto-Matched</span></div>
              <div id="gateTruthTable" style="max-height:260px; overflow-y:auto;"></div>
            </div>
          </div>

          <div class="sim-card">
            <div class="sim-card-head"><strong style="font-size:14px;">Digital Logic Timing Oscilloscope</strong><span class="badge badge-success">State History</span></div>
            <canvas id="gateWaveCanvas" class="sim-canvas" style="height:130px;"></canvas>
          </div>

          <div id="gateReadingHost"></div>
        </div>
      </div>
    `;

    const toggleA = container.querySelector('#toggleA');
    const toggleB = container.querySelector('#toggleB');
    const toggleC = container.querySelector('#toggleC');
    const waveCanvas = container.querySelector('#gateWaveCanvas');
    const symTrainerHost = container.querySelector('#symTrainerHost');
    const gateReadingHost = container.querySelector('#gateReadingHost');
    const wire = (b) => (b ? '#10b981' : 'var(--border-strong)');
    let symTrainer = null;
    let icReadingTbl = null;

    function buildGateReadingRow() {
      if (benchMode === 'ic-trainer') {
        const chip = IC_CHIPS[icId], g = GATES[chip.gate];
        const y = evalGate(g, inA, inB, 0)[0];
        const log = { IC: chip.code, Gate: g.short, Inputs: g.inputs === 1 ? `A=${inA}` : `A=${inA}, B=${inB}`, Output_V: y ? '5.00 V (1)' : '0.00 V (0)' };
        return { cells: [chip.code, log.Inputs, String(y), y ? '5.00 V' : '0.00 V'], log };
      }
      if (benchMode === 'combinational') {
        const mid = GATES[combG1].fn(inA, inB, 0)[0], y = GATES[combG2].fn(mid, inB, 0)[0];
        const log = { Cascade: `${combG1}->${combG2}`, A_B: `${inA},${inB}`, Mid: mid, Output_Y: y };
        return { cells: [log.Cascade, `A=${inA}, B=${inB}`, `Mid=${mid}, Y=${y}`, y ? '5.00 V' : '0.00 V'], log };
      }
      const g = GATES[gateKey], outs = evalGate(g, inA, inB, inC);
      const inpStr = g.inputs === 1 ? `A=${inA}` : (g.inputs === 2 ? `${g.isMux ? `S1=${inA}, S0=${inB}, D=[${muxData.join('')}]` : `A=${inA}, B=${inB}`}` : `A=${inA}, B=${inB}, Cin=${inC}`);
      const outStr = g.outLabels.length > 1 ? `S=${outs[0]}, C=${outs[1]}` : String(outs[0]);
      return { cells: [gateKey, inpStr, outStr, outs[0] ? '5.00 V' : '0.00 V'], log: { Gate: gateKey, Inputs: inpStr, Output: outStr } };
    }

    function setupDigitalTrainer() {
      symTrainer = null;
      if (benchMode === 'ic-trainer') {
        symTrainerHost.style.display = 'none';
        symTrainerHost.innerHTML = '';
        const chip = IC_CHIPS[icId];
        ZCOER.bench.attachGuideBar(container.querySelector('#icGuideHost'), {
          title: `${chip.code} Breadboard Patching`,
          steps: [
            `Connect +5V VCC Rail -> Pin 14 and 0V GND Rail -> Pin 7 to power ${chip.code}.`,
            `Connect Input Switches (${chip.inPins.map((p, i) => `SW ${i ? 'B' : 'A'} -> ${p}`).join(', ')}) and Output ${chip.outPin} -> OUT LED.`,
            'Click Check Connection, then toggle Input Switch buttons to observe the LED & log truth-table readings.'
          ]
        });
      } else {
        symTrainerHost.style.display = 'block';
        ZCOER.bench.attachGuideBar(symTrainerHost, {
          title: benchMode === 'combinational' ? '2-Stage Combinational Network' : 'IEEE Logic Gate Bench',
          steps: [
            'Toggle the Input Switch Deck buttons (A, B, Cin) on the left to apply 0V / +5V logic levels.',
            'Observe active green/gray signal paths on the IEEE schematic, highlighted Truth Table row, and timing oscilloscope.',
            'Click Take Reading in the Observation Table below (or Log Complete Truth Table) to record into your report.'
          ]
        });
      }

      icReadingTbl = ZCOER.bench.attachReadingTable(gateReadingHost, {
        title: benchMode === 'ic-trainer' ? '74xx Breadboard Measured Truth Table' : 'Digital Logic Observed Truth Table',
        columns: ['Gate / IC', 'Input Vector', 'Logic Out', 'Probe DMM'],
        canTake: () => benchMode !== 'ic-trainer' || icVerified,
        onTake: () => {
          const m = buildGateReadingRow();
          icReadingTbl.addRow(m.cells, m.log);
        },
        onLog
      });
    }

    function drawTimingWaveform() {
      const { ctx, W, H, isDark } = ZCOER.canvas.setup(waveCanvas, 700, 150);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);

      const { g } = activeGateObj();
      const channels = benchMode === 'combinational'
        ? [
            { name: 'A', key: 'a', color: '#3b82f6' },
            { name: 'B', key: 'b', color: '#38bdf8' },
            { name: 'Mid', key: 'c', color: '#f59e0b' },
            { name: 'Y', key: 'y', color: '#10b981' }
          ]
        : [
            { name: g.isMux ? 'S1' : 'A', key: 'a', color: '#3b82f6' },
            ...(g.inputs >= 2 ? [{ name: g.isMux ? 'S0' : 'B', key: 'b', color: '#38bdf8' }] : []),
            ...(g.inputs === 3 ? [{ name: 'Cin', key: 'c', color: '#f59e0b' }] : []),
            { name: g.outLabels[0].split(' ')[0], key: 'y', color: '#10b981' }
          ];

      const rowH = Math.floor((H - 18) / channels.length);
      const padL = 54, n = Math.max(1, history.length);
      const stepW = (W - padL - 20) / Math.max(8, n);

      channels.forEach((ch, idx) => {
        const baseY = 14 + idx * rowH;
        const hiY = baseY + 6;
        const loY = baseY + rowH - 8;
        ctx.fillStyle = pal.muted;
        ctx.font = '700 11px JetBrains Mono, monospace';
        ctx.fillText(ch.name, 10, baseY + rowH * 0.56);

        ctx.strokeStyle = pal.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padL, loY);
        ctx.lineTo(W - 14, loY);
        ctx.stroke();

        ctx.strokeStyle = ch.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        history.forEach((snap, sIdx) => {
          const x = padL + sIdx * stepW;
          const y = snap[ch.key] ? hiY : loY;
          if (sIdx === 0) ctx.moveTo(x, y);
          else {
            const prevY = history[sIdx - 1][ch.key] ? hiY : loY;
            if (prevY !== y) ctx.lineTo(x, prevY);
            ctx.lineTo(x, y);
          }
          ctx.lineTo(x + stepW, y);
        });
        ctx.stroke();
      });
    }

    function verifyIcWiring() {
      const chip = IC_CHIPS[icId];
      const set = new Set(icWires.map((w) => edgeKey(w.a, w.b)));
      if (set.has(edgeKey('VCC', 'GND')) || set.has(edgeKey('VCC', 'P7')) || set.has(edgeKey('GND', 'P14'))) {
        return { ok: false, msg: 'Power short detected between +5V VCC and GND! Remove faulty wire.' };
      }
      if (!set.has(edgeKey('VCC', 'P14')) || !set.has(edgeKey('GND', 'P7'))) {
        return { ok: false, msg: `IC Power missing: Connect +5V VCC rail -> Pin 14 and GND rail -> Pin 7 on ${chip.code}.` };
      }
      const inOk = chip.inPins.every((pin, idx) => set.has(edgeKey(idx === 0 ? 'SWA' : 'SWB', pin)));
      const swOrderFlipped = chip.inPins.length === 2 && set.has(edgeKey('SWA', chip.inPins[1])) && set.has(edgeKey('SWB', chip.inPins[0]));
      if (!inOk && !swOrderFlipped) {
        return { ok: false, msg: `Connect input switches (${chip.inPins.map((p, i) => `SW${i ? 'B' : 'A'}->${p}`).join(', ')}) to Gate 1.` };
      }
      if (!set.has(edgeKey(chip.outPin, 'LED'))) {
        return { ok: false, msg: `Connect Gate Output ${chip.outPin} to Output LED indicator (LED).` };
      }
      return { ok: true, msg: `Right Connections on ${chip.code} (${chip.title})! Toggle Input Switches A/B to test live IC LED output.` };
    }

    function nextIcStepHint() {
      const chip = IC_CHIPS[icId];
      const set = new Set(icWires.map((w) => edgeKey(w.a, w.b)));
      for (let i = 0; i < chip.reqWires.length; i++) {
        const [a, b] = chip.reqWires[i];
        if (!set.has(edgeKey(a, b))) return `Next Step: Click ${a} then ${b} to connect.`;
      }
      return 'All required wires connected! Click Check Connection.';
    }

    function renderBreadboard() {
      const chip = IC_CHIPS[icId];
      const g = GATES[chip.gate];
      const outs = g.fn(inA, inB, 0);
      const y = icVerified ? outs[0] : 0;

      container.querySelector('#icTitle').textContent = `${chip.code} (${chip.title}) — 14-Pin Breadboard Trainer`;
      container.querySelector('#icPinGuide').textContent = chip.desc;
      const stEl = container.querySelector('#icStatusBanner');
      const reqSet = new Set(icWires.map((w) => edgeKey(w.a, w.b)));
      const nextIcPair = !icVerified ? chip.reqWires.find(([u, v]) => !reqSet.has(edgeKey(u, v))) : null;
      const stepChipsHtml = chip.reqWires.map(([u, v], idx) => {
        const done = reqSet.has(edgeKey(u, v));
        const isCurr = !icVerified && !done && nextIcPair && nextIcPair[0] === u && nextIcPair[1] === v;
        const stStyle = done
          ? 'background:color-mix(in srgb, #10b981 14%, transparent); border-color:#10b981; color:#047857;'
          : (isCurr ? 'background:color-mix(in srgb, #2563eb 12%, transparent); border-color:#2563eb; color:var(--primary); font-weight:700;' : 'background:var(--surface-solid); border-color:var(--border); color:var(--muted);');
        return `<span style="font-size:11px; padding:2px 8px; border-radius:99px; border:1px solid; ${stStyle}">${idx + 1}. Connect ${u} &harr; ${v}${done ? ' ✓' : ''}</span>`;
      }).join('');
      const baseText = (!icVerified && icStatusKind === 'info' && !selectedPin) ? `${icStatus} ${nextIcStepHint()}` : icStatus;
      stEl.innerHTML = `<div>${baseText}</div><div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:6px;">${stepChipsHtml}</div>`;
      stEl.style.borderColor = icStatusKind === 'ok' ? 'var(--success)' : (icStatusKind === 'err' ? 'var(--danger)' : 'var(--border)');
      stEl.style.color = icStatusKind === 'ok' ? 'var(--success)' : (icStatusKind === 'err' ? 'var(--danger)' : 'var(--ink)');
      const badge = container.querySelector('#icBadge');
      badge.textContent = icVerified ? 'IC Powered & Valid' : `${icWires.length} Wire(s)`;
      badge.className = icVerified ? 'badge badge-success' : 'badge badge-warn';

      const pins = [
        { id: 'VCC', label: '+5V VCC', x: 90, y: 40, lx: 90, ly: 24, col: '#dc2626' },
        { id: 'SWA', label: `SW A (${inA})`, x: 76, y: 112, lx: 46, ly: 116, col: inA ? '#10b981' : 'var(--primary)' },
        ...(chip.inPins.length >= 2 ? [{ id: 'SWB', label: `SW B (${inB})`, x: 76, y: 162, lx: 46, ly: 166, col: inB ? '#10b981' : 'var(--primary)' }] : []),
        { id: 'GND', label: '0V GND', x: 90, y: 224, lx: 90, ly: 245, col: '#334155' },
        { id: 'LED', label: `OUT LED (${icVerified ? y : '-'})`, x: 590, y: 136, lx: 626, ly: 140, col: icVerified && y ? '#10b981' : 'var(--muted)' }
      ];
      // Bottom IC pins P1..P7
      for (let i = 1; i <= 7; i++) {
        const pid = `P${i}`;
        pins.push({ id: pid, label: `${i}`, fnLabel: (chip.pinFns && chip.pinFns[pid]) || '', fnY: 189, x: 205 + (i - 1) * 44, y: 170, lx: 205 + (i - 1) * 44, ly: 158, inside: true });
      }
      // Top IC pins P14..P8 (left to right on standard DIP top row)
      for (let i = 0; i < 7; i++) {
        const num = 14 - i;
        const pid = `P${num}`;
        pins.push({ id: pid, label: `${num}`, fnLabel: (chip.pinFns && chip.pinFns[pid]) || '', fnY: 85, x: 205 + i * 44, y: 98, lx: 205 + i * 44, ly: 113, inside: true });
      }

      const pinMap = {};
      pins.forEach((p) => { pinMap[p.id] = p; });

      const wireSvg = icWires.map((w, idx) => {
        const a = pinMap[w.a], b = pinMap[w.b];
        if (!a || !b) return '';
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2 + (idx % 2 === 0 ? -24 : 24);
        return `<path d="M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}" fill="none" stroke="${w.color}" stroke-width="3" stroke-linecap="round" opacity="0.92" data-ic-wire="${idx}" style="cursor:pointer;" />`;
      }).join('');

      const pinSvg = pins.map((p) => {
        const isSel = selectedPin === p.id;
        const isNext = !isSel && nextIcPair && (nextIcPair[0] === p.id || nextIcPair[1] === p.id);
        const halo = isNext ? `<circle cx="${p.x}" cy="${p.y}" r="11" fill="none" stroke="#2563eb" stroke-width="1.8" stroke-dasharray="3,2" />` : '';
        return `
          <g data-ic-pin="${p.id}" style="cursor:pointer;">
            ${halo}
            <circle cx="${p.x}" cy="${p.y}" r="${isSel ? 9 : 6.5}" fill="${isSel ? '#f59e0b' : (p.col || 'var(--surface-solid)')}" stroke="${isSel ? '#b45309' : 'var(--primary)'}" stroke-width="2" />
            <text x="${p.lx}" y="${p.ly}" text-anchor="middle" fill="${p.inside ? '#e2e8f0' : 'var(--ink)'}" font-size="9.5" font-weight="700" style="pointer-events:none;">${p.label}</text>
            ${p.fnLabel ? `<text x="${p.x}" y="${p.fnY}" text-anchor="middle" fill="var(--primary)" font-size="9" font-weight="800" style="pointer-events:none;">${p.fnLabel}</text>` : ''}
          </g>
        `;
      }).join('');

      const boardHost = container.querySelector('#icBoardSvg');
      boardHost.innerHTML = `
        <svg viewBox="0 0 676 264" width="100%" style="max-height:276px; display:block; background:var(--bg); border:1px solid var(--border); border-radius:8px;">
          <!-- Power & Ground Bus Rails -->
          <rect x="46" y="34" width="590" height="12" rx="4" fill="color-mix(in srgb, #dc2626 14%, transparent)" stroke="#dc2626" stroke-width="1.2" />
          <rect x="46" y="218" width="590" height="12" rx="4" fill="color-mix(in srgb, #475569 18%, transparent)" stroke="var(--border-strong)" stroke-width="1.2" />
          <!-- Input Switch Panel & LED Indicator -->
          <rect x="18" y="88" width="84" height="100" rx="8" fill="var(--surface-solid)" stroke="var(--border-strong)" stroke-width="1.8" />
          <circle cx="590" cy="108" r="16" fill="${icVerified && y ? '#10b981' : 'var(--bg-subtle)'}" stroke="${icVerified && y ? '#047857' : 'var(--border-strong)'}" stroke-width="2.5" />
          <text x="590" y="112" text-anchor="middle" fill="${icVerified && y ? '#ffffff' : 'var(--muted)'}" font-size="11" font-weight="800">${icVerified ? y : '?'}</text>
          <!-- Central 14-Pin DIP IC Package -->
          <rect x="182" y="98" width="308" height="72" rx="6" fill="#1e293b" stroke="#0f172a" stroke-width="2" />
          <path d="M 182 122 A 12 12 0 0 1 182 146" fill="#0f172a" stroke="#475569" stroke-width="1.5" />
          <text x="336" y="138" text-anchor="middle" fill="#f8fafc" font-size="12.5" font-weight="800" letter-spacing="1">${chip.code} (${chip.gate})</text>
          ${wireSvg}
          ${pinSvg}
        </svg>
      `;

      boardHost.querySelectorAll('[data-ic-pin]').forEach((el) => {
        el.addEventListener('click', () => {
          const id = el.getAttribute('data-ic-pin');
          if (!selectedPin) {
            selectedPin = id;
            icStatus = `Selected ${id}. Click target pin/rail to connect jumper wire.`;
            icStatusKind = 'info';
            renderBreadboard();
            return;
          }
          if (selectedPin === id) { selectedPin = null; renderBreadboard(); return; }
          const k = edgeKey(selectedPin, id);
          const idx = icWires.findIndex((w) => edgeKey(w.a, w.b) === k);
          if (idx >= 0) {
            icWires.splice(idx, 1);
            icStatus = `Disconnected ${selectedPin} <-> ${id}.`;
          } else {
            icWires.push({ a: selectedPin, b: id, color: WIRE_COLORS[icWires.length % WIRE_COLORS.length] });
            icStatus = `Connected ${selectedPin} <-> ${id}. Press Check Connection when finished.`;
          }
          selectedPin = null;
          icVerified = false;
          icStatusKind = 'info';
          render();
        });
      });

      boardHost.querySelectorAll('[data-ic-wire]').forEach((el) => {
        el.addEventListener('click', () => {
          const i = Number(el.getAttribute('data-ic-wire'));
          if (!Number.isNaN(i) && icWires[i]) {
            icWires.splice(i, 1);
            icVerified = false;
            render();
          }
        });
      });
    }

    function render() {
      const isTrainer = benchMode === 'ic-trainer';
      const isComb = benchMode === 'combinational';
      container.querySelectorAll('[data-dlg-mode]').forEach((b) => {
        b.className = `btn btn-sm ${b.getAttribute('data-dlg-mode') === benchMode ? 'btn-primary' : 'btn-secondary'}`;
      });
      container.querySelector('#gateSelectWrap').style.display = benchMode === 'symbol' ? 'flex' : 'none';
      container.querySelector('#icSelectWrap').style.display = isTrainer ? 'flex' : 'none';
      container.querySelector('#combSelectWrap').style.display = isComb ? 'flex' : 'none';
      container.querySelector('#icControlsBox').style.display = isTrainer ? 'block' : 'none';
      container.querySelector('#icBreadboardCard').style.display = isTrainer ? 'block' : 'none';

      let y = 0, carry = 0, midVal = 0, activeInputs = 2;
      let exprText = '', titleText = '', outLbl = 'Output Y';

      if (isTrainer) {
        const chip = IC_CHIPS[icId];
        gateKey = chip.gate;
        const g = GATES[chip.gate];
        activeInputs = g.inputs;
        const outs = evalGate(g, inA, inB, 0);
        y = icVerified ? outs[0] : 0;
        exprText = `${g.expr} (${chip.code})`;
        renderBreadboard();
        container.querySelector('#gateTitle').textContent = `${chip.code} Internal Gate Schematic`;
      } else if (isComb) {
        activeInputs = 2;
        midVal = GATES[combG1].fn(inA, inB, 0)[0];
        y = GATES[combG2].fn(midVal, inB, 0)[0];
        exprText = `Stage1(${combG1}) -> Stage2(${combG2}) | Mid=${midVal}, Y=${y}`;
        titleText = `2-Stage Combinational Network (${combG1} -> ${combG2})`;
        container.querySelector('#gateTitle').textContent = titleText;
      } else {
        const g = GATES[gateKey];
        activeInputs = g.inputs;
        const outs = evalGate(g, inA, inB, inC);
        y = outs[0]; carry = outs[1] || 0;
        exprText = g.isMux ? `Y = S1'S0'D0 + S1'S0D1 + S1S0'D2 + S1S0D3 (D=[${muxData.join(',')}])` : g.expr;
        outLbl = g.outLabels[0];
        container.querySelector('#gateTitle').textContent = g.label;
      }

      const gObj = GATES[isTrainer ? IC_CHIPS[icId].gate : gateKey];
      const isMuxMode = !isTrainer && !isComb && gObj.isMux;
      container.querySelector('#muxDataGroup').style.display = isMuxMode ? 'flex' : 'none';
      if (isMuxMode) {
        [0, 1, 2, 3].forEach((idx) => {
          const btn = container.querySelector(`#toggleD${idx}`);
          if (btn) {
            btn.textContent = `D${idx} = ${muxData[idx]}`;
            btn.className = `logic-toggle ${muxData[idx] ? 'is-high' : ''}`;
          }
        });
      }

      toggleA.textContent = `${gObj.isMux && !isComb ? 'S1' : 'A'} = ${inA}`;
      toggleA.className = `logic-toggle ${inA ? 'is-high' : ''}`;
      toggleB.textContent = `${gObj.isMux && !isComb ? 'S0' : 'B'} = ${inB}`;
      toggleB.className = `logic-toggle ${inB ? 'is-high' : ''}`;
      toggleB.style.display = activeInputs >= 2 ? 'inline-flex' : 'none';
      toggleC.textContent = `Cin = ${inC}`;
      toggleC.className = `logic-toggle ${inC ? 'is-high' : ''}`;
      toggleC.style.display = !isTrainer && !isComb && gObj.inputs === 3 ? 'inline-flex' : 'none';

      const vecHint = container.querySelector('#vecFormatHint');
      const vecEl = container.querySelector('#vecInput');
      if (vecHint && vecEl && document.activeElement !== vecEl) {
        vecHint.textContent = activeInputs === 1 ? 'A (0/1)' : (activeInputs === 3 ? 'A,B,Cin' : (isMuxMode ? 'S1,S0' : 'A,B'));
        vecEl.value = activeInputs === 1 ? `${inA}` : (activeInputs === 3 ? `${inA}${inB}${inC}` : `${inA}${inB}`);
      }

      container.querySelector('#gateExpr').textContent = exprText;
      container.querySelector('#telALabel').textContent = gObj.isMux && !isComb ? 'Select S1' : 'Input A';
      container.querySelector('#telBLabel').textContent = gObj.isMux && !isComb ? 'Select S0' : 'Input B';
      container.querySelector('#telA').textContent = inA ? '1 (+5.0V)' : '0 (0.0V)';
      container.querySelector('#telB').textContent = activeInputs < 2 ? 'N/A' : (inB ? '1 (+5.0V)' : '0 (0.0V)');
      container.querySelector('#telCWrap').style.display = (isComb || gObj.inputs === 3) ? 'block' : 'none';
      container.querySelector('#telC').textContent = isComb ? `Mid=${midVal}` : (inC ? '1 (+5.0V)' : '0 (0.0V)');
      container.querySelector('#telOut1Label').textContent = isTrainer ? `IC Output (${icVerified ? 'Live' : 'Locked'})` : outLbl;
      container.querySelector('#telOut1').textContent = isTrainer && !icVerified ? 'Locked' : (y ? '1 (HIGH)' : '0 (LOW)');
      if (!isTrainer && !isComb && gObj.outLabels.length > 1) {
        container.querySelector('#telOut2Label').textContent = gObj.outLabels[1];
        container.querySelector('#telOut2').textContent = carry ? '1 (+5.0V)' : '0 (0.0V)';
      } else {
        container.querySelector('#telOut2Label').textContent = 'Logic Probe DMM';
        container.querySelector('#telOut2').textContent = isTrainer && !icVerified ? 'Check IC' : (y ? '5.00 V DC' : '0.00 V DC');
      }

      // Draw ANSI/IEEE Circuit Schematic SVG with flush connected wires, clickable inputs & explicit output labels
      const symHost = container.querySelector('#gateSvg');
      if (isComb) {
        const outStartX = combG2 === 'NOT' ? 290 : (['NAND', 'NOR', 'XNOR'].includes(combG2) ? 298 : 291);
        const s2TopInX = ['OR', 'NOR', 'XOR', 'XNOR'].includes(combG2) ? 228 : 220;
        const s1OutX = ['NAND', 'NOR', 'XNOR'].includes(combG1) ? 174 : 168;
        const s1InX = ['OR', 'NOR', 'XOR', 'XNOR'].includes(combG1) ? 105 : 98;
        symHost.innerHTML = `
          <svg viewBox="0 0 380 156" width="100%" height="156">
            <g data-svg-tog="A" style="cursor:pointer;">
              <line x1="20" y1="44" x2="${s1InX}" y2="44" stroke="${wire(inA)}" stroke-width="3.5" stroke-linecap="round"/>
              <text x="6" y="48" fill="var(--ink)" font-size="11" font-weight="800">A=${inA}</text>
            </g>
            <g data-svg-tog="B" style="cursor:pointer;">
              <line x1="20" y1="74" x2="${s1InX}" y2="74" stroke="${wire(inB)}" stroke-width="3.5" stroke-linecap="round"/>
              <text x="6" y="78" fill="var(--ink)" font-size="11" font-weight="800">B=${inB}</text>
            </g>
            <g transform="translate(88, 30)">${gateSymbolSvg(combG1, 'var(--primary)')}</g>
            <text x="122" y="102" text-anchor="middle" fill="var(--muted)" font-size="9.5" font-weight="700">${combG1}</text>
            <line x1="${s1OutX}" y1="58" x2="${combG2 === 'NOT' ? 224 : s2TopInX}" y2="${combG2 === 'NOT' ? 68 : 58}" stroke="${wire(midVal)}" stroke-width="3.5"/>
            <text x="192" y="48" text-anchor="middle" fill="var(--warning)" font-size="10" font-weight="800">Mid=${midVal}</text>
            ${combG2 !== 'NOT' ? `<line x1="44" y1="74" x2="44" y2="112" stroke="${wire(inB)}" stroke-width="2.6"/><line x1="44" y1="112" x2="210" y2="112" stroke="${wire(inB)}" stroke-width="2.6"/><line x1="210" y1="112" x2="210" y2="82" stroke="${wire(inB)}" stroke-width="2.6"/><line x1="210" y1="82" x2="${s2TopInX}" y2="82" stroke="${wire(inB)}" stroke-width="2.6"/>` : ''}
            <g transform="translate(212, 40)">${gateSymbolSvg(combG2, 'var(--accent)')}</g>
            <text x="246" y="114" text-anchor="middle" fill="var(--muted)" font-size="9.5" font-weight="700">${combG2}</text>
            <line x1="${outStartX}" y1="68" x2="328" y2="68" stroke="${wire(y)}" stroke-width="3.5"/>
            <circle cx="344" cy="68" r="14" fill="${y ? '#10b981' : 'var(--bg-subtle)'}" stroke="${wire(y)}" stroke-width="2.5"/>
            <text x="344" y="72" text-anchor="middle" fill="${y ? '#ffffff' : 'var(--muted)'}" font-size="12" font-weight="800">${y}</text>
            <text x="344" y="96" text-anchor="middle" fill="var(--ink)" font-size="10" font-weight="800">Y=${y}</text>
          </svg>
        `;
      } else {
        const activeKey = isTrainer ? IC_CHIPS[icId].gate : gateKey;
        const gShow = GATES[activeKey];
        const showBoxFallback = activeKey === 'HALF_ADDER' || activeKey === 'FULL_ADDER';
        const isMux = activeKey === 'MUX_4TO1';
        const muxSel = (inA << 1) | inB;
        if (isMux) {
          symHost.innerHTML = `
            <svg viewBox="0 0 360 156" width="100%" height="156">
              ${muxData.map((dv, idx) => {
                const yy = 46 + idx * 17;
                const activeLine = idx === muxSel;
                const col = activeLine ? (dv ? '#10b981' : '#2563eb') : 'var(--border-strong)';
                return `
                  <g data-svg-muxd="${idx}" style="cursor:pointer;" title="Click to toggle D${idx}">
                    <rect x="6" y="${yy - 10}" width="54" height="15" rx="3" fill="transparent"/>
                    <line x1="56" y1="${yy}" x2="142" y2="${yy}" stroke="${col}" stroke-width="${activeLine ? 3.5 : 2}" stroke-linecap="round"/>
                    <text x="10" y="${yy + 4}" fill="${activeLine ? 'var(--primary)' : 'var(--ink)'}" font-size="10.5" font-weight="800">D${idx}=${dv}</text>
                  </g>
                `;
              }).join('')}
              <g transform="translate(130, 38) scale(1.22)">${gateSymbolSvg('MUX_4TO1', 'var(--primary)')}</g>
              <g data-svg-tog="A" style="cursor:pointer;">
                <line x1="162" y1="132" x2="162" y2="99" stroke="${wire(inA)}" stroke-width="2.8"/>
                <text x="148" y="146" fill="var(--ink)" font-size="10.5" font-weight="800">S1=${inA}</text>
              </g>
              <g data-svg-tog="B" style="cursor:pointer;">
                <line x1="186" y1="132" x2="186" y2="94" stroke="${wire(inB)}" stroke-width="2.8"/>
                <text x="184" y="146" fill="var(--ink)" font-size="10.5" font-weight="800">S0=${inB}</text>
              </g>
              <line x1="208" y1="72" x2="294" y2="72" stroke="${wire(y)}" stroke-width="3.8" stroke-linecap="round"/>
              <circle cx="312" cy="72" r="14" fill="${y ? '#10b981' : 'var(--bg-subtle)'}" stroke="${wire(y)}" stroke-width="2.5"/>
              <text x="312" y="76" text-anchor="middle" fill="${y ? '#ffffff' : 'var(--muted)'}" font-size="12" font-weight="800">${y}</text>
              <text x="312" y="100" text-anchor="middle" fill="var(--ink)" font-size="10.5" font-weight="800">Y = ${y}</text>
            </svg>
          `;
        } else if (showBoxFallback) {
          symHost.innerHTML = `
            <svg viewBox="0 0 360 156" width="100%" height="156">
              <g data-svg-tog="A" style="cursor:pointer;">
                <line x1="48" y1="52" x2="128" y2="52" stroke="${wire(inA)}" stroke-width="3.8" stroke-linecap="round"/>
                <text x="10" y="56" fill="var(--ink)" font-size="11.5" font-weight="800">A=${inA}</text>
              </g>
              <g data-svg-tog="B" style="cursor:pointer;">
                <line x1="48" y1="79" x2="128" y2="79" stroke="${wire(inB)}" stroke-width="3.8" stroke-linecap="round"/>
                <text x="10" y="83" fill="var(--ink)" font-size="11.5" font-weight="800">B=${inB}</text>
              </g>
              ${gShow.inputs === 3 ? `
                <g data-svg-tog="C" style="cursor:pointer;">
                  <line x1="48" y1="106" x2="128" y2="106" stroke="${wire(inC)}" stroke-width="3.8" stroke-linecap="round"/>
                  <text x="6" y="110" fill="var(--ink)" font-size="11" font-weight="800">Cin=${inC}</text>
                </g>` : ''}
              <rect x="128" y="34" width="100" height="90" rx="10" fill="var(--surface-solid)" stroke="var(--primary)" stroke-width="2.5"/>
              <text x="178" y="75" text-anchor="middle" fill="var(--primary)" font-size="12" font-weight="800">${gShow.short}</text>
              <text x="178" y="93" text-anchor="middle" fill="var(--muted)" font-size="10">Combinational</text>
              <line x1="228" y1="60" x2="292" y2="60" stroke="${wire(y)}" stroke-width="3.8" stroke-linecap="round"/>
              <circle cx="308" cy="60" r="13" fill="${y ? '#10b981' : 'var(--bg-subtle)'}" stroke="${wire(y)}" stroke-width="2.5"/>
              <text x="308" y="64" text-anchor="middle" fill="${y ? '#ffffff' : 'var(--muted)'}" font-size="12" font-weight="800">${y}</text>
              <text x="328" y="64" fill="var(--ink)" font-size="10.5" font-weight="800">S</text>
              <line x1="228" y1="98" x2="292" y2="98" stroke="${wire(carry)}" stroke-width="3.8" stroke-linecap="round"/>
              <circle cx="308" cy="98" r="13" fill="${carry ? '#10b981' : 'var(--bg-subtle)'}" stroke="${wire(carry)}" stroke-width="2.5"/>
              <text x="308" y="102" text-anchor="middle" fill="${carry ? '#ffffff' : 'var(--muted)'}" font-size="12" font-weight="800">${carry}</text>
              <text x="328" y="102" fill="var(--ink)" font-size="10.5" font-weight="800">${activeKey === 'HALF_ADDER' ? 'C' : 'Cout'}</text>
            </svg>
          `;
        } else {
          const isCurvedIn = ['OR', 'NOR', 'XOR', 'XNOR'].includes(activeKey);
          const isHasBubble = ['NAND', 'NOR', 'XNOR', 'NOT'].includes(activeKey);
          const inX2 = activeKey === 'NOT' ? 142 : (isCurvedIn ? (activeKey.startsWith('X') ? 136 : 148) : 140);
          const outX1 = activeKey === 'NOT' ? 214 : (isHasBubble ? 222 : 208);
          symHost.innerHTML = `
            <svg viewBox="0 0 360 156" width="100%" height="156">
              ${activeKey === 'NOT'
                ? `<g data-svg-tog="A" style="cursor:pointer;"><line x1="48" y1="76" x2="${inX2}" y2="76" stroke="${wire(inA)}" stroke-width="3.8" stroke-linecap="round"/><text x="10" y="80" fill="var(--ink)" font-size="11.5" font-weight="800">A=${inA}</text></g>`
                : `
                  <g data-svg-tog="A" style="cursor:pointer;">
                    <line x1="48" y1="60" x2="${inX2}" y2="60" stroke="${wire(inA)}" stroke-width="3.8" stroke-linecap="round"/>
                    <text x="10" y="64" fill="var(--ink)" font-size="11.5" font-weight="800">A=${inA}</text>
                  </g>
                  <g data-svg-tog="B" style="cursor:pointer;">
                    <line x1="48" y1="92" x2="${inX2}" y2="92" stroke="${wire(inB)}" stroke-width="3.8" stroke-linecap="round"/>
                    <text x="10" y="96" fill="var(--ink)" font-size="11.5" font-weight="800">B=${inB}</text>
                  </g>
                `}
              <g transform="translate(130, 42) scale(1.22)">${gateSymbolSvg(activeKey, 'var(--primary)')}</g>
              <text x="176" y="138" text-anchor="middle" fill="var(--muted)" font-size="10.5" font-weight="700">${gShow.short} Schematic</text>
              <line x1="${outX1}" y1="76" x2="294" y2="76" stroke="${wire(y)}" stroke-width="3.8" stroke-linecap="round"/>
              <circle cx="312" cy="76" r="14" fill="${y ? '#10b981' : 'var(--bg-subtle)'}" stroke="${wire(y)}" stroke-width="2.5"/>
              <text x="312" y="80" text-anchor="middle" fill="${y ? '#ffffff' : 'var(--muted)'}" font-size="12" font-weight="800">${y}</text>
              <text x="312" y="104" text-anchor="middle" fill="var(--ink)" font-size="10.5" font-weight="800">${isTrainer && !icVerified ? 'Locked' : `Y = ${y}`}</text>
            </svg>
          `;
        }
      }

      symHost.querySelectorAll('[data-svg-tog]').forEach((el) => {
        el.addEventListener('click', () => {
          const which = el.getAttribute('data-svg-tog');
          if (which === 'A') inA = inA ? 0 : 1;
          else if (which === 'B') inB = inB ? 0 : 1;
          else if (which === 'C') inC = inC ? 0 : 1;
          pushWave();
          render();
        });
      });
      symHost.querySelectorAll('[data-svg-muxd]').forEach((el) => {
        el.addEventListener('click', () => {
          const idx = Number(el.getAttribute('data-svg-muxd'));
          muxData[idx] = muxData[idx] ? 0 : 1;
          pushWave();
          render();
        });
      });

      // Live Clickable Truth Table
      const combos = activeInputs === 1 ? [[0], [1]] : (activeInputs === 2 ? [[0, 0], [0, 1], [1, 0], [1, 1]] : [[0,0,0],[0,0,1],[0,1,0],[0,1,1],[1,0,0],[1,0,1],[1,1,0],[1,1,1]]);
      container.querySelector('#gateTruthTable').innerHTML = `
        <div class="table-wrap">
          <table class="data-table mono tnum">
            <thead><tr>
              <th>${gObj.isMux && !isComb ? 'S1' : 'A'}</th>
              ${activeInputs >= 2 ? `<th>${gObj.isMux && !isComb ? 'S0' : 'B'}</th>` : ''}
              ${!isTrainer && !isComb && gObj.inputs === 3 ? '<th>Cin</th>' : ''}
              ${isComb ? `<th>${combG1} Mid</th>` : ''}
              <th>Output Y</th>
              ${!isTrainer && !isComb && gObj.outLabels.length > 1 ? `<th>${gObj.outLabels[1]}</th>` : ''}
            </tr></thead>
            <tbody>
              ${combos.map((vec) => {
                const a = vec[0], b = vec[1] || 0, c = vec[2] || 0;
                const match = a === inA && (activeInputs < 2 || b === inB) && (activeInputs !== 3 || c === inC);
                const vecAttr = `${a},${b},${c}`;
                if (isComb) {
                  const m1 = GATES[combG1].fn(a, b, 0)[0];
                  const yy = GATES[combG2].fn(m1, b, 0)[0];
                  return `<tr data-tt-vec="${vecAttr}" class="${match ? 'tt-row-active' : ''}" title="Click to apply A=${a}, B=${b}"><td>${a}</td><td>${b}</td><td>${m1}</td><td>${yy}</td></tr>`;
                }
                const res = evalGate(gObj, a, b, c);
                return `<tr data-tt-vec="${vecAttr}" class="${match ? 'tt-row-active' : ''}" title="Click to apply input vector">
                  <td>${a}</td>
                  ${activeInputs >= 2 ? `<td>${b}</td>` : ''}
                  ${!isTrainer && gObj.inputs === 3 ? `<td>${c}</td>` : ''}
                  <td>${res[0]}</td>
                  ${!isTrainer && gObj.outLabels.length > 1 ? `<td>${res[1]}</td>` : ''}
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;

      container.querySelectorAll('#gateTruthTable tbody tr[data-tt-vec]').forEach((tr) => {
        tr.addEventListener('click', () => {
          const [va, vb, vc] = tr.getAttribute('data-tt-vec').split(',').map(Number);
          inA = va ? 1 : 0; inB = vb ? 1 : 0; inC = vc ? 1 : 0;
          pushWave();
          render();
        });
      });

      drawTimingWaveform();
      if (symTrainer) symTrainer.updateArt();
      if (icReadingTbl) icReadingTbl.refresh();
    }

    container.querySelectorAll('[data-dlg-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        benchMode = btn.getAttribute('data-dlg-mode');
        inA = 0; inB = 0; inC = 0;
        history.length = 0;
        pushWave();
        setupDigitalTrainer();
        render();
      });
    });

    container.querySelector('#gateSelect').addEventListener('change', (e) => {
      gateKey = e.target.value; inA = 0; inB = 0; inC = 0; history.length = 0; pushWave(); render();
    });
    container.querySelector('#icChipSelect').addEventListener('change', (e) => {
      icId = e.target.value; gateKey = IC_CHIPS[icId].gate; icWires = []; selectedPin = null; icVerified = false;
      icStatus = 'Connect +5V (Pin 14), GND (Pin 7), Input Switches, and Output LED, then click Check Connection.';
      icStatusKind = 'info'; history.length = 0; pushWave(); setupDigitalTrainer(); render();
    });
    container.querySelector('#combG1').addEventListener('change', (e) => { combG1 = e.target.value; history.length = 0; pushWave(); render(); });
    container.querySelector('#combG2').addEventListener('change', (e) => { combG2 = e.target.value; history.length = 0; pushWave(); render(); });

    container.querySelector('#icCheckBtn').addEventListener('click', () => {
      const res = verifyIcWiring();
      icVerified = res.ok;
      icStatus = res.msg;
      icStatusKind = res.ok ? 'ok' : 'err';
      render();
    });
    container.querySelector('#icAutoBtn').addEventListener('click', () => {
      const chip = IC_CHIPS[icId];
      icWires = chip.reqWires.map(([a, b], idx) => ({ a, b, color: WIRE_COLORS[idx % WIRE_COLORS.length] }));
      selectedPin = null;
      const res = verifyIcWiring();
      icVerified = res.ok;
      icStatus = res.msg;
      icStatusKind = 'ok';
      render();
    });
    container.querySelector('#icClearBtn').addEventListener('click', () => {
      icWires = []; selectedPin = null; icVerified = false;
      icStatus = 'Breadboard wires reset. Connect Pin 14 (+5V), Pin 7 (GND), inputs, and LED output.';
      icStatusKind = 'info';
      render();
    });

    toggleA.addEventListener('click', () => { inA = inA ? 0 : 1; pushWave(); render(); });
    toggleB.addEventListener('click', () => { inB = inB ? 0 : 1; pushWave(); render(); });
    toggleC.addEventListener('click', () => { inC = inC ? 0 : 1; pushWave(); render(); });

    [0, 1, 2, 3].forEach((idx) => {
      const btn = container.querySelector(`#toggleD${idx}`);
      if (btn) btn.addEventListener('click', () => { muxData[idx] = muxData[idx] ? 0 : 1; pushWave(); render(); });
    });

    const applyVectorInput = () => {
      const raw = (container.querySelector('#vecInput')?.value || '').replace(/[^01]/g, '');
      if (!raw) return;
      inA = raw[0] === '1' ? 1 : 0;
      if (raw.length >= 2) inB = raw[1] === '1' ? 1 : 0;
      if (raw.length >= 3) inC = raw[2] === '1' ? 1 : 0;
      pushWave();
      render();
    };
    container.querySelector('#vecApplyBtn')?.addEventListener('click', applyVectorInput);
    container.querySelector('#vecInput')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); applyVectorInput(); }
    });

    container.querySelector('#gateLogAll').addEventListener('click', () => {
      const activeKey = benchMode === 'ic-trainer' ? IC_CHIPS[icId].gate : gateKey;
      const g = GATES[activeKey];
      const combos = g.inputs === 1 ? [[0], [1]] : (g.inputs === 2 ? [[0, 0], [0, 1], [1, 0], [1, 1]] : [[0,0,0],[0,0,1],[0,1,0],[0,1,1],[1,0,0],[1,0,1],[1,1,0],[1,1,1]]);
      combos.forEach((v) => {
        const res = evalGate(g, v[0], v[1] || 0, v[2] || 0);
        if (onLog) onLog({ Gate: benchMode === 'ic-trainer' ? IC_CHIPS[icId].code : activeKey, Inputs: v.join(','), Output: res.join(', C=') });
      });
    });

    pushWave();
    setupDigitalTrainer();
    render();
    return ZCOER.canvas.bindLifecycle(drawTimingWaveform);
  };
})(window);
