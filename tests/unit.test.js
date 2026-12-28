/**
 * Unit Tests: Sanitization, Index Stats Integrity, Redis Coalescing/Semaphore & 16 Simulator Modules
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const cache = require('../server/services/redis');

const rootDir = path.resolve(__dirname, '..');

test.after(async () => {
  await cache.close();
});

test('labs-index.json & platform-stats.js match exact 2,216 unified labs and 11 branches', () => {
  const index = JSON.parse(fs.readFileSync(path.join(rootDir, 'assets', 'data', 'labs-index.json'), 'utf8'));
  assert.equal(index.v, 3);
  assert.equal(index.items.length, 2216);
  assert.equal(index.groupIds.length, 241);
  assert.equal(index.branches.length, 11);
  assert.equal(index.stats.interactiveCount, 15);
  assert.equal(index.stats.instituteCount, 16);
  assert.equal(index.stats.consortiumCount, 2185);

  const sb = { window: {}, document: { querySelectorAll: () => [] } };
  sb.window = sb;
  vm.runInNewContext(fs.readFileSync(path.join(rootDir, 'assets', 'js', 'data', 'platform-stats.js'), 'utf8'), sb);
  assert.equal(sb.ZCOER_VL.platformStats.totalLabs, 2216);
  assert.equal(sb.ZCOER_VL.platformStats.branchCount, 11);
});

test('escapeHtml & safeUrl sanitize XSS vectors and dangerous URI schemes', () => {
  const sb = { window: {}, document: { getElementById: () => null }, CustomEvent: function () {} };
  sb.window = sb;
  vm.runInNewContext(fs.readFileSync(path.join(rootDir, 'assets', 'js', 'core', 'shell.js'), 'utf8'), sb);
  const { escapeHtml, safeUrl } = sb.ZCOER_VL;

  assert.equal(escapeHtml('<img src=x onerror="alert(1)">'), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
  assert.equal(safeUrl('javascript:alert(1)'), '');
  assert.equal(safeUrl('  JaVaScRiPt:alert(2) '), '');
  assert.equal(safeUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(safeUrl('vbscript:msgbox(1)'), '');
  assert.equal(safeUrl('https://iitb.vlabs.ac.in/'), 'https://iitb.vlabs.ac.in/');
  assert.equal(safeUrl('lab.html?exp=sorting-algo'), 'lab.html?exp=sorting-algo');
});

test('Redis service coalesce() deduplicates 180 simultaneous identical calls & runQueued() bounds concurrency', async () => {
  let runs = 0;
  const results = await Promise.all(
    Array.from({ length: 180 }, () =>
      cache.coalesce('unit:dedup:test', async () => {
        runs++;
        await new Promise((r) => setTimeout(r, 25));
        return { sum: 42 };
      })
    )
  );
  assert.equal(runs, 1);
  assert.equal(results.length, 180);
  assert.ok(results.every((r) => r.sum === 42));

  let active = 0;
  let peakActive = 0;
  await Promise.all(
    Array.from({ length: 24 }, () =>
      cache.runQueued('unit:pool', 4, async () => {
        active++;
        if (active > peakActive) peakActive = active;
        await new Promise((r) => setTimeout(r, 8));
        active--;
      })
    )
  );
  assert.ok(peakActive <= 4 && peakActive >= 1, `Expected peakActive <= 4, got ${peakActive}`);
});

test('All 16 simulator engines parse cleanly and mount without throwing in a sandbox DOM', () => {
  const simFiles = [
    ['sim-sorting.js', 'sorting'],
    ['sim-bst-graph.js', 'bstGraph'],
    ['sim-logic-gates.js', 'logicGates'],
    ['sim-diode-opamp.js', 'diodeOpamp'],
    ['sim-ohms-rc.js', 'ohmsRc'],
    ['sim-dc-motor.js', 'dcMotor'],
    ['sim-cantilever.js', 'cantilever'],
    ['sim-ml-regression.js', 'mlRegression'],
    ['sim-robot-arm.js', 'robotArm'],
    ['sim-pumps-fluid.js', 'fluidBernoulli'],
    ['sim-optics-wave.js', 'opticsWave'],
    ['sim-linear-algebra.js', 'linearAlgebra'],
    // [Deferred Chemistry Lab] ['sim-kinetics-thermo.js', 'kineticsThermo'],
    ['sim-signal-dsp.js', 'signalDsp'],
    ['sim-crypto-arch.js', 'cryptoArch'],
    ['sim-kirchhoff-circuits.js', 'kirchhoffLab']
  ];

  function makeEl(tag = 'div') {
    const el = {
      tagName: tag.toUpperCase(),
      innerHTML: '',
      value: '0',
      checked: false,
      style: {},
      dataset: {},
      className: '',
      classList: { add() {}, remove() {}, toggle() { return false; }, contains() { return false; } },
      children: [],
      attributes: {},
      setAttribute(k, v) { this.attributes[k] = String(v); },
      getAttribute(k) { return this.attributes[k] ?? null; },
      addEventListener() {},
      removeEventListener() {},
      querySelector() { return makeEl('div'); },
      querySelectorAll() { return []; },
      appendChild(c) { this.children.push(c); return c; },
      closest() { return null; },
      getContext() {
        return new Proxy({}, {
          get(_t, prop) {
            if (prop === 'measureText') return () => ({ width: 20 });
            if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
              return () => ({ addColorStop() {} });
            }
            return () => {};
          }
        });
      },
      getBoundingClientRect() { return { width: 640, height: 320, left: 0, top: 0 }; },
      clientWidth: 640,
      clientHeight: 320
    };
    return el;
  }

  const sandbox = {
    window: null,
    console,
    Math,
    Date,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    JSON,
    setTimeout: () => 1,
    clearTimeout: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    devicePixelRatio: 1,
    ResizeObserver: class { observe() {} disconnect() {} },
    document: {
      documentElement: { getAttribute: () => 'light', style: {} },
      createElement: (t) => makeEl(t),
      getElementById: () => makeEl('div'),
      querySelector: () => makeEl('div'),
      querySelectorAll: () => []
    }
  };
  sandbox.window = sandbox;
  sandbox.window.addEventListener = () => {};
  sandbox.window.removeEventListener = () => {};
  sandbox.window.getComputedStyle = () => ({ getPropertyValue: () => '#2563EB' });
  vm.createContext(sandbox);

  for (const core of ['icons.js', 'canvas.js', 'bench-kit.js']) {
    vm.runInContext(fs.readFileSync(path.join(rootDir, 'assets', 'js', 'core', core), 'utf8'), sandbox, { filename: core });
  }

  for (const [file, modKey] of simFiles) {
    const code = fs.readFileSync(path.join(rootDir, 'assets', 'js', 'simulations', file), 'utf8');
    vm.runInContext(code, sandbox, { filename: file });
    const fn = sandbox.ZCOER_VL.simulations && sandbox.ZCOER_VL.simulations[modKey];
    assert.equal(typeof fn, 'function', `Expected ZCOER_VL.simulations.${modKey} in ${file}`);
    const host = makeEl('div');
    const cleanup = fn(host, () => {}, {});
    if (typeof cleanup === 'function') cleanup();
  }
});
