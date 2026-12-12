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
    { id: 'c', label: 'C (GCC 13)', ext: '.c', file: 'main.c', comment: '//', runtimeLabel: 'Cloud GCC 13 (-lm)', offline: false, placeholder: 'Write your C program here (e.g., #include <stdio.h>\\nint main() { ... })' },
    { id: 'cpp', label: 'C++ 17 (G++)', ext: '.cpp', file: 'main.cpp', comment: '//', runtimeLabel: 'Cloud G++ 13 (STL)', offline: false, placeholder: 'Write your C++17 program here (e.g., #include <iostream>\\nint main() { ... })' },
    { id: 'python', label: 'Python 3', ext: '.py', file: 'main.py', comment: '#', runtimeLabel: 'Python 3.15 / Browser WASM', offline: true, placeholder: 'Write your Python 3 program here...' },
    { id: 'java', label: 'Java 21', ext: '.java', file: 'Main.java', comment: '//', runtimeLabel: 'OpenJDK 21 Sandbox', offline: false, placeholder: 'Write your Java program here (e.g., public class Main { public static void main(String[] args) { ... } })' },
    { id: 'javascript', label: 'JavaScript (ES23)', ext: '.js', file: 'main.js', comment: '//', runtimeLabel: 'Browser Web Worker (Offline)', offline: true, placeholder: 'Write JavaScript here (use console.log(...) and readline() for stdin)...' },
    { id: 'typescript', label: 'TypeScript 5.6', ext: '.ts', file: 'main.ts', comment: '//', runtimeLabel: 'Cloud TypeScript 5.6', offline: false, placeholder: 'Write your TypeScript program here...' },
    { id: 'sql', label: 'SQL (SQLite 3)', ext: '.sql', file: 'query.sql', comment: '--', runtimeLabel: 'SQLite 3.46 Engine', offline: false, placeholder: 'Write SQL statements here (CREATE TABLE, INSERT, SELECT)...' },
    { id: 'web', label: 'HTML / CSS / JS', ext: '.html', file: 'index.html', comment: '//', runtimeLabel: 'Sandboxed Live Preview (Offline)', offline: true, placeholder: 'Write HTML, <style> CSS, and <script> JS here and click Run Code to preview...' }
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
    const termInputEl = document.getElementById('cmpTermInput');
    const cursorPosEl = document.getElementById('cmpCursorPos');
    const shortcutsBtn = document.getElementById('cmpShortcutsBtn');
    const shortcutsModal = document.getElementById('cmpShortcutsModal');
    const shortcutsCloseBtn = document.getElementById('cmpShortcutsCloseBtn');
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

    const updateCursorPos = () => {
      if (!cursorPosEl) return;
      const pos = codeEl.selectionStart || 0;
      const before = codeEl.value.slice(0, pos);
      const lines = before.split('\n');
      const ln = lines.length;
      const col = lines[lines.length - 1].length + 1;
      const selLen = Math.max(0, (codeEl.selectionEnd || 0) - pos);
      cursorPosEl.textContent = selLen ? `Ln ${ln}, Col ${col} (${selLen} selected)` : `Ln ${ln}, Col ${col}`;
    };

    const syncGutter = () => {
      const lines = Math.max(1, codeEl.value.split('\n').length);
      const arr = [];
      for (let i = 1; i <= lines; i++) arr.push(i);
      gutterEl.textContent = arr.join('\n');
      gutterEl.scrollTop = codeEl.scrollTop;
      updateCursorPos();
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
      outHeading.textContent = activeLang === 'web' ? 'Live HTML/CSS/JS Preview & Terminal' : 'Integrated Terminal';
      telEngine.textContent = meta.runtimeLabel;
      syncGutter();
    };

    const appendTerm = (text, cls = '') => {
      if (!terminalEl) return;
      const d = document.createElement('div');
      if (cls) d.className = cls;
      d.textContent = text;
      terminalEl.appendChild(d);
      terminalEl.scrollTop = terminalEl.scrollHeight;
      lastOutputText = terminalEl.textContent || '';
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

      if (res._appendMode) {
        if (outStr) appendTerm(outStr);
        else if (!errStr) appendTerm('(Program completed with no stdout output)', 'cmp-term-sys');
        if (errStr) appendTerm(errStr, 'cmp-terminal-err');
        return;
      }

      lastOutputText = [outStr, errStr].filter(Boolean).join('\n');
      terminalEl.innerHTML = '';
      if (outStr) {
        const pre = document.createElement('div');
        pre.textContent = outStr;
        terminalEl.appendChild(pre);
      } else if (!errStr) {
        const muted = document.createElement('div');
        muted.className = 'cmp-term-sys';
        muted.textContent = '(Program completed with no stdout output)';
        terminalEl.appendChild(muted);
      }
      if (errStr) {
        const errBox = document.createElement('div');
        errBox.className = 'cmp-terminal-err';
        errBox.textContent = errStr;
        terminalEl.appendChild(errBox);
      }
      terminalEl.scrollTop = terminalEl.scrollHeight;
    };

    global.addEventListener('message', (ev) => {
      if (!ev.data || ev.data.source !== 'zcoer-web-cmp' || activeLang !== 'web') return;
      const line = document.createElement('div');
      line.className = ev.data.lvl === 'error' ? 'cmp-terminal-err' : '';
      line.textContent = ev.data.text;
      terminalEl.appendChild(line);
      lastOutputText = terminalEl.textContent || '';
    });

    const handleRun = async (appendMode = false) => {
      if (isRunning) return;
      persistCurrentDraft();

      if (!codeEl.value.trim()) {
        if (appendMode) appendTerm('Editor is empty. Write your code before running.', 'cmp-terminal-err');
        else terminalEl.innerHTML = '<div class="cmp-terminal-err">Editor is empty. Write your code before running.</div>';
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
      if (appendMode) appendTerm(`Executing ${getLangMeta(activeLang).file}...`, 'cmp-term-sys');
      else terminalEl.innerHTML = '<div class="cmp-term-sys">Executing program in zero-install sandbox...</div>';

      try {
        const res = await executeCode(activeLang, codeEl.value, stdinEl.value, pyMode);
        if (appendMode) res._appendMode = true;
        renderOutput(res);
      } catch (err) {
        renderOutput({
          _appendMode: appendMode,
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
    codeEl.addEventListener('keyup', updateCursorPos);
    codeEl.addEventListener('click', updateCursorPos);
    stdinEl.addEventListener('input', persistCurrentDraft);

    const downloadActiveFile = () => {
      const meta = getLangMeta(activeLang);
      const blob = new Blob([codeEl.value], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = meta.file;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`Downloaded ${meta.file}`);
    };

    // VS Code Line & Selection Helpers
    const getLineRange = (val, start, end) => {
      const lines = val.split('\n');
      let pos = 0, firstIdx = 0, lastIdx = lines.length - 1;
      for (let i = 0; i < lines.length; i++) {
        const lineEnd = pos + lines[i].length;
        if (start >= pos && start <= lineEnd) firstIdx = i;
        if (end >= pos && end <= lineEnd) { lastIdx = i; break; }
        pos = lineEnd + 1;
      }
      if (end > start && val[end - 1] === '\n' && lastIdx > firstIdx) lastIdx -= 1;
      return { lines, firstIdx, lastIdx };
    };

    const getLineStartOffset = (lines, idx) => {
      let off = 0;
      for (let i = 0; i < idx; i++) off += lines[i].length + 1;
      return off;
    };

    const toggleLineComment = () => {
      const val = codeEl.value;
      const start = codeEl.selectionStart, end = codeEl.selectionEnd;
      const { lines, firstIdx, lastIdx } = getLineRange(val, start, end);
      const token = getLangMeta(activeLang).comment || '//';
      const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const commentRe = new RegExp(`^(\\s*)${escaped}\\s?`);
      const targetLines = lines.slice(firstIdx, lastIdx + 1);
      const allCommented = targetLines.every((l) => !l.trim() || commentRe.test(l));

      let deltaStart = 0, deltaEnd = 0;
      for (let i = firstIdx; i <= lastIdx; i++) {
        if (!lines[i].trim() && targetLines.some((x) => x.trim())) continue;
        if (allCommented) {
          const m = lines[i].match(commentRe);
          if (m) {
            const removedLen = m[0].length - m[1].length;
            lines[i] = m[1] + lines[i].slice(m[0].length);
            if (i === firstIdx) deltaStart -= removedLen;
            deltaEnd -= removedLen;
          }
        } else {
          const indentMatch = lines[i].match(/^(\s*)/);
          const indent = indentMatch ? indentMatch[1] : '';
          lines[i] = indent + token + ' ' + lines[i].slice(indent.length);
          const added = token.length + 1;
          if (i === firstIdx) deltaStart += added;
          deltaEnd += added;
        }
      }
      codeEl.value = lines.join('\n');
      codeEl.selectionStart = Math.max(0, start + deltaStart);
      codeEl.selectionEnd = Math.max(codeEl.selectionStart, end + deltaEnd);
      syncGutter();
      persistCurrentDraft();
    };

    const moveSelectedLines = (dir) => {
      const val = codeEl.value;
      const start = codeEl.selectionStart, end = codeEl.selectionEnd;
      const { lines, firstIdx, lastIdx } = getLineRange(val, start, end);
      if (dir < 0 && firstIdx === 0) return;
      if (dir > 0 && lastIdx >= lines.length - 1) return;
      if (dir < 0) {
        const swap = lines[firstIdx - 1];
        lines.splice(firstIdx - 1, 1);
        lines.splice(lastIdx, 0, swap);
        const shift = swap.length + 1;
        codeEl.value = lines.join('\n');
        codeEl.selectionStart = Math.max(0, start - shift);
        codeEl.selectionEnd = Math.max(0, end - shift);
      } else {
        const swap = lines[lastIdx + 1];
        lines.splice(lastIdx + 1, 1);
        lines.splice(firstIdx, 0, swap);
        const shift = swap.length + 1;
        codeEl.value = lines.join('\n');
        codeEl.selectionStart = start + shift;
        codeEl.selectionEnd = end + shift;
      }
      syncGutter();
      persistCurrentDraft();
    };

    const duplicateSelectedLines = (dir) => {
      const val = codeEl.value;
      const start = codeEl.selectionStart, end = codeEl.selectionEnd;
      const { lines, firstIdx, lastIdx } = getLineRange(val, start, end);
      const block = lines.slice(firstIdx, lastIdx + 1);
      const addedLen = block.join('\n').length + 1;
      lines.splice(dir > 0 ? lastIdx + 1 : firstIdx, 0, ...block);
      codeEl.value = lines.join('\n');
      if (dir > 0) {
        codeEl.selectionStart = start + addedLen;
        codeEl.selectionEnd = end + addedLen;
      } else {
        codeEl.selectionStart = start;
        codeEl.selectionEnd = end;
      }
      syncGutter();
      persistCurrentDraft();
    };

    const deleteSelectedLines = () => {
      const val = codeEl.value;
      const start = codeEl.selectionStart, end = codeEl.selectionEnd;
      const { lines, firstIdx, lastIdx } = getLineRange(val, start, end);
      lines.splice(firstIdx, lastIdx - firstIdx + 1);
      if (!lines.length) lines.push('');
      const targetIdx = Math.min(firstIdx, lines.length - 1);
      const nextPos = getLineStartOffset(lines, targetIdx);
      codeEl.value = lines.join('\n');
      codeEl.selectionStart = codeEl.selectionEnd = nextPos;
      syncGutter();
      persistCurrentDraft();
    };

    const selectCurrentLine = () => {
      const val = codeEl.value;
      const start = codeEl.selectionStart, end = codeEl.selectionEnd;
      const { lines, firstIdx, lastIdx } = getLineRange(val, start, end);
      const lineStart = getLineStartOffset(lines, firstIdx);
      let nextIdx = lastIdx;
      const curEndOfLast = getLineStartOffset(lines, lastIdx) + lines[lastIdx].length + (lastIdx < lines.length - 1 ? 1 : 0);
      if (start === lineStart && end >= curEndOfLast && lastIdx < lines.length - 1) nextIdx += 1;
      const newEnd = getLineStartOffset(lines, nextIdx) + lines[nextIdx].length + (nextIdx < lines.length - 1 ? 1 : 0);
      codeEl.selectionStart = lineStart;
      codeEl.selectionEnd = newEnd;
      updateCursorPos();
    };

    const selectWordOrNext = () => {
      const val = codeEl.value;
      let start = codeEl.selectionStart, end = codeEl.selectionEnd;
      if (start === end) {
        const isWord = (c) => /[A-Za-z0-9_$]/.test(c);
        while (start > 0 && isWord(val[start - 1])) start--;
        while (end < val.length && isWord(val[end])) end++;
        codeEl.selectionStart = start;
        codeEl.selectionEnd = end;
        updateCursorPos();
        return;
      }
      const term = val.slice(start, end);
      if (!term) return;
      let next = val.indexOf(term, end);
      if (next === -1) next = val.indexOf(term, 0);
      if (next !== -1) {
        codeEl.selectionStart = next;
        codeEl.selectionEnd = next + term.length;
        updateCursorPos();
        const approxLine = val.slice(0, next).split('\n').length;
        codeEl.scrollTop = Math.max(0, (approxLine - 5) * 21);
      }
    };

    const indentLines = (outdent) => {
      const val = codeEl.value;
      const start = codeEl.selectionStart, end = codeEl.selectionEnd;
      if (!outdent && start === end) {
        codeEl.value = val.slice(0, start) + '  ' + val.slice(end);
        codeEl.selectionStart = codeEl.selectionEnd = start + 2;
        syncGutter();
        persistCurrentDraft();
        return;
      }
      const { lines, firstIdx, lastIdx } = getLineRange(val, start, end);
      let deltaFirst = 0, deltaTotal = 0;
      for (let i = firstIdx; i <= lastIdx; i++) {
        if (outdent) {
          const rm = lines[i].startsWith('  ') ? 2 : (lines[i].startsWith(' ') || lines[i].startsWith('\t') ? 1 : 0);
          if (rm) {
            lines[i] = lines[i].slice(rm);
            if (i === firstIdx) deltaFirst -= rm;
            deltaTotal -= rm;
          }
        } else {
          lines[i] = '  ' + lines[i];
          if (i === firstIdx) deltaFirst += 2;
          deltaTotal += 2;
        }
      }
      codeEl.value = lines.join('\n');
      codeEl.selectionStart = Math.max(0, start + deltaFirst);
      codeEl.selectionEnd = Math.max(codeEl.selectionStart, end + deltaTotal);
      syncGutter();
      persistCurrentDraft();
    };

    const formatDocument = () => {
      const raw = codeEl.value;
      if (!raw.trim()) return;
      const lines = raw.replace(/\r/g, '').split('\n');
      let level = 0;
      const formatted = lines.map((line) => {
        const trimmed = line.trim();
        if (!trimmed) return '';
        if (activeLang === 'c' || activeLang === 'cpp' || activeLang === 'java' || activeLang === 'javascript' || activeLang === 'typescript') {
          if (/^[}\])]/.test(trimmed)) level = Math.max(0, level - 1);
          const out = '  '.repeat(level) + trimmed;
          const opens = (trimmed.match(/{/g) || []).length;
          const closes = (trimmed.match(/}/g) || []).length;
          level = Math.max(0, level + opens - (trimmed.startsWith('}') ? Math.max(0, closes - 1) : closes));
          return out;
        }
        return line.replace(/\s+$/g, '');
      });
      codeEl.value = formatted.join('\n');
      syncGutter();
      persistCurrentDraft();
      showToast('Formatted document (Alt+Shift+F)');
    };

    const PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'" };

    codeEl.addEventListener('keydown', (e) => {
      const mod = e.ctrlKey || e.metaKey;
      const keyLower = String(e.key || '').toLowerCase();

      if ((mod && e.key === 'Enter') || e.key === 'F5') {
        e.preventDefault();
        handleRun();
        return;
      }
      if (mod && !e.shiftKey && !e.altKey && keyLower === 's') {
        e.preventDefault();
        persistCurrentDraft();
        downloadActiveFile();
        return;
      }
      if (mod && !e.altKey && (e.key === '/' || e.code === 'Slash')) {
        e.preventDefault();
        toggleLineComment();
        return;
      }
      if (e.altKey && !mod && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        if (e.shiftKey) duplicateSelectedLines(e.key === 'ArrowUp' ? -1 : 1);
        else moveSelectedLines(e.key === 'ArrowUp' ? -1 : 1);
        return;
      }
      if (mod && e.shiftKey && !e.altKey && keyLower === 'k') {
        e.preventDefault();
        deleteSelectedLines();
        return;
      }
      if (mod && !e.shiftKey && !e.altKey && keyLower === 'd') {
        e.preventDefault();
        selectWordOrNext();
        return;
      }
      if (mod && !e.shiftKey && !e.altKey && keyLower === 'l') {
        e.preventDefault();
        selectCurrentLine();
        return;
      }
      if (e.altKey && e.shiftKey && keyLower === 'f') {
        e.preventDefault();
        formatDocument();
        return;
      }
      if (mod && !e.shiftKey && !e.altKey && (e.key === ']' || e.key === '[')) {
        e.preventDefault();
        indentLines(e.key === '[');
        return;
      }
      if (mod && !e.shiftKey && (e.key === '`' || e.code === 'Backquote' || keyLower === 'j')) {
        e.preventDefault();
        termInputEl?.focus();
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        indentLines(e.shiftKey);
        return;
      }
      if (e.key === 'Enter') {
        const start = codeEl.selectionStart;
        const end = codeEl.selectionEnd;
        const val = codeEl.value;
        const lineStart = val.lastIndexOf('\n', start - 1) + 1;
        const beforeCursor = val.slice(lineStart, start);
        const indentMatch = beforeCursor.match(/^\s*/);
        const baseIndent = indentMatch ? indentMatch[0] : '';
        const extraIndent = /[{:(]\s*$/.test(beforeCursor) ? '  ' : '';
        if (baseIndent || extraIndent) {
          e.preventDefault();
          const insert = '\n' + baseIndent + extraIndent;
          codeEl.value = val.slice(0, start) + insert + val.slice(end);
          codeEl.selectionStart = codeEl.selectionEnd = start + insert.length;
          syncGutter();
          persistCurrentDraft();
        }
        return;
      }
      if (!mod && !e.altKey && PAIRS[e.key]) {
        e.preventDefault();
        const start = codeEl.selectionStart, end = codeEl.selectionEnd;
        const val = codeEl.value;
        const close = PAIRS[e.key];
        if (start === end && val[start] === close && (e.key === '"' || e.key === "'")) {
          codeEl.selectionStart = codeEl.selectionEnd = start + 1;
        } else {
          const sel = val.slice(start, end);
          codeEl.value = val.slice(0, start) + e.key + sel + close + val.slice(end);
          codeEl.selectionStart = start + 1;
          codeEl.selectionEnd = end + 1;
          syncGutter();
          persistCurrentDraft();
        }
        return;
      }
      if (!mod && !e.altKey && (e.key === ')' || e.key === ']' || e.key === '}')) {
        const start = codeEl.selectionStart;
        if (start === codeEl.selectionEnd && codeEl.value[start] === e.key) {
          e.preventDefault();
          codeEl.selectionStart = codeEl.selectionEnd = start + 1;
          updateCursorPos();
          return;
        }
      }
      if (e.key === 'Backspace' && !mod && !e.altKey) {
        const start = codeEl.selectionStart;
        const val = codeEl.value;
        if (start > 0 && start === codeEl.selectionEnd && PAIRS[val[start - 1]] === val[start]) {
          e.preventDefault();
          codeEl.value = val.slice(0, start - 1) + val.slice(start + 1);
          codeEl.selectionStart = codeEl.selectionEnd = start - 1;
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

    runBtn.addEventListener('click', () => handleRun(false));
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

    dlBtn.addEventListener('click', downloadActiveFile);

    if (shortcutsBtn && shortcutsModal) {
      shortcutsBtn.addEventListener('click', () => shortcutsModal.classList.add('open'));
      shortcutsCloseBtn?.addEventListener('click', () => shortcutsModal.classList.remove('open'));
      shortcutsModal.addEventListener('click', (e) => {
        if (e.target === shortcutsModal) shortcutsModal.classList.remove('open');
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && shortcutsModal?.classList.contains('open')) {
        shortcutsModal.classList.remove('open');
      } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === '`' || e.code === 'Backquote' || String(e.key || '').toLowerCase() === 'j')) {
        if (document.activeElement !== codeEl && document.activeElement !== termInputEl) {
          e.preventDefault();
          termInputEl?.focus();
        }
      }
    });

    // Interactive Integrated Terminal Shell
    const SHELL_CMDS = ['help', 'run', 'gcc', 'g++', 'python', 'python3', 'py', 'javac', 'java', 'node', 'tsc', 'sqlite3', 'ls', 'cat', 'lang', 'clear', 'cls', 'pwd', 'whoami', 'echo', 'date', 'shortcuts'];
    const cmdHistory = [];
    let historyPos = -1;

    const runShellCommand = async (rawCmd) => {
      const cmdLine = String(rawCmd || '').trim();
      if (!cmdLine) return;
      cmdHistory.push(cmdLine);
      historyPos = cmdHistory.length;
      appendTerm(`student@zcoer-lab:~$ ${cmdLine}`, 'cmp-term-cmd');

      const parts = cmdLine.split(/\s+/);
      const bin = parts[0].toLowerCase();
      const rest = parts.slice(1).join(' ');

      if (bin === 'clear' || bin === 'cls') {
        terminalEl.innerHTML = '';
        lastOutputText = '';
        return;
      }
      if (bin === 'help') {
        appendTerm(
          'Available ZCOER Terminal commands:\n' +
          '  run | ./a.out           Execute current editor file\n' +
          '  gcc / g++               Compile & run C / C++ editor program\n' +
          '  python / python3 / py   Run Python 3 editor program\n' +
          '  javac / java            Compile & run Main.java\n' +
          '  node                    Execute JavaScript Worker\n' +
          '  tsc                     Compile & run TypeScript\n' +
          '  sqlite3                 Execute SQLite 3 query.sql\n' +
          '  lang <id>               Switch language (c, cpp, python, java, javascript, typescript, sql, web)\n' +
          '  ls | cat [file]         List workspace files or print current source\n' +
          '  pwd | whoami | date     Print session environment info\n' +
          '  shortcuts | clear       Open VS Code shortcut reference or clear screen',
          'cmp-term-sys'
        );
        return;
      }
      if (bin === 'pwd') { appendTerm('/home/zcoer/practical-workspace'); return; }
      if (bin === 'whoami') { appendTerm('student@zcoer-pune (Browser Zero-Install Sandbox)'); return; }
      if (bin === 'date') { appendTerm(new Date().toLocaleString()); return; }
      if (bin === 'echo') { appendTerm(rest); return; }
      if (bin === 'shortcuts') { shortcutsModal?.classList.add('open'); return; }
      if (bin === 'ls') {
        const list = LANGUAGES.map((l) => (l.id === activeLang ? `* ${l.file}` : `  ${l.file}`)).join('   ');
        appendTerm(list);
        return;
      }
      if (bin === 'cat') {
        const reqFile = rest.trim();
        const found = reqFile ? LANGUAGES.find((l) => l.file.toLowerCase() === reqFile.toLowerCase()) : getLangMeta(activeLang);
        if (!found) { appendTerm(`cat: ${reqFile}: No such workspace file`, 'cmp-terminal-err'); return; }
        const content = found.id === activeLang ? codeEl.value : ((drafts[found.id] && drafts[found.id].code) || '');
        appendTerm(content || `(${found.file} is currently empty)`, content ? '' : 'cmp-term-sys');
        return;
      }
      if (bin === 'lang') {
        const target = rest.trim().toLowerCase();
        if (!LANGUAGES.some((l) => l.id === target)) {
          appendTerm(`Usage: lang <${LANGUAGES.map((l) => l.id).join('|')}>`, 'cmp-terminal-err');
          return;
        }
        selectLanguage(target);
        appendTerm(`Switched workspace language to ${getLangMeta(target).label} (${getLangMeta(target).file})`, 'cmp-term-sys');
        return;
      }

      const COMPILER_MAP = {
        run: activeLang, './a.out': activeLang, 'a.out': activeLang,
        gcc: 'c', cc: 'c', 'g++': 'cpp',
        python: 'python', python3: 'python', py: 'python',
        javac: 'java', java: 'java',
        node: 'javascript', tsc: 'typescript', sqlite3: 'sql'
      };
      if (COMPILER_MAP[bin]) {
        const targetLang = COMPILER_MAP[bin];
        if (targetLang !== activeLang) selectLanguage(targetLang);
        await handleRun(true);
        return;
      }

      appendTerm(`bash: ${bin}: command not found. Type 'help' to list built-in compiler commands.`, 'cmp-terminal-err');
    };

    if (termInputEl) {
      termInputEl.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && (e.key === '`' || e.code === 'Backquote' || String(e.key || '').toLowerCase() === 'j')) {
          e.preventDefault();
          codeEl.focus();
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          const v = termInputEl.value;
          termInputEl.value = '';
          runShellCommand(v);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (cmdHistory.length) {
            historyPos = Math.max(0, historyPos - 1);
            termInputEl.value = cmdHistory[historyPos] || '';
          }
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (historyPos < cmdHistory.length - 1) {
            historyPos += 1;
            termInputEl.value = cmdHistory[historyPos] || '';
          } else {
            historyPos = cmdHistory.length;
            termInputEl.value = '';
          }
        } else if (e.key === 'Tab') {
          e.preventDefault();
          const cur = termInputEl.value.trim().toLowerCase();
          if (!cur) return;
          const allMatches = SHELL_CMDS.concat(LANGUAGES.map((l) => l.file));
          const hit = allMatches.find((m) => m.toLowerCase().startsWith(cur));
          if (hit) termInputEl.value = hit + ' ';
        }
      });
    }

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
