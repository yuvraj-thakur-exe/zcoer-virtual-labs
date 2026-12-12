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
    const termPromptEl = document.getElementById('cmpTermPrompt');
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

    // Interactive Integrated Terminal Shell with Virtual Workspace FS & Manual Commands
    const VFS_KEY = 'zcoer_compiler_vfs_v1';
    const SHELL_CMDS = [
      'help', 'run', 'gcc', 'g++', 'python', 'python3', 'py', 'javac', 'java', 'node', 'tsc', 'sqlite3',
      'ls', 'cd', 'pwd', 'mkdir', 'rmdir', 'touch', 'cat', 'echo', 'cp', 'mv', 'rm', 'head', 'tail',
      'wc', 'grep', 'sort', 'open', 'code', 'lang', 'calc', 'expr', 'which', 'uname', 'whoami', 'id',
      'env', 'date', 'history', 'shortcuts', 'clear', 'cls'
    ];
    const cmdHistory = [];
    let historyPos = -1;

    function loadVfs() {
      try {
        const raw = global.localStorage.getItem(VFS_KEY);
        if (raw) {
          const p = JSON.parse(raw);
          return {
            dirs: p.dirs && typeof p.dirs === 'object' ? p.dirs : { '~': true },
            files: p.files && typeof p.files === 'object' ? p.files : {},
            bins: p.bins && typeof p.bins === 'object' ? p.bins : {}
          };
        }
      } catch {}
      return { dirs: { '~': true }, files: {}, bins: {} };
    }
    const vfs = loadVfs();
    const saveVfs = () => { try { global.localStorage.setItem(VFS_KEY, JSON.stringify(vfs)); } catch {} };
    let cwd = '~';

    const updatePromptLabel = () => {
      if (termPromptEl) termPromptEl.textContent = `student@zcoer-lab:${cwd}$`;
    };

    const normalizeVfsPath = (rawPath) => {
      let s = String(rawPath || '').trim();
      if (!s || s === '~') return '~';
      if (s === '/home/zcoer/practical-workspace') return '~';
      if (s.startsWith('/home/zcoer/practical-workspace/')) s = '~/' + s.slice(32);
      const baseParts = s.startsWith('~/') ? ['~'] : (s.startsWith('/') ? ['~'] : cwd.split('/'));
      const segs = (s.startsWith('~/') ? s.slice(2) : (s.startsWith('/') ? s.slice(1) : s)).split('/');
      for (const seg of segs) {
        if (!seg || seg === '.') continue;
        if (seg === '..') { if (baseParts.length > 1) baseParts.pop(); }
        else baseParts.push(seg);
      }
      return baseParts.join('/');
    };

    const splitParentBase = (vPath) => {
      const idx = vPath.lastIndexOf('/');
      return idx < 0 ? { parent: '~', name: vPath } : { parent: vPath.slice(0, idx), name: vPath.slice(idx + 1) };
    };

    const readVfsFile = (rawPath) => {
      const vp = normalizeVfsPath(rawPath);
      if (vp.startsWith('~/') && vp.lastIndexOf('/') === 1) {
        const fname = vp.slice(2);
        const editorMeta = LANGUAGES.find((l) => l.file === fname);
        if (editorMeta) {
          return { exists: true, vPath: vp, editorMeta, content: editorMeta.id === activeLang ? codeEl.value : ((drafts[editorMeta.id] && drafts[editorMeta.id].code) || '') };
        }
      }
      if (Object.prototype.hasOwnProperty.call(vfs.files, vp)) {
        return { exists: true, vPath: vp, editorMeta: null, content: vfs.files[vp] };
      }
      return { exists: false, vPath: vp, editorMeta: null, content: '' };
    };

    const writeVfsFile = (rawPath, content, append = false) => {
      const vp = normalizeVfsPath(rawPath);
      const { parent } = splitParentBase(vp);
      if (!vfs.dirs[parent]) return { ok: false, error: `No such directory: ${parent}` };
      if (vp.startsWith('~/') && vp.lastIndexOf('/') === 1) {
        const fname = vp.slice(2);
        const editorMeta = LANGUAGES.find((l) => l.file === fname);
        if (editorMeta) {
          const prev = editorMeta.id === activeLang ? codeEl.value : ((drafts[editorMeta.id] && drafts[editorMeta.id].code) || '');
          const next = append ? prev + content : content;
          drafts[editorMeta.id] = { code: next, stdin: (drafts[editorMeta.id] && drafts[editorMeta.id].stdin) || '' };
          saveDrafts(drafts);
          if (editorMeta.id === activeLang) { codeEl.value = next; syncGutter(); }
          return { ok: true, vPath: vp };
        }
      }
      vfs.files[vp] = append ? ((vfs.files[vp] || '') + content) : content;
      saveVfs();
      return { ok: true, vPath: vp };
    };

    const listDirEntries = (dirPath) => {
      const dp = normalizeVfsPath(dirPath || cwd);
      if (!vfs.dirs[dp]) return null;
      const items = [];
      Object.keys(vfs.dirs).forEach((d) => {
        if (d !== dp && splitParentBase(d).parent === dp) items.push({ name: splitParentBase(d).name + '/', type: 'dir', vPath: d });
      });
      if (dp === '~') {
        LANGUAGES.forEach((l) => items.push({ name: l.file, type: 'editor', lang: l.id, active: l.id === activeLang, vPath: `~/${l.file}` }));
      }
      Object.keys(vfs.files).forEach((f) => {
        if (splitParentBase(f).parent === dp) items.push({ name: splitParentBase(f).name, type: 'file', vPath: f });
      });
      Object.keys(vfs.bins).forEach((b) => {
        if (splitParentBase(b).parent === dp) items.push({ name: splitParentBase(b).name + '*', type: 'bin', vPath: b });
      });
      return items;
    };

    const splitShellChain = (line) => {
      const steps = [];
      let cur = '', quote = '', escNext = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (escNext) { cur += ch; escNext = false; continue; }
        if (ch === '\\' && quote !== "'") { escNext = true; cur += ch; continue; }
        if (quote) {
          if (ch === quote) quote = '';
          cur += ch;
          continue;
        }
        if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
        if (ch === '&' && line[i + 1] === '&') {
          if (cur.trim()) steps.push({ cmd: cur.trim(), op: '&&' });
          cur = ''; i++;
          continue;
        }
        if (ch === ';') {
          if (cur.trim()) steps.push({ cmd: cur.trim(), op: ';' });
          cur = '';
          continue;
        }
        cur += ch;
      }
      if (cur.trim()) steps.push({ cmd: cur.trim(), op: '' });
      return steps;
    };

    const tokenizeCommand = (cmdStr) => {
      const tokens = [];
      let cur = '', quote = '', hadToken = false;
      for (let i = 0; i < cmdStr.length; i++) {
        const ch = cmdStr[i];
        if (ch === '\\' && quote !== "'" && i + 1 < cmdStr.length) {
          const nxt = cmdStr[++i];
          cur += nxt === 'n' ? '\n' : (nxt === 't' ? '\t' : nxt);
          hadToken = true;
          continue;
        }
        if (quote) {
          if (ch === quote) quote = '';
          else cur += ch;
          hadToken = true;
          continue;
        }
        if (ch === '"' || ch === "'") { quote = ch; hadToken = true; continue; }
        if ((ch === '|' || ch === '>' || ch === '<')) {
          if (hadToken) { tokens.push(cur); cur = ''; hadToken = false; }
          if (ch === '>' && cmdStr[i + 1] === '>') { tokens.push('>>'); i++; }
          else tokens.push(ch);
          continue;
        }
        if (/\s/.test(ch)) {
          if (hadToken) { tokens.push(cur); cur = ''; hadToken = false; }
          continue;
        }
        cur += ch;
        hadToken = true;
      }
      if (hadToken) tokens.push(cur);
      return tokens;
    };

    const applyFilterPipe = (text, pipeCmdTokens) => {
      if (!pipeCmdTokens.length) return { out: text, err: '', exit: 0 };
      const bin = pipeCmdTokens[0].toLowerCase();
      const args = pipeCmdTokens.slice(1);
      const lines = String(text || '').replace(/\r/g, '').split('\n');
      if (lines.length && lines[lines.length - 1] === '') lines.pop();

      if (bin === 'grep') {
        const flags = args.filter((a) => a.startsWith('-')).join('');
        const pat = args.find((a) => !a.startsWith('-')) || '';
        const re = new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags.includes('i') ? 'i' : '');
        const matched = [];
        lines.forEach((l, i) => {
          if (re.test(l)) matched.push(flags.includes('n') ? `${i + 1}:${l}` : l);
        });
        return { out: matched.join('\n'), err: '', exit: matched.length ? 0 : 1 };
      }
      if (bin === 'wc') {
        const f = args.join('');
        const words = String(text || '').trim() ? String(text).trim().split(/\s+/).length : 0;
        if (f.includes('l')) return { out: String(lines.length), err: '', exit: 0 };
        if (f.includes('w')) return { out: String(words), err: '', exit: 0 };
        if (f.includes('c')) return { out: String(String(text || '').length), err: '', exit: 0 };
        return { out: `  ${lines.length}   ${words}  ${String(text || '').length}`, err: '', exit: 0 };
      }
      if (bin === 'head') {
        const nIdx = args.indexOf('-n');
        const count = nIdx >= 0 ? (parseInt(args[nIdx + 1], 10) || 10) : 10;
        return { out: lines.slice(0, count).join('\n'), err: '', exit: 0 };
      }
      if (bin === 'tail') {
        const nIdx = args.indexOf('-n');
        const count = nIdx >= 0 ? (parseInt(args[nIdx + 1], 10) || 10) : 10;
        return { out: lines.slice(-count).join('\n'), err: '', exit: 0 };
      }
      if (bin === 'sort') {
        const desc = args.includes('-r');
        const sorted = [...lines].sort((a, b) => desc ? b.localeCompare(a) : a.localeCompare(b));
        return { out: sorted.join('\n'), err: '', exit: 0 };
      }
      return { out: '', err: `pipe '${bin}' unsupported (use grep, wc, head, tail, sort)`, exit: 127 };
    };

    const runDirectCodeAndReport = async (langId, sourceCode, stdinText) => {
      if (langId === 'web') {
        selectLanguage('web');
        codeEl.value = sourceCode;
        syncGutter();
        persistCurrentDraft();
        runWebPreview();
        return { stdout: '[HTML/CSS/JS live preview updated]', stderr: '', exitCode: 0 };
      }
      telStatus.textContent = 'Running...';
      telStatus.style.color = 'var(--primary)';
      telTime.textContent = '...';
      telExit.textContent = '-';
      const res = await executeCode(langId, sourceCode, stdinText, pyMode);
      telEngine.textContent = res.engine || langId;
      const ok = Number(res.exitCode) === 0;
      telStatus.textContent = ok ? 'Completed' : 'Error / Non-Zero';
      telStatus.style.color = ok ? 'var(--success)' : 'var(--danger)';
      telTime.textContent = typeof res.elapsedMs === 'number' ? `${res.elapsedMs} ms` : '-';
      telExit.textContent = String(res.exitCode ?? '-');
      return res;
    };

    const execSingleStatement = async (stmtStr) => {
      const rawTokens = tokenizeCommand(stmtStr);
      if (!rawTokens.length) return 0;

      // Parse pipes & I/O redirections
      const segments = [];
      let curSeg = [];
      for (const tok of rawTokens) {
        if (tok === '|') { segments.push(curSeg); curSeg = []; }
        else curSeg.push(tok);
      }
      segments.push(curSeg);

      const mainTokens = segments[0];
      let outFile = '', outAppend = false, inFile = '';
      const cleanArgs = [];
      for (let i = 0; i < mainTokens.length; i++) {
        const t = mainTokens[i];
        if ((t === '>' || t === '>>') && i + 1 < mainTokens.length) {
          outAppend = t === '>>';
          outFile = mainTokens[++i];
        } else if (t === '<' && i + 1 < mainTokens.length) {
          inFile = mainTokens[++i];
        } else {
          cleanArgs.push(t);
        }
      }
      // Also support redirection on last pipe segment
      if (segments.length > 1) {
        const last = segments[segments.length - 1];
        const filteredLast = [];
        for (let i = 0; i < last.length; i++) {
          if ((last[i] === '>' || last[i] === '>>') && i + 1 < last.length) {
            outAppend = last[i] === '>>';
            outFile = last[++i];
          } else {
            filteredLast.push(last[i]);
          }
        }
        segments[segments.length - 1] = filteredLast;
      }

      if (!cleanArgs.length) return 0;
      const binRaw = cleanArgs[0];
      const bin = binRaw.toLowerCase();
      const args = cleanArgs.slice(1);

      let stdinOverride = stdinEl.value;
      if (inFile) {
        const r = readVfsFile(inFile);
        if (!r.exists) { appendTerm(`bash: ${inFile}: No such file or directory`, 'cmp-terminal-err'); return 1; }
        stdinOverride = r.content;
      }

      let outText = '';
      let errText = '';
      let exitCode = 0;
      let suppressEmit = false;

      if (bin === 'clear' || bin === 'cls') {
        terminalEl.innerHTML = '';
        lastOutputText = '';
        return 0;
      }
      if (bin === 'help') {
        outText =
          'ZCOER Manual Terminal — Supported Commands & Workspace Shell:\n' +
          '  Compilers & Evaluators:\n' +
          '    run [file]                   Compile & run active file (or specified file)\n' +
          '    gcc [file.c] [-o bin]        Compile C source (creates ./bin or ./a.out); chain with && ./bin\n' +
          '    g++ [file.cpp] [-o bin]      Compile C++17 source; chain with && ./bin\n' +
          '    python|python3|py [-c CODE]  Run inline Python (-c "...") or workspace .py file\n' +
          '    node [-e CODE | file.js]     Run inline JavaScript (-e "...") or workspace .js file\n' +
          '    javac <file.java> / java     Compile or run Java 21 program\n' +
          '    tsc [file.ts] / sqlite3      TypeScript or SQLite 3 (sqlite3 "SELECT ...")\n' +
          '  Manual Shell & Virtual Filesystem (~ = /home/zcoer/practical-workspace):\n' +
          '    ls [-la] | pwd | cd <dir> | mkdir <dir> | rmdir <dir> | touch <file>\n' +
          '    cat <file> | head [-n N] | tail [-n N] | wc [-lwc] | grep <pat> | sort\n' +
          '    echo "..." [> f | >> f] | cp | mv | rm [-rf] | open <file> | lang <id>\n' +
          '    calc <expr> | expr | which | whoami | uname | date | history | clear\n' +
          '  Chaining & Redirection: cmd1 && cmd2, cmd1 ; cmd2, < stdin_file, > file, | grep/wc/head';
        appendTerm(outText, 'cmp-term-sys');
        return 0;
      }
      if (bin === 'shortcuts') { shortcutsModal?.classList.add('open'); return 0; }
      if (bin === 'pwd') {
        outText = cwd === '~' ? '/home/zcoer/practical-workspace' : `/home/zcoer/practical-workspace/${cwd.slice(2)}`;
      } else if (bin === 'whoami') {
        outText = 'student';
      } else if (bin === 'id') {
        outText = 'uid=1000(student) gid=1000(zcoer-lab) groups=1000(zcoer-lab)';
      } else if (bin === 'uname') {
        outText = args.includes('-a') ? 'Linux zcoer-sandbox 6.8.0-wasm #1 SMP x86_64 ZCOER-WebOS GNU/Linux' : 'Linux';
      } else if (bin === 'env') {
        outText = `USER=student\nHOME=/home/zcoer/practical-workspace\nPWD=${cwd}\nLANG=en_US.UTF-8\nACTIVE_FILE=${getLangMeta(activeLang).file}`;
      } else if (bin === 'date') {
        outText = new Date().toString();
      } else if (bin === 'history') {
        outText = cmdHistory.map((c, i) => `  ${String(i + 1).padStart(3, ' ')}  ${c}`).join('\n');
      } else if (bin === 'which') {
        const q = (args[0] || '').toLowerCase();
        if (!q) { errText = 'usage: which <command>'; exitCode = 1; }
        else if (SHELL_CMDS.includes(q)) outText = `/usr/bin/${q}`;
        else { errText = `${q} not found`; exitCode = 1; }
      } else if (bin === 'echo' || bin === 'printf') {
        const filteredArgs = (bin === 'echo' && args[0] === '-e') ? args.slice(1) : args;
        const expanded = filteredArgs.map((a) => a.replace(/\$USER\b/g, 'student').replace(/\$PWD\b/g, cwd === '~' ? '/home/zcoer/practical-workspace' : cwd));
        outText = expanded.join(bin === 'printf' ? '' : ' ');
      } else if (bin === 'calc' || bin === 'expr') {
        const exprStr = args.join(' ').trim();
        if (!exprStr || !/^[0-9+\-*/%().\s]+$/.test(exprStr)) {
          errText = `Invalid arithmetic expression: ${exprStr}`; exitCode = 1;
        } else {
          try { outText = String(Function(`"use strict"; return (${exprStr});`)()); }
          catch (e) { errText = e.message; exitCode = 1; }
        }
      } else if (bin === 'cd') {
        const target = normalizeVfsPath(args[0] || '~');
        if (!vfs.dirs[target]) { errText = `bash: cd: ${args[0]}: No such directory`; exitCode = 1; }
        else { cwd = target; updatePromptLabel(); suppressEmit = true; }
      } else if (bin === 'mkdir') {
        const targets = args.filter((a) => !a.startsWith('-'));
        if (!targets.length) { errText = 'mkdir: missing operand'; exitCode = 1; }
        for (const t of targets) {
          const vp = normalizeVfsPath(t);
          if (args.includes('-p')) {
            const parts = vp.split('/');
            let acc = parts[0];
            for (let i = 1; i < parts.length; i++) { acc += '/' + parts[i]; vfs.dirs[acc] = true; }
          } else {
            const { parent } = splitParentBase(vp);
            if (!vfs.dirs[parent]) { errText = `mkdir: cannot create directory '${t}': No such file or directory`; exitCode = 1; break; }
            vfs.dirs[vp] = true;
          }
        }
        saveVfs();
        suppressEmit = exitCode === 0;
      } else if (bin === 'rmdir') {
        const t = args[0];
        const vp = normalizeVfsPath(t);
        if (!t || vp === '~' || !vfs.dirs[vp]) { errText = `rmdir: failed to remove '${t || ''}': Invalid directory`; exitCode = 1; }
        else { delete vfs.dirs[vp]; saveVfs(); suppressEmit = true; }
      } else if (bin === 'touch') {
        const targets = args.filter((a) => !a.startsWith('-'));
        if (!targets.length) { errText = 'touch: missing file operand'; exitCode = 1; }
        for (const t of targets) {
          const existing = readVfsFile(t);
          if (!existing.exists) {
            const w = writeVfsFile(t, '', false);
            if (!w.ok) { errText = w.error; exitCode = 1; break; }
          }
        }
        suppressEmit = exitCode === 0;
      } else if (bin === 'ls') {
        const longFmt = args.some((a) => a.startsWith('-') && a.includes('l'));
        const targetDir = args.find((a) => !a.startsWith('-')) || cwd;
        const entries = listDirEntries(targetDir);
        if (!entries) { errText = `ls: cannot access '${targetDir}': No such file or directory`; exitCode = 1; }
        else if (longFmt) {
          outText = entries.map((e) => {
            const perm = e.type === 'dir' ? 'drwxr-xr-x' : (e.type === 'bin' ? '-rwxr-xr-x' : '-rw-r--r--');
            const sz = e.type === 'dir' ? 4096 : readVfsFile(e.vPath).content.length;
            return `${perm}  student  ${String(sz).padStart(6, ' ')}  ${e.name}${e.active ? '  (active)' : ''}`;
          }).join('\n');
        } else {
          outText = entries.map((e) => (e.active ? `*${e.name}` : e.name)).join('   ');
        }
      } else if (bin === 'cat') {
        if (!args.length) { errText = 'cat: missing file operand'; exitCode = 1; }
        else {
          const chunks = [];
          for (const f of args.filter((a) => !a.startsWith('-'))) {
            const r = readVfsFile(f);
            if (!r.exists) { errText = `cat: ${f}: No such file or directory`; exitCode = 1; break; }
            chunks.push(r.content);
          }
          outText = chunks.join('\n');
        }
      } else if (bin === 'head' || bin === 'tail' || bin === 'wc' || bin === 'grep' || bin === 'sort') {
        let nVal = 10;
        const nIdx = args.indexOf('-n');
        const files = [];
        for (let i = 0; i < args.length; i++) {
          if (args[i] === '-n' && i + 1 < args.length) { nVal = parseInt(args[++i], 10) || 10; }
          else if (!args[i].startsWith('-')) files.push(args[i]);
        }
        if (bin === 'grep') {
          const pat = files[0];
          const fname = files[1];
          if (!pat || !fname) { errText = 'usage: grep [-i|-n] <pattern> <file>'; exitCode = 1; }
          else {
            const r = readVfsFile(fname);
            if (!r.exists) { errText = `grep: ${fname}: No such file or directory`; exitCode = 1; }
            else {
              const res = applyFilterPipe(r.content, [bin, ...args.filter((a) => a.startsWith('-')), pat]);
              outText = res.out; exitCode = res.exit;
            }
          }
        } else {
          const fname = files[0];
          if (!fname) { errText = `${bin}: missing file operand`; exitCode = 1; }
          else {
            const r = readVfsFile(fname);
            if (!r.exists) { errText = `${bin}: ${fname}: No such file or directory`; exitCode = 1; }
            else {
              const pipeArgs = bin === 'head' || bin === 'tail' ? [bin, '-n', String(nVal)] : [bin, ...args.filter((a) => a.startsWith('-'))];
              const res = applyFilterPipe(r.content, pipeArgs);
              outText = res.out; exitCode = res.exit;
            }
          }
        }
      } else if (bin === 'cp' || bin === 'mv') {
        if (args.length < 2) { errText = `usage: ${bin} <source> <dest>`; exitCode = 1; }
        else {
          const src = readVfsFile(args[0]);
          if (!src.exists) { errText = `${bin}: cannot stat '${args[0]}': No such file or directory`; exitCode = 1; }
          else {
            const wr = writeVfsFile(args[1], src.content, false);
            if (!wr.ok) { errText = wr.error; exitCode = 1; }
            else if (bin === 'mv' && !src.editorMeta) { delete vfs.files[src.vPath]; saveVfs(); suppressEmit = true; }
            else suppressEmit = true;
          }
        }
      } else if (bin === 'rm') {
        const targets = args.filter((a) => !a.startsWith('-'));
        if (!targets.length) { errText = 'rm: missing operand'; exitCode = 1; }
        for (const t of targets) {
          const vp = normalizeVfsPath(t);
          if (vfs.files[vp] !== undefined) { delete vfs.files[vp]; saveVfs(); }
          else if (vfs.bins[vp]) { delete vfs.bins[vp]; saveVfs(); }
          else if (vfs.dirs[vp] && vp !== '~' && args.some((a) => a.includes('r'))) {
            Object.keys(vfs.files).forEach((k) => { if (k.startsWith(vp + '/')) delete vfs.files[k]; });
            Object.keys(vfs.dirs).forEach((k) => { if (k === vp || k.startsWith(vp + '/')) delete vfs.dirs[k]; });
            saveVfs();
          } else {
            errText = `rm: cannot remove '${t}': No such user file (or built-in language tab)`; exitCode = 1; break;
          }
        }
        suppressEmit = exitCode === 0;
      } else if (bin === 'open' || bin === 'code') {
        const fname = args[0];
        if (!fname) { errText = `usage: ${bin} <file>`; exitCode = 1; }
        else {
          const foundLang = LANGUAGES.find((l) => l.file.toLowerCase() === fname.toLowerCase());
          if (foundLang) {
            selectLanguage(foundLang.id);
            outText = `Opened ${foundLang.file} in editor.`;
          } else {
            const rf = readVfsFile(fname);
            if (!rf.exists) { errText = `${bin}: ${fname}: No such file`; exitCode = 1; }
            else {
              codeEl.value = rf.content;
              syncGutter();
              persistCurrentDraft();
              outText = `Loaded ${fname} into active editor buffer.`;
            }
          }
        }
      } else if (bin === 'lang') {
        const target = (args[0] || '').toLowerCase();
        if (!LANGUAGES.some((l) => l.id === target)) {
          errText = `Usage: lang <${LANGUAGES.map((l) => l.id).join('|')}>`; exitCode = 1;
        } else {
          selectLanguage(target);
          outText = `Switched workspace language to ${getLangMeta(target).label} (${getLangMeta(target).file})`;
        }
      } else if (bin === 'python' || bin === 'python3' || bin === 'py') {
        if (args[0] === '-V' || args[0] === '--version') {
          outText = pyMode === 'wasm' ? 'Python 3.12 (Pyodide Browser WASM)' : 'Python 3.15.2 (ZCOER Zero-Install Sandbox)';
        } else if (args[0] === '-c') {
          const snippet = args.slice(1).join(' ');
          if (!snippet) { errText = 'python: argument expected for -c option'; exitCode = 2; }
          else {
            const res = await runDirectCodeAndReport('python', snippet, stdinOverride);
            outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
          }
        } else {
          const fname = args.find((a) => !a.startsWith('-')) || 'main.py';
          const rf = readVfsFile(fname);
          if (!rf.exists) { errText = `python: can't open file '${fname}': No such file`; exitCode = 2; }
          else if (!rf.content.trim()) { errText = `python: '${fname}' is empty`; exitCode = 1; }
          else {
            if (activeLang !== 'python' && fname === 'main.py') selectLanguage('python');
            const res = await runDirectCodeAndReport('python', rf.content, stdinOverride);
            outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
          }
        }
      } else if (bin === 'node') {
        if (args[0] === '-v' || args[0] === '--version') {
          outText = 'v22.0.0 (Browser ES23 Web Worker)';
        } else if (args[0] === '-e' || args[0] === '-p') {
          const rawSnippet = args.slice(1).join(' ');
          const codeRun = args[0] === '-p' ? `console.log(${rawSnippet});` : rawSnippet;
          const res = await runDirectCodeAndReport('javascript', codeRun, stdinOverride);
          outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
        } else {
          const fname = args.find((a) => !a.startsWith('-')) || 'main.js';
          const rf = readVfsFile(fname);
          if (!rf.exists) { errText = `Error: Cannot find module '${fname}'`; exitCode = 1; }
          else if (!rf.content.trim()) { errText = `node: '${fname}' is empty`; exitCode = 1; }
          else {
            const res = await runDirectCodeAndReport('javascript', rf.content, stdinOverride);
            outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
          }
        }
      } else if (bin === 'gcc' || bin === 'cc' || bin === 'g++') {
        const isCpp = bin === 'g++';
        const langId = isCpp ? 'cpp' : 'c';
        let outName = 'a.out';
        let srcFile = isCpp ? 'main.cpp' : 'main.c';
        let explicitCompile = false;
        for (let i = 0; i < args.length; i++) {
          if (args[i] === '-o' && i + 1 < args.length) { outName = args[++i]; explicitCompile = true; }
          else if (!args[i].startsWith('-')) { srcFile = args[i]; explicitCompile = true; }
        }
        const rf = readVfsFile(srcFile);
        if (!rf.exists) { errText = `${bin}: error: ${srcFile}: No such file or directory`; exitCode = 1; }
        else if (!rf.content.trim()) { errText = `${bin}: fatal error: ${srcFile} is empty`; exitCode = 1; }
        else {
          const res = await runDirectCodeAndReport(langId, rf.content, stdinOverride);
          exitCode = Number(res.exitCode ?? 0);
          if (exitCode !== 0) {
            errText = res.stderr || `${bin}: compilation failed`;
          } else {
            const binVPath = normalizeVfsPath(outName);
            vfs.bins[binVPath] = { langId, srcFile, code: rf.content, updatedAt: Date.now() };
            saveVfs();
            if (explicitCompile) {
              outText = `Compiled ${srcFile} -> ${outName} (execute with ./${outName.replace(/^\.\//, '')})`;
            } else {
              outText = res.stdout || '';
              if (!outText && !res.stderr) suppressEmit = false;
            }
            if (res.stderr) errText = res.stderr;
          }
        }
      } else if (bin === 'javac') {
        const srcFile = args.find((a) => !a.startsWith('-')) || 'Main.java';
        const rf = readVfsFile(srcFile);
        if (!rf.exists || !rf.content.trim()) { errText = `javac: file not found or empty: ${srcFile}`; exitCode = 1; }
        else {
          const res = await runDirectCodeAndReport('java', rf.content, stdinOverride);
          exitCode = Number(res.exitCode ?? 0);
          if (exitCode !== 0) errText = res.stderr || 'javac: compilation failed';
          else {
            const clsMatch = rf.content.match(/\b(?:public\s+)?class\s+([A-Za-z_$][\w$]*)/);
            const clsName = clsMatch ? clsMatch[1] : 'Main';
            vfs.bins[normalizeVfsPath(clsName)] = { langId: 'java', srcFile, code: rf.content, updatedAt: Date.now() };
            saveVfs();
            outText = `Compiled ${srcFile} -> ${clsName}.class (run with: java ${clsName})`;
          }
        }
      } else if (bin === 'java') {
        const clsName = (args[0] || 'Main').replace(/\.class$/i, '');
        const binEntry = vfs.bins[normalizeVfsPath(clsName)];
        const javaCode = binEntry ? binEntry.code : readVfsFile('Main.java').content;
        if (!javaCode.trim()) { errText = `Error: Could not find or load main class ${clsName}`; exitCode = 1; }
        else {
          const res = await runDirectCodeAndReport('java', javaCode, stdinOverride);
          outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
        }
      } else if (bin === 'tsc' || bin === 'ts-node') {
        const fname = args.find((a) => !a.startsWith('-')) || 'main.ts';
        const rf = readVfsFile(fname);
        if (!rf.exists || !rf.content.trim()) { errText = `${bin}: file not found or empty: ${fname}`; exitCode = 1; }
        else {
          const res = await runDirectCodeAndReport('typescript', rf.content, stdinOverride);
          outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
        }
      } else if (bin === 'sqlite3') {
        const argSql = args.find((a) => /SELECT|CREATE|INSERT|UPDATE|DELETE|PRAGMA|WITH/i.test(a));
        const fname = !argSql ? (args.find((a) => !a.startsWith('-')) || 'query.sql') : '';
        const sqlText = argSql || readVfsFile(fname).content;
        if (!sqlText || !sqlText.trim()) { errText = `sqlite3: empty query (${fname || 'inline'})`; exitCode = 1; }
        else {
          const res = await runDirectCodeAndReport('sql', sqlText, '');
          outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
        }
      } else if (bin === 'run') {
        const targetArg = args[0] ? args[0].toLowerCase() : '';
        if (targetArg) {
          const byId = LANGUAGES.find((l) => l.id === targetArg);
          const byFile = LANGUAGES.find((l) => l.file.toLowerCase() === targetArg);
          const meta = byId || byFile;
          if (meta) {
            if (meta.id !== activeLang) selectLanguage(meta.id);
          } else {
            errText = `run: unknown file or language '${args[0]}'`; exitCode = 1;
          }
        }
        if (exitCode === 0) {
          if (!codeEl.value.trim()) { errText = 'Editor is empty. Write your code before running.'; exitCode = 1; }
          else {
            const res = await runDirectCodeAndReport(activeLang, codeEl.value, stdinOverride);
            outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
          }
        }
      } else if (binRaw.startsWith('./') || binRaw.startsWith('~/') || bin === 'a.out') {
        const normTarget = normalizeVfsPath(binRaw.startsWith('./') ? binRaw.slice(2) : binRaw);
        const compiled = vfs.bins[normTarget];
        if (compiled) {
          const res = await runDirectCodeAndReport(compiled.langId, compiled.code, stdinOverride);
          outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
        } else if (bin === './a.out' || bin === 'a.out') {
          if (!codeEl.value.trim()) { errText = 'bash: ./a.out: No compiled binary found and editor is empty.'; exitCode = 127; }
          else {
            const res = await runDirectCodeAndReport(activeLang, codeEl.value, stdinOverride);
            outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
          }
        } else {
          errText = `bash: ${binRaw}: No such executable in workspace. Compile first with gcc/g++ -o.`;
          exitCode = 127;
        }
      } else {
        errText = `bash: ${binRaw}: command not found. Type 'help' to see supported shell & compiler commands.`;
        exitCode = 127;
      }

      // Apply filter pipes if provided (cmd | grep ... | wc ...)
      for (let p = 1; p < segments.length; p++) {
        if (!segments[p].length) continue;
        const piped = applyFilterPipe(outText, segments[p]);
        outText = piped.out;
        if (piped.err) errText = (errText ? errText + '\n' : '') + piped.err;
        if (piped.exit !== 0 && p === segments.length - 1) exitCode = piped.exit;
      }

      // Redirection output > or >>
      if (outFile && !errText) {
        const wr = writeVfsFile(outFile, outText + (outText && !outText.endsWith('\n') ? '\n' : ''), outAppend);
        if (!wr.ok) { appendTerm(wr.error, 'cmp-terminal-err'); return 1; }
        return exitCode;
      }

      if (!suppressEmit) {
        if (outText) appendTerm(outText);
        if (errText) appendTerm(errText, 'cmp-terminal-err');
      }
      return exitCode;
    };

    let shellQueue = Promise.resolve();
    const runShellCommand = (rawCmd) => {
      const cmdLine = String(rawCmd || '').trim();
      if (!cmdLine) return Promise.resolve();
      shellQueue = shellQueue.then(async () => {
        cmdHistory.push(cmdLine);
        historyPos = cmdHistory.length;
        appendTerm(`${termPromptEl ? termPromptEl.textContent : 'student@zcoer-lab:~$'} ${cmdLine}`, 'cmp-term-cmd');

        const chain = splitShellChain(cmdLine);
        let lastStatus = 0;
        for (let i = 0; i < chain.length; i++) {
          const item = chain[i];
          if (i > 0 && chain[i - 1].op === '&&' && lastStatus !== 0) break;
          lastStatus = await execSingleStatement(item.cmd);
        }
      });
      return shellQueue;
    };

    if (termInputEl) {
      updatePromptLabel();
      termInputEl.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && (e.key === '`' || e.code === 'Backquote' || String(e.key || '').toLowerCase() === 'j')) {
          e.preventDefault();
          codeEl.focus();
          return;
        }
        if (e.ctrlKey && String(e.key || '').toLowerCase() === 'c' && !termInputEl.value) {
          e.preventDefault();
          appendTerm(`${termPromptEl ? termPromptEl.textContent : 'student@zcoer-lab:~$'} ^C`, 'cmp-term-sys');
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
          const rawVal = termInputEl.value;
          const parts = rawVal.split(/\s+/);
          const last = parts[parts.length - 1] || '';
          const lastLower = last.toLowerCase();
          if (!lastLower) return;
          const dirEntries = (listDirEntries(cwd) || []).map((x) => x.name.replace(/\*$/, ''));
          const pool = parts.length <= 1 ? SHELL_CMDS.concat(dirEntries) : dirEntries.concat(SHELL_CMDS);
          const hit = pool.find((m) => m.toLowerCase().startsWith(lastLower));
          if (hit) {
            parts[parts.length - 1] = hit;
            termInputEl.value = parts.join(' ') + (hit.endsWith('/') ? '' : ' ');
          }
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
