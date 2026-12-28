/**
 * Simulation 3: Ohm's Law Interactive Circuit Wiring Studio, RC Transients & Series RLC Resonance
 * Includes clickable node-to-node jumper wiring trainers (Single R, Series R1+R2, Parallel R1||R2)
 * matching IIT-KGP Basic Electronics interactive terminal bench, plus RC/RLC oscilloscopes.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  const WIRE_COLORS = ['#2563eb', '#dc2626', '#059669', '#d97706', '#7c3aed', '#0891b2', '#db2777', '#4f46e5'];

  const SUBTOPICS = [
    { id: 'ohms-series-wire', short: 'Series Resistors (Wire)', title: "Ohm's Law for Resistance in Series — Draw Circuit (L1..L12)" },
    { id: 'ohms-wire', short: "Ohm's Law (Wire)", title: "Ohm's Law Basic Circuit — Draw Circuit & Verify V = IR" },
    { id: 'ohms-parallel-wire', short: 'Parallel Resistors (Wire)', title: 'Resistance in Parallel — Draw Circuit (L1..L10)' },
    { id: 'ohms-dc', short: 'DC V-I Sweep', title: "Ohm's Law V-I Characteristic (Linear Load Line)" },
    { id: 'rc-charge', short: 'RC Charging', title: 'RC Step Charging (0 -> 5 tau)' },
    { id: 'rc-discharge', short: 'RC Discharge', title: 'RC Capacitor Discharging (0 -> 5 tau)' },
    { id: 'rlc-series', short: 'Series RLC AC', title: 'Series RLC Resonance Curve I(f) & Impedance Marker' }
  ];

  function edgeKey(a, b) {
    return a < b ? `${a}-${b}` : `${b}-${a}`;
  }

  function hasDirectOrTransitive(edges, internalBridges, start, target) {
    const adj = {};
    const addEdge = (u, v) => {
      if (!adj[u]) adj[u] = [];
      if (!adj[v]) adj[v] = [];
      adj[u].push(v);
      adj[v].push(u);
    };
    edges.forEach(([u, v]) => addEdge(u, v));
    internalBridges.forEach(([u, v]) => addEdge(u, v));
    const seen = new Set([start]);
    const q = [start];
    while (q.length) {
      const cur = q.shift();
      if (cur === target) return true;
      (adj[cur] || []).forEach((nxt) => {
        if (!seen.has(nxt)) { seen.add(nxt); q.push(nxt); }
      });
    }
    return false;
  }

  ZCOER.simulations.ohmsRc = function (container, onLog, initPreset) {
    let mode = (initPreset && initPreset.mode) || 'rlc-series';
    if (!SUBTOPICS.some((s) => s.id === mode)) mode = 'rlc-series';

    let vs = mode.endsWith('-wire') ? 10 : 12;
    let rOhm = 220;
    let r2Ohm = 330;
    let cUf = 10;
    let lMh = 25;
    let freqHz = 318;

    // Interactive circuit wiring state
    let wires = []; // [{ a: 'L1', b: 'L3', color }]
    let selectedPin = null;
    let circuitVerified = false;
    let statusMsg = 'Click two numbered terminals (e.g., L1 then L3) to draw jumper wires, then press Check Connection.';
    let statusKind = 'info';
    let plottedPoints = []; // [{ v, iMa }]

    const isWireMode = () => mode === 'ohms-wire' || mode === 'ohms-series-wire' || mode === 'ohms-parallel-wire';

    const TOPOLOGIES = {
      'ohms-wire': {
        pins: [
          { id: 'L1', label: 'L1 (+)', x: 114, y: 92, lx: 129, ly: 95, anchor: 'start', comp: 'DC+' },
          { id: 'L2', label: 'L2 (-)', x: 114, y: 172, lx: 129, ly: 175, anchor: 'start', comp: 'DC-' },
          { id: 'L3', label: 'L3 (+)', x: 242, y: 88, lx: 242, ly: 105, comp: 'A+' },
          { id: 'L4', label: 'L4 (-)', x: 318, y: 88, lx: 318, ly: 105, comp: 'A-' },
          { id: 'L5', label: 'L5', x: 422, y: 118, lx: 406, ly: 122, anchor: 'end', comp: 'R1-L' },
          { id: 'L6', label: 'L6', x: 538, y: 118, lx: 554, ly: 122, anchor: 'start', comp: 'R1-R' },
          { id: 'L7', label: 'L7 (+)', x: 428, y: 190, lx: 412, ly: 194, anchor: 'end', comp: 'V+' },
          { id: 'L8', label: 'L8 (-)', x: 532, y: 190, lx: 548, ly: 194, anchor: 'start', comp: 'V-' }
        ],
        canonical: [['L1', 'L3'], ['L4', 'L5'], ['L6', 'L2'], ['L5', 'L7'], ['L6', 'L8']],
        guideText: 'Wire DC+(L1) -> Ammeter+(L3), Ammeter-(L4) -> R1(L5), R1(L6) -> DC-(L2), and Voltmeter(L7,L8) across R1(L5,L6).'
      },
      'ohms-series-wire': {
        pins: [
          { id: 'L1', label: 'L1 (+)', x: 104, y: 92, lx: 118, ly: 95, anchor: 'start', comp: 'DC+' },
          { id: 'L2', label: 'L2 (-)', x: 104, y: 176, lx: 118, ly: 179, anchor: 'start', comp: 'DC-' },
          { id: 'L3', label: 'L3 (+)', x: 198, y: 88, lx: 198, ly: 105, comp: 'A+' },
          { id: 'L4', label: 'L4 (-)', x: 272, y: 88, lx: 272, ly: 105, comp: 'A-' },
          { id: 'L5', label: 'L5', x: 344, y: 112, lx: 344, ly: 82, comp: 'R1-L' },
          { id: 'L6', label: 'L6', x: 452, y: 112, lx: 452, ly: 82, comp: 'R1-R' },
          { id: 'L7', label: 'L7', x: 510, y: 112, lx: 510, ly: 82, comp: 'R2-L' },
          { id: 'L8', label: 'L8', x: 618, y: 112, lx: 618, ly: 82, comp: 'R2-R' },
          { id: 'L9', label: 'L9 (+)', x: 348, y: 196, lx: 348, ly: 183, comp: 'V1+' },
          { id: 'L10', label: 'L10 (-)', x: 448, y: 196, lx: 448, ly: 183, comp: 'V1-' },
          { id: 'L11', label: 'L11 (+)', x: 514, y: 196, lx: 514, ly: 183, comp: 'V2+' },
          { id: 'L12', label: 'L12 (-)', x: 614, y: 196, lx: 614, ly: 183, comp: 'V2-' }
        ],
        canonical: [['L1', 'L3'], ['L4', 'L5'], ['L6', 'L7'], ['L8', 'L2'], ['L5', 'L9'], ['L6', 'L10'], ['L7', 'L11'], ['L8', 'L12']],
        guideText: 'Series loop: L1-L3, L4-L5, L6-L7, L8-L2. Voltmeters across each resistor: L5-L9, L6-L10 (V1) and L7-L11, L8-L12 (V2).'
      },
      'ohms-parallel-wire': {
        pins: [
          { id: 'L1', label: 'L1 (+)', x: 104, y: 92, lx: 118, ly: 95, anchor: 'start', comp: 'DC+' },
          { id: 'L2', label: 'L2 (-)', x: 104, y: 178, lx: 118, ly: 181, anchor: 'start', comp: 'DC-' },
          { id: 'L3', label: 'L3 (+)', x: 210, y: 88, lx: 210, ly: 105, comp: 'A+' },
          { id: 'L4', label: 'L4 (-)', x: 286, y: 88, lx: 286, ly: 105, comp: 'A-' },
          { id: 'L5', label: 'L5', x: 382, y: 100, lx: 368, ly: 103, anchor: 'end', comp: 'R1-L' },
          { id: 'L6', label: 'L6', x: 500, y: 100, lx: 514, ly: 103, anchor: 'start', comp: 'R1-R' },
          { id: 'L7', label: 'L7', x: 382, y: 168, lx: 368, ly: 171, anchor: 'end', comp: 'R2-L' },
          { id: 'L8', label: 'L8', x: 500, y: 168, lx: 514, ly: 171, anchor: 'start', comp: 'R2-R' },
          { id: 'L9', label: 'L9 (+)', x: 572, y: 100, lx: 558, ly: 103, anchor: 'end', comp: 'V+' },
          { id: 'L10', label: 'L10 (-)', x: 572, y: 168, lx: 558, ly: 171, anchor: 'end', comp: 'V-' }
        ],
        canonical: [['L1', 'L3'], ['L4', 'L5'], ['L4', 'L7'], ['L6', 'L2'], ['L8', 'L2'], ['L5', 'L9'], ['L6', 'L10']],
        guideText: 'Parallel branches: L1-L3, split L4-L5 & L4-L7, return L6-L2 & L8-L2, and Voltmeter across branch (L5-L9, L6-L10).'
      }
    };

    function verifyWiring() {
      const edgeList = wires.map((w) => [w.a, w.b]);
      const edgeSet = new Set(edgeList.map(([a, b]) => edgeKey(a, b)));

      // Check direct short circuit across DC supply
      if (hasDirectOrTransitive(edgeList, [], 'L1', 'L2')) {
        return { ok: false, msg: 'Short circuit detected between DC Supply terminals L1 (+) and L2 (-)!' };
      }

      if (mode === 'ohms-wire') {
        const seriesPath =
          (edgeSet.has(edgeKey('L1', 'L3')) && edgeSet.has(edgeKey('L4', 'L5')) && edgeSet.has(edgeKey('L6', 'L2'))) ||
          (edgeSet.has(edgeKey('L1', 'L3')) && edgeSet.has(edgeKey('L4', 'L6')) && edgeSet.has(edgeKey('L5', 'L2')));
        const voltConnected =
          (hasDirectOrTransitive(edgeList, [], 'L7', 'L5') && hasDirectOrTransitive(edgeList, [], 'L8', 'L6')) ||
          (hasDirectOrTransitive(edgeList, [], 'L7', 'L6') && hasDirectOrTransitive(edgeList, [], 'L8', 'L5'));
        if (!seriesPath) return { ok: false, msg: 'Series loop incomplete: connect L1->L3 (Ammeter), L4->L5 (R1), and L6->L2 (DC-).' };
        if (!voltConnected) return { ok: false, msg: 'Voltmeter must be connected in parallel across R1 (L7->L5 and L8->L6).' };
        return { ok: true, msg: 'Right Connections! Circuit energized. Adjust DC Voltage (0-30V) or Resistance and click Add to Table.' };
      }

      if (mode === 'ohms-series-wire') {
        const hasMainSeries =
          edgeSet.has(edgeKey('L1', 'L3')) &&
          edgeSet.has(edgeKey('L4', 'L5')) &&
          edgeSet.has(edgeKey('L6', 'L7')) &&
          edgeSet.has(edgeKey('L8', 'L2'));
        const v1Ok =
          (hasDirectOrTransitive(edgeList, [], 'L9', 'L5') && hasDirectOrTransitive(edgeList, [], 'L10', 'L6')) ||
          (hasDirectOrTransitive(edgeList, [], 'L9', 'L6') && hasDirectOrTransitive(edgeList, [], 'L10', 'L5'));
        const v2Ok =
          (hasDirectOrTransitive(edgeList, [], 'L11', 'L7') && hasDirectOrTransitive(edgeList, [], 'L12', 'L8')) ||
          (hasDirectOrTransitive(edgeList, [], 'L11', 'L8') && hasDirectOrTransitive(edgeList, [], 'L12', 'L7'));
        if (!hasMainSeries) {
          return { ok: false, msg: 'Series loop incomplete: connect DC+ L1->L3, L4->L5, bridge R1-R2 (L6->L7), and return L8->L2.' };
        }
        if (!v1Ok || !v2Ok) {
          return { ok: false, msg: 'Connect Voltmeter V1 across R1 (L5-L9, L6-L10) and Voltmeter V2 across R2 (L7-L11, L8-L12).' };
        }
        return { ok: true, msg: 'Right Series Connections! Circuit energized. Measure I, V1 across R1, and V2 across R2.' };
      }

      if (mode === 'ohms-parallel-wire') {
        const supplyFeed = hasDirectOrTransitive(edgeList, [], 'L1', 'L3');
        const branchLeft = hasDirectOrTransitive(edgeList, [], 'L4', 'L5') && hasDirectOrTransitive(edgeList, [], 'L4', 'L7');
        const branchReturn = hasDirectOrTransitive(edgeList, [], 'L6', 'L2') && hasDirectOrTransitive(edgeList, [], 'L8', 'L2');
        const voltAcrossR1 =
          (hasDirectOrTransitive(edgeList, [], 'L9', 'L5') && hasDirectOrTransitive(edgeList, [], 'L10', 'L6')) ||
          (hasDirectOrTransitive(edgeList, [], 'L9', 'L6') && hasDirectOrTransitive(edgeList, [], 'L10', 'L5'));
        const voltAcrossR2 =
          (hasDirectOrTransitive(edgeList, [], 'L9', 'L7') && hasDirectOrTransitive(edgeList, [], 'L10', 'L8')) ||
          (hasDirectOrTransitive(edgeList, [], 'L9', 'L8') && hasDirectOrTransitive(edgeList, [], 'L10', 'L7'));
        if (!supplyFeed || !branchLeft || !branchReturn) {
          return { ok: false, msg: 'Parallel branches incomplete: wire L1->L3, branch L4->L5 & L4->L7, return L6->L2 & L8->L2.' };
        }
        if (!voltAcrossR1 && !voltAcrossR2) {
          return { ok: false, msg: 'Connect Voltmeter across parallel rails (L5->L9 and L6->L10, or across R2 L7/L8).' };
        }
        return { ok: true, msg: 'Right Parallel Connections! Circuit energized. Observe current divider I = I1 + I2.' };
      }

      return { ok: true, msg: '' };
    }

    container.innerHTML = `
      <div class="sim-subtopics-strip" style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:8px;">
        ${SUBTOPICS.map((s) => `
          <button type="button" class="btn btn-sm ${s.id === mode ? 'btn-primary' : 'btn-secondary'}" data-elec-sub="${s.id}" style="font-size:12px; padding:5px 10px;">
            ${s.short}
          </button>
        `).join('')}
      </div>

      <div class="sim-shell">
        <div class="sim-controls">
          <div class="sim-group">
            <label class="sim-label-row" for="vsSlider"><span>Supply Voltage (V_s)</span><span id="vsVal" class="sim-pill">${vs} V</span></label>
            <input id="vsSlider" type="range" min="0" max="30" step="0.5" value="${vs}" />
          </div>
          <div class="sim-group">
            <label class="sim-label-row" for="rSlider"><span id="r1LabelText">Resistance R1</span><span id="rVal" class="sim-pill">${rOhm} Ohm</span></label>
            <input id="rSlider" type="range" min="50" max="2500" step="10" value="${rOhm}" />
          </div>
          <div class="sim-group" id="r2Group" style="display:none;">
            <label class="sim-label-row" for="r2Slider"><span>Resistance R2</span><span id="r2Val" class="sim-pill">${r2Ohm} Ohm</span></label>
            <input id="r2Slider" type="range" min="50" max="2500" step="10" value="${r2Ohm}" />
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

          <div id="wireControlsCard" class="sim-card" style="padding:10px; display:none;">
            <div style="font-size:12px; font-weight:700; margin-bottom:6px; color:var(--muted);">Circuit Wiring Controls</div>
            <div style="display:flex; flex-direction:column; gap:6px;">
              <button id="checkWireBtn" type="button" class="btn btn-primary btn-sm">Check Connection</button>
              <div style="display:flex; gap:6px;">
                <button id="autoWireBtn" type="button" class="btn btn-secondary btn-sm" style="flex:1;">Auto-Wire</button>
                <button id="clearWireBtn" type="button" class="btn btn-secondary btn-sm" style="flex:1;">Delete Wires</button>
              </div>
              <div id="wireGuideBox" style="font-size:11.5px; color:var(--muted); line-height:1.45;"></div>
            </div>
          </div>

          <div id="topoCard" class="sim-card" style="padding:10px;">
            <div style="font-size:12px; font-weight:700; margin-bottom:6px; color:var(--muted);">Live Circuit Topology</div>
            <div id="elecCircuitSvg"></div>
          </div>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div id="tel1L" class="tel-label">Current |I|</div><div id="tel1" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="tel2L" class="tel-label">Impedance Z</div><div id="tel2" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="tel3L" class="tel-label">Resonant f0</div><div id="tel3" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="tel4L" class="tel-label">Phase / Q</div><div id="tel4" class="tel-val">0</div></div>
          </div>

          <div id="wireBenchCard" class="sim-card" style="display:none; margin-bottom:12px;">
            <div class="sim-card-head">
              <strong id="wireTitle" style="font-size:14px;">Interactive Circuit Board (Click Terminals to Wire)</strong>
              <span id="wireBadge" class="badge badge-warn">Not Connected</span>
            </div>
            <div id="wireGuideBannerHost" style="margin:10px 14px 0;"></div>
            <div id="wireStatusBanner" style="margin:8px 14px 0; padding:8px 12px; border-radius:8px; font-size:12.5px; border:1px solid var(--border); background:var(--bg-subtle);"></div>
            <div id="wireBoardSvg" style="padding:10px 12px;"></div>
          </div>

          <div id="rcTrainerHost" style="display:none; margin-bottom:12px;"></div>
          <div id="elecReadingHost" style="margin-bottom:12px;"></div>

          <div class="sim-card">
            <div class="sim-card-head">
              <strong id="elecTitle" style="font-size:14px;">Series RLC Frequency Response &amp; AC Phasor</strong>
              <div style="display:flex; gap:8px;">
                <span class="badge"><span class="dot" style="color:#38bdf8"></span> Magnitude / V</span>
                <span class="badge"><span class="dot" style="color:#10b981"></span> Current I</span>
              </div>
            </div>
            <canvas id="elecCanvas" class="sim-canvas" style="height:220px;"></canvas>
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#elecCanvas');
    const rcTrainerHost = container.querySelector('#rcTrainerHost');
    const readingHost = container.querySelector('#elecReadingHost');
    let rcTrainer = null;
    let wireReadingTbl = null;

    function addBenchRow(m) {
      if (mode === 'ohms-series-wire') {
        const log = { SubTopic: 'Series Wire', Vs_V: vs, R1_Ohm: rOhm, R2_Ohm: r2Ohm, V1_V: Number(m.v1.toFixed(2)), V2_V: Number(m.v2.toFixed(2)), I_mA: Number(m.iMa.toFixed(2)) };
        if (wireReadingTbl) wireReadingTbl.addRow([vs, rOhm, r2Ohm, m.v1.toFixed(2), m.v2.toFixed(2), m.iMa.toFixed(2)], log);
        else if (onLog) onLog(log);
      } else if (mode === 'ohms-parallel-wire') {
        const log = { SubTopic: 'Parallel Wire', Vs_V: vs, R1_Ohm: rOhm, R2_Ohm: r2Ohm, Req_Ohm: Number(m.rEq.toFixed(1)), I_total_mA: Number(m.iMa.toFixed(2)) };
        if (wireReadingTbl) wireReadingTbl.addRow([vs, rOhm, r2Ohm, m.rEq.toFixed(1), m.i1Ma.toFixed(1), m.i2Ma.toFixed(1), m.iMa.toFixed(2)], log);
        else if (onLog) onLog(log);
      } else {
        const log = { SubTopic: 'Ohms Wire', Vs_V: vs, R_Ohm: rOhm, I_mA: Number(m.iMa.toFixed(2)) };
        if (wireReadingTbl) wireReadingTbl.addRow([vs, rOhm, (circuitVerified ? vs : 0).toFixed(2), m.iMa.toFixed(2)], log);
        else if (onLog) onLog(log);
      }
    }

    function setupNonWireTrainer() {
      if (isWireMode()) {
        rcTrainer = null;
        rcTrainerHost.style.display = 'none';
        rcTrainerHost.innerHTML = '';
        readingHost.style.display = 'block';
        const topo = TOPOLOGIES[mode];
        ZCOER.bench.attachGuideBar(container.querySelector('#wireGuideBannerHost'), {
          title: 'Circuit Patching',
          steps: [
            topo ? topo.guideText : 'Click numbered terminals to draw wires.',
            'Click Check Connection to verify continuity & short-circuit safety before recording values.',
            'Vary DC Supply Voltage (Vs) or Resistance and click Take Reading to build your V-I Observation Table.'
          ]
        });
        const cols = mode === 'ohms-series-wire'
          ? ['Vs (V)', 'R1 (Ohm)', 'R2 (Ohm)', 'V1 (V)', 'V2 (V)', 'I (mA)']
          : (mode === 'ohms-parallel-wire' ? ['Vs (V)', 'R1', 'R2', 'Req', 'I1 (mA)', 'I2 (mA)', 'I tot (mA)'] : ['Vs (V)', 'R (Ohm)', 'Volt V', 'Ammeter I (mA)']);
        wireReadingTbl = ZCOER.bench.attachReadingTable(readingHost, {
          title: 'Ohm\'s Law Bench Observation Table',
          columns: cols,
          canTake: () => circuitVerified,
          onTake: () => {
            const m = computeMetrics();
            plottedPoints.push({ v: vs, iMa: m.iMa });
            addBenchRow(m);
            draw();
          },
          onLog
        });
        return;
      }

      wireReadingTbl = null;
      readingHost.style.display = 'none';
      readingHost.innerHTML = '';
      rcTrainerHost.style.display = 'block';
      const svg = ZCOER.bench.svg;
      const isRlc = mode === 'rlc-series';
      const isRc = mode === 'rc-charge' || mode === 'rc-discharge';
      rcTrainer = ZCOER.bench.createTrainer(rcTrainerHost, {
        title: `${SUBTOPICS.find((s) => s.id === mode).short} — Circuit & Probe Setup`,
        viewBox: '0 0 820 210',
        maxHeight: 220,
        instructions: [
          'Connect Function / DC Source (+) Pin 1 to Series R Input Pin 2.',
          `Connect ${isRlc ? 'RLC Node Pin 3' : (isRc ? 'Capacitor Node Pin 3' : 'Resistor Node Pin 3')} to Oscilloscope / Voltmeter Probe (+) Pin 4.`,
          'Connect Black Return Probe (-) Pin 5 to Common Ground Bus Pin 6, then Check Connections & Start.'
        ],
        autoWires: [['1', '2'], ['3', '4'], ['5', '6']],
        required: [['1', '2'], ['3', '4'], ['5', '6']],
        pins: [
          { id: '1', x: 146, y: 74, color: '#dc2626', lx: 146, ly: 61 },
          { id: '2', x: 214, y: 74, color: '#2563eb', lx: 214, ly: 61 },
          { id: '3', x: 472, y: 74, color: '#059669', lx: 472, ly: 61 },
          { id: '4', x: 642, y: 152, color: '#dc2626', lx: 656, ly: 146 },
          { id: '5', x: 610, y: 152, color: '#0f172a', lx: 596, ly: 146 },
          { id: '6', x: 472, y: 176, color: '#0f172a', lx: 472, ly: 196 }
        ],
        renderArt: (st) => {
          const C = cUf * 1e-6, L = lMh * 1e-3, w = 2 * Math.PI * freqHz;
          const z = Math.sqrt(rOhm * rOhm + Math.pow(w * L - 1 / (w * C), 2));
          const iMa = isRlc ? (vs / z) * 1000 : (vs / rOhm) * 1000;
          const live = st.running;
          const lCoil = isRlc
            ? `<path d="M 358 74 q 7 -14 14 0 q 7 -14 14 0 q 7 -14 14 0 q 7 -14 14 0" fill="none" stroke="#0284c7" stroke-width="2.4" stroke-linecap="round"/><text x="386" y="54" text-anchor="middle" fill="#0369a1" font-size="10" font-weight="800">L=${lMh}mH</text>`
            : `<line x1="358" y1="74" x2="414" y2="74" stroke="#111827" stroke-width="2.2"/>`;
          const rightBranch = (isRc || isRlc)
            ? `<line x1="472" y1="74" x2="472" y2="117" stroke="#111827" stroke-width="2.2"/><line x1="454" y1="117" x2="490" y2="117" stroke="#059669" stroke-width="3"/><line x1="454" y1="127" x2="490" y2="127" stroke="#059669" stroke-width="3"/><line x1="472" y1="127" x2="472" y2="176" stroke="#111827" stroke-width="2.2"/><text x="512" y="126" fill="#047857" font-size="10" font-weight="800">C=${cUf}uF</text>`
            : `<line x1="472" y1="74" x2="472" y2="104" stroke="#111827" stroke-width="2.2"/><rect x="444" y="104" width="56" height="42" rx="5" fill="#fef3c7" stroke="#d97706" stroke-width="1.8"/><text x="472" y="129" text-anchor="middle" fill="#0f172a" font-size="10" font-weight="800">RL=${rOhm}Ω</text><line x1="472" y1="146" x2="472" y2="176" stroke="#111827" stroke-width="2.2"/>`;
          return `
            ${svg.dcSource(128, 125, isRlc ? `${vs}V~ ${freqHz}Hz` : `${vs}V`)}
            <line x1="128" y1="74" x2="146" y2="74" stroke="#111827" stroke-width="2.2"/>
            <line x1="128" y1="74" x2="128" y2="110" stroke="#111827" stroke-width="2.2"/>
            <line x1="128" y1="140" x2="128" y2="176" stroke="#111827" stroke-width="2.2"/>
            <line x1="128" y1="176" x2="472" y2="176" stroke="#111827" stroke-width="2.2"/>
            <line x1="214" y1="74" x2="266" y2="74" stroke="#111827" stroke-width="2.2"/>
            <line x1="326" y1="74" x2="358" y2="74" stroke="#111827" stroke-width="2.2"/>
            <line x1="414" y1="74" x2="472" y2="74" stroke="#111827" stroke-width="2.2"/>
            ${svg.resistorH(296, 74, `R=${rOhm}Ω`, '')}
            ${lCoil}
            ${rightBranch}
            ${svg.dmm(582, 86, isRlc ? 'Ammeter |I|' : 'CRO Probe Vc', live ? (isRlc ? `${iMa.toFixed(1)}mA` : `${vs.toFixed(1)} V`) : '---', 610, 152, 642, 152)}
          `;
        },
        tableTitle: `${SUBTOPICS.find((s) => s.id === mode).short} Observation Table`,
        columns: isRlc ? ['Vs (V)', 'Freq (Hz)', 'R (Ohm)', 'Impedance Z', 'Current |I| (mA)'] : ['Mode', 'Vs (V)', 'R (Ohm)', 'C (uF)', 'Tau (ms)', 'I_peak (mA)'],
        readMeasurement: () => {
          const C = cUf * 1e-6, L = lMh * 1e-3, w = 2 * Math.PI * freqHz;
          const z = Math.sqrt(rOhm * rOhm + Math.pow(w * L - 1 / (w * C), 2));
          if (isRlc) {
            const f0 = 1 / (2 * Math.PI * Math.sqrt(L * C)), iVal = (vs / z) * 1000;
            return { cells: [vs, freqHz, rOhm, z.toFixed(1), iVal.toFixed(2)], log: { Mode: 'RLC-AC', Vs_V: vs, R_Ohm: rOhm, f_Hz: freqHz, f0_Hz: Number(f0.toFixed(1)), Z_Ohm: Number(z.toFixed(1)), I_mA: Number(iVal.toFixed(2)) } };
          }
          const tauMs = (rOhm * C * 1000).toFixed(1), iPk = ((vs / rOhm) * 1000).toFixed(2);
          return { cells: [mode, vs, rOhm, mode === 'ohms-dc' ? '-' : cUf, tauMs, iPk], log: { Mode: mode, Vs_V: vs, R_Ohm: rOhm, C_uF: mode === 'ohms-dc' ? '-' : cUf, Tau_ms: Number(tauMs), I_max_mA: Number(iPk) } };
        },
        onLog,
        onStateChange: () => draw()
      });
    }

    function computeMetrics() {
      if (mode === 'ohms-series-wire') {
        const rEq = rOhm + r2Ohm;
        const iMa = circuitVerified ? (vs / rEq) * 1000 : 0;
        const v1 = circuitVerified ? (iMa / 1000) * rOhm : 0;
        const v2 = circuitVerified ? (iMa / 1000) * r2Ohm : 0;
        return { rEq, iMa, v1, v2 };
      }
      if (mode === 'ohms-parallel-wire') {
        const rEq = (rOhm * r2Ohm) / (rOhm + r2Ohm);
        const iMa = circuitVerified ? (vs / rEq) * 1000 : 0;
        const i1Ma = circuitVerified ? (vs / rOhm) * 1000 : 0;
        const i2Ma = circuitVerified ? (vs / r2Ohm) * 1000 : 0;
        return { rEq, iMa, i1Ma, i2Ma };
      }
      if (mode === 'ohms-wire') {
        const rEq = rOhm;
        const iMa = circuitVerified ? (vs / rEq) * 1000 : 0;
        return { rEq, iMa, v1: circuitVerified ? vs : 0 };
      }
      const rEq = rOhm;
      const iMa = (vs / rEq) * 1000;
      return { rEq, iMa };
    }

    function renderWireBoard() {
      const topo = TOPOLOGIES[mode];
      if (!topo) return;
      const m = computeMetrics();
      const boardEl = container.querySelector('#wireBoardSvg');
      const statusEl = container.querySelector('#wireStatusBanner');
      const badgeEl = container.querySelector('#wireBadge');
      const guideEl = container.querySelector('#wireGuideBox');

      guideEl.textContent = topo.guideText;
      const edgeSet = new Set(wires.map((w) => edgeKey(w.a, w.b)));
      const missing = !circuitVerified ? (topo.canonical || []).find(([a, b]) => !edgeSet.has(edgeKey(a, b))) : null;
      const stepsHtml = (topo.canonical || []).map(([u, v], idx) => {
        const done = edgeSet.has(edgeKey(u, v));
        const isCurr = !circuitVerified && !done && missing && missing[0] === u && missing[1] === v;
        const stStyle = done
          ? 'background:color-mix(in srgb, #10b981 14%, transparent); border-color:#10b981; color:#047857;'
          : (isCurr ? 'background:color-mix(in srgb, #2563eb 12%, transparent); border-color:#2563eb; color:var(--primary); font-weight:700;' : 'background:var(--surface-solid); border-color:var(--border); color:var(--muted);');
        return `<span style="font-size:11px; padding:2px 8px; border-radius:99px; border:1px solid; ${stStyle}">${idx + 1}. Connect ${u} &harr; ${v}${done ? ' ✓' : ''}</span>`;
      }).join('');
      let nextStep = '';
      if (!circuitVerified && statusKind === 'info' && !selectedPin) {
        if (missing) nextStep = ` Next Step: Connect ${missing[0]} with ${missing[1]}.`;
        else nextStep = ' All wires look ready — click Check Connection.';
      }
      statusEl.innerHTML = `<div>${statusMsg}${nextStep}</div><div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:6px;">${stepsHtml}</div>`;
      statusEl.style.borderColor = statusKind === 'ok' ? 'var(--success)' : (statusKind === 'err' ? 'var(--danger)' : 'var(--border)');
      statusEl.style.color = statusKind === 'ok' ? 'var(--success)' : (statusKind === 'err' ? 'var(--danger)' : 'var(--ink)');
      badgeEl.textContent = circuitVerified ? 'Circuit Energized' : `${wires.length} Wire(s) Drawn`;
      badgeEl.className = circuitVerified ? 'badge badge-success' : 'badge badge-warn';

      const pinMap = {};
      topo.pins.forEach((p) => { pinMap[p.id] = p; });

      let compBoxes = '';
      if (mode === 'ohms-wire') {
        compBoxes = `
          <rect x="24" y="64" width="90" height="132" rx="8" fill="var(--bg-subtle)" stroke="var(--primary)" stroke-width="2" />
          <text x="69" y="88" text-anchor="middle" fill="var(--primary)" font-size="10.5" font-weight="700">DC SUPPLY</text>
          <text x="69" y="138" text-anchor="middle" fill="var(--ink)" font-size="14" font-weight="800">${vs} V</text>

          <rect x="212" y="28" width="136" height="60" rx="8" fill="var(--surface-solid)" stroke="var(--border-strong)" stroke-width="2" />
          <text x="280" y="50" text-anchor="middle" fill="var(--muted)" font-size="10" font-weight="700">AMMETER (mA)</text>
          <text x="280" y="70" text-anchor="middle" fill="var(--success)" font-size="12" font-weight="800">${circuitVerified ? m.iMa.toFixed(2) + ' mA' : '--.--'}</text>

          <rect x="422" y="92" width="116" height="52" rx="8" fill="var(--surface-solid)" stroke="var(--warning)" stroke-width="2" />
          <text x="480" y="114" text-anchor="middle" fill="var(--muted)" font-size="10" font-weight="700">RESISTOR R1</text>
          <text x="480" y="132" text-anchor="middle" fill="var(--ink)" font-size="12" font-weight="700">${rOhm} Ohm</text>

          <rect x="422" y="190" width="116" height="56" rx="8" fill="var(--surface-solid)" stroke="var(--accent)" stroke-width="2" />
          <text x="480" y="214" text-anchor="middle" fill="var(--muted)" font-size="10" font-weight="700">VOLTMETER (V)</text>
          <text x="480" y="233" text-anchor="middle" fill="var(--primary)" font-size="12" font-weight="800">${circuitVerified ? m.v1.toFixed(2) + ' V' : '--.--'}</text>
        `;
      } else if (mode === 'ohms-series-wire') {
        compBoxes = `
          <rect x="20" y="66" width="84" height="134" rx="8" fill="var(--bg-subtle)" stroke="var(--primary)" stroke-width="2" />
          <text x="62" y="90" text-anchor="middle" fill="var(--primary)" font-size="10" font-weight="700">DC 0-30V</text>
          <text x="62" y="138" text-anchor="middle" fill="var(--ink)" font-size="14" font-weight="800">${vs} V</text>

          <rect x="174" y="28" width="122" height="60" rx="8" fill="var(--surface-solid)" stroke="var(--border-strong)" stroke-width="2" />
          <text x="235" y="49" text-anchor="middle" fill="var(--muted)" font-size="9.5" font-weight="700">AMMETER (mA)</text>
          <text x="235" y="69" text-anchor="middle" fill="var(--success)" font-size="11.5" font-weight="800">${circuitVerified ? m.iMa.toFixed(2) + ' mA' : '--.--'}</text>

          <rect x="344" y="88" width="108" height="48" rx="8" fill="var(--surface-solid)" stroke="var(--warning)" stroke-width="2" />
          <text x="398" y="108" text-anchor="middle" fill="var(--muted)" font-size="9.5" font-weight="700">R1 (Series)</text>
          <text x="398" y="124" text-anchor="middle" fill="var(--ink)" font-size="11.5" font-weight="700">${rOhm} Ohm</text>

          <rect x="510" y="88" width="108" height="48" rx="8" fill="var(--surface-solid)" stroke="var(--warning)" stroke-width="2" />
          <text x="564" y="108" text-anchor="middle" fill="var(--muted)" font-size="9.5" font-weight="700">R2 (Series)</text>
          <text x="564" y="124" text-anchor="middle" fill="var(--ink)" font-size="11.5" font-weight="700">${r2Ohm} Ohm</text>

          <rect x="344" y="196" width="108" height="52" rx="8" fill="var(--surface-solid)" stroke="var(--accent)" stroke-width="2" />
          <text x="398" y="218" text-anchor="middle" fill="var(--muted)" font-size="9.5" font-weight="700">VOLTMETER V1</text>
          <text x="398" y="237" text-anchor="middle" fill="var(--primary)" font-size="11.5" font-weight="800">${circuitVerified ? m.v1.toFixed(2) + ' V' : '--.--'}</text>

          <rect x="510" y="196" width="108" height="52" rx="8" fill="var(--surface-solid)" stroke="var(--accent)" stroke-width="2" />
          <text x="564" y="218" text-anchor="middle" fill="var(--muted)" font-size="9.5" font-weight="700">VOLTMETER V2</text>
          <text x="564" y="237" text-anchor="middle" fill="var(--primary)" font-size="11.5" font-weight="800">${circuitVerified ? m.v2.toFixed(2) + ' V' : '--.--'}</text>
        `;
      } else {
        compBoxes = `
          <rect x="20" y="66" width="84" height="136" rx="8" fill="var(--bg-subtle)" stroke="var(--primary)" stroke-width="2" />
          <text x="62" y="90" text-anchor="middle" fill="var(--primary)" font-size="10" font-weight="700">DC 0-30V</text>
          <text x="62" y="138" text-anchor="middle" fill="var(--ink)" font-size="14" font-weight="800">${vs} V</text>

          <rect x="184" y="28" width="128" height="60" rx="8" fill="var(--surface-solid)" stroke="var(--border-strong)" stroke-width="2" />
          <text x="248" y="49" text-anchor="middle" fill="var(--muted)" font-size="9.5" font-weight="700">MAIN AMMETER</text>
          <text x="248" y="69" text-anchor="middle" fill="var(--success)" font-size="11.5" font-weight="800">${circuitVerified ? m.iMa.toFixed(2) + ' mA' : '--.--'}</text>

          <rect x="382" y="76" width="118" height="46" rx="8" fill="var(--surface-solid)" stroke="var(--warning)" stroke-width="2" />
          <text x="441" y="95" text-anchor="middle" fill="var(--muted)" font-size="9.5" font-weight="700">BRANCH R1</text>
          <text x="441" y="112" text-anchor="middle" fill="var(--ink)" font-size="11.5" font-weight="700">${rOhm} Ohm</text>

          <rect x="382" y="146" width="118" height="46" rx="8" fill="var(--surface-solid)" stroke="var(--warning)" stroke-width="2" />
          <text x="441" y="165" text-anchor="middle" fill="var(--muted)" font-size="9.5" font-weight="700">BRANCH R2</text>
          <text x="441" y="182" text-anchor="middle" fill="var(--ink)" font-size="11.5" font-weight="700">${r2Ohm} Ohm</text>

          <rect x="572" y="76" width="84" height="116" rx="8" fill="var(--surface-solid)" stroke="var(--accent)" stroke-width="2" />
          <text x="614" y="128" text-anchor="middle" fill="var(--muted)" font-size="9.5" font-weight="700">VOLTMETER</text>
          <text x="614" y="146" text-anchor="middle" fill="var(--primary)" font-size="11.5" font-weight="800">${circuitVerified ? vs.toFixed(2) + ' V' : '--.--'}</text>
        `;
      }

      const wirePaths = wires.map((w, idx) => {
        const p1 = pinMap[w.a], p2 = pinMap[w.b];
        if (!p1 || !p2) return '';
        const mx = (p1.x + p2.x) / 2;
        const my = (p1.y + p2.y) / 2 + (idx % 2 === 0 ? -24 : 24);
        return `<path d="M ${p1.x} ${p1.y} Q ${mx} ${my} ${p2.x} ${p2.y}" fill="none" stroke="${w.color}" stroke-width="3" stroke-linecap="round" opacity="0.9" data-wire-idx="${idx}" style="cursor:pointer;" />`;
      }).join('');

      const pinNodes = topo.pins.map((p) => {
        const active = selectedPin === p.id;
        const isNextTarget = !active && !circuitVerified && missing && (missing[0] === p.id || missing[1] === p.id);
        const halo = isNextTarget ? `<circle cx="${p.x}" cy="${p.y}" r="11" fill="none" stroke="#2563eb" stroke-width="1.8" stroke-dasharray="3,2" />` : '';
        const tx = p.lx !== undefined ? p.lx : p.x;
        const ty = p.ly !== undefined ? p.ly : (p.y - 11);
        const ta = p.anchor || 'middle';
        return `
          <g class="sim-wire-pin" data-pin="${p.id}" style="cursor:pointer;">
            ${halo}
            <circle cx="${p.x}" cy="${p.y}" r="${active ? 9.5 : 7}" fill="${active ? '#f59e0b' : 'var(--surface-solid)'}" stroke="${active ? '#b45309' : 'var(--primary)'}" stroke-width="2.5" />
            <text x="${tx}" y="${ty}" text-anchor="${ta}" fill="var(--ink)" font-size="9.5" font-weight="800" style="pointer-events:none;">${p.id}</text>
          </g>
        `;
      }).join('');

      boardEl.innerHTML = `
        <svg viewBox="0 0 675 262" width="100%" style="max-height:280px; display:block; background:var(--bg); border:1px solid var(--border); border-radius:8px;">
          ${compBoxes}
          ${wirePaths}
          ${pinNodes}
        </svg>
      `;

      boardEl.querySelectorAll('[data-pin]').forEach((el) => {
        el.addEventListener('click', () => {
          const id = el.getAttribute('data-pin');
          if (!selectedPin) {
            selectedPin = id;
            statusMsg = `Selected terminal ${id}. Now click destination terminal to connect wire (or click ${id} again to cancel).`;
            statusKind = 'info';
            renderWireBoard();
            return;
          }
          if (selectedPin === id) {
            selectedPin = null;
            renderWireBoard();
            return;
          }
          const k = edgeKey(selectedPin, id);
          const exists = wires.findIndex((w) => edgeKey(w.a, w.b) === k);
          if (exists >= 0) {
            wires.splice(exists, 1);
            statusMsg = `Removed jumper wire ${selectedPin} <-> ${id}.`;
          } else {
            wires.push({ a: selectedPin, b: id, color: WIRE_COLORS[wires.length % WIRE_COLORS.length] });
            statusMsg = `Connected jumper wire ${selectedPin} <-> ${id}. Click Check Connection when ready.`;
          }
          selectedPin = null;
          circuitVerified = false;
          statusKind = 'info';
          draw();
        });
      });

      boardEl.querySelectorAll('[data-wire-idx]').forEach((el) => {
        el.addEventListener('click', () => {
          const i = Number(el.getAttribute('data-wire-idx'));
          if (!Number.isNaN(i) && wires[i]) {
            const removed = wires.splice(i, 1)[0];
            circuitVerified = false;
            statusMsg = `Removed wire ${removed.a} <-> ${removed.b}.`;
            statusKind = 'info';
            draw();
          }
        });
      });
    }

    function draw() {
      const wireMode = isWireMode();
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
      const m = computeMetrics();

      container.querySelector('#r2Group').style.display = (mode === 'ohms-series-wire' || mode === 'ohms-parallel-wire') ? 'flex' : 'none';
      container.querySelector('#cGroup').style.display = (wireMode || mode === 'ohms-dc') ? 'none' : 'flex';
      container.querySelector('#lGroup').style.display = mode === 'rlc-series' ? 'flex' : 'none';
      container.querySelector('#fGroup').style.display = mode === 'rlc-series' ? 'flex' : 'none';
      container.querySelector('#wireControlsCard').style.display = wireMode ? 'block' : 'none';
      container.querySelector('#wireBenchCard').style.display = wireMode ? 'block' : 'none';
      container.querySelector('#topoCard').style.display = 'none';
      container.querySelector('#r1LabelText').textContent = (mode === 'ohms-series-wire' || mode === 'ohms-parallel-wire') ? 'Resistance R1' : 'Resistance (R)';

      container.querySelectorAll('[data-elec-sub]').forEach((btn) => {
        const active = btn.getAttribute('data-elec-sub') === mode;
        btn.className = `btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`;
      });

      if (wireMode) {
        renderWireBoard();
        if (wireReadingTbl) wireReadingTbl.refresh();
        container.querySelector('#tel1L').textContent = 'Ammeter I';
        container.querySelector('#tel1').textContent = circuitVerified ? `${m.iMa.toFixed(2)} mA` : 'Locked';
        container.querySelector('#tel2L').textContent = 'Equivalent R_eq';
        container.querySelector('#tel2').textContent = `${m.rEq.toFixed(1)} Ohm`;
        container.querySelector('#tel3L').textContent = mode === 'ohms-series-wire' ? 'V1 / V2' : (mode === 'ohms-parallel-wire' ? 'I1 / I2 (mA)' : 'Voltmeter V');
        container.querySelector('#tel3').textContent = !circuitVerified
          ? 'Wire & Check'
          : (mode === 'ohms-series-wire'
            ? `${m.v1.toFixed(1)}V / ${m.v2.toFixed(1)}V`
            : (mode === 'ohms-parallel-wire' ? `${m.i1Ma.toFixed(1)} / ${m.i2Ma.toFixed(1)}` : `${vs.toFixed(1)} V`));
        container.querySelector('#tel4L').textContent = 'Connection';
        container.querySelector('#tel4').textContent = circuitVerified ? 'Valid' : 'Pending';
      } else if (mode === 'rlc-series') {
        const live = rcTrainer ? rcTrainer.isRunning() : false;
        container.querySelector('#tel1L').textContent = 'AC Current |I|';
        container.querySelector('#tel1').textContent = live ? `${iRmsMa.toFixed(2)} mA` : '---';
        container.querySelector('#tel2L').textContent = 'Impedance |Z|';
        container.querySelector('#tel2').textContent = live ? `${z.toFixed(1)} Ohm` : '---';
        container.querySelector('#tel3L').textContent = 'Resonance f0';
        container.querySelector('#tel3').textContent = live ? `${f0.toFixed(1)} Hz` : '---';
        container.querySelector('#tel4L').textContent = 'Phase / Q';
        container.querySelector('#tel4').textContent = live ? `${phiDeg.toFixed(1)} deg | Q=${Q.toFixed(2)}` : 'Wire & Start';
      } else {
        const live = rcTrainer ? rcTrainer.isRunning() : false;
        container.querySelector('#tel1L').textContent = 'Peak Current';
        container.querySelector('#tel1').textContent = live ? `${m.iMa.toFixed(2)} mA` : '---';
        container.querySelector('#tel2L').textContent = 'Time Constant (tau)';
        container.querySelector('#tel2').textContent = live ? `${(tau * 1000).toFixed(1)} ms` : '---';
        container.querySelector('#tel3L').textContent = '5-tau Settling';
        container.querySelector('#tel3').textContent = live ? `${(tau * 5000).toFixed(1)} ms` : '---';
        container.querySelector('#tel4L').textContent = 'Peak Power';
        container.querySelector('#tel4').textContent = live ? `${(((vs * vs) / rOhm) * 1000).toFixed(1)} mW` : '---';
      }

      if (!wireMode) {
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
      }

      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 700, 290);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);

      const pad = { l: 58, r: 26, t: 24, b: 36 };
      const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;

      ctx.strokeStyle = pal.grid;
      ctx.lineWidth = 1;
      for (let i = 0; i <= 5; i++) {
        const y = pad.t + (i / 5) * plotH;
        ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + plotW, y); ctx.stroke();
      }

      const activeSub = SUBTOPICS.find((s) => s.id === mode);
      container.querySelector('#elecTitle').textContent = activeSub ? activeSub.title : 'Circuit Characteristics';

      if (mode === 'rlc-series') {
        const live = rcTrainer ? rcTrainer.isRunning() : false;
        const fMin = 40, fMax = 1200;
        const iMaxRes = Math.max(1, (vs / rOhm) * 1000);
        if (!live) {
          ZCOER.bench.drawLockedPlot(ctx, W, H, pal, 'RLC Resonance Circuit Open (0 Connections / OFF)', 'Follow Step 1..3 above (1↔2, 3↔4, 5↔6), Check Connections & Start to plot.');
        } else {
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

          if (f0 >= fMin && f0 <= fMax) {
            const x0 = pad.l + ((f0 - fMin) / (fMax - fMin)) * plotW;
            ctx.setLineDash([5, 4]); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(x0, pad.t); ctx.lineTo(x0, pad.t + plotH); ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = '#38bdf8'; ctx.font = '700 11px JetBrains Mono, monospace';
            ctx.fillText(`f0=${f0.toFixed(1)}Hz`, Math.min(x0 + 6, W - 95), pad.t + 16);
          }
          const curX = pad.l + ((freqHz - fMin) / (fMax - fMin)) * plotW;
          const curY = pad.t + plotH - (iRmsMa / (iMaxRes * 1.12)) * plotH;
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath(); ctx.arc(curX, curY, 6, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = pal.muted; ctx.font = '10.5px JetBrains Mono, monospace';
        ctx.fillText('40Hz', pad.l, pad.t + plotH + 14);
        ctx.fillText('1200Hz', pad.l + plotW - 42, pad.t + plotH + 14);
        ctx.font = '12px Plus Jakarta Sans, sans-serif';
        ctx.fillText('Frequency f (40 Hz -> 1200 Hz)', pad.l + 60, H - 8);
      } else if (wireMode || mode === 'ohms-dc') {
        const livePlot = wireMode ? circuitVerified : (rcTrainer ? rcTrainer.isRunning() : false);
        const maxI = Math.max(10, (30 / m.rEq) * 1000 * 1.15);
        const endI = (vs / m.rEq) * 1000;
        const x1 = pad.l, y1 = pad.t + plotH;
        const x2 = pad.l + plotW * (vs / 30);
        const y2 = pad.t + plotH - (endI / maxI) * plotH;

        if (!livePlot) {
          ZCOER.bench.drawLockedPlot(ctx, W, H, pal, 'V-I Curve Locked (0 Connections / Circuit Open)', 'Follow Step 1..N above to connect all terminals & click Check Connection to plot.');
        } else {
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, Math.max(pad.t, y2)); ctx.stroke();
          ctx.fillStyle = '#10b981'; ctx.beginPath(); ctx.arc(x2, Math.max(pad.t, y2), 6, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = pal.fg; ctx.font = '600 12px JetBrains Mono, monospace';
          ctx.fillText(`(${vs} V, ${endI.toFixed(2)} mA)`, Math.min(x2 + 10, W - 150), Math.max(pad.t + 18, y2));

          plottedPoints.forEach((pt) => {
            const px = pad.l + plotW * (pt.v / 30);
            const py = pad.t + plotH - (pt.iMa / maxI) * plotH;
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath(); ctx.arc(px, Math.max(pad.t, py), 5, 0, Math.PI * 2); ctx.fill();
          });
        }

        ctx.fillStyle = pal.muted; ctx.font = '10.5px JetBrains Mono, monospace';
        ctx.fillText('0V', pad.l, pad.t + plotH + 14);
        ctx.fillText('15V', pad.l + plotW * 0.5 - 10, pad.t + plotH + 14);
        ctx.fillText('30V', pad.l + plotW - 22, pad.t + plotH + 14);
        ctx.fillText(`${maxI.toFixed(0)}mA`, 4, pad.t + 10);
        ctx.font = '12px Plus Jakarta Sans, sans-serif';
        ctx.fillText(`DC Supply Sweep V_s (0 -> 30 V) | R_eq = ${m.rEq.toFixed(1)} Ohm`, pad.l + 55, H - 8);
      } else {
        const live = rcTrainer ? rcTrainer.isRunning() : false;
        if (!live) {
          ZCOER.bench.drawLockedPlot(ctx, W, H, pal, 'RC Transient Scope Unpowered', 'Follow Step 1..3 above (1↔2, 3↔4, 5↔6), Check Connections & Start to plot.');
        } else {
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
          ctx.fillStyle = pal.muted; ctx.font = '12px Plus Jakarta Sans, sans-serif';
          ctx.fillText('1 tau (63.2%)', xTau + 6, pad.t + 16);
        }
        ctx.fillStyle = pal.muted; ctx.font = '12px Plus Jakarta Sans, sans-serif';
        ctx.fillText('Time t (0 -> 5 tau)', pad.l, H - 10);
      }
      if (rcTrainer) rcTrainer.updateArt();
    }

    const switchMode = (nextMode) => {
      mode = nextMode;
      wires = [];
      selectedPin = null;
      circuitVerified = false;
      plottedPoints = [];
      statusMsg = 'Click two numbered terminals (e.g., L1 then L3) to draw jumper wires, then press Check Connection.';
      statusKind = 'info';
      setupNonWireTrainer();
      draw();
    };

    container.querySelectorAll('[data-elec-sub]').forEach((btn) => {
      btn.addEventListener('click', () => switchMode(btn.getAttribute('data-elec-sub')));
    });
    container.querySelector('#vsSlider').addEventListener('input', (e) => { vs = Number(e.target.value); container.querySelector('#vsVal').textContent = `${vs} V`; draw(); });
    container.querySelector('#rSlider').addEventListener('input', (e) => { rOhm = Number(e.target.value); container.querySelector('#rVal').textContent = `${rOhm} Ohm`; draw(); });
    container.querySelector('#r2Slider').addEventListener('input', (e) => { r2Ohm = Number(e.target.value); container.querySelector('#r2Val').textContent = `${r2Ohm} Ohm`; draw(); });
    container.querySelector('#cSlider').addEventListener('input', (e) => { cUf = Number(e.target.value); container.querySelector('#cVal').textContent = `${cUf} uF`; draw(); });
    container.querySelector('#lSlider').addEventListener('input', (e) => { lMh = Number(e.target.value); container.querySelector('#lVal').textContent = `${lMh} mH`; draw(); });
    container.querySelector('#fSlider').addEventListener('input', (e) => { freqHz = Number(e.target.value); container.querySelector('#fVal').textContent = `${freqHz} Hz`; draw(); });

    container.querySelector('#checkWireBtn').addEventListener('click', () => {
      const res = verifyWiring();
      circuitVerified = res.ok;
      statusMsg = res.msg;
      statusKind = res.ok ? 'ok' : 'err';
      draw();
    });

    container.querySelector('#autoWireBtn').addEventListener('click', () => {
      const topo = TOPOLOGIES[mode];
      if (!topo) return;
      wires = topo.canonical.map(([a, b], idx) => ({ a, b, color: WIRE_COLORS[idx % WIRE_COLORS.length] }));
      selectedPin = null;
      const res = verifyWiring();
      circuitVerified = res.ok;
      statusMsg = res.msg;
      statusKind = 'ok';
      draw();
    });

    container.querySelector('#clearWireBtn').addEventListener('click', () => {
      wires = [];
      selectedPin = null;
      circuitVerified = false;
      plottedPoints = [];
      statusMsg = 'All jumper wires cleared. Click terminals to reconnect circuit.';
      statusKind = 'info';
      draw();
    });

    setupNonWireTrainer();
    draw();
    return ZCOER.canvas.bindLifecycle(draw);
  };
})(window);
