'use strict';

const root = document.querySelector('#lab');
const svgNS = 'http://www.w3.org/2000/svg';

function el(tag, text = '', attrs = {}) {
  const node = document.createElement(tag);
  if (text !== '') node.textContent = text;
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

function s(tag, attrs = {}, text = '') {
  const node = document.createElementNS(svgNS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text !== '') node.textContent = text;
  return node;
}

function btn(text, onClick, attrs = {}) {
  const b = el('button', text, { type: 'button', ...attrs });
  b.addEventListener('click', onClick);
  return b;
}

function sel(options, onChange) {
  const control = el('select');
  for (const [value, text] of options) control.append(el('option', text, { value }));
  control.addEventListener('change', () => onChange(control.value));
  return control;
}

function lbl(text, control) {
  const w = el('label');
  w.append(document.createTextNode(text), control);
  return w;
}

function panel(title) {
  const settings = el('div', '', { class: 'controls' });
  const controls = el('div', '', { class: 'controls' });
  const visual = el('div');
  const status = el('p', '', { role: 'status' });
  root.replaceChildren(el('h1', title), settings, controls, visual, status);
  return { settings, controls, visual, status };
}

function setQueueNotation(node, text) {
  const parts = text.split(/([LW])_Q/);
  node.replaceChildren(...parts.map((part, i) => {
    if (i % 2 === 0) return part;
    const symbol = el('i', part);
    symbol.append(el('sub', 'Q'));
    return symbol;
  }));
}

function metricGrid(items) {
  const grid = el('div', '', { class: 'metrics' });
  for (const [name, val, cls = ''] of items) {
    const card = el('div', '', { class: 'metric' + (cls ? ' ' + cls : '') });
    const label = el('span');
    setQueueNotation(label, name);
    card.append(label, el('strong', val));
    grid.append(card);
  }
  return grid;
}

function fmt(x, d = 4) {
  return Number.isFinite(x) ? Number(x).toFixed(d).replace(/\.?0+$/, m => (m.startsWith('.') ? '' : m)) : '∞';
}

/* ---------------- 1. 0.618 Golden Section Search ---------------- */
function golden() {
  const view = panel('0.618 黄金分割法区间收缩模拟器');
  const tau = (Math.sqrt(5) - 1) / 2;
  const presets = {
    quad: { name: '例 1：f(x) = x² - x - 1，[-1, 1]', a: -1, b: 1, f: x => x * x - x - 1, trueX: 0.5, d: 3 },
    cubic: { name: '例 2：f(x) = x³ - 2x + 1，[0, 3]', a: 0, b: 3, f: x => x * x * x - 2 * x + 1, trueX: Math.sqrt(2 / 3), d: 4 }
  };

  let curKey = 'quad';
  let steps = [];
  let idx = 0;
  let timer = null;

  function buildSteps(key) {
    const cfg = presets[key];
    let a = cfg.a, b = cfg.b;
    let p = a + (1 - tau) * (b - a);
    let q = a + tau * (b - a);
    const list = [];
    for (let k = 0; k <= 8; k++) {
      const fp = cfg.f(p), fq = cfg.f(q);
      const keepLeft = fp <= fq;
      list.push({ k, a, b, p, q, fp, fq, keepLeft, reused: k === 0 ? 'none' : (list[k - 1].keepLeft ? 'q' : 'p') });
      if (keepLeft) {
        b = q;
        q = p;
        p = a + (1 - tau) * (b - a);
      } else {
        a = p;
        p = q;
        q = a + tau * (b - a);
      }
    }
    return list;
  }

  const presetSelect = sel(Object.entries(presets).map(([k, v]) => [k, v.name]), v => {
    stopPlay();
    curKey = v;
    steps = buildSteps(curKey);
    idx = 0;
    render();
  });
  view.settings.append(lbl('选择题目', presetSelect));

  const prevBtn = btn('上一步', () => { stopPlay(); if (idx > 0) { idx--; render(); } });
  const nextBtn = btn('下一步', () => { stopPlay(); if (idx < steps.length - 1) { idx++; render(); } });
  const playBtn = btn('自动播放', () => {
    if (timer) { stopPlay(); render(); return; }
    if (idx >= steps.length - 1) idx = 0;
    timer = setInterval(() => {
      if (idx < steps.length - 1) { idx++; render(); } else { stopPlay(); render(); }
    }, 950);
    render();
  });
  const resetBtn = btn('重置', () => { stopPlay(); idx = 0; render(); });
  view.controls.append(prevBtn, nextBtn, playBtn, resetBtn);

  function stopPlay() { if (timer) { clearInterval(timer); timer = null; } }

  function render() {
    const cfg = presets[curKey];
    const st = steps[idx];
    prevBtn.disabled = idx === 0;
    nextBtn.disabled = idx === steps.length - 1;
    playBtn.textContent = timer ? '暂停' : '自动播放';

    const W = 600, H = 195, padL = 44, padR = 20, padT = 18, padB = 30;
    const x0 = cfg.a, x1 = cfg.b;
    let yMin = Infinity, yMax = -Infinity;
    const samples = [];
    for (let i = 0; i <= 120; i++) {
      const x = x0 + (x1 - x0) * (i / 120);
      const y = cfg.f(x);
      samples.push([x, y]);
      if (y < yMin) yMin = y;
      if (y > yMax) yMax = y;
    }
    const ySpan = Math.max(0.5, yMax - yMin);
    yMin -= ySpan * 0.12;
    yMax += ySpan * 0.12;

    const sx = x => padL + ((x - x0) / (x1 - x0)) * (W - padL - padR);
    const sy = y => padT + ((yMax - y) / (yMax - yMin)) * (H - padT - padB);

    const chart = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'plot', role: 'img', 'aria-label': '0.618法区间收缩图' });

    // Active bracket highlight
    chart.append(s('rect', {
      x: sx(st.a), y: padT, width: Math.max(2, sx(st.b) - sx(st.a)), height: H - padT - padB,
      fill: 'var(--selected)', opacity: 0.72
    }));

    // Axes
    chart.append(s('line', { x1: padL, y1: H - padB, x2: W - padR, y2: H - padB, class: 'axis' }));
    chart.append(s('line', { x1: padL, y1: padT, x2: padL, y2: H - padB, class: 'axis' }));

    // Curve
    const dPath = samples.map(([x, y], i) => (i ? 'L' : 'M') + sx(x).toFixed(1) + ' ' + sy(y).toFixed(1)).join(' ');
    chart.append(s('path', { d: dPath, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.5 }));

    // Endpoints a_k, b_k
    for (const [val, name] of [[st.a, 'a'], [st.b, 'b']]) {
      const px = sx(val);
      chart.append(s('line', { x1: px, y1: padT, x2: px, y2: H - padB, stroke: 'var(--muted)', 'stroke-dasharray': '4 3', 'stroke-width': 1.2 }));
      chart.append(s('text', { x: px, y: H - 10, 'text-anchor': 'middle', 'font-size': 11 }, `${name}${st.k}`));
    }

    // Trial points p_k, q_k
    for (const [val, fval, name, isReused] of [
      [st.p, st.fp, 'p', st.reused === 'p'],
      [st.q, st.fq, 'q', st.reused === 'q']
    ]) {
      const px = sx(val), py = sy(fval);
      const color = isReused ? 'var(--b)' : 'var(--e)';
      chart.append(s('line', { x1: px, y1: py, x2: px, y2: H - padB, stroke: color, 'stroke-width': 1.4, 'stroke-dasharray': '2 2' }));
      chart.append(s('circle', { cx: px, cy: py, r: 5, fill: color }));
      chart.append(s('text', { x: px, y: py - 9, 'text-anchor': 'middle', 'font-size': 11.5, fill: color, 'font-weight': 700 },
        `${name}${st.k}${isReused ? '(复用)' : ''}`));
    }

    // True optimum marker
    chart.append(s('circle', { cx: sx(cfg.trueX), cy: sy(cfg.f(cfg.trueX)), r: 3.5, fill: 'var(--c)' }));

    const cards = metricGrid([
      [`当前步数 k`, `${st.k}`],
      [`a_${st.k}`, st.a.toFixed(cfg.d)],
      [`p_${st.k}`, st.p.toFixed(cfg.d), st.reused === 'p' ? 'ok' : ''],
      [`q_${st.k}`, st.q.toFixed(cfg.d), st.reused === 'q' ? 'ok' : ''],
      [`b_${st.k}`, st.b.toFixed(cfg.d)],
      [`区间长度`, (st.b - st.a).toFixed(cfg.d)]
    ]);

    view.visual.replaceChildren(chart, cards);
    view.status.textContent =
      `第 ${st.k} 步：f(p${st.k}) = ${st.fp.toFixed(4)}，f(q${st.k}) = ${st.fq.toFixed(4)} → ` +
      (st.keepLeft ? `f(p) ≤ f(q)，扔掉右侧 (q${st.k}, b${st.k}]，下步复用 q${st.k + 1} = p${st.k}。`
        : `f(p) > f(q)，扔掉左侧 [a${st.k}, p${st.k})，下步复用 p${st.k + 1} = q${st.k}。`);
  }

  steps = buildSteps(curKey);
  render();
}

