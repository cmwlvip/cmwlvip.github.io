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

function metricGrid(items) {
  const grid = el('div', '', { class: 'metrics' });
  for (const [name, val, cls = ''] of items) {
    const card = el('div', '', { class: 'metric' + (cls ? ' ' + cls : '') });
    card.append(el('span', name), el('strong', val));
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
function lsq() {
  const view = panel('最小二乘拟合与残差平方和实验室');
  const datasets = {
    linear: {
      name: '例 1：一元直线拟合 y = a + bx',
      pts: [[1, 2], [2, 5], [3, 7], [4, 11]],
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
  const view = panel('马尔可夫链多步演化与平稳分布模拟器');
  const models = {
    beer: {
      name: '例 3：啤酒市场份额（4 状态）',
      labels: ['A', 'B', 'C', 'D'],
      pi0: [0.10, 0.35, 0.30, 0.25],
      P: [
        [0.95, 0.02, 0.02, 0.01],
        [0.30, 0.60, 0.06, 0.04],
        [0.20, 0.10, 0.70, 0.00],
        [0.20, 0.20, 0.10, 0.50]
      ],
      note: '每步代表 2 个月；第 3 步（半年后）啤酒 D 份额 = 0.0564。'
    },
    eq3: {
      name: '例 7：3 状态平稳链',
      labels: ['状态 0', '状态 1', '状态 2'],
      pi0: [1, 0, 0],
      P: [
        [0.5, 0.25, 0.25],
        [0.5, 1 / 6, 1 / 3],
        [0.25, 1 / 6, 7 / 12]
      ],
      stationary: [0.4, 0.2, 0.4],
      note: '无论初始分布如何，多步演化后必收敛到平稳分布 π = (0.4, 0.2, 0.4)。'
    },
    gambler: {
      name: '例 1：赌徒破产（n=3，初资 2）',
      labels: ['0(破产)', '1', '2', '3(获胜)'],
      pi0: [0, 0, 1, 0],
      P: [
        [1, 0, 0, 0],
        [0.5, 0, 0.5, 0],
        [0, 0.5, 0, 0.5],
        [0, 0, 0, 1]
      ],
      note: '0 与 3 为吸收壁；第 4 步时筹码 ≥ 2（状态 2+3）的概率 = 0.0625 + 0.625 = 0.6875。'
    }
  };

  let cur = 'beer';
  let stepN = 0;
  let dist = [...models[cur].pi0];

  function mul(v, P) {
    const m = v.length, out = new Array(m).fill(0);
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) out[j] += v[i] * P[i][j];
    return out;
  }

  const mSelect = sel(Object.entries(models).map(([k, v]) => [k, v.name]), v => {
    cur = v; stepN = 0; dist = [...models[cur].pi0]; render();
  });
  view.settings.append(lbl('选择模型', mSelect));
  view.controls.append(
    btn('前进 1 步', () => { stepN++; dist = mul(dist, models[cur].P); render(); }),
    btn('前进 5 步', () => { for (let i = 0; i < 5; i++) { stepN++; dist = mul(dist, models[cur].P); } render(); }),
    btn('重置 (n=0)', () => { stepN = 0; dist = [...models[cur].pi0]; render(); })
  );

  function render() {
    const m = models[cur];
    const W = 580, H = 185, padL = 44, padR = 20, padT = 20, padB = 30;
    const chart = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'plot', role: 'img', 'aria-label': '马尔可夫链状态分布柱状图' });
    chart.append(s('line', { x1: padL, y1: H - padB, x2: W - padR, y2: H - padB, class: 'axis' }));

    const bw = (W - padL - padR) / m.labels.length;
    const maxH = H - padT - padB;

    m.labels.forEach((name, i) => {
      const p = dist[i];
      const barW = Math.min(68, bw * 0.56);
      const x = padL + i * bw + (bw - barW) / 2;
      const h = p * maxH;
      const y = H - padB - h;
      chart.append(s('rect', { x, y, width: barW, height: Math.max(1, h), rx: 4, fill: 'var(--accent)', opacity: 0.85 }));
      chart.append(s('text', { x: x + barW / 2, y: Math.max(padT + 10, y - 5), 'text-anchor': 'middle', 'font-size': 11.5, 'font-weight': 700 }, p.toFixed(4)));
      chart.append(s('text', { x: x + barW / 2, y: H - 10, 'text-anchor': 'middle', 'font-size': 12 }, name));
      if (m.stationary) {
        const sy = H - padB - m.stationary[i] * maxH;
        chart.append(s('line', { x1: x - 6, y1: sy, x2: x + barW + 6, y2: sy, stroke: 'var(--e)', 'stroke-width': 2, 'stroke-dasharray': '4 2' }));
      }
    });

    const items = [['当前步数 n', `${stepN}`]];
    m.labels.forEach((name, i) => items.push([`π⁽${stepN}⁾(${name})`, dist[i].toFixed(4)]));
    view.visual.replaceChildren(chart, metricGrid(items));
    view.status.textContent = m.note;
  }
  render();
}

/* ---------------- 5. M/M/1 Queueing Lab ---------------- */
function queue() {
  const view = panel('M/M/1 排队论稳态指标实时调参面板');
  let lam = 25, mu = 30, unit = '小时';

  const lamSlider = el('input', '', { type: 'range', min: '1', max: '58', step: '0.5', value: '25' });
  const muSlider = el('input', '', { type: 'range', min: '2', max: '60', step: '0.5', value: '30' });
  const lamOut = el('strong', '25');
  const muOut = el('strong', '30');

  lamSlider.addEventListener('input', () => { lam = Number(lamSlider.value); render(); });
  muSlider.addEventListener('input', () => { mu = Number(muSlider.value); render(); });

  const preset1 = btn('学林街馒头店 (λ=25, μ=30 /时)', () => {
    lam = 25; mu = 30; unit = '小时';
    lamSlider.max = 58; muSlider.max = 60; lamSlider.step = 0.5; muSlider.step = 0.5;
    lamSlider.value = lam; muSlider.value = mu; render();
  });
  const preset2 = btn('有限容量近似 (λ=2, μ=2.5 /分)', () => {
    lam = 2; mu = 2.5; unit = '分钟';
    lamSlider.max = 5; muSlider.max = 5; lamSlider.step = 0.1; muSlider.step = 0.1;
    lamSlider.value = lam; muSlider.value = mu; render();
  });

  view.settings.append(preset1, preset2);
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
    const maxL = 15;
    const sy = v => padT + (1 - Math.min(maxL, v) / maxL) * (Hsvg - padT - padB);

    let dPath = '';
    for (let i = 0; i <= 94; i++) {
      const r = i / 100;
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
      chart.append(s('text', { x: Math.min(Wsvg - 90, cx + 8), y: Math.max(padT + 14, cy - 6), 'font-size': 11.5, fill: 'var(--e)', 'font-weight': 700 },
        `ρ=${rho.toFixed(3)}, L=${L.toFixed(2)}`));
    }

    const cards = metricGrid([
      ['负载因子 ρ', rho.toFixed(3), stable ? (rho > 0.85 ? 'warn' : 'ok') : 'warn'],
      ['空闲概率 p₀', stable ? p0.toFixed(3) : '0（爆队）', stable ? 'ok' : 'warn'],
      ['系统人数 L', fmt(L, 3)],
      ['排队人数 L_Q', fmt(Lq, 3)],
      [`系统时间 W (${unit})`, fmt(W, 4)],
      [`等待时间 W_Q (${unit})`, fmt(Wq, 4)]
    ]);

    view.visual.replaceChildren(chart, cards);
    view.status.textContent = stable
      ? `系统稳态成立（ρ = ${rho.toFixed(3)} < 1）。验证 Little 公式：λ·W = ${(lam * W).toFixed(3)} = L，λ·W_Q = ${(lam * Wq).toFixed(3)} = L_Q。`
      : '警告：ρ ≥ 1（到达率不小于服务率），队伍将无限增长，不存在稳态分布！';
  }
  render();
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

const demos = new Map(Object.entries({ golden, descent, lsq, markov, queue }));
const demo = demos.get(new URLSearchParams(location.search).get('demo'));
if (demo) {
  demo();
  connectFrame();
} else {
  root.textContent = '请从《应用数学交互笔记》文章中打开对应互动实验。';
}
