/**
 * ZCOER Virtual Labs — College ZPRN Login, Password Manager & Faculty Roster Issuer
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  document.addEventListener('DOMContentLoaded', function () {
    ZCOER.shell.init('login');
    const esc = ZCOER.escapeHtml;
    const host = document.getElementById('loginViewHost');
    const nextUrl = new URLSearchParams(global.location.search).get('next') || '/';

    function renderLoggedOut() {
      host.innerHTML = `
        <div class="grid-2" style="gap:24px; align-items:stretch;">
          <section class="card" style="padding:28px;">
            <div style="display:flex; align-items:center; gap:12px; margin-bottom:18px;">
              <img src="assets/images/zes-logo.png" alt="Zeal Education Society Crest" style="width:48px; height:48px; object-fit:contain; border-radius:10px; background:#fff; padding:3px; border:1px solid var(--border);" />
              <div>
                <div style="font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.06em; color:var(--primary);">ZCOER Student &amp; Faculty Access</div>
                <h1 style="font-size:22px; font-weight:800;">Sign In with ZPRN No.</h1>
              </div>
            </div>
            <p style="font-size:13.5px; color:var(--muted); margin-bottom:18px;">
              Use the <strong>ZPRN Number</strong> and <strong>Password</strong> issued by Zeal College of Engineering &amp; Research to save isolated lab observations and auto-fill practical reports.
            </p>
            <form id="zprnLoginForm" style="display:flex; flex-direction:column; gap:14px;">
              <div>
                <label for="loginZprn" style="display:block; font-size:13px; font-weight:600; margin-bottom:5px;">College ZPRN Number</label>
                <input id="loginZprn" class="input mono" type="text" required placeholder="e.g. ZPRN2024CS001" autocomplete="username" />
              </div>
              <div>
                <label for="loginPass" style="display:block; font-size:13px; font-weight:600; margin-bottom:5px;">Password Given by College</label>
                <div style="position:relative; display:flex; align-items:center;">
                  <input id="loginPass" class="input" type="password" required placeholder="Enter college password" autocomplete="current-password" style="padding-right:42px;" />
                  <button id="togglePassEye" type="button" class="icon-btn" style="position:absolute; right:4px; width:30px; height:30px; border:none; background:transparent;" aria-label="Show password">
                    ${ZCOER.icon('eye', 16)}
                  </button>
                </div>
              </div>
              <div id="loginErrBox" style="display:none; padding:10px 12px; border-radius:var(--r-sm); background:var(--danger-soft); color:var(--danger); font-size:13px; font-weight:600;"></div>
              <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:4px;">
                <button id="loginSubmitBtn" type="submit" class="btn btn-primary" style="flex:1;">${ZCOER.icon('key', 15)} Sign In to Virtual Labs</button>
                <a href="index.html" class="btn btn-secondary">Guest Preview</a>
              </div>
            </form>
          </section>

          <aside class="card" style="padding:28px; display:flex; flex-direction:column; justify-content:space-between; gap:14px;">
            <div>
              <span class="badge badge-primary" style="margin-bottom:10px;">ZPRN PC-First Authentication</span>
              <h2 style="font-size:18px; font-weight:800; margin-bottom:8px;">Starter College Accounts (Ready Offline)</h2>
              <p style="font-size:13px; color:var(--muted); line-height:1.55; margin-bottom:14px;">
                Select any sample college-issued ZPRN credential below to test student or faculty lab workflows, or sign in with credentials imported by your department.
              </p>
              <div style="display:flex; flex-direction:column; gap:8px;">
                ${[
                  ['ZPRN2024CS001', 'Zcoer@2024', 'Student · Computer Engineering (Aarav Sharma)'],
                  ['ZPRN2024EC002', 'Zcoer@2024', 'Student · E&TC Engineering (Diya Deshmukh)'],
                  ['ZPRN2024EE003', 'Zcoer@2024', 'Student · Electrical Engineering (Rohan Kulkarni)'],
                  ['ZPRN2024ME004', 'Zcoer@2024', 'Student · Mechanical Engineering (Sneha Patil)'],
                  ['FAC-ZCOER-01', 'Zeal@Faculty1', 'Faculty Coordinator (Issue Student ZPRNs)']
                ].map(([z, p, lbl]) => `
                  <button type="button" class="exp-row quick-fill-btn" data-z="${z}" data-p="${p}" style="background:var(--bg-subtle); border:1px solid var(--border); text-align:left; cursor:pointer; width:100%;">
                    <div>
                      <div class="mono" style="font-size:13px; font-weight:700; color:var(--primary);">${z}</div>
                      <div style="font-size:12px; color:var(--muted);">${lbl}</div>
                    </div>
                    <span class="badge" style="white-space:nowrap; flex-shrink:0;">Fill Credentials</span>
                  </button>
                `).join('')}
              </div>
            </div>
            <div style="font-size:12px; color:var(--muted); border-top:1px solid var(--border); padding-top:10px;">
              Faculty can add full batch ZPRN rosters via <code>scripts/import-zprn.js</code> or after signing in as <strong>FAC-ZCOER-01</strong>.
            </div>
          </aside>
        </div>
      `;

      const zInput = document.getElementById('loginZprn');
      const pInput = document.getElementById('loginPass');
      const eyeBtn = document.getElementById('togglePassEye');
      const errBox = document.getElementById('loginErrBox');

      eyeBtn.addEventListener('click', () => {
        const show = pInput.type === 'password';
        pInput.type = show ? 'text' : 'password';
        eyeBtn.innerHTML = ZCOER.icon(show ? 'eyeOff' : 'eye', 16);
      });

      host.querySelectorAll('.quick-fill-btn').forEach((b) => {
        b.addEventListener('click', () => {
          zInput.value = b.getAttribute('data-z');
          pInput.value = b.getAttribute('data-p');
          zInput.focus();
        });
      });

      document.getElementById('zprnLoginForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        errBox.style.display = 'none';
        const btn = document.getElementById('loginSubmitBtn');
        btn.disabled = true;
        const res = await ZCOER.auth.login(zInput.value, pInput.value);
        btn.disabled = false;
        if (!res.ok) {
          errBox.textContent = res.error || 'Login failed.';
          errBox.style.display = 'block';
          return;
        }
        if (nextUrl && nextUrl !== 'login.html') global.location.href = nextUrl;
        else render();
      });
    }

    async function renderLoggedIn(user) {
      const done = ZCOER.storage ? ZCOER.storage.getCompletedCount() : 0;
      const obsCount = ZCOER.storage ? ZCOER.storage.getTotalObservationCount() : 0;
      const isFaculty = user.role === 'faculty';

      host.innerHTML = `
        <div class="card" style="padding:28px;">
          <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:16px; flex-wrap:wrap; padding-bottom:18px; border-bottom:1px solid var(--border);">
            <div style="display:flex; align-items:center; gap:14px;">
              <div class="disc-icon" style="width:56px; height:56px;">${ZCOER.icon(isFaculty ? 'users' : 'user', 26)}</div>
              <div>
                <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                  <span class="badge badge-primary mono">${esc(user.zprn)}</span>
                  <span class="badge badge-success">${esc(isFaculty ? 'Faculty Coordinator' : 'Verified ZPRN Student')}</span>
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

            ${isFaculty ? `
              <section class="card" style="padding:18px; background:var(--bg-subtle);">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
                  <h2 style="font-size:16px; font-weight:700;">Issue / Update Student ZPRN Account</h2>
                  <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    <button id="dlSampleCsvBtn" type="button" class="btn btn-ghost btn-sm">${ZCOER.icon('download', 13)} Sample CSV</button>
                    <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
                      ${ZCOER.icon('upload', 13)} <span>Bulk CSV Import</span>
                      <input id="rosterCsvFile" type="file" accept=".csv,text/csv" aria-label="Import ZPRN roster CSV file" style="display:none;" />
                    </label>
                  </div>
                </div>
                <form id="issueZprnForm" style="display:flex; flex-direction:column; gap:9px;">
                  <div class="grid-2" style="gap:8px;">
                    <div>
                      <label for="isZprn" style="display:block; font-size:11.5px; font-weight:600; color:var(--muted); margin-bottom:3px;">Student ZPRN No.</label>
                      <input id="isZprn" class="input mono" type="text" required placeholder="e.g. ZPRN2025CS101" />
                    </div>
                    <div>
                      <label for="isPass" style="display:block; font-size:11.5px; font-weight:600; color:var(--muted); margin-bottom:3px;">Issued Password</label>
                      <input id="isPass" class="input" type="text" required placeholder="Issued Password" value="Zcoer@2025" />
                    </div>
                  </div>
                  <div>
                    <label for="isName" style="display:block; font-size:11.5px; font-weight:600; color:var(--muted); margin-bottom:3px;">Student Full Name</label>
                    <input id="isName" class="input" type="text" required placeholder="Student Full Name" />
                  </div>
                  <div class="grid-2" style="gap:8px;">
                    <div>
                      <label for="isDept" style="display:block; font-size:11.5px; font-weight:600; color:var(--muted); margin-bottom:3px;">Department</label>
                      <input id="isDept" class="input" type="text" required placeholder="Department" value="Computer Engineering" />
                    </div>
                    <div>
                      <label for="isDiv" style="display:block; font-size:11.5px; font-weight:600; color:var(--muted); margin-bottom:3px;">Division / Batch</label>
                      <input id="isDiv" class="input" type="text" required placeholder="Division / Batch" value="SE-A / B1" />
                    </div>
                  </div>
                  <button type="submit" class="btn btn-success btn-sm">${ZCOER.isStaticHosting && ZCOER.isStaticHosting() ? 'Save to PC ZPRN Vault' : 'Save to ZCOER SQLite Roster'}</button>
                  <div id="isStatus" style="display:none; font-size:12.5px; font-weight:600;"></div>
                </form>
              </section>
            ` : `
              <section class="card" style="padding:18px; background:var(--bg-subtle);">
                <h2 style="font-size:16px; font-weight:700; margin-bottom:8px;">Practical Portfolio &amp; Report Sync</h2>
                <p style="font-size:13px; color:var(--muted); line-height:1.55; margin-bottom:10px;">
                  ZPRN <strong>${esc(user.zprn)}</strong> (${esc(user.fullName)}) links automatically to exported reports, backed by <strong>${ZCOER.isStaticHosting && ZCOER.isStaticHosting() ? 'Firebase Static CDN + PC Vault' : 'Local PC SQLite + PC Vault'}</strong>.
                </p>
                <div id="studentBranchProgress" style="display:flex; flex-direction:column; gap:7px;"></div>
              </section>
            `}
          </div>

          ${isFaculty ? `<div id="facultyRosterBox" style="margin-top:20px;"></div>` : ''}
        </div>
      `;

      document.getElementById('authLogoutBtn').addEventListener('click', async () => {
        await ZCOER.auth.logout();
        render();
      });

      const dlPortBtn = document.getElementById('dlPortfolioBtn');
      if (dlPortBtn && ZCOER.report && ZCOER.storage) {
        dlPortBtn.addEventListener('click', () => {
          ZCOER.report.downloadPortfolioHtml(ZCOER.experiments || {}, ZCOER.storage.getState());
        });
      }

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

      if (isFaculty) {
        let rosterCache = [];
        let rosterQuery = '';

        function renderRosterTable() {
          const rBox = document.getElementById('facultyRosterBox');
          if (!rBox) return;
          const q = rosterQuery.trim().toLowerCase();
          const filtered = rosterCache.filter((a) =>
            !q || a.zprn.toLowerCase().includes(q) || a.fullName.toLowerCase().includes(q) || a.department.toLowerCase().includes(q)
          );
          rBox.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:10px;">
              <h3 style="font-size:15px; font-weight:700;">Active ZPRN Accounts (${filtered.length} / ${rosterCache.length})</h3>
              <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                <input id="rosterSearchInput" class="input" style="max-width:220px; padding:6px 10px; font-size:13px;" type="search" value="${esc(rosterQuery)}" placeholder="Filter ZPRN / Name..." aria-label="Filter ZPRN roster" />
                <button id="exportRosterCsvBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('download', 13)} Export CSV</button>
              </div>
            </div>
            <div class="table-wrap"><table class="data-table"><thead><tr><th>ZPRN No.</th><th>Full Name</th><th>Department</th><th>Division</th><th>Role</th><th>Action</th></tr></thead>
            <tbody>${filtered.map((a) => `<tr>
              <td class="mono" style="font-weight:700;">${esc(a.zprn)}</td>
              <td>${esc(a.fullName)}</td>
              <td>${esc(a.department)}</td>
              <td>${esc(a.division)}</td>
              <td><span class="badge ${a.role === 'faculty' ? 'badge-primary' : ''}">${esc(a.role)}</span></td>
              <td>${a.zprn === user.zprn || a.zprn === 'FAC-ZCOER-01'
                ? '<span style="font-size:12px; color:var(--muted);">Protected</span>'
                : `<button type="button" class="btn btn-ghost btn-sm del-zprn-btn" data-del-z="${esc(a.zprn)}" style="color:var(--danger);">${ZCOER.icon('trash', 13)} Remove</button>`}</td>
            </tr>`).join('')}</tbody></table></div>
          `;
          const sInp = document.getElementById('rosterSearchInput');
          if (sInp) {
            sInp.addEventListener('input', (e) => {
              rosterQuery = e.target.value;
              const pos = e.target.selectionStart;
              renderRosterTable();
              const nextInp = document.getElementById('rosterSearchInput');
              if (nextInp) { nextInp.focus(); nextInp.setSelectionRange(pos, pos); }
            });
          }
          const expBtn = document.getElementById('exportRosterCsvBtn');
          if (expBtn) {
            expBtn.addEventListener('click', () => {
              const rows = ['zprn,fullName,department,division,role'].concat(
                rosterCache.map((a) => [a.zprn, a.fullName, a.department, a.division, a.role].map((v) => `"${String(v || '').replace(/"/g, '""')}"`).join(','))
              );
              const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
              const u = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = u; a.download = 'ZCOER-ZPRN-Roster.csv';
              document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(u);
            });
          }
          rBox.querySelectorAll('.del-zprn-btn').forEach((btn) => {
            btn.addEventListener('click', async () => {
              const targetZ = btn.getAttribute('data-del-z');
              const res = await ZCOER.auth.deleteRosterAccount(targetZ);
              if (res.ok) await loadRoster();
            });
          });
        }

        async function loadRoster() {
          const res = await ZCOER.auth.listRoster();
          if (!res.ok) return;
          rosterCache = res.accounts || [];
          renderRosterTable();
        }
        loadRoster();

        const csvInput = document.getElementById('rosterCsvFile');
        const sampleCsvBtn = document.getElementById('dlSampleCsvBtn');
        if (sampleCsvBtn) {
          sampleCsvBtn.addEventListener('click', () => {
            const sample = 'zprn,fullName,department,division,role,password\nZPRN2025CS101,Student One,Computer Engineering,SE-A / B1,student,Zcoer@2025\nZPRN2025EC102,Student Two,E&TC Engineering,SE-B / B2,student,Zcoer@2025\n';
            const blob = new Blob([sample], { type: 'text/csv;charset=utf-8' });
            const u = URL.createObjectURL(blob);
            const a = document.createElement('a'); a.href = u; a.download = 'ZCOER-Sample-ZPRN-Roster.csv';
            document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(u);
          });
        }
        if (csvInput) {
          csvInput.addEventListener('change', (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = async () => {
              const st = document.getElementById('isStatus');
              const res = await ZCOER.auth.bulkImportRosterCsv(String(reader.result || ''));
              st.style.display = 'block';
              st.style.color = res.ok ? 'var(--success)' : 'var(--danger)';
              st.textContent = res.ok ? `Imported/updated ${res.count} ZPRN accounts from CSV.` : (res.error || 'CSV import failed.');
              if (res.ok) loadRoster();
            };
            reader.readAsText(file);
            e.target.value = '';
          });
        }

        document.getElementById('issueZprnForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          const st = document.getElementById('isStatus');
          const res = await ZCOER.auth.upsertStudentAccount({
            zprn: document.getElementById('isZprn').value,
            password: document.getElementById('isPass').value,
            fullName: document.getElementById('isName').value,
            department: document.getElementById('isDept').value,
            division: document.getElementById('isDiv').value,
            role: 'student'
          });
          st.style.display = 'block';
          st.style.color = res.ok ? 'var(--success)' : 'var(--danger)';
          st.textContent = res.ok ? `Issued account for ${res.account.zprn}.` : res.error;
          if (res.ok) { loadRoster(); document.getElementById('isZprn').value = ''; document.getElementById('isName').value = ''; }
        });
      }
    }

    function render() {
      const user = ZCOER.auth ? ZCOER.auth.getUser() : null;
      if (user) renderLoggedIn(user);
      else renderLoggedOut();
    }

    render();
  });
})(window);
