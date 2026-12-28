/**
 * Build Clean Static Distribution Bundle (`dist/`) for Firebase Hosting
 * Copies ONLY public web assets, PWAs, offline manifest, and cloned simulation assets.
 * Excludes server/, data/, .env, tests/, scripts/, and node_modules/ cleanly.
 */
const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

// Ensure offline-manifest.json exists and matches current files before copying
require('./setup-offline');

if (fs.existsSync(distDir)) {
  fs.rmSync(distDir, { recursive: true, force: true });
}
fs.mkdirSync(distDir, { recursive: true });

const ROOT_PUBLIC_FILES = [
  'index.html',
  'labs.html',
  'lab.html',
  'simulation.html',
  'sim-fullscreen.html',
  'aim.html',
  'theory.html',
  'procedure.html',
  'report.html',
  'references.html',
  'compiler.html',
  'zeal.html',
  '404.html',
  'favicon.ico',
  'google6fe900e7443f16a1.html',
  '7f3c8e4b91a2460d85e3c1b7a94f20d6.txt',
  'llms.txt',
  'robots.txt',
  'sitemap.xml',
  'sw.js',
  'manifest.webmanifest',
  'offline-manifest.json',
  'lab-descriptor.json'
];

for (const file of ROOT_PUBLIC_FILES) {
  const src = path.join(rootDir, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(distDir, file));
  }
}

const EXCLUDED_NAMES = new Set([
  '.git', 'node_modules', 'svc-rating', 'tool-performance',
  // [Deferred Chemistry Labs — keep in repo backend only, omit from deployed site]
  'exp-phosphate-carbonate-bicarbonate-dei', 'sim-kinetics-thermo.js'
]);
function copyDirClean(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });
  for (const ent of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (EXCLUDED_NAMES.has(ent.name) || ent.name.startsWith('.') || /^credentials.*\.json$/i.test(ent.name)) continue;
    const s = path.join(srcDir, ent.name);
    const d = path.join(destDir, ent.name);
    if (ent.isDirectory()) copyDirClean(s, d);
    else if (ent.isFile()) fs.copyFileSync(s, d);
  }
}

copyDirClean(path.join(rootDir, 'assets'), path.join(distDir, 'assets'));
copyDirClean(path.join(rootDir, 'repos'), path.join(distDir, 'repos'));
copyDirClean(path.join(rootDir, 'virtual-labs'), path.join(distDir, 'virtual-labs'));
copyDirClean(path.join(rootDir, 'experiments'), path.join(distDir, 'experiments'));

console.log('[OK] Firebase static bundle staged cleanly at dist/ (assets + SEO pages + labs + institute sims)');
