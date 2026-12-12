/**
 * ZCOER Virtual Labs — Express Full-Stack Application
 * Combines static & cloned virtual-labs repos with Redis, Supabase, Firebase & /developer APIs.
 */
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

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false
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

  function isFacultyOrTeacher(u) {
    return Boolean(u && (u.role === 'admin' || ((u.role === 'faculty' || u.role === 'teacher') && u.approvalStatus === 'approved')));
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

  app.get('/api/admin/overview', (req, res) => {
    if (!req.zprnUser || req.zprnUser.role !== 'admin') {
      return res.status(403).json({ ok: false, error: 'ZCOER Admin login required.' });
    }
    return res.json({ ok: true, ...localDb.getAdminOverview() });
  });

  app.post('/api/admin/teachers/:zprn/status', writeLimiter, (req, res) => {
    if (!req.zprnUser || req.zprnUser.role !== 'admin') {
      return res.status(403).json({ ok: false, error: 'ZCOER Admin login required.' });
    }
    try {
      const status = String((req.body && req.body.status) || 'approved').toLowerCase();
      const updated = localDb.setTeacherApprovalStatus(req.params.zprn, status);
      return res.json({ ok: true, updated, zprn: String(req.params.zprn).toUpperCase(), status });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/admin/change-passcode', writeLimiter, (req, res) => {
    if (!req.zprnUser || req.zprnUser.role !== 'admin') {
      return res.status(403).json({ ok: false, error: 'ZCOER Admin login required.' });
    }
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
    if (!req.zprnUser) return res.status(401).json({ ok: false, error: 'Sign in required.' });
    const lectures = localDb.listLabLectures({ department: req.query.department || null });
    const myPresenty = {};
    if (req.zprnUser.role === 'student') {
      lectures.forEach((l) => {
        const rep = localDb.getLecturePresentyReport(l.id);
        const match = rep && rep.rows.find((r) => r.zprn === req.zprnUser.zprn);
        if (match) myPresenty[l.id] = match.status;
      });
    }
    return res.json({ ok: true, lectures, myPresenty });
  });

  app.post('/api/lectures', writeLimiter, (req, res) => {
    if (!isFacultyOrTeacher(req.zprnUser)) {
      return res.status(403).json({ ok: false, error: 'Approved Teacher/Faculty access required.' });
    }
    try {
      const body = req.body || {};
      const lecture = localDb.createLabLecture({
        ...body,
        teacherZprn: req.zprnUser.zprn,
        teacherName: req.zprnUser.fullName
      });
      return res.status(201).json({ ok: true, lecture });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.get('/api/lectures/:id/report', (req, res) => {
    if (!isFacultyOrTeacher(req.zprnUser)) {
      return res.status(403).json({ ok: false, error: 'Approved Teacher/Faculty access required.' });
    }
    const report = localDb.getLecturePresentyReport(req.params.id);
    if (!report) return res.status(404).json({ ok: false, error: 'Lecture session not found.' });
    return res.json({ ok: true, ...report });
  });

  app.post('/api/lectures/:id/presenty/bulk', writeLimiter, (req, res) => {
    if (!isFacultyOrTeacher(req.zprnUser)) {
      return res.status(403).json({ ok: false, error: 'Approved Teacher/Faculty access required.' });
    }
    try {
      const status = (req.body && req.body.status) === 'Absent' ? 'Absent' : 'Present';
      const count = localDb.bulkMarkStudentPresenty(req.params.id, status, 'Teacher Bulk Roll Call');
      return res.json({ ok: true, count, status });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.delete('/api/lectures/:id', writeLimiter, (req, res) => {
    if (!isFacultyOrTeacher(req.zprnUser)) {
      return res.status(403).json({ ok: false, error: 'Approved Teacher/Faculty access required.' });
    }
    const deleted = localDb.deleteLabLecture(req.params.id);
    return res.json({ ok: true, deleted });
  });

  app.post('/api/lectures/:id/presenty', writeLimiter, (req, res) => {
    if (!req.zprnUser) return res.status(401).json({ ok: false, error: 'Sign in required.' });
    try {
      const body = req.body || {};
      const isTeacher = isFacultyOrTeacher(req.zprnUser);
      const studentZprn = isTeacher && body.studentZprn ? body.studentZprn : req.zprnUser.zprn;
      const result = localDb.markStudentPresenty({
        lectureId: req.params.id,
        studentZprn,
        studentName: isTeacher && body.studentName ? body.studentName : req.zprnUser.fullName,
        department: isTeacher && body.department ? body.department : req.zprnUser.department,
        division: isTeacher && body.division ? body.division : req.zprnUser.division,
        status: isTeacher ? (body.status || 'Present') : 'Present',
        experimentsCompleted: body.experimentsCompleted || 0,
        observationsLogged: body.observationsLogged || 0,
        markedVia: isTeacher ? (body.markedVia || 'Teacher Register') : (body.markedVia || 'Student Check-In')
      });
      return res.json({ ok: true, record: result });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err.message });
    }
  });

  // Rate limit middleware for write endpoints
  async function writeLimiter(req, res, next) {
    const ip = req.ip || req.socket.remoteAddress || 'local';
    const check = await cache.checkRateLimit(ip, 90, 60);
    res.setHeader('X-RateLimit-Remaining', String(check.remaining));
    if (!check.allowed) {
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

  app.get('/api/pc/backup', (_req, res) => {
    const data = localDb.exportBackup();
    res.setHeader('Content-Disposition', 'attachment; filename="zcoer-vlabs-pc-backup.json"');
    res.json(data);
  });

  app.post('/api/pc/restore', writeLimiter, (req, res) => {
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

  app.post('/api/developer/cache/flush', async (_req, res) => {
    const result = await cache.flush();
    res.json(result);
  });

  // ---------- Clean 4-Page Routes + Legacy Redirects ----------
  const pageMap = {
    '/': 'index.html',
    '/labs': 'labs.html',
    '/lab': 'lab.html',
    '/login': 'login.html',
    '/zeal': 'zeal.html',
    '/zeal.html': 'zeal.html',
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

  app.use(express.static(config.rootDir, { extensions: ['html'] }));

  return app;
}

module.exports = { createApp };
