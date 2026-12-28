# ZCOER Virtual Labs — System Architecture

## 1. Design Principles
- **Zero-Login Classroom Flow**: Students enter any practical immediately without sign-up walls or password friction. An optional local profile stamp (`name`, `ZPRN`, `department`, `division`) lives solely in browser storage for stamping printed HTML/PDF lab reports.
- **Local-First Execution (`0` repeat server hits)**:
  - Compact search index (`assets/data/labs-index.json`, ~299 KB raw / ~60 KB gzipped) is cached inside **IndexedDB** (`zcoer_vlabs_catalog_v3`) on first load. All searching, filtering across 2,469 labs / 12 branches / 43 categories, and `Ctrl+K` quick-search run locally in memory.
  - Per-suite experiment metadata (`assets/data/experiments/<suiteId>.json`) is fetched lazily only when a student expands or launches that suite, and persisted in IndexedDB.
  - Simulator engines (`assets/js/simulations/sim-*.js`, 16 modules) are dynamically script-loaded one at a time on demand when entering the Simulation stage, instead of blocking initial page parse.
  - **Single-Page Workbench (`lab.html`, `lab.js`)**: Tab switches across `Aim -> Theory -> Procedure -> Simulation -> Report -> References` and distraction-free `Fullscreen` toggle execute in memory via `history.pushState` in < 5 ms with zero full-page reloads.
- **Service Worker (`sw.js` `zcoer-vlabs-pc-v72`)**: Precaches lightweight app-shell routes and uses Stale-While-Revalidate for `/assets/js/`, `/assets/css/`, and `/assets/data/` without triggering heavy 48 MB background downloads.

## 2. Classroom Concurrency & Redis Architecture (180–900 Simultaneous Students)

```
Students (180 in 1 lab / up to 900 across 5 simultaneous labs behind campus NAT)
   │
   ├── Static CDN / Firebase Hosting + Service Worker + IndexedDB
   │     └─► 0 server requests for catalog browsing, search, unit tabs, wiring, & client sims
   │
   └── Express Backend (Node.js >= 22.5.0)
         ├─ Redis Cache + Bounded RAM LRU (2,000 keys) + SQLite Fallback
         │    ├─ Cached JSONs: /api/labs, /api/stats, labs-index.json, experiments/*.json
         │    ├─ Atomic MULTI Rate Limiter: campus-safe bursts (900/min/IP, 300/min/client tag)
         │    ├─ In-Flight Request Coalescing: 180 identical compiler runs -> 1 upstream call
         │    └─ Bounded Semaphore (max 6 concurrent external compiler calls)
         └─ Optional SQLite + Supabase + Firestore async observation mirroring
```

## 3. Directory & Script Map
- `index.html`, `assets/js/pages/home.js`: Academic portal landing, live preview bench, 12-branch directory, featured benches.
- `labs.html`, `assets/js/pages/labs.js`: Paginated suite/table directory (`15` suites / `25` rows per page) with URL-synced facets.
- `lab.html` (+ unit aliases `aim.html`..`references.html`, `sim-fullscreen.html`), `assets/js/pages/lab.js`: Zero-reload 6-stage workbench + dynamic single-simulator loader.
- `compiler.html`, `assets/js/pages/compiler.js`: Multi-file browser IDE (HTML/CSS/JS/SQLite WASM local + hedged Godbolt/Judge0 execution).
- `scripts/build-indexes.js`: Compiles `assets/data/labs-index.json` from `curriculum.js`, `experiments.js`, `vlab-catalog.js`, and `unified-labs.js`.
- `scripts/build-firebase.js`: Stages clean static `dist/` bundle excluding backend code and secrets.

## 4. Adding a New Native Simulation Lab
1. Create `assets/js/simulations/sim-<slug>.js` exporting `ZCOER.simulations.<camelKey> = function (container, onLog, preset) { ... }`.
2. Add the lab descriptor to `assets/js/data/experiments.js` and taxonomy entry in `assets/js/data/unified-labs.js`.
3. Map `<camelKey>: 'assets/js/simulations/sim-<slug>.js'` inside `SIM_SCRIPTS` in `assets/js/pages/lab.js`.
4. Run `node scripts/build-indexes.js` and `npm test` to rebuild `labs-index.json` and verify.
