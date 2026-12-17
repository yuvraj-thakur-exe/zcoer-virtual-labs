/**
 * ZCOER Virtual Labs — VS Code-Class Browser & Cloud Virtual Compiler + Live Interactive Terminal
 * Open free-form editor (no starter templates) with Workspace Explorer, Find bar,
 * multi-tab dark ANSI terminal, live Python/Node REPLs, interactive stdin, and Problems parser.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});
  const STORE_KEY = 'zcoer_compiler_v2';
  const VFS_KEY = 'zcoer_compiler_vfs_v1';
  const PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';

  const LANGUAGES = [
    { id: 'c', label: 'C (GCC 13)', ext: '.c', file: 'main.c', comment: '//', runtimeLabel: 'Cloud GCC 13 (-lm)', offline: false, placeholder: 'Write your C program here (e.g., #include <stdio.h>\nint main() { ... })' },
    { id: 'cpp', label: 'C++ 17 (G++)', ext: '.cpp', file: 'main.cpp', comment: '//', runtimeLabel: 'Cloud G++ 13 (STL)', offline: false, placeholder: 'Write your C++17 program here (e.g., #include <iostream>\nint main() { ... })' },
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
    } catch { return {}; }
  }

  function saveDrafts(drafts) {
    try { global.localStorage.setItem(STORE_KEY, JSON.stringify(drafts)); } catch {}
  }

  function normalizeJavaClass(src) {
    return String(src || '').replace(/\bpublic\s+(class|interface|record|enum)\s+([A-Za-z_$][\w$]*)/g, '$1 $2');
  }

  function formatSqlInput(sql) {
    const clean = String(sql || '').trim();
    if (/^\.(headers|mode|separator)/im.test(clean)) return clean;
    return `.headers on\n.mode column\n${clean}`;
  }

  function detectLangFromFilename(fname) {
    const low = String(fname || '').toLowerCase();
    if (low.endsWith('.cpp') || low.endsWith('.cc') || low.endsWith('.cxx')) return 'cpp';
    if (low.endsWith('.c') || low.endsWith('.h')) return 'c';
    if (low.endsWith('.py')) return 'python';
    if (low.endsWith('.java')) return 'java';
    if (low.endsWith('.ts')) return 'typescript';
    if (low.endsWith('.js') || low.endsWith('.mjs')) return 'javascript';
    if (low.endsWith('.sql')) return 'sql';
    if (low.endsWith('.html') || low.endsWith('.htm')) return 'web';
    return null;
  }

  function sourceReadsStdin(langId, src) {
    const s = String(src || '');
    if (langId === 'c' || langId === 'cpp') return /\b(?:scanf|gets|fgets\s*\([^)]*stdin|getchar|getline\s*\(|std::cin\b|cin\s*>>)/.test(s);
    if (langId === 'python') return /\binput\s*\(|sys\.stdin/.test(s);
    if (langId === 'java') return /\bScanner\b|\bBufferedReader\b|System\.in/.test(s);
    if (langId === 'javascript' || langId === 'typescript') return /\breadline\s*\(|\bprompt\s*\(/.test(s);
    return false;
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
    py.globals.set('__zcoer_readline', () => (lineIdx < stdinLines.length ? stdinLines[lineIdx++] : ''));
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
      const resVal = await py.runPythonAsync(code);
      if (!outChunks.length && resVal !== undefined && resVal !== null) {
        const s = String(resVal);
        if (s && s !== 'None') outChunks.push(s);
      }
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

  function createPersistentJsReplWorker() {
    const workerCode = `
      const out = [];
      const err = [];
      const fmt = (a) => {
        if (a === undefined) return 'undefined';
        if (typeof a === 'object' && a !== null) {
          try { return JSON.stringify(a); } catch { return String(a); }
        }
        return String(a);
      };
      self.console = {
        log: (...a) => out.push(a.map(fmt).join(' ')),
        info: (...a) => out.push(a.map(fmt).join(' ')),
        warn: (...a) => out.push('[warn] ' + a.map(fmt).join(' ')),
        error: (...a) => err.push(a.map(fmt).join(' '))
      };
      self.onmessage = (ev) => {
        out.length = 0; err.length = 0;
        const src = String(ev.data.code || '');
        const clean = src.replace(/^\\s*(?:let|const)\\s+([A-Za-z_$][\\w$]*)\\s*=/gm, 'self.$1 =').replace(/^\\s*var\\s+/gm, 'self.');
        try {
          const val = (0, eval)(clean);
          const printed = out.join('\\n');
          const resStr = (!printed && val !== undefined) ? fmt(val) : '';
          self.postMessage({ id: ev.data.id, ok: true, stdout: printed || resStr, stderr: err.join('\\n') });
        } catch (e) {
          err.push(e && e.message ? e.name + ': ' + e.message : String(e));
          self.postMessage({ id: ev.data.id, ok: false, stdout: out.join('\\n'), stderr: err.join('\\n') });
        }
      };
    `;
    const blob = new Blob([workerCode], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const w = new Worker(url);
    return {
      evalLine: (line) => new Promise((resolve) => {
        const id = Math.random().toString(36).slice(2);
        const timer = setTimeout(() => {
          w.removeEventListener('message', onMsg);
          resolve({ ok: false, stdout: '', stderr: 'REPL statement timed out.' });
        }, 3000);
        const onMsg = (ev) => {
          if (!ev.data || ev.data.id !== id) return;
          clearTimeout(timer);
          w.removeEventListener('message', onMsg);
          resolve(ev.data);
        };
        w.addEventListener('message', onMsg);
        w.postMessage({ id, code: line });
      }),
      terminate: () => { try { w.terminate(); URL.revokeObjectURL(url); } catch {} }
    };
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

    if (langId === 'typescript') return runWandbox('typescript-5.6.2', code, stdin);
    if (langId === 'sql') return runWandbox('sqlite-3.46.1', formatSqlInput(code), '');

    throw new Error(`Unsupported language: ${langId}`);
  }

  function parseCompilerProblems(errStr, fileLabel) {
    const out = [];
    const lines = String(errStr || '').split('\n');
    const cStyleRe = /(?:^|[\w./-]+):(\d+):(?:\d+:)?\s*(?:fatal\s+)?(error|warning|note):\s*(.+)$/i;
    const pyLineRe = /line\s+(\d+)/i;
    const jsLineRe = /Line\s+(\d+):\s*(.+)|(?:<anonymous>|\((\d+),(\d+)\)):\s*(.+)/i;

    for (let i = 0; i < lines.length; i++) {
      const l = lines[i].trim();
      if (!l) continue;
      let m = l.match(cStyleRe);
      if (m) {
        out.push({ file: fileLabel, line: Number(m[1]), severity: m[2].toLowerCase(), message: m[3].trim() });
        continue;
      }
      m = l.match(jsLineRe);
      if (m) {
        const ln = Number(m[1] || m[3] || 1);
        out.push({ file: fileLabel, line: ln, severity: 'error', message: (m[2] || m[5] || l).trim() });
        continue;
      }
      m = l.match(pyLineRe);
      if (m && i + 1 < lines.length) {
        const errLine = lines.slice(i + 1, i + 4).find((x) => /(SyntaxError|Error|Exception):/.test(x));
        if (errLine) {
          out.push({ file: fileLabel, line: Number(m[1]), severity: 'error', message: errLine.trim() });
        }
      }
    }
    if (!out.length && errStr && String(errStr).trim()) {
      out.push({ file: fileLabel, line: 1, severity: 'error', message: String(errStr).trim().split('\n')[0].slice(0, 180) });
    }
    return out.slice(0, 20);
  }

  document.addEventListener('DOMContentLoaded', () => {
    ZCOER.shell.init('compiler');
    const esc = ZCOER.escapeHtml;
    const params = new URLSearchParams(global.location.search);

    const pillsEl = document.getElementById('cmpLangPills');
    const langSel = document.getElementById('cmpLangSelect');
    const pyRuntimeBtn = document.getElementById('cmpPyRuntimeBtn');
    const fontSel = document.getElementById('cmpFontSelect');
    const editorWrapEl = document.getElementById('cmpEditorWrap');
    const codeEl = document.getElementById('cmpCode');
    const gutterEl = document.getElementById('cmpGutter');
    const templatesBtn = document.getElementById('cmpTemplatesBtn');
    const aiHelperBtn = document.getElementById('cmpAiHelperBtn');
    const paletteBtn = document.getElementById('cmpPaletteBtn');
    const paletteModal = document.getElementById('cmpPaletteModal');
    const paletteCloseBtn = document.getElementById('cmpPaletteCloseBtn');
    const paletteSearch = document.getElementById('cmpPaletteSearch');
    const paletteList = document.getElementById('cmpPaletteList');
    const aiModal = document.getElementById('cmpAiModal');
    const aiCloseBtn = document.getElementById('cmpAiCloseBtn');
    const aiPromptBox = document.getElementById('cmpAiPromptBox');
    const aiCopyBtn = document.getElementById('cmpAiCopyBtn');
    const mobileKeysEl = document.getElementById('cmpMobileKeys');
    const breadcrumbFileEl = document.getElementById('cmpBreadcrumbFile');
    const statusLangPillEl = document.getElementById('cmpStatusLangPill');
    const layoutBtn = document.getElementById('cmpLayoutBtn');
    const actFindBtn = document.getElementById('cmpActFindBtn');
    const actSnipBtn = document.getElementById('cmpActSnipBtn');
    const actAiBtn = document.getElementById('cmpActAiBtn');
    const actPalBtn = document.getElementById('cmpActPalBtn');
    const emptyOverlayEl = document.getElementById('cmpEmptyOverlay');
    const emptyLoadBtn = document.getElementById('cmpEmptyLoadBtn');
    const emptyPalBtn = document.getElementById('cmpEmptyPalBtn');
    const stdinEl = document.getElementById('cmpStdin');
    const stdinCard = document.getElementById('cmpStdinCard');
    const tabStdin = document.getElementById('cmpTabStdin');
    const shellEl = document.getElementById('cmpShell');
    const openTabsEl = document.getElementById('cmpOpenTabs');
    const explorerTreeEl = document.getElementById('cmpExplorerTree');
    const explorerToggleBtn = document.getElementById('cmpExplorerToggleBtn');
    const termToggleBtn = document.getElementById('cmpTermToggleBtn');
    const newFileBtn = document.getElementById('cmpNewFileBtn');
    const newDirBtn = document.getElementById('cmpNewDirBtn');
    const findBtn = document.getElementById('cmpFindBtn');
    const formatBtn = document.getElementById('cmpFormatBtn');
    const findBar = document.getElementById('cmpFindBar');
    const findInput = document.getElementById('cmpFindInput');
    const replaceInput = document.getElementById('cmpReplaceInput');
    const findCount = document.getElementById('cmpFindCount');
    const findPrevBtn = document.getElementById('cmpFindPrevBtn');
    const findNextBtn = document.getElementById('cmpFindNextBtn');
    const replaceOneBtn = document.getElementById('cmpReplaceOneBtn');
    const replaceAllBtn = document.getElementById('cmpReplaceAllBtn');
    const findCloseBtn = document.getElementById('cmpFindCloseBtn');
    const gotoBar = document.getElementById('cmpGotoBar');
    const gotoInput = document.getElementById('cmpGotoInput');
    const gotoGoBtn = document.getElementById('cmpGotoGoBtn');
    const gotoCloseBtn = document.getElementById('cmpGotoCloseBtn');
    const wrapToggleBtn = document.getElementById('cmpWrapToggle');
    const resizerEl = document.getElementById('cmpResizer');
    const workbenchSplitEl = document.getElementById('cmpWorkbenchSplit');
    const wsExportBtn = document.getElementById('cmpWsExportBtn');
    const wsImportInput = document.getElementById('cmpWsImportInput');
    const menubarEl = document.getElementById('cmpMenubar');
    const cmdCenterBtn = document.getElementById('cmpCmdCenterBtn');
    const inlineCreateRow = document.getElementById('cmpInlineCreateRow');
    const inlineCreateInput = document.getElementById('cmpInlineCreateInput');
    const globalSearchInput = document.getElementById('cmpGlobalSearchInput');
    const globalSearchResults = document.getElementById('cmpGlobalSearchResults');
    const sidebarSnipList = document.getElementById('cmpSidebarSnipList');
    const snipLangTag = document.getElementById('cmpSnipLangTag');
    const editorCrumbEl = document.getElementById('cmpEditorCrumb');
    const statusProbBtn = document.getElementById('cmpStatusProbBtn');
    const tabSizeToggleBtn = document.getElementById('cmpTabSizeToggle');

    const runtimeBadge = document.getElementById('cmpRuntimeBadge');
    const telEngine = document.getElementById('cmpTelEngine');
    const telStatus = document.getElementById('cmpTelStatus');
    const telTime = document.getElementById('cmpTelTime');
    const telExit = document.getElementById('cmpTelExit');

    const termClosedBar = document.getElementById('cmpTermClosedBar');
    const reopenTermBtn = document.getElementById('cmpReopenTermBtn');
    const termPanel = document.getElementById('cmpTermPanel');
    const termViewport = document.getElementById('cmpTermViewport');
    const terminalEl = document.getElementById('cmpTerminal');
    const termPromptEl = document.getElementById('cmpTermPrompt');
    const termInputEl = document.getElementById('cmpTermInput');
    const problemsPane = document.getElementById('cmpProblemsPane');
    const problemsBadge = document.getElementById('cmpProblemsBadge');
    const tabTerminal = document.getElementById('cmpTabTerminal');
    const tabProblems = document.getElementById('cmpTabProblems');
    const tabPreview = document.getElementById('cmpTabPreview');
    const sessionTabsEl = document.getElementById('cmpSessionTabs');
    const newTermBtn = document.getElementById('cmpNewTermBtn');
    const maxTermBtn = document.getElementById('cmpMaxTermBtn');
    const killTermBtn = document.getElementById('cmpKillTermBtn');

    const cursorPosEl = document.getElementById('cmpCursorPos');
    const shortcutsBtn = document.getElementById('cmpShortcutsBtn');
    const shortcutsModal = document.getElementById('cmpShortcutsModal');
    const shortcutsCloseBtn = document.getElementById('cmpShortcutsCloseBtn');
    const webFrame = document.getElementById('cmpWebFrame');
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
    let activeVfsPath = null; // e.g. '~/src/helper.py' when editing custom file
    let pyMode = 'cloud';
    let lastOutputText = '';
    let isRunning = false;
    let currentTermView = 'terminal'; // 'terminal' | 'problems' | 'preview'
    let terminalVisible = true;
    let currentProblems = [];
    let openTabKeys = []; // e.g. 'lang:c', 'vfs:~/helper.c'
    let wordWrapOn = false;
    let tabIndentSize = 2;
    let activeSideView = 'explorer';
    let inlineCreateMode = 'file';
    let errorLineHandles = [];

    const showToast = (msg) => {
      if (!toastEl) return;
      toastEl.textContent = msg;
      toastEl.style.display = 'inline-flex';
      clearTimeout(toastEl._t);
      toastEl._t = setTimeout(() => { toastEl.style.display = 'none'; }, 2600);
    };

    const CM_MODES = {
      c: 'text/x-csrc',
      cpp: 'text/x-c++src',
      python: 'python',
      java: 'text/x-java',
      javascript: 'javascript',
      typescript: 'text/typescript',
      sql: 'text/x-sql',
      web: 'htmlmixed'
    };

    let cm = null;
    let isSyncingCm = false;

    const getEditorCode = () => (cm ? cm.getValue() : codeEl.value);

    const setEditorCode = (text) => {
      const next = String(text ?? '');
      codeEl.value = next;
      if (cm && cm.getValue() !== next) {
        isSyncingCm = true;
        cm.setValue(next);
        isSyncingCm = false;
      }
      syncGutter();
    };

    const focusEditor = () => {
      if (cm) cm.focus();
      else codeEl.focus();
    };

    const jumpEditorToLine = (lineNum, matchStartIdx = null, matchLen = 0) => {
      const ln = Math.max(1, Number(lineNum) || 1);
      if (cm) {
        cm.focus();
        if (matchStartIdx !== null && matchStartIdx >= 0) {
          const doc = cm.getDoc();
          const from = doc.posFromIndex(matchStartIdx);
          const to = doc.posFromIndex(matchStartIdx + matchLen);
          doc.setSelection(from, to);
          cm.scrollIntoView({ from, to }, 80);
        } else {
          const textLine = cm.getLine(ln - 1) || '';
          cm.setSelection({ line: ln - 1, ch: 0 }, { line: ln - 1, ch: textLine.length });
          cm.scrollIntoView({ line: ln - 1, ch: 0 }, 80);
        }
        updateCursorPos();
        return;
      }
      const lines = codeEl.value.split('\n');
      let offset = 0;
      for (let k = 0; k < Math.min(ln - 1, lines.length); k++) offset += lines[k].length + 1;
      const startIdx = matchStartIdx !== null ? matchStartIdx : offset;
      const endIdx = matchStartIdx !== null ? startIdx + matchLen : offset + (lines[ln - 1] || '').length;
      codeEl.focus();
      codeEl.setSelectionRange(startIdx, endIdx);
      codeEl.scrollTop = Math.max(0, (ln - 5) * 21);
      updateCursorPos();
    };

    const syncCodeMirrorTheme = () => {
      if (!cm) return;
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      cm.setOption('theme', isDark ? 'vscode-dark' : 'vscode-light');
    };

    const updateEmptyOverlay = () => {
      if (!emptyOverlayEl) return;
      emptyOverlayEl.classList.toggle('hidden', getEditorCode().length > 0);
    };

    const getLangMeta = (id) => LANGUAGES.find((l) => l.id === id) || LANGUAGES[0];

    const getActiveFileName = () => {
      if (activeVfsPath) return activeVfsPath.replace(/^~\//, '');
      return getLangMeta(activeLang).file;
    };

    // Virtual Filesystem State (~ = /home/zcoer/practical-workspace)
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

    const updateCursorPos = () => {
      if (!cursorPosEl) return;
      if (cm) {
        const cur = cm.getCursor();
        const sel = cm.getSelection() || '';
        cursorPosEl.textContent = sel.length
          ? `Ln ${cur.line + 1}, Col ${cur.ch + 1} (${sel.length} selected)`
          : `Ln ${cur.line + 1}, Col ${cur.ch + 1}`;
        return;
      }
      const pos = codeEl.selectionStart || 0;
      const before = codeEl.value.slice(0, pos);
      const lines = before.split('\n');
      const ln = lines.length;
      const col = lines[lines.length - 1].length + 1;
      const selLen = Math.max(0, (codeEl.selectionEnd || 0) - pos);
      cursorPosEl.textContent = selLen ? `Ln ${ln}, Col ${col} (${selLen} selected)` : `Ln ${ln}, Col ${col}`;
    };

    const syncGutter = () => {
      updateEmptyOverlay();
      if (cm) {
        updateCursorPos();
        return;
      }
      const lines = Math.max(1, codeEl.value.split('\n').length);
      const arr = [];
      for (let i = 1; i <= lines; i++) arr.push(i);
      gutterEl.textContent = arr.join('\n');
      gutterEl.scrollTop = codeEl.scrollTop;
      updateCursorPos();
    };

    const persistCurrentDraft = () => {
      const val = getEditorCode();
      codeEl.value = val;
      if (activeVfsPath) {
        vfs.files[activeVfsPath] = val;
        saveVfs();
      } else {
        drafts[activeLang] = { code: val, stdin: stdinEl.value };
        saveDrafts(drafts);
      }
    };

    const ensureOpenTab = (key) => {
      if (!openTabKeys.includes(key)) openTabKeys.push(key);
    };

    const renderOpenTabs = () => {
      if (!openTabsEl) return;
      const activeKey = activeVfsPath ? `vfs:${activeVfsPath}` : `lang:${activeLang}`;
      ensureOpenTab(activeKey);
      const EXT_SHORT = { c: 'C', cpp: 'C++', python: 'PY', java: 'JV', javascript: 'JS', typescript: 'TS', sql: 'SQL', web: 'WEB' };
      openTabsEl.innerHTML = openTabKeys.map((k) => {
        const isAct = k === activeKey;
        let label = '', badge = 'TXT', hasCode = false;
        if (k.startsWith('lang:')) {
          const lid = k.slice(5);
          const meta = getLangMeta(lid);
          label = meta.file;
          badge = EXT_SHORT[lid] || 'TXT';
          hasCode = isAct ? Boolean(getEditorCode().trim()) : Boolean(drafts[lid] && drafts[lid].code && drafts[lid].code.trim());
        } else {
          const vp = k.slice(4);
          label = vp.split('/').pop();
          const det = detectLangFromFilename(label);
          badge = EXT_SHORT[det] || 'TXT';
          hasCode = Boolean((isAct ? getEditorCode() : (vfs.files[vp] || '')).trim());
        }
        return `<div class="cmp-file-tab ${isAct ? 'active' : ''}" data-tab-key="${esc(k)}">
          <span class="cmp-ext-badge">${esc(badge)}</span>
          <span>${esc(label)}${hasCode ? ' \u2022' : ''}</span>
          ${openTabKeys.length > 1 ? `<button type="button" class="cmp-tab-close" data-tab-close="${esc(k)}" title="Close tab" aria-label="Close ${esc(label)}">&times;</button>` : ''}
        </div>`;
      }).join('');

      openTabsEl.querySelectorAll('[data-tab-key]').forEach((el) => {
        el.addEventListener('click', (e) => {
          if (e.target.closest('[data-tab-close]')) return;
          const k = el.getAttribute('data-tab-key');
          if (k.startsWith('lang:')) {
            const lid = k.slice(5);
            if (lid !== activeLang) { activeVfsPath = null; selectLanguage(lid); }
            else { activeVfsPath = null; loadActiveContent(); renderExplorerTree(); }
          } else {
            openFileInEditor(k.slice(4));
          }
        });
      });

      openTabsEl.querySelectorAll('[data-tab-close]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const k = btn.getAttribute('data-tab-close');
          openTabKeys = openTabKeys.filter((x) => x !== k);
          if (k === activeKey && openTabKeys.length) {
            const nextK = openTabKeys[openTabKeys.length - 1];
            if (nextK.startsWith('lang:')) { activeVfsPath = null; selectLanguage(nextK.slice(5)); }
            else openFileInEditor(nextK.slice(4));
          } else {
            renderOpenTabs();
          }
        });
      });
    };

    const renderExplorerTree = () => {
      if (!explorerTreeEl) return;
      const items = [];
      const sortedDirs = Object.keys(vfs.dirs).filter((d) => d !== '~').sort();
      sortedDirs.forEach((d) => {
        items.push(`
          <div class="cmp-tree-item" data-tree-dir="${esc(d)}">
            <span class="cmp-tree-label">${ZCOER.icon('layers', 13)} ${esc(d.slice(2))}/</span>
            <button type="button" class="cmp-tree-del" data-del-dir="${esc(d)}" title="Delete empty folder">&times;</button>
          </div>
        `);
      });
      const EXT_BADGES = { c: 'C', cpp: 'C++', python: 'PY', java: 'JV', javascript: 'JS', typescript: 'TS', sql: 'SQL', web: 'WEB' };
      LANGUAGES.forEach((l) => {
        const isAct = !activeVfsPath && l.id === activeLang;
        items.push(`
          <button type="button" class="cmp-tree-item ${isAct ? 'active' : ''}" data-tree-lang="${esc(l.id)}">
            <span class="cmp-tree-label"><span class="cmp-ext-badge">${EXT_BADGES[l.id] || 'TXT'}</span> ${esc(l.file)}</span>
          </button>
        `);
      });
      Object.keys(vfs.files).sort().forEach((fp) => {
        const label = fp.startsWith('~/') ? fp.slice(2) : fp;
        const det = detectLangFromFilename(label);
        const badge = EXT_BADGES[det] || (label.includes('.') ? label.split('.').pop().toUpperCase().slice(0, 3) : 'TXT');
        const isAct = activeVfsPath === fp;
        items.push(`
          <div class="cmp-tree-item ${isAct ? 'active' : ''}" data-tree-file="${esc(fp)}">
            <span class="cmp-tree-label"><span class="cmp-ext-badge">${esc(badge)}</span> ${esc(label)}</span>
            <span class="cmp-tree-actions">
              <button type="button" class="cmp-tree-del" data-del-file="${esc(fp)}" title="Delete file" aria-label="Delete ${esc(label)}">&times;</button>
            </span>
          </div>
        `);
      });
      Object.keys(vfs.bins).sort().forEach((bp) => {
        const label = bp.startsWith('~/') ? bp.slice(2) : bp;
        items.push(`
          <button type="button" class="cmp-tree-item" data-tree-bin="${esc(bp)}" style="color:#10b981;" title="Click to execute ./${esc(label)} in terminal">
            <span class="cmp-tree-label">${ZCOER.icon('play', 12)} ${esc(label)}*</span>
          </button>
        `);
      });
      explorerTreeEl.innerHTML = items.join('');

      explorerTreeEl.querySelectorAll('[data-tree-lang]').forEach((b) => {
        b.addEventListener('click', () => {
          activeVfsPath = null;
          if (b.getAttribute('data-tree-lang') === activeLang) { loadActiveContent(); renderExplorerTree(); }
          else selectLanguage(b.getAttribute('data-tree-lang'));
        });
      });
      explorerTreeEl.querySelectorAll('[data-tree-file]').forEach((el) => {
        el.addEventListener('click', (e) => {
          if (e.target.closest('[data-del-file]')) return;
          openFileInEditor(el.getAttribute('data-tree-file'));
        });
      });
      explorerTreeEl.querySelectorAll('[data-del-file]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const fp = b.getAttribute('data-del-file');
          delete vfs.files[fp];
          saveVfs();
          openTabKeys = openTabKeys.filter((k) => k !== `vfs:${fp}`);
          if (activeVfsPath === fp) { activeVfsPath = null; loadActiveContent(); }
          else renderOpenTabs();
          renderExplorerTree();
        });
      });
      explorerTreeEl.querySelectorAll('[data-del-dir]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const dp = b.getAttribute('data-del-dir');
          Object.keys(vfs.files).forEach((k) => { if (k.startsWith(dp + '/')) delete vfs.files[k]; });
          delete vfs.dirs[dp];
          saveVfs();
          renderExplorerTree();
        });
      });
      explorerTreeEl.querySelectorAll('[data-tree-bin]').forEach((b) => {
        b.addEventListener('click', () => {
          const bp = b.getAttribute('data-tree-bin').replace(/^~\//, '');
          ensureTerminalVisible();
          runShellCommand(`./${bp}`);
        });
      });
    };

    const renderSidebarSnippets = () => {
      if (!sidebarSnipList) return;
      const EXT_TAGS = { c: 'C', cpp: 'C++', python: 'PY', java: 'JAVA', javascript: 'JS', typescript: 'TS', sql: 'SQL', web: 'HTML' };
      if (snipLangTag) snipLangTag.textContent = EXT_TAGS[activeLang] || 'CODE';
      const snips = (ZCOER.compilerExtras && ZCOER.compilerExtras.SNIPPETS && ZCOER.compilerExtras.SNIPPETS[activeLang]) || [];
      sidebarSnipList.innerHTML = snips.length ? snips.map((s, idx) => `
        <button type="button" class="cmp-snip-card" data-side-snip="${idx}">
          <strong style="font-size:12px;">${esc(s.title)}</strong>
          <span style="font-size:11px; color:var(--vsc-muted);">${esc(s.desc)}</span>
        </button>
      `).join('') : '<div style="padding:10px; font-size:12px; color:var(--vsc-muted);">No snippets for this language.</div>';
      sidebarSnipList.querySelectorAll('[data-side-snip]').forEach((b) => {
        b.addEventListener('click', () => {
          const item = snips[Number(b.getAttribute('data-side-snip'))];
          if (item) loadSnippetItem(item);
        });
      });
    };

    const renderLangControls = () => {
      if (pillsEl) {
        pillsEl.innerHTML = LANGUAGE_PILLS_ORDER.map((id) => {
          const meta = getLangMeta(id);
          return `<button type="button" role="tab" aria-selected="${activeLang === id ? 'true' : 'false'}" class="cmp-lang-pill ${activeLang === id ? 'active' : ''}" data-lang="${meta.id}">
            ${ZCOER.icon(meta.offline ? 'cpu' : 'code', 13)}
            <span>${esc(meta.label)}</span>
          </button>`;
        }).join('');
        pillsEl.querySelectorAll('[data-lang]').forEach((b) => {
          b.addEventListener('click', () => selectLanguage(b.getAttribute('data-lang')));
        });
      }
      if (langSel) {
        langSel.innerHTML = LANGUAGES.map((l) => `<option value="${esc(l.id)}" ${l.id === activeLang ? 'selected' : ''}>${esc(l.label)}</option>`).join('');
      }
      renderSidebarSnippets();
    };

    const loadActiveContent = () => {
      const meta = getLangMeta(activeLang);
      let nextVal = '';
      if (activeVfsPath) {
        nextVal = typeof vfs.files[activeVfsPath] === 'string' ? vfs.files[activeVfsPath] : '';
      } else {
        const saved = drafts[activeLang];
        nextVal = (saved && typeof saved.code === 'string') ? saved.code : '';
        stdinEl.value = (saved && typeof saved.stdin === 'string') ? saved.stdin : '';
      }
      codeEl.placeholder = meta.placeholder || 'Write your code here...';
      if (cm) {
        cm.setOption('mode', CM_MODES[activeLang] || 'text/x-csrc');
      }
      setEditorCode(nextVal);
      renderOpenTabs();

      runtimeBadge.textContent = meta.offline ? 'Offline Ready' : meta.runtimeLabel;
      runtimeBadge.className = meta.offline ? 'badge badge-success' : 'badge badge-primary';
      if (breadcrumbFileEl) breadcrumbFileEl.textContent = `practical-workspace — ${getActiveFileName()}`;
      if (editorCrumbEl) editorCrumbEl.textContent = `practical-workspace \u203A ${getActiveFileName()}`;
      if (statusLangPillEl) statusLangPillEl.textContent = meta.label;
      pyRuntimeBtn.style.display = activeLang === 'python' ? 'inline-flex' : 'none';
      pyRuntimeBtn.textContent = pyMode === 'wasm' ? 'Runtime: Browser Pyodide WASM' : 'Runtime: Instant Sandbox';
      if (tabStdin) tabStdin.style.display = (activeLang === 'web' || activeLang === 'sql') ? 'none' : 'inline-block';
      if (tabPreview) tabPreview.style.display = activeLang === 'web' ? 'inline-block' : 'none';
      if (activeLang !== 'web' && currentTermView === 'preview') setTermView('terminal');
      telEngine.textContent = meta.runtimeLabel;
      syncGutter();
    };

    function openFileInEditor(vPath) {
      const norm = vPath.startsWith('~/') ? vPath : `~/${vPath.replace(/^\/+/, '')}`;
      const fname = norm.split('/').pop();
      const builtin = LANGUAGES.find((l) => l.file.toLowerCase() === fname.toLowerCase() && norm === `~/${l.file}`);
      if (builtin) {
        activeVfsPath = null;
        if (builtin.id !== activeLang) selectLanguage(builtin.id);
        else loadActiveContent();
      } else {
        persistCurrentDraft();
        if (vfs.files[norm] === undefined) { vfs.files[norm] = ''; saveVfs(); }
        activeVfsPath = norm;
        const det = detectLangFromFilename(fname);
        if (det && det !== activeLang) {
          activeLang = det;
          renderLangControls();
        }
        loadActiveContent();
      }
      renderExplorerTree();
      focusEditor();
    }

    // ---------- Multi-Session Dark Terminal Engine ----------
    let termSessions = [];
    let activeSessId = null;
    let sessSeq = 1;

    const getActiveSession = () => termSessions.find((s) => s.id === activeSessId) || null;

    function setTermView(viewName) {
      currentTermView = viewName;
      tabTerminal?.classList.toggle('active', viewName === 'terminal');
      tabStdin?.classList.toggle('active', viewName === 'stdin');
      tabProblems?.classList.toggle('active', viewName === 'problems');
      tabPreview?.classList.toggle('active', viewName === 'preview');
      if (termViewport) termViewport.style.display = viewName === 'terminal' ? 'flex' : 'none';
      if (stdinCard) stdinCard.style.display = viewName === 'stdin' ? 'block' : 'none';
      if (problemsPane) problemsPane.style.display = viewName === 'problems' ? 'block' : 'none';
      if (webFrame) webFrame.style.display = viewName === 'preview' ? 'block' : 'none';
    }

    tabTerminal?.addEventListener('click', () => { setTermView('terminal'); termInputEl?.focus(); });
    tabStdin?.addEventListener('click', () => { setTermView('stdin'); stdinEl?.focus(); });
    tabProblems?.addEventListener('click', () => setTermView('problems'));
    tabPreview?.addEventListener('click', () => setTermView('preview'));

    const applyProblemMarkers = (list) => {
      if (!cm) return;
      errorLineHandles.forEach((h) => { try { cm.removeLineClass(h, 'background', 'cm-error-line'); } catch {} });
      errorLineHandles = [];
      (list || []).forEach((p) => {
        const idx = Math.max(0, (Number(p.line) || 1) - 1);
        if (idx < cm.lineCount()) {
          const h = cm.addLineClass(idx, 'background', 'cm-error-line');
          errorLineHandles.push(h);
        }
      });
    };

    function updateProblems(list) {
      currentProblems = Array.isArray(list) ? list : [];
      applyProblemMarkers(currentProblems);
      if (statusProbBtn) {
        statusProbBtn.textContent = `${currentProblems.length} Problem${currentProblems.length === 1 ? '' : 's'}`;
      }
      if (problemsBadge) {
        problemsBadge.textContent = String(currentProblems.length);
        problemsBadge.classList.toggle('has-errors', currentProblems.length > 0);
      }
      if (!problemsPane) return;
      if (!currentProblems.length) {
        problemsPane.innerHTML = '<div style="padding:18px; text-align:center; color:#94a3b8; font-size:12.5px;">No compiler or runtime diagnostics reported.</div>';
        return;
      }
      problemsPane.innerHTML = `
        <div class="cmp-prob-toolbar">
          <span style="font-size:12px; color:#fca5a5; font-weight:700;">${currentProblems.length} Diagnostic${currentProblems.length === 1 ? '' : 's'} — click any issue to jump to line</span>
          <button type="button" id="cmpProbAiFixBtn" class="cmp-term-inline-btn">Build AI Fix Prompt</button>
        </div>
        ${currentProblems.map((p, i) => `
          <button type="button" class="cmp-prob-item" data-prob-line="${p.line}" data-prob-idx="${i}">
            <span><strong>${esc(p.severity.toUpperCase())}:</strong> ${esc(p.message)}</span>
            <span style="color:#60a5fa; white-space:nowrap;">${esc(p.file)} : Ln ${p.line}</span>
          </button>
        `).join('')}
      `;
      problemsPane.querySelector('#cmpProbAiFixBtn')?.addEventListener('click', () => openAiModal('debug'));
      problemsPane.querySelectorAll('[data-prob-line]').forEach((btn) => {
        btn.addEventListener('click', () => {
          jumpEditorToLine(Math.max(1, Number(btn.getAttribute('data-prob-line')) || 1));
        });
      });
    }

    function updatePromptLabel(sess = getActiveSession()) {
      if (!termPromptEl || !sess) return;
      termPromptEl.className = 'cmp-term-prompt';
      if (sess.heredocPending) {
        termPromptEl.classList.add('is-stdin');
        termPromptEl.textContent = 'heredoc>';
      } else if (sess.stdinPending) {
        termPromptEl.classList.add('is-stdin');
        termPromptEl.textContent = sess.stdinPending.currentPrompt !== undefined ? sess.stdinPending.currentPrompt : 'stdin>';
      } else if (sess.replMode === 'python') {
        termPromptEl.classList.add('is-repl');
        termPromptEl.textContent = (sess.pyPendingBlock && sess.pyPendingBlock.length) ? '...' : '>>>';
      } else if (sess.replMode === 'node') {
        termPromptEl.classList.add('is-repl');
        termPromptEl.textContent = '>';
      } else {
        termPromptEl.textContent = `student@zcoer-lab:${sess.cwd}$`;
      }
    }

    function renderSessionTabs() {
      if (!sessionTabsEl) return;
      sessionTabsEl.innerHTML = termSessions.map((s) => `
        <button type="button" class="cmp-sess-tab ${s.id === activeSessId ? 'active' : ''}" data-sess-id="${s.id}">
          ${esc(s.title)}${s.replMode ? ` (${esc(s.replMode)})` : ''}
        </button>
      `).join('');
      sessionTabsEl.querySelectorAll('[data-sess-id]').forEach((b) => {
        b.addEventListener('click', () => activateSession(Number(b.getAttribute('data-sess-id'))));
      });
    }

    const getSessionText = (sess) => {
      if (!sess || !sess.logEl) return '';
      return Array.from(sess.logEl.children)
        .map((el) => el.textContent || '')
        .filter((s) => s.length > 0)
        .join('\n');
    };

    function appendToSession(sess, text, cls = '') {
      if (!sess || !sess.logEl) return;
      const d = document.createElement('div');
      if (cls) d.className = cls;
      d.textContent = text;
      sess.logEl.appendChild(d);
      if (termViewport) termViewport.scrollTop = termViewport.scrollHeight;
      if (sess.id === activeSessId) lastOutputText = getSessionText(sess);
    }

    function appendEmptyEditorAction(sess) {
      if (!sess || !sess.logEl) return;
      const meta = getLangMeta(activeLang);
      const wrap = document.createElement('div');
      wrap.className = 'cmp-term-inline-actions';
      wrap.innerHTML = `
        <button type="button" class="cmp-term-inline-btn" data-term-act="load-starter">+ Load ${esc(meta.label)} Starter Sample</button>
        <button type="button" class="cmp-term-inline-btn" data-term-act="open-snippets">Browse Snippets &amp; Commands (Ctrl+Shift+P)</button>
      `;
      sess.logEl.appendChild(wrap);
      if (termViewport) termViewport.scrollTop = termViewport.scrollHeight;
    }

    const appendTerm = (text, cls = '') => appendToSession(getActiveSession(), text, cls);

    function activateSession(id) {
      const target = termSessions.find((s) => s.id === id);
      if (!target) return;
      activeSessId = id;
      termSessions.forEach((s) => {
        if (s.logEl) s.logEl.style.display = s.id === activeSessId ? 'block' : 'none';
      });
      renderSessionTabs();
      updatePromptLabel(target);
      lastOutputText = getSessionText(target);
      if (termViewport) termViewport.scrollTop = termViewport.scrollHeight;
      termInputEl?.focus();
    }

    function spawnSession(welcomeMsg) {
      const id = sessSeq++;
      const logEl = document.createElement('div');
      logEl.className = 'cmp-term-session-log';
      terminalEl.appendChild(logEl);
      const sess = {
        id,
        title: `bash #${id}`,
        cwd: '~',
        history: [],
        histPos: -1,
        env: {},
        aliases: { ll: 'ls -la' },
        replMode: null,
        pyReplLines: [],
        pyPendingBlock: [],
        jsWorker: null,
        stdinPending: null,
        heredocPending: null,
        queue: Promise.resolve(),
        logEl
      };
      termSessions.push(sess);
      terminalVisible = true;
      termPanel.style.display = 'flex';
      termClosedBar.style.display = 'none';
      termToggleBtn?.classList.add('active');
      appendToSession(sess, welcomeMsg || 'ZCOER Interactive Shell v2.0 (POSIX + Compilers + Python/Node REPL) — type "help" or "exit" to leave terminal.', 'cmp-term-sys');
      activateSession(id);
      return sess;
    }

    function closeSession(id) {
      const idx = termSessions.findIndex((s) => s.id === id);
      if (idx < 0) return;
      const sess = termSessions[idx];
      if (sess.jsWorker) { sess.jsWorker.terminate(); sess.jsWorker = null; }
      if (sess.logEl && sess.logEl.parentNode) sess.logEl.parentNode.removeChild(sess.logEl);
      termSessions.splice(idx, 1);
      if (termSessions.length) {
        activateSession(termSessions[Math.max(0, idx - 1)].id);
      } else {
        activeSessId = null;
        terminalVisible = false;
        termPanel.style.display = 'none';
        termClosedBar.style.display = 'flex';
        termToggleBtn?.classList.remove('active');
      }
    }

    function ensureTerminalVisible() {
      if (!termSessions.length) {
        return spawnSession();
      }
      terminalVisible = true;
      termPanel.style.display = 'flex';
      termClosedBar.style.display = 'none';
      termToggleBtn?.classList.add('active');
      setTermView('terminal');
      termInputEl?.focus();
      return getActiveSession();
    }

    function toggleTerminalPanel() {
      if (!termSessions.length) {
        spawnSession();
        return;
      }
      if (!terminalVisible) {
        ensureTerminalVisible();
      } else if (document.activeElement === termInputEl) {
        terminalVisible = false;
        termPanel.style.display = 'none';
        termClosedBar.style.display = 'flex';
        termToggleBtn?.classList.remove('active');
        focusEditor();
      } else {
        setTermView('terminal');
        termInputEl?.focus();
      }
    }

    const runWebPreview = () => {
      const src = getEditorCode().trim();
      if (!src) {
        webFrame.srcdoc = '';
        telEngine.textContent = 'Sandboxed Browser Frame';
        telStatus.textContent = 'Ready';
        telStatus.className = '';
        telTime.textContent = '-';
        telExit.textContent = '-';
        return;
      }
      const t0 = performance.now();
      const bridge = `
        <script>
          (function(){
            const send = (lvl, args) => {
              try { parent.postMessage({ source: 'zcoer-web-cmp', lvl, text: Array.from(args).map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ') }, '*'); } catch(e) {}
            };
            const origLog = console.log, origErr = console.error;
            console.log = function(){ send('log', arguments); origLog.apply(console, arguments); };
            console.error = function(){ send('error', arguments); origErr.apply(console, arguments); };
            window.onerror = function(msg, _s, ln){ send('error', ['Line ' + ln + ': ' + msg]); };
          })();
        <\/script>
      `;
      setTermView('preview');
      webFrame.srcdoc = bridge + getEditorCode();
      telEngine.textContent = 'Sandboxed Browser Frame';
      telStatus.textContent = 'Rendered Live';
      telStatus.className = 'is-ok';
      telTime.textContent = `${Math.max(1, Math.round(performance.now() - t0))} ms`;
      telExit.textContent = '0';
      appendTerm('[Live HTML/CSS/JS Preview updated in PREVIEW tab]', 'cmp-term-ok');
    };

    const selectLanguage = (nextLang) => {
      if (!LANGUAGES.some((l) => l.id === nextLang) || nextLang === activeLang) return;
      persistCurrentDraft();
      activeVfsPath = null;
      activeLang = nextLang;
      renderLangControls();
      loadActiveContent();
      renderExplorerTree();
      if (activeLang === 'web') runWebPreview();
      else {
        webFrame.srcdoc = '';
        telStatus.textContent = 'Ready';
        telStatus.className = '';
        telTime.textContent = '-';
        telExit.textContent = '-';
      }
      const u = new URL(global.location.href);
      u.searchParams.set('lang', activeLang);
      global.history.replaceState({}, '', u.toString());
    };

    const renderOutput = (res, sess = getActiveSession()) => {
      telEngine.textContent = res.engine || '-';
      const ok = Number(res.exitCode) === 0;
      telStatus.textContent = ok ? 'Completed' : 'Error / Non-Zero';
      telStatus.className = ok ? 'is-ok' : 'is-err';
      telTime.textContent = typeof res.elapsedMs === 'number' ? `${res.elapsedMs} ms` : '-';
      telExit.textContent = String(res.exitCode ?? '-');

      const outStr = res.stdout || '';
      const errStr = res.stderr || '';
      if (errStr) updateProblems(parseCompilerProblems(errStr, getActiveFileName()));
      else if (ok) updateProblems([]);

      const targetSess = sess || ensureTerminalVisible();
      if (outStr) appendToSession(targetSess, outStr);
      else if (!errStr) appendToSession(targetSess, '(Process exited with code 0 — no stdout output)', 'cmp-term-sys');
      if (errStr) {
        appendToSession(targetSess, errStr, 'cmp-terminal-err');
        if (targetSess && targetSess.logEl) {
          const fixBar = document.createElement('div');
          fixBar.className = 'cmp-term-inline-actions';
          fixBar.innerHTML = `
            <button type="button" class="cmp-term-inline-btn" data-term-act="ai-fix">Build AI Fix Prompt</button>
            <button type="button" class="cmp-term-inline-btn" data-term-act="show-problems">View Problems (${currentProblems.length})</button>
          `;
          targetSess.logEl.appendChild(fixBar);
        }
      }
    };

    global.addEventListener('message', (ev) => {
      if (!ev.data || ev.data.source !== 'zcoer-web-cmp' || activeLang !== 'web') return;
      appendTerm(ev.data.text, ev.data.lvl === 'error' ? 'cmp-terminal-err' : '');
    });

    const handleRun = async () => {
      if (isRunning) return;
      persistCurrentDraft();
      const targetSess = ensureTerminalVisible();
      const srcCode = getEditorCode();

      if (!srcCode.trim()) {
        appendToSession(targetSess, 'Editor buffer is empty. Type your code or load a starter sample below:', 'cmp-terminal-err');
        appendEmptyEditorAction(targetSess);
        focusEditor();
        return;
      }

      if (activeLang === 'web') {
        runWebPreview();
        return;
      }

      const cmdHeader = `${termPromptEl.textContent} run ${getActiveFileName()}`;
      if (!stdinEl.value.trim() && maybePromptInteractiveStdin(targetSess, activeLang, srcCode, stdinEl.value, cmdHeader)) {
        return;
      }

      isRunning = true;
      runBtn.disabled = true;
      runBtn.textContent = activeLang === 'python' && pyMode === 'wasm' ? 'Loading / Running Pyodide...' : 'Running...';
      telStatus.textContent = 'Running...';
      telStatus.className = '';
      telTime.textContent = '...';
      telExit.textContent = '-';
      appendToSession(targetSess, cmdHeader, 'cmp-term-cmd');

      try {
        const res = await executeCode(activeLang, srcCode, stdinEl.value, pyMode);
        renderOutput(res, targetSess);
      } catch (err) {
        renderOutput({
          engine: getLangMeta(activeLang).runtimeLabel,
          exitCode: 1,
          elapsedMs: 0,
          stdout: '',
          stderr: `${err && err.message ? err.message : 'Execution failed'}. Check internet for cloud compilers or switch to JavaScript / HTML / Python WASM.`
        }, targetSess);
      } finally {
        isRunning = false;
        runBtn.disabled = false;
        runBtn.innerHTML = `${ZCOER.icon('play', 14)} Run Code`;
      }
    };

    // Shell Filesystem Helpers
    const normalizeVfsPath = (rawPath, baseCwd = '~') => {
      let s = String(rawPath || '').trim();
      if (!s || s === '~') return '~';
      if (s === '/home/zcoer/practical-workspace') return '~';
      if (s.startsWith('/home/zcoer/practical-workspace/')) s = '~/' + s.slice(32);
      const baseParts = s.startsWith('~/') ? ['~'] : (s.startsWith('/') ? ['~'] : String(baseCwd || '~').split('/'));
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

    const readVfsFile = (rawPath, baseCwd = '~') => {
      const vp = normalizeVfsPath(rawPath, baseCwd);
      if (vp.startsWith('~/') && vp.lastIndexOf('/') === 1) {
        const fname = vp.slice(2);
        const editorMeta = LANGUAGES.find((l) => l.file === fname);
        if (editorMeta) {
          const curVal = (!activeVfsPath && editorMeta.id === activeLang)
            ? codeEl.value
            : ((drafts[editorMeta.id] && drafts[editorMeta.id].code) || '');
          return { exists: true, vPath: vp, editorMeta, content: curVal };
        }
      }
      if (Object.prototype.hasOwnProperty.call(vfs.files, vp)) {
        return { exists: true, vPath: vp, editorMeta: null, content: vfs.files[vp] };
      }
      return { exists: false, vPath: vp, editorMeta: null, content: '' };
    };

    const writeVfsFile = (rawPath, content, append = false, baseCwd = '~') => {
      const vp = normalizeVfsPath(rawPath, baseCwd);
      const { parent } = splitParentBase(vp);
      if (!vfs.dirs[parent]) return { ok: false, error: `No such directory: ${parent}` };
      if (vp.startsWith('~/') && vp.lastIndexOf('/') === 1) {
        const fname = vp.slice(2);
        const editorMeta = LANGUAGES.find((l) => l.file === fname);
        if (editorMeta) {
          const prev = (!activeVfsPath && editorMeta.id === activeLang)
            ? getEditorCode()
            : ((drafts[editorMeta.id] && drafts[editorMeta.id].code) || '');
          const next = append ? prev + content : content;
          drafts[editorMeta.id] = { code: next, stdin: (drafts[editorMeta.id] && drafts[editorMeta.id].stdin) || '' };
          saveDrafts(drafts);
          if (!activeVfsPath && editorMeta.id === activeLang) { setEditorCode(next); }
          renderExplorerTree();
          return { ok: true, vPath: vp };
        }
      }
      vfs.files[vp] = append ? ((vfs.files[vp] || '') + content) : content;
      saveVfs();
      if (activeVfsPath === vp) { setEditorCode(vfs.files[vp]); }
      renderExplorerTree();
      return { ok: true, vPath: vp };
    };

    const listDirEntries = (dirPath, baseCwd = '~') => {
      const dp = normalizeVfsPath(dirPath || baseCwd, baseCwd);
      if (!vfs.dirs[dp]) return null;
      const items = [];
      Object.keys(vfs.dirs).forEach((d) => {
        if (d !== dp && splitParentBase(d).parent === dp) items.push({ name: splitParentBase(d).name + '/', type: 'dir', vPath: d });
      });
      if (dp === '~') {
        LANGUAGES.forEach((l) => items.push({ name: l.file, type: 'editor', lang: l.id, active: !activeVfsPath && l.id === activeLang, vPath: `~/${l.file}` }));
      }
      Object.keys(vfs.files).forEach((f) => {
        if (splitParentBase(f).parent === dp) items.push({ name: splitParentBase(f).name, type: 'file', active: activeVfsPath === f, vPath: f });
      });
      Object.keys(vfs.bins).forEach((b) => {
        if (splitParentBase(b).parent === dp) items.push({ name: splitParentBase(b).name + '*', type: 'bin', vPath: b });
      });
      return items;
    };

    const buildAsciiTree = (dirPath, prefix = '') => {
      const entries = listDirEntries(dirPath, dirPath) || [];
      const lines = [];
      entries.forEach((e, idx) => {
        const isLast = idx === entries.length - 1;
        lines.push(`${prefix}${isLast ? '└── ' : '├── '}${e.name}`);
        if (e.type === 'dir') {
          lines.push(...buildAsciiTree(e.vPath, prefix + (isLast ? '    ' : '│   ')));
        }
      });
      return lines;
    };

    const SHELL_CMDS = [
      'help', 'run', 'gcc', 'g++', 'python', 'python3', 'py', 'javac', 'java', 'node', 'tsc', 'sqlite3',
      'ls', 'cd', 'pwd', 'mkdir', 'rmdir', 'touch', 'cat', 'echo', 'printf', 'cp', 'mv', 'rm', 'head', 'tail',
      'wc', 'grep', 'sort', 'tree', 'find', 'diff', 'nano', 'edit', 'open', 'code', 'lang', 'calc', 'expr',
      'export', 'unset', 'alias', 'curl', 'which', 'uname', 'whoami', 'id', 'env', 'date', 'history', 'shortcuts',
      'clear', 'cls', 'exit', 'quit'
    ];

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
        if (ch === '|' || ch === '>' || ch === '<') {
          if (hadToken) { tokens.push(cur); cur = ''; hadToken = false; }
          if (ch === '>' && cmdStr[i + 1] === '>') { tokens.push('>>'); i++; }
          else if (ch === '<' && cmdStr[i + 1] === '<') { tokens.push('<<'); i++; }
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
      if (bin === 'head' || bin === 'tail') {
        const nIdx = args.indexOf('-n');
        const count = nIdx >= 0 ? (parseInt(args[nIdx + 1], 10) || 10) : 10;
        return { out: (bin === 'head' ? lines.slice(0, count) : lines.slice(-count)).join('\n'), err: '', exit: 0 };
      }
      if (bin === 'sort') {
        const desc = args.includes('-r');
        return { out: [...lines].sort((a, b) => desc ? b.localeCompare(a) : a.localeCompare(b)).join('\n'), err: '', exit: 0 };
      }
      return { out: '', err: `pipe '${bin}' unsupported (use grep, wc, head, tail, sort)`, exit: 127 };
    };

    const runDirectCodeAndReport = async (sess, langId, sourceCode, stdinText) => {
      if (langId === 'web') {
        selectLanguage('web');
        setEditorCode(sourceCode);
        persistCurrentDraft();
        runWebPreview();
        return { stdout: '[HTML/CSS/JS live preview rendered]', stderr: '', exitCode: 0 };
      }
      telStatus.textContent = 'Running...';
      telStatus.className = '';
      telTime.textContent = '...';
      telExit.textContent = '-';
      const res = await executeCode(langId, sourceCode, stdinText, pyMode);
      telEngine.textContent = res.engine || langId;
      const ok = Number(res.exitCode) === 0;
      telStatus.textContent = ok ? 'Completed' : 'Error / Non-Zero';
      telStatus.className = ok ? 'is-ok' : 'is-err';
      telTime.textContent = typeof res.elapsedMs === 'number' ? `${res.elapsedMs} ms` : '-';
      telExit.textContent = String(res.exitCode ?? '-');
      if (res.stderr) updateProblems(parseCompilerProblems(res.stderr, getActiveFileName()));
      else if (ok) updateProblems([]);
      return res;
    };

    const unescapeCString = (s) => String(s || '')
      .replace(/\\n/g, '\n')
      .replace(/\\t/g, '\t')
      .replace(/\\"/g, '"')
      .replace(/\\'/g, "'")
      .replace(/\\\\/g, '\\');

    const extractPromptStringFromLines = (linesSlice) => {
      const joined = linesSlice.join('\n');
      const literals = [];
      const reList = [
        /(?:printf|fprintf)\s*\(\s*(?:stderr\s*,\s*)?"((?:[^"\\]|\\.)*)"/g,
        /cout\s*<<\s*"((?:[^"\\]|\\.)*)"/g,
        /System\.out\.print(?:ln)?\s*\(\s*"((?:[^"\\]|\\.)*)"/g,
        /(?:print|input)\s*\(\s*["']((?:[^"'\\]|\\.)*)["']/g
      ];
      const matches = [];
      for (const re of reList) {
        let m;
        while ((m = re.exec(joined)) !== null) {
          matches.push({ idx: m.index, text: unescapeCString(m[1]) });
        }
      }
      matches.sort((a, b) => a.idx - b.idx);
      matches.forEach((m) => literals.push(m.text));
      return literals.join('');
    };

    const extractInteractiveSteps = (langId, src) => {
      const stripped = String(src || '')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/[^\n]*/g, '')
        .replace(/#[^\n]*/g, (m) => (/^\s*#\s*(?:include|define|ifdef|pragma)/.test(m) ? m : ''));
      const lines = stripped.split('\n');
      const hasLoop = /\b(?:for|while)\s*\(/.test(stripped) || /^\s*(?:for|while)\b.*:/m.test(stripped);
      const steps = [];
      let lastInputLine = -1;

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        let matched = false;
        let expectedTokens = 1;
        let takeLine = false;
        let inlinePrompt = '';

        if (langId === 'c' || langId === 'cpp') {
          const scanfM = line.match(/\bscanf\s*\(\s*"((?:[^"\\]|\\.)*)"/);
          if (scanfM) {
            matched = true;
            const fmt = scanfM[1].replace(/%%/g, '');
            const specs = fmt.match(/%(?!\*)[-+#0 .*\dhlLjzt]*[diuoxXfFeEgGaAcspn]/g) || [];
            expectedTokens = Math.max(1, specs.length);
          } else if (/\bcin\s*>>/.test(line)) {
            matched = true;
            expectedTokens = Math.max(1, (line.match(/>>/g) || []).length);
          } else if (/\b(?:fgets|getline|gets|getchar)\s*\(/.test(line)) {
            matched = true;
            takeLine = true;
          }
        } else if (langId === 'python') {
          const pyIn = line.match(/\binput\s*\(\s*(?:["']((?:[^"'\\]|\\.)*)["'])?\s*\)/);
          if (pyIn) {
            matched = true;
            takeLine = true;
            inlinePrompt = unescapeCString(pyIn[1] || '');
          } else if (/sys\.stdin/.test(line)) {
            matched = true;
            takeLine = true;
          }
        } else if (langId === 'java') {
          if (/\.\s*next(?:Int|Double|Float|Long|Line|Short|Byte)?\s*\(\s*\)/.test(line)) {
            matched = true;
            takeLine = /\.nextLine\s*\(/.test(line);
          }
        } else if (langId === 'javascript' || langId === 'typescript') {
          if (/\b(?:readline|prompt)\s*\(/.test(line)) {
            matched = true;
            takeLine = true;
          }
        }

        if (matched) {
          const lookbackStart = Math.max(lastInputLine + 1, i - 6);
          const precedingRaw = inlinePrompt || extractPromptStringFromLines(lines.slice(lookbackStart, i + 1));
          const splitIdx = precedingRaw.lastIndexOf('\n');
          const prefixBlock = splitIdx >= 0 ? precedingRaw.slice(0, splitIdx + 1) : '';
          const inlineLine = splitIdx >= 0 ? precedingRaw.slice(splitIdx + 1) : precedingRaw;
          steps.push({
            expectedTokens,
            takeLine,
            precedingBlock: prefixBlock,
            prompt: inlineLine || 'stdin>',
            rawShown: precedingRaw
          });
          lastInputLine = i;
        }
      }
      return { hasLoop, steps };
    };

    const stripPrintedPrompts = (stdoutStr, shownPrompts) => {
      let out = String(stdoutStr || '');
      for (const p of (shownPrompts || [])) {
        if (!p) continue;
        if (out.startsWith(p)) out = out.slice(p.length);
        else if (out.startsWith(p.trimEnd())) out = out.slice(p.trimEnd().length).replace(/^\s+/, '');
      }
      return out.replace(/^\r?\n/, '');
    };

    const maybePromptInteractiveStdin = (sess, langId, src, existingStdin, cmdHeader = null) => {
      if (existingStdin && String(existingStdin).length > 0) return false;
      if (!sourceReadsStdin(langId, src)) return false;
      const plan = extractInteractiveSteps(langId, src);
      const first = plan.steps[0] || { expectedTokens: 1, takeLine: false, precedingBlock: '', prompt: 'stdin>', rawShown: '' };
      if (cmdHeader) appendToSession(sess, cmdHeader, 'cmp-term-cmd');
      if (plan.hasLoop) {
        appendToSession(sess, '[Interactive input loop detected — enter each input line, then press Enter on a blank line or Ctrl+D to run]', 'cmp-term-sys');
      }
      if (first.precedingBlock && first.precedingBlock.trim()) {
        appendToSession(sess, first.precedingBlock.replace(/\n$/, ''), 'cmp-term-echo');
      }
      sess.stdinPending = {
        langId,
        src,
        hasLoop: plan.hasLoop,
        steps: plan.steps,
        stepIdx: 0,
        stepTokens: 0,
        collectedLines: [],
        shownPrompts: first.rawShown ? [first.rawShown] : [],
        currentPrompt: (first.prompt || 'stdin>').trimEnd() || 'stdin>'
      };
      setTermView('terminal');
      updatePromptLabel(sess);
      termInputEl?.focus();
      return true;
    };

    const handleReplInput = async (sess, line) => {
      const trimmed = line.trim();
      appendToSession(sess, `${termPromptEl.textContent} ${line}`, 'cmp-term-cmd');
      if (trimmed === 'clear' || trimmed === 'cls') {
        if (sess.logEl) sess.logEl.innerHTML = '';
        lastOutputText = '';
        updatePromptLabel(sess);
        return;
      }
      if (trimmed === '.exit' || trimmed === 'exit()' || trimmed === 'quit()' || trimmed === 'exit' || trimmed === 'quit' || trimmed === '.bash' || trimmed === 'bash' || trimmed === 'sh') {
        if (sess.jsWorker) { sess.jsWorker.terminate(); sess.jsWorker = null; }
        sess.replMode = null;
        sess.pyReplLines = [];
        sess.pyPendingBlock = [];
        appendToSession(sess, 'Exited REPL back to bash.', 'cmp-term-sys');
        renderSessionTabs();
        updatePromptLabel(sess);
        return;
      }
      if (sess.replMode === 'python') {
        if (!Array.isArray(sess.pyPendingBlock)) sess.pyPendingBlock = [];
        if (trimmed && (trimmed.endsWith(':') || (sess.pyPendingBlock.length > 0 && /^\s+/.test(line)))) {
          sess.pyPendingBlock.push(line);
          updatePromptLabel(sess);
          return;
        }
        if (!trimmed && sess.pyPendingBlock.length > 0) {
          line = sess.pyPendingBlock.join('\n');
          sess.pyPendingBlock = [];
          updatePromptLabel(sess);
        } else if (sess.pyPendingBlock.length > 0) {
          sess.pyPendingBlock.push(line);
          line = sess.pyPendingBlock.join('\n');
          sess.pyPendingBlock = [];
          updatePromptLabel(sess);
        }
      }
      if (!line.trim()) return;
      if (sess.replMode === 'node') {
        if (!sess.jsWorker) sess.jsWorker = createPersistentJsReplWorker();
        const res = await sess.jsWorker.evalLine(line);
        if (res.stdout) appendToSession(sess, res.stdout);
        if (res.stderr) appendToSession(sess, res.stderr, 'cmp-terminal-err');
      } else if (sess.replMode === 'python') {
        try {
          if (pyMode === 'wasm' && typeof global.loadPyodide === 'function') {
            const r = await runPyodide(line, '');
            if (r.stdout) appendToSession(sess, r.stdout);
            if (r.stderr) appendToSession(sess, r.stderr, 'cmp-terminal-err');
            return;
          }
          const tLine = line.trim();
          const isBlock = line.includes('\n');
          const looksAssignment = isBlock || /^[A-Za-z_]\w*\s*=[^=]|^(?:def |class |import |from |for |while |if |with |print\s*\()/.test(tLine);
          const candidateLine = looksAssignment ? line : `print(repr(${tLine}))`;
          const script = [...sess.pyReplLines, candidateLine].join('\n');
          const r = await executeCode('python', script, '', pyMode);
          if (r.exitCode === 0) {
            if (looksAssignment) sess.pyReplLines.push(line);
            const allOut = (r.stdout || '').split('\n');
            const newOut = allOut.slice(sess._pyPrevLines || 0).join('\n');
            sess._pyPrevLines = looksAssignment ? allOut.length : (sess._pyPrevLines || 0);
            if (newOut && newOut !== 'None') appendToSession(sess, newOut);
          } else {
            appendToSession(sess, r.stderr || 'Python REPL error', 'cmp-terminal-err');
          }
        } catch (err) {
          // Graceful offline arithmetic / print fallback when cloud sandbox & WASM CDN are unreachable
          const t = line.trim();
          const printMatch = t.match(/^print\s*\(([\s\S]*)\)$/);
          const exprCandidate = printMatch ? printMatch[1] : t;
          if (/^[\d\s+\-*/().%'"a-zA-Z_,[\]]+$/.test(exprCandidate) && !/\b(window|document|fetch|eval|Function)\b/.test(exprCandidate)) {
            try {
              const out = Function(`"use strict"; return (${exprCandidate});`)();
              appendToSession(sess, printMatch ? String(out) : JSON.stringify(out));
              return;
            } catch {}
          }
          appendToSession(sess, String(err && err.message ? err.message : err), 'cmp-terminal-err');
        }
      }
    };

    const execSingleStatement = async (sess, stmtStr) => {
      let rawTokens = tokenizeCommand(stmtStr);
      if (!rawTokens.length) return 0;

      // Expand alias if first token matches
      const firstAlias = sess.aliases[rawTokens[0]];
      if (firstAlias) rawTokens = [...tokenizeCommand(firstAlias), ...rawTokens.slice(1)];

      const segments = [];
      let curSeg = [];
      for (const tok of rawTokens) {
        if (tok === '|') { segments.push(curSeg); curSeg = []; }
        else curSeg.push(tok);
      }
      segments.push(curSeg);

      const mainTokens = segments[0];
      let outFile = '', outAppend = false, inFile = '', heredocDelim = '';
      const cleanArgs = [];
      for (let i = 0; i < mainTokens.length; i++) {
        const t = mainTokens[i];
        if ((t === '>' || t === '>>') && i + 1 < mainTokens.length) {
          outAppend = t === '>>';
          outFile = mainTokens[++i];
        } else if (t === '<' && i + 1 < mainTokens.length) {
          inFile = mainTokens[++i];
        } else if (t === '<<' && i + 1 < mainTokens.length) {
          heredocDelim = mainTokens[++i];
        } else {
          cleanArgs.push(t);
        }
      }
      if (segments.length > 1) {
        const last = segments[segments.length - 1];
        const filteredLast = [];
        for (let i = 0; i < last.length; i++) {
          if ((last[i] === '>' || last[i] === '>>') && i + 1 < last.length) {
            outAppend = last[i] === '>>';
            outFile = last[++i];
          } else filteredLast.push(last[i]);
        }
        segments[segments.length - 1] = filteredLast;
      }

      if (!cleanArgs.length) return 0;
      const binRaw = cleanArgs[0];
      const bin = binRaw.toLowerCase();
      const args = cleanArgs.slice(1);

      let stdinOverride = stdinEl.value;
      if (inFile) {
        const r = readVfsFile(inFile, sess.cwd);
        if (!r.exists) { appendToSession(sess, `bash: ${inFile}: No such file or directory`, 'cmp-terminal-err'); return 1; }
        stdinOverride = r.content;
      }

      if (bin === 'cat' && outFile && !args.length) {
        sess.heredocPending = { file: outFile, append: outAppend, delim: heredocDelim || null, lines: [] };
        updatePromptLabel(sess);
        appendToSession(sess, `[Writing to ${outFile} — type content lines; enter ${heredocDelim ? `'${heredocDelim}'` : 'Ctrl+D / empty line'} to save]`, 'cmp-term-sys');
        return 0;
      }

      if (bin === 'exit' || bin === 'quit') {
        appendToSession(sess, 'logout — Terminal session closed.', 'cmp-term-sys');
        setTimeout(() => closeSession(sess.id), 60);
        return 0;
      }
      if (bin === 'clear' || bin === 'cls') {
        if (sess.logEl) sess.logEl.innerHTML = '';
        lastOutputText = '';
        return 0;
      }

      let outText = '', errText = '', exitCode = 0, suppressEmit = false;

      if (bin === 'help' || bin === 'man') {
        outText =
          'ZCOER VS Code Terminal — Live Shell, Interactive REPL & Compiler Toolchain:\n' +
          '  Interactive Languages & REPLs:\n' +
          '    python | python3            Start interactive Python REPL (>>>) or run python <file.py>\n' +
          '    node                        Start interactive JavaScript REPL (>) or run node <file.js>\n' +
          '    gcc [file.c] [-o bin]       Compile C; chain && ./bin (supports interactive scanf!)\n' +
          '    g++ [file.cpp] [-o bin]     Compile C++17; chain && ./bin\n' +
          '    javac / java / tsc / sqlite3 / run [file]\n' +
          '  Engineering & POSIX Shell Tools (~ = /home/zcoer/practical-workspace):\n' +
          '    calc <expr>                 Scientific math (e.g. calc sqrt(3^2 + 4^2), sin(pi/6))\n' +
          '    time <cmd>                  Measure wall-clock execution duration (e.g. time run main.c)\n' +
          '    ls [-la] | tree | find | cd <dir> | pwd | mkdir <d> | touch <f> | diff <a b>\n' +
          '    cat <f> | cat > <f> | head | tail | wc | grep | sort | cp | mv | rm [-rf]\n' +
          '    history [-c] | reset | nano/edit/open/code <f> | export K=V | curl <url>\n' +
          '  Session Control: exit (leave terminal), Ctrl+` (toggle), Ctrl+L (clear), Ctrl+D (EOF)';
        appendToSession(sess, outText, 'cmp-term-sys');
        return 0;
      }
      if (bin === 'reset') {
        if (sess.logEl) sess.logEl.innerHTML = '';
        updateProblems([]);
        lastOutputText = '';
        appendToSession(sess, 'Terminal and diagnostics reset.', 'cmp-term-sys');
        return 0;
      }
      if (bin === 'time' && args.length) {
        const t0 = performance.now();
        const code = await execSingleStatement(sess, args.join(' '));
        const ms = Math.round(performance.now() - t0);
        appendToSession(sess, `\nreal\t${(ms / 1000).toFixed(3)}s (${ms} ms)`, 'cmp-term-sys');
        return code;
      }
      if (bin === 'shortcuts') { shortcutsModal?.classList.add('open'); return 0; }
      if (bin === 'pwd') {
        outText = sess.cwd === '~' ? '/home/zcoer/practical-workspace' : `/home/zcoer/practical-workspace/${sess.cwd.slice(2)}`;
      } else if (bin === 'whoami') { outText = 'student'; }
      else if (bin === 'id') { outText = 'uid=1000(student) gid=1000(zcoer-lab) groups=1000(zcoer-lab)'; }
      else if (bin === 'uname') { outText = args.includes('-a') ? 'Linux zcoer-ide 6.8.0-wasm #1 SMP x86_64 GNU/Linux' : 'Linux'; }
      else if (bin === 'date') { outText = new Date().toString(); }
      else if (bin === 'history') {
        if (args[0] === '-c') { sess.history = []; sess.histPos = 0; suppressEmit = true; }
        else outText = sess.history.map((c, i) => `  ${String(i + 1).padStart(3, ' ')}  ${c}`).join('\n');
      }
      else if (bin === 'export') {
        const expr = args.join(' ');
        const eq = expr.indexOf('=');
        if (eq > 0) { sess.env[expr.slice(0, eq).trim()] = expr.slice(eq + 1); suppressEmit = true; }
        else outText = Object.entries(sess.env).map(([k, v]) => `declare -x ${k}="${v}"`).join('\n');
      } else if (bin === 'unset') {
        args.forEach((k) => delete sess.env[k]);
        suppressEmit = true;
      } else if (bin === 'alias') {
        const expr = args.join(' ');
        const eq = expr.indexOf('=');
        if (eq > 0) { sess.aliases[expr.slice(0, eq).trim()] = expr.slice(eq + 1).replace(/^['"]|['"]$/g, ''); suppressEmit = true; }
        else outText = Object.entries(sess.aliases).map(([k, v]) => `alias ${k}='${v}'`).join('\n');
      } else if (bin === 'env') {
        const baseEnv = { USER: 'student', HOME: '/home/zcoer/practical-workspace', PWD: sess.cwd, SHELL: '/bin/bash', ACTIVE_FILE: getActiveFileName(), ...sess.env };
        outText = Object.entries(baseEnv).map(([k, v]) => `${k}=${v}`).join('\n');
      } else if (bin === 'which') {
        const q = (args[0] || '').toLowerCase();
        if (!q) { errText = 'usage: which <command>'; exitCode = 1; }
        else if (SHELL_CMDS.includes(q)) outText = `/usr/bin/${q}`;
        else { errText = `${q} not found`; exitCode = 1; }
      } else if (bin === 'echo' || bin === 'printf') {
        const filteredArgs = (bin === 'echo' && args[0] === '-e') ? args.slice(1) : args;
        const expanded = filteredArgs.map((a) => a.replace(/\$([A-Za-z_]\w*)/g, (_, k) => {
          if (k === 'USER') return 'student';
          if (k === 'PWD') return sess.cwd === '~' ? '/home/zcoer/practical-workspace' : sess.cwd;
          return sess.env[k] !== undefined ? sess.env[k] : '';
        }));
        outText = expanded.join(bin === 'printf' ? '' : ' ');
      } else if (bin === 'calc' || bin === 'expr') {
        const rawExpr = args.join(' ').trim();
        const normalized = rawExpr.replace(/\^/g, '**');
        if (!normalized || !/^[0-9+\-*/%().,\s_a-zA-Z]+$/.test(normalized) || /\b(window|document|globalThis|fetch|eval|Function)\b/.test(normalized)) {
          errText = `Invalid engineering expression: ${rawExpr}`;
          exitCode = 1;
        } else {
          try {
            const val = Function('sin', 'cos', 'tan', 'sqrt', 'log', 'log10', 'pow', 'abs', 'pi', 'e', `"use strict"; return (${normalized});`)(
              Math.sin, Math.cos, Math.tan, Math.sqrt, Math.log, Math.log10, Math.pow, Math.abs, Math.PI, Math.E
            );
            outText = String(val);
          } catch (e) { errText = e.message; exitCode = 1; }
        }
      } else if (bin === 'tree') {
        const dirTgt = normalizeVfsPath(args[0] || sess.cwd, sess.cwd);
        if (!vfs.dirs[dirTgt]) { errText = `tree: '${args[0]}': No such directory`; exitCode = 1; }
        else outText = `${dirTgt}/\n${buildAsciiTree(dirTgt).join('\n')}`;
      } else if (bin === 'find') {
        const patIdx = args.indexOf('-name');
        const pat = patIdx >= 0 ? args[patIdx + 1] : '';
        const globRe = pat ? new RegExp('^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i') : null;
        const allPaths = [
          ...Object.keys(vfs.dirs),
          ...LANGUAGES.map((l) => `~/${l.file}`),
          ...Object.keys(vfs.files)
        ];
        outText = allPaths.filter((p) => !globRe || globRe.test(p.split('/').pop())).join('\n');
      } else if (bin === 'diff') {
        if (args.length < 2) { errText = 'usage: diff <file1> <file2>'; exitCode = 1; }
        else {
          const f1 = readVfsFile(args[0], sess.cwd), f2 = readVfsFile(args[1], sess.cwd);
          if (!f1.exists || !f2.exists) { errText = `diff: missing file`; exitCode = 1; }
          else {
            const a = f1.content.split('\n'), b = f2.content.split('\n'), d = [];
            for (let i = 0; i < Math.max(a.length, b.length); i++) {
              if (a[i] !== b[i]) {
                if (a[i] !== undefined) d.push(`- ${i + 1}: ${a[i]}`);
                if (b[i] !== undefined) d.push(`+ ${i + 1}: ${b[i]}`);
              }
            }
            outText = d.length ? d.join('\n') : '(files are identical)';
          }
        }
      } else if (bin === 'cd') {
        const target = normalizeVfsPath(args[0] || '~', sess.cwd);
        if (!vfs.dirs[target]) { errText = `bash: cd: ${args[0]}: No such directory`; exitCode = 1; }
        else { sess.cwd = target; updatePromptLabel(sess); suppressEmit = true; }
      } else if (bin === 'mkdir') {
        const targets = args.filter((a) => !a.startsWith('-'));
        if (!targets.length) { errText = 'mkdir: missing operand'; exitCode = 1; }
        for (const t of targets) {
          const vp = normalizeVfsPath(t, sess.cwd);
          if (args.includes('-p')) {
            const parts = vp.split('/');
            let acc = parts[0];
            for (let i = 1; i < parts.length; i++) { acc += '/' + parts[i]; vfs.dirs[acc] = true; }
          } else {
            const { parent } = splitParentBase(vp);
            if (!vfs.dirs[parent]) { errText = `mkdir: cannot create '${t}': No such directory`; exitCode = 1; break; }
            vfs.dirs[vp] = true;
          }
        }
        saveVfs();
        renderExplorerTree();
        suppressEmit = exitCode === 0;
      } else if (bin === 'rmdir') {
        const vp = normalizeVfsPath(args[0], sess.cwd);
        if (!args[0] || vp === '~' || !vfs.dirs[vp]) { errText = `rmdir: failed to remove '${args[0] || ''}': Invalid directory`; exitCode = 1; }
        else { delete vfs.dirs[vp]; saveVfs(); renderExplorerTree(); suppressEmit = true; }
      } else if (bin === 'touch') {
        const targets = args.filter((a) => !a.startsWith('-'));
        if (!targets.length) { errText = 'touch: missing file operand'; exitCode = 1; }
        for (const t of targets) {
          const existing = readVfsFile(t, sess.cwd);
          if (!existing.exists) {
            const w = writeVfsFile(t, '', false, sess.cwd);
            if (!w.ok) { errText = w.error; exitCode = 1; break; }
          }
        }
        suppressEmit = exitCode === 0;
      } else if (bin === 'ls') {
        const longFmt = args.some((a) => a.startsWith('-') && a.includes('l'));
        const targetDir = args.find((a) => !a.startsWith('-')) || sess.cwd;
        const entries = listDirEntries(targetDir, sess.cwd);
        if (!entries) { errText = `ls: cannot access '${targetDir}': No such directory`; exitCode = 1; }
        else if (longFmt) {
          outText = entries.map((e) => {
            const perm = e.type === 'dir' ? 'drwxr-xr-x' : (e.type === 'bin' ? '-rwxr-xr-x' : '-rw-r--r--');
            const sz = e.type === 'dir' ? 4096 : readVfsFile(e.vPath, sess.cwd).content.length;
            return `${perm}  student  ${String(sz).padStart(6, ' ')}  ${e.name}${e.active ? '  (open)' : ''}`;
          }).join('\n');
        } else {
          outText = entries.map((e) => (e.active ? `*${e.name}` : e.name)).join('   ');
        }
      } else if (bin === 'cat') {
        if (!args.length) { errText = 'cat: missing file operand'; exitCode = 1; }
        else {
          const chunks = [];
          for (const f of args.filter((a) => !a.startsWith('-'))) {
            const r = readVfsFile(f, sess.cwd);
            if (!r.exists) { errText = `cat: ${f}: No such file or directory`; exitCode = 1; break; }
            chunks.push(r.content);
          }
          outText = chunks.join('\n');
        }
      } else if (bin === 'head' || bin === 'tail' || bin === 'wc' || bin === 'grep' || bin === 'sort') {
        let nVal = 10;
        const files = [];
        for (let i = 0; i < args.length; i++) {
          if (args[i] === '-n' && i + 1 < args.length) nVal = parseInt(args[++i], 10) || 10;
          else if (!args[i].startsWith('-')) files.push(args[i]);
        }
        const fname = bin === 'grep' ? files[1] : files[0];
        if (!fname || (bin === 'grep' && !files[0])) { errText = `${bin}: missing file operand`; exitCode = 1; }
        else {
          const r = readVfsFile(fname, sess.cwd);
          if (!r.exists) { errText = `${bin}: ${fname}: No such file`; exitCode = 1; }
          else {
            const pipeArgs = bin === 'grep'
              ? [bin, ...args.filter((a) => a.startsWith('-')), files[0]]
              : (bin === 'head' || bin === 'tail' ? [bin, '-n', String(nVal)] : [bin, ...args.filter((a) => a.startsWith('-'))]);
            const res = applyFilterPipe(r.content, pipeArgs);
            outText = res.out; exitCode = res.exit;
          }
        }
      } else if (bin === 'cp' || bin === 'mv') {
        if (args.length < 2) { errText = `usage: ${bin} <source> <dest>`; exitCode = 1; }
        else {
          const src = readVfsFile(args[0], sess.cwd);
          if (!src.exists) { errText = `${bin}: cannot stat '${args[0]}': No such file`; exitCode = 1; }
          else {
            const wr = writeVfsFile(args[1], src.content, false, sess.cwd);
            if (!wr.ok) { errText = wr.error; exitCode = 1; }
            else if (bin === 'mv' && !src.editorMeta) { delete vfs.files[src.vPath]; saveVfs(); renderExplorerTree(); suppressEmit = true; }
            else suppressEmit = true;
          }
        }
      } else if (bin === 'rm') {
        const targets = args.filter((a) => !a.startsWith('-'));
        if (!targets.length) { errText = 'rm: missing operand'; exitCode = 1; }
        for (const t of targets) {
          const vp = normalizeVfsPath(t, sess.cwd);
          if (vfs.files[vp] !== undefined) { delete vfs.files[vp]; saveVfs(); }
          else if (vfs.bins[vp]) { delete vfs.bins[vp]; saveVfs(); }
          else if (vfs.dirs[vp] && vp !== '~' && args.some((a) => a.includes('r'))) {
            Object.keys(vfs.files).forEach((k) => { if (k.startsWith(vp + '/')) delete vfs.files[k]; });
            Object.keys(vfs.dirs).forEach((k) => { if (k === vp || k.startsWith(vp + '/')) delete vfs.dirs[k]; });
            saveVfs();
          } else {
            errText = `rm: cannot remove '${t}': No such user file`; exitCode = 1; break;
          }
        }
        renderExplorerTree();
        suppressEmit = exitCode === 0;
      } else if (bin === 'open' || bin === 'code' || bin === 'nano' || bin === 'edit') {
        const fname = args[0];
        if (!fname) { errText = `usage: ${bin} <file>`; exitCode = 1; }
        else {
          const vp = normalizeVfsPath(fname, sess.cwd);
          openFileInEditor(vp);
          outText = `Opened ${vp} in editor.`;
        }
      } else if (bin === 'lang') {
        const target = (args[0] || '').toLowerCase();
        if (!LANGUAGES.some((l) => l.id === target)) { errText = `Usage: lang <${LANGUAGES.map((l) => l.id).join('|')}>`; exitCode = 1; }
        else { selectLanguage(target); outText = `Switched language to ${getLangMeta(target).label}`; }
      } else if (bin === 'curl') {
        const url = args.find((a) => !a.startsWith('-'));
        if (!url) { errText = 'curl: missing URL'; exitCode = 1; }
        else {
          try {
            const resp = await fetch(url);
            const txt = await resp.text();
            outText = `HTTP ${resp.status}\n${txt.slice(0, 1200)}`;
            if (!resp.ok) exitCode = 1;
          } catch (e) { errText = `curl: ${e.message}`; exitCode = 1; }
        }
      } else if (bin === 'python' || bin === 'python3' || bin === 'py') {
        if (args[0] === '-V' || args[0] === '--version') {
          outText = pyMode === 'wasm' ? 'Python 3.12 (Pyodide Browser WASM)' : 'Python 3.15.2 (ZCOER Zero-Install Sandbox)';
        } else if (args[0] === '-c') {
          const snippet = args.slice(1).join(' ');
          if (!snippet) { errText = 'python: argument expected for -c'; exitCode = 2; }
          else {
            const res = await runDirectCodeAndReport(sess, 'python', snippet, stdinOverride);
            outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
          }
        } else if (!args.length) {
          sess.replMode = 'python';
          sess.pyReplLines = [];
          sess._pyPrevLines = 0;
          renderSessionTabs();
          updatePromptLabel(sess);
          appendToSession(sess, 'Python 3 Interactive REPL (type Python expressions; exit() or Ctrl+D to exit)', 'cmp-term-sys');
          return 0;
        } else {
          const fname = args.find((a) => !a.startsWith('-')) || 'main.py';
          const rf = readVfsFile(fname, sess.cwd);
          if (!rf.exists) { errText = `python: can't open file '${fname}'`; exitCode = 2; }
          else if (!rf.content.trim()) { errText = `python: '${fname}' is empty`; exitCode = 1; }
          else if (maybePromptInteractiveStdin(sess, 'python', rf.content, stdinOverride)) { return 0; }
          else {
            const res = await runDirectCodeAndReport(sess, 'python', rf.content, stdinOverride);
            outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
          }
        }
      } else if (bin === 'node') {
        if (args[0] === '-v' || args[0] === '--version') {
          outText = 'v22.0.0 (Browser ES23 Web Worker)';
        } else if (args[0] === '-e' || args[0] === '-p') {
          const rawSnippet = args.slice(1).join(' ');
          const codeRun = args[0] === '-p' ? `console.log(${rawSnippet});` : rawSnippet;
          const res = await runDirectCodeAndReport(sess, 'javascript', codeRun, stdinOverride);
          outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
        } else if (!args.length) {
          sess.replMode = 'node';
          renderSessionTabs();
          updatePromptLabel(sess);
          appendToSession(sess, 'Welcome to ZCOER Node v22 ES23 REPL (persistent state; type .exit or Ctrl+D to quit)', 'cmp-term-sys');
          return 0;
        } else {
          const fname = args.find((a) => !a.startsWith('-')) || 'main.js';
          const rf = readVfsFile(fname, sess.cwd);
          if (!rf.exists) { errText = `Error: Cannot find module '${fname}'`; exitCode = 1; }
          else if (!rf.content.trim()) { errText = `node: '${fname}' is empty`; exitCode = 1; }
          else {
            const res = await runDirectCodeAndReport(sess, 'javascript', rf.content, stdinOverride);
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
        const rf = readVfsFile(srcFile, sess.cwd);
        if (!rf.exists) { errText = `${bin}: error: ${srcFile}: No such file or directory`; exitCode = 1; }
        else if (!rf.content.trim()) { errText = `${bin}: fatal error: ${srcFile} is empty`; exitCode = 1; }
        else {
          const res = await runDirectCodeAndReport(sess, langId, rf.content, stdinOverride);
          exitCode = Number(res.exitCode ?? 0);
          if (exitCode !== 0) {
            errText = res.stderr || `${bin}: compilation failed`;
          } else {
            const binVPath = normalizeVfsPath(outName, sess.cwd);
            vfs.bins[binVPath] = { langId, srcFile, code: rf.content, updatedAt: Date.now() };
            saveVfs();
            renderExplorerTree();
            if (explicitCompile) outText = `Compiled ${srcFile} -> ${outName} (run ./${outName.replace(/^\.\//, '')})`;
            else outText = res.stdout || '';
            if (res.stderr) errText = res.stderr;
          }
        }
      } else if (bin === 'javac') {
        const srcFile = args.find((a) => !a.startsWith('-')) || 'Main.java';
        const rf = readVfsFile(srcFile, sess.cwd);
        if (!rf.exists || !rf.content.trim()) { errText = `javac: file not found or empty: ${srcFile}`; exitCode = 1; }
        else {
          const res = await runDirectCodeAndReport(sess, 'java', rf.content, stdinOverride);
          exitCode = Number(res.exitCode ?? 0);
          if (exitCode !== 0) errText = res.stderr || 'javac: compilation failed';
          else {
            const clsMatch = rf.content.match(/\b(?:public\s+)?class\s+([A-Za-z_$][\w$]*)/);
            const clsName = clsMatch ? clsMatch[1] : 'Main';
            vfs.bins[normalizeVfsPath(clsName, sess.cwd)] = { langId: 'java', srcFile, code: rf.content, updatedAt: Date.now() };
            saveVfs();
            renderExplorerTree();
            outText = `Compiled ${srcFile} -> ${clsName}.class (run: java ${clsName})`;
          }
        }
      } else if (bin === 'java') {
        const clsName = (args[0] || 'Main').replace(/\.class$/i, '');
        const binEntry = vfs.bins[normalizeVfsPath(clsName, sess.cwd)];
        const javaCode = binEntry ? binEntry.code : readVfsFile('Main.java', sess.cwd).content;
        if (!javaCode.trim()) { errText = `Error: Could not find or load main class ${clsName}`; exitCode = 1; }
        else if (maybePromptInteractiveStdin(sess, 'java', javaCode, stdinOverride)) { return 0; }
        else {
          const res = await runDirectCodeAndReport(sess, 'java', javaCode, stdinOverride);
          outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
        }
      } else if (bin === 'tsc' || bin === 'ts-node') {
        const fname = args.find((a) => !a.startsWith('-')) || 'main.ts';
        const rf = readVfsFile(fname, sess.cwd);
        if (!rf.exists || !rf.content.trim()) { errText = `${bin}: file not found or empty: ${fname}`; exitCode = 1; }
        else {
          const res = await runDirectCodeAndReport(sess, 'typescript', rf.content, stdinOverride);
          outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
        }
      } else if (bin === 'sqlite3') {
        const argSql = args.find((a) => /SELECT|CREATE|INSERT|UPDATE|DELETE|PRAGMA|WITH/i.test(a));
        const fname = !argSql ? (args.find((a) => !a.startsWith('-')) || 'query.sql') : '';
        const sqlText = argSql || readVfsFile(fname, sess.cwd).content;
        if (!sqlText || !sqlText.trim()) { errText = `sqlite3: empty query (${fname || 'inline'})`; exitCode = 1; }
        else {
          const res = await runDirectCodeAndReport(sess, 'sql', sqlText, '');
          outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
        }
      } else if (bin === 'run') {
        const targetArg = args[0] ? args[0].toLowerCase() : '';
        if (targetArg) {
          const meta = LANGUAGES.find((l) => l.id === targetArg || l.file.toLowerCase() === targetArg);
          if (meta && meta.id !== activeLang) selectLanguage(meta.id);
        }
        const liveSrc = getEditorCode();
        if (!liveSrc.trim()) {
          appendToSession(sess, 'Editor is empty. Write your code above or load an optional snippet:', 'cmp-terminal-err');
          appendEmptyEditorAction(sess);
          return 1;
        } else if (maybePromptInteractiveStdin(sess, activeLang, liveSrc, stdinOverride)) { return 0; }
        else {
          const res = await runDirectCodeAndReport(sess, activeLang, liveSrc, stdinOverride);
          outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
        }
      } else if (binRaw.startsWith('./') || binRaw.startsWith('~/') || bin === 'a.out') {
        const normTarget = normalizeVfsPath(binRaw.startsWith('./') ? binRaw.slice(2) : binRaw, sess.cwd);
        const compiled = vfs.bins[normTarget];
        const liveSrc = getEditorCode();
        if (compiled) {
          if (maybePromptInteractiveStdin(sess, compiled.langId, compiled.code, stdinOverride)) return 0;
          const res = await runDirectCodeAndReport(sess, compiled.langId, compiled.code, stdinOverride);
          outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
        } else if (bin === './a.out' || bin === 'a.out') {
          if (!liveSrc.trim()) { errText = 'bash: ./a.out: No binary found & editor is empty.'; exitCode = 127; }
          else if (maybePromptInteractiveStdin(sess, activeLang, liveSrc, stdinOverride)) return 0;
          else {
            const res = await runDirectCodeAndReport(sess, activeLang, liveSrc, stdinOverride);
            outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
          }
        } else {
          errText = `bash: ${binRaw}: No such executable in workspace. Compile with gcc/g++ -o first.`;
          exitCode = 127;
        }
      } else {
        errText = `bash: ${binRaw}: command not found. Type 'help' to see commands.`;
        exitCode = 127;
      }

      for (let p = 1; p < segments.length; p++) {
        if (!segments[p].length) continue;
        const piped = applyFilterPipe(outText, segments[p]);
        outText = piped.out;
        if (piped.err) errText = (errText ? errText + '\n' : '') + piped.err;
        if (piped.exit !== 0 && p === segments.length - 1) exitCode = piped.exit;
      }

      if (outFile && !errText) {
        const wr = writeVfsFile(outFile, outText + (outText && !outText.endsWith('\n') ? '\n' : ''), outAppend, sess.cwd);
        if (!wr.ok) { appendToSession(sess, wr.error, 'cmp-terminal-err'); return 1; }
        return exitCode;
      }

      if (!suppressEmit) {
        if (outText) appendToSession(sess, outText);
        if (errText) appendToSession(sess, errText, 'cmp-terminal-err');
      }
      return exitCode;
    };

    const runShellCommand = (rawCmd, sess = getActiveSession()) => {
      if (!sess) return Promise.resolve();
      const rawLine = String(rawCmd ?? '');
      sess.queue = sess.queue.then(async () => {
        // Check pending interactive modes first (heredoc / stdin / REPL)
        if (sess.heredocPending) {
          const isEnd = sess.heredocPending.delim
            ? rawLine.trim() === sess.heredocPending.delim
            : rawLine.trim() === '';
          if (isEnd) {
            const hp = sess.heredocPending;
            sess.heredocPending = null;
            updatePromptLabel(sess);
            const wr = writeVfsFile(hp.file, hp.lines.join('\n') + (hp.lines.length ? '\n' : ''), hp.append, sess.cwd);
            appendToSession(sess, wr.ok ? `[Saved ${hp.lines.length} line(s) to ${hp.file}]` : wr.error, wr.ok ? 'cmp-term-ok' : 'cmp-terminal-err');
          } else {
            sess.heredocPending.lines.push(rawLine);
            appendToSession(sess, `> ${rawLine}`, 'cmp-term-sys');
          }
          return;
        }

        if (sess.stdinPending) {
          const sp = sess.stdinPending;
          const finishInteractiveRun = async () => {
            sess.stdinPending = null;
            isRunning = true;
            if (runBtn) { runBtn.disabled = true; runBtn.textContent = 'Running...'; }
            if (termPromptEl) { termPromptEl.className = 'cmp-term-prompt is-stdin'; termPromptEl.textContent = ''; }
            try {
              const res = await runDirectCodeAndReport(sess, sp.langId, sp.src, sp.collectedLines.join('\n'));
              const cleanOut = stripPrintedPrompts(res.stdout || '', sp.shownPrompts);
              if (cleanOut) appendToSession(sess, cleanOut);
              else if (!res.stderr) appendToSession(sess, '(Process exited cleanly)', 'cmp-term-sys');
              if (res.stderr) appendToSession(sess, res.stderr, 'cmp-terminal-err');
            } catch (err) {
              appendToSession(sess, String(err && err.message ? err.message : err), 'cmp-terminal-err');
            } finally {
              isRunning = false;
              if (runBtn) { runBtn.disabled = false; runBtn.innerHTML = `${ZCOER.icon('play', 13)} Run Code`; }
              updatePromptLabel(sess);
              termInputEl?.focus();
            }
          };

          if (rawLine.trim() === '' && sp.collectedLines.length > 0) {
            await finishInteractiveRun();
            return;
          }

          appendToSession(sess, `${sp.currentPrompt ? sp.currentPrompt + ' ' : ''}${rawLine}`, 'cmp-term-echo');
          sp.collectedLines.push(rawLine);

          if (!sp.hasLoop && sp.steps && sp.steps.length) {
            const curStep = sp.steps[sp.stepIdx];
            const addedTokens = rawLine.trim() ? rawLine.trim().split(/\s+/).length : 0;
            sp.stepTokens += addedTokens;
            const stepSatisfied = curStep.takeLine
              ? rawLine.length > 0
              : (sp.stepTokens >= curStep.expectedTokens);

            if (stepSatisfied) {
              sp.stepIdx += 1;
              sp.stepTokens = 0;
              if (sp.stepIdx >= sp.steps.length) {
                await finishInteractiveRun();
                return;
              }
              const nextStep = sp.steps[sp.stepIdx];
              if (nextStep.precedingBlock && nextStep.precedingBlock.trim()) {
                appendToSession(sess, nextStep.precedingBlock.replace(/\n$/, ''), 'cmp-term-echo');
              }
              if (nextStep.rawShown) sp.shownPrompts.push(nextStep.rawShown);
              sp.currentPrompt = (nextStep.prompt || 'stdin>').trimEnd() || 'stdin>';
            } else {
              sp.currentPrompt = '';
            }
            updatePromptLabel(sess);
          }
          return;
        }

        if (sess.replMode) {
          await handleReplInput(sess, rawLine);
          return;
        }

        const cmdLine = rawLine.trim();
        if (!cmdLine) return;
        sess.history.push(cmdLine);
        sess.histPos = sess.history.length;
        appendToSession(sess, `student@zcoer-lab:${sess.cwd}$ ${cmdLine}`, 'cmp-term-cmd');

        const chain = splitShellChain(cmdLine);
        let lastStatus = 0;
        for (let i = 0; i < chain.length; i++) {
          if (i > 0 && chain[i - 1].op === '&&' && lastStatus !== 0) break;
          lastStatus = await execSingleStatement(sess, chain[i].cmd);
          if (!termSessions.some((s) => s.id === sess.id)) break;
        }
      });
      return sess.queue;
    };

    // Click anywhere inside dark terminal viewport focuses input cleanly & handles inline CTA buttons
    termViewport?.addEventListener('click', (e) => {
      const actBtn = e.target.closest('[data-term-act]');
      if (actBtn) {
        const act = actBtn.getAttribute('data-term-act');
        if (act === 'load-starter') {
          const list = (ZCOER.compilerExtras && ZCOER.compilerExtras.SNIPPETS && ZCOER.compilerExtras.SNIPPETS[activeLang]) || [];
          if (list.length) loadSnippetItem(list[0]);
        } else if (act === 'open-snippets') {
          openPalette('snippet');
        } else if (act === 'ai-fix') {
          openAiModal('debug');
        } else if (act === 'show-problems') {
          setTermView('problems');
        }
        return;
      }
      const sel = global.getSelection ? global.getSelection().toString() : '';
      if (!sel && termInputEl) termInputEl.focus();
    });

    document.querySelectorAll('[data-qcmd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qcmd = String(btn.getAttribute('data-qcmd') || '');
        const s = ensureTerminalVisible();
        if (qcmd === 'clear') {
          if (s && s.logEl) s.logEl.innerHTML = '';
          lastOutputText = '';
          termInputEl?.focus();
          return;
        }
        if (s && (s.replMode || s.stdinPending || s.heredocPending)) {
          const prev = s.replMode;
          if (s.jsWorker) { s.jsWorker.terminate(); s.jsWorker = null; }
          s.replMode = null;
          s.pyReplLines = [];
          s.pyPendingBlock = [];
          s.stdinPending = null;
          s.heredocPending = null;
          renderSessionTabs();
          updatePromptLabel(s);
          if (qcmd === 'exit') {
            appendToSession(s, `Exited ${prev || 'interactive'} mode cleanly back to bash.`, 'cmp-term-sys');
            termInputEl?.focus();
            return;
          }
        }
        runShellCommand(qcmd, s);
        termInputEl?.focus();
      });
    });

    if (termInputEl) {
      termInputEl.addEventListener('keydown', (e) => {
        const sess = getActiveSession();
        if (!sess) return;
        if ((e.ctrlKey || e.metaKey) && (e.key === '`' || e.code === 'Backquote' || String(e.key || '').toLowerCase() === 'j')) {
          e.preventDefault();
          toggleTerminalPanel();
          return;
        }
        if (e.ctrlKey && String(e.key || '').toLowerCase() === 'l') {
          e.preventDefault();
          if (sess.logEl) sess.logEl.innerHTML = '';
          lastOutputText = '';
          return;
        }
        if (e.ctrlKey && String(e.key || '').toLowerCase() === 'd') {
          e.preventDefault();
          if (sess.heredocPending || sess.stdinPending) {
            runShellCommand('', sess);
          } else if (sess.replMode) {
            runShellCommand('.exit', sess);
          } else {
            runShellCommand('exit', sess);
          }
          return;
        }
        if (e.ctrlKey && String(e.key || '').toLowerCase() === 'c' && !termInputEl.value) {
          e.preventDefault();
          if (sess.stdinPending) { sess.stdinPending = null; updatePromptLabel(sess); }
          if (sess.heredocPending) { sess.heredocPending = null; updatePromptLabel(sess); }
          appendToSession(sess, `${termPromptEl.textContent} ^C`, 'cmp-term-sys');
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          const v = termInputEl.value;
          termInputEl.value = '';
          runShellCommand(v, sess);
        } else if (e.key === 'ArrowUp' && !sess.replMode && !sess.stdinPending && !sess.heredocPending) {
          e.preventDefault();
          if (sess.history.length) {
            sess.histPos = Math.max(0, sess.histPos - 1);
            termInputEl.value = sess.history[sess.histPos] || '';
          }
        } else if (e.key === 'ArrowDown' && !sess.replMode && !sess.stdinPending && !sess.heredocPending) {
          e.preventDefault();
          if (sess.histPos < sess.history.length - 1) {
            sess.histPos += 1;
            termInputEl.value = sess.history[sess.histPos] || '';
          } else {
            sess.histPos = sess.history.length;
            termInputEl.value = '';
          }
        } else if (e.key === 'Tab') {
          e.preventDefault();
          const rawVal = termInputEl.value;
          const parts = rawVal.split(/\s+/);
          const last = parts[parts.length - 1] || '';
          const lastLower = last.toLowerCase();
          if (!lastLower) return;
          const dirEntries = (listDirEntries(sess.cwd, sess.cwd) || []).map((x) => x.name.replace(/\*$/, ''));
          const pool = parts.length <= 1 ? SHELL_CMDS.concat(dirEntries) : dirEntries.concat(SHELL_CMDS);
          const hit = pool.find((m) => m.toLowerCase().startsWith(lastLower));
          if (hit) {
            parts[parts.length - 1] = hit;
            termInputEl.value = parts.join(' ') + (hit.endsWith('/') ? '' : ' ');
          }
        }
      });
    }

    // Explorer Sidebar Multi-View Switcher (Explorer / Global Search / Snippets / Settings)
    const setSidebarView = (viewName, toggleIfSame = true) => {
      if (toggleIfSame && activeSideView === viewName && !shellEl.classList.contains('no-explorer')) {
        shellEl.classList.add('no-explorer');
        document.querySelectorAll('[data-side-view]').forEach((b) => b.classList.remove('active'));
        if (cm) setTimeout(() => cm.refresh(), 40);
        return;
      }
      activeSideView = viewName;
      shellEl.classList.remove('no-explorer');
      document.querySelectorAll('[data-side-view]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-side-view') === viewName));
      document.querySelectorAll('[data-side-panel]').forEach((p) => p.classList.toggle('active', p.getAttribute('data-side-panel') === viewName));
      if (viewName === 'search') setTimeout(() => globalSearchInput?.focus(), 40);
      if (viewName === 'snippets') renderSidebarSnippets();
      if (cm) setTimeout(() => cm.refresh(), 40);
    };

    document.querySelectorAll('[data-side-view]').forEach((btn) => {
      btn.addEventListener('click', () => setSidebarView(btn.getAttribute('data-side-view'), true));
    });

    const openInlineCreate = (mode = 'file') => {
      setSidebarView('explorer', false);
      inlineCreateMode = mode;
      if (inlineCreateRow && inlineCreateInput) {
        inlineCreateRow.style.display = 'block';
        inlineCreateInput.value = '';
        inlineCreateInput.placeholder = mode === 'dir' ? 'folder/name (Enter to save, Esc cancel)' : 'filename.c / notes.py (Enter to save)';
        inlineCreateInput.focus();
      }
    };
    const commitInlineCreate = () => {
      const raw = (inlineCreateInput?.value || '').trim();
      if (inlineCreateRow) inlineCreateRow.style.display = 'none';
      if (!raw) return;
      const vp = normalizeVfsPath(raw, '~');
      if (inlineCreateMode === 'dir') {
        vfs.dirs[vp] = true;
        saveVfs();
        renderExplorerTree();
        showToast(`Created folder ${vp}/`);
      } else {
        const w = writeVfsFile(vp, '', false, '~');
        if (!w.ok) showToast(w.error);
        else openFileInEditor(vp);
      }
    };
    newFileBtn?.addEventListener('click', () => openInlineCreate('file'));
    newDirBtn?.addEventListener('click', () => openInlineCreate('dir'));
    inlineCreateInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); commitInlineCreate(); }
      else if (e.key === 'Escape') { if (inlineCreateRow) inlineCreateRow.style.display = 'none'; focusEditor(); }
    });

    const runWorkspaceSearch = () => {
      if (!globalSearchResults) return;
      const q = (globalSearchInput?.value || '').trim().toLowerCase();
      if (!q) {
        globalSearchResults.innerHTML = '<div style="padding:10px; font-size:12px; color:var(--vsc-muted);">Type text to search across all workspace files.</div>';
        return;
      }
      const hits = [];
      LANGUAGES.forEach((l) => {
        const txt = (!activeVfsPath && l.id === activeLang) ? getEditorCode() : ((drafts[l.id] && drafts[l.id].code) || '');
        txt.split('\n').forEach((lnText, i) => {
          if (lnText.toLowerCase().includes(q)) hits.push({ label: l.file, langId: l.id, vPath: null, line: i + 1, text: lnText.trim() });
        });
      });
      Object.keys(vfs.files).sort().forEach((vp) => {
        const txt = (activeVfsPath === vp) ? getEditorCode() : (vfs.files[vp] || '');
        txt.split('\n').forEach((lnText, i) => {
          if (lnText.toLowerCase().includes(q)) hits.push({ label: vp.slice(2), langId: null, vPath: vp, line: i + 1, text: lnText.trim() });
        });
      });
      globalSearchResults.innerHTML = hits.length ? hits.slice(0, 60).map((h, i) => `
        <button type="button" class="cmp-snip-card" data-gsearch-idx="${i}">
          <span style="display:flex; justify-content:space-between; font-size:11px; color:var(--vsc-accent); font-weight:700;">
            <span>${esc(h.label)}</span><span>Ln ${h.line}</span>
          </span>
          <span class="mono" style="font-size:11px; color:var(--vsc-ink); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(h.text.slice(0, 60))}</span>
        </button>
      `).join('') : '<div style="padding:10px; font-size:12px; color:var(--vsc-muted);">No matches found.</div>';
      globalSearchResults.querySelectorAll('[data-gsearch-idx]').forEach((b) => {
        b.addEventListener('click', () => {
          const h = hits[Number(b.getAttribute('data-gsearch-idx'))];
          if (!h) return;
          if (h.vPath) openFileInEditor(h.vPath);
          else { activeVfsPath = null; if (h.langId !== activeLang) selectLanguage(h.langId); else loadActiveContent(); }
          setTimeout(() => jumpEditorToLine(h.line), 30);
        });
      });
    };
    globalSearchInput?.addEventListener('input', runWorkspaceSearch);
    termToggleBtn?.addEventListener('click', toggleTerminalPanel);
    reopenTermBtn?.addEventListener('click', () => spawnSession());
    newTermBtn?.addEventListener('click', () => spawnSession());
    killTermBtn?.addEventListener('click', () => {
      const s = getActiveSession();
      if (s) closeSession(s.id);
    });
    maxTermBtn?.addEventListener('click', () => {
      const isMax = termPanel.classList.toggle('is-maximized');
      maxTermBtn.textContent = isMax ? 'Restore' : 'Max';
    });

    // Editor Find Bar (Ctrl+F)
    const runFind = (backwards = false) => {
      const q = (findInput.value || '').trim();
      if (!q) { findCount.textContent = '0 matches'; return; }
      const rawSrc = getEditorCode();
      const txt = rawSrc.toLowerCase(), ql = q.toLowerCase();
      const positions = [];
      let p = txt.indexOf(ql);
      while (p !== -1) { positions.push(p); p = txt.indexOf(ql, p + ql.length); }
      findCount.textContent = `${positions.length} match${positions.length === 1 ? '' : 'es'}`;
      if (!positions.length) return;
      const curStart = cm ? cm.indexFromPos(cm.getCursor('from')) : (codeEl.selectionStart || 0);
      const curEnd = cm ? cm.indexFromPos(cm.getCursor('to')) : (codeEl.selectionEnd || 0);
      let targetPos = positions[0];
      if (backwards) {
        const prevs = positions.filter((pos) => pos < curStart);
        targetPos = prevs.length ? prevs[prevs.length - 1] : positions[positions.length - 1];
      } else {
        const nexts = positions.filter((pos) => pos >= curEnd);
        targetPos = nexts.length ? nexts[0] : positions[0];
      }
      const ln = rawSrc.slice(0, targetPos).split('\n').length;
      jumpEditorToLine(ln, targetPos, ql.length);
    };
    const openFind = () => {
      findBar.style.display = 'flex';
      findInput.focus();
      findInput.select();
    };
    findBtn?.addEventListener('click', openFind);
    findCloseBtn?.addEventListener('click', () => { findBar.style.display = 'none'; focusEditor(); });
    findNextBtn?.addEventListener('click', () => runFind(false));
    findPrevBtn?.addEventListener('click', () => runFind(true));
    findInput?.addEventListener('input', () => runFind(false));
    findInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); runFind(e.shiftKey); }
      else if (e.key === 'Escape') { findBar.style.display = 'none'; focusEditor(); }
    });
    replaceOneBtn?.addEventListener('click', () => {
      const q = (findInput?.value || '');
      const rep = (replaceInput?.value || '');
      if (!q) return;
      const curSel = cm ? cm.getSelection() : codeEl.value.slice(codeEl.selectionStart || 0, codeEl.selectionEnd || 0);
      if (curSel.toLowerCase() === q.toLowerCase()) {
        if (cm) cm.replaceSelection(rep);
        else {
          const s = codeEl.selectionStart || 0, en = codeEl.selectionEnd || 0;
          setEditorCode(codeEl.value.slice(0, s) + rep + codeEl.value.slice(en));
        }
        persistCurrentDraft();
      }
      runFind(false);
    });
    replaceAllBtn?.addEventListener('click', () => {
      const q = (findInput?.value || '');
      const rep = (replaceInput?.value || '');
      if (!q) return;
      const escapedQ = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const next = getEditorCode().replace(new RegExp(escapedQ, 'gi'), rep);
      setEditorCode(next);
      persistCurrentDraft();
      runFind(false);
      showToast('Replaced all occurrences');
    });

    // Workbench Back Link & Report Attachment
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

    runBtn.innerHTML = `${ZCOER.icon('play', 13)} Run Code`;
    clearCodeBtn.textContent = 'Clear';
    dlBtn.textContent = 'Save';

    codeEl.addEventListener('input', () => {
      if (cm && !isSyncingCm && cm.getValue() !== codeEl.value) {
        isSyncingCm = true;
        cm.setValue(codeEl.value);
        isSyncingCm = false;
      }
      syncGutter();
      persistCurrentDraft();
    });
    codeEl.addEventListener('scroll', () => { gutterEl.scrollTop = codeEl.scrollTop; });
    codeEl.addEventListener('keyup', updateCursorPos);
    codeEl.addEventListener('click', updateCursorPos);
    stdinEl.addEventListener('input', persistCurrentDraft);

    const downloadActiveFile = () => {
      const fname = getActiveFileName().split('/').pop();
      const blob = new Blob([getEditorCode()], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = fname; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`Downloaded ${fname}`);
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
      const val = codeEl.value, start = codeEl.selectionStart, end = codeEl.selectionEnd;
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
            const rm = m[0].length - m[1].length;
            lines[i] = m[1] + lines[i].slice(m[0].length);
            if (i === firstIdx) deltaStart -= rm;
            deltaEnd -= rm;
          }
        } else {
          const indent = (lines[i].match(/^(\s*)/) || ['', ''])[1];
          lines[i] = indent + token + ' ' + lines[i].slice(indent.length);
          const add = token.length + 1;
          if (i === firstIdx) deltaStart += add;
          deltaEnd += add;
        }
      }
      codeEl.value = lines.join('\n');
      codeEl.selectionStart = Math.max(0, start + deltaStart);
      codeEl.selectionEnd = Math.max(codeEl.selectionStart, end + deltaEnd);
      syncGutter(); persistCurrentDraft();
    };

    const moveSelectedLines = (dir) => {
      const val = codeEl.value, start = codeEl.selectionStart, end = codeEl.selectionEnd;
      const { lines, firstIdx, lastIdx } = getLineRange(val, start, end);
      if (dir < 0 && firstIdx === 0) return;
      if (dir > 0 && lastIdx >= lines.length - 1) return;
      if (dir < 0) {
        const swap = lines[firstIdx - 1]; lines.splice(firstIdx - 1, 1); lines.splice(lastIdx, 0, swap);
        codeEl.value = lines.join('\n');
        codeEl.selectionStart = Math.max(0, start - (swap.length + 1));
        codeEl.selectionEnd = Math.max(0, end - (swap.length + 1));
      } else {
        const swap = lines[lastIdx + 1]; lines.splice(lastIdx + 1, 1); lines.splice(firstIdx, 0, swap);
        codeEl.value = lines.join('\n');
        codeEl.selectionStart = start + (swap.length + 1);
        codeEl.selectionEnd = end + (swap.length + 1);
      }
      syncGutter(); persistCurrentDraft();
    };

    const duplicateSelectedLines = (dir) => {
      const val = codeEl.value, start = codeEl.selectionStart, end = codeEl.selectionEnd;
      const { lines, firstIdx, lastIdx } = getLineRange(val, start, end);
      const block = lines.slice(firstIdx, lastIdx + 1);
      const addedLen = block.join('\n').length + 1;
      lines.splice(dir > 0 ? lastIdx + 1 : firstIdx, 0, ...block);
      codeEl.value = lines.join('\n');
      codeEl.selectionStart = dir > 0 ? start + addedLen : start;
      codeEl.selectionEnd = dir > 0 ? end + addedLen : end;
      syncGutter(); persistCurrentDraft();
    };

    const deleteSelectedLines = () => {
      const val = codeEl.value, start = codeEl.selectionStart, end = codeEl.selectionEnd;
      const { lines, firstIdx, lastIdx } = getLineRange(val, start, end);
      lines.splice(firstIdx, lastIdx - firstIdx + 1);
      if (!lines.length) lines.push('');
      const nextPos = getLineStartOffset(lines, Math.min(firstIdx, lines.length - 1));
      codeEl.value = lines.join('\n');
      codeEl.selectionStart = codeEl.selectionEnd = nextPos;
      syncGutter(); persistCurrentDraft();
    };

    const selectCurrentLine = () => {
      const val = codeEl.value, start = codeEl.selectionStart, end = codeEl.selectionEnd;
      const { lines, firstIdx, lastIdx } = getLineRange(val, start, end);
      const lineStart = getLineStartOffset(lines, firstIdx);
      let nextIdx = lastIdx;
      const curEndOfLast = getLineStartOffset(lines, lastIdx) + lines[lastIdx].length + (lastIdx < lines.length - 1 ? 1 : 0);
      if (start === lineStart && end >= curEndOfLast && lastIdx < lines.length - 1) nextIdx += 1;
      codeEl.selectionStart = lineStart;
      codeEl.selectionEnd = getLineStartOffset(lines, nextIdx) + lines[nextIdx].length + (nextIdx < lines.length - 1 ? 1 : 0);
      updateCursorPos();
    };

    const selectWordOrNext = () => {
      const val = codeEl.value;
      let start = codeEl.selectionStart, end = codeEl.selectionEnd;
      if (start === end) {
        const isWord = (c) => /[A-Za-z0-9_$]/.test(c);
        while (start > 0 && isWord(val[start - 1])) start--;
        while (end < val.length && isWord(val[end])) end++;
        codeEl.selectionStart = start; codeEl.selectionEnd = end; updateCursorPos(); return;
      }
      const term = val.slice(start, end);
      if (!term) return;
      let next = val.indexOf(term, end);
      if (next === -1) next = val.indexOf(term, 0);
      if (next !== -1) {
        codeEl.selectionStart = next; codeEl.selectionEnd = next + term.length; updateCursorPos();
        codeEl.scrollTop = Math.max(0, (val.slice(0, next).split('\n').length - 5) * 21);
      }
    };

    const indentLines = (outdent) => {
      const val = codeEl.value, start = codeEl.selectionStart, end = codeEl.selectionEnd;
      if (!outdent && start === end) {
        codeEl.value = val.slice(0, start) + '  ' + val.slice(end);
        codeEl.selectionStart = codeEl.selectionEnd = start + 2;
        syncGutter(); persistCurrentDraft(); return;
      }
      const { lines, firstIdx, lastIdx } = getLineRange(val, start, end);
      let deltaFirst = 0, deltaTotal = 0;
      for (let i = firstIdx; i <= lastIdx; i++) {
        if (outdent) {
          const rm = lines[i].startsWith('  ') ? 2 : (lines[i].startsWith(' ') || lines[i].startsWith('\t') ? 1 : 0);
          if (rm) { lines[i] = lines[i].slice(rm); if (i === firstIdx) deltaFirst -= rm; deltaTotal -= rm; }
        } else {
          lines[i] = '  ' + lines[i]; if (i === firstIdx) deltaFirst += 2; deltaTotal += 2;
        }
      }
      codeEl.value = lines.join('\n');
      codeEl.selectionStart = Math.max(0, start + deltaFirst);
      codeEl.selectionEnd = Math.max(codeEl.selectionStart, end + deltaTotal);
      syncGutter(); persistCurrentDraft();
    };

    const formatDocument = () => {
      const raw = getEditorCode();
      if (!raw.trim()) return;
      const lines = raw.replace(/\r/g, '').split('\n');
      let level = 0;
      const formatted = lines.map((line) => {
        const trimmed = line.trim();
        if (!trimmed) return '';
        if (['c', 'cpp', 'java', 'javascript', 'typescript'].includes(activeLang)) {
          if (/^[}\])]/.test(trimmed)) level = Math.max(0, level - 1);
          const out = '  '.repeat(level) + trimmed;
          const opens = (trimmed.match(/{/g) || []).length;
          const closes = (trimmed.match(/}/g) || []).length;
          level = Math.max(0, level + opens - (trimmed.startsWith('}') ? Math.max(0, closes - 1) : closes));
          return out;
        }
        return line.replace(/\s+$/g, '');
      });
      setEditorCode(formatted.join('\n'));
      persistCurrentDraft();
      showToast('Formatted document (Alt+Shift+F)');
    };

    formatBtn?.addEventListener('click', formatDocument);

    const PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'" };

    codeEl.addEventListener('keydown', (e) => {
      const mod = e.ctrlKey || e.metaKey;
      const keyLower = String(e.key || '').toLowerCase();
      if ((mod && e.key === 'Enter') || e.key === 'F5') { e.preventDefault(); handleRun(); return; }
      if (mod && !e.shiftKey && !e.altKey && keyLower === 's') { e.preventDefault(); persistCurrentDraft(); downloadActiveFile(); return; }
      if (mod && !e.shiftKey && !e.altKey && keyLower === 'f') { e.preventDefault(); openFind(); return; }
      if (mod && !e.shiftKey && !e.altKey && keyLower === 'b') { e.preventDefault(); explorerToggleBtn?.click(); return; }
      if (mod && !e.altKey && (e.key === '/' || e.code === 'Slash')) { e.preventDefault(); toggleLineComment(); return; }
      if (e.altKey && !mod && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); if (e.shiftKey) duplicateSelectedLines(e.key === 'ArrowUp' ? -1 : 1); else moveSelectedLines(e.key === 'ArrowUp' ? -1 : 1); return; }
      if (mod && e.shiftKey && !e.altKey && keyLower === 'k') { e.preventDefault(); deleteSelectedLines(); return; }
      if (mod && !e.shiftKey && !e.altKey && keyLower === 'd') { e.preventDefault(); selectWordOrNext(); return; }
      if (mod && !e.shiftKey && !e.altKey && keyLower === 'l') { e.preventDefault(); selectCurrentLine(); return; }
      if (e.altKey && e.shiftKey && keyLower === 'f') { e.preventDefault(); formatDocument(); return; }
      if (mod && !e.shiftKey && !e.altKey && (e.key === ']' || e.key === '[')) { e.preventDefault(); indentLines(e.key === '['); return; }
      if (mod && !e.shiftKey && (e.key === '`' || e.code === 'Backquote' || keyLower === 'j')) { e.preventDefault(); toggleTerminalPanel(); return; }
      if (e.key === 'Tab') { e.preventDefault(); indentLines(e.shiftKey); return; }
      if (e.key === 'Enter') {
        const start = codeEl.selectionStart, end = codeEl.selectionEnd, val = codeEl.value;
        const beforeCursor = val.slice(val.lastIndexOf('\n', start - 1) + 1, start);
        const baseIndent = (beforeCursor.match(/^\s*/) || [''])[0];
        const extraIndent = /[{:(]\s*$/.test(beforeCursor) ? '  ' : '';
        if (baseIndent || extraIndent) {
          e.preventDefault();
          const insert = '\n' + baseIndent + extraIndent;
          codeEl.value = val.slice(0, start) + insert + val.slice(end);
          codeEl.selectionStart = codeEl.selectionEnd = start + insert.length;
          syncGutter(); persistCurrentDraft();
        }
        return;
      }
      if (!mod && !e.altKey && PAIRS[e.key]) {
        e.preventDefault();
        const start = codeEl.selectionStart, end = codeEl.selectionEnd, val = codeEl.value, close = PAIRS[e.key];
        if (start === end && val[start] === close && (e.key === '"' || e.key === "'")) {
          codeEl.selectionStart = codeEl.selectionEnd = start + 1;
        } else {
          const sel = val.slice(start, end);
          codeEl.value = val.slice(0, start) + e.key + sel + close + val.slice(end);
          codeEl.selectionStart = start + 1; codeEl.selectionEnd = end + 1;
          syncGutter(); persistCurrentDraft();
        }
        return;
      }
      if (!mod && !e.altKey && (e.key === ')' || e.key === ']' || e.key === '}')) {
        const start = codeEl.selectionStart;
        if (start === codeEl.selectionEnd && codeEl.value[start] === e.key) {
          e.preventDefault(); codeEl.selectionStart = codeEl.selectionEnd = start + 1; updateCursorPos(); return;
        }
      }
      if (e.key === 'Backspace' && !mod && !e.altKey) {
        const start = codeEl.selectionStart, val = codeEl.value;
        if (start > 0 && start === codeEl.selectionEnd && PAIRS[val[start - 1]] === val[start]) {
          e.preventDefault();
          codeEl.value = val.slice(0, start - 1) + val.slice(start + 1);
          codeEl.selectionStart = codeEl.selectionEnd = start - 1;
          syncGutter(); persistCurrentDraft();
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
      if (cm) cm.refresh();
    });
    runBtn.addEventListener('click', handleRun);

    clearCodeBtn.addEventListener('click', () => {
      setEditorCode('');
      if (activeVfsPath) { vfs.files[activeVfsPath] = ''; saveVfs(); }
      else { stdinEl.value = ''; delete drafts[activeLang]; saveDrafts(drafts); }
      if (activeLang === 'web') runWebPreview();
      focusEditor();
      showToast('Editor buffer cleared');
    });

    dlBtn.addEventListener('click', downloadActiveFile);

    // Optional Snippets, Command Palette & AI Helper
    const loadSnippetItem = (snip) => {
      if (!snip) return;
      setEditorCode(snip.code || '');
      if (typeof snip.stdin === 'string' && !activeVfsPath) {
        stdinEl.value = snip.stdin;
      }
      persistCurrentDraft();
      if (activeLang === 'web') runWebPreview();
      focusEditor();
      showToast(`Loaded snippet: ${snip.title}`);
    };

    const openAiModal = (mode = 'debug') => {
      if (!aiModal || !aiPromptBox) return;
      const meta = getLangMeta(activeLang);
      const extras = ZCOER.compilerExtras;
      const targetErr = (currentProblems.length && currentProblems[0].message) || '';
      const prompt = extras && extras.buildAiPrompt
        ? extras.buildAiPrompt({
            mode,
            langLabel: meta.label,
            fileName: getActiveFileName(),
            code: getEditorCode(),
            stdin: stdinEl.value,
            stderr: targetErr,
            problems: currentProblems
          })
        : getEditorCode();
      aiPromptBox.value = prompt;
      aiModal.querySelectorAll('.cmp-ai-mode').forEach((b) => {
        b.classList.toggle('btn-primary', b.getAttribute('data-ai-mode') === mode);
        b.classList.toggle('btn-secondary', b.getAttribute('data-ai-mode') !== mode);
      });
      aiModal.classList.add('open');
    };

    let paletteFilterMode = 'all';
    const renderPaletteItems = (query = '') => {
      if (!paletteList) return;
      const rawInput = String(query || '').trim();
      const isCommandQuery = rawInput.startsWith('>') || paletteFilterMode === 'all';
      const q = rawInput.replace(/^>\s*/, '').toLowerCase();
      const extras = ZCOER.compilerExtras || {};
      const langSnippets = (extras.SNIPPETS && extras.SNIPPETS[activeLang]) || [];
      const fileItems = (paletteFilterMode === 'quickopen' || (paletteFilterMode !== 'snippet' && !rawInput.startsWith('>')))
        ? [
            ...LANGUAGES.map((l) => ({
              kind: 'File',
              title: l.file,
              hint: l.label,
              run: () => { activeVfsPath = null; if (l.id !== activeLang) selectLanguage(l.id); else loadActiveContent(); renderExplorerTree(); focusEditor(); }
            })),
            ...Object.keys(vfs.files).sort().map((fp) => ({
              kind: 'Workspace File',
              title: fp.slice(2),
              hint: fp,
              run: () => openFileInEditor(fp)
            }))
          ]
        : [];
      const commands = paletteFilterMode === 'snippet' ? [] : [
        { kind: 'Command', title: 'Run Active Program', hint: 'Ctrl+Enter / F5', run: handleRun },
        { kind: 'Command', title: 'Format Document', hint: 'Alt+Shift+F', run: formatDocument },
        { kind: 'Command', title: 'Go to Line Number', hint: 'Ctrl+G', run: () => openGoto() },
        { kind: 'Command', title: 'Toggle Word Wrap', hint: 'Alt+Z', run: () => toggleWordWrap() },
        { kind: 'Command', title: 'Search Across All Files', hint: 'Ctrl+Shift+F', run: () => setSidebarView('search', false) },
        { kind: 'Command', title: 'Trigger Autocomplete Hints', hint: 'Ctrl+Space', run: () => triggerEditorAutocomplete() },
        { kind: 'Command', title: 'Toggle Integrated Terminal', hint: 'Ctrl+`', run: toggleTerminalPanel },
        { kind: 'Command', title: 'Spawn New Bash Terminal Tab', hint: 'New Tab', run: () => spawnSession() },
        { kind: 'Command', title: 'New File in Workspace', hint: 'Explorer', run: () => openInlineCreate('file') },
        { kind: 'Command', title: 'Find & Replace in Active File', hint: 'Ctrl+F / Ctrl+H', run: openFind },
        { kind: 'Command', title: 'Open AI Study / Debug Prompt', hint: 'AI Tool', run: () => openAiModal(currentProblems.length ? 'debug' : 'explain') },
        { kind: 'Command', title: 'Export Workspace Backup (.json)', hint: 'Backup', run: () => exportWorkspaceJson() },
        { kind: 'Command', title: 'Switch Light / Dark IDE Theme', hint: 'Theme', run: () => document.getElementById('themeToggleBtn')?.click() },
        { kind: 'Command', title: 'Open Developer Studio & Formula Reference', hint: '/developer', run: () => { global.location.href = 'zeal.html?tab=developer'; } }
      ];
      const snippetItems = (paletteFilterMode === 'snippet' || isCommandQuery)
        ? langSnippets.map((sn) => ({
            kind: `${getLangMeta(activeLang).label} Snippet`,
            title: sn.title,
            hint: sn.desc,
            run: () => loadSnippetItem(sn)
          }))
        : [];
      const basePool = paletteFilterMode === 'quickopen' && !rawInput.startsWith('>')
        ? [...fileItems, ...commands]
        : (paletteFilterMode === 'snippet' ? snippetItems : [...commands, ...snippetItems, ...fileItems]);
      const all = basePool.filter((item) => !q || item.title.toLowerCase().includes(q) || item.kind.toLowerCase().includes(q) || item.hint.toLowerCase().includes(q));
      paletteList.innerHTML = all.length ? all.map((item, idx) => `
        <button type="button" class="cmp-palette-item" data-pal-idx="${idx}">
          <div>
            <div style="font-size:13px; font-weight:700;">${esc(item.title)}</div>
            <div style="font-size:11.5px; color:var(--muted); margin-top:2px;">${esc(item.hint)}</div>
          </div>
          <span class="badge">${esc(item.kind)}</span>
        </button>
      `).join('') : '<div style="padding:14px; text-align:center; color:var(--muted); font-size:12.5px;">No matching command or snippet.</div>';
      paletteList.querySelectorAll('[data-pal-idx]').forEach((b) => {
        b.addEventListener('click', () => {
          const item = all[Number(b.getAttribute('data-pal-idx'))];
          paletteModal?.classList.remove('open');
          if (item && item.run) item.run();
        });
      });
    };

    const openPalette = (mode = 'all') => {
      if (!paletteModal) return;
      paletteFilterMode = mode;
      if (paletteSearch) paletteSearch.value = mode === 'all' ? '>' : '';
      renderPaletteItems(paletteSearch ? paletteSearch.value : '');
      paletteModal.classList.add('open');
      paletteSearch?.focus();
    };

    const triggerEditorAutocomplete = () => {
      if (!cm || typeof global.CodeMirror !== 'function' || typeof global.CodeMirror.showHint !== 'function') return;
      const extras = ZCOER.compilerExtras;
      const words = (extras && extras.HINTS && extras.HINTS[activeLang]) || [];
      cm.showHint({
        completeSingle: false,
        hint: (editor) => {
          const cur = editor.getCursor();
          const tok = editor.getTokenAt(cur);
          const curWord = tok.string.replace(/[^A-Za-z0-9_:#.]/g, '').toLowerCase();
          const matches = words.filter((w) => !curWord || w.toLowerCase().includes(curWord));
          const list = matches.length ? matches : words;
          return {
            list,
            from: global.CodeMirror.Pos(cur.line, tok.start),
            to: global.CodeMirror.Pos(cur.line, cur.ch)
          };
        }
      });
    };

    templatesBtn?.addEventListener('click', () => openPalette('snippet'));
    actAiBtn?.addEventListener('click', () => openAiModal(currentProblems.length ? 'debug' : 'explain'));
    cmdCenterBtn?.addEventListener('click', () => openPalette('quickopen'));
    statusLangPillEl?.addEventListener('click', () => openPalette('quickopen'));
    statusProbBtn?.addEventListener('click', () => { ensureTerminalVisible(); setTermView('problems'); });
    tabSizeToggleBtn?.addEventListener('click', () => {
      tabIndentSize = tabIndentSize === 2 ? 4 : 2;
      if (cm) { cm.setOption('indentUnit', tabIndentSize); cm.setOption('tabSize', tabIndentSize); }
      tabSizeToggleBtn.textContent = `Spaces: ${tabIndentSize}`;
      showToast(`Indent set to ${tabIndentSize} spaces`);
    });

    // Authentic VS Code Top Menu Bar Dropdowns
    if (menubarEl) {
      const closeAllMenus = () => menubarEl.querySelectorAll('.cmp-menu-item.open').forEach((m) => m.classList.remove('open'));
      menubarEl.querySelectorAll('.cmp-menu-trigger').forEach((trig) => {
        trig.addEventListener('click', (e) => {
          e.stopPropagation();
          const parent = trig.closest('.cmp-menu-item');
          const wasOpen = parent.classList.contains('open');
          closeAllMenus();
          if (!wasOpen) parent.classList.add('open');
        });
        trig.addEventListener('mouseenter', () => {
          if (menubarEl.querySelector('.cmp-menu-item.open')) {
            closeAllMenus();
            trig.closest('.cmp-menu-item')?.classList.add('open');
          }
        });
      });
      document.addEventListener('click', (e) => { if (!menubarEl.contains(e.target)) closeAllMenus(); });
      menubarEl.querySelectorAll('[data-act]').forEach((item) => {
        item.addEventListener('click', () => {
          const act = item.getAttribute('data-act');
          closeAllMenus();
          if (act === 'new-file') openInlineCreate('file');
          else if (act === 'new-dir') openInlineCreate('dir');
          else if (act === 'save') { persistCurrentDraft(); downloadActiveFile(); }
          else if (act === 'clear-buf') clearCodeBtn?.click();
          else if (act === 'ws-export') exportWorkspaceJson();
          else if (act === 'ws-import') wsImportInput?.click();
          else if (act === 'find') openFind();
          else if (act === 'search-files') setSidebarView('search', false);
          else if (act === 'comment') { if (cm) cm.toggleComment({ indent: true }); else toggleLineComment(); }
          else if (act === 'format') formatDocument();
          else if (act === 'hint') triggerEditorAutocomplete();
          else if (act === 'palette') openPalette('all');
          else if (act === 'quick-open') openPalette('quickopen');
          else if (act === 'toggle-explorer') setSidebarView(activeSideView, true);
          else if (act === 'toggle-terminal') toggleTerminalPanel();
          else if (act === 'toggle-dock') layoutBtn?.click();
          else if (act === 'toggle-wrap') toggleWordWrap();
          else if (act === 'goto-line') openGoto();
          else if (act === 'show-problems') { ensureTerminalVisible(); setTermView('problems'); }
          else if (act === 'open-dev') { global.location.href = 'zeal.html?tab=developer'; }
          else if (act === 'run') handleRun();
          else if (act === 'snippets') setSidebarView('snippets', false);
          else if (act === 'open-stdin') { ensureTerminalVisible(); setTermView('stdin'); stdinEl?.focus(); }
          else if (act === 'new-term') spawnSession();
          else if (act === 'term-py') { const s = ensureTerminalVisible(); runShellCommand('python', s); }
          else if (act === 'term-node') { const s = ensureTerminalVisible(); runShellCommand('node', s); }
          else if (act === 'term-clear') clearOutBtn?.click();
          else if (act === 'term-kill') killTermBtn?.click();
          else if (act === 'ai-helper') openAiModal(currentProblems.length ? 'debug' : 'explain');
          else if (act === 'shortcuts') shortcutsModal?.classList.add('open');
        });
      });
    }

    emptyLoadBtn?.addEventListener('click', () => {
      const list = (ZCOER.compilerExtras && ZCOER.compilerExtras.SNIPPETS && ZCOER.compilerExtras.SNIPPETS[activeLang]) || [];
      if (list.length) loadSnippetItem(list[0]);
    });
    emptyPalBtn?.addEventListener('click', () => openPalette('quickopen'));
    layoutBtn?.addEventListener('click', () => {
      if (!shellEl) return;
      const isSide = shellEl.classList.toggle('cmp-dock-side');
      shellEl.classList.toggle('cmp-dock-bottom', !isSide);
      if (workbenchSplitEl) workbenchSplitEl.style.gridTemplateColumns = '';
      layoutBtn.textContent = isSide ? 'Dock: Side Split' : 'Dock: Bottom';
      if (cm) setTimeout(() => cm.refresh(), 50);
    });
    paletteBtn?.addEventListener('click', () => openPalette('all'));
    paletteCloseBtn?.addEventListener('click', () => paletteModal?.classList.remove('open'));
    paletteModal?.addEventListener('click', (e) => { if (e.target === paletteModal) paletteModal.classList.remove('open'); });
    paletteSearch?.addEventListener('input', () => renderPaletteItems(paletteSearch.value));

    aiHelperBtn?.addEventListener('click', () => openAiModal(currentProblems.length ? 'debug' : 'explain'));
    aiCloseBtn?.addEventListener('click', () => aiModal?.classList.remove('open'));
    aiModal?.addEventListener('click', (e) => { if (e.target === aiModal) aiModal.classList.remove('open'); });
    aiModal?.querySelectorAll('.cmp-ai-mode').forEach((b) => {
      b.addEventListener('click', () => openAiModal(b.getAttribute('data-ai-mode')));
    });
    aiCopyBtn?.addEventListener('click', () => {
      if (!aiPromptBox || !aiPromptBox.value) return;
      navigator.clipboard?.writeText(aiPromptBox.value).then(() => showToast('AI prompt copied to clipboard')).catch(() => {});
    });

    if (mobileKeysEl) {
      mobileKeysEl.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-mkey], [data-maction]');
        if (!btn) return;
        const mact = btn.getAttribute('data-maction');
        if (mact === 'run') { handleRun(); return; }
        if (mact === 'hint') { triggerEditorAutocomplete(); return; }
        const text = btn.getAttribute('data-mkey') || '';
        const back = Number(btn.getAttribute('data-back') || 0);
        if (cm) {
          cm.focus();
          const doc = cm.getDoc();
          const cur = doc.getCursor();
          doc.replaceRange(text, cur);
          if (back > 0) doc.setCursor({ line: cur.line, ch: cur.ch + text.length - back });
          return;
        }
        const st = codeEl.selectionStart || 0, en = codeEl.selectionEnd || 0;
        codeEl.value = codeEl.value.slice(0, st) + text + codeEl.value.slice(en);
        const target = st + text.length - back;
        codeEl.focus();
        codeEl.setSelectionRange(target, target);
        syncGutter(); persistCurrentDraft();
      });
    }

    // Go To Line (Ctrl+G), Word Wrap (Alt+Z), Resizer Drag, Workspace Export/Import
    const openGoto = () => {
      if (!gotoBar) return;
      gotoBar.style.display = 'flex';
      if (gotoInput) {
        gotoInput.value = '';
        gotoInput.max = String(getEditorCode().split('\n').length);
        gotoInput.focus();
      }
    };
    const executeGoto = () => {
      const n = Math.max(1, parseInt(gotoInput?.value || '1', 10) || 1);
      if (gotoBar) gotoBar.style.display = 'none';
      jumpEditorToLine(n);
    };
    gotoGoBtn?.addEventListener('click', executeGoto);
    gotoCloseBtn?.addEventListener('click', () => { if (gotoBar) gotoBar.style.display = 'none'; focusEditor(); });
    gotoInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); executeGoto(); }
      else if (e.key === 'Escape') { if (gotoBar) gotoBar.style.display = 'none'; focusEditor(); }
    });
    cursorPosEl?.addEventListener('click', openGoto);

    const toggleWordWrap = () => {
      wordWrapOn = !wordWrapOn;
      if (cm) { cm.setOption('lineWrapping', wordWrapOn); cm.refresh(); }
      else { codeEl.style.whiteSpace = wordWrapOn ? 'pre-wrap' : 'pre'; }
      if (wrapToggleBtn) wrapToggleBtn.textContent = wordWrapOn ? 'Wrap: On' : 'Wrap: Off';
      showToast(wordWrapOn ? 'Word Wrap enabled (Alt+Z)' : 'Word Wrap disabled (Alt+Z)');
    };
    wrapToggleBtn?.addEventListener('click', toggleWordWrap);

    if (resizerEl && workbenchSplitEl) {
      let dragging = false;
      resizerEl.addEventListener('pointerdown', (e) => {
        dragging = true;
        resizerEl.classList.add('is-dragging');
        resizerEl.setPointerCapture?.(e.pointerId);
        e.preventDefault();
      });
      global.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const rect = workbenchSplitEl.getBoundingClientRect();
        if (shellEl.classList.contains('cmp-dock-side')) {
          const leftPx = Math.max(240, Math.min(rect.width - 260, e.clientX - rect.left));
          workbenchSplitEl.style.gridTemplateColumns = `${leftPx}px 5px minmax(0, 1fr)`;
        } else {
          const edPx = Math.max(150, Math.min(rect.height - 160, e.clientY - rect.top - 36));
          if (editorWrapEl) { editorWrapEl.style.minHeight = `${edPx}px`; editorWrapEl.style.maxHeight = `${edPx}px`; }
          const cmEl = editorWrapEl?.querySelector('.CodeMirror');
          if (cmEl) { cmEl.style.minHeight = `${edPx}px`; cmEl.style.maxHeight = `${edPx}px`; cm?.refresh(); }
        }
      });
      global.addEventListener('pointerup', () => {
        if (!dragging) return;
        dragging = false;
        resizerEl.classList.remove('is-dragging');
      });
      resizerEl.addEventListener('dblclick', () => {
        workbenchSplitEl.style.gridTemplateColumns = '';
        if (editorWrapEl) { editorWrapEl.style.minHeight = ''; editorWrapEl.style.maxHeight = ''; }
        const cmEl = editorWrapEl?.querySelector('.CodeMirror');
        if (cmEl) { cmEl.style.minHeight = ''; cmEl.style.maxHeight = ''; cm?.refresh(); }
      });
    }

    const exportWorkspaceJson = () => {
      persistCurrentDraft();
      const payload = { app: 'zcoer-ide-workspace', exportedAt: new Date().toISOString(), activeLang, drafts, vfs };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'zcoer-practical-workspace.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Exported complete workspace JSON');
    };
    wsExportBtn?.addEventListener('click', exportWorkspaceJson);
    wsImportInput?.addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const d = JSON.parse(String(reader.result || '{}'));
          if (d.drafts && typeof d.drafts === 'object') { drafts = d.drafts; saveDrafts(drafts); }
          if (d.vfs && typeof d.vfs === 'object') {
            vfs.dirs = d.vfs.dirs || { '~': true };
            vfs.files = d.vfs.files || {};
            vfs.bins = d.vfs.bins || {};
            saveVfs();
          }
          if (d.activeLang && LANGUAGES.some((l) => l.id === d.activeLang)) activeLang = d.activeLang;
          activeVfsPath = null;
          renderLangControls();
          loadActiveContent();
          renderExplorerTree();
          showToast('Workspace restored cleanly');
        } catch { showToast('Invalid workspace JSON file'); }
      };
      reader.readAsText(f);
      wsImportInput.value = '';
    });

    if (shortcutsBtn && shortcutsModal) {
      shortcutsBtn.addEventListener('click', () => shortcutsModal.classList.add('open'));
      shortcutsCloseBtn?.addEventListener('click', () => shortcutsModal.classList.remove('open'));
      shortcutsModal.addEventListener('click', (e) => { if (e.target === shortcutsModal) shortcutsModal.classList.remove('open'); });
    }

    document.addEventListener('keydown', (e) => {
      const mod = e.ctrlKey || e.metaKey;
      if (e.key === 'Escape') {
        shortcutsModal?.classList.remove('open');
        paletteModal?.classList.remove('open');
        aiModal?.classList.remove('open');
        menubarEl?.querySelectorAll('.cmp-menu-item.open').forEach((m) => m.classList.remove('open'));
      } else if (e.key === 'F1' || (mod && e.shiftKey && String(e.key || '').toLowerCase() === 'p')) {
        e.preventDefault();
        openPalette('all');
      } else if (mod && !e.shiftKey && !e.altKey && String(e.key || '').toLowerCase() === 'p') {
        e.preventDefault();
        openPalette('quickopen');
      } else if (mod && e.shiftKey && !e.altKey && String(e.key || '').toLowerCase() === 'f') {
        e.preventDefault();
        setSidebarView('search', false);
      } else if (mod && !e.shiftKey && !e.altKey && String(e.key || '').toLowerCase() === 'g') {
        e.preventDefault();
        openGoto();
      } else if (e.altKey && !mod && String(e.key || '').toLowerCase() === 'z') {
        e.preventDefault();
        toggleWordWrap();
      } else if (mod && !e.shiftKey && (e.key === '`' || e.code === 'Backquote' || String(e.key || '').toLowerCase() === 'j')) {
        if (document.activeElement !== codeEl && document.activeElement !== termInputEl) {
          e.preventDefault();
          toggleTerminalPanel();
        }
      } else if (mod && !e.shiftKey && !e.altKey && String(e.key || '').toLowerCase() === 'b') {
        if (document.activeElement !== codeEl) {
          e.preventDefault();
          setSidebarView(activeSideView, true);
        }
      }
    });

    copyOutBtn.addEventListener('click', () => {
      const activeSess = getActiveSession();
      const txt = activeSess ? getSessionText(activeSess) : lastOutputText;
      if (!txt) return;
      navigator.clipboard?.writeText(txt).then(() => showToast('Terminal output copied')).catch(() => {});
    });
    clearOutBtn.addEventListener('click', () => {
      const s = getActiveSession();
      if (s && s.logEl) s.logEl.innerHTML = '';
      lastOutputText = '';
    });

    wideBtn.addEventListener('click', () => {
      const isWide = wrapEl.classList.toggle('cmp-wide');
      wideBtn.textContent = isWide ? 'Standard' : 'Wide View';
      if (cm) setTimeout(() => cm.refresh(), 50);
    });

    if (attachReportBtn) {
      attachReportBtn.addEventListener('click', () => {
        const expId = reportExpSel ? reportExpSel.value : '';
        if (!expId || !ZCOER.storage) return;
        const meta = getLangMeta(activeLang);
        const summaryOut = (lastOutputText || '').replace(/\s+/g, ' ').trim().slice(0, 140) || 'Executed cleanly';
        const row = {
          Language: meta.label,
          Lines: getEditorCode().split('\n').length,
          Output: summaryOut,
          ExitCode: telExit.textContent || '0'
        };
        const updated = ZCOER.storage.addObservation(expId, row);
        if (ZCOER.cloud) ZCOER.cloud.syncObservation(expId, row, ZCOER.storage.getState().profile);
        showToast(`Logged compiler run to experiment (#${updated.length} rows)`);
      });
    }

    // Initialize CodeMirror 5 syntax highlighting, foldGutter, bracket matching & VS Code keybindings
    if (typeof global.CodeMirror === 'function') {
      cm = global.CodeMirror.fromTextArea(codeEl, {
        mode: CM_MODES[activeLang] || 'text/x-csrc',
        theme: document.documentElement.getAttribute('data-theme') === 'dark' ? 'vscode-dark' : 'vscode-light',
        lineNumbers: true,
        foldGutter: true,
        gutters: ['CodeMirror-linenumbers', 'CodeMirror-foldgutter'],
        styleActiveLine: true,
        matchBrackets: true,
        autoCloseBrackets: true,
        indentUnit: 2,
        tabSize: 2,
        indentWithTabs: false,
        extraKeys: {
          'Ctrl-Enter': () => handleRun(),
          'Cmd-Enter': () => handleRun(),
          'F5': () => handleRun(),
          'Ctrl-S': () => { persistCurrentDraft(); downloadActiveFile(); },
          'Cmd-S': () => { persistCurrentDraft(); downloadActiveFile(); },
          'Ctrl-F': () => openFind(),
          'Cmd-F': () => openFind(),
          'Ctrl-Shift-F': () => setSidebarView('search', false),
          'Cmd-Shift-F': () => setSidebarView('search', false),
          'Ctrl-H': () => { openFind(); replaceInput?.focus(); },
          'Cmd-H': () => { openFind(); replaceInput?.focus(); },
          'Ctrl-B': () => setSidebarView(activeSideView, true),
          'Cmd-B': () => setSidebarView(activeSideView, true),
          'Ctrl-/': (editor) => editor.toggleComment({ indent: true }),
          'Cmd-/': (editor) => editor.toggleComment({ indent: true }),
          'Alt-Shift-F': () => formatDocument(),
          'Alt-Z': () => toggleWordWrap(),
          'Ctrl-G': () => openGoto(),
          'Cmd-G': () => openGoto(),
          'Ctrl-P': () => openPalette('quickopen'),
          'Cmd-P': () => openPalette('quickopen'),
          'Ctrl-Shift-K': (editor) => editor.execCommand('deleteLine'),
          'Ctrl-Space': () => triggerEditorAutocomplete(),
          'Ctrl-`': () => toggleTerminalPanel(),
          'Ctrl-J': () => toggleTerminalPanel(),
          'Ctrl-Shift-P': () => openPalette('all'),
          'F1': () => openPalette('all')
        }
      });
      if (editorWrapEl) editorWrapEl.classList.add('has-cm');
      cm.on('change', () => {
        if (isSyncingCm) return;
        codeEl.value = cm.getValue();
        updateEmptyOverlay();
        updateCursorPos();
        persistCurrentDraft();
      });
      cm.on('cursorActivity', updateCursorPos);
      new MutationObserver(() => syncCodeMirrorTheme()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }

    if (global.innerWidth <= 980 && shellEl) {
      shellEl.classList.add('no-explorer');
      explorerToggleBtn?.classList.remove('active');
    } else {
      explorerToggleBtn?.classList.add('active');
    }

    renderLangControls();
    loadActiveContent();
    updateEmptyOverlay();
    renderExplorerTree();
    spawnSession();
    if (activeLang === 'web' && getEditorCode().trim()) runWebPreview();
  });
})(window);
