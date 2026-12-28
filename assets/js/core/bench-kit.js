/**
 * ZCOER Virtual Labs — Shared Physical Apparatus Wiring & Observation Table Kit
 * Standardizes interactive terminal wiring (Instructions, Check Connections, Start, Reset)
 * and live On-Bench Physical Observation Tables across all 17 simulation engines.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  const WIRE_COLORS = ['#dc2626', '#111827', '#2563eb', '#059669', '#d97706', '#7c3aed', '#0891b2', '#db2777'];

  function edgeKey(a, b) {
    const sa = String(a), sb = String(b);
    return sa < sb ? `${sa}-${sb}` : `${sb}-${sa}`;
  }

  function hasPath(pairsSet, internalBridges, start, target) {
    const adj = {};
    const add = (u, v) => {
      if (!adj[u]) adj[u] = [];
      if (!adj[v]) adj[v] = [];
      adj[u].push(v);
      adj[v].push(u);
    };
    pairsSet.forEach((k) => {
      const idx = k.indexOf('-');
      if (idx > 0) add(k.slice(0, idx), k.slice(idx + 1));
    });
    (internalBridges || []).forEach(([u, v]) => add(String(u), String(v)));
    const seen = new Set([String(start)]);
    const q = [String(start)];
    while (q.length) {
      const cur = q.shift();
      if (cur === String(target)) return true;
      (adj[cur] || []).forEach((nxt) => {
        if (!seen.has(nxt)) { seen.add(nxt); q.push(nxt); }
      });
    }
    return false;
  }

  function validatePairs(pairsSet, reqGroups) {
    for (const grp of reqGroups) {
      // grp can be [a, b] OR { label, options: [[a,b], [a,c]] }
      if (Array.isArray(grp)) {
        if (!pairsSet.has(edgeKey(grp[0], grp[1]))) {
          return { ok: false, msg: `Missing wire connection: Pin ${grp[0]} <-> Pin ${grp[1]}. Open Instructions for help.` };
        }
      } else if (grp && Array.isArray(grp.options)) {
        const matched = grp.options.some(([u, v]) => pairsSet.has(edgeKey(u, v)));
        if (!matched) {
          return { ok: false, msg: `Missing wire connection: ${grp.label || grp.options.map((p) => p.join('-')).join(' or ')}.` };
        }
      }
    }
    return { ok: true, msg: 'Connections Verified! Click Start to power apparatus and enable Take Reading.' };
  }

  function attachReadingTable(hostEl, spec) {
    if (!hostEl) return null;
    const rows = [];
    const cols = Array.isArray(spec.columns) ? spec.columns : ['Parameter', 'Reading'];

    function render() {
      const canAdd = typeof spec.canTake === 'function' ? spec.canTake() : true;
      hostEl.innerHTML = `
        <div class="sim-card bk-reading-card">
          <div class="sim-card-head">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <strong style="font-size:13.5px;">${spec.title || 'Physical Lab Observation Readings Table'}</strong>
              <span class="badge ${rows.length >= 3 ? 'badge-success' : 'badge-primary'}">${rows.length} Reading${rows.length === 1 ? '' : 's'}</span>
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button type="button" class="btn ${canAdd ? 'btn-primary' : 'btn-slate-disabled'} btn-sm" data-bk-add ${canAdd ? '' : 'disabled'} title="${canAdd ? 'Record current instrument reading into table' : 'Connect wires, Check Connections & Start before taking readings'}">
                ${ZCOER.icon ? ZCOER.icon('plus', 13) : '+'} Take Reading
              </button>
              ${rows.length ? `<button type="button" class="btn btn-secondary btn-sm" data-bk-clear>Clear</button>` : ''}
            </div>
          </div>
          ${rows.length ? `
            <div class="table-wrap" style="max-height:220px; overflow:auto; border-radius:0; border:none; border-top:1px solid var(--border);">
              <table class="data-table">
                <thead>
                  <tr><th>Sr.</th>${cols.map((c) => `<th>${ZCOER.escapeHtml ? ZCOER.escapeHtml(c) : c}</th>`).join('')}</tr>
                </thead>
                <tbody>
                  ${rows.map((r, i) => `
                    <tr>
                      <td class="mono">${i + 1}</td>
                      ${r.cells.map((v) => `<td class="mono">${ZCOER.escapeHtml ? ZCOER.escapeHtml(v) : v}</td>`).join('')}
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : `<div style="padding:12px 14px; font-size:12.5px; color:var(--muted);">No bench readings taken yet. Adjust controls, then click <strong>Take Reading</strong> to build your practical table.</div>`}
        </div>
      `;
      const addBtn = hostEl.querySelector('[data-bk-add]');
      if (addBtn) {
        addBtn.addEventListener('click', () => {
          if (typeof spec.onTake === 'function') spec.onTake();
        });
      }
      const clrBtn = hostEl.querySelector('[data-bk-clear]');
      if (clrBtn) {
        clrBtn.addEventListener('click', () => {
          rows.length = 0;
          render();
          if (typeof spec.onClear === 'function') spec.onClear();
        });
      }
    }

    render();
    return {
      addRow(cells, logObj) {
        rows.push({ cells: cells.map((v) => String(v)), raw: logObj });
        render();
        if (typeof spec.onLog === 'function' && logObj) spec.onLog(logObj);
      },
      refresh: render,
      getRows: () => rows.slice()
    };
  }

  function createTrainer(hostEl, spec) {
    let wires = [];
    let selectedPin = null;
    let checkedOk = false;
    let running = false;
    let showInst = false;
    let statusMsg = spec.initialMsg || 'Click numbered terminals (e.g. 1 -> 2) to wire the apparatus, then click Check Connections.';
    let statusKind = 'info';

    hostEl.innerHTML = `
      <div class="sim-card bg-blueprint bk-trainer-card">
        <div class="circuit-bench-header" data-bk-header></div>
        <div class="bk-step-live-bar" data-bk-stepbar></div>
        <div data-bk-inst-slot></div>
        <div style="background:#ffffff; border:1px solid #cbd5e1; border-radius:6px; padding:8px 10px 6px; margin:8px 12px 0; overflow-x:auto;">
          <svg data-bk-svg viewBox="${spec.viewBox || '0 0 820 220'}" width="100%" style="min-width:580px; max-height:${spec.maxHeight || 228}px; display:block;"></svg>
        </div>
        <div data-bk-footer style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; padding:10px 12px 12px;"></div>
      </div>
      <div data-bk-table-slot style="margin-top:12px;"></div>
    `;

    const headEl = hostEl.querySelector('[data-bk-header]');
    const stepBarEl = hostEl.querySelector('[data-bk-stepbar]');
    const instSlot = hostEl.querySelector('[data-bk-inst-slot]');
    const svgEl = hostEl.querySelector('[data-bk-svg]');
    const footEl = hostEl.querySelector('[data-bk-footer]');
    const tableSlot = hostEl.querySelector('[data-bk-table-slot]');

    const tableCtrl = spec.columns ? attachReadingTable(tableSlot, {
      title: spec.tableTitle || 'Apparatus Observation Readings Table',
      columns: spec.columns,
      canTake: () => running,
      onTake: () => {
        if (!running || typeof spec.readMeasurement !== 'function') return;
        const m = spec.readMeasurement();
        if (m && m.cells) {
          tableCtrl.addRow(m.cells, m.log);
          if (typeof spec.onStateChange === 'function') spec.onStateChange({ checkedOk, running, readings: tableCtrl.getRows() });
        }
      },
      onLog: spec.onLog,
      onClear: () => {
        if (typeof spec.onStateChange === 'function') spec.onStateChange({ checkedOk, running, readings: [] });
      }
    }) : null;

    function getPairsSet() {
      return new Set(wires.map((w) => edgeKey(w.a, w.b)));
    }

    function renderSvgOnly() {
      const pins = spec.pins || [];
      const wiresSvg = wires.map((w, idx) => {
        const p1 = pins.find((p) => String(p.id) === String(w.a));
        const p2 = pins.find((p) => String(p.id) === String(w.b));
        if (!p1 || !p2) return '';
        const mx = (p1.x + p2.x) / 2;
        const drop = Math.max(22, Math.abs(p1.x - p2.x) * 0.16 + (idx % 3) * 12);
        const cy = Math.min(208, Math.max(p1.y, p2.y) + drop);
        return `<path data-bk-wire="${idx}" d="M ${p1.x} ${p1.y} Q ${mx} ${cy} ${p2.x} ${p2.y}" fill="none" stroke="${w.color}" stroke-width="3" stroke-linecap="round" style="cursor:pointer;"><title>Click wire ${w.a}-${w.b} to disconnect</title></path>`;
      }).join('');

      const nextPair = (!checkedOk && Array.isArray(spec.autoWires))
        ? spec.autoWires.find(([u, v]) => !getPairsSet().has(edgeKey(u, v)))
        : null;
      const pinsSvg = pins.map((p) => {
        const isSel = String(selectedPin) === String(p.id);
        const isNextTarget = !isSel && nextPair && (String(nextPair[0]) === String(p.id) || String(nextPair[1]) === String(p.id));
        const halo = isSel
          ? `<circle cx="${p.x}" cy="${p.y}" r="11" fill="none" stroke="#f59e0b" stroke-width="2" />`
          : (isNextTarget ? `<circle cx="${p.x}" cy="${p.y}" r="11" fill="none" stroke="#2563eb" stroke-width="1.8" stroke-dasharray="3,2" />` : '');
        return `
          <g data-bk-pin="${p.id}" tabindex="0" role="button" aria-label="Wire terminal ${p.id}" aria-pressed="${isSel}" style="cursor:pointer; outline:none;">
            <circle cx="${p.x}" cy="${p.y}" r="${isSel ? 12 : 9}" fill="transparent" />
            ${halo}
            <circle cx="${p.x}" cy="${p.y}" r="${isSel ? 7.5 : 6}" fill="${isSel ? '#3b82f6' : (p.color || '#dc2626')}" stroke="#ffffff" stroke-width="1.8" />
            <text x="${p.lx !== undefined ? p.lx : p.x}" y="${p.ly !== undefined ? p.ly : p.y - 11}" text-anchor="${p.anchor || 'middle'}" fill="#0284c7" font-size="11.5" font-weight="800">${p.id}</text>
          </g>
        `;
      }).join('');

      const artMarkup = typeof spec.renderArt === 'function' ? spec.renderArt({ checkedOk, running, wires }) : '';
      svgEl.innerHTML = `${artMarkup}${wiresSvg}${pinsSvg}`;

      svgEl.querySelectorAll('[data-bk-pin]').forEach((el) => {
        const handlePinSelect = () => {
          const pinId = el.getAttribute('data-bk-pin');
          if (!selectedPin) {
            selectedPin = pinId;
            statusMsg = `Selected terminal ${pinId}. Click another terminal to complete wire.`;
            statusKind = 'info';
          } else if (String(selectedPin) === String(pinId)) {
            selectedPin = null;
          } else {
            const k = edgeKey(selectedPin, pinId);
            if (!wires.some((w) => edgeKey(w.a, w.b) === k)) {
              wires.push({ a: selectedPin, b: pinId, color: WIRE_COLORS[wires.length % WIRE_COLORS.length] });
            }
            selectedPin = null;
            checkedOk = false;
            running = false;
            statusKind = 'info';
            statusMsg = `${wires.length} wire(s) placed. Click Check Connections when ready.`;
          }
          renderAll();
        };
        el.addEventListener('click', handlePinSelect);
        el.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handlePinSelect();
          }
        });
      });

      svgEl.querySelectorAll('[data-bk-wire]').forEach((el) => {
        el.addEventListener('click', () => {
          const idx = Number(el.getAttribute('data-bk-wire'));
          wires.splice(idx, 1);
          checkedOk = false;
          running = false;
          statusKind = 'info';
          statusMsg = 'Wire removed. Reconnect and click Check Connections.';
          renderAll();
        });
      });
    }

    function renderAll() {
      const badgeText = running ? (spec.badgeRunning || 'LIVE BENCH ACTIVE') : (checkedOk ? 'VERIFIED' : `${wires.length} Wire${wires.length === 1 ? '' : 's'}`);
      headEl.innerHTML = `
        <span class="circuit-bench-title">${spec.title || 'Apparatus Workbench'}</span>
        <div style="display:flex; gap:8px; align-items:center;">
          <span class="badge" style="background:#ffffff; color:#0f172a; font-size:11px;">${badgeText}</span>
          <button type="button" data-bk-inst-btn class="btn btn-crimson btn-sm">Instructions</button>
        </div>
      `;
      headEl.querySelector('[data-bk-inst-btn]').addEventListener('click', () => {
        showInst = !showInst;
        renderAll();
      });

      if (stepBarEl) {
        const pairs = getPairsSet();
        const reqs = Array.isArray(spec.autoWires) ? spec.autoWires : [];
        let nextWireText = '';
        if (running) {
          nextWireText = '<strong>Live Power ON:</strong> Adjust dials on the left, observe live meter &amp; plotted curve, and click <strong>Take Reading</strong>.';
        } else if (checkedOk) {
          nextWireText = '<strong>All Connections Verified:</strong> Click <strong>Start</strong> (green button below) to power the circuit &amp; enable plotting.';
        } else if (reqs.length) {
          const nextIdx = reqs.findIndex(([u, v]) => !pairs.has(edgeKey(u, v)));
          if (nextIdx >= 0) {
            const [u, v] = reqs[nextIdx];
            nextWireText = `<strong>Step ${nextIdx + 1} of ${reqs.length}:</strong> ${selectedPin ? `Now click highlighted terminal <strong>${v}</strong> to complete connection (${u} &harr; ${v})` : `Connect terminal <strong>${u}</strong> with terminal <strong>${v}</strong>`}.`;
          } else {
            nextWireText = '<strong>All Wires Placed:</strong> Click <strong>Check Connections</strong> (red button below) to verify circuit.';
          }
        } else {
          nextWireText = `<strong>Guide:</strong> Connect terminals or open <strong>Instructions</strong>.`;
        }
        const checklistHtml = reqs.length
          ? `<div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:6px; width:100%;">${reqs.map(([u, v], idx) => {
              const done = pairs.has(edgeKey(u, v));
              const isCurr = !checkedOk && !done && reqs.findIndex(([a, b]) => !pairs.has(edgeKey(a, b))) === idx;
              const style = done
                ? 'background:color-mix(in srgb, #10b981 14%, transparent); border-color:#10b981; color:#047857;'
                : (isCurr ? 'background:color-mix(in srgb, #2563eb 12%, transparent); border-color:#2563eb; color:var(--primary); font-weight:700;' : 'background:var(--surface-solid); border-color:var(--border); color:var(--muted);');
              return `<span style="font-size:11px; padding:2px 8px; border-radius:99px; border:1px solid; ${style}">${idx + 1}. Connect ${u} &harr; ${v}${done ? ' ✓' : ''}</span>`;
            }).join('')}</div>`
          : '';
        stepBarEl.innerHTML = `<div style="flex:1; min-width:240px;"><div>${nextWireText}</div>${checklistHtml}</div>${!checkedOk && reqs.length ? `<button type="button" data-bk-quickwire class="btn btn-secondary btn-sm" style="height:26px; font-size:11.5px; align-self:flex-start;">Auto-Wire</button>` : ''}`;
        const qw = stepBarEl.querySelector('[data-bk-quickwire]');
        if (qw) {
          qw.addEventListener('click', () => {
            wires = reqs.map(([a, b], i) => ({ a: String(a), b: String(b), color: WIRE_COLORS[i % WIRE_COLORS.length] }));
            selectedPin = null;
            const res = typeof spec.validate === 'function'
              ? spec.validate(getPairsSet(), wires)
              : validatePairs(getPairsSet(), spec.required || []);
            checkedOk = res.ok;
            statusMsg = res.msg;
            statusKind = res.ok ? 'success' : 'danger';
            renderAll();
          });
        }
      }

      instSlot.innerHTML = showInst ? `
        <div class="card" style="padding:11px 14px; margin:10px 12px 0; border-left:4px solid #dc2626; background:var(--bg-subtle); font-size:12.5px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
            <strong>Apparatus Setup &amp; Connection Instructions</strong>
            ${Array.isArray(spec.autoWires) && spec.autoWires.length ? `<button type="button" data-bk-autowire class="btn btn-primary btn-sm">Auto-Wire Connections</button>` : ''}
          </div>
          <ol style="padding-left:18px; line-height:1.6; margin:0; color:var(--ink-2);">
            ${(spec.instructions || []).map((li) => `<li>${li}</li>`).join('')}
          </ol>
        </div>
      ` : '';

      const autoBtn = instSlot.querySelector('[data-bk-autowire]');
      if (autoBtn) {
        autoBtn.addEventListener('click', () => {
          wires = spec.autoWires.map(([a, b], i) => ({ a: String(a), b: String(b), color: WIRE_COLORS[i % WIRE_COLORS.length] }));
          selectedPin = null;
          const res = typeof spec.validate === 'function'
            ? spec.validate(getPairsSet(), wires)
            : validatePairs(getPairsSet(), spec.required || []);
          checkedOk = res.ok;
          statusMsg = res.msg;
          statusKind = res.ok ? 'success' : 'danger';
          renderAll();
        });
      }

      renderSvgOnly();

      const msgCol = statusKind === 'danger' ? 'var(--danger)' : (statusKind === 'success' ? 'var(--success)' : 'var(--muted)');
      footEl.innerHTML = `
        <span style="font-size:12.5px; color:${msgCol}; font-weight:600;">${statusMsg}</span>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          ${running && tableCtrl ? `<button type="button" data-bk-take class="btn btn-primary btn-sm">Take Reading</button>` : ''}
          <button type="button" data-bk-check class="btn btn-crimson btn-sm">Check Connections</button>
          <button type="button" data-bk-start class="btn ${checkedOk ? 'btn-success' : 'btn-slate-disabled'} btn-sm" ${checkedOk ? '' : 'disabled'}>${running ? 'Running Live' : 'Start'}</button>
          <button type="button" data-bk-reset class="btn btn-amber btn-sm">Reset</button>
        </div>
      `;

      const takeTopBtn = footEl.querySelector('[data-bk-take]');
      if (takeTopBtn && tableCtrl) {
        takeTopBtn.addEventListener('click', () => {
          if (!running || typeof spec.readMeasurement !== 'function') return;
          const m = spec.readMeasurement();
          if (m && m.cells) tableCtrl.addRow(m.cells, m.log);
        });
      }

      footEl.querySelector('[data-bk-check]').addEventListener('click', () => {
        const res = typeof spec.validate === 'function'
          ? spec.validate(getPairsSet(), wires)
          : validatePairs(getPairsSet(), spec.required || []);
        checkedOk = res.ok;
        if (!res.ok) running = false;
        statusMsg = res.msg;
        statusKind = res.ok ? 'success' : 'danger';
        renderAll();
      });

      footEl.querySelector('[data-bk-start]').addEventListener('click', () => {
        if (!checkedOk) return;
        running = true;
        statusMsg = spec.startedMsg || 'Apparatus energized! Vary parameters and click Take Reading to record observations.';
        statusKind = 'success';
        renderAll();
      });

      footEl.querySelector('[data-bk-reset]').addEventListener('click', () => {
        wires = [];
        selectedPin = null;
        checkedOk = false;
        running = false;
        statusKind = 'info';
        statusMsg = spec.initialMsg || 'Reset complete. Wire apparatus terminals and click Check Connections.';
        renderAll();
      });

      if (tableCtrl) tableCtrl.refresh();
      if (typeof spec.onStateChange === 'function') {
        spec.onStateChange({ checkedOk, running, readings: tableCtrl ? tableCtrl.getRows() : [] });
      }
    }

    renderAll();

    return {
      updateArt: renderSvgOnly,
      renderAll,
      isRunning: () => running,
      isChecked: () => checkedOk,
      takeReading: () => {
        if (!running || !tableCtrl || typeof spec.readMeasurement !== 'function') return false;
        const m = spec.readMeasurement();
        if (m && m.cells) {
          tableCtrl.addRow(m.cells, m.log);
          return true;
        }
        return false;
      },
      getReadings: () => (tableCtrl ? tableCtrl.getRows() : []),
      refreshTable: () => { if (tableCtrl) tableCtrl.refresh(); }
    };
  }

  function createInstrumentSetup(hostEl, spec) {
    const instruments = Array.isArray(spec.instruments) ? spec.instruments : [];
    const armed = new Set();
    let checkedOk = false;
    let running = false;
    let timerHeld = false;
    let elapsedSec = 0;
    let timerHandle = null;
    let showInst = false;
    let statusMsg = spec.initialMsg || 'Step 1: Mount & calibrate the measuring instruments above, then click Verify Instruments.';
    let statusKind = 'info';

    const hdrTone = spec.tone === 'thermal' ? 'is-thermal' : (spec.tone === 'software' ? 'is-software' : '');
    hostEl.innerHTML = `
      <div class="sim-card bg-blueprint bk-trainer-card">
        <div class="circuit-bench-header bk-inst-header ${hdrTone}" data-bk-header></div>
        <div data-bk-inst-slot></div>
        <div style="background:#ffffff; border:1px solid #cbd5e1; border-radius:6px; padding:8px 10px 6px; margin:10px 12px 0; overflow-x:auto;">
          <svg data-bk-svg viewBox="${spec.viewBox || '0 0 820 205'}" width="100%" style="min-width:580px; max-height:${spec.maxHeight || 215}px; display:block;"></svg>
        </div>
        <div class="bk-inst-dock" data-bk-dock></div>
        <div data-bk-footer style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; padding:10px 12px 12px;"></div>
      </div>
      <div data-bk-table-slot style="margin-top:12px;"></div>
    `;

    const headEl = hostEl.querySelector('[data-bk-header]');
    const instSlot = hostEl.querySelector('[data-bk-inst-slot]');
    const svgEl = hostEl.querySelector('[data-bk-svg]');
    const dockEl = hostEl.querySelector('[data-bk-dock]');
    const footEl = hostEl.querySelector('[data-bk-footer]');
    const tableSlot = hostEl.querySelector('[data-bk-table-slot]');

    function stopClock() {
      if (timerHandle) {
        clearInterval(timerHandle);
        timerHandle = null;
      }
    }

    function startClock() {
      stopClock();
      if (!spec.hasStopwatch) return;
      timerHandle = setInterval(() => {
        if (!hostEl.isConnected) { stopClock(); return; }
        if (!running || timerHeld) return;
        elapsedSec = +(elapsedSec + 0.2).toFixed(1);
        renderSvgOnly();
        const badgeEl = headEl.querySelector('[data-bk-watch-badge]');
        if (badgeEl) badgeEl.textContent = `${elapsedSec.toFixed(1)} s`;
        if (typeof spec.onTick === 'function') spec.onTick(elapsedSec);
      }, 200);
    }

    const tableCtrl = spec.columns ? attachReadingTable(tableSlot, {
      title: spec.tableTitle || 'Instrument Observation Readings Table',
      columns: spec.columns,
      canTake: () => running,
      onTake: () => {
        if (!running || typeof spec.readMeasurement !== 'function') return;
        const m = spec.readMeasurement(elapsedSec);
        if (m && m.cells) {
          tableCtrl.addRow(m.cells, m.log);
          if (typeof spec.onStateChange === 'function') spec.onStateChange({ checkedOk, running, armed, elapsedSec, readings: tableCtrl.getRows() });
        }
      },
      onLog: spec.onLog,
      onClear: () => {
        if (typeof spec.onStateChange === 'function') spec.onStateChange({ checkedOk, running, armed, elapsedSec, readings: [] });
      }
    }) : null;

    function toggleInstrument(id) {
      if (armed.has(id)) armed.delete(id);
      else armed.add(id);
      checkedOk = false;
      running = false;
      timerHeld = false;
      stopClock();
      const missing = instruments.find((i) => !armed.has(i.id));
      statusKind = 'info';
      statusMsg = missing
        ? `${armed.size}/${instruments.length} instrument(s) mounted. Next: ${missing.label}.`
        : `All ${instruments.length} instruments mounted! Click Verify Instruments.`;
      renderAll();
    }

    function validateInstruments() {
      if (typeof spec.validate === 'function') return spec.validate(armed);
      const missing = instruments.find((i) => !armed.has(i.id));
      if (missing) {
        return { ok: false, msg: `Missing instrument setup: click "${missing.label}" first.` };
      }
      return { ok: true, msg: spec.verifiedMsg || 'Instruments verified & calibrated! Click Start to run the experiment.' };
    }

    function renderSvgOnly() {
      const art = typeof spec.renderArt === 'function'
        ? spec.renderArt({ armed, checkedOk, running, timerHeld, elapsedSec })
        : '';
      svgEl.innerHTML = art;
      svgEl.querySelectorAll('[data-bk-inst-toggle]').forEach((el) => {
        el.addEventListener('click', () => {
          toggleInstrument(el.getAttribute('data-bk-inst-toggle'));
        });
      });
    }

    function renderAll() {
      const watchHtml = spec.hasStopwatch
        ? `<span data-bk-watch-badge class="badge" style="background:#0f172a; color:#fbbf24; font-family:var(--font-mono); font-size:11px; border:1px solid rgba(255,255,255,0.25);">${elapsedSec.toFixed(1)} s</span>`
        : '';
      const badgeText = running
        ? (spec.badgeRunning || 'MEASURING LIVE')
        : (checkedOk ? 'CALIBRATED' : `${armed.size} / ${instruments.length} ARMED`);

      headEl.innerHTML = `
        <span class="circuit-bench-title">${spec.title || 'Experimental Instrument Bench'}</span>
        <div style="display:flex; gap:8px; align-items:center;">
          ${watchHtml}
          <span class="badge" style="background:#ffffff; color:#0f172a; font-size:11px;">${badgeText}</span>
          <button type="button" data-bk-inst-btn class="btn btn-crimson btn-sm">Instructions</button>
        </div>
      `;
      headEl.querySelector('[data-bk-inst-btn]').addEventListener('click', () => {
        showInst = !showInst;
        renderAll();
      });

      instSlot.innerHTML = showInst ? `
        <div class="card" style="padding:11px 14px; margin:10px 12px 0; border-left:4px solid #dc2626; background:var(--bg-subtle); font-size:12.5px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
            <strong>Apparatus &amp; Instrument Calibration Guide</strong>
            <button type="button" data-bk-autowire class="btn btn-primary btn-sm">Auto-Setup Instruments</button>
          </div>
          <ol style="padding-left:18px; line-height:1.6; margin:0; color:var(--ink-2);">
            ${(spec.instructions || []).map((li) => `<li>${li}</li>`).join('')}
          </ol>
        </div>
      ` : '';

      const autoBtn = instSlot.querySelector('[data-bk-autowire]');
      if (autoBtn) {
        autoBtn.addEventListener('click', () => {
          instruments.forEach((inst) => armed.add(inst.id));
          const res = validateInstruments();
          checkedOk = res.ok;
          statusMsg = res.msg;
          statusKind = res.ok ? 'success' : 'danger';
          renderAll();
        });
      }

      dockEl.innerHTML = instruments.map((inst, idx) => {
        const isArmed = armed.has(inst.id);
        return `
          <button type="button" data-bk-inst-toggle="${inst.id}" class="bk-inst-pill ${isArmed ? 'is-armed' : ''}">
            <span>
              <span>${idx + 1}. ${inst.label}</span>
              ${inst.hint ? `<span class="bk-inst-pill-sub">${inst.hint}</span>` : ''}
            </span>
            <span class="bk-inst-state">${isArmed ? 'ARMED' : 'MOUNT'}</span>
          </button>
        `;
      }).join('');
      dockEl.querySelectorAll('[data-bk-inst-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          toggleInstrument(btn.getAttribute('data-bk-inst-toggle'));
        });
      });

      renderSvgOnly();

      const msgCol = statusKind === 'danger' ? 'var(--danger)' : (statusKind === 'success' ? 'var(--success)' : 'var(--muted)');
      footEl.innerHTML = `
        <span style="font-size:12.5px; color:${msgCol}; font-weight:600;">${statusMsg}</span>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          ${running && tableCtrl ? `<button type="button" data-bk-take class="btn btn-primary btn-sm">${spec.takeLabel || 'Take Reading'}</button>` : ''}
          ${running && spec.hasStopwatch ? `<button type="button" data-bk-hold class="btn btn-secondary btn-sm">${timerHeld ? 'Resume Timer' : 'Stop / Hold Timer'}</button>` : ''}
          <button type="button" data-bk-check class="btn btn-crimson btn-sm">${spec.checkLabel || 'Verify Instruments'}</button>
          <button type="button" data-bk-start class="btn ${checkedOk ? 'btn-success' : 'btn-slate-disabled'} btn-sm" ${checkedOk ? '' : 'disabled'}>${running ? 'Running Live' : (spec.startLabel || 'Start')}</button>
          <button type="button" data-bk-reset class="btn btn-amber btn-sm">Reset</button>
        </div>
      `;

      const takeTopBtn = footEl.querySelector('[data-bk-take]');
      if (takeTopBtn && tableCtrl) {
        takeTopBtn.addEventListener('click', () => {
          if (!running || typeof spec.readMeasurement !== 'function') return;
          const m = spec.readMeasurement(elapsedSec);
          if (m && m.cells) tableCtrl.addRow(m.cells, m.log);
        });
      }

      const holdBtn = footEl.querySelector('[data-bk-hold]');
      if (holdBtn) {
        holdBtn.addEventListener('click', () => {
          timerHeld = !timerHeld;
          statusMsg = timerHeld
            ? `Stopwatch stopped/held at ${elapsedSec.toFixed(1)} s! Click Take Reading to log value.`
            : `Stopwatch resumed from ${elapsedSec.toFixed(1)} s.`;
          renderAll();
        });
      }

      footEl.querySelector('[data-bk-check]').addEventListener('click', () => {
        const res = validateInstruments();
        checkedOk = res.ok;
        if (!res.ok) {
          running = false;
          stopClock();
        }
        statusMsg = res.msg;
        statusKind = res.ok ? 'success' : 'danger';
        renderAll();
      });

      footEl.querySelector('[data-bk-start]').addEventListener('click', () => {
        if (!checkedOk) return;
        running = true;
        timerHeld = false;
        if (spec.hasStopwatch) startClock();
        statusMsg = spec.startedMsg || 'Experiment active! Vary apparatus parameters and click Take Reading to log measurements.';
        statusKind = 'success';
        renderAll();
      });

      footEl.querySelector('[data-bk-reset]').addEventListener('click', () => {
        armed.clear();
        checkedOk = false;
        running = false;
        timerHeld = false;
        elapsedSec = 0;
        stopClock();
        statusKind = 'info';
        statusMsg = spec.initialMsg || 'Reset complete. Mount & calibrate measuring instruments, then click Verify Instruments.';
        renderAll();
      });

      if (tableCtrl) tableCtrl.refresh();
      if (typeof spec.onStateChange === 'function') {
        spec.onStateChange({ checkedOk, running, armed, elapsedSec, readings: tableCtrl ? tableCtrl.getRows() : [] });
      }
    }

    renderAll();

    return {
      updateArt: renderSvgOnly,
      renderAll,
      isRunning: () => running,
      isChecked: () => checkedOk,
      getElapsedSec: () => elapsedSec,
      takeReading: () => {
        if (!running || !tableCtrl || typeof spec.readMeasurement !== 'function') return false;
        const m = spec.readMeasurement(elapsedSec);
        if (m && m.cells) {
          tableCtrl.addRow(m.cells, m.log);
          return true;
        }
        return false;
      },
      getReadings: () => (tableCtrl ? tableCtrl.getRows() : []),
      refreshTable: () => { if (tableCtrl) tableCtrl.refresh(); }
    };
  }

  const svgHelpers = {
    dmm(x, y, label, reading, xNeg, yNegPin, xPos, yPosPin) {
      return `
        <g>
          <text x="${x + 46}" y="${y - 6}" text-anchor="middle" fill="#0f172a" font-size="11" font-weight="700">${label}</text>
          <rect x="${x}" y="${y}" width="92" height="54" rx="6" fill="#eab308" stroke="#ca8a04" stroke-width="1.6"/>
          <rect x="${x + 7}" y="${y + 7}" width="64" height="40" rx="3" fill="#cbd5e1" stroke="#475569" stroke-width="1.2"/>
          <text x="${x + 39}" y="${y + 32}" text-anchor="middle" fill="#0f172a" font-family="JetBrains Mono, monospace" font-size="12" font-weight="800">${reading}</text>
          <circle cx="${x + 81}" cy="${y + 15}" r="4.5" fill="#b45309" stroke="#78350f"/><text x="${x + 81}" y="${y + 18}" text-anchor="middle" fill="#fff" font-size="6.5" font-weight="800">A</text>
          <circle cx="${x + 81}" cy="${y + 27}" r="4.5" fill="#b45309" stroke="#78350f"/><text x="${x + 81}" y="${y + 30}" text-anchor="middle" fill="#fff" font-size="6.5" font-weight="800">V</text>
          <circle cx="${x + 81}" cy="${y + 39}" r="4.5" fill="#b45309" stroke="#78350f"/><text x="${x + 81}" y="${y + 42}" text-anchor="middle" fill="#fff" font-size="6.5" font-weight="800">R</text>
          <line x1="${xNeg}" y1="${y + 54}" x2="${xNeg}" y2="${yNegPin - 6}" stroke="#0f172a" stroke-width="2"/>
          <line x1="${xPos}" y1="${y + 54}" x2="${xPos}" y2="${yPosPin - 6}" stroke="#dc2626" stroke-width="2"/>
        </g>
      `;
    },
    thermometer(x, y, label, valText, armed) {
      const col = armed ? '#ef4444' : '#94a3b8';
      return `
        <g style="cursor:pointer;">
          <rect x="${x}" y="${y}" width="114" height="62" rx="8" fill="${armed ? '#fff1f2' : '#f8fafc'}" stroke="${armed ? '#dc2626' : '#94a3b8'}" stroke-width="1.8"/>
          <text x="${x + 57}" y="${y + 15}" text-anchor="middle" fill="${armed ? '#991b1b' : '#475569'}" font-size="10" font-weight="800">${label}</text>
          <rect x="${x + 12}" y="${y + 21}" width="90" height="24" rx="4" fill="#0f172a" stroke="#334155"/>
          <text x="${x + 57}" y="${y + 37}" text-anchor="middle" fill="${armed ? '#fca5a5' : '#64748b'}" font-family="JetBrains Mono, monospace" font-size="12" font-weight="800">${valText}</text>
          <circle cx="${x + 20}" cy="${y + 53}" r="4" fill="${col}"/>
          <line x1="${x + 24}" y1="${y + 53}" x2="${x + 98}" y2="${y + 53}" stroke="${col}" stroke-width="3" stroke-linecap="round"/>
          <text x="${x + 57}" y="${y + 58}" text-anchor="middle" fill="#475569" font-size="8.5" font-weight="700">${armed ? 'K-TYPE ARMED' : 'CLICK TO INSERT'}</text>
        </g>
      `;
    },
    stopwatch(x, y, label, timeText, running, armed) {
      return `
        <g style="cursor:pointer;">
          <rect x="${x + 36}" y="${y - 6}" width="16" height="7" rx="2" fill="#475569"/>
          <circle cx="${x + 44}" cy="${y + 34}" r="34" fill="${armed ? '#f8fafc' : '#f1f5f9'}" stroke="${running ? '#059669' : (armed ? '#2563eb' : '#94a3b8')}" stroke-width="2.6"/>
          <circle cx="${x + 44}" cy="${y + 34}" r="28" fill="none" stroke="#cbd5e1" stroke-dasharray="2 3"/>
          <text x="${x + 44}" y="${y + 20}" text-anchor="middle" fill="#475569" font-size="8.5" font-weight="800">${label}</text>
          <rect x="${x + 19}" y="${y + 25}" width="50" height="19" rx="3" fill="#0f172a"/>
          <text x="${x + 44}" y="${y + 39}" text-anchor="middle" fill="${running ? '#34d399' : (armed ? '#fbbf24' : '#94a3b8')}" font-family="JetBrains Mono, monospace" font-size="11.5" font-weight="800">${timeText}</text>
          <text x="${x + 44}" y="${y + 56}" text-anchor="middle" fill="${armed ? '#1d4ed8' : '#64748b'}" font-size="8" font-weight="700">${running ? 'RUNNING' : (armed ? 'ZEROED' : 'ARM TIMER')}</text>
        </g>
      `;
    },
    dialGauge(x, y, label, valText, needleDeg, armed) {
      const ang = ((needleDeg || 0) - 90) * (Math.PI / 180);
      const nx = (x + 46) + 21 * Math.cos(ang), ny = (y + 36) + 21 * Math.sin(ang);
      return `
        <g style="cursor:pointer;">
          <rect x="${x + 42}" y="${y + 68}" width="8" height="22" fill="#64748b"/>
          <circle cx="${x + 46}" cy="${y + 36}" r="34" fill="#ffffff" stroke="${armed ? '#1d4ed8' : '#94a3b8'}" stroke-width="2.6"/>
          <circle cx="${x + 46}" cy="${y + 36}" r="27" fill="#f8fafc" stroke="#cbd5e1"/>
          <line x1="${x + 46}" y1="${y + 36}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="${armed ? '#dc2626' : '#94a3b8'}" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="${x + 46}" cy="${y + 36}" r="3.5" fill="#0f172a"/>
          <text x="${x + 46}" y="${y + 18}" text-anchor="middle" fill="#475569" font-size="8.5" font-weight="800">${label}</text>
          <rect x="${x + 14}" y="${y + 47}" width="64" height="15" rx="3" fill="#0f172a"/>
          <text x="${x + 46}" y="${y + 58}" text-anchor="middle" fill="${armed ? '#38bdf8' : '#94a3b8'}" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="800">${valText}</text>
        </g>
      `;
    },
    uManometer(x, y, label, diffPx, valText, armed) {
      const shift = Math.min(24, Math.max(-24, diffPx || 0));
      const hLeft = 36 + shift * 0.5;
      const hRight = 36 - shift * 0.5;
      return `
        <g style="cursor:pointer;">
          <rect x="${x}" y="${y}" width="112" height="96" rx="8" fill="#f8fafc" stroke="${armed ? '#0284c7' : '#94a3b8'}" stroke-width="1.8"/>
          <text x="${x + 56}" y="${y + 14}" text-anchor="middle" fill="#0369a1" font-size="9.5" font-weight="800">${label}</text>
          <path d="M ${x + 32} ${y + 22} V ${y + 68} Q ${x + 32} ${y + 78} ${x + 44} ${y + 78} H ${x + 68} Q ${x + 80} ${y + 78} ${x + 80} ${y + 68} V ${y + 22}" fill="none" stroke="#94a3b8" stroke-width="9"/>
          <path d="M ${x + 32} ${y + 70 - hLeft} V ${y + 68} Q ${x + 32} ${y + 78} ${x + 44} ${y + 78} H ${x + 68} Q ${x + 80} ${y + 78} ${x + 80} ${y + 68} V ${y + 70 - hRight}" fill="none" stroke="${armed ? '#0284c7' : '#cbd5e1'}" stroke-width="5"/>
          <text x="${x + 56}" y="${y + 90}" text-anchor="middle" fill="#0f172a" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="800">${valText}</text>
        </g>
      `;
    },
    profilerUnit(x, y, w, label, metricText, subText, armed, running) {
      return `
        <g style="cursor:pointer;">
          <rect x="${x}" y="${y}" width="${w}" height="82" rx="8" fill="#0f172a" stroke="${running ? '#10b981' : (armed ? '#3b82f6' : '#64748b')}" stroke-width="2"/>
          <rect x="${x + 8}" y="${y + 8}" width="${w - 16}" height="20" rx="4" fill="#1e293b"/>
          <text x="${x + 14}" y="${y + 21}" fill="#94a3b8" font-size="9.5" font-weight="800">${label}</text>
          <text x="${x + w / 2}" y="${y + 49}" text-anchor="middle" fill="${running ? '#34d399' : (armed ? '#60a5fa' : '#64748b')}" font-family="JetBrains Mono, monospace" font-size="14" font-weight="800">${metricText}</text>
          <text x="${x + w / 2}" y="${y + 69}" text-anchor="middle" fill="#cbd5e1" font-size="9.5" font-weight="600">${subText}</text>
        </g>
      `;
    },
    resistorH(x, y, valLabel, subLabel) {
      return `
        <line x1="${x - 30}" y1="${y}" x2="${x + 30}" y2="${y}" stroke="#64748b" stroke-width="2.4"/>
        <rect x="${x - 20}" y="${y - 7}" width="40" height="14" rx="5" fill="#e6cfa3" stroke="#b49a6a" stroke-width="1.2"/>
        <rect x="${x - 13}" y="${y - 7}" width="3.5" height="14" fill="#92400e"/>
        <rect x="${x - 6}" y="${y - 7}" width="3.5" height="14" fill="#111827"/>
        <rect x="${x + 2}" y="${y - 7}" width="3.5" height="14" fill="#ef4444"/>
        <rect x="${x + 11}" y="${y - 7}" width="3.5" height="14" fill="#ca8a04"/>
        ${valLabel ? `<text x="${x}" y="${y - 13}" text-anchor="middle" fill="#0f172a" font-size="10.5" font-weight="700">${valLabel}</text>` : ''}
        ${subLabel ? `<text x="${x}" y="${y + 20}" text-anchor="middle" fill="#475569" font-size="10.5" font-weight="600">${subLabel}</text>` : ''}
      `;
    },
    ground(x, y, lbl) {
      return `
        <line x1="${x}" y1="${y}" x2="${x}" y2="${y + 16}" stroke="#111827" stroke-width="2"/>
        <line x1="${x - 12}" y1="${y + 16}" x2="${x + 12}" y2="${y + 16}" stroke="#111827" stroke-width="2"/>
        <line x1="${x - 8}" y1="${y + 21}" x2="${x + 8}" y2="${y + 21}" stroke="#111827" stroke-width="2"/>
        <line x1="${x - 4}" y1="${y + 26}" x2="${x + 4}" y2="${y + 26}" stroke="#111827" stroke-width="2"/>
        ${lbl ? `<text x="${x}" y="${y + 40}" text-anchor="middle" fill="#0f172a" font-size="11">${lbl}</text>` : ''}
      `;
    },
    dcSource(x, y, vLabel) {
      return `
        <circle cx="${x}" cy="${y}" r="15" fill="#ffffff" stroke="#1d4ed8" stroke-width="2"/>
        <text x="${x}" y="${y - 2}" text-anchor="middle" fill="#111827" font-size="11" font-weight="800">+</text>
        <text x="${x}" y="${y + 10}" text-anchor="middle" fill="#111827" font-size="12" font-weight="800">-</text>
        <text x="${x}" y="${y - 21}" text-anchor="middle" fill="#1d4ed8" font-size="10.5" font-weight="700">${vLabel}</text>
      `;
    }
  };

  function attachGuideBar(hostEl, spec) {
    if (!hostEl) return;
    let open = false;
    const steps = Array.isArray(spec.steps) ? spec.steps : [];
    function render() {
      hostEl.innerHTML = `
        <div class="sim-inst-banner">
          <span><strong>${spec.title || 'How to Perform'}:</strong> ${steps[0] || 'Adjust parameters below and log observations.'}</span>
          <button type="button" data-gb-toggle class="btn btn-crimson btn-sm" style="height:28px; font-size:12px;">${open ? 'Hide Instructions' : 'Instructions'}</button>
        </div>
        ${open ? `
          <div class="card" style="padding:11px 14px; margin-top:8px; border-left:4px solid var(--crimson); background:var(--bg-subtle); font-size:12.5px;">
            <strong style="display:block; margin-bottom:5px;">Step-by-Step Simulation Instructions</strong>
            <ol style="padding-left:18px; margin:0; line-height:1.6; color:var(--ink-2);">
              ${steps.map((s) => `<li>${s}</li>`).join('')}
            </ol>
          </div>
        ` : ''}
      `;
      hostEl.querySelector('[data-gb-toggle]')?.addEventListener('click', () => {
        open = !open;
        render();
      });
    }
    render();
  }

  function drawLockedPlot(ctx, W, H, pal, headline, subtitle) {
    ctx.save();
    ctx.fillStyle = pal.fg;
    ctx.font = '700 13px Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(headline || 'Circuit Unpowered (0 Connections)', W / 2, H / 2 - 8);
    ctx.fillStyle = pal.muted;
    ctx.font = '600 12px Plus Jakarta Sans, sans-serif';
    ctx.fillText(subtitle || 'Follow Step 1..N to connect wires above, click Check Connections & Start to plot.', W / 2, H / 2 + 14);
    ctx.restore();
  }

  ZCOER.bench = {
    edgeKey,
    hasPath,
    validatePairs,
    attachReadingTable,
    attachGuideBar,
    drawLockedPlot,
    createTrainer,
    createInstrumentSetup,
    svg: svgHelpers
  };
})(window);
