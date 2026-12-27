// The view `dimension`: five first payments on the screen, the pairs of them that
// share a receipt held by Ada and Bea, and two accounts of that paid order: a flat
// chart and the two-lane surface of the screen. Every number comes from
// ../kernel/level-indexed/dimension.js run on a history settled in this browser;
// tools/level-view-dimension-test.mjs checks the reader against the law's records.
import {PAIRS, crossings, flatDrawing, foundPairs} from '../kernel/level-indexed/dimension.js';

const DOMAINS = [
  {key: 'sphere1', title: 'Sphere of size 1'},
  {key: 'sphere2', title: 'Sphere of size 2'},
  {key: 'region', title: 'Region of the sphere of size 202'},
];
const STAGES = {
  data: 'Loading the stored openings.',
  inputs: 'Loading the stored opening of the region.',
  settle: 'Settling the opening in this browser.',
  hash: 'Hashing the settled history.',
  read: 'Reading the survey from the books.',
};
const SVG = 'http://www.w3.org/2000/svg';
const tau = 2 * Math.PI;

// ---------------------------------------------------------------- small helpers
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
const nth = n => fmt(n) + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
const plural = (n, one, many = one + 's') => fmt(n) + ' ' + (n === 1 ? one : many);
const pairName = k => k[0] + '\u00b7' + k[1];
const minus = n => (n < 0 ? '\u2212' + fmt(-n) : fmt(n));
const words = list => (list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list.at(-1));
const canon = v => (Array.isArray(v) ? v.map(canon)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v);
const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
const pick = (o, keys) => Object.fromEntries(keys.map(k => [k, o[k]]));

// The stored record of each domain against the reading of this browser. Returns
// the names of the parts that differ (none when the reading equals the record).
export function compare(result, domain) {
  const stored = domain.stored, faults = [];
  if (result.fingerprint !== domain.history) faults.push('history fingerprint');
  if (result.payments !== domain.paid || result.homes !== domain.homes) faults.push('counts');
  const keys = ['sources', 'selectedPast', 'pairs', 'witnesses'];
  if (!same(pick(result.tests.spread, keys), pick(stored.spread, keys))) faults.push('survey');
  if (!result.panel || !same(pick(result.panel, ['minimumSpatialDimension', 'events', 'distinctPairs', 'coordinates']), stored.panel)) faults.push('chart');
  if (stored.routes) {
    const r = result.routes;
    if (!r || !same(r.paths, stored.routes.paths) || !same(r.paidLinkLengths, stored.routes.paidLinkLengths) ||
        !same(r.independent.map(x => x.pairs), stored.routes.independentPairs)) faults.push('routes');
    const s = result.surface;
    if (!s || !same(pick(s, Object.keys(stored.surface)), stored.surface) || !same(s.contacts, stored.contacts)) faults.push('surface');
  }
  return faults;
}

// ------------------------------------------------------------------ the worker
function connect() {
  let worker = null, next = 1;
  const waiting = new Map();
  const local = (message, stage) => import('./level-view-dimension-worker.js')
    .then(({compute}) => compute(message.item, {routes: message.routes, stage}));
  try {
    worker = new Worker(new URL('./level-view-dimension-worker.js', import.meta.url), {type: 'module'});
    worker.onmessage = ({data}) => {
      const entry = waiting.get(data.id);
      if (!entry) return;
      if (data.stage) return entry.stage(data.stage);
      waiting.delete(data.id);
      if (data.error) entry.reject(new Error(data.error));
      else entry.resolve(data.result);
    };
    worker.onerror = event => {
      // No module worker here: compute in the page.
      event.preventDefault?.();
      worker?.terminate();
      worker = null;
      for (const [id, entry] of waiting) {
        waiting.delete(id);
        local(entry.message, entry.stage).then(entry.resolve, entry.reject);
      }
    };
  } catch {
    worker = null;
  }
  return {
    ask(item, routes, stage) {
      return new Promise((resolve, reject) => {
        const message = {id: next++, item, routes};
        if (!worker) return void local(message, stage).then(resolve, reject);
        waiting.set(message.id, {resolve, reject, stage, message});
        worker.postMessage(message);
      });
    },
    close() {
      worker?.terminate();
      worker = null;
      waiting.clear();
    },
  };
}

