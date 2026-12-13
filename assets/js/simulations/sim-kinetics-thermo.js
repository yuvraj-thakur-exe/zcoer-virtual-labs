/**
 * Simulation 14: Heat Transfer, Chemical Kinetics & Henderson-Hasselbalch Buffer Equilibrium
 * Uses authentic domain measuring instruments (Thermocouples, Stopwatch, Water Bath, pH Probe)
 * instead of generic electrical circuits.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  const HEAT_MATS = {
    copper: { name: 'Copper (k = 385 W/m·K)', k: 385, tauS: 8 },
    aluminum: { name: 'Aluminum (k = 205 W/m·K)', k: 205, tauS: 10 },
    brass: { name: 'Brass (k = 109 W/m·K)', k: 109, tauS: 13 },
    steel: { name: 'Mild Steel (k = 50 W/m·K)', k: 50, tauS: 18 },
    glasswool: { name: 'Glass Wool Insulator (k = 0.045 W/m·K)', k: 0.045, tauS: 26 }
  };

  ZCOER.simulations.kineticsThermo = function (container, onLog, initPreset) {
    let mode = (initPreset && initPreset.mode) || 'kinetics';
    let order = (initPreset && initPreset.order) || 1;
    let tempC = 45, eaKj = 52, c0 = 1.0;
    let pKa = 4.76, ratioSaltAcid = 1.2, addAcidMl = 0;
    let heatMat = 'copper', heaterW = 85, ambC = 25, rodMm = 200;

    container.innerHTML = `
      <div class="sim-shell">
        <div class="sim-controls">
          <div class="sim-group">
            <label class="sim-label-row" for="chMode"><span>Thermal / Chemical Module</span></label>
            <select id="chMode" class="select">
              <option value="heat" ${mode === 'heat' ? 'selected' : ''}>Heat Transfer Conduction &amp; Calorimetry</option>
              <option value="kinetics" ${mode === 'kinetics' ? 'selected' : ''}>Arrhenius Reaction Kinetics &amp; Half-Life</option>
              <option value="buffer" ${mode === 'buffer' ? 'selected' : ''}>Henderson-Hasselbalch Buffer &amp; pH Curve</option>
            </select>
          </div>
          <div id="chHeatCtrls" class="sim-group" style="display:none; gap:11px;">
            <div class="sim-group">
              <label class="sim-label-row" for="chHeatMat"><span>Specimen Material</span></label>
              <select id="chHeatMat" class="select">
                ${Object.entries(HEAT_MATS).map(([k, v]) => `<option value="${k}" ${heatMat === k ? 'selected' : ''}>${v.name}</option>`).join('')}
              </select>
            </div>
            <div class="sim-group"><label class="sim-label-row" for="chQ"><span>Heater Input (Q)</span><span id="chQVal" class="sim-pill">${heaterW} W</span></label><input id="chQ" type="range" min="20" max="200" step="5" value="${heaterW}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="chAmb"><span>Sink Temp (T_0)</span><span id="chAmbVal" class="sim-pill">${ambC} °C</span></label><input id="chAmb" type="range" min="15" max="45" step="1" value="${ambC}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="chLen"><span>Specimen Span (L)</span><span id="chLenVal" class="sim-pill">${rodMm} mm</span></label><input id="chLen" type="range" min="100" max="400" step="20" value="${rodMm}" /></div>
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
            <div class="sim-group"><label class="sim-label-row" for="chT"><span>Water Bath Temp (T)</span><span id="chTVal" class="sim-pill">${tempC} °C</span></label><input id="chT" type="range" min="10" max="110" step="2" value="${tempC}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="chEa"><span>Activation Energy (Ea)</span><span id="chEaVal" class="sim-pill">${eaKj} kJ/mol</span></label><input id="chEa" type="range" min="25" max="90" step="1" value="${eaKj}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="chC0"><span>Initial [A]0</span><span id="chC0Val" class="sim-pill">${c0.toFixed(2)} M</span></label><input id="chC0" type="range" min="0.2" max="2.0" step="0.1" value="${c0}" /></div>
          </div>
          <div id="chBufCtrls" class="sim-group" style="display:none; gap:11px;">
            <div class="sim-group"><label class="sim-label-row" for="chPka"><span>Buffer System pKa</span><span id="chPkaVal" class="sim-pill">${pKa.toFixed(2)}</span></label><input id="chPka" type="range" min="2.0" max="9.5" step="0.1" value="${pKa}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="chRat"><span>[Base]/[Acid] Ratio</span><span id="chRatVal" class="sim-pill">${ratioSaltAcid.toFixed(2)}</span></label><input id="chRat" type="range" min="0.1" max="5.0" step="0.1" value="${ratioSaltAcid}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="chAdd"><span>Strong Titrant Perturbation</span><span id="chAddVal" class="sim-pill">${addAcidMl} mL</span></label><input id="chAdd" type="range" min="-15" max="15" step="1" value="${addAcidMl}" /></div>
          </div>
          <button id="chLogBtn" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Log Thermal / Chem Reading</button>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div id="chT1L" class="tel-label">Hot End T1</div><div id="chT1" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="chT2L" class="tel-label">Cold End T3</div><div id="chT2" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="chT3L" class="tel-label">Delta T</div><div id="chT3" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="chT4L" class="tel-label">Stopwatch t</div><div id="chT4" class="tel-val">0.0 s</div></div>
          </div>
          <div id="chTrainerHost"></div>

          <div class="sim-card">
            <div class="sim-card-head"><strong id="chTitle" style="font-size:14px;">Thermal Profile / Reaction Decay Curve</strong><span id="chBadge" class="badge badge-primary">Live Plot</span></div>
            <canvas id="chCanvas" class="sim-canvas" style="height:290px;"></canvas>
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#chCanvas');
    const trainerHost = container.querySelector('#chTrainerHost');
    let trainer = null;

    function calcHeat(sec) {
      const m = HEAT_MATS[heatMat];
      const A = 0.0005;
      const L = rodMm / 1000;
      const dTsteady = Math.min(220, (heaterW * L) / (Math.max(0.08, m.k) * A * (m.k < 1 ? 140 : 1)));
      const frac = 1 - Math.exp(-(Math.max(0.5, sec || 0)) / m.tauS);
      const tCold = ambC + 1.5 * frac;
      const tHot = tCold + dTsteady * (sec > 0 ? frac : 1);
      const tMid = (tHot + tCold) / 2;
      const fluxKwM2 = (heaterW / (A * 1000));
      return { mat: m, tHot, tMid, tCold, dT: tHot - tCold, fluxKwM2, frac };
    }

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

    function buildChemTrainer() {
      const svg = ZCOER.bench.svg;
      if (mode === 'heat') {
        trainer = ZCOER.bench.createInstrumentSetup(trainerHost, {
          title: 'Guarded Calorimeter, K-Type Thermocouples & Digital Stopwatch Rig',
          tone: 'thermal',
          hasStopwatch: true,
          viewBox: '0 0 820 205',
          maxHeight: 215,
          initialMsg: 'Mount the Thermocouples & Digital Stopwatch below to measure heat & stopping time.',
          instructions: [
            'Click "1. Insert K-Type Thermocouples (T1, T3)" to attach temperature sensors to Hot & Cold zones.',
            'Click "2. Arm & Zero Digital Stopwatch" to measure heat transfer & stopping time interval.',
            'Click "3. Load Specimen & Guarded Heater", then Verify Instruments -> Start -> Stop / Hold Timer -> Take Reading.'
          ],
          instruments: [
            { id: 'thermo', label: 'K-Type Thermocouples (T1, T3)', hint: 'Measure hot & cold temperatures (°C)' },
            { id: 'stopwatch', label: 'Digital Stopwatch (0.1 s)', hint: 'Measure heating / stopping duration' },
            { id: 'heater', label: 'Specimen & Heater Bath', hint: `Load ${HEAT_MATS[heatMat].k} W/m·K bar` }
          ],
          renderArt: (st) => {
            const live = st.running;
            const sec = st.elapsedSec || 0;
            const h = calcHeat(live ? sec : 0);
            const t1Text = st.armed.has('thermo') ? (live ? `${h.tHot.toFixed(1)} °C` : `${ambC.toFixed(1)} °C`) : 'OFF';
            const t3Text = st.armed.has('thermo') ? (live ? `${h.tCold.toFixed(1)} °C` : `${ambC.toFixed(1)} °C`) : 'OFF';
            const swText = `${sec.toFixed(1)}s`;
            return `
              <g data-bk-inst-toggle="heater" style="cursor:pointer;">
                <rect x="38" y="54" width="84" height="82" rx="8" fill="${st.armed.has('heater') ? '#fff7ed' : '#f8fafc'}" stroke="${st.armed.has('heater') ? '#ea580c' : '#94a3b8'}" stroke-width="2"/>
                <text x="80" y="78" text-anchor="middle" fill="#c2410c" font-size="10.5" font-weight="800">HEATER RIG</text>
                <text x="80" y="96" text-anchor="middle" fill="#0f172a" font-size="10">${heaterW} W Coil</text>
                <text x="80" y="122" text-anchor="middle" fill="${st.armed.has('heater') ? '#15803d' : '#64748b'}" font-size="9" font-weight="700">${st.armed.has('heater') ? 'SPECIMEN SET' : 'CLICK TO LOAD'}</text>
                <rect x="122" y="74" width="210" height="40" rx="4" fill="${live ? '#fed7aa' : '#e2e8f0'}" stroke="#475569" stroke-width="1.8"/>
                <text x="227" y="98" text-anchor="middle" fill="#0f172a" font-size="10.5" font-weight="800">${heatMat.toUpperCase()} (${rodMm}mm)</text>
                <rect x="332" y="60" width="66" height="68" rx="6" fill="#e0f2fe" stroke="#0284c7" stroke-width="1.8"/>
                <text x="365" y="92" text-anchor="middle" fill="#0369a1" font-size="9.5" font-weight="800">COOL SINK</text>
                <text x="365" y="108" text-anchor="middle" fill="#0f172a" font-size="9.5">${ambC} °C</text>
              </g>
              <g data-bk-inst-toggle="thermo">
                ${svg.thermometer(422, 34, 'T1 Hot Thermocouple', t1Text, st.armed.has('thermo'))}
                ${svg.thermometer(422, 114, 'T3 Cold Thermocouple', t3Text, st.armed.has('thermo'))}
              </g>
              <g data-bk-inst-toggle="stopwatch">
                ${svg.stopwatch(576, 56, 'HEAT TIMER', swText, live && !st.timerHeld, st.armed.has('stopwatch'))}
              </g>
              <rect x="692" y="54" width="102" height="82" rx="8" fill="#0f172a" stroke="#334155" stroke-width="1.6"/>
              <text x="743" y="76" text-anchor="middle" fill="#94a3b8" font-size="9.5" font-weight="800">COND. k / FLUX</text>
              <text x="743" y="102" text-anchor="middle" fill="${live ? '#34d399' : '#64748b'}" font-family="JetBrains Mono, monospace" font-size="13" font-weight="800">${live ? `${h.dT.toFixed(1)} K` : '--- K'}</text>
              <text x="743" y="122" text-anchor="middle" fill="#cbd5e1" font-size="9">${h.mat.k} W/m·K</text>
            `;
          },
          tableTitle: 'Heat Transfer Conduction & Stopwatch Observation Table',
          columns: ['Material', 'Heater Q (W)', 'T1 Hot (°C)', 'T3 Cold (°C)', 'Delta T (K)', 'Time t (s)', 'k (W/m·K)'],
          readMeasurement: (sec) => {
            const h = calcHeat(sec || 0);
            return {
              cells: [heatMat.toUpperCase(), heaterW, h.tHot.toFixed(1), h.tCold.toFixed(1), h.dT.toFixed(1), (sec || 0).toFixed(1), h.mat.k],
              log: { Mode: 'Heat-Transfer', Material: heatMat.toUpperCase(), Heater_W: heaterW, T1_C: Number(h.tHot.toFixed(1)), T3_C: Number(h.tCold.toFixed(1)), DeltaT_K: Number(h.dT.toFixed(1)), Time_s: Number((sec || 0).toFixed(1)), k_WmK: h.mat.k }
            };
          },
          onTick: () => render(),
          onLog,
          onStateChange: () => render()
        });
      } else if (mode === 'kinetics') {
        trainer = ZCOER.bench.createInstrumentSetup(trainerHost, {
          title: 'Constant-Temp Water Bath, Immersion Thermometer & Reaction Stopwatch',
          tone: 'thermal',
          hasStopwatch: true,
          viewBox: '0 0 820 205',
          maxHeight: 215,
          instruments: [
            { id: 'bath', label: 'Thermostat Water Bath', hint: `Set reactor bath at ${tempC} °C` },
            { id: 'thermo', label: 'Digital Thermometer (°C)', hint: 'Immerse temperature probe into flask' },
            { id: 'stopwatch', label: 'Reaction Half-Life Stopwatch', hint: 'Time reactant concentration decay' }
          ],
          instructions: [
            'Mount Thermostat Water Bath around Reaction Flask to stabilize T.',
            'Insert Digital Thermometer probe to confirm reaction temperature.',
            'Arm Reaction Stopwatch (0.0 s), click Verify Instruments, then Start & Hold Timer at target [A].'
          ],
          renderArt: (st) => {
            const live = st.running;
            const kin = calcRate();
            const sec = st.elapsedSec || 0;
            const curConc = live ? concAt(sec, kin.k) : c0;
            return `
              <g data-bk-inst-toggle="bath" style="cursor:pointer;">
                <rect x="46" y="48" width="194" height="106" rx="10" fill="${st.armed.has('bath') ? '#fff7ed' : '#f8fafc'}" stroke="${st.armed.has('bath') ? '#ea580c' : '#94a3b8'}" stroke-width="2"/>
                <text x="143" y="72" text-anchor="middle" fill="#c2410c" font-size="10.5" font-weight="800">WATER BATH (${tempC} °C)</text>
                <rect x="92" y="84" width="102" height="54" rx="6" fill="#e0f2fe" stroke="#0284c7" stroke-width="1.8"/>
                <text x="143" y="108" text-anchor="middle" fill="#0f172a" font-size="10.5" font-weight="800">Order-${order} Flask</text>
                <text x="143" y="124" text-anchor="middle" fill="#0369a1" font-size="9.5">[A] = ${curConc.toFixed(3)} M</text>
              </g>
              <g data-bk-inst-toggle="thermo">
                ${svg.thermometer(282, 66, 'Bath Thermometer', st.armed.has('thermo') ? `${tempC.toFixed(1)} °C` : 'OFF', st.armed.has('thermo'))}
              </g>
              <g data-bk-inst-toggle="stopwatch">
                ${svg.stopwatch(448, 56, 'RXN TIMER', `${sec.toFixed(1)}s`, live && !st.timerHeld, st.armed.has('stopwatch'))}
              </g>
              <rect x="594" y="54" width="180" height="86" rx="8" fill="#0f172a" stroke="#334155" stroke-width="1.8"/>
              <text x="684" y="76" text-anchor="middle" fill="#94a3b8" font-size="9.5" font-weight="800">ARRHENIUS ANALYZER</text>
              <text x="684" y="102" text-anchor="middle" fill="${live ? '#34d399' : '#64748b'}" font-family="JetBrains Mono, monospace" font-size="13.5" font-weight="800">${live ? `k = ${kin.k.toExponential(2)}` : '--- /s'}</text>
              <text x="684" y="124" text-anchor="middle" fill="#cbd5e1" font-size="9.5">t1/2 = ${kin.tHalf.toFixed(1)} s</text>
            `;
          },
          tableTitle: 'Chemical Kinetics & Stopwatch Observation Table',
          columns: ['Order', 'Temp (°C)', 'Ea (kJ)', 'Time t (s)', '[A](t) (M)', 'k (/s)', 't_1/2 (s)'],
          readMeasurement: (sec) => {
            const { k, tHalf } = calcRate();
            const cur = concAt(sec || 0, k);
            return {
              cells: [order, tempC, eaKj, (sec || 0).toFixed(1), cur.toFixed(3), k.toExponential(2), tHalf.toFixed(2)],
              log: { Mode: `Order-${order}`, Temp_C: tempC, Ea_kJ: eaKj, Time_s: Number((sec || 0).toFixed(1)), Conc_M: Number(cur.toFixed(3)), k: Number(k.toExponential(2)), HalfLife_s: Number(tHalf.toFixed(2)) }
            };
          },
          onTick: () => render(),
          onLog,
          onStateChange: () => render()
        });
      } else {
        trainer = ZCOER.bench.createInstrumentSetup(trainerHost, {
          title: 'Potentiometric Glass pH Probe & Graduated Burette Titration Bench',
          viewBox: '0 0 820 205',
          maxHeight: 215,
          instruments: [
            { id: 'burette', label: 'Graduated Glass Burette (mL)', hint: 'Fill titrant & align meniscus to 0.0 mL' },
            { id: 'electrode', label: 'Immerse Glass pH Probe', hint: 'Place electrode inside buffer flask' },
            { id: 'calib', label: 'Buffer pH 7.0 Calibration', hint: 'Standardize glass electrode slope' }
          ],
          instructions: [
            'Fill Graduated Burette with acid/base titrant.',
            'Immerse Glass pH Electrode into buffer solution & calibrate against pH 7.0 reference.',
            'Click Verify Instruments -> Start, adjust Titrant mL slider, and Take Reading.'
          ],
          renderArt: (st) => {
            const live = st.running;
            const buf = calcBuffer();
            return `
              <g data-bk-inst-toggle="burette" style="cursor:pointer;">
                <rect x="64" y="42" width="118" height="114" rx="8" fill="${st.armed.has('burette') ? '#eff6ff' : '#f8fafc'}" stroke="${st.armed.has('burette') ? '#2563eb' : '#94a3b8'}" stroke-width="2"/>
                <text x="123" y="66" text-anchor="middle" fill="#1d4ed8" font-size="10.5" font-weight="800">GLASS BURETTE</text>
                <text x="123" y="94" text-anchor="middle" fill="#0f172a" font-family="JetBrains Mono, monospace" font-size="13" font-weight="800">${addAcidMl} mL</text>
                <text x="123" y="128" text-anchor="middle" fill="${st.armed.has('burette') ? '#15803d' : '#64748b'}" font-size="9" font-weight="700">${st.armed.has('burette') ? 'MENISCUS SET' : 'CLICK TO FILL'}</text>
              </g>
              <g data-bk-inst-toggle="electrode" style="cursor:pointer;">
                <rect x="242" y="46" width="184" height="108" rx="10" fill="#ecfdf5" stroke="${st.armed.has('electrode') ? '#059669' : '#94a3b8'}" stroke-width="2"/>
                <text x="334" y="74" text-anchor="middle" fill="#0f172a" font-size="10.5" font-weight="800">Buffer Beaker (pKa ${pKa.toFixed(1)})</text>
                <text x="334" y="96" text-anchor="middle" fill="#047857" font-size="10">[B]/[A] = ${ratioSaltAcid.toFixed(2)}</text>
                <text x="334" y="130" text-anchor="middle" fill="${st.armed.has('electrode') ? '#047857' : '#64748b'}" font-size="9" font-weight="700">${st.armed.has('electrode') ? 'pH PROBE IMMERSED' : 'INSERT pH PROBE'}</text>
              </g>
              <g data-bk-inst-toggle="calib" style="cursor:pointer;">
                <rect x="492" y="48" width="236" height="104" rx="10" fill="#0f172a" stroke="${st.armed.has('calib') ? '#10b981' : '#64748b'}" stroke-width="2"/>
                <text x="610" y="72" text-anchor="middle" fill="#94a3b8" font-size="10" font-weight="800">DIGITAL pH / mV METER</text>
                <text x="610" y="106" text-anchor="middle" fill="${live ? '#34d399' : '#60a5fa'}" font-family="JetBrains Mono, monospace" font-size="20" font-weight="800">${live ? `pH ${buf.pH.toFixed(2)}` : (st.armed.has('calib') ? 'CAL 7.00' : 'UNCA-LIB')}</text>
                <text x="610" y="134" text-anchor="middle" fill="#cbd5e1" font-size="9.5">${live ? 'MEASURING EQUILIBRIUM' : 'CLICK TO STANDARDIZE'}</text>
              </g>
            `;
          },
          tableTitle: 'Acid-Base Buffer pH Observation Table',
          columns: ['pKa', '[Base]/[Acid]', 'Perturb (mL)', 'Measured pH'],
          readMeasurement: () => {
            const b = calcBuffer();
            return { cells: [pKa.toFixed(2), ratioSaltAcid.toFixed(2), addAcidMl, b.pH.toFixed(2)], log: { Mode: 'Buffer-pH', pKa, Ratio: ratioSaltAcid, Perturb_mL: addAcidMl, pH: Number(b.pH.toFixed(2)) } };
          },
          onLog,
          onStateChange: () => render()
        });
      }
    }

    function render() {
      const isHeat = mode === 'heat';
      const isKin = mode === 'kinetics';
      container.querySelector('#chHeatCtrls').style.display = isHeat ? 'flex' : 'none';
      container.querySelector('#chKinCtrls').style.display = isKin ? 'flex' : 'none';
      container.querySelector('#chBufCtrls').style.display = (!isHeat && !isKin) ? 'flex' : 'none';
      const sec = trainer && trainer.getElapsedSec ? trainer.getElapsedSec() : 0;
      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 700, 340);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
      if (trainer) trainer.updateArt();

      const pad = { l: 56, r: 26, t: 28, b: 38 };
      const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;

      ctx.strokeStyle = pal.grid; ctx.lineWidth = 1;
      for (let i = 0; i <= 5; i++) {
        const y = pad.t + (i / 5) * plotH;
        ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + plotW, y); ctx.stroke();
      }

      if (isHeat) {
        const h = calcHeat(trainer && trainer.isRunning() ? sec : 12);
        container.querySelector('#chT1L').textContent = 'Hot End T1';
        container.querySelector('#chT1').textContent = `${h.tHot.toFixed(1)} °C`;
        container.querySelector('#chT2L').textContent = 'Cold End T3';
        container.querySelector('#chT2').textContent = `${h.tCold.toFixed(1)} °C`;
        container.querySelector('#chT3L').textContent = 'Thermal dT';
        container.querySelector('#chT3').textContent = `${h.dT.toFixed(1)} K`;
        container.querySelector('#chT4L').textContent = 'Stopwatch t';
        container.querySelector('#chT4').textContent = `${sec.toFixed(1)} s`;
        container.querySelector('#chTitle').textContent = 'Axial Temperature Profile T(x) & Transient Heat Rise';
        container.querySelector('#chBadge').textContent = `${heatMat.toUpperCase()} · ${h.mat.k} W/m·K`;

        const tMin = Math.max(10, ambC - 5), tMax = Math.max(h.tHot + 20, ambC + 80);
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3; ctx.beginPath();
        for (let i = 0; i <= 80; i++) {
          const u = i / 80;
          const tempX = h.tHot - u * h.dT;
          const px = pad.l + u * plotW;
          const py = pad.t + plotH - ((tempX - tMin) / (tMax - tMin)) * plotH;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Plot T1 transient rise curve alongside
        ctx.strokeStyle = '#f59e0b'; ctx.setLineDash([5, 4]); ctx.lineWidth = 2.2; ctx.beginPath();
        for (let i = 0; i <= 80; i++) {
          const u = i / 80;
          const simS = u * 45;
          const hSim = calcHeat(simS);
          const px = pad.l + u * plotW;
          const py = pad.t + plotH - ((hSim.tHot - tMin) / (tMax - tMin)) * plotH;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = pal.muted; ctx.font = '11.5px Cascadia Mono, monospace';
        ctx.fillText(`Solid Red: T(x) Profile (0..${rodMm}mm) | Dashed Amber: T1(t) Rise | Flux q=${h.fluxKwM2.toFixed(1)} kW/m2`, pad.l, H - 12);
      } else if (isKin) {
        const { T, k, tHalf } = calcRate();
        const c30 = concAt(trainer && trainer.isRunning() ? sec : 30, k);
        container.querySelector('#chT1L').textContent = 'Rate Const k';
        container.querySelector('#chT1').textContent = k.toExponential(2);
        container.querySelector('#chT2L').textContent = 'Half-Life t1/2';
        container.querySelector('#chT2').textContent = `${tHalf.toFixed(1)} s`;
        container.querySelector('#chT3L').textContent = `[A] @ ${(trainer && trainer.isRunning() ? sec : 30).toFixed(0)}s`;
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

    container.querySelector('#chMode').addEventListener('change', (e) => { mode = e.target.value; buildChemTrainer(); render(); });
    container.querySelector('#chHeatMat').addEventListener('change', (e) => { heatMat = e.target.value; render(); });
    container.querySelector('#chQ').addEventListener('input', (e) => { heaterW = Number(e.target.value); container.querySelector('#chQVal').textContent = `${heaterW} W`; render(); });
    container.querySelector('#chAmb').addEventListener('input', (e) => { ambC = Number(e.target.value); container.querySelector('#chAmbVal').textContent = `${ambC} °C`; render(); });
    container.querySelector('#chLen').addEventListener('input', (e) => { rodMm = Number(e.target.value); container.querySelector('#chLenVal').textContent = `${rodMm} mm`; render(); });
    container.querySelector('#chOrder').addEventListener('change', (e) => { order = Number(e.target.value); render(); });
    container.querySelector('#chT').addEventListener('input', (e) => { tempC = Number(e.target.value); container.querySelector('#chTVal').textContent = `${tempC} °C`; render(); });
    container.querySelector('#chEa').addEventListener('input', (e) => { eaKj = Number(e.target.value); container.querySelector('#chEaVal').textContent = `${eaKj} kJ/mol`; render(); });
    container.querySelector('#chC0').addEventListener('input', (e) => { c0 = Number(e.target.value); container.querySelector('#chC0Val').textContent = `${c0.toFixed(2)} M`; render(); });
    container.querySelector('#chPka').addEventListener('input', (e) => { pKa = Number(e.target.value); container.querySelector('#chPkaVal').textContent = pKa.toFixed(2); render(); });
    container.querySelector('#chRat').addEventListener('input', (e) => { ratioSaltAcid = Number(e.target.value); container.querySelector('#chRatVal').textContent = ratioSaltAcid.toFixed(2); render(); });
    container.querySelector('#chAdd').addEventListener('input', (e) => { addAcidMl = Number(e.target.value); container.querySelector('#chAddVal').textContent = `${addAcidMl} mL`; render(); });

    container.querySelector('#chLogBtn').addEventListener('click', () => {
      if (!trainer.takeReading()) trainer.renderAll();
    });

    buildChemTrainer();
    render();
    return ZCOER.canvas.bindLifecycle(render);
  };
})(window);
