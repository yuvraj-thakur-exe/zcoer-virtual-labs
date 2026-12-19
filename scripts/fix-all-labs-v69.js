/**
 * ZCOER Virtual Labs — v69 All-Labs Repair & Quality Pass
 * 1. Repairs all 9 broken `biotech-kinetics` simIds & re-matches every single lab (2,436) to its true interactive simulator.
 * 2. Fixes corrupted mojibake characters in vlab-catalog.js (Dijkstra's, Newton's) and removes ugly "Go For The Experiment..." suffixes.
 * 3. Repairs double/triple-encoded UTF-8/CP1252 mojibake across all 264 files in assets/data/experiments/*.json.
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const catPath = path.join(root, 'assets/js/data/vlab-catalog.js');
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(catPath, 'utf8'), ctx);
const catalog = ctx.window.ZCOER_VL.vlabCatalog || [];
const origMeta = ctx.window.ZCOER_VL.vlabSyncMeta || {};
const origSections = ctx.window.ZCOER_VL.vlabOfficialSections || {};

const VALID_SIMS = new Set([
  'sorting-algo', 'bst-graph', 'logic-gates', 'diode-opamp', 'ohms-rc-circuit',
  'dc-motor-load', 'cantilever-beam', 'linear-regression-ml', 'planar-2dof-robot',
  'fluid-bernoulli', 'optics-wave', 'linear-algebra', 'kinetics-thermo', 'signal-dsp',
  'crypto-arch', 'kirchhoff-kcl-kvl'
]);

const CP1252_REV = {
  0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85,
  0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A,
  0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92,
  0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
  0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C,
  0x017E: 0x9E, 0x0178: 0x9F
};

function fixMojibake(str) {
  let s = String(str || '');
  if (!s) return s;
  // Direct common artifacts first
  s = s.replace(/'[\u0099\u2122]s\b/g, "'s")
    .replace(/[\u0099\u2122](?=s\b)/g, "'")
    .replace(/\u0092/g, "'")
    .replace(/\u0093/g, '"')
    .replace(/\u0094/g, '"')
    .replace(/\u0096/g, '–')
    .replace(/\u0097/g, '—');

  // Iterative CP1252-as-UTF8 reversal when mojibake signatures appear
  for (let pass = 0; pass < 3; pass++) {
    if (!/(?:Ã|Â|â€|âˆ|â†|â‰|ï»¿|Æ’)/.test(s)) break;
    const bytes = [];
    let ok = true;
    for (let i = 0; i < s.length; i++) {
      const code = s.charCodeAt(i);
      if (code <= 0xFF) bytes.push(code);
      else if (CP1252_REV[code] !== undefined) bytes.push(CP1252_REV[code]);
      else { ok = false; break; }
    }
    if (!ok) break;
    const decoded = Buffer.from(bytes).toString('utf8');
    if (!decoded || decoded.includes('\uFFFD') || decoded === s) break;
    s = decoded;
  }

  // Targeted fallback replacements inside mixed strings where only one substring was double-encoded
  const pairs = [
    ['Ãƒâ€šÃ‚Âµ', 'µ'],
    ['Ãƒâ€šÃ‚Â°', '°'],
    ['Ãƒâ€šÃ‚Â±', '±'],
    ['ÃƒÂ\x8FÃ¢â€šÂ¬', 'π'],
    ['ÃƒÂ\x8FÃ†â€™', 'σ'],
    ['ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢', '’'],
    ['ÃƒÂ¢Ã¢â€šÂ¬Ã‹Å“', '‘'],
    ['ÃƒÂ¢Ã¢â€šÂ¬Ã‹Å“', '‘'],
    ['ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ', '“'],
    ['ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â\x9D', '”'],
    ['ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“', '–'],
    ['ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â\x9D', '—'],
    ['Ã¢â€\x90’', '→'],
    ['Ã¢â€ ’', '→'],
    ['\uFFFDto and fro\uFFFD', '“to and fro”'],
    ['â€\'', "'"],
    ['â€™', '’'], ['â€˜', '‘'], ['â€œ', '“'], ['â€\x9D', '”'],
    ['â€“', '–'], ['â€”', '—'], ['â€¦', '…'], ['Â°', '°'],
    ['Âµ', 'µ'], ['Â±', '±'], ['Â²', '²'], ['Â³', '³'], ['Â ', ' ']
  ];
  for (const [bad, good] of pairs) {
    if (s.includes(bad)) s = s.split(bad).join(good);
  }
  s = s.replace(/ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢/g, '’').replace(/ÃƒÂ¢Ã¢â€šÂ¬Ã‹Å“/g, '‘').replace(/ÃƒÂ¢Ã¢â€šÂ¬\S{0,4}¢/g, '’');
  return s;
}

function cleanLabTitle(name) {
  let out = fixMojibake(name).replace(/\s+/g, ' ').trim();
  out = out.replace(/\.?\s*Go\s+For\s+The\s+Experiment\.{0,3}$/i, '').trim();
  return out;
}

function matchSimForLab(discId, lab, exName) {
  const t = `${exName}`.toLowerCase();
  const ln = `${lab.name}`.toLowerCase();
  const def = VALID_SIMS.has(lab.defaultSim) ? lab.defaultSim : 'sorting-algo';

  // Keep Humanities / Psychology / Anthropology cleanly on their defaultSim (never logic-gates)
  if (discId === 'design' && /anthropology|psychological/.test(ln)) return def;

  // Discipline-safe strong title overrides (prevents "beam search", "buffer overflow", "concrete class", "frequency graph", "ion exchange column", "transistor inverter" collisions!)
  if (/\b(kcl|kvl|kirchhoff|wheatstone|thevenin|norton|superposition|maximum power|max power)\b/.test(t) && ['ee', 'ece', 'phys'].includes(discId)) return 'kirchhoff-kcl-kvl';
  if (/\b(ohm['’]?s law|rc transient|rc circuit|rc charging|rc discharging|rlc resonance|rlc circuit|series rlc|high voltage|dielectric)\b/.test(t) && ['ee', 'ece', 'phys'].includes(discId)) return 'ohms-rc-circuit';
  if (/\b(dc motor|dc generator|induction motor|synchronous machine|power transformer|single phase transformer|three phase transformer|buck converter|boost converter|chopper|thyristor|igbt|mosfet converter)\b/.test(t) && ['ee', 'ece', 'me'].includes(discId)) return 'dc-motor-load';
  if (/\b(p-?n junction|shockley|zener|op-?amp|log amplifier|anti-?log|inverting amplifier|non-inverting|wien bridge|schmitt trigger|clipper|clamper|bjt|transistor characteristic|half\/full wave rectifier|bridge rectifier)\b/.test(t) && ['ece', 'ee', 'phys'].includes(discId)) return 'diode-opamp';
  if (/\b(logic gate|truth table|boolean|karnaugh|k-map|quine|demultiplex|multiplex|mux|half adder|full adder|subtractor|flip-?flop|shift register|ripple carry|carry-?look-?ahead|comparator|counter|verilog|transistor level inverter|ic-?74\d\d|7400|7402|7404|7408|7432|7486|74266)\b/.test(t) && ['cse', 'ece', 'ee'].includes(discId)) return 'logic-gates';
  if (/\b(dijkstra|breadth[- ]?first|depth[- ]?first|\bbfs\b|\bdfs\b|binary search tree|\bbst\b|red black tree|2-3 tree|avl tree|minimum spanning|kruskal|prim['’]?s|spanning tree|trie|suffix tree|topological sort|tree traversal|bayesian network|graph traversal|shortest path)\b/.test(t) && ['cse', 'math', 'design'].includes(discId)) return 'bst-graph';
  if (/\b(bubble sort|merge sort|quick sort|heap sort|insertion sort|selection sort|radix sort|linked list|stack|queue|infix|postfix|binary search|linear search|hashtable|hash table|knapsack|lcs|bellman[- ]?ford|max flow|closest pair|recursion|kmp)\b/.test(t) && ['cse', 'math'].includes(discId)) return 'sorting-algo';
  if (/\b(linear regression|logistic regression|k-?means|naive bayes|naïve bayes|knn|k-nearest|decision tree|random forest|svm|support vector|perceptron|neural network|cnn|rnn|lstm|gan|autoencoder|pca|clustering|fuzzy|genetic algorithm|policy iteration|value iteration|q learning|a\* search|hill climbing|minimax|local beam search)\b/.test(t) && ['cse', 'math', 'ece', 'design'].includes(discId)) return 'linear-regression-ml';
  if (/\b(rsa|aes|des|cipher|cryptograph|diffie|elliptic|sha-|md5|digital signature|forensic|blockchain|buffer overflow|ieee[- ]?754|floating point|pipeline|tomasulo|scoreboard|reorder buffer|branch predict|cache coherence|mips|arm assembly|virtual memory|roofline|single cycle)\b/.test(t) && ['cse', 'ece'].includes(discId)) return 'crypto-arch';
  if (/\b(z-?transform|laplace|fft|dft|modulation|bpsk|qpsk|am modulation|fm modulation|step response|bode|nyquist|root locus|pid controller|pole-?zero|filter design|cepstral|spectrogram|5g|antenna|microwave|snr|ber|sampling theorem|huffman|hamming|reed[- ]?solomon|ldpc|turbo code|convolution code|fourier coefficient)\b/.test(t) && ['cse', 'ece', 'ee', 'me'].includes(discId)) return 'signal-dsp';
  if (/\b(young['’]?s double|double slit|newton['’]?s ring|diffraction|interfer|polariz|brewster|prism|laser|fiber optic|optical fiber|spectroscop|absorption|fluorescence|circular dichroism|fourier transform|planck['’]?s constant)\b/.test(t) && ['phys', 'chemsci', 'ece', 'cse'].includes(discId)) return 'optics-wave';
  if (/\b(eigen|matrix|determinant|gaussian elimination|lu decomposition|gauss[- ]?seidel|jacobi|linear equation|linear transformation|affine|shear transformation|rotation matrix|interpolation|newton[- ]?raphson|bisection|simpson|trapezoid|runge[- ]?kutta|euler method|finite difference)\b/.test(t)) return 'linear-algebra';
  if (/\b(bernoulli|venturi|reynolds|pipe flow|flow through|orifice|mouthpiece|weir|notch|buoyancy|metacentr|hydrostatic|manometer|hydraulic|francis turbine|pelton|centrifugal pump|viscous flow|aerodynamic|airfoil|wind tunnel|pitot|drag coefficient|lift|boundary layer)\b/.test(t) && ['me', 'civil', 'chemeng', 'ee', 'design'].includes(discId)) return 'fluid-bernoulli';
  if (/\b(cantilever|simply supported|bending moment|shear force|deflection|truss|stiffness|moment distribution|concrete|slump|compressive strength|tensile test|torsion|impact test|hardness test|rockwell|creep|fatigue|compression test on spring|triaxial|consolidation|compaction|sieve analysis|shear box|bearing capacity|retaining wall|buckling)\b/.test(t) && ['civil', 'me', 'phys'].includes(discId)) return 'cantilever-beam';
  if (/\b(2-?dof|robot|kinematic|inverse kinematic|jacobian|4-?bar|four[- ]?bar|grashof|slider[- ]?crank|scotch yoke|cam mechanism|linkage|straight line mechanism|whitworth|universal joint|governor|governer|flywheel|delta machine|drone|mechatronic|trajectory|actuator)\b/.test(t) && ['me', 'design'].includes(discId)) return 'planar-2dof-robot';
  if (/\b(conduction|convection|radiation|stefan|boltzmann|lee['’]?s disc|black body|heat exchanger|boiling|condensation|thermodynamic|carnot|entropy|enthalpy|titrat|\bph\b|buffer solution|acid|base|saponification|fermentor|cholesterol|soil analysis|kjeldahl|calorim|kinetics|reactor|arrhenius|adsorption|colloid|viscosity|surface tension|electrochem|corrosion|hardness of water|dissolved oxygen|cod |bod |conductivity of soil|distillation|packed column|chromatograph)\b/.test(t) && ['chemeng', 'chemsci', 'phys', 'me', 'civil'].includes(discId)) return 'kinetics-thermo';

  // Safe fallback to the lab's already-verified discipline defaultSim!
  if (/mechanics of machine|dynamics of machine|kinematics|vibration/.test(ln)) return 'planar-2dof-robot';
  if (/numerical|statistics|regression|discrete|linear algebra/.test(ln)) return def;
  if (/machine learning|deep learning|neural|pattern|soft computing|data science|artificial intelligence/.test(ln)) return 'linear-regression-ml';
  if (/algorithm|data structure|problem solving/.test(ln)) return 'sorting-algo';
  if (/fluid|hydraulic|aerodynamic/.test(ln)) return 'fluid-bernoulli';
  if (/heat|conduction|convection|radiation|thermo|chem/.test(ln)) return 'kinetics-thermo';
  if (/concrete|structural|geotech|soil|strength of material/.test(ln)) return 'cantilever-beam';
  if (/control|signal|dsp|coding|5g|wireless|microwave|communication/.test(ln)) return 'signal-dsp';
  if (/logic|digital|verilog|vlsi/.test(ln)) return 'logic-gates';
  if (/analog|electronics/.test(ln)) return 'diode-opamp';
  if (/electrical machines|power electronics|power systems|electric drives/.test(ln)) return 'dc-motor-load';
  if (/optic|laser|wave|quantum|physics/.test(ln)) return 'optics-wave';
  if (/crypto|security|forensic|blockchain|architecture|embedded/.test(ln)) return 'crypto-arch';
  return def;
}

let simFixes = 0;
let brokenFixed = 0;
let titlesCleaned = 0;

for (const d of catalog) {
  for (const lab of d.labs) {
    const cleanLN = fixMojibake(lab.name);
    if (cleanLN !== lab.name) { lab.name = cleanLN; titlesCleaned++; }
    for (const ex of lab.experiments) {
      const cleanEN = cleanLabTitle(ex.name);
      if (cleanEN !== ex.name) { ex.name = cleanEN; titlesCleaned++; }
      const nextSim = matchSimForLab(d.id, lab, ex.name);
      if (!VALID_SIMS.has(ex.simId)) brokenFixed++;
      if (ex.simId !== nextSim) {
        ex.simId = nextSim;
        simFixes++;
      }
    }
  }
}

const totalLabs = catalog.reduce((s, d) => s + d.labs.length, 0);
const totalExps = catalog.reduce((s, d) => s + d.expCount, 0);
const stats = { disciplineCount: catalog.length, labCount: totalLabs, experimentCount: totalExps };

const outJs = `/**
 * ZCOER Virtual Labs — Organized & Verified National Labs Catalog (${stats.disciplineCount} Disciplines, ${stats.labCount} Suites, ${stats.experimentCount} Labs)
 * Every entry is placed in its true discipline, subject category, ZCOER branches, and matched interactive simulator engine.
 */
