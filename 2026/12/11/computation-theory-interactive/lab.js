'use strict';

const root = document.querySelector('#lab');
const svgNS = 'http://www.w3.org/2000/svg';

function html(tag, text = '', attributes = {}) {
  const element = document.createElement(tag);
  element.textContent = text;
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}

function svg(tag, attributes, text = '') {
  const element = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  element.textContent = text;
  return element;
}

function button(text, action) {
  const control = html('button', text, { type: 'button' });
  control.addEventListener('click', action);
  return control;
}

function label(text, control) {
  const wrapper = html('label', text + ' ');
  wrapper.append(control);
  return wrapper;
}

function select(options, change) {
  const control = html('select');
  for (const [value, text] of options) control.append(html('option', text, { value }));
  control.addEventListener('change', () => change(control.value));
  return control;
}

function ruleCard(caption, states, parts) {
  const card = html('div','',{class:'rule transition-card'});
  card.append(html('p',caption+' · '+states,{class:'transition-title'}));
  const actions = html('div','',{class:'transition-actions'});
  for(const [role,name,value] of parts){
    const item = html('span','',{class:'transition-action action-'+role});
    item.append(html('span',name),html('strong',value));
    actions.append(item);
  }
  card.append(actions);
  return card;
}

function panel(title) {
  const settings = html('div', '', { class: 'controls' });
  const controls = html('div', '', { class: 'controls transport' });
  const visual = html('div');
  const status = html('p', '', { role: 'status' });
  root.replaceChildren(html('h1', title), settings, controls, visual, status);
  return { settings, controls, visual, status };
}

function track(symbols, current = -1) {
  const strip = html('div', '', { class: 'track', tabindex: '0', 'aria-label': '符号轨迹' });
  const cells = html('div', '', { class: 'cells' });
  symbols.forEach((symbol, index) => {
    const cell = html('span', symbol, { class: index === current ? 'cell current' : 'cell' });
    if (index === current) cell.setAttribute('aria-current', 'step');
    cells.append(cell);
  });
  strip.append(cells);
  return strip;
}

function followCell(strip) {
  const current = strip.querySelector('.current');
  if (!current) return;
  const x = current.offsetLeft - strip.scrollLeft;
  if (x < 0 || x + current.offsetWidth > strip.clientWidth) {
    strip.scrollLeft = current.offsetLeft - (strip.clientWidth - current.offsetWidth) / 2;
  }
}

function timeline(view, start, step, render, seekable = false) {
  let history = [];
  let cursor = 0;
  let timer;
  let interval = 550;
  const previous = button('上一步', () => { pause(); cursor--; draw(); });
  const next = button('下一步', () => { pause(); advance(); });
  const play = button('自动播放', () => {
    if (timer) { pause(); draw(); return; }
    timer = setInterval(advance, interval);
    draw();
  });
  const reset = button('重置', initialize);
  view.controls.append(previous, next, play, reset);
  const slider = seekable ? html('input','',{type:'range',min:'0',max:'0',value:'0'}) : null;
  const position = seekable ? html('span') : null;
  const run = seekable ? button('运行至停机', () => {
    pause();
    cursor = history.length-1;
    draw();
  }) : null;
  if(slider){
    const progressLabel = label('运行进度',slider);
    progressLabel.append(position);
    view.controls.append(run,progressLabel);
    slider.addEventListener('input',() => {
      pause();
      cursor = Number(slider.value);
      draw();
    });
  }

  function pause() {
    clearInterval(timer);
    timer = undefined;
  }

  function draw() {
    const current = history[cursor];
    previous.disabled = !current || cursor === 0;
    next.disabled = play.disabled = !current || Boolean(current.done) || (seekable && cursor === history.length-1);
    play.textContent = timer ? '暂停' : '自动播放';
    if(slider){
      slider.max = String(Math.max(1,history.length-1));
      position.textContent = !current ? ' —' : history.at(-1).done
        ? ' '+cursor+' / '+(history.length-1)+' 步' : ' 第 '+cursor+' 步（预览上限 5000 步）';
      slider.value = String(cursor);
      slider.disabled = history.length<2;
      run.disabled = next.disabled;
    }
    if (current) render(current);
    if (seekable && current && !current.done && next.disabled) view.status.textContent = '已执行 5000 步，暂未停机。';
  }

  function advance() {
    if (!history[cursor] || history[cursor].done) return;
    if (cursor === history.length - 1) history.push(step(history[cursor]));
    cursor++;
    if (history[cursor].done || (seekable && cursor === history.length-1)) pause();
    draw();
  }

  function initialize() {
    pause();
    const initial = start();
    history = initial ? [initial] : [];
    // Precompute the bounded tape trace so seeking uses the entire run from step zero.
    if (seekable && initial) {
      while (!history.at(-1).done && history.length < 5001) history.push(step(history.at(-1)));
    }
    cursor = 0;
    if (!initial) view.visual.replaceChildren();
    draw();
  }

  function setSpeed(delay) {
    interval = delay;
    if (timer) {
      pause();
      timer = setInterval(advance, interval);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && timer) { pause(); draw(); }
  });
  return { initialize, setSpeed };
}

function inputField(view) {
  const input = html('input', '', { type: 'text', maxlength: '24', autocomplete: 'off', spellcheck: 'false' });
  const examples = html('div', '', { class: 'examples' });
  view.settings.append(label('输入串', input), examples);
  function configure(samples, initialize) {
    input.value = samples[0];
    examples.replaceChildren(...samples.map(value => button(value || '空串 ε', () => {
      input.value = value;
      initialize();
    })));
    initialize();
  }
  function read(alphabet) {
    const value = input.value;
    if ([...value].every(symbol => alphabet.includes(symbol))) {
      input.removeAttribute('aria-invalid');
      return value;
    }
    input.setAttribute('aria-invalid', 'true');
    view.status.textContent = '只允许 ' + [...alphabet].join('、') + '。输入空串时留空。';
    return null;
  }
  return { input, configure, read };
}

const automataPresets = {
  suffix: {
    name: '以 01 结尾 · DFA', labels: { A:'S₀', B:'S₁', C:'S₂' }, alphabet: '01', samples: ['0101', '010', ''],
    states: { A: '无匹配后缀', B: '末位是 0', C: '末尾是 01' }, start: 'A', accept: ['C'],
    edges: [['A','A','1'],['A','B','0'],['B','B','0'],['B','C','1'],['C','B','0'],['C','A','1']]
  },
  contains: {
    name: '包含 101 · DFA', labels: { A:'S', B:'S₁', C:'S₂', D:'S₃' }, alphabet: '01', samples: ['1101', '1001', ''],
    states: { A: '无匹配前缀', B: '匹配到 1', C: '匹配到 10', D: '找到 101' }, start: 'A', accept: ['D'],
    edges: [['A','A','0'],['A','B','1'],['B','B','1'],['B','C','0'],['C','A','0'],['C','D','1'],['D','D','01']]
  },
  multiples: {
    name: '0 的个数是 2 或 3 的倍数 · NFA', labels: { S:'S', A:'S₂', B:'S₁', C:'S₅', D:'S₃', E:'S₄' }, alphabet: '0', samples: ['000', '00000', ''],
    states: { S: '分流', A: '除以 2 余 0', B: '除以 2 余 1', C: '除以 3 余 0', D: '除以 3 余 1', E: '除以 3 余 2' },
    start: 'S', accept: ['A','C'], positions: { S:[44,132], A:[152,67], B:[277,67], C:[152,190], D:[277,190], E:[402,190] },
    edges: [['S','A','ε'],['S','C','ε'],['A','B','0'],['B','A','0'],['C','D','0'],['D','E','0'],['E','C','0']]
  }
};

