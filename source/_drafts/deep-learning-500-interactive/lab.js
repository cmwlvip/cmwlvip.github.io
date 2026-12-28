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

function fmtInt(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return String(Math.round(n));
}

function erf(x) {
  const sign = x >= 0 ? 1 : -1;
  x = Math.abs(x);
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const t = 1 / (1 + p * x);
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return sign * y;
}

function normCdf(x, mu, sd) {
  return 0.5 * (1 + erf((x - mu) / (sd * Math.SQRT2)));
}

function normPdf(x, mu, sd) {
  const z = (x - mu) / sd;
  return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
}

/* ---------------- 1. ROC & Threshold Lab ---------------- */
function roc() {
  const view = panel('分类阈值、混淆矩阵与 ROC / AUC 实时调参面板');
  const presets = {
    balanced: { name: '均衡数据集（正例 50%）', posRate: 0.5, muN: 0.34, sdN: 0.16, muP: 0.66, sdP: 0.16 },
    imbalanced: { name: '极度不平衡（欺诈检测，正例 5%）', posRate: 0.05, muN: 0.34, sdN: 0.16, muP: 0.66, sdP: 0.16 },
    hard: { name: '高重叠困难任务（正例 50%）', posRate: 0.5, muN: 0.44, sdN: 0.18, muP: 0.56, sdP: 0.18 }
  };

  let curKey = 'balanced';
  let thresh = 0.5;

  const presetSel = sel(Object.entries(presets).map(([k, v]) => [k, v.name]), v => { curKey = v; render(); });
  const tInput = el('input', '', { type: 'range', min: '0.05', max: '0.95', step: '0.01', value: '0.50' });
  const tVal = el('strong', '0.50');
  tInput.addEventListener('input', () => { thresh = Number(tInput.value); tVal.textContent = thresh.toFixed(2); render(); });

  view.settings.append(lbl('数据场景：', presetSel), lbl('分类阈值 τ：', tInput), tVal);

  function render() {
    const cfg = presets[curKey];
    const total = 1000;
    const P = total * cfg.posRate;
    const N = total - P;

    const tpr = 1 - normCdf(thresh, cfg.muP, cfg.sdP);
    const fpr = 1 - normCdf(thresh, cfg.muN, cfg.sdN);
    const tp = P * tpr, fn = P * (1 - tpr);
    const fp = N * fpr, tn = N * (1 - fpr);

    const acc = (tp + tn) / total;
    const prec = (tp + fp) > 1e-9 ? tp / (tp + fp) : 1;
    const f1 = (prec + tpr) > 1e-9 ? 2 * prec * tpr / (prec + tpr) : 0;

    // ROC curve & AUC
    const pts = [];
    for (let i = 0; i <= 80; i++) {
      const t = 1 - i / 80;
      const x = 1 - normCdf(t, cfg.muN, cfg.sdN);
      const y = 1 - normCdf(t, cfg.muP, cfg.sdP);
      pts.push([x, y]);
    }
    pts.unshift([0, 0]);
    pts.push([1, 1]);
    // For independent Gaussian scores, AUC = P(positive > negative).
    const auc = normCdf(cfg.muP - cfg.muN, 0, Math.hypot(cfg.sdP, cfg.sdN));

    const svg = s('svg', { class: 'plot', viewBox: '0 0 660 220' });

    // Left: Score density plot (x: 34..320, y: 26..182)
    svg.append(s('text', { x: 177, y: 17, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 600 }, '正/负样本预测概率分布与阈值切分'));
    svg.append(s('line', { class: 'axis', x1: 34, y1: 182, x2: 320, y2: 182 }));
    svg.append(s('line', { class: 'axis', x1: 34, y1: 28, x2: 34, y2: 182 }));

    const sx = v => 34 + v * 286;
    const maxD = Math.max(normPdf(cfg.muN, cfg.muN, cfg.sdN), normPdf(cfg.muP, cfg.muP, cfg.sdP));
    const sy = d => 182 - (d / maxD) * 138;

    let dN = '', dP = '';
    for (let i = 0; i <= 60; i++) {
      const v = i / 60;
      const x = sx(v);
      dN += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + sy(normPdf(v, cfg.muN, cfg.sdN)).toFixed(1);
      dP += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + sy(normPdf(v, cfg.muP, cfg.sdP)).toFixed(1);
    }
    svg.append(s('path', { d: dN + ' L320,182 L34,182 Z', fill: 'var(--a)', opacity: 0.16 }));
    svg.append(s('path', { d: dN, fill: 'none', stroke: 'var(--a)', 'stroke-width': 2 }));
    svg.append(s('path', { d: dP + ' L320,182 L34,182 Z', fill: 'var(--b)', opacity: 0.18 }));
    svg.append(s('path', { d: dP, fill: 'none', stroke: 'var(--b)', 'stroke-width': 2 }));

    const tx = sx(thresh);
    svg.append(s('line', { x1: tx, y1: 28, x2: tx, y2: 182, stroke: 'var(--e)', 'stroke-width': 2, 'stroke-dasharray': '5 3' }));
    svg.append(s('text', { x: Math.min(295, Math.max(55, tx)), y: 40, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--e)', 'font-weight': 700 }, `τ=${thresh.toFixed(2)}`));
    svg.append(s('text', { x: 80, y: 198, 'font-size': 10.5, fill: 'var(--a)' }, '负例分布'));
    svg.append(s('text', { x: 240, y: 198, 'font-size': 10.5, fill: 'var(--b)' }, '正例分布'));

    // Right: ROC curve (x: 400..620, y: 28..182)
    svg.append(s('text', { x: 510, y: 17, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 600 }, `ROC 曲线（AUC = ${auc.toFixed(3)}）`));
    const rx = v => 400 + v * 220;
    const ry = v => 182 - v * 150;
    svg.append(s('line', { class: 'axis', x1: 400, y1: 182, x2: 620, y2: 182 }));
    svg.append(s('line', { class: 'axis', x1: 400, y1: 32, x2: 400, y2: 182 }));
    svg.append(s('line', { class: 'grid', x1: 400, y1: 182, x2: 620, y2: 32 }));

    const rocD = pts.map(([x, y], i) => (i === 0 ? 'M' : 'L') + rx(x).toFixed(1) + ',' + ry(y).toFixed(1)).join(' ');
    svg.append(s('path', { d: rocD + ' L620,182 L400,182 Z', fill: 'var(--d)', opacity: 0.14 }));
    svg.append(s('path', { d: rocD, fill: 'none', stroke: 'var(--d)', 'stroke-width': 2.2 }));
    svg.append(s('circle', { cx: rx(fpr), cy: ry(tpr), r: 5.5, fill: 'var(--e)', stroke: 'var(--panel)', 'stroke-width': 1.5 }));
    svg.append(s('text', { x: 510, y: 202, 'text-anchor': 'middle', 'font-size': 10.5 }, '假正率 FPR (1 - Specificity)'));
    svg.append(s('text', { x: 386, y: 110, 'text-anchor': 'middle', 'font-size': 10.5, transform: 'rotate(-90 386 110)' }, '真正率 TPR (Recall)'));

    const cards = metricGrid([
      ['准确率 Accuracy', (acc * 100).toFixed(1) + '%', curKey === 'imbalanced' && tpr < 0.3 ? 'warn' : ''],
      ['查准率 Precision', (prec * 100).toFixed(1) + '%'],
      ['查全率 Recall', (tpr * 100).toFixed(1) + '%', tpr < 0.35 ? 'warn' : 'ok'],
      ['F1-Score', f1.toFixed(3)],
      ['AUC（阈值无关）', auc.toFixed(3), 'ok'],
      ['TP / FP / FN / TN', `${Math.round(tp)} / ${Math.round(fp)} / ${Math.round(fn)} / ${Math.round(tn)}`]
    ]);

    view.visual.replaceChildren(svg, cards);
    if (curKey === 'imbalanced' && thresh >= 0.7) {
      view.status.textContent = `警惕准确率陷阱！当前准确率高达 ${(acc * 100).toFixed(1)}%，但查全率 Recall 仅 ${(tpr * 100).toFixed(1)}%（绝大多数正例被漏报）。注意右侧 ROC 与 AUC (${auc.toFixed(3)}) 在类别不平衡下依然保持稳定！`;
    } else {
      view.status.textContent = `调低阈值 τ 会提高 Recall（减少漏报 FN），但同时增加误报 FP 拉低 Precision；AUC = ${auc.toFixed(3)} 衡量模型整体的排序能力，不随单一阈值改变。`;
    }
  }
  render();
}

/* ---------------- 2. Activation & Vanishing Gradient Lab ---------------- */
function activation() {
  const view = panel('激活函数、导数饱和区与深层梯度消失模拟器');
  const fns = {
    sigmoid: { name: 'Sigmoid：1/(1+e⁻ᶻ)', f: z => 1 / (1 + Math.exp(-z)), df: z => { const p = 1 / (1 + Math.exp(-z)); return p * (1 - p); }, maxD: 0.25 },
    tanh: { name: 'Tanh：双曲正切', f: z => Math.tanh(z), df: z => 1 - Math.tanh(z) ** 2, maxD: 1.0 },
    relu: { name: 'ReLU：max(0, z)', f: z => Math.max(0, z), df: z => (z > 0 ? 1 : 0), maxD: 1.0 },
    lrelu: { name: 'LeakyReLU (α=0.1)', f: z => (z > 0 ? z : 0.1 * z), df: z => (z > 0 ? 1 : 0.1), maxD: 1.0 }
  };

  let curFn = 'sigmoid';
  let zVal = 1.5;
  let depth = 10;

  const fnSel = sel(Object.entries(fns).map(([k, v]) => [k, v.name]), v => { curFn = v; render(); });
  const zIn = el('input', '', { type: 'range', min: '-4.5', max: '4.5', step: '0.1', value: '1.5' });
  const zLbl = el('strong', '1.5');
  const dIn = el('input', '', { type: 'range', min: '1', max: '25', step: '1', value: '10' });
  const dLbl = el('strong', '10');

  zIn.addEventListener('input', () => { zVal = Number(zIn.value); zLbl.textContent = zVal.toFixed(1); render(); });
  dIn.addEventListener('input', () => { depth = Number(dIn.value); dLbl.textContent = String(depth); render(); });

  view.settings.append(lbl('激活函数：', fnSel), lbl('输入 z：', zIn), zLbl, lbl('网络深度 L：', dIn), dLbl);

  function render() {
    const cfg = fns[curFn];
    const fv = cfg.f(zVal);
    const dv = cfg.df(zVal);
    const chainGrad = Math.pow(Math.abs(dv), depth);

    const svg = s('svg', { class: 'plot', viewBox: '0 0 660 220' });

    // Left: f(z) & f'(z) (x: 34..324, y: 26..186)
    svg.append(s('text', { x: 179, y: 17, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 600 }, '激活函数 f(z)（蓝）与导数 f\'(z)（橙）'));
    const xMap = x => 179 + (x / 5) * 140;
    const yMax = curFn === 'relu' || curFn === 'lrelu' ? 4.5 : 1.3;
    const yMin = curFn === 'tanh' ? -1.3 : -0.6;
    const yMap = y => 186 - ((y - yMin) / (yMax - yMin)) * 156;

    svg.append(s('line', { class: 'axis', x1: 36, y1: yMap(0), x2: 324, y2: yMap(0) }));
    svg.append(s('line', { class: 'axis', x1: xMap(0), y1: 26, x2: xMap(0), y2: 188 }));

    let pF = '', pD = '';
    for (let i = 0; i <= 100; i++) {
      const x = -5 + i * 0.1;
      const yf = Math.max(yMin, Math.min(yMax, cfg.f(x)));
      const yd = Math.max(yMin, Math.min(yMax, cfg.df(x)));
      pF += (i === 0 ? 'M' : 'L') + xMap(x).toFixed(1) + ',' + yMap(yf).toFixed(1);
      pD += (i === 0 ? 'M' : 'L') + xMap(x).toFixed(1) + ',' + yMap(yd).toFixed(1);
    }
    svg.append(s('path', { d: pF, fill: 'none', stroke: 'var(--a)', 'stroke-width': 2.2 }));
    svg.append(s('path', { d: pD, fill: 'none', stroke: 'var(--c)', 'stroke-width': 2, 'stroke-dasharray': '5 3' }));
    svg.append(s('line', { x1: xMap(zVal), y1: 28, x2: xMap(zVal), y2: 186, stroke: 'var(--e)', 'stroke-width': 1.2, 'stroke-dasharray': '3 3' }));
    svg.append(s('circle', { cx: xMap(zVal), cy: yMap(Math.min(yMax, fv)), r: 4.5, fill: 'var(--a)' }));
    svg.append(s('circle', { cx: xMap(zVal), cy: yMap(dv), r: 4.5, fill: 'var(--e)' }));

    // Right: Gradient decay across L layers (x: 386..634, y: 30..186)
    svg.append(s('text', { x: 510, y: 17, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 600 }, `连乘梯度衰减 |f'(z)|ᵏ (k = 1 … ${depth})`));
    svg.append(s('line', { class: 'axis', x1: 386, y1: 186, x2: 634, y2: 186 }));
    svg.append(s('line', { class: 'axis', x1: 386, y1: 30, x2: 386, y2: 186 }));
    const barW = Math.min(20, 232 / depth - 2);
    for (let k = 1; k <= depth; k++) {
      const g = Math.pow(Math.abs(dv), k);
      const h = Math.max(1.5, g * 145);
      const bx = 392 + (k - 1) * (236 / depth);
      svg.append(s('rect', {
        x: bx, y: 186 - h, width: Math.max(3, barW), height: h, rx: 2,
        fill: g < 0.01 ? 'var(--e)' : 'var(--b)', opacity: 0.85
      }));
    }
    svg.append(s('text', { x: 510, y: 204, 'text-anchor': 'middle', 'font-size': 10.5 }, '反向传播经过层数 k'));

    const cards = metricGrid([
      ['激活输出 f(z)', fmt(fv, 4)],
      ['当前导数 f\'(z)', fmt(dv, 4), dv < 0.1 ? 'warn' : 'ok'],
      ['导数理论上限', fmt(cfg.maxD, 2)],
      [`${depth} 层连乘梯度`, chainGrad < 1e-4 && chainGrad > 0 ? chainGrad.toExponential(2) : fmt(chainGrad, 4), chainGrad < 1e-3 ? 'warn' : 'ok']
    ]);

    view.visual.replaceChildren(svg, cards);
    if (curFn === 'sigmoid') {
      view.status.textContent = `Sigmoid 导数最大值仅 0.25（在 z=0 处），即使不进饱和区，经过 ${depth} 层连乘后梯度也已衰减至 ${chainGrad.toExponential(2)}，这里只连乘激活导数，未计权重。`;
    } else if (curFn === 'relu' && zVal <= 0) {
      view.status.textContent = '此样本的 ReLU 梯度为 0（零点约定取 0）。若所有样本长期如此，才可能出现死神经元。改用 LeakyReLU 可在负半轴保留 0.1 的微小梯度。';
    } else {
      view.status.textContent = `${cfg.name} 在 z = ${zVal.toFixed(1)} 处导数为 ${fmt(dv, 3)}，经过 ${depth} 层反向传播后梯度保留比例为 ${chainGrad < 1e-4 && chainGrad > 0 ? chainGrad.toExponential(2) : fmt(chainGrad, 4)}。`;
    }
  }
  render();
}

/* ---------------- 3. CNN Output Size & Param Calculator ---------------- */
function conv() {
  const view = panel('CNN 卷积输出尺寸与参数量对比计算器');
  let I = 32, K = 3, S = 1, P = 1, Cin = 64, Cout = 128;

  const mkRange = (min, max, step, val, cb) => {
    const inp = el('input', '', { type: 'range', min, max, step, value: val });
    const out = el('strong', String(val));
    inp.addEventListener('input', () => { out.textContent = inp.value; cb(Number(inp.value)); render(); });
    return [inp, out];
  };

  const [inI, vI] = mkRange(7, 224, 1, I, v => { I = v; });
  const [inK, vK] = mkRange(1, 11, 2, K, v => { K = v; });
  const [inS, vS] = mkRange(1, 4, 1, S, v => { S = v; });
  const [inP, vP] = mkRange(0, 5, 1, P, v => { P = v; });
  const [inCi, vCi] = mkRange(3, 256, 1, Cin, v => { Cin = v; });
  const [inCo, vCo] = mkRange(16, 512, 16, Cout, v => { Cout = v; });

  let mid = 64;
  const [middle, midValue] = mkRange(8, 512, 8, mid, v => { mid = v; });
  const middleLabel = lbl('堆叠中间通道', middle);
  view.settings.append(middleLabel, midValue);
  const setPreset = (pI, pK, pS, pP, pCi, pCo) => {
    I = pI; K = pK; S = pS; P = pP; Cin = pCi; Cout = pCo;
    inI.value = I; vI.textContent = I; inK.value = K; vK.textContent = K;
    inS.value = S; vS.textContent = S; inP.value = P; vP.textContent = P;
    inCi.value = Cin; vCi.textContent = Cin; inCo.value = Cout; vCo.textContent = Cout;
    render();
  };

  view.settings.append(
    btn('5×5 与两层 3×3', () => {
      middle.value = midValue.textContent = mid = 64;
      setPreset(28, 5, 1, 2, 64, 64);
    }),
    btn('VGG 3×3 SAME', () => setPreset(32, 3, 1, 1, 64, 128)),
    btn('AlexNet 首层 11×11/4', () => setPreset(224, 11, 4, 2, 3, 96)),
    btn('GoogLeNet 5×5 对比', () => setPreset(28, 5, 1, 2, 192, 32)),
    btn('1×1 通道降维', () => setPreset(28, 1, 1, 0, 256, 64))
  );
  view.controls.append(
    lbl('输入 I：', inI), vI, lbl('核 K：', inK), vK,
    lbl('步长 S：', inS), vS, lbl('填充 P：', inP), vP,
    lbl('C_in：', inCi), vCi, lbl('C_out：', inCo), vCo
  );

  function render() {
    const rawOut = (I - K + 2 * P) / S + 1;
    const valid = I + 2 * P >= K;
    const O = valid ? Math.floor(rawOut) : 0;

    const stdParams = K * K * Cin * Cout;
    const dwParams = K * K * Cin + Cin * Cout; // Depthwise Separable
    const savePct = stdParams > 0 ? (1 - dwParams / stdParams) * 100 : 0;
    // Equivalent stacked 3x3 if K=5 (2 layers) or K=7 (3 layers)
    const stackCount = K === 5 ? 2 : K === 7 ? 3 : 0;
    middleLabel.hidden = midValue.hidden = !stackCount;
    const stackParams = stackCount ? 9 * mid * (Cin + Cout + (stackCount - 2) * mid) : 0;

    const bars = [
      ['标准卷积 (K×K×C_in×C_out)', stdParams, 'var(--a)'],
      ['深度可分离卷积 (K²C_in + C_inC_out)', dwParams, 'var(--b)']
    ];
    if (stackCount) {
      bars.push([`堆叠 ${stackCount} 层 3×3（中间 ${mid} 通道）`, stackParams, 'var(--c)']);
    }

    const maxP = Math.max(...bars.map(b => b[1]), 1);
    const comparison = el('div', '', {class:'comparison'});
    for (const [name, val, color] of bars) {
      const row = el('div');
      const bar = el('div', '', {class:'bar'});
      bar.style.width = 100 * val / maxP + '%';
      bar.style.backgroundColor = color;
      row.append(el('span', name), el('strong', val.toLocaleString()), bar);
      comparison.append(row);
    }

    const cards = metricGrid([
      ['输出尺寸 O×O', valid ? `${O} × ${O}` : '核大于输入！', valid ? 'ok' : 'warn'],
      ['标准卷积参数', fmtInt(stdParams)],
      ['深度可分离参数', fmtInt(dwParams), 'ok'],
      ['可分离省参比例', savePct.toFixed(1) + '%', savePct > 50 ? 'ok' : '']
    ]);

    view.visual.replaceChildren(comparison, cards);
    view.status.textContent = valid
      ? `输出公式 ⌊(${I} - ${K} + 2×${P}) / ${S}⌋ + 1 = ${O}${!Number.isInteger(rawOut) ? '（未整除，右侧/底部边缘将被截断）' : '（恰好整除）'}。标准卷积参数 ${stdParams.toLocaleString()}，深度可分离卷积为 ${dwParams.toLocaleString()}。${stackCount ? "堆叠权重数 " + stackParams + "（中间通道固定，步长均取 1 时比较感受野）。" : "改选 5 或 7 查看堆叠对照。"}`
      : '错误：输入加填充（I + 2P）小于卷积核尺寸 K，无法完成卷积，请增大填充 P 或缩小核 K。';
  }
  render();
}

/* ---------------- 4. Learning Rate Schedule Lab ---------------- */
function lr() {
  const view = panel('主流学习率衰减调度器对比实验室');
  let lr0 = 0.01, warmupPct = 10, curStep = 50;

  const wIn = el('input', '', { type: 'range', min: '0', max: '25', step: '1', value: '10' });
  const wVal = el('strong', '10%');
  const tIn = el('input', '', { type: 'range', min: '0', max: '100', step: '1', value: '50' });
  const tVal = el('strong', '50%');

  wIn.addEventListener('input', () => { warmupPct = Number(wIn.value); wVal.textContent = warmupPct + '%'; render(); });
  tIn.addEventListener('input', () => { curStep = Number(tIn.value); tVal.textContent = curStep + '%'; render(); });

  view.settings.append(
    lbl('Warmup 占比：', wIn), wVal,
    lbl('观察进度 t：', tIn), tVal
  );

  function sched(type, p) {
    const w = warmupPct / 100;
    if (w > 0 && p < w) return lr0 * (p / w);
    const u = w < 1 ? (p - w) / (1 - w) : 1;
    if (type === 'step') return lr0 * Math.pow(0.3, Math.floor(u * 3));
    if (type === 'exp') return lr0 * Math.pow(0.05, u);
    if (type === 'cos') return lr0 * 0.5 * (1 + Math.cos(Math.PI * u));
    if (type === 'sgdr') {
      const cycle = (u * 3) % 1;
      return lr0 * 0.5 * (1 + Math.cos(Math.PI * cycle));
    }
    return lr0;
  }

  function render() {
    const defs = [
      ['step', '分段阶梯 (Step)', 'var(--a)'],
      ['exp', '指数衰减 (Exp)', 'var(--c)'],
      ['cos', '余弦退火 (Cosine)', 'var(--b)'],
      ['sgdr', '余弦热重启 (SGDR)', 'var(--d)']
    ];

    const svg = s('svg', { class: 'plot', viewBox: '0 0 660 220' });
    const xMap = p => 48 + p * 580;
    const yMap = v => 186 - (v / lr0) * 148;

    svg.append(s('line', { class: 'axis', x1: 48, y1: 186, x2: 632, y2: 186 }));
    svg.append(s('line', { class: 'axis', x1: 48, y1: 30, x2: 48, y2: 186 }));
    if (warmupPct > 0) {
      svg.append(s('rect', { x: 48, y: 34, width: (warmupPct / 100) * 580, height: 152, fill: 'var(--c)', opacity: 0.08 }));
      svg.append(s('text', { x: 48 + (warmupPct / 200) * 580, y: 48, 'text-anchor': 'middle', 'font-size': 10, fill: 'var(--c)' }, 'Warmup'));
    }

    for (const [key, , col] of defs) {
      let d = '';
      for (let i = 0; i <= 200; i++) {
        const p = i / 200;
        d += (i === 0 ? 'M' : 'L') + xMap(p).toFixed(1) + ',' + yMap(sched(key, p)).toFixed(1);
      }
      svg.append(s('path', { d, fill: 'none', stroke: col, 'stroke-width': 2.1 }));
    }

    const cp = curStep / 100;
    svg.append(s('line', { x1: xMap(cp), y1: 30, x2: xMap(cp), y2: 186, stroke: 'var(--e)', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }));
    for (const [key, , col] of defs) {
      svg.append(s('circle', { cx: xMap(cp), cy: yMap(sched(key, cp)), r: 4, fill: col, stroke: 'var(--panel)', 'stroke-width': 1.2 }));
    }
    svg.append(s('text', { x: 340, y: 206, 'text-anchor': 'middle', 'font-size': 11 }, '训练进度 (0% → 100%)'));
    svg.append(s('text', { x: 18, y: 112, 'text-anchor': 'middle', 'font-size': 11, transform: 'rotate(-90 18 112)' }, '学习率 η'));

    const leg = el('div', '', { class: 'legend' });
    for (const [, name, col] of defs) {
      const span = el('span');
      span.append(el('i', '', { style: `background:${col}` }), document.createTextNode(name));
      leg.append(span);
    }

    const cards = metricGrid(defs.map(([key, name]) => [name, sched(key, cp).toFixed(5)]));
    view.visual.replaceChildren(leg, svg, cards);
    view.status.textContent = `当前进度 ${curStep}%。比较此刻各条曲线的学习率。热重启抬高步长，预热则让初期步长逐渐上升。曲线描述的是学习率，不代表实际损失。`;
  }
  render();
}

/* ---------------- Frame Theme & Height Sync ---------------- */
function connectFrame() {
  if (window.parent === window || !window.frameElement) return;
  const host = window.parent;
  const frame = window.frameElement;
  const embed = frame.closest('.dl-lab');
  if (embed?.dataset.title) frame.title = embed.dataset.title;
  const theme = host.document.documentElement;
  const syncTheme = () => {
    document.documentElement.dataset.theme = theme.dataset.theme === 'dark' ? 'dark' : 'light';
  };
  const themeObserver = new MutationObserver(syncTheme);
  themeObserver.observe(theme, { attributes: true, attributeFilter: ['data-theme'] });
  syncTheme();

  const resizeFrame = event => {
    if (event.source !== frame.contentWindow || event.origin !== host.location.origin || event.data?.type !== 'dl-lab-height') return;
    const h = event.data.height;
    if (Number.isInteger(h) && h >= 1 && h <= 16000) frame.style.height = h + 'px';
  };
  host.addEventListener('message', resizeFrame);
  let lastH = 0;
  const ro = new ResizeObserver(() => {
    const measured = Math.ceil(root.getBoundingClientRect().height) + 2;
    if (measured && measured !== lastH) {
      lastH = measured;
      host.postMessage({ type: 'dl-lab-height', height: measured }, host.location.origin);
    }
  });
  ro.observe(root);
  window.addEventListener('pagehide', () => {
    host.removeEventListener('message', resizeFrame);
    themeObserver.disconnect();
    ro.disconnect();
  });
}

// Small numeric experiments. All controls update from the same state.
function experiment(title, fields, draw) {
  const v = panel(title);
  const values = {};
  function refresh() {
    v.visual.replaceChildren();
    draw(v, values);
  }
  for (const [key, label, init, min, max, step] of fields) {
    values[key] = init;
    const out = el('output', init);
    const slider = el('input', '', {type:'range', min, max, step, value:init, 'aria-label':label});
    slider.oninput = () => {
      values[key] = +slider.value;
      out.textContent = slider.value;
      refresh();
    };
    v.settings.append(lbl(label, slider), out);
  }
  refresh();
}

function descent() {
  experiment('沿着斜率走 12 步', [['eta','学习率',0.6,0,2.5,0.1]], (v,{eta}) => {
    const ws = [0];
    for (let i=0; i<12; i++) ws.push(ws[i]-eta*(ws[i]-3));
    const limit = Math.max(...ws.map(w=>Math.abs(w-3)));
    const svg = s('svg',{class:'plot',viewBox:'0 0 380 158'});
    const points = ws.map((w,i)=>[40+27*i,75-(w-3)*57/limit]);
    svg.append(s('path',{d:'M36 75H375',class:'grid'}),s('text',{x:5,y:79,'font-size':11},'w=3'),
      s('polyline',{points:points.join(' '),fill:'none',stroke:'var(--a)','stroke-width':2}));
    points.forEach(([cx,cy],i)=>svg.append(s('circle',{cx,cy,r:3,fill:'var(--a)'}),
      s('text',{x:cx,y:149,'text-anchor':'middle','font-size':10},i)));
    v.visual.append(svg, metricGrid([['第一步',fmt(ws[1])],['第 12 步',fmt(ws[12])],['最终损失',fmt((ws[12]-3)**2/2,8)]]));
    v.status.textContent = '横轴为步数，纵轴为 w（自动缩放）。每步误差乘以 '+fmt(1-eta)+'。'+
      (eta===0?'停在原地。':eta===2?'等幅振荡。':eta>2?'误差绝对值越来越大。':eta>1?'交替越过目标，逐步靠近。':'从同一侧靠近目标。');
  });
}

function xor() {
  experiment('四个点能分开吗？',[['n','隐藏单元',1,1,2,1],['relu','ReLU 开关',1,0,1,1]],(v,{n,relu})=>{
    const f = z => relu ? Math.max(0,z) : z;
    const score = (x,y)=> f(x-y)+(n===2?f(y-x):0);
    const svg = s('svg',{class:'plot',viewBox:'0 0 340 186'});
    const samples = [[0,0],[1,0],[0,1],[1,1]];
    const region = !relu && n===2 ? '' : 'M130 170H250V50Z'+(n===2?' M90 130V10H210Z':'');
    // The plot covers [-.5, 1.5] on both axes.
    svg.append(s('rect',{x:90,y:10,width:160,height:160,fill:'var(--selected)'}),
      s('path',{d:region,fill:'var(--b)',opacity:.36}));
    let correct=0;
    for(const [x,y] of samples){
      const ok = +(score(x,y)>.5)===(x^y);
      correct+=+ok;
      svg.append(s('circle',{cx:130+80*x,cy:130-80*y,r:11,fill:ok?'var(--a)':'var(--e)'}),
        s('text',{x:x?265:12,y:134-80*y,'font-size':12},'('+x+','+y+') → '+(x^y)));
    }
    v.visual.append(svg);
    v.status.textContent = '正确 '+correct+'/4。绿色区域预测 1，红点表示错分。固定权重，计算 '+(relu?'ReLU':'恒等')+'(x−y)'+(n===2?' 加上反向差值经同一函数得到的结果':'')+'，大于 0.5 判为 1。';
  });
}

function backward() {
  experiment('从损失追到权重',[['w','权重 w',0.5,-1,2,0.1],['step','反传进度',0,0,3,1]],(v,{w,step})=>{
    const z=2*w, a=Math.tanh(z), d=a-1, g=d*(1-a*a);
    const rows=[['① dL/da = a−1',d],['② dL/dz = (dL/da)(1−a²)',g],['③ dL/dw = (dL/dz) × 2',2*g]];
    v.visual.append(metricGrid([['z = 2w',fmt(z)],['a = tanh(z)',fmt(a)],['L = (a−1)²/2',fmt(d*d/2)]]));
    rows.forEach(([label,val],i)=>v.visual.append(el('p',label+' = '+(i<step?fmt(val,6):'？'),{class:'trace'})));
    v.status.textContent = step<3?'从右往左算。拖动进度，逐项检查局部导数。':'学习率 0.1 时，新权重为 '+fmt(w-.2*g,6)+'。增大 w，观察饱和区的梯度。';
  });
}

function windowLab() {
  experiment('寻找竖直边缘',[['row','起始行',1,0,2,1],['col','起始列',0,0,2,1]],(v,{row,col})=>{
    const svg=s('svg',{class:'plot',viewBox:'0 0 360 165'});
    function cell(x,y,size,val,on){
      svg.append(s('rect',{x,y,width:size-2,height:size-2,rx:3,fill:on?'var(--selected)':'var(--surface)',stroke:on?'var(--a)':'var(--border)'}),
        s('text',{x:x+size/2-1,y:y+size/2+4,'text-anchor':'middle','font-size':12},val));
    }
    const pixel=(i,j)=>+(j>=2 && i!==4);
    for(let i=0;i<5;i++)for(let j=0;j<5;j++)
      cell(8+26*j,24+26*i,26,pixel(i,j),i>=row&&i<row+3&&j>=col&&j<col+3);
    let sum=0;
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      cell(155+28*j,50+28*i,28,j-1,false);
      let val=0;
      for(let k=0;k<3;k++) val+=pixel(i+k,j+2)-pixel(i+k,j);
      if(i===row&&j===col)sum=val;
      cell(264+28*j,50+28*i,28,val,i===row&&j===col);
    }
    ['输入','卷积核','特征图'].forEach((t,i)=>svg.append(s('text',{x:[50,172,284][i],y:16,'font-size':12},t)));
    v.visual.append(svg);
    v.status.textContent='当前位置输出 '+sum+' = 窗口右列之和 − 左列之和。横向移动，找出响应为零的位置。';
  });
}

function attention() {
  experiment('从分数到上下文',[['q','查询位置',2,1,4,1],['mask','因果遮罩',0,0,1,1]],(v,{q,mask})=>{
    const tokens=['我','爱','读','书'];
    const X=[[1,0],[0,1],[1,1],[2,0]];
    const scores=X.map(([a,b],i)=>mask&&i>=q?-Infinity:(a*X[q-1][0]+b*X[q-1][1])/Math.sqrt(2));
    const exp=scores.map(x=>Math.exp(x-Math.max(...scores)));
    const weights=exp.map(x=>x/exp.reduce((a,b)=>a+b));
    const out=[0,1].map(k=>weights.reduce((sum,w,i)=>sum+w*X[i][k],0));
    for(let i=0;i<4;i++){
      const line=el('div','',{class:'weight'});
      const bar=el('div');
      bar.style.width=weights[i]*100+'%';
      line.append(el('b',tokens[i]),bar,el('span',scores[i]===-Infinity?'已屏蔽':(weights[i]*100).toFixed(1)+'%'));
      v.visual.append(line);
    }
    v.status.textContent='查询「'+tokens[q-1]+'」，输出向量 ['+out.map(x=>fmt(x,3)).join(', ')+']。遮罩在归一化前生效，其余权重重新分配。';
  });
}

const demos = new Map(Object.entries({ roc, activation, conv, lr, descent, xor, backward, windowLab, attention }));
const demo = demos.get(new URLSearchParams(location.search).get('demo'));
if (demo) {
  const mount = () => {
    demo();
    root.querySelector('.controls').append(btn('重置', mount));
  };
  mount();
  connectFrame();
} else {
  root.textContent = '请从《深度学习从入门到实战》文章中打开对应互动实验。';
}
