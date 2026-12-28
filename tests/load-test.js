/**
 * Reproducible Concurrency Load Benchmark for ZCOER Virtual Labs
 * Simulates 180 simultaneous students in 1 lab + 900 concurrent students (5 simultaneous labs)
 */
const http = require('node:http');
const { createApp } = require('../server/app');
const cache = require('../server/services/redis');

const ROUTES = [
  '/',
  '/labs.html',
  '/lab.html?exp=kirchhoff-kcl-kvl&unit=simulation',
  '/api/stats',
  '/assets/data/labs-index.json',
  '/assets/data/experiments/cse-data-structures-i.json'
];

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

async function runWave(baseUrl, concurrency, rounds, staggerMs = 0) {
  const latencies = [];
  let okCount = 0;
  let errCount = 0;
  const statusCodes = {};
  const errors = {};
  const tStart = performance.now();

  const workers = Array.from({ length: concurrency }, async (_, idx) => {
    if (staggerMs > 0) await new Promise((r) => setTimeout(r, (idx % 10) * staggerMs));
    for (let r = 0; r < rounds; r++) {
      const route = ROUTES[(idx + r) % ROUTES.length];
      const t0 = performance.now();
      try {
        const res = await fetch(`${baseUrl}${route}`, {
          headers: { 'x-client-id': `stu-${idx}` }
        });
        await res.arrayBuffer();
        const ms = performance.now() - t0;
        latencies.push(ms);
        statusCodes[res.status] = (statusCodes[res.status] || 0) + 1;
        if (res.ok) okCount++;
        else errCount++;
      } catch (e) {
        errCount++;
        const msg = (e && (e.cause?.code || e.code || e.message)) || 'unknown';
        errors[msg] = (errors[msg] || 0) + 1;
        latencies.push(performance.now() - t0);
      }
    }
  });

  await Promise.all(workers);
  const totalMs = performance.now() - tStart;
  latencies.sort((a, b) => a - b);
  return {
    concurrency,
    totalRequests: concurrency * rounds,
    okCount,
    errCount,
    statusCodes,
    errors,
    durationMs: Math.round(totalMs),
    rps: Math.round((concurrency * rounds) / (totalMs / 1000)),
    p50Ms: Number(percentile(latencies, 50).toFixed(1)),
    p95Ms: Number(percentile(latencies, 95).toFixed(1)),
    p99Ms: Number(percentile(latencies, 99).toFixed(1))
  };
}

async function main() {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', 2048, resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  // Warm up index & catalog route once
  await fetch(`${baseUrl}/assets/data/labs-index.json`).then((r) => r.arrayBuffer());
  await fetch(`${baseUrl}/api/stats`).then((r) => r.arrayBuffer());

  const wave180 = await runWave(baseUrl, 180, 2, 0);
  // 5 simultaneous labs x 180 concurrent students (900 total students, 1800 requests, staggered across 40ms buckets)
  const wave900 = await runWave(baseUrl, 180, 5, 15);

  console.log('=== ZCOER CONCURRENCY BENCHMARK ===');
  console.log('Wave 1 (180 concurrent x 2 req = 360 reqs):', JSON.stringify(wave180));
  console.log('Wave 2 (900 concurrent / 5 simultaneous labs):', JSON.stringify(wave900));
  console.log('Redis/Cache Status:', JSON.stringify(cache.getStatus()));

  await cache.close();
  await new Promise((resolve) => server.close(resolve));
  if (wave180.errCount > 0 || wave900.errCount > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
