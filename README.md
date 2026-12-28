# ZCOER Virtual Labs

Production-ready Engineering & Science Virtual Laboratories platform (Installable PWA + Local PC Suite + Hybrid Express/Redis/SQLite Backend) for **Zeal College of Engineering & Research (ZCOER), Pune**, unifying **2,469 labs** across **12 engineering branches**, **10 disciplines**, and **43 subject categories**:

- **16** Interactive HiDPI Simulation Benches (zero-install, offline-ready)
- **17** Institute Simulator Modules (IIT Bombay, IIIT Hyderabad, IIT Delhi, IIT Kanpur, COEP Pune, NITK Surathkal, DEI Agra)
- **2,436** National Consortium Labs across **271** lab suites (aligned with MoE Virtual Labs Phase-3)
- **57-Environment Web Compiler IDE** (`/compiler` & `/ide`)

**Live Public Portal (Firebase Hosting CDN):** **https://zcoer-virtual-lab.web.app**

---

## Hybrid Architecture (Designed for 80–180 Concurrent Students)

```
Students & Faculty (80–180 concurrent browsers / tablets)
   │
   ├── Static Assets, Catalog, Workbench & 16 HiDPI Sims ──► Firebase Hosting CDN (global edge cache)
   │                                                          + Service Worker (offline-first PWA)
   │
   └── Dynamic APIs (Auth, Attendance, Observations, Sync) ─► Express Backend (Node.js 20+)
                                                              ├── Redis (sessions, rate limiting, hot cache)
                                                              ├── SQLite (local PC / offline lab mode)
                                                              └── Optional Supabase / Firestore sync
```

- **Graceful degradation**: If the backend or network is temporarily unreachable during a lab session, students continue browsing labs, running simulations, recording observations, and exporting HTML/PDF reports from `localStorage` + Service Worker cache. Progress indicators clearly separate local-only vs. synced state.
- **Directory performance**: Labs directory paginates the unified 2,469-lab catalog (`10`/`25`/`50`/`100` per page), debounces live search, keeps filter state shareable in the URL (`?dept=aids&cat=...&type=...&q=...`), and only loads heavy simulation scripts when a student opens the workbench.

---

## Deploy Publicly on Firebase Hosting

```bash
npm run build:firebase
firebase deploy --only hosting
```

## One-Line Local / Offline Lab Setup

### Windows (PowerShell)
```powershell
irm https://raw.githubusercontent.com/yuvraj-thakur-exe/zcoer-virtual-labs/main/scripts/install.ps1 | iex
```

### macOS / Linux (Bash)
```bash
curl -fsSL https://raw.githubusercontent.com/yuvraj-thakur-exe/zcoer-virtual-labs/main/scripts/install.sh | bash
```

### Manual Clone & Start
```bash
git clone --depth 1 https://github.com/yuvraj-thakur-exe/zcoer-virtual-labs.git
cd zcoer-virtual-labs
npm install --omit=dev && npm run setup && npm start
```
On Windows, double-click **`Start-ZCOER-Virtual-Labs.bat`** to start locally at `http://localhost:8780`.

---

## Unified Lab Catalog Breakdown

| Metric | Count |
| --- | --- |
| Total Unified Labs | **2,469** |
| Consortium Lab Suites | **271** |
| Interactive HiDPI Benches | **16** |
| Institute Simulator Modules | **17** |
| ZCOER Branches Covered | **12** (`COMP`, `IT`, `AI&DS`, `AI&ML`, `E&TC`, `E&CE`, `ELEC`, `MECH`, `ROBO`, `CIVIL`, `CHEM`, `FE`) |
| Active Disciplines | **10** |
| Subject Categories | **43** |
| Web Compiler Environments | **57** |

---

## Security & Environment Configuration

Never commit credentials or default admin passwords to source control. Configure secrets via environment variables (see `.env.example`):

- `ZCOER_ADMIN_PASS` — Required in production (`NODE_ENV=production`) for the Admin Teacher-Approval Console (`/zeal` / `/index.html/zeal`).
- `REDIS_URL` — Optional Redis connection string for session caching, rate limiting, and hot catalog cache.
- `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` — Optional cloud Postgres sync.
- `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` — Optional Firebase Admin SDK integration.

### Authentication & Faculty Workflows
- **Student ZPRN Login**: Students sign in using their College ZPRN and password (rate-limited API with scrypt password hashing).
- **Teacher Registration & Approval**: Faculty register and remain pending until approved by an authenticated admin in `/zeal`.
- **Lab Lectures & Attendance**: Approved teachers manage lab lectures, record Present/Absent status, and export CSV/HTML/PDF reports.

---

## Verification & Quality Scripts

```bash
npm test                  # Automated API, auth, cache, and route tests (10/10)
npm run validate:descriptor  # Validate lab-descriptor.json against official ph3-lab-mgmt schema
npm run build:firebase    # Stage clean static bundle into dist/
```

## License

AGPL-3.0 — Maintained for engineering education at Zeal College of Engineering & Research (ZCOER), Pune.
