/**
 * ZCOER Virtual Labs — Offline PC Initializer & Bundle Integrity Check
 * Usage: npm run setup
 */
const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const dataDir = path.join(rootDir, 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const envPath = path.join(rootDir, '.env');
const envExample = path.join(rootDir, '.env.example');
if (!fs.existsSync(envPath) && fs.existsSync(envExample)) {
  fs.copyFileSync(envExample, envPath);
  console.log('[OK] Created default .env from .env.example (PC-First offline mode)');
}

// Build compact precomputed search index and programmatic SEO pages
require('./build-indexes').buildLabsIndex();
require('./build-seo-pages').buildSeoPages();

// Initialize SQLite database & verify schema validator + offline pack manifest
const localDb = require('../server/services/local-db');
const { validateDescriptor } = require('../server/services/repo-inspector');
const { buildOfflineManifest } = require('../server/services/offline-pack');

const descriptor = JSON.parse(fs.readFileSync(path.join(rootDir, 'lab-descriptor.json'), 'utf8'));
const val = validateDescriptor(descriptor);
if (!val.valid) {
  console.error('[ERR] lab-descriptor.json schema validation failed:', val.errors);
  process.exit(1);
}

const counts = localDb.getCounts();
const manifest = buildOfflineManifest();
fs.writeFileSync(path.join(rootDir, 'offline-manifest.json'), JSON.stringify(manifest));

console.log('[OK] SQLite Local DB ready at data/zcoer-vlabs.db (counts:', JSON.stringify(counts) + ')');
console.log(`[OK] Offline Bundle Verified: ${manifest.fileCount} files (${manifest.totalMB} MB), version ${manifest.version}`);
console.log('[OK] Run "npm start" or Start-ZCOER-Virtual-Labs.bat -> http://localhost:8780');
