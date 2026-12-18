/**
 * Reorganizes ZCOER Virtual Labs catalog cleanly by TRUE discipline, ZCOER branches,
 * subject category, and matched interactive simulator engine.
 * Preserves original lab.id so /assets/data/experiments/<lab.id>.json and vlabLabDetails stay 100% wired.
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const catPath = path.join(root, 'assets/js/data/vlab-catalog.js');
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(catPath, 'utf8'), ctx);
const origCatalog = ctx.window.ZCOER_VL.vlabCatalog || [];
const origMeta = ctx.window.ZCOER_VL.vlabSyncMeta || {};
const origSections = ctx.window.ZCOER_VL.vlabOfficialSections || {};

const DISC_DEFS = [
  { id: 'cse', short: 'CSE / IT', name: 'Computer Science & Engineering', icon: 'code', defaultSim: 'sorting-algo', url: 'https://www.vlab.co.in/broad-area-computer-science-and-engineering', desc: 'Algorithms, data structures, AI/ML/NLP, OS, computer architecture, networks, cybersecurity, and programming.' },
  { id: 'ece', short: 'ECE / E&TC', name: 'Electronics & Communications', icon: 'radio', defaultSim: 'logic-gates', url: 'https://www.vlab.co.in/broad-area-electronics-and-communications', desc: 'Analog & digital electronics, VLSI, Verilog, embedded 8051/PIC, IoT, DSP, 5G core, microwave, and wireless comms.' },
  { id: 'ee', short: 'ELECTRICAL', name: 'Electrical Engineering', icon: 'zap', defaultSim: 'kirchhoff-kcl-kvl', url: 'https://www.vlab.co.in/broad-area-electrical-engineering', desc: 'Circuits, measurements, electrical machines, drives, power electronics, power systems, high voltage, and control.' },
  { id: 'me', short: 'MECHANICAL', name: 'Mechanical Engineering', icon: 'cog', defaultSim: 'cantilever-beam', url: 'https://www.vlab.co.in/broad-area-mechanical-engineering', desc: 'Mechanics of machines, vibrations, fluid mechanics, heat transfer, manufacturing, welding, 3D printing, and robotics.' },
  { id: 'civil', short: 'CIVIL', name: 'Civil Engineering', icon: 'building', defaultSim: 'cantilever-beam', url: 'https://www.vlab.co.in/broad-area-civil-engineering', desc: 'Structural & concrete engineering, soil & geotech, surveying, GIS, hydraulics, environmental, and transportation.' },
  { id: 'chemeng', short: 'CHEM ENGG', name: 'Chemical Engineering', icon: 'flask', defaultSim: 'kinetics-thermo', url: 'https://www.vlab.co.in/broad-area-chemical-engineering', desc: 'Process dynamics, reaction engineering, mass transfer, heat transfer, thermodynamics, and unit operations.' },
  { id: 'phys', short: 'PHYSICS', name: 'Physical Sciences', icon: 'atom', defaultSim: 'optics-wave', url: 'https://www.vlab.co.in/broad-area-physical-sciences', desc: 'Engineering physics, optics, lasers, waves, solid state, astrophysics, magnetism, and materials metallurgy.' },
  { id: 'chemsci', short: 'CHEM SCI', name: 'Chemical Sciences', icon: 'flask', defaultSim: 'kinetics-thermo', url: 'https://www.vlab.co.in/broad-area-chemical-sciences', desc: 'Engineering, physical, organic, inorganic & analytical chemistry, spectroscopy, food chemistry, and electrochemistry.' },
  { id: 'math', short: 'MATHS', name: 'Mathematics & Numerical', icon: 'sigma', defaultSim: 'linear-algebra', url: 'https://www.vlab.co.in/broad-area-mathematics', desc: 'Linear algebra, probability & statistics, discrete math, queuing theory, numerical methods, ODE/PDE, and scientific computing.' },
  { id: 'design', short: 'DESIGN', name: 'Design, VR & Interdisciplinary', icon: 'compass', defaultSim: 'linear-regression-ml', url: 'https://www.vlab.co.in/broad-area-design-engineering-and-interdisciplinary', desc: 'Virtual reality, prototyping, drone systems, simulation & gaming, communication, and interdisciplinary labs.' }
];

function classifyLab(lab) {
  const n = lab.name.toLowerCase();
  const id = lab.id;

  // Skip Biomedical lab hiding inside ECE (user asked to skip biolabs)
  if (id === 'ece-biomedical-signal-processing-lab-new' || /\bbiomedical\b|\bbiotech/i.test(n)) {
    return null;
  }

  // ---- Specific exact overrides & clean rule ordering ----

  // 1. Humanities, VR, Prototyping, Simulation & Gaming -> design
  if (id === 'phys-virtual-english-and-communication-lab') {
    return { disc: 'design', cat: 'Communication & Humanities', branches: ['fe', 'comp', 'it', 'entc', 'mech', 'civil'], sim: 'linear-regression-ml' };
  }
  if (id === 'phys-digital-anthropology-lab' || id === 'design-psychological-process-and-application-in-everyday-life-new') {
    return { disc: 'design', cat: 'Communication & Humanities', branches: ['fe'], sim: 'linear-regression-ml' };
  }
  if (id === 'ee-virtual-laboratory-for-simulation-and-gaming') {
    return { disc: 'design', cat: 'VR, Design & Prototyping', branches: ['comp', 'it', 'aids', 'aiml'], sim: 'linear-regression-ml' };
  }
  if (id === 'cse-creative-design-prototyping-experiential-lab' || /virtual reality/.test(n)) {
    return { disc: 'design', cat: 'VR, Design & Prototyping', branches: ['comp', 'it', 'mech', 'robo', 'fe'], sim: 'linear-regression-ml' };
  }
  if (/drone technology/.test(n)) {
    return { disc: 'design', cat: 'VR, Design & Prototyping', branches: ['robo', 'entc', 'mech'], sim: 'planar-2dof-robot' };
  }

  // 2. Mathematics, Probability, Discrete Math & Numerical Methods -> math
  if (/probability and random processes|probability and statistics/.test(n)) {
    return { disc: 'math', cat: 'Probability, Statistics & Queuing', branches: ['aids', 'aiml', 'comp', 'it', 'entc', 'fe'], sim: 'linear-regression-ml' };
  }
  if (/queuing theory/.test(n)) {
    return { disc: 'math', cat: 'Probability, Statistics & Queuing', branches: ['aids', 'comp', 'it', 'entc'], sim: 'linear-algebra' };
  }
  if (/statistics and regression|regression analysis|univariate analysis/.test(n)) {
    return { disc: 'math', cat: 'Probability, Statistics & Queuing', branches: ['aids', 'aiml', 'fe', 'chem'], sim: 'linear-regression-ml' };
  }
  if (/discrete mathematics/.test(n)) {
    return { disc: 'math', cat: 'Discrete & Pure Mathematics', branches: ['comp', 'it', 'aids', 'aiml', 'fe'], sim: 'bst-graph' };
  }
  if (/linear algebra/.test(n)) {
    return { disc: 'math', cat: 'Discrete & Pure Mathematics', branches: ['aids', 'aiml', 'comp', 'fe'], sim: 'linear-algebra' };
  }
  if (/\b(differentiation|eigen analysis|integration|interpolation|optimization|ode|pde|ordinary differential|partial differential|roots of equation|system[s]? of linear equations|scientific computing)\b/.test(n)) {
    return { disc: 'math', cat: 'Numerical Methods & Computing', branches: ['fe', 'comp', 'aids', 'mech', 'chem', 'civil'], sim: 'linear-algebra' };
  }

  // 3. Chemistry, Food, Dairy, Pharmaceutics -> chemsci
  if (/food chemistry|dairy technology|physical pharmaceutics/.test(n)) {
    return { disc: 'chemsci', cat: 'Applied & Industrial Chemistry', branches: ['chem'], sim: 'kinetics-thermo' };
  }
  if (/spectroscopy/.test(n)) {
    return { disc: 'chemsci', cat: 'Spectroscopy & Quantum Chemistry', branches: ['chem', 'fe'], sim: 'optics-wave' };
  }
  if (/quantum chemistry/.test(n)) {
    return { disc: 'chemsci', cat: 'Spectroscopy & Quantum Chemistry', branches: ['chem', 'fe'], sim: 'optics-wave' };
  }
  if (/basic chemistry|engineering chemistry|virtual chemistry/.test(n)) {
    return { disc: 'chemsci', cat: 'Engineering & General Chemistry', branches: ['fe', 'chem'], sim: 'kinetics-thermo' };
  }
  if (lab.disciplineId === 'chemsci') {
    return { disc: 'chemsci', cat: 'Physical, Organic & Analytical Chemistry', branches: ['fe', 'chem'], sim: 'kinetics-thermo' };
  }

  // 4. Physics, Optics, Solid State & Materials -> phys
  if (/engineering physics|basics of physics|physics laboratory|modern physics/.test(n)) {
    return { disc: 'phys', cat: 'Engineering & Modern Physics', branches: ['fe', 'mech', 'elec', 'entc'], sim: 'optics-wave' };
  }
  if (/astrophysics/.test(n)) {
    return { disc: 'phys', cat: 'Engineering & Modern Physics', branches: ['fe'], sim: 'optics-wave' };
  }
  if (/laser optics|optics virtual lab|waves, optics, and quantum|harmonic motion and waves/.test(n)) {
    return { disc: 'phys', cat: 'Optics, Waves & Quantum', branches: ['fe', 'entc', 'mech'], sim: 'optics-wave' };
  }
  if (/electricity and magnetism/.test(n)) {
    return { disc: 'phys', cat: 'Electricity, Magnetism & Thermo', branches: ['fe', 'elec', 'entc'], sim: 'ohms-rc-circuit' };
  }
  if (/heat (&|and) thermodynamics/.test(n)) {
    return { disc: 'phys', cat: 'Electricity, Magnetism & Thermo', branches: ['fe', 'mech', 'chem'], sim: 'kinetics-thermo' };
  }
  if (/solid state/.test(n)) {
    return { disc: 'phys', cat: 'Solid State & Semiconductor Physics', branches: ['fe', 'ece', 'entc'], sim: 'diode-opamp' };
  }
  if (/semiconductor physics/.test(n)) {
    return { disc: 'phys', cat: 'Solid State & Semiconductor Physics', branches: ['fe', 'ece', 'entc'], sim: 'diode-opamp' };
  }
  if (/electron microscopy|characterization of materials|mechanical metallurgy|sample preparation and metallography|wear and tribology|material response/.test(n)) {
    return { disc: 'phys', cat: 'Materials Science & Metallurgy', branches: ['mech', 'civil', 'fe'], sim: 'cantilever-beam' };
  }
  if (id === 'phys-mechanics-virtual-lab' || id === 'phys-mechanics-virtual-lab-pilot' || id === 'phys-advanced-mechanics-virtual-lab') {
    return { disc: 'phys', cat: 'Classical Mechanics', branches: ['fe', 'mech', 'civil'], sim: 'cantilever-beam' };
  }

  // 5. CSE / IT / AI&DS / AI&ML
  if (/machine learning|deep learning|artificial neural networks|pattern recognition|soft computing/.test(n)) {
    return { disc: 'cse', cat: 'AI, Machine Learning & Data Science', branches: ['aids', 'aiml', 'comp', 'it'], sim: 'linear-regression-ml' };
  }
  if (/introductory data science/.test(n)) {
    return { disc: 'cse', cat: 'AI, Machine Learning & Data Science', branches: ['aids', 'aiml', 'comp', 'it'], sim: 'linear-regression-ml' };
  }
  if (/artificial intelligence|natural language processing|computational linguistics/.test(n)) {
    return { disc: 'cse', cat: 'AI, Machine Learning & Data Science', branches: ['aids', 'aiml', 'comp', 'it'], sim: 'linear-regression-ml' };
  }
  if (/data structures|design and analysis of algorithms|problem solving/.test(n)) {
    const sim = /data structures - ii/i.test(n) ? 'bst-graph' : 'sorting-algo';
    return { disc: 'cse', cat: 'Algorithms & Data Structures', branches: ['comp', 'it', 'aids', 'aiml', 'ece'], sim };
  }
  if (/computer programming|python programming|object oriented programming|software engineering/.test(n)) {
    return { disc: 'cse', cat: 'Programming & Software Engineering', branches: ['comp', 'it', 'aids', 'aiml', 'ece', 'fe'], sim: 'sorting-algo' };
  }
  if (/automata and formal languages|formal language automata/.test(n)) {
    return { disc: 'cse', cat: 'Theory, Graphics & Quantum', branches: ['comp', 'it'], sim: 'bst-graph' };
  }
  if (/computer graphics/.test(n)) {
    return { disc: 'cse', cat: 'Theory, Graphics & Quantum', branches: ['comp', 'it', 'aids'], sim: 'linear-algebra' };
  }
  if (/quantum computing/.test(n)) {
    return { disc: 'cse', cat: 'Theory, Graphics & Quantum', branches: ['comp', 'aids', 'aiml'], sim: 'linear-algebra' };
  }
  if (/speech signal processing|image processing/.test(n)) {
    return { disc: 'cse', cat: 'AI, Machine Learning & Data Science', branches: ['aids', 'aiml', 'comp', 'it', 'entc'], sim: 'signal-dsp' };
  }
  if (/computer network|distributed systems/.test(n)) {
    return { disc: 'cse', cat: 'Networks, Cloud & Cybersecurity', branches: ['comp', 'it', 'ece', 'entc'], sim: 'bst-graph' };
  }
  if (/cryptography|cyber security|network security|database security|computer forensics|blockchain/.test(n)) {
    return { disc: 'cse', cat: 'Networks, Cloud & Cybersecurity', branches: ['comp', 'it', 'aids', 'ece'], sim: 'crypto-arch' };
  }
  if (/computer organi[sz]ation|advanced computer architecture/.test(n)) {
    return { disc: 'cse', cat: 'Computer Architecture & OS', branches: ['comp', 'it', 'ece'], sim: 'crypto-arch' };
  }
  if (/internet of things/.test(n)) {
    return { disc: 'ece', cat: 'Embedded Systems & IoT', branches: ['entc', 'ece', 'comp', 'it', 'robo'], sim: 'signal-dsp' };
  }

  // 6. ECE / E&TC / E&CE
  if (/digital logic circuit design|digital logic design|digital electronic|digital application|dld with verilog|hybrid electronics/.test(n)) {
    return { disc: 'ece', cat: 'Digital Logic & Verilog', branches: ['entc', 'ece', 'comp', 'it', 'elec'], sim: 'logic-gates' };
  }
  if (/vlsi|microelectronics/.test(n)) {
    return { disc: 'ece', cat: 'VLSI & Microelectronics', branches: ['entc', 'ece'], sim: /spice/i.test(n) ? 'crypto-arch' : 'logic-gates' };
  }
  if (/analog and digital electronics|analog electronics|basic electronics/.test(n)) {
    return { disc: 'ece', cat: 'Analog & Basic Electronics', branches: ['entc', 'ece', 'elec', 'fe'], sim: 'diode-opamp' };
  }
  if (/embedded system|real time embedded/.test(n)) {
    return { disc: 'ece', cat: 'Embedded Systems & IoT', branches: ['entc', 'ece', 'elec', 'robo', 'comp'], sim: 'crypto-arch' };
  }
  if (/5g core|wireless communications|optical communication|microwave engineering|analog and digital communications/.test(n)) {
    return { disc: 'ece', cat: 'Communications, 5G & RF', branches: ['entc', 'ece'], sim: /optical/i.test(n) ? 'optics-wave' : 'signal-dsp' };
  }
  if (/signals and systems|adaptive signal processing|digital signal processing/.test(n)) {
    return { disc: 'ece', cat: 'Signals, DSP & Coding Theory', branches: ['entc', 'ece', 'elec', 'aids'], sim: 'signal-dsp' };
  }
  if (/error correcting codes|modern coding theory/.test(n)) {
    return { disc: 'ece', cat: 'Signals, DSP & Coding Theory', branches: ['entc', 'ece', 'comp'], sim: 'crypto-arch' };
  }

  // 7. Electrical Engineering
  if (/analog signals, network and measurement|basic electrical|basics of electrical|electrical measurements|electric circuits/.test(n)) {
    return { disc: 'ee', cat: 'Circuits, Networks & Measurements', branches: ['elec', 'entc', 'ece', 'fe'], sim: 'kirchhoff-kcl-kvl' };
  }
  if (/electrical machines|industrial electric drives/.test(n)) {
    return { disc: 'ee', cat: 'Electrical Machines & Drives', branches: ['elec', 'mech', 'robo'], sim: 'dc-motor-load' };
  }
  if (/power electronics|power systems|virtual power|substation automation/.test(n)) {
    return { disc: 'ee', cat: 'Power Systems & Power Electronics', branches: ['elec'], sim: /substation/i.test(n) ? 'signal-dsp' : 'dc-motor-load' };
  }
  if (/virtual high voltage/.test(n)) {
    return { disc: 'ee', cat: 'Power Systems & Power Electronics', branches: ['elec'], sim: 'ohms-rc-circuit' };
  }
  if (/single board heater/.test(n)) {
    return { disc: 'ee', cat: 'Control Systems & Automation', branches: ['elec', 'robo', 'entc', 'chem'], sim: 'kinetics-thermo' };
  }
  if (/control and instrumentation|control engineering|digital control|plc lab|industrial automation|process loop|sensors modeling/.test(n)) {
    return { disc: 'ee', cat: 'Control Systems & Automation', branches: ['elec', 'robo', 'entc', 'mech'], sim: 'signal-dsp' };
  }
  if (/project \/ system engineering/.test(n)) {
    return { disc: 'ee', cat: 'Systems Engineering & Instrumentation', branches: ['elec', 'mech', 'robo'], sim: 'signal-dsp' };
  }

  // 8. Mechanical, Robotics & Fluid Mechanics
  if (/mechanisms and robotics|mechatronics system|mine automation/.test(n)) {
    return { disc: 'me', cat: 'Robotics, Mechatronics & Automation', branches: ['robo', 'mech', 'elec'], sim: 'planar-2dof-robot' };
  }
  if (/pneumatic components/.test(n)) {
    return { disc: 'me', cat: 'Robotics, Mechatronics & Automation', branches: ['robo', 'mech'], sim: 'fluid-bernoulli' };
  }
  if (/kinematics and dynamics of mechanisms|dynamics of machine|mechanics of machine/.test(n)) {
    return { disc: 'me', cat: 'Dynamics, Mechanisms & Vibration', branches: ['mech', 'robo'], sim: 'planar-2dof-robot' };
  }
  if (/vibration|engineering dynamics|model based fault/.test(n)) {
    return { disc: 'me', cat: 'Dynamics, Mechanisms & Vibration', branches: ['mech', 'robo', 'civil'], sim: 'signal-dsp' };
  }
  if (/3d printing|fab lab|welding|metal forming|assorted manufacturing|micromachining|engineering graphics/.test(n)) {
    return { disc: 'me', cat: 'Manufacturing, CAD & 3D Printing', branches: ['mech', 'robo', 'fe'], sim: 'cantilever-beam' };
  }
  if (/metrology|sensors and instrumentation|instrumentation and control/.test(n)) {
    return { disc: 'me', cat: 'Metrology & Mechanical Instrumentation', branches: ['mech', 'robo', 'elec'], sim: 'signal-dsp' };
  }
  if (/aerodynamics|fluid mechanics|buoyancy|dynamics of fluid|flow through pipes|fluid properties|hydrostatic forces|kinematics of flow|pressure and its measurement|viscous flow|hydraulics and fluid|fluid machinery/.test(n)) {
    const disc = lab.disciplineId === 'civil' ? 'civil' : 'me';
    const branches = disc === 'civil' ? ['civil', 'mech'] : ['mech', 'civil', 'chem'];
    return { disc, cat: 'Fluid Mechanics & Hydraulics', branches, sim: 'fluid-bernoulli' };
  }
  if (/boiling and condensation|conduction lab|convection lab|heat transfer|radiation lab|thermodynamics/.test(n)) {
    const disc = lab.disciplineId === 'me' ? 'me' : 'chemeng';
    return { disc, cat: 'Thermal Engineering & Heat Transfer', branches: ['mech', 'chem', 'fe'], sim: 'kinetics-thermo' };
  }

  // 9. Chemical Engineering Process & Unit Ops
  if (/chemical engineering|chemical process|process control, reaction|virtual mass transfer/.test(n)) {
    return { disc: 'chemeng', cat: 'Chemical Process & Mass Transfer', branches: ['chem'], sim: 'kinetics-thermo' };
  }

  // 10. Civil Engineering
  if (/concrete|reinforced cement|formwork|structural|strength of materials|basic engineering mechanics|smart structures|marine structure|periodic structures/.test(n)) {
    return { disc: 'civil', cat: 'Structural & Concrete Engineering', branches: ['civil', 'mech', 'fe'], sim: 'cantilever-beam' };
  }
  if (/geotechnical|soil mechanics|engineering geology|mining geology|ground water/.test(n)) {
    return { disc: 'civil', cat: 'Geotechnical & Geology', branches: ['civil'], sim: 'cantilever-beam' };
  }
  if (/surveying|remote sensing and gis/.test(n)) {
    return { disc: 'civil', cat: 'Surveying, Remote Sensing & GIS', branches: ['civil'], sim: 'linear-algebra' };
  }
  if (/environmental engineering|transportation engineering/.test(n)) {
    return { disc: 'civil', cat: 'Environmental & Transportation', branches: ['civil'], sim: /environmental/i.test(n) ? 'kinetics-thermo' : 'cantilever-beam' };
  }

  // Fallback (should never be hit — logged loudly if hit!)
  console.warn('UNCLASSIFIED LAB:', lab.disciplineId, lab.id, lab.name);
  return { disc: lab.disciplineId, cat: 'General Laboratory', branches: ['fe'], sim: lab.defaultSim };
}

const byDisc = new Map(DISC_DEFS.map((d) => [d.id, { ...d, labs: [] }]));
let skippedBio = 0;
let movedCount = 0;
let simFixedCount = 0;

for (const disc of origCatalog) {
  for (const lab of (disc.labs || [])) {
    const cls = classifyLab(lab);
    if (!cls) { skippedBio++; continue; }
    if (cls.disc !== lab.disciplineId) movedCount++;
    if (cls.sim !== lab.defaultSim) simFixedCount++;
    const targetDisc = byDisc.get(cls.disc);
    targetDisc.labs.push({
      ...lab,
      disciplineId: cls.disc,
      disciplineName: targetDisc.name,
      category: cls.cat,
      branches: cls.branches,
      defaultSim: cls.sim
    });
  }
}

// Sort labs cleanly: Category ascending -> Lab Name ascending
const newCatalog = DISC_DEFS.map((d) => {
  const bucket = byDisc.get(d.id);
  bucket.labs.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  const expCount = bucket.labs.reduce((s, l) => s + (l.experiments?.length || 0), 0);
  return { ...d, labCount: bucket.labs.length, expCount, labs: bucket.labs };
});

const stats = {
  disciplineCount: newCatalog.length,
  labCount: newCatalog.reduce((s, d) => s + d.labCount, 0),
  experimentCount: newCatalog.reduce((s, d) => s + d.expCount, 0)
};

// Also compute exact category & branch summaries for sanity check
const branchCounts = {};
const catCounts = {};
for (const d of newCatalog) {
  for (const l of d.labs) {
    catCounts[`${d.id}: ${l.category}`] = (catCounts[`${d.id}: ${l.category}`] || 0) + 1;
    for (const b of l.branches) {
      if (!branchCounts[b]) branchCounts[b] = { labs: 0, exps: 0 };
      branchCounts[b].labs++;
      branchCounts[b].exps += l.experiments.length;
    }
  }
}

const outJs = `/**\n * ZCOER Virtual Labs — Organized National Labs & Experiments Catalog (${stats.disciplineCount} Disciplines, ${stats.labCount} Labs, ${stats.experimentCount} Experiments)\n * Every lab is placed in its true discipline, subject category, ZCOER branches, and matching simulator engine.\n */\n(function (global) {\n  'use strict';\n  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});\n  ZCOER.vlabCatalog = ${JSON.stringify(newCatalog)};\n  ZCOER.vlabStats = ${JSON.stringify(stats)};\n  ZCOER.vlabSyncMeta = ${JSON.stringify({ ...origMeta, organizedAt: new Date().toISOString(), bioSkipped: true })};\n  ZCOER.vlabOfficialSections = ${JSON.stringify(origSections)};\n})(window);\n`;
fs.writeFileSync(catPath, outJs);

console.log(JSON.stringify({
  stats,
  skippedBio,
  movedAcrossDisciplines: movedCount,
  simEnginesFixed: simFixedCount,
  discBreakdown: newCatalog.map((d) => ({ id: d.id, labs: d.labCount, exps: d.expCount })),
  branchCounts,
  catCounts
}, null, 2));
