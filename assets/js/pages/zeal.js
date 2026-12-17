/**
 * ZCOER Virtual Labs — Open Faculty Lecture Presenty Sheet & /developer Engineering Studio
 * Supports ?tab=lectures (default on /zeal) and ?tab=developer | ?tab=platform (target for /developer).
 * Zero login barriers and zero console 404s across both Firebase Static Hosting and local Node/SQLite PC servers.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  function validateDescriptorClient(doc) {
    const errors = [];
    if (!doc || typeof doc !== 'object') return { valid: false, errors: ['Descriptor must be a JSON object.'] };
    const reqStr = ['lab', 'discipline', 'phase', 'version', 'baseUrl'];
    reqStr.forEach((k) => {
      if (!doc[k] || typeof doc[k] !== 'string') errors.push(`Missing or invalid string field '${k}'.`);
    });
    if (!Array.isArray(doc.experiments) || !doc.experiments.length) {
      errors.push("'experiments' must be a non-empty array.");
    } else {
      doc.experiments.forEach((ex, i) => {
        if (!ex.id || !ex.name) errors.push(`experiments[${i}] requires 'id' and 'name'.`);
      });
    }
    return { valid: errors.length === 0, errors };
  }

  document.addEventListener('DOMContentLoaded', async function () {
    ZCOER.shell.init('zeal');
    const esc = ZCOER.escapeHtml;
    const host = document.getElementById('zealAdminHost');
    const params = new URLSearchParams(global.location.search);
    const rawTab = String(params.get('tab') || '').toLowerCase();
    let activeTab = (rawTab === 'developer' || rawTab === 'platform') ? 'developer' : 'lectures';
    let selectedLectureId = null;
    let formulaFilter = '';
    let devCache = null;
    let selectedRepo = { group: 'platform', repo: 'ph3-exp-template' };
    let selectedFileContent = null;

    const isStaticHost = () => (ZCOER.isStaticHosting ? ZCOER.isStaticHosting() : global.location.hostname.includes('web.app'));

    function setActiveTab(nextTab) {
      activeTab = nextTab === 'developer' ? 'developer' : 'lectures';
      try {
        const u = new URL(global.location.href);
        u.searchParams.set('tab', activeTab);
        global.history.replaceState({}, '', u.toString());
      } catch {}
      renderConsole();
    }

    async function loadDevOverview() {
      if (devCache) return devCache;
      const staticMode = isStaticHost();
      let health = { status: 'static-edge', pcFirstMode: true, services: { firebase: { mode: 'hosting-active' }, offlineSw: { mode: 'zcoer-vlabs-pc-v51' } } };
      let repos = {
        platform: [
          { name: 'ph3-exp-template', path: 'repos/platform/ph3-exp-template' },
          { name: 'ph3-lab-mgmt', path: 'repos/platform/ph3-lab-mgmt' },
          { name: 'virtual-style', path: 'repos/platform/virtual-style' }
        ],
        experiments: []
      };
      let descriptor = null;

      try {
        const dRes = await fetch('/lab-descriptor.json');
        if (dRes.ok) descriptor = await dRes.json();
      } catch {}

      if (!staticMode) {
        try {
          const [hRes, rRes] = await Promise.all([fetch('/api/health'), fetch('/api/developer/overview')]);
          if (hRes.ok) health = await hRes.json();
          if (rRes.ok) {
            const ov = await rRes.json();
            if (ov.repos) repos = ov.repos;
          }
        } catch {}
      } else {
        const exps = Object.values(ZCOER.experiments || {});
        repos.experiments = exps.slice(0, 17).map((e) => ({ name: e.id, title: e.title, department: e.department }));
      }
      devCache = { staticMode, health, repos, descriptor };
      return devCache;
    }

    function renderTabHeader(badgeText, title, subtitle) {
      return `
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:14px; flex-wrap:wrap; padding-bottom:16px; border-bottom:1px solid var(--border);">
          <div style="display:flex; align-items:center; gap:12px;">
            <div class="disc-icon" style="width:48px; height:48px;">${ZCOER.icon(activeTab === 'developer' ? 'code' : 'users', 22)}</div>
            <div>
              <span class="badge badge-success"><span class="dot"></span> ${esc(badgeText)}</span>
              <h1 style="font-size:22px; font-weight:800; margin-top:4px;">${esc(title)}</h1>
              <p style="font-size:13px; color:var(--muted); margin-top:2px;">${esc(subtitle)}</p>
            </div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn ${activeTab === 'lectures' ? 'btn-primary' : 'btn-secondary'} btn-sm" data-zeal-tab="lectures">Faculty Presenty</button>
            <button type="button" class="btn ${activeTab === 'developer' ? 'btn-primary' : 'btn-secondary'} btn-sm" data-zeal-tab="developer">Developer Studio (/developer)</button>
            <a href="compiler.html" class="btn btn-secondary btn-sm">Virtual Compiler</a>
            <a href="labs.html" class="btn btn-secondary btn-sm">All Labs</a>
          </div>
        </div>
      `;
    }

    async function renderDeveloperStudio() {
      const dev = await loadDevOverview();
      const formulas = (ZCOER.compilerExtras && ZCOER.compilerExtras.ENGINEERING_FORMULAS) || [];
      const q = formulaFilter.trim().toLowerCase();
      const filteredGroups = formulas.map((g) => ({
        branch: g.branch,
        items: g.items.filter((it) => !q || it.name.toLowerCase().includes(q) || it.eq.toLowerCase().includes(q) || g.branch.toLowerCase().includes(q))
      })).filter((g) => g.items.length > 0);

      let treeEntries = [];
      if (!dev.staticMode) {
        try {
          const tRes = await fetch(`/api/developer/repo-tree?group=${encodeURIComponent(selectedRepo.group)}&repo=${encodeURIComponent(selectedRepo.repo)}`);
          if (tRes.ok) {
            const tj = await tRes.json();
            treeEntries = tj.entries || [];
          }
        } catch {}
      }

      const defaultJson = JSON.stringify(dev.descriptor || { lab: 'ZCOER Lab', discipline: 'Computer Science', phase: '3-extended', version: '3.0.0', baseUrl: 'https://zcoer-virtual-labs.web.app', experiments: [{ id: 'sorting-algo', name: 'Sorting Algorithms' }] }, null, 2);

      host.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:20px;">
          <section class="card" style="padding:24px;">
            ${renderTabHeader(
              dev.staticMode ? 'Cloud Edge + Offline Bundle Active' : 'Local PC Server + SQLite + Redis Active',
              'Developer Studio, Schema Validator & Engineering Reference',
              'Inspect platform architecture, validate Phase-3 lab descriptors, browse cloned MoE repos, and review multi-branch engineering formulas.'
            )}

            <div class="stats-strip" style="margin-top:16px;">
              <div class="stat-card"><div class="stat-label">Execution Mode</div><div class="stat-val" style="font-size:17px;">${dev.staticMode ? 'Offline PWA + Static Edge' : 'Node + SQLite Local'}</div></div>
              <div class="stat-card"><div class="stat-label">Platform Repos</div><div class="stat-val">${(dev.repos.platform || []).length || 7}</div></div>
              <div class="stat-card"><div class="stat-label">Cloned Exp Repos</div><div class="stat-val">${(dev.repos.experiments || []).length || 17}</div></div>
              <div class="stat-card"><div class="stat-label">Offline Cache</div><div class="stat-val" style="font-size:17px;">v51 Preload Ready</div></div>
            </div>

            <div class="grid-2" style="gap:18px; margin-top:20px; align-items:start;">
              <div class="card" style="padding:16px; background:var(--bg-subtle);">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
                  <h2 style="font-size:16px; font-weight:700;">Phase-3 Descriptor Schema Validator</h2>
                  <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    <button id="devLoadSampleBtn" type="button" class="btn btn-secondary btn-sm">Load Descriptor</button>
                    <button id="devLoadBadBtn" type="button" class="btn btn-secondary btn-sm">Test Invalid</button>
                    <button id="devValidateBtn" type="button" class="btn btn-primary btn-sm">Validate Schema</button>
                  </div>
                </div>
                <textarea id="devSchemaInput" class="input mono" rows="10" style="font-size:12px; line-height:1.5; resize:vertical;">${esc(defaultJson)}</textarea>
                <div id="devSchemaResult" style="margin-top:10px; font-size:12.5px;"></div>
              </div>

              <div class="card" style="padding:16px; background:var(--bg-subtle);">
                <h2 style="font-size:16px; font-weight:700; margin-bottom:8px;">MoE Virtual Labs Cloned Repositories</h2>
                <p style="font-size:12.5px; color:var(--muted); margin-bottom:10px;">
                  Select a repository from <code>repos/platform</code> or <code>repos/experiments</code> to inspect structure and launch simulations locally.
                </p>
                <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
                  <select id="devRepoSelect" class="select" aria-label="Select cloned repository">
                    ${(dev.repos.platform || []).map((r) => `<option value="platform:${esc(r.name)}" ${selectedRepo.group === 'platform' && selectedRepo.repo === r.name ? 'selected' : ''}>platform / ${esc(r.name)}</option>`).join('')}
                    ${(dev.repos.experiments || []).map((r) => `<option value="experiments:${esc(r.name)}" ${selectedRepo.group === 'experiments' && selectedRepo.repo === r.name ? 'selected' : ''}>experiments / ${esc(r.name)}</option>`).join('')}
                  </select>
                </div>
                ${treeEntries.length ? `
                  <div style="max-height:170px; overflow:auto; border:1px solid var(--border); border-radius:var(--r-sm); background:var(--surface); padding:6px;">
                    ${treeEntries.slice(0, 60).map((e) => `
                      <button type="button" class="btn btn-ghost btn-sm" style="width:100%; justify-content:flex-start; font-family:var(--font-mono); font-size:11.5px; padding:4px 8px;" data-repo-file="${esc(e.path)}">${esc(e.path)}</button>
                    `).join('')}
                  </div>
                ` : `
                  <div style="padding:12px; border:1px solid var(--border); border-radius:var(--r-sm); background:var(--surface); font-size:12.5px; color:var(--muted);">
                    Static Firebase Edge mode active. Launch interactive upstream clones directly from <a href="labs.html?source=native" style="color:var(--primary); font-weight:600;">All Labs</a> or inspect source trees on local PC (<code>npm start</code>).
                  </div>
                `}
                ${selectedFileContent ? `<pre class="mono" style="margin-top:10px; max-height:170px; overflow:auto; padding:10px; border-radius:6px; background:#0f172a; color:#e2e8f0; font-size:11.5px;">${esc(selectedFileContent.slice(0, 3000))}</pre>` : ''}
              </div>
            </div>
          </section>

          <section class="card" style="padding:24px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin-bottom:14px;">
              <div>
                <h2 style="font-size:18px; font-weight:800;">Universal Engineering Equations &amp; Lab Reference</h2>
                <p style="font-size:13px; color:var(--muted);">Offline cheat-sheet for Viva, Observations, and Programming Practicals across all ZCOER branches.</p>
              </div>
              <input id="devFormulaSearch" type="search" class="input" style="max-width:290px;" placeholder="Filter formulas (e.g. KVL, Sorting, Beam)..." value="${esc(formulaFilter)}" aria-label="Filter engineering formulas" />
            </div>
            <div class="grid-3" style="gap:14px;">
              ${filteredGroups.map((g) => `
                <article class="card" style="padding:16px; background:var(--bg-subtle);">
                  <div style="font-size:12px; font-weight:800; color:var(--primary); text-transform:uppercase; letter-spacing:0.05em; margin-bottom:10px;">${esc(g.branch)}</div>
                  <div style="display:flex; flex-direction:column; gap:10px;">
                    ${g.items.map((it) => `
                      <div style="padding:10px; background:var(--surface); border:1px solid var(--border); border-radius:var(--r-sm);">
                        <div style="font-size:13px; font-weight:700;">${esc(it.name)}</div>
                        <div class="mono" style="font-size:12px; color:var(--primary); margin:4px 0;">${esc(it.eq)}</div>
                        <div style="font-size:11.5px; color:var(--muted);">${esc(it.note)}</div>
                      </div>
                    `).join('')}
                  </div>
                </article>
              `).join('')}
            </div>
          </section>
        </div>
      `;

      wireTabButtons();

      host.querySelector('#devValidateBtn')?.addEventListener('click', async () => {
        const resEl = host.querySelector('#devSchemaResult');
        try {
          const parsed = JSON.parse(host.querySelector('#devSchemaInput').value);
          let out = null;
          if (!dev.staticMode) {
            const r = await fetch('/api/developer/validate-descriptor', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(parsed)
            });
            if (r.ok) out = await r.json();
          }
          if (!out) out = validateDescriptorClient(parsed);
          resEl.innerHTML = out.valid
            ? '<div class="badge badge-success">VALID — Passes ZCOER / MoE Phase-3 Lab Descriptor schema checks.</div>'
            : `<div class="badge badge-danger">INVALID (${out.errors.length} issue${out.errors.length === 1 ? '' : 's'})</div><ul style="margin:6px 0 0 18px; color:var(--danger);">${out.errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>`;
        } catch (err) {
          resEl.innerHTML = `<div class="badge badge-danger">JSON Parse Error: ${esc(err.message)}</div>`;
        }
      });

      host.querySelector('#devLoadSampleBtn')?.addEventListener('click', () => {
        host.querySelector('#devSchemaInput').value = defaultJson;
        host.querySelector('#devValidateBtn')?.click();
      });

      host.querySelector('#devLoadBadBtn')?.addEventListener('click', () => {
        host.querySelector('#devSchemaInput').value = JSON.stringify({ lab: 'Incomplete Example Only' }, null, 2);
        host.querySelector('#devValidateBtn')?.click();
      });

      host.querySelector('#devRepoSelect')?.addEventListener('change', (e) => {
        const [group, repo] = String(e.target.value).split(':');
        selectedRepo = { group, repo };
        selectedFileContent = null;
        renderConsole();
      });

      host.querySelectorAll('[data-repo-file]').forEach((b) => {
        b.addEventListener('click', async () => {
          const fp = b.getAttribute('data-repo-file');
          try {
            const r = await fetch(`/api/developer/repo-file?group=${encodeURIComponent(selectedRepo.group)}&repo=${encodeURIComponent(selectedRepo.repo)}&path=${encodeURIComponent(fp)}`);
            if (r.ok) {
              const d = await r.json();
              selectedFileContent = d.content || '';
              renderConsole();
            }
          } catch {}
        });
      });

      const fSearch = host.querySelector('#devFormulaSearch');
      if (fSearch) {
        fSearch.addEventListener('input', () => {
          formulaFilter = fSearch.value;
          const pos = fSearch.selectionStart || formulaFilter.length;
          renderDeveloperStudio().then(() => {
            const nextInp = host.querySelector('#devFormulaSearch');
            if (nextInp) { nextInp.focus(); nextInp.setSelectionRange(pos, pos); }
          });
        });
      }
    }

    function wireTabButtons() {
      host.querySelectorAll('[data-zeal-tab]').forEach((btn) => {
        btn.addEventListener('click', () => setActiveTab(btn.getAttribute('data-zeal-tab')));
      });
    }

    async function renderConsole() {
      if (activeTab === 'developer') {
        await renderDeveloperStudio();
        return;
      }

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

      wireTabButtons();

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