function closure(machine, starting, edges) {
  const reachable = new Set(starting);
  for (const state of reachable) {
    machine.edges.forEach(([from, to, symbols], id) => {
      if (from === state && symbols === 'ε') {
        reachable.add(to);
        edges.add(id);
      }
    });
  }
  return [...reachable];
}

function automataDiagram(machine, state) {
  const branching = Boolean(machine.positions);
  const positions = machine.positions ?? Object.fromEntries(Object.keys(machine.states).map((key, i) => [key, [55 + 106*i, 87]]));
  const drawing = svg('svg', { viewBox: '0 0 460 ' + (branching ? '270' : '170'), role: 'img', 'aria-label': '自动机状态图' });
  const defs = svg('defs', {});
  for (const [id, className] of [['arrow','arrow'],['active-arrow','arrow selected']]) {
    const marker = svg('marker', { id, viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 6, markerHeight: 6, orient: 'auto' });
    marker.append(svg('path', { d: 'M0 0 8 4 0 8z', class: className }));
    defs.append(marker);
  }
  drawing.append(defs);
  const [sx, sy] = positions[machine.start];
  drawing.append(svg('path', { d: 'M8 '+sy+' H'+(sx-23), class: 'edge', 'marker-end': 'url(#arrow)' }));
  machine.edges.forEach(([from, to, symbols], id) => {
    const [x,y] = positions[from];
    const [tx,ty] = positions[to];
    const span = Math.hypot(tx-x,ty-y);
    let path, lx, ly;
    if (from === to) {
      path = 'M '+(x-13)+' '+(y-16)+' C '+(x-39)+' '+(y-66)+' '+(x+39)+' '+(y-66)+' '+(x+13)+' '+(y-16);
      lx = x; ly = y-61;
    } else if (span > 170 && ty === y) {
      path = 'M '+x+' '+(y+22)+' Q '+((x+tx)/2)+' '+(y+88)+' '+tx+' '+(ty+22);
      lx = (x+tx)/2; ly = y+58;
    } else {
      const dx = (tx-x)/span, dy = (ty-y)/span;
      const bend = machine.edges.some(([a,b]) => a === to && b === from) ? -34 : 0;
      const mx = (x+tx)/2 - dy*bend, my = (y+ty)/2 + dx*bend;
      const tangent = Math.hypot(tx-mx,ty-my);
      const endX = tx + (mx-tx)*22/tangent, endY = ty + (my-ty)*22/tangent;
      path = 'M '+(x+dx*22)+' '+(y+dy*22)+' Q '+mx+' '+my+' '+endX+' '+endY;
      lx = (x+tx)/2 - dy*bend*.55; ly = (y+ty)/2 + dx*bend*.55 - 7;
    }
    const active = state.edges.has(id);
    drawing.append(svg('path', { d: path, class: active ? 'edge selected' : 'edge', 'marker-end': active ? 'url(#active-arrow)' : 'url(#arrow)' }),
      svg('text', { x:lx, y:ly, class: active ? 'symbol selected' : 'symbol' }, [...symbols].join('、')));
  });
  for (const [key, [x,y]] of Object.entries(positions)) {
    const active = state.states.includes(key);
    drawing.append(svg('circle', { cx:x, cy:y, r:21, class:active ? 'node current' : 'node' }));
    if (machine.accept.includes(key)) drawing.append(svg('circle', { cx:x, cy:y, r:17, class:'edge' }));
    drawing.append(svg('text', { x,y:y+5,class:'symbol' },machine.labels[key]),
      svg('text', { x,y:y+37,class:'state-caption' },machine.states[key]));
  }
  return drawing;
}

function automata() {
  const view = panel('DFA / NFA 状态模拟器');
  const field = inputField(view);
  let machine = automataPresets.suffix;
  const model = timeline(view, () => {
    const input = field.read(machine.alphabet);
    if (input === null) return null;
    const edges = new Set();
    return { input, index:0, edges, states:closure(machine,[machine.start],edges), done:!input };
  }, state => {
    const symbol = state.input[state.index];
    const direct = [];
    const edges = new Set();
    machine.edges.forEach(([from,to,symbols], id) => {
      if (state.states.includes(from) && symbols.includes(symbol)) { direct.push(to); edges.add(id); }
    });
    const index = state.index + 1;
    return { ...state, index, edges, states:closure(machine,direct,edges), done:index === state.input.length };
  }, state => {
    const strip = track([...state.input], state.done ? -1 : state.index);
    view.visual.replaceChildren(automataDiagram(machine,state),strip);
    followCell(strip);
    const current = state.states.map(key => machine.labels[key]+' '+machine.states[key]).join('、') || '无可达状态';
    const last = state.index ? '刚读入 '+state.input[state.index-1]+'。' : '位于起点闭包。';
    const result = state.states.some(key => machine.accept.includes(key)) ? '接受' : '拒绝';
    view.status.textContent = last + ' 当前：' + current + '。' + (state.done ? ' 输入读完，'+result+'。' : '');
  });
  view.settings.prepend(label('预设',select(Object.entries(automataPresets).map(([key,preset]) => [key,preset.name]), key => {
    machine = automataPresets[key];
    field.configure(machine.samples, model.initialize);
  })));
  field.input.addEventListener('input', model.initialize);
  field.configure(machine.samples,model.initialize);
}

const grammars = {
  brackets: { name:'匹配括号', start:'S', rules:{S:[['(','S',')','S'],[]]} },
  marked: { name:'0 与 1 等量，中间有 #', start:'A', rules:{A:[['0','A','1'],['B']], B:[['#']]} },
  reverse: { name:'偶数长度回文', start:'S', rules:{S:[['0','S','0'],['1','S','1'],[]]} }
};

