/**
 * ZCOER Virtual Labs — Express Full-Stack Application
 * Combines static & cloned virtual-labs repos with Redis, Supabase, Firebase & /developer APIs.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');

const config = require('./config');
const cache = require('./services/redis');
const supabaseSvc = require('./services/supabase');
const firebaseSvc = require('./services/firebase');
const repoInspector = require('./services/repo-inspector');
const localDb = require('./services/local-db');
const { buildOfflineManifest } = require('./services/offline-pack');

function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' }
    })
  );
  app.use(cors());
  app.use(compression());
  app.use(express.json({ limit: '1mb' }));

  // Attach verified Firebase or local ZPRN user if Bearer token is present
  app.use(async (req, _res, next) => {
    const authHeader = String(req.headers.authorization || '');
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (bearer) {
      req.zprnUser = localDb.getZprnSession(bearer);
      if (!req.zprnUser) {
        req.authUser = await firebaseSvc.verifyBearerToken(authHeader);
      }
    }
    next();
  });

  function isAdmin(u) {
    return Boolean(u && u.role === 'admin');
  }

  function isFacultyOrTeacher(u) {
    return Boolean(u && (u.role === 'admin' || ((u.role === 'faculty' || u.role === 'teacher') && u.approvalStatus === 'approved')));
  }

  function requireAuth(req, res, next) {
    if (!req.zprnUser && !req.authUser) {
      return res.status(401).json({ ok: false, error: 'Authentication required.' });
    }
    return next();
  }

  function requireAdmin(req, res, next) {
    if (!req.zprnUser) return res.status(401).json({ ok: false, error: 'Admin sign-in required.' });
    if (!isAdmin(req.zprnUser)) return res.status(403).json({ ok: false, error: 'Administrator permission required.' });
    return next();
  }

  function requireFaculty(req, res, next) {
    if (!req.zprnUser) return res.status(401).json({ ok: false, error: 'Approved faculty sign-in required.' });
    if (!isFacultyOrTeacher(req.zprnUser)) return res.status(403).json({ ok: false, error: 'Approved faculty or administrator permission required.' });
    return next();
  }

  // ---------- College ZPRN, Student Self-Login & Teacher Approval Routes ----------
  app.post('/api/auth/login', writeLimiter, (req, res) => {
    const { zprn, password, mode, fullName, department, division } = req.body || {};
    if (!zprn || !password) {
      return res.status(400).json({ ok: false, error: 'ZPRN No. and college password are required.' });
    }
    if (mode === 'student') {
      const r = localDb.loginOrActivateStudent({ zprn, password, fullName, department, division });
      if (!r.ok) return res.status(r.status || 401).json({ ok: false, error: r.error });
      return res.json(r);
    }
    const authResult = localDb.authenticateZprn(zprn, password);
    if (!authResult) {
      return res.status(401).json({ ok: false, error: 'Invalid ZPRN Number or Password.' });
    }
    if (authResult.blocked) {
      return res.status(403).json({ ok: false, approvalStatus: authResult.approvalStatus, error: authResult.error });
    }
    if (mode === 'teacher' && authResult.user.role !== 'teacher' && authResult.user.role !== 'faculty') {
      return res.status(403).json({ ok: false, error: 'Use Student Sign In for student ZPRN accounts.' });
    }
    return res.json({ ok: true, ...authResult });
  });

  app.post('/api/auth/teacher/register', writeLimiter, (req, res) => {
    try {
      const acct = localDb.registerTeacher(req.body || {});
      return res.status(201).json({
        ok: true,
        account: acct,
        message: 'Teacher registration submitted! Confirm approval at /index.html/zeal before signing in.'
      });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.get('/api/auth/me', (req, res) => {
    if (!req.zprnUser) {
      return res.status(401).json({ ok: false, authenticated: false });
    }
    return res.json({ ok: true, authenticated: true, user: req.zprnUser });
  });

  app.post('/api/auth/logout', (req, res) => {
    const authHeader = String(req.headers.authorization || '');
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : (req.body && req.body.token);
    if (token) localDb.deleteZprnSession(token);
    return res.json({ ok: true });
  });

  app.post('/api/auth/change-password', writeLimiter, (req, res) => {
    if (!req.zprnUser) return res.status(401).json({ ok: false, error: 'Sign in with your ZPRN first.' });
    try {
      const { oldPassword, newPassword } = req.body || {};
      const ok = localDb.changeZprnPassword(req.zprnUser.zprn, oldPassword, newPassword);
      if (!ok) return res.status(400).json({ ok: false, error: 'Current password is incorrect.' });
      return res.json({ ok: true, message: 'Password updated cleanly.' });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.get('/api/auth/roster', (req, res) => {
    if (!isFacultyOrTeacher(req.zprnUser)) {
      return res.status(403).json({ ok: false, error: 'Approved Faculty/Teacher login required.' });
    }
    return res.json({ ok: true, accounts: localDb.listZprnRoster() });
  });

  app.post('/api/auth/roster', writeLimiter, (req, res) => {
    if (!isFacultyOrTeacher(req.zprnUser)) {
      return res.status(403).json({ ok: false, error: 'Approved Faculty/Teacher login required.' });
    }
    try {
      const acct = localDb.upsertZprnAccount(req.body || {});
      return res.status(201).json({ ok: true, account: acct });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/auth/roster/bulk', writeLimiter, (req, res) => {
    if (!isFacultyOrTeacher(req.zprnUser)) {
      return res.status(403).json({ ok: false, error: 'Approved Faculty/Teacher login required.' });
    }
    try {
      const body = req.body || {};
      const accounts = typeof body.csv === 'string'
        ? localDb.importRosterCsvText(body.csv)
        : localDb.bulkUpsertZprnAccounts(body.accounts || []);
      return res.status(201).json({ ok: true, count: accounts.length, accounts });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.delete('/api/auth/roster/:zprn', writeLimiter, (req, res) => {
    if (!isFacultyOrTeacher(req.zprnUser)) {
      return res.status(403).json({ ok: false, error: 'Approved Faculty/Teacher login required.' });
    }
    const target = String(req.params.zprn || '').trim().toUpperCase();
    if (target === req.zprnUser.zprn) {
      return res.status(400).json({ ok: false, error: 'Cannot delete the currently signed-in account.' });
    }
    try {
      const deleted = localDb.deleteZprnAccount(target);
      return res.json({ ok: true, deleted, zprn: target });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err.message });
    }
  });

  // ---------- ZCOER Admin Approval (/zeal & /index.html/zeal) + Lab Lecture Presenty APIs ----------
  app.post('/api/admin/login', writeLimiter, (req, res) => {
    const { adminId, passcode } = req.body || {};
    if (!passcode) return res.status(400).json({ ok: false, error: 'Admin Passcode is required.' });
    const authRes = localDb.authenticateAdmin(adminId || 'ZCOER-ADMIN', passcode);
    if (!authRes) return res.status(401).json({ ok: false, error: 'Invalid Admin ID or Passcode.' });
    return res.json({ ok: true, ...authRes });
  });

  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    return res.json({ ok: true, ...localDb.getAdminOverview() });
  });

  app.post('/api/admin/teachers/:zprn/status', writeLimiter, requireAdmin, (req, res) => {
    try {
      const status = String((req.body && req.body.status) || 'approved').toLowerCase();
      const updated = localDb.setTeacherApprovalStatus(req.params.zprn, status);
      return res.json({ ok: true, updated, zprn: String(req.params.zprn).toUpperCase(), status });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/admin/change-passcode', writeLimiter, requireAdmin, (req, res) => {
    try {
      const { oldPasscode, newPasscode } = req.body || {};
      const ok = localDb.changeAdminPasscode(req.zprnUser.zprn, oldPasscode, newPasscode);
      if (!ok) return res.status(400).json({ ok: false, error: 'Current Admin Passcode is incorrect.' });
      return res.json({ ok: true, message: 'Admin passcode updated cleanly.' });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.get('/api/lectures', (req, res) => {
    const lectures = localDb.listLabLectures({ department: req.query.department || null });
    const myPresenty = {};
    if (req.zprnUser) {
      lectures.forEach((l) => {
        const rep = localDb.getLecturePresentyReport(l.id);
        const match = rep && rep.rows.find((r) => r.zprn === req.zprnUser.zprn);
        if (match) myPresenty[l.id] = match.status;
      });
    }
    return res.json({ ok: true, lectures, myPresenty });
  });

  app.post('/api/lectures', writeLimiter, requireFaculty, (req, res) => {
    try {
      const body = req.body || {};
      const lecture = localDb.createLabLecture({
        ...body,
        teacherZprn: req.zprnUser.zprn,
        teacherName: req.zprnUser.fullName || 'ZCOER Faculty'
      });
      return res.status(201).json({ ok: true, lecture });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.get('/api/lectures/:id/report', requireFaculty, (req, res) => {
    const report = localDb.getLecturePresentyReport(req.params.id);
    if (!report) return res.status(404).json({ ok: false, error: 'Lecture session not found.' });
    return res.json({ ok: true, ...report });
  });

  app.post('/api/lectures/:id/presenty/bulk', writeLimiter, requireFaculty, (req, res) => {
    try {
      const status = (req.body && req.body.status) === 'Absent' ? 'Absent' : 'Present';
      const count = localDb.bulkMarkStudentPresenty(req.params.id, status, `Faculty Roll Call (${req.zprnUser.zprn})`);
      return res.json({ ok: true, count, status });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.delete('/api/lectures/:id', writeLimiter, requireFaculty, (req, res) => {
    const deleted = localDb.deleteLabLecture(req.params.id);
    return res.json({ ok: true, deleted });
  });

  app.post('/api/lectures/:id/presenty', writeLimiter, requireAuth, (req, res) => {
    try {
      const body = req.body || {};
      const u = req.zprnUser;
      if (!u) return res.status(401).json({ ok: false, error: 'ZPRN session required.' });
      const faculty = isFacultyOrTeacher(u);
      const studentZprn = faculty && body.studentZprn ? String(body.studentZprn).trim().toUpperCase() : u.zprn;
      const status = faculty ? (body.status === 'Absent' ? 'Absent' : 'Present') : 'Present';
      const result = localDb.markStudentPresenty({
        lectureId: req.params.id,
        studentZprn,
        studentName: faculty ? (body.studentName || 'Student') : (u.fullName || 'Student'),
        department: faculty ? (body.department || u.department || 'General') : (u.department || 'General'),
        division: faculty ? (body.division || u.division || 'SE-A') : (u.division || 'SE-A'),
        status,
        experimentsCompleted: Number(body.experimentsCompleted) || 0,
        observationsLogged: Number(body.observationsLogged) || 0,
        markedVia: faculty ? `Faculty (${u.zprn})` : 'Verified Student Session'
      });
      return res.json({ ok: true, record: result });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err.message });
    }
  });

  // Campus-safe rate limit middleware (allows 180-900 concurrent NAT-shared campus students)
  async function writeLimiter(req, res, next) {
    const clientTag = String(req.headers['x-client-id'] || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
    const ip = req.ip || req.socket.remoteAddress || 'local';
    const actor = req.zprnUser
      ? `user:${req.zprnUser.zprn}`
      : (clientTag ? `cid:${ip}:${clientTag}` : `ip:${ip}`);
    const limit = req.zprnUser ? 1200 : (clientTag ? 300 : 900);
    const check = await cache.checkRateLimit(actor, limit, 60);
    res.setHeader('X-RateLimit-Remaining', String(check.remaining));
    if (!check.allowed) {
      res.setHeader('Retry-After', '60');
      return res.status(429).json({ error: 'Rate limit exceeded. Try again shortly.' });
    }
    return next();
  }

  // ---------- Health & Public Config ----------
  app.get('/api/health', (_req, res) => {
    const repos = repoInspector.listClonedRepos();
    res.json({
      status: 'ok',
      service: 'zcoer-virtual-labs',
      pcFirstMode: true,
      environment: config.nodeEnv,
      render: {
        isRender: Boolean(process.env.RENDER),
        serviceName: process.env.RENDER_SERVICE_NAME || null
      },
      services: {
        localSqlite: {
          mode: 'pc-sqlite-active',
          path: 'data/zcoer-vlabs.db',
          counts: localDb.getCounts()
        },
        redis: cache.getStatus(),
        supabase: supabaseSvc.getStatus(),
        firebase: firebaseSvc.getStatus()
      },
      repos: {
        platformCount: repos.platform.length,
        experimentCount: repos.experiments.length
      },
      timestamp: new Date().toISOString()
    });
  });

  // ---------- VS Code IDE Workspace Instance & Compile Cache APIs (Redis + SQLite) ----------
  function cleanWsId(raw) {
    return String(raw || 'default').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 48) || 'default';
  }

  app.get('/api/ide/workspace/:wsId', async (req, res) => {
    const wsId = cleanWsId(req.params.wsId);
    const cacheKey = `ide:ws:${wsId}`;
    const saved = await cache.get(cacheKey);
    if (saved) {
      res.setHeader('X-Cache', 'HIT');
      return res.json({ ok: true, wsId, cached: true, workspace: saved });
    }
    res.setHeader('X-Cache', 'MISS');
    return res.json({ ok: true, wsId, cached: false, workspace: null });
  });

  app.put('/api/ide/workspace/:wsId', writeLimiter, async (req, res) => {
    const wsId = cleanWsId(req.params.wsId);
    const body = req.body;
    if (!body || typeof body !== 'object') {
      return res.status(400).json({ ok: false, error: 'Workspace JSON payload is required.' });
    }
    const snapshot = {
      wsId,
      name: String(body.name || wsId).slice(0, 64),
      activeLang: String(body.activeLang || 'c'),
      activeVfsPath: body.activeVfsPath ? String(body.activeVfsPath) : null,
      openTabKeys: Array.isArray(body.openTabKeys) ? body.openTabKeys.slice(0, 40) : [],
      drafts: body.drafts && typeof body.drafts === 'object' ? body.drafts : {},
      vfs: body.vfs && typeof body.vfs === 'object' ? body.vfs : { dirs: { '~': true }, files: {}, bins: {} },
      updatedAt: Number(body.updatedAt) || Date.now()
    };
    await cache.set(`ide:ws:${wsId}`, snapshot, 604800);
    return res.json({ ok: true, wsId, updatedAt: snapshot.updatedAt, mode: cache.getStatus().mode });
  });

  app.delete('/api/ide/workspace/:wsId', writeLimiter, async (req, res) => {
    const wsId = cleanWsId(req.params.wsId);
    await cache.del(`ide:ws:${wsId}`);
    return res.json({ ok: true, wsId, deleted: true });
  });

  const IDE_COMPILERS = {
    c: { primary: 'gb', gb: 'cg142', gbArgs: '-O0 -lm', j0: 103, j0Opts: '-O0 -lm', label: 'GCC 14' },
    cpp: { primary: 'gb', gb: 'g142', gbArgs: '-O0 -std=c++17', j0: 105, j0Opts: '-O0 -std=c++17', label: 'G++ 14' },
    python: { primary: 'gb', gb: 'python312', gbArgs: '', j0: 109, j0Opts: '', label: 'Python 3' },
    java: { primary: 'j0', gb: 'java2100', gbArgs: '', j0: 91, j0Opts: '', javaNormGb: true, label: 'Java' },
    typescript: { primary: 'j0', gb: null, gbArgs: '', j0: 101, j0Opts: '', label: 'TypeScript 5.6' },
    javascript: { primary: 'j0', gb: null, gbArgs: '', j0: 102, j0Opts: '', label: 'Node 22' },
    sql: { primary: 'j0', gb: null, gbArgs: '', j0: 82, j0Opts: '', sqlNorm: true, label: 'SQLite 3' },
    go: { primary: 'j0', j0: 107, label: 'Go 1.23' },
    rust: { primary: 'j0', j0: 108, label: 'Rust 1.85' },
    php: { primary: 'j0', j0: 98, label: 'PHP 8.3' },
    csharp: { primary: 'j0', j0: 51, label: 'C# Mono' },
    kotlin: { primary: 'j0', j0: 111, label: 'Kotlin 2.1' },
    swift: { primary: 'j0', j0: 83, label: 'Swift 5.2' },
    dart: { primary: 'j0', j0: 90, label: 'Dart 2.19' },
    scala: { primary: 'j0', j0: 112, label: 'Scala 3.4' },
    ruby: { primary: 'j0', j0: 72, label: 'Ruby' },
    r: { primary: 'j0', j0: 99, label: 'R 4.4' },
    bash: { primary: 'j0', j0: 46, label: 'Bash 5' },
    lua: { primary: 'j0', j0: 64, label: 'Lua 5.3' },
    perl: { primary: 'j0', j0: 85, label: 'Perl 5' },
    clang: { primary: 'j0', j0: 110, j0Opts: '-O0 -lm', label: 'Clang 19' },
    haskell: { primary: 'j0', j0: 61, label: 'Haskell' },
    elixir: { primary: 'j0', j0: 57, label: 'Elixir' },
    erlang: { primary: 'j0', j0: 58, label: 'Erlang' },
    clojure: { primary: 'j0', j0: 86, label: 'Clojure' },
    lisp: { primary: 'j0', j0: 55, label: 'Common Lisp' },
    ocaml: { primary: 'j0', j0: 65, label: 'OCaml' },
    octave: { primary: 'j0', j0: 66, label: 'Octave' },
    prolog: { primary: 'j0', j0: 69, label: 'Prolog' },
    asm: { primary: 'j0', j0: 45, label: 'NASM x86_64' },
    fortran: { primary: 'j0', j0: 59, label: 'Fortran' },
    pascal: { primary: 'j0', j0: 67, label: 'Pascal' },
    cobol: { primary: 'j0', j0: 77, label: 'COBOL' },
    fsharp: { primary: 'j0', j0: 87, label: 'F#' },
    groovy: { primary: 'j0', j0: 88, label: 'Groovy' },
    objc: { primary: 'j0', j0: 79, label: 'Objective-C' },
    dlang: { primary: 'j0', j0: 56, label: 'D' },
    vb: { primary: 'j0', j0: 84, label: 'VB.NET' },
    basic: { primary: 'j0', j0: 47, label: 'BASIC' },
    python2: { primary: 'j0', j0: 70, label: 'Python 2.7' },
    py314: { primary: 'j0', j0: 113, label: 'Python 3.14' },
    plaintext: { primary: 'j0', j0: 43, label: 'Plain Text' }
  };

  const JUDGE0_BASE = (process.env.CODESPACE_JUDGE0_URL || 'https://ce.judge0.com').replace(/\/+$/, '');

  app.get('/api/ide/languages', (_req, res) => {
    const items = Object.entries(IDE_COMPILERS).map(([id, cfg]) => ({ id, label: cfg.label, judge0Id: cfg.j0 }));
    return res.json({ ok: true, count: items.length, judge0Base: JUDGE0_BASE, languages: items });
  });

  app.get('/api/codespace/status', async (_req, res) => {
    const openVsCodeUrl = process.env.CODESPACE_OPENVSCODE_URL || '';
    const codeServerUrl = process.env.CODESPACE_CODE_SERVER_URL || '';
    const pistonUrl = process.env.CODESPACE_PISTON_URL || '';
    const ping = async (u) => {
      if (!u) return { configured: false, reachable: false, url: null };
      try {
        const r = await fetch(u, { signal: AbortSignal.timeout(1500) });
        return { configured: true, reachable: r.ok || r.status < 500, url: u };
      } catch {
        return { configured: true, reachable: false, url: u };
      }
    };
    const [ov, cs, pi] = await Promise.all([ping(openVsCodeUrl), ping(codeServerUrl), ping(pistonUrl)]);
    return res.json({ ok: true, openvscode: ov, codeServer: cs, piston: pi, judge0: { url: JUDGE0_BASE } });
  });

  function isInfraCrashText(text) {
    return /OCI runtime error|crun:\s*clone:|Resource temporarily unavailable/i.test(String(text || ''));
  }

  app.post('/api/ide/execute', writeLimiter, async (req, res) => {
    const { langId, code, stdin = '', force = false, judge0Id = null } = req.body || {};
    const cfg = IDE_COMPILERS[String(langId || '').toLowerCase()] || (Number.isInteger(Number(judge0Id)) && Number(judge0Id) > 0 ? { primary: 'j0', j0: Number(judge0Id), label: `Judge0-${judge0Id}` } : null);
    if (!cfg || typeof code !== 'string' || !code.trim()) {
      return res.status(400).json({ ok: false, error: 'Valid langId and non-empty code are required.' });
    }
    const cleanStdin = cfg.sqlNorm ? '' : String(stdin || '');
    const execHash = crypto.createHash('sha256').update(`${langId}\0${code}\0${cleanStdin}`).digest('hex').slice(0, 32);
    const cacheKey = `ide:exec:${execHash}`;

    if (!force) {
      const hit = await cache.get(cacheKey);
      if (hit && !isInfraCrashText(hit.stderr) && !/wandbox/i.test(String(hit.engine || ''))) {
        res.setHeader('X-Cache', 'HIT');
        return res.json({ ...hit, cached: true, cacheSource: cache.getStatus().mode, elapsedMs: 1 });
      }
      if (hit) await cache.del(cacheKey);
    }

    const t0 = Date.now();
    const callGb = async (sig) => {
      if (!cfg.gb) throw new Error('No Godbolt compiler for this language');
      const gbSrc = cfg.javaNormGb
        ? code.replace(/\bpublic\s+(class|interface|record|enum)\s+([A-Za-z_$][\w$]*)/g, '$1 $2')
        : code;
      const gbRes = await fetch(`https://godbolt.org/api/compiler/${encodeURIComponent(cfg.gb)}/compile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          source: gbSrc,
          options: { userArguments: cfg.gbArgs, executeParameters: { args: '', stdin: cleanStdin }, compilerOptions: { executorRequest: true } },
          allowStoreCodeDebug: true
        }),
        signal: sig
      });
      if (!gbRes.ok) throw new Error(`Godbolt HTTP ${gbRes.status}`);
      const d = await gbRes.json();
      const buildErr = (d.buildResult && Array.isArray(d.buildResult.stderr)) ? d.buildResult.stderr.map((x) => x.text).join('\n') : '';
      const runErr = Array.isArray(d.stderr) ? d.stderr.map((x) => x.text).join('\n') : '';
      const stdout = Array.isArray(d.stdout) ? d.stdout.map((x) => x.text).join('\n') : '';
      const stderr = [buildErr, runErr].filter(Boolean).join('\n').trim();
      if (isInfraCrashText(stderr)) throw new Error('Godbolt sandbox busy');
      return {
        engine: `Cloud CE-${cfg.gb}`,
        exitCode: Number(d.code ?? (d.buildResult && d.buildResult.code) ?? 0),
        elapsedMs: Date.now() - t0,
        stdout,
        stderr
      };
    };

    const callJ0 = async (sig) => {
      if (!cfg.j0) throw new Error('No Judge0 compiler for this language');
      const payload = { language_id: cfg.j0, source_code: code, stdin: cleanStdin };
      if (cfg.j0Opts) payload.compiler_options = cfg.j0Opts;
      const j0Res = await fetch(`${JUDGE0_BASE}/submissions?base64_encoded=false&wait=true`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: sig
      });
      if (!j0Res.ok) throw new Error(`Judge0 HTTP ${j0Res.status}`);
      const d = await j0Res.json();
      const stderr = [d.compile_output, d.stderr, d.message].filter(Boolean).join('\n').trim();
      if (isInfraCrashText(stderr) || (d.status && d.status.id === 13)) throw new Error(d.status?.description || 'Judge0 internal error');
      const ok = d.status && d.status.id === 3;
      return {
        engine: `Cloud Judge0-${cfg.label}`,
        exitCode: ok ? 0 : (Number(d.exit_code) || 1),
        elapsedMs: Date.now() - t0,
        stdout: d.stdout || '',
        stderr
      };
    };

    const runHedged = async () => {
      const c1 = new AbortController();
      const c2 = new AbortController();
      const t1 = setTimeout(() => c1.abort(), 11000);
      const t2 = setTimeout(() => c2.abort(), 11000);
      const firstFn = cfg.primary === 'j0' ? callJ0 : callGb;
      const backupFn = cfg.primary === 'j0' ? callGb : callJ0;
      const hasBackup = cfg.primary === 'j0' ? Boolean(cfg.gb) : Boolean(cfg.j0);

      if (!hasBackup) {
        try { return await firstFn(c1.signal); }
        finally { clearTimeout(t1); clearTimeout(t2); }
      }

      let hedgeTimer = null;
      try {
        return await new Promise((resolve, reject) => {
          let settled = false;
          let failures = 0;
          let lastErr = null;
          let backupStarted = false;
          const finish = (val) => {
            if (settled) return;
            settled = true;
            clearTimeout(hedgeTimer); clearTimeout(t1); clearTimeout(t2);
            c1.abort(); c2.abort();
            resolve(val);
          };
          const fail = (err) => {
            lastErr = err;
            failures++;
            if (!backupStarted) { startBackup(); return; }
            if (failures >= 2 && !settled) {
              settled = true;
              clearTimeout(hedgeTimer); clearTimeout(t1); clearTimeout(t2);
              reject(lastErr || new Error('All cloud compilers failed'));
            }
          };
          const startBackup = () => {
            if (backupStarted || settled) return;
            backupStarted = true;
            backupFn(c2.signal).then(finish, fail);
          };
          firstFn(c1.signal).then(finish, fail);
          hedgeTimer = setTimeout(startBackup, cfg.primary === 'j0' ? 2000 : 1800);
        });
      } finally {
        clearTimeout(hedgeTimer); clearTimeout(t1); clearTimeout(t2);
      }
    };

    try {
      const result = await cache.coalesce(cacheKey, () => cache.runQueued('compiler', 6, runHedged));
      if (!isInfraCrashText(result.stderr)) await cache.set(cacheKey, result, 1800);
      res.setHeader('X-Cache', 'MISS');
      return res.json({ ...result, cached: false, cacheSource: cache.getStatus().mode });
    } catch (err) {
      return res.status(502).json({ ok: false, error: err.message || 'Compiler execution failed' });
    }
  });

  // ---------- PC Offline Preload & Local Backup APIs ----------
  app.get('/api/offline/manifest', async (_req, res) => {
    const cacheKey = 'offline:manifest:v3';
    const cached = await cache.get(cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return res.json(cached);
    }
    const manifest = buildOfflineManifest();
    await cache.set(cacheKey, manifest, 600);
    res.setHeader('X-Cache', 'MISS');
    return res.json(manifest);
  });

  app.get('/api/pc/backup', requireAdmin, (_req, res) => {
    const data = localDb.exportBackup();
    res.setHeader('Content-Disposition', 'attachment; filename="zcoer-vlabs-pc-backup.json"');
    res.json(data);
  });

  app.post('/api/pc/restore', writeLimiter, requireAdmin, (req, res) => {
    try {
      const result = localDb.importBackup(req.body);
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({ ok: false, error: err.message });
    }
  });

  // Local handler for cloned upstream simulations that call telemetry endpoints
  app.all('/api/sim-telemetry*', (_req, res) => {
    res.json({ ok: true, local: true });
  });

  app.get('/api/config/public', (_req, res) => {
    // Strictly expose ONLY public client keys (never service_role or private keys)
    res.json({
      firebase: firebaseSvc.getPublicWebConfig(),
      supabase: {
        configured: Boolean(config.supabase.url && config.supabase.publishableKey),
        url: config.supabase.url || null,
        publishableKey: config.supabase.publishableKey || null
      },
      endpoints: {
        health: '/api/health',
        labs: '/api/labs',
        observations: '/api/observations',
        offlineManifest: '/api/offline/manifest'
      }
    });
  });

  // ---------- Cached Catalog & Descriptor API (Redis Cache Layer) ----------
  app.get('/api/labs', async (_req, res) => {
    const cacheKey = 'catalog:descriptor';
    const cached = await cache.get(cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return res.json(cached);
    }

    const descriptorPath = path.join(config.rootDir, 'lab-descriptor.json');
    const descriptor = JSON.parse(fs.readFileSync(descriptorPath, 'utf8'));
    const repos = repoInspector.listClonedRepos();
    const payload = { descriptor, clonedRepos: repos };

    await cache.set(cacheKey, payload, 180);
    res.setHeader('X-Cache', 'MISS');
    return res.json(payload);
  });

  app.get('/api/repos', async (_req, res) => {
    const cacheKey = 'repos:inventory';
    const cached = await cache.get(cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return res.json(cached);
    }

    const repos = repoInspector.listClonedRepos();
    await cache.set(cacheKey, repos, 300);
    res.setHeader('X-Cache', 'MISS');
    return res.json(repos);
  });

  app.get('/api/cache/stats', (_req, res) => {
    res.json(cache.getStatus());
  });

  app.get('/api/stats', async (_req, res) => {
    const cached = await cache.get('platform:stats:v1');
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return res.json({ ...cached, cache: cache.getStatus() });
    }
    let stats = { totalLabs: 2469, interactiveCount: 16, instituteCount: 17, consortiumCount: 2436, suiteCount: 271, branchCount: 12, categoryCount: 43 };
    try {
      const idxPath = path.join(config.rootDir, 'assets', 'data', 'labs-index.json');
      if (fs.existsSync(idxPath)) {
        const parsed = JSON.parse(fs.readFileSync(idxPath, 'utf8'));
        if (parsed && parsed.stats) stats = parsed.stats;
      }
    } catch {}
    const payload = { ok: true, zeroLogin: true, stats };
    await cache.set('platform:stats:v1', payload, 600);
    res.setHeader('X-Cache', 'MISS');
    return res.json({ ...payload, cache: cache.getStatus() });
  });

  // Redis/RAM cached JSON delivery for compact index & per-suite experiment metadata
  app.get('/assets/data/labs-index.json', async (_req, res) => {
    let payload = await cache.get('data:labs-index:v3');
    if (payload) {
      res.setHeader('X-Cache', 'HIT');
      res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
      return res.json(payload);
    }
    const diskPath = path.join(config.rootDir, 'assets', 'data', 'labs-index.json');
    if (!fs.existsSync(diskPath)) return res.status(404).json({ error: 'Index not built' });
    payload = JSON.parse(fs.readFileSync(diskPath, 'utf8'));
    await cache.set('data:labs-index:v3', payload, 600);
    res.setHeader('X-Cache', 'MISS');
    res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    return res.json(payload);
  });

  app.get('/assets/data/experiments/:suiteFile', async (req, res, next) => {
    const cleanFile = String(req.params.suiteFile || '').replace(/[^a-zA-Z0-9_.-]/g, '');
    if (!cleanFile.endsWith('.json')) return next();
    const cacheKey = `data:suite:${cleanFile}`;
    let payload = await cache.get(cacheKey);
    if (payload) {
      res.setHeader('X-Cache', 'HIT');
      res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
      return res.json(payload);
    }
    const diskPath = path.join(config.rootDir, 'assets', 'data', 'experiments', cleanFile);
    if (!fs.existsSync(diskPath)) return res.status(404).json({ error: 'Suite metadata not found' });
    payload = JSON.parse(fs.readFileSync(diskPath, 'utf8'));
    await cache.set(cacheKey, payload, 600);
    res.setHeader('X-Cache', 'MISS');
    res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    return res.json(payload);
  });

  app.post('/api/telemetry/launch', writeLimiter, async (req, res) => {
    const expId = String((req.body && req.body.expId) || '').trim();
    if (!expId) return res.status(400).json({ error: 'expId is required' });
    const launches = await cache.trackLaunch(expId, req.body.label || expId);
    return res.json({ expId, launches });
  });

  // ---------- Student Observations, Nodal Requests & Feedback (Supabase + Firebase + Local) ----------
  app.get('/api/observations', async (req, res) => {
    const expId = req.query.expId ? String(req.query.expId) : null;
    const prn = (req.zprnUser && req.zprnUser.role === 'student')
      ? req.zprnUser.zprn
      : (req.query.prn ? String(req.query.prn).trim().toUpperCase() : null);
    const result = await supabaseSvc.listObservations(expId, prn);
    res.json(result);
  });

  app.post('/api/observations', writeLimiter, async (req, res) => {
    const body = req.body || {};
    if (!body.expId) return res.status(400).json({ error: 'expId is required' });
    const record = {
      expId: body.expId,
      studentName: body.studentName || (req.zprnUser ? req.zprnUser.fullName : null),
      prn: body.prn || (req.zprnUser ? req.zprnUser.zprn : null),
      ownerUid: req.authUser ? req.authUser.uid : body.ownerUid || null,
      payload: body.payload || {}
    };
    const saved = await supabaseSvc.addObservation(record);
    const fbSync = await firebaseSvc.mirrorObservation(saved.row);
    return res.status(201).json({ ...saved, firebaseMirror: fbSync });
  });

  app.post('/api/nodal-requests', writeLimiter, async (req, res) => {
    const body = req.body || {};
    if (!body.name || !body.email || !body.message) {
      return res.status(400).json({ error: 'name, email, and message are required' });
    }
    const saved = await supabaseSvc.addNodalRequest(body);
    return res.status(201).json(saved);
  });

  app.post('/api/bug-reports', writeLimiter, async (req, res) => {
    const body = req.body || {};
    if (!body.message) return res.status(400).json({ error: 'message is required' });
    const saved = await supabaseSvc.addBugReport(body);
    return res.status(201).json(saved);
  });

  app.post('/api/ratings', writeLimiter, async (req, res) => {
    const body = req.body || {};
    if (!body.expId) return res.status(400).json({ error: 'expId is required' });
    const saved = await supabaseSvc.addRating(body);
    return res.status(201).json(saved);
  });

  // ---------- /developer Engineering APIs (Wired to cloned virtual-labs repos) ----------
  app.get('/api/developer/overview', (_req, res) => {
    const repos = repoInspector.listClonedRepos();
    res.json({
      phases: [
        { phase: 1, name: 'Backend API & Official Repo Wiring', status: 'operational' },
        { phase: 2, name: 'Redis Caching, Telemetry & Rate Limiting', status: cache.getStatus().mode },
        { phase: 3, name: 'Supabase Postgres Schema & RLS', status: supabaseSvc.getStatus().mode },
        { phase: 4, name: 'Firebase Auth, Firestore Rules & Hosting', status: firebaseSvc.getStatus().mode },
        { phase: 5, name: 'Render Blueprint & /developer Portal', status: 'operational' }
      ],
      services: {
        redis: cache.getStatus(),
        supabase: supabaseSvc.getStatus(),
        firebase: firebaseSvc.getStatus()
      },
      repos
    });
  });

  app.get('/api/developer/repo-tree', async (req, res) => {
    try {
      const group = String(req.query.group || 'platform');
      const repo = String(req.query.repo || 'ph3-exp-template');
      const cacheKey = `repo:tree:${group}:${repo}`;
      const cached = await cache.get(cacheKey);
      if (cached) {
        res.setHeader('X-Cache', 'HIT');
        return res.json(cached);
      }
      const tree = repoInspector.getRepoTree(group, repo);
      const payload = { group, repo, count: tree.length, entries: tree };
      await cache.set(cacheKey, payload, 300);
      res.setHeader('X-Cache', 'MISS');
      return res.json(payload);
    } catch (err) {
      return res.status(err.statusCode || 400).json({ error: err.message });
    }
  });

  app.get('/api/developer/repo-file', (req, res) => {
    try {
      const group = String(req.query.group || 'platform');
      const repo = String(req.query.repo || 'ph3-exp-template');
      const filePath = String(req.query.path || 'README.md');
      const fileData = repoInspector.readRepoFile(group, repo, filePath);
      return res.json({ group, repo, ...fileData });
    } catch (err) {
      return res.status(err.statusCode || 400).json({ error: err.message });
    }
  });

  app.post('/api/developer/validate-descriptor', (req, res) => {
    try {
      const result = repoInspector.validateDescriptor(req.body);
      return res.json(result);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/developer/scaffold', (req, res) => {
    const scaffold = repoInspector.buildPhase3Scaffold(req.body || {});
    return res.json(scaffold);
  });

  app.post('/api/developer/cache/flush', requireAdmin, async (_req, res) => {
    const result = await cache.flush();
    res.json(result);
  });

  // ---------- Clean 4-Page Routes + Legacy Redirects ----------
  const pageMap = {
    '/': 'index.html',
    '/labs': 'labs.html',
    '/lab': 'lab.html',
    '/simulation': 'simulation.html',
    '/sim-fullscreen': 'sim-fullscreen.html',
    '/aim': 'aim.html',
    '/theory': 'theory.html',
    '/procedure': 'procedure.html',
    '/report': 'report.html',
    '/references': 'references.html',
    '/compiler': 'compiler.html',
    '/ide': 'compiler.html',
    '/ide.html': 'compiler.html',
    '/zeal': 'zeal.html',
    '/zeal.html': 'zeal.html',
    '/repos': 'zeal.html',
    '/mirrors': 'zeal.html',
    '/index.html/zeal': 'zeal.html'
  };

  Object.entries(pageMap).forEach(([route, file]) => {
    app.get(route, (_req, res) => {
      res.sendFile(path.join(config.rootDir, file));
    });
  });

  app.get(['/developer', '/developer.html'], (_req, res) => {
    res.redirect(301, '/zeal?tab=developer');
  });
  app.get(['/nodal', '/nodal-outreach.html'], (_req, res) => {
    res.redirect(301, '/');
  });
  app.get(['/discipline', '/discipline.html', '/explorer', '/explorer.html'], (req, res) => {
    const q = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    res.redirect(301, `/labs${q}`);
  });
  app.get(['/workspace', '/workspace.html'], (req, res) => {
    const q = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    res.redirect(301, `/lab${q}`);
  });

  // Serve static frontend assets and cloned repos/ safely (block server/supabase/data/tests)
  const blockedPrefixes = ['/server', '/supabase', '/data', '/tests', '/.env', '/.git', '/node_modules'];
  app.use((req, res, next) => {
    if (blockedPrefixes.some((p) => req.path.toLowerCase().startsWith(p))) {
      return res.status(403).json({ error: 'Access denied' });
    }
    return next();
  });

  app.use('/assets', express.static(path.join(config.rootDir, 'assets'), { maxAge: '1h', etag: true }));
  app.use('/repos', express.static(path.join(config.rootDir, 'repos'), { maxAge: '1h', etag: true }));
  app.use(express.static(config.rootDir, { extensions: ['html'], etag: true }));

  return app;
}

module.exports = { createApp };
