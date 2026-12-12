/**
 * ZCOER Virtual Labs — Open Access Offline Mirror Explorer & Cloned Repositories Hub
 * Exposes offline-mirror/ (17 IITB pages, 295 labs, 2,607 experiments) + repos/ (17 experiment & 7 platform packages)
 * Completely open to all users — zero login or authentication barriers.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  document.addEventListener('DOMContentLoaded', async function () {
    ZCOER.shell.init('zeal');
    const esc = ZCOER.escapeHtml;
    const host = document.getElementById('zealAdminHost');

    const params = new URLSearchParams(global.location.search);
    let activeTab = params.get('tab') || 'mirror';
    if (activeTab === 'developer') activeTab = 'platform';
    if (!['mirror', 'repos', 'platform', 'attendance'].includes(activeTab)) activeTab = 'mirror';

    let mirrorManifest = null;
    try {
      const mResp = await fetch('/offline-mirror/manifest.json');
      if (mResp.ok) mirrorManifest = await mResp.json();
    } catch (_) {}

    const IITB_MIRROR_FILES = [
      ['index.html', 'IITB Virtual Labs Home', 'Main portal entry HTML snapshot'],
      ['discipline.html', 'All-Disciplines Explorer', 'Searchable National DataTable page'],
      ['discipline-cse.html', 'Computer Science & Engineering', 'CS / IT / AI / Architecture view'],
      ['discipline-ece.html', 'Electronics & Communications', 'ECE / VLSI / Comm. / Signals view'],
      ['discipline-ee.html', 'Electrical Engineering', 'Machines, KCL/KVL, Power view'],
      ['discipline-me.html', 'Mechanical Engineering', 'BOSCH / CAD / Fluid / Mechanisms view'],
      ['discipline-chemeng.html', 'Chemical Engineering', 'Transport / Unit Ops / Kinetics view'],
      ['discipline-bio.html', 'Biotechnology & Biomedical', 'Bioprocess & Bio-Signals view'],
      ['discipline-civil.html', 'Civil Engineering', 'Structural, Soil, Hydraulics view'],
      ['discipline-phys.html', 'Physical Sciences', 'Optics, Semiconductor, Mechanics'],
      ['discipline-chemsci.html', 'Chemical Sciences', 'Spectroscopy & Physical Chemistry'],
      ['excel_to_json.json', 'IITB Raw Master Dataset (.json)', 'Live parsed upstream JSON rows']
    ];

    const catalog = ZCOER.vlabCatalog || [];
    const labDetails = ZCOER.vlabLabDetails || {};
    const expDetails = ZCOER.vlabExpDetails || {};
    const allLabs = catalog.flatMap((d) => (d.labs || []).map((l) => ({ ...l, discShort: d.short, discName: d.name })));
    const upstreamExps = ZCOER.upstreamExperiments || [];
    const platformRepos = ZCOER.upstreamPlatformRepos || [];

    let mirrorQuery = '';
    let mirrorDisc = 'all';
    let selectedLabId = allLabs[0] ? allLabs[0].id : '';
    let repoQuery = '';

    async function loadMirroredLabJson(labId) {
      const out = { labJson: null, expJson: null };
      try {
        const [r1, r2] = await Promise.allSettled([
          fetch(`/offline-mirror/labs/${encodeURIComponent(labId)}.json`),
          fetch(`/offline-mirror/experiments/${encodeURIComponent(labId)}.json`)
        ]);
        if (r1.status === 'fulfilled' && r1.value.ok) out.labJson = await r1.value.json();
        if (r2.status === 'fulfilled' && r2.value.ok) out.expJson = await r2.value.json();
      } catch (_) {}
      return out;
    }

    async function render() {
      const stats = ZCOER.vlabStats || { disciplineCount: 11, labCount: 306, experimentCount: 2788 };
      const mf = mirrorManifest || {
        iitbPagesCount: 17,
        downloadedLabs: Object.keys(labDetails).length,
        totalLabs: stats.labCount,
        downloadedExperiments: 2607,
        uniqueExperimentUrls: 2752,
        richExperimentSummaries: Object.keys(expDetails).length
      };

      host.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:20px;">
          <section class="card" style="padding:24px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:14px; flex-wrap:wrap; padding-bottom:16px; border-bottom:1px solid var(--border);">
              <div style="display:flex; align-items:center; gap:12px;">
                <div class="disc-icon" style="width:48px; height:48px;">${ZCOER.icon('code', 22)}</div>
                <div>
                  <div style="display:flex; gap:8px; flex-wrap:wrap;">
                    <span class="badge badge-success"><span class="dot"></span> Open to All</span>
                    <span class="badge badge-primary">PC Offline Mirror + Cloned Repos</span>
                  </div>
                  <h1 style="font-size:22px; font-weight:800; margin-top:4px;">Offline Mirror &amp; Repositories Hub</h1>
                  <p style="font-size:13px; color:var(--muted); margin-top:2px;">Direct open access to <code class="mono">offline-mirror/</code> (${mf.downloadedLabs}/${mf.totalLabs} labs, ${mf.downloadedExperiments} experiments) and <code class="mono">repos/</code> (${upstreamExps.length} experiment + ${platformRepos.length} platform repos).</p>
                </div>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <a href="labs.html" class="btn btn-secondary btn-sm">306 Labs Directory</a>
                <a href="login.html" class="btn btn-secondary btn-sm">Progress &amp; Presenty</a>
                <button id="hubExportBackupBtn" type="button" class="btn btn-primary btn-sm">${ZCOER.icon('download', 14)} Export PC Backup</button>
              </div>
            </div>

            <div class="grid-4" style="margin-top:16px; gap:12px;">
              <div class="kpi-box"><div class="kpi-label">IITB Portal Mirror</div><div class="kpi-val tnum">${mf.iitbPagesCount} pages</div></div>
              <div class="kpi-box"><div class="kpi-label">Lab Mirrors Saved</div><div class="kpi-val tnum">${mf.downloadedLabs} / ${mf.totalLabs}</div></div>
              <div class="kpi-box"><div class="kpi-label">Experiment URLs Cached</div><div class="kpi-val tnum">${mf.downloadedExperiments.toLocaleString()}</div></div>
              <div class="kpi-box"><div class="kpi-label">Cloned Repos Ready</div><div class="kpi-val tnum">${upstreamExps.length} Exp + ${platformRepos.length} Pkg</div></div>
            </div>

            <div class="filter-pills" role="tablist" aria-label="Archive Sections" style="margin-top:18px; padding-top:16px; border-top:1px solid var(--border);">
              <button type="button" class="filter-pill ${activeTab === 'mirror' ? 'active' : ''}" data-htab="mirror">Offline Mirror (${mf.downloadedLabs} Labs &amp; IITB HTML)</button>
              <button type="button" class="filter-pill ${activeTab === 'repos' ? 'active' : ''}" data-htab="repos">Cloned Experiment Repos (${upstreamExps.length})</button>
              <button type="button" class="filter-pill ${activeTab === 'platform' ? 'active' : ''}" data-htab="platform">Platform Repos (${platformRepos.length}) &amp; Sync Tools</button>
              <button type="button" class="filter-pill ${activeTab === 'attendance' ? 'active' : ''}" data-htab="attendance">Open Faculty &amp; Lecture Overview</button>
            </div>
          </section>

          <section id="hubTabBody"></section>
        </div>
      `;

      host.querySelectorAll('[data-htab]').forEach((b) => {
        b.addEventListener('click', () => {
          activeTab = b.getAttribute('data-htab');
          const u = new URL(global.location.href);
          u.searchParams.set('tab', activeTab);
          global.history.replaceState({}, '', u.toString());
          render();
        });
      });

      document.getElementById('hubExportBackupBtn').addEventListener('click', () => {
        if (ZCOER.offlinePc && ZCOER.offlinePc.exportBackup) ZCOER.offlinePc.exportBackup();
      });

      const body = document.getElementById('hubTabBody');
      if (activeTab === 'mirror') await renderMirrorTab(body);
      else if (activeTab === 'repos') renderReposTab(body);
      else if (activeTab === 'platform') await renderPlatformTab(body);
      else await renderAttendanceTab(body);
    }

    async function renderMirrorTab(container) {
      const q = mirrorQuery.trim().toLowerCase();
      const filteredLabs = allLabs.filter((l) => {
        if (mirrorDisc !== 'all' && l.disciplineId !== mirrorDisc) return false;
        if (!q) return true;
        return l.name.toLowerCase().includes(q) || l.pic.toLowerCase().includes(q) || (l.experiments || []).some((e) => e.name.toLowerCase().includes(q));
      });
      if (filteredLabs.length && !filteredLabs.some((l) => l.id === selectedLabId)) {
        selectedLabId = filteredLabs[0].id;
      }

      container.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:18px;">
          <section class="card" style="padding:20px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:12px;">
              <div>
                <h2 style="font-size:17px; font-weight:800;">IIT Bombay Portal Local Snapshots (<code class="mono">offline-mirror/iitb/</code>)</h2>
                <p style="font-size:12.5px; color:var(--muted);">Raw open-portal HTML &amp; dataset files saved locally onto your PC and bundled inside Firebase Hosting.</p>
              </div>
              <span class="badge badge-primary">${IITB_MIRROR_FILES.length} Local Snapshots</span>
            </div>
            <div class="grid-3" style="gap:10px;">
              ${IITB_MIRROR_FILES.map(([file, label, desc]) => `
                <a href="/offline-mirror/iitb/${esc(file)}" target="_blank" rel="noopener" class="card card-hover" style="padding:12px 14px; display:flex; align-items:center; justify-content:space-between; gap:10px;">
                  <div style="min-width:0;">
                    <div style="font-size:13.5px; font-weight:700; color:var(--ink);">${esc(label)}</div>
                    <div style="font-size:12px; color:var(--muted); margin-top:2px;">${esc(desc)}</div>
                    <div class="mono" style="font-size:12px; color:var(--primary); margin-top:3px;">${esc(file)}</div>
                  </div>
                  <span style="color:var(--muted); flex-shrink:0;">${ZCOER.icon('externalLink', 15)}</span>
                </a>
              `).join('')}
            </div>
          </section>

          <section class="card" style="padding:20px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin-bottom:14px;">
              <div>
                <h2 style="font-size:17px; font-weight:800;">Mirrored Lab &amp; Experiment JSON Explorer (<code class="mono">offline-mirror/labs/</code> &amp; <code class="mono">experiments/</code>)</h2>
                <p style="font-size:12.5px; color:var(--muted);">Search all ${allLabs.length} mirrored lab portals and inspect every downloaded introduction, objective, and experiment summary.</p>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                <select id="mirrorDiscSel" class="select" style="width:auto; min-width:190px;" aria-label="Filter mirrored labs by discipline">
                  <option value="all">All 11 Disciplines</option>
                  ${catalog.map((d) => `<option value="${esc(d.id)}" ${mirrorDisc === d.id ? 'selected' : ''}>${esc(d.name)} (${d.labCount})</option>`).join('')}
                </select>
                <input id="mirrorSearchInp" class="input" style="min-width:240px;" type="search" value="${esc(mirrorQuery)}" placeholder="Search mirrored labs or experiments..." aria-label="Search mirrored labs or experiments" />
              </div>
            </div>

            <div class="grid-2" style="gap:16px; align-items:start;">
              <div style="display:flex; flex-direction:column; gap:8px; max-height:560px; overflow-y:auto; padding-right:4px;">
                ${filteredLabs.slice(0, 60).map((l) => `
                  <button type="button" class="exp-row mirror-lab-pick" data-lid="${esc(l.id)}" style="width:100%; text-align:left; cursor:pointer; background:${l.id === selectedLabId ? 'var(--primary-soft)' : 'var(--bg-subtle)'}; border-color:${l.id === selectedLabId ? 'var(--primary)' : 'var(--border)'};">
                    <div style="min-width:0;">
                      <div style="font-size:13.5px; font-weight:700; color:var(--ink);">${esc(l.name)}</div>
                      <div style="font-size:12px; color:var(--muted); margin-top:2px;">${esc(l.discShort)} &middot; ${esc(l.pic)} &middot; ${(l.experiments || []).length} exps</div>
                    </div>
                    <span class="badge ${labDetails[l.id] ? 'badge-success' : ''}" style="flex-shrink:0;">${labDetails[l.id] ? 'Cached' : 'Index'}</span>
                  </button>
                `).join('') || '<div style="padding:20px; color:var(--muted);">No labs match search.</div>'}
                ${filteredLabs.length > 60 ? `<div style="font-size:12px; color:var(--muted); text-align:center; padding:8px;">Showing first 60 of ${filteredLabs.length} matching labs — refine search to filter.</div>` : ''}
              </div>

              <div id="mirrorInspectorPanel" class="card" style="padding:18px; background:var(--bg-subtle); min-height:360px;">Loading mirrored archive...</div>
            </div>
          </section>
        </div>
      `;

      document.getElementById('mirrorDiscSel').addEventListener('change', (e) => { mirrorDisc = e.target.value; renderMirrorTab(container); });
      document.getElementById('mirrorSearchInp').addEventListener('input', (e) => { mirrorQuery = e.target.value; renderMirrorTab(container); });
      container.querySelectorAll('.mirror-lab-pick').forEach((btn) => {
        btn.addEventListener('click', async () => {
          selectedLabId = btn.getAttribute('data-lid');
          await renderMirrorTab(container);
        });
      });

      const insp = document.getElementById('mirrorInspectorPanel');
      const labObj = allLabs.find((l) => l.id === selectedLabId);
      if (!labObj) { insp.innerHTML = '<div style="color:var(--muted);">Select any lab on the left to inspect its offline JSON mirror.</div>'; return; }

      const { labJson, expJson } = await loadMirroredLabJson(labObj.id);
      const fallbackInfo = labDetails[labObj.id] || {};
      const intro = (labJson && labJson.introduction) || fallbackInfo.intro || 'Metadata summary indexed from IITB portal.';
      const objective = (labJson && labJson.objective) || fallbackInfo.objective || '';
      const expItems = (expJson && expJson.experiments) || (labObj.experiments || []).map((ex) => {
        const norm = String(ex.url || '').trim().replace(/\/+$/, '').toLowerCase();
        const cached = expDetails[norm];
        return { id: ex.id, name: ex.name, url: ex.url, summary: cached ? cached.summary : '', simId: ex.simId };
      });

      insp.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; flex-wrap:wrap; border-bottom:1px solid var(--border); padding-bottom:12px;">
            <div>
              <span class="badge badge-primary">${esc(labObj.discName)} &middot; ${esc(labObj.pic)}</span>
              <h3 style="font-size:17px; font-weight:800; margin-top:6px;">${esc(labObj.name)}</h3>
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <a href="lab.html?exp=${encodeURIComponent(labObj.defaultSim)}&refLab=${encodeURIComponent(labObj.name)}&refLabId=${encodeURIComponent(labObj.id)}&refPic=${encodeURIComponent(labObj.pic)}&refDisc=${encodeURIComponent(labObj.discName)}&refUrl=${encodeURIComponent(labObj.labUrl)}" class="btn btn-primary btn-sm">Launch Workbench</a>
              <a href="/offline-mirror/labs/${encodeURIComponent(labObj.id)}.json" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">Lab JSON</a>
              <a href="/offline-mirror/experiments/${encodeURIComponent(labObj.id)}.json" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">Exps JSON</a>
            </div>
          </div>

          <div style="font-size:13px; color:var(--ink-2); line-height:1.55;">
            <strong style="color:var(--ink);">Mirrored Introduction:</strong> ${esc(intro)}
          </div>
          ${objective ? `<div style="font-size:13px; color:var(--ink-2); line-height:1.55;"><strong style="color:var(--ink);">Objective:</strong> ${esc(objective)}</div>` : ''}

          <div>
            <div style="font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; color:var(--muted); margin-bottom:8px;">Downloaded Experiments (${expItems.length})</div>
            <div style="display:flex; flex-direction:column; gap:8px; max-height:300px; overflow-y:auto;">
              ${expItems.map((ex, i) => {
                const expSimUrl = ex.simulationUrl || (expDetails[(ex.url || '').trim().replace(/\/+$/, '').toLowerCase()] || {}).simUrl || '';
                const matchedSim = ex.simId || labObj.defaultSim;
                const wbHref = `lab.html?exp=${encodeURIComponent(matchedSim)}&refTitle=${encodeURIComponent(ex.name)}&refLab=${encodeURIComponent(labObj.name)}&refLabId=${encodeURIComponent(labObj.id)}&refPic=${encodeURIComponent(labObj.pic)}&refDisc=${encodeURIComponent(labObj.discName)}&refUrl=${encodeURIComponent(ex.url)}`;
                return `
                <div class="card" style="padding:10px 12px; background:var(--surface);">
                  <div style="display:flex; justify-content:space-between; gap:8px; align-items:center; flex-wrap:wrap;">
                    <strong style="font-size:13px;">${i + 1}. ${esc(ex.name)}</strong>
                    <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
                      ${expSimUrl ? '<span class="badge badge-success">Sim Ready</span>' : ''}
                      ${ex.theory ? '<span class="badge badge-primary">Theory</span>' : ''}
                      <a href="${esc(wbHref)}" class="btn btn-primary btn-sm">Launch Lab</a>
                      ${expSimUrl ? `<a href="${esc(expSimUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">Direct Sim ${ZCOER.icon('externalLink', 12)}</a>` : ''}
                      <a href="${esc(ex.url)}" target="_blank" rel="noopener" class="btn btn-ghost btn-sm">Source ${ZCOER.icon('externalLink', 12)}</a>
                    </div>
                  </div>
                  ${ex.summary ? `<div style="font-size:12px; color:var(--muted); margin-top:4px; line-height:1.45;">${esc(ex.summary.slice(0, 220))}${ex.summary.length > 220 ? '...' : ''}</div>` : ''}
                </div>
              `;
              }).join('')}
            </div>
          </div>
        </div>
      `;
    }

    function renderReposTab(container) {
      const q = repoQuery.trim().toLowerCase();
      const list = upstreamExps.filter((u) => !q || u.title.toLowerCase().includes(q) || u.repo.toLowerCase().includes(q) || u.institute.toLowerCase().includes(q) || u.deptId.toLowerCase().includes(q));
      container.innerHTML = `
        <section class="card" style="padding:20px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin-bottom:16px;">
            <div>
              <h2 style="font-size:18px; font-weight:800;">All ${upstreamExps.length} Cloned MoE Experiment Repositories (<code class="mono">repos/experiments/</code>)</h2>
              <p style="font-size:13px; color:var(--muted);">Full local HTML/JS Phase-3 repositories cloned straight from <code class="mono">github.com/virtual-labs</code> and runnable offline.</p>
            </div>
            <input id="repoSearchInp" class="input" style="max-width:280px;" type="search" value="${esc(repoQuery)}" placeholder="Search repo, topic, or IIT..." aria-label="Search cloned experiment repositories" />
          </div>
          <div class="grid-3" style="gap:14px;">
            ${list.map((u) => `
              <article class="card card-hover" style="padding:16px; display:flex; flex-direction:column; justify-content:space-between; gap:12px;">
                <div>
                  <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
                    <span class="badge badge-primary">${esc(u.institute)}</span>
                    <span class="badge mono">${esc(u.deptId.toUpperCase())}</span>
                  </div>
                  <h3 style="font-size:15px; font-weight:700; margin:10px 0 4px;">${esc(u.title)}</h3>
                  <div class="mono" style="font-size:12px; color:var(--primary); margin-bottom:6px;">${esc(u.repo)}</div>
                  <p class="line-clamp-2" style="font-size:12.5px; color:var(--muted); line-height:1.5;">${esc(u.aim)}</p>
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap; padding-top:10px; border-top:1px solid var(--border);">
                  <a href="lab.html?repo=${encodeURIComponent(u.repo)}" class="btn btn-primary btn-sm">Open Workbench</a>
                  <a href="/${esc(u.localSimPath)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">Direct Sim ${ZCOER.icon('externalLink', 12)}</a>
                  <a href="${esc(u.repoUrl)}" target="_blank" rel="noopener" class="btn btn-ghost btn-sm">GitHub</a>
                </div>
              </article>
            `).join('')}
          </div>
        </section>
      `;
      document.getElementById('repoSearchInp').addEventListener('input', (e) => { repoQuery = e.target.value; renderReposTab(container); });
    }

    async function renderPlatformTab(container) {
      let devStatusHtml = '<span class="badge badge-primary">Static / Offline CDN Mode — Run Start-ZCOER-Virtual-Labs.bat for local Express &amp; SQLite API.</span>';
      if (ZCOER.isStaticHosting && !ZCOER.isStaticHosting()) {
        try {
          const r = await fetch('/api/developer/overview');
          if (r.ok) {
            const data = await r.json();
            if (Array.isArray(data.phases)) {
              devStatusHtml = data.phases.map((p) => `<span class="badge badge-success">P${p.phase}: ${esc(p.name)} (${esc(p.status)})</span>`).join('');
            }
          }
        } catch (_) {}
      }

      container.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:18px;">
          <section class="card" style="padding:20px;">
            <h2 style="font-size:18px; font-weight:800; margin-bottom:6px;">MoE Platform Packages (<code class="mono">repos/platform/</code> &amp; <code class="mono">templates/</code>)</h2>
            <p style="font-size:13px; color:var(--muted); margin-bottom:14px;">Official Virtual Labs scaffolding, style kits, GitHub Actions CI workflows, Ajv schema validator &amp; telemetry services integrated locally.</p>
            <div class="grid-3" style="gap:12px;">
              ${platformRepos.map((p) => `
                <article class="card" style="padding:16px; background:var(--bg-subtle); display:flex; flex-direction:column; justify-content:space-between; gap:10px;">
                  <div>
                    <div style="display:flex; justify-content:space-between; gap:8px;">
                      <span class="badge badge-primary">${esc(p.lang)}</span>
                      <span class="badge">${esc(p.license)}</span>
                    </div>
                    <h3 class="mono" style="font-size:14.5px; font-weight:700; margin:10px 0 4px;">${esc(p.name)}</h3>
                    <div style="font-size:12.5px; font-weight:600; color:var(--ink-2); margin-bottom:4px;">${esc(p.role)}</div>
                    <p style="font-size:12.5px; color:var(--muted); line-height:1.5;">${esc(p.desc)}</p>
                  </div>
                  <div style="display:flex; justify-content:space-between; align-items:center; padding-top:8px; border-top:1px solid var(--border); gap:8px;">
                    <span class="mono" style="font-size:12px; color:var(--muted);">${esc(p.localPath)}</span>
                    <a href="${esc(p.repoUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">GitHub ${ZCOER.icon('externalLink', 12)}</a>
                  </div>
                </article>
              `).join('')}
            </div>
          </section>

          <section class="card" style="padding:20px;">
            <h2 style="font-size:17px; font-weight:800; margin-bottom:10px;">Phase 1–5 Stack &amp; One-Click PC Batch Runners</h2>
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px;">${devStatusHtml}</div>
            <div class="grid-3" style="gap:12px;">
              <div class="kpi-box"><div class="kpi-label">PC Offline Launcher</div><div class="mono" style="font-size:13px; font-weight:700; margin-top:4px;">Start-ZCOER-Virtual-Labs.bat</div></div>
              <div class="kpi-box"><div class="kpi-label">HTTP Catalog + Mirror Sync</div><div class="mono" style="font-size:13px; font-weight:700; margin-top:4px;">Sync-IITB-And-Launch.bat</div></div>
              <div class="kpi-box"><div class="kpi-label">Chrome CDP Crawler + Mirror</div><div class="mono" style="font-size:13px; font-weight:700; margin-top:4px;">Scrape-Browser-All-Pages.bat</div></div>
            </div>
          </section>
        </div>
      `;
    }

    async function renderAttendanceTab(container) {
      const ov = ZCOER.auth && ZCOER.auth.getAdminOverview ? await ZCOER.auth.getAdminOverview() : { lectures: [], counts: {} };
      const lectures = ov.lectures || [];
      container.innerHTML = `
        <section class="card" style="padding:22px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:14px;">
            <div>
              <h2 style="font-size:18px; font-weight:800;">Open Lab Lectures &amp; Presenty Snapshot</h2>
              <p style="font-size:13px; color:var(--muted);">No admin login required — view active lab sessions or jump straight into attendance sheets.</p>
            </div>
            <a href="login.html" class="btn btn-primary btn-sm">Open Full Attendance Sheet</a>
          </div>
          ${lectures.length ? `
            <div class="grid-2" style="gap:12px;">
              ${lectures.map((l) => `
                <article class="card" style="padding:14px; background:var(--bg-subtle);">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <strong>${esc(l.title)}</strong>
                    <span class="badge badge-primary">${l.presentCount || 0} Present</span>
                  </div>
                  <div style="font-size:12.5px; color:var(--muted); margin-top:4px;">${esc(l.lectureDate)} &middot; ${esc(l.teacherName || 'Faculty')} (${esc(l.division)})</div>
                </article>
              `).join('')}
            </div>
          ` : '<div style="font-size:13px; color:var(--muted);">No lab sessions recorded yet. Open Progress &amp; Presenty to start a session.</div>'}
        </section>
      `;
    }

    render();
  });
})(window);
