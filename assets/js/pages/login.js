/**
 * ZCOER Virtual Labs — College ZPRN Self-Login, Gated Teacher Portal & Lab Lecture Presenty
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  document.addEventListener('DOMContentLoaded', function () {
    ZCOER.shell.init('login');
    const esc = ZCOER.escapeHtml;
    const host = document.getElementById('loginViewHost');
    const nextUrl = new URLSearchParams(global.location.search).get('next') || '';
    let authTab = 'student';

    function renderLoggedOut() {
      host.innerHTML = `
        <div class="card" style="padding:26px;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:14px; flex-wrap:wrap; margin-bottom:20px; padding-bottom:16px; border-bottom:1px solid var(--border);">
            <div style="display:flex; align-items:center; gap:12px;">
              <img src="assets/images/zes-logo.png" alt="Zeal Education Society Crest" style="width:48px; height:48px; object-fit:contain; border-radius:10px; background:#fff; padding:3px; border:1px solid var(--border);" />
              <div>
                <div style="font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.06em; color:var(--primary);">ZCOER Institutional Access</div>
                <h1 style="font-size:22px; font-weight:800;">Student ZPRN &amp; Teacher Portal</h1>
              </div>
            </div>
            <div class="filter-pills" role="tablist" aria-label="Account Mode">
              <button type="button" class="filter-pill ${authTab === 'student' ? 'active' : ''}" data-atab="student">Student Sign In</button>
              <button type="button" class="filter-pill ${authTab === 'teacher' ? 'active' : ''}" data-atab="teacher">Teacher Login</button>
              <button type="button" class="filter-pill ${authTab === 'register-teacher' ? 'active' : ''}" data-atab="register-teacher">Register Teacher</button>
            </div>
          </div>

          <div class="grid-2" style="gap:24px; align-items:start;">
            <section>
              ${authTab === 'student' ? `
                <h2 style="font-size:18px; font-weight:800; margin-bottom:6px;">Direct Student Sign In (ZPRN No.)</h2>
                <p style="font-size:13px; color:var(--muted); margin-bottom:14px;">
                  Enter any valid College <strong>ZPRN Number &amp; Password</strong>. Returning students sign straight in; first-time ZPRNs activate automatically without waiting for faculty.
                </p>
                <form id="zprnStudentForm" style="display:flex; flex-direction:column; gap:12px;">
                  <div>
                    <label for="loginZprn" style="display:block; font-size:12.5px; font-weight:600; margin-bottom:4px;">College ZPRN Number</label>
                    <input id="loginZprn" class="input mono" type="text" required placeholder="e.g. ZPRN2025CS104" autocomplete="username" />
                  </div>
                  <div>
                    <label for="loginPass" style="display:block; font-size:12.5px; font-weight:600; margin-bottom:4px;">Password (min 6 chars for new ZPRN)</label>
                    <div style="position:relative; display:flex; align-items:center;">
                      <input id="loginPass" class="input" type="password" required minlength="6" placeholder="Enter your password" autocomplete="current-password" style="padding-right:42px;" />
                      <button id="togglePassEye" type="button" class="icon-btn" style="position:absolute; right:4px; width:30px; height:30px; border:none; background:transparent;" aria-label="Show password">
                        ${ZCOER.icon('eye', 16)}
                      </button>
                    </div>
                  </div>
                  <div class="grid-3" style="gap:8px;">
                    <div>
                      <label for="stuName" style="display:block; font-size:11.5px; color:var(--muted); margin-bottom:3px;">Full Name (first-time)</label>
                      <input id="stuName" class="input" type="text" placeholder="Student Name" />
                    </div>
                    <div>
                      <label for="stuDept" style="display:block; font-size:11.5px; color:var(--muted); margin-bottom:3px;">Department</label>
                      <input id="stuDept" class="input" type="text" value="Computer Engineering" />
                    </div>
                    <div>
                      <label for="stuDiv" style="display:block; font-size:11.5px; color:var(--muted); margin-bottom:3px;">Batch / Div</label>
                      <input id="stuDiv" class="input" type="text" value="SE-A / B1" />
                    </div>
                  </div>
                  <div id="loginErrBox" style="display:none; padding:10px 12px; border-radius:var(--r-sm); background:var(--danger-soft); color:var(--danger); font-size:13px; font-weight:600;"></div>
                  <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:4px;">
                    <button id="loginSubmitBtn" type="submit" class="btn btn-primary" style="flex:1;">${ZCOER.icon('key', 15)} Sign In with ZPRN</button>
                    <a href="index.html" class="btn btn-secondary">Guest Preview</a>
                  </div>
                </form>
              ` : authTab === 'teacher' ? `
                <h2 style="font-size:18px; font-weight:800; margin-bottom:6px;">Approved Teacher / Faculty Login</h2>
                <p style="font-size:13px; color:var(--muted); margin-bottom:14px;">
                  Sign in with your confirmed Faculty ID to schedule <strong>Lab Lectures</strong>, take roll-call <strong>Presenty</strong>, and export attendance sheets.
                </p>
                <form id="teacherLoginForm" style="display:flex; flex-direction:column; gap:12px;">
                  <div>
                    <label for="tLoginId" style="display:block; font-size:12.5px; font-weight:600; margin-bottom:4px;">Teacher / Faculty ID</label>
                    <input id="tLoginId" class="input mono" type="text" required placeholder="e.g. TCH-ZCOER-101 or FAC-ZCOER-01" autocomplete="username" />
                  </div>
                  <div>
                    <label for="tLoginPass" style="display:block; font-size:12.5px; font-weight:600; margin-bottom:4px;">Faculty Password</label>
                    <div style="position:relative; display:flex; align-items:center;">
                      <input id="tLoginPass" class="input" type="password" required placeholder="Enter teacher password" autocomplete="current-password" style="padding-right:42px;" />
                      <button id="toggleTPassEye" type="button" class="icon-btn" style="position:absolute; right:4px; width:30px; height:30px; border:none; background:transparent;" aria-label="Show teacher password">
                        ${ZCOER.icon('eye', 16)}
                      </button>
                    </div>
                  </div>
                  <div id="tLoginErrBox" style="display:none; padding:10px 12px; border-radius:var(--r-sm); background:var(--danger-soft); color:var(--danger); font-size:13px; font-weight:600;"></div>
                  <button id="tLoginSubmitBtn" type="submit" class="btn btn-primary">${ZCOER.icon('users', 15)} Sign In to Faculty Console</button>
                  <div style="font-size:12px; color:var(--muted);">
                    Pending confirmation? Admin approves requests at <a href="/index.html/zeal" style="color:var(--primary); font-weight:600;">/index.html/zeal</a>.
                  </div>
                </form>
              ` : `
                <h2 style="font-size:18px; font-weight:800; margin-bottom:6px;">New Teacher Registration (Admin Approved)</h2>
                <p style="font-size:13px; color:var(--muted); margin-bottom:14px;">
                  Register your Faculty ID. Once confirmed on <strong class="mono">/index.html/zeal</strong>, your Lab Lecture &amp; Presenty portal activates immediately.
                </p>
                <form id="teacherRegForm" style="display:flex; flex-direction:column; gap:10px;">
                  <div class="grid-2" style="gap:8px;">
                    <div>
                      <label for="trId" style="display:block; font-size:12px; font-weight:600; margin-bottom:3px;">Teacher ID</label>
                      <input id="trId" class="input mono" type="text" required autocomplete="username" placeholder="e.g. TCH-ZCOER-101" />
                    </div>
                    <div>
                      <label for="trName" style="display:block; font-size:12px; font-weight:600; margin-bottom:3px;">Full Name</label>
                      <input id="trName" class="input" type="text" required placeholder="Prof. Full Name" />
                    </div>
                  </div>
                  <div class="grid-2" style="gap:8px;">
                    <div>
                      <label for="trEmail" style="display:block; font-size:12px; font-weight:600; margin-bottom:3px;">College Email</label>
                      <input id="trEmail" class="input" type="email" placeholder="name@zcoer.in" />
                    </div>
                    <div>
                      <label for="trDept" style="display:block; font-size:12px; font-weight:600; margin-bottom:3px;">Department</label>
                      <input id="trDept" class="input" type="text" required value="Computer Engineering" />
                    </div>
                  </div>
                  <div class="grid-2" style="gap:8px;">
                    <div>
                      <label for="trSubj" style="display:block; font-size:12px; font-weight:600; margin-bottom:3px;">Lab Subject(s)</label>
                      <input id="trSubj" class="input" type="text" placeholder="e.g. DSA, Circuits" />
                    </div>
                    <div>
                      <label for="trPass" style="display:block; font-size:12px; font-weight:600; margin-bottom:3px;">Choose Password</label>
                      <input id="trPass" class="input" type="password" required minlength="6" autocomplete="new-password" placeholder="Min 6 chars" />
                    </div>
                  </div>
                  <div id="trStatusBox" style="display:none; padding:10px 12px; border-radius:var(--r-sm); font-size:13px; font-weight:600;"></div>
                  <button type="submit" class="btn btn-primary">${ZCOER.icon('plus', 15)} Submit Teacher Request</button>
                </form>
              `}
            </section>

            <aside class="card" style="padding:20px; background:var(--bg-subtle); display:flex; flex-direction:column; gap:12px;">
              <div>
                <span class="badge badge-primary" style="margin-bottom:8px;">Quick Access &amp; Demo Credentials</span>
                <h2 style="font-size:16px; font-weight:800;">Starter College Accounts</h2>
                <p style="font-size:12.5px; color:var(--muted); margin-top:4px;">
                  Click any sample Student ZPRN or Approved Coordinator below to fill login inputs quickly, or type any new ZPRN directly.
                </p>
              </div>
              <div style="display:flex; flex-direction:column; gap:7px;">
                ${[
                  ['ZPRN2024CS001', 'Zcoer@2024', 'student', 'Student · Computer Engineering (Aarav Sharma)'],
                  ['ZPRN2024EC002', 'Zcoer@2024', 'student', 'Student · E&TC Engineering (Diya Deshmukh)'],
                  ['ZPRN2024EE003', 'Zcoer@2024', 'student', 'Student · Electrical Engineering (Rohan Kulkarni)'],
                  ['FAC-ZCOER-01', 'Zeal@Faculty1', 'teacher', 'Approved Coordinator · Lab Lecture & Presenty']
                ].map(([z, p, mode, lbl]) => `
                  <button type="button" class="exp-row quick-fill-btn" data-z="${z}" data-p="${p}" data-mode="${mode}" style="background:var(--surface); border:1px solid var(--border); text-align:left; cursor:pointer; width:100%;">
                    <div>
                      <div class="mono" style="font-size:12.5px; font-weight:700; color:var(--primary);">${z}</div>
                      <div style="font-size:11.5px; color:var(--muted);">${lbl}</div>
                    </div>
                    <span class="badge" style="white-space:nowrap; flex-shrink:0;">Fill Login</span>
                  </button>
                `).join('')}
              </div>
              <div style="font-size:12px; color:var(--muted); border-top:1px solid var(--border); padding-top:10px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                <span>HOD / Admin confirms teachers:</span>
                <a href="/index.html/zeal" class="btn btn-secondary btn-sm">Open /zeal Admin</a>
              </div>
            </aside>
          </div>
        </div>
      `;

      host.querySelectorAll('[data-atab]').forEach((b) => {
        b.addEventListener('click', () => { authTab = b.getAttribute('data-atab'); renderLoggedOut(); });
      });

      host.querySelectorAll('.quick-fill-btn').forEach((b) => {
        b.addEventListener('click', () => {
          const mode = b.getAttribute('data-mode');
          if (authTab !== mode) { authTab = mode; renderLoggedOut(); }
          if (mode === 'student') {
            document.getElementById('loginZprn').value = b.getAttribute('data-z');
            document.getElementById('loginPass').value = b.getAttribute('data-p');
            document.getElementById('loginZprn').focus();
          } else {
            document.getElementById('tLoginId').value = b.getAttribute('data-z');
            document.getElementById('tLoginPass').value = b.getAttribute('data-p');
            document.getElementById('tLoginId').focus();
          }
        });
      });

      const eyeBtn = document.getElementById('togglePassEye');
      if (eyeBtn) {
        const pInput = document.getElementById('loginPass');
        eyeBtn.addEventListener('click', () => {
          const show = pInput.type === 'password';
          pInput.type = show ? 'text' : 'password';
          eyeBtn.innerHTML = ZCOER.icon(show ? 'eyeOff' : 'eye', 16);
        });
      }

      const tEyeBtn = document.getElementById('toggleTPassEye');
      if (tEyeBtn) {
        const tpInput = document.getElementById('tLoginPass');
        tEyeBtn.addEventListener('click', () => {
          const show = tpInput.type === 'password';
          tpInput.type = show ? 'text' : 'password';
          tEyeBtn.innerHTML = ZCOER.icon(show ? 'eyeOff' : 'eye', 16);
        });
      }

      const sForm = document.getElementById('zprnStudentForm');
      if (sForm) {
        sForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const errBox = document.getElementById('loginErrBox');
          errBox.style.display = 'none';
          const btn = document.getElementById('loginSubmitBtn');
          btn.disabled = true;
          const res = await ZCOER.auth.login(document.getElementById('loginZprn').value, document.getElementById('loginPass').value, {
            mode: 'student',
            fullName: document.getElementById('stuName').value.trim(),
            department: document.getElementById('stuDept').value.trim(),
            division: document.getElementById('stuDiv').value.trim()
          });
          btn.disabled = false;
          if (!res.ok) {
            errBox.textContent = res.error || 'Login failed.';
            errBox.style.display = 'block';
            return;
          }
          if (nextUrl) global.location.href = nextUrl;
          else render();
        });
      }

      const tForm = document.getElementById('teacherLoginForm');
      if (tForm) {
        tForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const errBox = document.getElementById('tLoginErrBox');
          errBox.style.display = 'none';
          const res = await ZCOER.auth.login(document.getElementById('tLoginId').value, document.getElementById('tLoginPass').value, { mode: 'teacher' });
          if (!res.ok) {
            errBox.textContent = res.error || 'Teacher login failed.';
            errBox.style.display = 'block';
            return;
          }
          if (nextUrl) global.location.href = nextUrl;
          else render();
        });
      }

      const trForm = document.getElementById('teacherRegForm');
      if (trForm) {
        trForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const box = document.getElementById('trStatusBox');
          const res = await ZCOER.auth.registerTeacher({
            zprn: document.getElementById('trId').value,
            fullName: document.getElementById('trName').value,
            email: document.getElementById('trEmail').value,
            department: document.getElementById('trDept').value,
            subjects: document.getElementById('trSubj').value,
            password: document.getElementById('trPass').value
          });
          box.style.display = 'block';
          if (res.ok) {
            box.style.background = 'var(--success-soft)';
            box.style.color = 'var(--success)';
            box.innerHTML = `${esc(res.message)} <a href="/index.html/zeal" style="text-decoration:underline; margin-left:4px;">Confirm at /zeal</a>`;
            e.target.reset();
          } else {
            box.style.background = 'var(--danger-soft)';
            box.style.color = 'var(--danger)';
            box.textContent = res.error || 'Could not register teacher.';
          }
        });
      }
    }

    async function renderTeacherWorkspace(user) {
      const lecListRes = await ZCOER.lectures.list();
      const lectures = lecListRes.lectures || [];
      let selectedLectureId = lectures.length ? lectures[0].id : null;
      let rosterQuery = '';
      let presStatusFilter = 'all';

      const exps = Object.values(ZCOER.experiments || {});

      host.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:20px;">
          <section class="card" style="padding:26px;">
            <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:14px; flex-wrap:wrap; padding-bottom:16px; border-bottom:1px solid var(--border);">
              <div style="display:flex; align-items:center; gap:14px;">
                <div class="disc-icon" style="width:54px; height:54px;">${ZCOER.icon('users', 26)}</div>
                <div>
                  <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                    <span class="badge badge-primary mono">${esc(user.zprn)}</span>
                    <span class="badge badge-success">${user.role === 'admin' ? 'Admin' : 'Approved Faculty / Teacher'}</span>
                  </div>
                  <h1 style="font-size:21px; font-weight:800; margin-top:4px;">${esc(user.fullName)}</h1>
                  <div style="font-size:13px; color:var(--muted);">${esc(user.department)} ${user.subjects ? `&middot; ${esc(user.subjects)}` : ''}</div>
                </div>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <a href="labs.html" class="btn btn-secondary btn-sm">Explore Labs</a>
                <a href="/index.html/zeal" class="btn btn-secondary btn-sm">Admin Portal</a>
                <button id="authLogoutBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('logOut', 14)} Sign Out</button>
              </div>
            </div>

            <div class="grid-2" style="gap:20px; margin-top:18px; align-items:start;">
              <section class="card" style="padding:18px; background:var(--bg-subtle);">
                <h2 style="font-size:16px; font-weight:700; margin-bottom:10px;">Conduct New Lab Lecture Session</h2>
                <form id="createLecForm" style="display:flex; flex-direction:column; gap:9px;">
                  <div>
                    <label for="lecTitle" style="display:block; font-size:11.5px; font-weight:600; color:var(--muted); margin-bottom:3px;">Lab Lecture / Topic Name</label>
                    <input id="lecTitle" class="input" type="text" required placeholder="e.g. KCL & KVL Circuit Analysis Lab" />
                  </div>
                  <div class="grid-2" style="gap:8px;">
                    <div>
                      <label for="lecDept" style="display:block; font-size:11.5px; font-weight:600; color:var(--muted); margin-bottom:3px;">Department</label>
                      <input id="lecDept" class="input" type="text" required value="${esc(user.department || 'Computer Engineering')}" />
                    </div>
                    <div>
                      <label for="lecDiv" style="display:block; font-size:11.5px; font-weight:600; color:var(--muted); margin-bottom:3px;">Batch / Division</label>
                      <input id="lecDiv" class="input" type="text" required value="SE-A / B1" />
                    </div>
                  </div>
                  <div class="grid-2" style="gap:8px;">
                    <div>
                      <label for="lecDate" style="display:block; font-size:11.5px; font-weight:600; color:var(--muted); margin-bottom:3px;">Date</label>
                      <input id="lecDate" class="input" type="date" required value="${new Date().toISOString().slice(0, 10)}" />
                    </div>
                    <div>
                      <label for="lecSlot" style="display:block; font-size:11.5px; font-weight:600; color:var(--muted); margin-bottom:3px;">Time Slot</label>
                      <input id="lecSlot" class="input" type="text" required value="10:30 AM - 12:30 PM" />
                    </div>
                  </div>
                  <div>
                    <label for="lecExp" style="display:block; font-size:11.5px; font-weight:600; color:var(--muted); margin-bottom:3px;">Linked Practical Simulation</label>
                    <select id="lecExp" class="select">
                      <option value="">General Lab Session</option>
                      ${exps.map((e) => `<option value="${esc(e.id)}">${esc(e.title)}</option>`).join('')}
                    </select>
                  </div>
                  <button type="submit" class="btn btn-primary btn-sm">${ZCOER.icon('plus', 14)} Start Lab Lecture Session</button>
                  <div id="lecStatusMsg" style="display:none; font-size:12.5px; font-weight:600;"></div>
                </form>
              </section>

              <section class="card" style="padding:18px; background:var(--bg-subtle);">
                <h2 style="font-size:16px; font-weight:700; margin-bottom:10px;">Account Security &amp; Session Note</h2>
                <p style="font-size:12.5px; color:var(--muted); margin-bottom:12px; line-height:1.5;">
                  Students sign in on their own using their College ZPRN &amp; Password — no manual student registration required. Any lab work or check-in syncs into the Presenty sheet below.
                </p>
                <form id="changePassForm" style="display:flex; flex-direction:column; gap:9px;">
                  <label for="cpUserGhost" style="display:none;">ZPRN</label>
                  <input id="cpUserGhost" type="text" autocomplete="username" value="${esc(user.zprn)}" style="display:none;" aria-hidden="true" tabindex="-1" />
                  <div>
                    <label for="cpOld" style="display:block; font-size:11.5px; font-weight:600; color:var(--muted); margin-bottom:3px;">Current Password</label>
                    <input id="cpOld" class="input" type="password" required autocomplete="current-password" placeholder="Current Password" />
                  </div>
                  <div>
                    <label for="cpNew" style="display:block; font-size:11.5px; font-weight:600; color:var(--muted); margin-bottom:3px;">New Password</label>
                    <input id="cpNew" class="input" type="password" required minlength="6" autocomplete="new-password" placeholder="New Password (min 6 chars)" />
                  </div>
                  <button type="submit" class="btn btn-secondary btn-sm">Update Teacher Password</button>
                  <div id="cpStatus" style="display:none; font-size:12.5px; font-weight:600;"></div>
                </form>
              </section>
            </div>
          </section>

          <section id="presentyReportSection" class="card" style="padding:26px;"></section>
        </div>
      `;

      async function renderPresentyPanel() {
        const repBox = document.getElementById('presentyReportSection');
        if (!repBox) return;
        const freshList = (await ZCOER.lectures.list()).lectures || [];
        if (!selectedLectureId && freshList.length) selectedLectureId = freshList[0].id;

        if (!freshList.length) {
          repBox.innerHTML = '<div style="text-align:center; padding:24px; color:var(--muted);">Create your first Lab Lecture session above to view Student Presenty Reports.</div>';
          return;
        }
        const rep = await ZCOER.lectures.getReport(selectedLectureId);
        if (!rep || !rep.ok) return;

        const q = rosterQuery.trim().toLowerCase();
        const rows = (rep.rows || []).filter((r) => {
          const matchQ = !q || r.zprn.toLowerCase().includes(q) || r.studentName.toLowerCase().includes(q) || r.department.toLowerCase().includes(q);
          const matchSt = presStatusFilter === 'all' || r.status.toLowerCase() === presStatusFilter;
          return matchQ && matchSt;
        });
        const sum = rep.summary || { totalStudents: rows.length, presentCount: 0, absentCount: 0, attendancePct: 0 };

        repBox.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap; margin-bottom:16px;">
            <div>
              <span class="badge badge-primary">Lab Lecture Presenty Report</span>
              <h2 style="font-size:19px; font-weight:800; margin-top:4px;">${esc(rep.lecture.title)}</h2>
              <div style="font-size:12.5px; color:var(--muted);">${esc(rep.lecture.lectureDate)} &middot; ${esc(rep.lecture.timeSlot)} &middot; ${esc(rep.lecture.department)} (${esc(rep.lecture.division)}) &middot; Code: <strong class="mono">${esc(rep.lecture.attendanceCode)}</strong></div>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button id="markAllPresBtn" type="button" class="btn btn-success btn-sm">${ZCOER.icon('check', 14)} Mark All Present</button>
              <button id="expPresHtmlBtn" type="button" class="btn btn-primary btn-sm">${ZCOER.icon('printer', 14)} Presenty Report (.html)</button>
              <button id="expPresCsvBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('download', 14)} Attendance CSV</button>
              ${freshList.length > 1 ? `<button id="delLecBtn" type="button" class="btn btn-ghost btn-sm" style="color:var(--danger);">${ZCOER.icon('trash', 14)} Delete Session</button>` : ''}
            </div>
          </div>

          <div class="grid-4" style="gap:10px; margin-bottom:16px;">
            <div class="kpi-box"><div class="kpi-label">Total Students</div><div class="kpi-val tnum">${sum.totalStudents}</div></div>
            <div class="kpi-box"><div class="kpi-label">Present</div><div class="kpi-val tnum" style="color:var(--success);">${sum.presentCount}</div></div>
            <div class="kpi-box"><div class="kpi-label">Absent</div><div class="kpi-val tnum" style="color:var(--danger);">${sum.absentCount}</div></div>
            <div class="kpi-box"><div class="kpi-label">Attendance Rate</div><div class="kpi-val tnum">${sum.attendancePct}%</div></div>
          </div>

          <div style="display:flex; gap:10px; justify-content:space-between; align-items:center; flex-wrap:wrap; margin-bottom:12px;">
            <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
              <label for="lecSelectBox" style="font-size:12.5px; font-weight:600; color:var(--muted);">Select Lab Lecture:</label>
              <select id="lecSelectBox" class="select" style="width:auto; min-width:250px;">
                ${freshList.map((l) => `<option value="${l.id}" ${Number(l.id) === Number(selectedLectureId) ? 'selected' : ''}>${esc(l.lectureDate)} — ${esc(l.title)} (${l.presentCount || 0} P)</option>`).join('')}
              </select>
            </div>
            <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
              <div class="filter-pills" role="group" aria-label="Filter presenty status">
                <button type="button" class="filter-pill ${presStatusFilter === 'all' ? 'active' : ''}" data-pfilter="all">All</button>
                <button type="button" class="filter-pill ${presStatusFilter === 'present' ? 'active' : ''}" data-pfilter="present">Present</button>
                <button type="button" class="filter-pill ${presStatusFilter === 'absent' ? 'active' : ''}" data-pfilter="absent">Absent</button>
              </div>
              <input id="presSearchInput" class="input" style="max-width:210px; padding:7px 10px; font-size:13px;" type="search" value="${esc(rosterQuery)}" placeholder="Filter ZPRN / Student..." aria-label="Filter presenty register" />
            </div>
          </div>

          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>#</th><th>ZPRN No.</th><th>Student Name</th><th>Department &amp; Batch</th><th>Labs Done</th><th>Logs</th><th>Via</th><th>Presenty</th><th>Mark</th></tr></thead>
              <tbody>
                ${rows.map((r, i) => `
                  <tr>
                    <td>${i + 1}</td>
                    <td class="mono" style="font-weight:700;">${esc(r.zprn)}</td>
                    <td>${esc(r.studentName)}</td>
                    <td style="font-size:12.5px;">${esc(r.department)} &middot; ${esc(r.division)}</td>
                    <td class="mono">${r.experimentsCompleted || 0}</td>
                    <td class="mono">${r.observationsLogged || 0}</td>
                    <td style="font-size:12px; color:var(--muted);">${esc(r.markedVia)}</td>
                    <td><span class="badge ${r.status === 'Present' ? 'badge-success' : ''}" style="${r.status === 'Absent' ? 'background:var(--danger-soft); color:var(--danger);' : ''}">${esc(r.status)}</span></td>
                    <td>
                      <button type="button" class="btn btn-secondary btn-sm toggle-pres-btn"
                        data-stu="${esc(r.zprn)}" data-name="${esc(r.studentName)}" data-dept="${esc(r.department)}" data-div="${esc(r.division)}"
                        data-next="${r.status === 'Present' ? 'Absent' : 'Present'}">
                        Mark ${r.status === 'Present' ? 'Absent' : 'Present'}
                      </button>
                    </td>
                  </tr>
                `).join('') || '<tr><td colspan="9" style="text-align:center; color:var(--muted);">No student records match filter.</td></tr>'}
              </tbody>
            </table>
          </div>
        `;

        document.getElementById('lecSelectBox').addEventListener('change', (e) => {
          selectedLectureId = Number(e.target.value);
          renderPresentyPanel();
        });
        const sInp = document.getElementById('presSearchInput');
        if (sInp) {
          sInp.addEventListener('input', (e) => {
            rosterQuery = e.target.value;
            const pos = e.target.selectionStart;
            renderPresentyPanel().then(() => {
              const next = document.getElementById('presSearchInput');
              if (next) { next.focus(); next.setSelectionRange(pos, pos); }
            });
          });
        }
        repBox.querySelectorAll('[data-pfilter]').forEach((b) => {
          b.addEventListener('click', () => { presStatusFilter = b.getAttribute('data-pfilter'); renderPresentyPanel(); });
        });
        document.getElementById('markAllPresBtn').addEventListener('click', async (e) => {
          e.currentTarget.disabled = true;
          await ZCOER.lectures.markAllPresenty(selectedLectureId, 'Present');
          await renderPresentyPanel();
        });
        const delLecBtn = document.getElementById('delLecBtn');
        if (delLecBtn) {
          delLecBtn.addEventListener('click', async () => {
            await ZCOER.lectures.deleteLecture(selectedLectureId);
            selectedLectureId = null;
            await renderPresentyPanel();
          });
        }
        document.getElementById('expPresHtmlBtn').addEventListener('click', () => {
          ZCOER.report.downloadLecturePresentyHtml(rep.lecture, rep.rows, rep.summary);
        });
        document.getElementById('expPresCsvBtn').addEventListener('click', () => {
          ZCOER.report.downloadLecturePresentyCsv(rep.lecture, rep.rows);
        });
        repBox.querySelectorAll('.toggle-pres-btn').forEach((btn) => {
          btn.addEventListener('click', async () => {
            btn.disabled = true;
            await ZCOER.lectures.markPresenty(selectedLectureId, {
              studentZprn: btn.getAttribute('data-stu'),
              studentName: btn.getAttribute('data-name'),
              department: btn.getAttribute('data-dept'),
              division: btn.getAttribute('data-div'),
              status: btn.getAttribute('data-next'),
              markedVia: 'Teacher Register'
            });
            await renderPresentyPanel();
          });
        });
      }

      document.getElementById('authLogoutBtn').addEventListener('click', async () => { await ZCOER.auth.logout(); render(); });
      document.getElementById('createLecForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const msg = document.getElementById('lecStatusMsg');
        const res = await ZCOER.lectures.create({
          title: document.getElementById('lecTitle').value,
          department: document.getElementById('lecDept').value,
          division: document.getElementById('lecDiv').value,
          lectureDate: document.getElementById('lecDate').value,
          timeSlot: document.getElementById('lecSlot').value,
          experimentId: document.getElementById('lecExp').value
        });
        msg.style.display = 'block';
        if (res.ok && res.lecture) {
          selectedLectureId = res.lecture.id;
          msg.style.color = 'var(--success)';
          msg.textContent = `Started Lab Lecture #${res.lecture.id} (Code: ${res.lecture.attendanceCode}).`;
          e.target.reset();
          await renderPresentyPanel();
        } else {
          msg.style.color = 'var(--danger)';
          msg.textContent = res.error || 'Failed to create lecture.';
        }
      });

      document.getElementById('changePassForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const st = document.getElementById('cpStatus');
        const res = await ZCOER.auth.changePassword(document.getElementById('cpOld').value, document.getElementById('cpNew').value);
        st.style.display = 'block';
        st.style.color = res.ok ? 'var(--success)' : 'var(--danger)';
        st.textContent = res.ok ? res.message : res.error;
        if (res.ok) e.target.reset();
      });

      await renderPresentyPanel();
    }

    async function renderStudentWorkspace(user) {
      const done = ZCOER.storage ? ZCOER.storage.getCompletedCount() : 0;
      const obsCount = ZCOER.storage ? ZCOER.storage.getTotalObservationCount() : 0;
      const lecRes = await ZCOER.lectures.list();
      const lectures = lecRes.lectures || [];
      const myPresenty = lecRes.myPresenty || {};

      host.innerHTML = `
        <div class="card" style="padding:28px;">
          <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:16px; flex-wrap:wrap; padding-bottom:18px; border-bottom:1px solid var(--border);">
            <div style="display:flex; align-items:center; gap:14px;">
              <div class="disc-icon" style="width:56px; height:56px;">${ZCOER.icon('user', 26)}</div>
              <div>
                <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                  <span class="badge badge-primary mono">${esc(user.zprn)}</span>
                  <span class="badge badge-success">Verified ZPRN Student</span>
                </div>
                <h1 style="font-size:22px; font-weight:800; margin-top:4px;">${esc(user.fullName)}</h1>
                <div style="font-size:13px; color:var(--muted);">${esc(user.department)} &middot; ${esc(user.division)}</div>
              </div>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <a href="labs.html" class="btn btn-primary btn-sm">Open Labs</a>
              <a href="lab.html" class="btn btn-secondary btn-sm">Lab Workbench</a>
              <button id="dlPortfolioBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('download', 14)} Export Portfolio</button>
              <button id="authLogoutBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('logOut', 14)} Sign Out</button>
            </div>
          </div>

          <div class="grid-3" style="margin:20px 0; gap:14px;">
            <div class="kpi-box"><div class="kpi-label">Active ZPRN</div><div class="kpi-val mono tnum" style="font-size:18px;">${esc(user.zprn)}</div></div>
            <div class="kpi-box"><div class="kpi-label">Completed Simulators</div><div class="kpi-val tnum" style="font-size:18px;">${done} / 17</div></div>
            <div class="kpi-box"><div class="kpi-label">Saved Readings</div><div class="kpi-val tnum" style="font-size:18px;">${obsCount} rows</div></div>
          </div>

          <div class="card" style="padding:18px; background:var(--bg-subtle); margin-bottom:20px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
              <h2 style="font-size:16px; font-weight:700;">Lab Lecture Presenty (Attendance Check-In)</h2>
              <span class="badge badge-primary">${lectures.length} Active Session${lectures.length === 1 ? '' : 's'}</span>
            </div>
            <div style="display:flex; flex-direction:column; gap:8px;">
              ${lectures.slice(0, 5).map((l) => {
                const st = myPresenty[l.id] || 'Absent';
                const isPres = st === 'Present';
                return `
                  <div class="exp-row" style="background:var(--surface); border:1px solid var(--border); border-radius:var(--r-sm); padding:10px 12px;">
                    <div>
                      <div style="font-size:14px; font-weight:700;">${esc(l.title)}</div>
                      <div style="font-size:12px; color:var(--muted);">${esc(l.lectureDate)} &middot; ${esc(l.timeSlot)} &middot; ${esc(l.teacherName)} (${esc(l.division)})</div>
                    </div>
                    <div style="display:flex; gap:8px; align-items:center;">
                      <span class="badge ${isPres ? 'badge-success' : ''}" style="${!isPres ? 'background:var(--bg-subtle);' : ''}">${isPres ? 'Present Recorded' : 'Not Checked In'}</span>
                      ${!isPres ? `<button type="button" class="btn btn-primary btn-sm stu-checkin-btn" data-lec-id="${l.id}">${ZCOER.icon('check', 13)} Mark Present</button>` : ''}
                    </div>
                  </div>
                `;
              }).join('') || '<div style="font-size:13px; color:var(--muted);">No scheduled lab lectures right now.</div>'}
            </div>
          </div>

          <div class="grid-2" style="gap:20px; align-items:start;">
            <section class="card" style="padding:18px; background:var(--bg-subtle);">
              <h2 style="font-size:16px; font-weight:700; margin-bottom:10px;">Change College Password</h2>
              <form id="changePassForm" style="display:flex; flex-direction:column; gap:10px;">
                <label for="cpUserGhost" style="display:none;">ZPRN</label>
                <input id="cpUserGhost" type="text" autocomplete="username" value="${esc(user.zprn)}" style="display:none;" aria-hidden="true" tabindex="-1" />
                <div>
                  <label for="cpOld" style="display:block; font-size:12px; font-weight:600; color:var(--muted); margin-bottom:4px;">Current Password</label>
                  <input id="cpOld" class="input" type="password" required autocomplete="current-password" placeholder="Current Password" />
                </div>
                <div>
                  <label for="cpNew" style="display:block; font-size:12px; font-weight:600; color:var(--muted); margin-bottom:4px;">New Password (min 6 chars)</label>
                  <input id="cpNew" class="input" type="password" required minlength="6" autocomplete="new-password" placeholder="New Password (min 6 chars)" />
                </div>
                <button type="submit" class="btn btn-primary btn-sm">Update Password</button>
                <div id="cpStatus" style="display:none; font-size:12.5px; font-weight:600;"></div>
              </form>
            </section>

            <section class="card" style="padding:18px; background:var(--bg-subtle);">
              <h2 style="font-size:16px; font-weight:700; margin-bottom:8px;">Practical Portfolio &amp; Report Sync</h2>
              <p style="font-size:13px; color:var(--muted); line-height:1.55; margin-bottom:10px;">
                ZPRN <strong>${esc(user.zprn)}</strong> (${esc(user.fullName)}) links automatically to exported reports, backed by <strong>${ZCOER.isStaticHosting && ZCOER.isStaticHosting() ? 'Firebase Static CDN + PC Vault' : 'Local PC SQLite + PC Vault'}</strong>.
              </p>
              <div id="studentBranchProgress" style="display:flex; flex-direction:column; gap:7px;"></div>
            </section>
          </div>
        </div>
      `;

      document.getElementById('authLogoutBtn').addEventListener('click', async () => { await ZCOER.auth.logout(); render(); });
      const dlPortBtn = document.getElementById('dlPortfolioBtn');
      if (dlPortBtn && ZCOER.report && ZCOER.storage) {
        dlPortBtn.addEventListener('click', () => {
          ZCOER.report.downloadPortfolioHtml(ZCOER.experiments || {}, ZCOER.storage.getState());
        });
      }

      host.querySelectorAll('.stu-checkin-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          await ZCOER.lectures.markPresenty(btn.getAttribute('data-lec-id'), { status: 'Present', markedVia: 'Student Check-In' });
          await renderStudentWorkspace(user);
        });
      });

      const branchHost = document.getElementById('studentBranchProgress');
      if (branchHost && ZCOER.experiments && ZCOER.storage) {
        const st = ZCOER.storage.getState();
        const groups = {};
        Object.values(ZCOER.experiments).forEach((e) => {
          const g = e.department || 'General';
          if (!groups[g]) groups[g] = { total: 0, done: 0 };
          groups[g].total++;
          if (st.completed && st.completed[e.id]) groups[g].done++;
        });
        branchHost.innerHTML = `<div class="grid-2" style="gap:8px 14px;">` + Object.entries(groups)
          .sort((a, b) => (b[1].done - a[1].done) || a[0].localeCompare(b[0]))
          .map(([dept, stat]) => {
            const pct = Math.round((stat.done / Math.max(1, stat.total)) * 100);
            return `<div>
              <div style="display:flex; justify-content:space-between; font-size:11.5px; gap:6px;"><span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(dept)}</span><span class="mono" style="flex-shrink:0;">${stat.done}/${stat.total}</span></div>
              <div style="height:6px; border-radius:99px; background:var(--border); overflow:hidden; margin-top:3px;"><div style="height:100%; width:${pct}%; background:${stat.done ? 'var(--success)' : 'var(--primary)'};"></div></div>
            </div>`;
          }).join('') + `</div>`;
      }

      document.getElementById('changePassForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const st = document.getElementById('cpStatus');
        const res = await ZCOER.auth.changePassword(document.getElementById('cpOld').value, document.getElementById('cpNew').value);
        st.style.display = 'block';
        st.style.color = res.ok ? 'var(--success)' : 'var(--danger)';
        st.textContent = res.ok ? res.message : res.error;
        if (res.ok) e.target.reset();
      });
    }

    function render() {
      const user = ZCOER.auth ? ZCOER.auth.getUser() : null;
      if (!user) return renderLoggedOut();
      if (user.role === 'teacher' || user.role === 'faculty' || user.role === 'admin') {
        return renderTeacherWorkspace(user);
      }
      return renderStudentWorkspace(user);
    }

    render();
  });
})(window);
