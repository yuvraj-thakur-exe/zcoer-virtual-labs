# ZCOER Virtual Labs

Offline-ready Engineering & Science Virtual Laboratories platform (Installable PWA + Local PC Suite) for **Zeal College of Engineering & Research (ZCOER), Pune**, integrating **306 complete laboratories and 2,770 experiments across 11 disciplines** alongside **17 specialized interactive simulation benches** and **16 locally cloned MoE `github.com/virtual-labs` repositories**.

**Live Web Portal (Firebase Hosting CDN):** **https://zcoer-virtual-labs.web.app**

## Deploy on Firebase Hosting
```bash
npm run build:firebase
firebase deploy --only hosting
```

## One-Line Install & Run Offline

### Windows (PowerShell)
```powershell
irm https://raw.githubusercontent.com/yuvraj-thakur-exe/zcoer-virtual-labs/main/scripts/install.ps1 | iex
```

### macOS / Linux (Bash)
```bash
curl -fsSL https://raw.githubusercontent.com/yuvraj-thakur-exe/zcoer-virtual-labs/main/scripts/install.sh | bash
```

### Manual Clone & One-Command Setup
```bash
git clone --depth 1 https://github.com/yuvraj-thakur-exe/zcoer-virtual-labs.git
cd zcoer-virtual-labs
npm install --omit=dev && npm run setup && npm start
```
On Windows, double-click **`Start-ZCOER-Virtual-Labs.bat`** to start cleanly anytime without touching code.

## Key Features
- **Automatic Local PC Caching (`sw.js` + `node:sqlite`)**: Every page, simulation bench, vendor asset, cloned MoE experiment, and the complete `2,770`-experiment directory caches silently on the first launch so labs load reliably offline on the PC.
- **306 Labs & 2,770 Experiments Across 11 Disciplines**:
  - Electronics & Communications (`34` labs / `329` exps)
  - Computer Science & Engineering (`46` labs / `420` exps)
  - Electrical Engineering (`33` labs / `333` exps)
  - Mechanical Engineering (`30` labs / `292` exps)
  - Civil Engineering (`27` labs / `222` exps)
  - Chemical Engineering (`50` labs / `382` exps)
  - Biotechnology & Biomedical Engineering (`34` labs / `309` exps)
  - Physical Sciences (`28` labs / `257` exps)
  - Chemical Sciences (`16` labs / `152` exps)
  - Mathematics (`3` labs / `30` exps)
  - Design Engineering & Interdisciplinary (`5` labs / `44` exps)
- **17 Specialized HiDPI Simulation Benches**:
  1. Kirchhoff's Laws (KCL & KVL), Wheatstone Bridge Galvanometer Null & Thevenin Maximum Power Transfer
  2. Sorting Algorithms (Pseudocode Trace + Empirical 5-Algo Benchmark)
  2. BST & Weighted Graph Pathfinding (BFS, DFS, Dijkstra, Binary Search Tree)
  3. RSA Cryptography & IEEE-754 32-Bit Floating-Point Inspector
  4. Linear Regression via Batch Gradient Descent
  5. Digital Logic Gates, Half/Full Adders, 4:1 MUX & Timing Waveform Scope
  6. PN Junction Diode Shockley V-I Curve & IC 741 Op-Amp Clipping Scope
  7. 2nd-Order Control Systems Step Response & AM/FM/BPSK Modulation
  8. Ohm's Law, RC Step Transients & Series RLC AC Resonance Analyzer
  9. Separately Excited DC Motor Load & Speed-Torque Bench
  10. Cantilever & Simply Supported Beam SFD, BMD & Deflection
  11. 2-DOF Planar Robotic Arm & Grashof 4-Bar Linkage Mechanism
  12. Bernoulli Venturi Meter & Reynolds Pipe Flow Analyzer
  13. Young's Double-Slit Interference & Fourier Harmonic Synthesizer
  14. 2x2 Matrix Transformations, Determinant & Eigenvalues
  15. Arrhenius Chemical Kinetics & Henderson-Hasselbalch Buffer Equilibrium
  16. Michaelis-Menten Enzyme Kinetics & Microbial Logistic Growth
- **Self-Service Student ZPRN Login, Gated Teacher Portal & Admin Confirmation (`/login`, `/zeal`, `/index.html/zeal`)**:
  - **Direct Student ZPRN Sign-In**: Any student signs in directly using their College ZPRN Number & Password (`ZPRN2024CS001`..`ME004` pre-seeded with `Zcoer@2024`, or any new College ZPRN activates automatically on first login — no manual student creation needed).
  - **Teacher Registration & Admin Confirmation (`/index.html/zeal`)**: Faculty/Teachers register on `/login` (`Register Teacher`) and wait for confirmation from Admin at **`https://zcoer-virtual-labs.web.app/index.html/zeal`** (`ZCOER-ADMIN` / `ZealAdmin@2026`, configurable via `ZCOER_ADMIN_PASS`).
  - **Lab Lecture & Student Presenty Reports**: Approved teachers conduct Lab Lectures, review student attendance (`Present`/`Absent` + completed experiments/readings), toggle roll call, and export printable HTML/PDF & CSV Attendance Reports.
- **Observation Tables, Bookmarks & HTML/PDF Reports**: Streamlined Phase-3 practical workbench (quiz-free) with per-ZPRN progress isolation and JSON PC backup/restore inside the Lab Report Export tab.
