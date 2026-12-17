/**
 * ZCOER Virtual Labs — Curated On-Demand Engineering Snippets, Autocomplete Dictionaries,
 * AI Study Prompt Templates, and Multi-Branch Engineering Formulas.
 * Note: Snippets NEVER overwrite or pre-fill an empty compiler buffer automatically.
 * They load strictly on explicit student click from the Templates / Command Palette menu.
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  const SNIPPETS = {
    c: [
      {
        id: 'c-sum-ab',
        title: 'Add Two Integers (Interactive scanf a & b)',
        desc: 'Prompts in terminal for two integers a and b via scanf and prints Sum.',
        stdin: '',
        code:
`#include <stdio.h>

int main() {
    int a, b, sum = 0;

    // Read two numbers from the user
    printf("Enter two integers: ");
    scanf("%d %d", &a, &b);

    // Calculate the addition of a and b
    // using '+' operator
    sum = a + b;

    printf("Sum: %d\\n", sum);

    return 0;
}
`
      },
      {
        id: 'c-hello',
        title: 'Hello World + Interactive Input',
        desc: 'Standard C program with printf and scanf input verification.',
        stdin: '12 25',
        code:
`#include <stdio.h>

int main(void) {
  int a = 0, b = 0;
  printf("Enter two integers:\\n");
  if (scanf("%d %d", &a, &b) == 2) {
    printf("Sum(%d, %d) = %d\\n", a, b, a + b);
  }
  return 0;
}
`
      },
      {
        id: 'c-ohms',
        title: "Ohm's Law & Series Resistance Table",
        desc: 'Compute current and power across a 220 Ohm load for stepped voltages.',
        stdin: '',
        code:
`#include <stdio.h>

int main(void) {
  double r = 220.0;
  printf("V(V)   I(mA)    P(mW)\\n");
  printf("-----------------------\\n");
  for (int v = 2; v <= 12; v += 2) {
    double i_ma = (v / r) * 1000.0;
    double p_mw = v * i_ma;
    printf("%4d   %6.2f   %6.2f\\n", v, i_ma, p_mw);
  }
  return 0;
}
`
      },
      {
        id: 'c-sort',
        title: 'Bubble Sort & Binary Search',
        desc: 'SPPU DSA array sorting and logarithmic search utility.',
        stdin: '',
        code:
`#include <stdio.h>

int main(void) {
  int arr[] = {38, 12, 74, 5, 29, 18};
  int n = sizeof(arr) / sizeof(arr[0]);
  for (int i = 0; i < n - 1; i++) {
    for (int j = 0; j < n - i - 1; j++) {
      if (arr[j] > arr[j + 1]) {
        int tmp = arr[j]; arr[j] = arr[j + 1]; arr[j + 1] = tmp;
      }
    }
  }
  printf("Sorted: ");
  for (int i = 0; i < n; i++) printf("%d ", arr[i]);
  printf("\\n");
  return 0;
}
`
      },
      {
        id: 'c-matrix',
        title: '2x2 Matrix Multiplication',
        desc: 'Compute product matrix C = A x B for engineering linear systems.',
        stdin: '',
        code:
`#include <stdio.h>

int main(void) {
  int a[2][2] = {{1, 2}, {3, 4}};
  int b[2][2] = {{5, 6}, {7, 8}};
  int c[2][2] = {{0, 0}, {0, 0}};
  for (int i = 0; i < 2; i++) {
    for (int j = 0; j < 2; j++) {
      for (int k = 0; k < 2; k++) c[i][j] += a[i][k] * b[k][j];
      printf("%4d", c[i][j]);
    }
    printf("\\n");
  }
  return 0;
}
`
      },
      {
        id: 'c-rec-ncr',
        title: 'Factorial & Binomial nCr (Interactive)',
        desc: 'Reads n and r in terminal and prints factorial and nCr.',
        stdin: '',
        code:
`#include <stdio.h>

long long fact(int n) {
  return (n <= 1) ? 1 : n * fact(n - 1);
}

int main(void) {
  int n = 0, r = 0;
  printf("Enter n and r: ");
  if (scanf("%d %d", &n, &r) == 2 && n >= r && r >= 0) {
    long long ncr = fact(n) / (fact(r) * fact(n - r));
    printf("%dC%d = %lld\\n", n, r, ncr);
  }
  return 0;
}
`
      }
    ],
    cpp: [
      {
        id: 'cpp-stl',
        title: 'STL Vector & Sort Demo',
        desc: 'C++17 vector aggregation and std::sort usage.',
        stdin: '',
        code:
`#include <iostream>
#include <vector>
#include <algorithm>
#include <numeric>

int main() {
  std::vector<int> vals = {42, 15, 88, 7, 23};
  std::sort(vals.begin(), vals.end());
  int sum = std::accumulate(vals.begin(), vals.end(), 0);
  std::cout << "Sorted: ";
  for (int x : vals) std::cout << x << " ";
  std::cout << "\\nSum = " << sum << "\\n";
  return 0;
}
`
      },
      {
        id: 'cpp-oop',
        title: 'OOP Class & Method Example',
        desc: 'Object-oriented DC circuit component resistor/voltage model.',
        stdin: '',
        code:
`#include <iostream>
#include <string>

class Resistor {
  std::string label;
  double ohms;
public:
  Resistor(std::string l, double r) : label(std::move(l)), ohms(r) {}
  double current(double v) const { return v / ohms; }
  void printReport(double v) const {
    std::cout << label << " (" << ohms << " Ohm) @ " << v << "V -> I = " << current(v) << " A\\n";
  }
};

int main() {
  Resistor r1("R1", 470.0);
  r1.printReport(9.0);
  return 0;
}
`
      }
    ],
    python: [
      {
        id: 'py-ohm-interactive',
        title: "Interactive Ohm's Law (input() in Terminal)",
        desc: 'Prompts for voltage and resistance directly inside terminal.',
        stdin: '',
        code:
`v = float(input("Enter voltage (V): "))
r = float(input("Enter resistance (Ohm): "))
i_ma = (v / r) * 1000.0 if r != 0 else 0.0
p_mw = v * i_ma
print(f"Current = {i_ma:.2f} mA | Power = {p_mw:.2f} mW")
`
      },
      {
        id: 'py-regression',
        title: 'Linear Least Squares Fit (Pure Python)',
        desc: 'Compute slope m and intercept b for experimental sensor readings.',
        stdin: '',
        code:
`x = [1.0, 2.0, 3.0, 4.0, 5.0]
y = [2.1, 4.0, 6.2, 7.9, 10.1]

n = len(x)
mx, my = sum(x) / n, sum(y) / n
m = sum((xi - mx) * (yi - my) for xi, yi in zip(x, y)) / sum((xi - mx) ** 2 for xi in x)
b = my - m * mx
print(f"Best Fit: y = {m:.3f}x + {b:.3f}")
`
      },
      {
        id: 'py-bfs',
        title: 'Graph BFS Traversal',
        desc: 'Breadth-first traversal using collections.deque.',
        stdin: '',
        code:
`from collections import deque

graph = {0: [1, 2], 1: [3, 4], 2: [5], 3: [], 4: [], 5: []}
visited, queue, order = {0}, deque([0]), []
while queue:
    u = queue.popleft()
    order.append(u)
    for v in graph[u]:
        if v not in visited:
            visited.add(v)
            queue.append(v)

print("BFS Order:", order)
`
      }
    ],
    java: [
      {
        id: 'java-scanner',
        title: 'Interactive Scanner Sum + Average',
        desc: 'Reads two integers using java.util.Scanner in terminal.',
        stdin: '',
        code:
`import java.util.Scanner;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    System.out.print("Enter a: ");
    int a = sc.nextInt();
    System.out.print("Enter b: ");
    int b = sc.nextInt();
    System.out.printf("Sum = %d | Avg = %.2f%n", a + b, (a + b) / 2.0);
  }
}
`
      },
      {
        id: 'java-main',
        title: 'Java 21 OOP Practical Starter',
        desc: 'Clean Main class computing student GPA or lab statistics.',
        stdin: '',
        code:
`import java.util.*;

public class Main {
  public static void main(String[] args) {
    List<Integer> marks = Arrays.asList(84, 91, 78, 95, 88);
    double avg = marks.stream().mapToInt(Integer::intValue).average().orElse(0);
    System.out.printf("Readings: %s | Average: %.2f%n", marks, avg);
  }
}
`
      }
    ],
    javascript: [
      {
        id: 'js-es23',
        title: 'Array Analytics & Signals (Offline)',
        desc: 'Runs offline in Web Worker; maps sensor readings & computes RMS.',
        stdin: '',
        code:
`const samples = [1.2, 3.4, 2.8, 4.1, 3.9];
const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
const rms = Math.sqrt(samples.reduce((a, x) => a + x * x, 0) / samples.length);
console.log({ count: samples.length, mean: +mean.toFixed(3), rms: +rms.toFixed(3) });
`
      }
    ],
    typescript: [
      {
        id: 'ts-types',
        title: 'Typed Engineering Sensor Payload',
        desc: 'Interface-checked sensor telemetry formatter in TypeScript.',
        stdin: '',
        code:
`interface Reading { channel: string; voltage: number; unit: 'V' | 'mV'; }

const formatReading = (r: Reading): string => \`\${r.channel}: \${r.voltage.toFixed(2)} \${r.unit}\`;

const log: Reading[] = [
  { channel: 'CH1', voltage: 4.98, unit: 'V' },
  { channel: 'CH2', voltage: 120.5, unit: 'mV' }
];
log.forEach((item) => console.log(formatReading(item)));
`
      }
    ],
    sql: [
      {
        id: 'sql-practical',
        title: 'ZCOER Lab Observation Schema + Query',
        desc: 'Create table, insert practical rows, and run aggregated SELECT.',
        stdin: '',
        code:
`CREATE TABLE experiments (
  id INTEGER PRIMARY KEY,
  branch TEXT NOT NULL,
  title TEXT NOT NULL,
  score REAL NOT NULL
);

INSERT INTO experiments VALUES
  (1, 'COMP', 'Quick Sort Bench', 9.5),
  (2, 'ENTC', 'Logic Gates IC 7404', 9.0),
  (3, 'MECH', 'Cantilever Deflection', 8.8);

SELECT branch, COUNT(*) AS labs, ROUND(AVG(score), 2) AS avg_score
FROM experiments
GROUP BY branch
ORDER BY avg_score DESC;
`
      }
    ],
    web: [
      {
        id: 'web-divider',
        title: 'Interactive Voltage Divider Card',
        desc: 'Zero-dependency live HTML + CSS + JS preview widget.',
        stdin: '',
        code:
`<!DOCTYPE html>
<html>
<head>
<style>
  body { font-family: system-ui, sans-serif; padding: 18px; background: #f8fafc; color: #0f172a; }
  .box { max-width: 360px; padding: 16px; background: #fff; border: 1px solid #cbd5e1; border-radius: 10px; }
  label { display: block; font-size: 13px; margin: 8px 0 4px; font-weight: 600; }
  input { width: 100%; padding: 6px 8px; border: 1px solid #94a3b8; border-radius: 6px; }
  .out { margin-top: 14px; font-weight: 700; color: #2563eb; font-size: 16px; }
</style>
</head>
<body>
  <div class="box">
    <h3 style="margin:0 0 8px;">Voltage Divider</h3>
    <label>Vin (V): <input id="vin" type="number" value="12" /></label>
    <label>R1 (Ohm): <input id="r1" type="number" value="1000" /></label>
    <label>R2 (Ohm): <input id="r2" type="number" value="2200" /></label>
    <div id="vout" class="out">Vout = 8.25 V</div>
  </div>
  <script>
    const calc = () => {
      const vin = +vinEl.value || 0, r1 = +r1El.value || 0, r2 = +r2El.value || 0;
      const vout = (r1 + r2) > 0 ? vin * (r2 / (r1 + r2)) : 0;
      outEl.textContent = 'Vout = ' + vout.toFixed(2) + ' V';
      console.log('Computed Vout =', vout.toFixed(2));
    };
    const vinEl = document.getElementById('vin'), r1El = document.getElementById('r1'), r2El = document.getElementById('r2'), outEl = document.getElementById('vout');
    [vinEl, r1El, r2El].forEach((el) => el.addEventListener('input', calc));
    calc();
  </script>
</body>
</html>
`
      }
    ]
  };

  const HINTS = {
    c: ['printf', 'scanf', 'fprintf', 'malloc', 'calloc', 'free', 'sizeof', 'struct', 'typedef', 'return', 'for', 'while', 'switch', '#include <stdio.h>', '#include <stdlib.h>', '#include <math.h>', '#define'],
    cpp: ['std::cout', 'std::cin', 'std::endl', 'std::vector', 'std::sort', 'std::map', 'std::string', 'class', 'public:', 'private:', 'nullptr', 'auto', 'template', '#include <iostream>', '#include <vector>', '#include <algorithm>'],
    python: ['print(', 'input(', 'range(', 'len(', 'enumerate(', 'zip(', 'def ', 'class ', 'import ', 'from ', 'collections', 'math', 'lambda ', 'return ', 'elif ', 'except '],
    java: ['System.out.println(', 'System.out.printf(', 'Scanner', 'ArrayList', 'HashMap', 'Arrays.sort(', 'public static void main(String[] args)', 'import java.util.*;'],
    javascript: ['console.log(', 'console.error(', 'Array.from(', 'Math.sqrt(', 'Math.max(', 'JSON.stringify(', 'async ', 'await ', 'function ', 'const ', 'let ', 'readline()'],
    typescript: ['interface ', 'type ', 'readonly ', 'Record<', 'Partial<', 'console.log(', 'const ', 'function '],
    sql: ['SELECT ', 'FROM ', 'WHERE ', 'GROUP BY ', 'ORDER BY ', 'HAVING ', 'INNER JOIN ', 'LEFT JOIN ', 'CREATE TABLE ', 'INSERT INTO ', 'UPDATE ', 'DELETE FROM ', 'COUNT(*)', 'ROUND('],
    web: ['<!DOCTYPE html>', '<div class="">', '<style>', '<script>', 'document.getElementById(', 'addEventListener(', 'querySelector(']
  };

  function buildAiPrompt({ mode, langLabel, fileName, code, stdin, stderr, problems }) {
    const src = String(code || '').trim();
    const probText = Array.isArray(problems) && problems.length
      ? problems.map((p) => `- Ln ${p.line} [${p.severity}]: ${p.message}`).join('\n')
      : '';

    if (mode === 'debug' || stderr || probText) {
      return [
        `I am an engineering student using ZCOER Virtual Labs (${langLabel}, file: ${fileName || 'main'}).`,
        'Please explain the exact root cause of my error clearly in simple steps, then show the corrected code.',
        '',
        '### Diagnostics / Error Output',
        '```text',
        probText || String(stderr || 'No explicit stderr provided').trim(),
        '```',
        stdin ? `\n### Standard Input (stdin)\n\`\`\`text\n${stdin}\n\`\`\`` : '',
        src ? `\n### My Code\n\`\`\`\n${src}\n\`\`\`` : ''
      ].filter(Boolean).join('\n');
    }

    if (mode === 'optimize') {
      return [
        `Review my ${langLabel} program from ZCOER Virtual Labs for time complexity, edge cases, and cleaner structure:`,
        '',
        '```',
        src || '// Paste your code here',
        '```'
      ].join('\n');
    }

    return [
      src
        ? `Explain this ${langLabel} program line-by-line for an engineering viva exam, including time complexity and dry run:`
        : `Write a clean, well-commented ${langLabel} starter program (file: ${fileName || 'main'}) with interactive input/output suitable for an engineering lab practical:`,
      '',
      src ? '```\n' + src + '\n```' : `Topic / Task: ${fileName || langLabel} basic practical program`
    ].join('\n');
  }

  const ENGINEERING_FORMULAS = [
    {
      branch: 'ECE & Electrical',
      items: [
        { name: "Ohm's Law & DC Power", eq: 'V = I * R   |   P = V * I = I^2 * R = V^2 / R', note: 'SI units: Volts (V), Amperes (A), Ohms, Watts (W)' },
        { name: 'Kirchhoff KCL & KVL', eq: 'Sum(I_node) = 0   |   Sum(V_loop) = 0', note: 'Current conservation at nodes; energy around closed meshes' },
        { name: 'Inverting Op-Amp Gain', eq: 'V_out = -(Rf / R1) * V_in   |   Non-inv: 1 + Rf / R1', note: 'IC 741 linear unsaturated swing within +/- Vcc' },
        { name: 'RC Time Constant', eq: 'tau = R * C   |   Vc(t) = Vs * (1 - e^(-t / tau))', note: 'Reaches 63.2% of step input in 1 tau' }
      ]
    },
    {
      branch: 'CSE & Algorithms',
      items: [
        { name: 'Sorting Time Complexities', eq: 'Merge / Heap: O(n log n) | Quick avg: O(n log n) | Bubble: O(n^2)', note: 'Quick Sort worst-case pivot occurs on already-sorted input' },
        { name: 'BST & Graph Traversals', eq: 'BST Search balanced: O(log n) | BFS / DFS: O(V + E)', note: 'BFS uses queue (shortest unweighted path); DFS uses stack' },
        { name: 'Affine / Caesar Cipher', eq: 'E(x) = (a*x + b) mod 26   |   D(y) = a^(-1) * (y - b) mod 26', note: 'gcd(a, 26) must equal 1 for modular inverse' }
      ]
    },
    {
      branch: 'Mechanical, Fluid & Civil',
      items: [
        { name: 'Cantilever End Deflection', eq: 'delta = (W * L^3) / (3 * E * I)   |   I = b * d^3 / 12', note: 'Uniform beam with concentrated end load W' },
        { name: 'U-Tube Manometer & Darcy', eq: 'Delta P = rho_m * g * delta_h   |   Q = Cd * A1 * A2 * sqrt(2gh / (A1^2 - A2^2))', note: 'Venturimeter discharge and differential head pressure' },
        { name: 'First-Order Arrhenius Rate', eq: 'k = A * exp(-Ea / (R * T))   |   t_1/2 = ln(2) / k', note: 'Activation energy Ea in J/mol, R = 8.314 J/mol*K' }
      ]
    }
  ];

  ZCOER.compilerExtras = {
    SNIPPETS,
    HINTS,
    buildAiPrompt,
    ENGINEERING_FORMULAS
  };
})(window);
