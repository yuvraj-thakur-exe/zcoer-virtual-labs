/**
 * ZCOER Virtual Labs — Portal Home Controller (index.html)
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  document.addEventListener('DOMContentLoaded', function () {
    ZCOER.shell.init('home');
    const esc = ZCOER.escapeHtml;

    const stats = ZCOER.vlabStats || { disciplineCount: 11, labCount: 306, experimentCount: 2770 };
    const simCount = Object.keys(ZCOER.experiments || {}).length;
    const repoCount = (ZCOER.upstreamExperiments || []).length;

    const elDiscs = document.getElementById('kpiDiscs');
    const elLabs = document.getElementById('kpiLabs');
    const elSims = document.getElementById('kpiSims');
    const elCompleted = document.getElementById('kpiCompleted');

    if (elDiscs) elDiscs.textContent = String(stats.disciplineCount);
    if (elLabs) elLabs.textContent = `${stats.labCount} / ${stats.experimentCount.toLocaleString()}`;
    if (elSims) elSims.textContent = `${simCount} + ${repoCount} Repos`;
    if (elCompleted) elCompleted.textContent = `${ZCOER.storage.getCompletedCount()} / ${simCount} (${ZCOER.storage.getTotalObservationCount ? ZCOER.storage.getTotalObservationCount() : 0} obs)`;

    const heroZprnNote = document.getElementById('heroZprnNote');
    const heroZprnCta = document.getElementById('heroZprnCta');
    const authUser = ZCOER.auth && ZCOER.auth.getUser ? ZCOER.auth.getUser() : null;
    if (authUser && heroZprnNote && heroZprnCta) {
      heroZprnNote.innerHTML = `Active Student/Faculty: <strong class="mono">${esc(authUser.zprn)}</strong> (${esc(authUser.fullName)})`;
      heroZprnCta.textContent = 'Account';
    }

    const iconMap = {
      featIcon1: ['laptop', 20],
      featIcon2: ['activity', 20],
      featIcon3: ['award', 20],
      featIcon4: ['fileText', 20],
      contactPinIcon: ['mapPin', 18],
      contactMailIcon: ['mail', 18]
    };
    Object.entries(iconMap).forEach(([id, [name, sz]]) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = ZCOER.icon(name, sz);
    });

    // Hero Slider
    const slides = Array.from(document.querySelectorAll('.slider-slide'));
    const dots = Array.from(document.querySelectorAll('.slider-dot'));
    const prevBtn = document.getElementById('sliderPrev');
    const nextBtn = document.getElementById('sliderNext');
    let slideIdx = 0;

    if (prevBtn) prevBtn.innerHTML = ZCOER.icon('chevronLeft', 18);
    if (nextBtn) nextBtn.innerHTML = ZCOER.icon('chevronRight', 18);

    function showSlide(idx) {
      slideIdx = (idx + slides.length) % slides.length;
      slides.forEach((s, i) => s.classList.toggle('active', i === slideIdx));
      dots.forEach((d, i) => d.classList.toggle('active', i === slideIdx));
    }

    if (prevBtn) prevBtn.addEventListener('click', () => showSlide(slideIdx - 1));
    if (nextBtn) nextBtn.addEventListener('click', () => showSlide(slideIdx + 1));
    dots.forEach((d) => d.addEventListener('click', () => showSlide(Number(d.getAttribute('data-goto')))));

    // Recently Opened & Bookmarked Quick Workspace Strip
    const recentSec = document.getElementById('recentBookmarksSection');
    const recentGrid = document.getElementById('recentBookmarksGrid');
    if (recentSec && recentGrid && ZCOER.storage) {
      const combined = [];
      const seen = new Set();
      ZCOER.storage.getBookmarks().forEach((b) => { if (!seen.has(b.id)) { seen.add(b.id); combined.push({ ...b, kind: 'Bookmarked' }); } });
      ZCOER.storage.getRecent().forEach((r) => { if (!seen.has(r.id)) { seen.add(r.id); combined.push({ ...r, kind: 'Recent' }); } });
      if (combined.length) {
        recentSec.style.display = 'block';
        recentGrid.innerHTML = combined.slice(0, 4).map((item) => `
          <article class="card card-hover" style="padding:14px; display:flex; flex-direction:column; justify-content:space-between; gap:10px;">
            <div>
              <span class="badge ${item.kind === 'Bookmarked' ? 'badge-primary' : 'badge-accent'}">${ZCOER.icon(item.kind === 'Bookmarked' ? 'bookmarkFilled' : 'clock', 12)} ${esc(item.kind)}</span>
              <h3 style="font-size:14.5px; font-weight:700; margin-top:8px;">${esc(item.title)}</h3>
              <div style="font-size:12px; color:var(--muted); margin-top:2px;">${esc(item.subtitle || '')}</div>
            </div>
            <a href="${esc(item.href || 'lab.html')}" class="btn btn-primary btn-sm">Resume ${ZCOER.icon('arrowRight', 13)}</a>
          </article>
        `).join('');
      }
    }

    // All 11 Broad Disciplines Grid
    const broadGrid = document.getElementById('broadDisciplinesGrid');
    if (broadGrid && ZCOER.vlabCatalog) {
      broadGrid.innerHTML = ZCOER.vlabCatalog.map((d) => `
        <article class="card card-hover disc-accent-card" data-disc="${esc(d.id)}" style="padding:20px; display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:10px;">
            <div style="display:flex; align-items:center; gap:12px; min-width:0;">
              <a href="labs.html?disc=${encodeURIComponent(d.id)}" class="disc-icon" style="width:48px; height:48px; border-radius:12px; flex-shrink:0;" aria-label="${esc(d.name)}">
                ${ZCOER.icon(d.icon, 22)}
              </a>
              <div style="min-width:0;">
                <h3 style="font-size:16px; font-weight:800; line-height:1.25;">${esc(d.name)}</h3>
                <div style="font-size:12px; color:var(--muted); margin-top:2px;">${esc(d.short)} Track</div>
              </div>
            </div>
            <div style="display:flex; flex-direction:column; align-items:flex-end; gap:4px; flex-shrink:0;">
              <span class="badge badge-primary tnum">${d.labCount} Labs</span>
              <span class="badge badge-accent tnum">${d.expCount} Exps</span>
            </div>
          </div>
          <p style="font-size:13px; color:var(--muted); line-height:1.5;">${esc(d.desc)}</p>
          <div style="display:flex; gap:8px; margin-top:auto; padding-top:10px; border-top:1px solid var(--border); flex-wrap:wrap;">
            <a href="labs.html?disc=${encodeURIComponent(d.id)}" class="btn btn-primary btn-sm">Browse ${d.labCount} Labs ${ZCOER.icon('arrowRight', 13)}</a>
            <a href="lab.html?exp=${encodeURIComponent(d.defaultSim)}" class="btn btn-secondary btn-sm">Launch Sim</a>
          </div>
        </article>
      `).join('');
    }

    // ZCOER Branches Quick Grid
    const discGrid = document.getElementById('disciplinesGrid');
    if (discGrid) {
      discGrid.innerHTML = ZCOER.departments.map((d) => `
        <article class="card card-hover disc-tile" style="padding:18px 16px;">
          <a href="labs.html?dept=${encodeURIComponent(d.id)}" class="disc-icon" style="width:46px; height:46px; border-radius:12px;" aria-label="${esc(d.name)}">${ZCOER.icon(d.icon, 20)}</a>
          <a href="labs.html?dept=${encodeURIComponent(d.id)}"><h3 style="font-size:15px; font-weight:700;">${esc(d.name)}</h3></a>
          <p style="font-size:12px; color:var(--muted); line-height:1.45;">${esc(d.desc)}</p>
          <div style="display:flex; gap:6px; margin-top:auto; padding-top:6px; flex-wrap:wrap; justify-content:center;">
            <a href="labs.html?dept=${encodeURIComponent(d.id)}" class="btn btn-secondary btn-sm">Labs</a>
            <a href="lab.html?exp=${encodeURIComponent(d.featuredExpId)}" class="btn btn-primary btn-sm">Launch ${ZCOER.icon('arrowRight', 12)}</a>
          </div>
        </article>
      `).join('');
    }

    // 12 Native Logical Simulators Preview
    const featuredGrid = document.getElementById('featuredLabsGrid');
    if (featuredGrid) {
      featuredGrid.innerHTML = Object.values(ZCOER.experiments).map((e) => {
        const done = ZCOER.storage.isCompleted(e.id);
        return `
          <article class="card card-hover" style="padding:20px; display:flex; flex-direction:column; justify-content:space-between; gap:14px;">
            <div>
              <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
                <span class="badge badge-primary">${esc(e.department)}</span>
                ${done ? '<span class="badge badge-success"><span class="dot"></span> Completed</span>' : `<span class="badge">${esc(e.duration)}</span>`}
              </div>
              <h3 style="font-size:15.5px; font-weight:700; margin:10px 0 6px;">${esc(e.title)}</h3>
              <p style="font-size:13px; color:var(--muted); line-height:1.55;">${esc(e.aim)}</p>
            </div>
            <div style="display:flex; align-items:center; justify-content:space-between; padding-top:12px; border-top:1px solid var(--border);">
              <span style="font-size:12px; color:var(--muted);">${esc(e.difficulty)}</span>
              <a href="lab.html?exp=${encodeURIComponent(e.id)}" class="btn btn-primary btn-sm">Open Bench ${ZCOER.icon('arrowRight', 13)}</a>
            </div>
          </article>
        `;
      }).join('');
    }

    // Expandable About Us Cards
    document.querySelectorAll('.read-more-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.getAttribute('data-target'));
        if (!target) return;
        const expanded = btn.getAttribute('aria-expanded') === 'true';
        target.classList.toggle('open', !expanded);
        btn.setAttribute('aria-expanded', String(!expanded));
        btn.textContent = expanded ? 'Read more' : 'Read less';
      });
    });

    // Nodal Form
    const form = document.getElementById('nodalContactForm');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
          type: 'nodal-inquiry',
          name: document.getElementById('ncName').value,
          department: document.getElementById('ncDept').value,
          email: document.getElementById('ncEmail').value,
          message: document.getElementById('ncMsg').value
        };
        ZCOER.storage.addFeedback(payload);
        if (ZCOER.cloud) await ZCOER.cloud.submitNodalRequest(payload);
        const st = document.getElementById('ncStatus');
        st.textContent = 'Request saved cleanly on your PC.';
        st.style.display = 'block';
        form.reset();
      });
    }
  });
})(window);
