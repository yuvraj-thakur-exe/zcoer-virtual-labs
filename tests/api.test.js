/**
 * Automated Integration Tests for ZCOER Virtual Labs Full-Stack API & /developer Portal
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../server/app');
const cache = require('../server/services/redis');

let server;
let baseUrl;

test.before(async () => {
  const app = createApp();
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await cache.close();
  await new Promise((resolve) => server.close(resolve));
});

test('GET /api/health reports PC-first SQLite, 5-phase service layers and cloned repos', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'ok');
  assert.equal(body.pcFirstMode, true);
  assert.equal(body.services.localSqlite.mode, 'pc-sqlite-active');
  assert.ok(body.services.redis);
  assert.ok(body.services.supabase);
  assert.ok(body.services.firebase);
  assert.equal(body.repos.platformCount, 7);
  assert.equal(body.repos.experimentCount, 17);
});

test('GET /api/offline/manifest, /api/pc/backup, and /api/sim-telemetry support complete PC mode', async () => {
  const manRes = await fetch(`${baseUrl}/api/offline/manifest`);
  assert.equal(manRes.status, 200);
  const manifest = await manRes.json();
  assert.ok(manifest.fileCount > 50, `Expected >50 files in manifest, got ${manifest.fileCount}`);
  assert.ok(manifest.files.includes('/index.html'));
  assert.ok(manifest.files.some((f) => f.startsWith('/repos/experiments/')));

  const bkRes = await fetch(`${baseUrl}/api/pc/backup`);
  assert.equal(bkRes.status, 200);
  const bk = await bkRes.json();
  assert.equal(bk.app, 'zcoer-virtual-labs');
  assert.ok(Array.isArray(bk.observations));

  const telRes = await fetch(`${baseUrl}/api/sim-telemetry`, { method: 'PUT' });
  assert.equal(telRes.status, 200);
});

test('GET /api/labs populates Redis cache on first request and hits on second', async () => {
  await fetch(`${baseUrl}/api/developer/cache/flush`, { method: 'POST' });

  const r1 = await fetch(`${baseUrl}/api/labs`);
  assert.equal(r1.status, 200);
  assert.equal(r1.headers.get('x-cache'), 'MISS');

  const r2 = await fetch(`${baseUrl}/api/labs`);
  assert.equal(r2.status, 200);
  assert.equal(r2.headers.get('x-cache'), 'HIT');
});

test('POST /api/developer/validate-descriptor uses official ph3-lab-mgmt schema', async () => {
  const labsRes = await fetch(`${baseUrl}/api/labs`);
  const { descriptor } = await labsRes.json();

  const validRes = await fetch(`${baseUrl}/api/developer/validate-descriptor`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(descriptor)
  });
  const validBody = await validRes.json();
  assert.equal(validBody.valid, true);

  const invalidRes = await fetch(`${baseUrl}/api/developer/validate-descriptor`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lab: 'Incomplete' })
  });
  const invalidBody = await invalidRes.json();
  assert.equal(invalidBody.valid, false);
  assert.ok(invalidBody.errors.length > 0);
});

test('GET /api/developer/repo-tree and /repo-file prevent path traversal and read real repos', async () => {
  const treeRes = await fetch(`${baseUrl}/api/developer/repo-tree?group=platform&repo=ph3-exp-template`);
  assert.equal(treeRes.status, 200);
  const tree = await treeRes.json();
  assert.ok(tree.entries.some((e) => e.path === 'README.md'));

  const fileRes = await fetch(`${baseUrl}/api/developer/repo-file?group=platform&repo=ph3-exp-template&path=README.md`);
  assert.equal(fileRes.status, 200);
  const fileBody = await fileRes.json();
  assert.ok(fileBody.content.length > 0);

  const traversalRes = await fetch(`${baseUrl}/api/developer/repo-file?group=platform&repo=ph3-exp-template&path=../../package.json`);
  assert.equal(traversalRes.status, 403);
});

test('POST /api/observations and /api/telemetry/launch persist and track activity', async () => {
  const obsRes = await fetch(`${baseUrl}/api/observations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      expId: 'sorting-algo',
      studentName: 'Test Student',
      prn: 'ZCOER-001',
      payload: { Algorithm: 'MERGE', ArraySize: 16 }
    })
  });
  assert.equal(obsRes.status, 201);

  const launchRes = await fetch(`${baseUrl}/api/telemetry/launch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ expId: 'sorting-algo', label: 'Sorting' })
  });
  assert.equal(launchRes.status, 200);
  const launchData = await launchRes.json();
  assert.ok(launchData.launches >= 1);
});

test('Clean extensionless HTML routes return HTTP 200, /developer redirects, and block /server', async () => {
  for (const route of ['/', '/labs', '/lab']) {
    const res = await fetch(`${baseUrl}${route}`);
    assert.equal(res.status, 200, `Expected 200 for ${route}`);
    const text = await res.text();
    assert.ok(text.includes('<!DOCTYPE html>'));
  }

  const devRes = await fetch(`${baseUrl}/developer`, { redirect: 'manual' });
  assert.equal(devRes.status, 301);

  const blocked = await fetch(`${baseUrl}/server/config.js`);
  assert.equal(blocked.status, 403);

  const loginPage = await fetch(`${baseUrl}/login`);
  assert.equal(loginPage.status, 200);
  const loginHtml = await loginPage.text();
  assert.ok(loginHtml.includes('College ZPRN'));

  const manifestRes = await fetch(`${baseUrl}/manifest.webmanifest`);
  assert.equal(manifestRes.status, 200);
  const manifestJson = await manifestRes.json();
  assert.equal(manifestJson.short_name, 'ZCOER VLabs');

  const staticPackRes = await fetch(`${baseUrl}/offline-manifest.json`);
  assert.equal(staticPackRes.status, 200);
  const staticPack = await staticPackRes.json();
  assert.ok(staticPack.files.includes('/404.html'));
});

test('College ZPRN & Password login, session check, roster authorization, and password change', async () => {
  const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ zprn: 'ZPRN2024CS001', password: 'wrong-password' })
  });
  assert.equal(badLogin.status, 401);

  const goodLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ zprn: 'zprn2024cs001', password: 'Zcoer@2024' })
  });
  assert.equal(goodLogin.status, 200);
  const studentSession = await goodLogin.json();
  assert.equal(studentSession.ok, true);
  assert.equal(studentSession.user.zprn, 'ZPRN2024CS001');
  assert.equal(studentSession.user.role, 'student');

  const unauthMe = await fetch(`${baseUrl}/api/auth/me`);
  assert.equal(unauthMe.status, 401);

  const studentMe = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${studentSession.token}` }
  });
  assert.equal(studentMe.status, 200);
  const studentMeData = await studentMe.json();
  assert.equal(studentMeData.user.zprn, 'ZPRN2024CS001');

  const forbiddenRoster = await fetch(`${baseUrl}/api/auth/roster`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${studentSession.token}`
    },
    body: JSON.stringify({ zprn: 'ZPRN2024TMP01', fullName: 'Blocked Student', password: 'Password1' })
  });
  assert.equal(forbiddenRoster.status, 403);

  const facLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ zprn: 'FAC-ZCOER-01', password: 'Zeal@Faculty1' })
  });
  assert.equal(facLogin.status, 200);
  const facSession = await facLogin.json();
  assert.equal(facSession.user.role, 'faculty');

  const issueRes = await fetch(`${baseUrl}/api/auth/roster`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${facSession.token}`
    },
    body: JSON.stringify({
      zprn: 'ZPRN2024TEST99',
      fullName: 'Automated Test Student',
      department: 'Computer Engineering',
      division: 'Div C',
      role: 'student',
      password: 'TempPass99'
    })
  });
  assert.equal(issueRes.status, 201);

  const newStudentLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ zprn: 'ZPRN2024TEST99', password: 'TempPass99' })
  });
  assert.equal(newStudentLogin.status, 200);
  const newSession = await newStudentLogin.json();

  const chPassRes = await fetch(`${baseUrl}/api/auth/change-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${newSession.token}`
    },
    body: JSON.stringify({ oldPassword: 'TempPass99', newPassword: 'UpdatedPass99' })
  });
  assert.equal(chPassRes.status, 200);

  // Bulk CSV Roster import (blocked for students, allowed for faculty)
  const bulkDenied = await fetch(`${baseUrl}/api/auth/roster/bulk`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentSession.token}` },
    body: JSON.stringify({ csv: 'zprn,fullName,department,division,role,password\nZPRN2024BULK1,Bulk One,Computer Engineering,SE-A,student,BulkPass1' })
  });
  assert.equal(bulkDenied.status, 403);

  const bulkAllowed = await fetch(`${baseUrl}/api/auth/roster/bulk`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${facSession.token}` },
    body: JSON.stringify({ csv: 'zprn,fullName,department,division,role,password\nZPRN2024BULK1,Bulk One,Computer Engineering,SE-A,student,BulkPass1' })
  });
  assert.equal(bulkAllowed.status, 201);
  const bulkData = await bulkAllowed.json();
  assert.equal(bulkData.count, 1);

  // Observations scoping: signed-in student only sees their own ZPRN rows even if passing another ?prn=
  const postOwn = await fetch(`${baseUrl}/api/observations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentSession.token}` },
    body: JSON.stringify({ expId: 'sorting-algo', payload: { Algorithm: 'QUICK', Comparisons: 12 } })
  });
  assert.equal(postOwn.status, 201);

  const scopedObs = await fetch(`${baseUrl}/api/observations?expId=sorting-algo&prn=ZCOER-001`, {
    headers: { Authorization: `Bearer ${studentSession.token}` }
  });
  assert.equal(scopedObs.status, 200);
  const scopedData = await scopedObs.json();
  assert.ok(scopedData.rows.length >= 1);
  assert.ok(scopedData.rows.every((r) => r.prn === 'ZPRN2024CS001'));

  // Self-deletion blocked; test account cleanup succeeds
  const selfDel = await fetch(`${baseUrl}/api/auth/roster/FAC-ZCOER-01`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${facSession.token}` }
  });
  assert.equal(selfDel.status, 400);

  for (const tmpZ of ['ZPRN2024TEST99', 'ZPRN2024BULK1', 'ZPRN2024QA99']) {
    const delRes = await fetch(`${baseUrl}/api/auth/roster/${tmpZ}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${facSession.token}` }
    });
    assert.equal(delRes.status, 200);
  }

  await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentSession.token}` }
  });
  const afterLogoutMe = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${studentSession.token}` }
  });
  assert.equal(afterLogoutMe.status, 401);
});

test('Direct student ZPRN self-login, gated teacher registration, /zeal admin confirmation & lab lecture presenty', async () => {
  // Verify /zeal and /index.html/zeal both serve the Admin Confirmation page
  for (const r of ['/zeal', '/index.html/zeal']) {
    const res = await fetch(`${baseUrl}${r}`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('zealAdminHost'));
  }

  // Admin pre-cleanup so test is 100% repeatable
  const admLogin = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ adminId: 'ZCOER-ADMIN', passcode: process.env.ZCOER_ADMIN_PASS || 'ZealAdmin@2026' })
  });
  assert.equal(admLogin.status, 200);
  const admSession = await admLogin.json();
  for (const z of ['ZPRN2025SELF99', 'TCH-ZCOER-99']) {
    await fetch(`${baseUrl}/api/auth/roster/${z}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${admSession.token}` }
    });
  }

  // Brand-new student signs in directly without faculty pre-registration
  const selfActivate = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      zprn: 'ZPRN2025SELF99',
      password: 'SelfPass99',
      mode: 'student',
      fullName: 'Self Registered Student',
      department: 'Computer Engineering',
      division: 'TE-B / B2'
    })
  });
  assert.equal(selfActivate.status, 200);
  const stuData = await selfActivate.json();
  assert.equal(stuData.ok, true);
  assert.equal(stuData.isNew, true);
  assert.equal(stuData.user.zprn, 'ZPRN2025SELF99');

  // Existing self-registered ZPRN enforces password strictly
  const wrongPass = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ zprn: 'ZPRN2025SELF99', password: 'WrongPassword', mode: 'student' })
  });
  assert.equal(wrongPass.status, 401);

  // Teacher registers -> starts pending & blocked from Teacher Login until approved on /zeal
  const tReg = await fetch(`${baseUrl}/api/auth/teacher/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      zprn: 'TCH-ZCOER-99',
      fullName: 'Prof. QA Teacher',
      email: 'qa.teacher@zcoer.in',
      department: 'Computer Engineering',
      subjects: 'DSA Lab',
      password: 'TeacherPass99'
    })
  });
  assert.equal(tReg.status, 201);

  const tBlocked = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ zprn: 'TCH-ZCOER-99', password: 'TeacherPass99', mode: 'teacher' })
  });
  assert.equal(tBlocked.status, 403);
  const blockedBody = await tBlocked.json();
  assert.equal(blockedBody.approvalStatus, 'pending');

  // Admin confirms TCH-ZCOER-99 on /zeal API
  const ovRes = await fetch(`${baseUrl}/api/admin/overview`, {
    headers: { Authorization: `Bearer ${admSession.token}` }
  });
  assert.equal(ovRes.status, 200);
  const ovData = await ovRes.json();
  assert.ok(ovData.pendingTeachers.some((t) => t.zprn === 'TCH-ZCOER-99'));

  const approveRes = await fetch(`${baseUrl}/api/admin/teachers/TCH-ZCOER-99/status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admSession.token}` },
    body: JSON.stringify({ status: 'approved' })
  });
  assert.equal(approveRes.status, 200);

  // Approved teacher signs in cleanly & conducts a Lab Lecture
  const tLoginOk = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ zprn: 'TCH-ZCOER-99', password: 'TeacherPass99', mode: 'teacher' })
  });
  assert.equal(tLoginOk.status, 200);
  const tSession = await tLoginOk.json();
  assert.equal(tSession.user.role, 'teacher');

  const createLec = await fetch(`${baseUrl}/api/lectures`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tSession.token}` },
    body: JSON.stringify({
      title: 'Binary Search Tree Lab Lecture',
      department: 'Computer Engineering',
      division: 'TE-B / B2',
      experimentId: 'bst-graph'
    })
  });
  assert.equal(createLec.status, 201);
  const lecData = await createLec.json();

  // Student marks Presenty on the Lab Lecture
  const stuCheckIn = await fetch(`${baseUrl}/api/lectures/${lecData.lecture.id}/presenty`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${stuData.token}` },
    body: JSON.stringify({ status: 'Present', markedVia: 'Lab Workbench' })
  });
  assert.equal(stuCheckIn.status, 200);

  // Teacher downloads Lab Lecture Presenty Report
  const repRes = await fetch(`${baseUrl}/api/lectures/${lecData.lecture.id}/report`, {
    headers: { Authorization: `Bearer ${tSession.token}` }
  });
  assert.equal(repRes.status, 200);
  const repData = await repRes.json();
  assert.ok(repData.rows.some((r) => r.zprn === 'ZPRN2025SELF99' && r.status === 'Present'));
  assert.ok(repData.summary.presentCount >= 1);

  // Bulk mark all Present + cleanup temporary lecture & accounts
  const bulkPres = await fetch(`${baseUrl}/api/lectures/${lecData.lecture.id}/presenty/bulk`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tSession.token}` },
    body: JSON.stringify({ status: 'Present' })
  });
  assert.equal(bulkPres.status, 200);
  const bulkPresData = await bulkPres.json();
  assert.ok(bulkPresData.count >= 1);

  const delLec = await fetch(`${baseUrl}/api/lectures/${lecData.lecture.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tSession.token}` }
  });
  assert.equal(delLec.status, 200);

  // Cleanup temp accounts using Admin token
  for (const z of ['ZPRN2025SELF99', 'TCH-ZCOER-99']) {
    await fetch(`${baseUrl}/api/auth/roster/${z}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${admSession.token}` }
    });
  }
});
