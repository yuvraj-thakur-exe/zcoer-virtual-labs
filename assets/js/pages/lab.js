/**
 * ZCOER Virtual Labs — Phase-3 Studio Workbench Controller (lab.html)
 * Strictly quiz-free; supports Native HiDPI Simulators, Institute Simulators, and Real Web Lab Data.
 */
(function (global) {
  'use strict';
 
  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  const SECTIONS = [
    { id: 'aim', file: 'aim.html', label: 'Aim & Objectives', short: 'Aim', num: '01', icon: 'target' },
    { id: 'theory', file: 'theory.html', label: 'Theory & Equations', short: 'Theory', num: '02', icon: 'bookOpen' },
    { id: 'procedure', file: 'procedure.html', label: 'Process & Observations', short: 'Process', num: '03', icon: 'listChecks' },
    { id: 'simulation', file: 'simulation.html', label: 'Interactive Simulation', short: 'Simulation', num: '04', icon: 'sliders' },
    { id: 'report', file: 'report.html', label: 'Lab Report', short: 'Lab Report', num: '05', icon: 'fileText' },
    { id: 'references', file: 'references.html', label: 'References', short: 'References', num: '06', icon: 'gitBranch' }
  ];
  const UNIT_PAGE_MAP = Object.fromEntries(SECTIONS.map((s) => [s.id, s.file]));

  const SIM_SCRIPTS = {
    sorting: 'assets/js/simulations/sim-sorting.js',
    bstGraph: 'assets/js/simulations/sim-bst-graph.js',
    logicGates: 'assets/js/simulations/sim-logic-gates.js',
    diodeOpamp: 'assets/js/simulations/sim-diode-opamp.js',
    ohmsRc: 'assets/js/simulations/sim-ohms-rc.js',
    dcMotor: 'assets/js/simulations/sim-dc-motor.js',
    cantilever: 'assets/js/simulations/sim-cantilever.js',
    mlRegression: 'assets/js/simulations/sim-ml-regression.js',
    robotArm: 'assets/js/simulations/sim-robot-arm.js',
    fluidBernoulli: 'assets/js/simulations/sim-pumps-fluid.js',
    opticsWave: 'assets/js/simulations/sim-optics-wave.js',
    linearAlgebra: 'assets/js/simulations/sim-linear-algebra.js',
    // [Deferred Chemistry Lab] kineticsThermo: 'assets/js/simulations/sim-kinetics-thermo.js',
    signalDsp: 'assets/js/simulations/sim-signal-dsp.js',
    cryptoArch: 'assets/js/simulations/sim-crypto-arch.js',
    kirchhoffLab: 'assets/js/simulations/sim-kirchhoff-circuits.js'
  };
  const simLoadPromises = new Map();

  function loadSimulatorModule(modName) {
    if (!modName) return Promise.resolve(null);
    if (modName === 'kineticsThermo') modName = 'signalDsp';
    if (ZCOER.simulations && typeof ZCOER.simulations[modName] === 'function') {
      return Promise.resolve(ZCOER.simulations[modName]);
    }
    if (simLoadPromises.has(modName)) return simLoadPromises.get(modName);
    const src = SIM_SCRIPTS[modName];
    if (!src) return Promise.resolve(null);
    const p = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve(ZCOER.simulations && ZCOER.simulations[modName]);
      s.onerror = () => {
        simLoadPromises.delete(modName);
        reject(new Error(`Failed to load simulator engine ${src}`));
      };
      document.head.appendChild(s);
    });
    simLoadPromises.set(modName, p);
    return p;
  }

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
      const wantIc = t.includes('familiarisation') || t.includes('breadboard') || /\bic[-\s]?74\d{2,3}/.test(t);
      const icMode = wantIc ? { benchMode: 'ic-trainer' } : {};
      if (t.includes('mux') || t.includes('multiplex')) return { gate: 'MUX_4TO1' };
      if (t.includes('half adder')) return { gate: 'HALF_ADDER' };
      if (t.includes('full adder')) return { gate: 'FULL_ADDER' };
      if (t.includes('and, or, not') || t.includes('basic logic')) return { gate: 'AND' };
      if (t.includes('xnor') || t.includes('74266')) return { gate: 'XNOR' };
      if (t.includes('xor') || t.includes('7486') || t.includes('parity')) return { gate: 'XOR', ...icMode };
      if (t.includes('nand') || t.includes('7400')) return { gate: 'NAND', ...icMode };
      if (t.includes('nor') || t.includes('7402')) return { gate: 'NOR', ...icMode };
      if (t.includes('not gate') || t.includes('invert') || t.includes('7404')) return { gate: 'NOT', ...icMode };
      if (t.includes('or gate') || /\bor\b/.test(t) || t.includes('7432')) return { gate: 'OR', ...icMode };
      if (t.includes('and gate') || /\band\b/.test(t) || t.includes('7408')) return { gate: 'AND', ...icMode };
      if (wantIc) return { gate: 'AND', benchMode: 'ic-trainer' };
      if (t.includes('decoder') || t.includes('encoder') || t.includes('comparator') || t.includes('counter') || t.includes('register') || t.includes('flip') || t.includes('gray') || t.includes('ladder') || t.includes('fsm')) {
        return { benchMode: 'combinational', gate: 'XOR' };
      }
      return { gate: 'FULL_ADDER' };
    },
    diodeOpamp: (t) => {
      if (t.includes('anti-log') || t.includes('antilog')) {
        return { mode: 'antilog-wire' };
      }
      if (/\blog\b/.test(t) || t.includes('log amp')) {
        return { mode: 'log-wire' };
      }
      if (t.includes('rectif') || t.includes('bridge rectif')) {
        return { mode: 'rectifier', rectType: t.includes('half') ? 'half' : 'full' };
      }
      if (t.includes('zener') || t.includes('voltage regulator')) {
        return { mode: 'zener' };
      }
      if (t.includes('op-amp') || t.includes('op amp') || t.includes('operational amplifier') || t.includes('amplifier') || t.includes('comparator') || t.includes('oscillator') || t.includes('sawtooth') || t.includes('wien') || t.includes('schmitt') || t.includes('multivibrator') || t.includes('integrator') || t.includes('differentiator') || t.includes('active filter')) {
        return { mode: 'opamp', opTopo: t.includes('non-inv') ? 'noninv' : 'inverting' };
      }
      return { mode: 'diode', diodeType: t.includes('germanium') ? 'ge' : 'si' };
    },
    ohmsRc: (t) => {
      if ((t.includes('series') && (t.includes('resis') || t.includes('ohm')))) return { mode: 'ohms-series-wire' };
      if ((t.includes('parallel') && (t.includes('resis') || t.includes('ohm')))) return { mode: 'ohms-parallel-wire' };
      if (t.includes('ohm') || t.includes('resistor')) return { mode: 'ohms-wire' };
      if (t.includes('rlc') || t.includes('resonan') || t.includes('inductor') || t.includes('frequency response') || t.includes('ac series') || t.includes('power factor')) return { mode: 'rlc-series' };
      if (t.includes('discharg')) return { mode: 'rc-discharge' };
      if (t.includes('charg') || t.includes('rc ') || t.includes('rc-') || t.includes('capacitor') || t.includes('differentiat') || t.includes('integrat') || t.includes('c-v')) return { mode: 'rc-charge' };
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
    kineticsThermo: (t) => {
      if (t.includes('buffer') || t.includes('ph ') || t.includes('acid') || t.includes('titrat')) return { mode: 'buffer' };
      if (t.includes('heat') || t.includes('thermal') || t.includes('conduc') || t.includes('convect') || t.includes('emissiv') || t.includes('stefan') || t.includes('calorim') || t.includes('exchanger') || t.includes('cool') || t.includes('boiler')) return { mode: 'heat' };
      return { mode: 'kinetics' };
    },
    signalDsp: (t) => ({ mode: (t.includes('am ') || t.includes('fm ') || t.includes('bpsk') || t.includes('ask') || t.includes('fsk') || t.includes('psk') || t.includes('qam') || t.includes('modulat') || t.includes('5g') || t.includes('mimo') || t.includes('ofdm') || t.includes('antenna') || t.includes('wireless') || t.includes('communication') || t.includes('microwave')) ? 'mod' : 'control' }),
    cryptoArch: (t) => ({ mode: (t.includes('ieee') || t.includes('float') || t.includes('binary') || t.includes('integer') || t.includes('architecture')) ? 'ieee' : 'rsa' }),
    kirchhoffLab: (t) => {
      if (t.includes('wheatstone') || t.includes('bridge')) return { mode: 'wheatstone' };
      if (t.includes('thevenin') || t.includes('norton') || t.includes('maximum power') || t.includes('max power')) return { mode: 'thevenin' };
      return { mode: 'kvl-kcl' };
    }
  };

  function escRegexFuzzy(s) {
    return String(s || '')
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/z/gi, '[zs]')
      .replace(/\s+/g, '\\s+');
  }

  function stripLeadingBreadcrumb(text, expTitle, labName, discName) {
    let out = String(text || '').replace(/\s+/g, ' ').trim();
    if (!out) return '';
    const normFuzzy = (s) => String(s || '')
      .toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/is(e|ed|es|ing|ation|ations)\b/g, 'iz$1')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const stripFuzzyPrefix = (str, cand) => {
      const fCand = normFuzzy(cand);
      if (!fCand || fCand.length < 4) return str;
      const candWords = fCand.split(' ');
      const words = str.split(/\s+/);
      if (words.length < candWords.length) return str;
      const head = words.slice(0, candWords.length).join(' ');
      if (normFuzzy(head) === fCand) {
        return words.slice(candWords.length).join(' ').replace(/^[\s:\-·–>.]+/, '').trim();
      }
      return str;
    };

    const rawDiscs = [
      discName,
      'Electronics and Communications Engineering',
      'Electronics and Communication Engineering',
      'Computer Science and Engineering',
      'Electrical Engineering',
      'Mechanical Engineering',
      'Civil Engineering',
      'Biotechnology and Biomedical Engineering',
      'Physical Sciences'
    ];
    const candidates = [...rawDiscs, labName, expTitle]
      .filter(Boolean)
      .map((s) => String(s).replace(/\s*\([^)]*\)\s*/g, '').trim())
      .filter((s) => s.length >= 4);

    for (let pass = 0; pass < 2; pass++) {
      for (const p of candidates) {
        out = stripFuzzyPrefix(out, p);
      }
    }

    if (expTitle) {
      const fOut = normFuzzy(out);
      const fTitle = normFuzzy(expTitle);
      const idx = fTitle.length >= 5 ? fOut.indexOf(fTitle) : -1;
      if (idx > 0 && idx < 140) {
        const after = fOut.slice(idx + fTitle.length).trim();
        if (after.length > 45) {
          const m = out.match(new RegExp(escRegexFuzzy(expTitle), 'i'));
          if (m && m.index < 140) {
            out = out.slice(m.index + m[0].length).replace(/^[\s:\-·–>.]+/, '').trim();
          }
        }
      }
    }
    return out;
  }

  function formatProseToHtml(rawText, escFn, ctx) {
    const cleaned = stripLeadingBreadcrumb(rawText, ctx && ctx.title, ctx && ctx.lab, ctx && ctx.disc);
    if (!cleaned) return '';

    const parts = [];
    const bulletSplit = cleaned.split(/\s*[•●]\s+/);
    const introBlock = bulletSplit[0] || '';
    const bullets = bulletSplit.slice(1).map((b) => b.trim()).filter((b) => b.length > 4);

    const pushParagraphs = (textBlock) => {
      const marked = textBlock.replace(
        /\b(Learning Objectives|Introduction|Working Principle|Theoretical Background|Applications of [^:]+|Applications|Advantages|Observations|Formula|Principle)\s*:?/g,
        '\n\n$1: '
      );
      marked.split(/\n{2,}/).forEach((rp) => {
        const sents = rp.trim().match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) || [rp.trim()];
        for (let i = 0; i < sents.length; i += 3) {
          const chunk = sents.slice(i, i + 3).join(' ').replace(/\s+/g, ' ').trim();
          if (chunk) parts.push(`<p style="margin-bottom:10px; line-height:1.7;">${escFn(chunk)}</p>`);
        }
      });
    };

    if (introBlock) pushParagraphs(introBlock);

    if (bullets.length) {
      let openList = [];
      const flushList = () => {
        if (openList.length) {
          parts.push(`<ul style="margin:8px 0 12px; padding-left:20px;">${openList.map((li) => `<li style="margin-bottom:5px;">${escFn(li)}</li>`).join('')}</ul>`);
          openList = [];
        }
      };
      bullets.forEach((b) => {
        const parenSplit = b.match(/^([^\n]{4,80}\([^)\n]{2,60}\))\s+([A-Z][\s\S]{50,})$/);
        if (parenSplit) {
          openList.push(parenSplit[1].trim());
          flushList();
          pushParagraphs(parenSplit[2].trim());
          return;
        }
        if (b.length > 160 && bullets.length > 1) {
          const dotIdx = b.indexOf('. ');
          if (dotIdx > 10 && dotIdx < 95) {
            openList.push(b.slice(0, dotIdx + 1).trim());
            flushList();
            pushParagraphs(b.slice(dotIdx + 2).trim());
            return;
          }
        }
        openList.push(b);
      });
      flushList();
    }
    return parts.join('');
  }

  function decodeHtmlEntities(s) {
    return String(s || '')
      .replace(/&emsp;|&ensp;|&thinsp;|&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&ndash;/gi, '–')
      .replace(/&mdash;/gi, '—')
      .replace(/&deg;/gi, '°')
      .replace(/&times;/gi, '×')
      .replace(/&plusmn;/gi, '±')
      .replace(/&Omega;/g, 'Ω')
      .replace(/&pi;/gi, 'π')
      .replace(/&mu;/gi, 'μ')
      .replace(/&lambda;/gi, 'λ')
      .replace(/&#(\d+);/g, (_, n) => {
        const c = Number(n);
        return Number.isFinite(c) && c > 31 && c < 65535 ? String.fromCharCode(c) : ' ';
      });
  }

  function formatLatexFragment(tex) {
    return String(tex || '')
      .replace(/\\_/g, '_')
      .replace(/~/g, ' ')
      .replace(/\\text\{([^}]*)\}/g, '$1')
      .replace(/\\mathrm\{([^}]*)\}/g, '$1')
      .replace(/\\mathbf\{([^}]*)\}/g, '$1')
      .replace(/\\left|\\right/g, '')
      .replace(/\\quad|\\qquad/g, '  ')
      .replace(/\\sum_?\{?([^}]*)\}?(\^\{?([^}]*)\}?)?/g, (_, sub, _supAll, sup) => `Σ${sub ? `(${sub}${sup ? `..${sup}` : ''})` : ''}`)
      .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1)/($2)')
      .replace(/\\sqrt\{([^}]*)\}/g, '√($1)')
      .replace(/\\infty/g, '∞')
      .replace(/\\pi/g, 'π')
      .replace(/\\theta/g, 'θ')
      .replace(/\\lambda/g, 'λ')
      .replace(/\\mu/g, 'μ')
      .replace(/\\sigma/g, 'σ')
      .replace(/\\Sigma/g, 'Σ')
      .replace(/\\delta/g, 'δ')
      .replace(/\\Delta/g, 'Δ')
      .replace(/\\Omega/g, 'Ω')
      .replace(/\\omega/g, 'ω')
      .replace(/\\alpha/g, 'α')
      .replace(/\\beta/g, 'β')
      .replace(/\\gamma/g, 'γ')
      .replace(/\\cdot/g, '·')
      .replace(/\\times/g, '×')
      .replace(/\\pm/g, '±')
      .replace(/\\oplus/g, '⊕')
      .replace(/\\le/g, '≤')
      .replace(/\\ge/g, '≥')
      .replace(/\\approx/g, '≈')
      .replace(/\\neq/g, '≠')
      .replace(/\\rightarrow|\\to/g, '→')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function convertRepoMarkdownToHtml(rawMd, repoName, escFn) {
    let s = String(rawMd || '')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/\r\n/g, '\n')
      .trim();
    if (!s) return '';

    const repoBase = `/repos/experiments/${encodeURIComponent(repoName)}`;
    const htmlBlocks = [];
    const stash = (html) => {
      const token = `@@ZBLOCK_${htmlBlocks.length}@@`;
      htmlBlocks.push(html);
      return token;
    };

    // Rewrite HTML <img src="..."> relative paths safely
    s = s.replace(/<img\b([^>]*?)\bsrc\s*=\s*["']([^"']+)["']([^>]*)>/gi, (_, pre, src, post) => {
      const cleanSrc = src.trim().replace(/^\.\//, '');
      const fullSrc = /^https?:|^\//i.test(cleanSrc) ? cleanSrc : `${repoBase}/${cleanSrc}`;
      return stash(`<img src="${escFn(fullSrc)}" class="ws-theory-img" alt="Experiment diagram" onerror="this.style.display='none'" />`);
    });

    // Convert Markdown images ![alt](path)
    s = s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, src) => {
      const cleanSrc = src.trim().replace(/^\.\//, '');
      const fullSrc = /^https?:|^\//i.test(cleanSrc) ? cleanSrc : `${repoBase}/${cleanSrc}`;
      return stash(`<img src="${escFn(fullSrc)}" class="ws-theory-img" alt="${escFn(alt || 'Diagram')}" onerror="this.style.display='none'" />`);
    });

    // Stash block math $$...$$ and inline $...$
    s = s.replace(/\$\$([\s\S]*?)\$\$/g, (_, tex) => stash(`<div class="formula-box">${escFn(formatLatexFragment(tex))}</div>`));
    s = s.replace(/\$([^$\n]{1,160})\$/g, (_, tex) => stash(`<span class="math-tex">${escFn(formatLatexFragment(tex))}</span>`));

    // Convert safe raw HTML tags if markdown embeds them (<p>, <h1-6>, <br>, <center>, <ul>, <ol>, <li>, <table>...)
    s = s.replace(/<\/?(?:center|div|justify|span|font)[^>]*>/gi, '\n')
      .replace(/<\/?br\s*\/?>/gi, '\n')
      .replace(/<(h[1-4]|p|strong|b|em|i|sub|sup|ul|ol|li|table|thead|tbody|tr|th|td)\b[^>]*>/gi, (_, tag) => `@@OT_${tag.toLowerCase()}@@`)
      .replace(/<\/(h[1-4]|p|strong|b|em|i|sub|sup|ul|ol|li|table|thead|tbody|tr|th|td)>/gi, (_, tag) => `@@CT_${tag.toLowerCase()}@@`);
    s = decodeHtmlEntities(s);

    const lines = s.split('\n');
    const out = [];
    let listOpen = null;
    const closeList = () => {
      if (listOpen) { out.push(`</${listOpen}>`); listOpen = null; }
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) { closeList(); continue; }
      const hMatch = line.match(/^(#{1,4})\s+(.+)$/);
      if (hMatch) {
        closeList();
        const lvl = Math.min(4, Math.max(2, hMatch[1].length + 1));
        out.push(`<h${lvl}>${escFn(hMatch[2])}</h${lvl}>`);
        continue;
      }
      const ulMatch = line.match(/^[-*]\s+(.+)$/);
      if (ulMatch) {
        if (listOpen !== 'ul') { closeList(); out.push('<ul>'); listOpen = 'ul'; }
        out.push(`<li>${escFn(ulMatch[1])}</li>`);
        continue;
      }
      const olMatch = line.match(/^\d+[.)]\s+(.+)$/);
      if (olMatch) {
        if (listOpen !== 'ol') { closeList(); out.push('<ol>'); listOpen = 'ol'; }
        out.push(`<li>${escFn(olMatch[1])}</li>`);
        continue;
      }
      closeList();
      if (/^@@ZBLOCK_\d+@@$/.test(line)) out.push(line);
      else if (/^@@(?:OT|CT)_/.test(line)) out.push(escFn(line));
      else out.push(`<p>${escFn(line)}</p>`);
    }
    closeList();

    return out.join('\n')
      .replace(/@@OT_(h[1-4]|p|strong|b|em|i|sub|sup|ul|ol|li|table|thead|tbody|tr|th|td)@@/g, '<$1>')
      .replace(/@@CT_(h[1-4]|p|strong|b|em|i|sub|sup|ul|ol|li|table|thead|tbody|tr|th|td)@@/g, '</$1>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code class="mono">$1</code>')
      .replace(/@@ZBLOCK_(\d+)@@/g, (_, idx) => htmlBlocks[Number(idx)] || '');
  }

  function parseRepoPlainSteps(mdText) {
    const cleaned = decodeHtmlEntities(
      String(mdText || '')
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
        .replace(/<\/?br\s*\/?>/gi, '\n')
        .replace(/<\/(li|p|h[1-6])>/gi, '\n')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\$\$([^$]+)\$\$/g, (_, tex) => formatLatexFragment(tex))
        .replace(/\$([^$\n]+)\$/g, (_, tex) => formatLatexFragment(tex))
    );
    const steps = [];
    for (const rawLine of cleaned.split(/\r?\n/)) {
      const l = rawLine.replace(/^\s*(?:\d+[.)]|[-*])\s*/, '').replace(/\s+/g, ' ').trim();
      if (l.length < 10 || /^the procedure to /i.test(l) || /^step[- ]by[- ]step/i.test(l)) continue;
      steps.push(l);
      if (steps.length >= 12) break;
    }
    return steps;
  }

  function parseRepoReferences(mdText) {
    const cleaned = String(mdText || '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(li|p|div)>/gi, '\n')
      .replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, url, lbl) => `${lbl.replace(/<[^>]+>/g, '').trim()} (${url})`)
      .replace(/<[^>]+>/g, ' ');
    const items = [];
    for (const line of cleaned.split(/\r?\n/)) {
      const clean = line.replace(/^\s*(?:\d+[.)]|[-*])\s*/, '').replace(/\s+/g, ' ').trim();
      if (clean.length >= 6) items.push(clean);
    }
    return items;
  }

  function deriveObjectives(exp) {
    if (Array.isArray(exp.objectives) && exp.objectives.length) return exp.objectives;
    return [
      `Understand the fundamental governing principle behind "${exp.title}".`,
      `Configure apparatus variables interactively inside the simulation and verify predicted behavior.`,
      `Record 3 or more quantitative trial observations, compute statistics, and export a formatted ZCOER Lab Report.`
    ];
  }

  function deriveApparatus(exp) {
    if (Array.isArray(exp.apparatus) && exp.apparatus.length) return exp.apparatus;
    if (exp.isLocalRepo) {
      return [
        `Interactive Simulator Package (${exp.institute})`,
        'Calibrated On-Screen Instrument Sliders & Controls',
        'ZCOER PC Observation Recorder & Report Generator'
      ];
    }
    if (exp.hasOfficialSim) {
      return [
        `Official ${exp.labName} Simulation Apparatus`,
        `Offline Analytical Bench (${exp.matchedEngineTitle || exp.title})`,
        'Observation Recorder & Statistical CSV Exporter'
      ];
    }
    return [
      `HiDPI Interactive Workbench (${exp.title})`,
      'Real-Time Parameter Sliders & Waveform / Chart Scope',
      'Local PC Observation Logger & HTML/PDF Report Printer'
    ];
  }

  function computeObservationStats(observations) {
    if (!Array.isArray(observations) || observations.length < 1) return [];
    const cols = Object.keys(observations[0]).filter((c) => !/^(recordedAt|parameter|note|status)$/i.test(c));
    const stats = [];
    for (const col of cols) {
      const nums = [];
      for (const r of observations) {
        const raw = r[col];
        if (typeof raw === 'number' && Number.isFinite(raw)) nums.push(raw);
        else if (typeof raw === 'string') {
          const m = raw.trim().match(/^[-+]?\d+(?:\.\d+)?$/);
          if (m) nums.push(Number(m[0]));
        }
      }
      if (nums.length >= 1) {
        const sum = nums.reduce((a, b) => a + b, 0);
        const fmt = (n) => Number.isInteger(n) ? String(n) : n.toFixed(3).replace(/\.?0+$/, '');
        stats.push({
          col,
          count: nums.length,
          min: fmt(Math.min(...nums)),
          max: fmt(Math.max(...nums)),
          mean: fmt(sum / nums.length)
        });
      }
      if (stats.length >= 4) break;
    }
    return stats;
  }

  function linkifyReferenceItem(item, escFn) {
    const s = String(item || '').trim();
    if (!s) return '';
    // Handle pre-built trusted reference anchor objects { label, url }
    if (typeof item === 'object' && item.url) {
      return `<a href="${escFn(item.url)}" target="_blank" rel="noopener" style="color:var(--primary); font-weight:600;">${escFn(item.label || item.url)}</a>`;
    }
    const mdLink = s.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
    if (mdLink) {
      return `<a href="${escFn(mdLink[2])}" target="_blank" rel="noopener" style="color:var(--primary); font-weight:600;">${escFn(mdLink[1])}</a>`;
    }
    const urlRe = /(https?:\/\/[^\s)<>]+)/g;
    if (!urlRe.test(s)) return escFn(s);
    return escFn(s).replace(/(https?:\/\/[^\s)<>]+)/g, (u) => `<a href="${u}" target="_blank" rel="noopener" style="color:var(--primary); word-break:break-all;">${u}</a>`);
  }

  function findLabDetails(refMeta) {
    const detailsMap = ZCOER.vlabLabDetails || {};
    if (refMeta.labId && detailsMap[refMeta.labId]) return detailsMap[refMeta.labId];
    return null;
  }

  function findExpDetails(refMeta) {
    if (!refMeta.url) return null;
    const norm = String(refMeta.url).trim().replace(/\/+$/, '').toLowerCase();
    return (ZCOER.vlabExpDetails && ZCOER.vlabExpDetails[norm]) || null;
  }

  const RELATED_DEPT_GROUPS = {
    comp: ['comp', 'it', 'aids', 'aiml'],
    it: ['comp', 'it', 'aids', 'aiml'],
    aids: ['aids', 'aiml', 'comp', 'it'],
    aiml: ['aiml', 'aids', 'comp', 'it'],
    cse: ['comp', 'it', 'aids', 'aiml'],
    ece: ['ece', 'entc', 'elec'],
    entc: ['entc', 'ece', 'elec'],
    elec: ['elec', 'ece', 'entc'],
    ee: ['elec', 'ece', 'entc'],
    mech: ['mech', 'robo', 'civil'],
    me: ['mech', 'robo', 'civil'],
    robo: ['robo', 'mech'],
    civil: ['civil', 'mech'],
    ce: ['civil', 'mech'],
    bio: ['bio'],
    biotech: ['bio'],
    phys: ['entc', 'ece', 'mech'],
    aero: ['mech', 'robo']
  };

  function findCatalogContext(refMeta) {
    if (!refMeta || (!refMeta.labId && !refMeta.lab && !refMeta.url)) return null;
    const normUrl = String(refMeta.url || '').trim().replace(/\/+$/, '').toLowerCase();
    const labNameLower = String(refMeta.lab || '').trim().toLowerCase();
    const u = typeof ZCOER.getUnifiedLabs === 'function' ? ZCOER.getUnifiedLabs() : null;
    const groupsList = (u && Array.isArray(u.groups)) ? u.groups : [];
    for (const grp of groupsList) {
      const hitById = refMeta.labId && grp.id === refMeta.labId;
      const hitByName = labNameLower && String(grp.name || '').trim().toLowerCase() === labNameLower;
      const exps = grp.labs || [];
      const hitUrlIdx = normUrl ? exps.findIndex((e) => String(e.officialUrl || '').trim().replace(/\/+$/, '').toLowerCase() === normUrl) : -1;
      if (hitById || hitByName || hitUrlIdx >= 0) {
        const normTitle = String(refMeta.title || '').trim().toLowerCase();
        let expIdx = hitUrlIdx;
        if (expIdx < 0 && normTitle) {
          expIdx = exps.findIndex((e) => String(e.name || '').trim().toLowerCase() === normTitle);
        }
        const disc = (u && u.discMeta && u.discMeta[grp.discId]) || { id: grp.discId, short: grp.discShort, name: grp.discName };
        const lab = {
          id: grp.id,
          name: grp.name,
          pic: grp.pic,
          labUrl: grp.labUrl,
          defaultSim: grp.defaultSim,
          experiments: exps.map((e) => ({ name: e.name, url: e.officialUrl, simId: e.simId }))
        };
        return { disc, lab, expIdx };
      }
    }
    return null;
  }

  function findLabIdByRef(refMeta) {
    if (refMeta && refMeta.labId) return refMeta.labId;
    const ctx = findCatalogContext(refMeta);
    return ctx && ctx.lab ? ctx.lab.id : '';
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
    const ctx = { title: displayTitle, lab, disc: discName };

    const officialTheoryHtml = mirroredTheory
      ? `<div style="margin:12px 0; padding:16px 18px; border:1px solid var(--primary); border-left:4px solid var(--primary); border-radius:var(--r-sm); background:var(--surface);">
          <div style="font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; color:var(--primary); margin-bottom:8px;">Official Experiment Theory (${safe(pic)})</div>
          ${formatProseToHtml(mirroredTheory, safe, ctx)}
        </div>`
      : '';
    const officialExpHtml = !mirroredTheory && expSummary
      ? `<div style="margin:12px 0; padding:14px 16px; border:1px solid var(--primary); border-left:4px solid var(--primary); border-radius:var(--r-sm); background:var(--surface);">
          <strong style="color:var(--ink);">Official Experiment Overview (${safe(pic)}):</strong>
          ${formatProseToHtml(expSummary, safe, ctx)}
        </div>`
      : '';
    const officialIntroHtml = labIntro
      ? `<div style="margin:12px 0; padding:12px 14px; border:1px solid var(--border); border-radius:var(--r-sm); background:var(--bg-subtle);">
          <strong style="color:var(--ink);">Lab Overview (${safe(pic)}):</strong>
          <p style="margin-top:6px; margin-bottom:0;">${safe(labIntro)}</p>
        </div>`
      : '';
    const officialObjHtml = labObj
      ? `<div style="margin:10px 0 12px; padding:12px 14px; border:1px solid var(--border); border-radius:var(--r-sm); background:var(--surface);">
          <strong style="color:var(--ink);">Module Learning Objective:</strong>
          <p style="margin-top:6px; margin-bottom:0;">${safe(labObj)}</p>
        </div>`
      : '';
    const refLinkHtml = refUrl
      ? `<p style="margin-top:10px;"><a href="${safe(refUrl)}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">Open Official ${safe(pic)} Experiment Portal ${ZCOER.icon('externalLink', 13)}</a></p>`
      : '';

    return `
      <div class="formula-box" style="margin-top:0;">
        <strong>Subject Module:</strong> ${safe(displayTitle)}<br/>
        <strong>Laboratory:</strong> ${safe(lab)} (${safe(pic)})${discName ? ` &middot; ${safe(discName)}` : ''}<br/>
        <strong>Interactive Simulation Engine:</strong> ${safe(baseExp.title)}
      </div>
      ${officialTheoryHtml}
      ${officialExpHtml}
      ${officialIntroHtml}
      ${officialObjHtml}
      ${refLinkHtml}
      <hr style="border:none; border-top:1px solid var(--border); margin:18px 0;" />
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
    const subSimulations = (expDetails && Array.isArray(expDetails.subSims) && expDetails.subSims.length) ? expDetails.subSims : [];
    const hasOfficialSim = !!(expDetails && (expDetails.simUrl || subSimulations.length));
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

    const rawAim = (expDetails && expDetails.summary)
      ? stripLeadingBreadcrumb(expDetails.summary, displayTitle, lab, discName)
      : ((labDetails && labDetails.objective)
        ? `${labDetails.objective} (Practical: "${displayTitle}" — ${lab || baseExp.labName}, ${pic}).`
        : `To study and verify "${displayTitle}" under ${lab || baseExp.labName} (${pic})${discName ? ` — ${discName}` : ''} using the interactive workbench.`);

    const objectives = [];
    if (labDetails && labDetails.objective) objectives.push(labDetails.objective);
    if (Array.isArray(baseExp.objectives)) objectives.push(...baseExp.objectives);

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
        subSimulations,
        hasOfficialSim,
        baseEngineExp: baseExp,
        theoryOpts,
        aim: rawAim,
        objectives: objectives.length ? objectives : undefined,
        theory: buildTailoredTheoryHtml(baseExp, theoryOpts, escFn),
        procedure: [
          `Review the theoretical background and parameters for "${displayTitle}" (${pic}).`,
          `Operate the Official Interactive Simulation or Web Bench across 3+ trials.`,
          'Record measured inputs & outputs in the Observation Log and export your Lab Report.'
        ],
        references: [
          ...(refMeta.url ? [{ label: `Official ${pic} Portal — ${displayTitle}`, url: refMeta.url }] : []),
          ...(hasOfficialSim ? [{ label: `Direct Interactive Simulation — ${displayTitle}`, url: officialSimUrl }] : []),
          `${pic} — ${lab || 'Virtual Labs Consortium Module'}.`,
          ...baseExp.references
        ]
      }
    };
  }

  async function loadMirroredExpDetails(refMeta, targetExp, escFn, onHydrated) {
    if (!targetExp || targetExp.isLocalRepo || (!refMeta.title && !refMeta.lab && !refMeta.url && !refMeta.labId)) return;
    const lid = findLabIdByRef(refMeta);
    if (!lid) return;
    try {
      const data = ZCOER.fetchSuiteDetails
        ? await ZCOER.fetchSuiteDetails(lid)
        : await fetch(`assets/data/experiments/${encodeURIComponent(lid)}.json`).then((r) => r.ok ? r.json() : null);
      if (!data) return;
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
      const prevSubCount = Array.isArray(targetExp.subSimulations) ? targetExp.subSimulations.length : 0;
      if (data.objective && targetExp.theoryOpts && !targetExp.theoryOpts.labObjective) {
        targetExp.theoryOpts.labObjective = data.objective;
      }
      if (data.intro && targetExp.theoryOpts && !targetExp.theoryOpts.labIntro) {
        targetExp.theoryOpts.labIntro = data.intro;
      }
      if (hit.aim && hit.aim.length >= 30) {
        const cleanAim = stripLeadingBreadcrumb(hit.aim, targetExp.title, refMeta.lab, refMeta.disc);
        targetExp.mirroredAim = cleanAim;
        targetExp.aim = cleanAim;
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
      if (Array.isArray(hit.subSimulations) && hit.subSimulations.length) {
        targetExp.subSimulations = hit.subSimulations;
        if (!targetExp.officialSimUrl) targetExp.officialSimUrl = hit.subSimulations[0].url;
        targetExp.hasOfficialSim = true;
      }
      targetExp.mirroredLoaded = true;
      const subChanged = (Array.isArray(targetExp.subSimulations) ? targetExp.subSimulations.length : 0) !== prevSubCount;
      const simUrlChanged = (prevSimUrl !== targetExp.officialSimUrl) || (!hadOfficial && !!targetExp.hasOfficialSim) || subChanged;
      if (typeof onHydrated === 'function') onHydrated(targetExp, { simUrlChanged });
    } catch (e) {}
  }

  const REPOS_WITH_OBJECTIVE = new Set(['exp-tensile-test-experiment-iiith', 'exp-word-analysis-iiith']);
  const REPOS_OVERVIEW_ONLY = new Set(['exp-linked-lists-iiith']);

  async function loadRepoDocs(repoExp, escFn, onHydrated) {
    if (!repoExp || !repoExp.isLocalRepo || repoExp.repoDocsLoaded) return;
    const base = `/repos/experiments/${encodeURIComponent(repoExp.id)}`;
    const readTxt = (name) => fetch(`${base}/${name}`).then((r) => (r.ok ? r.text() : '')).catch(() => '');

    const isOverviewOnly = REPOS_OVERVIEW_ONLY.has(repoExp.id);
    const hasObjective = REPOS_WITH_OBJECTIVE.has(repoExp.id);

    const [aimMd, objMd, theoryMd, overviewMd, procMd, refsMd] = await Promise.all([
      readTxt('aim.md'),
      hasObjective ? readTxt('objective.md') : Promise.resolve(''),
      isOverviewOnly ? Promise.resolve('') : readTxt('theory.md'),
      isOverviewOnly ? readTxt('overview.md') : Promise.resolve(''),
      isOverviewOnly ? Promise.resolve('') : readTxt('procedure.md'),
      isOverviewOnly ? Promise.resolve('') : readTxt('references.md')
    ]);

    let updated = false;
    if (aimMd) {
      const cleanAim = decodeHtmlEntities(aimMd.replace(/<[^>]+>/g, ' ').replace(/^#+\s*/gm, '')).replace(/\s+/g, ' ').trim();
      if (cleanAim.length >= 20) { repoExp.aim = cleanAim; updated = true; }
    }
    if (objMd) {
      const objs = parseRepoPlainSteps(objMd);
      if (objs.length) { repoExp.objectives = objs; updated = true; }
    }

    const rawTheory = theoryMd || overviewMd;
    // Guard against upstream IITB template mismatch where Geiger-Muller shipped Sabine Reverberation text
    if (repoExp.id === 'exp-geiger-muller-counter-iitb' && /sabine|reverberation/i.test(rawTheory)) {
      repoExp.objectives = [
        'Trace the GM count rate (counts per unit time) as a function of anode-to-cathode applied high voltage.',
        'Identify the Threshold Voltage, the stable Geiger Plateau region, and recommended operating voltage.',
        'Determine tube dead time τ and resolving characteristics using paired source measurements.'
      ];
      repoExp.apparatus = [
        'Geiger-Muller (G.M.) Counter Tube & High Voltage Supply (0–1000 V DC)',
        'Radioactive Beta/Gamma Check Source & Sample Holder Bench',
        'Digital Scaler / Event Counter & Timer Display'
      ];
      repoExp.theory = `
        <div class="formula-box" style="margin-top:0;">
          <strong>Coordinating Institute:</strong> IIT Bombay &middot; <strong>Source Repo:</strong> <code class="mono">${escFn(repoExp.id)}</code><br/>
          <strong>Plateau Slope (% per 100 V):</strong> Slope = ((R2 - R1) / R_avg) × (100 / (V2 - V1)) × 100%<br/>
          <strong>Dead Time Correction:</strong> n_true = n_obs / (1 - n_obs · τ) &nbsp;|&nbsp; τ ≈ (N1 + N2 - N12) / (2 · N1 · N2)
        </div>
        <h3>Working Principle of the Geiger-Muller Tube</h3>
        <p>A Geiger-Muller counter is a gas-filled radiation detector operating in the Geiger discharge region. When ionizing radiation enters the chamber filled with an inert gas (such as Argon plus a halogen quenching vapor), primary electron-ion pairs trigger a Townsend avalanche along the central anode wire, producing a large uniform voltage pulse independent of the initial particle energy.</p>
        <h3>Characteristic Curve &amp; Operating Voltage</h3>
        <ul>
          <li><strong>Threshold / Starting Potential:</strong> Minimum applied bias where counts begin registering above discriminator noise.</li>
          <li><strong>Geiger Plateau Region:</strong> Broad voltage span where count rate rises slowly (&lt; 5–10% per 100 V). Setting the operating voltage near the midpoint ensures measurement stability against supply fluctuations.</li>
          <li><strong>Continuous Discharge Region:</strong> Above the upper plateau knee, breakdown causes spurious multiple counts and can damage the tube.</li>
        </ul>
      `;
      repoExp.procedure = [
        'Select a radioactive source and set the source-to-tube distance on the GM bench.',
        'Gradually increase the applied high voltage in fixed steps (20 V–50 V) from threshold across the plateau region.',
        'Record Voltage (V) and Counts/min in the Observation Recorder at each step without crossing into continuous discharge.',
        'Plot/inspect the Count Rate vs Voltage plateau, determine optimal operating voltage near plateau midpoint, and calculate dead time τ.'
      ];
      repoExp.references = [
        'G. F. Knoll — Radiation Detection and Measurement, John Wiley & Sons.',
        { label: `GitHub Repository (${repoExp.id})`, url: repoExp.repoUrl },
        'Ministry of Education Virtual Labs Consortium (NMEICT).'
      ];
      updated = true;
    } else {
      if (rawTheory) {
        const bodyHtml = convertRepoMarkdownToHtml(rawTheory, repoExp.id, escFn);
        if (bodyHtml) {
          repoExp.theory = `
            <div class="formula-box" style="margin-top:0;">
              <strong>Coordinating Institute:</strong> ${escFn(repoExp.institute)} &middot; <strong>Source Repo:</strong> <code class="mono">${escFn(repoExp.id)}</code><br/>
              <strong>Local Simulator:</strong> ${escFn(repoExp.localSimPath)}
            </div>
            ${bodyHtml}
          `;
          updated = true;
        }
      }
      if (procMd) {
        const steps = parseRepoPlainSteps(procMd);
        if (steps.length) {
          repoExp.procedure = [...steps, 'Log measured readings in the Observation Recorder and export your Lab Report.'];
          updated = true;
        }
      }
      if (refsMd) {
        const refs = parseRepoReferences(refsMd);
        if (refs.length) {
          repoExp.references = [
            ...refs,
            { label: `GitHub Repository (${repoExp.id})`, url: repoExp.repoUrl },
            'Ministry of Education Virtual Labs Consortium (NMEICT).'
          ];
          updated = true;
        }
      }
    }
    repoExp.repoDocsLoaded = true;
    if (updated && typeof onHydrated === 'function') onHydrated(repoExp);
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
        <div class="formula-box" style="margin-top:0;">
          <strong>MoE Virtual Labs Consortium Experiment (${u.institute})</strong><br/>
          <strong>Local Entry:</strong> ${u.localSimPath}<br/>
          <strong>Upstream Repo:</strong> ${u.repoUrl}
        </div>
        <p>Loading detailed theory &amp; formulas from <code class="mono">${u.repo}/theory.md</code>...</p>
      `,
      procedure: [
        'Run the experiment apparatus inside the Interactive Simulation tab.',
        'Use the Observation Recorder below the simulation to log measured inputs and results.',
        'Review statistical summaries in Procedure & Observation Log and export your Lab Report.'
      ],
      references: [
        { label: `Upstream GitHub Repository (${u.repo})`, url: u.repoUrl },
        'Ministry of Education Virtual Labs Consortium (NMEICT).'
      ],
      contributors: [
        { name: u.institute, role: 'Simulation Author', institute: u.institute },
        { name: 'ZCOER Virtual Labs', role: 'Local Workbench Integration', institute: 'ZCOER Pune' }
      ]
    };
  }

  document.addEventListener('DOMContentLoaded', function () {
    const pageUnitAttr = (document.body && document.body.getAttribute('data-unit')) || 'auto';
    const isFullscreen = pageUnitAttr === 'fullscreen';
    if (!isFullscreen) {
      ZCOER.shell.init('lab');
    } else if (ZCOER.theme) {
      ZCOER.theme.init();
      const fsThemeBtn = document.getElementById('themeToggleBtn');
      if (fsThemeBtn) fsThemeBtn.addEventListener('click', () => ZCOER.theme.toggle());
    }
    const esc = ZCOER.escapeHtml;

    const params = new URLSearchParams(global.location.search);
    const nativeExps = Object.values(ZCOER.experiments);
    const repoMap = {};
    (ZCOER.upstreamExperiments || []).forEach((u) => { repoMap[u.repo] = buildRepoExp(u); });

    const unknownReqId = (() => {
      const r = params.get('repo'), e = params.get('exp');
      if (r && !repoMap[r]) return r;
      if (e && !ZCOER.experiments[e]) return e;
      return '';
    })();

    function resolveInitial() {
      const r = params.get('repo'), e = params.get('exp');
      if (r && repoMap[r]) return { key: `repo:${r}`, exp: repoMap[r] };
      if (e && ZCOER.experiments[e]) return { key: `exp:${e}`, exp: ZCOER.experiments[e] };
      return { key: `exp:${nativeExps[0].id}`, exp: nativeExps[0] };
    }

    const safeUrl = ZCOER.safeUrl || ((u) => (/^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : ''));
    const refMeta = {
      title: params.get('refTitle') || '',
      lab: params.get('refLab') || '',
      labId: params.get('refLabId') || '',
      pic: params.get('refPic') || '',
      disc: params.get('refDisc') || '',
      url: safeUrl(params.get('refUrl') || '')
    };

    const rawResolved = resolveInitial();
    const initResolved = rawResolved.exp.isLocalRepo
      ? { key: rawResolved.key, exp: rawResolved.exp, preset: {} }
      : { key: rawResolved.key, ...resolveTailoredExp(rawResolved.exp, refMeta, esc) };
    let current = initResolved;
    let activeSection = isFullscreen
      ? 'simulation'
      : ((UNIT_PAGE_MAP[pageUnitAttr] && pageUnitAttr !== 'auto') ? pageUnitAttr : (params.get('unit') || params.get('tab') || 'aim'));
    if (!isFullscreen && !SECTIONS.some((s) => s.id === activeSection)) activeSection = 'aim';
    const simParam = params.get('sim');
    let simMode = (simParam === 'local' || simParam === 'official')
      ? simParam
      : ((current.exp.hasOfficialSim && navigator.onLine !== false) ? 'official' : 'local');
    let userSelectedSimMode = !!simParam;
    const rawSubParam = params.get('sub');
    let activeSubIdx = rawSubParam !== null && rawSubParam !== '' ? Number(rawSubParam) : -1;
    let iframeFitMode = true;
    let simCleanup = null;

    const expSwitcher = document.getElementById('wsExpSelect');
    const navList = document.getElementById('wsNavList');
    const sidebarStatsEl = document.getElementById('wsSidebarStats');
    const mainEl = document.getElementById('wsMain');
    const titleEl = document.getElementById('wsExpTitle');
    const metaEl = document.getElementById('wsExpMeta');
    const bookmarkBtn = document.getElementById('wsBookmarkBtn');
    const completeBtn = document.getElementById('wsCompleteBtn');
    const toastEl = document.getElementById('wsToast');
    const fsDynCtrls = document.getElementById('fsDynamicCtrls');
    const fsBackBtn = document.getElementById('fsBackBtn');
    const fsReportLink = document.getElementById('fsReportLink');

    function buildUnitHref(unitId, extraParams) {
      const targetFile = pageUnitAttr === 'auto' ? 'lab.html' : (UNIT_PAGE_MAP[unitId] || 'lab.html');
      const q = new URLSearchParams(global.location.search);
      q.delete('tab');
      q.set('unit', unitId);
      if (extraParams && typeof extraParams === 'object') {
        Object.entries(extraParams).forEach(([k, v]) => {
          if (v === null || v === undefined || v === '') q.delete(k);
          else q.set(k, String(v));
        });
      }
      const qs = q.toString();
      return qs ? `${targetFile}?${qs}` : targetFile;
    }

    function buildFullscreenHref(extraParams) {
      const q = new URLSearchParams(global.location.search);
      q.delete('tab');
      q.set('sim', simMode);
      if (activeSubIdx >= 0) q.set('sub', String(activeSubIdx));
      else q.delete('sub');
      if (extraParams && typeof extraParams === 'object') {
        Object.entries(extraParams).forEach(([k, v]) => {
          if (v === null || v === undefined || v === '') q.delete(k);
          else q.set(k, String(v));
        });
      }
      const qs = q.toString();
      return qs ? `sim-fullscreen.html?${qs}` : 'sim-fullscreen.html';
    }

    function setTab(nextTab, skipPush) {
      if (!UNIT_PAGE_MAP[nextTab]) return;
      activeSection = nextTab;
      if (!skipPush) {
        try {
          global.history.pushState({ unit: nextTab }, '', buildUnitHref(nextTab));
        } catch {}
      }
      renderSidebar();
      renderSection();
      global.scrollTo({ top: 0, behavior: 'smooth' });
    }

    global.addEventListener('popstate', () => {
      const sp = new URLSearchParams(global.location.search);
      const u = sp.get('unit') || sp.get('tab');
      if (u && UNIT_PAGE_MAP[u] && u !== activeSection) {
        setTab(u, true);
      }
    });

    if (mainEl) {
      mainEl.addEventListener('click', (e) => {
        const link = e.target && e.target.closest ? e.target.closest('[data-unit-tab]') : null;
        if (link && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
          e.preventDefault();
          setTab(link.getAttribute('data-unit-tab'));
        }
      });
    }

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
      if (!toastEl) return;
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

    function renderObsTable(observations, allowDelete) {
      if (!observations.length) {
        return '<div class="card" style="padding:18px; text-align:center; color:var(--muted); font-size:13px;">No observations recorded yet. Log readings inside Simulation or add a manual trial below.</div>';
      }
      const cols = Object.keys(observations[0]);
      return `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>#</th>${cols.map((c) => `<th>${esc(formatCol(c))}</th>`).join('')}${allowDelete ? '<th style="width:52px; text-align:center;">Action</th>' : ''}</tr>
            </thead>
            <tbody>
              ${observations.map((r, i) => `
                <tr>
                  <td>${i + 1}</td>
                  ${cols.map((c) => `<td class="mono">${esc(r[c])}</td>`).join('')}
                  ${allowDelete ? `<td style="text-align:center;"><button type="button" class="btn btn-ghost btn-sm obs-del-btn" data-obs-del="${i}" aria-label="Delete row ${i + 1}" title="Delete row ${i + 1}" style="padding:4px 8px;">${ZCOER.icon('trash', 13)}</button></td>` : ''}
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    function renderGuideDrawerHtml(exp) {
      const steps = Array.isArray(exp.procedure) ? exp.procedure : [];
      if (!steps.length) return '';
      return `
        <details class="ws-guide-drawer">
          <summary>
            <span>${ZCOER.icon('listChecks', 14)} Quick Procedure Checklist (${steps.length} steps)</span>
            <span style="font-size:12px; color:var(--primary); font-weight:600;">Expand Guide</span>
          </summary>
          <ol>${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
        </details>
      `;
    }

    function renderStageStepperHtml() {
      return '';
    }

    function renderUnitPagerHtml(unitId) {
      const idx = SECTIONS.findIndex((s) => s.id === unitId);
      const prev = idx > 0 ? SECTIONS[idx - 1] : null;
      const next = idx >= 0 && idx < SECTIONS.length - 1 ? SECTIONS[idx + 1] : null;
      return `
        <nav class="ws-unit-pager" aria-label="Unit page navigation">
          <div>
            ${prev ? `<a href="${esc(buildUnitHref(prev.id))}" data-unit-tab="${prev.id}" class="btn btn-secondary btn-sm">${ZCOER.icon('chevronLeft', 14)} Prev: ${esc(prev.label)}</a>` : '<span></span>'}
          </div>
          <span class="ws-unit-pager-meta">Step ${idx + 1} of ${SECTIONS.length} &middot; ${esc(SECTIONS[idx] ? SECTIONS[idx].short : '')}</span>
          <div>
            ${next ? `<a href="${esc(buildUnitHref(next.id))}" data-unit-tab="${next.id}" class="btn btn-primary btn-sm">Next: ${esc(next.label)} ${ZCOER.icon('chevronRight', 14)}</a>` : '<span></span>'}
          </div>
        </nav>
      `;
    }

    function wireFrameLoader(wrapEl, frameEl, canFallbackOffline) {
      if (!wrapEl || !frameEl) return null;
      const overlay = document.createElement('div');
      overlay.className = 'sim-frame-overlay';
      overlay.innerHTML = `
        <div class="badge badge-primary">Initializing Simulation Frame...</div>
        <div style="font-size:13px; color:var(--muted); max-width:440px;">Loading interactive workbench assets into this page.</div>
        ${canFallbackOffline ? '<button type="button" class="btn btn-secondary btn-sm" data-overlay-offline>Use Instant Offline PC Bench Instead</button>' : ''}
      `;
      wrapEl.appendChild(overlay);
      const fallbackBtn = overlay.querySelector('[data-overlay-offline]');
      if (fallbackBtn) {
        fallbackBtn.addEventListener('click', () => {
          simMode = 'local';
          userSelectedSimMode = true;
          global.history.replaceState({}, '', buildUnitHref(activeSection, { sim: 'local' }));
          renderSidebar();
          renderSection();
        });
      }
      const hideOverlay = () => overlay.classList.add('is-hidden');
      frameEl.addEventListener('load', hideOverlay, { once: true });
      const slowTimer = setTimeout(() => {
        if (!overlay.classList.contains('is-hidden') && canFallbackOffline) {
          const msgEl = overlay.querySelector('div:nth-child(2)');
          if (msgEl) msgEl.textContent = 'Remote portal is taking longer than expected. Switch to the built-in Offline PC Bench or keep waiting.';
        }
      }, 6500);
      return () => {
        clearTimeout(slowTimer);
        frameEl.removeEventListener('load', hideOverlay);
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      };
    }

    function renderInlineRecorderHtml(observations, expId, noteText) {
      const latest = observations.length ? observations[observations.length - 1] : null;
      const latestPreview = latest
        ? Object.entries(latest).filter(([k]) => k !== 'recordedAt').slice(0, 3).map(([k, v]) => `${formatCol(k)}: ${v}`).join(' · ')
        : '';
      return `
        <div class="card" style="padding:14px; margin-top:14px; background:var(--bg);">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; flex-wrap:wrap;">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <strong style="font-size:13.5px;">Observation Recorder</strong>
              <span class="badge badge-primary">Trial #${observations.length + 1}</span>
              ${observations.length ? `<span class="badge badge-success">${observations.length} Logged</span>` : ''}
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
              ${noteText ? `<span style="font-size:12px; color:var(--muted);">${esc(noteText)}</span>` : ''}
              <button id="viewObsInline" type="button" class="btn btn-ghost btn-sm">Open Table (${observations.length})</button>
            </div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <input id="inlineObsParam" class="input" style="flex:1; min-width:160px;" type="text" placeholder="Input / Trial Parameter (e.g. V = 5V, S1=1 S0=0)" aria-label="Input or Trial Parameter" />
            <input id="inlineObsVal" class="input" style="flex:1; min-width:160px;" type="text" placeholder="Observed Output (e.g. I = 12.4 mA, Y = D2)" aria-label="Observed Output" />
            <button id="inlineObsAdd" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Log Row</button>
          </div>
          ${latestPreview ? `<div style="font-size:12px; color:var(--muted); margin-top:8px;">Last saved: <code class="mono">${esc(latestPreview)}</code></div>` : ''}
        </div>
      `;
    }

    function attachIframeStage(wrapEl, stageEl, frameEl, scaleBtn, isSameOrigin) {
      if (!wrapEl || !stageEl || !frameEl) return null;
      const DESK_W = 1380;
      const DESK_H = 880;

      const updateScaleBtn = () => {
        if (!scaleBtn) return;
        scaleBtn.className = iframeFitMode ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm';
        scaleBtn.textContent = iframeFitMode ? 'Fit Screen: ON' : 'Native 1:1';
      };

      const applyFit = () => {
        const wrapW = Math.max(300, wrapEl.clientWidth);
        if (isSameOrigin) {
          let natW = 0;
          let natH = 0;
          try {
            const doc = frameEl.contentDocument;
            if (doc && doc.documentElement) {
              natW = Math.max(doc.documentElement.scrollWidth || 0, doc.body ? doc.body.scrollWidth : 0);
              natH = Math.max(doc.documentElement.scrollHeight || 0, doc.body ? doc.body.scrollHeight : 0);
            }
          } catch (e) {}

          if (natW > wrapW + 4 && iframeFitMode) {
            const scale = Math.max(0.24, Math.min(1, wrapW / natW));
            const h = Math.max(680, natH + 16);
            frameEl.style.width = `${natW}px`;
            frameEl.style.height = `${h}px`;
            frameEl.style.transform = `scale(${scale})`;
            frameEl.style.transformOrigin = 'top left';
            stageEl.style.height = `${Math.ceil(h * scale)}px`;
            wrapEl.style.overflowX = 'hidden';
          } else if (natW > wrapW + 4 && !iframeFitMode) {
            const h = Math.max(680, natH + 16);
            frameEl.style.width = `${natW}px`;
            frameEl.style.height = `${h}px`;
            frameEl.style.transform = 'none';
            stageEl.style.height = `${h}px`;
            wrapEl.style.overflowX = 'auto';
          } else {
            const h = Math.max(680, Math.min(1380, natH ? natH + 16 : 680));
            frameEl.style.width = '100%';
            frameEl.style.height = `${h}px`;
            frameEl.style.transform = 'none';
            stageEl.style.height = `${h}px`;
            wrapEl.style.overflowX = 'hidden';
          }
          return;
        }

        if (iframeFitMode && wrapW < DESK_W) {
          const scale = Math.max(0.24, wrapW / DESK_W);
          frameEl.style.width = `${DESK_W}px`;
          frameEl.style.height = `${DESK_H}px`;
          frameEl.style.transform = `scale(${scale})`;
          frameEl.style.transformOrigin = 'top left';
          stageEl.style.height = `${Math.ceil(DESK_H * scale)}px`;
          wrapEl.style.overflowX = 'hidden';
        } else if (iframeFitMode) {
          frameEl.style.width = '100%';
          frameEl.style.height = `${DESK_H}px`;
          frameEl.style.transform = 'none';
          stageEl.style.height = `${DESK_H}px`;
          wrapEl.style.overflowX = 'hidden';
        } else {
          frameEl.style.width = '100%';
          frameEl.style.height = '760px';
          frameEl.style.transform = 'none';
          stageEl.style.height = '760px';
          wrapEl.style.overflowX = 'auto';
        }
      };

      updateScaleBtn();
      applyFit();
      const onLoad = () => { applyFit(); setTimeout(applyFit, 350); };
      frameEl.addEventListener('load', onLoad);
      global.addEventListener('resize', applyFit);
      let ro = null;
      if (typeof global.ResizeObserver === 'function') {
        ro = new global.ResizeObserver(applyFit);
        ro.observe(wrapEl);
      }
      if (scaleBtn) {
        scaleBtn.addEventListener('click', () => {
          iframeFitMode = !iframeFitMode;
          updateScaleBtn();
          applyFit();
        });
      }
      return () => {
        frameEl.removeEventListener('load', onLoad);
        global.removeEventListener('resize', applyFit);
        if (ro) ro.disconnect();
      };
    }

    function bindInlineRecorder(exp) {
      const viewBtn = mainEl.querySelector('#viewObsInline');
      if (viewBtn) viewBtn.addEventListener('click', () => setTab('procedure'));
      const pEl = mainEl.querySelector('#inlineObsParam');
      const vEl = mainEl.querySelector('#inlineObsVal');
      const addBtn = mainEl.querySelector('#inlineObsAdd');
      const submitRow = () => {
        const p = pEl ? pEl.value.trim() : '', v = vEl ? vEl.value.trim() : '';
        if (!p && !v) return;
        const row = { Parameter: p || '-', ObservedValue: v || '-' };
        const updated = ZCOER.storage.addObservation(exp.id, row);
        if (ZCOER.cloud) ZCOER.cloud.syncObservation(exp.id, row, ZCOER.storage.getState().profile);
        if (ZCOER.lectures) ZCOER.lectures.autoCheckInFromWorkbench(exp.id);
        showToast(`Trial #${updated.length} logged`);
        renderSidebar();
        if (viewBtn) viewBtn.textContent = `View Observations (${updated.length})`;
        if (pEl) pEl.value = '';
        if (vEl) vEl.value = '';
        if (activeSection !== 'simulation') renderSection();
      };
      if (addBtn) addBtn.addEventListener('click', submitRow);
      [pEl, vEl].forEach((inp) => {
        if (inp) inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submitRow(); } });
      });
    }

    let catSwitchMap = {};

    function populateSwitcher() {
      if (!expSwitcher) return;
      catSwitchMap = {};
      const catCtx = findCatalogContext(refMeta);
      const activeDept = current.exp.isLocalRepo
        ? current.exp.deptId
        : ((catCtx && catCtx.disc && catCtx.disc.id) || current.exp.deptId);
      const allowedDepts = new Set(RELATED_DEPT_GROUPS[activeDept] || [activeDept].filter(Boolean));
      if (current.exp && current.exp.deptId) allowedDepts.add(current.exp.deptId);

      const relatedNative = nativeExps.filter((e) =>
        allowedDepts.has(e.deptId)
        || (!refMeta.title && `exp:${e.id}` === current.key)
        || (current.exp.baseEngineExp && e.id === current.exp.baseEngineExp.id)
      );
      const relatedRepos = Object.values(repoMap).filter((r) =>
        allowedDepts.has(r.deptId)
        || (current.exp.isLocalRepo && `repo:${r.id}` === current.key)
      );

      const groups = [];
      if (catCtx && catCtx.lab && Array.isArray(catCtx.lab.experiments) && catCtx.lab.experiments.length) {
        const catOpts = catCtx.lab.experiments.map((ex, idx) => {
          const optVal = `cat:${catCtx.lab.id}:${idx}`;
          catSwitchMap[optVal] = {
            simId: ex.simId || catCtx.lab.defaultSim || 'sorting-algo',
            title: ex.name,
            lab: catCtx.lab.name,
            labId: catCtx.lab.id,
            pic: catCtx.lab.pic || catCtx.disc.short || 'Virtual Labs',
            disc: catCtx.disc.name,
            url: ex.url || catCtx.lab.labUrl || ''
          };
          const isSel = catCtx.expIdx >= 0 ? idx === catCtx.expIdx : (idx === 0 && !refMeta.title);
          return `<option value="${esc(optVal)}" ${isSel ? 'selected' : ''}>${esc(ex.name)}</option>`;
        }).join('');
        groups.push(`<optgroup label="${esc(catCtx.lab.name)} (${catCtx.lab.experiments.length})">${catOpts}</optgroup>`);

        if (catCtx.lab.experiments.length <= 2) {
          const sameDiscExps = [];
          (catCtx.disc.labs || []).forEach((otherLab) => {
            if (otherLab.id === catCtx.lab.id) return;
            (otherLab.experiments || []).slice(0, 4).forEach((ex, idx) => {
              if (sameDiscExps.length < 24) sameDiscExps.push({ lab: otherLab, ex, idx });
            });
          });
          if (sameDiscExps.length) {
            const discOpts = sameDiscExps.map(({ lab: ol, ex, idx }) => {
              const optVal = `cat:${ol.id}:${idx}`;
              catSwitchMap[optVal] = {
                simId: ex.simId || ol.defaultSim || 'sorting-algo',
                title: ex.name,
                lab: ol.name,
                labId: ol.id,
                pic: ol.pic || catCtx.disc.short || 'Virtual Labs',
                disc: catCtx.disc.name,
                url: ex.url || ol.labUrl || ''
              };
              return `<option value="${esc(optVal)}">${esc(ex.name)} (${esc(ol.name)})</option>`;
            }).join('');
            groups.push(`<optgroup label="Related ${esc(catCtx.disc.short || catCtx.disc.name)} Labs (${sameDiscExps.length})">${discOpts}</optgroup>`);
          }
        }
      }

      if (relatedNative.length) {
        const nOpts = relatedNative.map((e) => {
          const sel = !catCtx && current.key === `exp:${e.id}`;
          return `<option value="exp:${esc(e.id)}" ${sel ? 'selected' : ''}>${esc(e.title)}</option>`;
        }).join('');
        groups.push(`<optgroup label="Related ZCOER Benches (${relatedNative.length})">${nOpts}</optgroup>`);
      }

      if (relatedRepos.length) {
        const rOpts = relatedRepos.map((r) => {
          const sel = !catCtx && current.key === `repo:${r.id}`;
          return `<option value="repo:${esc(r.id)}" ${sel ? 'selected' : ''}>[${esc(r.institute)}] ${esc(r.title)}</option>`;
        }).join('');
        groups.push(`<optgroup label="Related Institute Simulators (${relatedRepos.length})">${rOpts}</optgroup>`);
      }

      expSwitcher.innerHTML = groups.join('');
    }

    function updateCompleteBtn() {
      if (!completeBtn) return;
      const done = ZCOER.storage.isCompleted(current.exp.id);
      completeBtn.className = done ? 'btn btn-success btn-sm' : 'btn btn-secondary btn-sm';
      completeBtn.innerHTML = done ? `${ZCOER.icon('checkCircle', 15)} Completed` : `${ZCOER.icon('check', 15)} Mark Completed`;
    }

    function renderSidebar() {
      if (!navList) return;
      const exp = current.exp;
      const obs = ZCOER.storage.getObservations(exp.id);
      const obsLen = obs.length;
      const checks = ZCOER.storage.getStepChecks(exp.id);
      const procSteps = (exp.procedure || []).length;
      const doneSteps = Object.keys(checks).filter((k) => k.startsWith('step:') && checks[k]).length;
      const isDone = ZCOER.storage.isCompleted(exp.id);
      const activeIdx = SECTIONS.findIndex((s) => s.id === activeSection);

      navList.setAttribute('role', 'navigation');
      navList.innerHTML = SECTIONS.map((s, idx) => {
        let badge = '';
        if (s.id === 'procedure' && obsLen) badge = `<span class="badge badge-primary" style="padding:1px 6px; font-size:10.5px;">${obsLen}</span>`;
        else if (s.id === 'procedure' && doneSteps > 0) badge = `<span class="badge badge-success" style="padding:1px 6px; font-size:10.5px;">${doneSteps}/${procSteps}</span>`;
        else if (s.id === 'report' && isDone) badge = `<span class="badge badge-success" style="padding:1px 6px; font-size:10.5px;">Done</span>`;
        const isAct = activeSection === s.id;
        const isPast = idx < activeIdx;
        return `
          <a href="${esc(buildUnitHref(s.id))}" ${isAct ? 'aria-current="page"' : ''} class="ws-flow-step ${isAct ? 'active' : (isPast ? 'is-past' : '')}" data-sec="${s.id}">
            <span class="ws-flow-num">${esc(s.num)}</span>
            <span>${esc(s.short)}</span>
            ${badge}
          </a>
        `;
      }).join('');
      navList.querySelectorAll('[data-sec]').forEach((el) => {
        el.addEventListener('click', (e) => {
          e.preventDefault();
          setTab(el.getAttribute('data-sec'));
        });
      });

      const headerStatsEl = document.getElementById('wsHeaderStats');
      if (headerStatsEl) {
        headerStatsEl.innerHTML = `
          <span>Logged: <strong class="mono">${obsLen}</strong></span>
          <button id="wsTopCsvBtn" type="button" class="btn btn-ghost btn-sm" style="height:28px; padding:0 8px;" ${obsLen ? '' : 'disabled'}>${ZCOER.icon('download', 13)} CSV</button>
        `;
        const csvBtn = headerStatsEl.querySelector('#wsTopCsvBtn');
        if (csvBtn) {
          csvBtn.addEventListener('click', () => {
            ZCOER.report.downloadCsvObservations(exp.id, ZCOER.storage.getObservations(exp.id));
            showToast('Observations exported to CSV');
          });
        }
      }
      renderWbGuide(exp);
    }

    const wbLayout = document.getElementById('wbLayout');
    const wbGuideDrawer = document.getElementById('wbGuideDrawer');
    const wbGuideToggleBtn = document.getElementById('wbGuideToggleBtn');
    const wbGuideCloseBtn = document.getElementById('wbGuideCloseBtn');
    const wbGuideBody = document.getElementById('wbGuideBody');
    let activeWbGuideTab = 'steps';

    function renderWbGuide(exp) {
      if (!wbGuideBody || !exp) return;
      const checks = ZCOER.storage.getStepChecks(exp.id) || {};
      if (activeWbGuideTab === 'steps') {
        const steps = Array.isArray(exp.procedure) ? exp.procedure : [];
        const objs = deriveObjectives(exp);
        wbGuideBody.innerHTML = `
          <h4 style="font-size:12px; font-weight:700; text-transform:uppercase; color:var(--primary); margin-bottom:8px;">Step-by-Step Instructions</h4>
          <p style="font-size:12.5px; color:var(--muted); margin-bottom:10px;">Follow these steps inside the simulation stage to wire/adjust inputs, record readings, and verify results.</p>
          <div style="display:flex; flex-direction:column; gap:7px; margin-bottom:14px;">
            ${steps.map((st, idx) => {
              const k = `step:${idx}`;
              const done = Boolean(checks[k]);
              return `<label class="ws-check-item ${done ? 'is-done' : ''}" style="padding:7px 10px; font-size:12.5px;">
                <input type="checkbox" data-wbg-chk="${k}" ${done ? 'checked' : ''} />
                <span><strong>${idx + 1}.</strong> ${esc(st)}</span>
              </label>`;
            }).join('')}
          </div>
          <h4 style="font-size:12px; font-weight:700; text-transform:uppercase; color:var(--muted); margin-bottom:6px;">Apparatus Checklist</h4>
          <ul style="padding-left:18px; font-size:12.5px; margin:0 0 10px;">
            ${deriveApparatus(exp).map((a) => `<li style="margin-bottom:4px;">${esc(a)}</li>`).join('')}
          </ul>
          ${objs.length ? `<h4 style="font-size:12px; font-weight:700; text-transform:uppercase; color:var(--muted); margin-bottom:6px;">Key Objectives</h4><ul style="padding-left:18px; font-size:12.5px; margin:0;">${objs.map((o) => `<li style="margin-bottom:4px;">${esc(o)}</li>`).join('')}</ul>` : ''}
        `;
        wbGuideBody.querySelectorAll('[data-wbg-chk]').forEach((cb) => {
          cb.addEventListener('change', () => {
            ZCOER.storage.toggleStepCheck(exp.id, cb.getAttribute('data-wbg-chk'));
            cb.closest('.ws-check-item').classList.toggle('is-done', cb.checked);
            renderSidebar();
          });
        });
      } else if (activeWbGuideTab === 'aim') {
        wbGuideBody.innerHTML = `
          <h4 style="font-size:12px; font-weight:700; text-transform:uppercase; color:var(--primary); margin-bottom:8px;">Experiment Aim</h4>
          <p style="font-size:13px; color:var(--ink); line-height:1.65;">${esc(exp.aim)}</p>
        `;
      } else {
        wbGuideBody.innerHTML = `
          <h4 style="font-size:12px; font-weight:700; text-transform:uppercase; color:var(--primary); margin-bottom:8px;">Governing Equations &amp; Theory</h4>
          <div class="ws-prose" style="font-size:12.5px;">${exp.theory || ''}</div>
        `;
      }
    }

    function setWbGuideOpen(open) {
      if (!wbLayout || !wbGuideDrawer || !wbGuideToggleBtn) return;
      wbGuideDrawer.hidden = !open;
      wbLayout.classList.toggle('guide-open', open);
      wbGuideToggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      wbGuideToggleBtn.className = open ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm';
      if (open && current && current.exp) renderWbGuide(current.exp);
      setTimeout(() => global.dispatchEvent(new Event('resize')), 60);
    }

    if (wbGuideToggleBtn) wbGuideToggleBtn.addEventListener('click', () => setWbGuideOpen(wbGuideDrawer ? wbGuideDrawer.hidden : false));
    if (wbGuideCloseBtn) wbGuideCloseBtn.addEventListener('click', () => setWbGuideOpen(false));
    document.querySelectorAll('[data-wbgtab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeWbGuideTab = btn.getAttribute('data-wbgtab') || 'steps';
        document.querySelectorAll('[data-wbgtab]').forEach((b) => {
          const on = b === btn;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        if (current && current.exp) renderWbGuide(current.exp);
      });
    });

    function buildVivaFaqHtml(expObj, escFn) {
      const steps = Array.isArray(expObj.procedure) ? expObj.procedure : [];
      const objs = deriveObjectives(expObj);
      const qas = [
        {
          q: `What is the primary engineering objective of "${expObj.title}"?`,
          a: expObj.aim || (objs[0] || `Verify physical behavior and theoretical relationships in ${expObj.title}.`)
        },
        {
          q: 'How should observations be structured to minimize experimental error across multiple trials?',
          a: `Vary one independent input at a time across steady increments, wait for transient stability before recording readings in the Observation Log, and compare Mean/Min/Max trends against governing theoretical equations.`
        },
        {
          q: 'Which apparatus & theoretical principle governs this virtual laboratory setup?',
          a: `Module ${expObj.labName} (${expObj.department}) models this experiment interactively${steps.length ? ` in ${steps.length} guided calibration steps` : ''}, checking measured behavior directly against mathematical laws.`
        }
      ];
      return `
        <h3 style="margin-top:22px; display:flex; align-items:center; gap:8px;">${ZCOER.icon('helpCircle', 16)} Post-Lab Viva &amp; Conceptual Readiness</h3>
        <div class="viva-list">
          ${qas.map((item, idx) => `
            <details class="viva-item" ${idx === 0 ? 'open' : ''}>
              <summary><span>Q${idx + 1}. ${escFn(item.q)}</span>${ZCOER.icon('chevronDown', 15)}</summary>
              <p>${escFn(item.a)}</p>
            </details>
          `).join('')}
        </div>
      `;
    }

    function renderSection() {
      if (simCleanup) { try { simCleanup(); } catch (e) {} simCleanup = null; }
      const exp = current.exp;
      const secMeta = SECTIONS.find((s) => s.id === activeSection);
      document.title = `${isFullscreen ? 'Fullscreen Simulation' : (secMeta ? secMeta.label : 'Workbench')} · ${exp.title} — ZCOER Virtual Labs`;
      if (titleEl) titleEl.textContent = exp.title;
      if (metaEl) metaEl.textContent = `${exp.department} · ${exp.labName} · ${exp.duration}`;
      if (isFullscreen) {
        if (fsBackBtn) fsBackBtn.href = buildUnitHref('simulation', { sim: simMode, sub: activeSubIdx >= 0 ? String(activeSubIdx) : '' });
        if (fsReportLink) fsReportLink.href = buildUnitHref('report');
        renderFullscreenGuide(exp);
      }
      const wsCrumb = document.getElementById('wsBreadcrumb');
      if (wsCrumb) {
        const deptLink = exp.deptId ? `labs.html?dept=${encodeURIComponent(exp.deptId)}` : 'labs.html';
        wsCrumb.innerHTML = `<a href="index.html">Home</a><span class="breadcrumb-sep">/</span><a href="labs.html">Directory</a><span class="breadcrumb-sep">/</span><a href="${esc(deptLink)}">${esc(exp.department)}</a><span class="breadcrumb-sep">/</span><span class="breadcrumb-current">${esc(exp.title)}</span>`;
      }
      updateBookmarkBtn();
      updateCompleteBtn();

      const observations = ZCOER.storage.getObservations(exp.id);
      const stepChecks = ZCOER.storage.getStepChecks(exp.id);

      if (activeSection === 'aim') {
        const objectives = deriveObjectives(exp);
        const apparatus = deriveApparatus(exp);
        const modeLabel = exp.isLocalRepo
          ? `Institute Simulator (${exp.institute})`
          : (exp.hasOfficialSim ? 'Official Sim + Web Bench' : 'Interactive Web Bench');

        mainEl.innerHTML = `<div class="ws-prose">
          ${renderStageStepperHtml('aim')}
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:8px;">
            <span class="badge badge-primary">Step 01 &middot; Aim &amp; Objectives</span>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button id="jTheoryA" type="button" class="btn btn-primary btn-sm">Next: Theory &amp; Equations ${ZCOER.icon('chevronRight', 13)}</button>
              <button id="jSimA" type="button" class="btn btn-secondary btn-sm">Skip to Simulation</button>
            </div>
          </div>
          <h2>Lab Aim</h2>
          <div class="card" style="padding:16px; border-left:4px solid var(--primary); margin:10px 0 16px;">
            <p style="font-size:15px; color:var(--ink); margin:0; line-height:1.65;">${esc(exp.aim)}</p>
          </div>

          <div class="ws-meta-grid">
            <div class="ws-meta-card"><div class="ws-meta-label">Department</div><div style="font-size:13.5px; font-weight:700; margin-top:4px;">${esc(exp.department)}</div></div>
            <div class="ws-meta-card"><div class="ws-meta-label">Delivery Mode</div><div style="font-size:13.5px; font-weight:700; margin-top:4px;">${esc(modeLabel)}</div></div>
            <div class="ws-meta-card"><div class="ws-meta-label">Estimated Time</div><div style="font-size:13.5px; font-weight:700; margin-top:4px;">${esc(exp.duration)}</div></div>
            <div class="ws-meta-card"><div class="ws-meta-label">Logged Readings</div><div style="font-size:13.5px; font-weight:700; margin-top:4px;">${observations.length} Trial Row${observations.length === 1 ? '' : 's'}</div></div>
          </div>

          <div class="ws-aim-grid">
            <div class="card" style="padding:14px;">
              <h3 style="margin-top:0;">Learning Objectives Checklist</h3>
              <div class="ws-check-list" style="max-height:240px; overflow-y:auto; padding-right:4px;">
                ${objectives.map((obj, idx) => {
                  const key = `obj:${idx}`;
                  const checked = !!stepChecks[key];
                  return `
                    <label class="ws-check-item ${checked ? 'is-done' : ''}">
                      <input type="checkbox" data-chk-key="${key}" ${checked ? 'checked' : ''} />
                      <span>${esc(obj)}</span>
                    </label>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="card" style="padding:14px;">
              <h3 style="margin-top:0;">Virtual Apparatus &amp; Pre-Lab Setup</h3>
              <ul style="max-height:240px; overflow-y:auto; margin:0;">${apparatus.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>
            </div>
          </div>
          ${renderUnitPagerHtml('aim')}
        </div>`;

        mainEl.querySelectorAll('[data-chk-key]').forEach((cb) => {
          cb.addEventListener('change', () => {
            ZCOER.storage.toggleStepCheck(exp.id, cb.getAttribute('data-chk-key'));
            cb.closest('.ws-check-item').classList.toggle('is-done', cb.checked);
          });
        });
        mainEl.querySelector('#jTheoryA')?.addEventListener('click', () => setTab('theory'));
        mainEl.querySelector('#jSimA')?.addEventListener('click', () => setTab('simulation'));
      } else if (activeSection === 'theory') {
        mainEl.innerHTML = `<div class="ws-prose">
          ${renderStageStepperHtml('theory')}
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:8px;">
            <span class="badge badge-primary">Step 02 &middot; Theory &amp; Equations</span>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button id="jProcT" type="button" class="btn btn-primary btn-sm">Next: Process (${(exp.procedure || []).length} Steps) ${ZCOER.icon('chevronRight', 13)}</button>
              <button id="jSimT" type="button" class="btn btn-secondary btn-sm">Open Simulation</button>
            </div>
          </div>
          <h2>Theoretical Background &amp; Governing Equations</h2>
          <div class="ws-theory-scroll">${exp.theory}</div>
          ${renderUnitPagerHtml('theory')}
        </div>`;
        mainEl.querySelector('#jSimT').addEventListener('click', () => setTab('simulation'));
        mainEl.querySelector('#jProcT').addEventListener('click', () => setTab('procedure'));
      } else if (activeSection === 'simulation') {
        const codingBlob = `${exp.title || ''} ${exp.labName || ''} ${exp.department || ''}`.toLowerCase();
        const isCodingLab = ['comp', 'cse', 'cs', 'it'].includes(exp.deptId) || /(python|c\+\+|java|javascript|sql|sort|graph|tree|linked list|hash|struct|array|crypto|data structure|computer programming|problem solving|nlp|neural|algorithm|regression)/i.test(codingBlob);
        const compilerLang = codingBlob.includes('python') || codingBlob.includes('nlp') || codingBlob.includes('neural') || codingBlob.includes('regression')
          ? 'python'
          : (codingBlob.includes('java') ? 'java' : (codingBlob.includes('sql') || codingBlob.includes('dbms') ? 'sql' : (codingBlob.includes('c++') ? 'cpp' : 'c')));
        const compilerHref = exp.isLocalRepo
          ? `compiler.html?lang=${encodeURIComponent(compilerLang)}&fromRepo=${encodeURIComponent(exp.id)}`
          : `compiler.html?lang=${encodeURIComponent(compilerLang)}&fromExp=${encodeURIComponent(exp.id)}`;
        const compilerBtnHtml = isCodingLab ? `<a href="${esc(compilerHref)}" class="btn btn-secondary btn-sm">${ZCOER.icon('code', 14)} Virtual Compiler</a>` : '';

        if (exp.isLocalRepo) {
          if (fsDynCtrls) {
            fsDynCtrls.innerHTML = `
              <button id="simScaleBtn" type="button" class="btn btn-primary btn-sm">Fit Screen: ON</button>
              <button id="reloadRepoIframe" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('refresh', 13)} Reload</button>
              ${compilerBtnHtml}
              <a href="${esc(exp.repoUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">GitHub ${ZCOER.icon('externalLink', 13)}</a>
            `;
          }
          mainEl.innerHTML = `
            ${isFullscreen ? '' : `<div style="display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:10px; flex-wrap:wrap; padding-bottom:8px; border-bottom:1px solid var(--border);">
              <span class="badge badge-accent">Institute Simulator &middot; ${esc(exp.institute)}</span>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button id="simScaleBtn" type="button" class="btn btn-primary btn-sm" title="Scale simulation cleanly to fit screen">Fit Screen: ON</button>
                <button id="reloadRepoIframe" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('refresh', 13)} Reload</button>
                ${compilerBtnHtml}
                <a href="${esc(exp.localSimPath)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">New Tab ${ZCOER.icon('externalLink', 13)}</a>
                <a href="${esc(exp.repoUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">GitHub ${ZCOER.icon('externalLink', 13)}</a>
              </div>
            </div>`}
            <div id="simIframeWrap" class="repo-iframe-wrap"><div id="simIframeStage" class="repo-iframe-stage"><iframe id="wsRepoFrame" src="${esc(exp.localSimPath)}" class="repo-sim-iframe" title="${esc(exp.title)}" loading="eager"></iframe></div></div>
            ${isFullscreen ? '' : `${renderInlineRecorderHtml(observations, exp.id, 'Log parameters as you perform trials')}${renderUnitPagerHtml('simulation')}`}
          `;
          const ctrlScope = isFullscreen && fsDynCtrls ? fsDynCtrls : mainEl;
          const reloadBtn = ctrlScope.querySelector('#reloadRepoIframe');
          const frameEl = mainEl.querySelector('#wsRepoFrame');
          const wrapEl = mainEl.querySelector('#simIframeWrap');
          if (reloadBtn && frameEl) reloadBtn.addEventListener('click', () => { frameEl.src = frameEl.src; showToast('Simulation frame reloaded'); });
          const cleanOverlay = wireFrameLoader(wrapEl, frameEl, false);
          const cleanStage = attachIframeStage(wrapEl, mainEl.querySelector('#simIframeStage'), frameEl, ctrlScope.querySelector('#simScaleBtn'), true);
          simCleanup = () => { if (cleanOverlay) cleanOverlay(); if (cleanStage) cleanStage(); };
          if (!isFullscreen) bindInlineRecorder(exp);
        } else {
          const canShowOfficial = !!(exp.officialSimUrl && (refMeta.title || exp.hasOfficialSim));
          const useOfficial = canShowOfficial && simMode === 'official';

          const subList = Array.isArray(exp.subSimulations) ? exp.subSimulations : [];
          const hasSubTopics = subList.length > 0;
          const validSubIdx = (activeSubIdx >= 0 && activeSubIdx < subList.length) ? activeSubIdx : -1;
          const activeOfficialUrl = validSubIdx >= 0
            ? subList[validSubIdx].url
            : (exp.officialSimUrl || (hasSubTopics ? subList[0].url : ''));
          const subTopicSelectHtml = (useOfficial && hasSubTopics) ? `
            <select id="wsSubTopicSelect" class="select" style="width:auto; max-width:260px; height:32px; font-size:12px;" aria-label="Simulation sub-topic">
              ${exp.officialSimUrl && !subList.some((s) => s.url === exp.officialSimUrl) ? `<option value="-1" ${validSubIdx === -1 ? 'selected' : ''}>All Sub-Topics (${subList.length})</option>` : ''}
              ${subList.map((s, idx) => `<option value="${idx}" ${validSubIdx === idx ? 'selected' : ''}>${esc(s.title)}</option>`).join('')}
            </select>
          ` : '';

          const modeBar = canShowOfficial ? `
            <div class="sim-mode-bar" role="region" aria-label="Simulation engine selector" style="${isFullscreen ? 'margin-bottom:0; padding:6px 10px;' : ''}">
              <div class="sim-mode-tabs">
                <button type="button" class="sim-mode-tab ${useOfficial ? 'active' : ''}" data-sim-mode="official">
                  ${ZCOER.icon('sliders', 14)} Official Simulation
                </button>
                <button type="button" class="sim-mode-tab ${!useOfficial ? 'active' : ''}" data-sim-mode="local">
                  ${ZCOER.icon('cpu', 14)} Offline Bench (${esc(exp.matchedEngineTitle || exp.title)})
                </button>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                ${subTopicSelectHtml}
                ${useOfficial ? `<button id="simScaleBtn" type="button" class="btn btn-primary btn-sm" title="Scale official desktop simulation cleanly to fit screen">Fit Screen: ON</button><button id="reloadOfficialFrame" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('refresh', 13)} Reload</button><a id="wsOfficialFsLink" href="${esc(activeOfficialUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">Raw Tab ${ZCOER.icon('externalLink', 13)}</a>` : `<button id="wsResetSimBtn" type="button" class="btn btn-secondary btn-sm" title="Reset simulator parameters">${ZCOER.icon('refresh', 14)} Reset Bench</button>`}
                ${!isFullscreen ? `<a id="wsFsPageLink" href="${esc(buildFullscreenHref())}" class="btn btn-primary btn-sm">Fullscreen Page</a>` : ''}
                ${compilerBtnHtml}
                ${!isFullscreen ? `<button id="viewObsBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('listChecks', 14)}<span>Observations (${observations.length})</span></button>` : ''}
              </div>
            </div>
          ` : '';

          if (isFullscreen && fsDynCtrls) {
            fsDynCtrls.innerHTML = canShowOfficial
              ? ''
              : `${compilerBtnHtml}<button id="wsResetSimBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('refresh', 14)} Reset Bench</button>`;
          }

          if (useOfficial) {
            mainEl.innerHTML = `
              ${modeBar}
              <div id="simIframeWrap" class="repo-iframe-wrap"><div id="simIframeStage" class="repo-iframe-stage">
                <iframe id="wsOfficialFrame" src="${esc(activeOfficialUrl)}" class="repo-sim-iframe" title="${esc(exp.title)} Official Virtual Lab Simulation" loading="eager"></iframe>
              </div></div>
              ${isFullscreen ? '' : `${renderInlineRecorderHtml(observations, exp.id, 'Offline or strict proxy? Switch to Offline Bench above.')}${renderUnitPagerHtml('simulation')}`}
            `;
            const relBtn = mainEl.querySelector('#reloadOfficialFrame');
            const fEl = mainEl.querySelector('#wsOfficialFrame');
            const fsLink = mainEl.querySelector('#wsOfficialFsLink');
            const fsPageLink = mainEl.querySelector('#wsFsPageLink');
            const wrapEl = mainEl.querySelector('#simIframeWrap');
            if (relBtn && fEl) relBtn.addEventListener('click', () => { fEl.src = fEl.src; showToast('Official simulation reloaded'); });
            const subSel = mainEl.querySelector('#wsSubTopicSelect');
            if (subSel) {
              subSel.addEventListener('change', () => {
                const nextIdx = Number(subSel.value);
                activeSubIdx = Number.isNaN(nextIdx) ? -1 : nextIdx;
                const nextUrl = (activeSubIdx >= 0 && subList[activeSubIdx]) ? subList[activeSubIdx].url : exp.officialSimUrl;
                if (fEl && nextUrl) fEl.src = nextUrl;
                if (fsLink && nextUrl) fsLink.href = nextUrl;
                if (fsPageLink) fsPageLink.href = buildFullscreenHref();
                const nextTarget = isFullscreen
                  ? buildFullscreenHref({ sub: activeSubIdx >= 0 ? String(activeSubIdx) : '' })
                  : buildUnitHref('simulation', { sub: activeSubIdx >= 0 ? String(activeSubIdx) : '' });
                global.history.replaceState({}, '', nextTarget);
                if (fsBackBtn && isFullscreen) fsBackBtn.href = buildUnitHref('simulation', { sim: simMode, sub: activeSubIdx >= 0 ? String(activeSubIdx) : '' });
              });
            }
            const cleanOverlay = wireFrameLoader(wrapEl, fEl, true);
            const cleanStage = attachIframeStage(wrapEl, mainEl.querySelector('#simIframeStage'), fEl, mainEl.querySelector('#simScaleBtn'), false);
            simCleanup = () => { if (cleanOverlay) cleanOverlay(); if (cleanStage) cleanStage(); };
            if (!isFullscreen) bindInlineRecorder(exp);
          } else {
            mainEl.innerHTML = `
              ${modeBar}
              ${!canShowOfficial && !isFullscreen ? `
              <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:10px; flex-wrap:wrap; padding-bottom:8px; border-bottom:1px solid var(--border);">
                <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                  <span class="badge badge-success"><span class="dot"></span> Interactive Engine Ready</span>
                  <span style="font-size:12.5px; color:var(--muted);">${esc(exp.labName)}</span>
                </div>
                <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                  ${compilerBtnHtml}
                  <button id="wsResetSimBtn" type="button" class="btn btn-secondary btn-sm" title="Reset simulator parameters">${ZCOER.icon('refresh', 14)} Reset</button>
                  <button id="viewObsBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('listChecks', 14)}<span>Observations (${observations.length})</span></button>
                </div>
              </div>
              ` : ''}
              <div id="simMount"></div>
              ${isFullscreen ? '' : renderUnitPagerHtml('simulation')}
            `;
            const resetScope = (isFullscreen && fsDynCtrls && !canShowOfficial) ? fsDynCtrls : mainEl;
            const resetBtn = resetScope.querySelector('#wsResetSimBtn');
            if (resetBtn) resetBtn.addEventListener('click', () => { renderSection(); showToast('Workbench parameters reset'); });
            const mountTarget = mainEl.querySelector('#simMount');
            if (mountTarget && exp.simModule) {
              const mountToken = Symbol('mount');
              mountTarget._mountToken = mountToken;
              if (!ZCOER.simulations || typeof ZCOER.simulations[exp.simModule] !== 'function') {
                mountTarget.innerHTML = `<div class="card" style="padding:28px; text-align:center; color:var(--muted);">Loading simulator engine (<span class="mono">${esc(exp.simModule)}</span>)...</div>`;
              }
              loadSimulatorModule(exp.simModule).then((fn) => {
                if (!mountTarget.isConnected || mountTarget._mountToken !== mountToken) return;
                if (typeof fn === 'function') {
                  mountTarget.innerHTML = '';
                  const baseCleanup = fn(mountTarget, (row) => {
                    const updated = ZCOER.storage.addObservation(exp.id, row);
                    if (ZCOER.cloud) ZCOER.cloud.syncObservation(exp.id, row, ZCOER.storage.getState().profile);
                    if (ZCOER.lectures) ZCOER.lectures.autoCheckInFromWorkbench(exp.id);
                    if (ZCOER.report && ZCOER.report.captureSimulationSnapshot) {
                      ZCOER.report.captureSimulationSnapshot(exp.id, mountTarget, exp.title);
                    }
                    renderSidebar();
                    const sp = mainEl.querySelector('#viewObsBtn span');
                    if (sp) sp.textContent = `Observations (${updated.length})`;
                    showToast(`Observation #${updated.length} saved on PC`);
                  }, current.preset || {});
                  simCleanup = () => {
                    if (ZCOER.report && ZCOER.report.captureSimulationSnapshot) {
                      ZCOER.report.captureSimulationSnapshot(exp.id, mountTarget, exp.title);
                    }
                    if (typeof baseCleanup === 'function') baseCleanup();
                  };
                }
              }).catch(() => {
                if (!mountTarget.isConnected || mountTarget._mountToken !== mountToken) return;
                mountTarget.innerHTML = `<div class="card" style="padding:24px; text-align:center;">
                  <p style="font-size:13.5px; color:var(--danger); margin-bottom:10px;">Failed to load simulator module (${esc(exp.simModule)}).</p>
                  <button type="button" class="btn btn-primary btn-sm" id="retrySimLoadBtn">Try Again</button>
                </div>`;
                mountTarget.querySelector('#retrySimLoadBtn')?.addEventListener('click', () => renderSection());
              });
            }
          }

          const obsBtn = mainEl.querySelector('#viewObsBtn');
          if (obsBtn) obsBtn.addEventListener('click', () => setTab('procedure'));
          mainEl.querySelectorAll('[data-sim-mode]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const nextMode = btn.getAttribute('data-sim-mode');
              if (nextMode && nextMode !== simMode) {
                simMode = nextMode;
                userSelectedSimMode = true;
                const nextUrl = isFullscreen
                  ? buildFullscreenHref({ sim: nextMode })
                  : buildUnitHref(activeSection, { sim: nextMode });
                global.history.replaceState({}, '', nextUrl);
                renderSidebar();
                renderSection();
              }
            });
          });
        }
      } else if (activeSection === 'procedure') {
        const steps = exp.procedure || [];
        const stats = computeObservationStats(observations);
        mainEl.innerHTML = `<div class="ws-prose">
          ${renderStageStepperHtml('procedure')}
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:8px;">
            <span class="badge badge-primary">Step 03 &middot; Process &amp; Observation Log</span>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button id="jSimP" type="button" class="btn btn-primary btn-sm">Next: Interactive Simulation ${ZCOER.icon('chevronRight', 13)}</button>
              <button id="resetStepsBtn" type="button" class="btn btn-ghost btn-sm">Reset Checklist</button>
            </div>
          </div>
          <h2>Experimental Process &amp; Step-by-Step Procedure</h2>
          <div class="ws-check-list" style="max-height:250px; overflow-y:auto; padding-right:4px;">
            ${steps.map((s, idx) => {
              const k = `step:${idx}`;
              const checked = !!stepChecks[k];
              return `
                <label class="ws-check-item ${checked ? 'is-done' : ''}">
                  <input type="checkbox" data-step-chk="${k}" ${checked ? 'checked' : ''} />
                  <span><strong>Step ${idx + 1}.</strong> ${esc(s)}</span>
                </label>
              `;
            }).join('')}
          </div>

          <div style="margin-top:22px; padding-top:16px; border-top:1px solid var(--border);">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
              <h3 style="margin:0;">Observation Table &amp; Statistical Analyzer (${observations.length} row${observations.length === 1 ? '' : 's'})</h3>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button id="expCsv" type="button" class="btn btn-secondary btn-sm" ${observations.length ? '' : 'disabled'}>${ZCOER.icon('download', 14)} Export CSV</button>
                <button id="goReportBtn" type="button" class="btn btn-primary btn-sm">${ZCOER.icon('fileText', 14)} Prepare Report</button>
                <button id="clrObs" type="button" class="btn btn-secondary btn-sm" ${observations.length ? '' : 'disabled'}>${ZCOER.icon('trash', 14)} Clear All</button>
              </div>
            </div>

            ${stats.length ? `
              <div class="ws-stat-strip">
                ${stats.map((st) => `
                  <div class="ws-meta-card">
                    <div class="ws-meta-label">${esc(formatCol(st.col))} (${st.count})</div>
                    <div class="mono" style="font-size:13px; font-weight:700; color:var(--ink); margin-top:4px;">Mean ${esc(st.mean)}</div>
                    <div class="mono" style="font-size:12px; color:var(--muted); margin-top:2px;">Min ${esc(st.min)} &middot; Max ${esc(st.max)}</div>
                  </div>
                `).join('')}
              </div>
            ` : ''}

            ${renderObsTable(observations, true)}

            <div class="card" style="padding:14px; margin-top:14px; background:var(--bg-subtle);">
              <strong style="font-size:13px; display:block; margin-bottom:8px;">Add Manual Observation Row</strong>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <input id="manObsParam" class="input" style="flex:1; min-width:150px;" type="text" placeholder="Input / Trial Parameter" aria-label="Manual parameter input" />
                <input id="manObsVal" class="input" style="flex:1; min-width:150px;" type="text" placeholder="Measured Output / Reading" aria-label="Manual output reading" />
                <button id="manObsAddBtn" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Add Row</button>
              </div>
            </div>
          </div>
          ${renderUnitPagerHtml('procedure')}
        </div>`;

        mainEl.querySelectorAll('[data-step-chk]').forEach((cb) => {
          cb.addEventListener('change', () => {
            ZCOER.storage.toggleStepCheck(exp.id, cb.getAttribute('data-step-chk'));
            cb.closest('.ws-check-item').classList.toggle('is-done', cb.checked);
            renderSidebar();
          });
        });
        mainEl.querySelector('#jSimP')?.addEventListener('click', () => setTab('simulation'));
        mainEl.querySelector('#resetStepsBtn').addEventListener('click', () => {
          ZCOER.storage.resetStepChecks(exp.id);
          renderSidebar(); renderSection();
          showToast('Checklist reset');
        });
        mainEl.querySelectorAll('[data-obs-del]').forEach((b) => {
          b.addEventListener('click', () => {
            const idx = Number(b.getAttribute('data-obs-del'));
            ZCOER.storage.removeObservation(exp.id, idx);
            renderSidebar(); renderSection();
            showToast('Row removed');
          });
        });
        mainEl.querySelector('#expCsv').addEventListener('click', () => ZCOER.report.downloadCsvObservations(exp.id, ZCOER.storage.getObservations(exp.id)));
        mainEl.querySelector('#goReportBtn').addEventListener('click', () => setTab('report'));
        mainEl.querySelector('#clrObs').addEventListener('click', () => { ZCOER.storage.clearObservations(exp.id); renderSidebar(); renderSection(); showToast('All observations cleared'); });
        mainEl.querySelector('#manObsAddBtn').addEventListener('click', () => {
          const p = mainEl.querySelector('#manObsParam').value.trim();
          const v = mainEl.querySelector('#manObsVal').value.trim();
          if (!p && !v) return;
          const row = { Parameter: p || '-', ObservedValue: v || '-' };
          const updated = ZCOER.storage.addObservation(exp.id, row);
          if (ZCOER.cloud) ZCOER.cloud.syncObservation(exp.id, row, ZCOER.storage.getState().profile);
          showToast(`Row #${updated.length} added`);
          renderSidebar(); renderSection();
        });
      } else if (activeSection === 'report') {
        const st = ZCOER.storage.getState();
        const note = ZCOER.storage.getNote(exp.id);
        const resultSummary = ZCOER.storage.getResult ? ZCOER.storage.getResult(exp.id) : '';
        const isDone = ZCOER.storage.isCompleted(exp.id);
        const numericStats = computeObservationStats(observations);

        mainEl.innerHTML = `<div class="ws-prose">
          ${renderStageStepperHtml('report')}
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:8px;">
            <span class="badge badge-success">Step 05 &middot; Lab Report Generator</span>
            <button id="repToggleDoneBtn" type="button" class="btn ${isDone ? 'btn-success' : 'btn-secondary'} btn-sm">
              ${ZCOER.icon(isDone ? 'checkCircle' : 'check', 14)} ${isDone ? 'Completed' : 'Mark Practical Completed'}
            </button>
          </div>
          <h2>Lab Report Generator</h2>
          <div class="ws-report-controls">
            <div style="margin:10px 0 14px; padding:10px 14px; border-radius:var(--r-sm); border:1px solid var(--border); background:var(--bg-subtle); display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
              <span style="font-size:13px; color:var(--ink-2); display:inline-flex; align-items:center; gap:6px;">${ZCOER.icon('shieldCheck', 14)} Pre-fill Student Identity, add observations/experiment image, and export to print-ready PDF or HTML.</span>
            </div>
            <div class="grid-2" style="gap:12px; margin:14px 0;">
              <div><label for="repName" style="display:block; font-size:13px; font-weight:600; margin-bottom:4px;">Student Name</label><input id="repName" class="input" type="text" value="${esc(st.profile.name)}" placeholder="Full Name" /></div>
              <div><label for="repPrn" style="display:block; font-size:13px; font-weight:600; margin-bottom:4px;">ZPRN No.</label><input id="repPrn" class="input mono" type="text" value="${esc(st.profile.prn)}" placeholder="e.g. ZPRN2025CS104" /></div>
              <div><label for="repDept" style="display:block; font-size:13px; font-weight:600; margin-bottom:4px;">Department</label><input id="repDept" class="input" type="text" value="${esc(st.profile.department || exp.department)}" /></div>
              <div><label for="repDiv" style="display:block; font-size:13px; font-weight:600; margin-bottom:4px;">Division / Batch</label><input id="repDiv" class="input" type="text" value="${esc(st.profile.division)}" placeholder="e.g. SE-A / B1" /></div>
            </div>
            <div style="margin-bottom:12px;">
              <label for="repResult" style="display:block; font-size:13px; font-weight:600; margin-bottom:4px;">Calculated Result / Key Findings</label>
              <input id="repResult" class="input" type="text" value="${esc(resultSummary)}" placeholder="e.g. Verified Kirchhoff voltage loop sum = 0 V within 0.1% across all trials" />
            </div>
            <div style="margin-bottom:12px;">
              <label for="repNote" style="display:block; font-size:13px; font-weight:600; margin-bottom:4px;">Conclusion &amp; Inference</label>
              <textarea id="repNote" class="textarea" rows="3" placeholder="Write your experimental conclusion...">${esc(note)}</textarea>
            </div>
            <label style="display:inline-flex; align-items:center; gap:8px; font-size:13px; color:var(--ink-2); margin-bottom:14px; cursor:pointer;">
              <input id="repIncludeDetails" type="checkbox" checked style="width:16px; height:16px; accent-color:var(--primary);" />
              <span>Include Learning Objectives, Procedure Steps &amp; Numeric Statistics in downloaded report</span>
            </label>
            <div style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:16px; align-items:center;">
              <button id="dlRepBtn" type="button" class="btn btn-primary btn-sm">${ZCOER.icon('download', 14)} Download HTML Report</button>
              <button id="prRepBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('printer', 14)} Print / Save PDF</button>
              <label for="repImgUploadInput" class="btn btn-secondary btn-sm" style="cursor:pointer;"><span>${ZCOER.icon('image', 14)} Attach Experiment Image</span><input id="repImgUploadInput" type="file" accept="image/*" style="display:none;" /></label>
              <button id="repImgResetBtn" type="button" class="btn btn-secondary btn-sm" title="Use automatically captured simulation diagram">Reset Auto-Image</button>
              <button id="pcBackupExportBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('download', 14)} Backup Records (.json)</button>
              <label for="pcBackupImportInput" class="btn btn-secondary btn-sm" style="cursor:pointer;"><span>Restore Backup</span><input id="pcBackupImportInput" type="file" accept="application/json" aria-label="Restore local PC backup JSON" style="display:none;" /></label>
            </div>
          </div>

          <div class="card ws-report-obs-editor" style="padding:14px; margin-bottom:16px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
              <strong style="font-size:14.5px;">Observation Table &amp; Statistical Analyzer (${observations.length} row${observations.length === 1 ? '' : 's'})</strong>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button id="dlRepCsvBtn" type="button" class="btn btn-secondary btn-sm" ${observations.length ? '' : 'disabled'}>${ZCOER.icon('download', 14)} Export CSV</button>
                <button id="repPrepareBtn" type="button" class="btn btn-primary btn-sm">${ZCOER.icon('fileText', 14)} Prepare Report</button>
                <button id="repClrObsBtn" type="button" class="btn btn-secondary btn-sm" ${observations.length ? '' : 'disabled'}>${ZCOER.icon('trash', 14)} Clear All</button>
              </div>
            </div>
            ${numericStats.length ? `
              <div class="ws-stat-strip" style="margin-bottom:12px;">
                ${numericStats.map((stat) => `
                  <div class="ws-meta-card">
                    <div class="ws-meta-label">${esc(formatCol(stat.col))} (${stat.count})</div>
                    <div class="mono" style="font-size:13px; font-weight:700; color:var(--ink); margin-top:4px;">Mean ${esc(stat.mean)}</div>
                    <div class="mono" style="font-size:12px; color:var(--muted); margin-top:2px;">Min ${esc(stat.min)} &middot; Max ${esc(stat.max)}</div>
                  </div>
                `).join('')}
              </div>
            ` : ''}
            ${renderObsTable(observations, true)}
            <div class="card" style="padding:12px; margin-top:12px; background:var(--bg-subtle);">
              <strong style="font-size:12.5px; display:block; margin-bottom:6px;">Add Observation Row Directly to Report</strong>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <input id="repObsParam" class="input" style="flex:1; min-width:150px;" type="text" placeholder="Input / Trial Parameter (e.g. Vs = 10 V)" />
                <input id="repObsVal" class="input" style="flex:1; min-width:150px;" type="text" placeholder="Measured Output / Reading (e.g. I = 45.4 mA)" />
                <button id="repObsAddBtn" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Add Row</button>
              </div>
            </div>
          </div>

          <div id="wsReportPreview" class="ws-report-preview">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding-bottom:10px; border-bottom:1px solid var(--border); margin-bottom:12px;">
              <div>
                <div style="font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; color:var(--primary);">Zeal College of Engineering &amp; Research (ZCOER), Pune &mdash; Practical Journal</div>
                <strong style="font-size:15.5px; color:var(--ink);">${esc(exp.title)}</strong>
              </div>
              <span class="badge ${isDone ? 'badge-success' : 'badge-primary'}">${isDone ? 'Completed' : 'Practical Report'}</span>
            </div>
            <p id="repPreviewAuthor" style="font-size:12.5px; color:var(--ink-2); margin-bottom:8px;${(st.profile.name || st.profile.prn) ? '' : ' display:none;'}"></p>
            <p style="font-size:13px; margin-bottom:10px;"><strong>1. Aim &amp; Objective:</strong> ${esc(exp.aim)}</p>
            <div>
              <strong style="font-size:13px; display:block; margin-bottom:4px;">2. Experiment Setup &amp; Circuit / Simulation Image:</strong>
              ${ZCOER.report && ZCOER.report.buildExperimentFigureHtml ? ZCOER.report.buildExperimentFigureHtml(exp) : ''}
            </div>
            <div style="margin-top:12px;">
              <strong style="font-size:13px; display:block; margin-bottom:6px;">3. Observation Table &amp; Statistical Analysis:</strong>
              ${numericStats.length ? `<p style="font-size:12.5px; color:var(--ink-2); margin-bottom:10px;"><strong>Statistics:</strong> ${numericStats.map((s) => `${esc(formatCol(s.col))}: Mean ${esc(s.mean)} (Min ${esc(s.min)}, Max ${esc(s.max)})`).join(' &middot; ')}</p>` : ''}
              ${ZCOER.report && ZCOER.report.buildObservationPlotSvg ? ZCOER.report.buildObservationPlotSvg(observations) : ''}
              ${renderObsTable(observations, false)}
            </div>
            <p id="repPreviewResult" style="font-size:12.5px; color:var(--ink-2); margin-top:12px; margin-bottom:8px;${resultSummary ? '' : ' display:none;'}"></p>
            <p id="repPreviewNote" style="font-size:12.5px; color:var(--ink-2); margin-bottom:10px;${note ? '' : ' display:none;'}"></p>
            <div class="ws-print-only" style="display:none; margin-top:34px; border-top:1px solid #cbd5e1; padding-top:14px;">
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:32px; font-size:12px; color:#475569;">
                <div style="border-top:1px dashed #94a3b8; padding-top:4px; margin-top:26px;">Student Signature (${esc(st.profile.prn || 'ZPRN')})</div>
                <div style="border-top:1px dashed #94a3b8; padding-top:4px; margin-top:26px;">Practical Lab In-Charge / Faculty</div>
              </div>
            </div>
          </div>
          ${renderUnitPagerHtml('report')}
        </div>`;

        const syncPreviewFields = () => {
          const nameVal = (mainEl.querySelector('#repName').value || '').trim();
          const prnVal = (mainEl.querySelector('#repPrn').value || '').trim();
          const divVal = (mainEl.querySelector('#repDiv').value || '').trim();
          const resVal = (mainEl.querySelector('#repResult').value || '').trim();
          const noteVal = (mainEl.querySelector('#repNote').value || '').trim();
          const aEl = mainEl.querySelector('#repPreviewAuthor');
          const rEl = mainEl.querySelector('#repPreviewResult');
          const nEl = mainEl.querySelector('#repPreviewNote');
          if (aEl) {
            if (nameVal || prnVal) {
              aEl.style.display = '';
              aEl.innerHTML = `<strong>Prepared By:</strong> ${esc(nameVal || 'Student')}${prnVal ? ` (<span class="mono">${esc(prnVal)}</span>)` : ''}${divVal ? ` &middot; ${esc(divVal)}` : ''}`;
            } else aEl.style.display = 'none';
          }
          if (rEl) {
            if (resVal) { rEl.style.display = ''; rEl.innerHTML = `<strong>Result:</strong> ${esc(resVal)}`; }
            else rEl.style.display = 'none';
          }
          if (nEl) {
            if (noteVal) { nEl.style.display = ''; nEl.innerHTML = `<strong>Conclusion:</strong> ${esc(noteVal)}`; }
            else nEl.style.display = 'none';
          }
        };
        syncPreviewFields();

        const saveProf = () => {
          const p = ZCOER.storage.setProfile({
            name: mainEl.querySelector('#repName').value,
            prn: mainEl.querySelector('#repPrn').value,
            department: mainEl.querySelector('#repDept').value,
            division: mainEl.querySelector('#repDiv').value
          });
          const resTxt = mainEl.querySelector('#repResult').value;
          const nv = mainEl.querySelector('#repNote').value;
          if (ZCOER.storage.setResult) ZCOER.storage.setResult(exp.id, resTxt);
          ZCOER.storage.setNote(exp.id, nv);
          syncPreviewFields();
          return { p, nv, resTxt };
        };
        let autoSaveTimer = null;
        ['#repName', '#repPrn', '#repDept', '#repDiv', '#repResult', '#repNote'].forEach((sel) => {
          const el = mainEl.querySelector(sel);
          if (el) el.addEventListener('input', () => {
            syncPreviewFields();
            clearTimeout(autoSaveTimer);
            autoSaveTimer = setTimeout(saveProf, 250);
          });
        });
        mainEl.querySelector('#repToggleDoneBtn').addEventListener('click', () => {
          const next = ZCOER.storage.toggleCompleted(exp.id);
          if (next && ZCOER.lectures) ZCOER.lectures.autoCheckInFromWorkbench(exp.id);
          renderSidebar(); renderSection();
          showToast(next ? 'Practical marked completed' : 'Completion status cleared');
        });
        mainEl.querySelector('#dlRepBtn').addEventListener('click', () => {
          const { p, nv, resTxt } = saveProf();
          const inc = mainEl.querySelector('#repIncludeDetails').checked;
          ZCOER.report.downloadHtmlReport(exp, p, ZCOER.storage.getObservations(exp.id), nv, ZCOER.storage.isCompleted(exp.id), {
            resultSummary: resTxt,
            includeDetails: inc,
            numericStats
          });
          showToast('Report downloaded');
        });
        mainEl.querySelector('#prRepBtn').addEventListener('click', () => { saveProf(); global.print(); });
        mainEl.querySelector('#dlRepCsvBtn').addEventListener('click', () => ZCOER.report.downloadCsvObservations(exp.id, observations));
        mainEl.querySelector('#repPrepareBtn')?.addEventListener('click', () => {
          saveProf();
          renderSection();
          mainEl.querySelector('#wsReportPreview')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          showToast('Report preview prepared with latest observations & diagram');
        });
        mainEl.querySelector('#repClrObsBtn')?.addEventListener('click', () => {
          ZCOER.storage.clearObservations(exp.id);
          renderSidebar(); renderSection();
          showToast('All observations cleared');
        });
        mainEl.querySelectorAll('.ws-report-obs-editor [data-obs-del]').forEach((b) => {
          b.addEventListener('click', () => {
            ZCOER.storage.removeObservation(exp.id, Number(b.getAttribute('data-obs-del')));
            renderSidebar(); renderSection();
            showToast('Observation row removed');
          });
        });
        mainEl.querySelector('#repObsAddBtn')?.addEventListener('click', () => {
          const p = (mainEl.querySelector('#repObsParam')?.value || '').trim();
          const v = (mainEl.querySelector('#repObsVal')?.value || '').trim();
          if (!p && !v) return;
          const row = { Parameter: p || '-', ObservedValue: v || '-' };
          const updated = ZCOER.storage.addObservation(exp.id, row);
          if (ZCOER.cloud) ZCOER.cloud.syncObservation(exp.id, row, ZCOER.storage.getState().profile);
          showToast(`Observation #${updated.length} added to report`);
          renderSidebar(); renderSection();
        });
        mainEl.querySelector('#repImgUploadInput')?.addEventListener('change', (e) => {
          const f = e.target.files && e.target.files[0];
          if (!f || !ZCOER.report) return;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              const prev = ZCOER.report.getExperimentSnapshot(exp.id) || {};
              ZCOER.report.saveExperimentSnapshot(exp.id, { ...prev, customImageDataUrl: reader.result, capturedAt: new Date().toISOString() });
              renderSection();
              showToast('Custom experiment image attached to report');
            }
          };
          reader.readAsDataURL(f);
        });
        mainEl.querySelector('#repImgResetBtn')?.addEventListener('click', () => {
          if (!ZCOER.report) return;
          const prev = ZCOER.report.getExperimentSnapshot(exp.id) || {};
          if (prev.customImageDataUrl) {
            ZCOER.report.saveExperimentSnapshot(exp.id, { ...prev, customImageDataUrl: '' });
            renderSection();
            showToast('Reverted to auto-captured simulation visual');
          }
        });
        const bkExp = mainEl.querySelector('#pcBackupExportBtn');
        const bkImp = mainEl.querySelector('#pcBackupImportInput');
        if (bkExp && ZCOER.offlinePc) bkExp.addEventListener('click', () => { ZCOER.offlinePc.exportBackup(); showToast('Backup exported'); });
        if (bkImp && ZCOER.offlinePc) bkImp.addEventListener('click', () => {});
        if (bkImp && ZCOER.offlinePc) bkImp.addEventListener('change', (e) => {
          const f = e.target.files && e.target.files[0];
          if (f) ZCOER.offlinePc.restoreBackup(f, (_ok, msg) => { showToast(msg); renderSidebar(); renderSection(); });
        });
      } else if (activeSection === 'references') {
        const related = (ZCOER.upstreamExperiments || []).filter((u) => u.deptId === exp.deptId && u.repo !== exp.id);
        const savedFeedback = ZCOER.storage.getFeedbackFor ? ZCOER.storage.getFeedbackFor(exp.id) : [];

        mainEl.innerHTML = `<div class="ws-prose">
          ${renderStageStepperHtml('references')}
          <span class="badge badge-primary" style="margin-bottom:10px;">Step 06 &middot; References, Viva &amp; Upstream</span>
          <h2>References, Portal Links &amp; Contributors</h2>
          <ul>${(exp.references || []).map((r) => `<li>${linkifyReferenceItem(r, esc)}</li>`).join('')}</ul>

          ${(refMeta.url || exp.officialSimUrl || exp.repoUrl) ? `
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin:12px 0 18px;">
              ${refMeta.url ? `<a href="${esc(refMeta.url)}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">Official Portal Page ${ZCOER.icon('externalLink', 13)}</a>` : ''}
              ${exp.officialSimUrl ? `<a href="${esc(exp.officialSimUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">Direct Official Simulation ${ZCOER.icon('externalLink', 13)}</a>` : ''}
              ${exp.repoUrl ? `<a href="${esc(exp.repoUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">Upstream GitHub Repo ${ZCOER.icon('externalLink', 13)}</a>` : ''}
              ${exp.matchedEngineTitle ? `<button id="jumpOfflineBench" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('cpu', 13)} Open Offline ${esc(exp.matchedEngineTitle)}</button>` : ''}
            </div>
          ` : ''}

          <div class="table-wrap" style="margin:14px 0 20px;">
            <table class="data-table"><thead><tr><th>Contributor / Institute</th><th>Role</th><th>Affiliation</th></tr></thead>
            <tbody>${(exp.contributors || []).map((c) => `<tr><td>${esc(c.name)}</td><td>${esc(c.role)}</td><td>${esc(c.institute)}</td></tr>`).join('')}</tbody></table>
          </div>

          ${buildVivaFaqHtml(exp, esc)}

          ${related.length ? `
            <h3>Related MoE Virtual Labs Experiments</h3>
            <div class="grid-2" style="gap:12px; margin-bottom:20px;">
              ${related.map((u) => `<div class="card" style="padding:14px;">
                <div style="font-size:14px; font-weight:700;">${esc(u.title)}</div>
                <div class="mono" style="font-size:12px; color:var(--muted); margin:4px 0 10px;">${esc(u.institute)} &middot; ${esc(u.repo)}</div>
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                  <a href="aim.html?repo=${encodeURIComponent(u.repo)}" class="btn btn-primary btn-sm">Open Practical</a>
                  <a href="${esc(u.repoUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">GitHub</a>
                </div>
              </div>`).join('')}
            </div>
          ` : ''}

          <div class="card" style="padding:16px; background:var(--bg-subtle);">
            <h3 style="margin-top:0; display:flex; align-items:center; gap:8px;">${ZCOER.icon('bug', 16)} Report Simulation Issue or Note</h3>
            <label for="bugMsg" style="display:block; font-size:12.5px; color:var(--muted); margin-bottom:6px;">Issue Description (saved locally on your device)</label>
            <textarea id="bugMsg" class="textarea" rows="3" placeholder="Describe any UI bug, formula question, or simulation discrepancy..."></textarea>
            <button id="bugBtn" type="button" class="btn btn-secondary btn-sm" style="margin-top:8px;">Save Issue Note</button>
            ${savedFeedback.length ? `
              <div style="margin-top:14px; padding-top:12px; border-top:1px solid var(--border);">
                <div style="font-size:12px; font-weight:700; text-transform:uppercase; color:var(--muted); margin-bottom:6px;">Recorded Notes (${savedFeedback.length})</div>
                <ul style="margin:0; padding-left:18px; font-size:13px;">
                  ${savedFeedback.slice(-5).reverse().map((f) => `<li>${esc(f.message)} <span style="color:var(--muted); font-size:12px;">(${esc(new Date(f.createdAt).toLocaleString())})</span></li>`).join('')}
                </ul>
              </div>
            ` : ''}
          </div>
          ${renderUnitPagerHtml('references')}
        </div>`;

        const jumpOff = mainEl.querySelector('#jumpOfflineBench');
        if (jumpOff) jumpOff.addEventListener('click', () => {
          global.location.href = buildUnitHref('simulation', { sim: 'local' });
        });
        mainEl.querySelector('#bugBtn').addEventListener('click', () => {
          const m = mainEl.querySelector('#bugMsg').value.trim();
          if (!m) return;
          const entry = { expId: exp.id, message: m, viewport: `${global.innerWidth}x${global.innerHeight}` };
          ZCOER.storage.addFeedback(entry);
          if (ZCOER.cloud) ZCOER.cloud.submitBugReport(entry);
          showToast('Issue note saved on device');
          renderSection();
        });
      }
    }

    async function triggerAsyncHydration() {
      if (ZCOER.ensureCatalog && (!ZCOER.getUnifiedLabs || !ZCOER.getUnifiedLabs())) {
        try {
          await ZCOER.ensureCatalog();
          populateSwitcher();
        } catch {}
      }
      if (current.exp.isLocalRepo) {
        loadRepoDocs(current.exp, esc, (hydratedRepo) => {
          if (hydratedRepo !== current.exp) return;
          renderSidebar();
          if (activeSection !== 'simulation') renderSection();
          else {
            const drawer = mainEl.querySelector('.ws-guide-drawer');
            if (drawer) drawer.outerHTML = renderGuideDrawerHtml(hydratedRepo);
          }
        });
      } else {
        loadMirroredExpDetails(refMeta, current.exp, esc, (hydratedExp, info) => {
          if (hydratedExp !== current.exp) return;
          const prevMode = simMode;
          if (!userSelectedSimMode && hydratedExp.hasOfficialSim && navigator.onLine !== false) {
            simMode = 'official';
          }
          const aimLeadEl = mainEl.querySelector('#wsSimAimLead');
          if (aimLeadEl) aimLeadEl.textContent = hydratedExp.aim;
          renderSidebar();
          const shouldReloadSim = activeSection === 'simulation' && ((info && info.simUrlChanged) || prevMode !== simMode);
          if (activeSection === 'aim' || activeSection === 'theory' || activeSection === 'procedure' || (activeSection === 'references' && info && info.simUrlChanged) || shouldReloadSim) {
            renderSection();
          }
        });
      }
    }

    if (expSwitcher) {
      expSwitcher.addEventListener('change', (e) => {
        const val = e.target.value;
        const u = new URL(global.location.href);
        ['exp', 'repo', 'refTitle', 'refLab', 'refLabId', 'refPic', 'refDisc', 'refUrl', 'sim', 'sub'].forEach((k) => u.searchParams.delete(k));
        refMeta.title = ''; refMeta.lab = ''; refMeta.labId = ''; refMeta.pic = ''; refMeta.disc = ''; refMeta.url = '';
        activeSubIdx = -1;
        if (val.startsWith('cat:') && catSwitchMap[val]) {
          const item = catSwitchMap[val];
          refMeta.title = item.title;
          refMeta.lab = item.lab;
          refMeta.labId = item.labId;
          refMeta.pic = item.pic;
          refMeta.disc = item.disc;
          refMeta.url = item.url;
          const baseExp = ZCOER.experiments[item.simId] || nativeExps[0];
          current = { key: `exp:${baseExp.id}`, ...resolveTailoredExp(baseExp, refMeta, esc) };
          u.searchParams.set('exp', baseExp.id);
          u.searchParams.set('refTitle', item.title);
          u.searchParams.set('refLab', item.lab);
          u.searchParams.set('refLabId', item.labId);
          if (item.pic) u.searchParams.set('refPic', item.pic);
          if (item.disc) u.searchParams.set('refDisc', item.disc);
          if (item.url) u.searchParams.set('refUrl', item.url);
          simMode = (userSelectedSimMode && simMode === 'local')
            ? 'local'
            : ((current.exp.hasOfficialSim && navigator.onLine !== false) ? 'official' : 'local');
          userSelectedSimMode = simMode === 'local' ? userSelectedSimMode : false;
        } else if (val.startsWith('repo:')) {
          const r = val.slice(5);
          current = { key: val, exp: repoMap[r], preset: {} };
          u.searchParams.set('repo', r);
          simMode = 'local';
          userSelectedSimMode = true;
        } else {
          const id = val.slice(4);
          current = { key: val, exp: ZCOER.experiments[id], preset: {} };
          u.searchParams.set('exp', id);
          simMode = 'local';
          userSelectedSimMode = true;
        }
        global.history.replaceState({}, '', u.toString());
        populateSwitcher(); renderSidebar(); renderSection(); recordVisit(); triggerAsyncHydration();
        if (ZCOER.cloud) ZCOER.cloud.trackLaunch(current.exp.id, current.exp.title);
      });
    }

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

    if (completeBtn) {
      completeBtn.addEventListener('click', () => {
        const st = ZCOER.storage.toggleCompleted(current.exp.id);
        if (st && ZCOER.lectures) ZCOER.lectures.autoCheckInFromWorkbench(current.exp.id);
        updateCompleteBtn();
        renderSidebar();
        showToast(st ? 'Marked completed' : 'Status cleared');
      });
    }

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
        if (e.altKey && e.key === '[') { e.preventDefault(); stepExp(-1); }
        else if (e.altKey && e.key === ']') { e.preventDefault(); stepExp(1); }
        else if (e.key === 'Escape' && document.body.classList.contains('is-wb-fullscreen')) {
          setWbFullscreen(false);
        } else if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'f' && !isFullscreen) {
          e.preventDefault();
          const fsBtn = document.getElementById('wsFsToggleBtn');
          if (fsBtn) fsBtn.click();
          else global.location.href = buildFullscreenHref();
        }
      });
    }

    const wbFsToggleBtn = document.getElementById('wsFsToggleBtn');
    const wbFsBackBtn = document.getElementById('wsFsBackBtn');
    let wbEnteredNativeFs = false;

    const setWbFullscreen = (nextOn) => {
      const on = Boolean(nextOn);
      document.body.classList.toggle('is-wb-fullscreen', on);
      if (wbFsToggleBtn) {
        wbFsToggleBtn.className = on ? 'btn btn-danger btn-sm' : 'btn btn-primary btn-sm';
        wbFsToggleBtn.textContent = on ? 'Exit Fullscreen' : 'Fullscreen';
      }
      if (wbFsBackBtn) {
        wbFsBackBtn.style.display = on ? 'inline-flex' : 'none';
      }
      if (on) {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen().then(() => { wbEnteredNativeFs = true; }).catch(() => { wbEnteredNativeFs = false; });
        }
      } else {
        if (document.fullscreenElement && document.exitFullscreen) {
          wbEnteredNativeFs = false;
          document.exitFullscreen().catch(() => {});
        }
      }
      setTimeout(() => global.dispatchEvent(new Event('resize')), 60);
    };

    if (!isFullscreen) {
      document.addEventListener('fullscreenchange', () => {
        if (!document.fullscreenElement && wbEnteredNativeFs) {
          wbEnteredNativeFs = false;
          if (document.body.classList.contains('is-wb-fullscreen')) setWbFullscreen(false);
        }
      });
    }

    if (wbFsToggleBtn) {
      wbFsToggleBtn.addEventListener('click', () => {
        setWbFullscreen(!document.body.classList.contains('is-wb-fullscreen'));
      });
    }
    if (wbFsBackBtn) {
      wbFsBackBtn.addEventListener('click', () => setWbFullscreen(false));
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

    // ---------- Unified Fullscreen Simulation Guide & Browser Fullscreen API ----------
    const fsShell = document.getElementById('fsWorkspaceShell');
    const fsGuidePanel = document.getElementById('fsGuidePanel');
    const fsGuideBody = document.getElementById('fsGuideBody');
    const fsGuideToggle = document.getElementById('fsGuideToggle');
    const fsGuideClose = document.getElementById('fsGuideClose');
    const fsNativeBtn = document.getElementById('fsNativeBtn');
    let activeGuideTab = 'aim';

    function renderFullscreenGuide(exp) {
      if (!fsGuideBody || !exp) return;
      const checks = ZCOER.storage.getStepChecks(exp.id) || {};
      if (activeGuideTab === 'aim') {
        const objs = deriveObjectives(exp);
        fsGuideBody.innerHTML = `
          <h4>Lab Aim</h4>
          <p style="margin:0 0 14px; color:var(--ink);">${esc(exp.aim || 'Perform the interactive simulation and record observations.')}</p>
          <h4>Objectives</h4>
          <ul style="padding-left:18px; margin:0 0 14px;">${objs.map((o) => `<li style="margin-bottom:6px;">${esc(o)}</li>`).join('')}</ul>
          <h4>Virtual Apparatus</h4>
          <ul style="padding-left:18px; margin:0;">${deriveApparatus(exp).map((a) => `<li style="margin-bottom:4px;">${esc(a)}</li>`).join('')}</ul>
        `;
      } else if (activeGuideTab === 'steps') {
        const steps = Array.isArray(exp.procedure) ? exp.procedure : [];
        fsGuideBody.innerHTML = `
          <h4>Guided Procedure (${steps.length} Steps)</h4>
          <div style="display:flex; flex-direction:column; gap:8px;">
            ${steps.length ? steps.map((st, idx) => {
              const k = `proc:${idx}`;
              const done = Boolean(checks[k]);
              return `<label class="ws-check-item ${done ? 'is-done' : ''}" style="padding:8px 10px; font-size:12.5px;">
                <input type="checkbox" data-fg-chk="${k}" ${done ? 'checked' : ''} />
                <span><strong>${idx + 1}.</strong> ${esc(st)}</span>
              </label>`;
            }).join('') : '<p>Follow the on-screen simulation controls, vary parameters systematically, and log readings in your Lab Report.</p>'}
          </div>
        `;
        fsGuideBody.querySelectorAll('[data-fg-chk]').forEach((cb) => {
          cb.addEventListener('change', () => {
            ZCOER.storage.toggleStepCheck(exp.id, cb.getAttribute('data-fg-chk'));
            cb.closest('.ws-check-item').classList.toggle('is-done', cb.checked);
          });
        });
      } else if (activeGuideTab === 'theory') {
        fsGuideBody.innerHTML = `<h4>Theory &amp; Equations</h4><div class="ws-prose" style="font-size:12.5px;">${exp.theory || '<p>Review the complete equations inside the Theory page.</p>'}</div>`;
      } else {
        fsGuideBody.innerHTML = `
          <h4>Troubleshooting &amp; Controls</h4>
          <ul style="padding-left:18px; margin:0 0 12px;">
            <li style="margin-bottom:6px;">Use <strong>Reset</strong> inside the simulation toolbar if readings freeze or parameters go out of range.</li>
            <li style="margin-bottom:6px;">Use <strong>Guide</strong> to collapse this panel for maximum canvas width.</li>
            <li style="margin-bottom:6px;">Press <strong>Ctrl+K</strong> to switch labs quickly.</li>
            <li style="margin-bottom:6px;">Use <strong>Lab Report</strong> to print or export your recorded observations as PDF/HTML.</li>
          </ul>
          <a href="${esc(buildUnitHref('references'))}" class="btn btn-secondary btn-sm">Open References</a>
        `;
      }
    }

    function setGuideOpen(open) {
      if (!fsShell || !fsGuidePanel || !fsGuideToggle) return;
      fsGuidePanel.hidden = !open;
      fsShell.classList.toggle('guide-open', open);
      fsGuideToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      fsGuideToggle.className = open ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm';
      if (open && current && current.exp) renderFullscreenGuide(current.exp);
      setTimeout(() => global.dispatchEvent(new Event('resize')), 60);
    }

    if (fsGuideToggle) fsGuideToggle.addEventListener('click', () => setGuideOpen(fsGuidePanel ? fsGuidePanel.hidden : false));
    if (fsGuideClose) fsGuideClose.addEventListener('click', () => setGuideOpen(false));
    document.querySelectorAll('[data-fgtab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeGuideTab = btn.getAttribute('data-fgtab') || 'aim';
        document.querySelectorAll('[data-fgtab]').forEach((b) => {
          const on = b === btn;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        if (current && current.exp) renderFullscreenGuide(current.exp);
      });
    });

    if (fsNativeBtn) {
      fsNativeBtn.addEventListener('click', async () => {
        try {
          if (!document.fullscreenElement) {
            await document.documentElement.requestFullscreen();
            fsNativeBtn.textContent = 'Exit Fullscreen';
          } else {
            await document.exitFullscreen();
            fsNativeBtn.textContent = 'Fullscreen';
          }
        } catch (_err) {
          showToast('Browser fullscreen unavailable — using maximized view');
        }
      });
      document.addEventListener('fullscreenchange', () => {
        fsNativeBtn.textContent = document.fullscreenElement ? 'Exit Fullscreen' : 'Fullscreen';
        global.dispatchEvent(new Event('resize'));
      });
    }

    if (unknownReqId && mainEl) {
      if (titleEl) titleEl.textContent = 'Requested Lab Not Found';
      if (metaEl) metaEl.textContent = `ID: ${unknownReqId}`;
      mainEl.innerHTML = `<div class="card" style="padding:28px; max-width:680px; margin:20px auto;">
        <span class="badge badge-crimson" style="margin-bottom:10px;">Invalid Lab Identifier</span>
        <h2 style="margin:0 0 8px;">Lab "${esc(unknownReqId)}" could not be resolved</h2>
        <p style="color:var(--muted); margin-bottom:16px;">Check the link or browse all 2,216 verified labs and simulators in the directory instead of silently substituting an unrelated module.</p>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <a href="labs.html" class="btn btn-primary btn-sm">Browse All 2,216 Labs</a>
          <a href="aim.html?exp=${encodeURIComponent(nativeExps[0].id)}" class="btn btn-secondary btn-sm">Open Default Circuit Bench</a>
        </div>
      </div>`;
    } else {
      populateSwitcher();
      renderSidebar();
      renderSection();
      recordVisit();
      triggerAsyncHydration();
      if (ZCOER.cloud) ZCOER.cloud.trackLaunch(current.exp.id, current.exp.title);
    }
  });
})(window);