function grammar() {
  const view = panel('自由展开 CFG 推导树');
  let grammar = grammars.brackets;
  let tree, nextId, selected;
  const history = [];
  const pick = select([], value => { selected = Number(value); draw(); });
  const rules = select([], () => {});
  const expand = button('应用产生式', () => {
    const node = leaves(tree).find(leaf => leaf.id === selected);
    if (!node || !grammar.rules[node.symbol]) return;
    const production = grammar.rules[node.symbol][Number(rules.value)];
    if (!production) return;
    history.push({ tree: structuredClone(tree), nextId, selected });
    node.children = (production.length ? production : ['ε']).map(symbol => ({symbol,id:nextId++}));
    const remaining = leaves(tree).find(leaf => grammar.rules[leaf.symbol]);
    selected = remaining?.id;
    draw();
  });
  const undo = button('撤销展开', () => {
    ({tree,nextId,selected} = history.pop());
    draw();
  });
  view.settings.append(label('文法',select(Object.entries(grammars).map(([key,preset]) => [key,preset.name]), key => {
    grammar = grammars[key];
    reset();
  })));
  view.controls.append(label('选择变元',pick),label('产生式',rules),expand,undo,button('重置',reset));

  function leaves(node) { return node.children ? node.children.flatMap(leaves) : [node]; }

  function reset() {
    tree = {symbol:grammar.start,id:0};
    nextId = 1;
    selected = 0;
    history.length = 0;
    draw();
  }

  function draw() {
    const frontier = leaves(tree);
    const candidates = frontier.filter(node => grammar.rules[node.symbol]);
    pick.replaceChildren(...frontier.flatMap((node,i) => grammar.rules[node.symbol]
      ? [html('option',node.symbol+'（句型第 '+(i+1)+' 位）',{value:node.id})] : []));
    if (selected !== undefined) pick.value = selected;
    const node = candidates.find(candidate => candidate.id === selected);
    rules.replaceChildren(...(node ? grammar.rules[node.symbol].map((production,i) =>
      html('option',node.symbol+' → '+(production.join('') || 'ε'),{value:i})) : []));
    const limit = history.length >= 100;
    expand.disabled = !node || limit;
    pick.disabled = rules.disabled = !node;
    undo.disabled = !history.length;

    const positions = [];
    const connectors = [];
    let leafIndex = 0;
    function layout(item, depth) {
      const children = item.children?.map(child => layout(child,depth+1));
      const x = children ? (children[0].x + children.at(-1).x)/2 : 24+leafIndex++*38;
      const y = 24 + depth*49;
      const placed = { x,y,item };
      positions.push(placed);
      if (children) connectors.push(...children.map(child => [placed,child]));
      return placed;
    }
    layout(tree,0);
    const width = Math.max(85,leafIndex*38+10);
    const height = Math.max(...positions.map(position => position.y))+24;
    const drawing = svg('svg',{width,height,viewBox:'0 0 '+width+' '+height,role:'img','aria-label':'当前推导树'});
    for (const [parent,child] of connectors) drawing.append(svg('line',{x1:parent.x,y1:parent.y,x2:child.x,y2:child.y,class:'edge'}));
    for (const {x,y,item} of positions) {
      drawing.append(svg('circle',{cx:x,cy:y,r:14,class:item.id===selected?'node current':'node'}),
        svg('text',{x,y:y+5,class:'symbol'},item.symbol));
    }
    const scroll = html('div','',{class:'tree-track',tabindex:'0','aria-label':'可横向滚动的推导树'});
    scroll.append(drawing);
    const form = frontier.filter(item => item.symbol!=='ε').map(item => item.symbol).join('') || 'ε';
    view.visual.replaceChildren(html('p',(candidates.length?'当前句型：':'生成的字符串：')+form,{class:'sentential'}),scroll);
    view.status.textContent = limit ? '已达到展示上限，可以撤销或重置。' :
      candidates.length ? '任选一个未展开的变元，再选产生式。' : '所有变元均已展开。';
  }

  reset();
}

const pdaMachines = {
  pairs: {
    title:'等量的 0 与 1', alphabet:'01', samples:['0011','001','0101',''],
    states:['准备栈底','压入 0','匹配 1','接受'], accepts:[4],
    rules:[
      [1,2,'','','$'], [2,2,'0','','0'], [2,3,'','',''],
      [3,3,'1','0',''], [3,4,'','$','']
    ]
  },
  compare: {
    title:'三段计数：比较 a 与 b，或 a 与 c', alphabet:'abc', samples:['aabcc','aabbc','aacc','ccc','bb','abb',''],
    states:['准备栈底','压入 a','用 b 抵消','跳过 c','跳过 b','用 c 抵消','接受'], accepts:[4,7],
    rules:[
      [1,2,'','','$'], [2,2,'a','','a'],
      [2,3,'b','a',''], [2,3,'','',''], [2,5,'b','',''], [2,6,'','',''],
      [3,3,'b','a',''], [3,4,'','$',''], [4,4,'c','',''],
      [5,5,'b','',''], [5,6,'','',''], [6,6,'c','a',''], [6,7,'','$','']
    ]
  },
  palindrome: {
    title:'偶数长度回文：猜中点', alphabet:'01', samples:['0110','010010','010','0101',''],
    states:['准备栈底','保存前半','反向核对','接受'], accepts:[4],
    rules:[
      [1,2,'','','$'], [2,2,'0','','0'], [2,2,'1','','1'], [2,3,'','',''],
      [3,3,'0','0',''], [3,3,'1','1',''], [3,4,'','$','']
    ]
  }
};

function pdaStep(machine, snapshot) {
  const branches = snapshot.branches.flatMap(branch => {
    if (branch.result) return [branch];
    const available = machine.rules.filter(([from,,read,pop]) =>
      branch.state===from && (!read || read===snapshot.input[branch.index]) && (!pop || pop===branch.stack.at(-1)));
    if (!available.length) return [{...branch,result:'拒绝',reason:branch.index===snapshot.input.length?'输入已读完，但无法进入接受状态。':'当前输入与栈顶没有可用转移。'}];
    return available.map((rule,choice) => {
      const [,target,read,pop,push] = rule;
      const stack = [...branch.stack];
      if (pop) stack.pop();
      if (push) stack.push(push);
      const index = branch.index + Number(Boolean(read));
      const accepted = index===snapshot.input.length && machine.accepts.includes(target);
      return {
        id:available.length>1?branch.id+'.'+(choice+1):branch.id,state:target,index,stack,rule,
        result:accepted?'接受':'',reason:accepted?'输入用尽，当前处于接受状态。':''
      };
    });
  });
  return { ...snapshot,branches,round:snapshot.round+1,done:branches.every(branch=>branch.result) };
}