/* ---------------- 2. Steepest Descent vs Newton ---------------- */
function descent() {
  const view = panel('最速下降法 vs 牛顿法：二维等高线轨迹对比');
  let mode = 'both';
  let stepIdx = 0;
  let timer = null;

  // Function: f(x, y) = 0.5 * (x^2 + 6 * y^2), start (2.6, 1.3)
  const f = (x, y) => 0.5 * (x * x + 6 * y * y);
  const sdPath = [[2.6, 1.3]];
  for (let i = 0; i < 12; i++) {
    const [x, y] = sdPath[sdPath.length - 1];
    const gx = x, gy = 6 * y;
    // Exact line search for quadratic: alpha = (g^T g) / (g^T H g)
    const alpha = (gx * gx + gy * gy) / (gx * gx + 6 * gy * gy);
    sdPath.push([x - alpha * gx, y - alpha * gy]);
  }
  const ntPath = [[2.6, 1.3], [0, 0]];

  const modeSelect = sel([
    ['both', '同时对比（推荐）'],
    ['sd', '仅看最速下降法（锯齿）'],
    ['nt', '仅看牛顿法（一步直达）']
  ], v => { mode = v; render(); });
  view.settings.append(lbl('显示模式', modeSelect));

  const prevBtn = btn('上一步', () => { stopPlay(); if (stepIdx > 0) { stepIdx--; render(); } });
  const nextBtn = btn('下一步', () => { stopPlay(); if (stepIdx < sdPath.length - 1) { stepIdx++; render(); } });
  const playBtn = btn('自动播放', () => {
    if (timer) { stopPlay(); render(); return; }
    if (stepIdx >= sdPath.length - 1) stepIdx = 0;
    timer = setInterval(() => {
      if (stepIdx < sdPath.length - 1) { stepIdx++; render(); } else { stopPlay(); render(); }
    }, 650);
    render();
  });
  const resetBtn = btn('重置', () => { stopPlay(); stepIdx = 0; render(); });
  view.controls.append(prevBtn, nextBtn, playBtn, resetBtn);

  function stopPlay() { if (timer) { clearInterval(timer); timer = null; } }

  function render() {
    prevBtn.disabled = stepIdx === 0;
    nextBtn.disabled = stepIdx === sdPath.length - 1;
    playBtn.textContent = timer ? '暂停' : '自动播放';

    const W = 580, H = 215, cx = W / 2, cy = H / 2, scaleX = 80, scaleY = 58;
    const px = x => cx + x * scaleX;
    const py = y => cy - y * scaleY;

    const chart = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'plot', role: 'img', 'aria-label': '最速下降与牛顿法轨迹对比' });
    chart.append(s('line', { x1: 20, y1: cy, x2: W - 20, y2: cy, class: 'grid' }));
    chart.append(s('line', { x1: cx, y1: 12, x2: cx, y2: H - 12, class: 'grid' }));

    // Elliptical contours f(x,y) = c -> x^2/(2c) + y^2/(c/3) = 1
    for (const c of [0.2, 0.8, 2.0, 4.2, 7.5]) {
      const rx = Math.sqrt(2 * c) * scaleX;
      const ry = Math.sqrt(c / 3) * scaleY;
      chart.append(s('ellipse', { cx, cy, rx, ry, fill: 'none', stroke: 'var(--border)', 'stroke-width': 1.1 }));
    }

    // Optimum
    chart.append(s('circle', { cx, cy, r: 4.5, fill: 'var(--c)' }));
    chart.append(s('text', { x: cx - 10, y: cy + 16, 'font-size': 11 }, 'x*=(0,0)'));

    if (mode === 'both' || mode === 'sd') {
      const pts = sdPath.slice(0, stepIdx + 1);
      const d = pts.map(([x, y], i) => (i ? 'L' : 'M') + px(x).toFixed(1) + ' ' + py(y).toFixed(1)).join(' ');
      chart.append(s('path', { d, fill: 'none', stroke: 'var(--e)', 'stroke-width': 2.2 }));
      pts.forEach(([x, y], i) => {
        chart.append(s('circle', { cx: px(x), cy: py(y), r: i === stepIdx ? 5 : 3, fill: 'var(--e)' }));
      });
    }

    if (mode === 'both' || mode === 'nt') {
      const ntSteps = Math.min(stepIdx, 1);
      if (ntSteps >= 1) {
        chart.append(s('line', {
          x1: px(ntPath[0][0]), y1: py(ntPath[0][1]), x2: px(0), y2: py(0),
          stroke: 'var(--b)', 'stroke-width': 2.8, 'stroke-dasharray': '6 3'
        }));
      }
      chart.append(s('circle', { cx: px(ntPath[ntSteps][0]), cy: py(ntPath[ntSteps][1]), r: 5, fill: 'var(--b)' }));
    }

    const legend = el('div', '', { class: 'legend' });
    legend.innerHTML = '<span><i style="background:var(--e)"></i>最速下降法（精确线搜索）</span><span><i style="background:var(--b)"></i>牛顿法（利用 Hesse 曲率）</span>';

    const [sxv, syv] = sdPath[stepIdx];
    const [nxv, nyv] = ntPath[Math.min(stepIdx, 1)];
    const cards = metricGrid([
      ['当前迭代步 k', `${stepIdx}`],
      ['最速下降点', `(${sxv.toFixed(2)}, ${syv.toFixed(2)})`, 'warn'],
      ['最速下降 f(x)', f(sxv, syv).toFixed(4), 'warn'],
      ['牛顿法点', `(${nxv.toFixed(2)}, ${nyv.toFixed(2)})`, 'ok'],
      ['牛顿法 f(x)', f(nxv, nyv).toFixed(4), 'ok']
    ]);

    view.visual.replaceChildren(legend, chart, cards);
    view.status.textContent = stepIdx === 0
      ? '目标函数 f(x₁, x₂) = ½(x₁² + 6x₂²)，初始点 x⁽⁰⁾ = (2.6, 1.3)。点击「下一步」观察两种方法的差距。'
      : `第 ${stepIdx} 步：最速下降法因相邻搜索方向正交呈锯齿缓慢逼近；牛顿法在第 1 步即精确命中 (0, 0)！`;
  }
  render();
}

/* ---------------- 3. Least Squares Fitting ---------------- */
const linePoints = [[1, 2], [2, 5], [3, 7], [4, 11]];

function normalProduct() {
  const view = panel('点选结果中的任意一个数');
  const A = linePoints.map(([x]) => [1,x]);
  const AT = [0,1].map(j => A.map(row => row[j]));
  const y = linePoints.map(([,v]) => [v]);
  const equations = el('div','',{class:'np-equations'});
  equations.append(el('strong','代入 y = a + bx'));
  for(const [x,y] of linePoints){
    equations.append(el('span','('+x+', '+y+')'),el('span','→'),
      el('span','a + '+(x===1?'':x)+'b ≈ '+y));
  }
  const results = el('div','',{class:'np-line'});
  const factors = el('div','',{class:'np-line'});
  const hint = el('p');
  const overview = el('div','',{class:'np-overview'});
  overview.append(equations,results);
  view.visual.append(overview,hint,factors);
  function matrix(name,rows,make) {
    const group = el('div','',{class:'np-group'});
    const grid = el('div','',{class:'np-grid'});
    grid.style.gridTemplateColumns='repeat('+rows[0].length+',1fr)';
    rows.forEach((row,i)=>row.forEach((v,j)=>grid.append(make(v,i,j))));
    group.append(el('strong',name),grid);
    return group;
  }
  const entries=[];
  for(const [name,right] of [['A',A],['y',y]]) {
    const product='Aᵀ'+name;
    results.append(matrix(product,AT.map(row=>right[0].map((_,j)=>
      row.reduce((sum,v,k)=>sum+v*right[k][j],0))), (total,i,j)=>{
      const control=btn(String(total),()=>show(control,name,right,i,j,total),{
        'aria-label':product+' 第'+(i+1)+'行第'+(j+1)+'列，值为'+total
      });
      entries.push(control);
      return control;
    }));
  }
  function show(control,name,right,i,j,total){
    entries.forEach(b=>b.setAttribute('aria-pressed',String(b===control)));
    hint.textContent='取 Aᵀ 的第 '+(i+1)+' 行 × '+name+' 的第 '+(j+1)+' 列';
    factors.replaceChildren(
      matrix('Aᵀ',AT,(v,r)=>el('span',v,{class:r===i?'np-row':''})),
      el('strong','×'),
      matrix(name,right,(v,r,c)=>el('span',v,{class:c===j?'np-col':''})));
    const terms=AT[i].map((v,k)=>v+' × '+right[k][j]);
    view.status.textContent=terms.join(' + ')+' = '+total;
  }
  entries[3].click();
}

