// The cell with twelve ports: a turning drawing, the installed response of a
// selected port, and the law's checks computed in the page. Every number shown
// is computed by ../kernel/level-indexed/ports.js or read from the stored
// records in ../kernel/level-indexed/ports-data.json.
import * as P from '../kernel/level-indexed/ports.js';

const SVG = 'http://www.w3.org/2000/svg';
const FIFTH = 2 * Math.PI / 5;
const RADIUS = 118, EYE = 4;
const COUNT = P.PORTS.length;

function h(tag, attrs, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null) node.append(kid);
  return node;
}
function g(tag, attrs) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, v);
  return node;
}
const list = xs => xs.join(', ');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const D = k => [document.createTextNode('D'), h('sub', {text: String(k)})];

// The bracket of two responses as a combination of responses, read from the kernel.
function bracketParts(i, j) {
  const b = P.bracket(i, j), terms = [];
  for (const k of P.PORTS) {
    const u = Number(b.u[k]), v = Number(b.v[k]);
    if (u) terms.push({sign: Math.sign(u), size: Math.abs(u), phi: false, k});
    if (v) terms.push({sign: Math.sign(v), size: Math.abs(v), phi: true, k});
  }
  terms.sort((a, b2) => b2.sign - a.sign);
  return {closes: b.closes, terms};
}

