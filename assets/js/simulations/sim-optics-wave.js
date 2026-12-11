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
          <div class="sim-card">
            <div class="sim-card-head"><strong id="optTitle" style="font-size:14px;">Interference Fringe Strip &amp; Intensity Profile I(y)</strong><span id="optBadge" class="badge badge-primary">Coherent Laser</span></div>
            <canvas id="optCanvas" class="sim-canvas" style="height:340px;"></canvas>
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#optCanvas');

    function render() {
      const isSlit = mode === 'slit';
      container.querySelector('#slitCtrls').style.display = isSlit ? 'flex' : 'none';
      container.querySelector('#fourCtrls').style.display = isSlit ? 'none' : 'flex';
      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 700, 340);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);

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

    container.querySelector('#optMode').addEventListener('change', (e) => { mode = e.target.value; render(); });
    container.querySelector('#optLam').addEventListener('input', (e) => { lambdaNm = Number(e.target.value); container.querySelector('#optLamVal').textContent = `${lambdaNm} nm`; render(); });
    container.querySelector('#optD').addEventListener('input', (e) => { slitSepMm = Number(e.target.value); container.querySelector('#optDVal').textContent = `${slitSepMm.toFixed(2)} mm`; render(); });
    container.querySelector('#optScr').addEventListener('input', (e) => { screenM = Number(e.target.value); container.querySelector('#optScrVal').textContent = `${screenM.toFixed(1)} m`; render(); });
    container.querySelector('#fourWave').addEventListener('change', (e) => { waveform = e.target.value; render(); });
    container.querySelector('#fourN').addEventListener('input', (e) => { harmonicsN = Number(e.target.value); container.querySelector('#fourNVal').textContent = harmonicsN; render(); });
    container.querySelector('#fourF').addEventListener('input', (e) => { freqHz = Number(e.target.value); container.querySelector('#fourFVal').textContent = freqHz; render(); });
    container.querySelector('#optLogBtn').addEventListener('click', () => {
      if (!onLog) return;
      if (mode === 'slit') {
        const beta = ((lambdaNm * 1e-9) * screenM / (slitSepMm * 1e-3)) * 1000;
        onLog({ Mode: 'Double-Slit', Wavelength_nm: lambdaNm, SlitSep_mm: slitSepMm, Screen_m: screenM, FringeWidth_mm: Number(beta.toFixed(2)) });
      } else {
        onLog({ Mode: `Fourier-${waveform}`, Harmonics_N: harmonicsN, Cycles: freqHz });
      }
    });

    render();
    return ZCOER.canvas.bindLifecycle(render);
  };
})(window);