// ------------------------------------------------------------------ the screen
// Placement of the homes for display (the geometry of level-screen.js). The
// records name contacts; this layout only puts each home somewhere on the page.
const FACES = [
  [0, 1, 2], [0, 3, 1], [0, 2, 4], [0, 6, 3], [0, 4, 6], [1, 5, 2], [1, 3, 7], [1, 7, 5], [2, 8, 4], [2, 5, 8],
  [3, 6, 9], [3, 9, 7], [4, 10, 6], [4, 8, 10], [5, 7, 11], [5, 11, 8], [6, 10, 9], [7, 9, 11], [8, 11, 10], [9, 10, 11],
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = v => { const n = Math.hypot(...v); return v.map(x => x / n); };
const mix = (a, b, t) => a.map((x, i) => x * (1 - t) + b[i] * t);
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

function layout(level, names) {
  const flat = level === 202, pole = 1 / Math.sqrt(5), vertices = [[0, 0, flat ? 0 : 1]];
  vertices[11] = [0, 0, -1];
  const ring = [1, 2, 4, 6, 3], lower = [5, 8, 10, 9, 7];
  for (let k = 0; k < 10; k++) {
    const t = (k - 1) * tau / 10, r = flat ? 1 : 2 * pole;
    vertices[(k % 2 ? lower : ring)[k >> 1]] = [r * Math.cos(t), r * Math.sin(t), flat ? 0 : (k % 2 ? -pole : pole)];
  }
  const mid = flat ? (a, b) => mix(a, b, 0.5) : (a, b) => unit(mix(a, b, 0.5));
  const span = 1n << BigInt(2 * level);
  const cells = names.map(name => {
    const n = BigInt(name), root = Number(n / span);
    let [a, b, c] = FACES[root].map(i => vertices[i]);
    const digits = level ? (n % span).toString(4).padStart(flat ? 1 : level, '0') : '';
    if (flat) {
      b = b.map(x => x * 2 ** digits.length);
      c = c.map(x => x * 2 ** digits.length);
    }
    for (const k of digits) {
      const x = mid(a, b), y = mid(b, c), z = mid(c, a);
      if (k === '0') [b, c] = [x, z];
      if (k === '1') [a, b, c] = [b, y, x];
      if (k === '2') [a, b, c] = [c, z, y];
      if (k === '3') [a, b, c] = [x, y, z];
    }
    return {corners: [a, b, c], centre: mix(mix(a, b, 0.5), c, 1 / 3)};
  });
  const radius = flat ? Math.max(...cells.map(c => Math.hypot(...c.centre))) + 1 : 1;
  return {flat, cells, radius};
}

function screenPainter(canvas, view) {
  const ctx = canvas.getContext('2d');
  const layouts = new Map();
  let geo = null, axes = null, frame = null, drag = null, size = null, disposed = false;
  const events = new AbortController();
  const on = (type, fn) => canvas.addEventListener(type, fn, {signal: events.signal});
  const colour = name => getComputedStyle(view).getPropertyValue(name).trim();

  function orient(target) {
    if (!geo || geo.flat) return;
    const z = unit(target);
    let up = [0, 0, 1];
    if (Math.hypot(...cross(up, z)) < 0.2) up = [0, 1, 0];
    const x = unit(cross(up, z));
    axes = [x, cross(z, x), z];
  }
  function project(v) {
    const {width, height, scale} = size;
    if (geo.flat) return [width / 2 + v[0] * scale, height / 2 - v[1] * scale, 1];
    return [width / 2 + dot(axes[0], v) * scale, height / 2 - dot(axes[1], v) * scale, dot(axes[2], v)];
  }
  function paint() {
    if (disposed || !frame || !geo) return;
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const density = Math.min(3, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * density) || canvas.height !== Math.round(height * density)) {
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
    }
    size = {width, height, scale: (geo.flat ? 0.47 : 0.43) * Math.min(width, height) / geo.radius};
    ctx.setTransform(density, 0, 0, density, 0, 0);
    ctx.lineCap = ctx.lineJoin = 'round';
    const halo = ctx.createRadialGradient(width / 2, height * 0.47, 0, width / 2, height * 0.48, Math.max(width, height) * 0.6);
    halo.addColorStop(0, '#0d2326');
    halo.addColorStop(0.64, '#08171a');
    halo.addColorStop(1, '#050d10');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, width, height);
    const one = rgb(colour('--lv-dimension-one') || '#2a8d93'), both = rgb(colour('--lv-dimension-both') || '#5fd8de');
    const lanes = frame.lanes, drains = frame.drains, fine = geo.cells.length > 400;
    const shown = geo.cells.map(({corners, centre}, home) => {
      const poly = corners.map(project), [a, b, c] = poly;
      const front = geo.flat || (b[0] - a[0]) * (c[1] - a[1]) < (b[1] - a[1]) * (c[0] - a[0]);
      const point = project(centre);
      if (!front) return {point, front};
      const light = geo.flat ? 0.8 - 0.25 * Math.hypot(...centre) / geo.radius
        : Math.min(1, Math.max(0, dot(unit(centre), axes[2]) * 0.8 - dot(centre, axes[0]) * 0.35 + dot(centre, axes[1]) * 0.44));
      const past = lanes ? lanes[home] : 0;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.lineTo(c[0], c[1]);
      ctx.closePath();
      const f = 0.62 + 0.38 * light;
      ctx.fillStyle = drains.has(home) ? '#060b10' : past ? `rgb(${(past === 3 ? both : one).map(v => Math.round(v * f)).join(' ')})`
        : `rgb(${18 + 14 * light} ${41 + 32 * light} ${47 + 36 * light})`;
      ctx.fill();
      ctx.lineWidth = fine ? 0.35 : 0.7;
      ctx.strokeStyle = `rgba(117,203,215,${(fine ? 0.08 : 0.16) + 0.2 * light})`;
      ctx.stroke();
      return {point, front};
    });
    const at = register => shown[register >> 1];
    const segment = (p, q, stroke, width, dashed) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(q[0], q[1]);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      if (dashed) ctx.setLineDash([3, 4]);
      ctx.stroke();
      ctx.restore();
    };
    // Routes from the first payments to the receipt, home to home.
    for (const route of frame.routes) {
      const stroke = colour(route.colour) || '#ffffff';
      for (let i = 1; i < route.stations.length; i++) {
        const p = at(route.stations[i - 1]), q = at(route.stations[i]);
        const behind = !p.front || !q.front;
        segment(p.point, q.point, '#06131699', route.dashed ? 3 : 5, false);
        ctx.globalAlpha = behind ? 0.4 : 1;
        segment(p.point, q.point, stroke, route.dashed ? 1.6 : 2.4, route.dashed || behind);
        ctx.globalAlpha = 1;
      }
    }
    for (const home of frame.rings) {
      const p = shown[home];
      ctx.save();
      ctx.globalAlpha = p.front ? 1 : 0.45;
      ctx.beginPath();
      ctx.arc(p.point[0], p.point[1], 11, 0, tau);
      ctx.setLineDash([2, 3]);
      ctx.strokeStyle = '#f2fbfb';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }
    // The receipt.
    if (frame.receipt != null) {
      const p = at(frame.receipt);
      ctx.save();
      ctx.globalAlpha = p.front ? 1 : 0.5;
      ctx.translate(p.point[0], p.point[1]);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#f7ffff';
      ctx.strokeStyle = '#061518';
      ctx.lineWidth = 2;
      ctx.fillRect(-5, -5, 10, 10);
      ctx.strokeRect(-5, -5, 10, 10);
      ctx.restore();
    }
    // Stations: filled when the receipt holds their first payment.
    ctx.font = '600 11px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    frame.stations.forEach((register, i) => {
      const p = at(register), [x, y] = p.point, held = frame.held.includes(i);
      ctx.save();
      ctx.globalAlpha = p.front ? 1 : 0.5;
      ctx.beginPath();
      ctx.arc(x, y, 8.5, 0, tau);
      ctx.fillStyle = held ? (colour('--cyan') || '#4af1f2') : '#071a1d';
      ctx.fill();
      if (!p.front) ctx.setLineDash([2, 2]);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = held ? '#e8ffff' : (colour('--cyan') || '#4af1f2');
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = held ? '#052125' : '#e2eff0';
      ctx.fillText(String(i), x, y + 0.5);
      ctx.restore();
    });
    for (const [register, text, side] of [[0, 'Ada', -1], [frame.bea, 'Bea', 1]]) {
      const p = at(register), [x, y] = p.point;
      const tx = Math.max(24, Math.min(width - 24, x + side * 30)), ty = Math.max(14, Math.min(height - 14, y + side * 26));
      ctx.save();
      ctx.globalAlpha = p.front ? 1 : 0.55;
      segment([x, y], [tx, ty], '#8fc4c8', 1, false);
      ctx.fillStyle = '#07151bed';
      ctx.beginPath();
      ctx.roundRect(tx - 19, ty - 10, 38, 20, 4);
      ctx.fill();
      ctx.fillStyle = '#e5fcff';
      ctx.fillText(text, tx, ty + 0.5);
      ctx.restore();
    }
  }
  function rotate(i, angle) {
    const a = axes[i], b = axes[2], c = Math.cos(angle), s = Math.sin(angle);
    axes[i] = a.map((v, k) => v * c + b[k] * s);
    axes[2] = b.map((v, k) => v * c - a[k] * s);
  }
  on('pointerdown', e => {
    if (!geo || geo.flat || !e.isPrimary || e.button !== 0) return;
    drag = [e.clientX, e.clientY];
    canvas.setPointerCapture(e.pointerId);
  });
  on('pointermove', e => {
    if (!drag || !e.isPrimary || !size) return;
    const dx = e.clientX - drag[0], dy = e.clientY - drag[1];
    drag = [e.clientX, e.clientY];
    rotate(0, dx / size.scale);
    rotate(1, -dy / size.scale);
    paint();
  });
  on('lostpointercapture', () => { drag = null; });
  on('keydown', e => {
    if (!geo || geo.flat) return;
    const turn = {ArrowLeft: [0, -0.12], ArrowRight: [0, 0.12], ArrowUp: [1, 0.12], ArrowDown: [1, -0.12]}[e.key];
    if (!turn) return;
    e.preventDefault();
    rotate(...turn);
    paint();
  });
  const resize = new ResizeObserver(() => paint());
  resize.observe(canvas);
  return {
    show(next, {turn = false} = {}) {
      const key = next.level + ':' + next.names.length;
      if (!layouts.has(key)) layouts.set(key, layout(next.level, next.names));
      const changed = geo !== layouts.get(key);
      geo = layouts.get(key);
      frame = next;
      canvas.style.cursor = geo.flat ? 'default' : 'grab';
      if ((changed || turn) && !geo.flat) {
        const focus = next.receipt != null ? geo.cells[next.receipt >> 1].centre : geo.cells[0].centre;
        orient(mix(unit(focus), unit(geo.cells[0].centre), 0.25));
      }
      paint();
    },
    destroy() {
      disposed = true;
      resize.disconnect();
      events.abort();
    },
  };
}

