/**
 * ZCOER Virtual Labs — Native Interactive Experiments Catalog (Quiz-Free Phase-3)
 */
(function (global) {
  'use strict';

  const ZCOER = (global.ZCOER_VL = global.ZCOER_VL || {});

  ZCOER.experiments = {
    'sorting-algo': {
      id: 'sorting-algo',
      title: 'Comparative Analysis of Sorting Algorithms',
      deptId: 'comp',
      department: 'Computer Engineering & IT',
      labName: 'Data Structures & Algorithms Lab (CSL-201)',
      simModule: 'sorting',
      difficulty: 'Beginner to Intermediate',
      duration: '30 mins',
      aim: 'To execute, step through, and compare exact comparisons and swaps across Bubble, Selection, Insertion, Merge, and Quick Sort on varying input distributions.',
      theory: `
        <h3>Asymptotic Behavior</h3>
        <p>Sorting algorithms organize elements monotonically. While quadratic algorithms compare adjacent or minimal items in O(n^2), divide-and-conquer approaches scale as O(n log n).</p>
        <div class="formula-box">
          Bubble / Selection / Insertion: Worst = O(n^2), Space = O(1)<br/>
          Merge Sort: Worst = O(n log n), Space = O(n), Stable = Yes<br/>
          Quick Sort: Average = O(n log n), Worst = O(n^2), Space = O(log n)
        </div>
      `,
      procedure: [
        'Choose an algorithm (compare Bubble/Insertion vs Merge/Quick Sort).',
        'Select Random, Nearly Sorted, or Reverse Sorted input, or enter custom comma-separated integers.',
        'Use Run or Step Forward/Back to trace comparisons and swaps.',
        'Click Log Run after each trial and export your Observation Table.'
      ],
      references: [
        'Cormen, Leiserson, Rivest, Stein — Introduction to Algorithms (CLRS), MIT Press.',
        'SPPU SE Computer Engineering Syllabus — Data Structures Laboratory.'
      ],
      contributors: [
        { name: 'Dept. of Computer Engineering', role: 'Curriculum Review', institute: 'ZCOER Pune' },
        { name: 'ZCOER Virtual Labs Team', role: 'Interactive Simulator', institute: 'ZCOER Pune' }
      ]
    },
    'logic-gates': {
      id: 'logic-gates',
      title: 'Verification of Basic, Universal, Adder & MUX Logic Systems',
      deptId: 'entc',
      department: 'E&TC & Electronics & Computer',
      labName: 'Digital Logic & Combinational Systems Lab (ECL-203)',
      simModule: 'logicGates',
      difficulty: 'Beginner to Intermediate',
      duration: '30 mins',
      aim: 'To verify Boolean expressions, live truth tables, and multi-cycle digital timing waveforms across Basic/Universal gates, Half/Full Adders, and 4:1 Multiplexers.',
      theory: `
        <h3>Boolean Identities, Arithmetic & Multiplexing</h3>
        <p>Universal NAND/NOR gates implement arbitrary Boolean expressions. A Full Adder propagates Sum (A &oplus; B &oplus; Cin) and Carry-out, while a 4:1 MUX selects one of four inputs D0-D3 via address bits S1, S0.</p>
        <div class="formula-box">
          Full Adder: Sum = A &oplus; B &oplus; C_in | C_out = A&middot;B + C_in(A &oplus; B)<br/>
          4:1 MUX: Y = S1'S0'D0 + S1'S0D1 + S1S0'D2 + S1S0D3
        </div>
      `,
      procedure: [
        'Select any Basic/Universal gate, Half Adder, Full Adder, or 4:1 Multiplexer module.',
        'Toggle input switches and inspect live signal propagation, truth table highlighting, and timing waveform history.',
        'Log individual state transitions or capture the full truth table for verification.'
      ],
      references: [
        'M. Morris Mano — Digital Design, 6th Edition, Pearson.',
        'SPPU E&TC Digital Electronics Lab Manual.'
      ],
      contributors: [
        { name: 'Dept. of E&TC Engineering', role: 'Logic Curriculum', institute: 'ZCOER Pune' },
        { name: 'ZCOER Virtual Labs Team', role: 'SVG Circuit Bench', institute: 'ZCOER Pune' }
      ]
    },
    'ohms-rc-circuit': {
      id: 'ohms-rc-circuit',
      title: "Ohm's Law, First-Order RC Transients & Series RLC Resonance",
      deptId: 'elec',
      department: 'Electrical Engineering',
      labName: 'Electrical Circuits, RLC & Transient Lab (EEL-202)',
      simModule: 'ohmsRc',
      difficulty: 'Intermediate',
      duration: '35 mins',
      aim: "To verify Ohm's Law V-I linearity, measure exponential RC charging/discharging time constant tau = RC, and analyze series RLC impedance, resonance frequency f0, and Quality Factor Q.",
      theory: `
        <h3>Steady-State, Transient & AC Resonance Equations</h3>
        <div class="formula-box">
          Ohm's Law: V = I &middot; R &nbsp;|&nbsp; Time Constant: &tau; = R &middot; C<br/>
          Series RLC: Z = &radic;(R^2 + (X_L - X_C)^2), &nbsp; f_0 = 1 / (2&pi;&radic;(LC)), &nbsp; Q = (1/R)&radic;(L/C)
        </div>
      `,
      procedure: [
        'Switch between RC Charging, RC Discharging, DC Ohm\'s Law, and Series RLC Resonance modes.',
        'Adjust R, L, C, and Frequency f while inspecting the live circuit, frequency bode magnitude, and dual-trace waveforms.',
        'Locate resonance where X_L = X_C (phase = 0 deg, current peaks) and log observations.'
      ],
      references: [
        'Alexander & Sadiku — Fundamentals of Electric Circuits, McGraw-Hill.',
        'SPPU Electrical Engineering Circuits Lab Guidelines.'
      ],
      contributors: [
        { name: 'Dept. of Electrical Engineering', role: 'Circuit Theory', institute: 'ZCOER Pune' },
        { name: 'ZCOER Virtual Labs Team', role: 'HiDPI Oscilloscope', institute: 'ZCOER Pune' }
      ]
    },
    'cantilever-beam': {
      id: 'cantilever-beam',
      title: 'Cantilever & Simply Supported Beam SFD, BMD & Deflection',
      deptId: 'mech',
      department: 'Mechanical & Civil Engineering',
      labName: 'Strength of Materials & Beam Mechanics Lab (MEL-205)',
      simModule: 'cantilever',
      difficulty: 'Intermediate',
      duration: '35 mins',
      aim: 'To evaluate elastic deflection, maximum bending stress, Shear Force Diagram (SFD), and Bending Moment Diagram (BMD) across Cantilever and Simply Supported beams under variable point loads.',
      theory: `
        <h3>Euler-Bernoulli Beam Flexure</h3>
        <div class="formula-box">
          Cantilever (point load at a): &delta;_tip = P a^2 (3L - a) / (6EI), &nbsp; M_max = P&middot;a<br/>
          Simply Supported (load at a, b = L-a): R_A = Pb/L, &nbsp; M_max = Pab/L, &nbsp; I = bd^3 / 12
        </div>
      `,
      procedure: [
        'Select Cantilever or Simply Supported beam configuration and pick engineering material E.',
        'Adjust Span L, Width b, Depth d, Point Load P, and Load Position a/L along the beam.',
        'Inspect SFD, BMD, and magnified elastic deflection curves, then log structural runs.'
      ],
      references: [
        'Beer & Johnston — Mechanics of Materials, McGraw-Hill.',
        'SPPU Strength of Materials & Structural Analysis Syllabus.'
      ],
      contributors: [
        { name: 'Depts. of Mechanical & Civil Engg.', role: 'Structural Verification', institute: 'ZCOER Pune' },
        { name: 'ZCOER Virtual Labs Team', role: 'HiDPI SFD/BMD Engine', institute: 'ZCOER Pune' }
      ]
    },
    'linear-regression-ml': {
      id: 'linear-regression-ml',
      title: 'Linear Regression via Batch Gradient Descent',
      deptId: 'aids',
      department: 'AI & Data Science / AI & Machine Learning',
      labName: 'Machine Learning & Optimization Lab (AIL-302)',
      simModule: 'mlRegression',
      difficulty: 'Intermediate',
      duration: '30 mins',
      aim: 'To minimize Mean Squared Error (MSE) via Gradient Descent on interactive 2D datasets, tracking R^2 fit quality and learning rate stability.',
      theory: `
        <h3>MSE & Parameter Updates</h3>
        <div class="formula-box">
          J(w, b) = (1/N) &Sigma; (w&middot;x_i + b - y_i)^2<br/>
          w := w - &alpha;(&part;J/&part;w), &nbsp;&nbsp; b := b - &alpha;(&part;J/&part;b)
        </div>
      `,
      procedure: [
        'Pick a preset or click directly on the Scatter Plot to add custom data samples.',
        'Adjust learning rate alpha and run training to watch MSE decay and R^2 rise.',
        'Test large alpha (> 0.9) to observe divergence, then log runs.'
      ],
      references: [
        'Christopher M. Bishop — Pattern Recognition and Machine Learning.',
        'SPPU TE AI&DS / AI&ML Practical Curriculum.'
      ],
      contributors: [
        { name: 'Depts. of AI&DS and AI&ML', role: 'ML Curriculum', institute: 'ZCOER Pune' },
        { name: 'ZCOER Virtual Labs Team', role: 'HiDPI ML Playground', institute: 'ZCOER Pune' }
      ]
    },
    'planar-2dof-robot': {
      id: 'planar-2dof-robot',
      title: '2-DOF Planar Robotic Arm & 4-Bar Linkage Kinematics',
      deptId: 'robo',
      department: 'Robotics & Automation / Mechanical',
      labName: 'Robot Kinematics & 4-Bar Mechanisms Lab (RBL-301)',
      simModule: 'robotArm',
      difficulty: 'Intermediate',
      duration: '35 mins',
      aim: 'To analyze Forward/Inverse Kinematics and Jacobian singularities of a 2-DOF manipulator, and simulate coupler curves & Grashof criteria of a planar 4-bar linkage mechanism.',
      theory: `
        <h3>2-Link Kinematics & Grashof 4-Bar Condition</h3>
        <div class="formula-box">
          2-DOF Arm: x = L1 cos(&theta;1) + L2 cos(&theta;1 + &theta;2), &nbsp; det(J) = L1 L2 sin(&theta;2)<br/>
          Grashof Law: s + l &le; p + q &nbsp; (Crank-Rocker when shortest link is crank)
        </div>
      `,
      procedure: [
        'Switch between 2-DOF Planar IK Arm and Grashof 4-Bar Linkage modes.',
        'Click inside the reachable workspace annulus for smooth IK motion or drive the 4-bar crank continuously.',
        'Track coupler curve locus, Grashof classification, and Jacobian determinant, then log trials.'
      ],
      references: [
        'John J. Craig — Introduction to Robotics: Mechanics and Control.',
        'SPPU Robotics & Automation Kinematics Laboratory.'
      ],
      contributors: [
        { name: 'Dept. of Robotics & Automation', role: 'Kinematics Verification', institute: 'ZCOER Pune' },
        { name: 'ZCOER Virtual Labs Team', role: 'Smooth IK Solver', institute: 'ZCOER Pune' }
      ]
    },
    'bst-graph': {
      id: 'bst-graph',
      title: 'Data Structures & Graph Pathfinding Workbench (BST, BFS, DFS, Dijkstra)',
      deptId: 'it',
      department: 'Computer Science & Engineering / IT',
      labName: 'Trees, Graphs & Pathfinding Lab (ITL-206)',
      simModule: 'bstGraph',
      difficulty: 'Intermediate',
      duration: '35 mins',
      aim: 'To visualize Binary Search Tree insertion, search paths, and Inorder/Preorder/Postorder traversals alongside step-by-step BFS, DFS, and Dijkstra shortest-path graph algorithms.',
      theory: `
        <h3>Trees & Shortest-Path Graph Traversals</h3>
        <div class="formula-box">
          BST Property: Left &lt; Node &lt; Right | Average Depth = O(log n)<br/>
          BFS / DFS: O(V + E) | Dijkstra (non-negative weights): d[v] = min(d[v], d[u] + w(u, v))
        </div>
      `,
      procedure: [
        'Toggle between Binary Search Tree and Weighted Graph Pathfinding modes.',
        'Insert or delete integer keys to inspect live BST structure and Inorder/Preorder/Postorder sequences.',
        'Run BFS, DFS, or Dijkstra step-by-step while monitoring the Queue/Stack/Priority frontier and log runs.'
      ],
      references: [
        'IIIT Hyderabad Data Structures I & II Virtual Labs.',
        'Cormen, Leiserson, Rivest, Stein — Introduction to Algorithms.'
      ],
      contributors: [
        { name: 'Dept. of Information Technology', role: 'Data Structures Review', institute: 'ZCOER Pune' },
        { name: 'ZCOER Virtual Labs Team', role: 'Graph & BST Simulator', institute: 'ZCOER Pune' }
      ]
    },
    'diode-opamp': {
      id: 'diode-opamp',
      title: 'Analog Electronics: PN Diode Shockley Curve & Op-Amp Amplifier',
      deptId: 'ece',
      department: 'Electronics & Communications (E&TC / E&CE)',
      labName: 'Analog Semiconductor & Op-Amp Lab (ECE-204)',
      simModule: 'diodeOpamp',
      difficulty: 'Intermediate',
      duration: '35 mins',
      aim: 'To plot the non-linear Shockley V-I characteristic of Silicon and Germanium PN diodes across temperatures and verify Inverting / Non-Inverting Operational Amplifier closed-loop gain and rail clipping.',
      theory: `
        <h3>Semiconductor Diode & Closed-Loop Op-Amp</h3>
        <div class="formula-box">
          Shockley Equation: I_D = I_S (e^(V_D / (n V_T)) - 1), &nbsp; V_T = kT/q &approx; 25.85 mV at 300 K<br/>
          Inverting Gain: A_v = -R_f / R_in &nbsp;|&nbsp; Non-Inverting: A_v = 1 + R_f / R_in &nbsp;(Clamped at &plusmn;V_sat)
        </div>
      `,
      procedure: [
        'Select PN Junction Diode V-I Mode: switch between Si (0.7 V) and Ge (0.3 V), vary V_s and Temperature T.',
        'Switch to Op-Amp Signal Lab: toggle Inverting vs Non-Inverting, tune R_f / R_in, and drive V_in to inspect saturation clipping.',
        'Log V-I operating points or amplifier gain measurements to your observation ledger.'
      ],
      references: [
        'Sedra & Smith — Microelectronic Circuits, Oxford University Press.',
        'IIT Roorkee Analog Electronics & IIT Kharagpur Basic Electronics Virtual Labs.'
      ],
      contributors: [
        { name: 'Depts. of E&TC and E&CE', role: 'Analog Circuits Review', institute: 'ZCOER Pune' },
        { name: 'ZCOER Virtual Labs Team', role: 'Semiconductor Scope', institute: 'ZCOER Pune' }
      ]
    },
    'dc-motor-load': {
      id: 'dc-motor-load',
      title: 'Load Test & Speed-Torque Characteristics of Separately Excited DC Motor',
      deptId: 'elec',
      department: 'Electrical Engineering',
      labName: 'Electrical Machines & DC Drives Lab (EEL-304)',
      simModule: 'dcMotor',
      difficulty: 'Intermediate',
      duration: '35 mins',
      aim: 'To perform a brake-drum load test on a separately excited DC motor, computing Back EMF Eb, armature current Ia, rotational speed N, mechanical output power, and efficiency eta across torque loads.',
      theory: `
        <h3>DC Machine Electromechanical Equations</h3>
        <div class="formula-box">
          E_b = V_a - I_a &middot; R_a = K_&phi; &middot; &omega;, &nbsp;&nbsp; &tau;_em = K_&phi; &middot; I_a<br/>
          N = (60 / 2&pi;) &middot; ((V_a - I_a R_a) / K_&phi;) &nbsp;|&nbsp; &eta; = P_out / (V_a I_a + V_f I_f + P_rot)
        </div>
      `,
      procedure: [
        'Set rated Armature Voltage Va and Field Excitation Current If (watch field weakening effect on speed!).',
        'Increase mechanical brake Load Torque TL step-by-step and watch speed droop, armature current rise, and efficiency peak.',
        'Inspect live N vs Ia and Efficiency vs Output Power curves, and log each load point.'
      ],
      references: [
        'P. S. Bimbhra — Electrical Machinery, Khanna Publishers.',
        'COEP Pune & IIT Roorkee Electrical Machines Virtual Labs.'
      ],
      contributors: [
        { name: 'Dept. of Electrical Engineering', role: 'Machines Curriculum', institute: 'ZCOER Pune' },
        { name: 'ZCOER Virtual Labs Team', role: 'Dynamometer Engine', institute: 'ZCOER Pune' }
      ]
    },
    'fluid-bernoulli': {
      id: 'fluid-bernoulli',
      title: "Bernoulli's Venturi Meter & Reynolds Pipe Flow Analyzer",
      deptId: 'mech',
      department: 'Mechanical / Civil / Chemical Engineering',
      labName: 'Fluid Mechanics & Hydraulics Lab',
      simModule: 'fluidBernoulli',
      difficulty: 'Intermediate',
      duration: '30 mins',
      aim: 'To verify Bernoulli conservation of mechanical head along converging-diverging Venturi sections and distinguish Laminar, Transitional, and Turbulent Reynolds regimes.',
      theory: `
        <h3>Continuity &amp; Bernoulli Head Equation</h3>
        <div class="formula-box">
          A1 &middot; v1 = A2 &middot; v2 &nbsp;|&nbsp; P1 - P2 = &frac12;&rho;(v2^2 - v1^2)<br/>
          Reynolds Number: Re = (&rho; &middot; v2 &middot; D2) / &mu;
        </div>
      `,
      procedure: [
        'Select Working Fluid (Water, Oil, Glycerin Mix, or Dry Air) and adjust pipe/throat diameters D1, D2.',
        'Vary inlet velocity v1 and observe piezometer manometer drop and Re flow transition.',
        'Log flow rates and Reynolds transitions to your Observation Table.'
      ],
      references: [
        'Frank M. White — Fluid Mechanics, McGraw-Hill.',
        'NITK Surathkal & IIT Kharagpur Hydraulics / Aerodynamics Virtual Labs.'
      ],
      contributors: [
        { name: 'Depts. of Mechanical & Civil Engg.', role: 'Fluid Dynamics Review', institute: 'ZCOER Pune' },
        { name: 'ZCOER Virtual Labs Team', role: 'Venturi Flow Engine', institute: 'ZCOER Pune' }
      ]
    },
    'optics-wave': {
      id: 'optics-wave',
      title: "Young's Double-Slit Interference & Fourier Harmonic Synthesizer",
      deptId: 'entc',
      department: 'Physical Sciences / E&TC Signal Optics',
      labName: 'Wave Optics & Harmonic Signals Lab',
      simModule: 'opticsWave',
      difficulty: 'Intermediate',
      duration: '30 mins',
      aim: 'To measure fringe spacing across coherent visible laser wavelengths (400-700 nm) and synthesize periodic Square, Triangle, and Sawtooth signals via Fourier harmonic superposition.',
      theory: `
        <h3>Interference Fringe Width &amp; Fourier Series</h3>
        <div class="formula-box">
          Fringe Width: &beta; = (&lambda; &middot; D) / d &nbsp;|&nbsp; E = h&nu; = hc / &lambda;<br/>
          f(t) = a0 + &Sigma; (a_n cos(n&omega;t) + b_n sin(n&omega;t))
        </div>
      `,
      procedure: [
        'In Double-Slit mode, vary wavelength lambda, slit separation d, and screen distance D to measure fringe width beta.',
        'Switch to Fourier Synthesizer mode and increase N harmonics from 1 to 11 to inspect Gibbs convergence.',
        'Log optical fringe or harmonic series states for report export.'
      ],
      references: [
        'Ajoy Ghatak — Optics, McGraw-Hill.',
        'Physical Sciences & Signals Virtual Labs Consortium.'
      ],
      contributors: [
        { name: 'Engineering Physics & E&TC', role: 'Optics & Fourier Review', institute: 'ZCOER Pune' },
        { name: 'ZCOER Virtual Labs Team', role: 'Spectral Wave Bench', institute: 'ZCOER Pune' }
      ]
    },
    'linear-algebra': {
      id: 'linear-algebra',
      title: '2x2 Matrix Linear Transformations, Determinant & Eigenvalues',
      deptId: 'comp',
      department: 'Mathematics / CSE / Chemical Sciences',
      labName: 'Applied Mathematics & Linear Algebra Lab',
      simModule: 'linearAlgebra',
      difficulty: 'Beginner to Intermediate',
      duration: '25 mins',
      aim: 'To visualize linear geometric mappings on 2D basis vectors, area scaling factor |det(A)|, rank collapse, and real/complex eigenvalues.',
      theory: `
        <h3>Characteristic Equation &amp; Area Scaling</h3>
        <div class="formula-box">
          det(A) = ad - bc &nbsp;|&nbsp; tr(A) = a + d<br/>
          &lambda;^2 - tr(A)&lambda; + det(A) = 0
        </div>
      `,
      procedure: [
        'Choose a preset matrix (Shear, Rotation, Eigen-Scale, Reflection, or Singular Projection) or vary entries a, b, c, d.',
        'Observe unit square area scaling |det(A)| and eigenvalues.',
        'Verify rank collapse when det(A) = 0 and log matrix runs.'
      ],
      references: [
        'Gilbert Strang — Introduction to Linear Algebra, Wellesley-Cambridge Press.',
        'DEI Agra & IIT Delhi Virtual Mathematics Labs.'
      ],
      contributors: [
        { name: 'Dept. of Engineering Mathematics', role: 'Linear Algebra Review', institute: 'ZCOER Pune' },
        { name: 'ZCOER Virtual Labs Team', role: 'Geometric Transform Canvas', institute: 'ZCOER Pune' }
      ]
    },
    'kinetics-thermo': {
      id: 'kinetics-thermo',
      title: 'Heat Transfer Conduction, Chemical Kinetics & Buffer Equilibrium',
      deptId: 'chemeng',
      department: 'Mechanical, Chemical & Physical Engineering',
      labName: 'Heat Transfer, Reaction Kinetics & Equilibrium Lab',
      simModule: 'kineticsThermo',
      difficulty: 'Intermediate',
      duration: '30 mins',
      aim: 'To measure steady/transient heat conduction (T1, T3, k, stopwatch time), evaluate Arrhenius rate constants k(T) with half-life t_1/2, and test Henderson-Hasselbalch buffer pH stability.',
      theory: `
        <h3>Heat Conduction, Arrhenius Kinetics &amp; Buffer Equilibrium</h3>
        <div class="formula-box">
          Fourier Conduction: Q = k &middot; A &middot; (T1 - T3) / L &nbsp;|&nbsp; Arrhenius: k = A &middot; e^(-Ea / RT), &nbsp; t_1/2 = ln(2)/k<br/>
          Henderson-Hasselbalch: pH = pKa + log10([A-] / [HA])
        </div>
      `,
      procedure: [
        'Choose Heat Transfer Conduction, Arrhenius Reaction Kinetics, or Buffer pH mode.',
        'Mount Thermocouples / Digital Thermometer & Digital Stopwatch (or Glass pH Electrode & Burette), then Verify Instruments & Start.',
        'Measure hot/cold temperatures or concentration decay over time, Hold/Stop Timer, and Take Readings into the Observation Table.'
      ],
      references: [
        'Octave Levenspiel — Chemical Reaction Engineering.',
        'IIT Bombay & Amrita Chemical Sciences Virtual Labs.'
      ],
      contributors: [
        { name: 'Chemical Engg. & Sciences Consortium', role: 'Kinetics & Thermodynamics', institute: 'ZCOER Pune' }
      ]
    },
    'signal-dsp': {
      id: 'signal-dsp',
      title: '2nd-Order Control System Step Response & AM/FM/BPSK Modulation',
      deptId: 'entc',
      department: 'ECE / Electrical Control & 5G Communications',
      labName: 'Control Systems & Signal Modulation Lab',
      simModule: 'signalDsp',
      difficulty: 'Intermediate',
      duration: '35 mins',
      aim: 'To analyze closed-loop 2nd-order step overshoot %Mp and settling time across damping ratios zeta, and inspect AM, FM, and BPSK digital communication waveforms.',
      theory: `
        <h3>Transfer Function &amp; Carrier Modulation</h3>
        <div class="formula-box">
          G(s) = &omega;_n^2 / (s^2 + 2&zeta;&omega;_n s + &omega;_n^2), &nbsp; %Mp = 100 &middot; e^(-&pi;&zeta;/&radic;(1-&zeta;^2))<br/>
          s_AM(t) = (1 + m sin(&omega;_m t)) cos(&omega;_c t) &nbsp;|&nbsp; s_FM(t) = cos(&omega;_c t + &beta; sin(&omega;_m t))
        </div>
      `,
      procedure: [
        'In 2nd-Order Control mode, vary Damping Ratio zeta from underdamped (< 1.0) to overdamped (> 1.0).',
        'Switch to Modulation Scope and compare AM envelope vs FM frequency shift vs 5G BPSK phase inversions.',
        'Log peak overshoot, settling times, or modulation indices to your Observation Table.'
      ],
      references: [
        'Katsuhiko Ogata — Modern Control Engineering.',
        'Simon Haykin — Communication Systems.'
      ],
      contributors: [
        { name: 'Depts. of E&TC & Electrical Engg.', role: 'Control & RF Systems', institute: 'ZCOER Pune' }
      ]
    },
    'crypto-arch': {
      id: 'crypto-arch',
      title: 'RSA Modular Cryptography & IEEE-754 Floating-Point Bit Inspector',
      deptId: 'comp',
      department: 'Computer Science & Organization',
      labName: 'Cryptography & Computer Architecture Lab',
      simModule: 'cryptoArch',
      difficulty: 'Intermediate',
      duration: '30 mins',
      aim: 'To verify asymmetric RSA keypair generation, encryption C = M^e mod n, and modular inverse decryption alongside 32-bit IEEE-754 floating-point binary encoding.',
      theory: `
        <h3>RSA Key Generation &amp; IEEE-754 Single Precision</h3>
        <div class="formula-box">
          n = p &middot; q, &nbsp; &phi;(n) = (p-1)(q-1), &nbsp; e&middot;d &equiv; 1 (mod &phi;(n)), &nbsp; C = M^e mod n<br/>
          IEEE-754: (-1)^Sign &times; 2^(Exp - 127) &times; (1.Mantissa)
        </div>
      `,
      procedure: [
        'Select distinct primes p and q and encode integer message M to verify C^d mod n == M.',
        'Switch to IEEE-754 32-Bit Float Inspector and enter negative/fractional decimals to inspect Sign, 8-bit Biased Exponent, and 23-bit Mantissa.',
        'Log cryptographic parameters and binary hex representations.'
      ],
      references: [
        'William Stallings — Cryptography and Network Security.',
        'IIIT Hyderabad Cryptography & Computer Organization Virtual Labs.'
      ],
      contributors: [
        { name: 'Dept. of Computer Engineering', role: 'Security & Architecture', institute: 'ZCOER Pune' }
      ]
    },
    'biotech-kinetics': {
      id: 'biotech-kinetics',
      title: 'Michaelis-Menten Enzyme Kinetics & Microbial Logistic Growth',
      deptId: 'bio',
      department: 'Biotechnology & Biomedical Engineering',
      labName: 'Biochemistry & Bioprocess Simulation Lab',
      simModule: 'biotechKinetics',
      difficulty: 'Beginner to Intermediate',
      duration: '30 mins',
      aim: 'To evaluate catalytic enzyme saturation velocity V0 across substrate [S], verify Michaelis constant Km = [S] at Vmax/2, and model sigmoid logistic microbial population dynamics.',
      theory: `
        <h3>Michaelis-Menten &amp; Logistic Equations</h3>
        <div class="formula-box">
          V_0 = (V_max &middot; [S]) / (K_m + [S]) &nbsp;|&nbsp; N(t) = K / (1 + ((K-N_0)/N_0)e^(-rt))
        </div>
      `,
      procedure: [
        'Adjust V_max, K_m, and Substrate [S] to observe saturation behavior and Lineweaver-Burk 1/V0 values.',
        'Switch to Microbial Growth Curve to vary intrinsic rate r, inoculum N0, and carrying capacity K.',
        'Record reaction rates and doubling times directly into your lab report.'
      ],
      references: [
        'Lehninger Principles of Biochemistry.',
        'Amrita Vishwa Vidyapeetham & IIT Roorkee Biotech Virtual Labs.'
      ],
      contributors: [
        { name: 'Biotechnology Virtual Labs Consortium', role: 'Bioprocess Simulation', institute: 'ZCOER Pune' }
      ]
    },
    'kirchhoff-kcl-kvl': {
      id: 'kirchhoff-kcl-kvl',
      title: "Kirchhoff's Laws (KCL & KVL), Wheatstone Bridge & Thevenin Lab",
      deptId: 'elec',
      department: 'Electrical & Electronics Engineering',
      labName: 'Basic Electrical Circuits & Network Theorems Lab',
      simModule: 'kirchhoffLab',
      difficulty: 'Beginner to Intermediate',
      duration: '35 mins',
      aim: "To verify Kirchhoff's Current Law (Sum I = 0 at a node) and Kirchhoff's Voltage Law (Sum V = 0 around closed loops), balance a Wheatstone bridge, and demonstrate Thevenin Maximum Power Transfer.",
      theory: `
        <h3>Kirchhoff's Laws &amp; Network Theorems</h3>
        <div class="formula-box">
          KCL: &Sigma; I_entering = &Sigma; I_leaving &rArr; (V_s1 - V_A)/R1 + (V_s2 - V_A)/R3 = V_A / R2<br/>
          KVL: &Sigma; V_loop = 0 &nbsp;|&nbsp; Wheatstone Null: R1/R2 = R3/R_x &nbsp;|&nbsp; Max Power: R_L = R_th
        </div>
      `,
      procedure: [
        'In KVL & KCL mode, vary sources Vs1, Vs2 and branch resistors R1, R2, R3 while inspecting branch arrows and algebraic sums.',
        'Switch to Wheatstone Bridge mode and tune decade resistor R3 until galvanometer needle Ig nulls at 0 mA.',
        'Switch to Thevenin Max Power mode and sweep load RL until RL == Rth to confirm 50% efficiency and Pmax peak.'
      ],
      references: [
        'Alexander & Sadiku — Fundamentals of Electric Circuits.',
        'IIT Kharagpur Analog Signals, Network and Measurement Virtual Lab.'
      ],
      contributors: [
        { name: 'Depts. of Electrical & E&TC Engg.', role: 'Network Theory', institute: 'ZCOER Pune' }
      ]
    }
  };
})(window);