function lsq() {
  const view = panel('最小二乘拟合与残差平方和实验室');
  const datasets = {
    linear: {
      name: '例 1：一元直线拟合 y = a + bx',
      pts: linePoints,
      optA: -1, optB: 2.9, aRange: [-3, 1], bRange: [1.5, 4.0], isExp: false
    },
    exp: {
      name: '例 3：指数线性化 ln P = a₀ + Mx',
      pts: [[1, Math.log(7)], [2, Math.log(11)], [3, Math.log(17)], [4, Math.log(27)]],
      optA: 1.4969, optB: 0.4485, aRange: [0.5, 2.5], bRange: [0.1, 0.8], isExp: true
    }
  };

  let cur = 'linear';
  let aVal = -1, bVal = 2.9;

  const dsSelect = sel(Object.entries(datasets).map(([k, v]) => [k, v.name]), v => {
    cur = v;
    syncSliders(true);
    render();
  });
  const aSlider = el('input', '', { type: 'range', step: '0.01' });
  const bSlider = el('input', '', { type: 'range', step: '0.01' });
  const aOut = el('strong', '');
  const bOut = el('strong', '');
  const snapBtn = btn('回到正规方程最优解', () => { syncSliders(true); render(); });

  aSlider.addEventListener('input', () => { aVal = Number(aSlider.value); render(); });
  bSlider.addEventListener('input', () => { bVal = Number(bSlider.value); render(); });

  view.settings.append(lbl('选择数据', dsSelect), snapBtn);
  view.controls.append(lbl('截距 a ', aSlider), aOut, lbl('斜率 b ', bSlider), bOut);

  function syncSliders(toOpt) {
    const d = datasets[cur];
    aSlider.min = d.aRange[0]; aSlider.max = d.aRange[1];
    bSlider.min = d.bRange[0]; bSlider.max = d.bRange[1];
    if (toOpt) { aVal = d.optA; bVal = d.optB; }
    aSlider.value = aVal; bSlider.value = bVal;
  }

  function render() {
    const d = datasets[cur];
    aOut.textContent = aVal.toFixed(2);
    bOut.textContent = bVal.toFixed(2);

    const W = 580, H = 195, padL = 44, padR = 24, padT = 16, padB = 28;
    const xMin = 0.5, xMax = 5.2;
    const yVals = d.pts.map(p => p[1]);
    const yMin = Math.min(...yVals, aVal + bVal * 1) - 1;
    const yMax = Math.max(...yVals, aVal + bVal * 5) + 1;
    const sx = x => padL + ((x - xMin) / (xMax - xMin)) * (W - padL - padR);
    const sy = y => padT + ((yMax - y) / (yMax - yMin)) * (H - padT - padB);

    const chart = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'plot', role: 'img', 'aria-label': '最小二乘拟合与残差图' });
    chart.append(s('line', { x1: padL, y1: H - padB, x2: W - padR, y2: H - padB, class: 'axis' }));
    chart.append(s('line', { x1: padL, y1: padT, x2: padL, y2: H - padB, class: 'axis' }));

    // Optimal line (dashed)
    chart.append(s('line', {
      x1: sx(xMin), y1: sy(d.optA + d.optB * xMin), x2: sx(xMax), y2: sy(d.optA + d.optB * xMax),
      stroke: 'var(--b)', 'stroke-width': 1.6, 'stroke-dasharray': '5 4'
    }));

    // Current line
    chart.append(s('line', {
      x1: sx(xMin), y1: sy(aVal + bVal * xMin), x2: sx(xMax), y2: sy(aVal + bVal * xMax),
      stroke: 'var(--accent)', 'stroke-width': 2.5
    }));

    let sr = 0, optSr = 0;
    for (const [x, y] of d.pts) {
      const yh = aVal + bVal * x;
      const yOpt = d.optA + d.optB * x;
      sr += (y - yh) ** 2;
      optSr += (y - yOpt) ** 2;
      chart.append(s('line', { x1: sx(x), y1: sy(y), x2: sx(x), y2: sy(yh), stroke: 'var(--e)', 'stroke-width': 2.2 }));
      chart.append(s('circle', { cx: sx(x), cy: sy(y), r: 4.8, fill: 'var(--ink)' }));
    }

    const pred5 = d.isExp ? Math.exp(aVal + bVal * 5).toFixed(2) : (aVal + bVal * 5).toFixed(2);
    const isOpt = Math.abs(sr - optSr) < 1e-3;
    const cards = metricGrid([
      ['当前残差平方和 Sr', sr.toFixed(4), isOpt ? 'ok' : 'warn'],
      ['最优最小 Sr*', optSr.toFixed(4), 'ok'],
      [d.isExp ? 'x=5 预测值 P(5)' : 'x=5 预测值 y(5)', pred5]
    ]);

    view.visual.replaceChildren(chart, cards);
    view.status.textContent = isOpt
      ? '已达到正规方程 AᵀAθ = Aᵀy 的唯一最优解，残差平方和最小！试着拖动滑块，Sr 会立刻变大。'
      : `当前 Sr = ${sr.toFixed(4)} > 最优值 ${optSr.toFixed(4)}（绿色虚线为最优拟合直线）。`;
  }

  syncSliders(true);
  render();
}

/* ---------------- 4. Markov Chain Evolution ---------------- */
function markov() {
  const models = {
    beer: {
      labels: ['A', 'B', 'C', 'D'],
      pi0: [0.10, 0.35, 0.30, 0.25],
      P: [
        [0.95, 0.02, 0.02, 0.01],
        [0.30, 0.60, 0.06, 0.04],
        [0.20, 0.10, 0.70, 0.00],
        [0.20, 0.20, 0.10, 0.50]
      ],
    },
    eq3: {
      labels: ['状态 0', '状态 1', '状态 2'],
      pi0: [1, 0, 0],
      P: [
        [0.5, 0.25, 0.25],
        [0.5, 1 / 6, 1 / 3],
        [0.25, 1 / 6, 7 / 12]
      ],
      stationary: [0.4, 0.2, 0.4],
    },
    gambler: {
      labels: ['0(破产)', '1', '2', '3(获胜)'],
      pi0: [0, 0, 1, 0],
      P: [
        [1, 0, 0, 0],
        [0.5, 0, 0.5, 0],
        [0, 0.5, 0, 0.5],
        [0, 0, 0, 1]
      ],
    }
  };
  const key = new URLSearchParams(location.search).get('model');
  const game = key === 'gambler', steady = key === 'eq3';
  const model = game ? models.gambler : steady ? models.eq3 : models.beer;
  const limit = game ? 4 : steady ? 20 : 6;
  const labels = game ? ['0 枚', '1 枚', '2 枚', '3 枚'] : model.labels;
  const colors = game ? ['#df4848','#8993a3','#467bf0','#25a462'] : ['#4276db','#e39a23','#269d85','#9563da'];
  let step = 0, initial = model.pi0;
  const pct = p => Number((p * 100).toFixed(2)) + '%';
  const heading = el('h1');
  const header = el('div', '', {class:'chain-header'});
  header.append(heading, btn('重置', () => move(0)));
  const chart = s('svg', {role:'img'});
  const totals = el('div', '', {class:'chain-totals',role:'status'});
  const note = el('p');
  const slider = el('input','',{type:'range',min:0,max:limit,value:0,'aria-label':'转移步数'});
  slider.addEventListener('input', () => move(+slider.value));
  const ticks = el('div','',{class:'chain-ticks'});
  for(let i=0;i<=limit;i+=steady ? 5 : 1) ticks.append(el('span',String(i)));
  const prev = btn('上一步',()=>move(step-1));
  const next = btn('下一步',()=>move(step+1));
  const actions = el('div','',{class:'chain-actions'});
  actions.append(prev,next);
  root.className='chain';
  root.append(header);
  if(steady){
    const start=sel([['0','状态 0'],['1','状态 1'],['2','状态 2'],['pi','平稳分布']],v=>{
      initial=v==='pi'?model.stationary:model.labels.map((_,i)=>Number(i===+v));
      move(0);
    });
    root.append(lbl('初始分布 ',start));
    actions.append(btn('前进 5 步',()=>move(step+5)));
  }
  root.append(chart,totals,note,slider,ticks,actions);
  function move(n){
    step=Math.min(limit,Math.max(0,n));
    slider.value=step;
    prev.disabled=step===0;
    next.disabled=actions.lastChild.disabled=step===limit;
    render();
  }
  function render(){
    let dist=initial;
    for(let n=0;n<step;n++){
      dist=labels.map((_,j)=>dist.reduce((sum,v,i)=>sum+v*model.P[i][j],0));
    }
    heading.textContent=game?(step?'第 '+step+' 次博弈后':'博弈开始前'):steady?'第 '+step+' 步的状态分布':(step?step*2+' 个月后':'当前')+' · 第 '+step+' 步';
    const w=Math.max(220,chart.clientWidth),h=Math.min(240,Math.max(142,w*.34));
    const dx=(w-42)/labels.length, bw=Math.min(88,dx*.58);
    const y=p=>30+(1-p)*h;
    chart.setAttribute('viewBox','0 0 '+w+' '+(h+68));
    chart.setAttribute('aria-label',labels.map((name,i)=>name+' '+pct(dist[i])).join('，'));
    chart.replaceChildren();
    for(let p=0;p<=1;p+=.25){
      chart.append(s('line',{x1:40,x2:w,y1:y(p),y2:y(p),stroke:'var(--border)',opacity:.5}),
        s('text',{x:34,y:y(p)+4,'text-anchor':'end','font-size':w<400?10:13},pct(p)));
    }
    labels.forEach((name,i)=>{
      const x=40+dx*(i+.5),p=dist[i];
      chart.append(s('rect',{x:x-bw/2,y:y(p),width:bw,height:p*h,rx:5,fill:colors[i],opacity:.92}),
        s('text',{x,y:y(p)-8,'text-anchor':'middle','font-size':Math.min(17,dx/4)},pct(p)),
        s('text',{x,y:y(0)+24,'text-anchor':'middle'},name));
      if(steady)chart.append(s('line',{x1:x-bw*.68,x2:x+bw*.68,y1:y(model.stationary[i]),y2:y(model.stationary[i]),stroke:'var(--ink)','stroke-dasharray':'5 4','stroke-width':2}));
    });
    totals.replaceChildren();
    function metric(title,value,color){
      const box=el('div'),number=el('strong',value);
      number.style.color='var(--'+color+')';
      box.append(el('span',title),number);
      totals.append(box);
    }
    if(game){
      metric('亏本（0、1 枚）',pct(dist[0]+dist[1]),'e');
      metric('不亏本（2、3 枚）',pct(dist[2]+dist[3]),'b');
      note.textContent='不亏本概率 = '+pct(dist[2])+' + '+pct(dist[3])+' = '+pct(dist[2]+dist[3]);
    }else if(steady){
      const gap=Math.max(...dist.map((v,i)=>Math.abs(v-model.stationary[i])));
      metric('平稳分布（虚线）','40% · 20% · 40%','a');
      metric('最大偏差（百分点）',Number((gap*100).toFixed(5)),'b');
      note.textContent='切换起点，再观察每根柱子与对应虚线的距离。';
    }else{
      metric('D 的市场份额',pct(dist[3]),'d');
      metric('较初始值变化（百分点）',Number(((dist[3]-.25)*100).toFixed(3)),'a');
      note.textContent=step===3?'半年后，D 的份额为 0.056415，约为 5.64%。':'每步代表 2 个月，拖到第 3 步查看半年后的份额。';
    }
  }
  move(0);
  new ResizeObserver(render).observe(chart);
}

