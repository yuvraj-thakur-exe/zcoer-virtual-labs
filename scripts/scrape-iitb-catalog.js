/**
 * ZCOER Virtual Labs — Open IITB Virtual Labs Catalog Scraper & Merger
 * Scrapes https://iitb.vlabs.co.in/ (excel_to_json.json, discipline.html, index.html),
 * cleans broken/undefined entries, maps PICs & offline simulator IDs, and updates
 * assets/js/data/vlab-catalog.js + data/iitb-scraped.json.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CATALOG_JS = path.join(ROOT, 'assets', 'js', 'data', 'vlab-catalog.js');
const SCRAPED_JSON = path.join(ROOT, 'data', 'iitb-scraped.json');

const IITB_BASE = 'https://iitb.vlabs.co.in';

const DISC_MAP = {
  'electronics & communications': 'ece',
  'computer science & engineering': 'cse',
  'electrical engineering': 'ee',
  'mechanical engineering': 'me',
  'chemical engineering': 'chemeng',
  'biotechnology and biomedical engineering': 'bio',
  'biotechnology & biomedical engineering': 'bio',
  'civil engineering': 'civil',
  'physical sciences': 'phys',
  'chemical sciences': 'chemsci',
  mathematics: 'math',
  'design engineering': 'design'
};

function normalizePic(rawPic, url) {
  const p = String(rawPic || '').trim();
  const u = String(url || '').toLowerCase();
  if (p && p.toLowerCase() !== 'virtual labs') {
    if (/amrita/i.test(p)) return 'Amrita Vishwa';
    if (/nit\s*k|nitk/i.test(p)) return 'NITK Surathkal';
    if (/coep/i.test(p)) return 'COEP Pune';
    if (/dayalbagh|dei/i.test(p)) return 'Dayalbagh';
    return p;
  }
  if (u.includes('-iiith.')) return 'IIIT Hyderabad';
  if (u.includes('-iitb.')) return 'IIT Bombay';
  if (u.includes('-iitd.')) return 'IIT Delhi';
  if (u.includes('-iitkgp.')) return 'IIT Kharagpur';
  if (u.includes('-iitr.')) return 'IIT Roorkee';
  if (u.includes('-iitk.')) return 'IIT Kanpur';
  if (u.includes('-iitg.')) return 'IIT Guwahati';
  if (u.includes('-nitk.')) return 'NITK Surathkal';
  if (u.includes('-coep.')) return 'COEP Pune';
  if (u.includes('-dei.')) return 'Dayalbagh';
  if (u.includes('-amrt.') || u.includes('-au.') || u.includes('biotech01')) return 'Amrita Vishwa';
  return 'IIT Bombay';
}

const ALLOWED_SIMS = {
  ece: new Set(['logic-gates', 'diode-opamp', 'ohms-rc-circuit', 'kirchhoff-kcl-kvl', 'signal-dsp', 'crypto-arch', 'bst-graph', 'optics-wave']),
  cse: new Set(['sorting-algo', 'bst-graph', 'crypto-arch', 'linear-regression-ml', 'logic-gates', 'linear-algebra', 'signal-dsp']),
  ee:  new Set(['kirchhoff-kcl-kvl', 'ohms-rc-circuit', 'dc-motor-load', 'diode-opamp', 'logic-gates', 'signal-dsp']),
  me:  new Set(['cantilever-beam', 'fluid-bernoulli', 'planar-2dof-robot', 'kinetics-thermo', 'signal-dsp', 'linear-algebra']),
  civil: new Set(['cantilever-beam', 'fluid-bernoulli', 'linear-algebra']),
  chemeng: new Set(['kinetics-thermo', 'fluid-bernoulli', 'biotech-kinetics', 'optics-wave', 'linear-algebra']),
  bio: new Set(['biotech-kinetics', 'kinetics-thermo', 'signal-dsp', 'optics-wave', 'linear-regression-ml']),
  phys: new Set(['optics-wave', 'ohms-rc-circuit', 'kirchhoff-kcl-kvl', 'diode-opamp', 'kinetics-thermo', 'cantilever-beam', 'planar-2dof-robot', 'signal-dsp']),
  chemsci: new Set(['kinetics-thermo', 'optics-wave', 'biotech-kinetics', 'linear-algebra']),
  math: new Set(['linear-algebra', 'linear-regression-ml', 'bst-graph', 'sorting-algo']),
  design: new Set(['linear-regression-ml', 'planar-2dof-robot', 'linear-algebra', 'logic-gates', 'sorting-algo'])
};

function inferSimId(discId, labName, expName) {
  const txt = `${labName} ${expName}`.toLowerCase();
  const allow = ALLOWED_SIMS[discId] || new Set();
  const pick = (candidate, fallback) => (allow.has(candidate) ? candidate : fallback);

  if (discId === 'ece') {
    if (/(topolog|routing|packet switch|computer network)/.test(txt)) return 'bst-graph';
    if (/(adaptive signal|analog and digital comm|5g core|biomedical signal|speech|digital signal processing|signals and systems|wireless comm|modern coding|error correcting|probability and random)/.test(txt) && !/(binary-to-gray|gray-to-binary)/.test(txt)) return 'signal-dsp';
    if (/(kcl|kvl|kirchhoff|wheatstone|thevenin|norton)/.test(txt)) return 'kirchhoff-kcl-kvl';
    if (/(voltage comparator|anti-?log|log and antilog|rectif|diode|zener|op-amp|opamp|operational amplifier|transistor|bjt|mosfet|jfet|thyristor|scr|voltage regulator|regulated power supply|voltage to current|sawtooth|oscillator|wien bridge|oscilloscope|function generator|cs amplifier|ce amplifier|astable|monostable|555 timer|schmitt|analog to digital|digital to analog|dac\b|adc\b|active filter)/.test(txt)) return 'diode-opamp';
    if (/(\bmux\b|\bdemux\b|multiplexer|demultiplexer|half adder|full adder|half and full|subtractor|flip.?flop|latch|7-segment|logic gate|and gate|or gate|not gate|nand|nor\b|xor|xnor|encoder|decoder|parity|shift register|de-?morgan|digital comparator|combinational|boolean|car wiper|water level|seat belt|electronic lock|fire and burglar|familiarisation.*bread board|familiarization of ic)/.test(txt)) return 'logic-gates';
    if (/(ohm|rc frequency|rc differentiator|rlc|resistor|capacitor|inductor|breadboard|impedance|black box)/.test(txt)) return 'ohms-rc-circuit';
    if (/(8051|pic microcontroller|embedded system|verilog|crypt|cipher|pn sequence|alu\b|delay generation|io interfacing)/.test(txt)) return 'crypto-arch';
    if (/(biomed|ecg|eeg|emg|modulation|ask\b|fsk\b|psk\b|bpsk|arq|line encoding|channel|spectrum|fourier|sampling|quantiz|dft|fir|iir|compand|lti|convolution|protocol)/.test(txt)) return 'signal-dsp';
    if (/(optic|laser|fiber|photonic|waveguide)/.test(txt)) return 'optics-wave';
    return 'logic-gates';
  }

  if (discId === 'cse') {
    if (/(speech|audio|spectrum|formant|fourier transform|signal processing|ssp)/.test(txt)) return 'signal-dsp';
    if (/(neural|perceptron|hopfield|som|self organizing|machine learning|deep learning|fuzzy|soft computing|clustering|data science|pattern recognition|ai |classification|regression|genetic algorithm|segmentation)/.test(txt)) return 'linear-regression-ml';
    if (/(matrix|affine|image arithmetic|histogram|point operation|neighbourhood|eigen|vector|linear)/.test(txt)) return 'linear-algebra';
    if (/(crypt|cipher|aes|des|rsa|hash|signature|diffie|otp|one-time|mac |security|forensic|blockchain|ieee|float|integer representation|virtual memory|mips|arm |cpu|assembly|computer architecture|pipeline|hazard|instruction|scheduling|superscalar|tomasulo|scoreboard|cache)/.test(txt)) return 'crypto-arch';
    if (/(coa|computer organisation|computer organization|adder|ripple carry|carry-look|wallace|karnaugh|quine|flip flop|counter|alu|logic|boolean)/.test(txt)) return 'logic-gates';
    if (/(graph|dijkstra|bfs|dfs|breadth|depth|tree|bst|red black|2-3 tree|tries|suffix|spanning|topological|network|parse|pos tag|chunking|automata|dfa|nfa|turing|distributed|routing)/.test(txt)) return 'bst-graph';
    return 'sorting-algo';
  }

  if (discId === 'ee') {
    if (/(motor|generator|transformer|induction|synchronous|torque|machine|drive|traction|alternator|swing|power plant)/.test(txt)) return 'dc-motor-load';
    if (/(rectif|chopper|inverter|thyristor|scr|triac|igbt|mosfet|bjt|op-amp|opamp|diode)/.test(txt)) return 'diode-opamp';
    if (/(control|bode|nyquist|pid|plc|scada|substation|step response|compensator|stability|relay)/.test(txt)) return 'signal-dsp';
    if (/(logic|digital|microprocessor|gate|binary)/.test(txt)) return 'logic-gates';
    if (/(rc |rlc|resonance|ac |phasor|capacitor|inductor|impedance|filter|impulse|high voltage)/.test(txt)) return 'ohms-rc-circuit';
    return 'kirchhoff-kcl-kvl';
  }

  if (discId === 'me') {
    if (/(robot|kinematic|4-bar|four bar|linkage|balancing|dynamics of machine|gyroscope|cam|follower|governor|mechanism|cnc|automation|mechatronic)/.test(txt)) return 'planar-2dof-robot';
    if (/(fluid|bernoulli|venturi|hydraulic|turbine|pump|aerodynamic|pipe|flow|reynolds|orifice|mach|nozzle)/.test(txt)) return 'fluid-bernoulli';
    if (/(thermo|heat|thermal|refrigeration|ic engine|carnot|rankine|boiler|conduction|convection|radiation|enthalpy)/.test(txt)) return 'kinetics-thermo';
    if (/(vibration|modal|frequency response|natural frequency|damping|control)/.test(txt)) return 'signal-dsp';
    return 'cantilever-beam';
  }

  if (discId === 'civil') {
    if (/(fluid|hydraulic|hydrology|flow|venturi|reynolds|open channel|weir|notch|pipe|wastewater|discharge|pump|runoff)/.test(txt)) return 'fluid-bernoulli';
    if (/(survey|geomatics|triangulation|matrix|stiffness|coordinate)/.test(txt)) return 'linear-algebra';
    return 'cantilever-beam';
  }

  if (discId === 'chemeng') {
    if (/(fluid|flow|venturi|reynolds|pipe|orifice|packed bed|fluidized|filtration|centrifug|transport)/.test(txt)) return 'fluid-bernoulli';
    if (/(biochem|enzyme|ferment|bioreactor|microb)/.test(txt)) return 'biotech-kinetics';
    if (/(spectro|absorbance|uv-vis|colorimet|refract)/.test(txt)) return 'optics-wave';
    return 'kinetics-thermo';
  }

  if (discId === 'bio') {
    if (/(signal|ecg|eeg|emg|nerve|action potential|hodgkin|patch clamp)/.test(txt)) return 'signal-dsp';
    if (/(spectro|microscop|fluorescen|optical|diffraction|beer|absorbance)/.test(txt)) return 'optics-wave';
    if (/(ph |buffer|titrat|calorimet|thermo)/.test(txt)) return 'kinetics-thermo';
    return 'biotech-kinetics';
  }

  if (discId === 'phys') {
    if (/(diode|transistor|zener|hall effect|semiconductor|solar cell|photoelectric|iv char)/.test(txt)) return 'diode-opamp';
    if (/(kcl|kvl|wheatstone|bridge|potentiometer|carey foster)/.test(txt)) return 'kirchhoff-kcl-kvl';
    if (/(ohm|rc |rlc|resonance|ac |inductance|capacitance|solenoid|magnetic)/.test(txt)) return 'ohms-rc-circuit';
    if (/(heat|thermo|stefan|blackbody|boltzmann|calorimet|cooling)/.test(txt)) return 'kinetics-thermo';
    if (/(young|elastic|modulus|torsion|cantilever|beam|bending)/.test(txt)) return 'cantilever-beam';
    if (/(pendulum|mechanics|rotation|moment of inertia|motion)/.test(txt)) return 'planar-2dof-robot';
    return 'optics-wave';
  }

  if (discId === 'chemsci') {
    if (/(spectro|uv|ir |nmr|polarimet|absorbance|fluor)/.test(txt)) return 'optics-wave';
    if (/(protein|lipid|enzyme|fat|oil|casein|milk|biomolecul)/.test(txt)) return 'biotech-kinetics';
    return 'kinetics-thermo';
  }

  if (discId === 'math') {
    if (/(graph|path|tree|discrete)/.test(txt)) return 'bst-graph';
    if (/(probab|stat|regression|least square|curve)/.test(txt)) return 'linear-regression-ml';
    if (/(sort|search|complexity|recursion|numerical method)/.test(txt)) return 'sorting-algo';
    return 'linear-algebra';
  }

  if (discId === 'design') {
    if (/(robot|mechanism|linkage|gear|actuator|kinematic)/.test(txt)) return 'planar-2dof-robot';
    if (/(panel|remote|hardware|button|logic|embed)/.test(txt)) return 'logic-gates';
    if (/(matrix|transform|projection|cad|geom)/.test(txt)) return 'linear-algebra';
    return pick('linear-regression-ml', 'linear-algebra');
  }

  return 'sorting-algo';
}

function slugify(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 56);
}

function stripTags(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractOfficialSections(indexHtml, discHtml) {
  const disciplines = [];
  const optRe = /<option[^>]*value="([^"]+)"[^>]*>([\s\S]*?)<\/option>/gi;
  let m;
  while ((m = optRe.exec(discHtml)) !== null) {
    const label = stripTags(m[2]);
    if (label && label.toLowerCase() !== 'all') disciplines.push(label);
  }

  const parsed = {};
  const blockRe = /<div class="ud-about-content">\s*<h2 class="tag">([\s\S]*?)<\/h2>([\s\S]*?)<\/div>\s*<\/div>/gi;
  let bm;
  while ((bm = blockRe.exec(indexHtml)) !== null) {
    const title = stripTags(bm[1]).toLowerCase();
    const body = stripTags(bm[2].replace(/<a[^>]*id="about-read-more"[\s\S]*?<\/a>/gi, ''));
    if (!body) continue;
    if (title.includes('virtual labs')) parsed.overview = body;
    else if (title.includes('salient')) parsed.features = body;
    else if (title.includes('objectives')) parsed.objectives = body;
    else if (title.includes('philosophy')) parsed.philosophy = body;
  }

  return {
    scrapedDisciplines: Array.from(new Set(disciplines)),
    overview: parsed.overview || '',
    features: parsed.features || '',
    objectives: parsed.objectives || '',
    philosophy: parsed.philosophy || ''
  };
}

function loadExistingCatalog() {
  const vm = require('vm');
  const code = fs.readFileSync(CATALOG_JS, 'utf8');
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox);
  const z = sandbox.window.ZCOER_VL || {};
  return {
    catalog: Array.isArray(z.vlabCatalog) ? z.vlabCatalog : []
  };
}

function mergeCatalogData(rawRows, sectionsInput, sourceMode) {
  const validRows = (rawRows || []).filter((r) => {
    const expName = String(r.ExperimentName || '').trim();
    const labName = String(r.LabName || '').trim();
    const expUrl = String(r.ExperimentURL || '').trim();
    if (!expName || !labName) return false;
    if (/^undefined$/i.test(expName) || /^undefined$/i.test(expUrl) || /page not found/i.test(String(r.LabURL || ''))) return false;
    return true;
  });

  const sections = (sectionsInput && Object.keys(sectionsInput).length)
    ? sectionsInput
    : (fs.existsSync(SCRAPED_JSON) ? (JSON.parse(fs.readFileSync(SCRAPED_JSON, 'utf8')).sections || {}) : {});

  const { catalog } = loadExistingCatalog();
  const discById = new Map(catalog.map((d) => [d.id, d]));

  const existingExpUrls = new Set();
  const existingExpKeys = new Set();
  for (const d of catalog) {
    for (const l of d.labs) {
      l.pic = normalizePic(l.pic, l.labUrl);
      l.defaultSim = inferSimId(d.id, l.name, l.name);
      for (const e of l.experiments) {
        e.simId = inferSimId(d.id, l.name, e.name);
        if (e.url) existingExpUrls.add(e.url.replace(/\/+$/, '').toLowerCase());
        existingExpKeys.add(`${l.name.toLowerCase()}::${e.name.toLowerCase()}`);
      }
    }
  }

  let addedLabs = 0;
  let addedExps = 0;

  for (const row of validRows) {
    const dKey = String(row.DisciplineName || '').trim().toLowerCase();
    const discId = DISC_MAP[dKey];
    const disc = discById.get(discId);
    if (!disc) continue;

    const cleanLabName = String(row.LabName).trim();
    const cleanLabUrl = String(row.LabURL || disc.url).trim();
    const cleanExpName = String(row.ExperimentName).trim();
    const cleanExpUrl = String(row.ExperimentURL || cleanLabUrl).trim();
    const normExpUrl = cleanExpUrl.replace(/\/+$/, '').toLowerCase();
    const key = `${cleanLabName.toLowerCase()}::${cleanExpName.toLowerCase()}`;

    if (existingExpUrls.has(normExpUrl) || existingExpKeys.has(key)) continue;

    const stripNew = (s) => s.toLowerCase().replace(/\s*\(new\)\s*/g, '').trim();
    let lab = disc.labs.find((l) => stripNew(l.name) === stripNew(cleanLabName) || l.labUrl.replace(/\/+$/, '').toLowerCase() === cleanLabUrl.replace(/\/+$/, '').toLowerCase());
    if (!lab) {
      lab = {
        id: `${disc.id}-${slugify(cleanLabName)}`,
        name: cleanLabName,
        labUrl: cleanLabUrl,
        pic: normalizePic(row.PIC, cleanLabUrl),
        disciplineId: disc.id,
        disciplineName: disc.name,
        defaultSim: inferSimId(disc.id, cleanLabName, cleanExpName),
        experiments: []
      };
      disc.labs.push(lab);
      addedLabs++;
    } else if (!lab.pic || lab.pic === 'Virtual Labs') {
      lab.pic = normalizePic(row.PIC, cleanLabUrl);
    }

    lab.experiments.push({
      id: `${lab.id}__${lab.experiments.length + 1}`,
      name: cleanExpName,
      url: cleanExpUrl,
      simId: inferSimId(disc.id, lab.name, cleanExpName),
      localRepo: null
    });
    existingExpUrls.add(normExpUrl);
    existingExpKeys.add(key);
    addedExps++;
  }

  let totalLabs = 0;
  let totalExps = 0;
  for (const d of catalog) {
    d.labs.sort((a, b) => a.name.localeCompare(b.name));
    d.labCount = d.labs.length;
    d.expCount = d.labs.reduce((acc, l) => acc + l.experiments.length, 0);
    totalLabs += d.labCount;
    totalExps += d.expCount;
  }

  const stats = {
    disciplineCount: catalog.length,
    labCount: totalLabs,
    experimentCount: totalExps
  };

  const syncMeta = {
    sourceUrl: IITB_BASE,
    sourceMode: sourceMode || 'live-http',
    lastScrapedAt: new Date().toISOString(),
    scrapedRawCount: (rawRows || []).length,
    scrapedValidCount: validRows.length,
    skippedInvalidCount: (rawRows || []).length - validRows.length,
    addedLabs,
    addedExps
  };

  fs.mkdirSync(path.dirname(SCRAPED_JSON), { recursive: true });
  fs.writeFileSync(SCRAPED_JSON, JSON.stringify({ syncMeta, sections, rows: validRows }, null, 2), 'utf8');

  const outJs = `/**\n * ZCOER Virtual Labs — Complete National MoE & IITB Virtual Labs Catalog\n * Offline Bundle: ${stats.disciplineCount} Disciplines, ${stats.labCount} Labs, ${stats.experimentCount} Experiments\n * Synced with open portal: ${IITB_BASE} (${syncMeta.lastScrapedAt})\n */\n(function (global) {\n  'use strict';\n  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});\n  ZCOER.vlabCatalog = ${JSON.stringify(catalog)};\n  ZCOER.vlabStats = ${JSON.stringify(stats)};\n  ZCOER.vlabSyncMeta = ${JSON.stringify(syncMeta)};\n  ZCOER.vlabOfficialSections = ${JSON.stringify(sections)};\n})(window);\n`;

  fs.writeFileSync(CATALOG_JS, outJs, 'utf8');
  return { stats, syncMeta, sections };
}

