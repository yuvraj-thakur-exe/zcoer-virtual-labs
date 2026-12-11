/**
 * Simulation 2: Digital Logic Gates, Full Adder, 4:1 MUX & Timing Waveform Strip
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  const GATES = {
    AND: { label: 'AND Gate (IC 7408)', expr: 'Y = A . B', inputs: 2, outLabels: ['Output Y'], fn: (a, b) => [a & b] },
    OR: { label: 'OR Gate (IC 7432)', expr: 'Y = A + B', inputs: 2, outLabels: ['Output Y'], fn: (a, b) => [a | b] },
    NOT: { label: "NOT Inverter (IC 7404)", expr: "Y = A'", inputs: 1, outLabels: ['Output Y'], fn: (a) => [a ? 0 : 1] },
    NAND: { label: 'NAND Universal (IC 7400)', expr: "Y = (A . B)'", inputs: 2, outLabels: ['Output Y'], fn: (a, b) => [(a & b) ? 0 : 1] },
    NOR: { label: 'NOR Universal (IC 7402)', expr: "Y = (A + B)'", inputs: 2, outLabels: ['Output Y'], fn: (a, b) => [(a | b) ? 0 : 1] },
    XOR: { label: 'XOR Gate (IC 7486)', expr: 'Y = A (+) B', inputs: 2, outLabels: ['Output Y'], fn: (a, b) => [a ^ b] },
    XNOR: { label: 'XNOR Gate', expr: "Y = (A (+) B)'", inputs: 2, outLabels: ['Output Y'], fn: (a, b) => [(a ^ b) ? 0 : 1] },
    HALF_ADDER: { label: 'Half Adder (Comb.)', expr: 'S = A (+) B, Cout = A . B', inputs: 2, outLabels: ['Sum (S)', 'Carry (C)'], fn: (a, b) => [a ^ b, a & b] },
    FULL_ADDER: { label: 'Full Adder (3-Input)', expr: 'S = A (+) B (+) Cin, Cout = AB + Cin(A (+) B)', inputs: 3, outLabels: ['Sum (S)', 'Cout'], fn: (a, b, c) => [a ^ b ^ c, (a & b) | (c & (a ^ b))] },
    MUX_4TO1: { label: '4:1 Multiplexer (IC 74153)', expr: 'Y = S1\'S0\'D0 + S1\'S0D1 + S1S0\'D2 + S1S0D3 (D=[0,1,1,0])', inputs: 2, isMux: true, dataVec: [0, 1, 1, 0], outLabels: ['MUX Y'], fn: (s1, s0) => [[0, 1, 1, 0][(s1 << 1) | s0]] }
  };

  ZCOER.simulations.logicGates = function (container, onLog, initPreset) {
    let gateKey = (initPreset && GATES[initPreset.gate]) ? initPreset.gate : 'FULL_ADDER', inA = 0, inB = 0, inC = 0;
    const history = [];

    function pushWave() {
      const g = GATES[gateKey];
      const outs = g.fn(inA, inB, inC);
      history.push({ a: inA, b: inB, c: inC, y: outs[0], y2: outs[1] || 0 });
      if (history.length > 14) history.shift();
    }

    container.innerHTML = `
      <div class="sim-shell">
        <div class="sim-controls">
          <div class="sim-group">
            <label class="sim-label-row" for="gateSelect"><span>Digital Module / IC</span></label>
            <select id="gateSelect" class="select">
              ${Object.entries(GATES).map(([k, g]) => `<option value="${k}" ${k === gateKey ? 'selected' : ''}>${g.label}</option>`).join('')}
            </select>
          </div>
          <div class="sim-group">
            <span class="sim-label-row"><span>Input Switches</span></span>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button id="toggleA" type="button" class="logic-toggle">A = 0</button>
              <button id="toggleB" type="button" class="logic-toggle">B = 0</button>
              <button id="toggleC" type="button" class="logic-toggle" style="display:none;">Cin = 0</button>
            </div>
          </div>
          <div class="sim-group">
            <span class="sim-label-row"><span>Boolean Equation</span></span>
            <div id="gateExpr" class="formula-box" style="margin:0; font-size:12.5px;"></div>
          </div>
          <button id="gateLogBtn" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Log Current State</button>
          <button id="gateLogAll" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('checkCircle', 14)} Log Complete Truth Table</button>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div class="tel-label" id="telALabel">Input A</div><div id="telA" class="tel-val">0</div></div>
            <div class="tel-cell"><div class="tel-label" id="telBLabel">Input B</div><div id="telB" class="tel-val">0</div></div>
            <div class="tel-cell" id="telCWrap" style="display:none;"><div class="tel-label">Cin</div><div id="telC" class="tel-val">0</div></div>
            <div class="tel-cell"><div class="tel-label" id="telOut1Label">Output Y</div><div id="telOut1" class="tel-val">0</div></div>
            <div class="tel-cell" id="telOut2Wrap" style="display:none;"><div class="tel-label" id="telOut2Label">Carry</div><div id="telOut2" class="tel-val">0</div></div>
          </div>

          <div class="grid-2" style="gap:14px;">
            <div class="sim-card bg-blueprint">
              <div class="sim-card-head"><strong id="gateTitle" style="font-size:14px;">Gate Schematic</strong><span class="badge badge-primary">Live Signal</span></div>
              <div id="gateSvg"></div>
            </div>
            <div class="sim-card">
              <div class="sim-card-head"><strong style="font-size:14px;">Live Truth Table</strong><span class="badge badge-accent">Auto-Matched</span></div>
              <div id="gateTruthTable" style="max-height:260px; overflow-y:auto;"></div>
            </div>
          </div>

          <div class="sim-card">
            <div class="sim-card-head"><strong style="font-size:14px;">Logic Timing Waveform Analyzer</strong><span class="badge badge-success">State History</span></div>
            <canvas id="gateWaveCanvas" class="sim-canvas" style="height:150px;"></canvas>
          </div>
        </div>
      </div>
    `;

    const toggleA = container.querySelector('#toggleA');
    const toggleB = container.querySelector('#toggleB');
    const toggleC = container.querySelector('#toggleC');
    const waveCanvas = container.querySelector('#gateWaveCanvas');
    const wire = (b) => (b ? 'var(--success)' : 'var(--border-strong)');

    function drawTimingWaveform() {
      const { ctx, W, H, isDark } = ZCOER.canvas.setup(waveCanvas, 700, 150);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);

      const g = GATES[gateKey];
      const channels = [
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
        ctx.font = '700 11px Cascadia Mono, monospace';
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

    function render() {
      const g = GATES[gateKey];
      const outs = g.fn(inA, inB, inC);
      const y = outs[0], carry = outs[1];

      toggleA.textContent = `${g.isMux ? 'S1' : 'A'} = ${inA}`;
      toggleA.className = `logic-toggle ${inA ? 'is-high' : ''}`;
      toggleB.textContent = `${g.isMux ? 'S0' : 'B'} = ${inB}`;
      toggleB.className = `logic-toggle ${inB ? 'is-high' : ''}`;
      toggleB.style.display = g.inputs >= 2 ? 'inline-flex' : 'none';
      toggleC.textContent = `Cin = ${inC}`;
      toggleC.className = `logic-toggle ${inC ? 'is-high' : ''}`;
      toggleC.style.display = g.inputs === 3 ? 'inline-flex' : 'none';

      container.querySelector('#gateExpr').textContent = g.expr;
      container.querySelector('#gateTitle').textContent = g.label;
      container.querySelector('#telALabel').textContent = g.isMux ? 'Select S1' : 'Input A';
      container.querySelector('#telBLabel').textContent = g.isMux ? 'Select S0' : 'Input B';
      container.querySelector('#telA').textContent = inA ? '1 (HIGH)' : '0 (LOW)';
      container.querySelector('#telB').textContent = g.inputs < 2 ? 'N/A' : (inB ? '1 (HIGH)' : '0 (LOW)');
      container.querySelector('#telCWrap').style.display = g.inputs === 3 ? 'block' : 'none';
      container.querySelector('#telC').textContent = inC ? '1 (HIGH)' : '0 (LOW)';
      container.querySelector('#telOut1Label').textContent = g.outLabels[0];
      container.querySelector('#telOut1').textContent = y ? '1 (HIGH)' : '0 (LOW)';

      const tel2Wrap = container.querySelector('#telOut2Wrap');
      if (g.outLabels.length > 1) {
        tel2Wrap.style.display = 'block';
        container.querySelector('#telOut2Label').textContent = g.outLabels[1];
        container.querySelector('#telOut2').textContent = carry ? '1 (HIGH)' : '0 (LOW)';
      } else tel2Wrap.style.display = 'none';

      container.querySelector('#gateSvg').innerHTML = `
        <svg viewBox="0 0 360 165" width="100%" height="156">
          <line x1="28" y1="52" x2="122" y2="52" stroke="${wire(inA)}" stroke-width="4" stroke-linecap="round"/>
          <text x="12" y="56" fill="var(--ink)" font-size="12" font-weight="700">${g.isMux ? 'S1' : 'A'}=${inA}</text>
          ${g.inputs >= 2 ? `<line x1="28" y1="86" x2="122" y2="86" stroke="${wire(inB)}" stroke-width="4" stroke-linecap="round"/>
          <text x="12" y="90" fill="var(--ink)" font-size="12" font-weight="700">${g.isMux ? 'S0' : 'B'}=${inB}</text>` : ''}
          ${g.inputs === 3 ? `<line x1="28" y1="120" x2="122" y2="120" stroke="${wire(inC)}" stroke-width="4" stroke-linecap="round"/>
          <text x="10" y="124" fill="var(--ink)" font-size="12" font-weight="700">Cin=${inC}</text>` : ''}
          <rect x="122" y="34" width="114" height="102" rx="14" fill="var(--glass-bg-strong)" stroke="var(--primary)" stroke-width="2.5"/>
          <text x="179" y="84" text-anchor="middle" fill="var(--primary)" font-size="13" font-weight="800">${gateKey.replace('_', ' ')}</text>
          <text x="179" y="103" text-anchor="middle" fill="var(--muted)" font-size="10.5">${g.isMux ? `Sel D${(inA << 1) | inB}` : 'CMOS Logic'}</text>
          <line x1="236" y1="74" x2="310" y2="74" stroke="${wire(y)}" stroke-width="4" stroke-linecap="round"/>
          <circle cx="326" cy="74" r="14" fill="${y ? 'var(--success)' : 'var(--bg-subtle)'}" stroke="${wire(y)}" stroke-width="2.5"/>
          <text x="326" y="78" text-anchor="middle" fill="${y ? '#ffffff' : 'var(--muted)'}" font-size="12" font-weight="700">${y}</text>
          ${g.outLabels.length > 1 ? `
            <line x1="236" y1="112" x2="310" y2="112" stroke="${wire(carry)}" stroke-width="4" stroke-linecap="round"/>
            <circle cx="326" cy="112" r="14" fill="${carry ? 'var(--success)' : 'var(--bg-subtle)'}" stroke="${wire(carry)}" stroke-width="2.5"/>
            <text x="326" y="116" text-anchor="middle" fill="${carry ? '#ffffff' : 'var(--muted)'}" font-size="12" font-weight="700">${carry}</text>
          ` : ''}
        </svg>
      `;

      let combos = [];
      if (g.inputs === 1) combos = [[0], [1]];
      else if (g.inputs === 2) combos = [[0, 0], [0, 1], [1, 0], [1, 1]];
      else combos = [[0,0,0],[0,0,1],[0,1,0],[0,1,1],[1,0,0],[1,0,1],[1,1,0],[1,1,1]];

      container.querySelector('#gateTruthTable').innerHTML = `
        <div class="table-wrap">
          <table class="data-table mono tnum">
            <thead><tr>
              <th>${g.isMux ? 'S1' : 'A'}</th>
              ${g.inputs >= 2 ? `<th>${g.isMux ? 'S0' : 'B'}</th>` : ''}
              ${g.inputs === 3 ? '<th>Cin</th>' : ''}
              <th>${g.outLabels[0]}</th>
              ${g.outLabels.length > 1 ? `<th>${g.outLabels[1]}</th>` : ''}
            </tr></thead>
            <tbody>
              ${combos.map((vec) => {
                const a = vec[0], b = vec[1] || 0, c = vec[2] || 0;
                const res = g.fn(a, b, c);
                const match = a === inA && (g.inputs < 2 || b === inB) && (g.inputs < 3 || c === inC);
                return `<tr class="${match ? 'tt-row-active' : ''}">
                  <td>${a}</td>
                  ${g.inputs >= 2 ? `<td>${b}</td>` : ''}
                  ${g.inputs === 3 ? `<td>${c}</td>` : ''}
                  <td>${res[0]}</td>
                  ${g.outLabels.length > 1 ? `<td>${res[1]}</td>` : ''}
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;

      drawTimingWaveform();
    }

    container.querySelector('#gateSelect').addEventListener('change', (e) => {
      gateKey = e.target.value; inA = 0; inB = 0; inC = 0; history.length = 0; pushWave(); render();
    });
    toggleA.addEventListener('click', () => { inA = inA ? 0 : 1; pushWave(); render(); });
    toggleB.addEventListener('click', () => { inB = inB ? 0 : 1; pushWave(); render(); });
    toggleC.addEventListener('click', () => { inC = inC ? 0 : 1; pushWave(); render(); });
    container.querySelector('#gateLogBtn').addEventListener('click', () => {
      const g = GATES[gateKey], outs = g.fn(inA, inB, inC);
      if (onLog) onLog({
        Gate: gateKey,
        Inputs: g.inputs === 1 ? `A=${inA}` : (g.inputs === 2 ? `A=${inA}, B=${inB}` : `A=${inA}, B=${inB}, Cin=${inC}`),
        Output: g.outLabels.length > 1 ? `S=${outs[0]}, C=${outs[1]}` : outs[0]
      });
    });
    container.querySelector('#gateLogAll').addEventListener('click', () => {
      const g = GATES[gateKey];
      const combos = g.inputs === 1 ? [[0], [1]] : (g.inputs === 2 ? [[0, 0], [0, 1], [1, 0], [1, 1]] : [[0,0,0],[0,0,1],[0,1,0],[0,1,1],[1,0,0],[1,0,1],[1,1,0],[1,1,1]]);
      combos.forEach((v) => {
        const res = g.fn(v[0], v[1] || 0, v[2] || 0);
        if (onLog) onLog({ Gate: gateKey, Inputs: v.join(','), Output: res.join(', C=') });
      });
    });

    pushWave();
    render();
    const onTheme = () => drawTimingWaveform();
    global.addEventListener('zcoer-theme-changed', onTheme);
    return () => global.removeEventListener('zcoer-theme-changed', onTheme);
  };
})(window);
