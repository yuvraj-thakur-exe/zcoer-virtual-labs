/**
 * Submit all canonical sitemap.xml URLs to IndexNow (Bing, Microsoft Copilot, Yandex, Seznam, Naver).
 */
const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const HOST = 'zcoer-virtual-lab.web.app';
const KEY = '7f3c8e4b91a2460d85e3c1b7a94f20d6';
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;

async function main() {
  const xml = fs.readFileSync(path.join(rootDir, 'sitemap.xml'), 'utf8');
  const urlList = Array.from(xml.matchAll(/<loc>(https:\/\/[^<]+)<\/loc>/g)).map((m) => m[1]);
  if (!urlList.length) throw new Error('No URLs found in sitemap.xml');

  const payload = {
    host: HOST,
    key: KEY,
    keyLocation: KEY_LOCATION,
    urlList
  };

  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload)
  });

  const body = await res.text();
  console.log(`[IndexNow] Submitted ${urlList.length} URLs -> HTTP ${res.status}${body ? ' · ' + body.slice(0, 200) : ''}`);
  if (res.status < 200 || res.status >= 300) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('[IndexNow] Failed:', err.message);
  process.exit(1);
});
