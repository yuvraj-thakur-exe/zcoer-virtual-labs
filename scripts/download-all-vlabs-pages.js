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
  ['https://iitb.vlabs.co.in/beta_labs.html', 'beta_labs.html'],
  ['https://iitb.vlabs.co.in/discipline.html', 'discipline.html'],
  ['https://iitb.vlabs.co.in/excel_to_json.json', 'excel_to_json.json'],
  ['https://iitb.vlabs.co.in/excel_to_json_beta.json', 'excel_to_json_beta.json'],
  ['https://iitb.vlabs.co.in/assets/js/main_ts/discipline.js', 'assets/js/main_ts/discipline.js'],
  ['https://iitb.vlabs.co.in/assets/js/main_ts/beta_discipline.js', 'assets/js/main_ts/beta_discipline.js'],
  ['https://iitb.vlabs.co.in/assets/js/main_ts/script.js', 'assets/js/main_ts/script.js'],
  ['https://iitb.vlabs.co.in/assets/js/header_ts/header.js', 'assets/js/header_ts/header.js'],
  ['https://iitb.vlabs.co.in/assets/js/footer_ts/footer.js', 'assets/js/footer_ts/footer.js'],
  ['https://iitb.vlabs.co.in/assets/js/template_js/main.js', 'assets/js/template_js/main.js'],
  ['https://iitb.vlabs.co.in/assets/css/custom_css/custom.css', 'assets/css/custom_css/custom.css'],
  ['https://iitb.vlabs.co.in/assets/css/custom_css/header.css', 'assets/css/custom_css/header.css'],
  ['https://iitb.vlabs.co.in/assets/css/custom_css/footer.css', 'assets/css/custom_css/footer.css'],
  ['https://iitb.vlabs.co.in/assets/css/template_css/styles.css', 'assets/css/template_css/styles.css']
];

const IITB_BINARY_ASSETS = [
  ['https://iitb.vlabs.co.in/assets/images/header_img/vlabs-favicon.jpg', 'assets/images/header_img/vlabs-favicon.jpg'],
  ['https://iitb.vlabs.co.in/assets/images/header_img/IITB_OP-logo.png', 'assets/images/header_img/IITB_OP-logo.png'],
  ['https://iitb.vlabs.co.in/assets/images/header_img/vlabs-logo2.png', 'assets/images/header_img/vlabs-logo2.png'],
  ['https://iitb.vlabs.co.in/assets/images/main_img/home-img.jpeg', 'assets/images/main_img/home-img.jpeg'],
  ['https://iitb.vlabs.co.in/assets/images/main_img/map-screenshot.png', 'assets/images/main_img/map-screenshot.png']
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

const DEAD_ORIGINS = new Set();

async function fetchTextSafe(url, timeoutMs = 3800, retries = 0) {
  let origin = '';
  try { origin = new URL(url).origin; } catch {}
  if (origin && DEAD_ORIGINS.has(origin)) {
    throw new Error('Cached unreachable host');
  }
  const tryUrl = async (u) => {
    const res = await fetch(u, { signal: AbortSignal.timeout(timeoutMs), redirect: 'follow' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  };
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await tryUrl(url);
    } catch (e) {
      lastErr = e;
      if (url.startsWith('http://')) {
        try {
          return await tryUrl('https://' + url.slice(7));
        } catch (e2) {
          lastErr = e2;
        }
      }
    }
  }
  if (origin && lastErr && !/HTTP \d{3}/.test(String(lastErr.message || ''))) {
    DEAD_ORIGINS.add(origin);
  }
  throw lastErr;
}

async function fetchBufferSafe(url, timeoutMs = 8000) {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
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

const NAV_NOISE_RE = /^(home|aim|objective|objectives|theory|procedure|simulation|simulator|pretest|pre-test|posttest|post-test|self evaluation|references?|feedback|contributors|further readings?|virtual labs?|faq|quizzes?|assignment)$/i;
const COPYRIGHT_NOISE_RE = /^(copyright|sponsored by|this lab is|ministry of education|mhrd|national mission on education|follow us|contact us)/i;

function decodeBasicEntities(s) {
  return String(s || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) && code > 31 && code < 65535 ? String.fromCharCode(code) : ' ';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => {
      const code = parseInt(h, 16);
      return Number.isFinite(code) && code > 31 && code < 65535 ? String.fromCharCode(code) : ' ';
    });
}

function stripBoilerplateHtml(html) {
  let s = String(html || '');
  const mainMatch = s.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  if (mainMatch && mainMatch[1] && mainMatch[1].length > 80) {
    s = mainMatch[1];
  }
  return s
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|nav|header|footer|aside)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');
}