/* ---------------- 5. M/M/1 Queueing Lab ---------------- */
function rateInputs(view, names, defaults, update) {
  const inputs = defaults.map(v => el('input','',{type:'range',min:1,max:12,value:v}));
  const outputs = names.map(() => el('strong'));
  function read() {
    const rates = inputs.map(input => Number(input.value));
    rates.forEach((v,i) => outputs[i].textContent = v + ' / 小时');
    update(...rates);
  }
  inputs.forEach((input,i) => {
    input.oninput = read;
    view.settings.append(lbl(names[i],input),outputs[i]);
  });
  return read;
}

function machine() {
  const view = panel('机器的长期占比与流量平衡');
  root.className = 'machine';
  const chart = s('svg', {viewBox:'0 0 560 284',role:'img'});
  const defs = s('defs');
  const marker = s('marker',{id:'tip',markerWidth:6,markerHeight:6,refX:5.7,refY:3,orient:'auto'});
  marker.append(s('path',{d:'M0 0L6 3 0 6Z',fill:'var(--muted)'}));
  defs.append(marker);
  chart.append(defs);
  function label(x,y,size,text='',weight=400) {
    const node=s('text',{x,y,'font-size':size,'font-weight':weight,'text-anchor':'middle',fill:'var(--ink)'},text);
    chart.append(node);
    return node;
  }
  for(const d of ['M167 109 Q280 18 393 109','M393 175 Q280 266 167 175']){
    chart.append(s('path',{d,fill:'none',stroke:'var(--muted)','stroke-width':3.6,'marker-end':'url(#tip)'}));
  }
  const shares = [100,460].map((cx,i)=>{
    const color=i?'#ed8b24':'#397cf6';
    chart.append(s('circle',{cx,cy:142,r:75,stroke:color,'stroke-width':2,fill:color,'fill-opacity':.12}));
    label(cx,126,24,i?'故障':'正常');
    return label(cx,168,30,'',700);
  });
  const out=label(280,33,22), into=label(280,267,22);
  const equation=el('div','',{class:'flow-eq'});
  const times=el('p');
  view.visual.append(chart,equation,times);
  const read=rateInputs(view,['故障速率 λ','修复速率 μ'],[2,3],(a,b)=>{
    const x=b/(a+b), y=a/(a+b);
    const flow=(a*x).toFixed(3);
    shares[0].textContent=(100*x).toFixed(1)+'%';
    shares[1].textContent=(100*y).toFixed(1)+'%';
    out.textContent='流出 '+flow;
    into.textContent='流入 '+flow;
    chart.setAttribute('aria-label','正常 '+shares[0].textContent+'，故障 '+shares[1].textContent+'，每小时流入与流出均为 '+flow);
    equation.replaceChildren();
    for(const [p,rate,desc] of [[x,a,'流出 · 发生故障'],[y,b,'流入 · 完成修复']]){
      const term=el('div');
      term.append(el('b',p.toFixed(3)+' × '+rate),el('small',desc));
      if(equation.childElementCount) equation.append(el('span',Number(x.toFixed(3))*a===Number(y.toFixed(3))*b?'=':'≈'));
      equation.append(term);
    }
    times.textContent='平均运行 '+fmt(60/a,2)+' 分钟，平均维修 '+fmt(60/b,2)+' 分钟';
    view.status.textContent='稳态下，平均每小时发生故障和完成修复各 '+flow+' 次。';
  });
  read();
}

function events() {
  const view=panel('银行单窗口 · 每次推进到下一个事件');
  let lam,mu,timer,history;
  const play=btn('自动运行',()=> {
    if(timer) stop();
    else { timer=setInterval(next,900); play.textContent='暂停'; }
  });
  function stop(){
    clearInterval(timer);
    timer=null;
    play.textContent='自动运行';
  }
  function reset(){
    stop();
    history=[{t:0,n:0}];
    draw('开始营业，窗口空闲。');
  }
  function next(){
    const {t,n}=history.at(-1);
    const rate=lam+(n ? mu : 0);
    const dt=-Math.log1p(-Math.random())*60/rate;
    const arrival=Math.random()<lam/rate;
    history.push({t:t+dt,n:n+(arrival?1:-1)});
    if(history.length>31)history.shift();
    draw('经过 '+fmt(dt,2)+' 分钟，'+(arrival?'一位顾客到达':'一位顾客办完离开')+'，系统人数 '+n+' → '+history.at(-1).n+'。');
  }
  function draw(message){
    const {t,n}=history.at(-1);
    const waiting=Math.max(0,n-1);
    const scene=el('div','',{class:'bank'});
    scene.append(el('b',n?'窗口 · 服务中':'窗口 · 空闲'));
    const line=el('span',waiting?'':'无人等候');
    for(let i=0;i<Math.min(10,waiting);i++)line.append(el('i'));
    if(waiting>10)line.append('另有 '+(waiting-10)+' 人');
    scene.append(line);
    const max=Math.max(4,...history.map(v=>v.n));
    const begin=history[0].t, end=t+Math.max(1,(t-begin)*.05);
    const x=v=>38+424*(v-begin)/(end-begin), y=v=>119-96*v/max;
    const chart=s('svg',{viewBox:'0 0 500 155',class:'plot',role:'img','aria-label':'最近 30 次事件的系统人数，横轴为营业时间（分钟）'});
    for(const v of [0,Math.floor(max/2),max]){
      chart.append(s('line',{x1:38,x2:462,y1:y(v),y2:y(v),class:'grid'}),s('text',{x:31,y:y(v)+5,'text-anchor':'end'},v+''));
    }
    let path='M38 '+y(history[0].n);
    for(const point of history.slice(1))path+=' H'+x(point.t)+' V'+y(point.n);
    chart.append(s('path',{d:path,fill:'none',stroke:'var(--a)','stroke-width':3}),
      s('circle',{cx:x(t),cy:y(n),r:5,fill:'var(--e)'}),
      s('text',{x:38,y:14},'系统人数 · 最近 30 次事件'),
      s('text',{x:38,y:145},fmt(begin,1)),s('text',{x:250,y:145,'text-anchor':'middle'},'营业时间（分钟）'),
      s('text',{x:462,y:145,'text-anchor':'end'},fmt(t,2)));
    view.visual.replaceChildren(scene,metricGrid([['营业时间',fmt(t,2)+' 分钟'],['系统人数',n+' 人'],['服务中',n?'1 人':'0 人'],['排队等候',waiting+' 人']]),chart);
    view.status.textContent=message+' 下一事件平均还需 '+fmt(60/(lam+(n?mu:0)),2)+' 分钟。';
  }
  const read=rateInputs(view,['到达率 λ','服务率 μ'],[4,6],(a,b)=>{lam=a;mu=b;reset()});
  view.controls.append(btn('下一事件',next),play,btn('重置',reset));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  window.addEventListener('pagehide',stop);
  read();
}

