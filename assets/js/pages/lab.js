/**
 * ZCOER Virtual Labs — Phase-3 Studio Workbench Controller (lab.html)
 * Strictly quiz-free; supports Native HiDPI Simulators & Cloned MoE Repos.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  const SECTIONS = [
    { id: 'simulation', label: 'Interactive Simulation', icon: 'sliders' },
    { id: 'aim', label: 'Aim & Objectives', icon: 'target' },
    { id: 'theory', label: 'Theory & Equations', icon: 'bookOpen' },
    { id: 'procedure', label: 'Procedure & Observation Log', icon: 'listChecks' },
    { id: 'report', label: 'Lab Report Export', icon: 'fileText' },
    { id: 'references', label: 'References & Upstream', icon: 'gitBranch' }
  ];

  const SIM_PRESETS = {
    sorting: (t) => {
      if (t.includes('merge')) return { algo: 'merge' };
      if (t.includes('quick')) return { algo: 'quick' };
      if (t.includes('insert')) return { algo: 'insertion' };
      if (t.includes('select')) return { algo: 'selection' };
      return { algo: 'bubble' };
    },
    bstGraph: (t) => {
      if (t.includes('bfs') || t.includes('breadth')) return { mode: 'graph', graphAlgo: 'bfs' };
      if (t.includes('dfs') || t.includes('depth')) return { mode: 'graph', graphAlgo: 'dfs' };
      if (t.includes('tree') || t.includes('bst') || t.includes('traversal')) return { mode: 'bst' };
      return { mode: 'graph', graphAlgo: 'dijkstra' };
    },
    logicGates: (t) => {
      if (t.includes('mux') || t.includes('multiplex')) return { gate: 'MUX_4TO1' };
      if (t.includes('half adder')) return { gate: 'HALF_ADDER' };
      if (t.includes('xor')) return { gate: 'XOR' };
      if (t.includes('nand')) return { gate: 'NAND' };
      if (t.includes('nor')) return { gate: 'NOR' };
      if (t.includes('not') || t.includes('invert')) return { gate: 'NOT' };
      if (t.includes('and')) return { gate: 'AND' };
      return { gate: 'FULL_ADDER' };
    },
    diodeOpamp: (t) => {
      if (t.includes('op-amp') || t.includes('op amp') || t.includes('amplifier') || t.includes('comparator') || t.includes('oscillator') || t.includes('log')) {
        return { mode: 'opamp', opTopo: t.includes('non-inv') ? 'noninv' : 'inverting' };
      }
      return { mode: 'diode', diodeType: t.includes('germanium') ? 'ge' : 'si' };
    },
    ohmsRc: (t) => {
      if (t.includes('ohm')) return { mode: 'ohms-dc' };
      if (t.includes('discharg')) return { mode: 'rc-discharge' };
      if (t.includes('charg') || t.includes('rc ')) return { mode: 'rc-charge' };
      return { mode: 'rlc-series' };
    },
    cantilever: (t) => ({ support: t.includes('simply') ? 'simply' : 'cantilever' }),
    robotArm: (t) => ({ mode: (t.includes('four bar') || t.includes('4 bar') || t.includes('grashof') || t.includes('linkage')) ? 'fourbar' : 'arm2dof' }),
    opticsWave: (t) => ({ mode: (t.includes('fourier') || t.includes('harmonic') || t.includes('wave')) && !t.includes('slit') ? 'fourier' : 'slit' }),
    linearAlgebra: (t) => {
      if (t.includes('rotat')) return { preset: 'rot45' };
      if (t.includes('shear')) return { preset: 'shear' };
      if (t.includes('reflect')) return { preset: 'reflect' };
      return { preset: 'scale' };
    },
    kineticsThermo: (t) => ({ mode: (t.includes('buffer') || t.includes('ph ') || t.includes('acid') || t.includes('titrat')) ? 'buffer' : 'kinetics' }),
    signalDsp: (t) => ({ mode: (t.includes('am ') || t.includes('fm ') || t.includes('bpsk') || t.includes('modulat') || t.includes('5g')) ? 'mod' : 'control' }),
    cryptoArch: (t) => ({ mode: (t.includes('ieee') || t.includes('float') || t.includes('binary') || t.includes('integer') || t.includes('architecture')) ? 'ieee' : 'rsa' }),
    biotechKinetics: (t) => ({ mode: (t.includes('growth') || t.includes('bacter') || t.includes('microb') || t.includes('population')) ? 'growth' : 'enzyme' }),
    kirchhoffLab: (t) => {
      if (t.includes('wheatstone') || t.includes('bridge')) return { mode: 'wheatstone' };
      if (t.includes('thevenin') || t.includes('norton') || t.includes('maximum power') || t.includes('max power')) return { mode: 'thevenin' };
      return { mode: 'kvl-kcl' };
    }
  };

  function findLabDetails(refMeta) {
    const detailsMap = ZCOER.vlabLabDetails || {};
    if (refMeta.labId && detailsMap[refMeta.labId]) return detailsMap[refMeta.labId];
    if (refMeta.lab && Array.isArray(ZCOER.vlabCatalog)) {
      const target = refMeta.lab.toLowerCase();
      for (const d of ZCOER.vlabCatalog) {
        const found = (d.labs || []).find((l) => l.name.toLowerCase() === target);
        if (found && detailsMap[found.id]) return detailsMap[found.id];
      }
    }
    return null;
  }

  function findExpDetails(refMeta) {
    if (!refMeta.url) return null;
    const norm = String(refMeta.url).trim().replace(/\/+$/, '').toLowerCase();
    return (ZCOER.vlabExpDetails && ZCOER.vlabExpDetails[norm]) || null;
  }

  function findLabIdByRef(refMeta) {
    if (refMeta && refMeta.labId) return refMeta.labId;
    const normUrl = String((refMeta && refMeta.url) || '').trim().replace(/\/+$/, '').toLowerCase();
    const labNameLower = String((refMeta && refMeta.lab) || '').trim().toLowerCase();
    const catalog = Array.isArray(ZCOER.vlabCatalog) ? ZCOER.vlabCatalog : [];
    for (const d of catalog) {
      for (const lab of (d.labs || [])) {
        if (normUrl && (lab.experiments || []).some((e) => String(e.url || '').trim().replace(/\/+$/, '').toLowerCase() === normUrl)) {
          return lab.id;
        }
        if (labNameLower && String(lab.name || '').trim().toLowerCase() === labNameLower) {
          return lab.id;
        }
      }
    }
    return '';
  }

  function buildTailoredTheoryHtml(baseExp, opts, escFn) {
    const safe = escFn || ((s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'));
    const displayTitle = opts.displayTitle || baseExp.title;
    const lab = opts.lab || baseExp.labName;
    const pic = opts.pic || 'Virtual Labs';
    const discName = opts.discName || '';
    const refUrl = opts.refUrl || '';
    const mirroredTheory = opts.mirroredTheory || '';
    const expSummary = opts.expSummary || '';
    const labIntro = opts.labIntro || '';
    const labObj = opts.labObjective || '';

    const officialTheoryHtml = mirroredTheory
      ? `<div style="margin:12px 0; padding:14px 16px; border:1px solid var(--primary); border-left:4px solid var(--primary); border-radius:var(--r-sm); background:var(--surface);"><strong style="color:var(--ink);">Downloaded Experiment Theory (${safe(pic)}):</strong><p style="margin-top:8px; margin-bottom:0; white-space:pre-line;">${safe(mirroredTheory)}</p></div>`
      : '';
    const officialExpHtml = !mirroredTheory && expSummary
      ? `<div style="margin:12px 0; padding:12px 14px; border:1px solid var(--primary); border-left:4px solid var(--primary); border-radius:var(--r-sm); background:var(--surface);"><strong style="color:var(--ink);">Downloaded Experiment Overview (${safe(pic)}):</strong><p style="margin-top:6px; margin-bottom:0;">${safe(expSummary)}</p></div>`
      : '';
    const officialIntroHtml = labIntro
      ? `<div style="margin:12px 0; padding:12px 14px; border:1px solid var(--border); border-radius:var(--r-sm); background:var(--bg-subtle);"><strong style="color:var(--ink);">Downloaded Lab Introduction (${safe(pic)}):</strong><p style="margin-top:6px; margin-bottom:0;">${safe(labIntro)}</p></div>`
      : '';
    const officialObjHtml = labObj
      ? `<div style="margin:10px 0 12px; padding:12px 14px; border:1px solid var(--border); border-radius:var(--r-sm); background:var(--surface);"><strong style="color:var(--ink);">Downloaded Learning Objective:</strong><p style="margin-top:6px; margin-bottom:0;">${safe(labObj)}</p></div>`
      : '';
    const refLinkHtml = refUrl
      ? `<p style="margin-top:8px;"><a href="${safe(refUrl)}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">Open Official ${safe(pic)} Experiment Portal</a></p>`
      : '';

    return `
      <div class="formula-box" style="margin-top:0;">
        <strong>Subject Module:</strong> ${safe(displayTitle)}<br/>
        <strong>Laboratory:</strong> ${safe(lab)} (${safe(pic)})${discName ? ` &middot; ${safe(discName)}` : ''}<br/>
        <strong>Offline Analytical Engine:</strong> ${safe(baseExp.title)}
      </div>
      ${officialTheoryHtml}
      ${officialExpHtml}
      ${officialIntroHtml}
      ${officialObjHtml}
      ${refLinkHtml}
      <hr style="border:none; border-top:1px solid var(--border); margin:16px 0;" />
      <div style="font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; color:var(--muted); margin-bottom:6px;">Analytical Engine Reference (${safe(baseExp.title)})</div>
      ${baseExp.theory}
    `;
  }

  function resolveTailoredExp(baseExp, refMeta, escFn) {
    const title = refMeta.title || '';
    const lab = refMeta.lab || '';
    const pic = refMeta.pic || 'Virtual Labs';
    const discName = refMeta.disc || '';
    const text = `${lab} ${title}`.toLowerCase();
    const fn = SIM_PRESETS[baseExp.simModule];
    const preset = fn ? fn(text) : {};
    if (!title && !lab) return { exp: baseExp, preset };

    const displayTitle = title || `${lab} — Interactive Practical`;
    const labDetails = findLabDetails(refMeta);
    const expDetails = findExpDetails(refMeta);
    const officialSimUrl = (expDetails && expDetails.simUrl) || refMeta.url || '';
    const hasOfficialSim = !!(expDetails && expDetails.simUrl);
    const theoryOpts = {
      displayTitle,
      lab: lab || baseExp.labName,
      pic,
      discName,
      refUrl: refMeta.url || '',
      expSummary: (expDetails && expDetails.summary) || '',
      labIntro: (labDetails && labDetails.intro) || '',
      labObjective: (labDetails && labDetails.objective) || ''
    };

    return {
      preset,
      exp: {
        ...baseExp,
        id: refMeta.title ? `${baseExp.id}__${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 42)}` : baseExp.id,
        title: displayTitle,
        department: discName || baseExp.department,
        labName: lab ? `${lab} (${pic})` : baseExp.labName,
        matchedEngineTitle: baseExp.title,
        officialSimUrl,
        hasOfficialSim,
        baseEngineExp: baseExp,
        theoryOpts,
        aim: (expDetails && expDetails.summary)
          ? `${expDetails.summary} (${lab || baseExp.labName}, ${pic}).`
          : ((labDetails && labDetails.objective)
            ? `${labDetails.objective} (Practical: "${displayTitle}" — ${lab || baseExp.labName}, ${pic}).`
            : `To study and model "${displayTitle}" under ${lab || baseExp.labName} (${pic})${discName ? ` — ${discName}` : ''} using the matched ${baseExp.title} analytical workbench.`),
        theory: buildTailoredTheoryHtml(baseExp, theoryOpts, escFn),
        procedure: [
          `Review the theoretical background and parameters for "${displayTitle}" (${pic}).`,
          `Run the Interactive Official Simulation or operate the offline ${baseExp.title} bench across 3+ trials.`,
          'Click Log Row inside the Observation Recorder after each trial and export your completed Observation Table & Lab Report.'
        ],
        references: [
          `${pic} — ${lab || 'Virtual Labs Consortium Module'}.`,
          ...baseExp.references
        ]
      }
    };
  }

  async function loadMirroredExpDetails(refMeta, targetExp, escFn, onHydrated) {
    if (!targetExp || targetExp.isLocalRepo || (!refMeta.title && !refMeta.lab && !refMeta.url)) return;
    const lid = findLabIdByRef(refMeta);
    if (!lid) return;
    try {
      const res = await fetch(`/offline-mirror/experiments/${encodeURIComponent(lid)}.json`);
      if (!res.ok) return;
      const data = await res.json();
      const exps = Array.isArray(data.experiments) ? data.experiments : [];
      if (!exps.length) return;
      const normUrl = String(refMeta.url || '').trim().replace(/\/+$/, '').toLowerCase();
      const normName = String(refMeta.title || '').trim().toLowerCase();
      const hit = exps.find((e) => normUrl && String(e.url || '').trim().replace(/\/+$/, '').toLowerCase() === normUrl)
        || exps.find((e) => normName && String(e.name || '').trim().toLowerCase() === normName)
        || exps[0];
      if (!hit) return;

      const prevSimUrl = targetExp.officialSimUrl;
      const hadOfficial = !!targetExp.hasOfficialSim;
      if (hit.aim && hit.aim.length >= 30) {
        targetExp.mirroredAim = hit.aim;
        targetExp.aim = hit.aim;
      }
      if (hit.theory && hit.theory.length >= 40) {
        targetExp.mirroredTheory = hit.theory;
        if (targetExp.baseEngineExp && targetExp.theoryOpts) {
          targetExp.theoryOpts.mirroredTheory = hit.theory;
          targetExp.theory = buildTailoredTheoryHtml(targetExp.baseEngineExp, targetExp.theoryOpts, escFn);
        }
      }
      if (Array.isArray(hit.procedure) && hit.procedure.length) {
        targetExp.procedure = [
          ...hit.procedure,
          'Record your readings in the Observation Table and export your HTML or CSV Lab Report.'
        ];
        targetExp.hasMirroredProcedure = true;
      }
      if (hit.simulationUrl) {
        targetExp.officialSimUrl = hit.simulationUrl;
        targetExp.hasOfficialSim = true;
      }
      targetExp.mirroredLoaded = true;
      const simUrlChanged = (prevSimUrl !== targetExp.officialSimUrl) || (!hadOfficial && !!targetExp.hasOfficialSim);
      if (typeof onHydrated === 'function') onHydrated(targetExp, { simUrlChanged });
    } catch (e) {}
  }

  function buildRepoExp(u) {
    const dept = (ZCOER.departments || []).find((d) => d.id === u.deptId);
    return {
      id: u.repo,
      isLocalRepo: true,
      localSimPath: u.localSimPath,
      repoUrl: u.repoUrl,
      institute: u.institute,
      title: u.title,
      deptId: u.deptId,
      department: dept ? dept.name : u.deptId.toUpperCase(),
      labName: `MoE Virtual Labs (${u.institute})`,
      duration: 'Self-paced',
      aim: u.aim,
      theory: `
        <h3>MoE Virtual Labs Consortium Experiment</h3>
        <p>Cloned locally from <strong>github.com/virtual-labs/${u.repo}</strong> (${u.institute}) and served straight from your PC.</p>
        <div class="formula-box">Local Entry: ${u.localSimPath}<br/>Upstream: ${u.repoUrl}</div>
      `,
      procedure: [
        'Run the experiment apparatus inside the Interactive Simulation tab.',
        'Use the Observation Recorder below the simulation to log measured inputs and results.',
        'Export your formatted HTML or PDF Lab Report for submission.'
      ],
      references: [
        `Upstream GitHub Repository: ${u.repoUrl}`,
        'Ministry of Education Virtual Labs Consortium (NMEICT).'
      ],
      contributors: [
        { name: u.institute, role: 'Simulation Author', institute: u.institute },
        { name: 'ZCOER Virtual Labs', role: 'Local PC Integration', institute: 'ZCOER Pune' }
      ]
    };
  }

  document.addEventListener('DOMContentLoaded', function () {
    ZCOER.shell.init('lab');
    const esc = ZCOER.escapeHtml;

    const params = new URLSearchParams(global.location.search);
    const nativeExps = Object.values(ZCOER.experiments);
    const repoMap = {};
    (ZCOER.upstreamExperiments || []).forEach((u) => { repoMap[u.repo] = buildRepoExp(u); });

    function resolveInitial() {
      const r = params.get('repo'), e = params.get('exp');
      if (r && repoMap[r]) return { key: `repo:${r}`, exp: repoMap[r] };
      if (e && ZCOER.experiments[e]) return { key: `exp:${e}`, exp: ZCOER.experiments[e] };
      return { key: `exp:${nativeExps[0].id}`, exp: nativeExps[0] };
    }

    const refMeta = {
      title: params.get('refTitle') || '',
      lab: params.get('refLab') || '',
      labId: params.get('refLabId') || '',
      pic: params.get('refPic') || '',
      disc: params.get('refDisc') || '',
      url: params.get('refUrl') || ''
    };

    const rawResolved = resolveInitial();
    const initResolved = rawResolved.exp.isLocalRepo
      ? { key: rawResolved.key, exp: rawResolved.exp, preset: {} }
      : { key: rawResolved.key, ...resolveTailoredExp(rawResolved.exp, refMeta, esc) };
    let current = initResolved;
    let activeSection = params.get('tab') || 'simulation';
    if (!SECTIONS.some((s) => s.id === activeSection)) activeSection = 'simulation';
    const simParam = params.get('sim');
    let simMode = (simParam === 'local' || simParam === 'official')
      ? simParam
      : ((current.exp.hasOfficialSim && navigator.onLine !== false) ? 'official' : 'local');
    let userSelectedSimMode = !!simParam;
    let simCleanup = null;

    const expSwitcher = document.getElementById('wsExpSelect');
    const navList = document.getElementById('wsNavList');
    const mainEl = document.getElementById('wsMain');
    const titleEl = document.getElementById('wsExpTitle');
    const metaEl = document.getElementById('wsExpMeta');
    const bookmarkBtn = document.getElementById('wsBookmarkBtn');
    const completeBtn = document.getElementById('wsCompleteBtn');
    const toastEl = document.getElementById('wsToast');

    function updateBookmarkBtn() {
      if (!bookmarkBtn || !ZCOER.storage) return;
      const bmId = refMeta.title ? `ref:${refMeta.title}` : current.exp.id;
      const pinned = ZCOER.storage.isBookmarked(bmId);
      bookmarkBtn.className = pinned ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm';
      bookmarkBtn.innerHTML = pinned ? `${ZCOER.icon('bookmarkFilled', 14)} Bookmarked` : `${ZCOER.icon('bookmark', 14)} Bookmark`;
    }

    function recordVisit() {
      if (!ZCOER.storage) return;
      const isRepo = current.exp.isLocalRepo;
      const title = refMeta.title || current.exp.title;
      const subtitle = refMeta.lab ? `${refMeta.lab} (${refMeta.pic || 'VLab'})` : current.exp.department;
      ZCOER.storage.recordRecent({
        id: isRepo ? `repo:${current.exp.id}` : `exp:${current.exp.id}`,
        title,
        subtitle,
        href: global.location.pathname + global.location.search
      });
    }

    function showToast(msg) {
      toastEl.textContent = msg;
      toastEl.style.display = 'inline-flex';
      clearTimeout(toastEl._t);
      toastEl._t = setTimeout(() => { toastEl.style.display = 'none'; }, 2600);
    }

    function formatCol(k) {
      return String(k || '')
        .replace(/_/g, ' ')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/([0-9])([A-Z][a-z])/g, '$1 $2')
        .replace(/^./, (c) => c.toUpperCase());
    }

    function renderObsTable(observations) {
      if (!observations.length) {
        return '<div class="card" style="padding:18px; text-align:center; color:var(--muted); font-size:13px;">No observations recorded yet. Click Log inside the simulation to save rows here.</div>';
      }
      const cols = Object.keys(observations[0]);
      return `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>#</th>${cols.map((c) => `<th>${esc(formatCol(c))}</th>`).join('')}</tr></thead>
            <tbody>${observations.map((r, i) => `<tr><td>${i + 1}</td>${cols.map((c) => `<td class="mono">${esc(r[c])}</td>`).join('')}</tr>`).join('')}</tbody>
          </table>
        </div>
      `;
    }

    function populateSwitcher() {
      const nOpts = nativeExps.map((e) => `<option value="exp:${esc(e.id)}" ${current.key === `exp:${e.id}` ? 'selected' : ''}>${esc(e.title)}</option>`).join('');
      const rOpts = Object.values(repoMap).map((r) => `<option value="repo:${esc(r.id)}" ${current.key === `repo:${r.id}` ? 'selected' : ''}>[${esc(r.institute)}] ${esc(r.title)}</option>`).join('');
      expSwitcher.innerHTML = `<optgroup label="ZCOER Interactive Benches (${nativeExps.length})">${nOpts}</optgroup><optgroup label="Local Cloned MoE Repos (${Object.keys(repoMap).length})">${rOpts}</optgroup>`;
    }

    function updateCompleteBtn() {
      const done = ZCOER.storage.isCompleted(current.exp.id);
      completeBtn.className = done ? 'btn btn-success btn-sm' : 'btn btn-secondary btn-sm';
      completeBtn.innerHTML = done ? `${ZCOER.icon('checkCircle', 15)} Completed` : `${ZCOER.icon('check', 15)} Mark Completed`;
    }

    function renderSidebar() {
      const obsLen = ZCOER.storage.getObservations(current.exp.id).length;
      navList.setAttribute('role', 'tablist');
      navList.innerHTML = SECTIONS.map((s) => `
        <button type="button" role="tab" aria-selected="${activeSection === s.id ? 'true' : 'false'}" class="ws-nav-item ${activeSection === s.id ? 'active' : ''}" data-sec="${s.id}">
          <span class="ws-nav-left">${ZCOER.icon(s.icon, 16)}<span>${esc(s.label)}</span></span>
          ${s.id === 'procedure' && obsLen ? `<span class="badge badge-primary">${obsLen}</span>` : ''}
        </button>
      `).join('');
      navList.querySelectorAll('[data-sec]').forEach((b) => {
        b.addEventListener('click', () => { activeSection = b.getAttribute('data-sec'); renderSidebar(); renderSection(); });
      });
    }

    function renderSection() {
      if (simCleanup) { try { simCleanup(); } catch (e) {} simCleanup = null; }
      const exp = current.exp;
      titleEl.textContent = exp.title;
      metaEl.textContent = `${exp.department} · ${exp.labName} · ${exp.duration}`;
      updateBookmarkBtn();
      updateCompleteBtn();

      const observations = ZCOER.storage.getObservations(exp.id);

      if (activeSection === 'aim') {
        mainEl.innerHTML = `<div class="ws-prose">
          <span class="badge badge-primary" style="margin-bottom:10px;">Phase-3 Unit: Aim</span>
          <h2>Experiment Aim</h2>
          <p style="font-size:15.5px; color:var(--ink);">${esc(exp.aim)}</p>
          <div style="margin-top:18px; display:flex; gap:10px;">
            <button id="jTheory" type="button" class="btn btn-primary btn-sm">Theory &amp; Equations ${ZCOER.icon('arrowRight', 14)}</button>
            <button id="jSim" type="button" class="btn btn-secondary btn-sm">Open Simulation</button>
          </div>
        </div>`;
        mainEl.querySelector('#jTheory').addEventListener('click', () => { activeSection = 'theory'; renderSidebar(); renderSection(); });
        mainEl.querySelector('#jSim').addEventListener('click', () => { activeSection = 'simulation'; renderSidebar(); renderSection(); });
      } else if (activeSection === 'theory') {
        mainEl.innerHTML = `<div class="ws-prose">
          <span class="badge badge-primary" style="margin-bottom:10px;">Phase-3 Unit: Theory</span>
          <h2>Theoretical Background &amp; Governing Equations</h2>
          ${exp.theory}
          <div style="margin-top:20px;"><button id="jSimT" type="button" class="btn btn-primary btn-sm">Launch Simulation ${ZCOER.icon('arrowRight', 14)}</button></div>
        </div>`;
        mainEl.querySelector('#jSimT').addEventListener('click', () => { activeSection = 'simulation'; renderSidebar(); renderSection(); });
      } else if (activeSection === 'simulation') {
        if (exp.isLocalRepo) {
          mainEl.innerHTML = `
            <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:12px; margin-bottom:14px; flex-wrap:wrap;">
              <div>
                <span class="badge badge-accent" style="margin-bottom:6px;">Local Cloned MoE Repository &middot; ${esc(exp.institute)}</span>
                <p style="font-size:13px; color:var(--muted); max-width:700px;">${esc(exp.aim)}</p>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <a href="${esc(exp.localSimPath)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">Open Fullscreen ${ZCOER.icon('externalLink', 13)}</a>
                <a href="${esc(exp.repoUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">GitHub Source ${ZCOER.icon('externalLink', 13)}</a>
              </div>
            </div>
            <div class="repo-iframe-wrap"><iframe src="${esc(exp.localSimPath)}" class="repo-sim-iframe" title="${esc(exp.title)}" loading="lazy"></iframe></div>
            <div class="card" style="padding:14px; margin-top:14px; background:var(--bg);">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                <strong style="font-size:13.5px;">Observation Recorder (${observations.length} saved)</strong>
                <button id="viewObsJ" type="button" class="btn btn-ghost btn-sm">View Table</button>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <input id="mObsParam" class="input" style="flex:1; min-width:150px;" type="text" placeholder="Input / Parameter" aria-label="Input or Parameter" />
                <input id="mObsVal" class="input" style="flex:1; min-width:150px;" type="text" placeholder="Measured Output" aria-label="Measured Output" />
                <button id="mObsAdd" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Log Row</button>
              </div>
            </div>
          `;
          mainEl.querySelector('#viewObsJ').addEventListener('click', () => { activeSection = 'procedure'; renderSidebar(); renderSection(); });
          mainEl.querySelector('#mObsAdd').addEventListener('click', () => {
            const p = mainEl.querySelector('#mObsParam').value.trim(), v = mainEl.querySelector('#mObsVal').value.trim();
            if (!p && !v) return;
            const row = { Parameter: p || '-', ObservedValue: v || '-' };
            const updated = ZCOER.storage.addObservation(exp.id, row);
            if (ZCOER.cloud) ZCOER.cloud.syncObservation(exp.id, row, ZCOER.storage.getState().profile);
            showToast(`Observation #${updated.length} saved`);
            renderSidebar(); renderSection();
          });
        } else {
          const canShowOfficial = !!(exp.officialSimUrl && (refMeta.title || exp.hasOfficialSim));
          const useOfficial = canShowOfficial && simMode === 'official';
          const refBanner = (refMeta.title || refMeta.lab) ? `
            <div class="card" style="padding:12px 14px; margin-bottom:14px; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; border-left:3px solid var(--primary);">
              <div>
                <div style="font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; color:var(--primary);">Verified Subject Workbench &middot; ${esc(refMeta.pic || 'Virtual Labs')}${refMeta.disc ? ` &middot; ${esc(refMeta.disc)}` : ''}</div>
                <div style="font-size:13.5px; font-weight:700; color:var(--ink);">${esc(refMeta.title || refMeta.lab)}</div>
                ${refMeta.lab ? `<div style="font-size:12px; color:var(--muted);">Lab: ${esc(refMeta.lab)}${current.exp.matchedEngineTitle ? ` &middot; Offline Engine: ${esc(current.exp.matchedEngineTitle)}` : ''}</div>` : ''}
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                <span class="badge ${useOfficial ? 'badge-primary' : 'badge-success'}"><span class="dot"></span> ${useOfficial ? 'Official Simulation Live' : 'Running 100% Offline'}</span>
                ${refMeta.url ? `<a href="${esc(refMeta.url)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">Official Portal ${ZCOER.icon('externalLink', 13)}</a>` : ''}
              </div>
            </div>
          ` : '';

          const modeBar = canShowOfficial ? `
            <div class="sim-mode-bar" role="region" aria-label="Simulation engine selector">
              <div class="sim-mode-tabs">
                <button type="button" class="sim-mode-tab ${useOfficial ? 'active' : ''}" data-sim-mode="official">
                  ${ZCOER.icon('sliders', 14)} Official Interactive Simulation
                </button>
                <button type="button" class="sim-mode-tab ${!useOfficial ? 'active' : ''}" data-sim-mode="local">
                  ${ZCOER.icon('cpu', 14)} Offline PC Bench (${esc(exp.matchedEngineTitle || exp.title)})
                </button>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                ${useOfficial ? `<a href="${esc(exp.officialSimUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">Fullscreen Tab ${ZCOER.icon('externalLink', 13)}</a>` : `<button id="wsResetSimBtn" type="button" class="btn btn-secondary btn-sm" title="Reset simulator parameters">${ZCOER.icon('refresh', 14)} Reset Bench</button>`}
                <button id="viewObsBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('listChecks', 14)}<span>Observations (${observations.length})</span></button>
              </div>
            </div>
          ` : '';

          if (useOfficial) {
            mainEl.innerHTML = `
              ${refBanner}
              ${modeBar}
              <p id="wsSimAimLead" style="font-size:13px; color:var(--muted); margin-bottom:12px;">${esc(exp.aim)}</p>
              <div class="repo-iframe-wrap">
                <iframe src="${esc(exp.officialSimUrl)}" class="repo-sim-iframe" title="${esc(exp.title)} Official Virtual Lab Simulation" loading="eager"></iframe>
              </div>
              <div class="card" style="padding:14px; margin-top:14px; background:var(--bg);">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; flex-wrap:wrap;">
                  <strong style="font-size:13.5px;">Observation Recorder (${observations.length} saved on PC)</strong>
                  <span style="font-size:12px; color:var(--muted);">Offline or behind a strict proxy? Switch to Offline PC Bench above anytime.</span>
                </div>
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                  <input id="cObsParam" class="input" style="flex:1; min-width:150px;" type="text" placeholder="Input / Trial Parameter" aria-label="Input or Trial Parameter" />
                  <input id="cObsVal" class="input" style="flex:1; min-width:150px;" type="text" placeholder="Observed Output" aria-label="Observed Output" />
                  <button id="cObsAdd" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Log Row</button>
                </div>
              </div>
            `;
            mainEl.querySelector('#cObsAdd').addEventListener('click', () => {
              const p = mainEl.querySelector('#cObsParam').value.trim(), v = mainEl.querySelector('#cObsVal').value.trim();
              if (!p && !v) return;
              const row = { Parameter: p || '-', ObservedValue: v || '-' };
              const updated = ZCOER.storage.addObservation(exp.id, row);
              if (ZCOER.cloud) ZCOER.cloud.syncObservation(exp.id, row, ZCOER.storage.getState().profile);
              if (ZCOER.lectures) ZCOER.lectures.autoCheckInFromWorkbench(exp.id);
              showToast(`Observation #${updated.length} saved on PC`);
              renderSidebar(); renderSection();
            });
          } else {
            mainEl.innerHTML = `
              ${refBanner}
              ${modeBar}
              ${!canShowOfficial ? `
              <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:12px; margin-bottom:14px; flex-wrap:wrap;">
                <div>
                  <span class="badge badge-accent" style="margin-bottom:6px;">HiDPI Interactive Bench (Offline Ready)</span>
                  <p style="font-size:13px; color:var(--muted); max-width:740px;">${esc(exp.aim)}</p>
                </div>
                <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                  <button id="wsResetSimBtn" type="button" class="btn btn-secondary btn-sm" title="Reset simulator parameters">${ZCOER.icon('refresh', 14)} Reset Bench</button>
                  <button id="viewObsBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('listChecks', 14)}<span>Observations (${observations.length})</span></button>
                </div>
              </div>
              ` : ''}
              <div id="simMount"></div>
            `;
            const resetBtn = mainEl.querySelector('#wsResetSimBtn');
            if (resetBtn) resetBtn.addEventListener('click', () => { renderSection(); showToast('Workbench parameters reset'); });
            const fn = ZCOER.simulations[exp.simModule];
            if (typeof fn === 'function') {
              simCleanup = fn(mainEl.querySelector('#simMount'), (row) => {
                const updated = ZCOER.storage.addObservation(exp.id, row);
                if (ZCOER.cloud) ZCOER.cloud.syncObservation(exp.id, row, ZCOER.storage.getState().profile);
                if (ZCOER.lectures) ZCOER.lectures.autoCheckInFromWorkbench(exp.id);
                renderSidebar();
                const sp = mainEl.querySelector('#viewObsBtn span');
                if (sp) sp.textContent = `Observations (${updated.length})`;
                showToast(`Observation #${updated.length} saved on PC`);
              }, current.preset || {});
            }
          }

          const obsBtn = mainEl.querySelector('#viewObsBtn');
          if (obsBtn) obsBtn.addEventListener('click', () => { activeSection = 'procedure'; renderSidebar(); renderSection(); });
          mainEl.querySelectorAll('[data-sim-mode]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const nextMode = btn.getAttribute('data-sim-mode');
              if (nextMode && nextMode !== simMode) {
                simMode = nextMode;
                userSelectedSimMode = true;
                renderSection();
              }
            });
          });
        }
      } else if (activeSection === 'procedure') {
        mainEl.innerHTML = `<div class="ws-prose">
          <span class="badge badge-primary" style="margin-bottom:10px;">Phase-3 Unit: Procedure</span>
          <h2>Step-by-Step Procedure</h2>
          <ol>${exp.procedure.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
          <div style="margin-top:20px; padding-top:16px; border-top:1px solid var(--border);">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
              <h3 style="margin:0;">Observation Table (${observations.length} rows)</h3>
              <div style="display:flex; gap:8px;">
                <button id="expCsv" type="button" class="btn btn-secondary btn-sm" ${observations.length ? '' : 'disabled'}>${ZCOER.icon('download', 14)} Export CSV</button>
                <button id="clrObs" type="button" class="btn btn-secondary btn-sm" ${observations.length ? '' : 'disabled'}>${ZCOER.icon('trash', 14)} Clear</button>
              </div>
            </div>
            ${renderObsTable(observations)}
          </div>
        </div>`;
        mainEl.querySelector('#expCsv').addEventListener('click', () => ZCOER.report.downloadCsvObservations(exp.id, ZCOER.storage.getObservations(exp.id)));
        mainEl.querySelector('#clrObs').addEventListener('click', () => { ZCOER.storage.clearObservations(exp.id); renderSidebar(); renderSection(); showToast('Cleared'); });
      } else if (activeSection === 'report') {
        const st = ZCOER.storage.getState(), note = ZCOER.storage.getNote(exp.id);
        mainEl.innerHTML = `<div class="ws-prose">
          <span class="badge badge-success" style="margin-bottom:10px;">ZCOER Practical Submission</span>
          <h2>Lab Report Generator</h2>
          <div style="margin:10px 0 14px; padding:10px 14px; border-radius:var(--radius-sm); border:1px solid var(--border); background:var(--surface-alt); display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
            <span style="font-size:13px; color:var(--ink-2); display:inline-flex; align-items:center; gap:6px;">${ZCOER.icon('shieldCheck', 14)} Open Report Builder &mdash; enter your Name &amp; Roll/PRN below (stored locally on your PC, zero login needed).</span>
            <a href="login.html" class="btn btn-secondary btn-sm">My Progress &amp; Logbook</a>
          </div>
          <div class="grid-2" style="gap:12px; margin:14px 0;">
            <div><label for="repName" style="display:block; font-size:13px; font-weight:600; margin-bottom:4px;">Student Name</label><input id="repName" class="input" type="text" value="${esc(st.profile.name)}" placeholder="Full Name" /></div>
            <div><label for="repPrn" style="display:block; font-size:13px; font-weight:600; margin-bottom:4px;">ZPRN No.</label><input id="repPrn" class="input mono" type="text" value="${esc(st.profile.prn)}" placeholder="e.g. ZPRN2024CS001" /></div>
            <div><label for="repDept" style="display:block; font-size:13px; font-weight:600; margin-bottom:4px;">Department</label><input id="repDept" class="input" type="text" value="${esc(st.profile.department || exp.department)}" /></div>
            <div><label for="repDiv" style="display:block; font-size:13px; font-weight:600; margin-bottom:4px;">Division / Batch</label><input id="repDiv" class="input" type="text" value="${esc(st.profile.division)}" placeholder="e.g. Div A / Batch A2" /></div>
          </div>
          <div style="margin-bottom:14px;"><label for="repNote" style="display:block; font-size:13px; font-weight:600; margin-bottom:4px;">Conclusion</label><textarea id="repNote" class="textarea" rows="3" placeholder="Write your experimental inference...">${esc(note)}</textarea></div>
          <div style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:18px; align-items:center;">
            <button id="dlRepBtn" type="button" class="btn btn-primary btn-sm">${ZCOER.icon('download', 14)} Download HTML Report</button>
            <button id="prRepBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('printer', 14)} Print / Save PDF</button>
            <button id="pcBackupExportBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('download', 14)} Backup PC Records (.json)</button>
            <label for="pcBackupImportInput" class="btn btn-secondary btn-sm" style="cursor:pointer;"><span>Restore Backup</span><input id="pcBackupImportInput" type="file" accept="application/json" aria-label="Restore local PC backup JSON" style="display:none;" /></label>
          </div>
          <h3>Observation Table Preview (${observations.length} rows)</h3>
          ${renderObsTable(observations)}
        </div>`;
        const saveProf = () => {
          const p = ZCOER.storage.setProfile({
            name: mainEl.querySelector('#repName').value,
            prn: mainEl.querySelector('#repPrn').value,
            department: mainEl.querySelector('#repDept').value,
            division: mainEl.querySelector('#repDiv').value
          });
          const nv = mainEl.querySelector('#repNote').value;
          ZCOER.storage.setNote(exp.id, nv);
          return { p, nv };
        };
        mainEl.querySelector('#dlRepBtn').addEventListener('click', () => { const { p, nv } = saveProf(); ZCOER.report.downloadHtmlReport(exp, p, ZCOER.storage.getObservations(exp.id), nv, ZCOER.storage.isCompleted(exp.id)); showToast('Report downloaded'); });
        mainEl.querySelector('#prRepBtn').addEventListener('click', () => { saveProf(); global.print(); });
        const bkExp = mainEl.querySelector('#pcBackupExportBtn');
        const bkImp = mainEl.querySelector('#pcBackupImportInput');
        if (bkExp && ZCOER.offlinePc) bkExp.addEventListener('click', () => { ZCOER.offlinePc.exportBackup(); showToast('PC backup exported'); });
        if (bkImp && ZCOER.offlinePc) bkImp.addEventListener('change', (e) => {
          const f = e.target.files && e.target.files[0];
          if (f) ZCOER.offlinePc.restoreBackup(f, (_ok, msg) => showToast(msg));
        });
      } else if (activeSection === 'references') {
        const related = (ZCOER.upstreamExperiments || []).filter((u) => u.deptId === exp.deptId);
        mainEl.innerHTML = `<div class="ws-prose">
          <span class="badge badge-primary" style="margin-bottom:10px;">Phase-3 Unit: References</span>
          <h2>References &amp; Contributors</h2>
          <ul>${exp.references.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
          <div class="table-wrap" style="margin:14px 0 20px;">
            <table class="data-table"><thead><tr><th>Name</th><th>Role</th><th>Institute</th></tr></thead>
            <tbody>${exp.contributors.map((c) => `<tr><td>${esc(c.name)}</td><td>${esc(c.role)}</td><td>${esc(c.institute)}</td></tr>`).join('')}</tbody></table>
          </div>
          <h3>Related Local MoE Virtual Labs Experiments</h3>
          <div class="grid-2" style="gap:12px; margin-bottom:20px;">
            ${related.map((u) => `<div class="card" style="padding:14px;">
              <div style="font-size:14px; font-weight:700;">${esc(u.title)}</div>
              <div class="mono" style="font-size:12px; color:var(--muted); margin:4px 0 10px;">${esc(u.institute)} &middot; ${esc(u.repo)}</div>
              <div style="display:flex; gap:8px;">
                <a href="lab.html?repo=${encodeURIComponent(u.repo)}" class="btn btn-primary btn-sm">Open Local</a>
                <a href="${esc(u.repoUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">GitHub</a>
              </div>
            </div>`).join('')}
          </div>
          <div class="card" style="padding:16px; background:var(--bg);">
            <h3 style="margin-top:0; display:flex; align-items:center; gap:8px;">${ZCOER.icon('bug', 16)} Report Simulation Issue</h3>
            <label for="bugMsg" style="display:block; font-size:12.5px; color:var(--muted); margin-bottom:6px;">Issue Description (saved locally on your PC)</label>
            <textarea id="bugMsg" class="textarea" rows="3" placeholder="Describe any issue..."></textarea>
            <button id="bugBtn" type="button" class="btn btn-secondary btn-sm" style="margin-top:8px;">Save Feedback</button>
          </div>
        </div>`;
        mainEl.querySelector('#bugBtn').addEventListener('click', () => {
          const m = mainEl.querySelector('#bugMsg').value.trim();
          if (!m) return;
          const entry = { expId: exp.id, message: m, viewport: `${global.innerWidth}x${global.innerHeight}` };
          ZCOER.storage.addFeedback(entry);
          if (ZCOER.cloud) ZCOER.cloud.submitBugReport(entry);
          mainEl.querySelector('#bugMsg').value = '';
          showToast('Feedback saved on PC');
        });
      }
    }

    expSwitcher.addEventListener('change', (e) => {
      const val = e.target.value;
      const u = new URL(global.location.href);
      ['exp', 'repo', 'refTitle', 'refLab', 'refLabId', 'refPic', 'refDisc', 'refUrl'].forEach((k) => u.searchParams.delete(k));
      refMeta.title = ''; refMeta.lab = ''; refMeta.labId = ''; refMeta.pic = ''; refMeta.disc = ''; refMeta.url = '';
      if (val.startsWith('repo:')) { const r = val.slice(5); current = { key: val, exp: repoMap[r], preset: {} }; u.searchParams.set('repo', r); }
      else { const id = val.slice(4); current = { key: val, exp: ZCOER.experiments[id], preset: {} }; u.searchParams.set('exp', id); }
      simMode = 'local';
      userSelectedSimMode = true;
      global.history.replaceState({}, '', u.toString());
      renderSidebar(); renderSection(); recordVisit();
      if (ZCOER.cloud) ZCOER.cloud.trackLaunch(current.exp.id, current.exp.title);
    });

    if (bookmarkBtn) {
      bookmarkBtn.addEventListener('click', () => {
        const bmId = refMeta.title ? `ref:${refMeta.title}` : current.exp.id;
        const pinned = ZCOER.storage.toggleBookmark({
          id: bmId,
          title: refMeta.title || current.exp.title,
          subtitle: refMeta.lab ? `${refMeta.lab} (${refMeta.pic || 'VLab'})` : current.exp.department,
          href: global.location.pathname + global.location.search
        });
        updateBookmarkBtn();
        showToast(pinned ? 'Bookmarked' : 'Bookmark removed');
      });
    }

    completeBtn.addEventListener('click', () => {
      const st = ZCOER.storage.toggleCompleted(current.exp.id);
      if (st && ZCOER.lectures) ZCOER.lectures.autoCheckInFromWorkbench(current.exp.id);
      updateCompleteBtn();
      showToast(st ? 'Marked completed' : 'Status cleared');
    });

    const prevBtn = document.getElementById('wsPrevBtn');
    const nextBtn = document.getElementById('wsNextBtn');
    if (prevBtn && nextBtn && expSwitcher) {
      prevBtn.innerHTML = ZCOER.icon('chevronLeft', 16);
      nextBtn.innerHTML = ZCOER.icon('chevronRight', 16);
      const stepExp = (delta) => {
        const opts = Array.from(expSwitcher.options);
        if (!opts.length) return;
        const idx = opts.findIndex((o) => o.value === expSwitcher.value);
        const nextIdx = ((idx >= 0 ? idx : 0) + delta + opts.length) % opts.length;
        expSwitcher.value = opts[nextIdx].value;
        expSwitcher.dispatchEvent(new Event('change'));
      };
      prevBtn.addEventListener('click', () => stepExp(-1));
      nextBtn.addEventListener('click', () => stepExp(1));
      document.addEventListener('keydown', (e) => {
        const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); stepExp(-1); }
        else if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); stepExp(1); }
      });
    }

    const focusBtn = document.getElementById('wsFocusBtn');
    const layoutEl = document.querySelector('.ws-layout');
    if (focusBtn && layoutEl) {
      focusBtn.addEventListener('click', () => {
        const isWide = layoutEl.classList.toggle('ws-focus');
        focusBtn.className = isWide ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm';
        focusBtn.textContent = isWide ? 'Show Sidebar' : 'Wide View';
        global.dispatchEvent(new Event('resize'));
      });
    }

    populateSwitcher();
    renderSidebar();
    renderSection();
    recordVisit();
    loadMirroredExpDetails(refMeta, current.exp, esc, (hydratedExp, info) => {
      if (hydratedExp !== current.exp) return;
      const prevMode = simMode;
      if (!userSelectedSimMode && hydratedExp.hasOfficialSim && navigator.onLine !== false) {
        simMode = 'official';
      }
      const aimLeadEl = mainEl.querySelector('#wsSimAimLead');
      if (aimLeadEl) aimLeadEl.textContent = hydratedExp.aim;
      const shouldReloadSim = activeSection === 'simulation' && ((info && info.simUrlChanged) || prevMode !== simMode);
      if (activeSection === 'aim' || activeSection === 'theory' || activeSection === 'procedure' || shouldReloadSim) {
        renderSection();
      }
    });
    if (ZCOER.cloud) ZCOER.cloud.trackLaunch(current.exp.id, current.exp.title);
  });
})(window);
