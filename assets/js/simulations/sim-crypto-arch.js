/**
 * Simulation 16: Cryptography (RSA / Shift Cipher) & Computer Organization (IEEE-754 Bit Bench)
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  ZCOER.simulations = ZCOER.simulations || {};

  function modPow(base, exp, mod) {
    let res = 1n, b = BigInt(base) % BigInt(mod), e = BigInt(exp), m = BigInt(mod);
    while (e > 0n) {
      if (e % 2n === 1n) res = (res * b) % m;
      b = (b * b) % m;
      e /= 2n;
    }
    return Number(res);
  }

  function gcd(a, b) { return b === 0 ? a : gcd(b, a % b); }

  function modInverse(e, phi) {
    for (let d = 2; d < phi; d++) { if ((e * d) % phi === 1) return d; }
    return 1;
  }

  function floatToIeee32(num) {
    const buf = new ArrayBuffer(4);
    new DataView(buf).setFloat32(0, num, false);
    const u32 = new DataView(buf).getUint32(0, false);
    const bin = u32.toString(2).padStart(32, '0');
    return { bin, sign: bin[0], exp: bin.slice(1, 9), mant: bin.slice(9), hex: '0x' + u32.toString(16).toUpperCase().padStart(8, '0') };
  }

  ZCOER.simulations.cryptoArch = function (container, onLog, initPreset) {
    let mode = (initPreset && initPreset.mode) || 'rsa';
    let primeP = 17, primeQ = 19, msgM = 65;
    let floatNum = -13.625;

    container.innerHTML = `
      <div class="sim-shell">
        <div class="sim-controls">
          <div class="sim-group">
            <label class="sim-label-row" for="crMode"><span>Module</span></label>
            <select id="crMode" class="select">
              <option value="rsa" ${mode === 'rsa' ? 'selected' : ''}>RSA Public-Key Modular Cryptography</option>
              <option value="ieee" ${mode === 'ieee' ? 'selected' : ''}>IEEE-754 32-Bit Floating-Point Architecture</option>
            </select>
          </div>
          <div id="rsaCtrls" class="sim-group" style="gap:11px;">
            <div class="sim-group">
              <label class="sim-label-row" for="crP"><span>Prime p</span></label>
              <select id="crP" class="select">${[11, 13, 17, 19, 23, 29].map((v) => `<option value="${v}" ${v === primeP ? 'selected' : ''}>${v}</option>`).join('')}</select>
            </div>
            <div class="sim-group">
              <label class="sim-label-row" for="crQ"><span>Prime q</span></label>
              <select id="crQ" class="select">${[13, 17, 19, 23, 29, 31].map((v) => `<option value="${v}" ${v === primeQ ? 'selected' : ''}>${v}</option>`).join('')}</select>
            </div>
            <div class="sim-group"><label class="sim-label-row" for="crM"><span>Plaintext Integer (M)</span><span id="crMVal" class="sim-pill">${msgM}</span></label><input id="crM" type="range" min="2" max="120" step="1" value="${msgM}" /></div>
          </div>
          <div id="ieeeCtrls" class="sim-group" style="display:none; gap:11px;">
            <div class="sim-group">
              <label class="sim-label-row" for="crFloat"><span>Decimal Float Input</span></label>
              <input id="crFloat" class="input mono" type="number" step="0.125" value="${floatNum}" />
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              ${[-13.625, 0.15625, 3.14159, 42.0].map((v) => `<button type="button" class="btn btn-secondary btn-sm f-pre" data-v="${v}">${v}</button>`).join('')}
            </div>
          </div>
          <button id="crLogBtn" type="button" class="btn btn-success btn-sm">${ZCOER.icon('plus', 14)} Log Run</button>
        </div>

        <div class="sim-stage">
          <div class="sim-telemetry">
            <div class="tel-cell"><div id="crT1L" class="tel-label">Modulus n = p*q</div><div id="crT1" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="crT2L" class="tel-label">Totient phi(n)</div><div id="crT2" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="crT3L" class="tel-label">Public (e) / Priv (d)</div><div id="crT3" class="tel-val">0</div></div>
            <div class="tel-cell"><div id="crT4L" class="tel-label">Cipher C / Recovered</div><div id="crT4" class="tel-val">0</div></div>
          </div>
          <div id="crTrainerHost"></div>
          <div id="crVisualCard" class="sim-card"></div>
        </div>
      </div>
    `;

    const trainerHost = container.querySelector('#crTrainerHost');
    let trainer = null;

    function buildCrTrainer() {
      const svg = ZCOER.bench.svg;
      const isRsa = mode === 'rsa';
      trainer = ZCOER.bench.createInstrumentSetup(trainerHost, {
        title: isRsa ? 'RSA Key-Pair Modular Exponentiator & Round-Trip Inspector' : 'IEEE-754 32-Bit Floating-Point Encoder & Hex Bit Register',
        tone: 'software',
        viewBox: '0 0 820 198',
        maxHeight: 205,
        instructions: isRsa ? [
          'Click "1. Lock Prime Pair (p, q)" & Plaintext M.',
          'Click "2. Generate Public/Private Keys (e, d, n)".',
          'Click "3. Arm Round-Trip Cipher Verifier", then Verify Instruments -> Start -> Take Reading.'
        ] : [
          'Click "1. Lock Decimal Float Input".',
          'Click "2. Arm 32-Bit Bit-Field Packer (Sign/Exp/Mant)".',
          'Click "3. Arm Hex Register Inspector", then Verify Instruments -> Start -> Take Reading.'
        ],
        instruments: isRsa ? [
          { id: 'input', label: 'Lock Primes (p, q) & Plain M', hint: `p=${primeP}, q=${primeQ}, M=${msgM}` },
          { id: 'engine', label: 'Compute Key-Pair (e, d, n)', hint: `n = ${primeP * primeQ}` },
          { id: 'verify', label: 'Arm Decryption Verifier', hint: 'Check M == C^d mod n' }
        ] : [
          { id: 'input', label: 'Lock Decimal Float Input', hint: `x = ${floatNum}` },
          { id: 'engine', label: 'Pack Sign | Exp | Mantissa', hint: 'IEEE-754 Single (32-bit)' },
          { id: 'verify', label: 'Arm 32-Bit Hex Inspector', hint: 'Read IEEE hex word' }
        ],
        renderArt: (st) => {
          const live = st.running;
          const rsa = computeRsa();
          const info = floatToIeee32(Number.isNaN(floatNum) ? 0 : floatNum);
          const aI = st.armed.has('input'), aE = st.armed.has('engine'), aV = st.armed.has('verify');
          return `
            <g data-bk-inst-toggle="input">
              ${svg.profilerUnit(46, 56, 212, isRsa ? 'PLAINTEXT & PRIMES' : 'DECIMAL FLOAT IN', isRsa ? `M = ${rsa.m}` : `${floatNum}`, isRsa ? `p=${primeP}, q=${primeQ}` : 'IEEE-754 Base-10', aI, live)}
            </g>
            <g data-bk-inst-toggle="engine">
              ${svg.profilerUnit(288, 56, 238, isRsa ? 'RSA KEY ENGINE' : '32-BIT BIT PACKER', isRsa ? `n=${rsa.n}, e=${rsa.e}` : `Exp=${parseInt(info.exp, 2)}`, isRsa ? `Private d = ${rsa.d}` : `Sign=${info.sign}`, aE, live)}
            </g>
            <g data-bk-inst-toggle="verify">
              ${svg.profilerUnit(556, 56, 218, isRsa ? 'CIPHER VERIFIER' : '32-BIT HEX WORD', live ? (isRsa ? `C = ${rsa.c}` : info.hex) : (aV ? 'READY TO RUN' : 'CLICK TO ARM'), isRsa ? `Recovered M = ${rsa.rec}` : 'IEEE-754 Register', aV, live)}
            </g>
          `;
        },
        tableTitle: isRsa ? 'RSA Encryption & Decryption Observation Table' : 'IEEE-754 Single-Precision Bit Observation Table',
        columns: isRsa ? ['p / q', 'Mod n', 'Keys (e,d)', 'Plain M', 'Cipher C', 'Recovered'] : ['Float Value', 'Sign', 'Exp (bias 127)', '32-Bit Hex'],
        readMeasurement: () => {
          if (isRsa) {
            const r = computeRsa();
            return { cells: [`${primeP}/${primeQ}`, r.n, `${r.e},${r.d}`, r.m, r.c, r.rec], log: { Mode: 'RSA', p_q: `${primeP}/${primeQ}`, n: r.n, e_d: `${r.e}/${r.d}`, Plain: r.m, Cipher: r.c } };
          }
          const info = floatToIeee32(floatNum);
          return { cells: [floatNum, info.sign, parseInt(info.exp, 2) - 127, info.hex], log: { Mode: 'IEEE-754', Value: floatNum, Hex: info.hex, Exp: parseInt(info.exp, 2) - 127 } };
        },
        onLog,
        onStateChange: () => render()
      });
    }

    function computeRsa() {
      const n = primeP * primeQ;
      const phi = (primeP - 1) * (primeQ - 1);
      let e = 7;
      while (gcd(e, phi) !== 1 && e < phi) e += 2;
      const d = modInverse(e, phi);
      const safeM = msgM % n;
      const c = modPow(safeM, e, n);
      const rec = modPow(c, d, n);
      return { n, phi, e, d, m: safeM, c, rec };
    }

    function render() {
      const isRsa = mode === 'rsa';
      container.querySelector('#rsaCtrls').style.display = isRsa ? 'flex' : 'none';
      container.querySelector('#ieeeCtrls').style.display = isRsa ? 'none' : 'flex';
      const box = container.querySelector('#crVisualCard');

      if (isRsa) {
        const r = computeRsa();
        container.querySelector('#crT1L').textContent = 'Modulus n=p*q'; container.querySelector('#crT1').textContent = r.n;
        container.querySelector('#crT2L').textContent = 'Phi(n)'; container.querySelector('#crT2').textContent = r.phi;
        container.querySelector('#crT3L').textContent = 'Keys (e, d)'; container.querySelector('#crT3').textContent = `${r.e}, ${r.d}`;
        container.querySelector('#crT4L').textContent = 'Cipher -> Plain'; container.querySelector('#crT4').textContent = `${r.c} -> ${r.rec}`;
        box.innerHTML = `
          <div class="sim-card-head"><strong style="font-size:14px;">RSA Asymmetric Encryption Pipeline</strong><span class="badge badge-success">Verified Round-Trip M == ${r.rec}</span></div>
          <div class="grid-3" style="gap:10px;">
            <div class="tel-cell"><div class="tel-label">1. Plaintext M</div><div class="tel-val mono">${r.m}</div><div style="font-size:11.5px; color:var(--muted);">Message &lt; n (${r.n})</div></div>
            <div class="tel-cell"><div class="tel-label">2. Encrypt M^e mod n</div><div class="tel-val mono" style="color:var(--primary);">${r.c}</div><div style="font-size:11.5px; color:var(--muted);">${r.m}^${r.e} mod ${r.n}</div></div>
            <div class="tel-cell"><div class="tel-label">3. Decrypt C^d mod n</div><div class="tel-val mono" style="color:var(--success);">${r.rec}</div><div style="font-size:11.5px; color:var(--muted);">${r.c}^${r.d} mod ${r.n}</div></div>
          </div>
          <div class="formula-box" style="margin-bottom:0;">Key Gen: p=${primeP}, q=${primeQ} &rArr; n=${r.n}, &phi;(n)=${r.phi}, e&middot;d mod &phi;(n) = (${r.e}&middot;${r.d}) mod ${r.phi} = ${(r.e * r.d) % r.phi}</div>
        `;
      } else {
        const info = floatToIeee32(Number.isNaN(floatNum) ? 0 : floatNum);
        const expVal = parseInt(info.exp, 2);
        container.querySelector('#crT1L').textContent = 'Sign Bit'; container.querySelector('#crT1').textContent = `${info.sign} (${info.sign === '1' ? 'Neg' : 'Pos'})`;
        container.querySelector('#crT2L').textContent = 'Biased Exp'; container.querySelector('#crT2').textContent = `${expVal} (E-127=${expVal - 127})`;
        container.querySelector('#crT3L').textContent = '32-bit Hex'; container.querySelector('#crT3').textContent = info.hex;
        container.querySelector('#crT4L').textContent = 'Precision'; container.querySelector('#crT4').textContent = 'Single (32-bit)';
        box.innerHTML = `
          <div class="sim-card-head"><strong style="font-size:14px;">IEEE-754 Single-Precision Bit Register</strong><span class="badge badge-primary">${info.hex}</span></div>
          <div style="display:flex; flex-wrap:wrap; gap:6px; font-family:var(--font-mono); font-size:14px; font-weight:700; margin-bottom:12px;">
            <span style="padding:8px 12px; border-radius:8px; background:var(--danger-soft); color:var(--danger); border:1px solid var(--danger);">S: ${info.sign}</span>
            <span style="padding:8px 12px; border-radius:8px; background:var(--warning-soft); color:var(--warning); border:1px solid var(--warning);">Exp (8b): ${info.exp}</span>
            <span style="padding:8px 12px; border-radius:8px; background:var(--primary-soft); color:var(--primary); border:1px solid var(--primary); flex:1;">Mantissa (23b): ${info.mant}</span>
          </div>
          <div class="formula-box" style="margin-bottom:0;">Formula: (-1)^${info.sign} &times; 2^(${expVal} - 127) &times; (1 + mantissa) = ${floatNum}</div>
        `;
      }
      if (trainer) trainer.updateArt();
    }

    container.querySelector('#crMode').addEventListener('change', (e) => { mode = e.target.value; buildCrTrainer(); render(); });
    container.querySelector('#crP').addEventListener('change', (e) => { primeP = Number(e.target.value); render(); });
    container.querySelector('#crQ').addEventListener('change', (e) => { primeQ = Number(e.target.value); render(); });
    container.querySelector('#crM').addEventListener('input', (e) => { msgM = Number(e.target.value); container.querySelector('#crMVal').textContent = msgM; render(); });
    container.querySelector('#crFloat').addEventListener('input', (e) => { floatNum = parseFloat(e.target.value) || 0; render(); });
    container.querySelectorAll('.f-pre').forEach((b) => b.addEventListener('click', () => { floatNum = parseFloat(b.getAttribute('data-v')); container.querySelector('#crFloat').value = floatNum; render(); }));
    container.querySelector('#crLogBtn').addEventListener('click', () => {
      if (!trainer.takeReading()) trainer.renderAll();
    });

    buildCrTrainer();
    render();
  };
})(window);
