/**
 * ZCOER Virtual Labs — Zero-Install Browser & Cloud Virtual Compiler (compiler.js)
 * Open free-form editor supporting C, C++17, Python 3 (Cloud + Pyodide WASM), Java 21, JavaScript Worker, TypeScript, SQLite & HTML/CSS/JS.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  const STORE_KEY = 'zcoer_compiler_v2';
  const PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';

  const LANGUAGES = [
    { id: 'c', label: 'C (GCC 13)', ext: '.c', file: 'main.c', runtimeLabel: 'Cloud GCC 13 (-lm)', offline: false, placeholder: 'Write your C program here (e.g., #include <stdio.h>\\nint main() { ... })' },
    { id: 'cpp', label: 'C++ 17 (G++)', ext: '.cpp', file: 'main.cpp', runtimeLabel: 'Cloud G++ 13 (STL)', offline: false, placeholder: 'Write your C++17 program here (e.g., #include <iostream>\\nint main() { ... })' },
    { id: 'python', label: 'Python 3', ext: '.py', file: 'main.py', runtimeLabel: 'Python 3.15 / Browser WASM', offline: true, placeholder: 'Write your Python 3 program here...' },
    { id: 'java', label: 'Java 21', ext: '.java', file: 'Main.java', runtimeLabel: 'OpenJDK 21 Sandbox', offline: false, placeholder: 'Write your Java program here (e.g., public class Main { public static void main(String[] args) { ... } })' },
    { id: 'javascript', label: 'JavaScript (ES23)', ext: '.js', file: 'main.js', runtimeLabel: 'Browser Web Worker (Offline)', offline: true, placeholder: 'Write JavaScript here (use console.log(...) and readline() for stdin)...' },
    { id: 'typescript', label: 'TypeScript 5.6', ext: '.ts', file: 'main.ts', runtimeLabel: 'Cloud TypeScript 5.6', offline: false, placeholder: 'Write your TypeScript program here...' },
    { id: 'sql', label: 'SQL (SQLite 3)', ext: '.sql', file: 'query.sql', runtimeLabel: 'SQLite 3.46 Engine', offline: false, placeholder: 'Write SQL statements here (CREATE TABLE, INSERT, SELECT)...' },
    { id: 'web', label: 'HTML / CSS / JS', ext: '.html', file: 'index.html', runtimeLabel: 'Sandboxed Live Preview (Offline)', offline: true, placeholder: 'Write HTML, <style> CSS, and <script> JS here and click Run Code to preview...' }
  ];

  const LANGUAGE_PILLS_ORDER = ['c', 'cpp', 'python', 'java', 'javascript', 'typescript', 'sql', 'web'];

  function loadDrafts() {
    try {
      const raw = global.localStorage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveDrafts(drafts) {
    try {
      global.localStorage.setItem(STORE_KEY, JSON.stringify(drafts));
    } catch {}
  }

  function normalizeJavaClass(src) {
    return String(src || '').replace(/\bpublic\s+(class|interface|record|enum)\s+([A-Za-z_$][\w$]*)/g, '$1 $2');
  }

  function formatSqlInput(sql) {
    const clean = String(sql || '').trim();
    if (/^\.(headers|mode|separator)/im.test(clean)) return clean;
    return `.headers on\n.mode column\n${clean}`;
  }

  let pyodideReadyPromise = null;
  function ensurePyodide() {
    if (global._zcoerPyodide) return Promise.resolve(global._zcoerPyodide);
    if (pyodideReadyPromise) return pyodideReadyPromise;
    pyodideReadyPromise = new Promise((resolve, reject) => {
      const runInit = () => {
        if (typeof global.loadPyodide !== 'function') {
          pyodideReadyPromise = null;
          reject(new Error('Pyodide loader unavailable offline until cached.'));
          return;
        }
        global.loadPyodide()
          .then((py) => { global._zcoerPyodide = py; resolve(py); })
          .catch((e) => { pyodideReadyPromise = null; reject(e); });
      };
      if (typeof global.loadPyodide === 'function') { runInit(); return; }
      const s = document.createElement('script');
      s.src = PYODIDE_URL;
      s.async = true;
      s.onload = runInit;
      s.onerror = () => {
        pyodideReadyPromise = null;
        reject(new Error('Could not fetch Browser Python WASM runtime from CDN.'));
      };
      document.head.appendChild(s);
    });
    return pyodideReadyPromise;
  }

  async function runPyodide(code, stdin) {
    const t0 = performance.now();
    const py = await ensurePyodide();
    const outChunks = [];
    const errChunks = [];
    const stdinLines = String(stdin || '').replace(/\r/g, '').split('\n');
    let lineIdx = 0;

    py.globals.set('__zcoer_stdin_text', String(stdin || ''));
    py.globals.set('__zcoer_readline', () => {
      if (lineIdx < stdinLines.length) return stdinLines[lineIdx++];
      return '';
    });
    py.setStdout({ batched: (msg) => outChunks.push(msg) });
    py.setStderr({ batched: (msg) => errChunks.push(msg) });

    await py.runPythonAsync(`
import sys, io, builtins
sys.stdin = io.StringIO(__zcoer_stdin_text)
def __zcoer_input(prompt=""):
    if prompt:
        print(prompt, end="")
    return __zcoer_readline()
builtins.input = __zcoer_input
`);

    try {
      await py.runPythonAsync(code);
      return {
        engine: 'Browser Python WASM (Pyodide)',
        exitCode: 0,
        elapsedMs: Math.round(performance.now() - t0),
        stdout: outChunks.join('\n'),
        stderr: errChunks.join('\n')
      };
    } catch (e) {
      return {
        engine: 'Browser Python WASM (Pyodide)',
        exitCode: 1,
        elapsedMs: Math.round(performance.now() - t0),
        stdout: outChunks.join('\n'),
        stderr: [errChunks.join('\n'), String(e && e.message ? e.message : e)].filter(Boolean).join('\n')
      };
    }
  }

  function runJavaScriptWorker(code, stdin) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      const workerCode = `
        const lines = ${JSON.stringify(String(stdin || '').replace(/\r/g, '').split('\n'))};
        let lineCursor = 0;
        const out = [];
        const err = [];
        const fmt = (args) => args.map((a) => {
          if (typeof a === 'object' && a !== null) {
            try { return JSON.stringify(a); } catch { return String(a); }
          }
          return String(a);
        }).join(' ');
        self.console = {
          log: (...a) => out.push(fmt(a)),
          info: (...a) => out.push(fmt(a)),
          warn: (...a) => out.push('[warn] ' + fmt(a)),
          error: (...a) => err.push(fmt(a)),
          table: (v) => out.push(fmt([v]))
        };
        self.readline = () => (lineCursor < lines.length ? lines[lineCursor++] : '');
        self.prompt = (msg) => { if (msg) out.push(String(msg)); return self.readline(); };
        self.onmessage = (ev) => {
          try {
            const fn = new Function(ev.data.code);
            fn();
            self.postMessage({ ok: true, exitCode: 0, stdout: out.join('\\n'), stderr: err.join('\\n') });
          } catch (e) {
            err.push(e && e.stack ? e.stack.split('\\n').slice(0, 4).join('\\n') : String(e));
            self.postMessage({ ok: false, exitCode: 1, stdout: out.join('\\n'), stderr: err.join('\\n') });
          }
        };
      `;
      const blob = new Blob([workerCode], { type: 'application/javascript' });
      const blobUrl = URL.createObjectURL(blob);
      const worker = new Worker(blobUrl);
      let settled = false;

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        worker.terminate();
        URL.revokeObjectURL(blobUrl);
        resolve({
          engine: 'Browser Web Worker (Offline)',
          exitCode: 124,
          elapsedMs: Math.round(performance.now() - t0),
          stdout: '',
          stderr: 'Execution timed out after 3,500 ms (check for infinite loops).'
        });
      }, 3500);

      worker.onmessage = (ev) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        worker.terminate();
        URL.revokeObjectURL(blobUrl);
        resolve({
          engine: 'Browser Web Worker (Offline)',
          exitCode: ev.data.exitCode,
          elapsedMs: Math.round(performance.now() - t0),
          stdout: ev.data.stdout || '',
          stderr: ev.data.stderr || ''
        });
      };

      worker.onerror = (ev) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        worker.terminate();
        URL.revokeObjectURL(blobUrl);
        resolve({
          engine: 'Browser Web Worker (Offline)',
          exitCode: 1,
          elapsedMs: Math.round(performance.now() - t0),
          stdout: '',
          stderr: ev.message || 'Runtime error in JavaScript Worker'
        });
      };

      worker.postMessage({ code });
    });
  }

  async function runWandbox(compiler, code, stdin, extra = {}) {
    const t0 = performance.now();
    const res = await fetch('https://wandbox.org/api/compile.json', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ compiler, code, stdin: String(stdin || ''), ...extra }),
      signal: AbortSignal.timeout(20000)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const stderr = [data.compiler_error, data.program_error].filter(Boolean).join('\n').trim();
    const stdout = [data.compiler_output, data.program_output].filter(Boolean).join('');
    return {
      engine: `Cloud ${compiler}`,
      exitCode: Number(data.status ?? (stderr ? 1 : 0)),
      elapsedMs: Math.round(performance.now() - t0),
      stdout,
      stderr
    };
  }

  async function runGodbolt(compilerId, source, stdin, userArguments = '') {
    const t0 = performance.now();
    const res = await fetch(`https://godbolt.org/api/compiler/${encodeURIComponent(compilerId)}/compile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        source,
        options: {
          userArguments,
          executeParameters: { args: '', stdin: String(stdin || '') },
          compilerOptions: { executorRequest: true }
        },
        allowStoreCodeDebug: true
      }),
      signal: AbortSignal.timeout(20000)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const d = await res.json();
    const buildErr = (d.buildResult && Array.isArray(d.buildResult.stderr))
      ? d.buildResult.stderr.map((x) => x.text).join('\n')
      : '';
    const runErr = Array.isArray(d.stderr) ? d.stderr.map((x) => x.text).join('\n') : '';
    const stdout = Array.isArray(d.stdout) ? d.stdout.map((x) => x.text).join('\n') : '';
    return {
      engine: `Cloud CE-${compilerId}`,
      exitCode: Number(d.code ?? (d.buildResult && d.buildResult.code) ?? 0),
      elapsedMs: Math.round(performance.now() - t0),
      stdout,
      stderr: [buildErr, runErr].filter(Boolean).join('\n').trim()
    };
  }

  async function executeCode(langId, code, stdin, pyMode) {
    if (langId === 'javascript') return runJavaScriptWorker(code, stdin);

    if (langId === 'python') {
      if (pyMode === 'wasm' || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
        return runPyodide(code, stdin);
      }
      try {
        return await runWandbox('cpython-3.15.2', code, stdin);
      } catch {
        try {
          return await runGodbolt('python312', code, stdin);
        } catch {
          return runPyodide(code, stdin);
        }
      }
    }

    if (langId === 'c') {
      try {
        return await runWandbox('gcc-13.2.0-c', code, stdin, { 'compiler-option-raw': '-O2\n-lm' });
      } catch {
        return runGodbolt('cg142', code, stdin, '-O2 -lm');
      }
    }

    if (langId === 'cpp') {
      try {
        return await runWandbox('gcc-13.2.0', code, stdin, { 'compiler-option-raw': '-O2\n-std=c++17' });
      } catch {
        return runGodbolt('g142', code, stdin, '-O2 -std=c++17');
      }
    }

    if (langId === 'java') {
      const cleanJava = normalizeJavaClass(code);
      try {
        return await runWandbox('openjdk-jdk-21+35', cleanJava, stdin);
      } catch {
        return runGodbolt('java2100', cleanJava, stdin);
      }
    }

    if (langId === 'typescript') {
      return runWandbox('typescript-5.6.2', code, stdin);
    }

    if (langId === 'sql') {
      return runWandbox('sqlite-3.46.1', formatSqlInput(code), '');
    }

    throw new Error(`Unsupported language: ${langId}`);
  }

  document.addEventListener('DOMContentLoaded', () => {
    ZCOER.shell.init('compiler');
    const esc = ZCOER.escapeHtml;
    const params = new URLSearchParams(global.location.search);

    const pillsEl = document.getElementById('cmpLangPills');
    const langSel = document.getElementById('cmpLangSelect');
    const pyRuntimeBtn = document.getElementById('cmpPyRuntimeBtn');
    const fontSel = document.getElementById('cmpFontSelect');
    const codeEl = document.getElementById('cmpCode');
    const gutterEl = document.getElementById('cmpGutter');
    const stdinEl = document.getElementById('cmpStdin');
    const stdinCard = document.getElementById('cmpStdinCard');
    const fileBadge = document.getElementById('cmpFileNameBadge');
    const runtimeBadge = document.getElementById('cmpRuntimeBadge');
    const telEngine = document.getElementById('cmpTelEngine');
    const telStatus = document.getElementById('cmpTelStatus');
    const telTime = document.getElementById('cmpTelTime');
    const telExit = document.getElementById('cmpTelExit');
    const terminalEl = document.getElementById('cmpTerminal');
    const webFrame = document.getElementById('cmpWebFrame');
    const outHeading = document.getElementById('cmpOutHeading');
    const runBtn = document.getElementById('cmpRunBtn');
    const clearCodeBtn = document.getElementById('cmpClearCodeBtn');
    const dlBtn = document.getElementById('cmpDownloadBtn');
    const copyOutBtn = document.getElementById('cmpCopyOutBtn');
    const clearOutBtn = document.getElementById('cmpClearOutBtn');
    const wideBtn = document.getElementById('cmpWideBtn');
    const wrapEl = document.getElementById('cmpWrap');
    const toastEl = document.getElementById('cmpToast');
    const backExpLink = document.getElementById('cmpBackExpLink');
    const reportExpSel = document.getElementById('cmpReportExpSelect');
    const attachReportBtn = document.getElementById('cmpAttachReportBtn');

    let drafts = loadDrafts();
    const initialLangParam = String(params.get('lang') || '').toLowerCase();
    let activeLang = LANGUAGES.some((l) => l.id === initialLangParam) ? initialLangParam : 'c';
    let pyMode = 'cloud';
    let lastOutputText = '';
    let isRunning = false;

    const showToast = (msg) => {
      if (!toastEl) return;
      toastEl.textContent = msg;
      toastEl.style.display = 'inline-flex';
      clearTimeout(toastEl._t);
      toastEl._t = setTimeout(() => { toastEl.style.display = 'none'; }, 2600);
    };

    const syncGutter = () => {
      const lines = Math.max(1, codeEl.value.split('\n').length);
      const arr = [];
      for (let i = 1; i <= lines; i++) arr.push(i);
      gutterEl.textContent = arr.join('\n');
      gutterEl.scrollTop = codeEl.scrollTop;
    };

    const getLangMeta = (id) => LANGUAGES.find((l) => l.id === id) || LANGUAGES[0];

    const renderLangControls = () => {
      pillsEl.innerHTML = LANGUAGE_PILLS_ORDER.map((id) => {
        const meta = getLangMeta(id);
        return `<button type="button" role="tab" aria-selected="${activeLang === id ? 'true' : 'false'}" class="cmp-lang-pill ${activeLang === id ? 'active' : ''}" data-lang="${meta.id}">
          ${ZCOER.icon(meta.offline ? 'cpu' : 'code', 13)}
          <span>${esc(meta.label)}</span>
        </button>`;
      }).join('');
      langSel.innerHTML = LANGUAGES.map((l) => `<option value="${esc(l.id)}" ${l.id === activeLang ? 'selected' : ''}>${esc(l.label)}</option>`).join('');

      pillsEl.querySelectorAll('[data-lang]').forEach((b) => {
        b.addEventListener('click', () => selectLanguage(b.getAttribute('data-lang')));
      });
    };

    const loadActiveContent = () => {
      const meta = getLangMeta(activeLang);
      const saved = drafts[activeLang];

      codeEl.value = (saved && typeof saved.code === 'string') ? saved.code : '';
      stdinEl.value = (saved && typeof saved.stdin === 'string') ? saved.stdin : '';
      codeEl.placeholder = meta.placeholder || 'Write your code here...';

      fileBadge.innerHTML = `${ZCOER.icon('fileText', 14)}<span>${esc(meta.file)}</span>`;
      runtimeBadge.textContent = meta.offline ? 'Offline Ready' : meta.runtimeLabel;
      runtimeBadge.className = meta.offline ? 'badge badge-success' : 'badge badge-primary';

      pyRuntimeBtn.style.display = activeLang === 'python' ? 'inline-flex' : 'none';
      pyRuntimeBtn.textContent = pyMode === 'wasm' ? 'Runtime: Browser Pyodide WASM' : 'Runtime: Instant Sandbox';
      stdinCard.style.display = (activeLang === 'web' || activeLang === 'sql') ? 'none' : '';
      webFrame.style.display = activeLang === 'web' ? 'block' : 'none';
      outHeading.textContent = activeLang === 'web' ? 'Live HTML/CSS/JS Output & Console' : 'Console Output';
      telEngine.textContent = meta.runtimeLabel;
      syncGutter();
    };

    const persistCurrentDraft = () => {
      drafts[activeLang] = { code: codeEl.value, stdin: stdinEl.value };
      saveDrafts(drafts);
    };

    const runWebPreview = () => {
      const src = codeEl.value.trim();
      if (!src) {
        webFrame.srcdoc = '';
        terminalEl.innerHTML = '<div style="color:var(--muted);">Write HTML, CSS, or JavaScript and click Run Code to preview live.</div>';
        telEngine.textContent = 'Sandboxed Browser Frame';
        telStatus.textContent = 'Ready';
        telStatus.style.color = '';
        telTime.textContent = '-';
        telExit.textContent = '-';
        lastOutputText = '';
        return;
      }
      const t0 = performance.now();
      const bridge = `
        <script>
          (function(){
            const send = (lvl, args) => {
              try {
                parent.postMessage({ source: 'zcoer-web-cmp', lvl, text: Array.from(args).map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ') }, '*');
              } catch(e) {}
            };
            const origLog = console.log, origErr = console.error;
            console.log = function(){ send('log', arguments); origLog.apply(console, arguments); };
            console.error = function(){ send('error', arguments); origErr.apply(console, arguments); };
            window.onerror = function(msg, _s, ln){ send('error', ['Line ' + ln + ': ' + msg]); };
          })();
        <\/script>
      `;
      webFrame.style.display = 'block';
      terminalEl.innerHTML = '<div style="color:var(--muted);">Rendered live HTML/CSS/JS inside sandboxed frame above.</div>';
      webFrame.srcdoc = bridge + codeEl.value;
      telEngine.textContent = 'Sandboxed Browser Frame';
      telStatus.textContent = 'Rendered Live';
      telStatus.style.color = 'var(--success)';
      telTime.textContent = `${Math.max(1, Math.round(performance.now() - t0))} ms`;
      telExit.textContent = '0';
      lastOutputText = '[Live HTML/CSS/JS Preview Rendered]';
    };

    const selectLanguage = (nextLang) => {
      if (!LANGUAGES.some((l) => l.id === nextLang) || nextLang === activeLang) return;
      persistCurrentDraft();
      activeLang = nextLang;
      renderLangControls();
      loadActiveContent();
      if (activeLang === 'web') {
        runWebPreview();
      } else {
        webFrame.srcdoc = '';
        telStatus.textContent = 'Ready';
        telStatus.style.color = '';
        telTime.textContent = '-';
        telExit.textContent = '-';
        terminalEl.innerHTML = `<div style="color:var(--muted);">Write your ${esc(getLangMeta(activeLang).label)} program and click Run Code (Ctrl+Enter).</div>`;
        lastOutputText = '';
      }
      const u = new URL(global.location.href);
      u.searchParams.set('lang', activeLang);
      global.history.replaceState({}, '', u.toString());
    };

    const renderOutput = (res) => {
      telEngine.textContent = res.engine || '-';
      const ok = Number(res.exitCode) === 0;
      telStatus.textContent = ok ? 'Completed' : 'Error / Non-Zero';
      telStatus.style.color = ok ? 'var(--success)' : 'var(--danger)';
      telTime.textContent = typeof res.elapsedMs === 'number' ? `${res.elapsedMs} ms` : '-';
      telExit.textContent = String(res.exitCode ?? '-');

      const outStr = res.stdout || '';
      const errStr = res.stderr || '';
      lastOutputText = [outStr, errStr].filter(Boolean).join('\n');

      terminalEl.innerHTML = '';
      if (outStr) {
        const pre = document.createElement('div');
        pre.textContent = outStr;
        terminalEl.appendChild(pre);
      } else if (!errStr) {
        const muted = document.createElement('div');
        muted.style.color = 'var(--muted)';
        muted.textContent = '(Program completed with no stdout output)';
        terminalEl.appendChild(muted);
      }
      if (errStr) {
        const errBox = document.createElement('div');
        errBox.className = 'cmp-terminal-err';
        errBox.textContent = errStr;
        terminalEl.appendChild(errBox);
      }
    };

    global.addEventListener('message', (ev) => {
      if (!ev.data || ev.data.source !== 'zcoer-web-cmp' || activeLang !== 'web') return;
      const line = document.createElement('div');
      line.className = ev.data.lvl === 'error' ? 'cmp-terminal-err' : '';
      line.textContent = ev.data.text;
      terminalEl.appendChild(line);
      lastOutputText = terminalEl.textContent || '';
    });

    const handleRun = async () => {
      if (isRunning) return;
      persistCurrentDraft();

      if (!codeEl.value.trim()) {
        terminalEl.innerHTML = '<div class="cmp-terminal-err">Editor is empty. Write your code before running.</div>';
        codeEl.focus();
        return;
      }

      if (activeLang === 'web') {
        runWebPreview();
        return;
      }

      isRunning = true;
      runBtn.disabled = true;
      runBtn.textContent = activeLang === 'python' && pyMode === 'wasm'
        ? 'Loading / Running Pyodide...'
        : 'Compiling & Running...';
      telStatus.textContent = 'Running...';
      telStatus.style.color = 'var(--primary)';
      telTime.textContent = '...';
      telExit.textContent = '-';
      terminalEl.innerHTML = '<div style="color:var(--muted);">Executing program in zero-install sandbox...</div>';

      try {
        const res = await executeCode(activeLang, codeEl.value, stdinEl.value, pyMode);
        renderOutput(res);
      } catch (err) {
        renderOutput({
          engine: getLangMeta(activeLang).runtimeLabel,
          exitCode: 1,
          elapsedMs: 0,
          stdout: '',
          stderr: `${err && err.message ? err.message : 'Execution failed'}. Check internet connection for cloud compilers or switch to JavaScript / HTML / Python WASM.`
        });
      } finally {
        isRunning = false;
        runBtn.disabled = false;
        runBtn.innerHTML = `${ZCOER.icon('play', 14)} Run Code (Ctrl+Enter)`;
      }
    };

    const fromExp = params.get('fromExp') || '';
    const fromRepo = params.get('fromRepo') || '';
    if (fromRepo) {
      backExpLink.href = `simulation.html?repo=${encodeURIComponent(fromRepo)}`;
      backExpLink.style.display = 'inline-flex';
    } else if (fromExp) {
      backExpLink.href = `simulation.html?exp=${encodeURIComponent(fromExp)}`;
      backExpLink.style.display = 'inline-flex';
    }

    if (reportExpSel && ZCOER.experiments) {
      const exps = Object.values(ZCOER.experiments);
      reportExpSel.innerHTML = exps.map((e) => `<option value="${esc(e.id)}" ${e.id === fromExp ? 'selected' : ''}>${esc(e.title)}</option>`).join('');
    }

    runBtn.innerHTML = `${ZCOER.icon('play', 14)} Run Code (Ctrl+Enter)`;
    clearCodeBtn.innerHTML = `${ZCOER.icon('trash', 14)} Clear Editor`;
    dlBtn.innerHTML = `${ZCOER.icon('download', 14)} Download File`;
    copyOutBtn.innerHTML = `${ZCOER.icon('fileText', 13)} Copy`;
    clearOutBtn.innerHTML = `${ZCOER.icon('trash', 13)} Clear`;

    codeEl.addEventListener('input', () => { syncGutter(); persistCurrentDraft(); });
    codeEl.addEventListener('scroll', () => { gutterEl.scrollTop = codeEl.scrollTop; });
    stdinEl.addEventListener('input', persistCurrentDraft);

    codeEl.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleRun();
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        const start = codeEl.selectionStart;
        const end = codeEl.selectionEnd;
        const val = codeEl.value;
        if (e.shiftKey) {
          const lineStart = val.lastIndexOf('\n', start - 1) + 1;
          if (val.slice(lineStart, lineStart + 2) === '  ') {
            codeEl.value = val.slice(0, lineStart) + val.slice(lineStart + 2);
            codeEl.selectionStart = Math.max(lineStart, start - 2);
            codeEl.selectionEnd = Math.max(lineStart, end - 2);
          }
        } else {
          codeEl.value = val.slice(0, start) + '  ' + val.slice(end);
          codeEl.selectionStart = codeEl.selectionEnd = start + 2;
        }
        syncGutter();
        persistCurrentDraft();
      } else if (e.key === 'Enter') {
        const start = codeEl.selectionStart;
        const val = codeEl.value;
        const lineStart = val.lastIndexOf('\n', start - 1) + 1;
        const indentMatch = val.slice(lineStart, start).match(/^\s*/);
        const indent = indentMatch ? indentMatch[0] : '';
        if (indent) {
          e.preventDefault();
          const insert = '\n' + indent;
          codeEl.value = val.slice(0, start) + insert + val.slice(codeEl.selectionEnd);
          codeEl.selectionStart = codeEl.selectionEnd = start + insert.length;
          syncGutter();
          persistCurrentDraft();
        }
      }
    });

    langSel.addEventListener('change', (e) => selectLanguage(e.target.value));

    pyRuntimeBtn.addEventListener('click', () => {
      pyMode = pyMode === 'cloud' ? 'wasm' : 'cloud';
      pyRuntimeBtn.textContent = pyMode === 'wasm' ? 'Runtime: Browser Pyodide WASM' : 'Runtime: Instant Sandbox';
      pyRuntimeBtn.className = pyMode === 'wasm' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm';
      showToast(pyMode === 'wasm' ? 'Switched Python to Browser WASM (Pyodide)' : 'Switched Python to Instant Sandbox');
    });

    fontSel.addEventListener('change', (e) => {
      document.documentElement.style.setProperty('--cmp-font', e.target.value);
    });

    runBtn.addEventListener('click', handleRun);
    clearCodeBtn.addEventListener('click', () => {
      codeEl.value = '';
      stdinEl.value = '';
      delete drafts[activeLang];
      saveDrafts(drafts);
      syncGutter();
      if (activeLang === 'web') runWebPreview();
      else {
        terminalEl.innerHTML = `<div style="color:var(--muted);">Editor cleared. Write your ${esc(getLangMeta(activeLang).label)} program and click Run Code.</div>`;
        lastOutputText = '';
      }
      codeEl.focus();
      showToast('Editor cleared');
    });

    dlBtn.addEventListener('click', () => {
      const meta = getLangMeta(activeLang);
      const blob = new Blob([codeEl.value], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = meta.file;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`Downloaded ${meta.file}`);
    });

    copyOutBtn.addEventListener('click', () => {
      if (!lastOutputText) return;
      navigator.clipboard?.writeText(lastOutputText).then(() => showToast('Output copied')).catch(() => {});
    });
    clearOutBtn.addEventListener('click', () => {
      terminalEl.textContent = 'Console cleared.';
      lastOutputText = '';
    });

    wideBtn.addEventListener('click', () => {
      const isWide = wrapEl.classList.toggle('cmp-wide');
      wideBtn.className = isWide ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm';
      wideBtn.textContent = isWide ? 'Standard Width' : 'Wide View';
    });

    if (attachReportBtn) {
      attachReportBtn.addEventListener('click', () => {
        const expId = reportExpSel ? reportExpSel.value : '';
        if (!expId || !ZCOER.storage) return;
        const meta = getLangMeta(activeLang);
        const summaryOut = (lastOutputText || terminalEl.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 140) || 'Executed cleanly';
        const row = {
          Language: meta.label,
          Lines: codeEl.value.split('\n').length,
          Output: summaryOut,
          ExitCode: telExit.textContent || '0'
        };
        const updated = ZCOER.storage.addObservation(expId, row);
        if (ZCOER.cloud) ZCOER.cloud.syncObservation(expId, row, ZCOER.storage.getState().profile);
        showToast(`Logged compiler run to experiment (#${updated.length} rows)`);
      });
    }

    renderLangControls();
    loadActiveContent();
    if (activeLang === 'web' && codeEl.value.trim()) runWebPreview();
  });
})(window);