function pdaDiagram(machine, branch, stateName) {
  const compare = machine === pdaMachines.compare;
  const positions = compare
    ? [[48,115],[145,115],[246,73],[372,73],[222,168],[321,168],[421,168]]
    : [[48,86],[162,86],[276,86],[390,86]];
  const drawing = svg('svg',{viewBox:'0 0 470 '+(compare?224:147),role:'img',
    'aria-label':'PDA 状态图，当前状态 '+stateName(branch.state)});
  const definitions = svg('defs',{});
  for (const [id, cls] of [['pda-arrow','arrow'],['pda-arrow-current','arrow selected']]) {
    const marker = svg('marker',{id,viewBox:'0 0 8 8',refX:7,refY:4,markerWidth:6,markerHeight:6,orient:'auto'});
    marker.append(svg('path',{d:'M0 0 8 4 0 8Z',class:cls}));
    definitions.append(marker);
  }
  drawing.append(definitions);
  drawing.append(svg('path',{d:'M8 '+positions[0][1]+' H28',class:'edge','marker-end':'url(#pda-arrow)'}));

  const links = new Map();
  for (const rule of machine.rules) {
    const [from,to] = rule;
    const key = from+':'+to;
    if (!links.has(key)) links.set(key,[]);
    links.get(key).push(rule);
  }
  for (const rules of links.values()) {
    const [from,to] = rules[0];
    const [x,y] = positions[from-1], [tx,ty] = positions[to-1];
    const [dx,dy] = [tx-x,ty-y];
    const radius = 19;
    const distance = Math.hypot(dx,dy);
    const loop = from===to;
    const below = loop && compare && y>100;
    const dir = below?1:-1;
    const bend = loop?0:radius/distance;
    const skipsB = compare && from===2 && to===6;
    const path = loop
      ? 'M '+(x-12)+' '+(y+dir*14)+' C '+(x-31)+' '+(y+dir*57)+' '+(x+31)+' '+(y+dir*57)+' '+(x+12)+' '+(y+dir*14)
      : skipsB
        ? 'M '+(x+19)+' '+y+' Q '+(tx-13)+' '+(y+1)+' '+(tx-4)+' '+(ty-19)
        : 'M '+(x+dx*bend)+' '+(y+dy*bend)+' L '+(tx-dx*bend)+' '+(ty-dy*bend);
    const active = rules.includes(branch.rule);
    drawing.append(svg('path',{d:path,class:active?'edge selected':'edge',
      'marker-end':active?'url(#pda-arrow-current)':'url(#pda-arrow)'}));
    const captionX = loop?x:(x+tx)/2;
    const captionY = loop?y+(below?49:-56):skipsB?y+14:(y+ty)/2-7;
    for (const [line,rule] of rules.entries()){
      const [,,read,pop,push] = rule;
      const labelText = (read||'ε')+','+(pop||'ε')+'→'+(push||'ε');
      drawing.append(svg('text',{x:captionX,y:captionY+line*12,
        class:rule===branch.rule?'pda-edge-label selected':'pda-edge-label'},labelText));
    }
  }

  for (const [index,[x,y]] of positions.entries()) {
    const state = index+1;
    drawing.append(svg('circle',{cx:x,cy:y,r:18,class:state===branch.state?'node current':'node'}));
    if (machine.accepts.includes(state)) drawing.append(svg('circle',{cx:x,cy:y,r:14,class:'edge'}));
    drawing.append(svg('text',{x,y:y+5,class:'symbol'},stateName(state)));
  }
  return drawing;
}

function pdaExample(machine) {
  const view = panel(machine.title);
  const field = inputField(view);
  const branchLabel = label('观察分支',html('select'));
  const picker = branchLabel.querySelector('select');
  branchLabel.hidden = true;
  view.settings.append(branchLabel);
  const subscript = '₀₁₂₃₄₅₆₇₈₉';
  const stateName = state => 'q'+subscript[state];
  let selection = '1';
  let current;
  picker.addEventListener('change', () => {
    selection = picker.value;
    draw(current);
  });

  function draw(snapshot) {
    current = snapshot;
    const { branches,input,round,done } = snapshot;
    const branch = branches.find(item=>item.id===selection)
      ?? branches.find(item=>item.id.startsWith(selection+'.'))
      ?? branches.find(item=>!item.result)
      ?? branches[0];
    selection = branch.id;
    const accepted = branches.filter(item=>item.result==='接受').length;
    const live = branches.filter(item=>!item.result).length;
    branchLabel.hidden = branches.length<2;
    picker.replaceChildren(...branches.map(item=>html('option','分支 '+item.id+' · '+stateName(item.state)+' · '+(item.result||'运行中'),{value:item.id})));
    picker.value = selection;

    const layout = html('div','',{class:'stack-layout'});
    const route = html('div');
    const strip = track(input ? [...input] : ['ε'],branch.index<input.length?branch.index:-1);
    const status = html('p','状态：'+stateName(branch.state)+' · '+machine.states[branch.state-1]);
    const progress = html('progress','',{max:Math.max(1,input.length),value:input.length?branch.index:Number(Boolean(branch.result)),'aria-label':'输入读取进度'});
    route.append(status,html('p','已读 '+branch.index+' / '+input.length+' 个字符'),progress,strip);
    if (branch.rule) {
      const [from,to,read,pop,push] = branch.rule;
      route.append(ruleCard('刚执行',stateName(from)+' → '+stateName(to),[
        ['read','读取',read||'ε（不读）'],
        ['pop','弹栈',pop||'ε（不弹）'],
        ['write','压栈',push||'ε（不压）']
      ]));
    } else {
      route.append(html('p','从 '+stateName(1)+' 出发，栈为空。',{class:'muted'}));
    }
    if (branch.reason) route.append(html('p',branch.reason,{class:'muted'}));

    const stackView = html('div','',{class:'stack-view'});
    const column = html('div','',{class:'stack-column','aria-label':'栈顶到栈底'});
    const topDown = [...branch.stack].reverse();
    for (const [index,symbol] of topDown.entries()) column.append(html('div',symbol,{class:index?'cell':'cell current'}));
    if (!topDown.length) column.append(html('div','空',{class:'cell'}));
    stackView.append(html('p','栈顶'),column,html('p','栈底'));
    layout.append(route,stackView);
    view.visual.replaceChildren(pdaDiagram(machine,branch,stateName),layout);
    followCell(strip);
    view.status.textContent = '第 '+round+' 轮 · '+live+' 条运行中 · '+accepted+' 条接受。'+
      (done ? (accepted?' 至少一条分支接受，整串接受。':' 所有分支都失败，整串拒绝。') : '');
  }

  const model = timeline(view, () => {
    const input = field.read(machine.alphabet);
    branchLabel.hidden = true;
    if(input===null) return null;
    selection = '1';
    return { input,branches:[{ id:'1',state:1,index:0,stack:[],result:'' }],round:0 };
  }, snapshot => pdaStep(machine,snapshot),draw);
  field.input.addEventListener('input',model.initialize);
  field.configure(machine.samples,model.initialize);
}

function stack() {
  const selected = new URLSearchParams(location.search).get('machine');
  if (Object.hasOwn(pdaMachines,selected)) {
    pdaExample(pdaMachines[selected]);
    return;
  }
  const view = panel('PDA 栈模拟器');
  const field = inputField(view);
  const model = timeline(view, () => {
    const input = field.read('()');
    if (input === null) return null;
    return { input,index:0,stack:['$'],phase:'读取',action:'栈底就绪。' };
  }, state => {
    const { input,index } = state;
    const symbol = input[index];
    const stack = [...state.stack];
    if (symbol === undefined) {
      const ok = stack.length === 1;
      return {...state,done:true,phase:ok?'接受':'拒绝',action:ok?'输入读完且栈只剩底标记。':'输入读完，仍有左括号没有配对。'};
    }
    if (symbol === ')' && stack.length === 1) return {...state,index:index+1,done:true,phase:'拒绝',action:'读到右括号时，栈上没有可匹配的左括号。'};
    if (symbol === '(') stack.push(symbol);
    else stack.pop();
    return {...state,index:index+1,stack,action:symbol==='('?'读到左括号，压入栈顶。':'读到右括号，弹出栈顶。'};
  }, state => {
    const layout = html('div','',{class:'stack-layout'});
    const input = html('div');
    const strip = track([...state.input,'ε'],state.index);
    const stateLabel = { 读取:'q₂ · 读取', 接受:'q₃ · 接受', 拒绝:'拒绝' };
    input.append(html('p','状态：'+stateLabel[state.phase]),html('p','剩余输入：'+(state.input.slice(state.index)||'ε')),strip);
    const column = html('div','',{class:'stack-column','aria-label':'从上到下显示栈顶到栈底'});
    [...state.stack].reverse().forEach((symbol,index) => column.append(html('div',symbol,{class:index?'cell':'cell current'})));
    const stackView = html('div','',{class:'stack-view'});
    stackView.append(html('p','栈顶'),column,html('p','栈底'));
    layout.append(input,stackView);
    view.visual.replaceChildren(layout);
    followCell(strip);
    view.status.textContent = state.action;
  });
  field.input.addEventListener('input',model.initialize);
  field.configure(['(())','(()',')(',''],model.initialize);
}

