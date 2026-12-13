/**
 * Simulation 12: Wave Optics, Young's Double-Slit Interference & Fourier Harmonics
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  function wavelengthToHex(nm) {
    if (nm < 450) return '#8b5cf6';
    if (nm < 495) return '#3b82f6';
    if (nm < 570) return '#10b981';
    if (nm < 595) return '#eab308';
    if (nm < 625) return '#f97316';
    return '#ef4444';
  }

  ZCOER.simulations.opticsWave = function (container, onLog, initPreset) {
    let mode = (initPreset && initPreset.mode) || 'slit', lambdaNm = 550, slitSepMm = 0.5, screenM = 1.5;
    let waveform = 'square', harmonicsN = 5, freqHz = 2;

    container.innerHTML = `
      <div class="sim-shell">
        <div class="sim-controls">
          <div class="sim-group">
            <label class="sim-label-row" for="optMode"><span>Wave / Optics Module</span></label>
            <select id="optMode" class="select">
              <option value="slit" ${mode === 'slit' ? 'selected' : ''}>Young's Double-Slit Optical Interference</option>
              <option value="fourier" ${mode === 'fourier' ? 'selected' : ''}>Fourier Harmonic Series Synthesizer</option>
            </select>
          </div>
          <div id="slitCtrls" class="sim-group" style="gap:11px;">
            <div class="sim-group"><label class="sim-label-row" for="optLam"><span>Laser Wavelength (&lambda;)</span><span id="optLamVal" class="sim-pill">${lambdaNm} nm</span></label><input id="optLam" type="range" min="400" max="700" step="10" value="${lambdaNm}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="optD"><span>Slit Separation (d)</span><span id="optDVal" class="sim-pill">${slitSepMm.toFixed(2)} mm</span></label><input id="optD" type="range" min="0.2" max="1.2" step="0.05" value="${slitSepMm}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="optScr"><span>Screen Distance (D)</span><span id="optScrVal" class="sim-pill">${screenM.toFixed(1)} m</span></label><input id="optScr" type="range" min="0.6" max="3.0" step="0.1" value="${screenM}" /></div>
          </div>
          <div id="fourCtrls" class="sim-group" style="display:none; gap:11px;">
            <div class="sim-group">
              <label class="sim-label-row" for="fourWave"><span>Target Waveform</span></label>
              <select id="fourWave" class="select">
                <option value="square">Square Wave (Odd Harmonics 1/k)</option>
                <option value="sawtooth">Sawtooth Wave (All Harmonics 1/k)</option>
                <option value="triangle">Triangle Wave (Odd 1/k^2)</option>
              </select>
            </div>
            <div class="sim-group"><label class="sim-label-row" for="fourN"><span>Harmonics Included (N)</span><span id="fourNVal" class="sim-pill">${harmonicsN}</span></label><input id="fourN" type="range" min="1" max="11" step="1" value="${harmonicsN}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="fourF"><span>Base Cycles</span><span id="fourFVal" class="sim-pill">${freqHz}</span></label><input id="fourF" type="range" min="1" max="4" step="1" value="${freqHz}" /></div>
          </div>
          <button id="optLogBtn" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Log Measurement</button>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div id="optT1L" class="tel-label">Fringe Width (&beta;)</div><div id="optT1" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="optT2L" class="tel-label">Wavelength / Base</div><div id="optT2" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="optT3L" class="tel-label">Order (D/d)</div><div id="optT3" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="optT4L" class="tel-label">Visible Region</div><div id="optT4" class="tel-val">Green</div></div>
          </div>
          <div id="optTrainerHost"></div>

          <div class="sim-card">
            <div class="sim-card-head"><strong id="optTitle" style="font-size:14px;">Interference Fringe Strip &amp; Intensity Profile I(y)</strong><span id="optBadge" class="badge badge-primary">Coherent Laser</span></div>
            <canvas id="optCanvas" class="sim-canvas" style="height:290px;"></canvas>
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#optCanvas');
    const trainerHost = container.querySelector('#optTrainerHost');
    let trainer = null;

    function buildOptTrainer() {
      const svg = ZCOER.bench.svg;
      const isSlit = mode === 'slit';
      trainer = ZCOER.bench.createInstrumentSetup(trainerHost, {
        title: isSlit ? "Optical Rail, Double-Slit Slide & Travelling Micrometer Eyepiece" : 'Harmonic Synthesizer & Vernier Frequency Graticule',
        viewBox: '0 0 820 205',
        maxHeight: 214,
        instructions: isSlit ? [
          'Click "1. Align He-Ne Laser Collimator" on the optical rail.',
          'Click "2. Mount Double-Slit Slide" at spacing d and set screen distance D.',
          'Click "3. Zero Travelling Microscope Vernier" on crosswire before measuring fringe width beta.'
        ] : [
          'Select Fundamental Oscillator Bank frequency.',
          'Select Harmonic Order Mask N and calibrate Vernier Scope Graticule.'
        ],
        instruments: isSlit ? [
          { id: 'laser', label: 'Align He-Ne Laser Tube', hint: `${lambdaNm} nm coherent beam` },
          { id: 'slit', label: 'Mount Double-Slit Stage', hint: `Slit d=${slitSepMm.toFixed(2)} mm` },
          { id: 'microscope', label: 'Zero Micrometer Eyepiece', hint: '0.01 mm travelling vernier' }
        ] : [
          { id: 'laser', label: 'Enable Harmonic Oscillator', hint: `${freqHz}x fundamental` },
          { id: 'slit', label: 'Lock Fourier Mode Mask', hint: `${waveform} wave (N=${harmonicsN})` },
          { id: 'microscope', label: 'Calibrate Scope Graticule', hint: 'Zero phase & ring marker' }
        ],
        renderArt: (st) => {
          const live = st.running;
          const betaMm = ((lambdaNm * 1e-9) * screenM / (slitSepMm * 1e-3)) * 1000;
          const hex = wavelengthToHex(lambdaNm);
          const aL = st.armed.has('laser'), aS = st.armed.has('slit'), aM = st.armed.has('microscope');
          return `
            <g data-bk-inst-toggle="laser" style="cursor:pointer;">
              <rect x="48" y="64" width="144" height="58" rx="6" fill="#1e293b" stroke="${aL ? '#3b82f6' : '#64748b'}" stroke-width="2"/>
              <text x="120" y="88" text-anchor="middle" fill="#f8fafc" font-size="10.5" font-weight="800">${isSlit ? 'He-Ne LASER' : 'OSC BANK'}</text>
              <text x="120" y="108" text-anchor="middle" fill="${aL ? '#93c5fd' : '#94a3b8'}" font-size="9.5">${isSlit ? `${lambdaNm} nm BEAM` : `${freqHz}x BASE`}</text>
            </g>
            ${live ? `<line x1="192" y1="93" x2="360" y2="93" stroke="${isSlit ? hex : '#38bdf8'}" stroke-width="3.4"/>` : `<line x1="192" y1="93" x2="360" y2="93" stroke="#cbd5e1" stroke-dasharray="4 3" stroke-width="2"/>`}
            <g data-bk-inst-toggle="slit" style="cursor:pointer;">
              <rect x="348" y="48" width="44" height="90" rx="5" fill="${aS ? '#e2e8f0' : '#f8fafc'}" stroke="${aS ? '#1d4ed8' : '#94a3b8'}" stroke-width="2"/>
              <text x="370" y="154" text-anchor="middle" fill="#0f172a" font-size="10" font-weight="800">${isSlit ? `d=${slitSepMm}mm` : waveform.toUpperCase()}</text>
            </g>
            <g data-bk-inst-toggle="microscope">
              ${svg.profilerUnit(468, 52, 270, isSlit ? 'TRAVELLING MICROSCOPE VERNIER' : 'FOURIER HARMONIC ANALYZER', live ? (isSlit ? `beta = ${betaMm.toFixed(2)} mm` : `N = ${harmonicsN} terms`) : (aM ? 'ZEROED 0.00' : 'CLICK TO ZERO'), isSlit ? `Screen D = ${screenM.toFixed(1)} m | Crosswire Ready` : `${waveform.toUpperCase()} Synthesis`, aM, live)}
            </g>
          `;
        },
        tableTitle: isSlit ? "Double-Slit Fringe Width Observation Table" : 'Fourier Harmonic Synthesis Observation Table',
        columns: isSlit ? ['Lambda (nm)', 'Slit d (mm)', 'Screen D (m)', 'Fringe Beta (mm)'] : ['Waveform', 'Harmonics N', 'Cycles'],
        readMeasurement: () => {
          if (isSlit) {
            const beta = ((lambdaNm * 1e-9) * screenM / (slitSepMm * 1e-3)) * 1000;
            return { cells: [lambdaNm, slitSepMm.toFixed(2), screenM.toFixed(1), beta.toFixed(2)], log: { Mode: 'Double-Slit', Wavelength_nm: lambdaNm, SlitSep_mm: slitSepMm, Screen_m: screenM, FringeWidth_mm: Number(beta.toFixed(2)) } };
          }
          return { cells: [waveform, harmonicsN, freqHz], log: { Mode: `Fourier-${waveform}`, Harmonics_N: harmonicsN, Cycles: freqHz } };
        },
        onLog,
        onStateChange: () => render()
      });
    }

    function render() {
      const isSlit = mode === 'slit';
      const live = trainer ? trainer.isRunning() : false;
      container.querySelector('#slitCtrls').style.display = isSlit ? 'flex' : 'none';
      container.querySelector('#fourCtrls').style.display = isSlit ? 'none' : 'flex';
      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 700, 290);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
      if (trainer) trainer.updateArt();
      if (!live) {
        container.querySelector('#optBadge').textContent = 'Awaiting Start';
      }

      if (isSlit) {
        const betaMm = ((lambdaNm * 1e-9) * screenM / (slitSepMm * 1e-3)) * 1000;
        const hex = wavelengthToHex(lambdaNm);
        container.querySelector('#optT1L').textContent = 'Fringe Width (beta)';
        container.querySelector('#optT1').textContent = `${betaMm.toFixed(2)} mm`;
        container.querySelector('#optT2L').textContent = 'Wavelength';
        container.querySelector('#optT2').textContent = `${lambdaNm} nm`;
        container.querySelector('#optT3L').textContent = 'Theta (1st Max)';
        container.querySelector('#optT3').textContent = `${((lambdaNm * 1e-6 / slitSepMm) * (180 / Math.PI)).toFixed(3)} deg`;
        container.querySelector('#optT4L').textContent = 'Photon Energy';
        container.querySelector('#optT4').textContent = `${(1240 / lambdaNm).toFixed(2)} eV`;
        container.querySelector('#optTitle').textContent = 'Optical Fringe Band & Cos^2 Intensity Profile';
        container.querySelector('#optBadge').textContent = `lambda = ${lambdaNm} nm`;

        // Fringe band at top
        const xPad = 48, bandW = W - 96;
        for (let x = 0; x < bandW; x++) {
          const yPosMm = ((x / bandW) - 0.5) * 14;
          const phasePhi = (Math.PI * yPosMm) / betaMm;
          const env = Math.pow(Math.sin(phasePhi * 0.22) / (phasePhi * 0.22 + 1e-6), 2);
          const intensity = Math.pow(Math.cos(phasePhi), 2) * (0.35 + 0.65 * env);
          ctx.fillStyle = hex;
          ctx.globalAlpha = Math.max(0.05, intensity);
          ctx.fillRect(xPad + x, 26, 1.4, 72);
        }
        ctx.globalAlpha = 1;
        ctx.strokeStyle = pal.grid; ctx.strokeRect(xPad, 26, bandW, 72);

        // Intensity I(y) curve below
        const baseY = 295, graphH = 155;
        ctx.strokeStyle = pal.grid; ctx.beginPath(); ctx.moveTo(xPad, baseY); ctx.lineTo(xPad + bandW, baseY); ctx.stroke();
        ctx.strokeStyle = hex; ctx.lineWidth = 2.5; ctx.beginPath();
        for (let k = 0; k <= 240; k++) {
          const yPosMm = ((k / 240) - 0.5) * 14;
          const phasePhi = (Math.PI * yPosMm) / betaMm;
          const env = Math.pow(Math.sin(phasePhi * 0.22) / (phasePhi * 0.22 + 1e-6), 2);
          const inten = Math.pow(Math.cos(phasePhi), 2) * (0.35 + 0.65 * env);
          const px = xPad + (k / 240) * bandW, py = baseY - inten * graphH;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.fillStyle = pal.muted; ctx.font = '11.5px Cascadia Mono, monospace';
        ctx.fillText('Screen Position (-7 mm -> +7 mm) | Fringe spacing beta = lambda * D / d', xPad, H - 14);
      } else {
        container.querySelector('#optT1L').textContent = 'Harmonics N';
        container.querySelector('#optT1').textContent = harmonicsN;
        container.querySelector('#optT2L').textContent = 'Waveform';
        container.querySelector('#optT2').textContent = waveform.toUpperCase();
        container.querySelector('#optT3L').textContent = 'Fundamental';
        container.querySelector('#optT3').textContent = `${freqHz} cycles`;
        container.querySelector('#optT4L').textContent = 'Gibbs Peak';
        container.querySelector('#optT4').textContent = harmonicsN >= 7 ? '~9% Ring' : 'Approximating';
        container.querySelector('#optTitle').textContent = 'Fourier Superposition Scope & Component Harmonics';
        container.querySelector('#optBadge').textContent = `${harmonicsN} Terms`;

        const xPad = 52, plotW = W - 104, midY = H * 0.52, amp = 96;
        ctx.strokeStyle = pal.grid; ctx.beginPath(); ctx.moveTo(xPad, midY); ctx.lineTo(xPad + plotW, midY); ctx.stroke();

        // Ideal reference faint
        ctx.strokeStyle = pal.grid; ctx.lineWidth = 1.6; ctx.beginPath();
        for (let i = 0; i <= 220; i++) {
          const u = (i / 220) * Math.PI * 2 * freqHz;
          let ideal = 0;
          if (waveform === 'square') ideal = Math.sin(u) >= 0 ? 1 : -1;
          else if (waveform === 'sawtooth') ideal = 1 - 2 * ((u / (2 * Math.PI)) % 1);
          else ideal = (2 / Math.PI) * Math.asin(Math.sin(u));
          const px = xPad + (i / 220) * plotW, py = midY - ideal * (amp * 0.78);
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Synthesized Fourier curve
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.8; ctx.beginPath();
        for (let i = 0; i <= 240; i++) {
          const u = (i / 240) * Math.PI * 2 * freqHz;
          let y = 0;
          for (let h = 1; h <= harmonicsN; h++) {
            const k = waveform === 'sawtooth' ? h : (2 * h - 1);
            if (waveform === 'square') y += (4 / Math.PI) * (Math.sin(k * u) / k);
            else if (waveform === 'sawtooth') y += (2 / Math.PI) * (Math.pow(-1, k + 1) * Math.sin(k * u) / k);
            else y += (8 / (Math.PI * Math.PI)) * (Math.pow(-1, (k - 1) / 2) * Math.sin(k * u) / (k * k));
          }
          const px = xPad + (i / 240) * plotW, py = midY - y * (amp * 0.78);
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }

    container.querySelector('#optMode').addEventListener('change', (e) => { mode = e.target.value; buildOptTrainer(); render(); });
    container.querySelector('#optLam').addEventListener('input', (e) => { lambdaNm = Number(e.target.value); container.querySelector('#optLamVal').textContent = `${lambdaNm} nm`; render(); });
    container.querySelector('#optD').addEventListener('input', (e) => { slitSepMm = Number(e.target.value); container.querySelector('#optDVal').textContent = `${slitSepMm.toFixed(2)} mm`; render(); });
    container.querySelector('#optScr').addEventListener('input', (e) => { screenM = Number(e.target.value); container.querySelector('#optScrVal').textContent = `${screenM.toFixed(1)} m`; render(); });
    container.querySelector('#fourWave').addEventListener('change', (e) => { waveform = e.target.value; render(); });
    container.querySelector('#fourN').addEventListener('input', (e) => { harmonicsN = Number(e.target.value); container.querySelector('#fourNVal').textContent = harmonicsN; render(); });
    container.querySelector('#fourF').addEventListener('input', (e) => { freqHz = Number(e.target.value); container.querySelector('#fourFVal').textContent = freqHz; render(); });
    container.querySelector('#optLogBtn').addEventListener('click', () => {
      if (!trainer.takeReading()) trainer.renderAll();
    });

    buildOptTrainer();
    render();
    return ZCOER.canvas.bindLifecycle(render);
  };
})(window);
