/**
 * ZCOER Virtual Labs — Programmatic Technical SEO, GEO, SGO & AEO Static Generator
 * Pre-renders crawlable HTML landing pages from verified curriculum & experiment data:
 *   - /virtual-labs/ (Central Portal Hub)
 *   - /virtual-labs/<branch-slug>/ (11 Verified ZCOER Engineering Department Pages)
 *   - /experiments/<exp-slug>/ (31 Verified Native Interactive & Institute Experiments)
 *   - /sitemap.xml (Only canonical indexable URLs)
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const rootDir = path.resolve(__dirname, '..');
const SITE_ORIGIN = 'https://zcoer-virtual-lab.web.app';
const TODAY = new Date().toISOString().slice(0, 10);

const BRANCH_SEO = {
  comp: {
    slug: 'computer-engineering',
    focus: 'Algorithms, data structures, operating systems, cybersecurity, computer architecture, and compiler design aligned with SPPU Computer Engineering practicals.'
  },
  it: {
    slug: 'information-technology',
    focus: 'Trees, graph pathfinding, relational databases, networks, and software engineering laboratories for ZCOER IT undergraduate courses.'
  },
  aids: {
    slug: 'ai-and-data-science',
    focus: 'Linear regression, gradient optimization, Bayesian graphical inference, linear algebra, and applied statistics laboratories.'
  },
  aiml: {
    slug: 'ai-and-machine-learning',
    focus: 'Supervised learning, neural optimization, morphological NLP analysis, and computational mathematics benches.'
  },
  entc: {
    slug: 'electronics-and-telecommunication',
    focus: 'Digital logic gates, adders, multiplexers, Z-transform signal processing, modulation, and semiconductor device testing.'
  },
  ece: {
    slug: 'electronics-and-computer-engineering',
    focus: 'Analog PN/Zener diodes, Op-Amp amplifiers, 8-bit MSI digital comparators, embedded architecture, and circuits labs.'
  },
  elec: {
    slug: 'electrical-engineering',
    focus: 'Kirchhoff KCL/KVL nodal circuits, Thevenin/Wheatstone bridges, Ohm law, RC/RLC transients, DC motor dynamometer load tests, and transformer protection.'
  },
  mech: {
    slug: 'mechanical-engineering',
    focus: 'Strength of materials, cantilever and simply supported beam SFD/BMD deflection, tensile stress-strain testing, compound pendulum, and Bernoulli fluid mechanics.'
  },
  robo: {
    slug: 'robotics-and-automation',
    focus: '2-DOF planar inverse kinematics, Jacobian trajectory analysis, four-bar Grashof linkages, and parallel delta 3D printing kinematics.'
  },
  civil: {
    slug: 'civil-engineering',
    focus: 'Structural mechanics, direct stiffness matrix analysis, Hardy Cross moment distribution, beam bending, and Venturi pipe hydraulics.'
  },
  // [Deferred Chemistry Lab — kept in repo backend only]
  // chem: {
  //   slug: 'chemical-engineering',
  //   focus: 'First-order chemical reaction kinetics, pH Henderson-Hasselbalch buffer titration, thermal conduction/heat transfer, and carbonate water analysis.'
  // },
  fe: {
    slug: 'engineering-sciences',
    focus: 'First-Year Engineering (FE) foundation experiments covering double-slit wave optics, compound pendulum gravity, basic electrical circuits, and applied mechanics.'
  }
};

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripTags(html) {
  return String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function slugify(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

function loadPlatformData() {
  const sandbox = { window: {}, console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const file of ['curriculum.js', 'experiments.js']) {
    const src = fs.readFileSync(path.join(rootDir, 'assets', 'js', 'data', file), 'utf8');
    vm.runInContext(src, sandbox, { filename: file });
  }
  const idx = JSON.parse(fs.readFileSync(path.join(rootDir, 'assets', 'data', 'labs-index.json'), 'utf8'));
  return {
    experiments: sandbox.ZCOER_VL.experiments || {},
    upstreamExperiments: sandbox.ZCOER_VL.upstreamExperiments || [],
    index: idx
  };
}

function layoutShell({ title, description, canonical, jsonLd, activeNav, bodyHtml }) {
  let cleanDesc = String(description || '').replace(/\s+/g, ' ').trim();
  if (cleanDesc.length > 155) {
    cleanDesc = cleanDesc.slice(0, 154).replace(/\s+\S*$/, '').replace(/[,;:\-]+$/, '') + '.';
  }
  const schemaScript = jsonLd
    ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`
    : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#0B1F3A" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(cleanDesc)}" />
  <meta name="geo.region" content="IN-MH" />
  <meta name="geo.placename" content="Narhe, Pune, Maharashtra" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
  <link rel="sitemap" type="application/xml" title="Sitemap" href="/sitemap.xml" />
  <link rel="canonical" href="${esc(canonical)}" />
  <link rel="alternate" hreflang="en-in" href="${esc(canonical)}" />
  <link rel="alternate" hreflang="x-default" href="${esc(canonical)}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Zeal Virtual Labs (ZCOER)" />
  <meta property="og:locale" content="en_IN" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(canonical)}" />
  <meta property="og:image" content="${SITE_ORIGIN}/assets/images/icon-512.png" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${SITE_ORIGIN}/assets/images/icon-512.png" />
  ${schemaScript}
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" media="print" onload="this.media='all'" />
  <link rel="icon" type="image/png" href="/assets/images/zes-logo.png" />
  <link rel="apple-touch-icon" href="/assets/images/icon-192.png" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="stylesheet" href="/assets/css/app.css" />
  <script src="/assets/js/core/theme.js"></script>
</head>
<body>
  <header id="site-header" class="site-header">
    <div class="container header-inner">
      <a href="/" class="brand-link" aria-label="Zeal Virtual Labs Home">
        <span class="brand-crest-wrap">
          <img src="/assets/images/zes-logo.png" alt="Zeal Education Society Pune Crest" class="brand-crest-img" />
          <img src="/assets/images/vlabs-logo.png" alt="MoE Virtual Labs Logo" class="brand-crest-img" />
        </span>
        <span class="brand-text">
          <span class="brand-title">ZCOER <span class="brand-title-extra">Virtual </span>Labs</span>
          <span class="brand-subtitle">Zeal College of Engineering &amp; Research, Pune</span>
        </span>
      </a>
      <nav class="nav-links" aria-label="Primary Navigation">
        <a class="nav-link ${activeNav === 'home' ? 'active' : ''}" href="/">Home</a>
        <a class="nav-link ${activeNav === 'virtual-labs' ? 'active' : ''}" href="/virtual-labs/">Virtual Labs</a>
        <a class="nav-link" href="/labs.html">All Labs Directory</a>
        <a class="nav-link" href="/compiler.html">Compiler IDE</a>
      </nav>
      <div class="header-actions">
        <a href="/labs.html" class="btn btn-primary btn-sm">Launch Workbench</a>
      </div>
    </div>
  </header>

  <main class="section">
    <div class="container" style="max-width:1080px;">
      ${bodyHtml}
    </div>
  </main>

  <footer id="site-footer" class="site-footer">
    <div class="container">
      <div class="footer-grid">
        <div>
          <strong style="font-size:15px;">Zeal Virtual Labs — ZCOER Pune</strong>
          <p style="font-size:13px; color:var(--muted); margin-top:6px;">
            Zeal College of Engineering &amp; Research, Survey No. 39, Narhe, Pune 411041, Maharashtra, India.
          </p>
        </div>
        <div>
          <h4 class="footer-head">Engineering Departments</h4>
          <ul class="footer-links">
            <li><a href="/virtual-labs/computer-engineering/">Computer Engineering</a></li>
            <li><a href="/virtual-labs/civil-engineering/">Civil Engineering</a></li>
            <li><a href="/virtual-labs/mechanical-engineering/">Mechanical Engineering</a></li>
            <li><a href="/virtual-labs/electrical-engineering/">Electrical Engineering</a></li>
          </ul>
        </div>
        <div>
          <h4 class="footer-head">Specialized Tracks</h4>
          <ul class="footer-links">
            <li><a href="/virtual-labs/electronics-and-telecommunication/">E&amp;TC Engineering</a></li>
            <li><a href="/virtual-labs/robotics-and-automation/">Robotics &amp; Automation</a></li>
            <li><a href="/virtual-labs/ai-and-data-science/">AI &amp; Data Science</a></li>
            <li><a href="/virtual-labs/engineering-sciences/">Engineering Sciences (FE)</a></li>
          </ul>
        </div>
        <div>
          <h4 class="footer-head">Platform</h4>
          <ul class="footer-links">
            <li><a href="/virtual-labs/">Virtual Labs Overview</a></li>
            <li><a href="/labs.html">Full Searchable Directory</a></li>
            <li><a href="/compiler.html">Online Web Compiler IDE</a></li>
            <li><a href="https://zcoer.in/" target="_blank" rel="noopener">Official ZCOER Website</a></li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <span>&copy; 2026 Zeal College of Engineering &amp; Research (ZCOER), Pune</span>
        <span>Updated ${TODAY} &middot; Open Access Virtual Laboratories</span>
      </div>
    </div>
  </footer>
  <script src="/assets/js/core/icons.js"></script>
  <script src="/assets/js/data/platform-stats.js"></script>
  <script src="/assets/js/core/storage.js"></script>
  <script src="/assets/js/data/catalog-loader.js"></script>
  <script src="/assets/js/core/shell.js"></script>
  <script>
    document.addEventListener('DOMContentLoaded', function () {
      if (window.ZCOER_VL && window.ZCOER_VL.shell) {
        window.ZCOER_VL.shell.init('${activeNav === 'virtual-labs' ? 'departments' : (activeNav || 'home')}');
      }
    });
  </script>
</body>
</html>`;
}

function buildSeoPages() {
  const { experiments, upstreamExperiments, index } = loadPlatformData();
  const branches = index.branches || [];
  const groupIds = index.groupIds || [];
  const groups = index.groups || {};
  const cats = index.categories || [];
  const canonicalUrls = new Set([
    `${SITE_ORIGIN}/`,
    `${SITE_ORIGIN}/labs.html`,
    `${SITE_ORIGIN}/compiler.html`,
    `${SITE_ORIGIN}/virtual-labs/`
  ]);

  const vlabRoot = path.join(rootDir, 'virtual-labs');
  const expRoot = path.join(rootDir, 'experiments');
  fs.rmSync(vlabRoot, { recursive: true, force: true });
  fs.rmSync(expRoot, { recursive: true, force: true });
  fs.mkdirSync(vlabRoot, { recursive: true });
  fs.mkdirSync(expRoot, { recursive: true });

  // Build unified list of 33 verified real experiment pages (16 interactive + 17 institute)
  const expRecords = [];
  Object.values(experiments).forEach((e) => {
    const branchId = e.deptId && BRANCH_SEO[e.deptId] ? e.deptId : 'comp';
    expRecords.push({
      slug: e.id,
      id: e.id,
      kind: 'interactive',
      title: e.title,
      branchId,
      department: e.department,
      labName: e.labName || e.department,
      duration: e.duration || '30 mins',
      difficulty: e.difficulty || 'Undergraduate Practical',
      aim: e.aim || '',
      theoryHtml: e.theory || '',
      procedure: Array.isArray(e.procedure) ? e.procedure : [],
      references: Array.isArray(e.references) ? e.references : [],
      apparatus: [
        `Browser-based interactive simulation module (${e.labName || e.department})`,
        'Calibrated parameter controls & real-time graphical readout plot',
        'Local observation table logger and printable HTML/PDF lab report'
      ],
      launchUrl: `/lab.html?exp=${encodeURIComponent(e.id)}&unit=simulation`
    });
  });

  upstreamExperiments.forEach((u) => {
    const branchId = u.deptId && BRANCH_SEO[u.deptId] ? u.deptId : 'comp';
    const bObj = branches.find((b) => b.id === branchId);
    const slug = u.repo.replace(/^exp-/, '');
    expRecords.push({
      slug,
      id: u.repo,
      kind: 'institute',
      title: u.title,
      branchId,
      department: bObj ? bObj.name : branchId.toUpperCase(),
      labName: `${u.institute} Consortium Simulator`,
      duration: '35 mins',
      difficulty: 'Undergraduate Practical',
      aim: u.aim || `Perform interactive virtual experimentation for ${u.title}.`,
      theoryHtml: `<p>${esc(u.aim || '')}</p><p>Curated by <strong>${esc(u.institute)}</strong> under the Ministry of Education Virtual Labs Phase-3 initiative and integrated into Zeal Virtual Labs (ZCOER Pune) for browser-based practical execution.</p>`,
      procedure: [
        `Review the problem statement and theoretical parameters for ${u.title}.`,
        `Open the embedded ${u.institute} interactive simulation stage and run systematic trials.`,
        'Log experimental parameters and measured outputs in the ZCOER Observation Table.',
        'Generate and download your practical Lab Report for faculty verification.'
      ],
      references: [
        `Official Source Repository — ${u.repoUrl}`,
        `${u.institute} Virtual Labs Consortium Module (${u.repo}).`
      ],
      apparatus: [
        `Integrated ${u.institute} HTML5 Simulation Module (${u.repo})`,
        'ZCOER Studio Workbench Observation Recorder & PDF Report Generator'
      ],
      launchUrl: `/lab.html?repo=${encodeURIComponent(u.repo)}&unit=simulation`
    });
  });

  // 1. Central /virtual-labs/ hub page
  const deptCardsHtml = branches.map((b) => {
    const info = BRANCH_SEO[b.id] || { slug: slugify(b.name), focus: b.desc };
    const deptExps = expRecords.filter((x) => x.branchId === b.id);
    const deptSuites = groupIds.filter((gid) => Array.isArray(groups[gid].b) && groups[gid].b.includes(b.id));
    return `
      <article class="card card-hover branch-card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <span class="badge badge-primary">${esc(b.short)}</span>
          <span class="mono" style="font-size:11.5px; color:var(--muted);">${deptSuites.length} Suites</span>
        </div>
        <h2 style="font-size:17px; font-weight:700;"><a href="/virtual-labs/${esc(info.slug)}/" style="color:var(--ink);">${esc(b.name)} Virtual Labs</a></h2>
        <p style="font-size:13px; color:var(--muted); line-height:1.55;">${esc(info.focus)}</p>
        <div style="display:flex; justify-content:space-between; align-items:center; padding-top:8px; border-top:1px solid var(--border); margin-top:auto;">
          <span style="font-size:12px; color:var(--muted);">${deptExps.length} Core Modules</span>
          <a href="/virtual-labs/${esc(info.slug)}/" class="btn btn-primary btn-sm">Explore Branch &rarr;</a>
        </div>
      </article>
    `;
  }).join('');

  const hubFaqs = [
    {
      q: 'What is Zeal Virtual Labs (ZCOER Virtual Labs)?',
      a: 'Zeal Virtual Labs is the browser-based engineering laboratory platform for Zeal College of Engineering & Research (ZCOER), Pune, unifying 15 interactive simulators, 16 institute modules, and 2,185 national Virtual Labs consortium experiments across 11 engineering branches.'
    },
    {
      q: 'How can ZCOER students access online engineering experiments?',
      a: 'Students open any department page under Zeal Virtual Labs or browse the full directory, select an experiment, read theory and procedure steps, run the interactive simulation in a browser without installing software, and export observations as HTML or PDF reports.'
    },
    {
      q: 'Which engineering departments are supported?',
      a: 'The platform covers Computer Engineering, Information Technology, AI & Data Science, AI & Machine Learning, Electronics & Telecommunication (E&TC), Electronics & Computer, Electrical Engineering, Mechanical Engineering, Robotics & Automation, Civil Engineering, and First-Year Engineering Sciences.'
    },
    {
      q: 'Do students need to install compilers or special lab software?',
      a: 'No installation is required. Hardware circuits, mechanical beams, and fluid simulations run directly in modern desktop and mobile browsers, while C, C++, Python, Java, JavaScript, and SQL code executes inside the integrated Web Compiler IDE.'
    }
  ];

  const hubJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: 'Zeal Virtual Labs — ZCOER Engineering Departments & Laboratories',
        url: `${SITE_ORIGIN}/virtual-labs/`,
        description: 'Central Zeal Virtual Labs portal connecting all 11 ZCOER engineering departments, interactive experiments, and consortium lab suites.',
        publisher: { '@id': `${SITE_ORIGIN}/#org` }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'Virtual Labs', item: `${SITE_ORIGIN}/virtual-labs/` }
        ]
      },
      {
        '@type': 'FAQPage',
        mainEntity: hubFaqs.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a }
        }))
      }
    ]
  };

  fs.writeFileSync(path.join(vlabRoot, 'index.html'), layoutShell({
    title: 'Zeal Virtual Labs | All Engineering Departments & Practicals — ZCOER Pune',
    description: 'Explore Zeal Virtual Labs across Computer, Civil, Mechanical, Electrical, E&TC, Robotics, AI & Engineering Sciences at ZCOER Pune.',
    canonical: `${SITE_ORIGIN}/virtual-labs/`,
    activeNav: 'virtual-labs',
    jsonLd: hubJsonLd,
    bodyHtml: `
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span class="breadcrumb-sep">/</span><span class="breadcrumb-current">Virtual Labs</span></nav>
      <div style="margin-bottom:26px;">
        <span class="badge badge-crimson" style="margin-bottom:8px;"><span class="dot"></span> Zeal College of Engineering &amp; Research, Pune</span>
        <h1 class="section-title">Zeal Virtual Labs — Engineering Departments &amp; Laboratories</h1>
        <p class="section-desc" style="max-width:74ch;">
          Structured browser-based virtual laboratories for ZCOER undergraduate engineering practicals. Select an academic department below to access aims, governing equations, interactive apparatus simulations, and observation workflows without login barriers.
        </p>
      </div>
      <section style="margin-bottom:32px;">
        <h2 style="font-size:20px; font-weight:800; margin-bottom:14px;">All ${branches.length} Engineering Departments</h2>
        <div class="grid-3">${deptCardsHtml}</div>
      </section>
      <section style="margin-bottom:32px;">
        <h2 style="font-size:20px; font-weight:800; margin-bottom:12px;">Frequently Asked Questions</h2>
        <div style="display:flex; flex-direction:column; gap:10px;">
          ${hubFaqs.map((f) => `
            <article class="card" style="padding:16px;">
              <h3 style="font-size:15px; font-weight:700; margin-bottom:6px;">${esc(f.q)}</h3>
              <p style="font-size:13.5px; color:var(--ink-2);">${esc(f.a)}</p>
            </article>
          `).join('')}
        </div>
      </section>
    `
  }));

  // 2. Crawlable Department Pages (11 active ZCOER branches)
  const expBranchLists = {};
  (index.items || []).forEach((row) => {
    if (row.length === 12) {
      const expId = String(row[0] || '').replace(/^native:|^inst:/, '');
      expBranchLists[expId] = Array.isArray(row[6]) ? row[6] : [];
    }
  });
  branches.forEach((b) => {
    const info = BRANCH_SEO[b.id] || { slug: slugify(b.name), focus: b.desc };
    const deptUrl = `${SITE_ORIGIN}/virtual-labs/${info.slug}/`;
    canonicalUrls.add(deptUrl);
    const deptDir = path.join(vlabRoot, info.slug);
    fs.mkdirSync(deptDir, { recursive: true });

    const directExps = expRecords.filter((e) => {
      const mapped = expBranchLists[e.id];
      return Array.isArray(mapped) && mapped.length ? mapped.includes(b.id) : e.branchId === b.id;
    });
    const fallbackExps = directExps.length ? directExps : expRecords.slice(0, 4);
    const deptSuites = groupIds
      .map((gid) => ({ id: gid, ...groups[gid] }))
      .filter((g) => Array.isArray(g.b) && g.b.includes(b.id));

    const deptJsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          name: `${b.name} Virtual Labs — Zeal College of Engineering & Research (ZCOER)`,
          url: deptUrl,
          description: `${b.name} virtual laboratory experiments and simulations at ZCOER Pune: ${info.focus}`,
          publisher: { '@id': `${SITE_ORIGIN}/#org` }
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
            { '@type': 'ListItem', position: 2, name: 'Virtual Labs', item: `${SITE_ORIGIN}/virtual-labs/` },
            { '@type': 'ListItem', position: 3, name: b.name, item: deptUrl }
          ]
        }
      ]
    };

    const pageHtml = layoutShell({
      title: `Zeal ${b.name} Virtual Lab | ZCOER Pune Practicals`,
      description: `Perform ${b.name} online virtual lab experiments at Zeal Virtual Labs (ZCOER Pune). ${info.focus}`.slice(0, 158),
      canonical: deptUrl,
      activeNav: 'virtual-labs',
      jsonLd: deptJsonLd,
      bodyHtml: `
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a href="/">Home</a><span class="breadcrumb-sep">/</span>
          <a href="/virtual-labs/">Virtual Labs</a><span class="breadcrumb-sep">/</span>
          <span class="breadcrumb-current">${esc(b.name)}</span>
        </nav>
        <div style="display:flex; justify-content:space-between; align-items:flex-end; gap:14px; flex-wrap:wrap; margin-bottom:24px;">
          <div>
            <span class="badge badge-primary" style="margin-bottom:8px;">Department Track &middot; ${esc(b.short)}</span>
            <h1 class="section-title">${esc(b.name)} Virtual Laboratories</h1>
            <p class="section-desc" style="max-width:72ch;">${esc(info.focus)}</p>
          </div>
          <a href="/labs.html?dept=${encodeURIComponent(b.id)}" class="btn btn-primary">Filter in Interactive Directory &rarr;</a>
        </div>

        <section style="margin-bottom:28px;">
          <h2 style="font-size:19px; font-weight:800; margin-bottom:12px;">Interactive &amp; Institute Lab Experiments (${fallbackExps.length})</h2>
          <div class="grid-2">
            ${fallbackExps.map((ex) => `
              <article class="card card-hover" style="padding:16px; display:flex; flex-direction:column; justify-content:space-between; gap:10px;">
                <div>
                  <span class="badge ${ex.kind === 'interactive' ? 'badge-success' : 'badge-accent'}">${ex.kind === 'interactive' ? 'Interactive Simulator' : 'Institute Simulator'}</span>
                  <h3 style="font-size:15.5px; font-weight:700; margin-top:8px;"><a href="/experiments/${esc(ex.slug)}/" style="color:var(--ink);">${esc(ex.title)}</a></h3>
                  <p style="font-size:13px; color:var(--muted); margin-top:6px;">${esc(ex.aim)}</p>
                </div>
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                  <a href="/experiments/${esc(ex.slug)}/" class="btn btn-secondary btn-sm">Read Theory &amp; Procedure</a>
                  <a href="${esc(ex.launchUrl)}" class="btn btn-primary btn-sm">Open Simulation &rarr;</a>
                </div>
              </article>
            `).join('')}
          </div>
        </section>

        <section style="margin-bottom:28px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:12px;">
            <h2 style="font-size:19px; font-weight:800; margin:0;">Featured Laboratory Suites (${deptSuites.length})</h2>
            <a href="/labs.html?dept=${encodeURIComponent(b.id)}" class="btn btn-secondary btn-sm">Browse All ${deptSuites.length} Suites &rarr;</a>
          </div>
          <div class="grid-3">
            ${deptSuites.slice(0, 12).map((s) => `
              <a href="/labs.html?dept=${encodeURIComponent(b.id)}&amp;suite=${encodeURIComponent(s.id)}" class="card card-hover suite-tile">
                <div>
                  <span class="badge badge-primary">${esc(cats[s.c] || 'Engineering')}</span>
                  <h3 style="font-size:14.5px; font-weight:700; color:var(--ink); margin-top:8px; line-height:1.35;">${esc(s.n)}</h3>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; color:var(--muted); padding-top:8px; border-top:1px solid var(--border);">
                  <strong>${esc(s.p)}</strong>
                  <span style="color:var(--primary); font-weight:600;">Open Suite &rarr;</span>
                </div>
              </a>
            `).join('')}
          </div>
        </section>
      `
    });
    fs.writeFileSync(path.join(deptDir, 'index.html'), pageHtml);
  });

  // 3. Crawlable Experiment Pages (31 active native + institute labs)
  expRecords.forEach((ex) => {
    const branchInfo = BRANCH_SEO[ex.branchId] || { slug: 'computer-engineering' };
    const bObj = branches.find((b) => b.id === ex.branchId);
    const branchName = bObj ? bObj.name : ex.department;
    const expUrl = `${SITE_ORIGIN}/experiments/${ex.slug}/`;
    canonicalUrls.add(expUrl);
    const expDir = path.join(expRoot, ex.slug);
    fs.mkdirSync(expDir, { recursive: true });

    const related = expRecords.filter((o) => o.slug !== ex.slug && o.branchId === ex.branchId).slice(0, 4);
    const expFaqs = [
      {
        q: `What is the objective of the ${ex.title} experiment?`,
        a: ex.aim || `Verify physical and computational principles in ${ex.title} using interactive simulation.`
      },
      {
        q: `How do students record observations for ${ex.title}?`,
        a: `After adjusting apparatus parameters inside the simulation workbench, students log measured trials directly into the built-in observation table and export printable HTML/PDF lab reports.`
      }
    ];

    const expJsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'LearningResource',
          name: ex.title,
          description: stripTags(ex.aim).slice(0, 220),
          url: expUrl,
          learningResourceType: 'Virtual Laboratory Experiment',
          educationalLevel: 'Undergraduate Engineering',
          provider: { '@id': `${SITE_ORIGIN}/#org` }
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
            { '@type': 'ListItem', position: 2, name: branchName, item: `${SITE_ORIGIN}/virtual-labs/${branchInfo.slug}/` },
            { '@type': 'ListItem', position: 3, name: ex.title, item: expUrl }
          ]
        }
      ]
    };

    const expHtml = layoutShell({
      title: `${ex.title} — ${branchName} Virtual Lab | ZCOER Pune`,
      description: `${stripTags(ex.aim)} Interactive simulation, theory, procedure & observation lab at Zeal Virtual Labs (ZCOER).`,
      canonical: expUrl,
      activeNav: 'virtual-labs',
      jsonLd: expJsonLd,
      bodyHtml: `
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a href="/">Home</a><span class="breadcrumb-sep">/</span>
          <a href="/virtual-labs/">Virtual Labs</a><span class="breadcrumb-sep">/</span>
          <a href="/virtual-labs/${esc(branchInfo.slug)}/">${esc(branchName)}</a><span class="breadcrumb-sep">/</span>
          <span class="breadcrumb-current">${esc(ex.title)}</span>
        </nav>

        <div class="card" style="padding:24px; margin-bottom:22px;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:14px; flex-wrap:wrap;">
            <div>
              <span class="badge badge-primary" style="margin-bottom:8px;">${esc(ex.labName)}</span>
              <h1 class="section-title" style="font-size:clamp(22px, 2.8vw, 30px);">${esc(ex.title)}</h1>
              <div style="font-size:13px; color:var(--muted); margin-top:6px;">Department: <strong style="color:var(--ink);">${esc(branchName)}</strong> &middot; Est. Time: <strong style="color:var(--ink);">${esc(ex.duration)}</strong></div>
            </div>
            <a href="${esc(ex.launchUrl)}" class="btn btn-primary btn-lg">Launch Interactive Simulation &rarr;</a>
          </div>
        </div>

        <article class="card" style="padding:24px; margin-bottom:22px;">
          <h2 style="font-size:18px; font-weight:800; margin-bottom:8px;">1. Experiment Objective &amp; Aim</h2>
          <p style="font-size:14.5px; color:var(--ink-2); margin-bottom:18px;">${esc(ex.aim)}</p>

          <h2 style="font-size:18px; font-weight:800; margin-bottom:8px;">2. Theory &amp; Governing Equations</h2>
          <div style="font-size:14px; color:var(--ink-2); line-height:1.7; margin-bottom:18px;">${ex.theoryHtml}</div>

          <h2 style="font-size:18px; font-weight:800; margin-bottom:8px;">3. Required Virtual Apparatus &amp; Setup</h2>
          <ul style="padding-left:20px; margin-bottom:18px; font-size:14px; color:var(--ink-2);">
            ${ex.apparatus.map((a) => `<li style="margin-bottom:5px;">${esc(a)}</li>`).join('')}
          </ul>

          <h2 style="font-size:18px; font-weight:800; margin-bottom:8px;">4. Step-by-Step Procedure</h2>
          <ol style="padding-left:20px; margin-bottom:18px; font-size:14px; color:var(--ink-2);">
            ${ex.procedure.map((p) => `<li style="margin-bottom:6px;">${esc(p)}</li>`).join('')}
          </ol>

          <h2 style="font-size:18px; font-weight:800; margin-bottom:8px;">5. Observations, Results &amp; Learning Outcomes</h2>
          <p style="font-size:14px; color:var(--ink-2); margin-bottom:18px;">
            Vary the control inputs methodically inside the simulation workspace, verify live instrument telemetry against the governing equations above, log multiple trials cleanly, and export your A4 lab report.
          </p>

          <h2 style="font-size:18px; font-weight:800; margin-bottom:10px;">6. Frequently Asked Questions</h2>
          <div style="display:flex; flex-direction:column; gap:10px; margin-bottom:18px;">
            ${expFaqs.map((f) => `
              <div style="padding:12px 14px; border:1px solid var(--border); border-radius:var(--r-sm); background:var(--bg-subtle);">
                <h3 style="font-size:14px; font-weight:700; margin-bottom:4px;">${esc(f.q)}</h3>
                <p style="font-size:13.5px; color:var(--ink-2);">${esc(f.a)}</p>
              </div>
            `).join('')}
          </div>

          <h2 style="font-size:18px; font-weight:800; margin-bottom:8px;">7. References</h2>
          <ul style="padding-left:20px; font-size:13.5px; color:var(--muted);">
            ${ex.references.map((r) => `<li style="margin-bottom:4px;">${esc(typeof r === 'object' ? (r.label || r.url) : r)}</li>`).join('')}
          </ul>
        </article>

        ${related.length ? `
          <section>
            <h2 style="font-size:18px; font-weight:800; margin-bottom:12px;">Related ${esc(branchName)} Experiments</h2>
            <div class="grid-2">
              ${related.map((r) => `
                <a href="/experiments/${esc(r.slug)}/" class="card card-hover" style="padding:14px;">
                  <strong style="font-size:14.5px; color:var(--ink);">${esc(r.title)}</strong>
                  <div style="font-size:12px; color:var(--muted); margin-top:4px;">${esc(r.labName)} &rarr;</div>
                </a>
              `).join('')}
            </div>
          </section>
        ` : ''}
      `
    });
    fs.writeFileSync(path.join(expDir, 'index.html'), expHtml);
  });

  // 4. Write clean canonical sitemap.xml (49 high-signal URLs, zero duplicates/noindex)
  const urlsXml = Array.from(canonicalUrls).map((u) => `  <url>\n    <loc>${esc(u)}</loc>\n    <lastmod>${TODAY}</lastmod>\n  </url>`).join('\n');
  fs.writeFileSync(path.join(rootDir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`);

  console.log(`[OK] Generated SEO pages: 1 hub (/virtual-labs/), ${branches.length} branches, ${expRecords.length} experiments, ${canonicalUrls.size} URLs in sitemap.xml`);
}

if (require.main === module) {
  buildSeoPages();
}

module.exports = { buildSeoPages, BRANCH_SEO };