function threeTapeBlocks(offset) {
  const [a,b,c] = offset ? ['a','b','c'] : ['0','1','2'];
  const symbols = [a,b,c,'X','Y','Z'];
  const scan = (state,read) => Object.fromEntries(read.map(symbol=>[symbol,[state,symbol,1]]));
  return {
    name:offset?'三段配对外加一个 b 和 c':'三段等量配对',
    alphabet:a+b+c,
    samples:offset?['aabbbccc','abbcc','abbc','bc','']:['001122','00112','012','021',''],
    labels:{start:'q₀',first:'q₁',second:'q₂',third:'q₃',back:'q₄',pick:'q₅',findB:'q₆',findC:'q₇',verify:'q₈'},
    states:{start:'检查起始符号',first:'检查第一段',second:'检查第二段',third:'检查第三段',back:'回到左端',
      pick:'选择下一项',findB:'匹配第二段',findC:'匹配第三段',verify:'检查剩余标记'},
    rules:{
      start:{[a]:['first',a,1], ...(offset?{[b]:['second','Y',1]}:{'□':['accept','□',0]})},
      first:{...scan('first',[a]),[b]:['second',offset?'Y':b,1]},
      second:{...scan('second',[b]),[c]:['third',offset?'Z':c,1]},
      third:{...scan('third',[c]),'□':['back','□',-1]},
      back:{...Object.fromEntries(symbols.map(symbol=>[symbol,['back',symbol,-1]])),'⊢':['pick','⊢',1]},
      pick:{X:['pick','X',1],[a]:['findB','X',1],Y:['verify','Y',1],Z:['verify','Z',1]},
      findB:{...scan('findB',[a,'Y']),[b]:['findC','Y',1]},
      findC:{...scan('findC',[b,'Z']),[c]:['back','Z',-1]},
      verify:{...scan('verify',['Y','Z']),'□':['accept','□',0]}
    }
  };
}

const tapeMachines = {
  pairs: {
    name:'等量的 0 与 1',alphabet:'01',samples:['0011','001','0101',''],
    labels:{start:'q₀',match:'q₁',rewind:'q₂',verify:'q₃'},
    states:{start:'找未配对的 0',match:'找未配对的 1',rewind:'返回左端',verify:'检查余下的 1'},
    rules:{
      start:{X:['start','X',1],0:['match','X',1],Y:['verify','Y',1]},
      match:{0:['match','0',1],Y:['match','Y',1],1:['rewind','Y',-1]},
      rewind:{0:['rewind','0',-1],1:['rewind','1',-1],X:['rewind','X',-1],Y:['rewind','Y',-1],'⊢':['start','⊢',1]},
      verify:{Y:['verify','Y',1],'□':['accept','□',0]}
    }
  },
  triple: {
    name:'三段等量配对',alphabet:'012',samples:['001122','00112','012','021',''],
    labels:{start:'q₀',findB:'q₁',findC:'q₂',back:'q₃',pick:'q₄',verify:'q₅'},
    states:{start:'开始第一轮',findB:'向右找 1',findC:'向右找 2',back:'向左返回',
      pick:'找下一轮的 0',verify:'检查剩余字符'},
    rules:{
      start:{0:['findB','X',1],'□':['accept','□',0]},
      findB:{0:['findB','0',1],Y:['findB','Y',1],1:['findC','Y',1]},
      findC:{1:['findC','1',1],Z:['findC','Z',1],2:['back','Z',-1]},
      back:{0:['back','0',-1],1:['back','1',-1],2:['back','2',-1],
        X:['back','X',-1],Y:['back','Y',-1],Z:['back','Z',-1],'⊢':['pick','⊢',1]},
      pick:{X:['pick','X',1],0:['findB','X',1],Y:['verify','Y',1]},
      verify:{Y:['verify','Y',1],Z:['verify','Z',1],'□':['accept','□',0]}
    }
  },
  offset: threeTapeBlocks(true),
  parity: {
    name:'偶数个 0',alphabet:'0',samples:['000000','000','00',''],
    labels:{start:'q₀',odd:'q₁'},
    states:{start:'已读偶数个 0',odd:'已读奇数个 0'},
    rules:{start:{0:['odd','0',1],'□':['accept','□',0]},odd:{0:['start','0',1]}}
  },
  firstOnly: {
    name:'首符号只出现一次',alphabet:'012',samples:['0122','1201','2',''],
    labels:{start:'q₀',no0:'q₁',no1:'q₂',no2:'q₃'},
    states:{start:'读取首符号',no0:'余下不能出现 0',no1:'余下不能出现 1',no2:'余下不能出现 2'},
    rules:{
      start:{0:['no0','0',1],1:['no1','1',1],2:['no2','2',1]},
      no0:{1:['no0','1',1],2:['no0','2',1],'□':['accept','□',0]},
      no1:{0:['no1','0',1],2:['no1','2',1],'□':['accept','□',0]},
      no2:{0:['no2','0',1],1:['no2','1',1],'□':['accept','□',0]}
    }
  },
  powers: {
    name:'0 的个数是 2 的幂',alphabet:'0',samples:['00000000','000000','0',''],
    labels:{ start:'q₀',single:'q₁',even:'q₂',odd:'q₃',back:'q₄' },
    states:{ start:'扫描本轮第一个 0',single:'本轮仅见一个 0',even:'本轮见到偶数个 0',odd:'本轮见到至少三个 0 且为奇数',back:'返回左端准备下一轮' },
    rules:{
      start:{0:['single','0',1],X:['start','X',1]},
      single:{0:['even','X',1],X:['single','X',1],'□':['accept','□',0]},
      even:{0:['odd','0',1],X:['even','X',1],'□':['back','□',-1]},
      odd:{0:['even','X',1],X:['odd','X',1]},
      back:{0:['back','0',-1],X:['back','X',-1],'⊢':['start','⊢',1]}
    }
  }
};