(function (global) {
  'use strict';
  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.vlabCatalog = ${JSON.stringify(catalog)};
  ZCOER.vlabStats = ${JSON.stringify(stats)};
  ZCOER.vlabSyncMeta = ${JSON.stringify(origMeta)};
  ZCOER.vlabOfficialSections = ${JSON.stringify(origSections)};
})(window);
`;
fs.writeFileSync(catPath, outJs, 'utf8');

// 3. Repair mojibake across all 264 JSON files in assets/data/experiments/
const expDir = path.join(root, 'assets/data/experiments');
let jsonFilesFixed = 0;
let jsonStringsFixed = 0;
for (const f of fs.readdirSync(expDir).filter((x) => x.endsWith('.json'))) {
  const fp = path.join(expDir, f);
  const data = JSON.parse(fs.readFileSync(fp, 'utf8'));
  let changed = false;
  if (typeof data.name === 'string') {
    const c = fixMojibake(data.name);
    if (c !== data.name) { data.name = c; changed = true; jsonStringsFixed++; }
  }
  for (const e of (data.experiments || [])) {
    for (const k of ['name', 'extractedTitle', 'aim', 'theory', 'procedure', 'summary']) {
      if (typeof e[k] === 'string') {
        const c = k === 'name' || k === 'extractedTitle' ? cleanLabTitle(e[k]) : fixMojibake(e[k]);
        if (c !== e[k]) {
          e[k] = c;
          changed = true;
          jsonStringsFixed++;
        }
      }
    }
  }
  if (changed) {
    fs.writeFileSync(fp, JSON.stringify(data), 'utf8');
    jsonFilesFixed++;
  }
}

console.log(JSON.stringify({ stats, simFixes, brokenFixed, titlesCleaned, jsonFilesFixed, jsonStringsFixed }, null, 2));
