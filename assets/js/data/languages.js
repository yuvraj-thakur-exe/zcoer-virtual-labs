/**
 * ZCOER CodeSpace IDE — Universal 42-Language Catalog (Verified Judge0 CE IDs + Local WASM/Workers)
 * Powers compiler.html / /ide language switcher, extension detection, syntax highlighting, and starters.
 * Offline-instant runtimes: JavaScript (Worker), TypeScript (Stripper + Worker), SQLite 3 (sql.js WASM),
 * HTML/CSS/JS (Sandboxed Live Preview), Python 3 (optional Pyodide WASM).
 * Cloud-sandboxed runtimes: Godbolt CE + Judge0 CE (ce.judge0.com, 71 upstream runtimes).
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  const ALL_LANGUAGES = [
    // ---- Core 8 Workspace Tabs (pinned in Explorer by default) ----
    { id: 'c', label: 'C (GCC 14)', ext: '.c', file: 'main.c', comment: '//', mode: 'text/x-csrc', category: 'Systems', core: true, offline: false, j0: 103, gb: 'cg142', gbArgs: '-O0 -lm', j0Opts: '-O0 -lm', runtimeLabel: 'GCC 14 · Cloud', starter: '#include <stdio.h>\n\nint main() {\n    int a = 17, b = 25;\n    printf("Sum: %d\\n", a + b);\n    return 0;\n}\n' },
    { id: 'cpp', label: 'C++ 17 (G++ 14)', ext: '.cpp', file: 'main.cpp', comment: '//', mode: 'text/x-c++src', category: 'Systems', core: true, offline: false, j0: 105, gb: 'g142', gbArgs: '-O0 -std=c++17', j0Opts: '-O0 -std=c++17', runtimeLabel: 'G++ 14 · C++17', starter: '#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> v = {10, 15, 17};\n    int s = 0;\n    for (int x : v) s += x;\n    std::cout << "Sum: " << s << std::endl;\n    return 0;\n}\n' },
    { id: 'python', label: 'Python 3', ext: '.py', file: 'main.py', comment: '#', mode: 'python', category: 'Scripting', core: true, offline: true, j0: 109, gb: 'python312', gbArgs: '', j0Opts: '', runtimeLabel: 'Py 3 · Cloud/WASM', starter: 'nums = [10, 15, 17]\nprint("Sum:", sum(nums))\n' },
    { id: 'java', label: 'Java 17 / 21', ext: '.java', file: 'Main.java', comment: '//', mode: 'text/x-java', category: 'JVM & Mobile', core: true, offline: false, j0: 91, gb: 'java2100', gbArgs: '', j0Opts: '', javaNormGb: true, runtimeLabel: 'JDK 17/21 · Cloud', starter: 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Sum: " + (17 + 25));\n    }\n}\n' },
    { id: 'javascript', label: 'JavaScript (ES23)', ext: '.js', file: 'main.js', comment: '//', mode: 'javascript', category: 'Web & Scripting', core: true, offline: true, j0: 102, runtimeLabel: 'ES23 · Offline', starter: 'const nums = [10, 15, 17];\nconsole.log("Sum:", nums.reduce((a, b) => a + b, 0));\n' },
    { id: 'typescript', label: 'TypeScript 5.6', ext: '.ts', file: 'main.ts', comment: '//', mode: 'text/typescript', category: 'Web & Scripting', core: true, offline: true, j0: 101, runtimeLabel: 'TS 5.6 · Offline', starter: 'interface Pair { a: number; b: number }\nconst add = (p: Pair): number => p.a + p.b;\nconsole.log("Sum:", add({ a: 17, b: 25 }));\n' },
    { id: 'sql', label: 'SQL (SQLite 3)', ext: '.sql', file: 'query.sql', comment: '--', mode: 'text/x-sql', category: 'Data & Academic', core: true, offline: true, j0: 82, runtimeLabel: 'SQLite 3 WASM', starter: "CREATE TABLE labs (id INT PRIMARY KEY, name TEXT, score REAL);\nINSERT INTO labs VALUES (1, 'DSA', 9.5), (2, 'DBMS', 9.2);\nSELECT name, score FROM labs ORDER BY score DESC;\n" },
    { id: 'web', label: 'HTML / CSS / JS', ext: '.html', file: 'index.html', comment: '//', mode: 'htmlmixed', category: 'Web & Scripting', core: true, offline: true, runtimeLabel: 'Live Preview', starter: '<!DOCTYPE html>\n<html>\n<head><style>body{font-family:system-ui;padding:20px;}</style></head>\n<body>\n  <h2>ZCOER CodeSpace Preview</h2>\n  <button onclick="console.log(\'Clicked!\')">Test Click</button>\n</body>\n</html>\n' },

    // ---- Extended World Languages (Judge0 CE — 0 Install!) ----
    { id: 'go', label: 'Go 1.23', ext: '.go', file: 'main.go', comment: '//', mode: 'text/x-csrc', category: 'Systems', core: false, offline: false, j0: 107, runtimeLabel: 'Go 1.23 · Judge0', starter: 'package main\n\nimport "fmt"\n\nfunc main() {\n    fmt.Println("Hello from Go 1.23:", 17+25)\n}\n' },
    { id: 'rust', label: 'Rust 1.85', ext: '.rs', file: 'main.rs', comment: '//', mode: 'text/x-csrc', category: 'Systems', core: false, offline: false, j0: 108, runtimeLabel: 'Rust 1.85 · Judge0', starter: 'fn main() {\n    let sum: i32 = [10, 15, 17].iter().sum();\n    println!("Hello from Rust 1.85: {}", sum);\n}\n' },
    { id: 'php', label: 'PHP 8.3', ext: '.php', file: 'main.php', comment: '//', mode: 'text/x-csrc', category: 'Web & Scripting', core: false, offline: false, j0: 98, runtimeLabel: 'PHP 8.3 · Judge0', starter: '<?php\n$a = 17;\n$b = 25;\necho "Sum from PHP 8.3: " . ($a + $b) . "\\n";\n' },
    { id: 'csharp', label: 'C# (Mono)', ext: '.cs', file: 'Program.cs', comment: '//', mode: 'text/x-csharp', category: 'JVM & Mobile', core: false, offline: false, j0: 51, runtimeLabel: 'C# Mono · Judge0', starter: 'using System;\n\nclass Program {\n    static void Main() {\n        Console.WriteLine("Sum from C#: " + (17 + 25));\n    }\n}\n' },
    { id: 'kotlin', label: 'Kotlin 2.1', ext: '.kt', file: 'Main.kt', comment: '//', mode: 'text/x-kotlin', category: 'JVM & Mobile', core: false, offline: false, j0: 111, runtimeLabel: 'Kotlin 2.1 · Judge0', starter: 'fun main() {\n    val sum = listOf(10, 15, 17).sum()\n    println("Sum from Kotlin 2.1: $sum")\n}\n' },
    { id: 'swift', label: 'Swift 5.2', ext: '.swift', file: 'main.swift', comment: '//', mode: 'text/x-csrc', category: 'JVM & Mobile', core: false, offline: false, j0: 83, runtimeLabel: 'Swift 5.2 · Judge0', starter: 'let nums = [10, 15, 17]\nprint("Sum from Swift:", nums.reduce(0, +))\n' },
    { id: 'dart', label: 'Dart 2.19', ext: '.dart', file: 'main.dart', comment: '//', mode: 'javascript', category: 'JVM & Mobile', core: false, offline: false, j0: 90, runtimeLabel: 'Dart 2.19 · Judge0', starter: 'void main() {\n  final nums = [10, 15, 17];\n  print("Sum from Dart: ${nums.reduce((a, b) => a + b)}");\n}\n' },
    { id: 'scala', label: 'Scala 3.4', ext: '.scala', file: 'Main.scala', comment: '//', mode: 'text/x-scala', category: 'JVM & Mobile', core: false, offline: false, j0: 112, runtimeLabel: 'Scala 3.4 · Judge0', starter: '@main def hello(): Unit =\n  println(s"Sum from Scala 3: ${17 + 25}")\n' },
    { id: 'ruby', label: 'Ruby 2.7', ext: '.rb', file: 'main.rb', comment: '#', mode: 'python', category: 'Web & Scripting', core: false, offline: false, j0: 72, runtimeLabel: 'Ruby · Judge0', starter: 'nums = [10, 15, 17]\nputs "Sum from Ruby: #{nums.sum}"\n' },
    { id: 'r', label: 'R 4.4', ext: '.r', file: 'script.r', comment: '#', mode: 'python', category: 'Data & Academic', core: false, offline: false, j0: 99, runtimeLabel: 'R 4.4 · Judge0', starter: 'x <- c(10, 15, 17)\ncat("Sum:", sum(x), "| Mean:", mean(x), "\\n")\n' },
    { id: 'bash', label: 'Bash 5.0', ext: '.sh', file: 'script.sh', comment: '#', mode: 'text/plain', category: 'Web & Scripting', core: false, offline: false, j0: 46, runtimeLabel: 'Bash 5 · Judge0', starter: '#!/usr/bin/env bash\na=17\nb=25\necho "Sum from Bash: $((a + b))"\n' },
    { id: 'lua', label: 'Lua 5.3', ext: '.lua', file: 'main.lua', comment: '--', mode: 'text/plain', category: 'Scripting', core: false, offline: false, j0: 64, runtimeLabel: 'Lua 5.3 · Judge0', starter: 'local a, b = 17, 25\nprint("Sum from Lua: " .. (a + b))\n' },
    { id: 'perl', label: 'Perl 5.28', ext: '.pl', file: 'script.pl', comment: '#', mode: 'python', category: 'Scripting', core: false, offline: false, j0: 85, runtimeLabel: 'Perl 5 · Judge0', starter: 'my ($a, $b) = (17, 25);\nprint "Sum from Perl: " . ($a + $b) . "\\n";\n' },
    { id: 'clang', label: 'C (Clang 19)', ext: '.c', file: 'clang_main.c', comment: '//', mode: 'text/x-csrc', category: 'Systems', core: false, offline: false, j0: 110, j0Opts: '-O0 -lm', runtimeLabel: 'Clang 19 · Judge0', starter: '#include <stdio.h>\nint main(void) {\n    printf("Clang 19 Sum: %d\\n", 17 + 25);\n    return 0;\n}\n' },
    { id: 'haskell', label: 'Haskell (GHC)', ext: '.hs', file: 'main.hs', comment: '--', mode: 'text/plain', category: 'Data & Academic', core: false, offline: false, j0: 61, runtimeLabel: 'Haskell GHC · Judge0', starter: 'main :: IO ()\nmain = putStrLn ("Sum from Haskell: " ++ show (sum [10, 15, 17]))\n' },
    { id: 'elixir', label: 'Elixir 1.9', ext: '.ex', file: 'main.ex', comment: '#', mode: 'python', category: 'Scripting', core: false, offline: false, j0: 57, runtimeLabel: 'Elixir · Judge0', starter: 'IO.puts("Sum from Elixir: #{Enum.sum([10, 15, 17])}")\n' },
    { id: 'erlang', label: 'Erlang (OTP 22)', ext: '.erl', file: 'main.erl', comment: '%', mode: 'text/plain', category: 'Scripting', core: false, offline: false, j0: 58, runtimeLabel: 'Erlang · Judge0', starter: 'main(_) -> io:format("Sum from Erlang: ~p~n", [lists:sum([10,15,17])]).\n' },
    { id: 'clojure', label: 'Clojure 1.10', ext: '.clj', file: 'main.clj', comment: ';', mode: 'text/plain', category: 'Data & Academic', core: false, offline: false, j0: 86, runtimeLabel: 'Clojure · Judge0', starter: '(println "Sum from Clojure:" (reduce + [10 15 17]))\n' },
    { id: 'lisp', label: 'Common Lisp (SBCL)', ext: '.lisp', file: 'main.lisp', comment: ';', mode: 'text/plain', category: 'Data & Academic', core: false, offline: false, j0: 55, runtimeLabel: 'SBCL Lisp · Judge0', starter: '(format t "Sum from Lisp: ~D~%" (+ 17 25))\n' },
    { id: 'ocaml', label: 'OCaml 4.09', ext: '.ml', file: 'main.ml', comment: '(*', mode: 'text/plain', category: 'Data & Academic', core: false, offline: false, j0: 65, runtimeLabel: 'OCaml · Judge0', starter: 'let () = Printf.printf "Sum from OCaml: %d\\n" (17 + 25)\n' },
    { id: 'octave', label: 'Octave / MATLAB', ext: '.octave', file: 'lab.m', comment: '%', mode: 'text/plain', category: 'Data & Academic', core: false, offline: false, j0: 66, runtimeLabel: 'Octave 5 · Judge0', starter: 'A = [1 2; 3 4];\ndisp("Determinant:");\ndisp(det(A));\n' },
    { id: 'prolog', label: 'Prolog (GNU)', ext: '.pro', file: 'rules.pro', comment: '%', mode: 'text/plain', category: 'Data & Academic', core: false, offline: false, j0: 69, runtimeLabel: 'GNU Prolog · Judge0', starter: ':- initialization(main).\nadd(X, Y, Z) :- Z is X + Y.\nmain :- add(17, 25, Z), write(Z), nl, halt.\n' },
    { id: 'asm', label: 'Assembly (NASM x86)', ext: '.asm', file: 'main.asm', comment: ';', mode: 'text/plain', category: 'Systems', core: false, offline: false, j0: 45, runtimeLabel: 'NASM x86_64 · Judge0', starter: 'section .data\n  msg db "Hello from x86_64 Assembly!", 10\n  len equ $ - msg\nsection .text\n  global _start\n_start:\n  mov rax, 1\n  mov rdi, 1\n  mov rsi, msg\n  mov rdx, len\n  syscall\n  mov rax, 60\n  xor rdi, rdi\n  syscall\n' },
    { id: 'fortran', label: 'Fortran (GFortran)', ext: '.f90', file: 'main.f90', comment: '!', mode: 'text/plain', category: 'Data & Academic', core: false, offline: false, j0: 59, runtimeLabel: 'GFortran · Judge0', starter: 'program hello\n  implicit none\n  print *, "Sum from Fortran:", 17 + 25\nend program hello\n' },
    { id: 'pascal', label: 'Pascal (FPC)', ext: '.pas', file: 'main.pas', comment: '//', mode: 'text/plain', category: 'Data & Academic', core: false, offline: false, j0: 67, runtimeLabel: 'FreePascal · Judge0', starter: 'program Hello;\nbegin\n  writeln(\'Sum from Pascal: \', 17 + 25);\nend.\n' },
    { id: 'cobol', label: 'COBOL (GnuCOBOL)', ext: '.cob', file: 'main.cob', comment: '*>', mode: 'text/plain', category: 'Systems', core: false, offline: false, j0: 77, runtimeLabel: 'GnuCOBOL · Judge0', starter: '       IDENTIFICATION DIVISION.\n       PROGRAM-ID. HELLO.\n       PROCEDURE DIVISION.\n           DISPLAY "Hello from COBOL!".\n           STOP RUN.\n' },
    { id: 'fsharp', label: 'F# (.NET Core)', ext: '.fs', file: 'main.fs', comment: '//', mode: 'text/plain', category: 'JVM & Mobile', core: false, offline: false, j0: 87, runtimeLabel: 'F# .NET · Judge0', starter: 'printfn "Sum from F#: %d" (List.sum [10; 15; 17])\n' },
    { id: 'groovy', label: 'Groovy 3.0', ext: '.groovy', file: 'main.groovy', comment: '//', mode: 'text/x-java', category: 'JVM & Mobile', core: false, offline: false, j0: 88, runtimeLabel: 'Groovy 3 · Judge0', starter: 'def nums = [10, 15, 17]\nprintln "Sum from Groovy: ${nums.sum()}"\n' },
    { id: 'objc', label: 'Objective-C', ext: '.m', file: 'main.m', comment: '//', mode: 'text/x-csrc', category: 'Systems', core: false, offline: false, j0: 79, runtimeLabel: 'Obj-C Clang · Judge0', starter: '#import <Foundation/Foundation.h>\nint main() {\n  @autoreleasepool {\n    NSLog(@"Sum from Obj-C: %d", 17 + 25);\n  }\n  return 0;\n}\n' },
    { id: 'dlang', label: 'D (DMD)', ext: '.d', file: 'main.d', comment: '//', mode: 'text/x-csrc', category: 'Systems', core: false, offline: false, j0: 56, runtimeLabel: 'DMD · Judge0', starter: 'import std.stdio;\nvoid main() {\n    writeln("Sum from D: ", 17 + 25);\n}\n' },
    { id: 'vb', label: 'Visual Basic .NET', ext: '.vb', file: 'main.vb', comment: "'", mode: 'text/plain', category: 'JVM & Mobile', core: false, offline: false, j0: 84, runtimeLabel: 'VB.NET · Judge0', starter: 'Module Program\n  Sub Main()\n    Console.WriteLine("Sum from VB.NET: " & (17 + 25))\n  End Sub\nEnd Module\n' },
    { id: 'basic', label: 'BASIC (FreeBASIC)', ext: '.bas', file: 'main.bas', comment: "'", mode: 'text/plain', category: 'Data & Academic', core: false, offline: false, j0: 47, runtimeLabel: 'FreeBASIC · Judge0', starter: 'PRINT "Sum from BASIC:"; 17 + 25\n' },
    { id: 'python2', label: 'Python 2.7 (Legacy)', ext: '.py2', file: 'legacy.py2', comment: '#', mode: 'python', category: 'Scripting', core: false, offline: false, j0: 70, runtimeLabel: 'Py 2.7 · Judge0', starter: 'print "Sum from Python 2.7:", 17 + 25\n' },
    { id: 'py314', label: 'Python 3.14 (Latest)', ext: '.py', file: 'main314.py', comment: '#', mode: 'python', category: 'Scripting', core: false, offline: false, j0: 113, runtimeLabel: 'Py 3.14 · Judge0', starter: 'print("Python 3.14 Sum:", 17 + 25)\n' },
    { id: 'plaintext', label: 'Plain Text', ext: '.txt', file: 'notes.txt', comment: '#', mode: 'text/plain', category: 'Data & Academic', core: false, offline: true, j0: 43, runtimeLabel: 'Plain Text', starter: 'ZCOER Virtual Labs Notes\n' }
  ];

  const EXT_TO_LANG = {
    '.cpp': 'cpp', '.cc': 'cpp', '.cxx': 'cpp', '.hpp': 'cpp',
    '.c': 'c', '.h': 'c',
    '.py': 'python', '.py2': 'python2',
    '.java': 'java',
    '.ts': 'typescript', '.tsx': 'typescript',
    '.js': 'javascript', '.mjs': 'javascript', '.json': 'javascript',
    '.sql': 'sql',
    '.html': 'web', '.htm': 'web', '.css': 'web',
    '.go': 'go', '.rs': 'rust', '.php': 'php', '.cs': 'csharp',
    '.kt': 'kotlin', '.kts': 'kotlin', '.swift': 'swift', '.dart': 'dart',
    '.scala': 'scala', '.rb': 'ruby', '.r': 'r', '.sh': 'bash',
    '.lua': 'lua', '.pl': 'perl', '.hs': 'haskell', '.ex': 'elixir',
    '.exs': 'elixir', '.erl': 'erlang', '.clj': 'clojure', '.lisp': 'lisp',
    '.ml': 'ocaml', '.octave': 'octave', '.pro': 'prolog', '.asm': 'asm',
    '.s': 'asm', '.f90': 'fortran', '.f': 'fortran', '.pas': 'pascal',
    '.cob': 'cobol', '.fs': 'fsharp', '.groovy': 'groovy', '.m': 'objc',
    '.d': 'dlang', '.vb': 'vb', '.bas': 'basic', '.txt': 'plaintext', '.md': 'plaintext'
  };

  function detectLang(fname) {
    const low = String(fname || '').toLowerCase();
    for (const [ext, langId] of Object.entries(EXT_TO_LANG)) {
      if (low.endsWith(ext)) return langId;
    }
    return null;
  }

  ZCOER.ideCatalog = {
    ALL_LANGUAGES,
    EXT_TO_LANG,
    detectLang,
    getById: (id) => ALL_LANGUAGES.find((l) => l.id === id) || ALL_LANGUAGES[0],
    getCore: () => ALL_LANGUAGES.filter((l) => l.core),
    CATEGORIES: ['All', 'Offline Instant', 'Systems', 'Web & Scripting', 'JVM & Mobile', 'Scripting', 'Data & Academic']
  };
})(window);
