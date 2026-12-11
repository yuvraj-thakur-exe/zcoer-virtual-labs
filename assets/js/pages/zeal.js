/**
 * ZCOER Virtual Labs — Principal / HOD Admin Teacher Confirmation Console (/zeal & /index.html/zeal)
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  document.addEventListener('DOMContentLoaded', function () {
    ZCOER.shell.init('zeal');
    const esc = ZCOER.escapeHtml;
    const host = document.getElementById('zealAdminHost');

    function renderGate(currentUser) {
      host.innerHTML = `
        <div class="card" style="max-width:520px; margin:20px auto; padding:28px;">
          <div style="display:flex; align-items:center; gap:12px; margin-bottom:16px;">
            <img src="/assets/images/zes-logo.png" alt="Zeal Education Society Crest" style="width:48px; height:48px; object-fit:contain; border-radius:10px; background:#fff; padding:3px; border:1px solid var(--border);" />
            <div>
              <span class="badge badge-primary">ZCOER Institutional Governance</span>
              <h1 style="font-size:21px; font-weight:800; margin-top:4px;">Teacher Confirmation Portal</h1>
            </div>
          </div>
          <p style="font-size:13.5px; color:var(--muted); margin-bottom:16px; line-height:1.55;">
            Sign in with your <strong>ZCOER Admin Credentials</strong> to verify pending faculty registrations, monitor student ZPRN sign-ins, and review lab lecture attendance.
          </p>
          ${currentUser ? `<div style="padding:10px 12px; border-radius:var(--r-sm); background:var(--primary-soft); color:var(--primary); font-size:12.5px; margin-bottom:14px;">Currently signed in as <strong class="mono">${esc(currentUser.zprn)}</strong> (${esc(currentUser.role)}). Admin sign-in will elevate to governance mode.</div>` : ''}
          <form id="zealAdminLoginForm" style="display:flex; flex-direction:column; gap:12px;">
            <div>
              <label for="admId" style="display:block; font-size:12.5px; font-weight:600; margin-bottom:4px;">Admin ID</label>
              <input id="admId" class="input mono" type="text" required value="ZCOER-ADMIN" autocomplete="username" />
            </div>
            <div>
              <label for="admPass" style="display:block; font-size:12.5px; font-weight:600; margin-bottom:4px;">Admin Passcode</label>
              <div style="position:relative; display:flex; align-items:center;">
                <input id="admPass" class="input" type="password" required placeholder="Enter ZCOER Admin Passcode" autocomplete="current-password" style="padding-right:42px;" />
                <button id="toggleAdmEye" type="button" class="icon-btn" style="position:absolute; right:4px; width:30px; height:30px; border:none; background:transparent;" aria-label="Show admin passcode">
                  ${ZCOER.icon('eye', 16)}
                </button>
              </div>
            </div>
            <div id="admErr" style="display:none; padding:10px 12px; border-radius:var(--r-sm); background:var(--danger-soft); color:var(--danger); font-size:13px; font-weight:600;"></div>
            <button type="submit" class="btn btn-primary">${ZCOER.icon('shieldCheck', 15)} Open Admin Approval Console</button>
          </form>
        </div>
      `;

      const pIn = document.getElementById('admPass');
      const eyeBtn = document.getElementById('toggleAdmEye');
      eyeBtn.addEventListener('click', () => {
        const show = pIn.type === 'password';
        pIn.type = show ? 'text' : 'password';
        eyeBtn.innerHTML = ZCOER.icon(show ? 'eyeOff' : 'eye', 16);
      });

      document.getElementById('zealAdminLoginForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errEl = document.getElementById('admErr');
        errEl.style.display = 'none';
        const res = await ZCOER.auth.adminLogin(document.getElementById('admId').value, pIn.value);
        if (!res.ok) {
          errEl.textContent = res.error || 'Authentication failed.';
          errEl.style.display = 'block';
          return;
        }
        render();
      });
    }

    async function renderDashboard() {
      const ov = await ZCOER.auth.getAdminOverview();
      if (!ov || !ov.ok) {
        await ZCOER.auth.logout();
        renderGate(null);
        return;
      }

      const c = ov.counts || {};
      const pending = ov.pendingTeachers || [];
      const approved = ov.approvedTeachers || [];
      const rejected = ov.rejectedTeachers || [];
      const students = ov.students || [];
      const lectures = ov.lectures || [];

      host.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:20px;">
          <section class="card" style="padding:24px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:14px; flex-wrap:wrap; padding-bottom:16px; border-bottom:1px solid var(--border);">
              <div style="display:flex; align-items:center; gap:12px;">
                <div class="disc-icon" style="width:50px; height:50px;">${ZCOER.icon('shieldCheck', 24)}</div>
                <div>
                  <span class="badge badge-primary">ZCOER Principal / Admin Portal (/index.html/zeal)</span>
                  <h1 style="font-size:22px; font-weight:800; margin-top:4px;">Teacher Confirmation &amp; Governance</h1>
                </div>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button id="zealRefreshBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('refresh', 14)} Refresh Queue</button>
                <a href="/login.html" class="btn btn-secondary btn-sm">Login Portal</a>
                <button id="zealLogoutBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('logOut', 14)} Sign Out Admin</button>
              </div>
            </div>

            <div class="grid-4" style="margin-top:16px; gap:12px;">
              <div class="kpi-box"><div class="kpi-label">Pending Teachers</div><div class="kpi-val tnum" style="color:${pending.length ? 'var(--warning)' : 'var(--success)'};">${c.pendingTeachers || 0}</div></div>
              <div class="kpi-box"><div class="kpi-label">Approved Faculty</div><div class="kpi-val tnum">${c.approvedTeachers || 0}</div></div>
              <div class="kpi-box"><div class="kpi-label">Active Students (ZPRN)</div><div class="kpi-val tnum">${c.students || 0}</div></div>
              <div class="kpi-box"><div class="kpi-label">Lectures / Presenty Marks</div><div class="kpi-val tnum">${c.lectures || 0} / ${c.presentyMarks || 0}</div></div>
            </div>
          </section>

          <section class="card" style="padding:24px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:12px;">
              <div>
                <h2 style="font-size:18px; font-weight:800;">Pending Teacher Approvals (${pending.length})</h2>
                <p style="font-size:13px; color:var(--muted);">Approve newly registered teachers so they can sign in and access Lab Lecture Presenty reports.</p>
              </div>
              <span class="badge ${pending.length ? 'badge-warning' : 'badge-success'}">${pending.length ? `${pending.length} Awaiting Confirmation` : 'All Caught Up'}</span>
            </div>

            ${pending.length ? `
              <div style="display:flex; flex-direction:column; gap:10px;">
                ${pending.map((t) => `
                  <article class="card" style="padding:14px; background:var(--bg-subtle); display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
                    <div>
                      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <span class="badge badge-primary mono">${esc(t.zprn)}</span>
                        <strong style="font-size:15px;">${esc(t.fullName)}</strong>
                        <span class="badge badge-warning">Pending Confirmation</span>
                      </div>
                      <div style="font-size:12.5px; color:var(--muted); margin-top:4px;">
                        ${esc(t.department)} ${t.email ? `&middot; ${esc(t.email)}` : ''} ${t.subjects ? `&middot; Subjects: ${esc(t.subjects)}` : ''}
                      </div>
                    </div>
                    <div style="display:flex; gap:8px;">
                      <button type="button" class="btn btn-success btn-sm adm-status-btn" data-z="${esc(t.zprn)}" data-st="approved">${ZCOER.icon('check', 14)} Confirm &amp; Approve</button>
                      <button type="button" class="btn btn-secondary btn-sm adm-status-btn" data-z="${esc(t.zprn)}" data-st="rejected" style="color:var(--danger);">${ZCOER.icon('close', 14)} Decline</button>
                    </div>
                  </article>
                `).join('')}
              </div>
            ` : '<div style="padding:18px; text-align:center; color:var(--muted); border:1px dashed var(--border); border-radius:var(--r-sm); font-size:13.5px;">No pending teacher applications right now.</div>'}
          </section>

          <section class="card" style="padding:24px;">
            <h2 style="font-size:17px; font-weight:800; margin-bottom:10px;">Teacher Directory (${approved.length + rejected.length})</h2>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Teacher ID</th><th>Full Name</th><th>Department</th><th>Email / Subjects</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  ${approved.concat(rejected).map((t) => `
                    <tr>
                      <td class="mono" style="font-weight:700;">${esc(t.zprn)}</td>
                      <td>${esc(t.fullName)}</td>
                      <td>${esc(t.department)}</td>
                      <td style="font-size:12.5px;">${esc(t.email || '-')} ${t.subjects ? `(${esc(t.subjects)})` : ''}</td>
                      <td><span class="badge ${t.approvalStatus === 'approved' ? 'badge-success' : ''}" style="${t.approvalStatus === 'rejected' ? 'background:var(--danger-soft); color:var(--danger);' : ''}">${esc(t.approvalStatus)}</span></td>
                      <td>
                        ${t.zprn === 'FAC-ZCOER-01'
                          ? '<span style="font-size:12px; color:var(--muted);">Core Coordinator</span>'
                          : (t.approvalStatus === 'approved'
                            ? `<button type="button" class="btn btn-ghost btn-sm adm-status-btn" data-z="${esc(t.zprn)}" data-st="rejected" style="color:var(--danger);">Revoke Access</button>`
                            : `<button type="button" class="btn btn-success btn-sm adm-status-btn" data-z="${esc(t.zprn)}" data-st="approved">Approve</button>`)}
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </section>

          <div class="grid-2" style="gap:20px; align-items:start;">
            <section class="card" style="padding:20px;">
              <h2 style="font-size:16px; font-weight:800; margin-bottom:10px;">Recent Self-Registered Students (${students.length})</h2>
              <div class="table-wrap">
                <table class="data-table">
                  <thead><tr><th>ZPRN No.</th><th>Name</th><th>Department</th><th>Division</th></tr></thead>
                  <tbody>${students.slice(0, 20).map((s) => `<tr><td class="mono" style="font-weight:700;">${esc(s.zprn)}</td><td>${esc(s.fullName)}</td><td>${esc(s.department)}</td><td>${esc(s.division)}</td></tr>`).join('')}</tbody>
                </table>
              </div>
            </section>

            <section class="card" style="padding:20px;">
              <h2 style="font-size:16px; font-weight:800; margin-bottom:10px;">Lab Lectures &amp; Admin Passcode</h2>
              <div style="margin-bottom:16px;">
                ${lectures.slice(0, 4).map((l) => `
                  <div style="padding:8px 10px; border:1px solid var(--border); border-radius:var(--r-sm); margin-bottom:6px; font-size:12.5px;">
                    <strong>${esc(l.title)}</strong> <span class="badge badge-primary" style="margin-left:4px;">${l.presentCount || 0} Present</span>
                    <div style="color:var(--muted); margin-top:2px;">${esc(l.lectureDate)} &middot; ${esc(l.teacherName)} (${esc(l.division)})</div>
                  </div>
                `).join('') || '<div style="font-size:12.5px; color:var(--muted);">No lab lectures scheduled yet.</div>'}
              </div>
              <form id="admChangePassForm" style="display:flex; flex-direction:column; gap:8px; padding-top:12px; border-top:1px solid var(--border);">
                <strong style="font-size:13px;">Update Admin Passcode</strong>
                <label for="admUserGhost" style="display:none;">Admin</label>
                <input id="admUserGhost" type="text" autocomplete="username" value="ZCOER-ADMIN" style="display:none;" aria-hidden="true" tabindex="-1" />
                <div>
                  <label for="admOldPass" style="display:block; font-size:11.5px; color:var(--muted); margin-bottom:3px;">Current Passcode</label>
                  <input id="admOldPass" class="input" type="password" required autocomplete="current-password" placeholder="Current Admin Passcode" />
                </div>
                <div>
                  <label for="admNewPass" style="display:block; font-size:11.5px; color:var(--muted); margin-bottom:3px;">New Passcode (min 6 chars)</label>
                  <input id="admNewPass" class="input" type="password" required minlength="6" autocomplete="new-password" placeholder="New Admin Passcode" />
                </div>
                <button type="submit" class="btn btn-secondary btn-sm">Update Admin Passcode</button>
                <div id="admCpMsg" style="display:none; font-size:12px; font-weight:600;"></div>
              </form>
            </section>
          </div>
        </div>
      `;

      document.getElementById('zealRefreshBtn').addEventListener('click', renderDashboard);
      document.getElementById('zealLogoutBtn').addEventListener('click', async () => { await ZCOER.auth.logout(); render(); });
      host.querySelectorAll('.adm-status-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const z = btn.getAttribute('data-z');
          const st = btn.getAttribute('data-st');
          btn.disabled = true;
          await ZCOER.auth.setTeacherStatus(z, st);
          await renderDashboard();
        });
      });

      document.getElementById('admChangePassForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const msgEl = document.getElementById('admCpMsg');
        const res = await ZCOER.auth.changeAdminPasscode(document.getElementById('admOldPass').value, document.getElementById('admNewPass').value);
        msgEl.style.display = 'block';
        msgEl.style.color = res.ok ? 'var(--success)' : 'var(--danger)';
        msgEl.textContent = res.ok ? res.message : res.error;
        if (res.ok) e.target.reset();
      });
    }

    function render() {
      const u = ZCOER.auth ? ZCOER.auth.getUser() : null;
      if (u && u.role === 'admin') renderDashboard();
      else renderGate(u);
    }

    render();
  });
})(window);
