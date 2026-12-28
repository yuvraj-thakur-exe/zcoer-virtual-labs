/**
 * ZCOER Virtual Labs — Faculty Lecture Attendance Console (/zeal)
 * Clean open-access faculty presenty sheet and lecture roll-call manager.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  document.addEventListener('DOMContentLoaded', async function () {
    ZCOER.shell.init('zeal');
    const esc = ZCOER.escapeHtml;
    const host = document.getElementById('zealAdminHost');
    let selectedLectureId = null;

    function renderTabHeader(badgeText, title, subtitle) {
      return `
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:14px; flex-wrap:wrap; padding-bottom:16px; border-bottom:1px solid var(--border);">
          <div style="display:flex; align-items:center; gap:12px;">
            <div class="disc-icon" style="width:48px; height:48px;">${ZCOER.icon('users', 22)}</div>
            <div>
              <span class="badge badge-success"><span class="dot"></span> ${esc(badgeText)}</span>
              <h1 style="font-size:22px; font-weight:800; margin-top:4px;">${esc(title)}</h1>
              <p style="font-size:13px; color:var(--muted); margin-top:2px;">${esc(subtitle)}</p>
            </div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <a href="compiler.html" class="btn btn-secondary btn-sm">Virtual Compiler</a>
            <a href="labs.html" class="btn btn-secondary btn-sm">All Labs</a>
          </div>
        </div>
      `;
    }

    async function renderConsole() {

      const ov = ZCOER.auth && ZCOER.auth.getAdminOverview
        ? await ZCOER.auth.getAdminOverview()
        : { lectures: [], counts: {} };
      const lectures = ov.lectures || [];
      if (!selectedLectureId && lectures.length) selectedLectureId = lectures[0].id;
      if (selectedLectureId && !lectures.some((l) => Number(l.id) === Number(selectedLectureId))) {
        selectedLectureId = lectures.length ? lectures[0].id : null;
      }

      let rep = null;
      if (selectedLectureId && ZCOER.lectures && ZCOER.lectures.getReport) {
        rep = await ZCOER.lectures.getReport(selectedLectureId);
      }

      const expsList = Object.values(ZCOER.experiments || {});

      host.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:20px;">
          <section class="card" style="padding:24px;">
            ${renderTabHeader(
              'Open Access Faculty & Attendance Console',
              'Lab Lecture Schedule & Live Presenty Sheet',
              'Create practical sessions, toggle student attendance, and export verified attendance CSV sheets.'
            )}

            <div class="stats-strip" style="margin-top:16px;">
              <div class="stat-card"><div class="stat-label">Scheduled Sessions</div><div class="stat-val">${lectures.length}</div></div>
              <div class="stat-card"><div class="stat-label">Roster Capacity</div><div class="stat-val">${(ov.counts && ov.counts.students) || 0}</div></div>
              <div class="stat-card"><div class="stat-label">Active Present Count</div><div class="stat-val">${rep && rep.summary ? rep.summary.presentCount : 0}</div></div>
              <div class="stat-card"><div class="stat-label">Attendance Rate</div><div class="stat-val">${rep && rep.summary ? rep.summary.attendancePct : 0}%</div></div>
            </div>

            <div class="grid-2" style="gap:18px; margin-top:18px; align-items:start;">
              <div>
                <h2 style="font-size:16px; font-weight:700; margin-bottom:10px;">Active Lab Lectures</h2>
                <div style="display:flex; flex-direction:column; gap:8px;">
                  ${lectures.length ? lectures.map((l) => `
                    <div class="card" style="padding:12px 14px; background:${Number(l.id) === Number(selectedLectureId) ? 'var(--primary-soft)' : 'var(--bg-subtle)'}; border-color:${Number(l.id) === Number(selectedLectureId) ? 'var(--primary)' : 'var(--border)'};">
                      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                        <strong style="font-size:14px;">${esc(l.title)}</strong>
                        <span class="badge badge-primary">${l.presentCount || 0} Present</span>
                      </div>
                      <div style="font-size:12px; color:var(--muted); margin-top:4px;">${esc(l.lectureDate)} &middot; ${esc(l.timeSlot || 'Lab Slot')} &middot; ${esc(l.division)}</div>
                      <div style="display:flex; gap:6px; margin-top:8px;">
                        <button type="button" class="btn ${Number(l.id) === Number(selectedLectureId) ? 'btn-primary' : 'btn-secondary'} btn-sm" data-view-lec="${l.id}">Inspect Roll Call</button>
                        <button type="button" class="btn btn-ghost btn-sm" data-del-lec="${l.id}" style="color:var(--danger);">Delete</button>
                      </div>
                    </div>
                  `).join('') : '<div style="font-size:13px; color:var(--muted);">No lab sessions scheduled yet.</div>'}
                </div>
              </div>

              <form id="zealCreateLecForm" class="card" style="padding:16px; background:var(--bg-subtle); display:flex; flex-direction:column; gap:10px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                  <h2 style="font-size:16px; font-weight:700;">Schedule New Practical Session</h2>
                  <button id="zealExportSnapBtn" type="button" class="btn btn-ghost btn-sm">Export JSON</button>
                </div>
                <div>
                  <label for="zlTitle" style="display:block; font-size:12px; font-weight:600; margin-bottom:4px;">Session Title</label>
                  <input id="zlTitle" class="input" type="text" required placeholder="e.g. DSA Sorting Practical — SE-A" />
                </div>
                <div class="grid-2" style="gap:8px;">
                  <div>
                    <label for="zlDept" style="display:block; font-size:12px; font-weight:600; margin-bottom:4px;">Department</label>
                    <input id="zlDept" class="input" type="text" value="Computer Engineering" />
                  </div>
                  <div>
                    <label for="zlDiv" style="display:block; font-size:12px; font-weight:600; margin-bottom:4px;">Division / Batch</label>
                    <input id="zlDiv" class="input" type="text" value="SE-A / B1" />
                  </div>
                </div>
                <div>
                  <label for="zlExp" style="display:block; font-size:12px; font-weight:600; margin-bottom:4px;">Linked Workbench</label>
                  <select id="zlExp" class="select">
                    ${expsList.map((e) => `<option value="${esc(e.id)}">${esc(e.title)}</option>`).join('')}
                  </select>
                </div>
                <button type="submit" class="btn btn-primary btn-sm">Add Practical Session</button>
              </form>
            </div>
          </section>

          ${rep && rep.ok ? `
            <section class="card" style="padding:20px;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:12px;">
                <div>
                  <div style="font-size:11.5px; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; color:var(--primary);">Selected Attendance Sheet</div>
                  <h2 style="font-size:18px; font-weight:700;">${esc(rep.lecture.title)} <span class="badge">${esc(rep.lecture.attendanceCode || 'ZCOER')}</span></h2>
                </div>
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                  <button id="zlAllPresentBtn" type="button" class="btn btn-success btn-sm">Mark All Present</button>
                  <button id="zlCsvBtn" type="button" class="btn btn-secondary btn-sm">Export Attendance CSV</button>
                </div>
              </div>
              <div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr><th>ZPRN</th><th>Student Name</th><th>Division</th><th>Experiments</th><th>Observations</th><th>Status</th><th>Action</th></tr>
                  </thead>
                  <tbody>
                    ${rep.rows.map((r) => `
                      <tr>
                        <td class="mono">${esc(r.zprn)}</td>
                        <td>${esc(r.studentName)}</td>
                        <td>${esc(r.division)}</td>
                        <td class="mono">${r.experimentsCompleted || 0}</td>
                        <td class="mono">${r.observationsLogged || 0}</td>
                        <td><span class="badge ${r.status === 'Present' ? 'badge-success' : 'badge-danger'}">${esc(r.status)}</span></td>
                        <td>
                          <button type="button" class="btn btn-secondary btn-sm" data-toggle-zprn="${esc(r.zprn)}" data-next-status="${r.status === 'Present' ? 'Absent' : 'Present'}"
                            data-stu-name="${esc(r.studentName)}" data-stu-dept="${esc(r.department)}" data-stu-div="${esc(r.division)}">
                            Mark ${r.status === 'Present' ? 'Absent' : 'Present'}
                          </button>
                        </td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </section>
          ` : ''}
        </div>
      `;

      host.querySelectorAll('[data-view-lec]').forEach((b) => {
        b.addEventListener('click', () => {
          selectedLectureId = Number(b.getAttribute('data-view-lec'));
          renderConsole();
        });
      });

      host.querySelectorAll('[data-del-lec]').forEach((b) => {
        b.addEventListener('click', async () => {
          if (ZCOER.lectures) await ZCOER.lectures.deleteLecture(Number(b.getAttribute('data-del-lec')));
          renderConsole();
        });
      });

      const createForm = host.querySelector('#zealCreateLecForm');
      if (createForm) {
        createForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!ZCOER.lectures) return;
          const res = await ZCOER.lectures.create({
            title: host.querySelector('#zlTitle').value,
            department: host.querySelector('#zlDept').value,
            division: host.querySelector('#zlDiv').value,
            experimentId: host.querySelector('#zlExp').value
          });
          if (res && res.lecture) selectedLectureId = res.lecture.id;
          renderConsole();
        });
      }

      host.querySelectorAll('[data-toggle-zprn]').forEach((b) => {
        b.addEventListener('click', async () => {
          if (!ZCOER.lectures || !selectedLectureId) return;
          await ZCOER.lectures.markPresenty(selectedLectureId, {
            studentZprn: b.getAttribute('data-toggle-zprn'),
            studentName: b.getAttribute('data-stu-name'),
            department: b.getAttribute('data-stu-dept'),
            division: b.getAttribute('data-stu-div'),
            status: b.getAttribute('data-next-status'),
            markedVia: 'Faculty Console'
          });
          renderConsole();
        });
      });

      host.querySelector('#zlAllPresentBtn')?.addEventListener('click', async () => {
        if (ZCOER.lectures && selectedLectureId) {
          await ZCOER.lectures.markAllPresenty(selectedLectureId, 'Present');
          renderConsole();
        }
      });

      host.querySelector('#zlCsvBtn')?.addEventListener('click', () => {
        if (rep && rep.rows && ZCOER.report) {
          ZCOER.report.downloadCsvObservations(`attendance-lec-${selectedLectureId}`, rep.rows);
        }
      });

      host.querySelector('#zealExportSnapBtn')?.addEventListener('click', () => {
        if (!ZCOER.auth || !ZCOER.auth.exportGovernanceSnapshot) return;
        const snap = ZCOER.auth.exportGovernanceSnapshot();
        const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = 'zcoer-attendance-snapshot.json'; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
    }

    renderConsole();
  });
})(window);