function looksLike404Html(html) {
  const s = String(html || '');
  if (!s || s.length < 80) return true;
  const titleMatch = s.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1] : '';
  return /\b(404|page not found|file not found|cannot get)\b/i.test(title) ||
    /<h[12][^>]*>\s*(404|page not found|not found)\s*<\/h[12]>/i.test(s);
}

function extractRichText(html, maxChars = 1400) {
  if (!html || looksLike404Html(html)) return '';
  const stripped = stripBoilerplateHtml(html)
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article|blockquote)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  const lines = decodeBasicEntities(stripped)
    .split(/\r?\n+/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= 12 && !NAV_NOISE_RE.test(line) && !COPYRIGHT_NOISE_RE.test(line));
  const out = lines.join(' ').replace(/\s+/g, ' ').trim();
  if (out.length <= maxChars) return out;
  return out.slice(0, maxChars).replace(/\s+\S*$/, '').trim();
}

function extractProcedureSteps(html) {
  if (!html || looksLike404Html(html)) return [];
  const cleaned = stripBoilerplateHtml(html);
  const steps = [];
  const seen = new Set();

  const liMatches = cleaned.match(/<li\b[^>]*>[\s\S]*?<\/li>/gi) || [];
  for (const li of liMatches) {
    const txt = decodeBasicEntities(li.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    if (txt.length < 14 || txt.length > 360) continue;
    if (NAV_NOISE_RE.test(txt) || COPYRIGHT_NOISE_RE.test(txt)) continue;
    if (/^\d+\.$/.test(txt)) continue;
    const key = txt.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    steps.push(txt);
    if (steps.length >= 12) return steps;
  }

  if (steps.length < 2) {
    const pMatches = cleaned.match(/<p\b[^>]*>[\s\S]*?<\/p>/gi) || [];
    for (const p of pMatches) {
      const txt = decodeBasicEntities(p.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
      if (txt.length < 18 || txt.length > 360) continue;
      if (NAV_NOISE_RE.test(txt) || COPYRIGHT_NOISE_RE.test(txt)) continue;
      const key = txt.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      steps.push(txt);
      if (steps.length >= 10) break;
    }
  }
  return steps;
}

function resolveAbsUrl(href, baseUrl) {
  const raw = String(href || '').trim();
  if (!raw || /^(#|javascript:|mailto:|tel:|data:)/i.test(raw)) return '';
  try {
    const resolved = new URL(raw, baseUrl).toString();
    return /^https?:\/\//i.test(resolved) ? resolved : '';
  } catch {
    return '';
  }
}

function discoverExpLinks(html, pageUrl) {
  const links = { theory: '', procedure: '', simulation: '' };
  const s = String(html || '');
  const anchorRe = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  let baseOrigin = '';
  try { baseOrigin = new URL(pageUrl).origin; } catch {}

  while ((m = anchorRe.exec(s)) !== null) {
    const abs = resolveAbsUrl(m[1], pageUrl);
    if (!abs) continue;
    if (/googletagmanager|google-analytics|youtube\.com|youtu\.be|vlab\.co\.in/i.test(abs)) continue;
    let absOrigin = '';
    try { absOrigin = new URL(abs).origin; } catch {}
    if (baseOrigin && absOrigin && absOrigin !== baseOrigin && !/vlabs\.ac\.in/i.test(absOrigin)) continue;

    const label = decodeBasicEntities(m[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    const pathPart = abs.toLowerCase();

    if (!links.theory && (/\btheory\b/i.test(label) || /\/theory(\.html?)?$/i.test(pathPart))) {
      links.theory = abs;
    } else if (!links.procedure && (/\bprocedure\b/i.test(label) || /\/procedure(\.html?)?$/i.test(pathPart))) {
      links.procedure = abs;
    } else if (
      !links.simulation &&
      (/\b(simulation|simulator|experiment\s+demo|demo|practice|virtual\s+lab)\b/i.test(label) ||
        /\/(simulation|simulator|sim|demo|practice)(\/index\.html?|\.html?)?$/i.test(pathPart)) &&
      !/\/(index|aim|theory|procedure|pretest|posttest|references?|feedback)\.html?$/i.test(pathPart)
    ) {
      links.simulation = abs;
    }
  }
  return links;
}

function extractSimIframeUrl(simHtml, simPageUrl) {
  if (!simHtml || looksLike404Html(simHtml)) return '';
  const iframeRe = /<iframe\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi;
  let m;
  while ((m = iframeRe.exec(simHtml)) !== null) {
    const abs = resolveAbsUrl(m[1], simPageUrl);
    if (!abs) continue;
    if (/googletagmanager|google-analytics|doubleclick|youtube\.com|about:blank/i.test(abs)) continue;
    return abs;
  }
  if (/<(canvas|svg|script|form|button)\b/i.test(simHtml) && simHtml.length > 350) {
    return simPageUrl;
  }
  return '';
}

function extractSubSimulations(html, pageUrl) {
  if (!html || looksLike404Html(html)) return [];
  const cleanHtml = String(html).replace(/<!--[\s\S]*?-->/g, ' ');
  const results = [];
  const seenUrls = new Set();
  const addItem = (title, rawHref) => {
    const abs = resolveAbsUrl(rawHref, pageUrl);
    if (!abs) return;
    if (/googletagmanager|google-analytics|youtube\.com|youtu\.be|vlab\.co\.in/i.test(abs)) return;
    if (/\/(index|aim|theory|procedure|pretest|posttest|references?|feedback|contributors)\.html?$/i.test(abs)) return;
    const norm = normalizeExpUrl(abs);
    if (seenUrls.has(norm)) return;
    seenUrls.add(norm);
    const cleanTitle = decodeBasicEntities(String(title || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    if (!cleanTitle || NAV_NOISE_RE.test(cleanTitle)) return;
    results.push({ title: cleanTitle.slice(0, 140), url: abs });
  };

  // Match elements whose opening tag actually contains onclick="..." (prevents outer wrapper <div> from swallowing children)
  const tagWithAttrRe = /<(li|button|a|span|div)\b([^>]*\bonclick\s*=[^>]*)>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = tagWithAttrRe.exec(cleanHtml)) !== null) {
    const attrs = m[2];
    const onclickMatch = attrs.match(/\bonclick\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (onclickMatch) {
      const handler = onclickMatch[1] || onclickMatch[2] || '';
      const openMatch = handler.match(/window\.open\s*\(\s*['"]([^'"]+)['"]/i);
      if (openMatch) addItem(m[3], openMatch[1]);
    }
  }
  // Also match <input type="button" value="..." onclick="window.open(...)">
  const inputOpenRe = /<input\b([^>]*)>/gi;
  while ((m = inputOpenRe.exec(cleanHtml)) !== null) {
    const attrs = m[1];
    const onclickMatch = attrs.match(/\bonclick\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (!onclickMatch) continue;
    const handler = onclickMatch[1] || onclickMatch[2] || '';
    const openMatch = handler.match(/window\.open\s*\(\s*['"]([^'"]+)['"]/i);
    const valMatch = attrs.match(/\bvalue\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (openMatch && valMatch) addItem(valMatch[1] || valMatch[2], openMatch[1]);
  }
  // Also match sub-menu anchors inside dedicated /simulation/ hub pages
  if (/\/simulation(\/|\/index\.html?)?$/i.test(pageUrl)) {
    const subAnchorRe = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    while ((m = subAnchorRe.exec(cleanHtml)) !== null) {
      if (/\.(html?|php)$/i.test(m[1].split('?')[0])) {
        addItem(m[2], m[1]);
      }
    }
  }
  return results.slice(0, 24);
}

async function fetchExperimentEntry(ex) {
  const url = String(ex.url || '').trim();
  if (!isValidExpUrl(url)) return null;

  let html = await fetchTextSafe(url, 3800, 0).catch(() => '');
  const baseExp = url.replace(/\/(index|aim)\.html?$/i, '').replace(/\/+$/, '');
  let aimText = extractRichText(html, 900) || cleanHtmlText(html);

  if (aimText.length < 45) {
    const aimHtml = await fetchTextSafe(`${baseExp}/aim.html`, 3200, 0).catch(() => '');
    if (aimHtml && !looksLike404Html(aimHtml)) {
      const altAim = extractRichText(aimHtml, 900) || cleanHtmlText(aimHtml);
      if (altAim.length > aimText.length) aimText = altAim;
      if (!html) html = aimHtml;
    }
  }

  const discovered = discoverExpLinks(html, url);
  const theoryUrl = discovered.theory || `${baseExp}/theory.html`;
  const procUrl = discovered.procedure || `${baseExp}/procedure.html`;
  const simPageUrl = discovered.simulation || `${baseExp}/simulation.html`;

  const [theoryRes, procRes, simRes] = await Promise.allSettled([
    fetchTextSafe(theoryUrl, 3400, 0).catch(() => ''),
    fetchTextSafe(procUrl, 3400, 0).catch(() => ''),
    fetchTextSafe(simPageUrl, 3800, 0).catch(() => '')
  ]);

  const theoryHtml = theoryRes.status === 'fulfilled' ? theoryRes.value : '';
  const procHtml = procRes.status === 'fulfilled' ? procRes.value : '';
  let simHtml = simRes.status === 'fulfilled' ? simRes.value : '';
  let effectiveSimPageUrl = simPageUrl;

  let simulationUrl = extractSimIframeUrl(simHtml, effectiveSimPageUrl);
  if (!simulationUrl && discovered.simulation && discovered.simulation !== `${baseExp}/simulation.html`) {
    simulationUrl = discovered.simulation;
  }
  let subSimulations = extractSubSimulations(simHtml, effectiveSimPageUrl);

  // If simulationUrl points to a child page (like .../simulation/index.html), inspect it for nested sub-topics
  if (simulationUrl && normalizeExpUrl(simulationUrl) !== normalizeExpUrl(effectiveSimPageUrl)) {
    const childHtml = await fetchTextSafe(simulationUrl, 3600, 0).catch(() => '');
    if (childHtml && !looksLike404Html(childHtml)) {
      const nestedSubs = extractSubSimulations(childHtml, simulationUrl);
      if (nestedSubs.length > subSimulations.length) subSimulations = nestedSubs;
    }
  }

  if (!simulationUrl) {
    const altResults = await Promise.all([`${baseExp}/simulation/index.html`, `${baseExp}/simulator.html`, `${baseExp}/sim/index.html`]
      .map(async (candidate) => ({ candidate, html: await fetchTextSafe(candidate, 3000, 0).catch(() => '') })));
    for (const r of altResults) {
      if (r.html && !looksLike404Html(r.html) && r.html.length > 260) {
        simulationUrl = extractSimIframeUrl(r.html, r.candidate) || r.candidate;
        const altSubs = extractSubSimulations(r.html, r.candidate);
        if (altSubs.length > subSimulations.length) subSimulations = altSubs;
        break;
      }
    }
  }

  const theoryText = extractRichText(theoryHtml, 1700);
  const procedureSteps = extractProcedureSteps(procHtml);

  if (!html && !aimText && !theoryText && !procedureSteps.length && !simulationUrl && !subSimulations.length) return null;
  const extractedTitle = extractPageTitle(html);
  const summary = (aimText || theoryText || cleanHtmlText(html)).slice(0, 650);

  return {
    id: ex.id,
    name: ex.name,
    url,
    extractedTitle: extractedTitle || ex.name,
    aim: aimText ? aimText.slice(0, 850) : '',
    theory: theoryText,
    procedure: procedureSteps,
    simulationUrl: simulationUrl || '',
    subSimulations: subSimulations.length ? subSimulations : undefined,
    summary,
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
      let txt = await fetchTextSafe(url, 8000);
      if (relPath === 'assets/js/main_ts/discipline.js') {
        txt = txt.replace(
          /return urlParams\.get\(name\)\.split\('_'\)\.join\(' '\);/,
          "const val = urlParams.get(name);\n    if (val) return val.split('_').join(' ');\n    const p = window.location.pathname || '';\n    if (p.includes('discipline-cse')) return 'Computer Science & Engineering';\n    if (p.includes('discipline-ece')) return 'Electronics & Communications';\n    if (p.includes('discipline-ee')) return 'Electrical Engineering';\n    if (p.includes('discipline-me')) return 'Mechanical Engineering';\n    if (p.includes('discipline-chemeng')) return 'Chemical Engineering';\n    if (p.includes('discipline-bio')) return 'Biotechnology and Biomedical Engineering';\n    if (p.includes('discipline-civil')) return 'Civil Engineering';\n    if (p.includes('discipline-phys')) return 'Physical Sciences';\n    if (p.includes('discipline-chemsci') || p.includes('discipline-chem')) return 'Chemical Sciences';\n    return 'All';"
        );
      }
      if (/\.css$/i.test(relPath)) {
        txt = txt.replace(/url\(\s*["']?\.\.\/images\/(?:banner|blog)\/[^"')]+["']?\s*\)/gi, 'none').replace(/\/\*# sourceMappingURL=.*?\*\//g, '');
      }
      if (/\.js$/i.test(relPath)) {
        txt = txt.replace(/\r?\n?\/\/# sourceMappingURL=.*$/gm, '');
      }
      const outPath = path.join(MIRROR_IITB, relPath);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, txt, 'utf8');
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
  for (const [url, relPath] of IITB_BINARY_ASSETS) {
    try {
      const buf = await fetchBufferSafe(url, 8000);
      const outPath = path.join(MIRROR_IITB, relPath);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, buf);
      iitbSaved++;
    } catch (e) {
      console.warn(`  [skip] binary ${url}: ${e.message}`);
    }
  }
  console.log(`[OK] Saved ${iitbSaved} IITB portal pages/assets to offline-mirror/iitb/.`);

  const recoverOnly = process.argv.includes('--recover') || process.argv.includes('--hubs');
  const hubsOnly = process.argv.includes('--hubs');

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
        const prevFile = path.join(MIRROR_LABS, `${lab.id}.json`);
        if (recoverOnly && fs.existsSync(prevFile)) {
          const old = JSON.parse(fs.readFileSync(prevFile, 'utf8'));
          if (old && old.introduction && old.objective) {
            detailsMap[lab.id] = { intro: old.introduction, objective: old.objective };
            okCount++;
            if ((idx + 1) % 60 === 0 || idx + 1 === allLabs.length) {
              console.log(`  Progress: ${idx + 1}/${allLabs.length} labs checked (${okCount} downloaded/cached, ${failCount} unreachable)`);
            }
            continue;
          }
        }
        const snap = await fetchLabBundle(lab);
        if (snap) {
          detailsMap[lab.id] = { intro: snap.introduction, objective: snap.objective };
          okCount++;
        } else if (fs.existsSync(prevFile)) {
          const old = JSON.parse(fs.readFileSync(prevFile, 'utf8'));
          detailsMap[lab.id] = { intro: old.introduction, objective: old.objective };
          okCount++;
        } else {
          failCount++;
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
        const cached = cachedByNormUrl.get(t.norm);
        const isSimHub = cached && cached.simulationUrl && (/\/simulation(\/|\/index\.html?)?$/i.test(cached.simulationUrl) || /iitkgp\.vlabs\.ac\.in/i.test(t.norm));
        const shouldSkip = hubsOnly
          ? !(cached && isSimHub && !Array.isArray(cached.subSimulations))
          : (recoverOnly && cached && cached.simulationUrl && (!isSimHub || Array.isArray(cached.subSimulations)));
        if (shouldSkip) {
          fetchedByNorm.set(t.norm, cached);
          expOk++;
        } else {
          const entry = await fetchExperimentEntry(t.ex);
          if (entry) {
            fetchedByNorm.set(t.norm, entry);
            expOk++;
          } else if (cached) {
            fetchedByNorm.set(t.norm, cached);
            expOk++;
          } else {
            expFail++;
          }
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
          aim: hit.aim || hit.summary || '',
          theory: hit.theory || '',
          procedure: Array.isArray(hit.procedure) ? hit.procedure : [],
          simulationUrl: hit.simulationUrl || '',
          subSimulations: Array.isArray(hit.subSimulations) && hit.subSimulations.length ? hit.subSimulations : undefined,
          summary: hit.summary,
          downloadedAt: hit.downloadedAt
        });
        if (((hit.summary && hit.summary.length >= 30) || hit.simulationUrl || (hit.subSimulations && hit.subSimulations.length)) && !expDetailsMap[norm]) {
          expDetailsMap[norm] = {
            title: hit.extractedTitle && hit.extractedTitle !== ex.name ? hit.extractedTitle : '',
            summary: (hit.aim || hit.summary || '').slice(0, 210),
            simUrl: hit.simulationUrl || '',
            subSims: Array.isArray(hit.subSimulations) && hit.subSimulations.length ? hit.subSimulations : undefined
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
