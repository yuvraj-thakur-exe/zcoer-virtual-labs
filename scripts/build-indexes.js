/**
 * ZCOER Virtual Labs — Compact Search Index Builder & Stats Normalizer
 * Generates ultra-lean assets/data/labs-index.json (~300 KB raw / ~55 KB gzipped) so Home,
 * Directory, and Ctrl+K Search run client-side from IndexedDB with zero blocking JS payloads.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const rootDir = path.resolve(__dirname, '..');
const dataJsDir = path.join(rootDir, 'assets', 'js', 'data');
const outPath = path.join(rootDir, 'assets', 'data', 'labs-index.json');

function buildLabsIndex() {
  const sandbox = { window: {}, console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  for (const file of ['curriculum.js', 'experiments.js', 'vlab-catalog.js', 'unified-labs.js']) {
    const src = fs.readFileSync(path.join(dataJsDir, file), 'utf8');
    vm.runInContext(src, sandbox, { filename: file });
  }

  const Z = sandbox.ZCOER_VL || {};
  const unified = typeof Z.getUnifiedLabs === 'function' ? Z.getUnifiedLabs() : null;
  if (!unified || !Array.isArray(unified.items)) {
    throw new Error('Failed to build unified labs registry');
  }

  const kindMap = { interactive: 0, institute: 1, consortium: 2 };
  const branches = unified.branches.map((b) => ({
    id: b.id,
    short: b.short,
    name: b.name,
    icon: b.icon,
    desc: b.desc
  }));
  const disciplines = unified.discOrder.map((id) => {
    const d = unified.discMeta[id];
    return { id: d.id, short: d.short, name: d.name, icon: d.icon, url: d.url || '' };
  });

  const catList = [];
  const catIdxMap = new Map();
  const getCatIdx = (cat) => {
    if (!catIdxMap.has(cat)) {
      catIdxMap.set(cat, catList.length);
      catList.push(cat);
    }
    return catIdxMap.get(cat);
  };

  const simList = [''];
  const simIdxMap = new Map([['', 0]]);
  const getSimIdx = (sim) => {
    const s = sim || '';
    if (!simIdxMap.has(s)) {
      simIdxMap.set(s, simList.length);
      simList.push(s);
    }
    return simIdxMap.get(s);
  };

  const groupIds = [];
  const groupIdxMap = new Map();
  const groups = {};
  unified.groups.forEach((g) => {
    const gi = groupIds.length;
    groupIds.push(g.id);
    groupIdxMap.set(g.id, gi);
    groups[g.id] = {
      n: g.name,
      p: g.pic,
      d: g.discId,
      c: getCatIdx(g.category),
      b: g.branches,
      s: getSimIdx(g.defaultSim),
      u: g.labUrl || ''
    };
  });

  // Ultra-lean tuple format:
  // For grouped consortium items (98%): [name, groupIdx, urlPathOrFull, simIdx, localRepo]
  // For standalone (interactive / institute): [id, name, groupName, desc, discId, catIdx, branches, pic, kindCode, simIdx, localRepo, officialUrl]
  const items = unified.items.map((it) => {
    if (groupIdxMap.has(it.groupId) && it.kind === 'consortium') {
      const grp = groups[it.groupId];
      const base = (grp.u || '').replace(/\/+$/, '');
      let relUrl = it.officialUrl || '';
      if (base && relUrl.startsWith(base)) {
        relUrl = '^' + relUrl.slice(base.length);
      }
      return [it.name, groupIdxMap.get(it.groupId), relUrl, getSimIdx(it.simId), it.localRepo || ''];
    }
    return [
      it.id,
      it.name,
      it.groupName,
      it.desc || '',
      it.discId,
      getCatIdx(it.category),
      it.branches,
      it.pic,
      kindMap[it.kind] ?? 2,
      getSimIdx(it.simId),
      it.localRepo || '',
      it.officialUrl || ''
    ];
  });

  const payload = {
    v: 3,
    stats: unified.stats,
    branches,
    disciplines,
    categories: catList,
    sims: simList,
    groupIds,
    groups,
    items
  };

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(payload));
  const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
  console.log(`[OK] Built assets/data/labs-index.json (${items.length} entries, ${unified.stats.suiteCount} suites, ${kb} KB raw)`);
  return payload;
}

if (require.main === module) {
  buildLabsIndex();
}

module.exports = { buildLabsIndex };