// -------------------------------------------------- flat chart, two directions
// Five places in a plane; stations can be dragged. Every meeting of two straight
// edges with no common station is marked. Places are drawn at scale 100.
const BOX = {x: [-1.02, 1.02], y: [-1.04, 0.78]}, UNIT = 100;
const VIEW = [BOX.x[0] - 0.12, BOX.y[0] - 0.12, BOX.x[1] - BOX.x[0] + 0.24, BOX.y[1] - BOX.y[0] + 0.24].map(v => (v * UNIT).toFixed(0)).join(' ');
function flatPanel(svg, onCount) {
  const edgeLayer = g('g', {class: 'edges'}), markLayer = g('g', {class: 'marks'}), nodeLayer = g('g', {class: 'nodes'});
  svg.append(edgeLayer, markLayer, nodeLayer);
  let places = {}, edges = [], chosen = null, lines = new Map(), nodes = [], held = null;
  const events = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, {signal: events.signal});
  const clamp = (v, [lo, hi]) => Math.max(lo, Math.min(hi, v));
  const at = v => (v * UNIT).toFixed(2);

  function update() {
    for (const k of edges) {
      const line = lines.get(k), p = places[k[0]], q = places[k[1]];
      line.setAttribute('x1', at(p[0])); line.setAttribute('y1', at(p[1]));
      line.setAttribute('x2', at(q[0])); line.setAttribute('y2', at(q[1]));
    }
    nodes.forEach((node, s) => node.setAttribute('transform', `translate(${at(places[s][0])} ${at(places[s][1])})`));
    const found = crossings(places, edges), hot = new Set(found.flatMap(c => c.pairs));
    for (const k of edges) lines.get(k).setAttribute('class', [hot.has(k) && 'hot', k === chosen && 'chosen'].filter(Boolean).join(' '));
    markLayer.replaceChildren(...found.map(c => g('circle', {cx: at(c.at[0]), cy: at(c.at[1]), r: 6, class: 'cross'})));
    onCount(found);
  }
  function point(e) {
    const m = svg.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return [clamp(p.x / UNIT, BOX.x), clamp(p.y / UNIT, BOX.y)];
  }
  on(svg, 'pointermove', e => {
    if (held == null) return;
    const p = point(e);
    if (!p) return;
    places[held] = p;
    update();
  });
  const release = () => { held = null; };
  on(svg, 'pointerup', release);
  on(svg, 'lostpointercapture', release);
  return {
    show(nextEdges, nextChosen, {reset = false} = {}) {
      const rebuild = reset || nextEdges.join() !== edges.join();
      edges = nextEdges;
      chosen = nextChosen;
      if (rebuild) {
        const best = flatDrawing(edges);
        places = Object.fromEntries(Object.entries(best.places).map(([s, p]) => [s, p.slice()]));
        lines = new Map(edges.map(k => [k, g('line', {})]));
        edgeLayer.replaceChildren(...lines.values());
        nodes = [0, 1, 2, 3, 4].map(s => {
          const node = g('g', {class: 'node', tabindex: '0', role: 'button',
            'aria-label': `Station ${s}. Drag, or move with the arrow keys.`},
          g('circle', {r: 9}), g('text', {y: 0.5}, String(s)));
          on(node, 'pointerdown', e => {
            if (!e.isPrimary) return;
            held = s;
            svg.setPointerCapture(e.pointerId);
            e.preventDefault();
          });
          on(node, 'keydown', e => {
            const step = {ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05]}[e.key];
            if (!step) return;
            e.preventDefault();
            places[s] = [clamp(places[s][0] + step[0], BOX.x), clamp(places[s][1] + step[1], BOX.y)];
            update();
          });
          return node;
        });
        nodeLayer.replaceChildren(...nodes);
      }
      update();
    },
    destroy() { events.abort(); },
  };
}

