/**
 * Complete Lab PC Preload Manifest Builder
 * Lists every HTML, CSS, JS, image, and cloned simulation file so the browser can
 * cache the complete lab suite on the PC once and avoid repeated requests.
 */
const fs = require('fs');
const path = require('path');
const config = require('../config');

const ALLOWED_EXT = new Set([
  '.html', '.htm', '.css', '.js', '.json', '.wasm', '.png', '.jpg', '.jpeg', '.svg',
  '.gif', '.webp', '.woff', '.woff2', '.ttf', '.eot', '.ico'
]);

function walkAssets(dirPath, urlPrefix, outFiles) {
  if (!fs.existsSync(dirPath)) return;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const ent of entries) {
    if (ent.name.startsWith('.') || ent.name === 'node_modules' || ent.name === 'coverage') continue;
    const full = path.join(dirPath, ent.name);
    const urlPath = `${urlPrefix}/${ent.name}`;
    if (ent.isDirectory()) {
      walkAssets(full, urlPath, outFiles);
    } else if (ent.isFile()) {
      const ext = path.extname(ent.name).toLowerCase();
      if (!ALLOWED_EXT.has(ext)) continue;
      const stat = fs.statSync(full);
      // Skip large redundant video/archive blobs > 4 MB
      if (stat.size > 4 * 1024 * 1024) continue;
      outFiles.push({ url: urlPath, size: stat.size });
    }
  }
}

function buildOfflineManifest() {
  const files = [];

  // Core ZCOER shell routes & pages
  ['/', '/labs', '/lab', '/simulation', '/sim-fullscreen', '/aim', '/theory', '/procedure', '/report', '/references', '/compiler', '/ide',
    '/zeal', '/zeal.html', '/index.html/zeal', '/404.html',
    '/index.html', '/labs.html', '/lab.html', '/simulation.html', '/sim-fullscreen.html', '/aim.html', '/theory.html',
    '/procedure.html', '/report.html', '/references.html', '/compiler.html',
    '/manifest.webmanifest', '/lab-descriptor.json'].forEach((u) => {
      const fileDisk = u === '/' ? 'index.html' : (u === '/index.html/zeal' ? 'zeal.html' : (u.endsWith('.html') || u.endsWith('.json') || u.endsWith('.webmanifest') ? u.slice(1) : `${u.slice(1)}.html`));
      const p = path.join(config.rootDir, fileDisk);
      files.push({ url: u, size: fs.existsSync(p) ? fs.statSync(p).size : 0 });
    });

  // ZCOER assets (CSS, JS, images, native sims — skip bulk JSON experiment files in precache so first load stays fast)
  walkAssets(path.join(config.rootDir, 'assets', 'css'), '/assets/css', files);
  walkAssets(path.join(config.rootDir, 'assets', 'js'), '/assets/js', files);
  walkAssets(path.join(config.rootDir, 'assets', 'images'), '/assets/images', files);
  walkAssets(path.join(config.rootDir, 'assets', 'vendor'), '/assets/vendor', files);
  walkAssets(path.join(config.rootDir, 'assets', 'webfonts'), '/assets/webfonts', files);

  // Cloned local simulation assets inside repos/experiments/*/simulation (and circular-linked-list/simulation)
  const expRoot = path.join(config.reposDir, 'experiments');
  if (fs.existsSync(expRoot)) {
    for (const ent of fs.readdirSync(expRoot, { withFileTypes: true })) {
      if (!ent.isDirectory() || ent.name === 'exp-phosphate-carbonate-bicarbonate-dei') continue;
      const simDir = path.join(expRoot, ent.name, 'simulation');
      if (fs.existsSync(simDir)) {
        walkAssets(simDir, `/repos/experiments/${ent.name}/simulation`, files);
      }
      const cllDir = path.join(expRoot, ent.name, 'circular-linked-list', 'simulation');
      if (fs.existsSync(cllDir)) {
        walkAssets(cllDir, `/repos/experiments/${ent.name}/circular-linked-list/simulation`, files);
      }
    }
  }

  // Local cloned virtual-style assets
  walkAssets(path.join(config.reposDir, 'platform', 'virtual-style', 'css'), '/repos/platform/virtual-style/css', files);
  walkAssets(path.join(config.reposDir, 'platform', 'virtual-style', 'js'), '/repos/platform/virtual-style/js', files);

  // Deduplicate URLs
  const seen = new Set();
  const unique = [];
  let totalBytes = 0;
  for (const f of files) {
    if (seen.has(f.url)) continue;
    seen.add(f.url);
    unique.push(f);
    totalBytes += f.size || 0;
  }

  return {
    version: 'zcoer-vlabs-pc-v72',
    generatedAt: new Date().toISOString(),
    fileCount: unique.length,
    totalMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
    files: unique.map((u) => u.url)
  };
}

module.exports = { buildOfflineManifest };
