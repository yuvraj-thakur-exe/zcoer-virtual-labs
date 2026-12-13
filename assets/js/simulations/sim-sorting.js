/**
 * Simulation 1: Sorting Algorithms Visualizer (Pseudocode Trace + 5-Algo Benchmark)
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  const PSEUDO = {
    bubble: [
      'for i := 0 to n - 1:',
      '  for j := 0 to n - i - 2:',
      '    if A[j] > A[j + 1]:  // compare',
      '      swap(A[j], A[j + 1])',
      'done: array monotonically ordered'
    ],
    selection: [
      'for i := 0 to n - 1: minIdx := i',
      '  for j := i + 1 to n - 1:',
      '    if A[j] < A[minIdx]: minIdx := j',
      '  swap(A[i], A[minIdx])',
      'done: prefix A[0..n-1] sorted'
    ],
    insertion: [
      'for i := 1 to n - 1: key := A[i]',
      '  j := i - 1',
      '  while j >= 0 and A[j] > key:',
      '    A[j + 1] := A[j]; j := j - 1',
      '  A[j + 1] := key'
    ],
    merge: [
      'mergeSort(l, r): mid := floor((l + r) / 2)',
      '  mergeSort(l, mid); mergeSort(mid + 1, r)',
      '  compare L[i] vs R[j]',
      '  write smaller element into A[k]',
      'done: balanced O(n log n) merge complete'
    ],
    quick: [
      'pivot := A[high]; i := low - 1',
      'for j := low to high - 1:',
      '  if A[j] < pivot: swap(A[++i], A[j])',
      'swap(A[i + 1], A[high]); recurse halves',
      'done: recursive partitions finalized'
    ]
  };

  function generateArray(size, preset) {
    const arr = [];
    for (let i = 0; i < size; i++) {
      if (preset === 'sorted') arr.push(Math.round(14 + (i / Math.max(1, size - 1)) * 82));
      else if (preset === 'reversed') arr.push(Math.round(96 - (i / Math.max(1, size - 1)) * 82));
      else if (preset === 'nearly') {
        const v = Math.round(14 + (i / Math.max(1, size - 1)) * 82);
        arr.push(i % 5 === 2 ? Math.max(12, v - 18) : v);
      } else arr.push(Math.floor(12 + Math.random() * 86));
    }
    return arr;
  }

  function buildSteps(algo, inputArr) {
    const a = inputArr.slice();
    const steps = [];
    let comparisons = 0;
    let swaps = 0;
    const sorted = new Set();

    function snap(comparing, swapping, note, lineIdx) {
      steps.push({
        arr: a.slice(),
        comparing: comparing || [],
        swapping: swapping || [],
        sorted: Array.from(sorted),
        comparisons,
        swaps,
        note,
        lineIdx: lineIdx == null ? 0 : lineIdx
      });
    }
    snap([], [], 'Ready to trace algorithm step-by-step.', 0);

    if (algo === 'bubble') {
      for (let i = 0; i < a.length; i++) {
        let swapped = false;
        for (let j = 0; j < a.length - i - 1; j++) {
          comparisons++;
          snap([j, j + 1], [], `Comparing A[${j}]=${a[j]} and A[${j + 1}]=${a[j + 1]}`, 2);
          if (a[j] > a[j + 1]) {
            [a[j], a[j + 1]] = [a[j + 1], a[j]];
            swaps++; swapped = true;
            snap([], [j, j + 1], `Swapped A[${j}] and A[${j + 1}]`, 3);
          }
        }
        sorted.add(a.length - 1 - i);
        if (!swapped) break;
      }
    } else if (algo === 'selection') {
      for (let i = 0; i < a.length; i++) {
        let minIdx = i;
        for (let j = i + 1; j < a.length; j++) {
          comparisons++;
          snap([minIdx, j], [], `Checking min A[${minIdx}]=${a[minIdx]} vs A[${j}]=${a[j]}`, 2);
          if (a[j] < a[minIdx]) minIdx = j;
        }
        if (minIdx !== i) {
          [a[i], a[minIdx]] = [a[minIdx], a[i]];
          swaps++;
          snap([], [i, minIdx], `Placed min ${a[i]} into slot ${i}`, 3);
        }
        sorted.add(i);
      }
    } else if (algo === 'insertion') {
      sorted.add(0);
      for (let i = 1; i < a.length; i++) {
        const key = a[i];
        let j = i - 1;
        while (j >= 0) {
          comparisons++;
          snap([j, j + 1], [], `Comparing key=${key} with A[${j}]=${a[j]}`, 2);
          if (a[j] > key) {
            a[j + 1] = a[j]; swaps++;
            snap([], [j, j + 1], `Shifted ${a[j]} right to index ${j + 1}`, 3);
            j--;
          } else break;
        }
        a[j + 1] = key;
        for (let k = 0; k <= i; k++) sorted.add(k);
        snap([], [j + 1], `Inserted key=${key} at index ${j + 1}`, 4);
      }
    } else if (algo === 'merge') {
      function ms(l, r) {
        if (l >= r) return;
        const m = Math.floor((l + r) / 2);
        ms(l, m); ms(m + 1, r);
        const left = a.slice(l, m + 1), right = a.slice(m + 1, r + 1);
        let i = 0, j = 0, k = l;
        while (i < left.length && j < right.length) {
          comparisons++;
          snap([l + i, m + 1 + j], [], `Comparing left[${i}]=${left[i]} vs right[${j}]=${right[j]}`, 2);
          a[k++] = left[i] <= right[j] ? left[i++] : right[j++];
          swaps++;
          snap([], [k - 1], `Merged ${a[k - 1]} into A[${k - 1}]`, 3);
        }
        while (i < left.length) { a[k++] = left[i++]; swaps++; }
        while (j < right.length) { a[k++] = right[j++]; swaps++; }
      }
      ms(0, a.length - 1);
    } else if (algo === 'quick') {
      function qs(low, high) {
        if (low > high) return;
        if (low === high) { sorted.add(low); return; }
        const pivot = a[high];
        let i = low - 1;
        for (let j = low; j < high; j++) {
          comparisons++;
          snap([j, high], [], `Comparing A[${j}]=${a[j]} against pivot=${pivot}`, 2);
          if (a[j] < pivot) {
            i++;
            if (i !== j) { [a[i], a[j]] = [a[j], a[i]]; swaps++; snap([], [i, j], `Swapped A[${i}] and A[${j}]`, 2); }
          }
        }
        [a[i + 1], a[high]] = [a[high], a[i + 1]]; swaps++;
        const p = i + 1; sorted.add(p);
        snap([], [p, high], `Pivot ${pivot} locked at index ${p}`, 3);
        qs(low, p - 1); qs(p + 1, high);
      }
      qs(0, a.length - 1);
    }

    for (let k = 0; k < a.length; k++) sorted.add(k);
    snap([], [], 'Sorting complete. All elements verified.', 4);
    return steps;
  }

  ZCOER.simulations.sorting = function (container, onLog, initPreset) {
    let size = 16, preset = 'random', algo = (initPreset && initPreset.algo) || 'bubble', speedMs = 110;
    let baseArray = generateArray(size, preset);
    let steps = buildSteps(algo, baseArray);
    let stepIdx = 0, timer = null;

    container.innerHTML = `
      <div class="sim-shell">
        <div class="sim-controls">
          <div class="sim-group">
            <label class="sim-label-row" for="sortAlgo"><span>Algorithm</span></label>
            <select id="sortAlgo" class="select">
              <option value="bubble" ${algo === 'bubble' ? 'selected' : ''}>Bubble Sort - O(n^2)</option>
              <option value="selection" ${algo === 'selection' ? 'selected' : ''}>Selection Sort - O(n^2)</option>
              <option value="insertion" ${algo === 'insertion' ? 'selected' : ''}>Insertion Sort - O(n^2)</option>
              <option value="merge" ${algo === 'merge' ? 'selected' : ''}>Merge Sort - O(n log n)</option>
              <option value="quick" ${algo === 'quick' ? 'selected' : ''}>Quick Sort - O(n log n)</option>
            </select>
          </div>
          <div class="sim-group">
            <label class="sim-label-row" for="sortPreset"><span>Input Preset</span></label>
            <select id="sortPreset" class="select">
              <option value="random">Random Uniform</option>
              <option value="nearly">Nearly Sorted</option>
              <option value="reversed">Reverse Sorted</option>
              <option value="sorted">Already Sorted</option>
            </select>
          </div>
          <div class="sim-group">
            <label class="sim-label-row" for="sortSize"><span>Array Size (n)</span><span id="sortSizeVal" class="sim-pill">${size}</span></label>
            <input id="sortSize" type="range" min="6" max="32" value="${size}" />
          </div>
          <div class="sim-group">
            <label class="sim-label-row" for="sortSpeed"><span>Step Delay</span><span id="sortSpeedVal" class="sim-pill">${speedMs} ms</span></label>
            <input id="sortSpeed" type="range" min="20" max="380" step="10" value="${speedMs}" />
          </div>
          <div class="sim-group">
            <label class="sim-label-row" for="sortCustom"><span>Custom Integers</span></label>
            <div style="display:flex; gap:6px;">
              <input id="sortCustom" class="input" type="text" placeholder="45, 12, 88, 19, 6" />
              <button id="sortApplyCustom" type="button" class="btn btn-secondary btn-sm">Load</button>
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
            <button id="sortRunBtn" type="button" class="btn btn-primary btn-sm">${ZCOER.icon('play', 14)} Run</button>
            <button id="sortShuffleBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('refresh', 14)} Reset</button>
            <button id="sortBackBtn" type="button" class="btn btn-secondary btn-sm">Step Back</button>
            <button id="sortFwdBtn" type="button" class="btn btn-secondary btn-sm">Step Next</button>
          </div>
          <button id="sortBenchBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('barChart', 14)} Benchmark All 5</button>
          <button id="sortLogBtn" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Log Run</button>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div class="tel-label">Algorithm</div><div id="telAlgo" class="tel-val">Bubble</div></div>
            <div class="tel-cell"><div class="tel-label">Comparisons</div><div id="telComp" class="tel-val">0</div></div>
            <div class="tel-cell"><div class="tel-label">Swaps / Writes</div><div id="telSwaps" class="tel-val">0</div></div>
            <div class="tel-cell"><div class="tel-label">Step</div><div id="telStep" class="tel-val">0 / 0</div></div>
          </div>
          <div id="sortTrainerHost"></div>

          <div class="sim-card">
            <div class="sim-card-head">
              <span id="sortStatus" style="font-size:13px; color:var(--muted);">Ready</span>
              <div style="display:flex; gap:6px; flex-wrap:wrap;">
                <span class="badge"><span class="dot" style="color:var(--primary)"></span> Unsorted</span>
                <span class="badge"><span class="dot" style="color:var(--warning)"></span> Compare</span>
                <span class="badge"><span class="dot" style="color:var(--danger)"></span> Swap</span>
                <span class="badge"><span class="dot" style="color:var(--success)"></span> Sorted</span>
              </div>
            </div>
            <div id="sortBars" class="sort-stage"></div>
          </div>
          <div class="grid-2" style="gap:14px;">
            <div class="sim-card">
              <div class="sim-card-head"><strong style="font-size:13.5px;">Live Pseudocode Trace</strong><span class="badge badge-primary">Step Highlighter</span></div>
              <div id="sortPseudoBox" class="trace-code"></div>
            </div>
            <div class="sim-card">
              <div class="sim-card-head"><strong style="font-size:13.5px;">Empirical 5-Algo Benchmark</strong><span class="badge badge-accent">Same Array</span></div>
              <div id="sortBenchBox" style="font-size:13px; color:var(--muted);">Click "Benchmark All 5" to compare exact operation counts on the active array.</div>
            </div>
          </div>
        </div>
      </div>
    `;

    const barsEl = container.querySelector('#sortBars');
    const runBtn = container.querySelector('#sortRunBtn');
    const trainerHost = container.querySelector('#sortTrainerHost');
    const svg = ZCOER.bench.svg;

    let trainer = null;
    trainer = ZCOER.bench.createInstrumentSetup(trainerHost, {
      title: 'Algorithm Execution Profiler, Complexity Counter & Step Stopwatch',
      tone: 'software',
      hasStopwatch: true,
      viewBox: '0 0 820 198',
      maxHeight: 205,
      instructions: [
        'Click "1. Lock Input Array Dataset" to fix specimen n & element distribution.',
        'Click "2. Arm Operation Counter" to instrument exact comparisons & write/swap operations.',
        'Click "3. Zero Algorithm Stopwatch", then Verify Profiler -> Start -> Run & Take Reading.'
      ],
      instruments: [
        { id: 'dataset', label: 'Lock Input Dataset', hint: `n=${baseArray.length} (${preset})` },
        { id: 'opcounter', label: 'Arm Op Complexity Counter', hint: `${algo.toUpperCase()} cmp & swaps` },
        { id: 'timer', label: 'Zero Execution Stopwatch', hint: 'Measure benchmark step timing' }
      ],
      renderArt: (st) => {
        const s = steps[Math.min(stepIdx, steps.length - 1)];
        const live = st.running;
        const aD = st.armed.has('dataset'), aO = st.armed.has('opcounter'), aT = st.armed.has('timer');
        return `
          <g data-bk-inst-toggle="dataset">
            ${svg.profilerUnit(46, 56, 210, 'ARRAY DATASET BUFFER', `A[${baseArray.length}]`, `Dist: ${preset.toUpperCase()}`, aD, live)}
          </g>
          <g data-bk-inst-toggle="opcounter">
            ${svg.profilerUnit(282, 56, 240, `PROFILER: ${algo.toUpperCase()} SORT`, live ? `${s.comparisons} cmp / ${s.swaps} wr` : (aO ? 'COUNTERS ARMED' : 'CLICK TO ARM'), `Step ${stepIdx} / ${steps.length - 1}`, aO, live)}
          </g>
          <g data-bk-inst-toggle="timer">
            ${svg.stopwatch(576, 56, 'EXEC TIMER', `${(st.elapsedSec || 0).toFixed(1)}s`, live && !st.timerHeld, aT)}
          </g>
        `;
      },
      tableTitle: 'Sorting Algorithm Complexity Observation Table',
      columns: ['Algorithm', 'Input Dist', 'Array n', 'Comparisons', 'Swaps / Writes'],
      readMeasurement: () => {
        const fin = steps[steps.length - 1];
        return {
          cells: [algo.toUpperCase(), preset, baseArray.length, fin.comparisons, fin.swaps],
          log: { Algorithm: algo.toUpperCase(), Distribution: preset, ArraySize: baseArray.length, Comparisons: fin.comparisons, SwapsOrWrites: fin.swaps }
        };
      },
      onLog,
      onStateChange: () => renderStep()
    });

    function renderStep() {
      const s = steps[Math.min(stepIdx, steps.length - 1)];
      const maxVal = Math.max(...s.arr, 1);
      const showNums = s.arr.length <= 22;
      barsEl.innerHTML = s.arr.map((v, idx) => {
        let cls = 'sort-bar';
        if (s.swapping.includes(idx)) cls += ' swapping';
        else if (s.comparing.includes(idx)) cls += ' comparing';
        else if (s.sorted.includes(idx)) cls += ' sorted';
        return `<div class="${cls}" style="height:${Math.max(16, Math.round((v / maxVal) * 224))}px">${showNums ? v : ''}</div>`;
      }).join('');
      container.querySelector('#telAlgo').textContent = algo.charAt(0).toUpperCase() + algo.slice(1);
      container.querySelector('#telComp').textContent = s.comparisons;
      container.querySelector('#telSwaps').textContent = s.swaps;
      container.querySelector('#telStep').textContent = `${stepIdx} / ${steps.length - 1}`;
      container.querySelector('#sortStatus').textContent = s.note;

      const codeLines = PSEUDO[algo] || [];
      container.querySelector('#sortPseudoBox').innerHTML = codeLines
        .map((line, i) => `<div class="trace-line ${s.lineIdx === i ? 'active' : ''}">${line}</div>`)
        .join('');
      if (trainer) trainer.updateArt();
    }

    function runBenchmark() {
      const algos = ['bubble', 'selection', 'insertion', 'merge', 'quick'];
      const rows = algos.map((key) => {
        const res = buildSteps(key, baseArray);
        const last = res[res.length - 1];
        return { key, comparisons: last.comparisons, swaps: last.swaps, total: last.comparisons + last.swaps };
      });
      const maxOp = Math.max(...rows.map((r) => r.total), 1);
      container.querySelector('#sortBenchBox').innerHTML = rows.map((r) => `
        <div style="margin-bottom:8px;">
          <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:3px;">
            <strong style="text-transform:uppercase; color:var(--ink);">${r.key}</strong>
            <span class="mono tnum" style="color:var(--muted);">${r.comparisons} cmp / ${r.swaps} wr</span>
          </div>
          <div style="height:7px; border-radius:99px; background:var(--bg-subtle); overflow:hidden;">
            <div style="height:100%; width:${Math.max(6, Math.round((r.total / maxOp) * 100))}%; background:${r.key === algo ? 'var(--primary)' : 'var(--accent)'};"></div>
          </div>
        </div>
      `).join('');
    }

    function stopPlay() {
      if (timer) { clearInterval(timer); timer = null; }
      runBtn.innerHTML = `${ZCOER.icon('play', 14)} Run`;
    }

    function recompute(keepBase) {
      stopPlay();
      if (!keepBase) baseArray = generateArray(size, preset);
      steps = buildSteps(algo, baseArray);
      stepIdx = 0;
      renderStep();
    }

    container.querySelector('#sortAlgo').addEventListener('change', (e) => { algo = e.target.value; recompute(true); });
    container.querySelector('#sortPreset').addEventListener('change', (e) => { preset = e.target.value; recompute(false); });
    container.querySelector('#sortSize').addEventListener('input', (e) => {
      size = Number(e.target.value); container.querySelector('#sortSizeVal').textContent = size; recompute(false);
    });
    container.querySelector('#sortSpeed').addEventListener('input', (e) => {
      speedMs = Number(e.target.value); container.querySelector('#sortSpeedVal').textContent = `${speedMs} ms`;
      if (timer) { stopPlay(); runBtn.click(); }
    });
    container.querySelector('#sortApplyCustom').addEventListener('click', () => {
      const nums = container.querySelector('#sortCustom').value.split(',').map((x) => Number(x.trim())).filter((n) => !Number.isNaN(n) && n > 0 && n <= 999);
      if (nums.length >= 2) {
        baseArray = nums.slice(0, 32); size = baseArray.length;
        container.querySelector('#sortSize').value = size;
        container.querySelector('#sortSizeVal').textContent = size;
        recompute(true);
      }
    });
    runBtn.addEventListener('click', () => {
      if (timer) { stopPlay(); return; }
      if (stepIdx >= steps.length - 1) stepIdx = 0;
      runBtn.innerHTML = `${ZCOER.icon('pause', 14)} Pause`;
      timer = setInterval(() => {
        if (stepIdx < steps.length - 1) { stepIdx++; renderStep(); } else stopPlay();
      }, speedMs);
    });
    container.querySelector('#sortBackBtn').addEventListener('click', () => { stopPlay(); if (stepIdx > 0) { stepIdx--; renderStep(); } });
    container.querySelector('#sortFwdBtn').addEventListener('click', () => { stopPlay(); if (stepIdx < steps.length - 1) { stepIdx++; renderStep(); } });
    container.querySelector('#sortShuffleBtn').addEventListener('click', () => recompute(false));
    container.querySelector('#sortBenchBtn').addEventListener('click', runBenchmark);
    container.querySelector('#sortLogBtn').addEventListener('click', () => {
      if (!trainer.takeReading()) trainer.renderAll();
    });

    renderStep();
    runBenchmark();
    return () => stopPlay();
  };
})(window);