function finiteMetrics(lambda, mu, capacity) {
  const rho = lambda / mu;
  const weights = Array.from({ length: capacity + 1 }, (_, n) => rho ** n);
  const sum = weights.reduce((a, b) => a + b, 0);
  const probabilities = weights.map(w => w / sum);
  const admitted = 1 - probabilities[capacity];
  const rate = lambda * admitted;
  const L = probabilities.reduce((a, p, n) => a + n * p, 0);
  const Lq = L - (1 - probabilities[0]);
  return { rho, probabilities, admitted, rate, L, Lq, wait: 60 * Lq / rate, stay: 60 * L / rate };
}

function finiteQueue() {
  const view = panel('有限容量排队 · 银行窗口');
  const fields = [['到达率 λ', 4, 12], ['服务率 μ', 6, 12], ['容量 N', 3, 10]];
  const sliders = fields.map(([name, value, max]) => {
    const slider = el('input', '', { type: 'range', min: 1, max, value });
    const label = lbl(name, slider);
    label.append(el('strong'));
    slider.addEventListener('input', render);
    view.controls.append(label);
    return slider;
  });
  view.settings.append(el('span', '速率单位为人/小时，容量含正在办理业务的顾客。'), btn('重置', () => {
    sliders.forEach((slider, i) => { slider.value = fields[i][1]; });
    render();
  }));
  function render() {
    const [lambda, mu, capacity] = sliders.map(slider => {
      slider.nextElementSibling.textContent = slider.value;
      return Number(slider.value);
    });
    const m = finiteMetrics(lambda, mu, capacity);
    const pct = p => p > 0 && p < 0.00005 ? '<0.01%' : fmt(100 * p, 2) + '%';
    const chart = el('div', '', { class: 'finite-bars' });
    m.probabilities.forEach((p, n) => {
      const row = el('div');
      const track = el('span');
      const bar = el('b');
      bar.style.width = (100 * p) + '%';
      track.append(bar);
      row.append(el('span', n + ' 人' + (n === capacity ? ' · 满员' : '')), track, el('strong', pct(p)));
      chart.append(row);
    });
    view.visual.replaceChildren(el('strong', '稳态下银行内的人数分布'), chart, metricGrid([
      ['成功进入', pct(m.admitted)], ['被拒绝', pct(1 - m.admitted)], ['有效到达率', fmt(m.rate, 2) + ' 人/时'],
      ['排队人数 L_Q', fmt(m.Lq, 2)], ['等待时间 W_Q', fmt(m.wait, 2) + ' 分'], ['停留时间 W', fmt(m.stay, 2) + ' 分']
    ]));
    view.status.textContent = 'ρ = ' + fmt(m.rho, 3) + '。' + (lambda === mu
      ? '每种人数出现的概率相同，共有 ' + (capacity + 1) + ' 种状态。'
      : lambda > mu ? '人数越多，稳态概率越大。满员后新顾客无法进入，系统仍有稳态。'
        : '每增加一人，稳态概率就变为前一项的 ' + pct(m.rho) + '。');
  }
  render();
}

function queue() {
  const view = panel('M/M/1 排队论稳态指标实时调参面板');
  const presets = [
    ['银行窗口', 4, 6, '小时'],
    ['学林街馒头店', 25, 30, '小时'],
    ['有限容量例题（无限容量近似）', 2, 2.5, '分钟']
  ];
  let lam, mu, unit;
  const lamSlider = el('input', '', { type: 'range', min: '1' });
  const muSlider = el('input', '', { type: 'range', min: '2' });
  const lamOut = el('strong');
  const muOut = el('strong');
  lamSlider.addEventListener('input', () => { lam = Number(lamSlider.value); render(); });
  muSlider.addEventListener('input', () => { mu = Number(muSlider.value); render(); });

  function applyPreset(index) {
    [, lam, mu, unit] = presets[index];
    const minutes = unit === '分钟';
    lamSlider.max = minutes ? 5 : 58;
    muSlider.max = minutes ? 5 : 60;
    lamSlider.step = muSlider.step = minutes ? 0.1 : 0.5;
    lamSlider.value = lam;
    muSlider.value = mu;
    render();
  }

  const scene = sel(presets.map(([name], i) => [i, name]), applyPreset);
  view.settings.append(lbl('选择场景 ', scene));
  view.controls.append(lbl('到达率 λ ', lamSlider), lamOut, lbl('服务率 μ ', muSlider), muOut);

  function render() {
    lamOut.textContent = `${fmt(lam, 1)} 人/${unit}`;
    muOut.textContent = `${fmt(mu, 1)} 人/${unit}`;
    const rho = lam / mu;
    const stable = rho < 1;

    const L = stable ? rho / (1 - rho) : Infinity;
    const Lq = stable ? (rho * rho) / (1 - rho) : Infinity;
    const W = stable ? 1 / (mu - lam) : Infinity;
    const Wq = stable ? lam / (mu * (mu - lam)) : Infinity;
    const p0 = stable ? 1 - rho : 0;

    // Plot L(rho) = rho / (1 - rho) curve
    const Wsvg = 580, Hsvg = 165, padL = 44, padR = 20, padT = 16, padB = 28;
    const chart = s('svg', { viewBox: `0 0 ${Wsvg} ${Hsvg}`, class: 'plot', role: 'img', 'aria-label': 'M/M/1 队长随负载因子变化曲线' });
    chart.append(s('line', { x1: padL, y1: Hsvg - padB, x2: Wsvg - padR, y2: Hsvg - padB, class: 'axis' }));
    chart.append(s('line', { x1: padL, y1: padT, x2: padL, y2: Hsvg - padB, class: 'axis' }));

    const sx = r => padL + Math.min(1, r) * (Wsvg - padL - padR);
    const maxL = stable ? Math.max(15, L * 1.15) : 15;
    const sy = v => padT + (1 - Math.min(maxL, v) / maxL) * (Hsvg - padT - padB);

    let dPath = '';
    for (let i = 0; i <= 100; i++) {
      const r = maxL / (1 + maxL) * i / 100;
      const lv = r / (1 - r);
      dPath += (i ? 'L' : 'M') + sx(r).toFixed(1) + ' ' + sy(lv).toFixed(1) + ' ';
    }
    chart.append(s('path', { d: dPath, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.4 }));
    chart.append(s('text', { x: Wsvg - padR, y: Hsvg - 8, 'text-anchor': 'end', 'font-size': 11 }, '负载因子 ρ = λ/μ → 1'));
    chart.append(s('text', { x: padL + 6, y: padT + 10, 'font-size': 11 }, '平均队长 L'));

    if (stable) {
      const cx = sx(rho), cy = sy(L);
      chart.append(s('line', { x1: cx, y1: cy, x2: cx, y2: Hsvg - padB, stroke: 'var(--e)', 'stroke-dasharray': '3 3' }));
      chart.append(s('circle', { cx, cy, r: 5.5, fill: 'var(--e)' }));
      chart.append(s('text', { x: Math.min(Wsvg - 144, cx + 8), y: Math.max(padT + 14, cy - 6), 'font-size': 11.5, fill: 'var(--e)', 'font-weight': 700 },
        `ρ=${rho.toFixed(3)}, L=${L.toFixed(2)}`));
    }

    const cards = metricGrid([
      ['负载因子 ρ', rho.toFixed(3), stable ? (rho > 0.85 ? 'warn' : 'ok') : 'warn'],
      ['空闲概率 π₀', stable ? p0.toFixed(3) : '无稳态', stable ? 'ok' : 'warn'],
      ['系统人数 L', fmt(L, 3)],
      ['排队人数 L_Q', fmt(Lq, 3)],
      [`系统时间 W (${unit})`, fmt(W, 4)],
      [`等待时间 W_Q (${unit})`, fmt(Wq, 4)]
    ]);

    view.visual.replaceChildren(chart, ...(stable ? [cards] : []));
    setQueueNotation(view.status, stable
      ? `系统稳态成立（ρ = ${rho.toFixed(3)} < 1）。验证 Little 公式：λ·W = ${(lam * W).toFixed(3)} = L，λ·W_Q = ${(lam * Wq).toFixed(3)} = L_Q。`
      : '警告：ρ ≥ 1（到达率不小于服务率），无限容量系统不存在稳态分布。');
  }
  applyPreset(scene.value);
}

