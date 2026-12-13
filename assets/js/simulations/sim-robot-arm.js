/**
 * Simulation 7: 2-DOF Planar Robotic Arm & Grashof 4-Bar Linkage Mechanism Workbench
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  ZCOER.simulations.robotArm = function (container, onLog, initPreset) {
    let mechMode = (initPreset && initPreset.mode) || 'arm2dof';
    let L1 = 120, L2 = 90, theta1Deg = 35, theta2Deg = 45, elbowSign = 1;
    let trace = [], ikStatus = 'Forward Kinematics', animId = null, targetCrosshair = null;

    // 4-Bar Linkage params (mm): g=ground, a=crank, b=coupler, c=rocker
    let fGround = 160, fCrank = 60, fCoupler = 150, fRocker = 120, crankDeg = 45, spinning = false;
    let fourBarTrace = [];

    container.innerHTML = `
      <div class="sim-shell">
        <div class="sim-controls">
          <div class="sim-group">
            <label class="sim-label-row" for="mechMode"><span>Kinematic Mechanism</span></label>
            <select id="mechMode" class="select">
              <option value="arm2dof" ${mechMode === 'arm2dof' ? 'selected' : ''}>2-DOF Planar Robotic Arm (FK / IK)</option>
              <option value="fourbar" ${mechMode === 'fourbar' ? 'selected' : ''}>Grashof 4-Bar Linkage Mechanism</option>
            </select>
          </div>

          <div id="armCtrls" class="sim-group" style="gap:12px;">
            <div class="sim-group"><label class="sim-label-row" for="robL1"><span>Link 1 (L1)</span><span id="robL1Val" class="sim-pill">${L1} mm</span></label><input id="robL1" type="range" min="60" max="150" step="5" value="${L1}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="robL2"><span>Link 2 (L2)</span><span id="robL2Val" class="sim-pill">${L2} mm</span></label><input id="robL2" type="range" min="40" max="130" step="5" value="${L2}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="robT1"><span>Joint 1 (&theta;1)</span><span id="robT1Val" class="sim-pill">${theta1Deg}&deg;</span></label><input id="robT1" type="range" min="-180" max="180" step="1" value="${theta1Deg}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="robT2"><span>Joint 2 (&theta;2)</span><span id="robT2Val" class="sim-pill">${theta2Deg}&deg;</span></label><input id="robT2" type="range" min="-175" max="175" step="1" value="${theta2Deg}" /></div>
            <div class="sim-group">
              <label class="sim-label-row" for="robBranch"><span>IK Branch</span></label>
              <select id="robBranch" class="select">
                <option value="1">Elbow-Down (+theta2)</option>
                <option value="-1">Elbow-Up (-theta2)</option>
              </select>
            </div>
            <p style="font-size:12px; color:var(--muted); line-height:1.45;">Click inside the shaded workspace to animate Inverse Kinematics smoothly to your target.</p>
          </div>

          <div id="fbCtrls" class="sim-group" style="display:none; gap:12px;">
            <div class="sim-group"><label class="sim-label-row" for="fbAng"><span>Crank Input (&theta;2)</span><span id="fbAngVal" class="sim-pill">${crankDeg}&deg;</span></label><input id="fbAng" type="range" min="0" max="360" step="2" value="${crankDeg}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="fbR2"><span>Crank (r2)</span><span id="fbR2Val" class="sim-pill">${fCrank} mm</span></label><input id="fbR2" type="range" min="35" max="100" step="5" value="${fCrank}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="fbR3"><span>Coupler (r3)</span><span id="fbR3Val" class="sim-pill">${fCoupler} mm</span></label><input id="fbR3" type="range" min="90" max="200" step="5" value="${fCoupler}" /></div>
            <div class="sim-group"><label class="sim-label-row" for="fbR4"><span>Rocker (r4)</span><span id="fbR4Val" class="sim-pill">${fRocker} mm</span></label><input id="fbR4" type="range" min="70" max="170" step="5" value="${fRocker}" /></div>
            <button id="fbDriveBtn" type="button" class="btn btn-primary btn-sm">${ZCOER.icon('play', 14)} Drive Crank</button>
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
            <button id="robClearTrace" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('refresh', 14)} Clear Path</button>
            <button id="robLogBtn" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Log State</button>
          </div>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div id="robT1L" class="tel-label">End-Effector</div><div id="telXY" class="tel-val">0, 0</div></div>
            <div class="tel-cell"><div id="robT2L" class="tel-label">Joints</div><div id="telThetas" class="tel-val">35, 45</div></div>
            <div class="tel-cell"><div id="robT3L" class="tel-label">det(J)</div><div id="telDetJ" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="robT4L" class="tel-label">Status</div><div id="telIK" class="tel-val">FK</div></div>
          </div>
          <div id="robTrainerHost"></div>

          <div class="sim-card">
            <div class="sim-card-head"><strong id="robStageTitle" style="font-size:14px;">2-DOF Workspace &amp; Manipulator</strong><span id="robBadge" class="badge badge-primary">Reachable</span></div>
            <canvas id="robCanvas" class="sim-canvas" style="height:310px; cursor:crosshair;"></canvas>
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#robCanvas');
    const t1Slider = container.querySelector('#robT1');
    const t2Slider = container.querySelector('#robT2');
    const trainerHost = container.querySelector('#robTrainerHost');
    let trainer = null;

    function buildRobTrainer() {
      const svg = ZCOER.bench.svg;
      const isArm = mechMode === 'arm2dof';
      trainer = ZCOER.bench.createInstrumentSetup(trainerHost, {
        title: isArm ? 'Joint Rotary Encoders, Gripper Laser Target & Servo Kinematics Calibration' : '4-Bar Rotary Protractor Encoder & Grashof Crank Rig',
        viewBox: '0 0 820 205',
        maxHeight: 214,
        instructions: [
          'Click "1. Home Joint Optical Encoders" to zero angular datum axes (θ1 = 0°, θ2 = 0°).',
          'Click "2. Calibrate End-Effector Laser Scale" to lock Cartesian coordinate frame (X, Y).',
          'Click "3. Enable Servo Drive Motors", then Verify Instruments -> Start -> Take Reading.'
        ],
        instruments: [
          { id: 'home', label: 'Home Optical Encoders', hint: isArm ? `θ1=${theta1Deg}°, θ2=${theta2Deg}°` : `Crank θ2=${crankDeg}°` },
          { id: 'laser', label: 'Laser Tip Coordinate Target', hint: 'Calibrate XY workspace frame' },
          { id: 'servo', label: 'Release Servo Holding Brake', hint: `Links ${isArm ? `${L1}/${L2}mm` : `${fGround}-${fCrank}`}` }
        ],
        renderArt: (st) => {
          const live = st.running;
          const k = fk();
          const fb = solveFourBar(crankDeg);
          const aH = st.armed.has('home'), aL = st.armed.has('laser'), aS = st.armed.has('servo');
          return `
            <g data-bk-inst-toggle="home">
              ${svg.dialGauge(56, 48, isArm ? 'ENC θ1' : 'CRANK θ2', `${isArm ? theta1Deg : crankDeg}°`, isArm ? theta1Deg : crankDeg, aH)}
              ${svg.dialGauge(164, 48, isArm ? 'ENC θ2' : 'ROCKER θ4', isArm ? `${theta2Deg}°` : (fb.valid ? `${fb.th4Deg.toFixed(0)}°` : 'Lock'), isArm ? theta2Deg : (fb.valid ? fb.th4Deg : 0), aH)}
            </g>
            <g data-bk-inst-toggle="servo" style="cursor:pointer;">
              <rect x="284" y="56" width="176" height="90" rx="8" fill="#1e293b" stroke="${aS ? '#10b981' : '#64748b'}" stroke-width="2"/>
              <text x="372" y="84" text-anchor="middle" fill="#f8fafc" font-size="11" font-weight="800">${isArm ? `2-DOF ARM (${L1}/${L2}mm)` : '4-BAR GRASHOF'}</text>
              <text x="372" y="108" text-anchor="middle" fill="${live ? '#34d399' : '#94a3b8'}" font-size="10">${live ? 'SERVO ACTIVE' : (aS ? 'BRAKE RELEASED' : 'CLICK SERVO ENABLE')}</text>
              <text x="372" y="128" text-anchor="middle" fill="#cbd5e1" font-size="9">${isArm ? `det(J) = ${k.detJ.toFixed(0)}` : (fb.grashof ? 'Grashof Class I' : 'Non-Grashof')}</text>
            </g>
            <g data-bk-inst-toggle="laser">
              ${svg.profilerUnit(496, 56, 266, isArm ? 'LASER GRIPPER POSE (X, Y)' : 'ROCKER ANGLE READOUT', live ? (isArm ? `(${k.x2.toFixed(0)}, ${k.y2.toFixed(0)}) mm` : (fb.valid ? `${fb.th4Deg.toFixed(1)}°` : 'TOGGLE')) : (aL ? 'DATUM LOCKED' : 'ALIGN TARGET'), 'Kinematic Coordinate Scale', aL, live)}
            </g>
          `;
        },
        tableTitle: isArm ? '2-DOF Kinematics Position Observation Table' : '4-Bar Rocker Angle Observation Table',
        columns: isArm ? ['L1/L2 (mm)', 'Theta1,2', 'End X (mm)', 'End Y (mm)', 'det(J)'] : ['Links', 'Crank th2', 'Rocker th4', 'Grashof'],
        readMeasurement: () => {
          if (isArm) {
            const k = fk();
            return { cells: [`${L1}/${L2}`, `${theta1Deg},${theta2Deg}`, k.x2.toFixed(1), k.y2.toFixed(1), Math.round(k.detJ)], log: { Mechanism: '2-DOF Arm', L1_L2: `${L1}/${L2}`, Theta1_2: `${theta1Deg}/${theta2Deg}`, EndX: Number(k.x2.toFixed(1)), EndY: Number(k.y2.toFixed(1)), detJ: Number(k.detJ.toFixed(0)) } };
          }
          const fb = solveFourBar(crankDeg);
          return { cells: [`${fGround}-${fCrank}-${fCoupler}-${fRocker}`, crankDeg, fb.valid ? fb.th4Deg.toFixed(1) : 'Lock', fb.grashof ? 'Yes' : 'No'], log: { Mechanism: '4-Bar', Links: `${fGround}-${fCrank}-${fCoupler}-${fRocker}`, CrankDeg: crankDeg, RockerDeg: fb.valid ? Number(fb.th4Deg.toFixed(1)) : 'Lock', Grashof: fb.grashof ? 'Yes' : 'No' } };
        },
        onLog,
        onStateChange: () => render()
      });
    }

    function fk() {
      const t1 = (theta1Deg * Math.PI) / 180, t2 = (theta2Deg * Math.PI) / 180;
      const x1 = L1 * Math.cos(t1), y1 = L1 * Math.sin(t1);
      const x2 = x1 + L2 * Math.cos(t1 + t2), y2 = y1 + L2 * Math.sin(t1 + t2);
      return { x1, y1, x2, y2, detJ: L1 * L2 * Math.sin(t2) };
    }

    function solveFourBar(th2Deg) {
      const links = [fGround, fCrank, fCoupler, fRocker].sort((a, b) => a - b);
      const grashof = links[0] + links[3] <= links[1] + links[2];
      const th2 = (th2Deg * Math.PI) / 180;
      const ax = fCrank * Math.cos(th2), ay = fCrank * Math.sin(th2);
      const dx = fGround - ax, dy = 0 - ay;
      const diag = Math.hypot(dx, dy);
      if (diag > fCoupler + fRocker || diag < Math.abs(fCoupler - fRocker)) {
        return { valid: false, grashof, th2Deg, ax, ay };
      }
      const cosBeta = (fCoupler * fCoupler + diag * diag - fRocker * fRocker) / (2 * fCoupler * diag);
      const beta = Math.acos(Math.max(-1, Math.min(1, cosBeta)));
      const phi = Math.atan2(dy, dx);
      const th3 = phi + beta;
      const bx = ax + fCoupler * Math.cos(th3), by = ay + fCoupler * Math.sin(th3);
      const th4 = Math.atan2(by, bx - fGround);
      const cx = (ax + bx) / 2 + 28 * Math.cos(th3 + Math.PI / 2);
      const cy = (ay + by) / 2 + 28 * Math.sin(th3 + Math.PI / 2);
      return { valid: true, grashof, ax, ay, bx, by, cx, cy, th3Deg: (th3 * 180) / Math.PI, th4Deg: (th4 * 180) / Math.PI };
    }

    function stopDrive() {
      spinning = false;
      if (animId) { cancelAnimationFrame(animId); animId = null; }
      const driveBtn = container.querySelector('#fbDriveBtn');
      if (driveBtn) driveBtn.innerHTML = `${ZCOER.icon('play', 14)} Drive Crank`;
    }

    function animateToAngles(goal1, goal2) {
      stopDrive();
      const start1 = theta1Deg, start2 = theta2Deg;
      const tStart = performance.now(), dur = 300;
      function frame(now) {
        const u = Math.min(1, (now - tStart) / dur);
        const ease = 1 - Math.pow(1 - u, 3);
        theta1Deg = Math.round(start1 + (goal1 - start1) * ease);
        theta2Deg = Math.round(start2 + (goal2 - start2) * ease);
        t1Slider.value = theta1Deg; t2Slider.value = theta2Deg;
        container.querySelector('#robT1Val').textContent = `${theta1Deg} deg`;
        container.querySelector('#robT2Val').textContent = `${theta2Deg} deg`;
        render();
        if (u < 1) animId = requestAnimationFrame(frame);
      }
      animId = requestAnimationFrame(frame);
    }

    function solveIK(tx, ty) {
      const r2 = tx * tx + ty * ty, r = Math.sqrt(r2), rMin = Math.abs(L1 - L2), rMax = L1 + L2;
      if (r > rMax || r < rMin) { ikStatus = 'Out of Workspace'; render(); return; }
      targetCrosshair = { x: tx, y: ty };
      const cosT2 = Math.max(-1, Math.min(1, (r2 - L1 * L1 - L2 * L2) / (2 * L1 * L2)));
      const sinT2 = elbowSign * Math.sqrt(Math.max(0, 1 - cosT2 * cosT2));
      const t2 = Math.atan2(sinT2, cosT2);
      const t1 = Math.atan2(ty, tx) - Math.atan2(L2 * Math.sin(t2), L1 + L2 * Math.cos(t2));
      ikStatus = elbowSign > 0 ? 'IK Elbow-Down' : 'IK Elbow-Up';
      animateToAngles(Math.round((t1 * 180) / Math.PI), Math.round((t2 * 180) / Math.PI));
    }

    function renderArm(ctx, W, H, pal, isDark) {
      const cx = W / 2, cy = H / 2 + 12, scale = 0.72;
      const k = fk();
      trace.push({ x: k.x2, y: k.y2 });
      if (trace.length > 90) trace.shift();

      const singularity = Math.abs(k.detJ) < 420;
      container.querySelector('#robT1L').textContent = 'End-Effector';
      container.querySelector('#telXY').textContent = `${k.x2.toFixed(1)}, ${k.y2.toFixed(1)}`;
      container.querySelector('#robT2L').textContent = 'Joints (t1, t2)';
      container.querySelector('#telThetas').textContent = `${theta1Deg}d, ${theta2Deg}d`;
      container.querySelector('#robT3L').textContent = 'det(J)';
      container.querySelector('#telDetJ').textContent = k.detJ.toFixed(0);
      container.querySelector('#robT4L').textContent = 'Mode';
      container.querySelector('#telIK').textContent = ikStatus;
      const badge = container.querySelector('#robBadge');
      badge.textContent = singularity ? 'Near Singularity' : 'Reachable Workspace';
      badge.className = `badge ${singularity ? 'badge-warning' : 'badge-primary'}`;

      ctx.strokeStyle = pal.grid; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(W, cy); ctx.moveTo(cx, 0); ctx.lineTo(cx, H); ctx.stroke();

      ctx.fillStyle = isDark ? 'rgba(59, 130, 246, 0.08)' : 'rgba(29, 78, 216, 0.06)';
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.45)'; ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.arc(cx, cy, (L1 + L2) * scale, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = pal.bg;
      ctx.beginPath(); ctx.arc(cx, cy, Math.abs(L1 - L2) * scale, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);

      if (trace.length > 1) {
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.6; ctx.beginPath();
        trace.forEach((pt, idx) => { const sx = cx + pt.x * scale, sy = cy - pt.y * scale; if (idx === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy); });
        ctx.stroke();
      }

      if (targetCrosshair) {
        const tx = cx + targetCrosshair.x * scale, ty = cy - targetCrosshair.y * scale;
        ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(tx - 8, ty); ctx.lineTo(tx + 8, ty); ctx.moveTo(tx, ty - 8); ctx.lineTo(tx, ty + 8); ctx.stroke();
      }

      const j1x = cx + k.x1 * scale, j1y = cy - k.y1 * scale, j2x = cx + k.x2 * scale, j2y = cy - k.y2 * scale;
      ctx.lineCap = 'round'; ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(j1x, j1y); ctx.stroke();
      ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(j1x, j1y); ctx.lineTo(j2x, j2y); ctx.stroke();

      [ [cx, cy, '#334155', 7], [j1x, j1y, '#334155', 6], [j2x, j2y, singularity ? '#f59e0b' : '#10b981', 7] ].forEach(([x, y, c, r]) => {
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
      });
    }

    function renderFourBar(ctx, W, H, pal) {
      const fb = solveFourBar(crankDeg);
      const ox = W * 0.34, oy = H * 0.56, scale = 1.35;

      container.querySelector('#robT1L').textContent = 'Grashof Status';
      container.querySelector('#telXY').textContent = fb.grashof ? 'Crank-Rocker' : 'Non-Grashof';
      container.querySelector('#robT2L').textContent = 'Crank Angle';
      container.querySelector('#telThetas').textContent = `${crankDeg} deg`;
      container.querySelector('#robT3L').textContent = 'Coupler Angle';
      container.querySelector('#telDetJ').textContent = fb.valid ? `${fb.th3Deg.toFixed(1)} deg` : 'Locked';
      container.querySelector('#robT4L').textContent = 'Rocker Angle';
      container.querySelector('#telIK').textContent = fb.valid ? `${fb.th4Deg.toFixed(1)} deg` : 'Limit';
      const badge = container.querySelector('#robBadge');
      badge.textContent = fb.valid ? (fb.grashof ? 's + l <= p + q (Valid)' : 'Circuit Bounded') : 'Toggle Limit Exceeded';
      badge.className = `badge ${fb.valid ? 'badge-success' : 'badge-warning'}`;

      ctx.strokeStyle = pal.grid; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, oy); ctx.lineTo(W, oy); ctx.stroke();

      const o2x = ox, o2y = oy, o4x = ox + fGround * scale, o4y = oy;
      // Ground link
      ctx.setLineDash([6, 4]); ctx.strokeStyle = pal.muted; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(o2x, o2y); ctx.lineTo(o4x, o4y); ctx.stroke(); ctx.setLineDash([]);

      if (fb.valid) {
        fourBarTrace.push({ x: fb.cx, y: fb.cy });
        if (fourBarTrace.length > 140) fourBarTrace.shift();
        if (fourBarTrace.length > 1) {
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.8; ctx.beginPath();
          fourBarTrace.forEach((p, idx) => { const sx = ox + p.x * scale, sy = oy - p.y * scale; if (idx === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy); });
          ctx.stroke();
        }
        const ax = ox + fb.ax * scale, ay = oy - fb.ay * scale;
        const bx = ox + fb.bx * scale, by = oy - fb.by * scale;
        const cx = ox + fb.cx * scale, cy = oy - fb.cy * scale;

        ctx.lineCap = 'round';
        ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(o2x, o2y); ctx.lineTo(ax, ay); ctx.stroke();
        ctx.strokeStyle = '#10b981'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(o4x, o4y); ctx.stroke();
        ctx.fillStyle = 'rgba(16, 185, 129, 0.16)'; ctx.strokeStyle = '#10b981'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill(); ctx.stroke();

        [ [o2x, o2y, '#334155'], [o4x, o4y, '#334155'], [ax, ay, '#ffffff'], [bx, by, '#ffffff'], [cx, cy, '#38bdf8'] ].forEach(([px, py, c]) => {
          ctx.fillStyle = c; ctx.beginPath(); ctx.arc(px, py, 5.5, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.5; ctx.stroke();
        });
      }
    }

    function render() {
      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 700, 310);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);
      if (mechMode === 'arm2dof') renderArm(ctx, W, H, pal, isDark);
      else renderFourBar(ctx, W, H, pal);
      if (trainer) trainer.updateArt();
    }

    canvas.addEventListener('click', (e) => {
      if (mechMode !== 'arm2dof') return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * 700;
      const py = ((e.clientY - rect.top) / rect.height) * 310;
      solveIK((px - 350) / 0.72, (167 - py) / 0.72);
    });

    container.querySelector('#mechMode').addEventListener('change', (e) => {
      stopDrive();
      mechMode = e.target.value;
      const isArm = mechMode === 'arm2dof';
      container.querySelector('#armCtrls').style.display = isArm ? 'flex' : 'none';
      container.querySelector('#fbCtrls').style.display = isArm ? 'none' : 'flex';
      container.querySelector('#robStageTitle').textContent = isArm ? '2-DOF Workspace & Manipulator' : 'Grashof 4-Bar Linkage & Coupler Trace';
      buildRobTrainer();
      render();
    });

    container.querySelector('#robL1').addEventListener('input', (e) => { L1 = Number(e.target.value); container.querySelector('#robL1Val').textContent = `${L1} mm`; trace = []; render(); });
    container.querySelector('#robL2').addEventListener('input', (e) => { L2 = Number(e.target.value); container.querySelector('#robL2Val').textContent = `${L2} mm`; trace = []; render(); });
    t1Slider.addEventListener('input', (e) => { stopDrive(); theta1Deg = Number(e.target.value); ikStatus = 'Forward Kinematics'; container.querySelector('#robT1Val').textContent = `${theta1Deg} deg`; render(); });
    t2Slider.addEventListener('input', (e) => { stopDrive(); theta2Deg = Number(e.target.value); ikStatus = 'Forward Kinematics'; container.querySelector('#robT2Val').textContent = `${theta2Deg} deg`; render(); });
    container.querySelector('#robBranch').addEventListener('change', (e) => { elbowSign = Number(e.target.value); if (targetCrosshair) solveIK(targetCrosshair.x, targetCrosshair.y); });

    container.querySelector('#fbAng').addEventListener('input', (e) => { stopDrive(); crankDeg = Number(e.target.value); container.querySelector('#fbAngVal').textContent = `${crankDeg} deg`; render(); });
    container.querySelector('#fbR2').addEventListener('input', (e) => { fCrank = Number(e.target.value); container.querySelector('#fbR2Val').textContent = `${fCrank} mm`; fourBarTrace = []; render(); });
    container.querySelector('#fbR3').addEventListener('input', (e) => { fCoupler = Number(e.target.value); container.querySelector('#fbR3Val').textContent = `${fCoupler} mm`; fourBarTrace = []; render(); });
    container.querySelector('#fbR4').addEventListener('input', (e) => { fRocker = Number(e.target.value); container.querySelector('#fbR4Val').textContent = `${fRocker} mm`; fourBarTrace = []; render(); });

    container.querySelector('#fbDriveBtn').addEventListener('click', () => {
      if (spinning) { stopDrive(); return; }
      spinning = true;
      container.querySelector('#fbDriveBtn').innerHTML = `${ZCOER.icon('pause', 14)} Pause Crank`;
      function stepCrank() {
        if (!spinning) return;
        crankDeg = (crankDeg + 2) % 360;
        container.querySelector('#fbAng').value = crankDeg;
        container.querySelector('#fbAngVal').textContent = `${crankDeg} deg`;
        render();
        animId = requestAnimationFrame(stepCrank);
      }
      animId = requestAnimationFrame(stepCrank);
    });

    container.querySelector('#robClearTrace').addEventListener('click', () => { trace = []; fourBarTrace = []; targetCrosshair = null; render(); });
    container.querySelector('#robLogBtn').addEventListener('click', () => {
      if (!trainer.takeReading()) trainer.renderAll();
    });

    if (mechMode === 'fourbar') {
      container.querySelector('#armCtrls').style.display = 'none';
      container.querySelector('#fbCtrls').style.display = 'flex';
      container.querySelector('#robStageTitle').textContent = 'Grashof 4-Bar Linkage & Coupler Trace';
    }
    buildRobTrainer();
    render();
    return ZCOER.canvas.bindLifecycle(render, stopDrive);
  };
})(window);
