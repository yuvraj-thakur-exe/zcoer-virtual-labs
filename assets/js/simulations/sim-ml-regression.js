/**
 * Simulation 6: Linear Regression & Batch Gradient Descent (HiDPI + R^2 Goodness-of-Fit)
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  function createDataset(type) {
    const pts = [];
    for (let i = 0; i < 18; i++) {
      const x = 0.08 + (i / 17) * 0.84;
      let y = 0.18 + 0.68 * x;
      if (type === 'noisy') y += (Math.random() - 0.5) * 0.22;
      else if (type === 'outliers') { y += (Math.random() - 0.5) * 0.08; if (i === 3) y = 0.9; if (i === 14) y = 0.14; }
      else y += (Math.random() - 0.5) * 0.04;
      pts.push({ x, y: Math.max(0.05, Math.min(0.95, y)) });
    }
    return pts;
  }

  ZCOER.simulations.mlRegression = function (container, onLog) {
    let points = createDataset('noisy'), w = 0.0, b = 0.5, lr = 0.15, epoch = 0, lossHist = [], timer = null;

    container.innerHTML = `
      <div class="sim-shell">
        <div class="sim-controls">
          <div class="sim-group">
            <label class="sim-label-row" for="mlPreset"><span>Dataset Preset</span></label>
            <select id="mlPreset" class="select">
              <option value="noisy">Noisy Linear Trend</option>
              <option value="clean">Clean Linear Relationship</option>
              <option value="outliers">Dataset With Outliers</option>
            </select>
          </div>
          <div class="sim-group"><label class="sim-label-row" for="mlLr"><span>Learning Rate (&alpha;)</span><span id="mlLrVal" class="sim-pill">${lr.toFixed(2)}</span></label><input id="mlLr" type="range" min="0.01" max="1.20" step="0.01" value="${lr}" /></div>
          <p style="font-size:12px; color:var(--muted); line-height:1.5;">Click inside the Scatter Plot to add custom training samples.</p>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
            <button id="mlTrainBtn" type="button" class="btn btn-primary btn-sm">${ZCOER.icon('play', 14)} Train</button>
            <button id="mlStepBtn" type="button" class="btn btn-secondary btn-sm">+10 Epochs</button>
            <button id="mlResetBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('refresh', 14)} Reset</button>
            <button id="mlClearPts" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('trash', 14)} Clear</button>
          </div>
          <button id="mlLogBtn" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Log Training Run</button>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div class="tel-label">Epoch</div><div id="telEpoch" class="tel-val">0</div></div>
            <div class="tel-cell"><div class="tel-label">MSE Loss</div><div id="telMse" class="tel-val">0.0000</div></div>
            <div class="tel-cell"><div class="tel-label">R^2 Score</div><div id="telR2" class="tel-val">0.000</div></div>
            <div class="tel-cell"><div class="tel-label">Hypothesis</div><div id="telEq" class="tel-val">0.00x + 0.50</div></div>
          </div>
          <div id="mlTrainerHost"></div>

          <div class="grid-2" style="gap:14px;">
            <div class="sim-card">
              <div class="sim-card-head"><strong style="font-size:14px;">2D Hypothesis Space</strong><span id="mlPtsCount" class="badge">18 pts</span></div>
              <canvas id="mlScatter" class="sim-canvas" style="height:280px; cursor:crosshair;"></canvas>
            </div>
            <div class="sim-card">
              <div class="sim-card-head"><strong style="font-size:14px;">MSE Loss History</strong><span class="badge badge-primary">J(w, b)</span></div>
              <canvas id="mlLossCanvas" class="sim-canvas" style="height:280px;"></canvas>
            </div>
          </div>
        </div>
      </div>
    `;

    const scatter = container.querySelector('#mlScatter');
    const lossCanvas = container.querySelector('#mlLossCanvas');
    const trainerHost = container.querySelector('#mlTrainerHost');
    const svg = ZCOER.bench.svg;

    let trainer = null;
    trainer = ZCOER.bench.createInstrumentSetup(trainerHost, {
      title: 'ML Dataset Validator, Gradient Optimizer & MSE Loss Monitor',
      tone: 'software',
      viewBox: '0 0 820 198',
      maxHeight: 205,
      instructions: [
        'Click "1. Validate Training Dataset (X, y)" to lock current scatter points.',
        'Click "2. Initialize Hypothesis Weights (w, b)" and learning rate alpha.',
        'Click "3. Arm MSE Loss & R^2 Monitor", then Verify Instruments -> Start -> Train & Take Reading.'
      ],
      instruments: [
        { id: 'dataset', label: 'Validate Training Samples', hint: `${points.length} (X, y) samples` },
        { id: 'weights', label: 'Initialize Weights (w, b)', hint: `alpha = ${lr.toFixed(2)}` },
        { id: 'lossmeter', label: 'Arm MSE & R^2 Loss Meter', hint: 'Monitor epoch convergence' }
      ],
      renderArt: (st) => {
        const m = metrics();
        const live = st.running;
        const aD = st.armed.has('dataset'), aW = st.armed.has('weights'), aM = st.armed.has('lossmeter');
        return `
          <g data-bk-inst-toggle="dataset">
            ${svg.profilerUnit(46, 56, 215, 'DATASET (X, Y)', `${points.length} pts`, `lr = ${lr.toFixed(2)}`, aD, live)}
          </g>
          <g data-bk-inst-toggle="weights">
            ${svg.profilerUnit(292, 56, 232, 'GRADIENT DESCENT', `Epoch ${epoch}`, `y = ${w.toFixed(2)}x + ${b.toFixed(2)}`, aW, live)}
          </g>
          <g data-bk-inst-toggle="lossmeter">
            ${svg.profilerUnit(554, 56, 218, 'LOSS & FIT EVALUATOR', live ? `R² = ${m.r2.toFixed(3)}` : (aM ? 'METER ARMED' : 'CLICK TO ARM'), `MSE = ${m.mse.toFixed(4)}`, aM, live)}
          </g>
        `;
      },
      tableTitle: 'Gradient Descent Convergence Observation Table',
      columns: ['Points', 'Alpha', 'Epochs', 'Slope w', 'Intercept b', 'R^2', 'MSE'],
      readMeasurement: () => {
        const m = metrics();
        return {
          cells: [points.length, lr.toFixed(2), epoch, w.toFixed(3), b.toFixed(3), m.r2.toFixed(3), m.mse.toFixed(4)],
          log: { Points: points.length, Alpha: lr.toFixed(2), Epochs: epoch, Slope_w: w.toFixed(3), Intercept_b: b.toFixed(3), R2: m.r2.toFixed(3), MSE: m.mse.toFixed(4) }
        };
      },
      onLog,
      onStateChange: () => render()
    });
    const trainBtn = container.querySelector('#mlTrainBtn');

    function metrics() {
      if (!points.length) return { mse: 0, r2: 0 };
      const meanY = points.reduce((s, p) => s + p.y, 0) / points.length;
      let ssRes = 0, ssTot = 0;
      for (const p of points) {
        const err = w * p.x + b - p.y;
        ssRes += err * err;
        ssTot += (p.y - meanY) * (p.y - meanY);
      }
      const mse = ssRes / points.length;
      const r2 = ssTot > 1e-8 ? 1 - ssRes / ssTot : 0;
      return { mse, r2 };
    }

    function stepEpoch(count) {
      if (!points.length) return;
      for (let c = 0; c < count; c++) {
        let dw = 0, db = 0, n = points.length;
        for (const p of points) {
          const err = w * p.x + b - p.y;
          dw += (2 / n) * err * p.x;
          db += (2 / n) * err;
        }
        w -= lr * dw; b -= lr * db; epoch++;
        lossHist.push(Math.min(2, metrics().mse));
        if (lossHist.length > 120) lossHist.shift();
      }
      render();
    }

    function render() {
      const m = metrics();
      container.querySelector('#telEpoch').textContent = epoch;
      container.querySelector('#telMse').textContent = Number.isFinite(m.mse) ? m.mse.toFixed(4) : 'Diverged';
      container.querySelector('#telR2').textContent = Number.isFinite(m.r2) ? m.r2.toFixed(3) : 'N/A';
      container.querySelector('#telEq').textContent = Number.isFinite(w) ? `${w.toFixed(2)}x + ${b.toFixed(2)}` : 'Diverged';
      container.querySelector('#mlPtsCount').textContent = `${points.length} pts`;

      const sc = ZCOER.canvas.setup(scatter, 380, 280);
      const pal = ZCOER.canvas.palette(sc.isDark);
      const sCtx = sc.ctx;
      sCtx.fillStyle = pal.bg; sCtx.fillRect(0, 0, sc.W, sc.H);
      sCtx.strokeStyle = pal.grid; sCtx.lineWidth = 1;
      for (let i = 1; i < 5; i++) {
        sCtx.beginPath(); sCtx.moveTo((i / 5) * sc.W, 0); sCtx.lineTo((i / 5) * sc.W, sc.H); sCtx.stroke();
        sCtx.beginPath(); sCtx.moveTo(0, (i / 5) * sc.H); sCtx.lineTo(sc.W, (i / 5) * sc.H); sCtx.stroke();
      }

      for (const p of points) {
        const px = p.x * sc.W, py = (1 - p.y) * sc.H, predY = (1 - (w * p.x + b)) * sc.H;
        sCtx.strokeStyle = 'rgba(217,119,6,0.35)'; sCtx.lineWidth = 1;
        sCtx.beginPath(); sCtx.moveTo(px, py); sCtx.lineTo(px, predY); sCtx.stroke();
        sCtx.fillStyle = '#3b82f6'; sCtx.beginPath(); sCtx.arc(px, py, 5, 0, Math.PI * 2); sCtx.fill();
      }

      if (Number.isFinite(w) && Number.isFinite(b)) {
        sCtx.strokeStyle = '#10b981'; sCtx.lineWidth = 2.5;
        sCtx.beginPath(); sCtx.moveTo(0, (1 - b) * sc.H); sCtx.lineTo(sc.W, (1 - (w + b)) * sc.H); sCtx.stroke();
      }

      const lc = ZCOER.canvas.setup(lossCanvas, 340, 280);
      const lCtx = lc.ctx;
      lCtx.fillStyle = pal.bg; lCtx.fillRect(0, 0, lc.W, lc.H);
      const pad = 34, pw = lc.W - pad - 14, ph = lc.H - pad - 18;
      lCtx.strokeStyle = pal.muted; lCtx.lineWidth = 1;
      lCtx.beginPath(); lCtx.moveTo(pad, 14); lCtx.lineTo(pad, 14 + ph); lCtx.lineTo(pad + pw, 14 + ph); lCtx.stroke();

      if (lossHist.length > 1) {
        const maxL = Math.max(...lossHist, 0.05);
        lCtx.strokeStyle = '#f59e0b'; lCtx.lineWidth = 2.2; lCtx.beginPath();
        lossHist.forEach((l, idx) => {
          const x = pad + (idx / Math.max(1, lossHist.length - 1)) * pw, y = 14 + ph - (l / maxL) * ph;
          if (idx === 0) lCtx.moveTo(x, y); else lCtx.lineTo(x, y);
        });
        lCtx.stroke();
      }
      lCtx.fillStyle = pal.muted; lCtx.font = '11px Cascadia Mono, monospace';
      lCtx.fillText('Epochs ->', pad + pw / 2 - 28, lc.H - 10);
      if (trainer) trainer.updateArt();
    }

    function stopTrain() { if (timer) { clearInterval(timer); timer = null; } trainBtn.innerHTML = `${ZCOER.icon('play', 14)} Train`; }
    function resetModel() { stopTrain(); w = 0.0; b = 0.5; epoch = 0; lossHist = [metrics().mse]; render(); }

    scatter.addEventListener('click', (e) => {
      const rect = scatter.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width, y = 1 - (e.clientY - rect.top) / rect.height;
      points.push({ x: Math.max(0.02, Math.min(0.98, x)), y: Math.max(0.02, Math.min(0.98, y)) });
      render();
    });
    container.querySelector('#mlPreset').addEventListener('change', (e) => { points = createDataset(e.target.value); resetModel(); });
    container.querySelector('#mlLr').addEventListener('input', (e) => { lr = Number(e.target.value); container.querySelector('#mlLrVal').textContent = lr.toFixed(2); });
    trainBtn.addEventListener('click', () => {
      if (timer) { stopTrain(); return; }
      trainBtn.innerHTML = `${ZCOER.icon('pause', 14)} Pause`;
      timer = setInterval(() => stepEpoch(3), 50);
    });
    container.querySelector('#mlStepBtn').addEventListener('click', () => { stopTrain(); stepEpoch(10); });
    container.querySelector('#mlResetBtn').addEventListener('click', resetModel);
    container.querySelector('#mlClearPts').addEventListener('click', () => { points = []; resetModel(); });
    container.querySelector('#mlLogBtn').addEventListener('click', () => {
      if (!trainer.takeReading()) trainer.renderAll();
    });

    lossHist = [metrics().mse];
    render();
    return ZCOER.canvas.bindLifecycle(render, stopTrain);
  };
})(window);