// ------------------------------------------------ flat chart, three directions
function solidPanel(svg, calm) {
  const lineLayer = g('g', {class: 'paths'}), nodeLayer = g('g', {class: 'nodes'});
  svg.append(lineLayer, nodeLayer);
  let yaw = 0.12, pitch = -0.3, spin = !calm, raf = 0, last = 0, drag = null, items = [], lines = [], chosen = null;
  const events = new AbortController();
  const on = (type, fn) => svg.addEventListener(type, fn, {signal: events.signal});

  function project([x, y, z]) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const x1 = cy * x + sy * y, y1 = -sy * x + cy * y;
    const v = cp * z - sp * y1, depth = sp * z + cp * y1;
    return [x1, -v, depth];
  }
  function draw() {
    const where = new Map(items.map(item => [item.name, project(item.place)]));
    for (const {node, a, b} of lines) {
      const p = where.get(a), q = where.get(b);
      node.setAttribute('x1', p[0].toFixed(3)); node.setAttribute('y1', p[1].toFixed(3));
      node.setAttribute('x2', q[0].toFixed(3)); node.setAttribute('y2', q[1].toFixed(3));
    }
    // Receipts first, then the stations, each nearer one over a farther one.
    const order = items.slice().sort((p, q) => (p.name[0] === 's') - (q.name[0] === 's') || where.get(p.name)[2] - where.get(q.name)[2]);
    for (const item of order) {
      const [x, y, depth] = where.get(item.name), s = 1 + depth / 70;
      item.node.setAttribute('transform', `translate(${x.toFixed(3)} ${y.toFixed(3)}) scale(${s.toFixed(3)})`);
      item.node.style.opacity = (0.62 + 0.38 * (depth + 20) / 40).toFixed(3);
      nodeLayer.append(item.node);
    }
  }
  function tick(time) {
    raf = 0;
    if (!spin) return;
    if (last) yaw += Math.min(0.05, (time - last) / 1000) * 0.32;
    last = time;
    draw();
    raf = requestAnimationFrame(tick);
  }
  function stop() {
    spin = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }
  on('pointerdown', e => {
    if (!e.isPrimary) return;
    stop();
    drag = [e.clientX, e.clientY];
    svg.setPointerCapture(e.pointerId);
  });
  on('pointermove', e => {
    if (!drag) return;
    yaw += (e.clientX - drag[0]) * 0.011;
    pitch = Math.max(-1.45, Math.min(1.45, pitch + (e.clientY - drag[1]) * 0.011));
    drag = [e.clientX, e.clientY];
    draw();
  });
  on('lostpointercapture', () => { drag = null; });
  on('keydown', e => {
    const turn = {ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12]}[e.key];
    if (!turn) return;
    e.preventDefault();
    stop();
    yaw += turn[0];
    pitch = Math.max(-1.45, Math.min(1.45, pitch + turn[1]));
    draw();
  });
  return {
    show(coordinates, found, nextChosen) {
      chosen = nextChosen;
      items = [];
      lines = [];
      const station = s => {
        const node = g('g', {class: 'station'}, g('circle', {r: 2.3}), g('text', {y: 0.1}, String(s)));
        items.push({name: 's' + s, place: coordinates['s' + s].slice(1), node});
      };
      for (const k of found) {
        const node = g('g', {class: k === chosen ? 'receipt chosen' : 'receipt'}, g('rect', {x: -1.15, y: -1.15, width: 2.3, height: 2.3, transform: 'rotate(45)'}));
        items.push({name: k, place: coordinates[k].slice(1), node});
        for (const c of k) lines.push({a: k, b: 's' + c, node: g('line', {class: k === chosen ? 'chosen' : ''})});
      }
      [0, 1, 2, 3, 4].forEach(station);
      lineLayer.replaceChildren(...lines.map(l => l.node));
      nodeLayer.replaceChildren(...items.map(i => i.node));
      draw();
      if (spin && !raf) raf = requestAnimationFrame(tick);
    },
    destroy() {
      stop();
      events.abort();
    },
  };
}

