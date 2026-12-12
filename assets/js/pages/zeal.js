/**
 * ZCOER Virtual Labs — Open Faculty Lecture Schedule & Lab Attendance Console
 * Completely open to all users — zero login or authentication barriers.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  document.addEventListener('DOMContentLoaded', async function () {
    ZCOER.shell.init('zeal');
    const esc = ZCOER.escapeHtml;
    const host = document.getElementById('zealAdminHost');

    const ov = ZCOER.auth && ZCOER.auth.getAdminOverview
      ? await ZCOER.auth.getAdminOverview()
      : { lectures: [], counts: {} };
    const lectures = ov.lectures || [];

    host.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:20px;">
        <section class="card" style="padding:24px;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:14px; flex-wrap:wrap; padding-bottom:16px; border-bottom:1px solid var(--border);">
            <div style="display:flex; align-items:center; gap:12px;">
              <div class="disc-icon" style="width:48px; height:48px;">${ZCOER.icon('users', 22)}</div>
              <div>
                <span class="badge badge-success"><span class="dot"></span> Open Access Faculty Console</span>
                <h1 style="font-size:22px; font-weight:800; margin-top:4px;">Lab Lecture Schedule &amp; Attendance</h1>
                <p style="font-size:13px; color:var(--muted); margin-top:2px;">View active practical sessions and inspect student presenty sheets directly.</p>
              </div>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <a href="labs.html" class="btn btn-secondary btn-sm">Browse 306 Labs</a>
              <a href="login.html" class="btn btn-primary btn-sm">Open Full Attendance Sheet</a>
            </div>
          </div>

          <div style="margin-top:18px;">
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
          </div>
        </section>
      </div>
    `;
  });
})(window);