function tape() {
  const view = panel('图灵机纸带模拟器');
  const field = inputField(view);
  const requested = new URLSearchParams(location.search).get('machine');
  const fixed = Object.hasOwn(tapeMachines,requested);
  let key = fixed?requested:'pairs';
  let machine = tapeMachines[key];
  const graphPanel = html('div','',{class:'tm-state-map'});
  let graph;
  let latest;
  function refreshGraph() {
    if(!graph || !latest) return;
    const groups = [...graph.querySelectorAll('g.node,g.edge')];
    for (const group of groups) {
      const id = group.querySelector('title')?.textContent;
      group.classList.toggle('current',id===latest.state);
      group.classList.toggle('selected',id?.replace(/:(?:nw|ne|sw|se)\b/g,'')===latest.previous+'->'+latest.state);
    }
    graph.querySelector('.tm-implicit')?.remove();
    if(latest.state==='reject' && latest.previous){
      const findState = id => groups.find(group=>group.querySelector('title')?.textContent===id)?.querySelector('ellipse');
      const from = findState(latest.previous), to = findState('reject');
      if(from && to){
        const x=Number(from.getAttribute('cx')), y=Number(from.getAttribute('cy'));
        const tx=Number(to.getAttribute('cx')), ty=Number(to.getAttribute('cy'));
        const span=Math.hypot(tx-x,ty-y);
        const begin=Number(from.getAttribute('rx'))/span, end=Number(to.getAttribute('rx'))/span;
        graph.querySelector('g.graph').append(svg('path',{
          d:'M '+(x+(tx-x)*begin)+' '+(y+(ty-y)*begin)+' L '+(tx-(tx-x)*end)+' '+(ty-(ty-y)*end),
          class:'tm-implicit','marker-end':'url(#tm-reject-arrow)'
        }));
      }
    }
    graph.setAttribute('aria-label','图灵机状态图，当前状态 '+stateName(latest.state));
  }

  async function loadGraph(id) {
    graph = undefined;
    graphPanel.textContent = '正在加载状态图…';
    try {
      const response = await fetch('tm-live-'+id+'.svg');
      if (!response.ok) throw new Error('State graph unavailable');
      const parsed = new DOMParser().parseFromString(await response.text(),'image/svg+xml').documentElement;
      if(id!==key) return;
      if(parsed.localName!=='svg') throw new Error('Invalid state graph');
      graph = document.importNode(parsed,true);
      graph.setAttribute('role','img');
      graph.style.width = Math.min(660,graph.viewBox.baseVal.width)+'px';
      const defs = svg('defs',{});
      const marker = svg('marker',{id:'tm-reject-arrow',viewBox:'0 0 8 8',refX:7,refY:4,markerWidth:6,markerHeight:6,orient:'auto'});
      marker.append(svg('path',{d:'M0 0 8 4 0 8Z',class:'arrow selected'}));
      defs.append(marker);
      graph.prepend(defs);
      graphPanel.replaceChildren(graph);
      refreshGraph();
    } catch {
      if(id===key) graphPanel.textContent = '状态图未能加载。下方仍可查看当前状态和转移规则。';
    }
  }
  const stateName = state => machine.states[state]
    ? machine.labels[state]+' · '+machine.states[state]
    : state==='accept'?'q_accept · 接受':'q_reject · 拒绝';
  const ruleFor = (state,symbol) => machine.rules[state]?.[symbol] || ['reject',symbol,0];
  const tapeRuleCard = (caption,state,symbol,rule) => {
    const [next,write,move] = rule;
    return ruleCard(caption,stateName(state)+' → '+stateName(next),[
      ['read','读取',symbol],['write','写入',write],['move','移动',move===1?'R · 右移':move===-1?'L · 左移':'停机']
    ]);
  };
  const model = timeline(view, () => {
    const input = field.read(machine.alphabet);
    if (input === null) return null;
    return { tape:['⊢',...input,'□'],head:1,state:'start',visited:new Set([1]),steps:0 };
  }, current => {
    const {head,state} = current;
    const tape = [...current.tape];
    const symbol = tape[head];
    const rule = ruleFor(state,symbol);
    const [target,write,move] = rule;
    tape[head] = write;
    const nextHead = head+move;
    const visited = new Set(current.visited).add(nextHead);
    return { tape,head:nextHead,state:target,previous:state,visited,steps:current.steps+1,done:target==='accept'||target==='reject',
      last:{state,symbol,rule} };
  }, current => {
    latest = current;
    refreshGraph();
    const strip = track(current.tape,current.head);
    strip.classList.add('tm-tape');
    const cells = strip.querySelectorAll('.cell');
    for(const [index,cell] of cells.entries()){
      const symbol=current.tape[index];
      if(['X','Y','Z'].includes(symbol))cell.classList.add('tm-mark-'+symbol.toLowerCase());
      cell.dataset.index = index - 1;
      if(index===current.head) {
        cell.dataset.head='读写头';
        cell.append(html('span','',{class:'head-pointer','aria-hidden':'true'}));
      }
    }
    const read = current.tape[current.head];
    const next = current.done ? html('p','已停机。',{class:'muted'}) :
      tapeRuleCard('下一条规则',current.state,read,ruleFor(current.state,read));
    view.visual.replaceChildren(graphPanel,strip,
      html('p','状态：'+stateName(current.state)+' · 当前格号：'+(current.head-1)+' · 当前读取：'+read+' · 步数：'+current.steps+' · 已访问不同格数：'+current.visited.size),
      current.last?tapeRuleCard('刚执行',current.last.state,current.last.symbol,current.last.rule):html('p','读写头从输入首格开始。',{class:'muted'}),
      next);
    followCell(strip);
    view.status.textContent = current.done ? '结果：'+stateName(current.state)+'。' : '';
  },true);
  if(!fixed) view.settings.prepend(label('机器',select(Object.entries(tapeMachines).map(([id,preset]) => [id,preset.name]),id => {
    key=id;
    machine=tapeMachines[id];
    loadGraph(id);
    field.configure(machine.samples,model.initialize);
  })));
  const speed = select([['1000','慢速'],['550','正常'],['200','快速']],value => model.setSpeed(Number(value)));
  speed.value = '550';
  view.settings.append(label('速度',speed));
  field.input.addEventListener('input',model.initialize);
  field.configure(machine.samples,model.initialize);
  loadGraph(key);
}

function growth() {
  const view = panel('增长函数曲线');
  let logarithmic = false;
  const limit = html('input','',{type:'range',min:'8',max:'32',value:'16'});
  const series = [
    ['log₂ n',n=>Math.log2(n),'curve-a'], ['n',n=>n,'curve-b'], ['n log₂ n',n=>n*Math.log2(n),'curve-c'],
    ['n²',n=>n*n,'curve-d'], ['2ⁿ',n=>2**n,'curve-e']
  ];
  view.settings.append(label('纵轴',select([['linear','线性刻度'],['log','对数刻度（以 2 为底）']],value => {
    logarithmic=value==='log';
    draw();
  })),label('输入上限',limit));
  limit.addEventListener('input',draw);

  function draw() {
    const nMax = Number(limit.value);
    const transform = logarithmic ? Math.log2 : value => value;
    const maximum = transform(2**nMax);
    const x = n => 66 + (n-2)/(nMax-2)*368;
    const y = value => 192 - transform(value)/maximum*158;
    const drawing = svg('svg',{viewBox:'0 0 452 227',role:'img','aria-label':(logarithmic?'对数':'线性')+'纵轴增长曲线'});
    const format = value => value>=1e5 ? value.toExponential(1) : new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2}).format(value);
    for(let i=0;i<=4;i++){
      const ypos = 192-i*158/4;
      const tick = logarithmic ? 2**(nMax*i/4) : 2**nMax*i/4;
      drawing.append(svg('line',{x1:66,y1:ypos,x2:434,y2:ypos,class:'grid'}),
        svg('text',{x:60,y:ypos+4,class:'tick y-tick'},format(tick)));
      const n = Math.round(2+(nMax-2)*i/4);
      drawing.append(svg('text',{x:x(n),y:212,class:'tick'},String(n)));
    }
    drawing.append(svg('path',{d:'M66 34 V192 H434',class:'edge'}),svg('text',{x:446,y:212,class:'tick'},'n'));
    const legend = html('ul','',{class:'legend'});
    for (const [name,fn,style] of series) {
      const points = [];
      for(let n=2;n<=nMax;n+=.25) points.push(x(n)+','+y(fn(n)));
      drawing.append(svg('polyline',{points:points.join(' '),class:'curve '+style}));
      legend.append(html('li',name+' = '+format(fn(nMax)),{class:style}));
    }
    view.visual.replaceChildren(drawing,legend);
    view.status.textContent = '比较 n = '+nMax+' 时的函数值。';
  }
  draw();
}

