/**
 * ZCOER Virtual Labs — Full Open Webpages, 306 Labs & 2,750+ Experiments Offline Mirror Downloader
 * 1) Mirrors https://iitb.vlabs.co.in/ pages, assets & JSON into offline-mirror/iitb/
 * 2) Crawls all 306 lab portals concurrently to extract real Introduction,
 *    Objective, and metadata into offline-mirror/labs/ & assets/js/data/vlab-lab-details.js
 * 3) Crawls all valid experiment URLs across every discipline & lab into
 *    offline-mirror/experiments/<labId>.json & ZCOER.vlabExpDetails
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const CATALOG_JS = path.join(ROOT, 'assets', 'js', 'data', 'vlab-catalog.js');
const DETAILS_JS = path.join(ROOT, 'assets', 'js', 'data', 'vlab-lab-details.js');
const MIRROR_IITB = path.join(ROOT, 'offline-mirror', 'iitb');
const MIRROR_LABS = path.join(ROOT, 'offline-mirror', 'labs');
const MIRROR_EXP = path.join(ROOT, 'offline-mirror', 'experiments');
const MIRROR_INDEX = path.join(ROOT, 'offline-mirror', 'manifest.json');

const IITB_URLS = [
  ['https://iitb.vlabs.co.in/index.html', 'index.html'],
  ['https://iitb.vlabs.co.in/discipline.html', 'discipline.html'],
  ['https://iitb.vlabs.co.in/excel_to_json.json', 'excel_to_json.json'],
  ['https://iitb.vlabs.co.in/assets/js/main_ts/discipline.js', 'assets/discipline.js'],
  ['https://iitb.vlabs.co.in/assets/js/main_ts/script.js', 'assets/script.js'],
  ['https://iitb.vlabs.co.in/assets/css/custom_css/custom.css', 'assets/custom.css'],
  ['https://iitb.vlabs.co.in/assets/css/custom_css/header.css', 'assets/header.css'],
  ['https://iitb.vlabs.co.in/assets/css/custom_css/footer.css', 'assets/footer.css']
];

const IITB_DISCIPLINES = [
  ['Electronics_%26_Communications', 'discipline-ece.html'],
  ['Computer_Science_%26_Engineering', 'discipline-cse.html'],
  ['Electrical_Engineering', 'discipline-ee.html'],
  ['Mechanical_Engineering', 'discipline-me.html'],
  ['Chemical_Engineering', 'discipline-chemeng.html'],
  ['Biotechnology_and_Biomedical_Engineering', 'discipline-bio.html'],
  ['Civil_Engineering', 'discipline-civil.html'],
  ['Physical_Sciences', 'discipline-phys.html'],
  ['Chemical_Sciences', 'discipline-chemsci.html']
];

function cleanHtmlText(html) {
  let s = String(html || '');
  s = s.replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<div[^>]*id=["'](?:menu|popupMenu|headerNavbar)["'][\s\S]*?<\/div>/gi, ' ');

  // Prefer main content wrapper if present (Phase-3 / Bootstrap vlabs portals)
  const mainMatch = s.match(/<div[^>]*class=["'][^"']*vlabs-page-content[^"']*["'][^>]*>([\s\S]*)/i)
    || s.match(/<div[^>]*class=["'][^"']*(?:content-section|main-content|experiment)[^"']*["'][^>]*>([\s\S]*)/i);
  const region = mainMatch ? mainMatch[1].slice(0, 12000) : s;

  const paras = [];
  const pRe = /<(p|li|div)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = pRe.exec(region)) !== null) {
    const inner = m[2].replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/\s+/g, ' ').trim();
    if (inner.length < 32) continue;
    if (/^(HOME|PARTNERS|CONTACT|Introduction|Objective|List of experiments|Target Audience|Course Alignment|Feedback)\b/i.test(inner)) continue;
    if (/AGPL|Creative Commons|copyright|All Rights Reserved/i.test(inner)) continue;
    if (!paras.includes(inner)) paras.push(inner);
    if (paras.join(' ').length > 900) break;
  }
  return paras.join(' ').slice(0, 950).trim();
}

async function fetchTextSafe(url, timeoutMs = 4500) {
  const tryUrl = async (u) => {
    const res = await fetch(u, { signal: AbortSignal.timeout(timeoutMs), redirect: 'follow' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  };
  try {
    return await tryUrl(url);
  } catch (e) {
    if (url.startsWith('http://')) {
      return await tryUrl('https://' + url.slice(7));
    }
    throw e;
  }
}

function isValidExpUrl(u) {
  const s = String(u || '').trim();
  if (!/^https?:\/\/[a-z0-9.-]+/i.test(s)) return false;
  if (/page(%20|\s)not(%20|\s)found|\/undefined(\/|$)/i.test(s)) return false;
  return true;
}

function normalizeExpUrl(u) {
  return String(u || '').trim().replace(/\/+$/, '').toLowerCase();
}

function extractPageTitle(html) {
  const h1 = String(html || '').match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/i);
  const titleM = String(html || '').match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const raw = (h1 && h1[1]) || (titleM && titleM[1]) || '';
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .replace(/\s*[|\-–:]\s*Virtual Labs?.*$/i, '')
    .trim()
    .slice(0, 120);
}

async function fetchExperimentEntry(ex) {
  const url = String(ex.url || '').trim();
  if (!isValidExpUrl(url)) return null;

  let html = await fetchTextSafe(url, 2600).catch(() => '');
  let summary = cleanHtmlText(html);

  if (summary.length < 40) {
    const baseExp = url.replace(/\/index\.html$/i, '').replace(/\/+$/, '');
    const aimHtml = await fetchTextSafe(`${baseExp}/aim.html`, 2200).catch(() => '');
    if (aimHtml) {
      const aimSummary = cleanHtmlText(aimHtml);
      if (aimSummary.length > summary.length) summary = aimSummary;
      if (!html) html = aimHtml;
    }
  }

  if (!html && !summary) return null;
  const extractedTitle = extractPageTitle(html);
  return {
    id: ex.id,
    name: ex.name,
    url,
    extractedTitle: extractedTitle || ex.name,
    summary: summary ? summary.slice(0, 650) : '',
    downloadedAt: new Date().toISOString()
  };
}

async function fetchLabBundle(lab) {
  const base = String(lab.labUrl || '').replace(/\/+$/, '');
  if (!base.startsWith('http')) return null;

  let rootHtml = '';
  let introHtml = '';
  let objHtml = '';

  const baseRoot = /\/[^/]+\.html$/i.test(base) ? base.slice(0, base.lastIndexOf('/')) : base;

  const [rRoot, rIntro, rObj] = await Promise.allSettled([
    fetchTextSafe(lab.labUrl, 4500),
    fetchTextSafe(`${baseRoot}/Introduction.html`, 4500),
    fetchTextSafe(`${baseRoot}/Objective.html`, 4500)
  ]);

  if (rRoot.status === 'fulfilled') rootHtml = rRoot.value;
  if (rIntro.status === 'fulfilled') introHtml = rIntro.value;
  if (rObj.status === 'fulfilled') objHtml = rObj.value;

  if (!rootHtml && !introHtml && !objHtml) return null;

  const introText = cleanHtmlText(introHtml || rootHtml);
  const objText = cleanHtmlText(objHtml);

  const snapshot = {
    labId: lab.id,
    name: lab.name,
    disciplineId: lab.disciplineId,
    disciplineName: lab.disciplineName,
    pic: lab.pic,
    labUrl: lab.labUrl,
    introduction: introText || `${lab.name} virtual laboratory module coordinated by ${lab.pic} under MoE Virtual Labs.`,
    objective: objText || `Explore practical simulations and theoretical modeling for ${lab.name} (${lab.experiments.length} experiments).`,
    downloadedAt: new Date().toISOString()
  };

  fs.writeFileSync(path.join(MIRROR_LABS, `${lab.id}.json`), JSON.stringify(snapshot, null, 2), 'utf8');
  return snapshot;
}

async function main() {
  fs.mkdirSync(path.join(MIRROR_IITB, 'assets'), { recursive: true });
  fs.mkdirSync(MIRROR_LABS, { recursive: true });
  fs.mkdirSync(MIRROR_EXP, { recursive: true });

  console.log('[Mirror 1/3] Downloading IIT Bombay Virtual Labs core pages & discipline views ...');
  let iitbSaved = 0;
  for (const [url, relPath] of IITB_URLS) {
    try {
      const txt = await fetchTextSafe(url, 8000);
      fs.writeFileSync(path.join(MIRROR_IITB, relPath), txt, 'utf8');
      iitbSaved++;
    } catch (e) {
      console.warn(`  [skip] ${url}: ${e.message}`);
    }
  }
  for (const [qVal, fname] of IITB_DISCIPLINES) {
    try {
      const txt = await fetchTextSafe(`https://iitb.vlabs.co.in/discipline.html?discipline=${qVal}`, 8000);
      fs.writeFileSync(path.join(MIRROR_IITB, fname), txt, 'utf8');
      iitbSaved++;
    } catch (e) {
      console.warn(`  [skip] discipline ${qVal}: ${e.message}`);
    }
  }
  console.log(`[OK] Saved ${iitbSaved} IITB portal pages/assets to offline-mirror/iitb/.`);

  // Load 306 labs catalog
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(CATALOG_JS, 'utf8'), sandbox);
  const catalog = (sandbox.window.ZCOER_VL && sandbox.window.ZCOER_VL.vlabCatalog) || [];
  const allLabs = [];
  for (const d of catalog) {
    for (const l of d.labs) allLabs.push(l);
  }

  console.log(`[Mirror 2/3] Downloading Introduction & Objective pages across all ${allLabs.length} lab portals (concurrency: 20) ...`);
  const detailsMap = {};
  let cursor = 0;
  let okCount = 0;
  let failCount = 0;
  const CONCURRENCY = 20;

  async function worker() {
    while (cursor < allLabs.length) {
      const idx = cursor++;
      const lab = allLabs[idx];
      try {
        const snap = await fetchLabBundle(lab);
        if (snap) {
          detailsMap[lab.id] = { intro: snap.introduction, objective: snap.objective };
          okCount++;
        } else {
          // Load previously mirrored file if offline/unreachable right now
          const prevFile = path.join(MIRROR_LABS, `${lab.id}.json`);
          if (fs.existsSync(prevFile)) {
            const old = JSON.parse(fs.readFileSync(prevFile, 'utf8'));
            detailsMap[lab.id] = { intro: old.introduction, objective: old.objective };
            okCount++;
          } else {
            failCount++;
          }
        }
      } catch (_) {
        failCount++;
      }
      if ((idx + 1) % 60 === 0 || idx + 1 === allLabs.length) {
        console.log(`  Progress: ${idx + 1}/${allLabs.length} labs checked (${okCount} downloaded/cached, ${failCount} unreachable)`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  // Load any previously cached experiment mirrors per lab so offline runs keep data
  const expByLab = new Map();
  const cachedByNormUrl = new Map();
  for (const lab of allLabs) {
    const f = path.join(MIRROR_EXP, `${lab.id}.json`);
    if (fs.existsSync(f)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(f, 'utf8'));
        const list = Array.isArray(parsed.experiments) ? parsed.experiments : [];
        expByLab.set(lab.id, list);
        for (const item of list) {
          if (item && item.url) cachedByNormUrl.set(normalizeExpUrl(item.url), item);
        }
      } catch (_) {}
    }
  }

  // Build deduplicated valid experiment URL queue across all 306 labs
  const urlToTasks = new Map();
  let totalValidExps = 0;
  for (const lab of allLabs) {
    for (const ex of (lab.experiments || [])) {
      if (!isValidExpUrl(ex.url)) continue;
      totalValidExps++;
      const norm = normalizeExpUrl(ex.url);
      if (!urlToTasks.has(norm)) {
        urlToTasks.set(norm, { norm, ex, labs: [{ labId: lab.id, ex }] });
      } else {
        urlToTasks.get(norm).labs.push({ labId: lab.id, ex });
      }
    }
  }

  const uniqueTasks = Array.from(urlToTasks.values());
  console.log(`[Mirror 3/3] Downloading ${uniqueTasks.length} unique experiment URLs across ${totalValidExps} catalog experiments (concurrency: 40) ...`);
  const fetchedByNorm = new Map();
  let expCursor = 0;
  let expOk = 0;
  let expFail = 0;
  const EXP_CONCURRENCY = 40;

  async function expWorker() {
    while (expCursor < uniqueTasks.length) {
      const idx = expCursor++;
      const t = uniqueTasks[idx];
      try {
        const entry = await fetchExperimentEntry(t.ex);
        if (entry) {
          fetchedByNorm.set(t.norm, entry);
          expOk++;
        } else if (cachedByNormUrl.has(t.norm)) {
          fetchedByNorm.set(t.norm, cachedByNormUrl.get(t.norm));
          expOk++;
        } else {
          expFail++;
        }
      } catch (_) {
        if (cachedByNormUrl.has(t.norm)) {
          fetchedByNorm.set(t.norm, cachedByNormUrl.get(t.norm));
          expOk++;
        } else {
          expFail++;
        }
      }
      if ((idx + 1) % 300 === 0 || idx + 1 === uniqueTasks.length) {
        console.log(`  Experiments progress: ${idx + 1}/${uniqueTasks.length} URLs checked (${expOk} downloaded/cached, ${expFail} unreachable)`);
      }
    }
  }

  await Promise.all(Array.from({ length: EXP_CONCURRENCY }, () => expWorker()));

  const expDetailsMap = {};
  for (const lab of allLabs) {
    const items = [];
    for (const ex of (lab.experiments || [])) {
      if (!isValidExpUrl(ex.url)) continue;
      const norm = normalizeExpUrl(ex.url);
      const hit = fetchedByNorm.get(norm);
      if (hit) {
        items.push({
          id: ex.id,
          name: ex.name,
          url: ex.url,
          extractedTitle: hit.extractedTitle,
          summary: hit.summary,
          downloadedAt: hit.downloadedAt
        });
        if (hit.summary && hit.summary.length >= 30 && !expDetailsMap[norm]) {
          expDetailsMap[norm] = {
            title: hit.extractedTitle && hit.extractedTitle !== ex.name ? hit.extractedTitle : '',
            summary: hit.summary.slice(0, 210)
          };
        }
      }
    }
    if (items.length) {
      fs.writeFileSync(
        path.join(MIRROR_EXP, `${lab.id}.json`),
        JSON.stringify({ labId: lab.id, name: lab.name, pic: lab.pic, experiments: items }, null, 2),
        'utf8'
      );
    }
  }

  const detailsJs = `/**\n * ZCOER Virtual Labs — Downloaded Introduction, Objective & Experiment Metadata\n * Covers ${Object.keys(detailsMap).length} Virtual Labs & ${Object.keys(expDetailsMap).length} Experiment Portals\n * Generated offline bundle: ${new Date().toISOString()}\n */\n(function (global) {\n  'use strict';\n  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});\n  ZCOER.vlabLabDetails = ${JSON.stringify(detailsMap)};\n  ZCOER.vlabExpDetails = ${JSON.stringify(expDetailsMap)};\n})(window);\n`;
  fs.writeFileSync(DETAILS_JS, detailsJs, 'utf8');

  const manifest = {
    downloadedAt: new Date().toISOString(),
    iitbPagesCount: iitbSaved,
    totalLabs: allLabs.length,
    downloadedLabs: okCount,
    unreachableLabs: failCount,
    totalExperiments: totalValidExps,
    uniqueExperimentUrls: uniqueTasks.length,
    downloadedExperiments: expOk,
    unreachableExperiments: expFail,
    richExperimentSummaries: Object.keys(expDetailsMap).length
  };
  fs.writeFileSync(MIRROR_INDEX, JSON.stringify(manifest, null, 2), 'utf8');

  console.log(`[OK] Offline Webpage, Lab & Experiment Mirror ready: ${okCount}/${allLabs.length} labs + ${expOk}/${uniqueTasks.length} experiment URLs saved (${(Buffer.byteLength(detailsJs) / 1024).toFixed(1)} KB details JS).`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error('[ERR] Full mirror download failed:', err);
    process.exit(1);
  });
}
module.exports = { main };
