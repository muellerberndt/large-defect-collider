// How an observer's book grows, and the order of events that observers agree on.
//
// The view settles a complete sphere in the page with the sharing rule of the
// sketch (docs/kernel/level-indexed/sharing.js) and shows what Ada, Bea, Cal and
// Dee read in their own books. Every number on the page is a return value of the
// kernel; this file draws and words them.
//
//   mount(root, options) -> {destroy()}
//   options: level 0..4, observer 'Ada'|'Bea'|'Cal'|'Dee', second (the same names),
//            edition, tab 'book'|'order'|'agreement', order 'ordinary'|'reversed'|'shuffled', seed

import * as K from '../kernel/level-indexed/sharing.js';
import {sha256Hex} from '../kernel/sha256.js';
import {autoPlayBox} from './view-kit.js';

const NAMES = ['Ada', 'Bea', 'Cal', 'Dee'];
const TABS = [['book', 'Book'], ['order', 'Order'], ['agreement', 'Agreement']];
const ORDERS = ['ordinary', 'reversed', 'shuffled'];
const FULL = 110;   // a book of up to this many pages is drawn whole
const SVG = 'http://www.w3.org/2000/svg';
const TAU = 2 * Math.PI;

const count = v => v.toLocaleString('en-US');
const some = (v, one, many = one + 's') => `${count(v)} ${v === 1 ? one : many}`;
const own = name => `${name}\u2019s`;
const series = items => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...kids.flat().filter(kid => kid != null));
  return node;
}
function shape(tag, attrs = {}, text) {
  const node = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attrs)) if (value != null) node.setAttribute(key, value);
  if (text != null) node.textContent = text;
  return node;
}
function fit(canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight, density = Math.min(3, window.devicePixelRatio || 1);
  if (!w || !h) return null;
  const W = Math.round(w * density), H = Math.round(h * density);
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(density, 0, 0, density, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return {ctx, w, h};
}

// Colours: the variables of site.css and level.css, with their values as fallbacks.
function palette(node) {
  const css = getComputedStyle(node);
  const read = (name, fallback) => {
    const value = css.getPropertyValue(name).trim();
    return /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
  };
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const fade = (hex, a) => `rgb(${rgb(hex).join(' ')} / ${a})`;
  const held = read('--cyan', '#4af1f2'), fresh = read('--warm', '#ffc57c'), other = read('--vacant', '#8d98c9');
  const ink = read('--ink', '#e2eff0');
  return {
    held, fresh, other, ink, white: '#f2fbfb', plot: '#071214',
    none: '#17393f', mesh: '#04100f',
    heldLine: fade(held, .32), freshLine: fade(fresh, .75), guide: fade(ink, .13),
    mono: css.getPropertyValue('--mono').trim() || 'ui-monospace, Menlo, monospace',
  };
}

// ----------------------------------------------------------------- the sphere

// Orthographic picture of the screen: which homes touch. Drag or arrow keys turn it.
function createSphere(canvas, colour, signal, changed) {
  let geo = null, axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], frame = null, view = null, px, py, front, drag = null;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = v => {
    const r = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / r, v[1] / r, v[2] / r];
  };
  const centre = home => [geo.centres[3 * home], geo.centres[3 * home + 1], geo.centres[3 * home + 2]];

  function use(screen) {
    const centres = new Float64Array(3 * screen.n);
    for (let home = 0; home < screen.n; home++) {
      const sum = [0, 0, 0];
      for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) sum[i] += screen.points[3 * screen.homes[3 * home + k] + i];
      centres.set(unit(sum), 3 * home);
    }
    geo = {screen, centres};
    px = new Float64Array(screen.corners);
    py = new Float64Array(screen.corners);
    front = new Uint8Array(screen.n);
    frame = null;
  }
  // Turn the sphere so that a home faces the viewer, a little left of the middle,
  // with a second home (if given) towards the right.
  function face(home, toward) {
    const c = centre(home), side = toward == null ? c : centre(toward);
    let t = side.map((v, i) => v - dot(side, c) * c[i]);
    if (Math.hypot(...t) < 1e-6) t = cross(Math.abs(c[2]) < .9 ? [0, 0, 1] : [1, 0, 0], c);
    t = unit(t);
    const z = unit(c.map((v, i) => v + .42 * t[i])), x = unit(t.map((v, i) => v - dot(t, z) * z[i]));
    axes = [x, cross(z, x), z];
  }
  function turn(i, angle) {
    const a = axes[i], b = axes[2], c = Math.cos(angle), s = Math.sin(angle);
    axes[i] = a.map((v, k) => v * c + b[k] * s);
    axes[2] = b.map((v, k) => v * c - a[k] * s);
  }

  function paint() {
    const fitted = fit(canvas);
    if (!fitted || !geo) return;
    const {ctx, w, h} = fitted, {screen} = geo, scale = .44 * Math.min(w, h), ox = w / 2, oy = h / 2;
    const [ax, ay] = axes, P = screen.points, H = screen.homes;
    view = {scale, ox, oy};
    for (let c = 0; c < screen.corners; c++) {
      const x = P[3 * c], y = P[3 * c + 1], z = P[3 * c + 2];
      px[c] = ox + (ax[0] * x + ax[1] * y + ax[2] * z) * scale;
      py[c] = oy - (ay[0] * x + ay[1] * y + ay[2] * z) * scale;
    }
    const paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D()], whole = new Path2D();
    for (let home = 0; home < screen.n; home++) {
      const a = H[3 * home], b = H[3 * home + 1], c = H[3 * home + 2];
      front[home] = (px[b] - px[a]) * (py[c] - py[a]) < (py[b] - py[a]) * (px[c] - px[a]) ? 1 : 0;
      if (!front[home]) continue;
      const path = paths[frame ? frame.classes[home] : 0];
      path.moveTo(px[a], py[a]);
      path.lineTo(px[b], py[b]);
      path.lineTo(px[c], py[c]);
      path.closePath();
    }
    ctx.lineJoin = 'round';
    ctx.lineWidth = [1.8, 1.4, 1, .6, .35][screen.level] ?? .3;
    ctx.strokeStyle = colour.mesh;
    [colour.none, colour.held, colour.fresh, colour.other].forEach((fill, i) => {
      ctx.fillStyle = fill;
      ctx.fill(paths[i]);
      ctx.stroke(paths[i]);
      whole.addPath(paths[i]);
    });
    // One light for the whole ball, kept inside the drawn homes.
    ctx.save();
    ctx.clip(whole);
    const shade = ctx.createRadialGradient(ox - .36 * scale, oy - .4 * scale, .08 * scale, ox, oy, 1.03 * scale);
    shade.addColorStop(0, 'rgb(255 255 255 / .12)');
    shade.addColorStop(.5, 'rgb(0 0 0 / 0)');
    shade.addColorStop(1, 'rgb(0 8 10 / .5)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    const labels = [];
    for (const mark of frame ? frame.marks.filter(m => front[m.home]).sort((p, q) => p.chosen - q.chosen) : []) {
      const [a, b, c] = [0, 1, 2].map(k => H[3 * mark.home + k]);
      const x = (px[a] + px[b] + px[c]) / 3, y = (py[a] + py[b] + py[c]) / 3;
      if (mark.chosen) {
        ctx.beginPath();
        ctx.moveTo(px[a], py[a]);
        ctx.lineTo(px[b], py[b]);
        ctx.lineTo(px[c], py[c]);
        ctx.closePath();
        ctx.lineWidth = 2;
        ctx.strokeStyle = colour.white;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(x, y, mark.chosen ? 3.6 : 2.8, 0, TAU);
      ctx.fillStyle = colour.white;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#09212a';
      ctx.stroke();
      // the name beside the home, away from the middle of the picture
      const away = Math.hypot(x - ox, y - oy), dx = away > 1 ? (x - ox) / away : .7, dy = away > 1 ? (y - oy) / away : -.7;
      labels.push({mark, x, y, lx: clamp(x + dx * 30, 24, w - 24), ly: clamp(y + dy * 26, 14, h - 14)});
    }
    for (const [i, label] of labels.entries()) {
      const step = label.ly < h / 2 ? 24 : -24;
      for (let tries = 0; tries < 6 && labels.slice(0, i).some(o => Math.abs(o.lx - label.lx) < 42 && Math.abs(o.ly - label.ly) < 23); tries++) {
        label.ly = clamp(label.ly + step, 14, h - 14);
      }
    }
    for (const {mark, x, y, lx, ly} of labels) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(lx, ly);
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#8fc4c8';
      ctx.stroke();
      ctx.font = `600 12px ${colour.mono}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = mark.chosen ? '#e9fbfc' : '#07151bed';
      ctx.beginPath();
      ctx.roundRect(lx - 19, ly - 10, 38, 20, 4);
      ctx.fill();
      ctx.fillStyle = mark.chosen ? '#052125' : '#e5fcff';
      ctx.fillText(mark.name, lx, ly + .5);
    }
  }

  // The home under a point of the canvas, or -1.
  function homeAt(x, y) {
    if (!geo || !view) return -1;
    const H = geo.screen.homes;
    for (let home = 0; home < geo.screen.n; home++) {
      if (!front[home]) continue;
      const a = H[3 * home], b = H[3 * home + 1], c = H[3 * home + 2];
      const s1 = (px[b] - px[a]) * (y - py[a]) - (py[b] - py[a]) * (x - px[a]);
      const s2 = (px[c] - px[b]) * (y - py[b]) - (py[c] - py[b]) * (x - px[b]);
      const s3 = (px[a] - px[c]) * (y - py[c]) - (py[a] - py[c]) * (x - px[c]);
      if (s1 <= 0 && s2 <= 0 && s3 <= 0) return home;
    }
    return -1;
  }

  const on = (type, fn) => canvas.addEventListener(type, fn, {signal});
  on('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = [event.clientX, event.clientY];
    canvas.setPointerCapture(event.pointerId);
  });
  on('pointermove', event => {
    if (!drag || !event.isPrimary || !view) return;
    turn(0, (event.clientX - drag[0]) / view.scale);
    turn(1, -(event.clientY - drag[1]) / view.scale);
    drag = [event.clientX, event.clientY];
    paint();
    changed();
  });
  on('lostpointercapture', () => {
    drag = null;
  });
  on('keydown', event => {
    const step = {ArrowLeft: [0, -.12], ArrowRight: [0, .12], ArrowUp: [1, .12], ArrowDown: [1, -.12]}[event.key];
    if (!step) return;
    event.preventDefault();
    turn(step[0], step[1]);
    paint();
    changed();
  });
  return {
    use, face, homeAt, paint,
    show(next) {
      frame = next;
      paint();
    },
    get dragging() {
      return drag !== null;
    },
  };
}

// ------------------------------------------------------------------- the view

export function mount(root, options = {}) {
  const abort = new AbortController(), {signal} = abort;
  const on = (target, type, fn) => target.addEventListener(type, fn, {signal});
  const number = (value, fallback) => value != null && value !== '' && Number.isInteger(Number(value)) ? Number(value) : fallback;

  if (!document.querySelector('link[href*="level-view-sharing.css"]')) {
    document.head.append(el('link', {rel: 'stylesheet', href: new URL('./level-view-sharing.css', import.meta.url).href}));
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const state = {
    level: clamp(number(options.level, 2), 0, 4),
    observer: Math.max(0, NAMES.indexOf(options.observer)),
    second: NAMES.indexOf(options.second),
    edition: number(options.edition, 0),
    tab: TABS.some(tab => tab[0] === options.tab) ? options.tab : 'book',
    order: ORDERS.includes(options.order) ? options.order : 'ordinary',
    seed: number(options.seed, 7),
    selected: null,     // a page the reader selected in the Order tab
    altered: false,     // the control of the Agreement tab
  };

  // ------------------------------------------------------------- the page
  const ui = {}, uid = `lv-sharing-${Math.random().toString(36).slice(2, 8)}`;
  const pressed = (labels, name) => el('div', {class: 'lv-sharing-switch', role: 'group', 'aria-label': name},
    labels.map(label => el('button', {type: 'button', 'data-value': label, 'aria-pressed': 'false', text: label})));
  const tile = label => {
    const dt = el('dt', {text: label}), dd = el('dd');
    return {node: el('div', {}, dt, dd), dt, dd};
  };
  const tiles = labels => {
    const made = labels.map(tile);
    return {node: el('dl', {class: 'lv-sharing-tiles'}, made.map(t => t.node)), made};
  };
  const legend = () => el('ul', {class: 'lv-sharing-legend'});
  const key = (kind, text) => el('li', {}, el('i', {'data-k': kind, 'aria-hidden': 'true'}), el('span', {text}));
  const plot = child => {
    const tip = el('div', {class: 'lv-sharing-tip', hidden: true});
    const box = el('div', {class: 'lv-sharing-plot'}, child, tip);
    return {box, tip};
  };

  ui.level = el('select', {'aria-label': 'Sphere'}, [0, 1, 2, 3, 4].map(level =>
    el('option', {value: level, text: `Level ${level} \u00b7 ${count(20 * 4 ** level)} homes`})));
  ui.observer = pressed(NAMES, 'Observer');
  ui.order = el('select', {'aria-label': 'Service order'}, ORDERS.map(order => el('option', {value: order, text: order})));
  ui.seed = el('input', {type: 'number', step: 1, 'aria-label': 'Seed of the shuffled order'});
  ui.seedField = el('label', {class: 'lv-sharing-field', hidden: true}, 'Seed', ui.seed);
  ui.statusText = el('div');
  ui.progress = el('div', {class: 'lv-sharing-progress', hidden: true}, el('i'));
  ui.checks = el('ul', {class: 'lv-sharing-checks'});
  ui.people = el('div');
  ui.status = el('div', {class: 'lv-sharing-status', role: 'status', 'aria-live': 'polite'}, ui.statusText, ui.progress, ui.checks, ui.people);

  // left: the sphere
  ui.sphereTitle = el('h3');
  ui.sphereCanvas = el('canvas', {tabindex: 0, role: 'img'});
  ui.sphereTip = el('div', {class: 'lv-sharing-tip', hidden: true});
  ui.sphereLegend = legend();
  ui.play = el('button', {type: 'button', 'data-act': 'play', text: 'Play'});
  ui.auto = autoPlayBox(on => {
    if (on && !timer) play();
    else if (!on && timer) play();
  });
  ui.back = el('button', {type: 'button', 'aria-label': 'Previous edition', text: '\u2039'});
  ui.next = el('button', {type: 'button', 'aria-label': 'Next edition', text: '\u203a'});
  ui.slider = el('input', {type: 'range', min: 1, max: 1, step: 1, value: 1, 'aria-label': 'Edition'});
  ui.output = el('output');
  ui.sphereCaption = el('p', {class: 'lv-sharing-caption'});
  const left = el('section', {class: 'lv-sharing-panel'},
    el('div', {class: 'lv-sharing-panel-head'}, ui.sphereTitle, ui.auto.label),
    el('div', {class: 'lv-sharing-canvas'}, ui.sphereCanvas, ui.sphereTip),
    ui.sphereLegend,
    el('div', {class: 'lv-sharing-transport'}, ui.play, ui.back, ui.slider, ui.next, ui.output),
    ui.sphereCaption);

  // right: three tabs
  ui.tabs = el('div', {class: 'lv-sharing-switch', role: 'tablist', 'aria-label': 'Reading'}, TABS.map(([id, label]) =>
    el('button', {type: 'button', role: 'tab', 'data-tab': id, id: `${uid}-${id}`, 'aria-selected': 'false', tabindex: -1, text: label})));

  // Book
  ui.bookTiles = tiles(['', '', 'Farthest author on the page', 'Every original on the page']);
  ui.growthTitle = el('h4');
  ui.growthLegend = legend();
  ui.growth = plot(null);
  ui.growthNote = el('p', {class: 'lv-sharing-note'});
  ui.ringsTitle = el('h4');
  ui.ringsLegend = legend();
  ui.rings = plot(null);
  ui.ringsNote = el('p', {class: 'lv-sharing-note'});
  ui.tableSummary = el('summary');
  ui.table = el('table');
  const book = el('div', {class: 'lv-sharing-tabpanel', role: 'tabpanel', 'data-panel': 'book', 'aria-labelledby': `${uid}-book`, tabindex: 0},
    ui.bookTiles.node,
    el('figure', {class: 'lv-sharing-figure'}, ui.growthTitle, ui.growthLegend, ui.growth.box, ui.growthNote),
    el('p', {class: 'lv-sharing-fact', text: 'This is a count of homes. The records give no length and no volume.'}),
    el('figure', {class: 'lv-sharing-figure'}, ui.ringsTitle, ui.ringsLegend, ui.rings.box, ui.ringsNote),
    el('details', {class: 'lv-sharing-details'}, ui.tableSummary, el('div', {class: 'lv-sharing-scroll'}, ui.table)));

  // Order
  ui.orderTiles = tiles(['', 'Pairs of pages', 'Related pairs', 'Unrelated pairs']);
  ui.orderTiles.node.dataset.wide = 'true';
  ui.orderTitle = el('h4');
  ui.orderCanvas = el('canvas', {tabindex: 0, role: 'img'});
  ui.order2 = plot(ui.orderCanvas);
  ui.orderDrawn = el('p', {class: 'lv-sharing-note'});
  ui.orderPage = el('p', {class: 'lv-sharing-fact'});
  ui.orderNote = el('p', {class: 'lv-sharing-note'});
  const order = el('div', {class: 'lv-sharing-tabpanel', role: 'tabpanel', 'data-panel': 'order', 'aria-labelledby': `${uid}-order`, tabindex: 0, hidden: true},
    ui.orderTiles.node,
    el('figure', {class: 'lv-sharing-figure'}, ui.orderTitle,
      el('ul', {class: 'lv-sharing-legend'}, key('held', 'page in the book'), key('new', 'page under the selected page'), key('pick', 'selected page')),
      ui.order2.box, ui.orderDrawn),
    ui.orderPage, ui.orderNote);

  // Agreement
  ui.withLabel = el('span');
  ui.second = el('div', {class: 'lv-sharing-switch', role: 'group', 'aria-label': 'Second observer'});
  ui.pairTitle = el('h4');
  ui.bar = el('div', {class: 'lv-sharing-bar', role: 'img'}, el('i', {'data-k': 'other'}), el('i', {'data-k': 'held'}), el('i', {'data-k': 'new'}));
  ui.pairLegend = legend();
  ui.result = el('p', {class: 'lv-sharing-fact'});
  ui.alter = el('button', {type: 'button'});
  ui.spanTitle = el('h4', {text: 'The two books along a line of contacts through both homes'});
  ui.spanCanvas = el('canvas', {role: 'img', 'data-size': 'low'});
  ui.span = plot(ui.spanCanvas);
  ui.spanLegend = legend();
  ui.spanNote = el('p', {class: 'lv-sharing-note'});
  ui.meet = el('p', {class: 'lv-sharing-note'});
  ui.pairNote = el('p', {class: 'lv-sharing-note'});
  const agreement = el('div', {class: 'lv-sharing-tabpanel', role: 'tabpanel', 'data-panel': 'agreement', 'aria-labelledby': `${uid}-agreement`, tabindex: 0, hidden: true},
    el('div', {class: 'lv-sharing-row'}, ui.withLabel, ui.second),
    el('figure', {class: 'lv-sharing-figure'}, ui.pairTitle, ui.bar, ui.pairLegend),
    ui.result,
    el('div', {class: 'lv-sharing-row'}, ui.alter),
    el('figure', {class: 'lv-sharing-figure'}, ui.spanTitle, ui.spanLegend, ui.span.box, ui.spanNote),
    ui.meet, ui.pairNote);

  const panels = {book, order, agreement};
  const right = el('section', {class: 'lv-sharing-panel'}, el('div', {class: 'lv-sharing-panel-head'}, ui.tabs), book, order, agreement);

  const section = el('section', {class: 'lv-sharing', 'data-state': 'working'},
    el('p', {class: 'lv-sharing-kicker', text: 'The sketch of the repair law'}),
    el('h2', {class: 'lv-sharing-title', text: 'How an observer\u2019s book grows, and the order of events that observers agree on'}),
    el('p', {class: 'lv-sharing-lede', text: 'Every home on the sphere keeps a book of pages. At each service a home publishes one page: the union of its previous page and the pages its three neighbours published one edition earlier. Ada, Bea, Cal and Dee each read their own book. This view settles the sphere in the browser and reads the books.'}),
    el('div', {class: 'lv-sharing-controls'},
      el('label', {class: 'lv-sharing-field'}, 'Sphere', ui.level),
      el('div', {class: 'lv-sharing-field'}, 'Observer', ui.observer),
      el('label', {class: 'lv-sharing-field'}, 'Service order', ui.order),
      ui.seedField),
    ui.status,
    el('div', {class: 'lv-sharing-stage'}, left, right),
    el('p', {class: 'lv-sharing-supplied'}, el('b', {text: 'What is supplied. '}),
      'Sharing the whole page at every service is the sketch form of the repair law. The opening is supplied: every home authors one original on its first page. ' +
      'The number of editions of each book is supplied: one more than the largest count of contacts between two homes. ' +
      'The order in which the sides are served is supplied. The reversed and shuffled orders are controls, and this view compares their books with those of the ordinary order. ' +
      'The homes of Ada, Bea, Cal and Dee are a choice of this view. The picture of the sphere and the placing of homes in the drawings show which homes touch and carry no distance scale. ' +
      'The comparison band of the Book tab and the altered copy of the Agreement tab are added by this view.'));
  root.replaceChildren(section);

  const colour = palette(section);
  const sphere = createSphere(ui.sphereCanvas, colour, signal, () => {
    ui.sphereTip.hidden = true;
  });

  // ------------------------------------------------------- settling the sphere
  let generation = 0, world = null, timer = 0, data = null;
  const channel = new MessageChannel(), waiting = [];
  channel.port1.onmessage = () => waiting.shift()?.();
  const pause = () => new Promise(resolve => {
    waiting.push(resolve);
    channel.port2.postMessage(0);
  });
  const dataReady = fetch(new URL('../kernel/level-indexed/sharing-data.json', import.meta.url))
    .then(response => response.ok ? response.json() : null).then(json => {
      data = json;
    }).catch(() => {
      data = null;
    });

  function working(text, share) {
    ui.statusText.textContent = text;
    ui.progress.hidden = false;
    ui.progress.firstChild.style.width = `${Math.round(100 * clamp(share, 0, 1))}%`;
  }
  const littleEndian = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
  function bytes(typed) {
    if (littleEndian || typed.BYTES_PER_ELEMENT === 1) return new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength);
    const out = new Uint8Array(typed.byteLength), width = typed.BYTES_PER_ELEMENT, view = new DataView(out.buffer);
    for (let i = 0; i < typed.length; i++) width === 2 ? view.setUint16(2 * i, typed[i], true) : view.setInt32(4 * i, typed[i], true);
    return out;
  }
  async function digest(typed) {
    const raw = bytes(typed);
    if (globalThis.crypto && crypto.subtle) {
      return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', raw)), b => b.toString(16).padStart(2, '0')).join('');
    }
    return sha256Hex(raw);
  }

  // Run the scheduler to rest. Levels 0 to 2 in one go, larger spheres a sweep
  // at a time with a pause for the page between sweeps.
  async function runIn(mine, screen, horizon, order, from, share) {
    const job = K.sharing(screen, null, horizon, order), label = typeof order === 'string' ? order : order.kind;
    if (screen.level <= 2) {
      while (job.sweep());
      return job.run;
    }
    let mark = performance.now();
    while (job.sweep()) {
      if (performance.now() - mark < 12) continue;
      working(`Sharing in ${label} order: edition ${job.run.sweeps + 1} of ${horizon}`, from + share * job.run.sweeps / (horizon - 1));
      await pause();
      if (mine !== generation) return null;
      mark = performance.now();
    }
    return job.run;
  }

  async function settle(keep) {
    const mine = ++generation;
    stop();
    section.dataset.state = 'working';
    ui.checks.replaceChildren();
    try {
      let base = keep && world && world.screen.level === state.level ? world : null;
      world = null;
      const second = state.order === 'ordinary' ? 0 : .38;
      if (!base) {
        const screen = K.screen(state.level), contacts = K.contactTable(screen);
        working('Counting the contacts between homes', 0);
        await pause();
        if (mine !== generation) return;
        if (screen.level <= 2) contacts.rows();
        else {
          let mark = performance.now();
          while (!contacts.rows(48)) {
            if (performance.now() - mark < 12) continue;
            working(`Counting the contacts between homes: ${count(contacts.next)} of ${count(screen.n)} homes`, .22 * contacts.next / screen.n);
            await pause();
            if (mine !== generation) return;
            mark = performance.now();
          }
        }
        const run = await runIn(mine, screen, contacts.horizon, 'ordinary', .22, .76 - second);
        if (!run) return;
        base = {screen, contacts, base: run};
      }
      const {screen, contacts} = base, n = screen.n;
      let run = base.base, control = null;
      if (state.order !== 'ordinary') {
        const chosen = state.order === 'shuffled' ? {kind: 'shuffled', seed: state.seed} : 'reversed';
        run = await runIn(mine, screen, contacts.horizon, chosen, keep ? 0 : .6, keep ? .96 : .38);
        if (!run) return;
        control = K.sameRun(base.base, run);
      }
      const check = K.contactCheck(run, contacts.table);
      await dataReady;
      let digests = null;
      const stored = data && data.levels && data.levels[state.level];
      if (stored) {
        working('Comparing with the run of the law\u2019s own code', .98);
        const mineDigests = [await digest(screen.across), await digest(run.arrival), await digest(run.known)];
        if (mine !== generation) return;
        const law = [stored.acrossSha256, stored.arrivalSha256, stored.knownSha256];
        digests = {equal: mineDigests.filter((d, i) => d === law[i]).length, of: law.length};
      }
      if (mine !== generation) return;
      world = {
        screen, n, contacts, base: base.base, run, control, check, digests, who: K.observers(screen),
        growth: new Map(), lines: new Map(), ends: new Map(), books: new Map(), spans: new Map(), overlaps: new Map(), past: null,
      };
      const H = run.horizon;
      state.edition = clamp(state.edition || 1, 1, H);
      state.selected = null;
      state.altered = false;
      sphere.use(screen);
      aim();
      ui.progress.hidden = true;
      section.dataset.state = 'ready';
      announce();
      render();
      if (ui.auto.box.checked && state.edition === 1) play();
    } catch (error) {
      if (mine !== generation) return;
      section.dataset.state = 'error';
      ui.progress.hidden = true;
      ui.statusText.textContent = `The run stopped: ${error.message}`;
    }
  }

  // The run line: what was settled, and the checks made on it in this page.
  function announce() {
    const {n, run, check, control, digests, who, contacts} = world, label = run.order.kind;
    ui.statusText.replaceChildren(el('b', {text: `${count(n)} homes`}),
      ` \u00b7 ${count(run.horizon)} editions in each book \u00b7 ${count(run.services)} copies across sides in ${label} order${label === 'shuffled' ? `, seed ${run.order.seed}` : ''}`);
    const item = (ok, text) => el('li', {class: 'lv-sharing-check', 'data-ok': ok ? 'true' : 'false', text});
    const items = [item(check.holds, `first arrival at edition 1 + contacts: ${count(check.agree)} of ${count(check.pairs)} pairs of homes`)];
    items.push(digests ? item(digests.equal === digests.of, `run of the law\u2019s own code: ${digests.equal} of ${digests.of} digests equal`)
      : item(false, 'digests of the run of the law\u2019s own code: not loaded'));
    if (control) {
      items.push(item(control.same, `same as ordinary order: ${count(control.arrivalsEqual)} of ${count(control.arrivals)} arrivals and ${count(control.pagesEqual)} of ${count(control.pages)} pages`));
    }
    ui.checks.replaceChildren(...items);
    const from = home => contacts.table[home];
    ui.people.textContent = 'Observers: ' + who.map(({name, home}, i) => i === 0 ? `${name} at home ${count(home)}.`
      : `${name} at home ${count(home)}, ${some(from(home), 'contact')} from Ada.`).join(' ');
  }

  // ----------------------------------------------------------------- readers
  const cached = (map, id, make) => {
    if (!map.has(id)) map.set(id, make());
    return map.get(id);
  };
  const growthOf = home => cached(world.growth, home, () => K.growth(world.run, home));
  const lineOf = home => cached(world.lines, home, () => K.meridian(world.screen, home));
  const spanOf = (a, b) => cached(world.spans, a * world.n + b, () => K.span(world.screen, a, b));
  const overlapOf = (a, b) => cached(world.overlaps, a * world.n + b, () => K.overlap(world.run, a, b));
  function bookOf(home, edition) {
    const have = world.books.get(home);
    if (have && have.edition === edition) return have;
    const made = K.book(world.run, home, edition);
    world.books.set(home, made);
    return made;
  }
  const me = () => world.who[state.observer];
  function partner() {
    if (state.second < 0 || state.second === state.observer) state.second = state.observer === 2 ? 0 : 2;
    return world.who[state.second];
  }
  function aim() {
    const home = me().home;
    if (state.tab === 'agreement') sphere.face(home, partner().home);
    else {
      const line = lineOf(home);
      sphere.face(home, line.homes[Math.min(line.homes.length - 1, line.centre + 1)]);
    }
  }

  // ---------------------------------------------------------------- rendering
  function render() {
    if (!world) return;
    const H = world.run.horizon, E = state.edition, name = me().name;
    ui.level.value = state.level;
    ui.order.value = state.order;
    ui.seed.value = state.seed;
    ui.seedField.hidden = state.order !== 'shuffled';
    for (const button of ui.observer.children) button.setAttribute('aria-pressed', button.dataset.value === name);
    for (const button of ui.tabs.children) {
      const active = button.dataset.tab === state.tab;
      button.setAttribute('aria-selected', active);
      button.tabIndex = active ? 0 : -1;
      panels[button.dataset.tab].hidden = !active;
    }
    ui.slider.max = H;
    ui.slider.value = E;
    ui.output.textContent = `edition ${E} of ${H}`;
    ui.back.disabled = E <= 1;
    ui.next.disabled = E >= H;
    ui.play.textContent = timer ? 'Pause' : 'Play';
    drawSphere();
    if (state.tab === 'book') drawBook();
    else if (state.tab === 'order') drawOrder();
    else drawAgreement();
  }

  function drawSphere() {
    const {run, n, who} = world, E = state.edition, a = me(), g = growthOf(a.home), classes = new Uint8Array(n);
    const two = state.tab === 'agreement', b = two ? partner() : null;
    if (two) {
      for (let u = 0; u < n; u++) {
        const inA = run.arrival[a.home * n + u] <= E, inB = run.arrival[b.home * n + u] <= E;
        classes[u] = inA && inB ? 1 : inA ? 3 : inB ? 2 : 0;
      }
    } else {
      for (let u = 0; u < n; u++) {
        const t = run.arrival[a.home * n + u];
        classes[u] = t < E ? 1 : t === E ? 2 : 0;
      }
    }
    sphere.show({classes, marks: who.map(({name, home}) => ({name, home, chosen: home === a.home || (two && home === b.home)}))});
    if (two) {
      const other = growthOf(b.home);
      ui.sphereTitle.textContent = 'Two books on the sphere';
      ui.sphereLegend.replaceChildren(key('held', 'original on both pages'), key('other', `only on ${own(a.name)} page`),
        key('new', `only on ${own(b.name)} page`), key('none', 'on neither page'));
      ui.sphereCaption.textContent = `${a.name} reads page ${E} of ${own(a.name)} own book and ${b.name} reads page ${E} of ${own(b.name)} own book. ` +
        `${own(a.name)} page holds the originals of ${count(g.heard[E])} of ${count(n)} homes and ${own(b.name)} page those of ${count(other.heard[E])}. ` +
        'The picture shows which homes touch. It has no distance scale. Drag to turn it.';
    } else {
      ui.sphereTitle.textContent = `${own(a.name)} book on the sphere`;
      ui.sphereLegend.replaceChildren(key('held', `original on ${own(a.name)} page ${E}`), key('new', 'new with this page'), key('none', 'not on the page'));
      ui.sphereCaption.textContent = `${a.name} reads page ${E} of ${own(a.name)} own book. The page holds the originals of ${count(g.heard[E])} of ${count(n)} homes, ` +
        `${count(g.fresh[E])} of them new with this page. The picture shows which homes touch. It has no distance scale. Drag to turn it.`;
    }
    ui.sphereCanvas.setAttribute('aria-label', `The sphere of ${count(n)} homes. ${ui.sphereCaption.textContent}`);
  }

  // Book: the count of homes heard from, by the observer's own editions.
  const charts = {};
  // Labels of an axis of whole numbers: every one where few, else the ends and round steps.
  function ticks(last, first) {
    const range = last - first;
    if (range <= 11) return Array.from({length: range + 1}, (_, i) => first + i);
    const step = [2, 5, 10, 20, 25, 50].find(s => range / s <= 5.2), out = [first];
    for (let v = (Math.floor(first / step) + 1) * step; v < last - .45 * step; v += step) out.push(v);
    return out.concat(last);
  }
  function drawBook() {
    const {run, n} = world, H = run.horizon, E = state.edition, {name, home} = me(), g = growthOf(home);
    const [t0, t1, t2, t3] = ui.bookTiles.made;
    t0.dt.textContent = `Homes ${name} hears from`;
    t0.dd.replaceChildren(count(g.heard[E]), el('small', {text: ` of ${count(n)}`}));
    t1.dt.textContent = `New with page ${E}`;
    t1.dd.textContent = count(g.fresh[E]);
    t2.dd.replaceChildren(count(g.depth[E]), el('small', {text: g.depth[E] === 1 ? ' contact' : ' contacts'}));
    t3.dd.replaceChildren(el('small', {text: 'from edition '}), count(g.complete));

    ui.growthTitle.textContent = `Homes heard from, by ${own(name)} own count of editions`;
    ui.growthLegend.replaceChildren(key('line', `originals on ${own(name)} page`), key('band', 'homes within e \u2212 1 contacts, supplied comparison'));
    ui.growthNote.textContent = `${name} counts the originals on each page of ${own(name)} own book. The clock is ${own(name)} own count of editions. ` +
      `The wide band is supplied by this view: the homes within e \u2212 1 contacts of ${own(name)} home, counted on the table of sides. ` +
      `The two counts agree at ${count(g.sameAt)} of ${count(H)} editions.`;
    {
      const box = ui.growth.box, W = Math.max(250, Math.round(box.clientWidth)), Ht = W < 430 ? 200 : 232;
      const m = {l: 46, r: 16, t: 20, b: 36}, pw = W - m.l - m.r, ph = Ht - m.t - m.b;
      const x = e => m.l + pw * (e - 1) / (H - 1), y = v => m.t + ph * (1 - v / n);
      const svg = shape('svg', {viewBox: `0 0 ${W} ${Ht}`, width: W, height: Ht, role: 'img',
        'aria-label': `Homes ${name} hears from, by edition. At edition ${E}: ${g.heard[E]} of ${n}.`});
      for (let i = 0; i <= 4; i++) {
        const v = n * i / 4;
        svg.append(shape('line', {class: i ? 'grid' : 'axis', x1: m.l, x2: W - m.r, y1: y(v), y2: y(v)}),
          shape('text', {x: m.l - 6, y: y(v) + 3.5, 'text-anchor': 'end'}, count(v)));
      }
      svg.append(shape('text', {class: 'title', x: 4, y: 11}, 'homes'));
      for (const e of ticks(H, 1)) {
        svg.append(shape('line', {class: 'axis', x1: x(e), x2: x(e), y1: m.t + ph, y2: m.t + ph + 4}),
          shape('text', {x: x(e), y: m.t + ph + 15, 'text-anchor': 'middle'}, e));
      }
      svg.append(shape('text', {class: 'title', x: m.l + pw / 2, y: Ht - 5, 'text-anchor': 'middle'}, `edition on ${own(name)} own count`));
      const path = values => {
        let d = '';
        for (let e = 1; e <= H; e++) d += `${e === 1 ? 'M' : 'L'}${x(e).toFixed(1)} ${y(values[e]).toFixed(1)}`;
        return d;
      };
      const cx = x(E), cy = y(g.heard[E]), near = cx - m.l < 46;
      svg.append(shape('path', {class: 'contact', d: path(g.byContact)}), shape('path', {class: 'book', d: path(g.heard)}),
        shape('rect', {class: 'after', x: cx, y: m.t - 3, width: Math.max(0, W - m.r - cx + 3), height: ph + 2}),
        shape('line', {class: 'cursor', x1: cx, x2: cx, y1: m.t - 3, y2: m.t + ph}),
        charts.growthProbe = shape('line', {class: 'probe', y1: m.t - 3, y2: m.t + ph, visibility: 'hidden'}),
        shape('circle', {class: 'mark', cx, cy, r: 5}),
        shape('text', {class: 'value', x: near ? cx + 9 : cx - 9, y: near ? cy + 15 : Math.max(m.t + 6, cy - 9), 'text-anchor': near ? 'start' : 'end'}, count(g.heard[E])));
      box.replaceChildren(svg, ui.growth.tip);
      charts.growth = {m, pw, ph, W, H, x, g};
    }

    ui.ringsTitle.textContent = `The homes ${name} hears from, as rings of contacts`;
    ui.ringsLegend.replaceChildren(key('held', 'ring on the page'), key('new', `ring new with page ${E}`), key('none', 'ring not on the page'));
    ui.ringsNote.textContent = `Ring r holds the homes r contacts from ${own(name)} home, counted on the table of sides. ` +
      `The originals of ring r are on ${own(name)} page from edition r + 1 of ${own(name)} own count.`;
    {
      const box = ui.rings.box, W = Math.max(250, Math.round(box.clientWidth)), Ht = W < 430 ? 150 : 170;
      const far = g.farthest, top = g.rings.reduce((a, b) => Math.max(a, b), 1);
      const m = {l: 46, r: 16, t: 20, b: 36}, pw = W - m.l - m.r, ph = Ht - m.t - m.b, band = pw / (far + 1);
      const wide = Math.min(24, Math.max(1, band - (band > 7 ? 2 : band > 3 ? 1 : 0)));
      const x = r => m.l + band * (r + .5), y = v => m.t + ph * (1 - v / top);
      const svg = shape('svg', {viewBox: `0 0 ${W} ${Ht}`, width: W, height: Ht, role: 'img',
        'aria-label': `Homes by number of contacts from ${own(name)} home. Rings 0 to ${Math.min(far, E - 1)} are on page ${E}.`});
      for (const v of [0, top]) {
        svg.append(shape('line', {class: v ? 'grid' : 'axis', x1: m.l, x2: W - m.r, y1: y(v), y2: y(v)}),
          shape('text', {x: m.l - 6, y: y(v) + 3.5, 'text-anchor': 'end'}, count(v)));
      }
      svg.append(shape('text', {class: 'title', x: 4, y: 11}, 'homes in the ring'));
      for (const r of ticks(far, 0)) svg.append(shape('text', {x: x(r), y: m.t + ph + 15, 'text-anchor': 'middle'}, r));
      svg.append(shape('text', {class: 'title', x: m.l + pw / 2, y: Ht - 5, 'text-anchor': 'middle'}, `contacts from ${own(name)} home`));
      for (let r = 0; r <= far; r++) {
        const height = Math.max(1, ph * g.rings[r] / top), round = Math.min(4, wide / 2, height);
        svg.append(shape('path', {class: 'bar', 'data-k': r < E - 1 ? 'held' : r === E - 1 ? 'new' : 'none',
          d: `M${(x(r) - wide / 2).toFixed(1)} ${(m.t + ph).toFixed(1)}v${(round - height).toFixed(1)}q0 ${-round} ${round} ${-round}h${(wide - 2 * round).toFixed(1)}q${round} 0 ${round} ${round}v${(height - round).toFixed(1)}z`}));
      }
      box.replaceChildren(svg, ui.rings.tip);
      charts.rings = {m, pw, band, far, g, W};
    }

    if (charts.tableFor !== g) {
      charts.tableFor = g;
      ui.tableSummary.textContent = `Table: ${own(name)} book by edition`;
      const head = ['Edition', 'Originals on the page', 'Homes within e \u2212 1 contacts (supplied)', 'New with the page', 'Contacts to the farthest author'];
      ui.table.replaceChildren(el('thead', {}, el('tr', {}, head.map(text => el('th', {scope: 'col', text})))),
        el('tbody', {}, Array.from({length: H}, (_, i) => el('tr', {}, [i + 1, g.heard[i + 1], g.byContact[i + 1], g.fresh[i + 1], g.depth[i + 1]].map(v => el('td', {text: count(v)}))))));
    }
    const body = ui.table.tBodies[0];
    for (const row of body.rows) row.toggleAttribute('data-here', row.sectionRowIndex === E - 1);
  }

  // Order: the pages of the book with what each rests on.
  function drawOrder() {
    const {run, n, screen} = world, E = state.edition, {name, home} = me(), g = growthOf(home);
    const bk = bookOf(home, E), top = bk.top, counts = K.orderCounts(run, bk), line = lineOf(home);
    const full = bk.events <= FULL;
    let columns;
    if (full) {
      const ends = cached(world.ends, home, () => [K.distances(screen, line.homes[0]), K.distances(screen, line.homes.at(-1))]);
      const where = u => ends[0][u] - ends[1][u], held = [];
      for (let u = 0; u < n; u++) if (top[u]) held.push(u);
      columns = Int32Array.from(held.sort((u, v) => where(u) - where(v) || g.ringOf[u] - g.ringOf[v] || u - v));
    } else columns = line.homes.slice(Math.max(0, line.centre - (E - 1)), Math.min(line.homes.length, line.centre + E));
    const column = new Map(Array.from(columns, (u, i) => [u, i]));

    // the selected page: the reader's choice while the drawing shows it, else a page a third of the way out
    let pick = state.selected;
    if (!pick || !column.has(pick.home) || !K.holds(bk, pick.home, pick.edition)) {
      const at = line.homes[Math.min(line.homes.length - 1, line.centre + Math.ceil((E - 1) / 3))];
      pick = {home: at, edition: top[at]};
      state.selected = null;
    }
    const id = `${home}:${pick.home}:${pick.edition}`;
    if (!world.past || world.past.id !== id) {
      const past = K.pastIn(bk, pick.home, pick.edition);
      world.past = {id, top: K.tops(past), events: past.events};
    }
    const under = world.past.top, drawn = full ? bk.events : K.pagesOn(top, columns);

    const [t0, t1, t2, t3] = ui.orderTiles.made;
    t0.dt.textContent = `Pages in ${own(name)} book`;
    t0.dd.textContent = count(counts.events);
    t1.dd.textContent = count(counts.pairs);
    t2.dd.textContent = count(counts.related);
    t3.dd.textContent = count(counts.unrelated);
    ui.orderTitle.textContent = full ? `${own(name)} book at edition ${E}: every page and the pages it rests on`
      : `${own(name)} book at edition ${E}: the pages of the homes on one line of contacts`;

    const fitted = fit(ui.orderCanvas);
    let dots = true;
    if (fitted) {
      const {ctx, w, h} = fitted, m = {l: 40, r: 12, t: 14, b: 26};
      const cw = Math.min(46, (w - m.l - m.r) / columns.length), rh = Math.min(46, (h - m.t - m.b) / E);
      const x0 = m.l + (w - m.l - m.r - cw * columns.length) / 2, y0 = h - m.b;
      const cx = i => x0 + cw * (i + .5), cy = f => y0 - rh * (f - .5);
      dots = Math.min(cw, rh) >= 9;
      charts.order = {x0, y0, cw, rh, columns, top, E, pick};
      // the column of the observer's own home
      const mine = column.get(home);
      ctx.fillStyle = colour.guide;
      ctx.fillRect(cx(mine) - Math.max(.5, cw / 2), y0 - rh * E, Math.max(1, cw), rh * E);
      const isUnder = (u, f) => f <= under[u] && !(u === pick.home && f === pick.edition);
      if (dots) {
        // a line from each page to the drawn pages it rests on
        for (const amber of [false, true]) {
          ctx.beginPath();
          for (let i = 0; i < columns.length; i++) {
            const u = columns[i];
            for (let f = 2; f <= top[u]; f++) {
              if ((f <= under[u]) !== amber) continue;
              for (const page of K.restsOn(bk, u, f)) {
                const j = column.get(page.home);
                if (j === undefined) continue;
                ctx.moveTo(cx(i), cy(f));
                ctx.lineTo(cx(j), cy(page.edition));
              }
            }
          }
          ctx.lineWidth = amber ? 1.4 : 1;
          ctx.strokeStyle = amber ? colour.freshLine : colour.heldLine;
          ctx.stroke();
        }
        const r = clamp(.3 * Math.min(cw, rh), 2.2, 5);
        for (const amber of [false, true]) {
          ctx.beginPath();
          for (let i = 0; i < columns.length; i++) {
            for (let f = 1; f <= top[columns[i]]; f++) {
              if (isUnder(columns[i], f) !== amber) continue;
              ctx.moveTo(cx(i) + r, cy(f));
              ctx.arc(cx(i), cy(f), r, 0, TAU);
            }
          }
          ctx.fillStyle = amber ? colour.fresh : colour.held;
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = colour.plot;
          ctx.stroke();
        }
        const i = column.get(pick.home);
        ctx.beginPath();
        ctx.arc(cx(i), cy(pick.edition), r + 1, 0, TAU);
        ctx.fillStyle = colour.fresh;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx(i), cy(pick.edition), r + 4, 0, TAU);
        ctx.lineWidth = 2;
        ctx.strokeStyle = colour.white;
        ctx.stroke();
      } else {
        // one small square per page
        const gapX = cw > 4 ? 1 : 0, gapY = rh > 4 ? 1 : 0;
        for (const amber of [false, true]) {
          ctx.fillStyle = amber ? colour.fresh : colour.held;
          for (let i = 0; i < columns.length; i++) {
            const u = columns[i], split = Math.min(under[u], top[u]);
            const from = amber ? 1 : split + 1, to = amber ? split : top[u];
            if (to >= from) ctx.fillRect(x0 + cw * i, y0 - rh * to, cw - gapX, rh * (to - from + 1) - gapY);
          }
        }
        const i = column.get(pick.home), size = Math.max(7, Math.min(cw, rh) + 5);
        ctx.lineWidth = 2;
        ctx.strokeStyle = colour.white;
        ctx.strokeRect(cx(i) - size / 2, cy(pick.edition) - size / 2, size, size);
      }
      // axes: the edition of a page up the side, the observer's name under its column
      ctx.font = `10px ${colour.mono}`;
      ctx.fillStyle = '#8fb0b2';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (const f of ticks(E, 1)) ctx.fillText(f, x0 - 8, cy(f));
      ctx.save();
      ctx.translate(11, m.t + (h - m.t - m.b) / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#a9c4c5';
      ctx.fillText('edition of the page', 0, 0);
      ctx.restore();
      ctx.textAlign = 'center';
      ctx.fillStyle = colour.ink;
      ctx.font = `600 11px ${colour.mono}`;
      ctx.fillText(name, clamp(cx(mine), m.l + 12, w - 16), y0 + 14);
      if (!full && columns.length > 6) {
        ctx.font = `10px ${colour.mono}`;
        ctx.fillStyle = '#8fb0b2';
        const reach = [mine, columns.length - 1 - mine];
        if (cx(mine) - cx(0) > 90) {
          ctx.textAlign = 'left';
          ctx.fillText(`${some(reach[0], 'contact')}`, cx(0) - cw / 2, y0 + 14);
        }
        if (cx(columns.length - 1) - cx(mine) > 90) {
          ctx.textAlign = 'right';
          ctx.fillText(`${some(reach[1], 'contact')}`, cx(columns.length - 1) + cw / 2, y0 + 14);
        }
      }
    }
    const mineAt = column.get(home), arms = [mineAt, columns.length - 1 - mineAt];
    ui.orderDrawn.textContent = bk.events === 1 ? 'Drawn: the one page of the book.' : (full
      ? `Drawn: all ${some(bk.events, 'page')}. `
      : `Drawn: ${count(drawn)} of ${count(bk.events)} pages, those of ${some(columns.length, 'home')} on one line of contacts through ${own(name)} home: ` +
        `${count(arms[0])} on one side and ${count(arms[1])} on the other. The line is a shortest line between any two of its homes. `) +
      (dots ? 'A line joins each page to the drawn pages it rests on.' : 'Each small square is one page. The lines between pages are left out at this size.');
    const d = g.ringOf[pick.home], rests = K.restsOn(bk, pick.home, pick.edition), below = world.past.events - 1;
    const where = pick.home === home ? `of ${own(name)} own home` : `of home ${count(pick.home)}, ${some(d, 'contact')} from ${own(name)} home`;
    ui.orderPage.textContent = pick.edition === 1
      ? `Selected: the first page ${where}. It carries the original of that home and rests on no page.`
      : `Selected: page ${pick.edition} ${where}. It rests on page ${pick.edition - 1} of homes ${series(rests.map(page => count(page.home)))}. ` +
        `${some(below, 'page')} of the book ${below === 1 ? 'is' : 'are'} under it.`;
    ui.orderNote.textContent = `${name} orders the pages of ${own(name)} own book by what each page rests on: the previous page of its home and the three pages it received. ` +
      'An event is one page. Two pages are related when one is under the other. Up is the edition of a page on the count of its own home. ' +
      'The placing of homes from left to right is supplied for the drawing. Select a page with a click or with the arrow keys.';
    ui.orderCanvas.setAttribute('aria-label', `${ui.orderTitle.textContent}. ${ui.orderDrawn.textContent} ${ui.orderPage.textContent}`);
  }

  // Agreement: two books, the pages both hold, and the copies compared.
  function drawAgreement() {
    const {run, n} = world, E = state.edition, a = me(), b = partner();
    ui.withLabel.textContent = `Compare ${a.name} with`;
    if (ui.second.dataset.first !== a.name) {
      ui.second.dataset.first = a.name;
      ui.second.replaceChildren(...NAMES.filter(name => name !== a.name).map(name => el('button', {type: 'button', 'data-value': name, text: name})));
    }
    for (const button of ui.second.children) button.setAttribute('aria-pressed', button.dataset.value === b.name);
    const A = bookOf(a.home, E), B = bookOf(b.home, E), span = spanOf(a.home, b.home);
    const fair = K.agreement(run, A, B), page = K.controlPage(fair.common, span.homes);
    if (!page) state.altered = false;
    const shown = state.altered ? K.agreement(run, K.tamper(A, page.home, page.edition), B) : fair;

    ui.pairTitle.textContent = `Pages in the two books, each at its own edition ${E}`;
    const total = shown.both + shown.onlyA + shown.onlyB, parts = [shown.onlyA, shown.both, shown.onlyB];
    Array.from(ui.bar.children).forEach((part, i) => {
      part.style.flex = `${parts[i]} 1 0`;
      part.toggleAttribute('data-zero', parts[i] === 0);
    });
    ui.bar.setAttribute('aria-label', `Of ${count(total)} pages, ${count(shown.onlyA)} only in ${own(a.name)} book, ${count(shown.both)} in both, ${count(shown.onlyB)} only in ${own(b.name)} book.`);
    const amount = (kind, text, value) => el('li', {}, el('i', {'data-k': kind, 'aria-hidden': 'true'}), el('span', {}, `${text}: `, el('b', {text: count(value)})));
    ui.pairLegend.replaceChildren(amount('other', `only in ${own(a.name)} book`, shown.onlyA), amount('held', 'in both books', shown.both),
      amount('new', `only in ${own(b.name)} book`, shown.onlyB));

    ui.alter.disabled = !page;
    ui.alter.textContent = state.altered ? 'Restore the copy' : `Alter one copy in ${own(a.name)} book`;
    if (!page) {
      ui.result.dataset.tone = 'plain';
      ui.result.textContent = `At edition ${E} the two books hold no page in common. There is nothing to compare.`;
    } else if (shown.agreed) {
      ui.result.dataset.tone = 'plain';
      ui.result.textContent = `The two books hold ${some(shown.both, 'page')} in common. The copies are compared entry by entry: ${some(shown.entries, 'entry', 'entries')}, ` +
        `${some(shown.conflicts.length, 'difference')}. On these pages the two books give the same order: ${some(shown.related, 'related pair')} and ${some(shown.unrelated, 'unrelated pair')}.`;
    } else {
      const flag = shown.conflicts[0], first = flag.edition === 1;
      const homes = ids => series(ids.map(p => count(p % n)));
      ui.result.dataset.tone = 'warm';
      ui.result.replaceChildren(
        `The comparison flags ${some(shown.conflicts.length, 'page')} of ${count(shown.both)}. ` +
        (first ? `The first page of home ${count(flag.home)} has two different copies. ${own(a.name)} copy carries the original of home ${count(flag.a[0])}, ${own(b.name)} copy the original of home ${count(flag.b[0])}. `
          : `Page ${flag.edition} of home ${count(flag.home)} has two different copies. In ${own(a.name)} book it rests on page ${flag.edition - 1} of homes ${homes(flag.a)}. ` +
            `In ${own(b.name)} book it rests on page ${flag.edition - 1} of homes ${homes(flag.b)}. ` +
            `${some(flag.under, 'page')} ${flag.under === 1 ? 'is' : 'are'} under it in one book and not in the other. `) +
        'The publication of the sketch refuses such a pair of copies: ', el('code', {text: flag.refusal}), '.');
    }

    // the two books along the line of contacts through both homes
    const topA = A.top, topB = B.top, most = new Int32Array(n);
    for (let u = 0; u < n; u++) most[u] = Math.max(topA[u], topB[u]);
    let lo = 0, hi = span.homes.length - 1;
    while (lo < span.at[0] && !most[span.homes[lo]]) lo++;
    while (hi > span.at[1] && !most[span.homes[hi]]) hi--;
    const columns = span.homes.slice(lo, hi + 1), drawn = K.pagesOn(most, columns);
    const fitted = fit(ui.spanCanvas);
    if (fitted) {
      const {ctx, w, h} = fitted, m = {l: 40, r: 12, t: 14, b: 26};
      const cw = Math.min(40, (w - m.l - m.r) / columns.length), rh = Math.min(40, (h - m.t - m.b) / E);
      const x0 = m.l + (w - m.l - m.r - cw * columns.length) / 2, y0 = h - m.b;
      const cx = i => x0 + cw * (i + .5), cy = f => y0 - rh * (f - .5), dots = Math.min(cw, rh) >= 9;
      const r = clamp(.3 * Math.min(cw, rh), 2.2, 5), gapX = cw > 4 ? 1 : 0, gapY = rh > 4 ? 1 : 0;
      const names = [[span.at[0] - lo, a.name], [span.at[1] - lo, b.name]];
      ctx.fillStyle = colour.guide;
      for (const [i] of names) ctx.fillRect(cx(i) - Math.max(.5, cw / 2), y0 - rh * E, Math.max(1, cw), rh * E);
      // per home: pages 1..min in both books, the pages above in the book that holds more
      for (const [kind, fill] of [['both', colour.held], ['a', colour.other], ['b', colour.fresh]]) {
        ctx.fillStyle = fill;
        ctx.beginPath();
        for (let i = 0; i < columns.length; i++) {
          const u = columns[i], both = Math.min(topA[u], topB[u]);
          const from = kind === 'both' ? 1 : both + 1, to = kind === 'both' ? both : kind === 'a' ? topA[u] : topB[u];
          if (to < from) continue;
          if (!dots) ctx.rect(x0 + cw * i, y0 - rh * to, cw - gapX, rh * (to - from + 1) - gapY);
          else for (let f = from; f <= to; f++) {
            ctx.moveTo(cx(i) + r, cy(f));
            ctx.arc(cx(i), cy(f), r, 0, TAU);
          }
        }
        ctx.fill();
      }
      if (state.altered) {
        const i = Array.from(columns).indexOf(page.home), size = dots ? 2 * r + 8 : Math.max(8, Math.min(cw, rh) + 6);
        if (i >= 0) {
          ctx.lineWidth = 2;
          ctx.strokeStyle = colour.white;
          ctx.strokeRect(cx(i) - size / 2, cy(page.edition) - size / 2, size, size);
        }
      }
      ctx.font = `10px ${colour.mono}`;
      ctx.fillStyle = '#8fb0b2';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (const f of ticks(E, 1)) ctx.fillText(f, x0 - 8, cy(f));
      ctx.save();
      ctx.translate(11, m.t + (h - m.t - m.b) / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#a9c4c5';
      ctx.fillText('edition of the page', 0, 0);
      ctx.restore();
      ctx.font = `600 11px ${colour.mono}`;
      ctx.fillStyle = colour.ink;
      const gap = cx(names[1][0]) - cx(names[0][0]);
      names.forEach(([i, text], k) => {
        ctx.textAlign = gap < 34 ? (k ? 'left' : 'right') : 'center';
        ctx.fillText(text, clamp(cx(i) + (gap < 34 ? (k ? -4 : 4) : 0), m.l + 12, w - 16), y0 + 14);
      });
    }
    ui.spanLegend.replaceChildren(...[key('held', 'page in both books'), key('other', `only in ${own(a.name)} book`), key('new', `only in ${own(b.name)} book`),
      state.altered ? key('box', 'the altered copy') : null].filter(Boolean));
    ui.spanNote.textContent = `Each column is one home on a line of contacts that passes through the homes of ${a.name} and ${b.name}. Each mark is one page. ` +
      `Up is the edition of the page on the count of its own home. Drawn: ${count(drawn)} of ${count(total)} pages. The placing of homes is supplied for the drawing.`;
    ui.spanCanvas.setAttribute('aria-label', `${ui.spanTitle.textContent}. ${ui.spanNote.textContent}`);
    const o = overlapOf(a.home, b.home);
    ui.meet.textContent = `The two books first hold a common page when each is at its own edition ${o.firstShared}. ` +
      `${own(a.name)} page first holds ${own(b.name)} original at ${own(a.name)} edition ${o.aHearsB}. ${own(b.name)} page first holds ${own(a.name)} original at ${own(b.name)} edition ${o.bHearsA}.`;
    ui.pairNote.textContent = `${a.name} and ${b.name} each read their own book at their own edition ${E}. Setting the two counts equal is a choice of this view. ` +
      'The comparison uses the copies each book holds of the pages both hold.';
  }

  // ----------------------------------------------------------------- controls
  function stop() {
    if (timer) clearInterval(timer);
    timer = 0;
  }
  function setEdition(edition, keepPlaying) {
    if (!world) return;
    if (!keepPlaying) stop();
    const next = clamp(edition, 1, world.run.horizon);
    state.altered = false;
    state.edition = next;
    render();
  }
  function play() {
    if (!world) return;
    if (timer) {
      stop();
      render();
      return;
    }
    const H = world.run.horizon;
    if (state.edition >= H) state.edition = 0;
    const tick = () => {
      if (!world || state.edition >= world.run.horizon) {
        stop();
        render();
        return;
      }
      setEdition(state.edition + 1, true);
    };
    timer = setInterval(tick, reduced.matches ? 900 : clamp(6500 / H, 90, 420));
    tick();
  }
  on(ui.play, 'click', play);
  on(ui.back, 'click', () => setEdition(state.edition - 1));
  on(ui.next, 'click', () => setEdition(state.edition + 1));
  on(ui.slider, 'input', () => setEdition(Number(ui.slider.value)));
  on(ui.level, 'change', () => {
    state.level = Number(ui.level.value);
    state.edition = 0;
    settle(false);
  });
  on(ui.order, 'change', () => {
    state.order = ui.order.value;
    ui.seedField.hidden = state.order !== 'shuffled';
    settle(true);
  });
  on(ui.seed, 'change', () => {
    state.seed = number(ui.seed.value, state.seed);
    ui.seed.value = state.seed;
    if (state.order === 'shuffled') settle(true);
  });
  on(ui.observer, 'click', event => {
    const button = event.target.closest('button');
    if (!button || !world) return;
    state.observer = NAMES.indexOf(button.dataset.value);
    state.selected = null;
    state.altered = false;
    aim();
    render();
  });
  on(ui.second, 'click', event => {
    const button = event.target.closest('button');
    if (!button || !world) return;
    state.second = NAMES.indexOf(button.dataset.value);
    state.altered = false;
    aim();
    render();
  });
  function openTab(id, focus) {
    const turned = (id === 'agreement') !== (state.tab === 'agreement');
    state.tab = id;
    state.altered = false;
    if (world && turned) aim();
    render();
    if (focus) ui.tabs.querySelector(`[data-tab="${id}"]`).focus();
  }
  on(ui.tabs, 'click', event => {
    const button = event.target.closest('button');
    if (button) openTab(button.dataset.tab, false);
  });
  on(ui.tabs, 'keydown', event => {
    const step = {ArrowRight: 1, ArrowLeft: -1}[event.key];
    if (!step) return;
    event.preventDefault();
    const at = TABS.findIndex(tab => tab[0] === state.tab);
    openTab(TABS[(at + step + TABS.length) % TABS.length][0], true);
  });
  on(ui.alter, 'click', () => {
    state.altered = !state.altered;
    render();
  });

  // The sphere: the home under the pointer.
  const local = (event, node) => {
    const box = node.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  };
  function tipAt(tip, node, x, y, text) {
    tip.textContent = text;
    tip.hidden = false;
    const wide = node.clientWidth, side = x > wide / 2;
    tip.style.left = side ? '' : `${Math.round(x + 14)}px`;
    tip.style.right = side ? `${Math.round(wide - x + 14)}px` : '';
    tip.style.top = `${Math.round(Math.max(4, y - 34))}px`;
  }
  on(ui.sphereCanvas, 'pointermove', event => {
    if (!world || sphere.dragging) return;
    const [x, y] = local(event, ui.sphereCanvas), home = sphere.homeAt(x, y);
    if (home < 0) {
      ui.sphereTip.hidden = true;
      return;
    }
    const {run, n} = world, a = me(), from = name => `on ${own(name)} page from edition ${run.arrival[world.who[NAMES.indexOf(name)].home * n + home]}`;
    const text = state.tab === 'agreement' ? `home ${count(home)} \u00b7 ${from(a.name)} \u00b7 ${from(partner().name)}`
      : `home ${count(home)} \u00b7 ${some(growthOf(a.home).ringOf[home], 'contact')} from ${a.name} \u00b7 ${from(a.name)}`;
    tipAt(ui.sphereTip, ui.sphereCanvas, x, y, text);
  });
  on(ui.sphereCanvas, 'pointerleave', () => {
    ui.sphereTip.hidden = true;
  });

  // The growth chart and the rings: the values under the pointer, and a click sets the edition.
  function growthAt(event) {
    const c = charts.growth;
    if (!c || !world) return null;
    const [x, y] = local(event, ui.growth.box), scale = c.W / ui.growth.box.clientWidth;
    return {e: clamp(Math.round((x * scale - c.m.l) / c.pw * (c.H - 1)) + 1, 1, c.H), x, y};
  }
  on(ui.growth.box, 'pointermove', event => {
    const at = growthAt(event);
    if (!at) return;
    const c = charts.growth;
    charts.growthProbe.setAttribute('x1', c.x(at.e));
    charts.growthProbe.setAttribute('x2', c.x(at.e));
    charts.growthProbe.setAttribute('visibility', 'visible');
    tipAt(ui.growth.tip, ui.growth.box, at.x, at.y, `edition ${at.e} \u00b7 on the page: ${count(c.g.heard[at.e])} \u00b7 within ${some(at.e - 1, 'contact')}: ${count(c.g.byContact[at.e])}`);
  });
  on(ui.growth.box, 'pointerleave', () => {
    ui.growth.tip.hidden = true;
    if (charts.growthProbe) charts.growthProbe.setAttribute('visibility', 'hidden');
  });
  on(ui.growth.box, 'click', event => {
    const at = growthAt(event);
    if (at) setEdition(at.e);
  });
  function ringAt(event) {
    const c = charts.rings;
    if (!c || !world) return null;
    const [x, y] = local(event, ui.rings.box), scale = c.W / ui.rings.box.clientWidth;
    const r = Math.floor((x * scale - c.m.l) / c.band);
    return r >= 0 && r <= c.far ? {r, x, y} : null;
  }
  on(ui.rings.box, 'pointermove', event => {
    const at = ringAt(event);
    if (!at) {
      ui.rings.tip.hidden = true;
      return;
    }
    tipAt(ui.rings.tip, ui.rings.box, at.x, at.y, `${some(at.r, 'contact')} away: ${some(charts.rings.g.rings[at.r], 'home')} \u00b7 on the page from edition ${at.r + 1}`);
  });
  on(ui.rings.box, 'pointerleave', () => {
    ui.rings.tip.hidden = true;
  });
  on(ui.rings.box, 'click', event => {
    const at = ringAt(event);
    if (at) setEdition(at.r + 1);
  });

  // The order drawing: select a page with the pointer or the arrow keys.
  function pageAt(event) {
    const c = charts.order;
    if (!c || !world) return null;
    const [x, y] = local(event, ui.orderCanvas), i = Math.floor((x - c.x0) / c.cw), f = Math.floor((c.y0 - y) / c.rh) + 1;
    if (i < 0 || i >= c.columns.length || f < 1 || f > c.top[c.columns[i]]) return null;
    return {home: c.columns[i], edition: f, x, y};
  }
  on(ui.orderCanvas, 'click', event => {
    const page = pageAt(event);
    if (!page) return;
    state.selected = {home: page.home, edition: page.edition};
    render();
  });
  on(ui.orderCanvas, 'pointermove', event => {
    const page = pageAt(event);
    if (!page) {
      ui.order2.tip.hidden = true;
      return;
    }
    tipAt(ui.order2.tip, ui.orderCanvas, page.x, page.y, `page ${page.edition} of home ${count(page.home)}`);
  });
  on(ui.orderCanvas, 'pointerleave', () => {
    ui.order2.tip.hidden = true;
  });
  on(ui.orderCanvas, 'keydown', event => {
    const c = charts.order, step = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1]}[event.key];
    if (!c || !step || !world) return;
    event.preventDefault();
    const at = Array.from(c.columns).indexOf(c.pick.home), i = clamp(at + step[0], 0, c.columns.length - 1), home = c.columns[i];
    state.selected = {home, edition: clamp(c.pick.edition + step[1], 1, c.top[home])};
    render();
  });

  // Redraw when the panels change size.
  let frame = 0;
  const resize = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (world) render();
      else sphere.paint();
    });
  });
  resize.observe(left);
  resize.observe(right);

  settle(false);
  return {
    destroy() {
      generation++;
      stop();
      cancelAnimationFrame(frame);
      resize.disconnect();
      abort.abort();
      channel.port1.close();
      channel.port2.close();
      world = null;
      root.replaceChildren();
    },
  };
}