/* ---------------- Frame Theme & Height Sync ---------------- */
function connectFrame() {
  if (window.parent === window || !window.frameElement) return;
  const host = window.parent;
  const frame = window.frameElement;
  const embed = frame.closest('.math-lab');
  if (embed?.dataset.title) frame.title = embed.dataset.title;
  const theme = host.document.documentElement;
  const syncTheme = () => {
    document.documentElement.dataset.theme = theme.dataset.theme === 'dark' ? 'dark' : 'light';
  };
  const themeObserver = new MutationObserver(syncTheme);
  themeObserver.observe(theme, { attributes: true, attributeFilter: ['data-theme'] });
  syncTheme();

  const resizeFrame = event => {
    if (event.source !== frame.contentWindow || event.origin !== host.location.origin || event.data?.type !== 'math-lab-height') return;
    const h = event.data.height;
    if (Number.isInteger(h) && h >= 1 && h <= 16000) frame.style.height = h + 'px';
  };
  host.addEventListener('message', resizeFrame);
  let lastH = 0;
  const ro = new ResizeObserver(() => {
    const measured = Math.ceil(root.getBoundingClientRect().height) + 2;
    if (measured && measured !== lastH) {
      lastH = measured;
      host.postMessage({ type: 'math-lab-height', height: measured }, host.location.origin);
    }
  });
  ro.observe(root);
  window.addEventListener('pagehide', () => {
    host.removeEventListener('message', resizeFrame);
    themeObserver.disconnect();
    ro.disconnect();
  });
}

function weather() {
  root.className = 'weather';
  let initial = 0, day = 0;
  const row = (...items) => {
    const box = el('div', '', { class: 'weather-line' });
    box.append(...items);
    return box;
  };
  const names = ['☀️ 晴天', '🌧️ 雨天'];
  const choices = names.map((name, i) => btn(name, () => { initial = i; render(); }));
  const title = el('h1');
  const values = names.map(() => el('strong'));
  const fills = ['sun', 'rain'].map(cls => el('div', '', { class: cls }));
  const chart = s('svg', { role: 'img' });
  const count = el('span');
  const slider = el('input', '', { type: 'range', min: 0, max: 10, value: 0, 'aria-label': '经过的天数' });
  const prev = btn('上一天', () => move(day - 1));
  const next = btn('下一天', () => move(day + 1));
  slider.addEventListener('input', () => move(Number(slider.value)));
  root.append(el('b', '选择初始天气'), row(...choices), row(title, btn('重置', () => move(0))));
  names.forEach((name, i) => {
    const track = el('div', '', { class: 'track' });
    track.append(fills[i]);
    root.append(row(el('span', name + '概率'), values[i]), track);
  });
  const caption = row(el('span', '经过的天数'), count);
  caption.classList.add('caption');
  const actions = row(prev, next);
  actions.classList.add('actions');
  root.append(chart, caption, slider, actions);
  function move(n) {
    day = Math.max(0, Math.min(10, n));
    render();
  }
  function render() {
    const sun = [1 - initial];
    for (let i = 0; i < 10; i++) sun.push(0.8 * sun[i] + 0.4 * (1 - sun[i]));
    title.textContent = '第 ' + day + ' 天';
    count.textContent = day + ' 天';
    slider.value = day;
    prev.disabled = day === 0;
    next.disabled = day === 10;
    const w = Math.max(230, chart.clientWidth), h = Math.max(150, Math.min(260, w * 0.36));
    const x = i => 56 + i * (w - 76) / 10;
    const y = p => 16 + (1 - p) * h;
    chart.setAttribute('viewBox', '0 0 ' + w + ' ' + (h + 52));
    chart.replaceChildren();
    for (let i = 0; i <= 4; i++) {
      const yy = y(i / 4);
      chart.append(s('line', { x1: x(0), x2: x(10), y1: yy, y2: yy, stroke: 'var(--border)', opacity: .48 }),
        s('text', { x: 48, y: yy + 5, 'text-anchor': 'end' }, i * 25 + '%'));
    }
    for (let i = 0; i <= 10; i += 2)
      chart.append(s('text', { x: x(i), y: h + 41, 'text-anchor': 'middle' }, i));
    chart.append(s('line', { x1: x(day), x2: x(day), y1: 7, y2: y(0), stroke: 'var(--muted)', 'stroke-dasharray': '6 5' }));
    [sun, sun.map(p => 1 - p)].forEach((series, i) => {
      choices[i].setAttribute('aria-pressed', initial === i);
      values[i].textContent = (series[day] * 100).toFixed(2) + '%';
      fills[i].style.width = values[i].textContent;
      const color = 'var(--' + fills[i].className + ')';
      chart.append(s('polyline', { points: series.map((p, j) => x(j) + ',' + y(p)).join(' '),
        stroke: color, opacity: .52, 'stroke-width': 3, fill: 'none' }),
        s('circle', { cx: x(day), cy: y(series[day]), r: 7, fill: color }));
    });
    chart.setAttribute('aria-label', names[initial] + '出发，' + title.textContent + '，晴天' + values[0].textContent + '，雨天' + values[1].textContent);
  }
  render();
  new ResizeObserver(render).observe(chart);
}

function weatherSquare() {
  const names = ['晴天', '雨天'];
  const p = [[0.8, 0.2], [0.4, 0.6]];
  const row = el('div', '', { class: 'product' });
  const formula = el('div', '', { class: 'calculation' });
  const meaning = el('p');
  const detail = el('div', '', { role: 'status' });
  detail.append(formula, meaning);
  root.className = 'square';
  root.append(el('p', '点击结果矩阵中的任意元素，观察它是如何计算出来的。'), row, detail);
  const matrices = [0, 1, 2].map(index => {
    const grid = el('div', '', { class: 'matrix' });
    if (index) row.append(el('b', index === 1 ? '×' : '='));
    row.append(grid);
    return grid;
  });
  function select(i, j) {
    const terms = p[i].map((v, k) => v + ' × ' + p[k][j]);
    formula.textContent = terms.join(' + ') + ' = ' + matrices[2].children[2 * i + j].textContent;
    meaning.textContent = '今天是' + names[i] + '，后天是' + names[j] + '的概率';
    matrices.forEach((grid, m) => {
      Array.from(grid.children).forEach((cell, n) => {
        const active = [Math.floor(n / 2) === i, n % 2 === j, n === 2 * i + j][m];
        cell.classList.toggle('chosen', active);
        if (m === 2) cell.setAttribute('aria-pressed', active);
      });
    });
  }
  p.forEach((line, i) => line.forEach((v, j) => {
    const result = line.reduce((sum, a, k) => sum + a * p[k][j], 0).toFixed(2);
    matrices[0].append(el('span', String(v)));
    matrices[1].append(el('span', String(v)));
    matrices[2].append(btn(result, () => select(i, j), {
      'aria-label': names[i] + '两步后为' + names[j] + '，概率' + result
    }));
  }));
  select(0, 1);
}

function kkt() {
  const view = panel('谷底还能走到吗？');
  const side = sel([['1','下界 x ≥ b'],['-1','上界 x ≤ b']],draw);
  const slider = el('input','',{type:'range',min:0,max:4,step:0.1,value:3});
  const value = el('output');
  slider.addEventListener('input',draw);
  view.settings.append(lbl('约束',side),lbl('边界 b',slider),value);
  for(const b of [3,2,1]) view.controls.append(btn('b = '+b,()=>{slider.value=b;draw();}));
  const plot = s('svg',{viewBox:'0 0 420 232',role:'img',style:'display:block;width:100%;max-width:560px;margin:auto;fill:var(--ink);font-size:16px'});
  const result = el('p');
  view.visual.append(plot,result);
  function draw(){
    const b = Number(slider.value), sign = Number(side.value);
    const x = sign===1 ? Math.max(2,b) : Math.min(2,b);
    const slope = 2*(x-2), lambda = sign*slope;
    const fmt = n => Number(n.toFixed(2));
    const X = t => 50+80*t, Y = t => 193-35*(t-2)**2;
    const boundary = X(b);
    value.textContent = b.toFixed(1);
    plot.setAttribute('aria-label','抛物线的谷底在 2，边界在 '+b+'，最优点在 '+x);
    plot.replaceChildren(
      s('rect',{x:sign===1?boundary:20,y:34,width:sign===1?400-boundary:boundary-20,height:159,fill:'var(--b)',opacity:.13}),
      s('path',{d:'M20 193 H400',stroke:'var(--muted)'}),
      s('path',{d:'M50 53 Q210 333 370 53',stroke:'var(--accent)','stroke-width':3,fill:'none'}),
      s('path',{d:'M'+boundary+' 33 V193',stroke:'var(--c)','stroke-width':2,'stroke-dasharray':'5 4'}),
      s('text',{x:boundary,y:22,'text-anchor':'middle'},'b = '+b),
      s('circle',{cx:X(2),cy:Y(2),r:10,fill:'none',stroke:'var(--accent)','stroke-width':2}),
      s('circle',{cx:X(x),cy:Y(x),r:7,fill:'var(--e)',stroke:'var(--panel)','stroke-width':2}));
    for(let i=0;i<=4;i++) plot.append(s('text',{x:X(i),y:220,'text-anchor':'middle'},i));
    plot.append(s('text',{x:398,y:220},'x'));
    result.textContent = '最优点 x* = '+x+'　导数 f′(x*) = '+fmt(slope)+'　乘子 λ = '+fmt(lambda);
    const gap = fmt(sign*(x-b));
    view.status.textContent = (gap>0?'谷底在可行域内部，边界没有挡住它。':lambda===0?'边界恰好经过谷底，乘子仍为零。':'谷底在可行域外，最优点落在边界上。')+
      '互补松弛：λ × '+(sign===1?'(x* − b)':'(b − x*)')+' = '+fmt(lambda)+' × '+gap+' = 0。';
  }
  view.visual.prepend(el('div','阴影为可行域 · 空心圈为谷底 · 实心球为最优点',{class:'muted'}));
  draw();
}

