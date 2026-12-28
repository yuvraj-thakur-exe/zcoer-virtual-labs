# ZCOER Virtual Labs

Open-access Engineering & Science Virtual Laboratories platform for **Zeal College of Engineering & Research (ZCOER), Pune**, unifying **2,469 labs** across **12 engineering branches**, **10 disciplines**, and **43 subject categories** with **zero login barriers** and a **local-first + Redis scale architecture** engineered for **180+ simultaneous students** (up to ~900 across 5 concurrent college labs).

**Live Public Portal:** **https://zcoer-virtual-lab.web.app**

---

## Architecture Highlights (Local-First + Redis)

- **IndexedDB Catalog + Dynamic Single-Simulator Loading**: Loads a compact precomputed index (`assets/data/labs-index.json`, ~299 KB raw / ~60 KB gzipped) once into browser IndexedDB and dynamically loads only the single `sim-*.js` module and suite JSON needed—cutting initial workbench payload by >85%.
- **Unified Zero-Reload Workbench (`lab.html`)**: Switch across **01 Aim**, **02 Theory**, **03 Procedure**, **04 Simulation**, **05 Lab Report**, and **06 References**—or toggle distraction-free **Fullscreen**—in memory (`history.pushState`) without reloading or interrupting simulations.
- **Redis Coalescing & Campus-Safe Rate Limiting (`server/services/redis.js`)**: In-flight request coalescing + SHA-256 `(lang + code + stdin)` caching turns 180 simultaneous identical compiles into 1 upstream call, backed by atomic Redis `MULTI` rate limiting and local SQLite persistence (`Node.js >= 22.5.0`).
- **Zero-Login Classroom Flow**: Open immediately across desktop, laptop, tablet, and phone with optional browser-local report stamps (Name / ZPRN) used purely for printable HTML/PDF lab reports.

See [ARCHITECTURE.md](ARCHITECTURE.md) for system diagrams and extension instructions.

---

## Quick Start & Commands

```bash
# 1. Build precomputed labs-index.json & verify offline bundle + SQLite DB
npm run setup

# 2. Start local Express + Redis server (http://localhost:8780)
npm start

# 3. Run unit, API, security & simulator checks
npm test

# 4. Run 180-900 concurrent virtual student benchmark
node tests/load-test.js

# 5. Build clean Firebase Hosting dist/ and deploy
npm run build:firebase
firebase deploy --only hosting
```

---

## Platform Inventory

| Metric | Verified Count |
| --- | --- |
| Total Unified Labs | **2,469** |
| Consortium Suites | **271** (`2,436` modules) |
| Interactive HiDPI Simulators | **16** |
| Institute Simulator Repos | **17** |
| ZCOER Branches Covered | **12** (`COMP`, `IT`, `AI&DS`, `AI&ML`, `E&TC`, `E&CE`, `ELEC`, `MECH`, `ROBO`, `CIVIL`, `CHEM`, `FE`) |
| Subject Categories | **43** |
| Web Compiler Environments | **57** (`compiler.html`) |

---

## Security & Configuration

Never commit credentials or admin secrets to version control. Configure optional Redis/Supabase/Firebase/Admin environment variables cleanly using `.env.example`.
