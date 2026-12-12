/**
 * ZCOER Virtual Labs — Real-Browser Link-by-Link Crawler (Chrome/Edge CDP)
 * Launches Chromium/Chrome/Edge with DevTools Protocol, navigates to
 * https://iitb.vlabs.co.in/index.html, reads all nav links & sections, visits
 * every Discipline page one by one, paginates DataTables across all pages,
 * merges verified rows into vlab-catalog.js (zero cross-domain mismatches),
 * and logs complete crawl evidence to data/iitb-browser-crawl.json.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const { spawn } = require('child_process');
const { mergeCatalogData } = require('./scrape-iitb-catalog');

const ROOT = path.resolve(__dirname, '..');
const CRAWL_LOG_JSON = path.join(ROOT, 'data', 'iitb-browser-crawl.json');
const IITB_INDEX = 'https://iitb.vlabs.co.in/index.html';

function findBrowserExecutable() {
  if (process.env.BROWSER_BIN && fs.existsSync(process.env.BROWSER_BIN)) return process.env.BROWSER_BIN;
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ];
  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  return null;
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForPageTarget(port, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        const targets = await res.json();
        const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) return page;
      }
    } catch (_) {}
    await sleep(250);
  }
  throw new Error('Timed out waiting for Chrome DevTools target');
}

function createCdpClient(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let nextId = 1;
    const pending = new Map();

    ws.addEventListener('open', () => {
      resolve({
        send(method, params = {}) {
          const id = nextId++;
          return new Promise((res, rej) => {
            pending.set(id, { res, rej });
            ws.send(JSON.stringify({ id, method, params }));
          });
        },
        close() {
          try { ws.close(); } catch (_) {}
        }
      });
    });

    ws.addEventListener('message', (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        if (msg.id && pending.has(msg.id)) {
          const { res, rej } = pending.get(msg.id);
          pending.delete(msg.id);
          if (msg.error) rej(new Error(msg.error.message || JSON.stringify(msg.error)));
          else res(msg.result);
        }
      } catch (_) {}
    });

    ws.addEventListener('error', reject);
  });
}

async function evalJs(cdp, expression) {
  const res = await cdp.send('Runtime.evaluate', {
    expression: `(async () => { ${expression} })()`,
    awaitPromise: true,
    returnByValue: true
  });
  if (res.exceptionDetails) {
    throw new Error(res.exceptionDetails.text || 'CDP eval exception');
  }
  return res.result ? res.result.value : null;
}

async function navigateAndWait(cdp, url) {
  await cdp.send('Page.navigate', { url });
  for (let i = 0; i < 40; i++) {
    await sleep(250);
    const ready = await evalJs(cdp, 'return document.readyState === "complete"');
    if (ready) break;
  }
  await sleep(400);
}

async function main() {
  const headless = process.argv.includes('--headless');
  const execPath = findBrowserExecutable();
  if (!execPath) {
    throw new Error('Chrome or Edge executable not found. Set BROWSER_BIN or run npm run sync:iitb.');
  }

  const port = await getFreePort();
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zcoer-iitb-crawler-'));
  const args = [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1366,850'
  ];
  if (headless) args.push('--headless=new');
  args.push('about:blank');

  console.log(`[Browser Crawler] Launching ${path.basename(execPath)} (${headless ? 'headless' : 'visible'} CDP port ${port}) ...`);
  const proc = spawn(execPath, args, { stdio: 'ignore', detached: false });

  const startedAt = Date.now();
  const visitedPages = [];
  const allRows = [];
  let officialSections = {};

  try {
    const target = await waitForPageTarget(port);
    const cdp = await createCdpClient(target.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    // 1. Visit IITB Home Page, inspect nav links, expand About sections, discover all discipline links
    console.log(`[1/3] Navigating to ${IITB_INDEX} ...`);
    await navigateAndWait(cdp, IITB_INDEX);

    const homeData = await evalJs(cdp, `
      document.querySelectorAll('#about [data-bs-toggle="collapse"]').forEach(b => { try { b.click(); } catch(_) {} });
      const navLinks = Array.from(document.querySelectorAll('#nav a, footer a, .ud-footer a')).map(a => ({
        text: (a.textContent || '').trim(),
        href: a.href || a.getAttribute('href') || ''
      })).filter(x => x.href);

      const discLinks = Array.from(document.querySelectorAll('a[href*="discipline.html?discipline="]')).map(a => ({
        title: (a.textContent || '').trim(),
        href: a.href
      }));

      const sections = {};
      document.querySelectorAll('#about .ud-about-content').forEach(box => {
        const tag = ((box.querySelector('h2.tag') || {}).textContent || '').trim().toLowerCase();
        const ps = Array.from(box.querySelectorAll('p')).map(p => (p.textContent || '').replace(/\\s+/g, ' ').trim()).filter(Boolean);
        const full = ps.join(' ');
        if (tag.includes('virtual labs')) sections.overview = full;
        else if (tag.includes('salient')) sections.features = full;
        else if (tag.includes('objectives')) sections.objectives = full;
        else if (tag.includes('philosophy')) sections.philosophy = full;
      });

      return { title: document.title, navLinks, discLinks, sections };
    `);

    officialSections = homeData.sections || {};
    officialSections.scrapedDisciplines = (homeData.discLinks || []).map((d) => d.title);
    visitedPages.push({
      url: IITB_INDEX,
      title: homeData.title,
      navLinksCount: (homeData.navLinks || []).length,
      disciplineLinksCount: (homeData.discLinks || []).length
    });

    console.log(`[2/3] Discovered ${(homeData.discLinks || []).length} Discipline pages and ${(homeData.navLinks || []).length} navigation links.`);

    // 2. Navigate one by one through every discovered Discipline page & paginate live DOM tables
    const seenRowKeys = new Set();
    for (let i = 0; i < (homeData.discLinks || []).length; i++) {
      const dLink = homeData.discLinks[i];
      console.log(`  -> [${i + 1}/${homeData.discLinks.length}] Navigating browser: ${dLink.title} (${dLink.href})`);
      await navigateAndWait(cdp, dLink.href);

      // Wait up to 8s for DataTable #tbody tr rows
      await evalJs(cdp, `
        return new Promise((resolve) => {
          const t0 = Date.now();
          const check = () => {
            const rows = document.querySelectorAll('#tbody tr');
            if (rows.length > 0 || Date.now() - t0 > 8000) return resolve(rows.length);
            setTimeout(check, 180);
          };
          check();
        });
      `);

      // Switch page size selector to 100 entries for fast DOM pagination
      await evalJs(cdp, `
        const sel = document.querySelector('select[name="example_length"]');
        if (sel) {
          sel.value = '100';
          sel.dispatchEvent(new Event('change', { bubbles: true }));
        }
      `);
      await sleep(300);

      let discPageCount = 0;
      let discRowCount = 0;
      for (let guard = 0; guard < 30; guard++) {
        discPageCount++;
        const pageExtract = await evalJs(cdp, `
          const rows = Array.from(document.querySelectorAll('#tbody tr')).map(tr => {
            const tds = tr.querySelectorAll('td');
            if (tds.length < 4) return null;
            const dA = tds[0].querySelector('a');
            const lA = tds[1].querySelector('a');
            const eA = tds[2].querySelector('a');
            return {
              DisciplineName: (dA ? dA.textContent : tds[0].textContent || '').trim(),
              DisciplineURL: dA ? dA.href : '',
              LabName: (lA ? lA.textContent : tds[1].textContent || '').trim(),
              LabURL: lA ? lA.href : '',
              ExperimentName: (eA ? eA.textContent : tds[2].textContent || '').trim(),
              ExperimentURL: eA ? eA.href : '',
              PIC: (tds[3].textContent || '').trim()
            };
          }).filter(Boolean);
          const nextBtn = document.querySelector('#example_next');
          const hasNext = Boolean(nextBtn && !nextBtn.classList.contains('disabled') && nextBtn.getAttribute('aria-disabled') !== 'true');
          if (hasNext) nextBtn.click();
          return { rows, hasNext };
        `);

        for (const r of (pageExtract.rows || [])) {
          discRowCount++;
          const key = `${r.DisciplineName}::${r.LabName}::${r.ExperimentName}`.toLowerCase();
          if (!seenRowKeys.has(key)) {
            seenRowKeys.add(key);
            allRows.push(r);
          }
        }
        if (!pageExtract.hasNext) break;
        await sleep(220);
      }

      visitedPages.push({
        url: dLink.href,
        discipline: dLink.title,
        tablePagesWalked: discPageCount,
        rowsCaptured: discRowCount
      });
      console.log(`     Collected ${discRowCount} DOM rows across ${discPageCount} DataTable page(s).`);
    }

    cdp.close();

    // 3. Merge into ZCOER catalog & save full crawl evidence
    console.log(`[3/3] Merging ${allRows.length} browser-crawled rows cleanly with strict domain rules ...`);
    const { stats, syncMeta } = mergeCatalogData(allRows, officialSections, 'live-browser-cdp');
    const crawlReport = {
      crawledAt: new Date().toISOString(),
      elapsedMs: Date.now() - startedAt,
      browserExecutable: path.basename(execPath),
      mode: headless ? 'headless' : 'visible',
      visitedPagesCount: visitedPages.length,
      navLinksDiscovered: (homeData.navLinks || []),
      visitedPages,
      mergedStats: stats,
      syncMeta
    };
    fs.writeFileSync(CRAWL_LOG_JSON, JSON.stringify(crawlReport, null, 2), 'utf8');

    console.log(`[OK] Browser crawl complete in ${(crawlReport.elapsedMs / 1000).toFixed(1)}s!`);
    console.log(`[OK] Visited ${crawlReport.visitedPagesCount} pages, captured ${allRows.length} DOM rows.`);
    console.log(`[OK] Catalog totals: ${stats.disciplineCount} disciplines, ${stats.labCount} labs, ${stats.experimentCount} experiments.`);
    console.log(`[OK] Saved crawl log to data/iitb-browser-crawl.json.`);
  } finally {
    try { proc.kill('SIGKILL'); } catch (_) {}
    await sleep(300);
    try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (_) {}
  }
}

main().catch((err) => {
  console.error('[ERR] Browser crawl failed:', err);
  process.exit(1);
});