function contours() {
  const view = panel('等高线第一次碰到可行域时，函数值是多少？');
  const slider = el('input','',{type:'range',min:0,max:4.5,step:0.05,value:3});
  const readout = el('strong');
  view.settings.append(lbl('半径 r',slider),readout);
  const plot = s('svg',{viewBox:'0 0 530 440',role:'img',
    style:'display:block;width:100%;max-width:530px;margin:auto;touch-action:pan-y;fill:var(--ink);font-size:21px'});
  const ink = 'var(--ink)', green = 'var(--b)', red = 'var(--e)';
  const dot = (cx,cy,r,fill) => s('circle',{cx,cy,r,fill,stroke:'var(--panel)','stroke-width':2});
  const caption = (x,y,str) => s('text',{x,y,'text-anchor':'middle',style:'paint-order:stroke;stroke:var(--surface);stroke-width:5;stroke-linejoin:round'},str);
  const ring = s('circle',{cx:316,cy:220,fill:'none','stroke-width':3});
  const contact = s('circle',{cx:178,cy:220,r:18,fill:'none',stroke:green,'stroke-width':4});
  const arc = s('path',{fill:'none',stroke:green,'stroke-width':7});
  const intersections = s('g');
  const handle = dot(0,220,10,red);
  const target = s('circle',{cx:316,cy:220,fill:'none',stroke:'transparent','stroke-width':36,
    style:'cursor:grab;touch-action:none'});
  const gradients = s('g');
  gradients.append(s('path',{d:'M108 150 L38 220 L108 290',fill:'none',stroke:ink,'stroke-width':2,'stroke-dasharray':'6 5'}));
  function vector(angle,length,color,x,y,name){
    const shaft = s('g',{transform:'translate(178 220) rotate('+angle+')',fill:color});
    shaft.append(s('path',{d:'M0 -3 H'+(length-17)+' V-10 L'+length+' 0 l-17 10 V3 H0Z'}));
    const label = caption(x,y,name);
    label.style.fill = color;
    label.style.fontWeight = '700';
    gradients.append(shaft,label);
  }
  vector(-135,Math.hypot(70,70),green,127,126,'3∇g₂');
  vector(135,Math.hypot(70,70),'var(--d)',127,330,'3∇g₁');
  vector(180,140,red,105,207,'∇f');
  const labels = s('g');
  labels.append(caption(63,227,'可行域'),caption(178,187,'约束最小值点'),caption(178,263,'(0, 0)'),
    caption(329,187,'无约束极小点'),caption(316,263,'(3, 0)'));
  gradients.append(caption(55,317,'可行域'),caption(72,38,'g₁ = 0'),caption(72,415,'g₂ = 0'),
    caption(316,175,'无约束极小点'),caption(316,258,'(3, 0)'),
    s('path',{d:'M178 240 V399 H205',stroke:ink,fill:'none','stroke-width':1.6}),
    caption(320,406,'约束最小值点 (0, 0)'));
  plot.append(s('path',{d:'M10 52 L178 220 L10 388 Z',fill:'var(--selected)'}),
    s('path',{d:'M10 52 L178 220 L10 388',stroke:'var(--a)','stroke-width':3,fill:'none'}),
    s('path',{d:'M178 220 H316',stroke:ink,'stroke-dasharray':'6 5'}),
    ring,arc,intersections,gradients,labels,contact,dot(178,220,9,green),dot(316,220,8,ink),handle,target);
  const layout = el('div','',{class:'contour-layout'});
  const card = el('aside','',{class:'contour-key'});
  const equation = el('strong');
  for(const [term,color] of [['∇f','e'],[' = '],['3∇g₁','d'],[' + '],['3∇g₂','b']]){
    const part = el('span',term);
    if(color) part.style.color = 'var(--'+color+')';
    equation.append(part);
  }
  card.append(el('strong','KKT 平衡直觉'),el('p','1. 平稳性 · 沿虚线补成平行四边形，两条斜箭头的和就是向左的红箭头。'),equation,
    el('p','竖直分量一上一下抵消，水平分量相加，恰好抵消向右的下降趋势 −∇f。'),
    el('p','2. 对偶可行性 · 两个乘子均非负，λ₁ = λ₂ = 3。'),
    el('p','3. 互补松弛 · 两条边界都经过最优点，g₁ = g₂ = 0，因此 λⱼgⱼ = 0。未接触的约束对应乘子必为零。'));
  const hint = el('aside','',{class:'contour-key'});
  const legend = el('div');
  const levelText = el('span');
  legend.append(el('strong','■ 蓝色区域',{style:'color:var(--a)'}),' 是固定的可行域。',el('br'),
    el('strong','○ 红圈',{style:'color:var(--e)'}),levelText);
  view.visual.append(legend);
  layout.append(plot,card,hint);
  view.visual.append(layout);
  function draw(){
    const r = Number(slider.value), radius = 46*r, level = Number((r*r).toFixed(4));
    ring.setAttribute('r',radius);
    target.setAttribute('r',Math.max(10,radius));
    handle.setAttribute('cx',316+radius);
    ring.setAttribute('stroke',red);
    levelText.textContent = r===0 ? ' 是等高线。半径为 0 时，它缩成圆心，f = 0。' :
      ' 是等高线。整圈上每一点的函数值都相等，f = '+level+'。'+(r>3?'绿色弧段也属于这一圈。':'');
    contact.style.display = r===3?'':'none';
    gradients.style.display = r===3?'':'none';
    labels.style.display = r===3?'none':'';
    card.hidden = r!==3;
    hint.hidden = r===3;
    hint.textContent = r<3?'向外拖动圆周。圆心到可行域的最短距离是 3，达到这个半径时会显示三个梯度箭头。':'向内拖动圆周。绿色圆弧会逐渐缩短，直到只剩首次接触的那一点。';
    handle.setAttribute('fill',r===3?green:red);
    handle.style.display = r<0.45?'none':'';
    intersections.replaceChildren();
    arc.removeAttribute('d');
    if(r>3){
      const offset = 23*(Math.sqrt(2*r*r-9)-3);
      const x = 178-offset;
      arc.setAttribute('d','M'+x+' '+(220-offset)+' A'+radius+' '+radius+' 0 0 0 '+x+' '+(220+offset));
      intersections.append(dot(x,220-offset,6,green),dot(x,220+offset,6,green));
    }
    readout.textContent = 'r = '+r+'　f = '+level;
    view.status.textContent = r===3?'首次接触！只有 (0, 0) 同时在圆上和可行域内，最小值为 9。':
      r<3?'还没碰到可行域。当前函数值小于 9，没有可行点能取到这个值。':
      '绿色圆弧都在可行域内。弧上每一点的函数值都是 '+level+'，已经超过最小值 9。';
    view.status.style.color = r===3?green:'';
    view.status.style.fontWeight = r===3?'700':'';
    plot.setAttribute('aria-label',readout.textContent+'。'+view.status.textContent);
  }
  function setRadius(r){slider.value=String(r);draw();}
  for(const [r,title] of [[2,'尚未接触'],[3,'首次接触'],[4,'进入可行域']]){
    view.controls.append(btn(title,()=>setRadius(r)));
  }
  slider.addEventListener('input',draw);
  target.addEventListener('pointerdown',e=>target.setPointerCapture(e.pointerId));
  target.addEventListener('pointermove',e=>{
    if(!target.hasPointerCapture(e.pointerId)) return;
    const p = new DOMPoint(e.clientX,e.clientY).matrixTransform(plot.getScreenCTM().inverse());
    const r = Math.hypot(p.x-316,p.y-220)/46;
    setRadius(Math.abs(r-3)<0.13?3:r);
  });
  draw();
}

