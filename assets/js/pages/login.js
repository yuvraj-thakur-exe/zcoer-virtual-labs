/**
 * ZCOER Virtual Labs — Open Progress Portfolio, Local Report Identity & Lab Lecture Attendance
 * 100% Open Access — No login, password, or signup required.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  document.addEventListener('DOMContentLoaded', function () {
    ZCOER.shell.init('login');
    const esc = ZCOER.escapeHtml;
    const host = document.getElementById('loginViewHost');
    let selectedLectureId = null;

    async function renderWorkspace() {
      const st = ZCOER.storage ? ZCOER.storage.getState() : { profile: {}, completed: {}, observations: {}, bookmarks: {}, recent: [] };
      const p = st.profile || {};
      const exps = Object.values(ZCOER.experiments || {});
      const done = ZCOER.storage ? ZCOER.storage.getCompletedCount() : 0;
      const obsCount = ZCOER.storage ? ZCOER.storage.getTotalObservationCount() : 0;
      const bookmarks = ZCOER.storage ? ZCOER.storage.getBookmarks() : [];

      const lecRes = ZCOER.lectures ? await ZCOER.lectures.list() : { ok: true, lectures: [], myPresenty: {} };
      const lectures = lecRes.lectures || [];
      if (lectures.length && !lectures.some((l) => Number(l.id) === Number(selectedLectureId))) {
        selectedLectureId = lectures[0].id;
      }

      host.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:20px;">
          <section class="card" style="padding:26px;">
            <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:16px; flex-wrap:wrap; padding-bottom:18px; border-bottom:1px solid var(--border);">
              <div style="display:flex; align-items:center; gap:14px;">
                <span class="brand-crest-wrap" style="padding:4px 6px;">
                  <img src="assets/images/zes-logo.png" alt="Zeal Education Society Crest" style="width:42px; height:42px; object-fit:contain; display:block;" />
                </span>
                <div>
                  <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                    <span class="badge badge-success"><span class="dot"></span> Open Access Mode</span>
                    <span class="badge badge-primary">No Login Required</span>
                  </div>
                  <h1 style="font-size:22px; font-weight:800; margin-top:4px;">Progress, Report Identity &amp; Lab Logbook</h1>
                  <div style="font-size:13px; color:var(--muted);">Everything saves locally on your PC inside browser storage and SQLite.</div>
                </div>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <a href="labs.html" class="btn btn-primary btn-sm">Explore 306 Labs</a>
                <a href="zeal.html" class="btn btn-secondary btn-sm">Repos &amp; Mirror</a>
                <button id="dlPortfolioBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('download', 14)} Backup PC (.json)</button>
                <label for="restorePortfolioInput" class="btn btn-secondary btn-sm" style="cursor:pointer;">
                  ${ZCOER.icon('upload', 14)} <span>Restore Backup</span>
                  <input id="restorePortfolioInput" type="file" accept="application/json" aria-label="Restore local PC backup JSON" style="display:none;" />
                </label>
              </div>
            </div>

            <div class="grid-4" style="margin:18px 0; gap:12px;">
              <div class="kpi-box"><div class="kpi-label">Simulators Completed</div><div class="kpi-val tnum">${done} / ${exps.length}</div></div>
              <div class="kpi-box"><div class="kpi-label">Observations Logged</div><div class="kpi-val tnum">${obsCount} rows</div></div>
              <div class="kpi-box"><div class="kpi-label">Bookmarked Modules</div><div class="kpi-val tnum">${bookmarks.length}</div></div>
              <div class="kpi-box"><div class="kpi-label">Active Lab Sessions</div><div class="kpi-val tnum">${lectures.length}</div></div>
            </div>

            <div class="grid-2" style="gap:20px; align-items:start;">
              <section class="card" style="padding:18px; background:var(--bg-subtle);">
                <h2 style="font-size:16px; font-weight:700; margin-bottom:4px;">Student / Lab Report Profile</h2>
                <p style="font-size:12.5px; color:var(--muted); margin-bottom:12px;">Optional details stored on your PC to pre-fill HTML and PDF lab report exports.</p>
                <form id="openProfileForm" style="display:flex; flex-direction:column; gap:10px;">
                  <div class="grid-2" style="gap:10px;">
                    <div>
                      <label for="profName" style="display:block; font-size:12px; font-weight:600; color:var(--ink-2); margin-bottom:4px;">Student Full Name</label>
                      <input id="profName" class="input" type="text" value="${esc(p.name || '')}" placeholder="e.g. Aarav Sharma" />
                    </div>
                    <div>
                      <label for="profPrn" style="display:block; font-size:12px; font-weight:600; color:var(--ink-2); margin-bottom:4px;">Roll / ZPRN Number</label>
                      <input id="profPrn" class="input mono" type="text" value="${esc(p.prn || '')}" placeholder="e.g. ZPRN2025CS104" />
                    </div>
                  </div>
                  <div class="grid-2" style="gap:10px;">
                    <div>
                      <label for="profDept" style="display:block; font-size:12px; font-weight:600; color:var(--ink-2); margin-bottom:4px;">Department</label>
                      <input id="profDept" class="input" type="text" value="${esc(p.department || 'Computer Engineering')}" placeholder="Department Name" />
                    </div>
                    <div>
                      <label for="profDiv" style="display:block; font-size:12px; font-weight:600; color:var(--ink-2); margin-bottom:4px;">Batch / Division</label>
                      <input id="profDiv" class="input" type="text" value="${esc(p.division || 'SE-A / B1')}" placeholder="e.g. SE-A / B1" />
                    </div>
                  </div>
                  <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-top:2px;">
                    <button type="submit" class="btn btn-primary btn-sm">${ZCOER.icon('check', 14)} Save Report Identity</button>
                    <span id="profSavedMsg" style="font-size:12.5px; color:var(--success); font-weight:600; display:none;">Saved on this PC.</span>
                  </div>
                </form>
              </section>

              <section class="card" style="padding:18px; background:var(--bg-subtle);">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
                  <h2 style="font-size:16px; font-weight:700;">Department Simulator Progress</h2>
                  <span class="badge badge-primary">${done}/${exps.length} Done</span>
                </div>
                <div id="branchProgressHost"></div>
              </section>
            </div>

            <div class="grid-2" style="gap:20px; align-items:start; margin-top:18px;">
              <section class="card" style="padding:18px; background:var(--bg-subtle);">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
                  <h2 style="font-size:16px; font-weight:700;">Bookmarked Practicals (${bookmarks.length})</h2>
                  <a href="labs.html?source=bookmarks" class="btn btn-ghost btn-sm">Directory</a>
                </div>
                ${bookmarks.length ? `<div style="display:flex; flex-direction:column; gap:8px;">${bookmarks.slice(0, 6).map((b) => `
                  <div class="card" style="padding:10px 12px; display:flex; align-items:center; justify-content:space-between; gap:10px;">
                    <div style="min-width:0;">
                      <div style="font-size:13.5px; font-weight:700; color:var(--ink); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(b.title)}</div>
                      <div style="font-size:12px; color:var(--muted);">${esc(b.subtitle || 'Virtual Experiment')}</div>
                    </div>
                    <a href="${esc(b.href || 'lab.html')}" class="btn btn-primary btn-sm" style="flex-shrink:0;">Open</a>
                  </div>
                `).join('')}</div>` : '<div style="font-size:12.5px; color:var(--muted);">No bookmarks saved yet. Pin experiments in the Directory or Workbench.</div>'}
              </section>

              <section class="card" style="padding:18px; background:var(--bg-subtle);">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
                  <h2 style="font-size:16px; font-weight:700;">Recent &amp; Completed Checklist</h2>
                  <span class="badge badge-success">${obsCount} Obs Saved</span>
                </div>
                ${(st.recent && st.recent.length) ? `<div style="display:flex; flex-direction:column; gap:8px;">${st.recent.slice(0, 6).map((r) => `
                  <div class="card" style="padding:10px 12px; display:flex; align-items:center; justify-content:space-between; gap:10px;">
                    <div style="min-width:0;">
                      <div style="font-size:13.5px; font-weight:700; color:var(--ink); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(r.title)}</div>
                      <div style="font-size:12px; color:var(--muted);">${esc(r.subtitle || '')}</div>
                    </div>
                    <a href="${esc(r.href || 'lab.html')}" class="btn btn-secondary btn-sm" style="flex-shrink:0;">Resume</a>
                  </div>
                `).join('')}</div>` : '<div style="font-size:12.5px; color:var(--muted);">Open any lab workbench to build your local session checklist and export HTML/PDF reports.</div>'}
              </section>
            </div>
          </section>

          <section class="card" style="padding:26px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap; margin-bottom:16px;">
              <div>
                <span class="badge badge-primary">Open Lab Session Attendance</span>
                <h2 style="font-size:19px; font-weight:800; margin-top:4px;">Lab Lecture &amp; Presenty Sheet</h2>
                <p style="font-size:13px; color:var(--muted);">Create practical sessions, mark student roll-call attendance directly, and export HTML/CSV sheets without accounts.</p>
              </div>
            </div>

            <div class="grid-2" style="gap:20px; align-items:start; margin-bottom:18px;">
              <form id="createLecForm" class="card" style="padding:16px; background:var(--bg-subtle); display:flex; flex-direction:column; gap:10px;">
                <h3 style="font-size:15px; font-weight:700;">New Lab Lecture Session</h3>
                <div>
                  <label for="lecTitle" style="display:block; font-size:12px; font-weight:600; color:var(--ink-2); margin-bottom:3px;">Lab Lecture / Experiment Topic</label>
                  <input id="lecTitle" class="input" type="text" required placeholder="e.g. KCL & KVL Circuit Analysis Lab" />
                </div>
                <div class="grid-2" style="gap:8px;">
                  <div>
                    <label for="lecTeacher" style="display:block; font-size:12px; font-weight:600; color:var(--ink-2); margin-bottom:3px;">Faculty Name (Optional)</label>
                    <input id="lecTeacher" class="input" type="text" value="Prof. Virtual Labs Coordinator" />
                  </div>
                  <div>
                    <label for="lecDept" style="display:block; font-size:12px; font-weight:600; color:var(--ink-2); margin-bottom:3px;">Department</label>
                    <input id="lecDept" class="input" type="text" required value="${esc(p.department || 'Computer Engineering')}" />
                  </div>
                </div>
                <div class="grid-3" style="gap:8px;">
                  <div>
                    <label for="lecDiv" style="display:block; font-size:12px; font-weight:600; color:var(--ink-2); margin-bottom:3px;">Batch / Div</label>
                    <input id="lecDiv" class="input" type="text" required value="SE-A / B1" />
                  </div>
                  <div>
                    <label for="lecDate" style="display:block; font-size:12px; font-weight:600; color:var(--ink-2); margin-bottom:3px;">Date</label>
                    <input id="lecDate" class="input" type="date" required value="${new Date().toISOString().slice(0, 10)}" />
                  </div>
                  <div>
                    <label for="lecSlot" style="display:block; font-size:12px; font-weight:600; color:var(--ink-2); margin-bottom:3px;">Time Slot</label>
                    <input id="lecSlot" class="input" type="text" required value="10:30 AM - 12:30 PM" />
                  </div>
                </div>
                <button type="submit" class="btn btn-primary btn-sm">${ZCOER.icon('plus', 14)} Create Session</button>
                <div id="lecStatusMsg" style="display:none; font-size:12.5px; font-weight:600;"></div>
              </form>

              <div class="card" style="padding:16px; background:var(--bg-subtle); display:flex; flex-direction:column; gap:10px;">
                <h3 style="font-size:15px; font-weight:700;">Quick Roll-Call Check-In</h3>
                <p style="font-size:12.5px; color:var(--muted);">Add any student roll/ZPRN directly as Present on the currently selected lecture session.</p>
                <form id="quickMarkPresForm" style="display:flex; flex-direction:column; gap:9px;">
                  <div class="grid-2" style="gap:8px;">
                    <div>
                      <label for="qmPrn" style="display:block; font-size:12px; font-weight:600; color:var(--ink-2); margin-bottom:3px;">Roll / PRN No.</label>
                      <input id="qmPrn" class="input mono" type="text" required value="${esc(p.prn || 'ZPRN2025CS104')}" placeholder="Roll / ZPRN" />
                    </div>
                    <div>
                      <label for="qmName" style="display:block; font-size:12px; font-weight:600; color:var(--ink-2); margin-bottom:3px;">Student Name</label>
                      <input id="qmName" class="input" type="text" required value="${esc(p.name || 'Student')}" placeholder="Student Name" />
                    </div>
                  </div>
                  <button type="submit" class="btn btn-secondary btn-sm">${ZCOER.icon('checkCircle', 14)} Mark Present in Selected Session</button>
                </form>
              </div>
            </div>

            <div id="presentyReportSection"></div>
          </section>
        </div>
      `;

      // Branch progress bars
      const branchHost = document.getElementById('branchProgressHost');
      if (branchHost) {
        const groups = {};
        exps.forEach((e) => {
          const g = e.department || 'General';
          if (!groups[g]) groups[g] = { total: 0, done: 0 };
          groups[g].total++;
          if (st.completed && st.completed[e.id]) groups[g].done++;
        });
        branchHost.innerHTML = `<div class="grid-2" style="gap:10px 14px;">` + Object.entries(groups)
          .sort((a, b) => (b[1].done - a[1].done) || a[0].localeCompare(b[0]))
          .map(([dept, stat]) => {
            const pct = Math.round((stat.done / Math.max(1, stat.total)) * 100);
            return `<div>
              <div style="display:flex; justify-content:space-between; font-size:12px; gap:6px;"><span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(dept)}</span><span class="mono" style="flex-shrink:0;">${stat.done}/${stat.total}</span></div>
              <div style="height:6px; border-radius:99px; background:var(--border); overflow:hidden; margin-top:4px;"><div style="height:100%; width:${pct}%; background:${stat.done ? 'var(--success)' : 'var(--primary)'};"></div></div>
            </div>`;
          }).join('') + `</div>`;
      }

      document.getElementById('openProfileForm').addEventListener('submit', (e) => {
        e.preventDefault();
        if (ZCOER.storage) {
          ZCOER.storage.setProfile({
            name: document.getElementById('profName').value.trim(),
            prn: document.getElementById('profPrn').value.trim(),
            department: document.getElementById('profDept').value.trim(),
            division: document.getElementById('profDiv').value.trim()
          });
          global.dispatchEvent(new CustomEvent('zcoer-profile-change'));
        }
        const msg = document.getElementById('profSavedMsg');
        if (msg) { msg.style.display = 'inline'; setTimeout(() => { msg.style.display = 'none'; }, 2400); }
      });

      document.getElementById('dlPortfolioBtn').addEventListener('click', () => {
        if (ZCOER.offlinePc && ZCOER.offlinePc.exportBackup) ZCOER.offlinePc.exportBackup();
      });
      document.getElementById('restorePortfolioInput').addEventListener('change', (e) => {
        const f = e.target.files && e.target.files[0];
        if (f && ZCOER.offlinePc && ZCOER.offlinePc.restoreBackup) {
          ZCOER.offlinePc.restoreBackup(f, () => renderWorkspace());
        }
      });

      async function renderPresentyPanel() {
        const repBox = document.getElementById('presentyReportSection');
        if (!repBox || !ZCOER.lectures) return;
        const freshRes = await ZCOER.lectures.list();
        const curLecs = freshRes.lectures || [];
        if (!curLecs.length) {
          repBox.innerHTML = '<div style="padding:18px; text-align:center; color:var(--muted); border:1px dashed var(--border); border-radius:var(--r-sm);">No lab lectures yet. Create a session above to track attendance.</div>';
          return;
        }
        if (!curLecs.some((l) => Number(l.id) === Number(selectedLectureId))) selectedLectureId = curLecs[0].id;
        const rep = await ZCOER.lectures.getReport(selectedLectureId);
        if (!rep || !rep.ok) {
          repBox.innerHTML = '<div style="color:var(--muted);">Unable to load session sheet.</div>';
          return;
        }
        const sum = rep.summary || { totalStudents: 0, presentCount: 0, absentCount: 0, attendancePct: 0 };
        repBox.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:12px;">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <label for="lecSelectBox" style="font-size:12.5px; font-weight:700;">Session:</label>
              <select id="lecSelectBox" class="select" style="width:auto; min-width:260px;">
                ${curLecs.map((l) => `<option value="${l.id}" ${Number(l.id) === Number(selectedLectureId) ? 'selected' : ''}>#${l.id} &middot; ${esc(l.title)} (${esc(l.lectureDate)})</option>`).join('')}
              </select>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button id="markAllPresBtn" type="button" class="btn btn-primary btn-sm">Mark All Present</button>
              <button id="expPresHtmlBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('printer', 14)} Presenty HTML / PDF</button>
              <button id="expPresCsvBtn" type="button" class="btn btn-secondary btn-sm">${ZCOER.icon('download', 14)} Presenty CSV</button>
              <button id="delLecBtn" type="button" class="btn btn-ghost btn-sm" style="color:var(--danger);">${ZCOER.icon('trash', 14)} Delete</button>
            </div>
          </div>

          <div class="grid-4" style="gap:10px; margin-bottom:14px;">
            <div class="kpi-box"><div class="kpi-label">Listed</div><div class="kpi-val tnum">${sum.totalStudents}</div></div>
            <div class="kpi-box"><div class="kpi-label">Present</div><div class="kpi-val tnum" style="color:var(--success);">${sum.presentCount}</div></div>
            <div class="kpi-box"><div class="kpi-label">Absent</div><div class="kpi-val tnum" style="color:var(--danger);">${sum.absentCount}</div></div>
            <div class="kpi-box"><div class="kpi-label">Attendance</div><div class="kpi-val tnum">${sum.attendancePct}%</div></div>
          </div>

          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Roll / ZPRN</th><th>Student Name</th><th>Dept / Div</th><th>Status</th><th>Marked Via</th><th>Toggle</th></tr></thead>
              <tbody>
                ${rep.rows.map((r) => {
                  const isPres = r.status === 'Present';
                  return `<tr>
                    <td class="mono" style="font-weight:700;">${esc(r.zprn || r.studentZprn)}</td>
                    <td>${esc(r.studentName)}</td>
                    <td style="font-size:12px;">${esc(r.department)} (${esc(r.division)})</td>
                    <td><span class="badge ${isPres ? 'badge-success' : ''}" style="${!isPres ? 'background:var(--danger-soft); color:var(--danger);' : ''}">${esc(r.status)}</span></td>
                    <td style="font-size:12px; color:var(--muted);">${esc(r.markedVia || '-')}</td>
                    <td><button type="button" class="btn btn-secondary btn-sm toggle-pres-btn" data-stu="${esc(r.zprn || r.studentZprn)}" data-name="${esc(r.studentName)}" data-dept="${esc(r.department)}" data-div="${esc(r.division)}" data-next="${isPres ? 'Absent' : 'Present'}">${isPres ? 'Mark Absent' : 'Mark Present'}</button></td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        `;

        document.getElementById('lecSelectBox').addEventListener('change', (e) => {
          selectedLectureId = Number(e.target.value);
          renderPresentyPanel();
        });
        document.getElementById('markAllPresBtn').addEventListener('click', async () => {
          await ZCOER.lectures.markAllPresenty(selectedLectureId, 'Present');
          await renderPresentyPanel();
        });
        document.getElementById('delLecBtn').addEventListener('click', async () => {
          await ZCOER.lectures.deleteLecture(selectedLectureId);
          await renderPresentyPanel();
        });
        document.getElementById('expPresHtmlBtn').addEventListener('click', () => {
          ZCOER.report.downloadLecturePresentyHtml(rep.lecture, rep.rows, sum);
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
              markedVia: 'Attendance Logbook'
            });
            await renderPresentyPanel();
          });
        });
      }

      document.getElementById('createLecForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const msg = document.getElementById('lecStatusMsg');
        const res = await ZCOER.lectures.create({
          title: document.getElementById('lecTitle').value,
          teacherName: document.getElementById('lecTeacher').value,
          department: document.getElementById('lecDept').value,
          division: document.getElementById('lecDiv').value,
          lectureDate: document.getElementById('lecDate').value,
          timeSlot: document.getElementById('lecSlot').value
        });
        if (msg && res.ok && res.lecture) {
          selectedLectureId = res.lecture.id;
          msg.style.display = 'block';
          msg.style.color = 'var(--success)';
          msg.textContent = `Session #${res.lecture.id} created (Open to all).`;
          e.target.reset();
          await renderPresentyPanel();
        }
      });

      document.getElementById('quickMarkPresForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!selectedLectureId || !ZCOER.lectures) return;
        await ZCOER.lectures.markPresenty(selectedLectureId, {
          studentZprn: document.getElementById('qmPrn').value.trim().toUpperCase(),
          studentName: document.getElementById('qmName').value.trim(),
          department: p.department || 'Computer Engineering',
          division: p.division || 'SE-A',
          status: 'Present',
          markedVia: 'Quick Check-In'
        });
        await renderPresentyPanel();
      });

      await renderPresentyPanel();
    }

    renderWorkspace();
  });
})(window);
