// The causal order rebuilt from books, and an observer's own clock.
//
// The view settles one stored opening of the rule alone in the page and reads
// its books. Every number it shows is computed by
// ../kernel/level-indexed/order.js from the opening and from what the checked
// kernel returns. The view formats those reports and draws them. It adds the
// drawing only: the lanes, their order and spacing, the colours and the map.
//
// This module is also the worker that computes, so that a large screen does
// not hold the page. Where no worker starts, the page computes by itself.
import {settle} from '../kernel/level-indexed/kernel.js';
import {decodeInputs} from '../kernel/level-indexed/experiments.js';
import * as O from '../kernel/level-indexed/order.js';

const inWorker = typeof WorkerGlobalScope !== 'undefined' && typeof self !== 'undefined' && self instanceof WorkerGlobalScope;
const pause = () => new Promise(resolve => setTimeout(resolve, 0));

// ---------------------------------------------------------------------------
// The computing side. It holds the settled opening and answers requests with
// the reports of order.js.
// ---------------------------------------------------------------------------
function createEngine(post) {
  let data = null, session = null;
  const say = (id, stage) => post({id, progress: stage});
  const need = () => {
    if (!session) throw Error('No screen is open');
    return session;
  };
  const handlers = {
    async open({id, key}) {
      if (!Object.hasOwn(O.plans, key)) throw Error('Unknown screen');
      session = null;
      if (!data) {
        say(id, 'load');
        const reply = await fetch(new URL('../kernel/level-indexed/inputs.json', import.meta.url));
        if (!reply.ok) throw Error('The stored opening did not load');
        data = decodeInputs(new Uint8Array(await reply.arrayBuffer()));
      }
      const opening = data.openings[key], plan = O.plans[key];
      say(id, 'settle');
      await pause();
      const view = O.books(opening, settle(opening, {pairIndex: plan.pairIndex}));
      say(id, 'check');
      await pause();
      const screen = O.screenReport(view);
      say(id, 'report');
      await pause();
      const pair = O.pairReport(view, plan.pairIndex);
      session = {key, opening, plan, view, pair};
      const all = view.registers(), small = all.length <= 64;
      let whole = null;
      if (small) {
        const everyone = O.poolOrder(view, all);
        whole = {entries: everyone.entries, matched: everyone.matched, pairs: everyone.order.pairs, related: everyone.order.related,
          unrelated: everyone.order.unrelated, longest: everyone.order.longest};
      }
      const {raw, ...report} = pair;
      return {key, level: opening.level, stock: opening.stock, sources: opening.sources.length,
        nominal: Number.isFinite(plan.nominal) ? plan.nominal : null, screen, pair: report, lanes: O.defaultLanes(view),
        map: O.screenMap(view, 0, small ? Infinity : 4), interval: O.intervalReport(view, 0), whole};
    },
    lanes({registers}) {
      const s = need();
      return O.laneReport(s.view, registers, s.plan.nominal);
    },
    entry({registers, register, version}) {
      return O.entryReport(need().view, registers, register, version);
    },
    book({register, limit}) {
      return O.bookReport(need().view, register, limit ?? need().plan.nominal);
    },
    clocks({a, b}) {
      return O.clockReport(need().view, a, b);
    },
    shuffle({seed}) {
      return O.pairShuffle(need().pair, seed);
    },
    tamper({registers, register}) {
      return O.tamperControl(need().view, registers, register);
    },
    async priority({id}) {
      const s = need();
      say(id, 'again');
      await pause();
      const other = O.books(s.opening, settle(s.opening, {pairIndex: s.plan.pairIndex, reverse: true}));
      return O.priorityControl(s.view, other, s.plan.pairIndex);
    },
  };
  return async message => {
    try {
      if (!Object.hasOwn(handlers, message.type)) throw Error('Unknown request');
      post({id: message.id, ok: true, result: await handlers[message.type](message)});
    } catch (error) {
      post({id: message.id, ok: false, error: String(error && error.message || error)});
    }
  };
}

if (inWorker) {
  const handle = createEngine(message => self.postMessage(message));
  // Requests are answered one after another, in the order they arrive.
  let queue = Promise.resolve();
  self.onmessage = event => {
    queue = queue.then(() => handle(event.data));
  };
}

function connect(onProgress) {
  const waiting = new Map();
  let next = 1, worker = null, local = null, queue = Promise.resolve();
  const receive = message => {
    const entry = waiting.get(message.id);
    if (!entry) return;
    if ('progress' in message) {
      onProgress(message.progress);
      return;
    }
    waiting.delete(message.id);
    if (message.ok) entry.resolve(message.result);
    else entry.reject(Error(message.error));
  };
  const here = message => {
    local ??= createEngine(receive);
    queue = queue.then(() => local(message));
  };
  try {
    worker = new Worker(new URL('./level-view-order.js', import.meta.url), {type: 'module'});
    worker.onmessage = event => receive(event.data);
    worker.onerror = event => {
      // No worker here: compute in the page and send again what waits.
      event.preventDefault?.();
      worker.terminate();
      worker = null;
      for (const entry of waiting.values()) here(entry.message);
    };
  } catch {
    worker = null;
  }
  return {
    ask(type, body = {}) {
      return new Promise((resolve, reject) => {
        const message = {...body, id: next++, type};
        waiting.set(message.id, {resolve, reject, message});
        if (worker) worker.postMessage(message);
        else here(message);
      });
    },
    close() {
      worker?.terminate();
      worker = null;
      waiting.clear();
    },
  };
}

// ---------------------------------------------------------------------------
// Words and small helpers.
// ---------------------------------------------------------------------------
const SVG = 'http://www.w3.org/2000/svg';
function h(tag, attrs, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(3)) if (kid != null && kid !== false) node.append(kid);
  return node;
}
function g(tag, attrs, ...kids) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null && v !== false) node.setAttribute(k, v);
  for (const kid of kids.flat(3)) if (kid != null) node.append(kid);
  return node;
}
const fmt = n => Number(n).toLocaleString('en-US');
// 1st, 2nd, 3rd, 4th, ..., 11th, 12th, 13th, ..., 21st.
const nth = n => fmt(n) + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
const count = (n, one, many = one + 's') => fmt(n) + ' ' + (n === 1 ? one : many);
const who = l => l ? l.role ?? l.short : 'the collector';
const poss = l => who(l) + '\u2019s';
const entryOf = (l, v) => l.role ? poss(l) + ' entry ' + fmt(v) : 'entry ' + fmt(v) + ' of ' + l.short;
const bookOf = l => l.role ? poss(l) + ' book' : 'the book of ' + l.short;
const fullName = l => 'home ' + l.name + ', lane ' + l.lane + (l.role ? ' (' + l.role + ')' : '');
function labelsOf(mask) {
  const bits = [0, 1, 2, 3, 4].filter(i => mask & (1 << i));
  if (!bits.length) return 'no label';
  if (bits.length === 1) return 'the label of source ' + bits[0];
  return 'the labels of sources ' + bits.slice(0, -1).join(', ') + ' and ' + bits[bits.length - 1];
}
const maskShort = mask => [0, 1, 2, 3, 4].filter(i => mask & (1 << i)).join('\u00a0') || '\u00b7';
const SCREENS = [
  ['neighbours', 'Sphere of size 0'],
  ['deadline', 'Sphere of size 4'],
  ['receipt', 'Region of the sphere of size 202'],
];
const TABS = [['book', 'One book'], ['pooled', 'Pooled'], ['clocks', 'Clocks'], ['control', 'Control']];
const STAGES = {
  load: 'Loading the stored opening.',
  settle: 'Settling the opening in the page.',
  check: 'Checking every contact of every book.',
  report: 'Reading the first report from the books.',
  lanes: 'Reading the shown books.',
  again: 'Settling the opening again with the receiving priority reversed.',
};
const MARKS = {report: 'report', offer: 'offer', received: 'offer in', return: 'return', acknowledged: 'ack'};
const FAULTS = {
  version: 'an entry out of place', count: 'a stated ordinal against the own count', duplicate: 'a key stated twice',
  'no receipt': 'a payment with no receipt', 'no payment': 'a receipt with no payment', labels: 'other labels at the two ends',
  held: 'a payment with other labels than the book holds', hand: 'a payment through another side than the hand shows',
  stock: 'a payment without stock', word: 'an unknown word', slot: 'a receipt from no sender',
};
const MAX_LANES = 8;