export function mount(root, options = {}) {
  if (!root) throw new Error('The view needs an element to mount in');
  const calm = options.reducedMotion ??
    (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const points = P.portPoints();
  const faces = P.FACES.map(face => face.map(v => P.LEAN.indexOf(v)));
  const edges = P.edges();
  const edgeFaces = edges.map(([i, j]) => faces.map((f, k) => (f.includes(i) && f.includes(j) ? k : -1)).filter(k => k >= 0));
  const turned = P.turns();
  const lawControl = P.control();
  const lawReplaced = lawControl.rival.findIndex((v, i) => v !== i), lawBy = lawControl.rival[lawReplaced];
  const identity = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  let alive = true, raf = 0, last = 0, stored = null, storedError = null;

  const state = {
    port: 0, partner: 1, replaced: lawReplaced, by: lawBy,
    view: identity, body: identity, acc: P.PORTS.slice(), moves: 0, mirrored: false,
    spinning: !calm, anim: null, drag: null,
  };
  // Start with the gateway face towards the reader.
  {
    const c = [0, 1, 2].map(a => P.GATEWAYS.reduce((s, i) => s + points[i][a], 0) / 3);
    const size = Math.hypot(...c), from = c.map(v => v / size);
    const goal = [0.28, 0.3, 0.91], gs = Math.hypot(...goal), to = goal.map(v => v / gs);
    const axis = [from[1] * to[2] - from[2] * to[1], from[2] * to[0] - from[0] * to[2], from[0] * to[1] - from[1] * to[0]];
    const sine = Math.hypot(...axis), cosine = from[0] * to[0] + from[1] * to[1] + from[2] * to[2];
    state.view = sine > 1e-9 ? P.rotation(axis.map(v => v / sine), Math.atan2(sine, cosine)) : identity;
  }

  const view = h('section', {class: 'lv-ports'});
  root.append(view);
  if (options.heading !== false) {
    view.append(h('header', {class: 'lv-ports-head'},
      h('div', {class: 'kicker', text: 'The repair law · the rule alone'}),
      h('h2', {text: 'The cell with twelve ports'}),
      h('p', {class: 'lede', text: 'Each home has three sides and one cell with twelve ports. A payment leaves through one of ' +
        'three ports, the gateways, and the payer\u2019s book names which. An instrument installed in the cell gives every port ' +
        'a response. This view computes, check by check, what that instrument does.'})));
  }

  // The drawing.
  const svg = g('svg', {class: 'lv-ports-solid', viewBox: '-160 -160 320 320', role: 'img', tabindex: '0',
    'aria-label': `The ${COUNT} ports of one cell as the corners of an icosahedron. Ports ${list(P.GATEWAYS)} are the gateways.`});
  const layers = ['backFaces', 'backEdges', 'frontFaces', 'frontEdges', 'marks', 'nodes'];
  const layer = Object.fromEntries(layers.map(name => [name, svg.appendChild(g('g', {class: `lv-ports-${name}`}))]));
  const gate = faces.findIndex(f => P.GATEWAYS.every(i => f.includes(i)));
  const polygons = faces.map((f, k) => layer.backFaces.appendChild(g('polygon', {class: k === gate ? 'gate' : ''})));
  const lines = edges.map(() => layer.backEdges.appendChild(g('line', {})));
  const ringSel = layer.marks.appendChild(g('circle', {class: 'sel', r: 17}));
  const ringOpp = layer.marks.appendChild(g('circle', {class: 'opp', r: 17}));
  const ringPartner = layer.marks.appendChild(g('circle', {class: 'partner', r: 14.5}));
  const nodes = P.PORTS.map(i => {
    const node = g('g', {class: 'node' + (P.GATEWAYS.includes(i) ? ' gate' : '')});
    node.append(g('circle', {r: 11}));
    const label = g('text', {'text-anchor': 'middle', dy: '0.34em'});
    label.textContent = String(i);
    node.append(label);
    return layer.nodes.appendChild(node);
  });
  let order = '', screen = points.map(() => [0, 0, 0]);
  const place = (node, parent) => { if (node.parentNode !== parent) parent.append(node); };

  function draw() {
    let m = P.compose(state.view, state.body);
    if (state.anim) m = P.compose(m, P.rotation(points[state.anim.port], state.anim.angle));
    const pos = points.map(p => P.apply(m, p));
    screen = pos.map(([x, y, z]) => { const f = RADIUS * EYE / (EYE - z); return [x * f, -y * f, z]; });
    const facing = faces.map((f, k) => {
      const c = [0, 1, 2].map(a => (pos[f[0]][a] + pos[f[1]][a] + pos[f[2]][a]) / 3);
      const front = c[2] * EYE > c[0] * c[0] + c[1] * c[1] + c[2] * c[2];
      polygons[k].setAttribute('points', f.map(i => `${screen[i][0].toFixed(1)},${screen[i][1].toFixed(1)}`).join(' '));
      place(polygons[k], front ? layer.frontFaces : layer.backFaces);
      return front;
    });
    const near = new Set(P.RINGS[state.port]);
    edges.forEach(([i, j], k) => {
      const line = lines[k];
      line.setAttribute('x1', screen[i][0].toFixed(1)); line.setAttribute('y1', screen[i][1].toFixed(1));
      line.setAttribute('x2', screen[j][0].toFixed(1)); line.setAttribute('y2', screen[j][1].toFixed(1));
      const spoke = i === state.port || j === state.port, ring = near.has(i) && near.has(j);
      line.setAttribute('class', spoke ? 'spoke' : ring ? 'ring' : '');
      place(line, edgeFaces[k].some(f => facing[f]) ? layer.frontEdges : layer.backEdges);
    });
    const sorted = P.PORTS.slice().sort((a, b) => screen[a][2] - screen[b][2]);
    if (sorted.join() !== order) { order = sorted.join(); for (const i of sorted) layer.nodes.append(nodes[i]); }
    P.PORTS.forEach(i => {
      const [x, y, z] = screen[i];
      nodes[i].setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(0.86 + 0.14 * z).toFixed(3)})`);
      nodes[i].setAttribute('class', 'node' + (P.GATEWAYS.includes(i) ? ' gate' : '') + (z < 0 ? ' back' : '') +
        (i === state.port ? ' sel' : ''));
    });
    for (const [mark, i] of [[ringSel, state.port], [ringOpp, P.OPPOSITE[state.port]], [ringPartner, state.partner]]) {
      mark.setAttribute('cx', screen[i][0].toFixed(1)); mark.setAttribute('cy', screen[i][1].toFixed(1));
      mark.setAttribute('opacity', screen[i][2] < 0 ? '0.45' : '1');
    }
    ringPartner.setAttribute('visibility', state.partner === state.port || state.partner === P.OPPOSITE[state.port] ? 'hidden' : 'visible');
  }

  const ease = t => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t));
  function tick(now) {
    raf = 0;
    if (!alive) return;
    const dt = last ? Math.min(64, now - last) : 16;
    last = now;
    let again = false;
    if (state.spinning && !state.drag && !state.anim) {
      state.view = P.compose(P.rotation([0, 1, 0], dt * 0.00032), state.view);
      again = true;
    }
    if (state.anim) {
      state.anim.t += dt / 900;
      if (state.anim.t >= 1) finishTurn(); else state.anim.angle = FIFTH * ease(state.anim.t);
      again = true;
    }
    draw();
    if (again) request(); else last = 0;
  }
  function request() { if (!raf && alive) raf = requestAnimationFrame(tick); }

  // Turns of the cell. The labels move with the corners; acc[j] names the
  // port whose place port j has taken.
  function finishTurn() {
    const port = state.anim.port, move = P.pulse(port);
    state.body = P.compose(state.body, P.rotation(points[port], FIFTH));
    state.acc = move.map(x => state.acc[x]);
    state.moves++;
    state.anim = null;
    showTurn();
  }
  function turn() {
    if (state.anim) return;
    state.anim = {port: state.port, t: 0, angle: 0};
    if (calm) { finishTurn(); draw(); } else request();
  }
  function flip() {
    if (state.anim) return;
    const move = P.mirror();
    state.body = P.compose(state.body, P.mirrorMatrix());
    state.acc = move.map(x => state.acc[x]);
    state.moves++;
    state.mirrored = !state.mirrored;
    showTurn();
    draw();
  }
  function undo() {
    state.anim = null;
    state.body = identity;
    state.acc = P.PORTS.slice();
    state.moves = 0;
    state.mirrored = false;
    showTurn();
    draw();
  }

  const turnButton = h('button', {type: 'button', class: 'primary'});
  const mirrorButton = h('button', {type: 'button', text: 'Mirror image (control)'});
  const undoButton = h('button', {type: 'button', text: 'Undo turns'});
  const spinButton = h('button', {type: 'button'});
  const portSelect = h('select', {'aria-label': 'Selected port'}, P.PORTS.map(i => {
    const side = P.GATEWAYS.indexOf(i);
    return h('option', {value: i, text: `Port ${i}` + (side >= 0 ? ` · gateway of side ${side}` : '')});
  }));
  const turnOut = h('div', {class: 'lv-ports-turn', 'aria-live': 'polite'});
  const figure = h('figure', {class: 'lv-ports-card lv-ports-figure'},
    svg,
    h('div', {class: 'lv-ports-legend'},
      h('span', {}, h('i', {class: 'gate'}), 'gateway: carries payments'),
      h('span', {}, h('i', {class: 'plain'}), 'port in no book'),
      h('span', {}, h('i', {class: 'sel'}), 'selected'),
      h('span', {}, h('i', {class: 'opp'}), 'its opposite')),
    h('div', {class: 'strip lv-ports-controls'},
      h('label', {}, 'Port', portSelect), turnButton, mirrorButton, undoButton, spinButton),
    turnOut,
    h('figcaption', {class: 'lv-ports-note', text:
      `The ${COUNT} ports of one cell, drawn as the corners of an icosahedron. Ports ${list(P.GATEWAYS)} are the gateways of ` +
      `sides ${list([0, 1, 2])} of a home. Ada\u2019s book names the gateway of each of her payments on her own side and ` +
      'stamps the entry with her own count of credits. Bea names the same contact by her own side, and the two gateway numbers ' +
      'need not agree. ' +
      'The other ports appear in no book. The positions are a drawing aid supplied by this page: the law uses only which ' +
      'ports are neighbours and which way round each face runs. Drag the drawing to turn it.'}));

  function showTurn() {
    undoButton.disabled = !state.moves;
    turnOut.replaceChildren();
    if (!state.moves) {
      turnOut.append(h('p', {text: 'No turn made. Each port lies at its own place.'}));
      return;
    }
    const kind = P.classify(state.acc, turned.turns);
    const table = h('table', {class: 'lv-ports-seats'},
      h('tbody', {},
        h('tr', {}, h('th', {scope: 'row', text: 'Port'}), P.PORTS.map(j => h('td', {text: String(j)}))),
        h('tr', {}, h('th', {scope: 'row', text: 'lies where this port lay'}),
          P.PORTS.map(j => h('td', {class: state.acc[j] === j ? '' : 'moved', text: String(state.acc[j])})))));
    turnOut.append(h('div', {class: 'scroll'}, table));
    const total = turned.turns.length;
    const text = kind.amongTurns && kind.carries
      ? `The cell lies on itself. This relabelling is one of the ${total} proper turns and it carries all ${COUNT} responses: ` +
        'relabel the rows and columns of the table of a port, and the result is the installed table of the port whose place it takes.'
      : `This relabelling ${kind.keepsNeighbours ? 'keeps every pair of neighbours and reverses every face' : 'breaks a pair of neighbours'}. ` +
        `It is ${kind.amongTurns ? 'one' : 'none'} of the ${total} proper turns, and it ${kind.carries ? 'carries' : 'does not carry'} the responses. ` +
        'The mirror image is a control added by this page.';
    turnOut.append(h('p', {class: kind.carries ? '' : 'warn', text}));
  }

  // The selected port and its installed response.
  const portHead = h('div', {class: 'eyebrow'});
  const portLine = h('p', {class: 'lv-ports-line'});
  const glyphBox = h('div', {class: 'lv-ports-glyphbox'});
  const partnerSelect = h('select', {'aria-label': 'Second port of the bracket'},
    P.PORTS.map(i => h('option', {value: i, text: `port ${i}`})));
  const bracketOut = h('p', {class: 'lv-ports-bracket', 'aria-live': 'polite'});
  const side = h('div', {class: 'lv-ports-card lv-ports-side'},
    portHead, portLine, glyphBox,
    h('div', {class: 'lv-ports-legend'},
      h('span', {}, h('i', {class: 'p1'}), '+1'), h('span', {}, h('i', {class: 'm1'}), '\u22121'),
      h('span', {}, h('i', {class: 'pf'}), '+\u03c6'), h('span', {}, h('i', {class: 'mf'}), '\u2212\u03c6')),
    h('p', {class: 'lv-ports-note', text:
      `The installed response of the selected port: a table with ${P.SIZE} rows and ${P.SIZE} columns. Rows and columns ` +
      `0 to ${COUNT - 1} stand for the ports, s for one extra slot. An entry is 0, \u00b11 or \u00b1\u03c6, with \u03c6 the golden ratio. ` +
      'Who reads: this page, from the installed instrument. No book of Ada or Bea holds this table.'}),
    h('div', {class: 'strip'}, h('label', {}, 'Bracket of the selected port with', partnerSelect)),
    bracketOut);

  function showPort() {
    const i = state.port, j = state.partner, gatewaySide = P.GATEWAYS.indexOf(i);
    portSelect.value = String(i);
    partnerSelect.value = String(j);
    turnButton.textContent = `Turn one fifth about port ${i}`;
    portHead.textContent = `Port ${i}` + (gatewaySide >= 0 ? ` · gateway of side ${gatewaySide}` : ' · no gateway');
    portLine.textContent = `Opposite port ${P.OPPOSITE[i]}. Neighbours in order ${list(P.RINGS[i])}. ` +
      (gatewaySide >= 0 ? `A payment across side ${gatewaySide} of a home carries this port in the payer\u2019s book.`
        : 'No payment uses this port.');
    let filled = 0;
    const cells = [h('span', {class: 'lv-ports-gh'})];
    const name = k => (k < COUNT ? String(k) : 's');
    for (let c = 0; c < P.SIZE; c++) cells.push(h('span', {class: 'lv-ports-gh' + (c === j ? ' on' : ''), text: name(c)}));
    for (let r = 0; r < P.SIZE; r++) {
      cells.push(h('span', {class: 'lv-ports-gh', text: name(r)}));
      for (let c = 0; c < P.SIZE; c++) {
        const a = Number(P.A[i][r * P.SIZE + c]), b = Number(P.B[i][r * P.SIZE + c]);
        const kind = a > 0 ? 'p1' : a < 0 ? 'm1' : b > 0 ? 'pf' : b < 0 ? 'mf' : '';
        if (kind) filled++;
        cells.push(h('i', {class: [kind, c === j && r < COUNT ? 'col' : ''].filter(Boolean).join(' ') || null}));
      }
    }
    glyphBox.replaceChildren(h('div', {class: 'lv-ports-glyph', role: 'img',
      'aria-label': `Installed response of port ${i}: ${filled} of ${P.SIZE * P.SIZE} entries are not zero.`}, cells));
    const {closes, terms} = bracketParts(i, j);
    const out = ['[', D(i), ', ', D(j), '] = '];
    if (!terms.length) out.push('0');
    terms.forEach((t, n) => {
      out.push(n ? (t.sign > 0 ? ' + ' : ' \u2212 ') : (t.sign > 0 ? '' : '\u2212'));
      if (t.size !== 1) out.push(String(t.size));
      if (t.phi) out.push('\u03c6\u00b7');
      out.push(D(t.k));
    });
    out.push('. ');
    out.push(!closes ? 'The bracket leaves the span.'
      : terms.length ? `Read from the table: the first ${COUNT} entries of column ${j} name the responses that the bracket combines.`
        : `The two responses commute: the first ${COUNT} entries of column ${j} are zero.`);
    bracketOut.replaceChildren(...out.flat());
    draw();
  }

  view.append(h('div', {class: 'lv-ports-bench'}, figure, side));

  // The checks.
  const controlSelects = [state.replaced, state.by].map((value, n) => {
    const select = h('select', {'aria-label': n ? 'Port whose response is copied' : 'Port whose response is replaced'},
      P.PORTS.map(i => h('option', {value: i, text: String(i)})));
    select.value = String(value);
    return select;
  });
  const checks = [
    {id: 'rank', name: 'Independent',
      what: 'Rank of the span of the installed responses. Full rank means that no response is a combination of the others.',
      compute: () => P.rankBound(P.A, P.B),
      result: r => [`rank ${r} of ${COUNT}`, r === COUNT],
      stored: d => `rank ${d.installed.value.rank}`,
      equal: (r, d) => r === d.installed.value.rank},
    {id: 'skew', name: 'Reversible',
      what: 'A response is skew when the table, flipped across its diagonal, is its own negative. Skew responses give pulses that can be undone.',
      compute: () => P.skew(),
      result: r => [`${r.responses} of ${COUNT} responses are skew`, r.responses === COUNT && r.skew === r.parts],
      stored: () => 'checked inside the law\u2019s run; the record holds no number'},
    {id: 'brackets', name: 'Closed',
      what: 'Brackets of two responses that are again a combination of the responses, over all ordered pairs of ports.',
      compute: () => P.brackets(),
      result: r => [`${r.closed} of ${r.pairs} brackets stay in the span`, r.closed === r.pairs],
      stored: d => `${d.installed.value.brackets} brackets`,
      equal: (r, d) => r.closed === d.installed.value.brackets},
    {id: 'turns', name: 'Carried by turns',
      what: 'Proper turns of the cell, each carrying every response onto the response of the port it moves to.',
      compute: () => ({t: P.turns(), mirror: P.classify(P.mirror())}),
      result: ({t}) => [`${t.conjugating} of ${t.turns.length} proper turns carry the responses`,
        t.conjugating === t.turns.length && t.preserving === t.turns.length && t.reached && t.identities === COUNT],
      extra: ({t, mirror}) => [
        `Built from the ${t.pulses.length} one-fifth turns in ${t.growth.length - 1} rounds: ${list(t.growth)}. ` +
        `For ${t.identities} of ${COUNT} ports the responses of the port and its opposite differ by the generator of the one-fifth turn about them.`,
        `Control added by this page: a mirror image keeps ${mirror.keepsNeighbours ? 'every' : 'not every'} pair of neighbours, is ` +
        `${mirror.amongTurns ? 'one' : 'none'} of the ${t.turns.length} and ${mirror.carries ? 'carries' : 'does not carry'} the responses.`],
      stored: d => `${d.installed.value.properTurns} proper turns`,
      equal: ({t}, d) => t.turns.length === d.installed.value.properTurns},
    {id: 'gateways', name: 'Gateways',
      what: 'The ports that label payments, one for each side of a home, and the rank of their responses.',
      compute: () => { const ports = [0, 1, 2].map(P.gateway); return {ports, rank: P.rankBound(ports.map(i => P.A[i]), ports.map(i => P.B[i]))}; },
      result: r => [`ports ${list(r.ports)} · rank ${r.rank}`, r.rank === r.ports.length],
      stored: d => `ports ${list(d.installed.value.gatewayPorts)} · rank ${d.installed.value.gatewayRank}`,
      equal: (r, d) => same(r.ports, d.installed.value.gatewayPorts) && r.rank === d.installed.value.gatewayRank},
    {id: 'control', name: 'Control',
      what: ['Replace the response of port ', controlSelects[0], ' by that of port ', controlSelects[1],
        '. One port loses its own response.'],
      compute: () => ({...P.control(state.replaced, state.by), replaced: state.replaced, by: state.by}),
      result: r => [r.replaced === r.by ? `rank ${r.rank}: nothing is replaced`
        : `rank ${r.rank} · ${r.gatewaysUnchanged ? 'all gateway responses unchanged' : 'a gateway response is replaced'}`, true],
      extra: r => (r.replaced === lawReplaced && r.by === lawBy ? []
        : [`The law\u2019s control replaces port ${lawReplaced} by port ${lawBy}. Other choices are an addition of this page.`]),
      stored: d => `rank ${d.installed.value.controlRank} for port ${lawReplaced} replaced by port ${lawBy}`,
      equal: (r, d) => (r.replaced === lawReplaced && r.by === lawBy ? r.rank === d.installed.value.controlRank : null)},
    {id: 'split', name: 'Parts',
      what: 'Parts of the command directions that every response keeps apart.',
      compute: () => ({record: P.sectors(), s: P.split()}),
      result: ({record}) => [[record.commandCentre, ...record.angularIdeals].join(' + '), true],
      extra: ({record, s}) => [
        `Brackets move ${s.angularRank} of the ${COUNT} directions. The uniform command, equal strength on every port, commutes ` +
        `with every response: the part of size ${record.commandCentre}. All ${s.commuting} tests of a part against a response commute.`],
      stored: d => [d.symmetry.decomposition.commandCentre, ...d.symmetry.decomposition.angularIdeals].join(' + '),
      equal: ({record}, d) => same(record, d.symmetry.decomposition)},
    {id: 'reach', name: 'Reach of the gateways',
      what: 'Directions reached from the gateway responses by repeated brackets. Two signed commands on ports that are not opposite ' +
        'generate the installed algebra this way. Ordinary service assigns gateways to payments and applies no command.',
      compute: () => P.bracketRanks(P.GATEWAYS),
      result: r => [r.join(', then '), r.at(-1) === COUNT],
      stored: d => list(d.symmetry.gatewayBracketRanks),
      equal: (r, d) => same(r, d.symmetry.gatewayBracketRanks)},
    {id: 'pairs', name: 'Pairs of ports',
      what: 'Pairs whose two responses reach every direction by repeated brackets. The other pairs are opposite ports.',
      compute: () => P.generation(),
      result: r => [`${r.fullPairs} of ${r.pairs.length} pairs reach all ${COUNT} · ${r.commutingOppositePairs} opposite pairs commute`,
        r.fullPairs + r.commutingOppositePairs === r.pairs.length],
      stored: d => `${d.symmetry.fullPairs} pairs · ${d.symmetry.commutingOppositePairs} opposite pairs`,
      equal: (r, d) => r.fullPairs === d.symmetry.fullPairs && r.commutingOppositePairs === d.symmetry.commutingOppositePairs},
    {id: 'pulse', name: 'One-fifth pulse',
      what: 'A numerical check added by this page, in floating point. Hold the command +1 on the opposite port and \u22121 on the port ' +
        `for the exposure (2\u03c0/5)/sin(2\u03c0/5) = ${P.EXPOSURE.toFixed(4)}. The pulse is the one-fifth turn about the port.`,
      compute: () => P.PORTS.map(P.pulseDeviation),
      result: r => {
        const worst = Math.max(...r.map(d => d.toShift)), hits = r.filter(d => d.toShift < 1e-12).length;
        return [`${hits} of ${COUNT} ports · largest difference ${worst.toExponential(1)}`, hits === COUNT];
      },
      stored: () => 'stated in the law\u2019s notes; the record holds no number'},
  ];

  const runOut = h('p', {class: 'lv-ports-run', 'aria-live': 'polite'});
  const allButton = h('button', {type: 'button', text: 'Recompute all'});
  const body = h('tbody');
  const rows = new Map();
  for (const check of checks) {
    const value = h('output', {class: 'value'}), extra = h('div', {class: 'extra'});
    const record = h('span', {class: 'record'}), tag = h('span', {class: 'tag'});
    const button = h('button', {type: 'button', text: 'Recompute', 'aria-label': `Recompute: ${check.name}`});
    const row = h('tr', {'data-check': check.id},
      h('th', {scope: 'row'}, h('b', {text: check.name}), h('span', {class: 'what'}, check.what)),
      h('td', {class: 'computed', 'data-label': 'Computed in the page'}, value, extra),
      h('td', {class: 'stored', 'data-label': 'Stored record'}, record, ' ', tag),
      h('td', {class: 'act'}, button));
    button.addEventListener('click', () => compute(check, true));
    rows.set(check.id, {row, value, extra, record, tag, result: undefined, failed: false});
    body.append(row);
  }
  const table = h('table', {class: 'lv-ports-checks'},
    h('thead', {}, h('tr', {}, h('th', {scope: 'col', text: 'Check'}), h('th', {scope: 'col', text: 'Computed in the page'}),
      h('th', {scope: 'col', text: 'Stored record of the law'}), h('th', {scope: 'col'}, h('span', {class: 'lv-ports-hide', text: 'Action'})))),
    body);
  const announce = h('p', {class: 'lv-ports-hide', 'aria-live': 'polite'});

  function showStored(check) {
    const slot = rows.get(check.id);
    slot.tag.className = 'tag';
    if (storedError) { slot.record.textContent = 'stored record not loaded'; slot.tag.textContent = ''; slot.tag.hidden = true; return; }
    if (!stored) { slot.record.textContent = 'loading the stored record'; slot.tag.hidden = true; return; }
    slot.record.textContent = check.stored(stored);
    const verdict = check.equal && !slot.failed && slot.result !== undefined ? check.equal(slot.result, stored) : null;
    slot.tag.hidden = verdict === null;
    if (verdict !== null) {
      slot.tag.textContent = verdict ? 'equal' : 'differs';
      slot.tag.classList.add(verdict ? 'ok' : 'warm');
    }
  }
  function compute(check, flash) {
    const slot = rows.get(check.id);
    try {
      slot.result = check.compute();
      slot.failed = false;
      const [text, pass] = check.result(slot.result);
      slot.value.textContent = text;
      slot.value.classList.toggle('fail', !pass);
      slot.extra.replaceChildren(...(check.extra ? check.extra(slot.result) : []).map(line => h('p', {text: line})));
      if (flash) announce.textContent = `Recomputed. ${check.name}: ${text}.`;
    } catch (error) {
      slot.failed = true;
      slot.value.textContent = `The check stops: ${error.message}`;
      slot.value.classList.add('fail');
      slot.extra.replaceChildren();
    }
    showStored(check);
    if (flash && !calm) {
      slot.row.classList.remove('flash');
      void slot.row.offsetWidth;
      slot.row.classList.add('flash');
    }
  }
  function runLaw() {
    try {
      const r = P.run();
      const text = `The law\u2019s own check, run in this page, passes every assertion: rank ${r.rank}, ${r.brackets} brackets, ` +
        `${r.properTurns} proper turns, gateways ${list(r.gatewayPorts)} with rank ${r.gatewayRank}, control rank ${r.controlRank}.`;
      const tag = h('span', {class: 'tag'});
      if (stored) {
        const equal = same(Object.entries(r).sort(), Object.entries(stored.installed.value).sort());
        tag.textContent = equal ? 'equal to the stored record' : 'differs from the stored record';
        tag.classList.add(equal ? 'ok' : 'warm');
      } else tag.hidden = true;
      runOut.replaceChildren(text, ' ', tag);
    } catch (error) {
      runOut.replaceChildren(h('span', {class: 'fail', text: `The law\u2019s check stops in this page: ${error.message}`}));
    }
  }
  function computeAll(flash) {
    for (const check of checks) compute(check, flash);
    runLaw();
    showStanding();
    if (flash) announce.textContent = 'Recomputed every check in the page.';
  }

  // The standing, written from the computed results.
  const standing = h('div', {class: 'lv-ports-standing'});
  function showStanding() {
    const value = id => rows.get(id).result;
    const parts = value('split')?.record, t = value('turns')?.t, law = P.control();
    const gateways = value('gateways');
    if (!parts || !t || !gateways) { standing.replaceChildren(h('p', {text: 'The standing needs every check to finish.'})); return; }
    const sizes = [parts.commandCentre, ...parts.angularIdeals];
    const item = (title, text) => h('div', {}, h('h4', {text: title}), h('p', {text}));
    const skew = value('skew'), closed = value('brackets');
    const met = value('rank') === COUNT && skew?.responses === COUNT && closed?.closed === closed?.pairs &&
      t.conjugating === t.turns.length && !['rank', 'skew', 'brackets', 'turns'].some(id => rows.get(id).failed);
    standing.replaceChildren(
      item('Supplied', `The response is an instrument installed in the cell: ${COUNT} tables, one for each port, supplied with the ` +
        'cell. The rule alone does not produce them.'),
      item('Shown on this instrument', met ? `The ${COUNT} responses are independent, reversible and closed under brackets, and the ` +
        `${t.turns.length} proper turns carry them into each other. These are the four conditions of the gauge theorem. For an ` +
        `instrument that meets them the theorem gives the algebra u(1) \u2295 su(2) \u2295 su(3), with ${sizes.join(' + ')} = ` +
        `${sizes.reduce((a, b) => a + b, 0)} directions. The checks cover one installed cell and its changes of chart.`
        : 'A check above fails in this page. The four conditions of the gauge theorem are not all met here, and the page draws ' +
        'no conclusion about the algebra.'),
      item('What a payment records', 'An ordinary payment of the rule alone records its gateway and applies no response. ' +
        `Ada\u2019s book names one of the ports ${list(gateways.ports)} for each of her payments. No record of the rule alone shows ` +
        'the response acting on a content that Ada and Bea follow.'),
      item('A control the books cannot resolve', `Replace the response of port ${lawReplaced} by that of port ${lawBy}. The rank ` +
        `falls to ${law.rank} and ${law.gatewaysUnchanged ? 'every gateway response stays the same' : 'a gateway response changes'}. ` +
        'From gateway labels alone Ada and Bea cannot infer the complete response or a matter current. A calibrated command that ' +
        `compares ports ${lawBy} and ${lawReplaced} can tell the two instruments apart.`),
      item('Open', 'Open on the rule alone: which contact operations carry the full response, a reversible probe, a matter current, ' +
        'agreement on all overlaps, independently settled refinements and the global group. The rank of the gateway responses ' +
        'alone gives no physical spatial channel.'));
  }

  const records = h('details', {class: 'lv-ports-records'}, h('summary', {text: 'Records behind this view'}), h('div', {}));
  function showRecords() {
    const box = records.lastChild;
    if (storedError) { box.replaceChildren(h('p', {text: `The stored records did not load: ${storedError}`})); return; }
    if (!stored) { box.replaceChildren(h('p', {text: 'Loading the stored records.'})); return; }
    const line = (label, value) => h('p', {}, h('span', {text: label}), h('span', {class: 'hash', text: value}));
    box.replaceChildren(
      line(`Stored record of the law\u2019s check: ${stored.installed.record}, entry ${stored.installed.key}. SHA-256 `, stored.installed.sha256),
      line('Stored receipt of the law\u2019s symmetry reader. SHA-256 ', stored.symmetry.sha256),
      ...Object.entries(stored.sources).map(([name, digest]) => line(`Source ${name}. SHA-256 `, digest)),
      h('p', {text: 'The page computes each check from the same construction as the source files. A test compares every table ' +
        'entry, bracket, turn and rank with the output of those files.'}));
  }

  view.append(
    h('section', {class: 'lv-ports-card'},
      h('div', {class: 'lv-ports-checkhead'},
        h('div', {}, h('div', {class: 'eyebrow', text: 'Checks computed in the page'}),
          h('p', {class: 'lv-ports-note', text: 'Who reads: this page, from the installed tables, in exact whole-number ' +
            'arithmetic. No observer\u2019s clock enters, and the tables are in no book of Ada or Bea. Each result stands beside ' +
            'the stored record of the law\u2019s own check.'})),
        allButton),
      runOut, h('div', {class: 'lv-ports-tablebox'}, table), announce),
    h('section', {class: 'lv-ports-card'}, h('div', {class: 'eyebrow', text: 'Standing'}), standing),
    records);

  // Events.
  const listen = (target, type, handler, opts) => { target.addEventListener(type, handler, opts); return () => target.removeEventListener(type, handler, opts); };
  const offs = [];
  const select = i => { state.port = i; if (state.partner === i) state.partner = P.RINGS[i][0]; showPort(); };
  offs.push(listen(portSelect, 'change', () => select(Number(portSelect.value))));
  offs.push(listen(partnerSelect, 'change', () => { state.partner = Number(partnerSelect.value); showPort(); }));
  offs.push(listen(turnButton, 'click', turn), listen(mirrorButton, 'click', flip), listen(undoButton, 'click', undo));
  const showSpin = () => {
    spinButton.textContent = state.spinning ? 'Pause the drawing' : 'Let the drawing turn';
    spinButton.setAttribute('aria-pressed', String(state.spinning));
  };
  offs.push(listen(spinButton, 'click', () => { state.spinning = !state.spinning; showSpin(); if (state.spinning) request(); }));
  controlSelects.forEach((element, n) => offs.push(listen(element, 'change', () => {
    state[n ? 'by' : 'replaced'] = Number(element.value);
    compute(checks.find(c => c.id === 'control'), true);
  })));
  offs.push(listen(allButton, 'click', () => computeAll(true)));
  offs.push(listen(svg, 'pointerdown', event => {
    state.drag = {x: event.clientX, y: event.clientY, travel: 0};
    try { svg.setPointerCapture(event.pointerId); } catch { /* a synthetic pointer has no capture */ }
  }));
  offs.push(listen(svg, 'pointermove', event => {
    if (!state.drag) return;
    const dx = event.clientX - state.drag.x, dy = event.clientY - state.drag.y;
    state.drag.x = event.clientX; state.drag.y = event.clientY; state.drag.travel += Math.abs(dx) + Math.abs(dy);
    const k = Math.PI / Math.max(120, svg.clientWidth);
    state.view = P.compose(P.rotation([0, 1, 0], dx * k), P.compose(P.rotation([1, 0, 0], dy * k), state.view));
    draw();
  }));
  const release = event => {
    const drag = state.drag;
    state.drag = null;
    if (!drag) return;
    if (event.type === 'pointerup' && drag.travel < 5) {
      const box = svg.getBoundingClientRect(), unit = 320 / box.width;
      const x = (event.clientX - box.left) * unit - 160, y = (event.clientY - box.top) * unit - 160;
      let best = -1, reach = 18;
      for (const i of P.PORTS) {
        const d = Math.hypot(screen[i][0] - x, screen[i][1] - y) + (screen[i][2] < 0 ? 6 : 0);
        if (d < reach) { reach = d; best = i; }
      }
      if (best >= 0) select(best);
    }
    if (state.spinning) request();
  };
  offs.push(listen(svg, 'pointerup', release), listen(svg, 'pointercancel', release));
  offs.push(listen(svg, 'keydown', event => {
    const step = {ArrowLeft: [[0, 1, 0], -0.17], ArrowRight: [[0, 1, 0], 0.17], ArrowUp: [[1, 0, 0], -0.17], ArrowDown: [[1, 0, 0], 0.17]}[event.key];
    if (!step) return;
    event.preventDefault();
    state.view = P.compose(P.rotation(...step), state.view);
    draw();
  }));

  showSpin();
  showTurn();
  showPort();
  computeAll(false);
  showRecords();
  if (state.spinning) request();

  fetch(new URL('../kernel/level-indexed/ports-data.json', import.meta.url))
    .then(reply => { if (!reply.ok) throw new Error(`status ${reply.status}`); return reply.json(); })
    .then(data => { stored = data; }, error => { storedError = error.message; })
    .then(() => {
      if (!alive) return;
      for (const check of checks) showStored(check);
      runLaw();
      showRecords();
      view.dataset.ready = storedError ? 'error' : 'true';
    });

  return {
    destroy() {
      alive = false;
      if (raf) cancelAnimationFrame(raf);
      for (const off of offs) off();
      view.remove();
    },
  };
}
