/**
 * Simulation 8: Data Structures & Graph Pathfinding Workbench (BST, BFS, DFS, Dijkstra)
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  const GRAPH_NODES = [
    { id: 'A', x: 90, y: 165 },
    { id: 'B', x: 220, y: 72 },
    { id: 'C', x: 220, y: 255 },
    { id: 'D', x: 375, y: 72 },
    { id: 'E', x: 375, y: 255 },
    { id: 'F', x: 525, y: 165 },
    { id: 'G', x: 625, y: 165 }
  ];

  const GRAPH_EDGES = [
    ['A', 'B', 4], ['A', 'C', 2], ['B', 'C', 1], ['B', 'D', 5],
    ['C', 'E', 8], ['C', 'D', 3], ['D', 'E', 2], ['D', 'F', 6],
    ['E', 'F', 3], ['F', 'G', 2]
  ];

  ZCOER.simulations.bstGraph = function (container, onLog, initPreset) {
    let mode = (initPreset && initPreset.mode) || 'graph', graphAlgo = (initPreset && initPreset.graphAlgo) || 'dijkstra', srcNode = 'A';
    let bstValues = [50, 30, 70, 20, 40, 60, 80];
    let highlightVal = null;
    let steps = [], stepIdx = 0, timer = null;

    function buildAdj() {
      const adj = {};
      GRAPH_NODES.forEach((n) => { adj[n.id] = []; });
      GRAPH_EDGES.forEach(([u, v, w]) => {
        adj[u].push({ to: v, w });
        adj[v].push({ to: u, w });
      });
      Object.values(adj).forEach((list) => list.sort((a, b) => a.to.localeCompare(b.to)));
      return adj;
    }

    function computeGraphSteps(algo, start) {
      const adj = buildAdj();
      const out = [];
      const visited = new Set();
      const dist = {};
      const parent = {};
      GRAPH_NODES.forEach((n) => { dist[n.id] = Infinity; parent[n.id] = null; });
      dist[start] = 0;

      if (algo === 'bfs') {
        const q = [start];
        visited.add(start);
        out.push({ current: start, visited: Array.from(visited), frontier: q.slice(), dist: { ...dist }, parent: { ...parent }, note: `Initialized BFS queue at ${start}` });
        while (q.length) {
          const u = q.shift();
          out.push({ current: u, visited: Array.from(visited), frontier: q.slice(), dist: { ...dist }, parent: { ...parent }, note: `Dequeued ${u}, inspecting neighbors` });
          for (const e of adj[u]) {
            if (!visited.has(e.to)) {
              visited.add(e.to);
              dist[e.to] = dist[u] + 1;
              parent[e.to] = u;
              q.push(e.to);
              out.push({ current: e.to, visited: Array.from(visited), frontier: q.slice(), dist: { ...dist }, parent: { ...parent }, note: `Discovered ${e.to} at hop ${dist[e.to]}` });
            }
          }
        }
      } else if (algo === 'dfs') {
        const stack = [start];
        out.push({ current: start, visited: [], frontier: stack.slice(), dist: { ...dist }, parent: { ...parent }, note: `Pushed ${start} to DFS stack` });
        while (stack.length) {
          const u = stack.pop();
          if (visited.has(u)) continue;
          visited.add(u);
          out.push({ current: u, visited: Array.from(visited), frontier: stack.slice(), dist: { ...dist }, parent: { ...parent }, note: `Visited ${u} via DFS` });
          const rev = adj[u].slice().reverse();
          for (const e of rev) {
            if (!visited.has(e.to)) {
              if (!parent[e.to]) parent[e.to] = u;
              if (dist[e.to] === Infinity) dist[e.to] = dist[u] + 1;
              stack.push(e.to);
            }
          }
        }
      } else {
        const settled = new Set();
        out.push({ current: start, visited: [], frontier: [start], dist: { ...dist }, parent: { ...parent }, note: `Dijkstra start: d[${start}] = 0` });
        for (let iter = 0; iter < GRAPH_NODES.length; iter++) {
          let u = null, best = Infinity;
          GRAPH_NODES.forEach((n) => { if (!settled.has(n.id) && dist[n.id] < best) { best = dist[n.id]; u = n.id; } });
          if (!u) break;
          settled.add(u);
          for (const e of adj[u]) {
            if (!settled.has(e.to) && dist[u] + e.w < dist[e.to]) {
              dist[e.to] = dist[u] + e.w;
              parent[e.to] = u;
              out.push({ current: u, visited: Array.from(settled), frontier: [e.to], dist: { ...dist }, parent: { ...parent }, note: `Relaxed edge ${u}->${e.to}: new dist=${dist[e.to]}` });
            }
          }
          out.push({ current: u, visited: Array.from(settled), frontier: [], dist: { ...dist }, parent: { ...parent }, note: `Locked shortest path to ${u} (cost=${dist[u]})` });
        }
      }
      return out;
    }

    function insertBstNode(root, val) {
      if (!root) return { val, left: null, right: null };
      if (val < root.val) root.left = insertBstNode(root.left, val);
      else if (val > root.val) root.right = insertBstNode(root.right, val);
      return root;
    }

    function buildTree() {
      let root = null;
      bstValues.forEach((v) => { root = insertBstNode(root, v); });
      return root;
    }

    function traverse(node, order, acc) {
      if (!node) return;
      if (order === 'pre') acc.push(node.val);
      traverse(node.left, order, acc);
      if (order === 'in') acc.push(node.val);
      traverse(node.right, order, acc);
      if (order === 'post') acc.push(node.val);
    }

    container.innerHTML = `
      <div class="sim-shell">
        <div class="sim-controls">
          <div class="sim-group">
            <label class="sim-label-row" for="dsMode"><span>Workbench Mode</span></label>
            <select id="dsMode" class="select">
              <option value="graph" ${mode === 'graph' ? 'selected' : ''}>Graph Traversal &amp; Shortest Path</option>
              <option value="bst" ${mode === 'bst' ? 'selected' : ''}>Binary Search Tree (BST) Builder</option>
            </select>
          </div>
          <div id="graphControls" class="sim-group" style="gap:10px;">
            <div class="sim-group">
              <label class="sim-label-row" for="gAlgo"><span>Graph Algorithm</span></label>
              <select id="gAlgo" class="select">
                <option value="dijkstra" ${graphAlgo === 'dijkstra' ? 'selected' : ''}>Dijkstra Shortest Path - O(E log V)</option>
                <option value="bfs" ${graphAlgo === 'bfs' ? 'selected' : ''}>Breadth-First Search (BFS)</option>
                <option value="dfs" ${graphAlgo === 'dfs' ? 'selected' : ''}>Depth-First Search (DFS)</option>
              </select>
            </div>
            <div class="sim-group">
              <label class="sim-label-row" for="gSrc"><span>Source Node</span></label>
              <select id="gSrc" class="select">
                ${GRAPH_NODES.map((n) => `<option value="${n.id}">Node ${n.id}</option>`).join('')}
              </select>
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
              <button id="gRunBtn" type="button" class="btn btn-primary btn-sm">${ZCOER.icon('play', 14)} Run</button>
              <button id="gResetBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('refresh', 14)} Reset</button>
              <button id="gBackBtn" type="button" class="btn btn-secondary btn-sm">Step Back</button>
              <button id="gFwdBtn" type="button" class="btn btn-secondary btn-sm">Step Next</button>
            </div>
          </div>

          <div id="bstControls" class="sim-group" style="display:none; gap:10px;">
            <div class="sim-group">
              <label class="sim-label-row" for="bstKey"><span>Integer Key (1-99)</span></label>
              <input id="bstKey" class="input" type="number" min="1" max="99" value="45" />
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
              <button id="bstInsertBtn" type="button" class="btn btn-primary btn-sm">Insert Key</button>
              <button id="bstSearchBtn" type="button" class="btn btn-secondary btn-sm">Search Key</button>
              <button id="bstDeleteBtn" type="button" class="btn btn-secondary btn-sm">Delete Key</button>
              <button id="bstResetBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('refresh', 14)} Balanced</button>
            </div>
          </div>

          <button id="dsLogBtn" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Log Run</button>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div id="dsT1L" class="tel-label">Active Node</div><div id="dsT1" class="tel-val">A</div></div>
            <div class="tel-cell"><div id="dsT2L" class="tel-label">Visited</div><div id="dsT2" class="tel-val">0 / 7</div></div>
            <div class="tel-cell"><div id="dsT3L" class="tel-label">Cost to G</div><div id="dsT3" class="tel-val">INF</div></div>
            <div class="tel-cell"><div id="dsT4L" class="tel-label">Step</div><div id="dsT4" class="tel-val">0</div></div>
          </div>
          <div id="dsTrainerHost"></div>

          <div class="sim-card">
            <div class="sim-card-head">
              <strong id="dsStageTitle" style="font-size:14px;">Weighted Graph Topology &amp; Shortest-Path Tree</strong>
              <span id="dsStatusBadge" class="badge badge-primary">Ready</span>
            </div>
            <canvas id="dsCanvas" class="sim-canvas" style="height:280px;"></canvas>
          </div>
          <div class="sim-card">
            <div style="font-size:12.5px; color:var(--muted); font-weight:700; margin-bottom:4px;">LIVE TRACE / TRAVERSAL SEQUENCE</div>
            <div id="dsSequence" class="mono tnum" style="font-size:13px; color:var(--ink);"></div>
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#dsCanvas');
    const trainerHost = container.querySelector('#dsTrainerHost');
    let trainer = null;

    function buildDsTrainer() {
      const svg = ZCOER.bench.svg;
      const isGraph = mode === 'graph';
      trainer = ZCOER.bench.createInstrumentSetup(trainerHost, {
        title: isGraph ? 'Graph Topology Validator, Queue/Stack Profiler & Shortest-Path Logger' : 'Binary Search Tree Pointer Inspector & Traversal Sequence Counter',
        tone: 'software',
        hasStopwatch: true,
        viewBox: '0 0 820 198',
        maxHeight: 205,
        instructions: [
          'Click "1. Lock Graph / BST Dataset" to verify vertices, weighted edges, or tree keys.',
          'Click "2. Arm Traversal Queue / Stack Probe" for step tracing.',
          'Click "3. Zero Trace Timer & Path Logger", then Verify Instruments -> Start -> Run & Take Reading.'
        ],
        instruments: [
          { id: 'graph', label: isGraph ? 'Lock Weighted Topology' : 'Lock BST Node Keys', hint: isGraph ? `7 vertices | src ${srcNode}` : `${bstValues.length} nodes (root ${bstValues[0] || '-'})` },
          { id: 'queue', label: isGraph ? `Arm ${graphAlgo.toUpperCase()} Frontier` : 'Arm Inorder Stack Tracer', hint: 'Trace visited order & costs' },
          { id: 'timer', label: 'Zero Trace Stopwatch', hint: 'Measure algorithm run time' }
        ],
        renderArt: (st) => {
          const live = st.running;
          const s = steps[Math.min(stepIdx, Math.max(0, steps.length - 1))];
          const costG = s && s.dist.G !== Infinity ? s.dist.G : 'INF';
          const aG = st.armed.has('graph'), aQ = st.armed.has('queue'), aT = st.armed.has('timer');
          return `
            <g data-bk-inst-toggle="graph">
              ${svg.profilerUnit(46, 56, 206, isGraph ? `GRAPH SRC = ${srcNode}` : `BST KEYS (${bstValues.length})`, isGraph ? graphAlgo.toUpperCase() : `Root = ${bstValues[0] || '-'}`, isGraph ? '7 Weighted Nodes' : 'Recursive Pointers', aG, live)}
            </g>
            <g data-bk-inst-toggle="queue">
              ${svg.profilerUnit(282, 56, 240, isGraph ? 'COST & FRONTIER PROBE' : 'TRAVERSAL SEQUENCE', live ? (isGraph ? `dist(G) = ${costG}` : `${bstValues.length} Keys Ready`) : (aQ ? 'PROBE ARMED' : 'CLICK TO ARM'), isGraph ? `Visited: ${s ? s.visited.length : 0} / 7` : 'Pre / In / Post Order', aQ, live)}
            </g>
            <g data-bk-inst-toggle="timer">
              ${svg.stopwatch(576, 56, 'TRACE TIMER', `${(st.elapsedSec || 0).toFixed(1)}s`, live && !st.timerHeld, aT)}
            </g>
          `;
        },
        tableTitle: isGraph ? 'Graph Traversal & Shortest-Path Table' : 'Binary Search Tree Traversal Table',
        columns: isGraph ? ['Algo', 'Source', 'Visited Order', 'Cost to G'] : ['Nodes', 'Root', 'Inorder Traversal'],
        readMeasurement: () => {
          if (isGraph) {
            const last = steps[steps.length - 1];
            const distG = last.dist.G === Infinity ? 'INF' : last.dist.G;
            return { cells: [graphAlgo.toUpperCase(), srcNode, last.visited.join('->'), distG], log: { Mode: graphAlgo.toUpperCase(), Source: srcNode, VisitedOrder: last.visited.join('->'), DistToG: distG } };
          }
          const inOrd = []; traverse(buildTree(), 'in', inOrd);
          return { cells: [bstValues.length, bstValues[0] || '-', inOrd.join(',')], log: { Mode: 'BST', Nodes: bstValues.length, Root: bstValues[0], Inorder: inOrd.join(',') } };
        },
        onLog,
        onStateChange: () => refresh()
      });
    }

    function stopPlay() {
      if (timer) { clearInterval(timer); timer = null; }
      container.querySelector('#gRunBtn').innerHTML = `${ZCOER.icon('play', 14)} Run`;
    }

    function drawGraph() {
      const s = steps[Math.min(stepIdx, Math.max(0, steps.length - 1))];
      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 700, 280);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);

      const nodeMap = {};
      GRAPH_NODES.forEach((n) => { nodeMap[n.id] = n; });

      // Draw edges + weights
      GRAPH_EDGES.forEach(([u, v, w]) => {
        const nu = nodeMap[u], nv = nodeMap[v];
        const isTreeEdge = s && (s.parent[v] === u || s.parent[u] === v);
        ctx.strokeStyle = isTreeEdge ? '#10b981' : pal.grid;
        ctx.lineWidth = isTreeEdge ? 3.5 : 2;
        ctx.beginPath(); ctx.moveTo(nu.x, nu.y); ctx.lineTo(nv.x, nv.y); ctx.stroke();
        const mx = (nu.x + nv.x) / 2, my = (nu.y + nv.y) / 2;
        ctx.fillStyle = pal.bg; ctx.fillRect(mx - 10, my - 9, 20, 18);
        ctx.fillStyle = isTreeEdge ? '#10b981' : pal.muted;
        ctx.font = '700 11px Cascadia Mono, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(w), mx, my + 4);
      });

      // Draw nodes
      GRAPH_NODES.forEach((n) => {
        const isCurrent = s && s.current === n.id;
        const isVisited = s && s.visited.includes(n.id);
        ctx.fillStyle = isCurrent ? '#f59e0b' : (isVisited ? '#10b981' : '#2563eb');
        ctx.beginPath(); ctx.arc(n.x, n.y, 21, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.font = '700 14px Segoe UI, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(n.id, n.x, n.y + 5);
        if (s) {
          const dVal = s.dist[n.id];
          ctx.fillStyle = pal.muted; ctx.font = '700 11px Cascadia Mono, monospace';
          ctx.fillText(`d=${dVal === Infinity ? 'INF' : dVal}`, n.x, n.y - 27);
        }
      });
      ctx.textAlign = 'left';

      if (s) {
        container.querySelector('#dsT1L').textContent = 'Current Node';
        container.querySelector('#dsT1').textContent = s.current || srcNode;
        container.querySelector('#dsT2L').textContent = 'Settled Nodes';
        container.querySelector('#dsT2').textContent = `${s.visited.length} / ${GRAPH_NODES.length}`;
        container.querySelector('#dsT3L').textContent = 'Dist to G';
        container.querySelector('#dsT3').textContent = s.dist.G === Infinity ? 'INF' : s.dist.G;
        container.querySelector('#dsT4L').textContent = 'Step';
        container.querySelector('#dsT4').textContent = `${stepIdx} / ${Math.max(0, steps.length - 1)}`;
        container.querySelector('#dsStatusBadge').textContent = s.note;
        container.querySelector('#dsSequence').textContent =
          `Order: [${s.visited.join(' -> ')}]  |  Frontier: [${s.frontier.join(', ')}]`;
      }
    }

    function drawBst() {
      const root = buildTree();
      const { ctx, W, H, isDark } = ZCOER.canvas.setup(canvas, 700, 280);
      const pal = ZCOER.canvas.palette(isDark);
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);

      function renderNode(node, x, y, dx) {
        if (!node) return;
        if (node.left) {
          ctx.strokeStyle = pal.grid; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - dx, y + 62); ctx.stroke();
          renderNode(node.left, x - dx, y + 62, dx * 0.54);
        }
        if (node.right) {
          ctx.strokeStyle = pal.grid; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx, y + 62); ctx.stroke();
          renderNode(node.right, x + dx, y + 62, dx * 0.54);
        }
        const hit = highlightVal === node.val;
        ctx.fillStyle = hit ? '#10b981' : '#2563eb';
        ctx.beginPath(); ctx.arc(x, y, 18, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.font = '700 13px Cascadia Mono, monospace'; ctx.textAlign = 'center';
        ctx.fillText(String(node.val), x, y + 4);
      }

      if (root) renderNode(root, W / 2, 42, 145);
      ctx.textAlign = 'left';

      const inOrd = [], preOrd = [], postOrd = [];
      traverse(root, 'in', inOrd);
      traverse(root, 'pre', preOrd);
      traverse(root, 'post', postOrd);

      container.querySelector('#dsT1L').textContent = 'Node Count';
      container.querySelector('#dsT1').textContent = bstValues.length;
      container.querySelector('#dsT2L').textContent = 'Root Key';
      container.querySelector('#dsT2').textContent = root ? root.val : '-';
      container.querySelector('#dsT3L').textContent = 'Min Key';
      container.querySelector('#dsT3').textContent = bstValues.length ? Math.min(...bstValues) : '-';
      container.querySelector('#dsT4L').textContent = 'Max Key';
      container.querySelector('#dsT4').textContent = bstValues.length ? Math.max(...bstValues) : '-';
      container.querySelector('#dsStatusBadge').textContent = highlightVal != null ? `Matched Key ${highlightVal}` : 'BST Ready';
      container.querySelector('#dsSequence').innerHTML =
        `Inorder (Sorted): [${inOrd.join(', ')}]<br/>Preorder: [${preOrd.join(', ')}] &nbsp;|&nbsp; Postorder: [${postOrd.join(', ')}]`;
    }

    function refresh() {
      const isGraph = mode === 'graph';
      container.querySelector('#graphControls').style.display = isGraph ? 'flex' : 'none';
      container.querySelector('#bstControls').style.display = isGraph ? 'none' : 'flex';
      container.querySelector('#dsStageTitle').textContent = isGraph
        ? 'Weighted Graph Topology & Shortest-Path Tree'
        : 'Interactive Binary Search Tree & Traversals';
      if (isGraph) drawGraph(); else drawBst();
      if (trainer) trainer.updateArt();
    }

    function recomputeGraph() {
      stopPlay();
      steps = computeGraphSteps(graphAlgo, srcNode);
      stepIdx = 0;
      refresh();
    }

    container.querySelector('#dsMode').addEventListener('change', (e) => { stopPlay(); mode = e.target.value; buildDsTrainer(); refresh(); });
    container.querySelector('#gAlgo').addEventListener('change', (e) => { graphAlgo = e.target.value; recomputeGraph(); });
    container.querySelector('#gSrc').addEventListener('change', (e) => { srcNode = e.target.value; recomputeGraph(); });
    container.querySelector('#gResetBtn').addEventListener('click', recomputeGraph);
    container.querySelector('#gBackBtn').addEventListener('click', () => { stopPlay(); if (stepIdx > 0) { stepIdx--; drawGraph(); } });
    container.querySelector('#gFwdBtn').addEventListener('click', () => { stopPlay(); if (stepIdx < steps.length - 1) { stepIdx++; drawGraph(); } });
    container.querySelector('#gRunBtn').addEventListener('click', () => {
      if (timer) { stopPlay(); return; }
      if (stepIdx >= steps.length - 1) stepIdx = 0;
      container.querySelector('#gRunBtn').innerHTML = `${ZCOER.icon('pause', 14)} Pause`;
      timer = setInterval(() => {
        if (stepIdx < steps.length - 1) { stepIdx++; drawGraph(); } else stopPlay();
      }, 460);
    });

    container.querySelector('#bstInsertBtn').addEventListener('click', () => {
      const k = parseInt(container.querySelector('#bstKey').value, 10);
      if (!Number.isNaN(k) && k >= 1 && k <= 99 && !bstValues.includes(k) && bstValues.length < 15) {
        bstValues.push(k); highlightVal = k; refresh();
      }
    });
    container.querySelector('#bstSearchBtn').addEventListener('click', () => {
      const k = parseInt(container.querySelector('#bstKey').value, 10);
      highlightVal = bstValues.includes(k) ? k : null;
      refresh();
      if (highlightVal == null) container.querySelector('#dsStatusBadge').textContent = `Key ${k} not in BST`;
    });
    container.querySelector('#bstDeleteBtn').addEventListener('click', () => {
      const k = parseInt(container.querySelector('#bstKey').value, 10);
      bstValues = bstValues.filter((v) => v !== k); highlightVal = null; refresh();
    });
    container.querySelector('#bstResetBtn').addEventListener('click', () => {
      bstValues = [50, 30, 70, 20, 40, 60, 80]; highlightVal = null; refresh();
    });

    container.querySelector('#dsLogBtn').addEventListener('click', () => {
      if (!trainer.takeReading()) trainer.renderAll();
    });

    steps = computeGraphSteps(graphAlgo, srcNode);
    buildDsTrainer();
    refresh();
    return ZCOER.canvas.bindLifecycle(refresh, stopPlay);
  };
})(window);