// --------------------------------------------------------------------- the view
export function mount(root, options = {}) {
  if (!root) throw new Error('The view needs an element to mount in');
  const calm = options.reducedMotion ??
    (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  let alive = true, generation = 0, data = null;
  const results = new Map(), pending = new Map(), watchers = new Map();
  const state = {
    domain: DOMAINS.some(d => d.key === options.domain) ? options.domain : 'sphere1',
    pair: PAIRS.includes(options.pair) ? options.pair : null, stage: 'data', error: '',
  };
  const link = connect();

  // The frame.
  const status = h('p', {class: 'lv-dimension-status', role: 'status', 'aria-live': 'polite'});
  const domainButtons = DOMAINS.map(d => h('button', {type: 'button', 'data-key': d.key, text: d.title, onclick: () => open(d.key)}));
  const canvas = h('canvas', {class: 'lv-dimension-canvas', tabindex: '0', role: 'img'});
  const screenNote = h('span', {class: 'lv-dimension-hint'});
  const legend = h('div', {class: 'lv-dimension-legend'});
  const entry = h('div', {class: 'lv-dimension-entry', 'aria-live': 'polite'});
  const stations = h('div', {class: 'lv-dimension-stations'});
  const table = h('div', {class: 'lv-dimension-table', role: 'group', 'aria-label': 'Pairs of first payments'});
  const tableNote = h('p', {class: 'lv-dimension-note'});
  const flatSvg = g('svg', {class: 'lv-dimension-flat', viewBox: VIEW, role: 'group',
    'aria-label': 'The five stations in a plane with one straight edge for each pair found'});
  const flatText = h('div', {class: 'lv-dimension-text'});
  const solidSvg = g('svg', {class: 'lv-dimension-solid', viewBox: '-25 -25 50 50', tabindex: '0', role: 'img',
    'aria-label': 'A chart with three directions of space. Drag or use the arrow keys to turn it.'});
  const solidText = h('div', {class: 'lv-dimension-text'});
  const surfaceBody = h('div', {class: 'lv-dimension-surface'});
  const view = h('section', {class: 'lv-dimension', 'data-ready': 'false'},
    options.heading !== false && h('header', {class: 'lv-dimension-head'},
      h('div', {class: 'kicker', text: 'The repair law \u00b7 the rule alone'}),
      h('h2', {text: 'Ten pairs of first payments, and the charts that hold them'}),
      h('p', {class: 'lede', text: 'A reader erases the five source labels, picks five stations by their contact spacing from Ada ' +
        'and takes the first payment of each. For every pair of these first payments it looks for a receipt that Ada and Bea ' +
        'both hold and whose paid past holds exactly that pair.'})),
    h('div', {class: 'lv-dimension-bar'}, h('div', {class: 'lv-dimension-seg', role: 'group', 'aria-label': 'Screen'}, domainButtons), status),
    h('div', {class: 'lv-dimension-bench'},
      h('div', {class: 'lv-dimension-card'},
        h('div', {class: 'lv-dimension-top'}, h('div', {class: 'eyebrow', text: 'The screen'}), screenNote),
        canvas, legend, entry,
        h('p', {class: 'lv-dimension-note', text: 'Read from the books in the paid past of both Ada\u2019s and Bea\u2019s last entries. ' +
          'Each entry is dated on its own book by its version and its count of credits. The drawing places the homes for display only.'})),
      h('div', {class: 'lv-dimension-card'},
        h('div', {class: 'eyebrow', text: 'What the books fix'}),
        stations,
        h('p', {class: 'lv-dimension-note', text: 'The number beside a station counts the contacts to the nearest station picked ' +
          'before it. It is a count, no distance.'}),
        table, tableNote)),
    h('h3', {class: 'lv-dimension-section', text: 'Two accounts of the same survey'}),
    h('p', {class: 'lv-dimension-note', text: 'Both accounts take the same records: which pairs of first payments share a receipt ' +
      'and which paid paths are absent. Neither supplies a distance.'}),
    h('div', {class: 'lv-dimension-accounts'},
      h('article', {class: 'lv-dimension-card'},
        h('h4', {text: 'Flat chart, two directions of space'}), flatSvg, flatText,
        h('button', {type: 'button', class: 'lv-dimension-reset', text: 'Put the stations back',
          onclick: () => current() && flat.show(edgesOf(current()), state.pair, {reset: true})})),
      h('article', {class: 'lv-dimension-card'},
        h('h4', {text: 'Flat chart, three directions of space'}), solidSvg, solidText),
      h('article', {class: 'lv-dimension-card'},
        h('h4', {text: 'The two-lane surface of the screen'}), surfaceBody)),
    h('div', {class: 'lv-dimension-foot'},
      h('h3', {class: 'lv-dimension-section', text: 'What the records fix, and what is supplied'}),
      h('ul', {},
        h('li', {text: 'The records fix which pairs of first payments share a receipt that Ada and Bea both hold, and which ' +
          'first payments have no paid path to that receipt.'}),
        h('li', {text: 'Supplied: the opening, the receiving order and the choice of stations by contact spacing. The plane, ' +
          'the chart with three directions and the faces of the two-lane surface are supplied by this view.'}),
        h('li', {text: 'On a flat chart, two directions of space fail for the ten pairs and three suffice. This needs every ' +
          'absent paid path read as spacelike.'}),
        h('li', {text: 'The two-lane surface of the repair law carries the same routes without crossings.'}),
        h('li', {text: 'A count of homes or contacts is no distance, and neither account supplies one. Telling the two accounts ' +
          'apart needs a reading outside this survey, such as a measured range.'}),
        h('li', {text: 'These statements concern the survey of five first payments and no full book of a station.'}))));
  root.append(view);

  const screen = screenPainter(canvas, view);
  const flat = flatPanel(flatSvg, found => renderFlatText(found));
  const solid = solidPanel(solidSvg, calm);
  const current = () => results.get(state.domain) ?? null;
  const edgesOf = result => foundPairs(result.tests.spread);
  const stale = mine => !alive || mine !== generation;

  // One computation per screen, kept once done.
  let dataJob = null;
  const loadData = () => (dataJob ??= fetch(new URL('../kernel/level-indexed/dimension-data.json', import.meta.url))
    .then(response => {
      if (!response.ok) throw new Error('The stored openings could not be loaded. Serve the docs folder over HTTP.');
      return response.json();
    })
    .then(json => (data = json), error => {
      dataJob = null;
      throw error;
    }));
  function reading(key, onStage) {
    watchers.set(key, onStage);
    if (!pending.has(key)) {
      const job = loadData().then(async () => {
        const domain = data.domains[key];
        const item = domain.opening ? {opening: domain.opening} : {inputs: domain.inputs};
        const result = await link.ask(item, Boolean(domain.stored.routes), stage => watchers.get(key)?.(stage));
        result.names ??= domain.opening.names;
        result.faults = compare(result, domain);
        results.set(key, result);
        return result;
      });
      job.catch(() => pending.delete(key));
      pending.set(key, job);
    }
    return pending.get(key);
  }
  async function open(key) {
    const mine = ++generation;
    state.domain = key;
    state.error = '';
    if (!results.has(key)) {
      state.stage = 'data';
      view.dataset.ready = 'false';
      render();
      try {
        await reading(key, stage => {
          if (stale(mine)) return;
          state.stage = stage;
          renderStatus();
        });
        if (stale(mine)) return;
      } catch (error) {
        if (stale(mine)) return;
        state.error = error.message || String(error);
        render();
        return;
      }
    }
    const found = edgesOf(current());
    if (!found.includes(state.pair)) state.pair = found[0];
    view.dataset.ready = 'true';
    render({turn: true});
  }
  function choose(pair) {
    state.pair = pair;
    render({turn: true});
  }

  // ------------------------------------------------------------------ rendering
  const kept = check => (check.agree === check.comparisons ? `all ${fmt(check.comparisons)} comparisons`
    : `${fmt(check.agree)} of ${fmt(check.comparisons)} comparisons`);
  function render(opts = {}) {
    for (const b of domainButtons) b.setAttribute('aria-pressed', String(b.dataset.key === state.domain));
    renderStatus();
    const result = current();
    if (!result || state.error) {
      for (const node of [legend, entry, stations, table, tableNote, flatText, solidText, surfaceBody]) node.replaceChildren();
      return;
    }
    renderScreen(result, opts);
    renderTable(result);
    renderEntry(result);
    flat.show(edgesOf(result), state.pair);
    renderSolid(result);
    renderSurface(result);
  }
  function renderStatus() {
    status.classList.toggle('warn', Boolean(state.error));
    const result = current();
    if (state.error) return void (status.textContent = 'This screen could not be read. ' + state.error);
    if (!result) return void (status.textContent = STAGES[state.stage] ?? STAGES.data);
    const domain = data.domains[state.domain];
    const settled = `Settled in this browser: ${plural(result.homes, 'home')}, ${plural(result.entries, 'journal entry', 'journal entries')}, ` +
      `${plural(result.payments, 'payment')}.`;
    if (result.faults.length) {
      status.classList.add('warn');
      status.textContent = settled + ' It differs from the stored records in: ' + words(result.faults) + '.';
      return;
    }
    status.textContent = settled + ` The history equals the stored run ${domain.run} word for word, and the reading equals ` +
      `the stored survey ${data.record.run}.`;
  }
  // The routes drawn with a pair: its own two, and those of a pair with no common
  // station whose routes pass the same homes.
  function meetings(result, pair) {
    return result.routes ? result.routes.independent.filter(x => x.pairs.includes(pair) && x.sharedHomes.length) : [];
  }
  function renderScreen(result, opts) {
    const pair = state.pair, witness = result.tests.spread.witnesses[pair];
    const routes = [], rings = new Set(), colours = ['--lv-dimension-a', '--lv-dimension-b'];
    if (result.routes) [...pair].forEach((c, i) => routes.push({stations: result.routes.paths[pair][c].stations, colour: colours[i]}));
    for (const x of meetings(result, pair)) {
      const other = x.pairs.find(k => k !== pair);
      for (const c of other) routes.push({stations: result.routes.paths[other][c].stations, colour: '--lv-dimension-c', dashed: true});
      x.sharedHomes.forEach(home => rings.add(home));
    }
    screen.show({
      level: result.level, names: result.names, bea: result.bea, drains: new Set(result.inactive.map(r => r >> 1)),
      stations: result.stations.map(s => s.site), held: [...pair].map(Number), receipt: witness.site,
      lanes: result.pasts[pair].lanes, routes, rings: [...rings],
    }, {turn: opts.turn});
    screenNote.textContent = result.level === 202 ? 'Region around Ada' : 'Drag to turn';
    canvas.setAttribute('aria-label', `The screen with the five stations, Ada, Bea, the receipt of pair ${pairName(pair)} and its paid past.`);
    const chip = (cls, text) => h('span', {}, h('i', {class: cls}), text);
    const other = meetings(result, pair).map(x => x.pairs.find(k => k !== pair));
    legend.replaceChildren(...[
      chip('station', 'station'), chip('station held', 'first payment in the receipt\u2019s past'), chip('receipt', 'receipt'),
      chip('one', 'paid past, one lane'), chip('both', 'paid past, both lanes'),
      result.routes && chip('route-a', 'route from station ' + pair[0]),
      result.routes && chip('route-b', 'route from station ' + pair[1]),
      other.length > 0 && chip('route-c', 'routes of ' + words(other.map(pairName))),
      result.inactive.length > 0 && chip('drain', 'collector'),
      result.level !== 202 && chip('behind', 'faint: behind the sphere'),
    ].filter(Boolean));
  }
  function renderTable(result) {
    const test = result.tests.spread;
    stations.replaceChildren(...result.stations.map((s, i) => h('span', {class: 'lv-dimension-chip'},
      h('b', {text: String(i)}), h('span', {text: 'register ' + fmt(s.site)}),
      h('small', {text: i ? plural(s.spacing, 'contact') : 'Ada'}))));
    table.replaceChildren(
      h('div', {class: 'lv-dimension-row head', 'aria-hidden': 'true'},
        h('span', {text: 'Pair'}), h('span', {text: 'Receipts'}), h('span', {text: 'Earliest receipt'})),
      ...PAIRS.map(k => {
        const w = test.witnesses[k];
        return h('button', {type: 'button', class: 'lv-dimension-row', 'aria-pressed': String(k === state.pair), disabled: !w,
          'aria-label': w ? `Pair ${pairName(k)}: ${plural(test.pairs[k], 'receipt')}, earliest entry ${fmt(w.version)} of register ${fmt(w.site)}`
            : `Pair ${pairName(k)}: no receipt`,
          onclick: () => choose(k)},
        h('span', {text: pairName(k)}), h('span', {text: fmt(test.pairs[k])}),
        h('span', {text: w ? `register ${fmt(w.site)}, entry ${fmt(w.version)}` : 'none'}));
      }));
    const missing = PAIRS.filter(k => !test.witnesses[k]).map(pairName);
    tableNote.textContent = `The paid pasts of Ada\u2019s and Bea\u2019s last entries share ${plural(result.common.entries, 'entry', 'entries')}, ` +
      `${fmt(result.common.receipts)} of them receipts. A receipt counts for a pair when its paid past holds the first payments ` +
      'of that pair and of no other station. ' + (missing.length ? `No receipt holds exactly ${words(missing)}, so ` +
      `${fmt(PAIRS.length - missing.length)} of the ten pairs occur.` : 'All ten pairs occur.');
  }
  function renderEntry(result) {
    const pair = state.pair, test = result.tests.spread, w = test.witnesses[pair], past = result.pasts[pair];
    const kids = [
      h('p', {class: 'lead', text: `Pair ${pairName(pair)}: the earliest receipt is entry ${fmt(w.version)} of register ${fmt(w.site)}, ` +
        `its ${nth(w.credit)} credit.`}),
      h('p', {text: `Its paid past holds ${plural(past.entries, 'entry', 'entries')} of ${plural(past.registers, 'register')} ` +
        `in ${plural(past.homes, 'home')}. It holds the first payments of stations ${pair[0]} and ${pair[1]} and of no other station.`}),
      h('p', {text: `${plural(test.pairs[pair], 'receipt')} that Ada and Bea both hold ${test.pairs[pair] === 1 ? 'has' : 'have'} ` +
        'exactly this pair in the paid past.'}),
    ];
    if (result.routes) {
      const hops = result.routes.paidLinkLengths[pair];
      kids.push(h('p', {text: `Fewest paid hops to the receipt: ${fmt(hops[0])} from station ${pair[0]}, ` +
        `${fmt(hops[1])} from station ${pair[1]}.`}));
    }
    for (const x of meetings(result, pair)) {
      const other = x.pairs.find(k => k !== pair), shared = x.sharedStations.length;
      kids.push(h('p', {text: `On the screen the routes of ${pairName(pair)} and ${pairName(other)} pass ` +
        `${x.sharedHomes.length === 1 ? 'home' : 'homes'} ${words(x.sharedHomes.map(fmt))}` +
        (shared ? `. They share ${plural(shared, 'station')}.` : ', in opposite lanes. On the two-lane surface they share no station.')}));
    }
    entry.replaceChildren(...kids);
  }
  function renderFlatText(found) {
    const result = current();
    if (!result) return;
    const edges = edgesOf(result), kids = [];
    const met = found.length ? ', ' + words(found.map(c => pairName(c.pairs[0]) + ' with ' + pairName(c.pairs[1]))) : '';
    if (edges.length === 10) {
      kids.push(h('p', {class: 'lead', text: 'Ten pairs from five sources with no path where none was paid would draw this graph ' +
        'in a plane without crossings, which is impossible.'}));
      kids.push(h('p', {text: `This drawing: ${plural(found.length, 'crossing')}${met}. Drag a station: in every drawing in a plane ` +
        'some two edges with no common station cross (theorem of Hanani and Tutte). At a crossing the later receipt would hold ' +
        'a third first payment in its past.'}));
    } else {
      kids.push(h('p', {class: 'lead', text: `The ${fmt(edges.length)} pairs draw in a plane without crossings. A supplied flat ` +
        `chart with two directions keeps ${kept(result.panel.check)} of the paid order.`}));
      kids.push(h('p', {text: `This drawing: ${plural(found.length, 'crossing')}${met}.` +
        (result.level === 202 ? ' On a disk such as this region the crossing argument allows at most nine of the ten pairs.' : '')}));
    }
    kids.push(h('p', {class: 'supplied', text: 'Uses only which pairs share a receipt and which paid paths are absent. ' +
      'Supplied: the plane and the places. Needed: every absent paid path read as spacelike.'}));
    flatText.replaceChildren(...kids);
  }
  function renderSolid(result) {
    solid.show(result.solid.coordinates, edgesOf(result), state.pair);
    solidText.replaceChildren(
      h('p', {class: 'lead', text: `A supplied chart keeps ${kept(result.solid.check)} of the paid order among its ` +
        `${fmt(result.solid.check.events)} events.`}),
      h('p', {text: 'Station 0 sits at the centre of a tetrahedron and stations 1 to 4 at its corners. Every first payment has ' +
        'one chart date and every receipt one later date. A receipt lies in the light cone of exactly the two first payments ' +
        'in its paid past.'}),
      h('p', {class: 'supplied', text: (calm ? 'Drag to turn it. ' : 'It turns slowly; drag to turn it. ') +
        'The chart is supplied and shows only that three directions suffice.'}));
  }
  function renderSurface(result) {
    const s = result.surface;
    if (!s) {
      surfaceBody.replaceChildren(
        h('p', {class: 'lead', text: `Here ${fmt(edgesOf(result).length)} pairs occur, and the plane holds them.`}),
        h('p', {text: 'The routes and the two-lane surface are read on the sphere of size 1, where all ten pairs occur.'}));
      return;
    }
    const census = Object.entries(s.faceLengthCensus).sort((a, b) => b[0] - a[0])
      .map(([sides, count]) => `${fmt(count)} with ${fmt(Number(sides))} sides`);
    const lengths = Object.values(result.routes.paidLinkLengths).flat();
    const apart = result.routes.independent.filter(x => !x.sharedStations.length).length;
    const fact = (term, value) => [h('dt', {text: term}), h('dd', {text: value})];
    surfaceBody.replaceChildren(
      h('p', {text: 'A payment of one lane lands in the other lane of the next home. Every home taken once per lane gives a ' +
        'closed surface.'}),
      h('dl', {},
        fact('Stations', fmt(s.vertices)), fact('Contacts', fmt(s.edges)),
        fact('Faces', `${fmt(s.faces)}: ${words(census)}`), fact('Euler characteristic', minus(s.euler)),
        fact('Handles', fmt(s.orientableGenus))),
      h('p', {text: `All ${fmt(s.contacts.directedDebits.working)} payments between working registers run along its contacts, ` +
        `and ${fmt(s.contacts.directedDebits.collecting)} more end at the collectors.`}),
      h('p', {class: 'lead', text: `The ${fmt(lengths.length)} routes of the first payments take ` +
        `${fmt(Math.min(...lengths))} to ${fmt(Math.max(...lengths))} paid hops. Routes of two pairs with no common station ` +
        `share no station: ${fmt(apart)} of ${fmt(result.routes.independent.length)} such pairs.`}),
      h('ul', {class: 'lv-dimension-grid'}, result.routes.independent.map(x => h('li', {class: x.pairs.includes(state.pair) ? 'on' : null},
        h('b', {text: `${pairName(x.pairs[0])} / ${pairName(x.pairs[1])}`}),
        h('small', {text: x.sharedStations.length ? plural(x.sharedStations.length, 'shared station') : 'no shared station'}),
        x.sharedHomes.length > 0 && h('small', {text: `${x.sharedHomes.length === 1 ? 'home' : 'homes'} ` +
          `${words(x.sharedHomes.map(fmt))}${x.sharedStations.length ? '' : ', opposite lanes'}`})))),
      h('p', {class: 'supplied', text: 'Uses the contacts and each book\u2019s payments. Supplied: the faces, each around one ' +
        'corner of the screen. The surface carries the routes without crossings and supplies no distance.'}));
  }

  open(state.domain);
  return {
    destroy() {
      alive = false;
      generation++;
      link.close();
      screen.destroy();
      flat.destroy();
      solid.destroy();
      view.remove();
    },
  };
}

