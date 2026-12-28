/**
 * Simulation 10: Electrical Machines Lab — Separately Excited DC Motor Test Bench
 * Interactive 3-Point Starter, Field/Armature Meter Wiring, Brake Drum Dynamometer,
 * Speed-Torque Curves & Observation Readings Table.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  ZCOER.simulations.dcMotor = function (container, onLog) {
    let va = 220, ifAmp = 1.0, loadTorque = 18.0, raOhm = 1.2;
    const Kf = 1.38;
    const Prot = 240;

    container.innerHTML = `
      <div class="sim-shell">
        <div class="sim-controls">
          <div class="sim-group"><label class="sim-label-row" for="dcVa"><span>Armature Voltage (V_a)</span><span id="dcVaVal" class="sim-pill">${va} V</span></label><input id="dcVa" type="range" min="100" max="240" step="10" value="${va}" /></div>
          <div class="sim-group"><label class="sim-label-row" for="dcIf"><span>Field Current (I_f)</span><span id="dcIfVal" class="sim-pill">${ifAmp.toFixed(2)} A</span></label><input id="dcIf" type="range" min="0.5" max="1.4" step="0.05" value="${ifAmp}" /></div>
          <div class="sim-group"><label class="sim-label-row" for="dcTq"><span>Brake Load Torque (T_L)</span><span id="dcTqVal" class="sim-pill">${loadTorque.toFixed(1)} N.m</span></label><input id="dcTq" type="range" min="2" max="42" step="1" value="${loadTorque}" /></div>
          <div class="sim-group"><label class="sim-label-row" for="dcRa"><span>Armature Resistance (R_a)</span><span id="dcRaVal" class="sim-pill">${raOhm.toFixed(1)} Ohm</span></label><input id="dcRa" type="range" min="0.4" max="3.0" step="0.2" value="${raOhm}" /></div>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div class="tel-label">Rotor Speed (N)</div><div id="dcTelN" class="tel-val">---</div></div>
            <div class="tel-cell"><div class="tel-label">Armature Current</div><div id="dcTelIa" class="tel-val">---</div></div>
            <div class="tel-cell"><div class="tel-label">Back EMF (E_b)</div><div id="dcTelEb" class="tel-val">---</div></div>
            <div class="tel-cell"><div class="tel-label">Efficiency (&eta;)</div><div id="dcTelEff" class="tel-val">---</div></div>
          </div>

          <div id="dcTrainerHost"></div>

          <div class="sim-card">
            <div class="sim-card-head">
              <strong style="font-size:14px;">Speed-Current &amp; Efficiency Characteristic Curves</strong>
              <div style="display:flex; gap:8px;">
                <span class="badge"><span class="dot" style="color:#38bdf8"></span> Speed N (RPM)</span>
                <span class="badge"><span class="dot" style="color:#10b981"></span> Efficiency (%)</span>
              </div>
            </div>
            <canvas id="dcCanvas" class="sim-canvas" style="height:220px;"></canvas>
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#dcCanvas');
    const trainerHost = container.querySelector('#dcTrainerHost');
    let trainer = null;

    function calcPoint(tq) {
      const kPhi = Kf * ifAmp;
      const ia = Math.max(0.5, tq / kPhi + Prot / va);
      const eb = Math.max(5, va - ia * raOhm);
      const omega = eb / kPhi;
      const rpm = (60 * omega) / (2 * Math.PI);
      const pOut = tq * omega;
      const eff = Math.min(94, Math.max(0, (pOut / (pOut + ia * ia * raOhm + Prot)) * 100));
      return { ia, eb, rpm, eff };
    }

    const svg = ZCOER.bench.svg;
    trainer = ZCOER.bench.createTrainer(trainerHost, {
      title: 'Separately Excited DC Motor Starter & Dynamometer Panel',
      viewBox: '0 0 820 220',
      maxHeight: 228,
      instructions: [
        'Connect DC Supply +220V (Pin 1) to 3-Point Starter Line L (Pin 2).',
        'Connect Starter Armature Terminal A (Pin 3) to Armature Ammeter + (Pin 4).',
        'Connect Starter Field Terminal F (Pin 5) to Field Winding Ammeter (Pin 6).',
        'Connect Armature Voltmeter + (Pin 7) across Motor Terminal A1 (Pin 8), then Check Connections & Start.'
      ],
      autoWires: [['1', '2'], ['3', '4'], ['5', '6'], ['7', '8']],
      required: [['1', '2'], ['3', '4'], ['5', '6'], ['7', '8']],
      pins: [
        { id: '1', x: 112, y: 92, color: '#dc2626', lx: 112, ly: 78 },
        { id: '2', x: 174, y: 92, color: '#2563eb', lx: 174, ly: 78 },
        { id: '3', x: 248, y: 84, color: '#dc2626', lx: 248, ly: 70 },
        { id: '4', x: 320, y: 94, color: '#059669', lx: 306, ly: 90 },
        { id: '5', x: 248, y: 126, color: '#d97706', lx: 248, ly: 144 },
        { id: '6', x: 306, y: 126, color: '#0284c7', lx: 306, ly: 144 },
        { id: '7', x: 422, y: 136, color: '#dc2626', lx: 406, ly: 140 },
        { id: '8', x: 468, y: 94, color: '#0f172a', lx: 468, ly: 80 }
      ],
      renderArt: (st) => {
        const op = calcPoint(loadTorque);
        const live = st.running;
        return `
          ${svg.dcSource(94, 134, `${va}V DC`)}
          <line x1="94" y1="92" x2="112" y2="92" stroke="#111827" stroke-width="2.2"/>
          <line x1="94" y1="92" x2="94" y2="119" stroke="#111827" stroke-width="2.2"/>
          <line x1="94" y1="149" x2="94" y2="192" stroke="#111827" stroke-width="2.2"/>
          <line x1="94" y1="192" x2="496" y2="192" stroke="#111827" stroke-width="2.2"/>
          <rect x="174" y="68" width="74" height="74" rx="6" fill="#f1f5f9" stroke="#334155" stroke-width="1.8"/>
          <text x="211" y="96" text-anchor="middle" fill="#0f172a" font-size="10.5" font-weight="800">3-POINT</text>
          <text x="211" y="110" text-anchor="middle" fill="#0f172a" font-size="10.5" font-weight="800">STARTER</text>
          <text x="184" y="132" fill="#64748b" font-size="9" font-weight="700">L  F  A</text>
          ${svg.dmm(304, 18, 'Armature Ia', live ? `${op.ia.toFixed(2)} A` : '--- A', 320, 94, 368, 94).replace(/<line[\s\S]*$/m, '')}
          <line x1="396" y1="94" x2="496" y2="94" stroke="#111827" stroke-width="2.2"/>
          <rect x="306" y="114" width="94" height="28" rx="4" fill="#e0f2fe" stroke="#0284c7" stroke-width="1.6"/>
          <text x="353" y="132" text-anchor="middle" fill="#0369a1" font-size="10" font-weight="800">If = ${live ? ifAmp.toFixed(2) + ' A' : '---'}</text>
          <circle cx="496" cy="122" r="28" fill="#ffffff" stroke="#1d4ed8" stroke-width="2.6"/>
          <text x="496" y="118" text-anchor="middle" fill="#1d4ed8" font-size="15" font-weight="800">M</text>
          <text x="496" y="134" text-anchor="middle" fill="#475569" font-size="9.5" font-weight="700">${live ? `Eb=${op.eb.toFixed(0)}V` : 'OFF'}</text>
          <line x1="496" y1="150" x2="496" y2="192" stroke="#111827" stroke-width="2.2"/>
          <line x1="524" y1="122" x2="578" y2="122" stroke="#475569" stroke-width="4.5"/>
          <rect x="578" y="98" width="90" height="48" rx="6" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
          <text x="623" y="118" text-anchor="middle" fill="#0f172a" font-size="10" font-weight="800">BRAKE DRUM</text>
          <text x="623" y="134" text-anchor="middle" fill="#b45309" font-size="10" font-weight="700">TL = ${loadTorque.toFixed(1)} Nm</text>
          ${svg.dmm(694, 80, 'Tachometer', live ? `${op.rpm.toFixed(0)} RPM` : '--- RPM', 720, 152, 752, 152).replace(/<line[\s\S]*$/m, '')}
        `;
      },
      tableTitle: 'DC Motor Load Test Observation Table',
      columns: ['Va (V)', 'If (A)', 'Torque (Nm)', 'Ia (A)', 'Eb (V)', 'Speed (RPM)', 'Eff (%)'],
      readMeasurement: () => {
        const op = calcPoint(loadTorque);
        return {
          cells: [va, ifAmp.toFixed(2), loadTorque.toFixed(1), op.ia.toFixed(2), op.eb.toFixed(1), Math.round(op.rpm), op.eff.toFixed(1)],
          log: { Va_V: va, If_A: ifAmp, Torque_Nm: loadTorque, Ia_A: Number(op.ia.toFixed(2)), Eb_V: Number(op.eb.toFixed(1)), Speed_RPM: Math.round(op.rpm), Eff_Pct: Number(op.eff.toFixed(1)) }
        };
      },
      onLog,
      onStateChange: () => draw()
    });

    function draw() {
      const live = trainer ? trainer.isRunning() : false;
      const op = calcPoint(loadTorque);
      container.querySelector('#dcTelN').textContent = live ? `${op.rpm.toFixed(0)} RPM` : '---';
      container.querySelector('#dcTelIa').textContent = live ? `${op.ia.toFixed(2)} A` : '---';
      container.querySelector('#dcTelEb').textContent = live ? `${op.eb.toFixed(1)} V` : '---';
      container.querySelector('#dcTelEff').textContent = live ? `${op.eff.toFixed(1)} %` : '---';

      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 700, 290);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);

      const pad = { l: 56, r: 54, t: 24, b: 36 };
      const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;
      const maxTq = 44, maxRpm = 2600;
      ctx.strokeStyle = pal.grid; ctx.lineWidth = 1;
      for (let i = 0; i <= 5; i++) {
        const y = pad.t + (i / 5) * plotH;
        ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + plotW, y); ctx.stroke();
        const rpmTick = Math.round(maxRpm * (1 - i / 5));
        const effTick = Math.round(100 * (1 - i / 5));
        ctx.fillStyle = '#38bdf8'; ctx.font = '10px JetBrains Mono, monospace';
        ctx.textAlign = 'right'; ctx.fillText(`${rpmTick}`, pad.l - 6, y + 3);
        ctx.fillStyle = '#10b981'; ctx.textAlign = 'left'; ctx.fillText(`${effTick}%`, pad.l + plotW + 6, y + 3);
      }
      for (let tx = 0; tx <= 40; tx += 10) {
        const xp = pad.l + (tx / maxTq) * plotW;
        ctx.fillStyle = pal.muted; ctx.font = '10px JetBrains Mono, monospace'; ctx.textAlign = 'center';
        ctx.fillText(`${tx}`, xp, pad.t + plotH + 13);
      }
      ctx.textAlign = 'left';

      if (!live) {
        ZCOER.bench.drawLockedPlot(ctx, W, H, pal, 'DC Starter OFF (0 Connections / Unpowered)', 'Connect 1↔2, 3↔4, 5↔6, Check Connections & Start to plot Speed-Torque.');
      } else {
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.8; ctx.beginPath();
        for (let k = 0; k <= 80; k++) {
          const tq = 1 + (k / 80) * (maxTq - 1);
          const pt = calcPoint(tq);
          const x = pad.l + (tq / maxTq) * plotW, y = pad.t + plotH - Math.min(1, pt.rpm / maxRpm) * plotH;
          if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2.6; ctx.beginPath();
        for (let k = 0; k <= 80; k++) {
          const tq = 1 + (k / 80) * (maxTq - 1);
          const pt = calcPoint(tq);
          const x = pad.l + (tq / maxTq) * plotW, y = pad.t + plotH - (pt.eff / 100) * plotH;
          if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        const curX = pad.l + (loadTorque / maxTq) * plotW;
        const yN = pad.t + plotH - Math.min(1, op.rpm / maxRpm) * plotH;
        const yEff = pad.t + plotH - (op.eff / 100) * plotH;
        ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(curX, yN, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#10b981'; ctx.beginPath(); ctx.arc(curX, yEff, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = pal.fg; ctx.font = '700 11px JetBrains Mono, monospace';
        ctx.fillText(`N=${op.rpm.toFixed(0)}rpm | Pout=${op.pOut.toFixed(0)}W | eta=${op.eff.toFixed(1)}%`, Math.min(curX + 8, W - 220), Math.max(pad.t + 16, yN - 8));
      }
      ctx.fillStyle = pal.muted; ctx.font = '11px Plus Jakarta Sans, sans-serif';
      ctx.fillText('Mechanical Shaft Torque T_L (N.m) | Left: Speed (RPM) | Right: Efficiency (%)', pad.l, H - 6);
      if (trainer) trainer.updateArt();
    }

    container.querySelector('#dcVa').addEventListener('input', (e) => { va = Number(e.target.value); container.querySelector('#dcVaVal').textContent = `${va} V`; draw(); });
    container.querySelector('#dcIf').addEventListener('input', (e) => { ifAmp = Number(e.target.value); container.querySelector('#dcIfVal').textContent = `${ifAmp.toFixed(2)} A`; draw(); });
    container.querySelector('#dcTq').addEventListener('input', (e) => { loadTorque = Number(e.target.value); container.querySelector('#dcTqVal').textContent = `${loadTorque.toFixed(1)} N.m`; draw(); });
    container.querySelector('#dcRa').addEventListener('input', (e) => { raOhm = Number(e.target.value); container.querySelector('#dcRaVal').textContent = `${raOhm.toFixed(1)} Ohm`; draw(); });

    draw();
    return ZCOER.canvas.bindLifecycle(draw);
  };
})(window);