// ---------------------------------------------------------------------------
// The view.
// ---------------------------------------------------------------------------
export function mount(root, options = {}) {
  if (!root) throw Error('The view needs an element to mount in');
  let alive = true, generation = 0, geometry = null, entryTimer = 0, entryToken = 0;
  const state = {
    key: Object.hasOwn(O.plans, options.screen) ? options.screen : 'neighbours',
    open: null, registers: [], lanes: null, chosen: 0, peer: null, selected: null, entry: null, book: null,
    clocks: null, tamper: null, priority: null, asked: false, tab: 'book', close: false, shuffles: [], stage: 'load', error: '',
  };
  const link = connect(stage => {
    state.stage = stage;
    renderStatus();
  });

  // The frame.
  const status = h('p', {class: 'lv-order-status', role: 'status', 'aria-live': 'polite'});
  const screens = h('div', {class: 'lv-order-seg', role: 'group', 'aria-label': 'Screen'},
    SCREENS.map(([key, title]) => h('button', {type: 'button', 'data-key': key, text: title, onclick: () => openScreen(key)})));
  const heads = h('div', {class: 'lv-order-heads'});
  const canvas = h('canvas', {class: 'lv-order-canvas'});
  const scroll = h('div', {class: 'lv-order-scroll', tabindex: '0', role: 'group',
    'aria-label': 'World lines of the shown books. The arrow keys move the selected entry.'}, canvas);
  const zoom = h('button', {type: 'button', class: 'lv-order-zoom', 'aria-pressed': 'false', text: 'Close up',
    onclick: () => {
      state.close = !state.close;
      zoom.setAttribute('aria-pressed', String(state.close));
      draw();
      reveal();
    }});
  const laneTitle = h('div', {class: 'eyebrow'});
  const laneNote = h('p', {class: 'lv-order-note'});
  const legend = h('div', {class: 'lv-order-legend'},
    h('span', {}, h('i', {class: 'in'}), 'receipt'), h('span', {}, h('i', {class: 'out'}), 'payment'),
    h('span', {}, h('i', {class: 'sel'}), 'selected entry'), h('span', {}, h('i', {class: 'mark'}), 'report, offer, return, acknowledgement'));
  const entryBox = h('div', {class: 'lv-order-entry', 'aria-live': 'polite'});
  const stepper = h('div', {class: 'lv-order-step'},
    h('button', {type: 'button', text: 'Earlier entry', onclick: () => move(0, -1)}),
    h('button', {type: 'button', text: 'Later entry', onclick: () => move(0, 1)}));
  const mapBox = h('div', {class: 'lv-order-map'});
  const chips = h('div', {class: 'lv-order-chips'});
  const adder = h('select', {'aria-label': 'A book to add'});
  const addButton = h('button', {type: 'button', text: 'Add', onclick: () => {
    if (adder.value !== '') toggle(Number(adder.value));
  }});
  const pickNote = h('p', {class: 'lv-order-note'});
  const tabs = h('div', {class: 'lv-order-tabs', role: 'tablist', 'aria-label': 'Readings'},
    TABS.map(([key, title]) => h('button', {type: 'button', role: 'tab', id: 'lv-order-tab-' + key, 'data-tab': key, text: title, onclick: () => setTab(key)})));
  const panel = h('div', {class: 'lv-order-panel', role: 'tabpanel', tabindex: '0'});
  const supplied = h('p', {class: 'lv-order-supplied'});
  const view = h('section', {class: 'lv-order'},
    options.heading !== false && h('header', {class: 'lv-order-head'},
      h('div', {class: 'kicker', text: 'The repair law \u00b7 the rule alone'}),
      h('h2', {text: 'The causal order rebuilt from books, and an observer\u2019s own clock'}),
      h('p', {class: 'lede', text: 'Each book lists its owner\u2019s payments and receipts in the owner\u2019s own order. A payment and its ' +
        'receipt state one contact. These two relations give the whole order of events. No clock outside the books enters it.'})),
    h('div', {class: 'lv-order-bar'}, screens, status),
    h('div', {class: 'lv-order-bench'},
      h('div', {class: 'lv-order-card'},
        h('div', {class: 'lv-order-top'}, laneTitle, zoom),
        heads, scroll, legend, laneNote, stepper, entryBox,
        h('div', {class: 'lv-order-pick'}, h('div', {class: 'eyebrow', text: 'Books shown'}), mapBox, chips,
          h('div', {class: 'lv-order-add'}, adder, addButton), pickNote)),
      h('div', {class: 'lv-order-card'}, tabs, panel)),
    supplied);
  root.append(view);

  const stale = mine => !alive || mine !== generation;
  const laneOf = register => state.registers.indexOf(register);
  const lane = register => state.lanes?.lanes[laneOf(register)] ?? null;
  const solo = () => state.tab === 'book' && state.lanes ? laneOf(state.chosen) : -1;

  // ------------------------------------------------------------------------
  // Requests.
  // ------------------------------------------------------------------------
  async function openScreen(key) {
    const mine = ++generation;
    Object.assign(state, {key, open: null, registers: [], lanes: null, chosen: 0, peer: null, selected: null, entry: null,
      book: null, clocks: null, tamper: null, priority: null, asked: false, shuffles: [], stage: 'load', error: ''});
    view.dataset.ready = 'false';
    renderAll();
    try {
      const open = await link.ask('open', {key});
      if (stale(mine)) return;
      state.open = open;
      state.peer = open.screen.bea.register;
      await showLanes(open.lanes, mine);
    } catch (error) {
      if (stale(mine)) return;
      state.error = error.message;
      state.stage = '';
      view.dataset.ready = 'error';
      renderStatus();
    }
  }
  async function showLanes(registers, mine = generation) {
    state.stage = 'lanes';
    renderStatus();
    const report = await link.ask('lanes', {registers});
    if (stale(mine)) return;
    state.registers = registers;
    state.lanes = report;
    if (!registers.includes(state.chosen)) state.chosen = registers[0];
    if (state.peer === state.chosen || !registers.includes(state.peer)) state.peer = registers.find(r => r !== state.chosen) ?? state.chosen;
    const kept = state.selected && lane(state.selected.register);
    if (!kept || state.selected.version > kept.limit) {
      const mark = state.open.pair.marks?.find(m => m.role === 'acknowledged' && lane(m.register) && m.version <= lane(m.register).limit);
      state.selected = mark ? {register: mark.register, version: mark.version} :
        {register: state.chosen, version: Math.min(lane(state.chosen).limit, 12)};
    }
    Object.assign(state, {entry: null, book: null, clocks: null, tamper: null, stage: ''});
    renderAll();
    view.dataset.ready = 'true';
    reveal();
    askEntry();
    askBook();
    askClocks();
    if (state.tab === 'control') askControl();
  }
  function askEntry() {
    const mine = generation, token = ++entryToken, {register, version} = state.selected;
    clearTimeout(entryTimer);
    entryTimer = setTimeout(async () => {
      try {
        const entry = await link.ask('entry', {registers: state.registers, register, version});
        if (stale(mine) || token !== entryToken) return;
        state.entry = entry;
        renderEntry();
        if (state.tab === 'clocks') renderPanel();
      } catch (error) {
        fail(error, mine);
      }
    }, 40);
  }
  async function askBook() {
    const mine = generation, chosen = state.chosen;
    try {
      const book = await link.ask('book', {register: chosen, limit: lane(chosen).limit});
      if (stale(mine) || chosen !== state.chosen) return;
      state.book = book;
      if (state.tab === 'book') renderPanel();
    } catch (error) {
      fail(error, mine);
    }
  }
  async function askClocks() {
    const mine = generation, a = state.chosen, b = state.peer;
    try {
      const clocks = await link.ask('clocks', {a, b});
      if (stale(mine) || a !== state.chosen || b !== state.peer) return;
      state.clocks = clocks;
      if (state.tab === 'clocks') renderPanel();
    } catch (error) {
      fail(error, mine);
    }
  }
  async function askControl() {
    const mine = generation, registers = state.registers, register = state.chosen;
    try {
      if (!state.tamper) {
        const tamper = await link.ask('tamper', {registers, register});
        if (stale(mine) || registers !== state.registers || register !== state.chosen) return;
        state.tamper = tamper;
        if (state.tab === 'control') renderPanel();
      }
      if (!state.priority && !state.asked) {
        state.asked = true;
        const priority = await link.ask('priority');
        if (stale(mine)) return;
        state.priority = priority;
        state.stage = '';
        renderStatus();
        if (state.tab === 'control') renderPanel();
      }
    } catch (error) {
      fail(error, mine);
    }
  }
  async function askShuffle() {
    const mine = generation, seed = state.shuffles.length + 1;
    try {
      const again = await link.ask('shuffle', {seed});
      if (stale(mine)) return;
      state.shuffles.push(again);
      if (state.tab === 'pooled') renderPanel();
    } catch (error) {
      fail(error, mine);
    }
  }
  function fail(error, mine) {
    if (stale(mine)) return;
    state.error = error.message;
    renderStatus();
  }

  // ------------------------------------------------------------------------
  // Actions.
  // ------------------------------------------------------------------------
  function setTab(tab) {
    state.tab = tab;
    renderTabs();
    renderPanel();
    renderLaneText();
    draw();
    if (tab === 'control') askControl();
  }
  function choose(register) {
    if (register === state.chosen) return;
    if (register === state.peer) state.peer = state.chosen;
    state.chosen = register;
    Object.assign(state, {book: null, clocks: null, tamper: null});
    if (solo() >= 0 && state.selected.register !== register) select(register, Math.min(state.selected.version, lane(register).limit));
    renderHeads();
    renderLaneText();
    renderPanel();
    draw();
    askBook();
    askClocks();
    if (state.tab === 'control') askControl();
  }
  function select(register, version) {
    state.selected = {register, version};
    state.entry = null;
    renderEntry();
    draw();
    askEntry();
  }
  function move(lanes, versions) {
    if (!state.lanes || !state.selected) return;
    const count = state.registers.length;
    let l = laneOf(state.selected.register), v = state.selected.version + versions;
    if (lanes && solo() < 0) l = Math.min(count - 1, Math.max(0, l + lanes));
    v = Math.min(state.lanes.limits[l], Math.max(1, v));
    select(state.registers[l], v);
    reveal();
  }
  function toggle(register) {
    if (!state.lanes) return;
    const shown = state.registers.includes(register);
    if (shown && state.registers.length === 1) return;
    if (!shown && state.registers.length >= MAX_LANES) return;
    showLanes(shown ? state.registers.filter(r => r !== register) : [...state.registers, register]);
  }
  function reveal() {
    if (!geometry || !state.selected || !state.close) {
      if (geometry && !state.close) scroll.scrollTop = 0;
      return;
    }
    const y = geometry.y(state.selected.version);
    if (y < scroll.scrollTop + 30 || y > scroll.scrollTop + scroll.clientHeight - 30) scroll.scrollTop = Math.max(0, y - scroll.clientHeight / 2);
  }

  // ------------------------------------------------------------------------
  // The lanes.
  // ------------------------------------------------------------------------
  function draw() {
    const report = state.lanes;
    const width = Math.max(200, Math.floor(scroll.clientWidth)), room = Math.max(220, scroll.clientHeight);
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const c = canvas.getContext('2d');
    if (!report) {
      canvas.width = canvas.height = 0;
      canvas.style.height = '0px';
      geometry = null;
      return;
    }
    const L = report.lanes.length, tallest = Math.max(1, ...report.limits);
    const step = state.close ? 11 : Math.max(2.2, (room - 30) / tallest);
    const height = Math.max(room, Math.ceil(30 + tallest * step));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, width, height);
    const x = l => (l + 0.5) * width / L, y = v => height - 15 - (v - 0.5) * step;
    geometry = {width, height, step, L, x, y};
    const css = getComputedStyle(view), tone = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
    const ink = tone('--ink', '#e2eff0'), sub = tone('--sub', '#9ab4b5'), line = tone('--line2', '#34575b');
    const accent = tone('--accent', '#80e7ee'), back = tone('--panel', '#0a1618');
    // Receipts and payments: the two colours of the view, set in its stylesheet.
    const receiptTone = tone('--lv-order-a', '#37afb1'), paymentTone = tone('--lv-order-b', '#c58b50');
    const only = solo(), sel = state.selected, selLane = sel ? laneOf(sel.register) : -1;
    const radius = Math.min(4, Math.max(1.05, step * 0.36));
    let front = null;
    if (sel && selLane >= 0 && sel.version <= report.limits[selLane]) {
      const e = report.base[selLane] + sel.version - 1;
      front = report.front.subarray(e * L, (e + 1) * L);
    }
    const past = (l, v) => !front || (only >= 0 ? l === selLane && v <= sel.version : v <= front[l]);
    // Lanes, and the past of the selected entry as a band.
    for (let l = 0; l < L; l++) {
      const closed = only >= 0 && l !== only;
      c.strokeStyle = line;
      c.globalAlpha = closed ? 0.45 : 0.9;
      c.lineWidth = 1;
      c.setLineDash(closed ? [3, 5] : []);
      c.beginPath();
      c.moveTo(x(l), y(report.limits[l]) - 6);
      c.lineTo(x(l), y(1) + 6);
      c.stroke();
      c.setLineDash([]);
      const reach = !front ? 0 : only >= 0 ? (l === selLane ? sel.version : 0) : front[l];
      if (reach) {
        c.globalAlpha = 0.1;
        c.fillStyle = accent;
        c.fillRect(x(l) - 7, y(reach) - step / 2, 14, y(1) - y(reach) + step);
      }
    }
    // Contacts with both ends drawn.
    const links = report.links;
    c.lineWidth = 1;
    for (let i = 0; i < links.length; i += 4) {
      const la = links[i], va = links[i + 1], lb = links[i + 2], vb = links[i + 3];
      if (only >= 0) {
        // One book alone: the far end is named and has no place in this book.
        if (la !== only && lb !== only) continue;
        const mine = la === only ? va : vb, far = la === only ? lb : la, lit = past(only, mine);
        const end = x(only) + (x(far) - x(only)) * 0.45;
        c.globalAlpha = lit ? 0.85 : 0.3;
        c.strokeStyle = la === only ? paymentTone : receiptTone;
        c.beginPath();
        c.moveTo(x(only), y(mine));
        c.lineTo(end, y(mine));
        c.stroke();
        if (step > 5) c.strokeRect(end - 1.5, y(mine) - 1.5, 3, 3);
        continue;
      }
      const lit = front && vb <= front[lb];
      c.globalAlpha = lit ? 0.75 : front ? 0.2 : 0.5;
      c.strokeStyle = lit ? ink : sub;
      c.beginPath();
      c.moveTo(x(la), y(va));
      c.lineTo(x(lb), y(vb));
      c.stroke();
    }
    // Entries.
    for (let l = 0; l < L; l++) {
      if (only >= 0 && l !== only) continue;
      const words = report.lanes[l].words;
      for (let v = 1; v <= words.length; v++) {
        const receipt = (words[v - 1] & 7) >= 3;
        c.globalAlpha = past(l, v) ? 1 : 0.32;
        c.beginPath();
        c.arc(x(l), y(v), radius, 0, 2 * Math.PI);
        c.fillStyle = receipt ? receiptTone : back;
        c.fill();
        if (!receipt) {
          c.strokeStyle = paymentTone;
          c.lineWidth = Math.min(1.5, Math.max(0.8, radius * 0.5));
          c.stroke();
        }
      }
    }
    // The entries of the report and its acknowledgement.
    c.globalAlpha = 1;
    c.font = '10px ' + tone('--mono', 'monospace');
    c.textBaseline = 'middle';
    // A label goes beside its entry. Where it would cover another label it
    // moves to the other side of the lane or a little up or down, with a
    // short line back to its entry.
    const boxes = [], hits = (x0, x1, y0, y1) => boxes.some(b => x0 < b[1] && b[0] < x1 && y0 < b[3] && b[2] < y1);
    const shown = (state.open?.pair.marks ?? []).map(mark => ({mark, l: laneOf(mark.register)}))
      .filter(({mark, l}) => l >= 0 && mark.version <= report.limits[l] && (only < 0 || l === only))
      .sort((p, q) => p.l - q.l || p.mark.version - q.mark.version);
    for (const {mark, l} of shown) {
      const my = y(mark.version);
      c.strokeStyle = ink;
      c.lineWidth = 1;
      c.strokeRect(x(l) - radius - 2.5, my - radius - 2.5, 2 * radius + 5, 2 * radius + 5);
      if (step < 9) continue;
      const text = MARKS[mark.role], wide = c.measureText(text).width;
      const sides = l < L - 1 || L === 1 ? ['right', 'left'] : ['left', 'right'];
      const span = side => {
        const tx = x(l) + (side === 'right' ? radius + 7 : -radius - 7);
        return side === 'right' ? [tx - 2, tx + wide + 2, tx] : [tx - wide - 2, tx + 2, tx];
      };
      const options = [];
      for (const shift of [0, -12, 12, -24, 24, -36, 36]) for (const side of sides) options.push([side, my + shift]);
      const fits = ([side, ty]) => {
        const [x0, x1] = span(side);
        return x0 >= 0 && x1 <= width && ty > 6 && ty < height - 6 && !hits(x0, x1, ty - 6, ty + 6);
      };
      const [side, ty] = options.find(fits) ?? options[0], [x0, x1, tx] = span(side);
      boxes.push([x0, x1, ty - 6, ty + 6]);
      if (ty !== my) {
        c.beginPath();
        c.moveTo(x(l) + (side === 'right' ? radius + 2.5 : -radius - 2.5), my);
        c.lineTo(side === 'right' ? x0 : x1, ty);
        c.stroke();
      }
      c.globalAlpha = 0.85;
      c.fillStyle = back;
      c.fillRect(x0, ty - 6, x1 - x0, 12);
      c.globalAlpha = 1;
      c.fillStyle = ink;
      c.textAlign = side === 'right' ? 'left' : 'right';
      c.fillText(text, tx, ty);
    }
    if (sel && selLane >= 0 && (only < 0 || selLane === only)) {
      c.strokeStyle = '#ffffff';
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(x(selLane), y(sel.version), radius + 3.5, 0, 2 * Math.PI);
      c.stroke();
    }
  }
  function pick(event) {
    if (!geometry || !state.lanes) return;
    const box = canvas.getBoundingClientRect(), {width, height, step, L} = geometry;
    const px = event.clientX - box.left, py = event.clientY - box.top;
    let l = Math.min(L - 1, Math.max(0, Math.floor(px / (width / L))));
    if (solo() >= 0) l = solo();
    const v = Math.min(state.lanes.limits[l], Math.max(1, Math.round((height - 15 - py) / step + 0.5)));
    select(state.registers[l], v);
  }
  canvas.addEventListener('click', pick);
  scroll.addEventListener('keydown', event => {
    const keys = {ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], PageUp: [0, 10], PageDown: [0, -10]};
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    move(...keys[event.key]);
  });
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => alive && draw()) : null;
  observer?.observe(scroll);

  // ------------------------------------------------------------------------
  // Text beside the lanes.
  // ------------------------------------------------------------------------
  function renderStatus() {
    for (const button of screens.children) button.setAttribute('aria-pressed', String(button.dataset.key === state.key));
    status.classList.toggle('warn', !!state.error);
    if (state.error) {
      status.textContent = 'The page could not finish: ' + state.error + '.';
      return;
    }
    const s = state.open?.screen;
    if (!s || state.stage) {
      status.textContent = STAGES[state.stage] ?? '';
      return;
    }
    status.textContent = 'Settled in the page: ' + count(s.payments, 'payment') + ' and ' + count(s.receipts, 'receipt') + ' in ' +
      count(s.books, 'book') + ' of ' + count(s.homes, 'home') + '. ' + count(s.toCollector, 'payment') + (s.toCollector === 1 ? ' goes' : ' go') +
      ' to the collector, which writes no entry. ' + (s.ok ? 'Every receipt states one payment of another book with the same labels (' +
      fmt(s.matched) + ' of ' + fmt(s.receipts) + '), and the order has no loop.' : 'The check of the books finds a fault.');
  }
  function renderHeads() {
    heads.replaceChildren();
    if (!state.lanes) return;
    heads.style.gridTemplateColumns = 'repeat(' + state.lanes.lanes.length + ',minmax(0,1fr))';
    for (const l of state.lanes.lanes) {
      heads.append(h('button', {type: 'button', 'aria-pressed': String(l.register === state.chosen), title: fullName(l) + ': choose this book',
        onclick: () => choose(l.register)}, h('b', {text: who(l)}), h('small', {text: fmt(l.limit)})));
    }
  }
  function renderLaneText() {
    const report = state.lanes, open = state.open;
    laneTitle.textContent = !report ? 'World lines' : solo() >= 0 ? 'World lines \u00b7 read from ' + bookOf(lane(state.chosen)) + ' alone' :
      'World lines \u00b7 read from the ' + fmt(report.lanes.length) + ' shown books';
    if (!report) {
      laneNote.textContent = '';
      return;
    }
    const part = open.nominal ? 'the first ' + fmt(open.nominal) + ' entries of each shown book, and each earlier entry of these books that one of them follows' :
      'every entry of each shown book';
    const outside = report.toOutside + report.fromOutside;
    laneNote.textContent = solo() >= 0 ?
      'Only ' + bookOf(lane(state.chosen)) + ' is open. Each entry states the far end of its contact by sender, side and ordinal. ' +
      'Where that far end stands in the other book is not in this book, so each line stops short of the other lane.' :
      'One lane is one book. Entries stack upward in the owner\u2019s own order, and a line joins a payment to its receipt. ' +
      'Height counts the owner\u2019s own entries: two lanes share no scale, and a line can run downward. The number under each name counts ' +
      'the entries drawn of that book. Drawn: ' + part + ', ' +
      count(report.entries, 'entry', 'entries') + ' with ' + count(report.matched, 'contact') + ' between them. ' +
      count(outside, 'contact') + (outside === 1 ? ' leads' : ' lead') + ' to books that are not shown' +
      (report.toCollector ? ', ' + count(report.toCollector, 'payment') + (report.toCollector === 1 ? ' goes' : ' go') + ' to the collector' : '') +
      (report.beyond ? ', and ' + count(report.beyond, 'contact') + (report.beyond === 1 ? ' has' : ' have') + ' the receipt above the drawn part' : '') + '.';
  }
  function renderEntry() {
    entryBox.replaceChildren();
    if (!state.lanes || !state.selected) return;
    const e = state.entry, me = lane(state.selected.register);
    if (!e) {
      entryBox.append(h('p', {text: entryOf(me, state.selected.version) + '.'}));
      return;
    }
    const lines = [];
    const key = (sender, side, ordinal) => 'Contact key: sender ' + who(sender) + ', side ' + side + ', ordinal ' + fmt(ordinal) + '.';
    if (e.kind === 'debit') {
      lines.push(entryOf(e.owner, e.version) + ': a payment through gateway ' + e.gateway + ' to ' + who(e.to) + '. ' + key(e.owner, e.side, e.ordinal));
      lines.push('A payment turns no hand. ' + poss(e.owner) + ' dial stays at credit ' + fmt(e.credit) + ' (lap ' + fmt(e.dial.laps) +
        ', sector ' + e.dial.sector + '). The packet carries ' + labelsOf(e.packet) + '.');
      lines.push(e.other ? 'In ' + bookOf(e.other) + ' the receipt is entry ' + fmt(e.other.version) + ', at credit ' + fmt(e.other.credit) + ' of that book.' :
        'The collector writes no entry.');
    } else {
      lines.push(entryOf(e.owner, e.version) + ': a receipt through gateway ' + e.gateway + ' from ' + who(e.from) + '. ' + key(e.from, e.side, e.ordinal));
      lines.push('It turns ' + poss(e.owner) + ' dial to credit ' + fmt(e.credit) + ' (lap ' + fmt(e.dial.laps) + ', sector ' + e.dial.sector +
        '). The packet carries ' + labelsOf(e.packet) + '. After it ' + who(e.owner) + ' holds ' + labelsOf(e.labels) + '.');
      lines.push('In ' + bookOf(e.other) + ' the payment is entry ' + fmt(e.other.version) + ', issued at credit ' + fmt(e.other.credit) + ' of that book.');
    }
    const mark = state.open.pair.marks?.find(m => m.register === e.register && m.version === e.version);
    if (mark) lines.push(markWords(mark));
    lines.push('Before it: ' + count(e.pooled.entries, 'entry', 'entries') + ' in ' + fmt(e.pooled.books) + ' of the ' + fmt(state.registers.length) +
      ' shown books, and ' + count(e.complete.entries, 'entry', 'entries') + ' in ' + fmt(e.complete.books) + ' of all ' +
      fmt(state.open.screen.books) + ' books.');
    entryBox.append(...lines.map((text, i) => h('p', {class: i ? null : 'lead', text: text[0].toUpperCase() + text.slice(1)})));
  }
  function markWords(mark) {
    const pair = state.open.pair, both = 'sources ' + pair.pair[0] + ' and ' + pair.pair[1];
    const owner = mark.register === 0 ? 'Ada' : 'Bea';
    return {
      report: 'With this entry ' + owner + ' first holds a report of ' + both + '.',
      offer: 'On this payment Ada offers the report of ' + both + ' to Bea.',
      received: 'With this receipt Bea holds the offer of Ada.',
      return: 'On this payment Bea returns the offer.',
      acknowledged: 'This receipt is the acknowledgement: Ada reads that Bea received the report.',
    }[mark.role];
  }
  function renderPick() {
    mapBox.replaceChildren();
    chips.replaceChildren();
    adder.replaceChildren();
    pickNote.textContent = '';
    const open = state.open;
    if (!open || !state.lanes) return;
    const {homes, bounds: [x0, y0, x1, y1]} = open.map, pad = 0.12, small = homes.length <= 24;
    const svg = g('svg', {viewBox: [x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad].join(' '), 'aria-hidden': 'true',
      class: 'lv-order-net', style: 'max-width:' + Math.round(Math.min(24, 4 + 3.2 * (x1 - x0))) + 'rem'});
    const point = p => p[0].toFixed(4) + ',' + (y0 + y1 - p[1]).toFixed(4);
    for (const home of homes) {
      const [a, b, c] = home.corners, mid = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2];
      const halves = [[a, b, mid], [a, mid, c]];
      home.books.forEach((book, i) => {
        if (!book) return;
        const shown = state.registers.includes(book.register);
        const half = g('polygon', {points: halves[i].map(point).join(' '),
          class: 'half' + (shown ? ' on' : '') + (book.role ? ' reader' : '') + (book.register === state.chosen ? ' chosen' : '')},
          g('title', {}, fullName(book) + (shown ? ': shown' : '')));
        half.addEventListener('click', () => toggle(book.register));
        svg.append(half);
      });
      svg.append(g('polygon', {points: home.corners.map(point).join(' '), class: 'home'}));
      const centre = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
      const reader = home.books.find(book => book?.role);
      if (reader || small) {
        const text = g('text', {x: centre[0].toFixed(4), y: (y0 + y1 - centre[1] + 0.07).toFixed(4), class: reader ? 'name reader' : 'name'});
        text.textContent = reader ? reader.role[0] : home.books.find(Boolean)?.short.split('/')[0] ?? '';
        svg.append(text);
      }
    }
    mapBox.append(svg);
    for (const l of state.lanes.lanes) {
      chips.append(h('span', {class: 'lv-order-chip' + (l.register === state.chosen ? ' chosen' : '')}, h('span', {text: who(l), title: fullName(l)}),
        h('button', {type: 'button', 'aria-label': 'Remove the book of ' + who(l) + ' from the drawing', text: '\u00d7',
          disabled: state.registers.length === 1, onclick: () => toggle(l.register)})));
    }
    const full = state.registers.length >= MAX_LANES;
    adder.append(h('option', {value: '', text: full ? 'Eight books are drawn' : 'Add a book'}));
    for (const home of homes) {
      for (const book of home.books) {
        if (book && !state.registers.includes(book.register)) adder.append(h('option', {value: String(book.register), text: who(book) + ' \u00b7 ' + fullName(book).slice(0, 34)}));
      }
    }
    adder.disabled = addButton.disabled = full;
    pickNote.textContent = 'The map is a flat drawing of ' + (small ? 'the ' + fmt(homes.length) + ' homes that keep books' : fmt(homes.length) + ' homes around Ada') +
      ', unfolded from the contact map. One triangle is one home, and its two halves are its two books. Homes that touch on the screen can lie apart ' +
      'in the flat drawing. Click a half to show or remove that book. At most eight books are drawn.' +
      (state.open.level === 202 ? ' On this screen a home with a long name is written with # and its index in the stored region.' : '');
  }

  // ------------------------------------------------------------------------
  // The four readings.
  // ------------------------------------------------------------------------
  const waitLine = () => h('p', {class: 'lv-order-wait', text: 'Computing in the page.'});
  const para = text => h('p', {text});
  const heading = text => h('h3', {text});
  function table(head, rows, cls) {
    return h('div', {class: 'lv-order-wide' + (cls ? ' ' + cls + '-box' : '')}, h('table', {class: cls || null},
      h('thead', {}, h('tr', {}, head.map(text => h('th', {scope: 'col', text})))),
      h('tbody', {}, rows.map(row => h('tr', row.attrs || {}, (row.cells || row).map((cell, i) => h(i ? 'td' : 'th', i ? {} : {scope: 'row'}, cell)))))));
  }
  function bars(rows, total) {
    return h('div', {class: 'lv-order-bars'}, rows.map(([text, value, cls]) => h('div', {class: 'row'},
      h('span', {class: 'what', text}), h('span', {class: 'bar'}, h('i', {class: cls || null, style: 'width:' + (100 * value / total).toFixed(2) + '%'})),
      h('b', {text: fmt(value)}))));
  }

  function renderBook() {
    const b = state.book;
    if (!b) return [waitLine()];
    const me = b.owner, names = new Map(b.names.map(l => [l.register, l]));
    const rows = b.rows.map(([version, receipt, door, sender, side, ordinal, , credit, packet]) => ({
      attrs: {'data-version': version, class: state.selected.register === me.register && state.selected.version === version ? 'here' : null,
        onclick: () => select(me.register, version)},
      cells: [fmt(version), receipt ? 'receipt' : 'payment', String(O.gateways[door]),
        [who(names.get(sender)), side, fmt(ordinal)].join('\u00a0\u00b7\u00a0'), fmt(credit), maskShort(packet)],
    }));
    const whole = b.entries === b.length ? 'holds ' + count(b.entries, 'entry', 'entries') :
      'holds ' + count(b.length, 'entry', 'entries') + '. Its first ' + fmt(b.entries) + ' are read here';
    return [
      heading('What ' + bookOf(me) + ' fixes alone'),
      para(bookOf(me)[0].toUpperCase() + bookOf(me).slice(1) + ' ' + whole + ': ' + count(b.credits, 'receipt') + ' and ' + count(b.debits, 'payment') +
        ', in the owner\u2019s own order. Each entry states its gateway and the labels on the packet. The owner\u2019s own count on each side gives ' +
        'the contact key: the sender, the sender\u2019s side and the ordinal on that side.'),
      table(['Gateway', 'Leads to', 'Payments', 'Receipts'], b.links.map(l => [String(l.gateway), who(l.neighbour), fmt(l.sent), fmt(l.received)])),
      heading('What takes more books'),
      para('The ' + fmt(b.entries) + ' entries state ' + count(b.named, 'far end') + ' in the books of the neighbours' +
        (b.toCollector ? ' (' + count(b.toCollector, 'payment') + ' to the collector ' + (b.toCollector === 1 ? 'has' : 'have') + ' none)' : '') +
        '. Take these ' + fmt(b.total) + ' entries together. Of their ' + fmt(b.pairs) + ' pairs, an order is fixed for:'),
      bars([[bookOf(me) + ' alone', b.alone], ['with the books of the neighbours (' + fmt(b.pool) + ' books)', b.neighbours],
        ['with all ' + fmt(b.books) + ' books', b.complete], ['no order in any book', b.unrelated, 'open']], b.pairs),
      para('The book alone gives the order of its own entries and puts each payment before its receipt. Where a far end stands among the other ' +
        'entries of a neighbour is in the neighbour\u2019s book: those books fix ' + count(b.needsNeighbours, 'more pair', 'more pairs') +
        ', and the books beyond them fix ' + fmt(b.needsOthers) + ' more.'),
      heading('The entries in the owner\u2019s own order'),
      table(['Entry', 'Kind', 'Gateway', 'Key: sender \u00b7 side \u00b7 ordinal', 'Credit', 'Labels'], rows, 'lv-order-rows'),
      h('p', {class: 'lv-order-note', text: 'Credit is the owner\u2019s count of receipts after the entry. Labels are the source labels on the packet. ' +
        'Click a row to select the entry.'}),
    ];
  }

  function renderPooled() {
    const r = state.lanes, open = state.open;
    if (!r || !open) return [waitLine()];
    const out = [
      heading('The order from the ' + fmt(r.lanes.length) + ' shown books'),
      table(['Reading', 'Count'], [
        ['Entries drawn', fmt(r.entries)], ['Contacts with both ends drawn', fmt(r.matched)], ['Pairs of entries', fmt(r.pairs)],
        ['Pairs with an order between them', fmt(r.related)], ['Pairs with no order', fmt(r.unrelated)],
        ['Longest chain of entries', fmt(r.longest)]]),
      para('From all ' + fmt(r.books) + ' books the same entries have ' + fmt(r.completeRelated) + ' ordered pairs. ' +
        (r.needsOthers ? count(r.needsOthers, 'pair') + ' of them ' + (r.needsOthers === 1 ? 'takes' : 'take') + ' a book that is not shown.' :
          'The shown books fix every one of them.')),
    ];
    if (open.whole) {
      out.push(para('All ' + fmt(r.books) + ' books of this screen together: ' + count(open.whole.entries, 'entry', 'entries') + ', ' +
        fmt(open.whole.related) + ' ordered pairs of ' + fmt(open.whole.pairs) + ', and a longest chain of ' + fmt(open.whole.longest) + ' entries.'));
    }
    if (open.interval.rows.length) {
      out.push(heading('Between two readings of one clock'),
        para(open.interval.rows.map(row => 'Between credit ' + row.startCredit + ' and credit ' + row.endCredit + ' of ' + poss(open.interval.owner) +
          ' clock the pooled books hold ' + count(row.receipts, 'receipt') + ' at ' + count(row.homes, 'home') + '. ' + poss(open.interval.owner) +
          ' own book holds ' + fmt(row.own) + ' of them.').join(' ')),
        h('p', {class: 'lv-order-note', text: 'The two ends are left out. An entry counts when a chain of entries leads from the first end to it and ' +
          'from it to the second end. These are counts of receipts and of homes, read from all books. They are no duration and no volume, ' +
          'and no single book holds them.'}));
    }
    const p = open.pair;
    out.push(heading('The first report and its acknowledgement'));
    if (!p.reading) {
      out.push(para('On this screen no acknowledgement of sources ' + p.pair.join(' and ') + ' reaches Ada.'));
      return out;
    }
    const a = p.reading.acknowledgement, both = 'sources ' + p.pair[0] + ' and ' + p.pair[1];
    const by = (first, owner, writer) => first.localSeal ? owner + ' writes it' : 'written by ' + who(writer) + ' at credit ' + fmt(writer.credit) + ' of that book';
    out.push(
      para('A report states that two source labels have met in one book, with its writer and the writer\u2019s credit count. For ' + both +
        ': Ada first holds a report at credit ' + fmt(p.reading.adaFirst.at) + ' of her own clock (' + by(p.reading.adaFirst, 'Ada', p.writers.ada) +
        '). Bea first holds one at credit ' + fmt(p.reading.beaFirst.at) + ' of hers (' + by(p.reading.beaFirst, 'Bea', p.writers.bea) + ').'),
      para('Ada offers her report on her ' + nth(a.offeredOn[2]) + ' payment through gateway ' + O.gateways[a.offeredOn[1]] + '. Bea receives it at her credit ' +
        fmt(a.beaReceiptCredit) + ' and returns it on her ' + nth(a.returnedOn[2]) + ' payment through gateway ' + O.gateways[a.returnedOn[1]] +
        ', issued at her credit ' + fmt(a.beaSendCredit) + '. Ada receives the return at her credit ' + fmt(a.adaReceiptCredit) + ': the acknowledgement.'),
      para('The reader rebuilds this from compact books, which keep the gateway and the labels of each entry and not the report. It needs every entry ' +
        'that precedes credit ' + fmt(p.cut) + ' of Ada: ' + count(p.words, 'entry', 'entries') + ' in ' + count(p.books, 'book') + '. ' +
        p.cuts.map(cut => 'Up to credit ' + fmt(cut.credit) + ' (' + count(cut.words, 'entry', 'entries') + ' in ' + count(cut.homes, 'book') + ') the books hold ' +
          (cut.ack ? 'the acknowledgement.' : 'no acknowledgement.')).join(' ') +
        (p.agrees ? ' The kernel\u2019s own table gives the same writer and the same credits.' : ' The kernel\u2019s own table differs.')),
      h('div', {class: 'lv-order-act'}, h('button', {type: 'button', class: 'primary', text: 'Read the books in another order', onclick: askShuffle})));
    if (state.shuffles.length) {
      out.push(h('ul', {class: 'lv-order-list'}, state.shuffles.slice(-6).map(s => h('li', {text: 'Order ' + s.seed + ': the acknowledgement is entry ' +
        fmt(s.ackStep) + ' of ' + fmt(s.steps) + ' read. ' + (s.same ? 'Same reading: report at credit ' + fmt(s.adaFirst) + ', acknowledgement at credit ' +
          fmt(s.ack) + '.' : 'The reading differs.')}))));
    }
    out.push(h('p', {class: 'lv-order-note', text: 'Each order reads a book only after the entries its next entry depends on. The place of the acknowledgement ' +
      'in the order of reading changes. The credit on Ada\u2019s own clock does not. Ada herself reads the acknowledgement from the delivered packet ' +
      'and holds none of the other books.'}));
    return out;
  }

  function dialDrawing(reading) {
    const svg = g('svg', {viewBox: '0 0 120 120', class: 'lv-order-dial', role: 'img',
      'aria-label': 'Dial at credit ' + reading.credit + ': lap ' + reading.laps + ', sector ' + reading.sector});
    for (let k = 0; k < 3; k++) {
      const a0 = -Math.PI / 2 + k * 2 * Math.PI / 3, a1 = a0 + 2 * Math.PI / 3;
      const p = a => (60 + 44 * Math.cos(a)).toFixed(2) + ' ' + (60 + 44 * Math.sin(a)).toFixed(2);
      svg.append(g('path', {d: 'M60 60L' + p(a0) + 'A44 44 0 0 1 ' + p(a1) + 'Z', class: k === reading.sector ? 'sector on' : 'sector'}));
      const mid = (a0 + a1) / 2, text = g('text', {x: (60 + 53 * Math.cos(mid)).toFixed(2), y: (60 + 53 * Math.sin(mid) + 4).toFixed(2), class: 'tick'});
      text.textContent = String(k);
      svg.append(text);
    }
    const hand = -Math.PI / 2 + (reading.sector + 0.5) * 2 * Math.PI / 3;
    svg.append(g('line', {x1: 60, y1: 60, x2: (60 + 38 * Math.cos(hand)).toFixed(2), y2: (60 + 38 * Math.sin(hand)).toFixed(2), class: 'hand'}),
      g('circle', {cx: 60, cy: 60, r: 15, class: 'hub'}));
    const centre = g('text', {x: 60, y: 64, class: 'laps'});
    centre.textContent = String(reading.laps);
    svg.append(centre);
    return svg;
  }
  function stairs(credit, at) {
    // The owner's credit count after each entry of the drawn part.
    const n = credit.length - 1, top = Math.max(1, credit[n]), W = 320, H = 132, left = 30, bottom = 22;
    const x = v => left + (W - left - 8) * v / Math.max(1, n), y = k => H - bottom - (H - bottom - 10) * k / top;
    let d = 'M' + x(0).toFixed(1) + ' ' + y(0).toFixed(1);
    for (let v = 1; v <= n; v++) d += 'H' + x(v).toFixed(1) + (credit[v] !== credit[v - 1] ? 'V' + y(credit[v]).toFixed(1) : '');
    const svg = g('svg', {viewBox: '0 0 ' + W + ' ' + H, class: 'lv-order-plot', role: 'img',
      'aria-label': 'Credit count after each of the first ' + n + ' entries: it rises by one at a receipt and stays at a payment'},
      g('path', {d: 'M' + left + ' 10V' + (H - bottom) + 'H' + (W - 8), class: 'axis'}), g('path', {d, class: 'curve'}));
    const text = (tx, ty, s, anchor) => {
      const t = g('text', {x: tx, y: ty, class: 'tick', 'text-anchor': anchor});
      t.textContent = s;
      svg.append(t);
    };
    text(left - 4, y(top) + 4, fmt(top), 'end');
    text(left - 4, y(0), '0', 'end');
    text(x(n), H - 6, fmt(n), 'end');
    text(left, H - 6, 'entry', 'start');
    text(left + 4, 9, 'credit', 'start');
    if (at >= 0 && at <= n) svg.append(g('circle', {cx: x(at).toFixed(1), cy: y(credit[at]).toFixed(1), r: 3.5, class: 'at'}));
    return svg;
  }
  function scatter(c) {
    const W = 320, H = 300, left = 36, bottom = 30;
    let top = 1, wide = 1;
    for (const rows of [c.forward, c.backward]) {
      for (let i = 0; i < rows.length; i += 5) {
        wide = Math.max(wide, rows[i + 2]);
        top = Math.max(top, rows[i + 4]);
      }
    }
    const x = v => left + (W - left - 10) * v / wide, y = v => H - bottom - (H - bottom - 12) * v / top;
    const svg = g('svg', {viewBox: '0 0 ' + W + ' ' + H, class: 'lv-order-plot square', role: 'img',
      'aria-label': 'Each payment between ' + who(c.a) + ' and ' + who(c.b) + ': the sender\u2019s credit count at issue against the receiver\u2019s credit count at receipt'},
      g('path', {d: 'M' + left + ' 12V' + (H - bottom) + 'H' + (W - 10), class: 'axis'}));
    const size = c.forward.length + c.backward.length > 2000 ? 1.2 : 2.6;
    for (let i = 0; i < c.forward.length; i += 5) {
      svg.append(g('circle', {cx: x(c.forward[i + 2]).toFixed(1), cy: y(c.forward[i + 4]).toFixed(1), r: size, class: 'fwd'}));
    }
    for (let i = 0; i < c.backward.length; i += 5) {
      svg.append(g('circle', {cx: x(c.backward[i + 2]).toFixed(1), cy: y(c.backward[i + 4]).toFixed(1), r: size * 0.8, class: 'bwd'}));
    }
    const text = (tx, ty, s, anchor) => {
      const t = g('text', {x: tx, y: ty, class: 'tick', 'text-anchor': anchor});
      t.textContent = s;
      svg.append(t);
    };
    text(left - 4, y(top) + 4, fmt(top), 'end');
    text(left - 4, y(0), '0', 'end');
    text(x(wide), H - 16, fmt(wide), 'end');
    text(left, H - 4, 'sender\u2019s credit count at issue', 'start');
    text(left + 4, 10, 'receiver\u2019s credit count at receipt', 'start');
    return svg;
  }
  function renderClocks() {
    const c = state.clocks, r = state.lanes;
    if (!c || !r) return [waitLine()];
    const me = c.a, mine = lane(me.register), sel = state.selected;
    const at = sel.register === me.register ? sel.version : -1;
    const reading = at >= 0 ? O.dial(mine.credit[at]) : c.dial;
    const pickers = ['chosen', 'peer'].map(field => {
      const select = h('select', {'aria-label': field === 'chosen' ? 'First book' : 'Second book'},
        r.lanes.map(l => h('option', {value: String(l.register), selected: l.register === state[field], text: who(l)})));
      select.addEventListener('change', () => {
        const value = Number(select.value);
        if (field === 'chosen') choose(value);
        else if (value !== state.chosen) {
          state.peer = value;
          state.clocks = null;
          renderPanel();
          askClocks();
        } else renderPanel();
      });
      return select;
    });
    const out = [
      heading(poss(me)[0].toUpperCase() + poss(me).slice(1) + ' dial'),
      h('div', {class: 'lv-order-clock'}, dialDrawing(reading), h('div', {},
        para(at >= 0 ? 'At ' + entryOf(me, at) + ' the dial reads credit ' + fmt(reading.credit) + ': lap ' + fmt(reading.laps) + ', sector ' + reading.sector + '.' :
          'After the last entry (' + fmt(c.entries) + ') the dial reads credit ' + fmt(reading.credit) + ': lap ' + fmt(reading.laps) + ', sector ' + reading.sector + '.'),
        para('The dial has three sectors. One receipt moves the hand one sector, and three receipts make one lap. The number in the middle counts the laps.'),
        para('Of the ' + count(c.entries, 'entry', 'entries') + ' of this book, ' + count(c.credit, 'receipt') + ' turn the dial. ' +
          count(c.payments, 'payment') + ' add an entry and turn no hand.'))),
      stairs(mine.credit, at),
      h('p', {class: 'lv-order-note', text: 'The staircase covers the drawn part of ' + bookOf(me) + ': it rises at a receipt and runs flat at a payment. ' +
        'A credit count is the owner\u2019s own clock reading. It is no duration in seconds.'}),
      heading('Two clocks, compared through events in both books'),
      h('div', {class: 'lv-order-add'}, pickers[0], h('span', {text: 'and'}), pickers[1]),
    ];
    if (!c.neighbours) {
      out.push(para('These two books share no contact. No event stands in both, so their clocks are not compared directly. Choose two books that pay each other.'));
      return out;
    }
    const first = rows => rows.length ? 'payment 1 is issued at credit ' + fmt(rows[2]) + ' of the sender and received at credit ' + fmt(rows[4]) +
      ' of the receiver. ' : 'no payment. ';
    out.push(scatter(c),
      h('div', {class: 'lv-order-legend'}, h('span', {}, h('i', {class: 'fwd'}), who(c.a) + ' to ' + who(c.b) + ': ' + count(c.forward.length / 5, 'payment')),
        h('span', {}, h('i', {class: 'bwd'}), who(c.b) + ' to ' + who(c.a) + ': ' + count(c.backward.length / 5, 'payment'))),
      para('Each mark is one payment between ' + who(c.a) + ' and ' + who(c.b) + ': one event that stands in both books. Across is the sender\u2019s credit count ' +
        'when it issues the payment, up is the receiver\u2019s credit count when it receives it. From ' + who(c.a) + ' to ' + who(c.b) + ', ' +
        first(c.forward) + 'From ' + who(c.b) + ' to ' + who(c.a) + ', ' + first(c.backward)),
      h('p', {class: 'lv-order-note', text: 'The two clocks are compared only through these events, which both books hold. Each count belongs to its own book. ' +
        'The difference of the two counts of one payment is no travel time, and no count is a duration in seconds.'}));
    return out;
  }

  function loopWords(cycle, names) {
    const at = (register, version) => entryOf(names.get(register), version);
    const start = cycle[0];
    let text = at(start.register, start.blocked), now = start, guard = 0;
    do {
      const next = cycle.find(step => step.awaitedBy === now.register);
      text += ' needs ' + at(next.register, next.awaited) + ', which comes after ' + at(next.register, next.blocked);
      now = next;
      if (now !== start) text += ', which';
    } while (now !== start && ++guard < cycle.length + 1);
    return text + '.';
  }
  function faultWords(faults) {
    const kinds = new Map();
    for (const fault of faults) kinds.set(fault.check, (kinds.get(fault.check) ?? 0) + 1);
    return [...kinds].map(([kind, n]) => (n > 1 ? fmt(n) + ' times ' : '') + (FAULTS[kind] ?? kind)).join(', ');
  }
  function renderControl() {
    const t = state.tamper, p = state.priority, r = state.lanes, out = [];
    out.push(heading('A control that can fail: edit one book'));
    if (!t || !r) out.push(waitLine());
    else {
      const names = new Map(r.lanes.map(l => [l.register, l])), me = names.get(t.register);
      const verdict = result => result.ok ? 'Passes' : 'Found';
      const rows = [[['Books as settled'], [verdict(t.intact)],
        [count(t.intact.entries, 'entry', 'entries') + ' read, ' + count(t.intact.matched, 'contact') + ' match by key and labels, and the order has no loop.']]];
      if (t.reply) {
        const [x, y] = t.reply.entries;
        rows.push([['Swap ' + poss(me) + ' entries ' + x.version + ' and ' + y.version + ': a payment to ' + who(names.get(x.receiver)) + ' and the receipt of the reply'],
          [verdict(t.reply)], [(t.reply.faults.length ? 'Faults: ' + faultWords(t.reply.faults) + '. ' : 'Every contact matches by key and labels, as in the settled books. ') +
            (t.reply.cycle ? 'The order has a loop: ' + loopWords(t.reply.cycle, names) : 'The order has no loop.')]]);
      }
      if (t.key) {
        const count1 = t.key.faults.find(f => f.check === 'count');
        rows.push([['Raise by one the ordinal that ' + poss(me) + ' entry ' + t.key.entries[0].version + ' states'], [verdict(t.key)],
          [(count1 ? 'The entry states ordinal ' + fmt(count1.stated) + ' where the owner\u2019s own count gives ' + fmt(count1.counted) + '. ' : '') +
            'Faults: ' + faultWords(t.key.faults) + '.' + (t.key.acyclic ? '' : ' The order from the stated keys has a loop.')]]);
      }
      if (t.arrival) {
        const [x, y] = t.arrival.entries;
        rows.push([['Swap ' + poss(me) + ' entries ' + x.version + ' and ' + y.version + ': two receipts with no payment between them'],
          [t.arrival.ok ? 'Not found' : 'Found'], [t.arrival.ok ? 'Every check passes. No payment of ' + who(me) + ' stands between the two receipts, ' +
            'so every contact, its count and the order of all other entries stay as they were. Only ' + bookOf(me) + ' records which receipt came first. ' +
            'Within one visit that order is the receiving priority, which is supplied.' : 'Faults: ' + faultWords(t.arrival.faults) + '.']]);
      }
      out.push(para('The check reads the ' + fmt(r.lanes.length) + ' shown books whole. It tests the form of each book, the match of every contact by key and ' +
        'labels, and whether the entries can be read in an order with no loop. Each edit changes ' + bookOf(me) + ' only.'),
        table(['Edit', 'Check', 'What it reads'], rows, 'lv-order-edits'));
    }
    out.push(heading('The control of the order of work: reverse the receiving priority'));
    if (!p || !state.open) {
      out.push(waitLine());
      return out;
    }
    const pair = state.open.pair, both = 'sources ' + pair.pair[0] + ' and ' + pair.pair[1];
    const [a, b] = p.readings, yes = flag => flag ? 'equal' : 'differ';
    const page = (reading, field) => {
      const held = reading[field];
      return held ? who(held.name) + ' at credit ' + fmt(held.credit) : 'none';
    };
    const show = v => v == null ? 'none' : fmt(v);
    out.push(
      para('The same opening is settled again in the page, with every book receiving in the reverse priority. Readings that stay equal and readings that move:'),
      table(['Reading', 'As supplied', 'Reversed'], [
        ['Payments', fmt(p.payments[0]), fmt(p.payments[1])],
        ['Payments through each gateway of every book (' + fmt(p.doors) + ' gateways)', yes(p.equal.doorTotals),
          p.equal.doorTotals ? 'in both runs' : fmt(p.differingDoors) + ' differ'],
        ['Credit count of every book at the end', yes(p.equal.credits), p.equal.credits ? 'in both runs' : ''],
        ['Stock, hand and labels of every book at the end', yes(p.equal.stock && p.equal.hands && p.equal.labels),
          p.equal.stock && p.equal.hands && p.equal.labels ? 'in both runs' : ''],
        ['Books with a changed entry', '', fmt(p.changedBooks) + ' of ' + fmt(p.registers)],
        ['Changed entries', '', fmt(p.changedEntries) + ' of ' + fmt(p.entries)],
        ['Ada first holds a report of ' + both + ' at her credit', show(a.firstHeld?.[0]), show(b.firstHeld?.[0])],
        ['Bea first holds one at her credit', show(a.firstHeld?.[1]), show(b.firstHeld?.[1])],
        ['The report Ada holds is written by', page(a, 'adaPage'), page(b, 'adaPage')],
        ['The report Bea holds is written by', page(a, 'beaPage'), page(b, 'beaPage')],
        ['Acknowledgement at Ada\u2019s credit', show(a.ack), show(b.ack)],
      ], 'lv-order-arms'),
      table(['Pair of sources', 'Acknowledgement at Ada\u2019s credit, as supplied', 'Reversed'],
        O.pairSources.map((sources, k) => [sources.join(' and '), show(a.acks[k]), show(b.acks[k])]), 'lv-order-acks'),
      h('p', {class: 'lv-order-note', text: 'The totals through each gateway and the final counts of every book do not depend on the receiving priority. ' +
        'Which payment a book records first does, and with it the credit at which a report or its acknowledgement arrives on the owner\u2019s own clock.'}));
    return out;
  }
  function renderTabs() {
    for (const button of tabs.children) {
      const on = button.dataset.tab === state.tab;
      button.setAttribute('aria-selected', String(on));
      button.tabIndex = on ? 0 : -1;
    }
    panel.setAttribute('aria-labelledby', 'lv-order-tab-' + state.tab);
  }
  function renderPanel() {
    const keep = panel.scrollTop;
    const body = !state.open ? [waitLine()] : {book: renderBook, pooled: renderPooled, clocks: renderClocks, control: renderControl}[state.tab]();
    panel.replaceChildren(...body);
    panel.scrollTop = keep;
  }
  function renderSupplied() {
    const open = state.open;
    supplied.textContent = !open ? '' : 'Supplied to this page: the opening (a stock of ' + fmt(open.stock) + ' units in every book, the side each hand starts on, the ' +
      fmt(open.sources) + ' books that hold a source label, and ' + count(open.screen.collectors / 2, 'collector home') +
      (open.level === 202 ? ' with the boundary of the stored region' : '') + '), the receiving priority among payments that arrive in one visit, ' +
      'and the choice of Ada and Bea as readers. The page adds the drawing: which books are shown, the order and spacing of the lanes, the colours, ' +
      'the flat map and the cut of the drawn part.';
  }
  function renderAll() {
    renderStatus();
    renderHeads();
    renderLaneText();
    renderEntry();
    renderPick();
    renderTabs();
    renderPanel();
    renderSupplied();
    stepper.hidden = legend.hidden = zoom.hidden = !state.lanes;
    draw();
  }
  tabs.addEventListener('keydown', event => {
    const i = TABS.findIndex(([key]) => key === state.tab), d = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    event.preventDefault();
    setTab(TABS[(i + d + TABS.length) % TABS.length][0]);
    tabs.children[(i + d + TABS.length) % TABS.length].focus();
  });

  openScreen(state.key);
  return {
    destroy() {
      alive = false;
      generation++;
      clearTimeout(entryTimer);
      observer?.disconnect();
      link.close();
      view.remove();
    },
  };
}
