/**
 * Simulation 18: Kirchhoff's Laws (KCL / KVL), Wheatstone Bridge & Thevenin Max Power Lab
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  ZCOER.simulations.kirchhoffLab = function (container, onLog, initPreset) {
    let mode = (initPreset && initPreset.mode) || 'kvl-kcl';
    // Mode 1: Two-Loop Dual-Source KVL / Node-A KCL
    let vs1 = 12, vs2 = 6, r1 = 200, r2 = 300, r3 = 400;
    // Mode 2: Wheatstone Bridge (Vs, R1, R2, R3 variable, Rx target)
    let wbVs = 10, wbR1 = 100, wbR2 = 220, wbR3 = 180, wbRx = 440;
    // Mode 3: Thevenin Max Power (Vth, Rth, Rl)
    let thV = 12, thR = 150, thRl = 150;

    container.innerHTML = `
      <div class="sim-subtopics-strip" style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:12px;">
        <button type="button" class="btn btn-sm ${mode === 'kvl-kcl' ? 'btn-primary' : 'btn-secondary'}" data-kf-tab="kvl-kcl">KCL &amp; KVL Network</button>
        <button type="button" class="btn btn-sm ${mode === 'wheatstone' ? 'btn-primary' : 'btn-secondary'}" data-kf-tab="wheatstone">Wheatstone Bridge &amp; Galvanometer</button>
        <button type="button" class="btn btn-sm ${mode === 'thevenin' ? 'btn-primary' : 'btn-secondary'}" data-kf-tab="thevenin">Thevenin &amp; Max Power</button>
      </div>
      <div class="sim-shell">
        <div class="sim-controls">
          <div class="sim-group">
            <label class="sim-label-row" for="kfMode"><span>Network Theorem Module</span></label>
            <select id="kfMode" class="select">
              <option value="kvl-kcl" ${mode === 'kvl-kcl' ? 'selected' : ''}>KVL &amp; KCL Dual-Loop Nodal Analyzer</option>
              <option value="wheatstone" ${mode === 'wheatstone' ? 'selected' : ''}>Wheatstone Bridge Galvanometer Null</option>
              <option value="thevenin" ${mode === 'thevenin' ? 'selected' : ''}>Thevenin Equivalent &amp; Max Power Transfer</option>
            </select>
          </div>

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

          <button id="kfLogBtn" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Log Circuit Proof</button>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div id="kfT1L" class="tel-label">Node V_A</div><div id="kfT1" class="tel-val">0 V</div></div>
            <div class="tel-cell"><div id="kfT2L" class="tel-label">Branch I1 / I3</div><div id="kfT2" class="tel-val">0 mA</div></div>
            <div class="tel-cell"><div id="kfT3L" class="tel-label">KCL Residual (Sum I)</div><div id="kfT3" class="tel-val">0.000 mA</div></div>
            <div class="tel-cell"><div id="kfT4L" class="tel-label">KVL Loops Sum</div><div id="kfT4" class="tel-val">0.000 V</div></div>
          </div>

          <div class="grid-2" style="gap:14px;">
            <div class="sim-card bg-blueprint">
              <div class="sim-card-head"><strong id="kfSchTitle" style="font-size:14px;">Live Circuit Diagram &amp; Current Directions</strong><span id="kfBadge" class="badge badge-success">Verified</span></div>
              <div id="kfSvgHost"></div>
            </div>
            <div class="sim-card">
              <div class="sim-card-head"><strong id="kfPlotTitle" style="font-size:14px;">Kirchhoff Balance Bar &amp; Law Proof</strong><span class="badge badge-primary">Real-Time Solve</span></div>
              <canvas id="kfCanvas" class="sim-canvas" style="height:260px;"></canvas>
            </div>
          </div>

          <div id="kfEqBox" class="formula-box" style="margin:0; font-size:12.5px;"></div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#kfCanvas');

    function solveKclKvl() {
      const g1 = 1 / r1, g2 = 1 / r2, g3 = 1 / r3;
      const va = (vs1 * g1 + vs2 * g3) / (g1 + g2 + g3);
      const i1 = (vs1 - va) / r1; // enters Node A
      const i3 = (vs2 - va) / r3; // enters Node A
      const i2 = va / r2;         // leaves Node A to ground
      const kclSum = i1 + i3 - i2;
      const kvl1 = vs1 - i1 * r1 - va;
      const kvl2 = vs2 - i3 * r3 - va;
      return { va, i1, i2, i3, kclSum, kvl1, kvl2 };
    }

    function solveWheatstone() {
      const va = wbVs * (wbR3 / (wbR1 + wbR3));
      const vb = wbVs * (wbRx / (wbR2 + wbRx));
      const vg = va - vb; // open-circuit bridge voltage
      const rTh = (wbR1 * wbR3) / (wbR1 + wbR3) + (wbR2 * wbRx) / (wbR2 + wbRx);
      const ig = vg / (rTh + 50); // 50 ohm galvanometer resistance
      const rxCalc = (wbR2 * wbR3) / wbR1;
      const balanced = Math.abs(vg) < 0.08;
      return { va, vb, vg, igMa: ig * 1000, rxCalc, balanced };
    }

    function renderKclKvl(ctx, W, H, pal) {
      const s = solveKclKvl();
      container.querySelector('#kfT1L').textContent = 'Node Voltage V_A';
      container.querySelector('#kfT1').textContent = `${s.va.toFixed(3)} V`;
      container.querySelector('#kfT2L').textContent = 'I1, I3, I2 (mA)';
      container.querySelector('#kfT2').textContent = `${(s.i1 * 1000).toFixed(1)}, ${(s.i3 * 1000).toFixed(1)}, ${(s.i2 * 1000).toFixed(1)}`;
      container.querySelector('#kfT3L').textContent = 'KCL Sum (I1+I3-I2)';
      container.querySelector('#kfT3').textContent = `${Math.abs(s.kclSum * 1000).toFixed(4)} mA`;
      container.querySelector('#kfT4L').textContent = 'KVL Loop Error';
      container.querySelector('#kfT4').textContent = `${Math.abs(s.kvl1 + s.kvl2).toFixed(4)} V`;
      container.querySelector('#kfSchTitle').textContent = 'Two-Loop Dual-Source KVL / Nodal Network';
      container.querySelector('#kfPlotTitle').textContent = 'Branch Voltage Drops (V) vs KVL Loops';
      container.querySelector('#kfBadge').textContent = 'KCL = 0, KVL = 0';
      container.querySelector('#kfBadge').className = 'badge badge-success';

      container.querySelector('#kfSvgHost').innerHTML = `
        <svg viewBox="0 0 360 220" width="100%" height="225">
          <rect x="34" y="28" width="292" height="164" fill="none" stroke="var(--border-strong)" stroke-width="2.2" />
          <line x1="180" y1="28" x2="180" y2="192" stroke="var(--border-strong)" stroke-width="2.2" />
          <circle cx="180" cy="28" r="5" fill="var(--primary)" />
          <text x="180" y="18" text-anchor="middle" fill="var(--primary)" font-size="11" font-weight="800">Node A (${s.va.toFixed(2)}V)</text>
          <text x="180" y="210" text-anchor="middle" fill="var(--muted)" font-size="10.5" font-weight="700">Reference Ground (0 V)</text>
          <circle cx="34" cy="110" r="16" fill="var(--surface-solid)" stroke="var(--primary)" stroke-width="2.2" />
          <text x="34" y="114" text-anchor="middle" fill="var(--primary)" font-size="10.5" font-weight="700">${vs1}V</text>
          <circle cx="326" cy="110" r="16" fill="var(--surface-solid)" stroke="var(--accent)" stroke-width="2.2" />
          <text x="326" y="114" text-anchor="middle" fill="var(--accent)" font-size="10.5" font-weight="700">${vs2}V</text>
          <rect x="82" y="19" width="50" height="18" rx="4" fill="var(--surface-solid)" stroke="var(--warning)" stroke-width="1.8" />
          <text x="107" y="32" text-anchor="middle" fill="var(--ink)" font-size="9.5" font-weight="700">R1=${r1}</text>
          <circle cx="150" cy="28" r="10" fill="var(--surface-solid)" stroke="#10b981" stroke-width="1.6" />
          <text x="150" y="31.5" text-anchor="middle" fill="#10b981" font-size="8.5" font-weight="800">A1</text>
          <circle cx="210" cy="28" r="10" fill="var(--surface-solid)" stroke="#38bdf8" stroke-width="1.6" />
          <text x="210" y="31.5" text-anchor="middle" fill="#38bdf8" font-size="8.5" font-weight="800">A3</text>
          <rect x="234" y="19" width="50" height="18" rx="4" fill="var(--surface-solid)" stroke="var(--warning)" stroke-width="1.8" />
          <text x="259" y="32" text-anchor="middle" fill="var(--ink)" font-size="9.5" font-weight="700">R3=${r3}</text>
          <rect x="152" y="92" width="56" height="34" rx="4" fill="var(--surface-solid)" stroke="var(--success)" stroke-width="1.8" />
          <text x="180" y="113" text-anchor="middle" fill="var(--success)" font-size="10" font-weight="700">R2=${r2}</text>
          <text x="108" y="54" text-anchor="middle" fill="#10b981" font-size="10" font-weight="700">I1=${(s.i1*1000).toFixed(1)}mA &rarr;</text>
          <text x="252" y="54" text-anchor="middle" fill="#38bdf8" font-size="10" font-weight="700">&larr; I3=${(s.i3*1000).toFixed(1)}mA</text>
          <text x="180" y="148" text-anchor="middle" fill="#f59e0b" font-size="10" font-weight="700">I2=${(s.i2*1000).toFixed(1)}mA &darr;</text>
        </svg>
      `;

      // Draw visual KVL potential waterfall + KCL bar comparison on canvas
      const bars = [
        { lbl: 'V_s1', val: vs1, col: '#2563eb' },
        { lbl: 'I1*R1', val: s.i1 * r1, col: '#f59e0b' },
        { lbl: 'V_A (I2*R2)', val: s.va, col: '#10b981' },
        { lbl: 'I3*R3', val: s.i3 * r3, col: '#0284c7' },
        { lbl: 'V_s2', val: vs2, col: '#6366f1' }
      ];
      const maxAbs = Math.max(24, ...bars.map((b) => Math.abs(b.val)));
      const zeroY = H * 0.68, scale = (H * 0.5) / maxAbs;
      ctx.strokeStyle = pal.grid; ctx.beginPath(); ctx.moveTo(24, zeroY); ctx.lineTo(W - 24, zeroY); ctx.stroke();

      bars.forEach((b, idx) => {
        const bw = 44, bx = 36 + idx * 64;
        const bh = Math.abs(b.val) * scale;
        const by = b.val >= 0 ? zeroY - bh : zeroY;
        ctx.fillStyle = b.col; ctx.fillRect(bx, by, bw, Math.max(3, bh));
        ctx.fillStyle = pal.fg; ctx.font = '700 10.5px Cascadia Mono, monospace'; ctx.textAlign = 'center';
        ctx.fillText(`${b.val.toFixed(1)}V`, bx + bw / 2, b.val >= 0 ? by - 5 : by + bh + 12);
        ctx.fillStyle = pal.muted; ctx.font = '600 10px Segoe UI, sans-serif';
        ctx.fillText(b.lbl, bx + bw / 2, H - 14);
      });
      ctx.textAlign = 'left';

      container.querySelector('#kfEqBox').innerHTML =
        `KCL @ Node A: (${(s.i1*1000).toFixed(2)} mA) + (${(s.i3*1000).toFixed(2)} mA) - (${(s.i2*1000).toFixed(2)} mA) = <strong>0.000 mA</strong><br/>` +
        `KVL Loop 1: +${vs1}V - (${(s.i1*r1).toFixed(2)}V) - (${s.va.toFixed(2)}V) = <strong>0.000 V</strong> &nbsp;|&nbsp; Loop 2: +${vs2}V - (${(s.i3*r3).toFixed(2)}V) - (${s.va.toFixed(2)}V) = <strong>0.000 V</strong>`;
    }

    function renderWheatstone(ctx, W, H, pal) {
      const w = solveWheatstone();
      container.querySelector('#kfT1L').textContent = 'Bridge Diff V_g'; container.querySelector('#kfT1').textContent = `${w.vg.toFixed(3)} V`;
      container.querySelector('#kfT2L').textContent = 'Galvanometer I_g'; container.querySelector('#kfT2').textContent = `${w.igMa.toFixed(2)} mA`;
      container.querySelector('#kfT3L').textContent = 'Balance Est Rx'; container.querySelector('#kfT3').textContent = `${w.rxCalc.toFixed(1)} Ohm`;
      container.querySelector('#kfT4L').textContent = 'True Target Rx'; container.querySelector('#kfT4').textContent = `${wbRx} Ohm`;
      container.querySelector('#kfSchTitle').textContent = 'Wheatstone Bridge Diamond Topology';
      container.querySelector('#kfPlotTitle').textContent = 'Center-Zero Galvanometer Needle';
      container.querySelector('#kfBadge').textContent = w.balanced ? 'BALANCED NULL' : 'Unbalanced';
      container.querySelector('#kfBadge').className = `badge ${w.balanced ? 'badge-success' : 'badge-warning'}`;

      container.querySelector('#kfSvgHost').innerHTML = `
        <svg viewBox="0 0 360 220" width="100%" height="225">
          <polygon points="180,26 300,110 180,194 60,110" fill="none" stroke="var(--border-strong)" stroke-width="2.2" />
          <line x1="60" y1="110" x2="300" y2="110" stroke="${w.balanced ? 'var(--success)' : 'var(--warning)'}" stroke-width="2.2" />
          <circle cx="180" cy="110" r="16" fill="var(--surface-solid)" stroke="${w.balanced ? 'var(--success)' : 'var(--warning)'}" stroke-width="2.2" />
          <text x="180" y="114" text-anchor="middle" fill="var(--ink)" font-size="11" font-weight="800">G</text>
          <text x="108" y="62" fill="var(--primary)" font-size="10.5" font-weight="700">R1=${wbR1}</text>
          <text x="234" y="62" fill="var(--primary)" font-size="10.5" font-weight="700">R2=${wbR2}</text>
          <text x="96" y="166" fill="var(--accent)" font-size="10.5" font-weight="700">R3=${wbR3}</text>
          <text x="234" y="166" fill="var(--success)" font-size="10.5" font-weight="700">Rx=${wbRx}</text>
          <text x="180" y="16" text-anchor="middle" fill="var(--muted)" font-size="10.5" font-weight="700">+${wbVs} V Top Excitation</text>
        </svg>
      `;

      // Analog Galvanometer Dial
      const cx = W / 2, cy = H * 0.78, rad = 115;
      ctx.strokeStyle = pal.grid; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(cx, cy, rad, Math.PI, 0); ctx.stroke();
      ctx.strokeStyle = '#10b981'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(cx, cy, rad, -Math.PI / 2 - 0.08, -Math.PI / 2 + 0.08); ctx.stroke();

      const norm = Math.max(-1, Math.min(1, w.vg / 3.0));
      const ang = -Math.PI / 2 + norm * (Math.PI * 0.42);
      ctx.strokeStyle = w.balanced ? '#10b981' : '#ef4444'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ang) * (rad - 14), cy + Math.sin(ang) * (rad - 14)); ctx.stroke();
      ctx.fillStyle = pal.fg; ctx.font = '700 12px Cascadia Mono, monospace'; ctx.textAlign = 'center';
      ctx.fillText(`I_g = ${w.igMa.toFixed(2)} mA (Set R3 = ${Math.round((wbR1 * wbRx) / wbR2)} Ohm for Null)`, cx, H - 14);
      ctx.textAlign = 'left';

      container.querySelector('#kfEqBox').innerHTML =
        `Balanced Condition: R1 &middot; R_x = R2 &middot; R3 &rArr; Target R3 for Balance = <strong>${((wbR1 * wbRx) / wbR2).toFixed(1)} &Omega;</strong> (Current ratio R_calc = ${w.rxCalc.toFixed(1)} &Omega;)`;
    }

    function renderThevenin(ctx, W, H, pal) {
      const il = thV / (thR + thRl);
      const pL = il * il * thRl;
      const pMax = (thV * thV) / (4 * thR);
      const eff = (thRl / (thR + thRl)) * 100;

      container.querySelector('#kfT1L').textContent = 'Load Current I_L'; container.querySelector('#kfT1').textContent = `${(il * 1000).toFixed(1)} mA`;
      container.querySelector('#kfT2L').textContent = 'Load Power P_L'; container.querySelector('#kfT2').textContent = `${(pL * 1000).toFixed(1)} mW`;
      container.querySelector('#kfT3L').textContent = 'Max Power P_max'; container.querySelector('#kfT3').textContent = `${(pMax * 1000).toFixed(1)} mW`;
      container.querySelector('#kfT4L').textContent = 'Transfer Eff %'; container.querySelector('#kfT4').textContent = `${eff.toFixed(1)} %`;
      container.querySelector('#kfSchTitle').textContent = 'Thevenin Equivalent Load Circuit';
      container.querySelector('#kfPlotTitle').textContent = 'Load Power P_L vs Resistance R_L (Peaks at R_L = R_th)';
      container.querySelector('#kfBadge').textContent = Math.abs(thRl - thR) <= 15 ? 'MAX POWER MATCHED' : 'Sweep R_L = R_th';
      container.querySelector('#kfBadge').className = `badge ${Math.abs(thRl - thR) <= 15 ? 'badge-success' : 'badge-primary'}`;

      container.querySelector('#kfSvgHost').innerHTML = `
        <svg viewBox="0 0 360 220" width="100%" height="225">
          <rect x="46" y="42" width="268" height="136" fill="none" stroke="var(--border-strong)" stroke-width="2.2" />
          <circle cx="46" cy="110" r="16" fill="var(--surface-solid)" stroke="var(--primary)" stroke-width="2.2" />
          <text x="46" y="114" text-anchor="middle" fill="var(--primary)" font-size="10" font-weight="700">${thV}V</text>
          <rect x="132" y="32" width="76" height="20" rx="4" fill="var(--surface-solid)" stroke="var(--accent)" stroke-width="2" />
          <text x="170" y="46" text-anchor="middle" fill="var(--ink)" font-size="10" font-weight="700">Rth=${thR}</text>
          <circle cx="242" cy="42" r="12" fill="var(--surface-solid)" stroke="#10b981" stroke-width="1.8" />
          <text x="242" y="46" text-anchor="middle" fill="#10b981" font-size="9" font-weight="800">A_L</text>
          <text x="242" y="66" text-anchor="middle" fill="#10b981" font-size="9.5" font-weight="700">${(il * 1000).toFixed(1)} mA</text>
          <rect x="282" y="88" width="62" height="44" rx="4" fill="var(--surface-solid)" stroke="var(--success)" stroke-width="2" />
          <text x="313" y="114" text-anchor="middle" fill="var(--success)" font-size="10" font-weight="700">RL=${thRl}</text>
        </svg>
      `;

      const pad = { l: 48, r: 22, t: 22, b: 34 };
      const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;
      ctx.strokeStyle = pal.grid; ctx.beginPath(); ctx.moveTo(pad.l, pad.t + plotH); ctx.lineTo(pad.l + plotW, pad.t + plotH); ctx.stroke();

      ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.8; ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const rl = 5 + (i / 120) * 595;
        const curr = thV / (thR + rl);
        const pow = curr * curr * rl;
        const px = pad.l + (rl / 600) * plotW, py = pad.t + plotH - (pow / pMax) * (plotH * 0.9);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();

      const mx = pad.l + (thR / 600) * plotW;
      ctx.setLineDash([4, 4]); ctx.strokeStyle = '#38bdf8';
      ctx.beginPath(); ctx.moveTo(mx, pad.t); ctx.lineTo(mx, pad.t + plotH); ctx.stroke(); ctx.setLineDash([]);

      const curX = pad.l + (thRl / 600) * plotW, curY = pad.t + plotH - (pL / pMax) * (plotH * 0.9);
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(curX, curY, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pal.muted; ctx.font = '11px Cascadia Mono, monospace';
      ctx.fillText(`Peak P_max at R_L = R_th = ${thR} Ohm (Eff = 50%)`, pad.l, H - 10);

      container.querySelector('#kfEqBox').innerHTML =
        `Maximum Power Transfer: P_max = V_th^2 / (4 R_th) = <strong>${(pMax * 1000).toFixed(1)} mW</strong> achieved when <strong>R_L = R_th (${thR} &Omega;)</strong>.`;
    }

    function render() {
      container.querySelectorAll('[data-kf-tab]').forEach((b) => {
        b.className = `btn btn-sm ${b.getAttribute('data-kf-tab') === mode ? 'btn-primary' : 'btn-secondary'}`;
      });
      container.querySelector('#kfMode').value = mode;
      container.querySelector('#kfLoopCtrls').style.display = mode === 'kvl-kcl' ? 'flex' : 'none';
      container.querySelector('#kfWbCtrls').style.display = mode === 'wheatstone' ? 'flex' : 'none';
      container.querySelector('#kfThCtrls').style.display = mode === 'thevenin' ? 'flex' : 'none';
      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 360, 260);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
      if (mode === 'kvl-kcl') renderKclKvl(ctx, W, H, pal);
      else if (mode === 'wheatstone') renderWheatstone(ctx, W, H, pal);
      else renderThevenin(ctx, W, H, pal);
    }

    container.querySelectorAll('[data-kf-tab]').forEach((b) => {
      b.addEventListener('click', () => { mode = b.getAttribute('data-kf-tab'); render(); });
    });
    container.querySelector('#kfMode').addEventListener('change', (e) => { mode = e.target.value; render(); });
    container.querySelector('#kfV1').addEventListener('input', (e) => { vs1 = Number(e.target.value); container.querySelector('#kfV1Val').textContent = `${vs1} V`; render(); });
    container.querySelector('#kfV2').addEventListener('input', (e) => { vs2 = Number(e.target.value); container.querySelector('#kfV2Val').textContent = `${vs2} V`; render(); });
    container.querySelector('#kfR1').addEventListener('input', (e) => { r1 = Number(e.target.value); container.querySelector('#kfR1Val').textContent = `${r1} Ohm`; render(); });
    container.querySelector('#kfR2').addEventListener('input', (e) => { r2 = Number(e.target.value); container.querySelector('#kfR2Val').textContent = `${r2} Ohm`; render(); });
    container.querySelector('#kfR3').addEventListener('input', (e) => { r3 = Number(e.target.value); container.querySelector('#kfR3Val').textContent = `${r3} Ohm`; render(); });

    container.querySelector('#wbVs').addEventListener('input', (e) => { wbVs = Number(e.target.value); container.querySelector('#wbVsVal').textContent = `${wbVs} V`; render(); });
    container.querySelector('#wbR1').addEventListener('input', (e) => { wbR1 = Number(e.target.value); container.querySelector('#wbR1Val').textContent = `${wbR1} Ohm`; render(); });
    container.querySelector('#wbR2').addEventListener('input', (e) => { wbR2 = Number(e.target.value); container.querySelector('#wbR2Val').textContent = `${wbR2} Ohm`; render(); });
    container.querySelector('#wbR3').addEventListener('input', (e) => { wbR3 = Number(e.target.value); container.querySelector('#wbR3Val').textContent = `${wbR3} Ohm`; render(); });
    container.querySelector('#wbRx').addEventListener('input', (e) => { wbRx = Number(e.target.value); container.querySelector('#wbRxVal').textContent = `${wbRx} Ohm`; render(); });

    container.querySelector('#thV').addEventListener('input', (e) => { thV = Number(e.target.value); container.querySelector('#thVVal').textContent = `${thV} V`; render(); });
    container.querySelector('#thR').addEventListener('input', (e) => { thR = Number(e.target.value); container.querySelector('#thRVal').textContent = `${thR} Ohm`; render(); });
    container.querySelector('#thRl').addEventListener('input', (e) => { thRl = Number(e.target.value); container.querySelector('#thRlVal').textContent = `${thRl} Ohm`; render(); });

    container.querySelector('#kfLogBtn').addEventListener('click', () => {
      if (!onLog) return;
      if (mode === 'kvl-kcl') {
        const s = solveKclKvl();
        onLog({ Theorem: 'KCL+KVL', Vs1_Vs2: `${vs1}V/${vs2}V`, VA_V: Number(s.va.toFixed(3)), I1_mA: Number((s.i1 * 1000).toFixed(2)), I2_mA: Number((s.i2 * 1000).toFixed(2)), I3_mA: Number((s.i3 * 1000).toFixed(2)), KCL_Err: Number(Math.abs(s.kclSum * 1000).toFixed(4)) });
      } else if (mode === 'wheatstone') {
        const w = solveWheatstone();
        onLog({ Theorem: 'Wheatstone', R1_R2_R3: `${wbR1}/${wbR2}/${wbR3}`, Vg_V: Number(w.vg.toFixed(3)), Ig_mA: Number(w.igMa.toFixed(2)), Rx_Calc: Number(w.rxCalc.toFixed(1)) });
      } else {
        const il = thV / (thR + thRl), pL = il * il * thRl;
        onLog({ Theorem: 'Thevenin', Vth_Rth: `${thV}V/${thR}Ohm`, RL_Ohm: thRl, PL_mW: Number((pL * 1000).toFixed(1)) });
      }
    });

    render();
    return ZCOER.canvas.bindLifecycle(render);
  };
})(window);