function surface() {
  const view = panel('同一个点，沿两个方向看');
  const models = [
    ['严格凸的碗面','x₁² + 2x₂²',(x,y)=>x*x+2*y*y,3,'t²','2t²','两个方向都向上弯，本例只有原点取到最小值。'],
    ['凸但非严格凸','(x₁ − x₂)² + 2x₁ + 3x₂',(x,y)=>(x-y)**2+2*x+3*y,6,'t² + 2t','5t','橙线是斜直线，沿它向负方向走，函数值没有下界。'],
    ['含交叉项的鞍面','3x₁² − 6x₁x₂ + x₂²',(x,y)=>3*x*x-6*x*y+y*y,10,'3t²','−2t²','橙线沿对角线向下弯，原点是鞍点。']
  ];
  const choice = sel(models.map(([name],i)=>[i,name]),draw);
  const angle = el('input','',{type:'range',min:0,max:360,value:36});
  const degrees = el('output');
  const graph = el('canvas','',{role:'img',style:'width:100%;max-width:610px;display:block;margin:auto;touch-action:pan-y;cursor:grab'});
  const caption = el('strong');
  const legend = el('div','',{class:'controls',style:'max-width:610px;margin:auto'});
  view.settings.append(choice);
  view.controls.append(lbl('旋转',angle),degrees,btn('复位',()=>{angle.value=36;draw();}));
  view.visual.append(caption,graph,legend);
  function draw(){
    const i=Number(choice.value);
    const [,formula,f,scale,blue,orange,description]=models[i];
    const diag=i!==0;
    caption.textContent='z = '+formula;
    degrees.textContent=angle.value+'°';
    const a=angle.value*Math.PI/180, c=Math.cos(a), s=Math.sin(a);
    const depth=(x,y)=>s*x+c*y;
    const project=(x,y)=>[240+145*(c*x-s*y),152+65*depth(x,y)-112*f(x,y)/scale];
    const cells=[];
    const n=32;
    for(let u=0;u<n;u++) for(let v=0;v<n;v++){
      const x=2*u/n-1,y=2*v/n-1,h=2/n;
      cells.push({d:depth(x+h/2,y+h/2),z:f(x+h/2,y+h/2)/scale,
        points:[project(x,y),project(x+h,y),project(x+h,y+h),project(x,y+h)]});
    }
    cells.sort((a,b)=>a.d-b.d);
    const ys=cells.flatMap(cell=>cell.points.map(p=>p[1]));
    const offset=14-Math.min(...ys), height=Math.ceil(Math.max(...ys)+offset+20);
    graph.width=1440;graph.height=3*(height+107);
    const ctx=graph.getContext('2d');
    ctx.scale(3,3);
    function line(points,color,width,fill){
      ctx.beginPath();
      for(const p of points)ctx.lineTo(...p);
      if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    }
    ctx.save();ctx.translate(0,offset);
    for(const cell of cells){
      const fill='hsl('+(191+24*cell.z)+' 57% '+(69+13*cell.z)+'%)';
      line(cell.points,'#20496377',.65,fill);
    }
    const colors=['#164cc6','#ff9900'];
    const sections=[t=>[t,0],t=>[diag?t:0,t]];
    const samples=sections.map(fn=>Array.from({length:101},(_,j)=>fn(j/50-1)));
    samples.forEach((row,k)=>{
      const points=row.map(p=>project(...p));
      line(points,'#fff',7);line(points,colors[k],k?4.5:3.5);
    });
    function dot(x,y){
      ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fillStyle='#d51e47';ctx.fill();
      ctx.strokeStyle='white';ctx.lineWidth=1.4;ctx.stroke();
    }
    dot(...project(0,0));ctx.restore();
    const max=Math.max(...samples.flat().map(p=>Math.abs(f(...p))));
    samples.forEach((row,k)=>{
      const x=120+240*k,y=height+52;
      ctx.fillStyle='#eff5fa';ctx.beginPath();ctx.roundRect(x-111,y-50,222,100,10);ctx.fill();
      line([[x-100,y],[x+100,y]],'#8a9caf',1);
      line([[x,y-46],[x,y+46]],'#8a9caf',1);
      line(row.map((p,j)=>[x+1.9*(j-50),y-40*f(...p)/max]),colors[k],k?4:3);
      dot(x,y);
    });
    const labels=['蓝线 (t, 0) → '+blue,'橙线 '+(diag?'(t, t)':'(0, t)')+' → '+orange];
    legend.replaceChildren(...labels.map((t,j)=>el('strong',t,{style:'flex:1;min-width:125px;text-align:center;color:var(--'+(j?'c':'a')+')'})));
    graph.setAttribute('aria-label',formula+'，红点为原点。'+labels.join('，'));
    view.status.textContent=(i===1?'∇f(0,0) = (2,3)ᵀ。':'∇f(0,0) = (0,0)ᵀ。')+description;
  }
  let drag;
  graph.onpointerdown=e=>{graph.setPointerCapture(e.pointerId);drag=[e.clientX,+angle.value];};
  graph.onpointermove=e=>{
    if(!drag)return;
    angle.value=(drag[1]+360+(e.clientX-drag[0])*180/graph.clientWidth)%360;
    draw();
  };
  graph.onlostpointercapture=()=>{drag=null;};
  angle.oninput=draw;
  draw();
}

function penaltyPlot(inside) {
  const view = panel(inside ? '内点法 · 从右侧靠近 3' : '外点法 · 从左侧靠近 3');
  const slider = el('input','',{type:'range',min:inside?-6:-1,max:inside?1:3,step:0.1,value:0});
  const param = el('output');
  const plot = s('svg',{viewBox:'0 0 420 238',role:'img',style:'display:block;width:100%;max-width:570px;margin:auto;fill:var(--ink);font-size:15px'});
  view.settings.append(lbl(inside?'障碍因子 r':'罚因子 M',slider),param);
  for(const power of (inside?[1,0,-2,-4,-6]:[-1,0,1,2,3])){
    view.controls.append(btn(String(10**power),()=>{slider.value=power;draw();}));
  }
  view.visual.append(plot,el('div','虚线为原函数 · 实线为新函数 · 阴影为可行域',{class:'muted'}));
  function draw(){
    const k = 10**Number(slider.value);
    param.textContent = Number(k.toPrecision(5));
    slider.setAttribute('aria-valuetext',param.textContent);
    let x = 3-1/(1+k);
    if(inside){
      // d = x - 3 solves 2(1+d)d² = r; r ≤ 10 brackets d in (0,2).
      let lo=0, hi=2;
      for(let i=0;i<50;i++){
        const d=(lo+hi)/2;
        if(2*(1+d)*d*d<k) lo=d;
        else hi=d;
      }
      x=3+(lo+hi)/2;
    }
    const f = t => (t-2)**2;
    const F = t => f(t)+(inside?k/(t-3):k*Math.max(0,3-t)**2);
    const top = inside && k>1 ? 16 : 6;
    const X = t => 36+91*(t-1), Y = y => 208-182*y/top;
    const nodes = [s('rect',{x:X(3),y:26,width:182,height:182,fill:'var(--b)',opacity:.1})];
    for(let i=0;i<=4;i++){
      const y=top*i/4;
      nodes.push(s('path',{d:'M36 '+Y(y)+' H400',stroke:'var(--border)',opacity:.6}),
        s('text',{x:30,y:Y(y)+5,'text-anchor':'end'},y),
        s('text',{x:X(i+1),y:229,'text-anchor':'middle'},i+1));
    }
    nodes.push(s('path',{d:'M218 25 V208',stroke:'var(--muted)','stroke-dasharray':'3 4'}),
      s('text',{x:218,y:17,'text-anchor':'middle'},'边界 x = 3'));
    function curve(fn,augmented){
      const points=[];
      for(let i=0;i<=800;i++){
        const t=1+i/200;
        if(!augmented || !inside || t>3) points.push(t);
      }
      if(inside && augmented) {
        for(let d=1e-9;d<.01;d*=1.1) points.push(3+d);
        points.sort((a,b)=>a-b);
      }
      return s('polyline',{points:points.map(t=>X(t)+','+Y(Math.min(top+1,fn(t)))).join(' '),
        'clip-path':'url(#penalty-window)',stroke:augmented?'var(--a)':'var(--muted)',
        'stroke-width':augmented?3:2,'stroke-dasharray':augmented?'none':'6 5',fill:'none'});
    }
    const clip=s('clipPath',{id:'penalty-window'});
    clip.append(s('rect',{x:36,y:26,width:364,height:182}));
    nodes.push(clip,curve(f,false),curve(F,true),
      s('circle',{cx:218,cy:Y(1),r:8,fill:'none',stroke:'var(--b)','stroke-width':2}),
      s('circle',{cx:X(x),cy:Y(F(x)),r:5,fill:'var(--e)'}));
    plot.replaceChildren(...nodes);
    const result='实心点 x = '+x.toFixed(6)+'　'+(inside?'距边界':'越界')+' '+Math.abs(x-3).toFixed(6)+'。空心圈为原问题最优点 (3, 1)。';
    plot.setAttribute('aria-label',result);
    view.status.textContent=result;
  }
  slider.addEventListener('input',draw);
  draw();
}

const demos = new Map(Object.entries({ surface, golden, descent, lsq, normalProduct, kkt, contours, penalty:()=>penaltyPlot(false), barrier:()=>penaltyPlot(true), weather, weatherSquare, markov, machine, events, queue, finiteQueue }));
const demo = demos.get(new URLSearchParams(location.search).get('demo'));
if (demo) {
  demo();
  connectFrame();
} else {
  root.textContent = '请从《应用数学交互笔记》文章中打开对应互动实验。';
}