async function main() {
  console.log(`[IITB Scraper] Connecting to ${IITB_BASE} ...`);

  let rawRows = [];
  let indexHtml = '';
  let discHtml = '';
  let sourceMode = 'live-http';

  try {
    const [jsonRes, idxRes, dscRes] = await Promise.all([
      fetch(`${IITB_BASE}/excel_to_json.json`),
      fetch(`${IITB_BASE}/index.html`),
      fetch(`${IITB_BASE}/discipline.html`)
    ]);
    if (!jsonRes.ok) throw new Error(`HTTP ${jsonRes.status} from excel_to_json.json`);
    rawRows = await jsonRes.json();
    indexHtml = idxRes.ok ? await idxRes.text() : '';
    discHtml = dscRes.ok ? await dscRes.text() : '';
  } catch (err) {
    if (fs.existsSync(SCRAPED_JSON)) {
      console.warn(`[IITB Scraper] Offline fallback: using cached ${path.relative(ROOT, SCRAPED_JSON)} (${err.message})`);
      const cached = JSON.parse(fs.readFileSync(SCRAPED_JSON, 'utf8'));
      rawRows = cached.rows || [];
      sourceMode = 'offline-cache';
    } else {
      throw err;
    }
  }

  const sections = (indexHtml || discHtml) ? extractOfficialSections(indexHtml, discHtml) : {};
  const { stats, syncMeta } = mergeCatalogData(rawRows, sections, sourceMode);
  console.log(`[OK] Scraped ${syncMeta.scrapedValidCount} valid IITB rows (skipped ${syncMeta.skippedInvalidCount} broken rows) via ${syncMeta.sourceMode}.`);
  console.log(`[OK] Added ${syncMeta.addedLabs} new labs, ${syncMeta.addedExps} new experiments. Totals: ${stats.disciplineCount} disciplines, ${stats.labCount} labs, ${stats.experimentCount} experiments.`);
  console.log(`[OK] Saved snapshot to data/iitb-scraped.json & rebuilt assets/js/data/vlab-catalog.js.`);
}

module.exports = { mergeCatalogData, extractOfficialSections, inferSimId, normalizePic };

if (require.main === module) {
  main().catch((err) => {
    console.error('[ERR] IITB scrape failed:', err);
    process.exit(1);
  });
}