function connectFrame() {
  if (window.parent === window || !window.frameElement) return;
  const host = window.parent;
  const frame = window.frameElement;
  const embed = frame.closest('.theory-lab');
  if (embed?.dataset.title) frame.title = embed.dataset.title;
  const theme = host.document.documentElement;
  const synchronize = () => {
    document.documentElement.dataset.theme = theme.dataset.theme === 'dark' ? 'dark' : 'light';
  };
  const themeObserver = new MutationObserver(synchronize);
  themeObserver.observe(theme,{attributes:true,attributeFilter:['data-theme']});
  synchronize();

  const resizeFrame = event => {
    if(event.source!==frame.contentWindow || event.origin!==host.location.origin || event.data?.type!=='theory-lab-height') return;
    const height = event.data.height;
    if(Number.isInteger(height) && height>=1 && height<=16000) frame.style.height=height+'px';
  };
  host.addEventListener('message',resizeFrame);
  let height = 0;
  const observer = new ResizeObserver(() => {
    const measured = Math.ceil(root.getBoundingClientRect().height);
    if (measured && measured!==height) {
      height = measured;
      host.postMessage({type:'theory-lab-height',height},host.location.origin);
    }
  });
  observer.observe(root);
  window.addEventListener('pagehide', () => {
    host.removeEventListener('message',resizeFrame);
    themeObserver.disconnect();
    observer.disconnect();
  },{once:true});
  frame.dataset.labReady = 'true';
}

function cnf() {
  const view = panel('乔姆斯基范式五步转换');
  const original = { S:['ASA','aB'], A:['B','S'], B:['b','ε'] };
  const inherited = ['ASA','SA','AS','aB','a'];
  const replaced = ['ASA','SA','AS','TB','a'];
  const final = ['AD','SA','AS','TB','a'];
  const stages = [
    ['原文法', original, '先看三个不符合范式的地方：空规则 B → ε、单元规则 A → B，以及长度为三的右部 ASA。'],
    ['增 · 添加新起点', { 'S₀':['S'], ...original }, '新增 S₀ → S。旧起点 S 留在 ASA 中，新起点不出现在任何规则右边。'],
    ['消空 · 补齐后删除空规则', { 'S₀':['S'], S:['ASA','SA','AS','S','aB','a'], A:['B','S'], B:['b'] },
      'A 和 B 都可以为空。ASA 去掉一侧或两侧的 A，得到 SA、AS、S；aB 去掉 B 得到 a。补齐后删除 B → ε。'],
    ['消单 · 沿单元规则继承', { 'S₀':inherited, S:inherited, A:[...inherited,'b'], B:['b'] },
      'S₀ 和 A 沿单元规则继承 S 的非单元右部。A 还从 B 继承 b。最后删除所有单元规则，包括 S → S。'],
    ['替换 · 把混合右部的终结符单独提出来', { 'S₀':replaced, S:replaced, A:[...replaced,'b'], B:['b'], T:['a'] },
      '加入 T → a，把 aB 换成 TB。右部只有一个 a 的规则已经符合范式，直接保留。'],
    ['拆长 · 每次只展开两个变元', { 'S₀':final, S:final, A:[...final,'b'], B:['b'], T:['a'], D:['SA'] },
      '加入 D → SA，将 ASA 换成 AD。检查六行：每个右部现在都是两个变元，或单个终结符。']
  ];
  let step = 0;
  const progress = html('progress','',{max:'5',value:'0','aria-label':'范式转换进度'});
  const count = html('span','',{class:'muted'});
  view.settings.append(progress,count);
  const back = button('上一步', () => { step--; draw(); });
  const forward = button('下一步', () => { step++; draw(); });
  view.controls.append(button('重置', () => { step=0; draw(); }),back,forward);

  function grammarPanel(title, rules, other, before, variables) {
    const list = html('section','',{class:'cnf-productions'});
    list.append(html('strong',title));
    for(const variable of variables){
      const alternatives = rules[variable];
      const row = html('div','',{class:'cnf-row'});
      if(!alternatives){
        row.classList.add('cnf-placeholder');
        list.append(row);
        continue;
      }
      row.append(html('span',variable,{class:'cnf-variable'}),html('span','→',{class:'cnf-arrow'}));
      const rhs = html('span','',{class:'cnf-alternatives'});
      alternatives.forEach((value,index) => {
        if(index) rhs.append(html('span','|',{'aria-hidden':'true',class:'muted'}));
        const changed = !other[variable]?.includes(value);
        rhs.append(changed ? html(before?'del':'ins',value,{class:before?'cnf-removed':'cnf-added'}) : html('span',value));
      });
      row.append(rhs);
      list.append(row);
    }
    return list;
  }

  function draw() {
    const [caption,productions,explanation] = stages[step];
    const variables = Object.keys(productions);
    const list = html('div');
    if(step){
      const previous = stages[step-1][1];
      list.className = 'cnf-compare';
      list.append(
        grammarPanel((step===1?'原文法':'第 '+(step-1)+' 步')+' · 删除线标出移除项',previous,productions,true,variables),
        grammarPanel('第 '+step+' 步 · 下划线为新增项',productions,previous,false,variables)
      );
    } else {
      list.append(grammarPanel('初始产生式',productions,productions,false,variables));
    }
    progress.value = step;
    count.textContent = step+' / 5';
    back.disabled = step===0;
    forward.disabled = step===5;
    view.visual.replaceChildren(html('h2',step?'第 '+step+' 步 · '+caption:caption,{class:'cnf-step'}),list);
    view.status.textContent = explanation;
  }

  draw();
}

