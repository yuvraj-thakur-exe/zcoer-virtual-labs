/**
 * Technical SEO, GEO & Programmatic Landing Pages Validation Suite
 * Verifies sitemap.xml canonicals, metadata uniqueness, single H1, valid JSON-LD,
 * robots directives, HTTP 200 across all 49 public routes, and private/utility noindex separation.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createApp } = require('../server/app');
const cache = require('../server/services/redis');

const rootDir = path.resolve(__dirname, '..');
const SITE_ORIGIN = 'https://zcoer-virtual-lab.web.app';

let server;
let baseUrl;

test.before(async () => {
  const app = createApp();
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await cache.close();
  await new Promise((resolve) => server.close(resolve));
});

test('All sitemap.xml URLs return HTTP 200 with unique title/description, 1 H1, valid canonical & JSON-LD', async () => {
  const sitemapXml = fs.readFileSync(path.join(rootDir, 'sitemap.xml'), 'utf8');
  const locs = Array.from(sitemapXml.matchAll(/<loc>(https:\/\/[^<]+)<\/loc>/g)).map((m) => m[1]);
  assert.ok(locs.length >= 45, `Expected >= 45 canonical URLs in sitemap, got ${locs.length}`);

  const titles = new Set();
  const descs = new Set();

  for (const fullUrl of locs) {
    assert.ok(fullUrl.startsWith(SITE_ORIGIN), `Unexpected origin in sitemap: ${fullUrl}`);
    const relPath = fullUrl.slice(SITE_ORIGIN.length) || '/';
    const res = await fetch(`${baseUrl}${relPath}`);
    assert.equal(res.status, 200, `Expected HTTP 200 for ${relPath}, got ${res.status}`);
    const html = await res.text();

    const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
    assert.ok(titleMatch && titleMatch[1].trim().length > 10, `Missing title on ${relPath}`);
    const title = titleMatch[1].trim();
    assert.ok(!titles.has(title), `Duplicate title "${title}" on ${relPath}`);
    titles.add(title);

    const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]+)"/is);
    assert.ok(descMatch && descMatch[1].trim().length > 25, `Missing meta description on ${relPath}`);
    const desc = descMatch[1].trim();
    const decodedDesc = desc.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&ndash;/g, '–').replace(/&mdash;/g, '—');
    assert.ok(decodedDesc.length >= 25 && decodedDesc.length <= 160, `Meta description length (${decodedDesc.length}) must be 25..160 chars on ${relPath}`);
    assert.ok(!descs.has(desc), `Duplicate meta description on ${relPath}`);
    descs.add(desc);

    const canonMatch = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i);
    assert.equal(canonMatch && canonMatch[1], fullUrl, `Canonical mismatch on ${relPath}`);

    const h1Count = (html.match(/<h1[\s>]/gi) || []).length;
    assert.equal(h1Count, 1, `Expected exact 1 <h1> on ${relPath}, got ${h1Count}`);

    assert.ok(!/<meta\s+name="robots"\s+content="[^"]*noindex/i.test(html), `Unexpected noindex on public URL ${relPath}`);

    const ldMatches = Array.from(html.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi));
    assert.ok(ldMatches.length >= 1, `Missing JSON-LD structured data on ${relPath}`);
    for (const m of ldMatches) {
      assert.doesNotThrow(() => JSON.parse(m[1]), `Invalid JSON-LD on ${relPath}`);
    }
  }
});

test('robots.txt, llms.txt, IndexNow verification key, noindex controls, and crawlable links are valid', async () => {
  const robotsTxt = fs.readFileSync(path.join(rootDir, 'robots.txt'), 'utf8');
  assert.ok(robotsTxt.includes('Sitemap: https://zcoer-virtual-lab.web.app/sitemap.xml'));
  assert.ok(robotsTxt.includes('Disallow: /api/'));
  assert.ok(robotsTxt.includes('Allow: /virtual-labs/'));
  assert.ok(robotsTxt.includes('Allow: /llms.txt'));

  const llmsRes = await fetch(`${baseUrl}/llms.txt`);
  assert.equal(llmsRes.status, 200);
  const llmsBody = await llmsRes.text();
  assert.ok(llmsBody.includes('https://zcoer-virtual-lab.web.app/'));

  const inowRes = await fetch(`${baseUrl}/7f3c8e4b91a2460d85e3c1b7a94f20d6.txt`);
  assert.equal(inowRes.status, 200);
  assert.equal((await inowRes.text()).trim(), '7f3c8e4b91a2460d85e3c1b7a94f20d6');

  for (const utilPath of ['/zeal.html', '/sim-fullscreen.html', '/404.html']) {
    const res = await fetch(`${baseUrl}${utilPath}`);
    const html = await res.text();
    assert.ok(/<meta\s+name="robots"\s+content="[^"]*noindex/i.test(html), `Expected noindex on ${utilPath}`);
  }
});
