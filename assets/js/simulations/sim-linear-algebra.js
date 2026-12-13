/**
 * Simulation 13: Mathematics — 2x2 Matrix Transformations, Determinant & Eigenvalues
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  const PRESETS = {
    shear: { label: 'Horizontal Shear', a: 1.0, b: 0.8, c: 0.0, d: 1.0 },
    rot45: { label: 'Rotation 45 deg', a: 0.71, b: -0.71, c: 0.71, d: 0.71 },
    scale: { label: 'Anisotropic Eigen-Scale', a: 1.6, b: 0.4, c: 0.3, d: 0.9 },
    reflect: { label: 'Reflection X-Y Swap', a: 0.0, b: 1.0, c: 1.0, d: 0.0 },
    singular: { label: 'Rank-1 Projection (det=0)', a: 1.0, b: 0.5, c: 1.0, d: 0.5 }
  };

  ZCOER.simulations.linearAlgebra = function (container, onLog, initPreset) {
    let initPre = (initPreset && PRESETS[initPreset.preset]) ? PRESETS[initPreset.preset] : PRESETS.scale;
    let a = initPre.a, b = initPre.b, c = initPre.c, d = initPre.d;

    container.innerHTML = `
      <div class="sim-shell">
        <div class="sim-controls">
          <div class="sim-group">
            <label class="sim-label-row" for="matPreset"><span>Matrix Preset A</span></label>
            <select id="matPreset" class="select">
              <option value="scale" selected>Anisotropic Eigen-Scale</option>
              <option value="shear">Horizontal Shear</option>
              <option value="rot45">Rotation (Complex Eigen)</option>
              <option value="reflect">Reflection (Swap Axes)</option>
              <option value="singular">Rank-1 Projection (det=0)</option>
            </select>
          </div>
          <div class="sim-group"><label class="sim-label-row" for="mA"><span>a (Row 1, Col 1)</span><span id="mAVal" class="sim-pill">${a.toFixed(2)}</span></label><input id="mA" type="range" min="-2.0" max="2.5" step="0.1" value="${a}" /></div>
          <div class="sim-group"><label class="sim-label-row" for="mB"><span>b (Row 1, Col 2)</span><span id="mBVal" class="sim-pill">${b.toFixed(2)}</span></label><input id="mB" type="range" min="-2.0" max="2.0" step="0.1" value="${b}" /></div>
          <div class="sim-group"><label class="sim-label-row" for="mC"><span>c (Row 2, Col 1)</span><span id="mCVal" class="sim-pill">${c.toFixed(2)}</span></label><input id="mC" type="range" min="-2.0" max="2.0" step="0.1" value="${c}" /></div>
          <div class="sim-group"><label class="sim-label-row" for="mD"><span>d (Row 2, Col 2)</span><span id="mDVal" class="sim-pill">${d.toFixed(2)}</span></label><input id="mD" type="range" min="-2.0" max="2.5" step="0.1" value="${d}" /></div>
          <button id="matLogBtn" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Log Matrix State</button>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div class="tel-label">Determinant det(A)</div><div id="matDet" class="tel-val">0</div></div>
            <div class="tel-cell"><div class="tel-label">Trace tr(A)</div><div id="matTr" class="tel-val">0</div></div>
            <div class="tel-cell"><div class="tel-label">Eigenvalues</div><div id="matEig" class="tel-val">0</div></div>
            <div class="tel-cell"><div class="tel-label">Invertibility</div><div id="matInv" class="tel-val">Invertible</div></div>
          </div>
          <div id="matTrainerHost"></div>

          <div class="sim-card">
            <div class="sim-card-head"><strong style="font-size:14px;">Transformed Unit Space, Basis (i', j') &amp; Eigenvectors</strong><span id="matBadge" class="badge badge-primary">Linear Map</span></div>
            <canvas id="matCanvas" class="sim-canvas" style="height:290px;"></canvas>
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#matCanvas');
    const trainerHost = container.querySelector('#matTrainerHost');
    const svg = ZCOER.bench.svg;

    let trainer = null;
    trainer = ZCOER.bench.createInstrumentSetup(trainerHost, {
      title: '2x2 Linear Map Basis Inspector & Eigen-Spectrum Analyzer',
      tone: 'software',
      viewBox: '0 0 820 198',
      maxHeight: 205,
      instructions: [
        'Click "1. Lock Standard Unit Basis (e1, e2)" on the Euclidean grid.',
        'Click "2. Load 2x2 Operator Matrix A" coefficients.',
        'Click "3. Arm Determinant & Eigen Analyzer", then Verify Instruments -> Start -> Take Reading.'
      ],
      instruments: [
        { id: 'basis', label: 'Lock Unit Basis (e1, e2)', hint: 'î=(1,0), ĵ=(0,1)' },
        { id: 'matrix', label: 'Load 2x2 Matrix A', hint: `[${a.toFixed(1)}, ${b.toFixed(1)}; ${c.toFixed(1)}, ${d.toFixed(1)}]` },
        { id: 'eigen', label: 'Arm det(A) & Eigen Probe', hint: 'Compute area scale & spectrum' }
      ],
      renderArt: (st) => {
        const det = a * d - b * c;
        const live = st.running;
        const aB = st.armed.has('basis'), aM = st.armed.has('matrix'), aE = st.armed.has('eigen');
        return `
          <g data-bk-inst-toggle="basis">
            ${svg.profilerUnit(46, 56, 200, 'STANDARD BASIS', '(1,0), (0,1)', 'Unit Square Area = 1', aB, live)}
          </g>
          <g data-bk-inst-toggle="matrix">
            ${svg.profilerUnit(282, 56, 244, '2x2 MATRIX OPERATOR A', `[${a.toFixed(1)}, ${b.toFixed(1)}; ${c.toFixed(1)}, ${d.toFixed(1)}]`, `Trace tr(A) = ${(a + d).toFixed(2)}`, aM, live)}
          </g>
          <g data-bk-inst-toggle="eigen">
            ${svg.profilerUnit(558, 56, 214, 'DETERMINANT & EIGEN METER', live ? `det(A) = ${det.toFixed(2)}` : (aE ? 'PROBE ARMED' : 'CLICK TO ARM'), Math.abs(det) < 0.05 ? 'Singular Space' : 'Invertible Rank 2', aE, live)}
          </g>
        `;
      },
      tableTitle: 'Matrix Transformation & Eigenvalue Observation Table',
      columns: ['Matrix A', 'det(A)', 'Trace tr(A)', 'Eigenvalues', 'Rank'],
      readMeasurement: () => {
        const det = a * d - b * c, tr = a + d, disc = tr * tr - 4 * det;
        const eig = disc >= 0 ? `${((tr + Math.sqrt(disc)) / 2).toFixed(2)}, ${((tr - Math.sqrt(disc)) / 2).toFixed(2)}` : 'Complex';
        const rank = Math.abs(det) < 0.05 ? 'Rank<=1' : 'Rank 2';
        return { cells: [`[${a.toFixed(1)},${b.toFixed(1)};${c.toFixed(1)},${d.toFixed(1)}]`, det.toFixed(2), tr.toFixed(2), eig, rank], log: { Matrix: `[${a},${b}; ${c},${d}]`, Det: Number(det.toFixed(2)), Trace: Number(tr.toFixed(2)), Rank: rank } };
      },
      onLog,
      onStateChange: () => render()
    });

    function drawArrow(ctx, x1, y1, x2, y2, color, width) {
      ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      const ang = Math.atan2(y2 - y1, x2 - x1);
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - 9 * Math.cos(ang - 0.4), y2 - 9 * Math.sin(ang - 0.4));
      ctx.lineTo(x2 - 9 * Math.cos(ang + 0.4), y2 - 9 * Math.sin(ang + 0.4));
      ctx.closePath(); ctx.fill();
    }

    function render() {
      const det = a * d - b * c;
      const tr = a + d;
      const disc = tr * tr - 4 * det;
      let eigText = '';
      if (disc >= 0) {
        const l1 = (tr + Math.sqrt(disc)) / 2;
        const l2 = (tr - Math.sqrt(disc)) / 2;
        eigText = `${l1.toFixed(2)}, ${l2.toFixed(2)}`;
      } else {
        eigText = `${(tr / 2).toFixed(2)} +/- ${(Math.sqrt(-disc) / 2).toFixed(2)}i`;
      }

      container.querySelector('#matDet').textContent = det.toFixed(2);
      container.querySelector('#matTr').textContent = tr.toFixed(2);
      container.querySelector('#matEig').textContent = eigText;
      container.querySelector('#matInv').textContent = Math.abs(det) < 0.05 ? 'Singular (Rank<=1)' : 'Invertible (Rank 2)';

      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 700, 290);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);

      const ox = W / 2, oy = H / 2, sc = 56;
      const mapPt = (x, y) => [ox + (a * x + b * y) * sc, oy - (c * x + d * y) * sc];

      // Warped coordinate grid
      ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.22)' : 'rgba(29, 78, 216, 0.16)';
      ctx.lineWidth = 1;
      for (let k = -4; k <= 4; k++) {
        let p1 = mapPt(k, -4), p2 = mapPt(k, 4);
        ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
        p1 = mapPt(-4, k); p2 = mapPt(4, k);
        ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
      }

      // Transformed Unit Parallelogram (Area = |det(A)|)
      const [x0, y0] = mapPt(0, 0), [x1, y1] = mapPt(1, 0), [x11, y11] = mapPt(1, 1), [x01, y01] = mapPt(0, 1);
      ctx.fillStyle = det >= 0 ? 'rgba(16, 185, 129, 0.22)' : 'rgba(239, 68, 68, 0.22)';
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x11, y11); ctx.lineTo(x01, y01); ctx.closePath(); ctx.fill();

      // Basis vectors i' and j'
      drawArrow(ctx, ox, oy, x1, y1, '#10b981', 3);
      drawArrow(ctx, ox, oy, x01, y01, '#f59e0b', 3);
      ctx.fillStyle = pal.fg; ctx.font = '700 11.5px Cascadia Mono, monospace';
      ctx.fillText(`i'(${a.toFixed(1)},${c.toFixed(1)})`, x1 + 6, y1);
      ctx.fillText(`j'(${b.toFixed(1)},${d.toFixed(1)})`, x01 + 6, y01);
      ctx.fillStyle = pal.muted;
      ctx.fillText(`Unit Area Scale = |det(A)| = ${Math.abs(det).toFixed(2)}`, 16, 26);
      if (trainer) trainer.updateArt();
    }

    function syncInputs() {
      container.querySelector('#mA').value = a; container.querySelector('#mAVal').textContent = a.toFixed(2);
      container.querySelector('#mB').value = b; container.querySelector('#mBVal').textContent = b.toFixed(2);
      container.querySelector('#mC').value = c; container.querySelector('#mCVal').textContent = c.toFixed(2);
      container.querySelector('#mD').value = d; container.querySelector('#mDVal').textContent = d.toFixed(2);
      render();
    }

    container.querySelector('#matPreset').addEventListener('change', (e) => {
      const p = PRESETS[e.target.value];
      if (p) { a = p.a; b = p.b; c = p.c; d = p.d; syncInputs(); }
    });
    container.querySelector('#mA').addEventListener('input', (e) => { a = Number(e.target.value); syncInputs(); });
    container.querySelector('#mB').addEventListener('input', (e) => { b = Number(e.target.value); syncInputs(); });
    container.querySelector('#mC').addEventListener('input', (e) => { c = Number(e.target.value); syncInputs(); });
    container.querySelector('#mD').addEventListener('input', (e) => { d = Number(e.target.value); syncInputs(); });
    container.querySelector('#matLogBtn').addEventListener('click', () => {
      if (!trainer.takeReading()) trainer.renderAll();
    });

    render();
    return ZCOER.canvas.bindLifecycle(render);
  };
})(window);