function halving() {
  const view = panel('划一个，留一个');
  const example = select([
    ['8,8','8 个 0，8 个 1'], ['5,4','5 个 0，4 个 1'],
    ['6,4','6 个 0，4 个 1'], ['5,5','5 个 0，5 个 1']
  ], () => player.initialize());
  view.settings.append(label('输入',example));

  function start() {
    const bands = example.value.split(',').map(n => Array(Number(n)).fill(true));
    return {rows:[bands]};
  }
  function step({rows}) {
    const bands = rows.at(-1);
    const [a,b] = bands.map(row => row.filter(Boolean).length);
    const parity = n => n + (n%2 ? '（奇）' : '（偶）');
    const check = parity(a)+' 和 '+parity(b);
    if (a%2 !== b%2) return {rows,done:true,message:check+'，奇偶不同，拒绝。本轮不划。'};
    const next = bands.map(row => {
      let rank = 0;
      return row.map(live => live && ++rank%2 === 0);
    });
    const done = next.every(row => !row.includes(true));
    return {rows:[...rows,next],done,message:check+'，奇偶相同。'+
      (done ? '两段同时划完，接受。' : '跳过旧叉号，两段各自从第一个未划掉的字符开始划。')};
  }
  function draw({rows,message}) {
    view.visual.replaceChildren();
    rows.forEach((bands,r) => {
      const counts = bands.map(row => row.filter(Boolean).length);
      const line = html('div','',{class:'halve-line'});
      line.append(html('strong',r ? '第 '+r+' 轮后' : '初始'));
      bands.forEach((row,k) => {
        const group = html('div','',{class:'halve-group'});
        group.style.width = (100 * row.length / Math.max(...bands.map(part => part.length))) + '%';
        row.forEach((live,i) => {
          const fresh = !live && rows[r-1][k][i];
          group.append(html('span',live ? String(k) : '×',{
            class: live ? 'live' : fresh ? 'fresh' : 'old',
            'aria-label':k+' 段第 '+(i+1)+' 格，'+(live?'保留':fresh?'本轮划掉':'已划掉')
          }));
        });
        line.append(group);
      });
      line.append(html('strong',counts.join(' / ')));
      view.visual.append(line);
    });
    view.visual.append(html('p','左段为 0，右段为 1 · 彩色 × 本轮划掉，灰色 × 以前划掉 · 共 '+rows[0].flat().length+' 格',{class:'muted'}));
    view.status.textContent = message || '先看两段的个数是奇数还是偶数。你觉得这一轮能划吗？';
  }
  const player = timeline(view,start,step,draw);
  view.controls.children[0].textContent = '上一轮';
  view.controls.children[1].textContent = '下一轮';
  player.setSpeed(1800);
  player.initialize();
}

function hampath() {
  const view = panel('这条路线能得分吗？');
  const points = {s:[30,90], A:[145,30], B:[145,150], C:[260,90], t:[365,90]};
  const edges = ['sA','sB','AB','AC','BC','Ct'];
  const answers = ['sABCt','sAACt','sBACt','AsBCt'];
  const choice = select(answers.map(path => [path,[...path].join(' → ')]), () => player.initialize());
  view.settings.append(label('候选答案',choice));
  const graph = svg('svg',{viewBox:'0 0 395 180',role:'img','aria-label':'有向边 '+edges.map(e=>e.split('').join('→')).join('，')});
  const progress = html('strong');
  view.visual.append(graph,progress);
  function step(state) {
    const path = choice.value;
    const stage = Math.min(4,state.stage+1);
    const reject = (message,bad) => ({stage,bad,message:message+'。拒绝这份答案。',done:true});
    if(stage===1) return {stage,message:'这一分支猜出 '+[...path].join(' → ')+'。接下来只检查这一份。'};
    if(stage===2) {
      const duplicate = [...path].find((v,i)=>path.indexOf(v)!==i);
      if(duplicate) return reject(duplicate+' 重复，漏掉了 '+Object.keys(points).filter(v=>!path.includes(v)).join('、'),duplicate);
      return {stage,message:'五个顶点各出现一次，没有遗漏。'};
    }
    if(stage===3) {
      if(path[0]!=='s') return reject('起点是 '+path[0]+'，应从 s 出发',path[0]);
      if(path.at(-1)!=='t') return reject('终点应为 t',path.at(-1));
      return {stage,message:'从 s 出发，在 t 结束。接下来逐条核对箭头。'};
    }
    const checked = state.checked || [];
    const edge = path.slice(checked.length,checked.length+2);
    const name = edge.split('').join(' → ');
    if(!edges.includes(edge)) return {...reject('没有 '+name+'，虚线表示走不通的方向',edge),checked};
    const done = checked.length===path.length-2;
    return {stage,checked:[...checked,edge],done,message:name+' 存在。'+(done?'四条边都成立，接受！这张图有哈密顿路径。':'')};
  }
  function draw({stage,checked=[],bad='',message}) {
    graph.replaceChildren();
    function arrow(edge,color,missing=false) {
      const [x,y] = points[edge[0]], [u,v] = points[edge[1]];
      const length = Math.hypot(u-x,v-y);
      const g = svg('g',{transform:'translate('+x+' '+y+') rotate('+Math.atan2(v-y,u-x)*180/Math.PI+') translate(0 '+(missing?10:0)+')'});
      g.append(svg('line',{x1:21,x2:length-30,stroke:color,'stroke-width':color==='var(--muted)'?2:4,'stroke-dasharray':missing?'5 4':'none'}),
        svg('polygon',{points:'0,-5 11,0 0,5',transform:'translate('+(length-32)+' 0)',fill:color}));
      graph.append(g);
    }
    edges.forEach(e=>arrow(e,checked.includes(e)?'var(--b)':'var(--muted)'));
    if(bad.length===2) arrow(bad,'var(--e)',true);
    for(const [name,[cx,cy]] of Object.entries(points)) {
      const color = bad.includes(name)?'var(--e)':checked.some(e=>e.includes(name))?'var(--b)':'var(--accent)';
      graph.append(svg('circle',{cx,cy,r:20,stroke:color,'stroke-width':3,fill:'var(--selected)'}),
        svg('text',{x:cx,y:cy+6,'font-size':19,'text-anchor':'middle'},name));
    }
    progress.textContent = stage+' / 4 · '+['准备','猜测序列','检查重复','核对首尾','检查有向边（已通过 '+checked.length+' / 4）'][stage];
    view.status.textContent = message;
  }
  const player = timeline(view,()=>({stage:0,message:'选择一份答卷，猜猜它能通过哪几步。'}),step,draw);
  player.setSpeed(1600);
  player.initialize();
}

function pathCost() {
  const view = panel('穷举所有顺序，还是检查一份答案？');
  const slider = html('input','',{type:'range',min:3,max:25,value:10});
  const size = html('output');
  view.settings.append(label('顶点数',slider),size);
  function draw() {
    const m = Number(slider.value);
    size.textContent = m;
    let count = 1n;
    for(let i=2;i<=m-2;i++) count *= BigInt(i);
    view.visual.replaceChildren(
      html('p','固定首尾，候选排列共 '+(m-2)+'! = '+count.toLocaleString('en-US')+' 种',{class:'rule'}),
      html('p','验证一份完整答案，最多查询 '+(m-1)+' 条边',{class:'rule'}));
    view.status.textContent = '另需核对首尾，逐对查重最多比较 '+m*(m-1)/2+' 次。排列数和查边次数不能直接当作耗时倍数。';
  }
  slider.addEventListener('input',draw);
  draw();
}

const demos = new Map(Object.entries({automata,grammar,cnf,stack,tape,growth,halving,hampath,pathCost}));
const demo = demos.get(new URLSearchParams(location.search).get('demo'));
if (demo) {
  demo();
  connectFrame();
} else {
  root.textContent = '请从文章中打开互动练习。';
}
