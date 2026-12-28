/**
 * ZCOER Virtual Labs — Unified Labs Registry
 * Merges ZCOER Interactive Labs (16), Institute Simulators (17), and National Consortium Labs (2,436)
 * into ONE unified catalog organized by Branch, Discipline, and Subject Category.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  const BRANCH_LIST = [
    { id: 'comp', short: 'COMP', name: 'Computer Engineering', icon: 'code', desc: 'Data structures, algorithms, AI/ML, OS, databases, computer architecture, networks & cybersecurity labs.' },
    { id: 'it', short: 'IT', name: 'Information Technology', icon: 'network', desc: 'Software systems, databases, web/cloud engineering, networks, security & algorithms labs.' },
    { id: 'aids', short: 'AI&DS', name: 'AI & Data Science', icon: 'brain', desc: 'Machine learning, deep learning, NLP, probability, statistics, queuing, linear algebra & data science labs.' },
    { id: 'aiml', short: 'AI&ML', name: 'AI & Machine Learning', icon: 'activity', desc: 'Neural networks, pattern recognition, soft computing, ML/DL, NLP & statistical modeling labs.' },
    { id: 'entc', short: 'E&TC', name: 'E&TC Engineering', icon: 'radio', desc: 'Digital & analog electronics, VLSI, embedded systems, DSP, communications, 5G & microwave labs.' },
    { id: 'ece', short: 'E&CE', name: 'Electronics & Computer', icon: 'cpu', desc: 'Analog/digital ICs, microcontrollers, VLSI, computer architecture, OS & embedded interfacing labs.' },
    { id: 'elec', short: 'ELEC', name: 'Electrical Engineering', icon: 'zap', desc: 'Circuits, KCL/KVL, measurements, electrical machines, drives, power electronics, power systems & control labs.' },
    { id: 'mech', short: 'MECH', name: 'Mechanical Engineering', icon: 'cog', desc: 'Mechanics, vibrations, CAD/CAM, fluid mechanics, thermodynamics, manufacturing & metallurgy labs.' },
    { id: 'robo', short: 'ROBO', name: 'Robotics & Automation', icon: 'bot', desc: 'Kinematics, dynamics, control systems, sensors, PLCs, mechatronics, drones & automation labs.' },
    { id: 'civil', short: 'CIVIL', name: 'Civil Engineering', icon: 'building', desc: 'Structural analysis, concrete, geotechnical, surveying, GIS, hydraulics, environmental & transport labs.' },
    // [Deferred Chemistry Lab] { id: 'chem', short: 'CHEM', name: 'Chemical Engineering', icon: 'flask', desc: 'Process control, mass & heat transfer, thermodynamics, fluid mechanics & applied chemistry labs.' },
    { id: 'fe', short: 'FE', name: 'Engineering Sciences (FE)', icon: 'atom', desc: 'First-year foundation labs covering Engineering Physics, Mathematics, Optics, Basic Electronics & Electrical Engineering.' }
  ];

  const BRANCH_META = Object.fromEntries(BRANCH_LIST.map((b) => [b.id, b]));

  const NATIVE_TAXONOMY = {
    'sorting-algo': { disc: 'cse', cat: 'Algorithms & Data Structures', branches: ['comp', 'it', 'aids', 'aiml', 'ece'] },
    'bst-graph': { disc: 'cse', cat: 'Algorithms & Data Structures', branches: ['it', 'comp', 'aids', 'aiml', 'ece'] },
    'crypto-arch': { disc: 'cse', cat: 'Networks, Cloud & Cybersecurity', branches: ['comp', 'it', 'aids', 'ece'] },
    'linear-regression-ml': { disc: 'cse', cat: 'AI, Machine Learning & Data Science', branches: ['aids', 'aiml', 'comp', 'it'] },
    'logic-gates': { disc: 'ece', cat: 'Digital Logic & Verilog', branches: ['entc', 'ece', 'comp', 'it', 'elec'] },
    'diode-opamp': { disc: 'ece', cat: 'Analog & Basic Electronics', branches: ['ece', 'entc', 'elec', 'fe'] },
    'signal-dsp': { disc: 'ece', cat: 'Signals, DSP & Coding Theory', branches: ['entc', 'ece', 'elec', 'aids'] },
    'ohms-rc-circuit': { disc: 'ee', cat: 'Circuits, Networks & Measurements', branches: ['elec', 'entc', 'ece', 'fe'] },
    'kirchhoff-kcl-kvl': { disc: 'ee', cat: 'Circuits, Networks & Measurements', branches: ['elec', 'entc', 'ece', 'fe'] },
    'dc-motor-load': { disc: 'ee', cat: 'Electrical Machines & Drives', branches: ['elec', 'mech', 'robo'] },
    'cantilever-beam': { disc: 'civil', cat: 'Structural & Concrete Engineering', branches: ['mech', 'civil', 'fe'] },
    'planar-2dof-robot': { disc: 'me', cat: 'Robotics, Mechatronics & Automation', branches: ['robo', 'mech', 'elec'] },
    'fluid-bernoulli': { disc: 'me', cat: 'Fluid Mechanics & Hydraulics', branches: ['mech', 'civil'] },
    // [Deferred Chemistry Lab] 'kinetics-thermo': { disc: 'chemeng', cat: 'Thermal Engineering & Heat Transfer', branches: ['chem', 'mech', 'fe'] },
    'optics-wave': { disc: 'phys', cat: 'Optics, Waves & Quantum', branches: ['fe', 'entc', 'mech'] },
    'linear-algebra': { disc: 'math', cat: 'Discrete & Pure Mathematics', branches: ['aids', 'aiml', 'comp', 'fe'] }
  };

  const UPSTREAM_TAXONOMY = {
    'exp-linked-lists-iiith': { disc: 'cse', cat: 'Algorithms & Data Structures', branches: ['comp', 'it', 'aids', 'aiml', 'ece'] },
    'exp-process-life-cycle-iiith': { disc: 'cse', cat: 'Computer Architecture & OS', branches: ['comp', 'it', 'ece'] },
    'exp-construction-bayesian-network-iiith': { disc: 'cse', cat: 'AI, Machine Learning & Data Science', branches: ['aids', 'aiml', 'comp', 'it'] },
    'exp-word-analysis-iiith': { disc: 'cse', cat: 'AI, Machine Learning & Data Science', branches: ['aiml', 'aids', 'comp', 'it'] },
    'exp-eight-bit-digital-comparator-iitb': { disc: 'ece', cat: 'Digital Logic & Verilog', branches: ['ece', 'entc', 'comp', 'elec'] },
    'exp-demultiplexer-using-basic-logic-gates-iitb': { disc: 'ece', cat: 'Digital Logic & Verilog', branches: ['entc', 'ece', 'comp', 'it', 'elec'] },
    'exp-z-transform-iiith': { disc: 'ece', cat: 'Signals, DSP & Coding Theory', branches: ['entc', 'ece', 'elec', 'aids'] },
    'exp-load-test-dc-motor-coep': { disc: 'ee', cat: 'Electrical Machines & Drives', branches: ['elec', 'mech', 'robo'] },
    'exp-simulation-transformer-nitk': { disc: 'ee', cat: 'Power Systems & Power Electronics', branches: ['elec'] },
    'exp-geiger-muller-counter-iitb': { disc: 'phys', cat: 'Engineering & Modern Physics', branches: ['fe', 'elec', 'entc'] },
    'exp-tensile-test-experiment-iiith': { disc: 'civil', cat: 'Structural & Concrete Engineering', branches: ['mech', 'civil', 'fe'] },
    'exp-simply-supported-beam-nitk': { disc: 'me', cat: 'Dynamics, Mechanisms & Vibration', branches: ['mech', 'civil'] },
    'exp-compound-pendulum-iitk': { disc: 'phys', cat: 'Classical Mechanics', branches: ['fe', 'mech', 'civil'] },
    'exp-simulation-of-delta-machine-dei': { disc: 'me', cat: 'Robotics, Mechatronics & Automation', branches: ['robo', 'mech'] },
    'exp-direct-stiffness-method-iitd': { disc: 'civil', cat: 'Structural & Concrete Engineering', branches: ['civil', 'mech'] },
    'exp-moment-distribution-i-iitd': { disc: 'civil', cat: 'Structural & Concrete Engineering', branches: ['civil', 'mech'] }
    // [Deferred Chemistry Lab] 'exp-phosphate-carbonate-bicarbonate-dei': { disc: 'chemsci', cat: 'Physical, Organic & Analytical Chemistry', branches: ['chem', 'fe'] }
  };

  const DEFERRED_DISCS = new Set(['chemeng', 'chemsci']); // [Deferred Chemistry Labs — keep in vlab-catalog.js/repo only]

  function buildDiscMetaMap() {
    const map = {};
    (ZCOER.vlabCatalog || []).forEach((d) => {
      if (DEFERRED_DISCS.has(d.id)) return;
      map[d.id] = { id: d.id, short: d.short, name: d.name, icon: d.icon, url: d.url, desc: d.desc };
    });
    const fallback = {
      cse: { id: 'cse', short: 'CSE / IT', name: 'Computer Science & Engineering', icon: 'code', url: 'https://www.vlab.co.in/broad-area-computer-science-and-engineering' },
      ece: { id: 'ece', short: 'ECE / E&TC', name: 'Electronics & Communications', icon: 'radio', url: 'https://www.vlab.co.in/broad-area-electronics-and-communications' },
      ee: { id: 'ee', short: 'ELECTRICAL', name: 'Electrical Engineering', icon: 'zap', url: 'https://www.vlab.co.in/broad-area-electrical-engineering' },
      me: { id: 'me', short: 'MECHANICAL', name: 'Mechanical Engineering', icon: 'cog', url: 'https://www.vlab.co.in/broad-area-mechanical-engineering' },
      civil: { id: 'civil', short: 'CIVIL', name: 'Civil Engineering', icon: 'building', url: 'https://www.vlab.co.in/broad-area-civil-engineering' },
      // [Deferred Chemistry Lab] chemeng: { id: 'chemeng', short: 'CHEM ENGG', name: 'Chemical Engineering', icon: 'flask', url: 'https://www.vlab.co.in/broad-area-chemical-engineering' },
      phys: { id: 'phys', short: 'PHYSICS', name: 'Physical Sciences', icon: 'atom', url: 'https://www.vlab.co.in/broad-area-physical-sciences' },
      // [Deferred Chemistry Lab] chemsci: { id: 'chemsci', short: 'CHEM SCI', name: 'Chemical Sciences', icon: 'flask', url: 'https://www.vlab.co.in/broad-area-chemical-sciences' },
      math: { id: 'math', short: 'MATHS', name: 'Mathematics & Numerical', icon: 'sigma', url: 'https://www.vlab.co.in/broad-area-mathematics' },
      design: { id: 'design', short: 'DESIGN', name: 'Design, VR & Interdisciplinary', icon: 'compass', url: 'https://www.vlab.co.in/broad-area-design-engineering-and-interdisciplinary' }
    };
    Object.keys(fallback).forEach((k) => { if (!map[k]) map[k] = fallback[k]; });
    return map;
  }

  function buildUnifiedLabs() {
    const discMeta = buildDiscMetaMap();
    const discOrder = Object.keys(discMeta);
    const items = [];
    const groups = [];
    const categoriesSet = new Set();
    let interactiveCount = 0;
    let instituteCount = 0;
    let consortiumCount = 0;

    // 1. ZCOER Interactive Labs (16)
    Object.values(ZCOER.experiments || {}).forEach((e) => {
      const tx = NATIVE_TAXONOMY[e.id] || { disc: 'cse', cat: 'Interactive Engineering Labs', branches: [e.deptId || 'comp'] };
      const d = discMeta[tx.disc] || discMeta.cse;
      categoriesSet.add(tx.cat);
      interactiveCount++;
      items.push({
        id: `native:${e.id}`,
        expId: e.id,
        name: e.title,
        groupId: `native-group:${e.id}`,
        groupName: e.labName || e.department,
        desc: e.aim || '',
        discId: d.id,
        discName: d.name,
        discShort: d.short,
        discIcon: d.icon,
        category: tx.cat,
        branches: tx.branches.slice(),
        pic: 'ZCOER Pune',
        kind: 'interactive',
        badge: 'Interactive Lab',
        duration: e.duration || '',
        difficulty: e.difficulty || '',
        href: `aim.html?exp=${encodeURIComponent(e.id)}`,
        officialUrl: '',
        simId: e.id,
        localRepo: null
      });
    });

    // 2. Institute Simulator Labs (17)
    (ZCOER.upstreamExperiments || []).forEach((u) => {
      const tx = UPSTREAM_TAXONOMY[u.repo] || { disc: 'cse', cat: 'Institute Simulators', branches: [u.deptId || 'comp'] };
      const d = discMeta[tx.disc] || discMeta.cse;
      categoriesSet.add(tx.cat);
      instituteCount++;
      items.push({
        id: `inst:${u.repo}`,
        expId: u.repo,
        name: u.title,
        groupId: `inst-group:${u.repo}`,
        groupName: `${u.institute} Simulator`,
        desc: u.aim || '',
        discId: d.id,
        discName: d.name,
        discShort: d.short,
        discIcon: d.icon,
        category: tx.cat,
        branches: tx.branches.slice(),
        pic: u.institute,
        kind: 'institute',
        badge: 'Institute Sim',
        href: `aim.html?repo=${encodeURIComponent(u.repo)}`,
        officialUrl: u.repoUrl || '',
        simId: null,
        localRepo: u.repo
      });
    });

    // 3. National Consortium Lab Suites & Individual Labs (excluding deferred chemistry disciplines)
    (ZCOER.vlabCatalog || []).forEach((disc) => {
      if (DEFERRED_DISCS.has(disc.id)) return;
      const d = discMeta[disc.id] || disc;
      (disc.labs || []).forEach((lab) => {
        const cat = lab.category || 'General';
        categoriesSet.add(cat);
        const filteredBranches = Array.isArray(lab.branches) ? lab.branches.filter((b) => b !== 'chem') : [];
        const branches = filteredBranches.length ? filteredBranches : ['fe'];
        const labEntries = (lab.experiments || []).map((ex) => {
          consortiumCount++;
          const href = ex.localRepo
            ? `aim.html?repo=${encodeURIComponent(ex.localRepo)}`
            : `aim.html?exp=${encodeURIComponent(ex.simId)}&refTitle=${encodeURIComponent(ex.name)}&refLab=${encodeURIComponent(lab.name)}&refLabId=${encodeURIComponent(lab.id)}&refPic=${encodeURIComponent(lab.pic)}&refDisc=${encodeURIComponent(d.name)}&refUrl=${encodeURIComponent(ex.url)}`;
          const entry = {
            id: ex.id,
            name: ex.name,
            groupId: lab.id,
            groupName: lab.name,
            groupUrl: lab.labUrl || '',
            desc: '',
            discId: d.id,
            discName: d.name,
            discShort: d.short,
            discIcon: d.icon,
            category: cat,
            branches,
            pic: lab.pic,
            kind: 'consortium',
            badge: ex.localRepo ? 'Institute Sim' : 'Virtual Lab',
            href,
            officialUrl: ex.url || lab.labUrl || '',
            simId: ex.simId,
            localRepo: ex.localRepo || null
          };
          items.push(entry);
          return entry;
        });
        groups.push({
          id: lab.id,
          name: lab.name,
          labUrl: lab.labUrl || '',
          pic: lab.pic,
          defaultSim: lab.defaultSim,
          discId: d.id,
          discName: d.name,
          discShort: d.short,
          discIcon: d.icon,
          discUrl: d.url || '',
          category: cat,
          branches,
          labs: labEntries
        });
      });
    });

    const stats = {
      disciplineCount: discOrder.length,
      branchCount: BRANCH_LIST.length,
      categoryCount: categoriesSet.size,
      suiteCount: groups.length,
      interactiveCount,
      instituteCount,
      consortiumCount,
      totalLabs: items.length
    };

    return {
      branches: BRANCH_LIST,
      branchMeta: BRANCH_META,
      discMeta,
      discOrder,
      items,
      groups,
      stats,
      countByBranch(branchId) {
        let total = 0;
        let interactive = 0;
        let institute = 0;
        let consortium = 0;
        for (const it of items) {
          if (branchId !== 'all' && !it.branches.includes(branchId)) continue;
          total++;
          if (it.kind === 'interactive') interactive++;
          else if (it.kind === 'institute') institute++;
          else consortium++;
        }
        return { total, interactive, institute, consortium };
      }
    };
  }

  ZCOER.branches = BRANCH_LIST;
  ZCOER.branchMeta = BRANCH_META;
  ZCOER.getUnifiedLabs = buildUnifiedLabs;
})(window);
