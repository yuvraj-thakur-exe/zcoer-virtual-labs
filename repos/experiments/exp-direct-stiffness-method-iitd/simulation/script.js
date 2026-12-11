(() => {
  const model = { data: {}, values: {}, misses: {} };
  const stages = [...document.querySelectorAll('.stage')];
  const dataDefaults = { w:20, Lbc:4, Lab:5, Lcd:5, Ic:2, Ib:1 };
  const byField = (name) => document.querySelector(`[data-field="${name}"]`);
  const fmt = (n, places = 2) => {
    const value = Math.abs(n) < .5 * 10 ** -places ? 0 : Number(n);
    return value.toFixed(places).replace(/\.00$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
  };
  const fields = (names) => names.map(name => [name, byField(name).value.trim()]);

  function fitSimulation() {
    const scale = Math.min(1, (window.innerWidth - 32) / 800, (window.innerHeight - 32) / 600);
    const safeScale = Math.max(.35, scale);
    document.getElementById('simulation').style.setProperty('--scale', safeScale);
    document.querySelector('.simulation').style.transform = `scale(${safeScale})`;
    document.getElementById('simulationWrap').style.width = `${800 * safeScale}px`;
    document.getElementById('simulationWrap').style.height = `${600 * safeScale}px`;
  }
  window.addEventListener('resize', fitSimulation);
  fitSimulation();

  function goTo(index) {
    stages.forEach((stage, i) => stage.classList.toggle('active', i === index));
    const labels = ['Welcome','Frame','Data','FEM','Stiffness','Distribution','Final moments','Reactions','Complete'];
    document.getElementById('progressLabel').textContent = labels[index];
    document.getElementById('progressCount').textContent = index ? `${index} / 8` : 'Start';
    document.getElementById('progressFill').style.width = `${index * 12.5}%`;
    const content = stages[index]?.querySelector('.stage-content');
    if (content) content.scrollTop = 0;
  }
  document.querySelector('[data-start]').addEventListener('click', () => goTo(1));
  document.querySelectorAll('[data-next]').forEach(button => button.addEventListener('click', () => goTo(Number(button.dataset.next))));
  document.querySelector('[data-restart]').addEventListener('click', () => location.reload());

  document.getElementById('bringFrame').addEventListener('click', () => {
    document.getElementById('frameFigure').classList.remove('is-hidden');
    document.getElementById('bringFrame').classList.add('is-hidden');
    document.querySelector('#stage1 .next-button').classList.remove('is-hidden');
  });

  function feedback(name, message, ok = false) {
    const out = document.querySelector(`[data-feedback="${name}"]`);
    out.innerHTML = message;
    out.classList.toggle('warning', !ok);
    out.classList.toggle('correct', ok);
  }
  function promptMissing(name, entries) {
    const empty = entries.filter(([, value]) => value === '').map(([field]) => field);
    if (!empty.length) return false;
    feedback(name, `Fill every field before calculating. Missing: <b>${empty.join(', ')}</b>.`);
    return true;
  }
  function readEntries(name, entries) {
    if (promptMissing(name, entries)) return null;
    const invalid = entries.filter(([field, value]) => !/^[+-]?\d+(?:\.\d{1,2})?$/.test(value));
    if (invalid.length) {
      feedback(name, `Enter no more than two decimal places in: <b>${invalid.map(([field]) => field).join(', ')}</b>.`);
      return null;
    }
    return entries.map(([, value]) => Number(value));
  }
  function check(name, names, expected, firstHint, exactWork, success, next, onSuccess) {
    const actual = readEntries(name, fields(names));
    if (!actual) return;
    const correct = actual.every((value, i) => Math.abs(value - expected[i]) <= .011);
    if (!correct) {
      model.misses[name] = (model.misses[name] || 0) + 1;
      const message = model.misses[name] === 1
        ? `<b>Suggestion:</b> ${firstHint}`
        : `<b>Worked answer:</b> ${exactWork()}`;
      feedback(name, message);
      return;
    }
    model.misses[name] = 0;
    if (onSuccess) onSuccess();
    feedback(name, success, true);
    const active = stages.find(stage => stage.classList.contains('active'));
    active.querySelector('.calculate-button').classList.add('is-hidden');
    active.querySelector('.next-button').classList.remove('is-hidden');
  }

  document.querySelector('[data-calculate="data"]').addEventListener('click', () => {
    const names = Object.keys(dataDefaults);
    const actual = readEntries('data', fields(names));
    if (!actual) return;
    const invalid = names.filter((name, i) => actual[i] <= 0);
    if (invalid.length) {
      feedback('data', `All loads, lengths, and inertia ratios must be greater than zero: <b>${invalid.join(', ')}</b>.`);
      return;
    }
    const correct = names.every((name, i) => Math.abs(actual[i] - dataDefaults[name]) <= .001);
    if (!correct) {
      model.misses.data = (model.misses.data || 0) + 1;
      const exact = names.map(name => `${name} = ${dataDefaults[name]}`).join('; ');
      feedback('data', model.misses.data === 1
        ? '<b>Suggestion:</b> Read the 20 kN/m label, both 5 m column labels, the 4 m beam label, and the 2I/I annotations on the diagram.'
        : `<b>Worked answer:</b> Read the diagram directly: ${exact}.`);
      return;
    }
    model.data = Object.fromEntries(names.map((name, i) => [name, actual[i]]));
    model.values = calculateFrame();
    feedback('data', 'Frame data confirmed. Continue to calculate the member fixed-end moments.', true);
    markCorrect('data');
  });

  function markCorrect(stageName) {
    const active = stages.find(stage => stage.classList.contains('active'));
    active.querySelector('.calculate-button').classList.add('is-hidden');
    active.querySelector('.next-button').classList.remove('is-hidden');
  }

  function calculateFrame() {
    const d = model.data;
    const fem = { AB:0, BA:0, BC:d.w * d.Lbc ** 2 / 12, CB:-d.w * d.Lbc ** 2 / 12, CD:0, DC:0 };
    const k = { BA:4*d.Ic / d.Lab, BC:2*d.Ib / d.Lbc, CB:2*d.Ib / d.Lbc, CD:4*d.Ic / d.Lcd };
    const sumB = k.BA + k.BC, sumC = k.CB + k.CD;
    const df = { BA:k.BA / sumB, BC:k.BC / sumB, CB:k.CB / sumC, CD:k.CD / sumC };
    return { fem, k, sumB, sumC, df };
  }

  document.querySelector('[data-calculate="fem"]').addEventListener('click', () => {
    const names = ['femAB','femBA','femBC','femCB','femCD','femDC'];
    const v = model.values, d = model.data;
    const exp = [v.fem.AB,v.fem.BA,v.fem.BC,v.fem.CB,v.fem.CD,v.fem.DC];
    check('fem', names, exp,
      'The columns AB and CD are unloaded. On BC, use equal and opposite end moments ±wL²/12.',
      () => `M<sup>F</sup><sub>BC</sub> = +${fmt(d.w)}×${fmt(d.Lbc)}²/12 = +${fmt(v.fem.BC)} kN·m; M<sup>F</sup><sub>CB</sub> = −${fmt(d.w)}×${fmt(d.Lbc)}²/12 = ${fmt(v.fem.CB)} kN·m. All four column FEMs are 0.`,
      'Correct. The loaded beam has equal and opposite fixed-end moments; both unloaded columns have zero FEM.', '4');
  });

  document.querySelector('[data-next="4"]').addEventListener('click', () => {
    const v = model.values;
    for (const key of ['kBA','kBC','kCB','kCD','sumB','sumC']) {
      const value = key.startsWith('k') ? v.k[key.slice(1)] : v[key];
      document.querySelector(`[data-calc="${key}"]`).textContent = `${fmt(value,4)} EI`;
    }
    goTo(4);
  });

  document.querySelector('[data-calculate="df"]').addEventListener('click', () => {
    const v = model.values;
    const names = ['dfBA','dfBC','dfCB','dfCD'];
    check('df', names, [v.df.BA,v.df.BC,v.df.CB,v.df.CD],
      'Use DF = member stiffness / total stiffness at that joint. The two factors at each joint must add to 1.',
      () => `At B: K<sub>BA</sub> = 4EI<sub>c</sub>/L = ${fmt(v.k.BA,4)}EI; K′<sub>BC</sub> = 2EI<sub>b</sub>/L = ${fmt(v.k.BC,4)}EI. ΣK′ = ${fmt(v.sumB,4)}EI. DF<sub>BA</sub> = ${fmt(v.k.BA,4)}/${fmt(v.sumB,4)} = ${fmt(v.df.BA)}; DF′<sub>BC</sub> = ${fmt(v.k.BC,4)}/${fmt(v.sumB,4)} = ${fmt(v.df.BC)}. By symmetry, C has the same factors.`,
      `Correct. The factors sum to 1 at B and at C.`, '5');
  });

  function runDistribution() {
    const v = model.values;
    const unB=v.fem.BC, unC=v.fem.CB;
    const dBA=-unB*v.df.BA, dBC=-unB*v.df.BC;
    const dCB=-unC*v.df.CB, dCD=-unC*v.df.CD;
    const dist={AB:0,BA:dBA,BC:dBC,CB:dCB,CD:dCD,DC:0};
    const co={AB:.5*dBA,BA:0,BC:0,CB:0,CD:0,DC:.5*dCD};
    const final={AB:co.AB,BA:dBA,BC:v.fem.BC+dBC,CB:v.fem.CB+dCB,CD:dCD,DC:co.DC};
    const rows=[
      {cycle:'—',joint:'B',un:unB,first:dBA,second:dBC,carry:`A (fixed column): ${fmt(co.AB)}; beam symmetry used`},
      {cycle:'—',joint:'C',un:unC,first:dCB,second:dCD,carry:`D (fixed column): ${fmt(co.DC)}; beam symmetry used`}
    ];
    return { rows, final, dist, co };
  }
  function drawDistributionLedger() {
    const result = model.values.iterations;
    document.getElementById('distributionRows').innerHTML = result.rows.map(row => `<tr><td>${row.cycle}</td><th>${row.joint}</th><td>${fmt(row.un,4)}</td><td>${fmt(row.first,4)}</td><td>${fmt(row.second,4)}</td><td>${row.carry}</td></tr>`).join('');
  }

  document.querySelector('[data-calculate="distribution"]').addEventListener('click', () => {
    const v = model.values;
    const result = runDistribution();
    v.iterations = result;
    const firstB = result.rows[0], firstC = result.rows[1];
    check('distribution', ['firstBA','firstBC','firstCB','firstCD'],
      [firstB.first,firstB.second,firstC.first,firstC.second],
      'Use the modified distribution factors at both joints. The beam stiffness already incorporates θC = −θB; only the fixed-ended columns use the 0.5 carry-over factor.',
      () => `At B, ΣM = ${fmt(firstB.un)}; balance = ${fmt(-firstB.un)}. D<sub>BA</sub> = −${fmt(firstB.un)}×${fmt(v.df.BA)} = ${fmt(firstB.first)}; D<sub>BC</sub> = −${fmt(firstB.un)}×${fmt(v.df.BC)} = ${fmt(firstB.second)}. Column carry-over to A = 0.5×${fmt(firstB.first)} = ${fmt(.5*firstB.first)}. At C, ΣM = ${fmt(firstC.un)}; D<sub>CB</sub> = −${fmt(firstC.un)}×${fmt(v.df.CB)} = ${fmt(firstC.first)}; D<sub>CD</sub> = −${fmt(firstC.un)}×${fmt(v.df.CD)} = ${fmt(firstC.second)}.`,
      'Correct. Symmetry-modified stiffness balances both joints directly; the columns carry half their joint-end moments to the fixed supports.', '6', drawDistributionLedger);
  });

  function showFinalWorking() {
    const v = model.values, it = v.iterations;
    const names = ['AB','BA','BC','CB','CD','DC'];
    const label = { AB:'MAB',BA:'MBA',BC:'MBC',CB:'MCB',CD:'MCD',DC:'MDC' };
    const table = `<table><thead><tr><th>Member end</th>${names.map(n => `<th>${label[n]}</th>`).join('')}</tr></thead><tbody><tr><th>Fixed-end moment</th>${names.map(n => `<td>${fmt(v.fem[n])}</td>`).join('')}</tr><tr><th>Σ distributed moments</th>${names.map(n => `<td>${fmt(it.dist[n])}</td>`).join('')}</tr><tr><th>Σ carry-over moments</th>${names.map(n => `<td>${fmt(it.co[n])}</td>`).join('')}</tr><tr><th>Final end moment (kN·m)</th>${names.map(n => `<td><b>${fmt(it.final[n])}</b></td>`).join('')}</tr></tbody></table>`;
    const el = document.getElementById('finalWork');
    el.innerHTML = table;
    el.hidden = false;
  }
  document.querySelector('[data-calculate="final"]').addEventListener('click', () => {
    const it = model.values.iterations;
    const names = ['finalAB','finalBA','finalBC','finalCB','finalCD','finalDC'];
    const expected = ['AB','BA','BC','CB','CD','DC'].map(end => it.final[end]);
    check('final', names, expected,
      'For each end, add its fixed-end moment, every distribution applied at that end, and every carry-over arriving there.',
      () => `M<sub>end,final</sub> = FEM + Σdistribution + Σcarry-over. For example M<sub>AB</sub> = 0 + 0 + ${fmt(it.co.AB)} = ${fmt(it.final.AB)}; M<sub>BC</sub> = ${fmt(model.values.fem.BC)} + ${fmt(it.dist.BC)} + ${fmt(it.co.BC)} = ${fmt(it.final.BC)}. Apply the same sum to BA, CB, CD, and DC; joint sums BA+BC and CB+CD are zero.`,
      'Correct. The algebraic end-moment sums are balanced at B and C.', '7', showFinalWorking);
  });

  document.querySelector('[data-calculate="reactions"]').addEventListener('click', () => {
    const d = model.data, it = model.values.iterations;
    const vertical = d.w * d.Lbc / 2;
    const horizontalLeft = (Math.abs(it.final.AB) + Math.abs(it.final.BA)) / d.Lab;
    const horizontalRight = (Math.abs(it.final.CD) + Math.abs(it.final.DC)) / d.Lcd;
    const horizontal = (horizontalLeft + horizontalRight) / 2;
    model.values.reactions = { vertical, horizontal, horizontalLeft, horizontalRight };
    check('reactions', ['reactionA','reactionD','reactionH'], [vertical,vertical,horizontal],
      'The UDL is symmetric, so each column supports half of wL. Find horizontal shear from the sum of the end-moment magnitudes divided by column height.',
      () => `V<sub>A</sub> = V<sub>D</sub> = ${fmt(d.w)}×${fmt(d.Lbc)}/2 = ${fmt(vertical)} kN upward. |H<sub>A</sub>| = (|${fmt(it.final.AB)}|+|${fmt(it.final.BA)}|)/${fmt(d.Lab)} = ${fmt(horizontalLeft)} kN; |H<sub>D</sub>| = (|${fmt(it.final.CD)}|+|${fmt(it.final.DC)}|)/${fmt(d.Lcd)} = ${fmt(horizontalRight)} kN. The horizontal reactions act oppositely, so their resultant is zero.`,
      'Correct. Vertical load is shared equally; the two horizontal support reactions are equal and opposite.', '8', renderCompletion);
  });

  function renderCompletion() {
    const v = model.values, it = v.iterations, r = v.reactions, d = model.data;
    drawFrameDiagram('sfd');
    document.getElementById('completionSummary').innerHTML = `<span>V<sub>A</sub> = ${fmt(r.vertical)} kN ↑</span><span>V<sub>D</sub> = ${fmt(r.vertical)} kN ↑</span><span>H<sub>A</sub> = ${fmt(r.horizontal)} kN ←</span><span>H<sub>D</sub> = ${fmt(r.horizontal)} kN →</span><span>ΣV = ${fmt(2*r.vertical)} kN = wL</span>`;
    document.querySelectorAll('[data-diagram]').forEach(button => button.addEventListener('click', () => {
      document.querySelectorAll('[data-diagram]').forEach(tab => {
        const selected = tab === button;
        tab.classList.toggle('selected', selected);
        tab.setAttribute('aria-selected', String(selected));
      });
      drawFrameDiagram(button.dataset.diagram);
    }));
  }

  function drawFrameDiagram(type) {
    const d = model.data, it = model.values.iterations;
    const isSfd = type === 'sfd';
    const svg = [];
    const text = (x,y,value,cls='lab',anchor='middle') => svg.push(`<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${value}</text>`);
    const xA=190,xB=190,xC=810,xD=810,yTop=195,yBase=400;
    const v=d.w*d.Lbc/2, h=model.values.reactions.horizontal, m=Math.abs(it.final.BC), scale=isSfd?2.15:2.45;
    svg.push(`<svg viewBox="0 0 1000 500" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Whole frame ${isSfd?'shear force':'bending moment'} diagram"><style>.ttl{font:700 18px Arial;fill:#24383c}.sub{font:12px Arial;fill:#526466}.lab{font:700 13px Arial;fill:#24383c}.val{font:700 14px Arial;fill:#9b422b}.small{font:12px Arial;fill:#526466}.frame{stroke:#526c70;stroke-width:7;fill:none;stroke-linecap:square}.base{stroke:#748583;stroke-width:2}.axis{stroke:#9aa9a7;stroke-width:1.4;stroke-dasharray:5 5}.plot{stroke:#176d68;stroke-width:5;fill:none;stroke-linejoin:round;stroke-linecap:round}.area{fill:#77b5a5;fill-opacity:.32}.moment{stroke:#b95032;stroke-width:5;fill:none;stroke-linejoin:round;stroke-linecap:round}.marea{fill:#e6a27e;fill-opacity:.3}</style><rect width="1000" height="500" fill="#fff"/>`);
    text(28,30,isSfd?'WHOLE-FRAME SHEAR FORCE DIAGRAM':'WHOLE-FRAME BENDING MOMENT DIAGRAM','ttl','start');
    text(28,51,isSfd?'Member-local shears are drawn adjacent to each frame member.':'Internal section moments are plotted relative to each member axis.','sub','start');
    svg.push(`<path d="M ${xA} ${yBase} V ${yTop} H ${xC} V ${yBase}" class="frame"/><path d="M ${xA-34} ${yBase+7}h68 M ${xA-27} ${yBase+14}h54 M ${xC-34} ${yBase+7}h68 M ${xC-27} ${yBase+14}h54" class="base"/>`);
    text(xA-12,yBase+35,'A','lab');text(xB-12,yTop-15,'B','lab');text(xC+13,yTop-15,'C','lab');text(xD+13,yBase+35,'D','lab');
    if(isSfd){
      const y1=yTop-v*scale,y2=yTop+v*scale,xPlotL=xA-h*4.3,xPlotR=xC+h*4.3;
      svg.push(`<line x1="${xB}" y1="${yTop}" x2="${xC}" y2="${yTop}" class="axis"/><path d="M ${xB} ${yTop} L ${xB} ${y1} L ${xC} ${y2} L ${xC} ${yTop} Z" class="area"/><path d="M ${xB} ${y1} L ${xC} ${y2}" class="plot"/>`);
      svg.push(`<line x1="${xA}" y1="${yBase}" x2="${xA}" y2="${yTop}" class="axis"/><path d="M ${xA} ${yBase} L ${xPlotL} ${yBase} L ${xPlotL} ${yTop} L ${xA} ${yTop} Z" class="area"/><line x1="${xPlotL}" y1="${yBase}" x2="${xPlotL}" y2="${yTop}" class="plot"/>`);
      svg.push(`<line x1="${xC}" y1="${yTop}" x2="${xC}" y2="${yBase}" class="axis"/><path d="M ${xC} ${yTop} L ${xPlotR} ${yTop} L ${xPlotR} ${yBase} L ${xC} ${yBase} Z" class="area"/><line x1="${xPlotR}" y1="${yTop}" x2="${xPlotR}" y2="${yBase}" class="plot"/>`);
      text(xB-8,y1-11,`+${fmt(v)} kN`,'val','end');text(xC+8,y2+18,`−${fmt(v)} kN`,'val','start');text((xB+xC)/2,yTop+24,'V = 0','small');
      text(xPlotL-8,(yBase+yTop)/2,`−${fmt(h)} kN`,'val','end');text(xPlotR+8,(yBase+yTop)/2,`+${fmt(h)} kN`,'val','start');
      text(500,478,`Beam: linear shear under w = ${fmt(d.w)} kN/m  ·  Columns: constant horizontal shear`,'small');
    }else{
      const factor=3.15, leftA=-it.final.AB,leftB=it.final.BA,rightC=-it.final.CD,rightD=it.final.DC;
      const xLA=xA+leftA*factor,xLB=xA+leftB*factor,xRC=xC+rightC*factor,xRD=xC+rightD*factor;
      svg.push(`<line x1="${xA}" y1="${yBase}" x2="${xA}" y2="${yTop}" class="axis"/><path d="M ${xA} ${yBase} L ${xLA} ${yBase} L ${xLB} ${yTop} L ${xA} ${yTop} Z" class="marea"/><path d="M ${xLA} ${yBase} L ${xLB} ${yTop}" class="moment"/>`);
      svg.push(`<line x1="${xC}" y1="${yTop}" x2="${xC}" y2="${yBase}" class="axis"/><path d="M ${xC} ${yTop} L ${xRC} ${yTop} L ${xRD} ${yBase} L ${xC} ${yBase} Z" class="marea"/><path d="M ${xRC} ${yTop} L ${xRD} ${yBase}" class="moment"/>`);
      text(xLA-8,yBase-8,`${fmt(leftA)}`,'val','end');text(xLB-8,yTop+18,`${fmt(leftB)}`,'val','end');text(xRC+8,yTop+18,`${fmt(rightC)}`,'val','start');text(xRD+8,yBase-8,`${fmt(rightD)}`,'val','start');
      const pts=[];for(let j=0;j<=80;j++){const t=j/80,x=t*d.Lbc,M=-m+(d.w*d.Lbc/2)*x-(d.w*x*x/2);pts.push([xB+t*(xC-xB),yTop-M*factor]);}
      svg.push(`<line x1="${xB}" y1="${yTop}" x2="${xC}" y2="${yTop}" class="axis"/><path d="M ${xB} ${yTop} L ${pts.map(p=>p.join(' ')).join(' L ')} L ${xC} ${yTop} Z" class="marea"/><path d="${pts.map((p,i)=>`${i?'L':'M'} ${p.join(' ')}`).join(' ')}" class="moment"/>`);
      const max=-m+d.w*d.Lbc*d.Lbc/8; text(xB-9,yTop+m*factor+19,`−${fmt(m)} kN·m`,'val','end');text(xC+9,yTop+m*factor+19,`−${fmt(m)} kN·m`,'val','start');text(500,yTop-max*factor-10,`+${fmt(max)} kN·m at midspan`,'val');
      text(500,478,'Columns: linear moment variation  ·  Beam: parabolic moment under uniform load','small');
    }
    svg.push('</svg>');
    document.getElementById('diagramCanvas').innerHTML=svg.join('');
    document.getElementById('diagramCaption').textContent = isSfd
      ? 'SFD · One frame-wide view. Beam shear decreases linearly from +wL/2 at B to −wL/2 at C; columns have constant, opposite horizontal shears.'
      : 'BMD · One frame-wide view. Column moments vary linearly; the loaded beam has a parabolic curve with its positive maximum at midspan.';
  }

  Object.entries(dataDefaults).forEach(([name, value]) => { byField(name).value = value; });
  goTo(0);
})();
