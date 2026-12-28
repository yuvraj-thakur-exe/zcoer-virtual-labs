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

  const LANGUAGES = (ZCOER.ideCatalog && Array.isArray(ZCOER.ideCatalog.ALL_LANGUAGES) && ZCOER.ideCatalog.ALL_LANGUAGES.length)
    ? ZCOER.ideCatalog.ALL_LANGUAGES
    : [
        { id: 'c', label: 'C (GCC 14)', ext: '.c', file: 'main.c', comment: '//', mode: 'text/x-csrc', category: 'Systems', core: true, offline: false, j0: 103, gb: 'cg142', gbArgs: '-O0 -lm', j0Opts: '-O0 -lm', runtimeLabel: 'GCC 14 · Cloud' },
        { id: 'cpp', label: 'C++ 17 (G++ 14)', ext: '.cpp', file: 'main.cpp', comment: '//', mode: 'text/x-c++src', category: 'Systems', core: true, offline: false, j0: 105, gb: 'g142', gbArgs: '-O0 -std=c++17', j0Opts: '-O0 -std=c++17', runtimeLabel: 'G++ 14 · C++17' },
        { id: 'python', label: 'Python 3', ext: '.py', file: 'main.py', comment: '#', mode: 'python', category: 'Scripting', core: true, offline: true, j0: 109, gb: 'python312', gbArgs: '', j0Opts: '', runtimeLabel: 'Py 3 · Cloud/WASM' },
        { id: 'java', label: 'Java 17 / 21', ext: '.java', file: 'Main.java', comment: '//', mode: 'text/x-java', category: 'JVM & Mobile', core: true, offline: false, j0: 91, gb: 'java2100', gbArgs: '', j0Opts: '', javaNormGb: true, runtimeLabel: 'JDK 17/21 · Cloud' },
        { id: 'javascript', label: 'JavaScript (ES23)', ext: '.js', file: 'main.js', comment: '//', mode: 'javascript', category: 'Web & Scripting', core: true, offline: true, j0: 102, runtimeLabel: 'ES23 · Offline' },
        { id: 'typescript', label: 'TypeScript 5.6', ext: '.ts', file: 'main.ts', comment: '//', mode: 'text/typescript', category: 'Web & Scripting', core: true, offline: true, j0: 101, runtimeLabel: 'TS 5.6 · Offline' },
        { id: 'sql', label: 'SQL (SQLite 3)', ext: '.sql', file: 'query.sql', comment: '--', mode: 'text/x-sql', category: 'Data & Academic', core: true, offline: true, j0: 82, runtimeLabel: 'SQLite 3 WASM' },
        { id: 'web', label: 'HTML / CSS / JS', ext: '.html', file: 'index.html', comment: '//', mode: 'htmlmixed', category: 'Web & Scripting', core: true, offline: true, runtimeLabel: 'Live Preview' }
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
    if (ZCOER.ideCatalog && typeof ZCOER.ideCatalog.detectLang === 'function') {
      return ZCOER.ideCatalog.detectLang(fname);
    }
    const low = String(fname || '').toLowerCase();
    if (low.endsWith('.cpp') || low.endsWith('.cc') || low.endsWith('.cxx') || low.endsWith('.hpp')) return 'cpp';
    if (low.endsWith('.c') || low.endsWith('.h')) return 'c';
    if (low.endsWith('.py')) return 'python';
    if (low.endsWith('.java')) return 'java';
    if (low.endsWith('.ts') || low.endsWith('.tsx')) return 'typescript';
    if (low.endsWith('.json')) return 'json-tool';
    if (low.endsWith('.js') || low.endsWith('.mjs')) return 'javascript';
    if (low.endsWith('.sql')) return 'sql';
    if (low.endsWith('.html') || low.endsWith('.htm') || low.endsWith('.css')) return 'web';
    return null;
  }

  function detectLanguageFromCode(src, currentLang = '') {
    const s = String(src || '');
    const trimmed = s.trim();
    if (trimmed.length < 6) return null;
    if (/<!doctype\s+html\b|<html[\s>]|(?:<(?:head|body|style|script|div)\b[^>]*>[\s\S]*<\/(?:head|body|style|script|div)>)/i.test(trimmed)) {
      return 'web';
    }
    if (/#include\s*<\s*(?:iostream|vector|algorithm|bits\/stdc\+\+\.h|map|set|unordered_map|string|cmath|queue|stack|iomanip)\s*>|\bstd::(?:cout|cin|vector|string|endl)\b|\busing\s+namespace\s+std\b|\bcout\s*<<|\bcin\s*>>/m.test(trimmed)) {
      return 'cpp';
    }
    if (/\bpublic\s+class\s+\w+|\bpublic\s+static\s+void\s+main\s*\(\s*String\b|\bSystem\.out\.print(?:ln|f)?\s*\(|\bimport\s+java\./m.test(trimmed)) {
      return 'java';
    }
    if (/#include\s*<\s*(?:stdio|stdlib|string|math|ctype|stdbool|limits)\.h\s*>|\bprintf\s*\(\s*"[^"]*"|\bscanf\s*\(\s*"[^"]*"/m.test(trimmed)) {
      return 'c';
    }
    if (/^\s*(?:SELECT\b[\s\S]*?\bFROM\b|CREATE\s+TABLE\b|INSERT\s+INTO\b|UPDATE\s+\w+\s+SET\b|DELETE\s+FROM\b|DROP\s+TABLE\b|ALTER\s+TABLE\b)/im.test(trimmed)) {
      return 'sql';
    }
    if (/\b(?:interface|type)\s+[A-Z]\w*\s*(?:=|\{)|\b(?:const|let|var)\s+\w+\s*:\s*(?:string|number|boolean|any|void|unknown)\b|\bfunction\s+\w+\([^)]*\)\s*:\s*(?:string|number|boolean|void|Promise)/m.test(trimmed)) {
      return 'typescript';
    }
    if (/\bconsole\.(?:log|warn|error|info)\s*\(|\bdocument\.(?:getElementById|querySelector|createElement)\b|(?:^|\n)\s*(?:const|let)\s+\w+\s*=|\bfunction\s+\w+\s*\([^)]*\)\s*\{/m.test(trimmed)) {
      return 'javascript';
    }
    if (/^\s*def\s+\w+\s*\([^)]*\)\s*:|^\s*elif\s+|^\s*from\s+\w+\s+import\b|^\s*import\s+(?:math|sys|os|re|json|random|numpy|collections|time)\b|(?:^|\n)\s*print\s*\([^;{}]*\)\s*(?:$|#)/m.test(trimmed)) {
      return 'python';
    }
    return null;
  }

  function hasObviousSyntaxError(langId, src) {
    if (!['c', 'cpp', 'clang', 'java', 'javascript', 'typescript'].includes(langId)) return false;
    const s = String(src || '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/[^\n]*/g, '');
    let braces = 0, parens = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '"' || ch === "'") {
        const q = ch; i++;
        while (i < s.length && s[i] !== q) { if (s[i] === '\\') i++; i++; }
        if (i >= s.length) return true;
        continue;
      }
      if (ch === '{') braces++;
      else if (ch === '}') { braces--; if (braces < 0) return true; }
      else if (ch === '(') parens++;
      else if (ch === ')') { parens--; if (parens < 0) return true; }
    }
    return braces !== 0 || parens !== 0;
  }

  function resolveCmMode(vPath, langId, CM_MODES) {
    const low = String(vPath || '').toLowerCase();
    if (low.endsWith('.css')) return 'css';
    if (low.endsWith('.json')) return { name: 'javascript', json: true };
    if (low.endsWith('.md') || low.endsWith('.txt')) return 'text/plain';
    const meta = LANGUAGES.find((l) => l.id === langId);
    if (meta && meta.mode) return meta.mode;
    return CM_MODES[langId] || 'text/x-csrc';
  }

  function sourceReadsStdin(langId, src) {
    const s = String(src || '');
    if (langId === 'c' || langId === 'cpp' || langId === 'clang' || langId === 'objc') return /\b(?:scanf|gets|fgets\s*\([^)]*stdin|getchar|getline\s*\(|std::cin\b|cin\s*>>)/.test(s);
    if (langId === 'python' || langId === 'python2' || langId === 'py314') return /\binput\s*\(|\braw_input\s*\(|sys\.stdin/.test(s);
    if (langId === 'java') return /\bScanner\b|\bBufferedReader\b|System\.in/.test(s);
    if (langId === 'javascript' || langId === 'typescript') return /\breadline\s*\(|\bprompt\s*\(/.test(s);
    if (langId === 'go') return /\bfmt\.Scan/.test(s);
    if (langId === 'rust') return /io::stdin\(\)/.test(s);
    if (langId === 'csharp') return /Console\.Read(?:Line)?\s*\(/.test(s);
    if (langId === 'php') return /\b(?:readline|fgets\s*\(\s*STDIN)\b/.test(s);
    if (langId === 'ruby') return /\b(?:gets|STDIN\.read)\b/.test(s);
    if (langId === 'kotlin') return /\breadln(?:OrNull)?\s*\(|\breadLine\s*\(/.test(s);
    if (langId === 'swift') return /\breadLine\s*\(/.test(s);
    if (langId === 'dart') return /stdin\.readLineSync/.test(s);
    if (langId === 'bash') return /\bread\s+(?:-[a-zA-Z]+\s+)*\w+/.test(s);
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

  function cleanTerminalAnsi(rawText, replaceFile = '') {
    let s = String(rawText || '')
      .replace(/\r/g, '')
      .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '')
      .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '')
      .replace(/\x1b./g, '')
      .replace(/\[(?:\d{1,3}(?:;\d{1,3})*)?m(?:\[K)?/g, '')
      .replace(/\[[0-9;]*K/g, '');
    if (replaceFile) {
      s = s.replace(/(?:<source>|\/app\/example\.[A-Za-z0-9]+|\/home\/wandbox\/prog\.[A-Za-z0-9]+|\/tmp\/[^:\s]+\.[A-Za-z0-9]+):/g, `${replaceFile}:`);
    }
    return s;
  }

  function isInfraCrashText(text) {
    return /OCI runtime error|crun:\s*clone:|Resource temporarily unavailable/i.test(String(text || ''));
  }

  function makeAbortError() {
    const e = new Error('Execution stopped by user.');
    e.name = 'AbortError';
    return e;
  }

  function linkAbortSignal(userSignal, timeoutMs) {
    const ctrl = new AbortController();
    const timer = timeoutMs ? setTimeout(() => ctrl.abort(new Error(`Timed out after ${timeoutMs} ms`)), timeoutMs) : null;
    const onAbort = () => ctrl.abort(userSignal.reason || makeAbortError());
    if (userSignal) {
      if (userSignal.aborted) onAbort();
      else userSignal.addEventListener('abort', onAbort, { once: true });
    }
    return {
      signal: ctrl.signal,
      abort: () => ctrl.abort(),
      cleanup: () => {
        if (timer) clearTimeout(timer);
        if (userSignal) userSignal.removeEventListener('abort', onAbort);
      }
    };
  }

  const providerHealth = {
    godbolt: { failUntil: 0 },
    judge0: { failUntil: 0 }
  };
  const markProviderFail = (name, ms = 45000) => {
    if (providerHealth[name]) providerHealth[name].failUntil = Date.now() + ms;
  };
  const markProviderOk = (name) => {
    if (providerHealth[name]) providerHealth[name].failUntil = 0;
  };
  const isProviderHealthy = (name) => !providerHealth[name] || Date.now() >= providerHealth[name].failUntil;

  async function runPyodide(code, stdin, persistNs = false) {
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
      const targetOpts = persistNs ? undefined : { globals: py.globals.get('dict')() };
      const resVal = targetOpts ? await py.runPythonAsync(code, targetOpts) : await py.runPythonAsync(code);
      if (targetOpts && targetOpts.globals && typeof targetOpts.globals.destroy === 'function') {
        try { targetOpts.globals.destroy(); } catch {}
      }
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

  function runJavaScriptWorker(code, stdin, localModules = {}, engineLabel = 'Browser ES23 Worker (Offline)', userSignal = null) {
    return new Promise((resolve) => {
      if (userSignal && userSignal.aborted) {
        resolve({ engine: engineLabel, exitCode: 130, elapsedMs: 0, stdout: '', stderr: 'Execution stopped by user.', aborted: true });
        return;
      }
      const t0 = performance.now();
      const workerCode = `
        const lines = ${JSON.stringify(String(stdin || '').replace(/\r/g, '').split('\n'))};
        const __modules = ${JSON.stringify(localModules || {})};
        const __modCache = {};
        let lineCursor = 0;
        const out = [];
        const err = [];
        let threw = false;
        function fmtVal(v, seen) {
          if (v === undefined) return 'undefined';
          if (v === null) return 'null';
          if (typeof v === 'bigint') return v.toString() + 'n';
          if (typeof v === 'function') return '[Function: ' + (v.name || 'anonymous') + ']';
          if (typeof v !== 'object') return String(v);
          if (v instanceof Error) return v.name + ': ' + v.message;
          if (v instanceof RegExp) return v.toString();
          if (v instanceof Date) return isNaN(v) ? 'Invalid Date' : v.toISOString();
          if (v instanceof Map) return 'Map(' + v.size + ') { ' + Array.from(v.entries()).map(([k, val]) => fmtVal(k, seen) + ' => ' + fmtVal(val, seen)).join(', ') + ' }';
          if (v instanceof Set) return 'Set(' + v.size + ') { ' + Array.from(v.values()).map((x) => fmtVal(x, seen)).join(', ') + ' }';
          if (seen.has(v)) return '[Circular]';
          seen.add(v);
          try {
            if (Array.isArray(v)) return '[' + v.map((x) => typeof x === 'string' ? JSON.stringify(x) : fmtVal(x, seen)).join(', ') + ']';
            const keys = Object.keys(v);
            return '{ ' + keys.map((k) => k + ': ' + (typeof v[k] === 'string' ? JSON.stringify(v[k]) : fmtVal(v[k], seen))).join(', ') + ' }';
          } catch { return String(v); }
        }
        const fmt = (args) => args.map((a) => typeof a === 'string' ? a : fmtVal(a, new WeakSet())).join(' ');
        self.console = {
          log: (...a) => out.push(fmt(a)),
          info: (...a) => out.push(fmt(a)),
          debug: (...a) => out.push(fmt(a)),
          warn: (...a) => out.push('[warn] ' + fmt(a)),
          error: (...a) => err.push(fmt(a)),
          table: (v) => out.push(fmtVal(v, new WeakSet()))
        };
        self.readline = () => (lineCursor < lines.length ? lines[lineCursor++] : '');
        self.prompt = (msg) => { if (msg) out.push(String(msg)); return self.readline(); };
        self.alert = (msg) => { out.push('[alert] ' + fmt([msg])); };
        self.confirm = (msg) => { if (msg) out.push('[confirm] ' + String(msg)); const a = self.readline().trim().toLowerCase(); return a !== 'false' && a !== 'no' && a !== '0' && a !== 'n'; };
        self.require = (reqPath) => {
          const clean = String(reqPath || '').replace(/^\\.\\//, '').replace(/^~\\//, '');
          const keys = Object.keys(__modules);
          const matchKey = keys.find((k) => k === '~/' + clean || k === '~/' + clean + '.js' || k.endsWith('/' + clean) || k.endsWith('/' + clean + '.js'));
          if (!matchKey) throw new Error("Cannot find local module '" + reqPath + "'");
          if (__modCache[matchKey]) return __modCache[matchKey].exports;
          const mod = { exports: {} };
          __modCache[matchKey] = mod;
          const fn = new Function('exports', 'module', 'require', __modules[matchKey]);
          fn(mod.exports, mod, self.require);
          return mod.exports;
        };
        const __nativeSetTimeout = self.setTimeout.bind(self);
        const __nativeClearTimeout = self.clearTimeout.bind(self);
        const __activeTimers = new Set();
        self.setTimeout = (cb, ms, ...rest) => {
          const id = __nativeSetTimeout(() => {
            __activeTimers.delete(id);
            try { if (typeof cb === 'function') cb(...rest); }
            catch (e) { threw = true; err.push(e && e.stack ? e.stack.split('\\n').slice(0, 4).join('\\n') : String(e)); }
          }, ms);
          __activeTimers.add(id);
          return id;
        };
        self.clearTimeout = (id) => { __activeTimers.delete(id); return __nativeClearTimeout(id); };
        self.onmessage = async (ev) => {
          try {
            const AsyncFn = Object.getPrototypeOf(async function(){}).constructor;
            const fn = new AsyncFn(ev.data.code);
            await fn();
            let spins = 0;
            while (__activeTimers.size > 0 && spins < 180) {
              await new Promise((r) => __nativeSetTimeout(r, 15));
              spins++;
            }
            if (__activeTimers.size > 0) out.push('[note] Stopped pending background timers after 2.7s');
            self.postMessage({ ok: !threw && err.length === 0, exitCode: threw ? 1 : (err.length ? 1 : 0), stdout: out.join('\\n'), stderr: err.join('\\n') });
          } catch (e) {
            threw = true;
            err.push(e && e.stack ? e.stack.split('\\n').slice(0, 4).join('\\n').replace(/<anonymous(?:_script)?>:(\\d+):(\\d+)/g, (_, ln, col) => 'script.js:' + Math.max(1, Number(ln) - 2) + ':' + col) : String(e));
            self.postMessage({ ok: false, exitCode: 1, stdout: out.join('\\n'), stderr: err.join('\\n') });
          }
        };
      `;
      const blob = new Blob([workerCode], { type: 'application/javascript' });
      const blobUrl = URL.createObjectURL(blob);
      const worker = new Worker(blobUrl);
      let settled = false;

      const finish = (payload) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (userSignal) userSignal.removeEventListener('abort', onUserAbort);
        worker.terminate();
        URL.revokeObjectURL(blobUrl);
        resolve(payload);
      };

      const onUserAbort = () => {
        finish({
          engine: engineLabel,
          exitCode: 130,
          elapsedMs: Math.round(performance.now() - t0),
          stdout: '',
          stderr: 'Execution stopped by user.',
          aborted: true
        });
      };
      if (userSignal) userSignal.addEventListener('abort', onUserAbort, { once: true });

      const timer = setTimeout(() => {
        finish({
          engine: engineLabel,
          exitCode: 124,
          elapsedMs: Math.round(performance.now() - t0),
          stdout: '',
          stderr: 'Execution timed out after 3,500 ms (check for infinite loops or unresolved awaits).'
        });
      }, 3500);

      worker.onmessage = (ev) => {
        finish({
          engine: engineLabel,
          exitCode: ev.data.exitCode,
          elapsedMs: Math.round(performance.now() - t0),
          stdout: ev.data.stdout || '',
          stderr: ev.data.stderr || ''
        });
      };

      worker.onerror = (ev) => {
        finish({
          engine: engineLabel,
          exitCode: 1,
          elapsedMs: Math.round(performance.now() - t0),
          stdout: '',
          stderr: ev.message || 'Runtime error in JavaScript Worker'
        });
      };

      worker.postMessage({ code });
    });
  }

  // Brace- and string-aware TypeScript-to-JavaScript type stripper for instant offline TS execution
  function stripTypeScriptTypes(code) {
    const literals = [];
    let s = String(code || '').replace(/(\/\/[^\n]*|\/\*[\s\S]*?\*\/|`(?:\\[\s\S]|[^`])*`|"(?:\\.|[^"])*"|'(?:\\.|[^'])*')/g, (m) => {
      if (m.startsWith('//') || m.startsWith('/*')) return m;
      literals.push(m);
      return `__TSLIT_${literals.length - 1}__`;
    });

    const matchClose = (str, start, openCh, closeCh) => {
      let d = 0;
      for (let i = start; i < str.length; i++) {
        if (str[i] === openCh) d++;
        else if (str[i] === closeCh) { d--; if (d === 0) return i; }
      }
      return -1;
    };

    const stripBalancedDecl = (input, headerRe, stopAtSemicolon) => {
      let out = '';
      let pos = 0;
      while (pos < input.length) {
        headerRe.lastIndex = pos;
        const m = headerRe.exec(input);
        if (!m) { out += input.slice(pos); break; }
        out += input.slice(pos, m.index);
        let cur = m.index + m[0].length;
        if (!stopAtSemicolon) {
          // Balanced { ... } for interface
          const braceIdx = input.indexOf('{', cur - 1);
          const closeIdx = braceIdx >= 0 ? matchClose(input, braceIdx, '{', '}') : -1;
          pos = closeIdx >= 0 ? closeIdx + 1 : cur;
          if (input[pos] === ';') pos++;
        } else {
          // Balanced type alias until top-level ';' or newline boundary
          let bd = 0, pd = 0, kd = 0, ad = 0;
          let i = cur;
          for (; i < input.length; i++) {
            const c = input[i];
            if (c === '{') bd++;
            else if (c === '}') bd = Math.max(0, bd - 1);
            else if (c === '(') pd++;
            else if (c === ')') pd = Math.max(0, pd - 1);
            else if (c === '[') kd++;
            else if (c === ']') kd = Math.max(0, kd - 1);
            else if (c === '<') ad++;
            else if (c === '>' && input[i - 1] !== '=') ad = Math.max(0, ad - 1);
            else if (c === ';' && bd === 0 && pd === 0 && kd === 0 && ad === 0) { i++; break; }
            else if (c === '\n' && bd === 0 && pd === 0 && kd === 0 && ad === 0 && !/[|&=<,]$/.test(input.slice(cur, i).trim()) && !/^\s*[|&]/.test(input.slice(i + 1))) { break; }
          }
          pos = i;
        }
      }
      return out;
    };

    const stripParamTypes = (paramList) => {
      const parts = [];
      let cur = '', bd = 0, pd = 0, kd = 0, ad = 0;
      for (let i = 0; i < paramList.length; i++) {
        const c = paramList[i];
        if (c === '{') bd++; else if (c === '}') bd = Math.max(0, bd - 1);
        else if (c === '(') pd++; else if (c === ')') pd = Math.max(0, pd - 1);
        else if (c === '[') kd++; else if (c === ']') kd = Math.max(0, kd - 1);
        else if (c === '<') ad++; else if (c === '>' && paramList[i - 1] !== '=') ad = Math.max(0, ad - 1);
        if (c === ',' && bd === 0 && pd === 0 && kd === 0 && ad === 0) { parts.push(cur); cur = ''; continue; }
        cur += c;
      }
      if (cur) parts.push(cur);
      return parts.map((p) => {
        const trimmed = p.replace(/\b(?:public|private|protected|readonly|override)\s+/g, '');
        let dB = 0, dP = 0, dK = 0, colon = -1, eq = -1;
        for (let i = 0; i < trimmed.length; i++) {
          const ch = trimmed[i];
          if (ch === '{') dB++; else if (ch === '}') dB = Math.max(0, dB - 1);
          else if (ch === '(') dP++; else if (ch === ')') dP = Math.max(0, dP - 1);
          else if (ch === '[') dK++; else if (ch === ']') dK = Math.max(0, dK - 1);
          else if (dB === 0 && dP === 0 && dK === 0) {
            if (ch === ':' && colon < 0) colon = i;
            if (ch === '=' && eq < 0 && trimmed[i + 1] !== '>') eq = i;
          }
        }
        if (colon < 0) return trimmed;
        const left = trimmed.slice(0, colon).replace(/\?\s*$/, '');
        return eq > colon ? `${left} ${trimmed.slice(eq)}` : left;
      }).join(',');
    };

    // 1. Convert enum declarations cleanly before any type stripping
    s = s.replace(/(?:^|\n)\s*(?:export\s+)?(?:const\s+)?enum\s+([A-Za-z_$][\w$]*)\s*\{([^}]*)\}/g, (_, name, body) => {
      let auto = 0;
      const pairs = body.split(',').map((it) => it.trim()).filter(Boolean).map((entry) => {
        const eq = entry.indexOf('=');
        if (eq >= 0) {
          const k = entry.slice(0, eq).trim();
          const v = entry.slice(eq + 1).trim();
          if (/^-?\d+$/.test(v)) auto = Number(v) + 1;
          return `${k}: ${v}`;
        }
        return `${entry}: ${auto++}`;
      });
      return `\nconst ${name} = { ${pairs.join(', ')} };`;
    });

    // 2. Remove interface & type declarations with balanced brace/delimiter tracking
    s = stripBalancedDecl(s, /(?:^|\n)\s*(?:export\s+)?interface\s+[A-Za-z_$][\w$]*(?:\s*<[^>]*>)?(?:\s+extends\s+[^{]+)?\s*\{/g, false);
    s = stripBalancedDecl(s, /(?:^|\n)\s*(?:export\s+)?type\s+[A-Za-z_$][\w$]*(?:\s*<[^>]*>)?\s*=/g, true);

    // 3. Remove class/method modifiers, implements, and explicit generic type args on calls/functions
    s = s
      .replace(/\b(?:public|private|protected|readonly|abstract|override)\s+/g, '')
      .replace(/\bimplements\s+[A-Za-z_$][\w$.<>]*(?:\s*,\s*[A-Za-z_$][\w$.<>]*)*(?=\s*\{)/g, '')
      .replace(/\b(function\s+[A-Za-z_$][\w$]*)\s*<[^>()]+>(?=\s*\()/g, '$1')
      .replace(/([A-Za-z_$][\w$]*)\s*<[A-Za-z_$][\w$,\s|&.?[\]]*>(?=\s*\()/g, '$1');

    // 4. Strip type annotations on variable declarations: let/const/var x: Type = ...
    s = s.replace(/(\b(?:let|const|var)\s+[A-Za-z_$][\w$]*)\s*:\s*[^=;\n]+(?=\s*(?:=|;|\n))/g, '$1 ');

    // 5. Strip function / arrow parameter annotations & return types ONLY inside matched parens followed by => or {
    let out = '';
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '(') {
        const prev = s.slice(Math.max(0, i - 18), i);
        const close = matchClose(s, i, '(', ')');
        if (close > i) {
          const after = s.slice(close + 1);
          const retMatch = after.match(/^(\s*:\s*[^={;\n]+?)?(\s*(?:=>|\{))/);
          if (retMatch && (retMatch[1] || /\b(?:function|async|constructor)\b/.test(prev) || /^\s*=>/.test(after) || /=\s*(?:async\s*)?$/.test(prev))) {
            const inner = s.slice(i + 1, close);
            const cleanedInner = (inner.includes(':') && !/^\s*\{/.test(inner)) ? stripParamTypes(inner) : inner;
            out += `(${cleanedInner})${retMatch[2]}`;
            i = close + retMatch[0].length;
            continue;
          }
        }
      }
      out += s[i];
    }
    s = out;

    // 6. Strip `as Type`, `satisfies Type`, and postfix non-null `!`
    s = s
      .replace(/\s+(?:as|satisfies)\s+(?:const\b|[A-Za-z_$][\w$.<>[\]|&]*)/g, '')
      .replace(/([A-Za-z_$][\w$)\]])!(?=[.\[;,)\s])/g, '$1')
      .replace(/__TSLIT_(\d+)__/g, (_, idx) => literals[Number(idx)]);

    return s;
  }

  let tsCdnPromise = null;
  function preloadTsCompiler() {
    if (global.ts && typeof global.ts.transpileModule === 'function') return Promise.resolve(global.ts);
    if (tsCdnPromise) return tsCdnPromise;
    tsCdnPromise = new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/typescript@5.6.3/lib/typescript.min.js';
      s.async = true;
      s.onload = () => resolve(global.ts || null);
      s.onerror = () => { tsCdnPromise = null; resolve(null); };
      document.head.appendChild(s);
    });
    return tsCdnPromise;
  }

  async function runTypeScriptBrowser(code, stdin, localModules = {}, userSignal = null) {
    // Instant execution: use real TS compiler if already warm, otherwise strip types in <2ms and warm TS in background!
    const tsObj = (global.ts && typeof global.ts.transpileModule === 'function') ? global.ts : null;
    if (tsObj) {
      const tr = tsObj.transpileModule(code, {
        compilerOptions: { target: tsObj.ScriptTarget.ES2022, module: tsObj.ModuleKind.CommonJS },
        reportDiagnostics: true
      });
      if (tr.diagnostics && tr.diagnostics.length) {
        const msg = tr.diagnostics.map((d) => tsObj.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n');
        return { engine: 'TypeScript 5.6 (Instant Local)', exitCode: 1, elapsedMs: 2, stdout: '', stderr: msg };
      }
      return runJavaScriptWorker(tr.outputText, stdin, localModules, 'TypeScript 5.6 -> ES23 Worker', userSignal);
    }
    preloadTsCompiler();
    const jsOut = stripTypeScriptTypes(code);
    return runJavaScriptWorker(jsOut, stdin, localModules, 'TypeScript Instant Transpiler + Worker', userSignal);
  }

  // Genuine Offline SQLite 3 WASM (sql.js) bundled in assets/vendor/sqljs/
  let sqlWasmPromise = null;
  function ensureSqlWasm() {
    if (global._zcoerSqlJs) return Promise.resolve(global._zcoerSqlJs);
    if (sqlWasmPromise) return sqlWasmPromise;
    sqlWasmPromise = new Promise((resolve, reject) => {
      const initFactory = () => {
        if (typeof global.initSqlJs !== 'function') {
          sqlWasmPromise = null;
          reject(new Error('sql.js loader unavailable'));
          return;
        }
        global.initSqlJs({ locateFile: (file) => `/assets/vendor/sqljs/${file}` })
          .then((SQL) => { global._zcoerSqlJs = SQL; resolve(SQL); })
          .catch((e) => { sqlWasmPromise = null; reject(e); });
      };
      if (typeof global.initSqlJs === 'function') { initFactory(); return; }
      const s = document.createElement('script');
      s.src = '/assets/vendor/sqljs/sql-wasm.js';
      s.async = true;
      s.onload = initFactory;
      s.onerror = () => { sqlWasmPromise = null; reject(new Error('sql-wasm.js failed to load')); };
      document.head.appendChild(s);
    });
    return sqlWasmPromise;
  }

  async function runSqlWasm(sqlText, maxWaitMs = 3500) {
    const t0 = performance.now();
    const SQL = await Promise.race([
      ensureSqlWasm(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('SQLite WASM warming up')), maxWaitMs))
    ]);
    const db = new SQL.Database();
    try {
      const cleanSql = String(sqlText || '').replace(/^\.[a-z]+[^\n]*$/gim, '').trim();
      if (!cleanSql) {
        return { engine: 'SQLite 3 WASM (Offline)', exitCode: 0, elapsedMs: Math.round(performance.now() - t0), stdout: '', stderr: '' };
      }
      const results = db.exec(cleanSql);
      const formatRes = (res) => {
        const cols = res.columns || [];
        const rows = res.values || [];
        const widths = cols.map((c, i) => Math.max(String(c).length, ...rows.map((r) => String(r[i] ?? 'NULL').length)));
        const hdr = cols.map((c, i) => String(c).padEnd(widths[i])).join('  ');
        const sep = widths.map((w) => '-'.repeat(w)).join('  ');
        const body = rows.map((r) => cols.map((_, i) => String(r[i] ?? 'NULL').padEnd(widths[i])).join('  '));
        return [hdr, sep, ...body].join('\n');
      };
      const stdout = results.map(formatRes).join('\n\n');
      return {
        engine: 'SQLite 3 WASM (Offline)',
        exitCode: 0,
        elapsedMs: Math.max(1, Math.round(performance.now() - t0)),
        stdout,
        stderr: ''
      };
    } catch (e) {
      return {
        engine: 'SQLite 3 WASM (Offline)',
        exitCode: 1,
        elapsedMs: Math.max(1, Math.round(performance.now() - t0)),
        stdout: '',
        stderr: String(e && e.message ? e.message : e)
      };
    } finally {
      try { db.close(); } catch {}
    }
  }

  // Zero-install offline SQL engine fallback when SQLite cloud is unreachable
  function runSqlOfflineFallback(sqlText) {
    const t0 = performance.now();
    const tables = {};
    const outBlocks = [];
    const stmts = String(sqlText || '')
      .replace(/--[^\n]*/g, '')
      .replace(/^\.[a-z]+[^\n]*\n?/gim, '')
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);

    const parseList = (str) => {
      const items = [];
      let cur = '', q = '', depth = 0;
      for (const ch of str) {
        if (q) { cur += ch; if (ch === q) q = ''; continue; }
        if (ch === "'" || ch === '"') { q = ch; cur += ch; continue; }
        if (ch === '(') depth++;
        else if (ch === ')') depth = Math.max(0, depth - 1);
        if (ch === ',' && depth === 0) { items.push(cur.trim()); cur = ''; continue; }
        cur += ch;
      }
      if (cur.trim()) items.push(cur.trim());
      return items;
    };
    const parseVal = (v) => {
      const s = v.trim();
      if (/^NULL$/i.test(s)) return null;
      if ((s.startsWith("'") && s.endsWith("'")) || (s.startsWith('"') && s.endsWith('"'))) return s.slice(1, -1);
      const n = Number(s);
      return (!Number.isNaN(n) && s !== '') ? n : s;
    };
    const evalAgg = (expr, rows) => {
      const m = expr.match(/^([A-Z]+)\s*\(\s*([^)]*)\s*\)$/i);
      if (!m) return null;
      const fn = m[1].toUpperCase(), arg = m[2].trim();
      if (fn === 'COUNT') return arg === '*' ? rows.length : rows.filter((r) => r[arg] !== null && r[arg] !== undefined).length;
      if (fn === 'ROUND') {
        const parts = parseList(arg);
        const val = Number(parts[0].includes('(') ? evalAgg(parts[0], rows) : (rows[0]?.[parts[0]] || 0));
        const dec = Number(parts[1] || 0);
        return Number(val.toFixed(dec));
      }
      const nums = rows.map((r) => Number(r[arg])).filter((n) => !Number.isNaN(n));
      if (!nums.length) return 0;
      if (fn === 'SUM') return nums.reduce((a, b) => a + b, 0);
      if (fn === 'AVG') return nums.reduce((a, b) => a + b, 0) / nums.length;
      if (fn === 'MIN') return Math.min(...nums);
      if (fn === 'MAX') return Math.max(...nums);
      return null;
    };
    const formatTable = (cols, rows) => {
      const widths = cols.map((c) => Math.max(c.length, ...rows.map((r) => String(r[c] ?? '').length)));
      const hdr = cols.map((c, i) => c.padEnd(widths[i])).join('  ');
      const sep = widths.map((w) => '-'.repeat(w)).join('  ');
      const body = rows.map((r) => cols.map((c, i) => String(r[c] ?? '').padEnd(widths[i])).join('  '));
      return [hdr, sep, ...body].join('\n');
    };

    try {
      for (const st of stmts) {
        let m;
        if ((m = st.match(/^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([A-Za-z_]\w*)\s*\(([\s\S]+)\)$/i))) {
          const cols = parseList(m[2]).filter((c) => !/^(?:PRIMARY|FOREIGN|UNIQUE|CHECK|CONSTRAINT)\b/i.test(c)).map((c) => c.split(/\s+/)[0].replace(/["`]/g, ''));
          tables[m[1].toLowerCase()] = { cols, rows: [] };
        } else if ((m = st.match(/^INSERT\s+INTO\s+([A-Za-z_]\w*)(?:\s*\(([^)]+)\))?\s*VALUES\s*([\s\S]+)$/i))) {
          const tbl = tables[m[1].toLowerCase()];
          if (!tbl) throw new Error(`no such table: ${m[1]}`);
          const targetCols = m[2] ? parseList(m[2]).map((c) => c.replace(/["`]/g, '')) : tbl.cols;
          const tupleMatches = m[3].match(/\([^)]+\)/g) || [];
          for (const tup of tupleMatches) {
            const vals = parseList(tup.slice(1, -1)).map(parseVal);
            const row = {};
            tbl.cols.forEach((c) => { row[c] = null; });
            targetCols.forEach((c, idx) => { row[c] = vals[idx] ?? null; });
            tbl.rows.push(row);
          }
        } else if ((m = st.match(/^SELECT\s+([\s\S]+?)(?:\s+FROM\s+([A-Za-z_]\w*))?(?:\s+WHERE\s+([\s\S]+?))?(?:\s+GROUP\s+BY\s+([A-Za-z_,\s\w]+?))?(?:\s+ORDER\s+BY\s+([\s\S]+?))?(?:\s+LIMIT\s+(\d+))?$/i))) {
          const rawCols = parseList(m[1]);
          const tbl = m[2] ? tables[m[2].toLowerCase()] : { cols: [], rows: [{}] };
          if (!tbl) throw new Error(`no such table: ${m[2]}`);
          let rows = tbl.rows.slice();
          if (m[3]) {
            const wM = m[3].match(/([A-Za-z_]\w*)\s*(=|!=|<>|>=|<=|>|<)\s*(.+)/);
            if (wM) {
              const col = wM[1], op = wM[2], rhs = parseVal(wM[3]);
              rows = rows.filter((r) => op === '=' ? r[col] == rhs : (op === '!=' || op === '<>') ? r[col] != rhs : op === '>' ? r[col] > rhs : op === '<' ? r[col] < rhs : op === '>=' ? r[col] >= rhs : r[col] <= rhs);
            }
          }
          const grpCol = m[4] ? m[4].trim().split(/\s*,\s*/)[0] : null;
          const hasAgg = rawCols.some((c) => /\b(COUNT|SUM|AVG|MIN|MAX|ROUND)\s*\(/i.test(c));
          const buckets = grpCol
            ? Array.from(rows.reduce((map, r) => {
                const k = String(r[grpCol]);
                if (!map.has(k)) map.set(k, []);
                map.get(k).push(r);
                return map;
              }, new Map()).values())
            : (hasAgg ? [rows] : rows.map((r) => [r]));

          const outCols = [];
          const outRows = [];
          const colSpecs = rawCols.length === 1 && rawCols[0] === '*' ? tbl.cols.map((c) => ({ expr: c, alias: c })) : rawCols.map((rc) => {
            const asM = rc.match(/^([\s\S]+?)\s+AS\s+([A-Za-z_]\w*)$/i);
            return asM ? { expr: asM[1].trim(), alias: asM[2].trim() } : { expr: rc.trim(), alias: rc.trim() };
          });
          colSpecs.forEach((cs) => outCols.push(cs.alias));
          for (const bRows of buckets) {
            const rec = {};
            for (const cs of colSpecs) {
              const agg = cs.expr.includes('(') ? evalAgg(cs.expr, bRows) : null;
              rec[cs.alias] = agg !== null ? agg : (bRows[0] && bRows[0][cs.expr] !== undefined ? bRows[0][cs.expr] : parseVal(cs.expr));
            }
            outRows.push(rec);
          }
          if (m[5]) {
            const oParts = m[5].trim().split(/\s+/);
            const oCol = oParts[0], desc = /^DESC$/i.test(oParts[1] || '');
            outRows.sort((a, b) => (a[oCol] > b[oCol] ? (desc ? -1 : 1) : (a[oCol] < b[oCol] ? (desc ? 1 : -1) : 0)));
          }
          const finalRows = m[6] ? outRows.slice(0, Number(m[6])) : outRows;
          if (finalRows.length) outBlocks.push(formatTable(outCols, finalRows));
        }
      }
      return { engine: 'SQLite Offline Browser Engine', exitCode: 0, elapsedMs: Math.round(performance.now() - t0), stdout: outBlocks.join('\n\n'), stderr: '' };
    } catch (e) {
      return { engine: 'SQLite Offline Browser Engine', exitCode: 1, elapsedMs: Math.round(performance.now() - t0), stdout: outBlocks.join('\n\n'), stderr: String(e.message || e) };
    }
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

  async function runGodbolt(compilerId, source, stdin, userArguments = '', userSignal = null) {
    const t0 = performance.now();
    const linked = linkAbortSignal(userSignal, 11000);
    try {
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
        signal: linked.signal
      });
      if (!res.ok) throw new Error(`Godbolt HTTP ${res.status}`);
      const d = await res.json();
      const buildErr = (d.buildResult && Array.isArray(d.buildResult.stderr))
        ? d.buildResult.stderr.map((x) => x.text).join('\n')
        : '';
      const runErr = Array.isArray(d.stderr) ? d.stderr.map((x) => x.text).join('\n') : '';
      const stdout = cleanTerminalAnsi(Array.isArray(d.stdout) ? d.stdout.map((x) => x.text).join('\n') : '');
      const stderr = cleanTerminalAnsi([buildErr, runErr].filter(Boolean).join('\n').trim());
      if (isInfraCrashText(stderr)) {
        markProviderFail('godbolt');
        throw new Error('Godbolt sandbox busy');
      }
      markProviderOk('godbolt');
      const rawCode = Number(d.code ?? (d.buildResult && d.buildResult.code) ?? 0);
      return {
        engine: `Cloud CE-${compilerId}`,
        exitCode: rawCode < 0 ? 1 : rawCode,
        elapsedMs: Math.round(performance.now() - t0),
        stdout,
        stderr
      };
    } catch (err) {
      if (userSignal && userSignal.aborted) throw makeAbortError();
      markProviderFail('godbolt', 30000);
      throw err;
    } finally {
      linked.cleanup();
    }
  }

  async function runJudge0(languageId, label, source, stdin, compilerOptions = '', userSignal = null) {
    const t0 = performance.now();
    const linked = linkAbortSignal(userSignal, 11000);
    try {
      const payload = {
        language_id: languageId,
        source_code: source,
        stdin: String(stdin || '')
      };
      if (compilerOptions) payload.compiler_options = compilerOptions;
      const res = await fetch('https://ce.judge0.com/submissions?base64_encoded=false&wait=true', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: linked.signal
      });
      if (!res.ok) throw new Error(`Judge0 HTTP ${res.status}`);
      const d = await res.json();
      const stderr = cleanTerminalAnsi([d.compile_output, d.stderr, d.message].filter(Boolean).join('\n').trim());
      if (isInfraCrashText(stderr) || (d.status && d.status.id === 13)) {
        markProviderFail('judge0');
        throw new Error(d.status?.description || 'Judge0 internal error');
      }
      markProviderOk('judge0');
      const ok = d.status && d.status.id === 3;
      return {
        engine: `Cloud Judge0-${label}`,
        exitCode: ok ? 0 : (Number(d.exit_code) || 1),
        elapsedMs: Math.round(performance.now() - t0),
        stdout: cleanTerminalAnsi(d.stdout || ''),
        stderr
      };
    } catch (err) {
      if (userSignal && userSignal.aborted) throw makeAbortError();
      markProviderFail('judge0', 30000);
      throw err;
    } finally {
      linked.cleanup();
    }
  }

  async function runHedgedCloud(primaryName, primaryFn, backupName, backupFn, hedgeMs, userSignal) {
    if (userSignal && userSignal.aborted) throw makeAbortError();
    const pHealthy = isProviderHealthy(primaryName);
    const bHealthy = backupFn && isProviderHealthy(backupName);
    const first = (!pHealthy && bHealthy) ? { fn: backupFn } : { fn: primaryFn };
    const second = (!pHealthy && bHealthy) ? { fn: primaryFn } : (backupFn ? { fn: backupFn } : null);

    const c1 = new AbortController();
    const c2 = new AbortController();
    const abortAll = () => { c1.abort(); c2.abort(); };
    if (userSignal) userSignal.addEventListener('abort', abortAll, { once: true });

    if (!second) {
      try { return await first.fn(c1.signal); }
      finally { if (userSignal) userSignal.removeEventListener('abort', abortAll); }
    }

    let hedgeTimer = null;
    try {
      return await new Promise((resolve, reject) => {
        let settled = false;
        let failures = 0;
        let lastErr = null;
        let secondStarted = false;

        const done = (res) => {
          if (settled) return;
          settled = true;
          clearTimeout(hedgeTimer);
          c1.abort(); c2.abort();
          resolve(res);
        };
        const fail = (err) => {
          if (userSignal && userSignal.aborted) {
            if (!settled) { settled = true; clearTimeout(hedgeTimer); c1.abort(); c2.abort(); reject(makeAbortError()); }
            return;
          }
          lastErr = err;
          failures++;
          if (!secondStarted) { startSecond(); return; }
          if (failures >= 2 && !settled) {
            settled = true;
            clearTimeout(hedgeTimer);
            reject(lastErr || new Error('All cloud compilers failed'));
          }
        };
        const startSecond = () => {
          if (secondStarted || settled || (userSignal && userSignal.aborted)) return;
          secondStarted = true;
          second.fn(c2.signal).then(done, fail);
        };
        first.fn(c1.signal).then(done, fail);
        hedgeTimer = setTimeout(startSecond, hedgeMs);
      });
    } finally {
      clearTimeout(hedgeTimer);
      if (userSignal) userSignal.removeEventListener('abort', abortAll);
    }
  }

  async function runDirectCloud(langId, code, stdin, pyMode, localModules = {}, userSignal = null) {
    if (langId === 'javascript') return runJavaScriptWorker(code, stdin, localModules, 'Browser ES23 Worker (Offline)', userSignal);

    if (langId === 'typescript') return runTypeScriptBrowser(code, stdin, localModules, userSignal);

    const langMeta = LANGUAGES.find((l) => l.id === langId);
    if (langMeta && langMeta.toolMode === 'json') {
      const t0 = performance.now();
      try {
        const parsed = JSON.parse(code);
        const pretty = JSON.stringify(parsed, null, 2);
        const keys = parsed && typeof parsed === 'object' ? Object.keys(parsed).length : 0;
        return { engine: 'JSON Validator · Offline', exitCode: 0, elapsedMs: Math.max(1, Math.round(performance.now() - t0)), stdout: `${pretty}\n\n[Valid JSON · ${pretty.length} bytes · ${keys} top-level key(s)]`, stderr: '' };
      } catch (e) {
        return { engine: 'JSON Validator · Offline', exitCode: 1, elapsedMs: Math.max(1, Math.round(performance.now() - t0)), stdout: '', stderr: `JSON Syntax Error: ${e.message}` };
      }
    }
    if (langMeta && langMeta.toolMode === 'worker') {
      return runJavaScriptWorker(code, stdin, localModules, `${langMeta.label} (Offline)`, userSignal);
    }

    if (langId === 'python') {
      if (pyMode === 'wasm' || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
        return runPyodide(code, stdin, false);
      }
      try {
        return await runHedgedCloud(
          'godbolt',
          (sig) => runGodbolt('python312', code, stdin, '', sig),
          'judge0',
          (sig) => runJudge0(109, 'Py3.13', code, stdin, '', sig),
          450,
          userSignal
        );
      } catch (err) {
        if (userSignal && userSignal.aborted) throw err;
        return runPyodide(code, stdin, false);
      }
    }

    if (langId === 'c') {
      return runHedgedCloud(
        'godbolt',
        (sig) => runGodbolt('cg142', code, stdin, '-O0 -lm', sig),
        'judge0',
        (sig) => runJudge0(103, 'GCC14', code, stdin, '-O0 -lm', sig),
        450,
        userSignal
      );
    }

    if (langId === 'cpp') {
      return runHedgedCloud(
        'godbolt',
        (sig) => runGodbolt('g142', code, stdin, '-O0 -std=c++17', sig),
        'judge0',
        (sig) => runJudge0(105, 'G++14', code, stdin, '-O0 -std=c++17', sig),
        450,
        userSignal
      );
    }

    if (langId === 'java') {
      const cleanJava = normalizeJavaClass(code);
      return runHedgedCloud(
        'judge0',
        (sig) => runJudge0(91, 'JDK17', code, stdin, '', sig),
        'godbolt',
        (sig) => runGodbolt('java2100', cleanJava, stdin, '', sig),
        600,
        userSignal
      );
    }

    if (langId === 'sql' || (langMeta && langMeta.sqlMode)) {
      try {
        return await runSqlWasm(code);
      } catch {
        if (typeof navigator !== 'undefined' && navigator.onLine !== false) {
          try {
            return await runJudge0(82, 'SQLite3', code, '', '', userSignal);
          } catch (err) {
            if (userSignal && userSignal.aborted) throw err;
          }
        }
        return runSqlOfflineFallback(code);
      }
    }

    const meta = LANGUAGES.find((l) => l.id === langId);
    if (meta && meta.j0) {
      if (langId === 'plaintext') {
        return { engine: 'Plain Text Viewer', exitCode: 0, elapsedMs: 1, stdout: code, stderr: '' };
      }
      return runJudge0(meta.j0, meta.label.split(' ')[0], code, stdin, meta.j0Opts || '', userSignal);
    }

    throw new Error(`Unsupported language: ${langId}`);
  }

  async function executeCode(langId, code, stdin, pyMode, forceFresh = false, extraCtx = {}) {
    const store = ZCOER.cacheStore;
    const effectiveCode = extraCtx.resolvedCode || code;
    const localModules = extraCtx.localModules || {};
    const userSignal = extraCtx.signal || null;
    const hasCustomModules = langId === 'javascript' && Object.keys(localModules).length > 0;

    if (!forceFresh && store && !(langId === 'python' && pyMode === 'wasm') && !hasCustomModules) {
      const localHit = store.getExec(langId, effectiveCode, stdin);
      if (localHit) return localHit;
    }

    let result = null;
    if (store && langId !== 'javascript' && langId !== 'typescript' && langId !== 'sql' && !(langId === 'python' && pyMode === 'wasm')) {
      result = await store.executeViaRedis(langId, effectiveCode, stdin, forceFresh, userSignal);
    }
    if (!result) {
      result = await runDirectCloud(langId, effectiveCode, stdin, pyMode, localModules, userSignal);
    }
    if (store && result && typeof result.exitCode === 'number' && !result.aborted && !hasCustomModules) {
      store.setExec(langId, effectiveCode, stdin, result);
    }
    return result;
  }

  function parseCompilerProblems(errStr, fileLabel) {
    const cleanedErr = cleanTerminalAnsi(errStr, fileLabel);
    const out = [];
    const lines = cleanedErr.split('\n');
    const cStyleRe = /(?:^|[\w./-]+):(\d+):(?:\d+:)?\s*(?:fatal\s+)?(error|warning|note):\s*(.+)$/i;
    const pyLineRe = /line\s+(\d+)/i;
    const jsLineRe = /Line\s+(\d+):\s*(.+)|(?:<anonymous>|\((\d+),(\d+)\)):\s*(.+)/i;
    const v8AnonRe = /(?:<anonymous(?:_script)?>|script\.js):(\d+)(?::(\d+))?/;
    const isOffsetLine = (raw) => /<anonymous(?:_script)?>:/.test(raw);

    for (let i = 0; i < lines.length; i++) {
      const l = lines[i].trim();
      if (!l) continue;
      let m = l.match(cStyleRe);
      if (m) {
        out.push({ file: fileLabel, line: Number(m[1]), severity: m[2].toLowerCase(), message: m[3].trim() });
        continue;
      }
      m = l.match(v8AnonRe);
      if (m) {
        const userLine = isOffsetLine(l) ? Math.max(1, Number(m[1]) - 2) : Math.max(1, Number(m[1]));
        const topMsg = lines.find((x) => /(?:Error|Exception):/.test(x)) || l;
        out.push({ file: fileLabel, line: userLine, severity: 'error', message: topMsg.trim() });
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
    const fullscreenBtn = document.getElementById('cmpFullscreenBtn');
    const fsBackBtn = document.getElementById('cmpFsBackBtn');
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
    const wsSwitchBtn = document.getElementById('cmpWsSwitchBtn');
    const wsNameLabel = document.getElementById('cmpWsNameLabel');
    const collapseAllBtn = document.getElementById('cmpCollapseAllBtn');
    const explorerRootHeader = document.getElementById('cmpExplorerRootHeader');
    const termQuickbarEl = document.getElementById('cmpTermQuickbar');
    const explorerPaneEl = document.getElementById('cmpExplorerPane');
    const inlineTargetLabel = document.getElementById('cmpInlineCreateTargetLabel');
    const outlineToggleBtn = document.getElementById('cmpOutlineToggleBtn');
    const outlineCountEl = document.getElementById('cmpOutlineCount');
    const outlineListEl = document.getElementById('cmpOutlineList');
    const splitBtn = document.getElementById('cmpSplitBtn');
    const editorsRowEl = document.getElementById('cmpEditorsRow');
    const splitPaneEl = document.getElementById('cmpSplitPane');
    const splitFileSelectEl = document.getElementById('cmpSplitFileSelect');
    const splitCodeEl = document.getElementById('cmpSplitCode');
    const splitCloseBtn = document.getElementById('cmpSplitCloseBtn');
    const statusWsBtn = document.getElementById('cmpStatusWsBtn');
    const statusCachePill = document.getElementById('cmpStatusCachePill');
    const ctxMenuEl = document.getElementById('cmpCtxMenu');
    const undoToastEl = document.getElementById('cmpUndoToast');
    const undoMsgEl = document.getElementById('cmpUndoMsg');
    const undoBtnEl = document.getElementById('cmpUndoBtn');
    const undoDismissEl = document.getElementById('cmpUndoDismissBtn');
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
    const previewPane = document.getElementById('cmpPreviewPane');
    const previewUrlEl = document.getElementById('cmpPreviewUrl');
    const autoPreviewBtn = document.getElementById('cmpAutoPreviewBtn');
    const previewReloadBtn = document.getElementById('cmpPreviewReloadBtn');
    const previewPopoutBtn = document.getElementById('cmpPreviewPopoutBtn');
    const previewConToggleBtn = document.getElementById('cmpPreviewConToggleBtn');
    const previewBody = document.getElementById('cmpPreviewBody');
    const previewConsoleEl = document.getElementById('cmpPreviewConsole');
    const previewConClearBtn = document.getElementById('cmpPreviewConClearBtn');
    let webFrame = document.getElementById('cmpWebFrame');
    const runBtn = document.getElementById('cmpRunBtn');
    const stopBtn = document.getElementById('cmpStopBtn');
    const clearCodeBtn = document.getElementById('cmpClearCodeBtn');
    const dlBtn = document.getElementById('cmpDownloadBtn');
    const copyOutBtn = document.getElementById('cmpCopyOutBtn');
    const clearOutBtn = document.getElementById('cmpClearOutBtn');
    const wideBtn = document.getElementById('cmpWideBtn');
    const wrapEl = document.getElementById('cmpWrap');
    const toastEl = document.getElementById('cmpToast');
    const backExpLink = document.getElementById('cmpBackExpLink');

    const store = ZCOER.cacheStore;
    const requestedWs = params.get('ws') ? String(params.get('ws')) : '';
    let activeWsId = requestedWs
      ? requestedWs.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 48) || 'default'
      : (store ? store.getActiveWorkspaceId() : 'default');
    if (store && requestedWs) store.setActiveWorkspaceId(activeWsId);

    const initialWs = store ? store.loadWorkspace(activeWsId) : null;
    let wsName = (initialWs && initialWs.name) || 'practical-workspace';
    let drafts = (initialWs && initialWs.drafts) || loadDrafts();
    const initialLangParam = String(params.get('lang') || '').toLowerCase();
    let activeLang = LANGUAGES.some((l) => l.id === initialLangParam)
      ? initialLangParam
      : ((initialWs && LANGUAGES.some((l) => l.id === initialWs.activeLang)) ? initialWs.activeLang : 'c');
    let activeVfsPath = initialLangParam ? null : ((initialWs && initialWs.activeVfsPath) || null);
    let pyMode = 'cloud';
    let lastOutputText = '';
    let isRunning = false;
    let activeRunAbort = null;
    let runTickTimer = null;
    let runStartedAt = 0;
    let currentTermView = 'terminal'; // 'terminal' | 'problems' | 'preview'
    let terminalVisible = true;
    let currentProblems = [];
    let openTabKeys = (initialWs && Array.isArray(initialWs.openTabKeys)) ? [...initialWs.openTabKeys] : [];
    let wordWrapOn = Boolean(initialWs && initialWs.settings && initialWs.settings.wordWrap);
    let tabIndentSize = (initialWs && initialWs.settings && initialWs.settings.tabSize === 4) ? 4 : 2;
    let activeSideView = 'explorer';
    let inlineCreateMode = 'file';
    let inlineCreateBaseDir = '~';
    let errorLineHandles = [];
    let focusedTreeKey = null;
    let renamingTree = null; // { kind: 'dir'|'file'|'builtin', vPath, langId }
    let splitActive = false;
    let splitTargetKey = '';
    let outlineExpanded = false;
    let autoPreviewOn = true;
    let autoPreviewTimer = null;
    let lastPreviewBundleHtml = '';
    let userEditedLocally = false;
    let undoTimer = null;
    let lastDeletedSnapshot = null;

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

    // Virtual Filesystem State (~ = /home/zcoer/<workspace>)
    const vfs = (initialWs && initialWs.vfs) ? initialWs.vfs : {
      dirs: { '~': true },
      files: {},
      bins: {},
      collapsed: {},
      hiddenBuiltins: {}
    };
    if (!vfs.dirs || typeof vfs.dirs !== 'object') vfs.dirs = { '~': true };
    vfs.dirs['~'] = true;
    if (!vfs.files || typeof vfs.files !== 'object') vfs.files = {};
    if (!vfs.bins || typeof vfs.bins !== 'object') vfs.bins = {};
    if (!vfs.collapsed || typeof vfs.collapsed !== 'object') vfs.collapsed = {};
    if (!vfs.hiddenBuiltins || typeof vfs.hiddenBuiltins !== 'object') vfs.hiddenBuiltins = {};

    const persistWorkspace = () => {
      if (store) {
        store.saveWorkspace(activeWsId, {
          name: wsName,
          activeLang,
          activeVfsPath,
          openTabKeys,
          drafts,
          vfs,
          settings: { tabSize: tabIndentSize, wordWrap: wordWrapOn }
        });
      } else {
        saveDrafts(drafts);
        try { global.localStorage.setItem(VFS_KEY, JSON.stringify(vfs)); } catch {}
      }
      if (wsNameLabel) wsNameLabel.textContent = wsName.toUpperCase();
      if (statusWsBtn) statusWsBtn.textContent = wsName;
    };
    const saveVfs = () => persistWorkspace();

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

    let outlineTimer = null;
    const parseDocumentSymbols = (langId, code) => {
      const syms = [];
      const lines = String(code || '').split('\n');
      for (let i = 0; i < lines.length; i++) {
        const raw = lines[i];
        const l = raw.trim();
        if (!l || l.startsWith('//') || l.startsWith('#!') || l.startsWith('/*') || l.startsWith('*')) continue;
        let m = null;
        if (langId === 'python') {
          m = l.match(/^(?:async\s+)?(def|class)\s+([A-Za-z_]\w*)/);
          if (m) syms.push({ kind: m[1] === 'class' ? 'CLS' : 'FN', name: m[2], line: i + 1 });
        } else if (langId === 'sql') {
          m = l.match(/^CREATE\s+(?:OR\s+REPLACE\s+)?(TABLE|VIEW|INDEX|TRIGGER|FUNCTION)\s+(?:IF\s+NOT\s+EXISTS\s+)?([A-Za-z_][\w"`.\[\]]*)/i);
          if (m) syms.push({ kind: m[1].toUpperCase().slice(0, 3), name: m[2], line: i + 1 });
        } else if (langId === 'web') {
          m = l.match(/<(?:h[1-3]|section|header|main|nav|form|script)\b[^>]*id=["']([^"']+)["']/i) || l.match(/function\s+([A-Za-z_$][\w$]*)\s*\(/);
          if (m) syms.push({ kind: 'DOM', name: m[1], line: i + 1 });
        } else if (langId === 'javascript' || langId === 'typescript') {
          m = l.match(/^(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)|^(?:export\s+)?class\s+([A-Za-z_$][\w$]*)|^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>|^(?:interface|type|enum)\s+([A-Za-z_$][\w$]*)/);
          const nm = m && (m[1] || m[2] || m[3] || m[4]);
          if (nm) syms.push({ kind: m[2] ? 'CLS' : (m[4] ? 'TYP' : 'FN'), name: nm, line: i + 1 });
        } else {
          m = l.match(/^(?:public|private|protected|static|\s)*(?:class|struct|interface|enum)\s+([A-Za-z_][\w$]*)/);
          if (m) { syms.push({ kind: 'CLS', name: m[1], line: i + 1 }); continue; }
          if (!/^(?:if|for|while|switch|catch|else|return)\b/.test(l)) {
            m = l.match(/^(?:[A-Za-z_:<>\[\]*&\s]+?)\s+([A-Za-z_~][\w$]*)\s*\([^;]*\)\s*(?:\{|const|$)/);
            if (m && m[1]) syms.push({ kind: 'FN', name: m[1], line: i + 1 });
          }
        }
      }
      return syms.slice(0, 60);
    };

    const renderOutlineNow = () => {
      if (!outlineListEl || !outlineCountEl) return;
      const syms = parseDocumentSymbols(activeLang, getEditorCode());
      outlineCountEl.textContent = String(syms.length);
      if (!outlineExpanded) return;
      outlineListEl.innerHTML = syms.length
        ? syms.map((s) => `
          <button type="button" class="cmp-outline-item" data-out-line="${s.line}">
            <span style="display:inline-flex; align-items:center; gap:6px; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
              <span class="cmp-ext-badge">${esc(s.kind)}</span>
              <span>${esc(s.name)}</span>
            </span>
            <span style="opacity:0.65;">:${s.line}</span>
          </button>
        `).join('')
        : '<div style="padding:6px 8px; font-size:11px; color:var(--vsc-muted);">No functions or symbols found.</div>';
      outlineListEl.querySelectorAll('[data-out-line]').forEach((b) => {
        b.addEventListener('click', () => jumpEditorToLine(Number(b.getAttribute('data-out-line'))));
      });
    };

    const scheduleOutlineRender = () => {
      clearTimeout(outlineTimer);
      outlineTimer = setTimeout(renderOutlineNow, 180);
    };

    const persistCurrentDraft = () => {
      const val = getEditorCode();
      codeEl.value = val;
      if (activeVfsPath) {
        vfs.files[activeVfsPath] = val;
      } else {
        drafts[activeLang] = { code: val, stdin: stdinEl.value };
      }
      persistWorkspace();
      scheduleOutlineRender();
    };

    const ensureOpenTab = (key) => {
      if (!openTabKeys.includes(key)) openTabKeys.push(key);
    };

    const listVisibleBuiltins = () => LANGUAGES.filter((l) => l.core !== false && !vfs.hiddenBuiltins[l.id]);

    const getFallbackTarget = () => {
      const vis = listVisibleBuiltins();
      if (vis.length) return { type: 'lang', langId: vis[0].id };
      const firstFile = Object.keys(vfs.files).sort()[0];
      if (firstFile) return { type: 'vfs', vPath: firstFile };
      return null;
    };

    const renderOpenTabs = () => {
      if (!openTabsEl) return;
      const activeKey = activeVfsPath ? `vfs:${activeVfsPath}` : (!vfs.hiddenBuiltins[activeLang] ? `lang:${activeLang}` : null);
      if (activeKey) ensureOpenTab(activeKey);
      openTabKeys = openTabKeys.filter((k) => {
        if (k.startsWith('lang:')) return !vfs.hiddenBuiltins[k.slice(5)];
        return Object.prototype.hasOwnProperty.call(vfs.files, k.slice(4));
      });
      const EXT_SHORT = { c: 'C', cpp: 'C++', clang: 'C', python: 'PY', python2: 'PY2', py314: 'PY', java: 'JV', javascript: 'JS', typescript: 'TS', sql: 'SQL', 'sqlite-joins': 'SQL', 'sqlite-trigger': 'SQL', web: 'WEB', 'json-tool': 'JSON', 'regex-tool': 'JS', 'base64-tool': 'JS', go: 'GO', rust: 'RS', php: 'PHP', ruby: 'RB', kotlin: 'KT', swift: 'SW', dart: 'DRT', bash: 'SH', csharp: 'C#', scala: 'SC', r: 'R' };
      openTabsEl.innerHTML = openTabKeys.map((k) => {
        const isAct = k === activeKey;
        let label = '', badge = 'TXT', hasCode = false;
        if (k.startsWith('lang:')) {
          const lid = k.slice(5);
          const meta = getLangMeta(lid);
          label = meta.file;
          badge = EXT_SHORT[lid] || (label.includes('.') ? label.split('.').pop().toUpperCase().slice(0, 4) : 'TXT');
          hasCode = isAct ? Boolean(getEditorCode().trim()) : Boolean(drafts[lid] && drafts[lid].code && drafts[lid].code.trim());
        } else {
          const vp = k.slice(4);
          label = vp.split('/').pop();
          const det = detectLangFromFilename(label);
          badge = EXT_SHORT[det] || (label.includes('.') ? label.split('.').pop().toUpperCase().slice(0, 4) : 'TXT');
          hasCode = Boolean((isAct ? getEditorCode() : (vfs.files[vp] || '')).trim());
        }
        return `<div class="cmp-file-tab ${isAct ? 'active' : ''}" data-tab-key="${esc(k)}" title="${esc(k.startsWith('vfs:') ? k.slice(6) : label)}"><span class="cmp-ext-badge">${esc(badge)}</span><span>${esc(label)}</span>${openTabKeys.length > 1 ? `<button type="button" class="cmp-tab-close" data-tab-close="${esc(k)}" title="Close tab" aria-label="Close ${esc(label)}">&times;</button>` : ''}</div>`;
      }).join('');
      const actTabNode = openTabsEl.querySelector('.cmp-file-tab.active');
      if (actTabNode && typeof actTabNode.scrollIntoView === 'function') {
        actTabNode.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }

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
            persistWorkspace();
          }
        });
      });
    };

    const ensureParentDirs = (vp) => {
      const parts = String(vp || '~').split('/');
      let cur = parts[0] || '~';
      vfs.dirs['~'] = true;
      for (let i = 1; i < parts.length - 1; i++) {
        cur += '/' + parts[i];
        vfs.dirs[cur] = true;
      }
    };

    const TREE_ICONS = {
      chev: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>',
      folder: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
      newFile: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>',
      newDir: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/></svg>',
      rename: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>',
      copy: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
      trash: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>'
    };

    const showUndoToast = (label, snapshot) => {
      lastDeletedSnapshot = snapshot;
      if (!undoToastEl || !undoMsgEl) return;
      undoMsgEl.textContent = `Deleted ${label}`;
      undoToastEl.style.display = 'flex';
      clearTimeout(undoTimer);
      undoTimer = setTimeout(() => { undoToastEl.style.display = 'none'; lastDeletedSnapshot = null; }, 6500);
    };

    const restoreLastDeleted = () => {
      if (!lastDeletedSnapshot) return;
      const snap = lastDeletedSnapshot;
      lastDeletedSnapshot = null;
      clearTimeout(undoTimer);
      if (undoToastEl) undoToastEl.style.display = 'none';
      Object.assign(vfs.dirs, snap.dirs || {});
      Object.assign(vfs.files, snap.files || {});
      Object.assign(vfs.bins, snap.bins || {});
      Object.entries(snap.hiddenBuiltins || {}).forEach(([k, v]) => { vfs.hiddenBuiltins[k] = v; });
      if (snap.drafts) Object.entries(snap.drafts).forEach(([k, v]) => { drafts[k] = v; });
      if (snap.openTabKeys) snap.openTabKeys.forEach((k) => ensureOpenTab(k));
      if (snap.activeVfsPath) activeVfsPath = snap.activeVfsPath;
      else if (snap.activeLang) { activeVfsPath = null; activeLang = snap.activeLang; }
      persistWorkspace();
      renderLangControls();
      loadActiveContent();
      renderExplorerTree();
      showToast(`Restored ${snap.label}`);
    };

    const deleteVfsDir = (dirPath) => {
      if (!dirPath || dirPath === '~' || !vfs.dirs[dirPath]) return;
      const prefix = dirPath + '/';
      const snapDirs = {}, snapFiles = {}, snapBins = {};
      Object.keys(vfs.dirs).forEach((d) => {
        if (d === dirPath || d.startsWith(prefix)) { snapDirs[d] = true; delete vfs.dirs[d]; delete vfs.collapsed[d]; }
      });
      Object.keys(vfs.files).forEach((f) => {
        if (f.startsWith(prefix)) { snapFiles[f] = vfs.files[f]; delete vfs.files[f]; }
      });
      Object.keys(vfs.bins).forEach((b) => {
        if (b.startsWith(prefix)) { snapBins[b] = vfs.bins[b]; delete vfs.bins[b]; }
      });
      const prevOpen = [...openTabKeys];
      const prevActiveVfs = activeVfsPath;
      openTabKeys = openTabKeys.filter((k) => !k.startsWith('vfs:') || (!k.slice(4).startsWith(prefix) && k.slice(4) !== dirPath));
      if (activeVfsPath && activeVfsPath.startsWith(prefix)) {
        const fb = getFallbackTarget();
        if (fb && fb.type === 'vfs') activeVfsPath = fb.vPath;
        else if (fb) { activeVfsPath = null; activeLang = fb.langId; }
        else activeVfsPath = null;
      }
      termSessions.forEach((s) => {
        if (s.cwd === dirPath || s.cwd.startsWith(prefix)) { s.cwd = '~'; updatePromptLabel(s); }
      });
      persistWorkspace();
      renderLangControls();
      loadActiveContent();
      renderExplorerTree();
      showUndoToast(dirPath.slice(2) + '/', { label: dirPath.slice(2) + '/', dirs: snapDirs, files: snapFiles, bins: snapBins, openTabKeys: prevOpen, activeVfsPath: prevActiveVfs });
    };

    const deleteVfsFile = (fp, builtinLangId = null) => {
      if (builtinLangId) {
        const meta = getLangMeta(builtinLangId);
        const snapDraft = drafts[builtinLangId] ? Object.assign({}, drafts[builtinLangId]) : null;
        const prevOpen = [...openTabKeys];
        const wasAct = !activeVfsPath && activeLang === builtinLangId;
        vfs.hiddenBuiltins[builtinLangId] = true;
        openTabKeys = openTabKeys.filter((k) => k !== `lang:${builtinLangId}`);
        if (wasAct) {
          const fb = getFallbackTarget();
          if (fb && fb.type === 'vfs') activeVfsPath = fb.vPath;
          else if (fb) { activeVfsPath = null; activeLang = fb.langId; }
        }
        persistWorkspace();
        renderLangControls();
        loadActiveContent();
        renderExplorerTree();
        showUndoToast(meta.file, { label: meta.file, hiddenBuiltins: { [builtinLangId]: false }, drafts: snapDraft ? { [builtinLangId]: snapDraft } : null, openTabKeys: prevOpen, activeLang: wasAct ? builtinLangId : null });
        return;
      }
      if (!Object.prototype.hasOwnProperty.call(vfs.files, fp)) return;
      const prevContent = vfs.files[fp];
      const prevOpen = [...openTabKeys];
      const wasAct = activeVfsPath === fp;
      delete vfs.files[fp];
      openTabKeys = openTabKeys.filter((k) => k !== `vfs:${fp}`);
      if (wasAct) {
        const fb = getFallbackTarget();
        if (fb && fb.type === 'vfs') activeVfsPath = fb.vPath;
        else if (fb) { activeVfsPath = null; activeLang = fb.langId; }
        else activeVfsPath = null;
      }
      persistWorkspace();
      renderLangControls();
      loadActiveContent();
      renderExplorerTree();
      showUndoToast(fp.slice(2), { label: fp.slice(2), files: { [fp]: prevContent }, openTabKeys: prevOpen, activeVfsPath: wasAct ? fp : null });
    };

    const renameVfsDir = (oldDir, rawTarget) => {
      if (!oldDir || oldDir === '~' || !vfs.dirs[oldDir]) return false;
      const cleanRaw = String(rawTarget || '').trim().replace(/\/+$/, '');
      if (!cleanRaw || cleanRaw === '.' || cleanRaw === '..' || cleanRaw === '~') return false;
      const parentDir = splitParentBase(oldDir).parent;
      const nextDir = cleanRaw.startsWith('~/')
        ? normalizeVfsPath(cleanRaw, '~')
        : (cleanRaw.includes('/') ? normalizeVfsPath(cleanRaw, '~') : normalizeVfsPath(cleanRaw, parentDir));
      if (!nextDir || nextDir === '~' || nextDir === oldDir) return false;
      if (nextDir.startsWith(oldDir + '/')) { showToast('Cannot move a folder into itself'); return false; }
      if (vfs.dirs[nextDir]) { showToast(`Folder ${nextDir.slice(2)} already exists`); return false; }

      ensureParentDirs(nextDir);
      const oldPrefix = oldDir + '/';
      const nextDirs = { ...vfs.dirs };
      Object.keys(vfs.dirs).forEach((d) => {
        if (d === oldDir || d.startsWith(oldPrefix)) {
          const moved = nextDir + d.slice(oldDir.length);
          delete nextDirs[d];
          nextDirs[moved] = true;
          if (vfs.collapsed[d]) { delete vfs.collapsed[d]; vfs.collapsed[moved] = true; }
        }
      });
      vfs.dirs = nextDirs;

      const nextFiles = {};
      Object.entries(vfs.files).forEach(([f, content]) => {
        if (f.startsWith(oldPrefix)) nextFiles[nextDir + f.slice(oldDir.length)] = content;
        else nextFiles[f] = content;
      });
      vfs.files = nextFiles;

      const nextBins = {};
      Object.entries(vfs.bins).forEach(([b, meta]) => {
        if (b.startsWith(oldPrefix)) nextBins[nextDir + b.slice(oldDir.length)] = meta;
        else nextBins[b] = meta;
      });
      vfs.bins = nextBins;

      openTabKeys = openTabKeys.map((k) => {
        if (!k.startsWith('vfs:')) return k;
        const p = k.slice(4);
        return p.startsWith(oldPrefix) ? `vfs:${nextDir}${p.slice(oldDir.length)}` : k;
      });
      if (activeVfsPath && activeVfsPath.startsWith(oldPrefix)) {
        activeVfsPath = nextDir + activeVfsPath.slice(oldDir.length);
      }
      termSessions.forEach((s) => {
        if (s.cwd === oldDir || s.cwd.startsWith(oldPrefix)) {
          s.cwd = nextDir + s.cwd.slice(oldDir.length);
          updatePromptLabel(s);
        }
      });
      persistWorkspace();
      loadActiveContent();
      renderExplorerTree();
      showToast(`Renamed folder to ${nextDir.slice(2)}/`);
      return true;
    };

    const renameVfsFile = (oldPath, rawTarget, builtinLangId = null) => {
      const cleanRaw = String(rawTarget || '').trim().replace(/^\/+|\/+$/g, '');
      if (!cleanRaw || cleanRaw === '.' || cleanRaw === '..') return false;
      const baseParent = builtinLangId ? '~' : splitParentBase(oldPath).parent;
      const newPath = cleanRaw.startsWith('~/')
        ? normalizeVfsPath(cleanRaw, '~')
        : (cleanRaw.includes('/') ? normalizeVfsPath(cleanRaw, '~') : normalizeVfsPath(cleanRaw, baseParent));
      if (!newPath || newPath === '~') return false;
      if (!builtinLangId && newPath === oldPath) return false;
      if (vfs.files[newPath] !== undefined) { showToast(`File ${newPath.slice(2)} already exists`); return false; }

      const existingBuiltinCollision = LANGUAGES.find((l) => !vfs.hiddenBuiltins[l.id] && `~/${l.file}` === newPath);
      if (existingBuiltinCollision) { showToast(`File ${existingBuiltinCollision.file} already exists`); return false; }

      ensureParentDirs(newPath);
      let content = '';
      let wasActive = false;
      if (builtinLangId) {
        wasActive = !activeVfsPath && activeLang === builtinLangId;
        content = wasActive ? getEditorCode() : ((drafts[builtinLangId] && drafts[builtinLangId].code) || '');
        vfs.hiddenBuiltins[builtinLangId] = true;
        const oldTabKey = `lang:${builtinLangId}`;
        const tIdx = openTabKeys.indexOf(oldTabKey);
        if (tIdx >= 0) openTabKeys[tIdx] = `vfs:${newPath}`;
      } else {
        wasActive = activeVfsPath === oldPath;
        content = wasActive ? getEditorCode() : (vfs.files[oldPath] || '');
        delete vfs.files[oldPath];
        const tIdx = openTabKeys.indexOf(`vfs:${oldPath}`);
        if (tIdx >= 0) openTabKeys[tIdx] = `vfs:${newPath}`;
      }

      vfs.files[newPath] = content;
      const det = detectLangFromFilename(newPath);
      if (wasActive || builtinLangId) {
        activeVfsPath = newPath;
        if (det && det !== activeLang) { activeLang = det; renderLangControls(); }
      }
      persistWorkspace();
      loadActiveContent();
      renderExplorerTree();
      showToast(`Renamed to ${newPath.slice(2)}`);
      return true;
    };

    const duplicateExplorerFile = (fp, builtinLangId = null) => {
      const srcPath = builtinLangId ? `~/${getLangMeta(builtinLangId).file}` : fp;
      const content = builtinLangId
        ? ((!activeVfsPath && activeLang === builtinLangId) ? getEditorCode() : ((drafts[builtinLangId] && drafts[builtinLangId].code) || ''))
        : ((activeVfsPath === fp) ? getEditorCode() : (vfs.files[fp] || ''));
      const { parent, name } = splitParentBase(srcPath);
      const dot = name.lastIndexOf('.');
      const stem = dot > 0 ? name.slice(0, dot) : name;
      const ext = dot > 0 ? name.slice(dot) : '';
      let n = 1;
      let candidate = `${parent}/${stem}_copy${ext}`;
      while (vfs.files[candidate] !== undefined) { n++; candidate = `${parent}/${stem}_copy${n}${ext}`; }
      vfs.files[candidate] = content;
      persistWorkspace();
      openFileInEditor(candidate);
      showToast(`Duplicated as ${candidate.slice(2)}`);
    };

    const startInlineRename = (target) => {
      renamingTree = target;
      renderExplorerTree();
    };

    const renderExplorerTree = () => {
      if (!explorerTreeEl) return;
      const EXT_BADGES = { c: 'C', cpp: 'C++', clang: 'C', python: 'PY', python2: 'PY2', py314: 'PY', java: 'JV', javascript: 'JS', typescript: 'TS', sql: 'SQL', web: 'WEB', 'json-tool': 'JSON', 'regex-tool': 'JS', 'base64-tool': 'JS', go: 'GO', rust: 'RS', php: 'PHP', ruby: 'RB', kotlin: 'KT', swift: 'SW', dart: 'DRT', bash: 'SH', csharp: 'C#' };
      const allBuiltins = listVisibleBuiltins();
      const rows = [];

      const renderDirChildren = (dirPath, depth) => {
        const subDirs = Object.keys(vfs.dirs).filter((d) => d !== '~' && d !== dirPath && splitParentBase(d).parent === dirPath).sort();
        subDirs.forEach((dp) => {
          const dName = splitParentBase(dp).name;
          const expanded = !vfs.collapsed[dp];
          const isRenaming = renamingTree && renamingTree.kind === 'dir' && renamingTree.vPath === dp;
          const isFocused = focusedTreeKey === `dir:${dp}`;
          const pad = 8 + depth * 13;
          rows.push(`
            <div class="cmp-tree-item cmp-tree-dir ${expanded ? 'is-expanded' : ''} ${isFocused ? 'is-focused' : ''}"
                 style="padding-left:${pad}px;" draggable="true" data-drag-kind="dir" data-drag-path="${esc(dp)}"
                 data-tree-dir="${esc(dp)}">
              ${isRenaming
                ? `<input type="text" class="cmp-tree-rename-input" data-rename-input="1" value="${esc(dName)}" aria-label="Rename folder ${esc(dName)}" />`
                : `<span class="cmp-tree-label"><span class="cmp-tree-chev">${TREE_ICONS.chev}</span>${TREE_ICONS.folder}<span>${esc(dName)}</span></span>
                   <span class="cmp-tree-actions">
                     <button type="button" class="cmp-tree-action-btn" data-dir-addfile="${esc(dp)}" title="New File Inside">${TREE_ICONS.newFile}</button>
                     <button type="button" class="cmp-tree-action-btn" data-dir-adddir="${esc(dp)}" title="New Subfolder">${TREE_ICONS.newDir}</button>
                     <button type="button" class="cmp-tree-action-btn" data-rename-dir="${esc(dp)}" title="Rename Folder (F2)">${TREE_ICONS.rename}</button>
                     <button type="button" class="cmp-tree-del" data-del-dir="${esc(dp)}" title="Delete Folder">${TREE_ICONS.trash}</button>
                   </span>`}
            </div>
          `);
          if (expanded) renderDirChildren(dp, depth + 1);
        });

        const fileNodes = [];
        if (dirPath === '~') {
          allBuiltins.forEach((l) => {
            fileNodes.push({ kind: 'builtin', langId: l.id, vPath: `~/${l.file}`, name: l.file, badge: EXT_BADGES[l.id] || 'TXT', active: !activeVfsPath && l.id === activeLang });
          });
        }
        Object.keys(vfs.files).sort().forEach((fp) => {
          if (splitParentBase(fp).parent !== dirPath) return;
          const nm = splitParentBase(fp).name;
          const det = detectLangFromFilename(nm);
          const badge = EXT_BADGES[det] || (nm.includes('.') ? nm.split('.').pop().toUpperCase().slice(0, 3) : 'TXT');
          fileNodes.push({ kind: 'file', langId: null, vPath: fp, name: nm, badge, active: activeVfsPath === fp });
        });

        fileNodes.forEach((fn) => {
          const isRenaming = renamingTree && ((fn.kind === 'builtin' && renamingTree.kind === 'builtin' && renamingTree.langId === fn.langId) || (fn.kind === 'file' && renamingTree.kind === 'file' && renamingTree.vPath === fn.vPath));
          const focusId = fn.kind === 'builtin' ? `lang:${fn.langId}` : `file:${fn.vPath}`;
          const isFocused = focusedTreeKey === focusId;
          const pad = 10 + depth * 13;
          const attrs = fn.kind === 'builtin'
            ? `data-tree-lang="${esc(fn.langId)}" data-builtin-path="${esc(fn.vPath)}"`
            : `data-tree-file="${esc(fn.vPath)}"`;
          rows.push(`
            <div class="cmp-tree-item ${fn.active ? 'active' : ''} ${isFocused ? 'is-focused' : ''}"
                 style="padding-left:${pad}px;" draggable="true" data-drag-kind="${fn.kind}" data-drag-path="${esc(fn.vPath)}" data-drag-lang="${esc(fn.langId || '')}"
                 ${attrs}>
              ${isRenaming
                ? `<input type="text" class="cmp-tree-rename-input" data-rename-input="1" value="${esc(fn.name)}" aria-label="Rename ${esc(fn.name)}" />`
                : `<span class="cmp-tree-label"><span class="cmp-ext-badge">${esc(fn.badge)}</span><span>${esc(fn.name)}</span></span>
                   <span class="cmp-tree-actions">
                     <button type="button" class="cmp-tree-action-btn" data-rename-file="${esc(fn.vPath)}" data-rename-lang="${esc(fn.langId || '')}" title="Rename (F2)">${TREE_ICONS.rename}</button>
                     <button type="button" class="cmp-tree-action-btn" data-dup-file="${esc(fn.vPath)}" data-dup-lang="${esc(fn.langId || '')}" title="Duplicate">${TREE_ICONS.copy}</button>
                     <button type="button" class="cmp-tree-del" data-del-file="${esc(fn.vPath)}" data-del-lang="${esc(fn.langId || '')}" title="Delete">${TREE_ICONS.trash}</button>
                   </span>`}
            </div>
          `);
        });

        Object.keys(vfs.bins).sort().forEach((bp) => {
          if (splitParentBase(bp).parent !== dirPath) return;
          const nm = splitParentBase(bp).name;
          rows.push(`
            <button type="button" class="cmp-tree-item cmp-tree-bin" style="padding-left:${10 + depth * 13}px;" data-tree-bin="${esc(bp)}" title="Click to execute ./${esc(bp.slice(2))} in terminal">
              <span class="cmp-tree-label">${ZCOER.icon('play', 12)} ${esc(nm)}*</span>
            </button>
          `);
        });
      };

      renderDirChildren('~', 0);
      if (!rows.length) {
        rows.push(`
          <div style="padding:14px 10px; text-align:center; font-size:12px; color:var(--vsc-muted);">
            <div>No files in workspace. Click New File above to create one.</div>
          </div>
        `);
      }
      explorerTreeEl.innerHTML = rows.join('');

      // Inline rename commitment
      const renameInput = explorerTreeEl.querySelector('[data-rename-input]');
      if (renameInput && renamingTree) {
        const snap = { ...renamingTree };
        renameInput.focus();
        const dotIdx = snap.kind !== 'dir' ? renameInput.value.lastIndexOf('.') : -1;
        renameInput.setSelectionRange(0, dotIdx > 0 ? dotIdx : renameInput.value.length);
        let handled = false;
        const commit = () => {
          if (handled) return;
          handled = true;
          const nextName = renameInput.value;
          renamingTree = null;
          if (snap.kind === 'dir') { if (!renameVfsDir(snap.vPath, nextName)) renderExplorerTree(); }
          else { if (!renameVfsFile(snap.vPath, nextName, snap.langId)) renderExplorerTree(); }
        };
        renameInput.addEventListener('keydown', (e) => {
          e.stopPropagation();
          if (e.key === 'Enter') { e.preventDefault(); commit(); }
          else if (e.key === 'Escape') { e.preventDefault(); handled = true; renamingTree = null; renderExplorerTree(); }
        });
        renameInput.addEventListener('blur', commit);
        return;
      }

      explorerTreeEl.querySelectorAll('[data-tree-dir]').forEach((el) => {
        const dp = el.getAttribute('data-tree-dir');
        el.addEventListener('click', (e) => {
          if (e.target.closest('button')) return;
          focusedTreeKey = `dir:${dp}`;
          vfs.collapsed[dp] = !vfs.collapsed[dp];
          persistWorkspace();
          renderExplorerTree();
        });
        el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('is-drag-over'); });
        el.addEventListener('dragleave', () => el.classList.remove('is-drag-over'));
        el.addEventListener('drop', (e) => {
          e.preventDefault(); e.stopPropagation();
          el.classList.remove('is-drag-over');
          const dKind = e.dataTransfer?.getData('text/zcoer-kind');
          const dPath = e.dataTransfer?.getData('text/zcoer-path');
          const dLang = e.dataTransfer?.getData('text/zcoer-lang') || null;
          if (dKind === 'dir' && dPath && dPath !== dp) {
            renameVfsDir(dPath, `${dp}/${splitParentBase(dPath).name}`);
          } else if ((dKind === 'file' || dKind === 'builtin') && dPath) {
            renameVfsFile(dPath, `${dp}/${splitParentBase(dPath).name}`, dLang);
          }
        });
      });

      explorerTreeEl.querySelectorAll('[data-dir-addfile]').forEach((b) => {
        b.addEventListener('click', (e) => { e.stopPropagation(); const d = b.getAttribute('data-dir-addfile'); vfs.collapsed[d] = false; openInlineCreate('file', d); });
      });
      explorerTreeEl.querySelectorAll('[data-dir-adddir]').forEach((b) => {
        b.addEventListener('click', (e) => { e.stopPropagation(); const d = b.getAttribute('data-dir-adddir'); vfs.collapsed[d] = false; openInlineCreate('dir', d); });
      });
      explorerTreeEl.querySelectorAll('[data-rename-dir]').forEach((b) => {
        b.addEventListener('click', (e) => { e.stopPropagation(); startInlineRename({ kind: 'dir', vPath: b.getAttribute('data-rename-dir') }); });
      });
      explorerTreeEl.querySelectorAll('[data-del-dir]').forEach((b) => {
        b.addEventListener('click', (e) => { e.stopPropagation(); deleteVfsDir(b.getAttribute('data-del-dir')); });
      });

      explorerTreeEl.querySelectorAll('[data-tree-lang]').forEach((el) => {
        el.addEventListener('click', (e) => {
          if (e.target.closest('button')) return;
          const lid = el.getAttribute('data-tree-lang');
          focusedTreeKey = `lang:${lid}`;
          activeVfsPath = null;
          if (lid === activeLang) { loadActiveContent(); renderExplorerTree(); }
          else selectLanguage(lid);
        });
      });
      explorerTreeEl.querySelectorAll('[data-tree-file]').forEach((el) => {
        el.addEventListener('click', (e) => {
          if (e.target.closest('button')) return;
          const fp = el.getAttribute('data-tree-file');
          focusedTreeKey = `file:${fp}`;
          openFileInEditor(fp);
        });
      });
      explorerTreeEl.querySelectorAll('[data-rename-file]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const lid = b.getAttribute('data-rename-lang') || null;
          startInlineRename({ kind: lid ? 'builtin' : 'file', vPath: b.getAttribute('data-rename-file'), langId: lid });
        });
      });
      explorerTreeEl.querySelectorAll('[data-dup-file]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          duplicateExplorerFile(b.getAttribute('data-dup-file'), b.getAttribute('data-dup-lang') || null);
        });
      });
      explorerTreeEl.querySelectorAll('[data-del-file]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          deleteVfsFile(b.getAttribute('data-del-file'), b.getAttribute('data-del-lang') || null);
        });
      });

      explorerTreeEl.querySelectorAll('[draggable="true"]').forEach((el) => {
        el.addEventListener('dragstart', (e) => {
          e.dataTransfer.setData('text/zcoer-kind', el.getAttribute('data-drag-kind') || '');
          e.dataTransfer.setData('text/zcoer-path', el.getAttribute('data-drag-path') || '');
          e.dataTransfer.setData('text/zcoer-lang', el.getAttribute('data-drag-lang') || '');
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
      if (!activeVfsPath && vfs.hiddenBuiltins[activeLang]) {
        const fb = getFallbackTarget();
        if (fb && fb.type === 'vfs') activeVfsPath = fb.vPath;
        else if (fb) activeLang = fb.langId;
      }
      const meta = getLangMeta(activeLang);
      let nextVal = '';
      if (activeVfsPath) {
        nextVal = typeof vfs.files[activeVfsPath] === 'string' ? vfs.files[activeVfsPath] : '';
      } else if (!vfs.hiddenBuiltins[activeLang]) {
        const saved = drafts[activeLang];
        nextVal = (saved && typeof saved.code === 'string') ? saved.code : '';
        stdinEl.value = (saved && typeof saved.stdin === 'string') ? saved.stdin : '';
      }
      codeEl.placeholder = meta.placeholder || 'Write your code here...';
      if (cm) {
        cm.setOption('mode', resolveCmMode(activeVfsPath, activeLang, CM_MODES));
      }
      setEditorCode(nextVal);
      renderOpenTabs();
      renderOutlineNow();
      if (wsNameLabel) wsNameLabel.textContent = wsName.toUpperCase();
      if (statusWsBtn) statusWsBtn.textContent = wsName;

      const badgeLabel = activeLang === 'python'
        ? (pyMode === 'wasm' ? 'Pyodide WASM · Offline' : 'Py 3 · Fast Cloud')
        : (meta.offline ? 'Offline Ready' : meta.runtimeLabel);
      runtimeBadge.textContent = badgeLabel;
      runtimeBadge.className = (meta.offline && (activeLang !== 'python' || pyMode === 'wasm')) ? 'badge badge-success' : 'badge badge-primary';
      const hasNoFiles = !activeVfsPath && Boolean(vfs.hiddenBuiltins[activeLang]) && !getFallbackTarget();
      const dispFile = hasNoFiles ? 'No file open' : getActiveFileName();
      if (breadcrumbFileEl) breadcrumbFileEl.textContent = `${wsName} — ${dispFile}`;
      if (editorCrumbEl) editorCrumbEl.textContent = `${wsName} \u203A ${dispFile}`;
      if (statusLangPillEl) statusLangPillEl.textContent = meta.label;
      pyRuntimeBtn.style.display = activeLang === 'python' ? 'inline-flex' : 'none';
      pyRuntimeBtn.textContent = pyMode === 'wasm' ? 'Py: WASM (0ms)' : 'Py: Fast Cloud';
      pyRuntimeBtn.classList.toggle('is-on', pyMode === 'wasm');
      if (activeLang === 'sql') { ensureSqlWasm().catch(() => {}); }
      if (activeLang === 'typescript') { preloadTsCompiler(); }
      if (tabStdin) tabStdin.style.display = (activeLang === 'web' || activeLang === 'sql' || meta.previewMode || meta.sqlMode || meta.toolMode === 'json') ? 'none' : 'inline-block';
      if (tabPreview) tabPreview.style.display = (activeLang === 'web' || meta.previewMode) ? 'inline-block' : 'none';
      if (activeLang !== 'web' && !meta.previewMode && currentTermView === 'preview') setTermView('terminal');
      telEngine.textContent = meta.runtimeLabel;
      syncGutter();
    };

    function openFileInEditor(vPath, shouldFocus = true) {
      const norm = vPath.startsWith('~/') ? vPath : `~/${vPath.replace(/^\/+/, '')}`;
      const fname = norm.split('/').pop();
      const builtin = LANGUAGES.find((l) => !vfs.hiddenBuiltins[l.id] && l.file.toLowerCase() === fname.toLowerCase() && norm === `~/${l.file}`);
      if (builtin && !Object.prototype.hasOwnProperty.call(vfs.files, norm)) {
        activeVfsPath = null;
        if (builtin.id !== activeLang) selectLanguage(builtin.id);
        else loadActiveContent();
      } else {
        persistCurrentDraft();
        ensureParentDirs(norm);
        if (vfs.files[norm] === undefined) { vfs.files[norm] = ''; persistWorkspace(); }
        activeVfsPath = norm;
        const det = detectLangFromFilename(fname);
        if (det && det !== activeLang) {
          activeLang = det;
          renderLangControls();
        }
        loadActiveContent();
      }
      renderExplorerTree();
      if (shouldFocus) focusEditor();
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
      if (previewPane) previewPane.style.display = viewName === 'preview' ? 'flex' : 'none';
      if (termQuickbarEl) termQuickbarEl.style.display = (viewName === 'terminal' && !getActiveSession()?.stdinPending) ? 'flex' : 'none';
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
        if (termInputEl) termInputEl.placeholder = 'Enter file content line (EOF to save)...';
        if (termQuickbarEl) termQuickbarEl.style.display = 'none';
      } else if (sess.stdinPending) {
        termPromptEl.classList.add('is-stdin');
        const pLabel = sess.stdinPending.currentPrompt !== undefined ? sess.stdinPending.currentPrompt : '';
        termPromptEl.textContent = (pLabel && pLabel !== 'stdin>' && pLabel !== 'Input:') ? pLabel : '';
        if (termInputEl) termInputEl.placeholder = sess.stdinPending.hasLoop ? 'Type input line & press Enter (blank Enter when done)...' : 'Type input & press Enter...';
        if (termQuickbarEl) termQuickbarEl.style.display = 'none';
      } else if (sess.replMode === 'python') {
        termPromptEl.classList.add('is-repl');
        termPromptEl.textContent = (sess.pyPendingBlock && sess.pyPendingBlock.length) ? '...' : '>>>';
        if (termInputEl) termInputEl.placeholder = 'Python expression or statement (exit() to leave)...';
        if (termQuickbarEl) termQuickbarEl.style.display = currentTermView === 'terminal' ? 'flex' : 'none';
      } else if (sess.replMode === 'node') {
        termPromptEl.classList.add('is-repl');
        termPromptEl.textContent = '>';
        if (termInputEl) termInputEl.placeholder = 'JavaScript expression (exit or .exit to leave)...';
        if (termQuickbarEl) termQuickbarEl.style.display = currentTermView === 'terminal' ? 'flex' : 'none';
      } else {
        termPromptEl.textContent = `student@zcoer-lab:${sess.cwd}$`;
        if (termInputEl) termInputEl.placeholder = 'help, run, gcc, python, node, calc 2+2, exit...';
        if (termQuickbarEl) termQuickbarEl.style.display = currentTermView === 'terminal' ? 'flex' : 'none';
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

    function formatTerminalDiagHtml(raw) {
      const lines = String(raw || '').split('\n');
      return lines.map((line) => {
        const escaped = esc(line);
        if (/^\s*\d*\s*\|/.test(line)) {
          if (/\^[~^]*/.test(line)) {
            return escaped.replace(/(\^[~^]*)/g, '<span class="cmp-t-caret">$1</span>');
          }
          return escaped.replace(/^(\s*\d+\s*\|)/, '<span class="cmp-t-lineno">$1</span>');
        }
        return escaped
          .replace(/^([^:\s]+):(\d+)(?::(\d+))?:/, (_m, f, ln, col) =>
            `<button type="button" class="cmp-t-loc" data-jump-line="${ln}" title="Click to jump to line ${ln}">${f}:${ln}${col ? ':' + col : ''}:</button>`)
          .replace(/\b(fatal error|error):/gi, '<span class="cmp-t-err">$1:</span>')
          .replace(/\b(warning|note):/gi, '<span class="cmp-t-warn">$1:</span>');
      }).join('\n');
    }

    function appendToSession(sess, text, cls = '') {
      if (!sess || !sess.logEl) return;
      const clean = cleanTerminalAnsi(text, getActiveFileName().split('/').pop());
      const d = document.createElement('div');
      if (cls) d.className = cls;
      if (cls === 'cmp-terminal-err') {
        d.innerHTML = formatTerminalDiagHtml(clean);
        d.querySelectorAll('[data-jump-line]').forEach((btn) => {
          btn.addEventListener('click', () => jumpEditorToLine(Number(btn.getAttribute('data-jump-line') || 1)));
        });
      } else {
        d.textContent = clean;
      }
      sess.logEl.appendChild(d);
      if (termViewport) termViewport.scrollTop = termViewport.scrollHeight;
      if (sess.id === activeSessId) lastOutputText = getSessionText(sess);
    }

    function appendEmptyEditorAction(sess) {
      if (!sess || !sess.logEl) return;
      const meta = getLangMeta(activeLang);
      const wrap = document.createElement('div');
      wrap.className = 'cmp-term-inline-actions';
      wrap.innerHTML = `<button type="button" class="cmp-term-inline-btn" data-term-act="load-starter">+ Load ${esc(meta.label)} Starter Sample</button><button type="button" class="cmp-term-inline-btn" data-term-act="open-snippets">Browse Snippets &amp; Commands (Ctrl+Shift+P)</button>`;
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
      if (welcomeMsg) appendToSession(sess, welcomeMsg, 'cmp-term-sys');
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

    const collectJsModules = () => {
      const mods = {};
      if (!vfs.hiddenBuiltins.javascript && drafts.javascript && drafts.javascript.code) {
        mods['~/main.js'] = drafts.javascript.code;
      }
      Object.entries(vfs.files).forEach(([vp, txt]) => {
        if (/\.(?:js|mjs|json)$/i.test(vp)) {
          mods[vp] = vp.toLowerCase().endsWith('.json') ? `module.exports = ${txt || 'null'};` : (txt || '');
        }
      });
      return mods;
    };

    const resolveLocalIncludes = (langId, code, baseDir = '~') => {
      if (langId !== 'c' && langId !== 'cpp') return code;
      const seen = new Set();
      const expand = (src, dir) => String(src || '').replace(/^\s*#\s*include\s+"([^"]+)"/gm, (full, rel) => {
        const vp = normalizeVfsPath(rel, dir);
        if (seen.has(vp)) return `/* already included: ${rel} */`;
        const rf = readVfsFile(vp, dir);
        if (!rf.exists) return full;
        seen.add(vp);
        return `/* --- ${vp.slice(2)} --- */\n${expand(rf.content, splitParentBase(vp).parent)}\n/* --- end ${vp.slice(2)} --- */`;
      });
      return expand(code, baseDir);
    };

    const getExecContext = (langId, code, baseDir = '~') => ({
      localModules: (langId === 'javascript' || langId === 'typescript') ? collectJsModules() : {},
      resolvedCode: (langId === 'c' || langId === 'cpp') ? resolveLocalIncludes(langId, code, baseDir) : code
    });

    const bundleHtmlProject = (rawHtml, baseDir = '~') => {
      let html = String(rawHtml || '');
      const lookupAsset = (href) => {
        if (!href || /^(?:https?:|data:|blob:|\/\/)/i.test(href.trim())) return null;
        const cleanHref = href.split('?')[0].split('#')[0].trim();
        const rf = readVfsFile(cleanHref, baseDir);
        return rf.exists ? rf.content : null;
      };
      html = html.replace(/<link\b[^>]*rel=["']?stylesheet["']?[^>]*href=["']([^"']+)["'][^>]*>/gi, (m, href) => {
        const css = lookupAsset(href);
        return css !== null ? `<style>/* ${href} */\n${css}\n</style>` : m;
      });
      html = html.replace(/<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']?stylesheet["']?[^>]*>/gi, (m, href) => {
        const css = lookupAsset(href);
        return css !== null ? `<style>/* ${href} */\n${css}\n</style>` : m;
      });
      html = html.replace(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>\s*<\/script>/gi, (m, srcPath) => {
        const js = lookupAsset(srcPath);
        return js !== null ? `<script>/* ${srcPath} */\n${js.replace(/<\/script>/gi, '<\\/script>')}\n<\/script>` : m;
      });
      // Rewrite root-relative local asset URLs (/assets/...) to absolute origin so sandboxed srcdoc iframes resolve them cleanly
      if (global.location && global.location.origin && global.location.origin !== 'null') {
        html = html.replace(/\b(src|href)=["'](\/assets\/[^"']+)["']/gi, (_, attr, p) => `${attr}="${global.location.origin}${p}"`);
      }
      return html;
    };

    const appendPreviewConsoleLine = (text, lvl = 'log') => {
      if (!previewConsoleEl) return;
      const line = document.createElement('div');
      line.className = `cmp-preview-con-line ${lvl === 'error' ? 'is-error' : (lvl === 'warn' ? 'is-warn' : '')}`;
      line.textContent = text;
      previewConsoleEl.appendChild(line);
      previewConsoleEl.scrollTop = previewConsoleEl.scrollHeight;
    };

    const injectPreviewBridge = (html, bridge) => {
      const s = String(html || '');
      if (/<head\b[^>]*>/i.test(s)) return s.replace(/<head\b[^>]*>/i, (m) => `${m}\n${bridge}`);
      if (/<!DOCTYPE\b[^>]*>/i.test(s)) return s.replace(/<!DOCTYPE\b[^>]*>/i, (m) => `${m}\n${bridge}`);
      return `${bridge}\n${s}`;
    };

    const runWebPreview = (explicitPath = null) => {
      clearTimeout(autoPreviewTimer);
      persistCurrentDraft();
      let targetPath = explicitPath || (activeVfsPath || `~/${getLangMeta(activeLang).file}`);
      let baseDir = splitParentBase(targetPath).parent;
      let htmlSrc = getEditorCode();
      if (explicitPath && explicitPath !== (activeVfsPath || `~/${getLangMeta(activeLang).file}`)) {
        const expFile = readVfsFile(explicitPath, '~');
        if (expFile.exists) htmlSrc = expFile.content;
      }
      let labelName = targetPath.slice(2);

      if (/\.css$/i.test(targetPath)) {
        const indexFile = readVfsFile('~/index.html', '~');
        if (indexFile.exists && indexFile.content.trim()) {
          htmlSrc = indexFile.content;
          targetPath = '~/index.html';
          baseDir = '~';
          labelName = 'index.html (live CSS)';
        } else {
          htmlSrc = `<!DOCTYPE html><html><head><style>${getEditorCode()}</style></head><body><div class="box card container"><h2>CSS Live Style Preview</h2><p>Create <code>index.html</code> linking <code>${esc(targetPath.slice(2))}</code> to preview your full page.</p><button>Sample Button</button></div></body></html>`;
        }
      }

      if (!htmlSrc.trim()) {
        if (webFrame) webFrame.srcdoc = '';
        lastPreviewBundleHtml = '';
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
              try {
                const txt = Array.from(args).map((a) => {
                  if (a === undefined) return 'undefined';
                  if (a === null) return 'null';
                  if (typeof a === 'object') { try { return JSON.stringify(a); } catch(e) { return String(a); } }
                  return String(a);
                }).join(' ');
                parent.postMessage({ source: 'zcoer-web-cmp', lvl, text: txt }, '*');
              } catch(e) {}
            };
            const origLog = console.log, origWarn = console.warn, origErr = console.error, origInfo = console.info;
            console.log = function(){ send('log', arguments); origLog.apply(console, arguments); };
            console.info = function(){ send('log', arguments); origInfo.apply(console, arguments); };
            console.warn = function(){ send('warn', arguments); origWarn.apply(console, arguments); };
            console.error = function(){ send('error', arguments); origErr.apply(console, arguments); };
            window.alert = function(m){ send('log', ['[alert]', m]); };
            window.onerror = function(msg, _s, ln){ send('error', ['Line ' + ln + ': ' + msg]); };
            window.addEventListener('unhandledrejection', function(ev){ send('error', ['Unhandled Promise:', ev.reason && ev.reason.message ? ev.reason.message : ev.reason]); });
          })();
        <\/script>
      `;
      const bundled = bundleHtmlProject(htmlSrc, baseDir);
      lastPreviewBundleHtml = bundled;
      if (previewConsoleEl) previewConsoleEl.innerHTML = '';
      if (previewUrlEl) previewUrlEl.textContent = `preview://${labelName}`;
      updateProblems([]);
      setTermView('preview');
      if (webFrame) {
        const freshFrame = webFrame.cloneNode(false);
        freshFrame.srcdoc = injectPreviewBridge(bundled, bridge);
        webFrame.replaceWith(freshFrame);
        webFrame = freshFrame;
      }
      telEngine.textContent = 'Live HTML / CSS / JS Preview';
      telStatus.textContent = 'Rendered Live';
      telStatus.className = 'is-ok';
      telTime.textContent = `${Math.max(1, Math.round(performance.now() - t0))} ms`;
      telExit.textContent = '0';
      appendTerm(`[Live Preview rendered preview://${labelName}]`, 'cmp-term-ok');
    };

    autoPreviewBtn?.addEventListener('click', () => {
      autoPreviewOn = !autoPreviewOn;
      autoPreviewBtn.textContent = autoPreviewOn ? 'Auto: On' : 'Auto: Off';
      autoPreviewBtn.classList.toggle('is-on', autoPreviewOn);
    });
    previewReloadBtn?.addEventListener('click', () => runWebPreview());
    previewConClearBtn?.addEventListener('click', () => { if (previewConsoleEl) previewConsoleEl.innerHTML = ''; });
    previewConToggleBtn?.addEventListener('click', () => {
      const hidden = previewBody?.classList.toggle('no-console');
      previewConToggleBtn.classList.toggle('is-on', !hidden);
    });
    previewPopoutBtn?.addEventListener('click', () => {
      if (!lastPreviewBundleHtml) runWebPreview();
      if (!lastPreviewBundleHtml) return;
      const blob = new Blob([lastPreviewBundleHtml], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      global.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 15000);
    });

    const selectLanguage = (nextLang) => {
      if (!LANGUAGES.some((l) => l.id === nextLang) || nextLang === activeLang) return;
      persistCurrentDraft();
      const s = getActiveSession();
      if (s && s.stdinPending) { s.stdinPending = null; updatePromptLabel(s); }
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
      const cacheTag = res.cached ? ` · Cached (${res.cacheSource || 'Instant'})` : '';
      telEngine.textContent = (res.engine || '-') + cacheTag;
      const aborted = Boolean(res.aborted);
      const ok = !aborted && Number(res.exitCode) === 0;
      telStatus.textContent = aborted ? 'Stopped' : (ok ? (res.cached ? 'Completed (Cached)' : 'Completed') : 'Error / Non-Zero');
      telStatus.className = aborted ? '' : (ok ? 'is-ok' : 'is-err');
      telTime.textContent = typeof res.elapsedMs === 'number' ? `${res.elapsedMs} ms` : '-';
      telExit.textContent = String(res.exitCode ?? '-');
      if (statusCachePill && store) {
        const cnt = store.getExecCount();
        statusCachePill.textContent = res.cached ? `Cache: HIT (${cnt})` : `Cache: ${cnt} saved`;
      }

      const outStr = res.stdout || '';
      const errStr = res.stderr || '';
      if (errStr && !aborted) updateProblems(parseCompilerProblems(errStr, getActiveFileName()));
      else if (ok) updateProblems([]);

      const targetSess = sess || ensureTerminalVisible();
      if (outStr) appendToSession(targetSess, outStr);
      if (errStr) appendToSession(targetSess, errStr, 'cmp-terminal-err');
    };

    const beginRunState = (label = 'Running...') => {
      isRunning = true;
      activeRunAbort = new AbortController();
      runStartedAt = performance.now();
      if (runBtn) { runBtn.disabled = true; runBtn.textContent = label; }
      if (stopBtn) stopBtn.style.display = 'inline-flex';
      telStatus.textContent = 'Running...';
      telStatus.className = '';
      telTime.textContent = '0 ms';
      telExit.textContent = '-';
      clearInterval(runTickTimer);
      runTickTimer = setInterval(() => {
        if (!isRunning) { clearInterval(runTickTimer); return; }
        const sec = ((performance.now() - runStartedAt) / 1000).toFixed(1);
        telTime.textContent = `${sec} s`;
        if (runBtn && !runBtn.textContent.includes('Pyodide')) runBtn.textContent = `Running ${sec}s...`;
      }, 150);
      return activeRunAbort.signal;
    };

    const endRunState = () => {
      isRunning = false;
      activeRunAbort = null;
      clearInterval(runTickTimer);
      runTickTimer = null;
      if (stopBtn) stopBtn.style.display = 'none';
      if (runBtn) {
        runBtn.disabled = false;
        runBtn.innerHTML = `${ZCOER.icon('play', 13)} Run Code`;
      }
    };

    const stopActiveExecution = () => {
      if (activeRunAbort) {
        try { activeRunAbort.abort(makeAbortError()); } catch {}
        showToast('Stopped running program');
      }
      const s = getActiveSession();
      if (s && s.stdinPending) {
        s.stdinPending = null;
        updatePromptLabel(s);
        appendToSession(s, '^C (input cancelled)', 'cmp-term-sys');
      }
    };
    stopBtn?.addEventListener('click', stopActiveExecution);

    global.addEventListener('message', (ev) => {
      const mMeta = getLangMeta(activeLang);
      if (!ev.data || ev.data.source !== 'zcoer-web-cmp' || (activeLang !== 'web' && !mMeta.previewMode)) return;
      appendPreviewConsoleLine(ev.data.text, ev.data.lvl || 'log');
      appendTerm(`[preview] ${ev.data.text}`, ev.data.lvl === 'error' ? 'cmp-terminal-err' : '');
    });

    let lastAutoDetectToastAt = 0;
    const syncDetectedLanguage = (codeStr, quiet = false) => {
      const det = detectLanguageFromCode(codeStr, activeLang);
      if (!det || det === activeLang) return activeLang;
      const meta = getLangMeta(det);
      const prevLang = activeLang;
      activeLang = det;
      if (!activeVfsPath) {
        if (!drafts[det]) drafts[det] = { code: '', stdin: '' };
        drafts[det].code = codeStr;
        if (drafts[prevLang] && drafts[prevLang].code === codeStr) drafts[prevLang].code = '';
        openTabKeys = openTabKeys.map((k) => (k === `lang:${prevLang}` ? `lang:${det}` : k));
        ensureOpenTab(`lang:${det}`);
      }
      renderLangControls();
      if (cm) cm.setOption('mode', CM_MODES[det] || 'text/x-csrc');
      if (statusLangPillEl) statusLangPillEl.textContent = meta.label;
      if (runtimeBadge) {
        const badgeLabel = det === 'python' ? (pyMode === 'wasm' ? 'Pyodide WASM · Offline' : 'Py 3 · Fast Cloud') : (meta.offline ? 'Offline Ready' : meta.runtimeLabel);
        runtimeBadge.textContent = badgeLabel;
        runtimeBadge.className = (meta.offline && (det !== 'python' || pyMode === 'wasm')) ? 'badge badge-success' : 'badge badge-primary';
      }
      const dispFile = getActiveFileName();
      if (breadcrumbFileEl) breadcrumbFileEl.textContent = `${wsName} — ${dispFile}`;
      if (editorCrumbEl) editorCrumbEl.textContent = `${wsName} \u203A ${dispFile}`;
      pyRuntimeBtn.style.display = det === 'python' ? 'inline-flex' : 'none';
      if (tabStdin) tabStdin.style.display = (det === 'web' || det === 'sql' || meta.previewMode || meta.sqlMode || meta.toolMode === 'json') ? 'none' : 'inline-block';
      if (tabPreview) tabPreview.style.display = (det === 'web' || meta.previewMode) ? 'inline-block' : 'none';
      if (det === 'sql') ensureSqlWasm().catch(() => {});
      if (det === 'typescript') preloadTsCompiler();
      renderOpenTabs();
      renderExplorerTree();
      persistWorkspace();
      if (!quiet && Date.now() - lastAutoDetectToastAt > 2500) {
        lastAutoDetectToastAt = Date.now();
        showToast(`Auto-detected ${meta.label}`);
      }
      return det;
    };

    const handleRun = async (forceFresh = false) => {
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

      const detected = syncDetectedLanguage(srcCode, true);
      if (detected === 'web' || getLangMeta(detected).previewMode) {
        runWebPreview();
        return;
      }

      if (targetSess.stdinPending) { targetSess.stdinPending = null; updatePromptLabel(targetSess); }
      const cmdHeader = `student@zcoer-lab:${targetSess.cwd}$ run ${getActiveFileName()}${forceFresh ? ' --fresh' : ''}`;
      const curDir = activeVfsPath ? splitParentBase(activeVfsPath).parent : '~';
      if (!stdinEl.value.trim() && maybePromptInteractiveStdin(targetSess, detected, srcCode, stdinEl.value, cmdHeader, curDir)) {
        return;
      }

      const sig = beginRunState(detected === 'python' && pyMode === 'wasm' ? 'Loading Pyodide...' : 'Running...');
      appendToSession(targetSess, cmdHeader, 'cmp-term-cmd');

      try {
        const ctx = getExecContext(detected, srcCode, curDir);
        ctx.signal = sig;
        const res = await executeCode(detected, srcCode, stdinEl.value, pyMode, forceFresh, ctx);
        renderOutput(res, targetSess);
      } catch (err) {
        if (err && err.name === 'AbortError') {
          renderOutput({ engine: getLangMeta(detected).runtimeLabel, exitCode: 130, elapsedMs: Math.round(performance.now() - runStartedAt), stdout: '', stderr: 'Execution stopped by user.', aborted: true }, targetSess);
        } else {
          renderOutput({
            engine: getLangMeta(detected).runtimeLabel,
            exitCode: 1,
            elapsedMs: Math.round(performance.now() - runStartedAt),
            stdout: '',
            stderr: `${err && err.message ? err.message : 'Execution failed'}. Check internet for cloud compilers or switch to JavaScript / TypeScript / SQL WASM / HTML / Python WASM.`
          }, targetSess);
        }
      } finally {
        endRunState();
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
        const editorMeta = LANGUAGES.find((l) => !vfs.hiddenBuiltins[l.id] && l.file === fname);
        if (editorMeta) {
          const curVal = (!activeVfsPath && editorMeta.id === activeLang)
            ? getEditorCode()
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
          vfs.hiddenBuiltins[editorMeta.id] = false;
          const prev = (!activeVfsPath && editorMeta.id === activeLang)
            ? getEditorCode()
            : ((drafts[editorMeta.id] && drafts[editorMeta.id].code) || '');
          const next = append ? prev + content : content;
          drafts[editorMeta.id] = { code: next, stdin: (drafts[editorMeta.id] && drafts[editorMeta.id].stdin) || '' };
          persistWorkspace();
          if (!activeVfsPath && editorMeta.id === activeLang) { setEditorCode(next); }
          renderExplorerTree();
          return { ok: true, vPath: vp };
        }
      }
      vfs.files[vp] = append ? ((vfs.files[vp] || '') + content) : content;
      persistWorkspace();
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
        listVisibleBuiltins().forEach((l) => items.push({ name: l.file, type: 'editor', lang: l.id, active: !activeVfsPath && l.id === activeLang, vPath: `~/${l.file}` }));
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
      'help', 'run', 'preview', 'gcc', 'g++', 'python', 'python3', 'py', 'javac', 'java', 'node', 'tsc', 'sqlite3',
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

    const runDirectCodeAndReport = async (sess, langId, sourceCode, stdinText, baseDir = '~') => {
      if (langId === 'web') {
        if (!activeVfsPath && activeLang !== 'web') selectLanguage('web');
        if (sourceCode !== getEditorCode()) {
          setEditorCode(sourceCode);
          persistCurrentDraft();
        }
        runWebPreview();
        return { stdout: '[HTML/CSS/JS live preview rendered]', stderr: '', exitCode: 0 };
      }
      const sig = beginRunState(langId === 'python' && pyMode === 'wasm' ? 'Loading Pyodide...' : 'Running...');
      try {
        const ctx = getExecContext(langId, sourceCode, baseDir);
        ctx.signal = sig;
        const res = await executeCode(langId, sourceCode, stdinText, pyMode, false, ctx);
        const ok = !res.aborted && Number(res.exitCode) === 0;
        telEngine.textContent = (res.engine || langId) + (res.cached ? ` · Cached (${res.cacheSource || 'Instant'})` : '');
        telStatus.textContent = res.aborted ? 'Stopped' : (ok ? (res.cached ? 'Completed (Cached)' : 'Completed') : 'Error / Non-Zero');
        telStatus.className = res.aborted ? '' : (ok ? 'is-ok' : 'is-err');
        telTime.textContent = typeof res.elapsedMs === 'number' ? `${res.elapsedMs} ms` : '-';
        telExit.textContent = String(res.exitCode ?? '-');
        if (res.stderr && !res.aborted) updateProblems(parseCompilerProblems(res.stderr, getActiveFileName()));
        else if (ok) updateProblems([]);
        if (statusCachePill && store) {
          const cnt = store.getExecCount();
          statusCachePill.textContent = res.cached ? `Cache: HIT (${cnt})` : `Cache: ${cnt} saved`;
        }
        return res;
      } catch (err) {
        if (err && err.name === 'AbortError') {
          telStatus.textContent = 'Stopped';
          telStatus.className = '';
          telExit.textContent = '130';
          return { engine: langId, stdout: '', stderr: 'Execution stopped by user.', exitCode: 130, elapsedMs: Math.round(performance.now() - runStartedAt), aborted: true };
        }
        const msg = String((err && err.message) || err || 'Execution failed');
        telStatus.textContent = 'Error / Non-Zero';
        telStatus.className = 'is-err';
        telExit.textContent = '1';
        return { engine: langId, stdout: '', stderr: msg, exitCode: 1, elapsedMs: Math.round(performance.now() - runStartedAt) };
      } finally {
        endRunState();
      }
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
        /(?:print|input|prompt)\s*\(\s*["']((?:[^"'\\]|\\.)*)["']/g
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

    const isOffsetInsideLoop = (langId, stripped, offset) => {
      if (langId === 'python') {
        const before = stripped.slice(0, offset);
        const lines = before.split('\n');
        const curLine = lines[lines.length - 1] || '';
        const curIndent = (curLine.match(/^(\s*)/) || ['', ''])[1].length;
        for (let j = lines.length - 2; j >= 0; j--) {
          const raw = lines[j];
          if (!raw.trim()) continue;
          const ind = (raw.match(/^(\s*)/) || ['', ''])[1].length;
          if (ind < curIndent && /^(?:for|while)\b.*:/.test(raw.trim())) return true;
          if (ind === 0) break;
        }
        return false;
      }
      // Track brace depth + active loop blocks up to character `offset` (works for 1-line & multi-line code!)
      let depth = 0;
      const loopDepths = [];
      let singleStmtLoopDepth = -1;
      for (let i = 0; i < offset; i++) {
        const ch = stripped[i];
        if (ch === '"' || ch === "'") {
          const q = ch; i++;
          while (i < offset && stripped[i] !== q) { if (stripped[i] === '\\') i++; i++; }
          continue;
        }
        if ((ch === 'f' || ch === 'w') && /\b(?:for|while)\s*\(/.test(stripped.slice(i, i + 12)) && !/\w/.test(stripped[i - 1] || '')) {
          let p = stripped.indexOf('(', i);
          let pd = 0;
          if (p >= 0) {
            for (; p < stripped.length; p++) {
              if (stripped[p] === '(') pd++;
              else if (stripped[p] === ')') { pd--; if (pd === 0) break; }
            }
            if (p < offset) {
              let k = p + 1;
              while (k < stripped.length && /\s/.test(stripped[k])) k++;
              if (stripped[k] === '{') loopDepths.push(depth + 1);
              else if (stripped[k] !== ';') singleStmtLoopDepth = depth;
              i = p;
              continue;
            }
          }
        }
        if (ch === '{') depth++;
        else if (ch === '}') {
          depth = Math.max(0, depth - 1);
          while (loopDepths.length && depth < loopDepths[loopDepths.length - 1]) loopDepths.pop();
        } else if (ch === ';' && singleStmtLoopDepth === depth) {
          singleStmtLoopDepth = -1;
        }
      }
      return loopDepths.length > 0 || singleStmtLoopDepth === depth;
    };

    const extractInteractiveSteps = (langId, src) => {
      let stripped = String(src || '');
      if (langId === 'python' || langId === 'python2' || langId === 'py314') {
        stripped = stripped.replace(/#[^\n]*/g, '');
      } else {
        stripped = stripped
          .replace(/\/\*[\s\S]*?\*\//g, '')
          .replace(/\/\/[^\n]*/g, '');
      }
      const steps = [];
      let inputRe;
      if (langId === 'c' || langId === 'cpp' || langId === 'clang' || langId === 'objc') {
        inputRe = /\bscanf\s*\(\s*"((?:[^"\\]|\\.)*)"|\bcin\s*((?:\s*>>[^;]+)+)|\b(?:fgets|getline|gets|getchar)\s*\(/g;
      } else if (langId === 'python' || langId === 'python2' || langId === 'py314') {
        inputRe = /\b(?:raw_)?input\s*\(\s*(?:["']((?:[^"'\\]|\\.)*)["'])?\s*\)|sys\.stdin/g;
      } else if (langId === 'java') {
        inputRe = /\.\s*next(Int|Double|Float|Long|Line|Short|Byte)?\s*\(\s*\)/g;
      } else if (langId === 'javascript' || langId === 'typescript') {
        inputRe = /\bprompt\s*\(\s*(?:["']((?:[^"'\\]|\\.)*)["'])?\s*\)|\breadline\s*\(/g;
      } else {
        return { hasLoop: false, steps: [] };
      }

      let lastOffset = 0;
      let hasLoop = false;
      let m;
      while ((m = inputRe.exec(stripped)) !== null) {
        const hitText = m[0];
        let expectedTokens = 1;
        let takeLine = false;
        let inlinePrompt = '';
        if (langId === 'c' || langId === 'cpp' || langId === 'clang' || langId === 'objc') {
          if (m[1] !== undefined) {
            const fmt = m[1].replace(/%%/g, '');
            const specs = fmt.match(/%(?!\*)[-+#0 .*\dhlLjzt]*[diuoxXfFeEgGaAcspn]/g) || [];
            expectedTokens = Math.max(1, specs.length);
          } else if (m[2] !== undefined) {
            expectedTokens = Math.max(1, (m[2].match(/>>/g) || []).length);
          } else {
            takeLine = true;
          }
        } else if (langId === 'python' || langId === 'python2' || langId === 'py314') {
          takeLine = true;
          inlinePrompt = unescapeCString(m[1] || '');
        } else if (langId === 'java') {
          takeLine = m[1] === 'Line';
        } else {
          takeLine = true;
          inlinePrompt = unescapeCString(m[1] || '');
        }

        const beforeSlice = stripped.slice(lastOffset, m.index);
        const precedingRaw = inlinePrompt || extractPromptStringFromLines([beforeSlice]);
        const splitIdx = precedingRaw.lastIndexOf('\n');
        const prefixBlock = splitIdx >= 0 ? precedingRaw.slice(0, splitIdx + 1) : '';
        const inlineLine = splitIdx >= 0 ? precedingRaw.slice(splitIdx + 1) : precedingRaw;
        if (isOffsetInsideLoop(langId, stripped, m.index)) hasLoop = true;
        steps.push({
          expectedTokens,
          takeLine,
          precedingBlock: prefixBlock,
          prompt: inlineLine || 'stdin>',
          rawShown: precedingRaw
        });
        lastOffset = m.index + hitText.length;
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

    const maybePromptInteractiveStdin = (sess, langId, src, existingStdin, cmdHeader = null, baseDir = '~') => {
      if (existingStdin && String(existingStdin).length > 0) return false;
      if (hasObviousSyntaxError(langId, src)) return false;
      if (!sourceReadsStdin(langId, src)) return false;
      const plan = extractInteractiveSteps(langId, src);
      const first = plan.steps[0] || { expectedTokens: 1, takeLine: false, precedingBlock: '', prompt: '', rawShown: '' };
      if (cmdHeader) appendToSession(sess, cmdHeader, 'cmp-term-cmd');
      if (first.precedingBlock && first.precedingBlock.trim()) {
        appendToSession(sess, first.precedingBlock.replace(/\n$/, ''), 'cmp-term-echo');
      }
      const cleanInline = (first.prompt && first.prompt !== 'stdin>') ? first.prompt : '';
      sess.stdinPending = {
        langId,
        src,
        baseDir: baseDir || '~',
        hasLoop: plan.hasLoop,
        steps: plan.steps,
        stepIdx: 0,
        stepTokens: 0,
        collectedLines: [],
        shownPrompts: first.rawShown ? [first.rawShown] : [],
        currentPrompt: cleanInline ? cleanInline.trimEnd() : ''
      };
      setTermView('terminal');
      telStatus.textContent = 'Waiting for input';
      telStatus.className = '';
      telTime.textContent = '-';
      telExit.textContent = '-';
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
          if (pyMode === 'wasm') {
            const r = await runPyodide(line, '', true);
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
          '    gcc [file.c] [-o bin]       Compile C -> a.exe; run ./a.exe (or ./bin / ./a.out)\n' +
          '    g++ [file.cpp] [-o bin]     Compile C++17 -> a.exe; run ./a.exe\n' +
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
          const srcVp = normalizeVfsPath(args[0], sess.cwd);
          const dstVp = normalizeVfsPath(args[1], sess.cwd);
          if (bin === 'mv' && vfs.dirs[srcVp]) {
            if (!renameVfsDir(srcVp, dstVp)) { errText = `mv: cannot rename '${args[0]}' to '${args[1]}'`; exitCode = 1; }
            else suppressEmit = true;
          } else {
            const src = readVfsFile(args[0], sess.cwd);
            if (!src.exists) { errText = `${bin}: cannot stat '${args[0]}': No such file`; exitCode = 1; }
            else if (bin === 'mv') {
              if (!renameVfsFile(src.vPath, dstVp, src.editorMeta ? src.editorMeta.id : null)) {
                errText = `mv: cannot move '${args[0]}' to '${args[1]}'`; exitCode = 1;
              } else suppressEmit = true;
            } else {
              const wr = writeVfsFile(args[1], src.content, false, sess.cwd);
              if (!wr.ok) { errText = wr.error; exitCode = 1; }
              else suppressEmit = true;
            }
          }
        }
      } else if (bin === 'rm') {
        const targets = args.filter((a) => !a.startsWith('-'));
        if (!targets.length) { errText = 'rm: missing operand'; exitCode = 1; }
        for (const t of targets) {
          const vp = normalizeVfsPath(t, sess.cwd);
          if (vfs.files[vp] !== undefined) { deleteVfsFile(vp, null); }
          else if (vp.startsWith('~/') && vp.lastIndexOf('/') === 1 && LANGUAGES.some((l) => !vfs.hiddenBuiltins[l.id] && `~/${l.file}` === vp)) {
            const m = LANGUAGES.find((l) => `~/${l.file}` === vp);
            deleteVfsFile(vp, m.id);
          } else if (vfs.bins[vp]) { delete vfs.bins[vp]; persistWorkspace(); }
          else if (vfs.dirs[vp] && vp !== '~' && args.some((a) => a.includes('r'))) {
            deleteVfsDir(vp);
          } else {
            errText = `rm: cannot remove '${t}': No such file or directory`; exitCode = 1; break;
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
          else if (maybePromptInteractiveStdin(sess, 'python', rf.content, stdinOverride, null, splitParentBase(rf.vPath).parent)) { return 0; }
          else {
            const res = await runDirectCodeAndReport(sess, 'python', rf.content, stdinOverride, splitParentBase(rf.vPath).parent);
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
        let outName = 'a.exe';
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
          const fileDir = splitParentBase(rf.vPath).parent;
          const compileStdin = explicitCompile && sourceReadsStdin(langId, rf.content) && !stdinOverride ? '0 0 0 0 0\n' : stdinOverride;
          const res = await runDirectCodeAndReport(sess, langId, rf.content, compileStdin, fileDir);
          exitCode = Number(res.exitCode ?? 0);
          if (exitCode !== 0 && !res.aborted) {
            errText = res.stderr || `${bin}: compilation failed`;
          } else if (res.aborted) {
            errText = res.stderr || 'Compilation stopped.';
          } else {
            const binVPath = normalizeVfsPath(outName, sess.cwd);
            vfs.bins[binVPath] = { langId, srcFile, baseDir: fileDir, code: rf.content, updatedAt: Date.now() };
            saveVfs();
            renderExplorerTree();
            const runAlias = `./${outName.replace(/^[.\\/]+/, '')}`;
            if (explicitCompile) outText = `Compiled ${srcFile} -> ${outName} (${res.elapsedMs || 0} ms) · run ${runAlias}`;
            else outText = res.stdout || '';
            if (res.stderr) errText = res.stderr;
          }
        }
      } else if (bin === 'javac') {
        const srcFile = args.find((a) => !a.startsWith('-')) || 'Main.java';
        const rf = readVfsFile(srcFile, sess.cwd);
        if (!rf.exists || !rf.content.trim()) { errText = `javac: file not found or empty: ${srcFile}`; exitCode = 1; }
        else {
          const compileStdin = sourceReadsStdin('java', rf.content) && !stdinOverride ? '0 0 0 0 0\n' : stdinOverride;
          const res = await runDirectCodeAndReport(sess, 'java', rf.content, compileStdin, splitParentBase(rf.vPath).parent);
          exitCode = Number(res.exitCode ?? 0);
          if (exitCode !== 0) errText = res.stderr || 'javac: compilation failed';
          else {
            const clsMatch = rf.content.match(/\b(?:public\s+)?class\s+([A-Za-z_$][\w$]*)/);
            const clsName = clsMatch ? clsMatch[1] : 'Main';
            vfs.bins[normalizeVfsPath(clsName, sess.cwd)] = { langId: 'java', srcFile, baseDir: splitParentBase(rf.vPath).parent, code: rf.content, updatedAt: Date.now() };
            saveVfs();
            renderExplorerTree();
            outText = `Compiled ${srcFile} -> ${clsName}.class (${res.elapsedMs || 0} ms) · run: java ${clsName}`;
          }
        }
      } else if (bin === 'java') {
        const clsName = (args[0] || 'Main').replace(/\.class$/i, '');
        const binEntry = vfs.bins[normalizeVfsPath(clsName, sess.cwd)];
        const clsFile = readVfsFile(`${clsName}.java`, sess.cwd);
        const mainFile = readVfsFile('Main.java', sess.cwd);
        const javaCode = binEntry ? binEntry.code : (clsFile.exists ? clsFile.content : mainFile.content);
        const javaDir = binEntry ? (binEntry.baseDir || sess.cwd) : (clsFile.exists ? splitParentBase(clsFile.vPath).parent : sess.cwd);
        if (!javaCode.trim()) { errText = `Error: Could not find or load main class ${clsName}`; exitCode = 1; }
        else if (maybePromptInteractiveStdin(sess, 'java', javaCode, stdinOverride, null, javaDir)) { return 0; }
        else {
          const res = await runDirectCodeAndReport(sess, 'java', javaCode, stdinOverride, javaDir);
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
      } else if (bin === 'run' || bin === 'preview') {
        const rawTarget = args[0] || '';
        let targetLang = activeLang;
        let runSrc = getEditorCode();
        let targetBaseDir = activeVfsPath ? splitParentBase(activeVfsPath).parent : '~';
        if (rawTarget) {
          const rf = readVfsFile(rawTarget, sess.cwd);
          const metaByLang = LANGUAGES.find((l) => l.id === rawTarget.toLowerCase());
          if (rf.exists) {
            openFileInEditor(rf.vPath, false);
            runSrc = rf.content;
            targetLang = detectLangFromFilename(rf.vPath) || activeLang;
            targetBaseDir = splitParentBase(rf.vPath).parent;
          } else if (metaByLang) {
            selectLanguage(metaByLang.id);
            targetLang = metaByLang.id;
            runSrc = getEditorCode();
            targetBaseDir = '~';
          } else {
            errText = `${bin}: cannot find '${rawTarget}' in workspace.`;
            exitCode = 1;
          }
        }
        if (exitCode === 0) {
          targetLang = syncDetectedLanguage(runSrc, true) || targetLang;
          if (bin === 'preview' || targetLang === 'web') {
            runWebPreview(rawTarget ? normalizeVfsPath(rawTarget, sess.cwd) : null);
            suppressEmit = true;
          } else if (!runSrc.trim()) {
            appendToSession(sess, rawTarget ? `File '${rawTarget}' is empty. Write your code above or load an optional snippet:` : 'Editor is empty. Write your code above or load an optional snippet:', 'cmp-terminal-err');
            appendEmptyEditorAction(sess);
            return 1;
          } else if (maybePromptInteractiveStdin(sess, targetLang, runSrc, stdinOverride, null, targetBaseDir)) {
            return 0;
          } else {
            const res = await runDirectCodeAndReport(sess, targetLang, runSrc, stdinOverride, targetBaseDir);
            if (segments.length > 1 || outFile) {
              outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
            } else {
              if (res.stdout) appendToSession(sess, res.stdout);
              if (res.stderr) appendToSession(sess, res.stderr, 'cmp-terminal-err');
              suppressEmit = true;
              exitCode = Number(res.exitCode ?? 0);
              termInputEl?.focus();
            }
          }
        }
      } else if (binRaw.startsWith('./') || binRaw.startsWith('.\\') || binRaw.startsWith('~/') || /^(?:a\.exe|a\.out)$/i.test(bin) || /\.exe$/i.test(bin)) {
        const cleanExeArg = binRaw.replace(/\\/g, '/').replace(/^\.\//, '');
        const normTarget = normalizeVfsPath(cleanExeArg, sess.cwd);
        const dirOfTarget = splitParentBase(normTarget).parent;
        const baseName = splitParentBase(normTarget).name;
        const compiled = vfs.bins[normTarget]
          || vfs.bins[`${normTarget}.exe`]
          || vfs.bins[normTarget.replace(/\.exe$/i, '')]
          || ((baseName === 'a.out' || baseName === 'a.exe') ? (vfs.bins[`${dirOfTarget}/a.exe`] || vfs.bins[`${dirOfTarget}/a.out`]) : null);
        const liveSrc = getEditorCode();
        if (compiled) {
          const binDir = compiled.baseDir || sess.cwd;
          if (maybePromptInteractiveStdin(sess, compiled.langId, compiled.code, stdinOverride, null, binDir)) return 0;
          const res = await runDirectCodeAndReport(sess, compiled.langId, compiled.code, stdinOverride, binDir);
          outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
        } else if (/^(?:a\.exe|a\.out)$/i.test(cleanExeArg)) {
          if (!liveSrc.trim()) { errText = `bash: ${binRaw}: No binary found & editor is empty.`; exitCode = 127; }
          else if (maybePromptInteractiveStdin(sess, activeLang, liveSrc, stdinOverride, null, sess.cwd)) return 0;
          else {
            const res = await runDirectCodeAndReport(sess, activeLang, liveSrc, stdinOverride, sess.cwd);
            outText = res.stdout || ''; errText = res.stderr || ''; exitCode = Number(res.exitCode ?? 0);
          }
        } else {
          errText = `bash: ${binRaw}: No such executable in workspace. Compile with gcc/g++ first.`;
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
            if (termPromptEl) { termPromptEl.className = 'cmp-term-prompt is-stdin'; termPromptEl.textContent = ''; }
            try {
              const res = await runDirectCodeAndReport(sess, sp.langId, sp.src, sp.collectedLines.join('\n'), sp.baseDir || '~');
              const cleanOut = stripPrintedPrompts(res.stdout || '', sp.shownPrompts);
              if (cleanOut) appendToSession(sess, cleanOut);
              if (res.stderr) appendToSession(sess, res.stderr, 'cmp-terminal-err');
            } catch (err) {
              appendToSession(sess, String(err && err.message ? err.message : err), 'cmp-terminal-err');
            } finally {
              updatePromptLabel(sess);
              termInputEl?.focus();
            }
          };

          if (rawLine.trim() === '') {
            await finishInteractiveRun();
            return;
          }

          if (sp.collectedLines.length === 0 && /^(?:\.\/|\.\\|run\s+|gcc\b|g\+\+\b|python\b|python3\b|node\b|clear\b|cls\b|exit\b|ls\b|help\b)/i.test(rawLine.trim())) {
            sess.stdinPending = null;
            updatePromptLabel(sess);
            appendToSession(sess, '^C', 'cmp-term-sys');
          } else {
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
                const nextP = (nextStep.prompt && nextStep.prompt !== 'stdin>') ? nextStep.prompt.trimEnd() : '';
                sp.currentPrompt = nextP;
              } else {
                sp.currentPrompt = '';
              }
              updatePromptLabel(sess);
            }
            return;
          }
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
          if (!last) return;
          let searchDir = sess.cwd;
          let prefixPath = '';
          const slashIdx = last.lastIndexOf('/');
          if (slashIdx >= 0) {
            prefixPath = last.slice(0, slashIdx + 1);
            searchDir = normalizeVfsPath(prefixPath.replace(/\/+$/, '') || (last.startsWith('~') ? '~' : '.'), sess.cwd);
          }
          const dirEntries = (listDirEntries(searchDir, sess.cwd) || []).map((x) => prefixPath + x.name.replace(/\*$/, ''));
          const pool = parts.length <= 1 ? [...SHELL_CMDS, ...dirEntries] : [...dirEntries, ...SHELL_CMDS];
          const hit = pool.find((m) => m.toLowerCase().startsWith(last.toLowerCase()));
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

    const openInlineCreate = (mode = 'file', baseDir = '~') => {
      setSidebarView('explorer', false);
      inlineCreateMode = mode;
      inlineCreateBaseDir = (baseDir && vfs.dirs[baseDir]) ? baseDir : '~';
      if (inlineTargetLabel) {
        if (inlineCreateBaseDir !== '~') {
          inlineTargetLabel.textContent = `Inside ${inlineCreateBaseDir.slice(2)}/`;
          inlineTargetLabel.style.display = 'block';
        } else {
          inlineTargetLabel.style.display = 'none';
        }
      }
      if (inlineCreateRow && inlineCreateInput) {
        inlineCreateRow.style.display = 'block';
        inlineCreateInput.value = '';
        inlineCreateInput.placeholder = mode === 'dir' ? 'folder/name (Enter to save, Esc cancel)' : 'filename.c / notes.py (Enter to save)';
        inlineCreateInput.focus();
      }
    };
    const commitInlineCreate = () => {
      const raw = (inlineCreateInput?.value || '').trim();
      const baseDir = inlineCreateBaseDir || '~';
      inlineCreateBaseDir = '~';
      if (inlineCreateRow) inlineCreateRow.style.display = 'none';
      if (!raw) return;
      const vp = normalizeVfsPath(raw, baseDir);
      ensureParentDirs(vp);
      if (inlineCreateMode === 'dir') {
        vfs.dirs[vp] = true;
        vfs.collapsed[baseDir] = false;
        persistWorkspace();
        renderExplorerTree();
        showToast(`Created folder ${vp}/`);
      } else {
        vfs.collapsed[baseDir] = false;
        const w = writeVfsFile(vp, '', false, baseDir);
        if (!w.ok) showToast(w.error);
        else openFileInEditor(vp);
      }
    };
    newFileBtn?.addEventListener('click', () => openInlineCreate('file', '~'));
    newDirBtn?.addEventListener('click', () => openInlineCreate('dir', '~'));
    collapseAllBtn?.addEventListener('click', () => {
      Object.keys(vfs.dirs).forEach((d) => { if (d !== '~') vfs.collapsed[d] = true; });
      persistWorkspace();
      renderExplorerTree();
    });
    inlineCreateInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); commitInlineCreate(); }
      else if (e.key === 'Escape') { inlineCreateBaseDir = '~'; if (inlineCreateRow) inlineCreateRow.style.display = 'none'; focusEditor(); }
    });

    outlineToggleBtn?.addEventListener('click', () => {
      outlineExpanded = !outlineExpanded;
      outlineToggleBtn.setAttribute('aria-expanded', outlineExpanded ? 'true' : 'false');
      const labelSpan = outlineToggleBtn.querySelector('span');
      if (labelSpan) labelSpan.textContent = `${outlineExpanded ? '\u25BE' : '\u25B8'} OUTLINE`;
      if (outlineListEl) outlineListEl.style.display = outlineExpanded ? 'block' : 'none';
      if (outlineExpanded) renderOutlineNow();
    });

    undoBtnEl?.addEventListener('click', restoreLastDeleted);
    undoDismissEl?.addEventListener('click', () => { if (undoToastEl) undoToastEl.style.display = 'none'; });

    // Explorer Context Menu (Right-click Rename / New / Duplicate / Copy Path / Delete)
    const closeContextMenu = () => { if (ctxMenuEl) ctxMenuEl.style.display = 'none'; };
    const openContextMenu = (x, y, items) => {
      if (!ctxMenuEl) return;
      ctxMenuEl.innerHTML = items.map((it, idx) => it === 'sep'
        ? '<div class="cmp-ctx-sep"></div>'
        : `<button type="button" class="cmp-ctx-item ${it.danger ? 'is-danger' : ''}" data-ctx-idx="${idx}"><span>${esc(it.label)}</span>${it.kbd ? `<kbd>${esc(it.kbd)}</kbd>` : ''}</button>`
      ).join('');
      ctxMenuEl.style.display = 'block';
      const maxLeft = Math.max(8, global.innerWidth - 225);
      const maxTop = Math.max(8, global.innerHeight - ctxMenuEl.offsetHeight - 12);
      ctxMenuEl.style.left = `${Math.min(x, maxLeft)}px`;
      ctxMenuEl.style.top = `${Math.min(y, maxTop)}px`;
      ctxMenuEl.querySelectorAll('[data-ctx-idx]').forEach((b) => {
        b.addEventListener('click', () => {
          const act = items[Number(b.getAttribute('data-ctx-idx'))];
          closeContextMenu();
          if (act && act.run) act.run();
        });
      });
    };
    document.addEventListener('click', (e) => { if (ctxMenuEl && !ctxMenuEl.contains(e.target)) closeContextMenu(); });

    explorerTreeEl?.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const dirEl = e.target.closest('[data-tree-dir]');
      const fileEl = e.target.closest('[data-tree-file]');
      const langEl = e.target.closest('[data-tree-lang]');
      if (dirEl) {
        const dp = dirEl.getAttribute('data-tree-dir');
        focusedTreeKey = `dir:${dp}`;
        openContextMenu(e.clientX, e.clientY, [
          { label: 'New File Inside...', kbd: '+', run: () => { vfs.collapsed[dp] = false; openInlineCreate('file', dp); } },
          { label: 'New Subfolder...', run: () => { vfs.collapsed[dp] = false; openInlineCreate('dir', dp); } },
          'sep',
          { label: 'Rename Folder', kbd: 'F2', run: () => startInlineRename({ kind: 'dir', vPath: dp }) },
          { label: 'Copy Folder Path', run: () => navigator.clipboard?.writeText(dp).then(() => showToast(`Copied ${dp}`)) },
          { label: 'Open in Terminal (cd)', run: () => { const s = ensureTerminalVisible(); runShellCommand(`cd "${dp}"`, s); } },
          'sep',
          { label: 'Delete Folder', kbd: 'Del', danger: true, run: () => deleteVfsDir(dp) }
        ]);
      } else if (fileEl || langEl) {
        const lid = langEl ? langEl.getAttribute('data-tree-lang') : null;
        const fp = fileEl ? fileEl.getAttribute('data-tree-file') : langEl.getAttribute('data-builtin-path');
        focusedTreeKey = lid ? `lang:${lid}` : `file:${fp}`;
        openContextMenu(e.clientX, e.clientY, [
          { label: 'Rename File', kbd: 'F2', run: () => startInlineRename({ kind: lid ? 'builtin' : 'file', vPath: fp, langId: lid }) },
          { label: 'Duplicate File', run: () => duplicateExplorerFile(fp, lid) },
          { label: 'Open in Split Editor', kbd: 'Ctrl+\\', run: () => openInSplitPane(lid ? `lang:${lid}` : `vfs:${fp}`) },
          { label: 'Copy Path', run: () => navigator.clipboard?.writeText(fp).then(() => showToast(`Copied ${fp}`)) },
          'sep',
          { label: 'Delete File', kbd: 'Del', danger: true, run: () => deleteVfsFile(fp, lid) }
        ]);
      } else {
        openContextMenu(e.clientX, e.clientY, [
          { label: 'New File...', run: () => openInlineCreate('file', '~') },
          { label: 'New Folder...', run: () => openInlineCreate('dir', '~') },
          { label: 'Collapse All Folders', run: () => collapseAllBtn?.click() }
        ]);
      }
    });

    // Root header drag target (drop to move file/folder back to root ~) & PC file drop upload
    explorerRootHeader?.addEventListener('dragover', (e) => { e.preventDefault(); explorerRootHeader.classList.add('is-drag-over'); });
    explorerRootHeader?.addEventListener('dragleave', () => explorerRootHeader.classList.remove('is-drag-over'));
    explorerRootHeader?.addEventListener('drop', (e) => {
      e.preventDefault();
      explorerRootHeader.classList.remove('is-drag-over');
      const dKind = e.dataTransfer?.getData('text/zcoer-kind');
      const dPath = e.dataTransfer?.getData('text/zcoer-path');
      const dLang = e.dataTransfer?.getData('text/zcoer-lang') || null;
      if (dKind === 'dir' && dPath) renameVfsDir(dPath, `~/${splitParentBase(dPath).name}`);
      else if ((dKind === 'file' || dKind === 'builtin') && dPath) renameVfsFile(dPath, `~/${splitParentBase(dPath).name}`, dLang);
    });

    const handleExternalFileDrop = (dropZoneEl) => {
      if (!dropZoneEl) return;
      dropZoneEl.addEventListener('dragover', (e) => {
        if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
          e.preventDefault();
          dropZoneEl.classList.add('is-file-drop');
        }
      });
      dropZoneEl.addEventListener('dragleave', () => dropZoneEl.classList.remove('is-file-drop'));
      dropZoneEl.addEventListener('drop', async (e) => {
        dropZoneEl.classList.remove('is-file-drop');
        const files = e.dataTransfer?.files;
        if (!files || !files.length) return;
        e.preventDefault();
        for (const f of Array.from(files).slice(0, 8)) {
          if (f.size > 400000) continue;
          const text = await f.text();
          const targetPath = `~/${f.name.replace(/[^\w.-]/g, '_')}`;
          vfs.files[targetPath] = text;
          openFileInEditor(targetPath);
        }
        persistWorkspace();
        renderExplorerTree();
        showToast(`Imported ${files.length} file(s) from PC`);
      });
    };
    handleExternalFileDrop(explorerPaneEl);
    handleExternalFileDrop(editorWrapEl);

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
      const savedCur = cm ? cm.getCursor() : null;
      const savedScroll = cm ? cm.getScrollInfo() : null;
      const lines = raw.replace(/\r/g, '').split('\n');
      const unit = ' '.repeat(tabIndentSize || 2);
      let level = 0;
      const formatted = lines.map((line) => {
        const trimmed = line.trim();
        if (!trimmed) return '';
        if (['c', 'cpp', 'java', 'javascript', 'typescript'].includes(activeLang)) {
          if (/^[}\])]/.test(trimmed)) level = Math.max(0, level - 1);
          const out = unit.repeat(level) + trimmed;
          const opens = (trimmed.match(/{/g) || []).length;
          const closes = (trimmed.match(/}/g) || []).length;
          level = Math.max(0, level + opens - (trimmed.startsWith('}') ? Math.max(0, closes - 1) : closes));
          return out;
        }
        return line.replace(/\s+$/g, '');
      });
      setEditorCode(formatted.join('\n'));
      if (cm && savedCur) {
        cm.setCursor({ line: Math.min(savedCur.line, cm.lineCount() - 1), ch: savedCur.ch });
        if (savedScroll) cm.scrollTo(savedScroll.left, savedScroll.top);
      }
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
      pyRuntimeBtn.textContent = pyMode === 'wasm' ? 'Py: WASM (0ms)' : 'Py: Fast Cloud';
      pyRuntimeBtn.classList.toggle('is-on', pyMode === 'wasm');
      runtimeBadge.textContent = pyMode === 'wasm' ? 'Pyodide WASM · Offline' : 'Py 3 · Fast Cloud';
      runtimeBadge.className = pyMode === 'wasm' ? 'badge badge-success' : 'badge badge-primary';
      if (pyMode === 'wasm') {
        ensurePyodide().then(() => showToast('Pyodide WASM ready — instant offline Python!')).catch(() => {});
        showToast('Loading Browser Python WASM (Pyodide)...');
      } else {
        showToast('Switched Python to Fast Cloud (Godbolt + Judge0)');
      }
    });
    fontSel.addEventListener('change', (e) => {
      document.documentElement.style.setProperty('--cmp-font', e.target.value);
      if (cm) cm.refresh();
    });
    runBtn.addEventListener('click', (e) => handleRun(Boolean(e && e.shiftKey)));

    clearCodeBtn.addEventListener('click', () => {
      setEditorCode('');
      if (activeVfsPath) { vfs.files[activeVfsPath] = ''; persistWorkspace(); }
      else { stdinEl.value = ''; delete drafts[activeLang]; persistWorkspace(); }
      if (activeLang === 'web') runWebPreview();
      focusEditor();
      showToast('Editor buffer cleared');
    });

    dlBtn.addEventListener('click', downloadActiveFile);

    // Side-by-Side Split Editor (Ctrl+\) & Workspace Instance Switcher (Alt+W)
    const getAllEditableEntries = () => {
      const out = [];
      listVisibleBuiltins().forEach((l) => out.push({ key: `lang:${l.id}`, label: l.file, path: `~/${l.file}`, langId: l.id }));
      Object.keys(vfs.files).sort().forEach((fp) => out.push({ key: `vfs:${fp}`, label: fp.slice(2), path: fp, langId: null }));
      return out;
    };

    const readSplitContent = (k) => {
      if (!k) return '';
      if (k.startsWith('lang:')) {
        const lid = k.slice(5);
        return (!activeVfsPath && lid === activeLang) ? getEditorCode() : ((drafts[lid] && drafts[lid].code) || '');
      }
      const fp = k.slice(4);
      return activeVfsPath === fp ? getEditorCode() : (vfs.files[fp] || '');
    };

    const syncSplitSelect = () => {
      if (!splitFileSelectEl || !splitCodeEl) return;
      const items = getAllEditableEntries();
      if (!items.length) return;
      if (!splitTargetKey || !items.some((x) => x.key === splitTargetKey)) {
        const activeK = activeVfsPath ? `vfs:${activeVfsPath}` : `lang:${activeLang}`;
        const other = items.find((x) => x.key !== activeK) || items[0];
        splitTargetKey = other.key;
      }
      splitFileSelectEl.innerHTML = items.map((x) => `<option value="${esc(x.key)}" ${x.key === splitTargetKey ? 'selected' : ''}>${esc(x.label)}</option>`).join('');
      splitCodeEl.value = readSplitContent(splitTargetKey);
    };

    const openInSplitPane = (targetKey = null) => {
      if (targetKey) splitTargetKey = targetKey;
      splitActive = true;
      editorsRowEl?.classList.add('is-split');
      if (splitPaneEl) splitPaneEl.style.display = 'flex';
      splitBtn?.classList.add('is-active');
      syncSplitSelect();
      if (cm) setTimeout(() => cm.refresh(), 40);
    };

    const closeSplitPane = () => {
      splitActive = false;
      editorsRowEl?.classList.remove('is-split');
      if (splitPaneEl) splitPaneEl.style.display = 'none';
      splitBtn?.classList.remove('is-active');
      if (cm) setTimeout(() => cm.refresh(), 40);
    };

    const toggleSplitEditor = () => {
      if (splitActive) closeSplitPane();
      else openInSplitPane();
    };

    splitBtn?.addEventListener('click', toggleSplitEditor);
    splitCloseBtn?.addEventListener('click', closeSplitPane);
    splitFileSelectEl?.addEventListener('change', (e) => {
      splitTargetKey = e.target.value;
      if (splitCodeEl) splitCodeEl.value = readSplitContent(splitTargetKey);
    });
    splitCodeEl?.addEventListener('input', () => {
      if (!splitTargetKey) return;
      const val = splitCodeEl.value;
      if (splitTargetKey.startsWith('lang:')) {
        const lid = splitTargetKey.slice(5);
        drafts[lid] = { code: val, stdin: (drafts[lid] && drafts[lid].stdin) || '' };
        if (!activeVfsPath && activeLang === lid) setEditorCode(val);
      } else {
        const fp = splitTargetKey.slice(4);
        vfs.files[fp] = val;
        if (activeVfsPath === fp) setEditorCode(val);
      }
      persistWorkspace();
    });

    const switchWorkspaceInstance = (nextWsId) => {
      if (!store || !nextWsId) return;
      persistCurrentDraft();
      const loaded = store.loadWorkspace(nextWsId);
      store.setActiveWorkspaceId(loaded.id);
      activeWsId = loaded.id;
      wsName = loaded.name || loaded.id;
      drafts = loaded.drafts || {};
      vfs.dirs = loaded.vfs.dirs || { '~': true };
      vfs.files = loaded.vfs.files || {};
      vfs.bins = loaded.vfs.bins || {};
      vfs.collapsed = loaded.vfs.collapsed || {};
      vfs.hiddenBuiltins = loaded.vfs.hiddenBuiltins || {};
      openTabKeys = Array.isArray(loaded.openTabKeys) ? [...loaded.openTabKeys] : [];
      activeLang = LANGUAGES.some((l) => l.id === loaded.activeLang) ? loaded.activeLang : 'c';
      activeVfsPath = loaded.activeVfsPath || null;
      const u = new URL(global.location.href);
      u.searchParams.set('ws', activeWsId);
      global.history.replaceState({}, '', u.toString());
      renderLangControls();
      loadActiveContent();
      renderExplorerTree();
      if (splitActive) syncSplitSelect();
      showToast(`Switched workspace: ${wsName}`);
    };

    const openNewWsWindow = (targetId) => {
      const id = targetId || (store ? store.createWorkspace(`workspace-${(store.listWorkspaces().length + 1)}`).id : 'default');
      const u = new URL(global.location.href);
      u.searchParams.set('ws', id);
      global.open(u.toString(), '_blank', 'noopener');
    };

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
    let paletteItemsCache = [];
    let paletteSelIdx = 0;

    const updatePaletteHighlight = () => {
      if (!paletteList) return;
      const btns = Array.from(paletteList.querySelectorAll('[data-pal-idx]'));
      btns.forEach((b, i) => {
        b.classList.toggle('is-selected', i === paletteSelIdx);
        if (i === paletteSelIdx && typeof b.scrollIntoView === 'function') b.scrollIntoView({ block: 'nearest' });
      });
    };
    const renderPaletteItems = (query = '') => {
      if (!paletteList) return;
      const rawInput = String(query || '').trim();
      if (paletteFilterMode === 'workspaces' && store) {
        const qClean = rawInput.replace(/^>\s*/, '');
        const qLow = qClean.toLowerCase();
        const wsRows = store.listWorkspaces().map((w) => ({
          kind: w.id === activeWsId ? 'Active Instance' : 'Switch Instance',
          title: w.name,
          hint: `ID: ${w.id} · Updated ${new Date(w.updatedAt || Date.now()).toLocaleTimeString()}`,
          run: () => switchWorkspaceInstance(w.id)
        }));
        const actions = [];
        if (qClean) {
          actions.push({
            kind: '+ Create Workspace',
            title: `Create new workspace "${qClean}"`,
            hint: 'Instant isolated LocalStorage + Redis workspace instance',
            run: () => { const cw = store.createWorkspace(qClean); switchWorkspaceInstance(cw.id); }
          });
          if (qClean !== wsName) {
            actions.push({
              kind: 'Rename Current',
              title: `Rename "${wsName}" to "${qClean}"`,
              hint: 'Update active workspace label',
              run: () => { store.renameWorkspace(activeWsId, qClean); wsName = qClean; persistWorkspace(); loadActiveContent(); showToast(`Renamed workspace to ${qClean}`); }
            });
          }
        } else {
          actions.push({
            kind: 'New Window',
            title: 'Open New VS Code Workspace Window',
            hint: 'Launch an independent workspace instance in a new browser tab',
            run: () => openNewWsWindow()
          });
          if (activeWsId !== 'default') {
            actions.push({
              kind: 'Delete Current',
              title: `Delete workspace "${wsName}"`,
              hint: 'Remove this custom workspace and return to default',
              run: () => { const delId = activeWsId; switchWorkspaceInstance('default'); store.deleteWorkspace(delId); showToast(`Deleted workspace ${delId}`); }
            });
          }
        }
        const combined = [...actions, ...wsRows.filter((item) => !qLow || item.title.toLowerCase().includes(qLow) || item.hint.toLowerCase().includes(qLow))];
        paletteList.innerHTML = combined.map((item, idx) => `
          <button type="button" class="cmp-palette-item" data-pal-idx="${idx}">
            <div>
              <div style="font-size:13px; font-weight:700;">${esc(item.title)}</div>
              <div style="font-size:11.5px; color:var(--muted); margin-top:2px;">${esc(item.hint)}</div>
            </div>
            <span class="badge">${esc(item.kind)}</span>
          </button>
        `).join('');
        paletteList.querySelectorAll('[data-pal-idx]').forEach((b) => {
          b.addEventListener('click', () => {
            const item = combined[Number(b.getAttribute('data-pal-idx'))];
            paletteModal?.classList.remove('open');
            if (item && item.run) item.run();
          });
        });
        return;
      }
      const isCommandQuery = rawInput.startsWith('>') || paletteFilterMode === 'all';
      const q = rawInput.replace(/^>\s*/, '').toLowerCase();
      const extras = ZCOER.compilerExtras || {};
      const langSnippets = (extras.SNIPPETS && extras.SNIPPETS[activeLang]) || [];
      const fileItems = (paletteFilterMode === 'quickopen' || (paletteFilterMode !== 'snippet' && !rawInput.startsWith('>')))
        ? [
            ...listVisibleBuiltins().map((l) => ({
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
        { kind: 'Command', title: 'Run Active Program (Cached)', hint: 'Ctrl+Enter / F5', run: () => handleRun(false) },
        { kind: 'Command', title: 'Force Fresh Run (Bypass Cache)', hint: 'Ctrl+Shift+Enter', run: () => handleRun(true) },
        { kind: 'Command', title: 'Stop Running Program', hint: 'Shift+F5', run: () => stopActiveExecution() },
        { kind: 'Command', title: 'Browse All 57 Languages & Kits (Go, Rust, React, Vue, Plotly...)', hint: 'Ctrl+Shift+L', run: () => openLangModal() },
        { kind: 'Command', title: 'Test Case Checker (Run & Diff Expected Output)', hint: 'Alt+T', run: () => openTestModal() },
        { kind: 'Command', title: 'Switch / Manage Workspace Instances', hint: 'Alt+W', run: () => openPalette('workspaces') },
        { kind: 'Command', title: 'Split Editor Right', hint: 'Ctrl+\\', run: toggleSplitEditor },
        { kind: 'Command', title: 'Rename Active File', hint: 'F2', run: () => startInlineRename({ kind: activeVfsPath ? 'file' : 'builtin', vPath: activeVfsPath || `~/${getLangMeta(activeLang).file}`, langId: activeVfsPath ? null : activeLang }) },
        { kind: 'Command', title: 'Format Document', hint: 'Alt+Shift+F', run: formatDocument },
        { kind: 'Command', title: 'Go to Line Number', hint: 'Ctrl+G', run: () => openGoto() },
        { kind: 'Command', title: 'Toggle Word Wrap', hint: 'Alt+Z', run: () => toggleWordWrap() },
        { kind: 'Command', title: 'Toggle Full Screen Mode (Back)', hint: 'F11', run: () => setIdeFullscreen(!isIdeFullscreen) },
        { kind: 'Command', title: 'Search Across All Files', hint: 'Ctrl+Shift+F', run: () => setSidebarView('search', false) },
        { kind: 'Command', title: 'Trigger Autocomplete Hints', hint: 'Ctrl+Space', run: () => triggerEditorAutocomplete() },
        { kind: 'Command', title: 'Toggle Integrated Terminal', hint: 'Ctrl+`', run: toggleTerminalPanel },
        { kind: 'Command', title: 'Spawn New Bash Terminal Tab', hint: 'New Tab', run: () => spawnSession() },
        { kind: 'Command', title: 'New File in Workspace', hint: 'Explorer', run: () => openInlineCreate('file') },
        { kind: 'Command', title: 'New Folder in Workspace', hint: 'Explorer', run: () => openInlineCreate('dir') },
        { kind: 'Command', title: 'Find & Replace in Active File', hint: 'Ctrl+F / Ctrl+H', run: openFind },
        { kind: 'Command', title: 'Open AI Study / Debug Prompt', hint: 'AI Tool', run: () => openAiModal(currentProblems.length ? 'debug' : 'explain') },
        { kind: 'Command', title: 'Clear Compile Result Cache', hint: 'LocalStorage', run: () => { store?.clearExec(); if (statusCachePill) statusCachePill.textContent = 'Cache: 0 saved'; showToast('Cleared compile result cache'); } },
        { kind: 'Command', title: 'Export Workspace Backup (.json)', hint: 'Backup', run: () => exportWorkspaceJson() },
        { kind: 'Command', title: 'Switch Light / Dark IDE Theme', hint: 'Theme', run: () => document.getElementById('themeToggleBtn')?.click() }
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
      paletteItemsCache = all;
      paletteSelIdx = 0;
      paletteList.innerHTML = all.length ? all.map((item, idx) => `
        <button type="button" class="cmp-palette-item ${idx === 0 ? 'is-selected' : ''}" data-pal-idx="${idx}">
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
      if (paletteSearch) {
        paletteSearch.placeholder = mode === 'workspaces'
          ? 'Type a new workspace name to create/rename, or click an instance...'
          : 'Type filename to open, or start with > for commands...';
        paletteSearch.value = mode === 'all' ? '>' : '';
      }
      renderPaletteItems(paletteSearch ? paletteSearch.value : '');
      paletteModal.classList.add('open');
      paletteSearch?.focus();
    };

    let isIdeFullscreen = false;
    let ideEnteredNativeFs = false;
    const setIdeFullscreen = (nextState) => {
      isIdeFullscreen = Boolean(nextState);
      document.body.classList.toggle('is-ide-fullscreen', isIdeFullscreen);
      if (fullscreenBtn) {
        fullscreenBtn.classList.toggle('is-active', isIdeFullscreen);
        const lbl = fullscreenBtn.querySelector('span');
        if (lbl) lbl.textContent = isIdeFullscreen ? 'Exit Full Screen' : 'Full Screen';
        fullscreenBtn.setAttribute('aria-pressed', isIdeFullscreen ? 'true' : 'false');
      }
      if (fsBackBtn) {
        fsBackBtn.style.display = isIdeFullscreen ? 'inline-flex' : 'none';
      }
      if (isIdeFullscreen) {
        if (editorWrapEl) { editorWrapEl.style.minHeight = ''; editorWrapEl.style.maxHeight = ''; }
        const cmEl = editorWrapEl?.querySelector('.CodeMirror');
        if (cmEl) { cmEl.style.minHeight = ''; cmEl.style.maxHeight = ''; }
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen().then(() => { ideEnteredNativeFs = true; }).catch(() => { ideEnteredNativeFs = false; });
        }
      } else {
        if (document.fullscreenElement && document.exitFullscreen) {
          ideEnteredNativeFs = false;
          document.exitFullscreen().catch(() => {});
        }
      }
      if (cm) setTimeout(() => cm.refresh(), 80);
    };
    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && ideEnteredNativeFs) {
        ideEnteredNativeFs = false;
        if (isIdeFullscreen) setIdeFullscreen(false);
      }
      if (cm) setTimeout(() => cm.refresh(), 60);
    });
    fullscreenBtn?.addEventListener('click', () => setIdeFullscreen(!isIdeFullscreen));
    fsBackBtn?.addEventListener('click', () => setIdeFullscreen(false));

    const LANG_SNIPPET_HINTS = {
      c: [
        { label: 'printf', insert: 'printf("");', cursorBack: 3, kind: 'fn', detail: 'stdio.h' },
        { label: 'scanf', insert: 'scanf("%d", &);', cursorBack: 2, kind: 'fn', detail: 'stdio.h' },
        { label: 'main', insert: 'int main() {\n    \n    return 0;\n}', cursorBack: 15, kind: 'snip', detail: 'C entry point' },
        { label: 'for', insert: 'for (int i = 0; i < n; i++) {\n    \n}', cursorBack: 2, kind: 'snip', detail: 'for loop' },
        { label: 'while', insert: 'while () {\n    \n}', cursorBack: 9, kind: 'snip', detail: 'while loop' },
        { label: 'if', insert: 'if () {\n    \n}', cursorBack: 9, kind: 'snip', detail: 'if block' }
      ],
      cpp: [
        { label: 'std::cout', insert: 'std::cout <<  << std::endl;', cursorBack: 14, kind: 'fn', detail: 'iostream' },
        { label: 'std::cin', insert: 'std::cin >> ;', cursorBack: 1, kind: 'fn', detail: 'iostream' },
        { label: 'cout', insert: 'cout <<  << endl;', cursorBack: 9, kind: 'fn', detail: 'iostream' },
        { label: 'cin', insert: 'cin >> ;', cursorBack: 1, kind: 'fn', detail: 'iostream' },
        { label: 'main', insert: 'int main() {\n    \n    return 0;\n}', cursorBack: 15, kind: 'snip', detail: 'C++ main' },
        { label: 'for', insert: 'for (int i = 0; i < n; i++) {\n    \n}', cursorBack: 2, kind: 'snip', detail: 'for loop' },
        { label: 'std::vector', insert: 'std::vector<int> ', cursorBack: 0, kind: 'type', detail: 'STL vector' }
      ],
      python: [
        { label: 'print', insert: 'print()', cursorBack: 1, kind: 'fn', detail: 'builtin' },
        { label: 'input', insert: 'input("")', cursorBack: 2, kind: 'fn', detail: 'stdin' },
        { label: 'def', insert: 'def ():', cursorBack: 3, kind: 'snip', detail: 'function' },
        { label: 'for', insert: 'for i in range():', cursorBack: 2, kind: 'snip', detail: 'range loop' },
        { label: 'ifmain', insert: 'if __name__ == "__main__":\n    ', cursorBack: 0, kind: 'snip', detail: 'entry guard' }
      ],
      java: [
        { label: 'System.out.println', insert: 'System.out.println();', cursorBack: 2, kind: 'fn', detail: 'stdout' },
        { label: 'Scanner', insert: 'Scanner sc = new Scanner(System.in);', cursorBack: 0, kind: 'type', detail: 'java.util' },
        { label: 'psvm', insert: 'public static void main(String[] args) {\n    \n}', cursorBack: 2, kind: 'snip', detail: 'Java main' },
        { label: 'for', insert: 'for (int i = 0; i < n; i++) {\n    \n}', cursorBack: 2, kind: 'snip', detail: 'for loop' }
      ],
      javascript: [
        { label: 'console.log', insert: 'console.log();', cursorBack: 2, kind: 'fn', detail: 'console' },
        { label: 'function', insert: 'function () {\n    \n}', cursorBack: 9, kind: 'snip', detail: 'function' },
        { label: 'for', insert: 'for (let i = 0; i < arr.length; i++) {\n    \n}', cursorBack: 2, kind: 'snip', detail: 'for loop' },
        { label: 'document.querySelector', insert: 'document.querySelector("")', cursorBack: 2, kind: 'fn', detail: 'DOM API' },
        { label: 'addEventListener', insert: 'addEventListener("", () => {\n    \n});', cursorBack: 17, kind: 'fn', detail: 'EventTarget' }
      ],
      typescript: [
        { label: 'console.log', insert: 'console.log();', cursorBack: 2, kind: 'fn', detail: 'console' },
        { label: 'interface', insert: 'interface  {\n    \n}', cursorBack: 8, kind: 'snip', detail: 'TS type' },
        { label: 'function', insert: 'function (): void {\n    \n}', cursorBack: 15, kind: 'snip', detail: 'function' }
      ],
      web: [
        { label: 'html5', insert: '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>Page</title>\n</head>\n<body>\n  \n</body>\n</html>', cursorBack: 17, kind: 'snip', detail: 'HTML5 doc' },
        { label: 'script', insert: '<script>\n  \n</script>', cursorBack: 10, kind: 'snip', detail: 'JS tag' },
        { label: 'style', insert: '<style>\n  \n</style>', cursorBack: 9, kind: 'snip', detail: 'CSS tag' },
        { label: 'console.log', insert: 'console.log();', cursorBack: 2, kind: 'fn', detail: 'console' },
        { label: 'document.getElementById', insert: 'document.getElementById("")', cursorBack: 2, kind: 'fn', detail: 'DOM' }
      ],
      sql: [
        { label: 'SELECT', insert: 'SELECT * FROM ;', cursorBack: 1, kind: 'kw', detail: 'SQL query' },
        { label: 'CREATE TABLE', insert: 'CREATE TABLE  (\n  id INTEGER PRIMARY KEY\n);', cursorBack: 32, kind: 'snip', detail: 'DDL' }
      ]
    };

    const HINT_SVGS = {
      fn: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M8 1.5L13.5 4.7V11.3L8 14.5L2.5 11.3V4.7L8 1.5Z"/><path d="M2.5 4.7L8 8L13.5 4.7M8 8V14.5"/></svg>',
      snip: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M3 2.5H13V10.5H3V2.5Z"/><path d="M2 13.5H5M6.5 13.5H9.5M11 13.5H14"/></svg>',
      var: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="2" y="4" width="12" height="8" rx="1.5"/><path d="M5.5 6.5L10.5 9.5M10.5 6.5L5.5 9.5"/></svg>',
      kw: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M2.5 3.5H13.5M2.5 6.8H9.5M2.5 10.1H12M2.5 13.4H8"/></svg>',
      type: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="5.5" cy="8" r="3"/><path d="M8.5 8H13.5M12 6.2V9.8"/></svg>'
    };

    const collectVsCodeHints = (editor, cur, tok) => {
      const extras = ZCOER.compilerExtras;
      const langBase = activeLang === 'clang' ? 'c' : (activeLang === 'py314' || activeLang === 'python2' ? 'python' : activeLang);
      const rawLineBefore = editor.getLine(cur.line).slice(0, cur.ch);
      const prefixMatch = rawLineBefore.match(/([A-Za-z_#][A-Za-z0-9_:.]*)$/);
      const prefix = prefixMatch ? prefixMatch[1] : (tok.string || '').replace(/[^A-Za-z0-9_:#.]/g, '');
      const fromCol = prefixMatch ? cur.ch - prefix.length : tok.start;
      const q = prefix.toLowerCase();

      const seen = new Set();
      const items = [];
      const pushItem = (label, insertText, kind, detail, cursorBack = 0) => {
        const cleanLabel = String(label || '').trim();
        const dedupeKey = cleanLabel.toLowerCase();
        if (!cleanLabel || seen.has(dedupeKey)) return;
        seen.add(dedupeKey);
        items.push({
          text: insertText || cleanLabel,
          displayText: cleanLabel,
          _kind: kind || 'kw',
          _detail: detail || '',
          _cursorBack: cursorBack,
          render: (elt, _data, item) => {
            const k = item._kind in HINT_SVGS ? item._kind : 'kw';
            const icon = HINT_SVGS[k];
            const detHtml = item._detail ? `<span class="cm-hint-detail">${esc(item._detail)}</span>` : '';
            elt.innerHTML = `<span class="cm-hint-row"><span class="cm-hint-left"><span class="cm-hint-icon is-${k}">${icon}</span><span class="cm-hint-label">${esc(item.displayText)}</span></span>${detHtml}</span>`;
          },
          hint: (cmInst, data, item) => {
            cmInst.replaceRange(item.text, data.from, data.to);
            if (item._cursorBack > 0) {
              const endPos = cmInst.getCursor();
              const idx = cmInst.indexFromPos(endPos) - item._cursorBack;
              if (idx >= 0) cmInst.setCursor(cmInst.posFromIndex(idx));
            }
          }
        });
      };

      const snips = LANG_SNIPPET_HINTS[langBase] || [];
      snips.forEach((s) => pushItem(s.label, s.insert, s.kind, s.detail, s.cursorBack));

      const staticWords = (extras && extras.HINTS && (extras.HINTS[activeLang] || extras.HINTS[langBase])) || [];
      staticWords.forEach((w) => {
        const clean = String(w || '').trim();
        const isCall = clean.endsWith('(');
        const label = isCall ? clean.slice(0, -1) : clean;
        pushItem(label, isCall ? clean + ')' : clean, isCall ? 'fn' : 'kw', '', isCall ? 1 : 0);
      });

      const docText = editor.getValue();
      const identMatches = docText.match(/\b[A-Za-z_][A-Za-z0-9_]{1,36}\b/g) || [];
      const curTokPlain = prefix.split(/[.:]/).pop();
      for (let i = 0; i < identMatches.length && items.length < 120; i++) {
        const id = identMatches[i];
        if (id === curTokPlain) continue;
        pushItem(id, id, 'var', '', 0);
      }

      const filtered = q
        ? items
            .filter((it) => it.displayText.toLowerCase().includes(q))
            .sort((a, b) => {
              const as = a.displayText.toLowerCase().startsWith(q) ? 0 : 1;
              const bs = b.displayText.toLowerCase().startsWith(q) ? 0 : 1;
              return as - bs || a.displayText.length - b.displayText.length;
            })
        : items;

      return {
        list: filtered.slice(0, 32),
        from: global.CodeMirror.Pos(cur.line, fromCol),
        to: global.CodeMirror.Pos(cur.line, cur.ch)
      };
    };

    const triggerEditorAutocomplete = (autoTriggered = false) => {
      if (!cm || typeof global.CodeMirror !== 'function' || typeof global.CodeMirror.showHint !== 'function') return;
      cm.showHint({
        completeSingle: !autoTriggered,
        alignWithWord: true,
        closeOnUnfocus: true,
        hint: (editor) => {
          const cur = editor.getCursor();
          const tok = editor.getTokenAt(cur);
          if (autoTriggered && tok && tok.type && /\b(comment|string)\b/.test(tok.type) && !tok.string.startsWith('#')) {
            return { list: [], from: cur, to: cur };
          }
          const res = collectVsCodeHints(editor, cur, tok);
          if (autoTriggered && !res.list.length) return { list: [], from: cur, to: cur };
          return res;
        }
      });
    };

    wsSwitchBtn?.addEventListener('click', () => openPalette('workspaces'));
    statusWsBtn?.addEventListener('click', () => openPalette('workspaces'));
    statusCachePill?.addEventListener('click', () => {
      if (!store) return;
      store.clearExec();
      statusCachePill.textContent = 'Cache: 0 saved';
      showToast('Cleared compile result cache');
    });
    templatesBtn?.addEventListener('click', () => openPalette('snippet'));
    actAiBtn?.addEventListener('click', () => openAiModal(currentProblems.length ? 'debug' : 'explain'));
    cmdCenterBtn?.addEventListener('click', () => openPalette('quickopen'));
    statusLangPillEl?.addEventListener('click', () => openPalette('quickopen'));
    statusProbBtn?.addEventListener('click', () => { ensureTerminalVisible(); setTermView('problems'); });
    tabSizeToggleBtn?.addEventListener('click', () => {
      tabIndentSize = tabIndentSize === 2 ? 4 : 2;
      if (cm) { cm.setOption('indentUnit', tabIndentSize); cm.setOption('tabSize', tabIndentSize); }
      tabSizeToggleBtn.textContent = `Spaces: ${tabIndentSize}`;
      persistWorkspace();
      showToast(`Indent set to ${tabIndentSize} spaces`);
    });

    // Authentic VS Code Top Menu Bar Dropdowns
    const allLangsBtn = document.getElementById('cmpAllLangsBtn');
    const shareBtn = document.getElementById('cmpShareBtn');
    const langModal = document.getElementById('cmpLangModal');

    shareBtn?.addEventListener('click', () => {
      try {
        persistCurrentDraft();
        const payload = JSON.stringify({ lang: activeLang, file: getActiveFileName(), code: getEditorCode() });
        const bytes = new TextEncoder().encode(payload);
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        const b64 = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        const shareUrl = `${global.location.origin}/ide#code=${b64}`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(shareUrl).then(() => showToast('Shareable link copied to clipboard!')).catch(() => showToast('Link generated in address bar'));
        }
        global.history.replaceState({}, '', `#code=${b64}`);
        showToast('Shareable code link ready!');
      } catch {
        showToast('Could not encode share link (code too large)');
      }
    });

    const tryRestoreSharedHash = () => {
      const h = String(global.location.hash || '');
      if (!h.startsWith('#code=')) return false;
      try {
        const b64 = h.slice(6).replace(/-/g, '+').replace(/_/g, '/');
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const data = JSON.parse(new TextDecoder().decode(bytes));
        if (!data || typeof data.code !== 'string') return false;
        const meta = getLangMeta(data.lang || 'c');
        if (meta.core !== false) {
          activeVfsPath = null;
          activeLang = meta.id;
          drafts[meta.id] = { code: data.code, stdin: '' };
        } else {
          const vp = `~/${String(data.file || meta.file).replace(/^~\/|^\/+/, '')}`;
          activeVfsPath = vp;
          activeLang = meta.id;
          vfs.files[vp] = data.code;
        }
        persistWorkspace();
        return true;
      } catch { return false; }
    };
    const restoredFromShare = tryRestoreSharedHash();
    const langCloseBtn = document.getElementById('cmpLangCloseBtn');
    const langSearchInput = document.getElementById('cmpLangSearch');
    const langCatsEl = document.getElementById('cmpLangCats');
    const langGridEl = document.getElementById('cmpLangGrid');
    const openTestFromLangBtn = document.getElementById('cmpOpenTestFromLangBtn');
    const testBtn = document.getElementById('cmpTestBtn');
    const remoteModal = document.getElementById('cmpRemoteModal');
    const remoteCloseBtn = document.getElementById('cmpRemoteCloseBtn');
    const testStdinEl = document.getElementById('cmpTestStdin');
    const testExpectedEl = document.getElementById('cmpTestExpected');
    const testLoadSampleBtn = document.getElementById('cmpTestLoadSampleBtn');
    const testRunBtn = document.getElementById('cmpTestRunBtn');
    const remoteStatusEl = document.getElementById('cmpRemoteStatus');

    let langModalCat = 'All';
    const renderLangModal = () => {
      if (!langGridEl || !langCatsEl) return;
      const cats = (ZCOER.ideCatalog && ZCOER.ideCatalog.CATEGORIES) || ['All', 'Offline Instant', 'Systems', 'Web & Scripting', 'JVM & Mobile', 'Scripting', 'Data & Academic'];
      langCatsEl.innerHTML = cats.map((c) => `<button type="button" class="cmp-lang-cat ${langModalCat === c ? 'active' : ''}" data-lcat="${esc(c)}">${esc(c)}</button>`).join('');
      langCatsEl.querySelectorAll('[data-lcat]').forEach((b) => {
        b.addEventListener('click', () => { langModalCat = b.getAttribute('data-lcat'); renderLangModal(); });
      });
      const q = (langSearchInput?.value || '').trim().toLowerCase();
      const filtered = LANGUAGES.filter((l) => {
        if (langModalCat === 'Offline Instant' && !l.offline) return false;
        if (langModalCat !== 'All' && langModalCat !== 'Offline Instant' && l.category !== langModalCat) return false;
        return !q || l.label.toLowerCase().includes(q) || l.ext.toLowerCase().includes(q) || l.id.toLowerCase().includes(q) || (l.category || '').toLowerCase().includes(q);
      });
      langGridEl.innerHTML = filtered.length ? filtered.map((l) => `
        <button type="button" class="cmp-lang-card ${l.id === activeLang ? 'is-active' : ''}" data-pick-lang="${esc(l.id)}">
          <span class="cmp-lang-card-top">
            <strong>${esc(l.label)}</strong>
            <span class="cmp-ext-badge">${esc((l.ext || '').replace('.', '').toUpperCase() || 'TXT')}</span>
          </span>
          <small>${esc(l.offline ? 'Offline Ready' : l.runtimeLabel)}</small>
        </button>
      `).join('') : '<div style="padding:18px; color:var(--muted); font-size:12.5px;">No matching languages.</div>';
      langGridEl.querySelectorAll('[data-pick-lang]').forEach((b) => {
        b.addEventListener('click', () => {
          const id = b.getAttribute('data-pick-lang');
          const meta = getLangMeta(id);
          langModal?.classList.remove('open');
          if (meta.core !== false) {
            activeVfsPath = null;
            selectLanguage(id);
          } else {
            const vp = `~/${meta.file}`;
            if (vfs.files[vp] === undefined && meta.starter) vfs.files[vp] = meta.starter;
            persistWorkspace();
            openFileInEditor(vp);
            if (activeLang !== id) { activeLang = id; loadActiveContent(); }
          }
          if (!getEditorCode().trim() && meta.starter) {
            setEditorCode(meta.starter);
            persistCurrentDraft();
          }
          if (meta.previewMode || meta.id === 'web') runWebPreview();
          showToast(`Loaded ${meta.label}`);
          focusEditor();
        });
      });
    };
    const openLangModal = () => { renderLangModal(); langModal?.classList.add('open'); langSearchInput?.focus(); };
    allLangsBtn?.addEventListener('click', openLangModal);
    langCloseBtn?.addEventListener('click', () => langModal?.classList.remove('open'));
    langModal?.addEventListener('click', (e) => { if (e.target === langModal) langModal.classList.remove('open'); });
    langSearchInput?.addEventListener('input', renderLangModal);

    const openTestModal = () => {
      if (testStdinEl && !testStdinEl.value && stdinEl?.value) testStdinEl.value = stdinEl.value;
      remoteModal?.classList.add('open');
      testExpectedEl?.focus();
    };
    testBtn?.addEventListener('click', openTestModal);
    openTestFromLangBtn?.addEventListener('click', () => { langModal?.classList.remove('open'); openTestModal(); });
    remoteCloseBtn?.addEventListener('click', () => remoteModal?.classList.remove('open'));
    remoteModal?.addEventListener('click', (e) => { if (e.target === remoteModal) remoteModal.classList.remove('open'); });
    testLoadSampleBtn?.addEventListener('click', () => { if (testStdinEl) testStdinEl.value = stdinEl?.value || ''; });
    testRunBtn?.addEventListener('click', async () => {
      const code = getEditorCode();
      if (!code.trim()) {
        if (remoteStatusEl) { remoteStatusEl.className = 'cmp-remote-status is-err'; remoteStatusEl.textContent = 'Editor is empty. Write your program first before running a test case.'; }
        return;
      }
      const norm = (s) => String(s || '').replace(/\r/g, '').trimEnd();
      const tIn = testStdinEl?.value || '';
      const expected = norm(testExpectedEl?.value || '');
      if (remoteStatusEl) { remoteStatusEl.className = 'cmp-remote-status'; remoteStatusEl.textContent = `Running ${getActiveFileName()} against test input...`; }
      try {
        const curDir = activeVfsPath ? splitParentBase(activeVfsPath).parent : '~';
        const ctx = getExecContext(activeLang, code, curDir);
        const res = await executeCode(activeLang, code, tIn, pyMode, false, ctx);
        const actual = norm(res.stdout || '');
        if (Number(res.exitCode) !== 0) {
          if (remoteStatusEl) { remoteStatusEl.className = 'cmp-remote-status is-err'; remoteStatusEl.textContent = `ERROR (exit ${res.exitCode}, ${res.elapsedMs || 0} ms):\n${res.stderr || 'Non-zero exit code'}`; }
          return;
        }
        if (!expected) {
          if (remoteStatusEl) { remoteStatusEl.className = 'cmp-remote-status is-ok'; remoteStatusEl.textContent = `Ran cleanly (${res.elapsedMs || 0} ms, ${res.engine || activeLang}):\n${actual || '(no stdout)'}`; }
          return;
        }
        if (actual === expected) {
          if (remoteStatusEl) { remoteStatusEl.className = 'cmp-remote-status is-ok'; remoteStatusEl.textContent = `PASS (${res.elapsedMs || 0} ms · exact match via ${res.engine || activeLang})`; }
        } else {
          const eLines = expected.split('\n');
          const aLines = actual.split('\n');
          const maxL = Math.max(eLines.length, aLines.length);
          const diff = [];
          for (let i = 0; i < maxL; i++) {
            if (eLines[i] !== aLines[i]) {
              diff.push(`Line ${i + 1}:\n  Expected: ${eLines[i] ?? '(missing)'}\n  Actual:   ${aLines[i] ?? '(missing)'}`);
            }
          }
          if (remoteStatusEl) { remoteStatusEl.className = 'cmp-remote-status is-err'; remoteStatusEl.textContent = `DIFF MISMATCH (${res.elapsedMs || 0} ms)\n${diff.slice(0, 6).join('\n')}`; }
        }
      } catch (err) {
        if (remoteStatusEl) { remoteStatusEl.className = 'cmp-remote-status is-err'; remoteStatusEl.textContent = `Test failed: ${err && err.message ? err.message : err}`; }
      }
    });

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
          else if (act === 'rename-active') startInlineRename({ kind: activeVfsPath ? 'file' : 'builtin', vPath: activeVfsPath || `~/${getLangMeta(activeLang).file}`, langId: activeVfsPath ? null : activeLang });
          else if (act === 'switch-ws') openPalette('workspaces');
          else if (act === 'new-ws-window') openNewWsWindow();
          else if (act === 'all-langs') openLangModal();
          else if (act === 'test-runner') openTestModal();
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
          else if (act === 'toggle-split') toggleSplitEditor();
          else if (act === 'toggle-terminal') toggleTerminalPanel();
          else if (act === 'toggle-dock') layoutBtn?.click();
          else if (act === 'toggle-wrap') toggleWordWrap();
          else if (act === 'toggle-fullscreen') setIdeFullscreen(!isIdeFullscreen);
          else if (act === 'goto-line') openGoto();
          else if (act === 'show-problems') { ensureTerminalVisible(); setTermView('problems'); }
          else if (act === 'run') handleRun(false);
          else if (act === 'run-fresh') handleRun(true);
          else if (act === 'clear-cache') { store?.clearExec(); if (statusCachePill) statusCachePill.textContent = 'Cache: 0 saved'; showToast('Cleared compile cache'); }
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
    paletteSearch?.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (paletteItemsCache.length) { paletteSelIdx = (paletteSelIdx + 1) % paletteItemsCache.length; updatePaletteHighlight(); }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (paletteItemsCache.length) { paletteSelIdx = (paletteSelIdx - 1 + paletteItemsCache.length) % paletteItemsCache.length; updatePaletteHighlight(); }
      } else if (e.key === 'Enter') {
        const picked = paletteItemsCache[paletteSelIdx] || paletteItemsCache[0];
        if (picked && picked.run) {
          e.preventDefault();
          paletteModal?.classList.remove('open');
          picked.run();
        }
      }
    });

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
          if (d.drafts && typeof d.drafts === 'object') { drafts = d.drafts; }
          if (d.vfs && typeof d.vfs === 'object') {
            vfs.dirs = d.vfs.dirs || { '~': true };
            vfs.files = d.vfs.files || {};
            vfs.bins = d.vfs.bins || {};
            vfs.collapsed = d.vfs.collapsed || {};
            vfs.hiddenBuiltins = d.vfs.hiddenBuiltins || {};
          }
          if (d.activeLang && LANGUAGES.some((l) => l.id === d.activeLang)) activeLang = d.activeLang;
          activeVfsPath = null;
          persistWorkspace();
          renderLangControls();
          loadActiveContent();
          renderExplorerTree();
          showToast('Workspace loaded');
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
      const inEditable = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || (typeof e.target.closest === 'function' && e.target.closest('.CodeMirror')));
      if (e.key === 'F5' && e.shiftKey) {
        e.preventDefault();
        stopActiveExecution();
        return;
      }
      if (e.key === 'F11') {
        e.preventDefault();
        setIdeFullscreen(!isIdeFullscreen);
        return;
      }
      if (e.key === 'Escape') {
        const hadPopupOpen = (
          shortcutsModal?.classList.contains('open') ||
          paletteModal?.classList.contains('open') ||
          aiModal?.classList.contains('open') ||
          langModal?.classList.contains('open') ||
          remoteModal?.classList.contains('open') ||
          Boolean(document.querySelector('.CodeMirror-hints')) ||
          Boolean(ctxMenuEl && ctxMenuEl.style.display !== 'none')
        );
        closeContextMenu();
        shortcutsModal?.classList.remove('open');
        paletteModal?.classList.remove('open');
        aiModal?.classList.remove('open');
        langModal?.classList.remove('open');
        remoteModal?.classList.remove('open');
        menubarEl?.querySelectorAll('.cmp-menu-item.open').forEach((m) => m.classList.remove('open'));
        if (!hadPopupOpen && isIdeFullscreen) {
          setIdeFullscreen(false);
        }
      } else if (mod && e.shiftKey && !e.altKey && String(e.key || '').toLowerCase() === 'l') {
        e.preventDefault();
        openLangModal();
      } else if (e.key === 'F1' || (mod && e.shiftKey && String(e.key || '').toLowerCase() === 'p')) {
        e.preventDefault();
        openPalette('all');
      } else if (mod && !e.shiftKey && !e.altKey && String(e.key || '').toLowerCase() === 'p') {
        e.preventDefault();
        openPalette('quickopen');
      } else if (e.altKey && !mod && String(e.key || '').toLowerCase() === 'w') {
        e.preventDefault();
        openPalette('workspaces');
      } else if (e.altKey && !mod && String(e.key || '').toLowerCase() === 't') {
        e.preventDefault();
        openTestModal();
      } else if (mod && !e.shiftKey && !e.altKey && (e.key === '\\' || e.code === 'Backslash')) {
        e.preventDefault();
        toggleSplitEditor();
      } else if (e.key === 'F2' && !inEditable && focusedTreeKey) {
        e.preventDefault();
        if (focusedTreeKey.startsWith('dir:')) startInlineRename({ kind: 'dir', vPath: focusedTreeKey.slice(4) });
        else if (focusedTreeKey.startsWith('file:')) startInlineRename({ kind: 'file', vPath: focusedTreeKey.slice(5) });
        else if (focusedTreeKey.startsWith('lang:')) {
          const lid = focusedTreeKey.slice(5);
          startInlineRename({ kind: 'builtin', vPath: `~/${getLangMeta(lid).file}`, langId: lid });
        }
      } else if (e.key === 'Delete' && !inEditable && focusedTreeKey) {
        e.preventDefault();
        if (focusedTreeKey.startsWith('dir:')) deleteVfsDir(focusedTreeKey.slice(4));
        else if (focusedTreeKey.startsWith('file:')) deleteVfsFile(focusedTreeKey.slice(5), null);
        else if (focusedTreeKey.startsWith('lang:')) {
          const lid = focusedTreeKey.slice(5);
          deleteVfsFile(`~/${getLangMeta(lid).file}`, lid);
        }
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
      if (s && (s.stdinPending || s.heredocPending)) {
        s.stdinPending = null;
        s.heredocPending = null;
        updatePromptLabel(s);
      }
      lastOutputText = '';
    });

    wideBtn.addEventListener('click', () => {
      const isWide = wrapEl.classList.toggle('cmp-wide');
      wideBtn.textContent = isWide ? 'Standard' : 'Wide View';
      if (cm) setTimeout(() => cm.refresh(), 50);
    });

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
        indentUnit: tabIndentSize,
        tabSize: tabIndentSize,
        lineWrapping: wordWrapOn,
        indentWithTabs: false,
        extraKeys: {
          'Ctrl-Enter': () => handleRun(false),
          'Cmd-Enter': () => handleRun(false),
          'Ctrl-Shift-Enter': () => handleRun(true),
          'F5': () => handleRun(false),
          'Shift-F5': () => stopActiveExecution(),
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
          'Ctrl-\\': () => toggleSplitEditor(),
          'Alt-W': () => openPalette('workspaces'),
          'Ctrl-/': (editor) => editor.toggleComment({ indent: true }),
          'Cmd-/': (editor) => editor.toggleComment({ indent: true }),
          'Alt-Shift-F': () => formatDocument(),
          'Alt-Z': () => toggleWordWrap(),
          'Alt-Up': (editor) => {
            const cur = editor.getCursor();
            if (cur.line <= 0) return;
            const prev = editor.getLine(cur.line - 1);
            const mine = editor.getLine(cur.line);
            editor.replaceRange(mine + '\n' + prev, { line: cur.line - 1, ch: 0 }, { line: cur.line, ch: mine.length });
            editor.setCursor({ line: cur.line - 1, ch: cur.ch });
          },
          'Alt-Down': (editor) => {
            const cur = editor.getCursor();
            if (cur.line >= editor.lineCount() - 1) return;
            const mine = editor.getLine(cur.line);
            const nxt = editor.getLine(cur.line + 1);
            editor.replaceRange(nxt + '\n' + mine, { line: cur.line, ch: 0 }, { line: cur.line + 1, ch: nxt.length });
            editor.setCursor({ line: cur.line + 1, ch: cur.ch });
          },
          'Shift-Alt-Down': (editor) => {
            const cur = editor.getCursor();
            const mine = editor.getLine(cur.line);
            editor.replaceRange('\n' + mine, { line: cur.line, ch: mine.length });
            editor.setCursor({ line: cur.line + 1, ch: cur.ch });
          },
          'Shift-Alt-Up': (editor) => {
            const cur = editor.getCursor();
            const mine = editor.getLine(cur.line);
            editor.replaceRange(mine + '\n', { line: cur.line, ch: 0 });
            editor.setCursor({ line: cur.line, ch: cur.ch });
          },
          'Ctrl-L': (editor) => {
            const cur = editor.getCursor();
            const lineTxt = editor.getLine(cur.line) || '';
            if (cur.line < editor.lineCount() - 1) editor.setSelection({ line: cur.line, ch: 0 }, { line: cur.line + 1, ch: 0 });
            else editor.setSelection({ line: cur.line, ch: 0 }, { line: cur.line, ch: lineTxt.length });
          },
          'Ctrl-D': (editor) => {
            const sel = editor.getSelection();
            if (!sel) {
              const w = editor.findWordAt(editor.getCursor());
              editor.setSelection(w.anchor, w.head);
            } else {
              const src = editor.getValue();
              const endIdx = editor.indexFromPos(editor.getCursor('to'));
              let nextIdx = src.indexOf(sel, endIdx);
              if (nextIdx === -1) nextIdx = src.indexOf(sel, 0);
              if (nextIdx >= 0) {
                const f = editor.posFromIndex(nextIdx), t = editor.posFromIndex(nextIdx + sel.length);
                editor.setSelection(f, t);
                editor.scrollIntoView({ from: f, to: t }, 60);
              }
            }
          },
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
      try { const cmInp = cm.getInputField(); if (cmInp && !cmInp.id && !cmInp.name) cmInp.setAttribute('name', 'cm-source-input'); } catch {}
      let autoHintTimer = null;
      let autoDetectTimer = null;
      cm.on('change', (editor, change) => {
        if (isSyncingCm) return;
        userEditedLocally = true;
        const valNow = cm.getValue();
        codeEl.value = valNow;
        updateEmptyOverlay();
        updateCursorPos();
        persistCurrentDraft();
        clearTimeout(autoDetectTimer);
        autoDetectTimer = setTimeout(() => { syncDetectedLanguage(valNow, false); }, 280);
        if (change && change.origin === '+input' && change.text && change.text[0] && /^[A-Za-z_#.]+$/.test(change.text[0])) {
          if (!editor.state || !editor.state.completionActive) {
            clearTimeout(autoHintTimer);
            autoHintTimer = setTimeout(() => {
              const cur = editor.getCursor();
              const lineBefore = editor.getLine(cur.line).slice(0, cur.ch);
              const m = lineBefore.match(/([A-Za-z_#][A-Za-z0-9_:.]*)$/);
              if (m && (m[1].length >= 2 || m[1].endsWith('.') || m[1].endsWith('::') || m[1].startsWith('#'))) {
                triggerEditorAutocomplete(true);
              }
            }, 60);
          }
        }
        if (splitActive && splitTargetKey) {
          const curK = activeVfsPath ? `vfs:${activeVfsPath}` : `lang:${activeLang}`;
          if (splitTargetKey === curK && splitCodeEl && splitCodeEl.value !== codeEl.value) {
            splitCodeEl.value = codeEl.value;
          }
        }
        const isHtmlLike = activeLang === 'web' || Boolean(getLangMeta(activeLang).previewMode) || Boolean(activeVfsPath && /\.html?$/i.test(activeVfsPath));
        const isLinkedWebFile = activeVfsPath && /\.(css|js|html|htm)$/i.test(activeVfsPath);
        if (autoPreviewOn && currentTermView === 'preview' && (isHtmlLike || isLinkedWebFile)) {
          clearTimeout(autoPreviewTimer);
          autoPreviewTimer = setTimeout(() => runWebPreview(isHtmlLike ? null : '~/index.html'), 380);
        }
      });
      cm.on('cursorActivity', updateCursorPos);
      new MutationObserver(() => syncCodeMirrorTheme()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }

    if (tabSizeToggleBtn) tabSizeToggleBtn.textContent = `Spaces: ${tabIndentSize}`;
    if (wrapToggleBtn) wrapToggleBtn.textContent = wordWrapOn ? 'Wrap: On' : 'Wrap: Off';
    if (statusCachePill && store) {
      const cnt = store.getExecCount();
      statusCachePill.textContent = cnt ? `Cache: ${cnt} saved` : 'Cache: Instant';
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
    if (restoredFromShare) {
      loadActiveContent();
      renderExplorerTree();
      if (activeLang === 'web' || getLangMeta(activeLang).previewMode) runWebPreview();
      showToast(`Loaded shared ${getLangMeta(activeLang).label} snippet`);
    } else if ((fromExp || fromRepo) && !getEditorCode().trim()) {
      const snips = (ZCOER.compilerExtras && ZCOER.compilerExtras.SNIPPETS && ZCOER.compilerExtras.SNIPPETS[activeLang]) || [];
      const refSlug = String(fromExp || fromRepo).toLowerCase();
      const matched = snips.find((s) => refSlug.includes('sort') && /sort/i.test(s.title))
        || snips.find((s) => (refSlug.includes('bst') || refSlug.includes('graph') || refSlug.includes('list')) && /(tree|graph|list|search)/i.test(s.title))
        || snips.find((s) => refSlug.includes('sql') && /join|select/i.test(s.title))
        || snips[0];
      if (matched) loadSnippetItem(matched);
      else if (getLangMeta(activeLang).starter) { setEditorCode(getLangMeta(activeLang).starter); persistCurrentDraft(); }
    }
    if ((activeLang === 'web' || getLangMeta(activeLang).previewMode) && getEditorCode().trim()) runWebPreview();

    if (store) {
      store.syncWorkspaceFromRedis(activeWsId, (remote) => {
        if (userEditedLocally) return;
        wsName = remote.name || wsName;
        drafts = remote.drafts || drafts;
        vfs.dirs = remote.vfs.dirs || vfs.dirs;
        vfs.files = remote.vfs.files || vfs.files;
        vfs.bins = remote.vfs.bins || vfs.bins;
        vfs.collapsed = remote.vfs.collapsed || vfs.collapsed;
        vfs.hiddenBuiltins = remote.vfs.hiddenBuiltins || vfs.hiddenBuiltins;
        if (Array.isArray(remote.openTabKeys)) openTabKeys = remote.openTabKeys;
        loadActiveContent();
        renderExplorerTree();
        if (statusCachePill) statusCachePill.textContent = 'Redis + LS Synced';
      }).then((syncInfo) => {
        if (syncInfo && statusCachePill && syncInfo.source) {
          statusCachePill.title = `Storage Sync: ${syncInfo.source} + LocalStorage`;
        }
      });
    }

    // Idle pre-warm for local offline engines (SQLite WASM & TypeScript)
    setTimeout(() => {
      if (activeLang === 'sql') ensureSqlWasm().catch(() => {});
      else if (activeLang === 'typescript') preloadTsCompiler();
    }, 800);
  });
})(window);
