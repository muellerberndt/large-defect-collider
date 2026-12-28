// A Hilbert-space description from recorded counts. Ada's book of replies from
// Bea, the Gram matrix she builds from its counts, her description on her own
// hand, the forecasts she seals before later records arrive, rival descriptions
// and every home of a Level 3 screen. Every number shown is computed by
// ../kernel/level-indexed/hilbert.js from the records in
// ../kernel/level-indexed/hilbert-data.json.
import * as Q from '../kernel/level-indexed/hilbert.js';
import {autoPlayBox} from './view-kit.js';

const SVG = 'http://www.w3.org/2000/svg';
const DATA_URL = new URL('../kernel/level-indexed/hilbert-data.json', import.meta.url);
const LEVELS = ['4', '5', '6', '7', '8', '202'];
const LABEL = { H: 'H', V: 'V', M: 'M', Q: 'Q', Mperp: 'M\u22a5', P: 'M\u22a5' };
const PHASE = { zero: 'in phase', quarter: 'at the quarter turn', reserved: 'at the new reference' };
const MINUS = '\u2212';
const R = 112;
const STEPS = 72; // quarter ticks of Ada's hand on the slider: 0 to 18
const DAMAGE = [
  { label: 'Ada\u2019s book as recorded', edits: [] },
  { label: 'One bright exposure less: M with Q at the quarter turn', edits: [['M', 'Q', 'quarter', -1]] },
  { label: 'One bright exposure less: M with M in phase', edits: [['M', 'M', 'zero', -1]] },
  { label: 'One bright exposure more: H with V and V with H in phase', edits: [['H', 'V', 'zero', 1], ['V', 'H', 'zero', 1]] },
  { label: 'One bright exposure more: M with Q and Q with M in phase', edits: [['M', 'Q', 'zero', 1], ['Q', 'M', 'zero', 1]] },
];
const STAGES = {
  first: { label: 'First H/V click', clock: 'first', pair: ['H', 'V'] },
  repeat: { label: 'Immediate repeat', clock: 'repeat', pair: ['H', 'V'] },
  back: { label: 'Return: M or M\u22a5', clock: 'back', pair: ['M', 'P'] },
  copy: { label: 'Bea\u2019s copy of the first click', clock: 'copy', pair: ['H', 'V'] },
  reset: { label: 'Reset bench', clock: 'control', pair: ['H', 'V'] },
  bypass: { label: 'Bypass bench', clock: 'control', pair: ['M', 'P'] },
};
const SHOWN = [['M', 'Q', 'zero'], ['M', 'Q', 'quarter'], ['Q', 'M', 'quarter'], ['H', 'M', 'zero'], ['V', 'Q', 'quarter'], ['M', 'Q', 'reserved']];

function h(tag, attrs, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) node.append(kid);
  return node;
}
function g(tag, attrs) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, v);
  return node;
}
const fill = (node, ...kids) => { node.replaceChildren(...kids.flat().filter((k) => k != null && k !== false)); return node; };
const signed = (text) => String(text).replace('-', MINUS);
const fixed = (x, n = 4) => signed((Math.abs(x) < 0.5 * 10 ** -n ? 0 : x).toFixed(n));
const big = (n) => Number(n).toLocaleString('en-US');
const ticksText = (t) => String(Number(t));
function complexParts(z) {
  const im = z.im, size = im.cmp(0) < 0 ? im.neg() : im;
  const imText = im.isZero() ? '' : `${im.cmp(0) < 0 ? MINUS : '+'} ${size.eq(1) ? '' : `${size} `}i`;
  return [signed(z.re.toString()), imText];
}
function complexText(z) {
  const [re, im] = complexParts(z);
  if (!im) return re;
  if (z.re.isZero()) return im.startsWith('+') ? im.slice(2) : `${MINUS}${im.slice(2)}`;
  return `${re} ${im}`;
}
const coordinateText = (col) => `(${col.map(complexText).join(', ')})`;
function attempt(call) {
  try { return { ok: call() }; } catch (error) {
    if (error instanceof Q.ReadingError) return { error: error.message };
    throw error;
  }
}
const canon = (x) => JSON.stringify(x, (key, value) => (value && typeof value === 'object' && !Array.isArray(value)
  ? Object.fromEntries(Object.keys(value).sort().map((k) => [k, value[k]])) : value));
const describeRail = (r, masks = r.masks) => Q.describe(masks, r.reserved, { total: r.total, reservedTotal: r.reservedTotal });
function project([x, y, z], az, el) {
  const x1 = x * Math.cos(az) - y * Math.sin(az), y1 = x * Math.sin(az) + y * Math.cos(az);
  return [x1 * R, -(y1 * Math.sin(el) + z * Math.cos(el)) * R, -y1 * Math.cos(el) + z * Math.sin(el)];
}

export function mount(root, options = {}) {
  if (!root) throw new Error('The view needs an element to mount in');
  const calm = options.reducedMotion
    ?? (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const state = {
    level: LEVELS.includes(String(options.level)) ? String(options.level) : '4',
    arm: 'coherent', cell: ['M', 'Q'], damage: 0, step: 0, stage: 'first', azimuth: -0.62, elevation: 0.34,
  };
  let alive = true, timer = 0, records = null;

  const view = h('section', { class: 'lv-hilbert' });
  root.append(view);
  if (options.heading !== false) {
    view.append(h('header', { class: 'lv-hilbert-head' },
      h('div', { class: 'kicker', text: 'The repair law \u00b7 the sketch' }),
      h('h2', { text: 'A Hilbert-space description from recorded counts' }),
      h('p', { class: 'lede', text: 'Ada asks her neighbour Bea to compare four preparations, H, V, M and Q, in pairs. Each reply '
        + 'lists fresh exposures, each bright or dark. From the counts in her own book Ada builds a description with two complex '
        + 'coordinates and seals forecasts before later records arrive. In the sketch the response of Bea\u2019s comparator is '
        + 'supplied, so the recorded odds agree with the quantum rule by construction. The view shows how Ada builds the '
        + 'description from her records and what it predicts.' })));
  }
  const status = view.appendChild(h('p', { class: 'lv-hilbert-note', text: 'Reading the records of the sketch.' }));

  fetch(DATA_URL)
    .then((response) => { if (!response.ok) throw new Error(`status ${response.status}`); return response.json(); })
    .then((data) => {
      if (!alive) return;
      records = data;
      status.remove();
      build();
      view.dataset.ready = 'true';
    })
    .catch(() => {
      if (!alive) return;
      status.textContent = 'The records of this view could not be read.';
      view.dataset.ready = 'error';
    });

  function build() {
    const level = () => records.levels[state.level];
    const rail = () => level().rails[state.arm];
    const card = (cls, ...kids) => h('div', { class: `lv-hilbert-card ${cls}` }, ...kids);
    const note = (text) => h('p', { class: 'lv-hilbert-note', text });
    let book = null; // Ada's description from the selected book, or the refusal.

    // ---- Controls shared by the view.
    const levelSelect = h('select', { 'aria-label': 'Screen level' },
      LEVELS.map((l) => h('option', { value: l, text: `Level ${l}`, selected: l === state.level })));
    const armSelect = h('select', { 'aria-label': 'Comparator of Bea' },
      h('option', { value: 'coherent', text: 'Bea\u2019s comparator' }),
      h('option', { value: 'conjugate', text: 'Bea\u2019s conjugate comparator (control)' }));
    const sameReplies = LEVELS.every((l) => ['coherent', 'conjugate'].every((arm) =>
      JSON.stringify(records.levels[l].rails[arm].masks) === JSON.stringify(records.levels[LEVELS[0]].rails[arm].masks)
      && records.levels[l].rails[arm].reserved === records.levels[LEVELS[0]].rails[arm].reserved));
    const controlNote = note('');
    view.append(h('div', { class: 'lv-hilbert-controls' },
      h('label', {}, h('span', { text: 'Screen' }), levelSelect),
      h('label', {}, h('span', { text: 'Comparator' }), armSelect)), controlNote);

    // ---- 1. Ada's book.
    const countsTable = h('table', { class: 'lv-hilbert-counts' });
    const strips = h('div', { class: 'lv-hilbert-strips' });
    const bookKey = h('p', { class: 'lv-hilbert-key' });
    const bookCaption = note('');
    view.append(card('lv-hilbert-book',
      h('div', { class: 'eyebrow', text: 'Ada\u2019s book \u00b7 the replies from Bea' }),
      h('div', { class: 'lv-hilbert-bookgrid' },
        h('div', {}, countsTable,
          bookKey),
        strips),
      bookCaption));

    // ---- 2. From counts to a description.
    const gramTable = h('table', { class: 'lv-hilbert-gram' });
    const checksList = h('ul', { class: 'lv-hilbert-checks' });
    const coordLine = h('p', { class: 'lv-hilbert-line' });
    const verdict = h('p', { class: 'lv-hilbert-verdict' });
    const damageSelect = h('select', { 'aria-label': 'Change to Ada\u2019s book' },
      DAMAGE.map((d, k) => h('option', { value: String(k), text: d.label })));
    const recomputeBook = h('button', { type: 'button', text: 'Recompute' });
    view.append(card('lv-hilbert-desc',
      h('div', { class: 'eyebrow', text: 'From counts to a description' }),
      h('p', { class: 'lv-hilbert-line', text: 'Each pair of counts gives one complex overlap: twice the in-phase fraction minus '
        + 'one is its real part, twice the quarter-turn fraction minus one its imaginary part.' }),
      h('div', { class: 'lv-hilbert-descgrid' },
        h('div', {}, h('div', { class: 'lv-hilbert-sub', text: 'Gram matrix, rows and columns H, V, M, Q' }), gramTable),
        h('div', {}, h('div', { class: 'lv-hilbert-sub', text: 'Checks of the reader, computed in the page' }), checksList, coordLine)),
      h('div', { class: 'lv-hilbert-row' }, damageSelect, recomputeBook), verdict,
      note('Who reads: Ada, from the counts in her book alone. The two readings of the comparator, in phase and at the quarter '
        + 'turn, are calibrations supplied in the sketch. The reader checks the matrix and reads each preparation from its '
        + 'overlaps with H and V. When two complex coordinates carry every overlap, the description has two dimensions. A '
        + 'description with one coordinate cannot hold H and V: they overlap 0 and each compares with itself as 1. The rank by '
        + 'elimination and the changed books are checks this page adds.')));

    // ---- 3. The description on Ada's own clock.
    const svg = g('svg', { class: 'lv-hilbert-sphere', viewBox: '-150 -150 300 300', role: 'img', tabindex: '0',
      'aria-label': 'Ada\u2019s description drawn as points on a sphere. H at the top, V at the bottom.' });
    const layer = Object.fromEntries(['back', 'shell', 'front', 'points'].map((k) => [k, svg.appendChild(g('g', { class: `lv-hilbert-${k}` }))]));
    layer.shell.append(g('circle', { class: 'outline', r: R }));
    const equator = { back: layer.back.appendChild(g('path', { class: 'ring back' })), front: layer.front.appendChild(g('path', { class: 'ring' })) };
    const latitudes = [0, 1].map(() => ({ back: layer.back.appendChild(g('path', { class: 'lat back' })), front: layer.front.appendChild(g('path', { class: 'lat' })) }));
    const axis = layer.shell.appendChild(g('line', { class: 'axis' }));
    const names = ['H', 'V', 'M', 'Q', 'Mperp'];
    const marks = Object.fromEntries(names.map((n) => {
      const node = g('g', { class: `pt ${n === 'H' || n === 'V' ? 'fixed' : 'moving'}` });
      const spoke = g('line', { class: 'spoke' });
      const dot = g('circle', { r: 6 });
      const text = g('text', { dy: '0.35em' });
      text.textContent = LABEL[n];
      node.append(spoke, dot, text);
      layer.points.append(node);
      return [n, { node, spoke, dot, text }];
    }));
    const slider = h('input', { type: 'range', min: '0', max: String(STEPS), step: '1', value: '0', 'aria-label': 'Reading of Ada\u2019s hand in quarter ticks' });
    const handOut = h('output', { class: 'lv-hilbert-hand' });
    const play = h('button', { type: 'button', class: 'primary', text: 'Run the hand' });
    const auto = autoPlayBox((on) => (on ? timer || start() : stop()));
    const entryList = h('ol', { class: 'lv-hilbert-entries' });
    const turnedSummary = h('p', { class: 'lv-hilbert-run' });
    const turnedTable = h('table', { class: 'lv-hilbert-pred' });
    const allTable = h('table', { class: 'lv-hilbert-pred all' });
    const probeLine = h('p', { class: 'lv-hilbert-line' });
    const invariance = h('p', { class: 'lv-hilbert-line' });
    view.append(card('lv-hilbert-clock',
      h('div', { class: 'eyebrow', text: 'Ada\u2019s description on her own hand' }),
      h('div', { class: 'lv-hilbert-clockgrid' },
        h('figure', { class: 'lv-hilbert-figure' }, svg,
          h('figcaption', { class: 'lv-hilbert-key', text: 'Each point is one preparation, placed from its two coordinates by the '
            + 'sketch\u2019s own rule. The viewing angle is a choice of this page: drag the drawing or use the arrow keys.' })),
        h('div', {},
          h('div', { class: 'lv-hilbert-row' }, play, handOut, auto.label), slider, entryList, turnedSummary, turnedTable,
          h('details', { class: 'lv-hilbert-more' }, h('summary', { text: 'Every recorded setting at this reading' }), allTable),
          probeLine, invariance)),
      note('')));
    const clockCaption = view.lastChild.lastChild;

    // ---- 4. Forecasts sealed before the records.
    const forecastTable = h('table', { class: 'lv-hilbert-forecast' });
    const stageButtons = h('div', { class: 'lv-hilbert-stages', role: 'group', 'aria-label': 'Records of the 625 shots' });
    const grid = h('div', { class: 'lv-hilbert-shots', role: 'img' });
    const gridLegend = h('div', { class: 'lv-hilbert-legend' });
    const gridLine = h('p', { class: 'lv-hilbert-line' });
    const forecastCaption = note('');
    view.append(card('lv-hilbert-held',
      h('div', { class: 'eyebrow', text: 'Forecasts sealed before the records' }),
      forecastTable,
      h('div', { class: 'lv-hilbert-sub', text: 'Ada\u2019s 625 shots' }), stageButtons,
      h('div', { class: 'lv-hilbert-shotgrid' }, grid, h('div', {}, gridLegend, gridLine)),
      forecastCaption));
    const cells = Array.from({ length: Q.SHOTS }, (_, i) => grid.appendChild(h('i', {})));

    // ---- 5. Rival descriptions.
    const rivalConj = h('div', { class: 'lv-hilbert-rival' });
    const rivalMix = h('div', { class: 'lv-hilbert-rival' });
    view.append(card('lv-hilbert-rivals',
      h('div', { class: 'eyebrow', text: 'Rival descriptions' }),
      h('div', { class: 'lv-hilbert-rivalgrid' }, rivalConj, rivalMix)));

    // ---- 6. Every home of a Level 3 screen.
    const labLine = h('p', { class: 'lv-hilbert-line' });
    const labButton = h('button', { type: 'button', text: 'Recompute every home' });
    view.append(card('lv-hilbert-lab',
      h('div', { class: 'eyebrow', text: 'Every home of a Level 3 screen' }), labLine,
      h('div', { class: 'lv-hilbert-row' }, labButton),
      note('Who reads: each home, from its own book on the Level 3 screen of the sketch. Each home and its neighbour use the '
        + 'same supplied comparator. The comparison of the descriptions across homes is made by this page.')));

    // ---- 7. Standing and records.
    const standing = h('div', { class: 'lv-hilbert-standing' });
    view.append(card('lv-hilbert-stand', h('div', { class: 'eyebrow', text: 'Standing' }), standing));
    const recordsBox = h('details', { class: 'lv-hilbert-records' }, h('summary', { text: 'Records behind this view' }));
    view.append(recordsBox);

    // ---- Computations and drawing.
    // Redraw a group of buttons and give focus back to the chosen one.
    function keepFocus(group, redraw) {
      const had = group.contains(document.activeElement);
      redraw();
      if (had) group.querySelector('button.on')?.focus();
    }

    function readBook() {
      const masks = Q.damage(rail().masks, DAMAGE[state.damage].edits);
      const replies = Q.repliesOf(masks);
      const probs = Q.STATES.map((a) => Q.STATES.map((b) => Q.TRAINING_PHASES.map((p) => Q.frequency(replies[Q.settingIndex(a, b, p)]))));
      const counted = Q.checks(probs);
      const result = attempt(() => describeRail(rail(), masks));
      book = { masks, replies, probs, counted, result, description: result.ok ?? null };
    }

    function drawBook() {
      const r = rail();
      const head = h('tr', {}, h('th', { scope: 'col', text: 'first \\ second' }), Q.STATES.map((s) => h('th', { scope: 'col', text: s })));
      const body = Q.STATES.map((a) => h('tr', {}, h('th', { scope: 'row', text: a }), Q.STATES.map((b) => {
        const [zero, quarter] = Q.TRAINING_PHASES.map((p) => Q.popcount(Q.maskOf(r.masks[Q.settingIndex(a, b, p)])));
        const on = state.cell[0] === a && state.cell[1] === b;
        const button = h('button', { type: 'button', class: on ? 'on' : '', 'aria-pressed': on ? 'true' : 'false',
          'aria-label': `${a} with ${b}: ${zero} bright of ${r.total} in phase, ${quarter} bright of ${r.total} at the quarter turn`,
        }, h('span', { text: String(zero) }), h('span', { class: 'sep', text: ' \u00b7 ' }), h('span', { text: String(quarter) }));
        button.addEventListener('click', () => { state.cell = [a, b]; keepFocus(countsTable, drawBook); });
        return h('td', {}, button);
      })));
      fill(countsTable, h('thead', {}, head), h('tbody', {}, body));
      fill(bookKey, `Rows give the first preparation of a pair, columns the second. Each cell: bright exposures of ${r.total} `
        + 'in phase \u00b7 at the quarter turn. Choose a cell to see its replies.');
      const [a, b] = state.cell;
      const rows = Q.TRAINING_PHASES.map((p) => {
        const mask = r.masks[Q.settingIndex(a, b, p)];
        const lit = Q.bits(mask, r.total);
        return h('div', { class: 'lv-hilbert-strip' },
          h('div', { class: 'lv-hilbert-sub', text: `${a} with ${b} ${PHASE[p]}: ${lit.filter(Boolean).length} bright of ${r.total}` }),
          h('div', { class: 'cells' }, lit.map((on, k) => h('i', { class: on ? 'on' : '', title: `Exposure ${k + 1}: ${on ? 'bright' : 'dark'}` }))));
      });
      const reservedLit = Q.bits(r.reserved, r.reservedTotal);
      fill(strips, rows,
        h('div', { class: 'lv-hilbert-strip' },
          h('div', { class: 'lv-hilbert-sub', text: `Held out, M with Q ${PHASE.reserved}: ${reservedLit.filter(Boolean).length} bright of ${r.reservedTotal}` }),
          h('div', { class: 'cells wide' }, reservedLit.map((on, k) => h('i', { class: on ? 'on' : '', title: `Exposure ${k + 1}: ${on ? 'bright' : 'dark'}` })))),
        h('div', { class: 'lv-hilbert-legend' }, h('span', {}, h('i', { class: 'on' }), 'bright exposure'), h('span', {}, h('i', {}), 'dark exposure')));
      const e = r.editions, c = r.clocks;
      fill(bookCaption, `Who reads: Ada, at home ${level().reader}, from her own book. She sends the ${r.masks.length} settings on her `
        + `edition ${e.settings[0]}, at ${ticksText(c.settings.ticks)} ticks of her hand. Bea writes the replies on her edition `
        + `${e.replies[0]}, at ${ticksText(c.replies.ticks)} ticks of her own hand, and Ada first holds them on her edition `
        + `${e.replies[1]}. The held-out reply reaches her on edition ${e.reserved[1]}. An edition counts the pages of a home\u2019s `
        + `own book. The odds of a bright exposure for each pair of settings, the response of Bea\u2019s comparator, are supplied `
        + 'in the sketch.');
    }

    function gramCell(z) {
      const [re, im] = complexParts(z);
      return h('td', {}, h('span', { class: 're', text: re }), h('span', { class: 'im', text: im || '\u00a0' }));
    }

    function drawDescription() {
      const { counted, result } = book;
      fill(gramTable, h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: '' }), Q.STATES.map((st) => h('th', { scope: 'col', text: st })))),
        h('tbody', {}, counted.gram.map((row, i) => h('tr', {}, h('th', { scope: 'row', text: Q.STATES[i] }), row.map(gramCell)))));
      const rankValue = Q.rank(counted.gram);
      const item = (ok, text) => h('li', { class: ok ? 'ok' : 'fail' }, h('b', { text: ok ? 'holds' : 'fails' }), ` ${text}`);
      fill(checksList,
        item(counted.hermitian === 16, `Hermitian: ${counted.hermitian} of 16 entries equal the conjugate of their mirror entry`),
        item(counted.unit === 4, `Unit diagonal: ${counted.unit} of 4 preparations compare with themselves as 1`),
        item(counted.orthogonal, `H and V: overlap ${complexText(counted.basisOverlap)}`),
        item(counted.carried === 16, `Two coordinates carry ${counted.carried} of 16 overlaps`),
        item(rankValue === 2, `Rank ${rankValue} by elimination`));
      if (result.ok) {
        const cols = result.ok.columns;
        fill(coordLine, 'Coordinates read from the rows H and V: ', Q.STATES.map((s, k) => h('span', { class: 'mono', text: `${s} = ${coordinateText(cols[k])}` })));
        fill(verdict, h('span', { class: 'tag ok', text: 'accepted' }), ` The reader of the sketch accepts the book. The description has `
          + `rank ${rankValue}, and from it Ada seals the forecast ${result.ok.forecast} for M with Q ${PHASE.reserved}.`);
      } else {
        fill(coordLine, 'No coordinates: the reader refuses the book.');
        fill(verdict, h('span', { class: 'tag warm', text: 'refused' }), ` The reader of the sketch refuses the changed book: \u201c${result.error}.\u201d`);
      }
      verdict.className = `lv-hilbert-verdict ${result.ok ? '' : 'fail'}`;
    }

    // The description Ada has from the recorded book of the selected comparator.
    const recorded = () => describeRail(rail());

    function entries() {
      const r = level().rails[state.arm], s = level().sharp;
      const entry = (clock, edition, text) => ({ at: clock.ticks, home: clock.home, edition, text });
      return [
        entry(r.clocks.settings, r.editions.settings[0], `the ${r.masks.length} settings sent to Bea`),
        entry(r.clocks.forecast, r.editions.forecast[0], 'forecasts sealed'),
        entry(s.clocks.prepared, s.editions.prepared[0], `${big(s.total)} preparations of M`),
        entry(s.clocks.first, s.editions.first[0], 'first H/V clicks'),
        entry(s.clocks.repeat, s.editions.repeat[0], 'repeats'),
        entry(s.clocks.control, s.editions.control[0], 'reset and bypass benches'),
        entry(s.clocks.back, s.editions.back[0], 'returns to M or M\u22a5'),
      ].filter((e) => e.home === level().reader);
    }

    function drawClock() {
      const ticks = state.step / 4;
      slider.value = String(state.step);
      const stamp = Q.capture(ticks);
      fill(handOut, h('b', { text: ticksText(ticks) }), ' ticks of Ada\u2019s hand');
      const d = recorded();
      const rays = [...d.columns, Q.oppositeOfM(d.columns)];
      const pts = Object.fromEntries(names.map((n, k) => [n, project(Q.turnedBloch(Q.coordinates(rays[k]).bloch, ticks), state.azimuth, state.elevation)]));
      // Rings and axis.
      const ring = (z) => {
        const front = [], back = [];
        const rad = Math.sqrt(1 - z * z);
        for (let k = 0; k <= 96; k += 1) {
          const a = (k / 96) * 2 * Math.PI;
          const [x, y, depth] = project([rad * Math.cos(a), rad * Math.sin(a), z], state.azimuth, state.elevation);
          (depth >= 0 ? front : back).push([x, y, k]);
        }
        const path = (list) => {
          let out = '', prev = -2;
          for (const [x, y, k] of list) { out += `${k === prev + 1 ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`; prev = k; }
          return out;
        };
        return [path(front), path(back)];
      };
      const [ef, eb] = ring(0);
      equator.front.setAttribute('d', ef); equator.back.setAttribute('d', eb);
      [2, 4].forEach((ray, k) => {
        const [lf, lb] = ring(Q.coordinates(rays[ray]).bloch[2]);
        latitudes[k].front.setAttribute('d', lf); latitudes[k].back.setAttribute('d', lb);
      });
      axis.setAttribute('x1', pts.H[0].toFixed(1)); axis.setAttribute('y1', pts.H[1].toFixed(1));
      axis.setAttribute('x2', pts.V[0].toFixed(1)); axis.setAttribute('y2', pts.V[1].toFixed(1));
      for (const n of names) {
        const [x, y, depth] = pts[n], m = marks[n];
        m.spoke.setAttribute('x2', x.toFixed(1)); m.spoke.setAttribute('y2', y.toFixed(1));
        m.spoke.setAttribute('x1', '0'); m.spoke.setAttribute('y1', '0');
        m.dot.setAttribute('cx', x.toFixed(1)); m.dot.setAttribute('cy', y.toFixed(1));
        const right = x >= -4;
        m.text.setAttribute('x', (x + (right ? 11 : -11)).toFixed(1)); m.text.setAttribute('y', y.toFixed(1));
        m.text.setAttribute('text-anchor', right ? 'start' : 'end');
        m.node.classList.toggle('behind', depth < -0.02);
      }
      // Entries of Ada's hand.
      fill(entryList, entries().map((e) => {
        const reached = Number(e.at) <= ticks;
        const button = h('button', { type: 'button', class: reached ? 'on' : '', text: `${ticksText(e.at)}` });
        button.addEventListener('click', () => {
          stop();
          state.step = Math.round(Number(e.at) * 4);
          const k = [...entryList.children].indexOf(button.parentNode);
          drawClock();
          entryList.children[k]?.querySelector('button')?.focus();
        });
        return h('li', { class: reached ? 'on' : '' }, button, h('span', { text: ` edition ${e.edition} \u00b7 ${e.text}` }));
      }));
      // Predictions of the turned description against the recorded fractions.
      const turned = Q.turnedPredictions(d.columns, ticks);
      const value = (a, b, p) => turned.rows.find((r) => r.left === a && r.right === b && r.phase === p).value;
      const recordedFraction = (a, b, p) => (p === 'reserved'
        ? { bright: d.held.bright, total: d.held.total }
        : { bright: d.counts[Q.STATES.indexOf(a)][Q.STATES.indexOf(b)][p].bright, total: d.counts[Q.STATES.indexOf(a)][Q.STATES.indexOf(b)][p].total });
      const settings = [...Q.STATES.flatMap((a) => Q.STATES.flatMap((b) => Q.TRAINING_PHASES.map((p) => [a, b, p]))), ['M', 'Q', 'reserved']];
      let agree = 0, worst = 0;
      for (const [a, b, p] of settings) {
        const rec = recordedFraction(a, b, p), diff = Math.abs(value(a, b, p) - rec.bright / rec.total);
        worst = Math.max(worst, diff);
        if (diff < 1e-9) agree += 1;
      }
      fill(turnedSummary, `At ${ticksText(ticks)} ticks the turned description predicts ${agree} of ${settings.length} recorded fractions, `
        + `the ${settings.length - 1} replies and the held-out reply, within ${worst === 0 ? '0' : worst.toExponential(1)}.`);
      const row = ([a, b, p]) => {
        const rec = recordedFraction(a, b, p), v = value(a, b, p), ok = Math.abs(v - rec.bright / rec.total) < 1e-9;
        return h('tr', {}, h('th', { scope: 'row', text: `${a} with ${b} ${PHASE[p]}` }),
          h('td', { class: 'num', text: fixed(v) }),
          h('td', { class: 'num', text: `${rec.bright} of ${rec.total}` }),
          h('td', {}, h('span', { class: ok ? 'tag ok' : 'tag warm', text: ok ? 'equal' : 'differs' })));
      };
      const head = h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: 'Setting' }), h('th', { scope: 'col', class: 'num', text: 'Predicted' }),
        h('th', { scope: 'col', class: 'num', text: 'Recorded' }), h('th', { scope: 'col', text: '' })));
      fill(turnedTable, head, h('tbody', {}, SHOWN.map(row)));
      fill(allTable, head.cloneNode(true), h('tbody', {}, settings.map(row)));
      const probe = Q.probeAt(ticks), back = Q.ticksRead(stamp, true);
      fill(probeLine, `The two transverse probes of Ada\u2019s hand do not turn along. At ${ticksText(ticks)} ticks they answer yes `
        + `with chances ${fixed(probe.xPlus)} and ${fixed(probe.yPlus)}. The hand stamps winding ${stamp.windings}, sector `
        + `${stamp.sector} and the codes ${stamp.xPlusCode} and ${stamp.yPlusCode}, and Ada decodes ${ticksText(back)} ticks from that stamp.`);
      const inv = Q.turnInvariance(d.gram, d.columns);
      fill(invariance, `Exact check for every reading at once: ${inv.invariant} of ${inv.pairs} overlaps among the turned `
        + `preparations keep their value, so ${inv.forecasts} of ${inv.forecastsOf} predictions stay. ${inv.keptMoving} overlaps `
        + 'of a turned preparation with one that does not turn change with the hand.');
    }

    function drawClockCaption() {
      const degrees = Math.round((Q.TURN * 180) / Math.PI);
      fill(clockCaption, `Who reads: Ada, on her own hand. The hand and the readings at which she makes her entries are supplied `
        + `in the sketch. One tick turns the hand by one ${Q.SECTORS === 12 ? 'twelfth' : `part in ${Q.SECTORS}`} of a turn, `
        + `${degrees} degrees, the step of the modular flow the sketch sets. Turning every preparation of Ada\u2019s description `
        + 'with the hand is a choice this page adds. It keeps every comparison among her preparations, so her counts cannot tell '
        + 'the turned description from the unturned one. A probe that does not turn along reads a change: the probe of her '
        + 'hand, whose readings the hand writes as its stamp.');
    }

    function drawForecasts() {
      const L = level(), s = L.sharp, coherent = describeRail(L.rails.coherent);
      const sealed = Q.forecastSharp(coherent.gram);
      const sealedMatches = canon(sealed) === canon(s.sealedProbabilities)
        && coherent.forecast.toString() === L.rails.coherent.sealedForecast;
      const counted = Q.countSequence(s);
      const paths = Q.pathForecast(sealed).filter((p) => !p.chance.isZero());
      const total = s.total;
      const back = Q.Frac.of(sealed.initial.H).mul(Q.Frac.of(sealed.back.H.M)).add(Q.Frac.of(sealed.initial.V).mul(Q.Frac.of(sealed.back.V.M)));
      const ce = L.rails.coherent.editions;
      const rows = [
        ['M with Q at the new reference', `edition ${ce.forecast[0]}`, `${coherent.forecast} \u2192 ${coherent.forecast.mul(coherent.held.total)} of ${coherent.held.total}`,
          `${coherent.held.bright} of ${coherent.held.total}`, `edition ${ce.reserved[1]}`, coherent.heldMatches],
        ['First click H', `edition ${s.editions.sealed[0]}`, `${sealed.initial.H} \u2192 ${Q.Frac.of(sealed.initial.H).mul(total)}`, `${counted.firstCounts.H} of ${big(total)}`,
          `edition ${s.editions.first[1]}`, Q.Frac.of(sealed.initial.H).mul(total).eq(counted.firstCounts.H)],
        ['First click V', `edition ${s.editions.sealed[0]}`, `${sealed.initial.V} \u2192 ${Q.Frac.of(sealed.initial.V).mul(total)}`, `${counted.firstCounts.V} of ${big(total)}`,
          `edition ${s.editions.first[1]}`, Q.Frac.of(sealed.initial.V).mul(total).eq(counted.firstCounts.V)],
        ['Repeat agrees with the first click', `edition ${s.editions.sealed[0]}`, `${sealed.repeat.H.H} \u2192 ${big(total)}`, `${counted.matchedRepeats} of ${big(total)}`,
          `edition ${s.editions.repeat[1]}`, counted.matchedRepeats === total && sealed.repeat.H.H === '1' && sealed.repeat.V.V === '1'],
        ['Return to M', `edition ${s.editions.sealed[0]}`, `${back} \u2192 ${back.mul(total)}`, `${counted.returnM} of ${big(total)}`,
          `edition ${s.editions.back[1]}`, back.mul(total).eq(counted.returnM)],
        ...paths.map((p) => [`Path ${p.first}, ${p.repeat}, ${LABEL[p.last]}`, `edition ${s.editions.sealed[0]}`, `${p.chance} \u2192 ${p.count}`,
          `${counted.paths[p.key] ?? 0} of ${big(total)}`, `edition ${s.editions.back[1]}`, p.count.eq(counted.paths[p.key] ?? 0)]),
      ];
      fill(forecastTable,
        h('thead', {}, h('tr', {}, ['Forecast', 'Sealed', 'Predicted', 'Recorded', 'Held', ''].map((t) => h('th', { scope: 'col', text: t })))),
        h('tbody', {}, rows.map(([what, when, predicted, rec, held, ok]) => h('tr', {},
          h('th', { scope: 'row', text: what }), h('td', { 'data-label': 'Sealed', text: when }),
          h('td', { 'data-label': 'Predicted', class: 'mono', text: predicted }), h('td', { 'data-label': 'Recorded', class: 'mono', text: rec }),
          h('td', { 'data-label': 'Held', text: held }), h('td', {}, h('span', { class: ok ? 'tag ok' : 'tag warm', text: ok ? 'equal' : 'differs' }))))));
      const c = L.rails.coherent.clocks;
      fill(forecastCaption, `Who reads: Ada. She seals each forecast in her book before the records it concerns: on her edition `
        + `${ce.forecast[0]}, at ${ticksText(c.forecast.ticks)} ticks of her hand. ${sealedMatches ? 'The page recomputes every '
        + 'sealed chance from her counts and finds the values she sealed.' : 'The page finds other chances than the ones she sealed.'} `
        + `The new reference, the H/V instrument with exits that prepare H or V, the M analyser and the bank of tickets are supplied `
        + `in the sketch. The ${big(total)} shots enumerate the bank in full. Bea\u2019s copies match Ada\u2019s first clicks on `
        + `${counted.copies} of ${big(total)} shots.`);
      drawShots();
    }

    function drawShots() {
      const s = level().sharp, stage = STAGES[state.stage], line = s[state.stage];
      fill(stageButtons, Object.entries(STAGES).map(([key, st]) => {
        const button = h('button', { type: 'button', class: key === state.stage ? 'on' : '', 'aria-pressed': key === state.stage ? 'true' : 'false', text: st.label });
        button.addEventListener('click', () => { state.stage = key; keepFocus(stageButtons, drawShots); });
        return button;
      }));
      const [a, b] = stage.pair;
      let na = 0, nb = 0;
      for (let i = 0; i < Q.SHOTS; i += 1) {
        const letter = line[i], first = letter === a;
        if (first) na += 1; else nb += 1;
        cells[i].className = first ? 'a' : 'b';
        cells[i].title = `Shot ${i + 1}: ${LABEL[letter]}`;
      }
      grid.setAttribute('aria-label', `${stage.label}: ${LABEL[a]} on ${na} shots, ${LABEL[b]} on ${nb} shots of ${Q.SHOTS}`);
      fill(gridLegend, h('span', {}, h('i', { class: 'a' }), `${LABEL[a]}: ${na}`), h('span', {}, h('i', { class: 'b' }), `${LABEL[b]}: ${nb}`));
      const clock = s.clocks[stage.clock], editions = s.editions[stage.clock];
      const who = clock.home === level().reader ? 'Ada' : 'Bea';
      const own = who === 'Ada' ? editions[1] : editions[2];
      const extra = {
        first: 'A first click leaves the system in the state of its exit.',
        repeat: 'The same question asked again on the same shot.',
        back: 'After the repeat, the original question: M against M\u22a5.',
        copy: 'Bea copies each first click from Ada\u2019s book and acknowledges it. The copies add no new measurement.',
        reset: 'A control: M is prepared again before the second H/V test.',
        bypass: 'A control: fresh M is tested directly, with no H/V test between.',
      }[state.stage];
      fill(gridLine, `${extra} Written by ${who} on her edition ${own}, at ${ticksText(clock.ticks)} ticks of her own hand. `
        + 'Each square is one shot; its row and column are the two ticket draws of the shot.');
    }

    function drawRivals() {
      const L = level();
      const one = describeRail(L.rails.coherent);
      const two = describeRail(L.rails.conjugate);
      let sameZero = 0;
      Q.STATES.forEach((a, i) => Q.STATES.forEach((b, j) => { if (one.counts[i][j].zero.bright === two.counts[i][j].zero.bright) sameZero += 1; }));
      const missOne = Math.abs(Number(one.forecast.mul(two.held.total).n) - two.held.bright);
      fill(rivalConj, h('h4', { text: 'Bea\u2019s two comparators' }),
        h('p', { text: `Both comparators give the same ${sameZero} of 16 in-phase counts. At the quarter turn, M with Q reads `
          + `${one.counts[2][3].quarter.bright} of ${one.counts[2][3].quarter.total} on one and ${two.counts[2][3].quarter.bright} of `
          + `${two.counts[2][3].quarter.total} on the other. From each book Ada seals a forecast for the new reference: `
          + `${one.forecast} and ${two.forecast}. The held-out replies record ${one.held.bright} and ${two.held.bright} bright of `
          + `${one.held.total}. The description from the first book misses the held-out reply of the second by ${missOne} exposures. `
          + 'With in-phase replies alone Ada cannot tell the two comparators apart.' }),
        bars([['Forecast from the first book', Number(one.forecast.mul(two.held.total).n), two.held.total],
          ['Forecast from the second book', Number(two.forecast.mul(two.held.total).n), two.held.total],
          ['Recorded on the second comparator', two.held.bright, two.held.total]]));
      const mix = Q.mixture(one.gram), s = L.sharp, counted = Q.countSequence(s), total = s.total;
      const mixFirst = mix.weights.map((w) => w.mul(total).toString());
      fill(rivalMix, h('h4', { text: 'A mixture of H and V' }),
        h('p', { text: `A mixture of H and V with weights ${mix.weights[0]} and ${mix.weights[1]} predicts the same first clicks, `
          + `${mixFirst[0]} H and ${mixFirst[1]} V of ${big(total)}. For a direct M test on fresh M it predicts ${mix.returnM.mul(total)} `
          + `accepted of ${big(total)}, and Ada\u2019s description predicts ${mix.description.mul(total)}. The bypass bench records `
          + `${counted.bypassM} of ${big(total)}. The reset bench prepares M again before the repeat and records ${counted.mismatches} `
          + 'repeats that differ from their first click.' }),
        bars([['Ada\u2019s description', Number(mix.description.mul(total).n), total],
          ['Mixture of H and V', Number(mix.returnM.mul(total).n), total],
          ['Recorded on the bypass bench', counted.bypassM, total]]));
    }

    function bars(rows) {
      return h('table', { class: 'lv-hilbert-bars' }, h('tbody', {}, rows.map(([label, value, total], k) => h('tr', {},
        h('th', { scope: 'row', text: label }),
        h('td', { class: 'bar' }, h('span', { class: k === rows.length - 1 ? 'rec' : 'pred', style: `width:${((100 * value) / total).toFixed(2)}%` })),
        h('td', { class: 'num', text: `${value} of ${total}` })))));
    }

    function drawLab() {
      const lab = Q.readScreen(records.level3);
      fill(labLine, `On the Level 3 screen of the sketch each of the ${big(lab.homes)} homes asks one neighbour for replies to the `
        + `same 33 settings, ${big(lab.exposuresPerHome)} exposures in all. The exposures differ from home to home: `
        + `${big(lab.books)} different books. ${big(lab.agreeing)} of ${big(lab.homes)} homes find the same Gram matrix and the same `
        + `forecast, ${lab.forecast}, and ${big(lab.heldMatching)} of ${big(lab.homes)} held-out replies record it. Every home finds rank ${lab.rank}.`);
    }

    function drawStanding() {
      const L = level(), d = describeRail(L.rails.coherent), counted = Q.countSequence(L.sharp);
      const block = (title, text) => h('div', {}, h('h4', { text: title }), h('p', { text }));
      fill(standing,
        block('Supplied', 'The four preparations, Bea\u2019s comparator with its two phase readings and the new reference, the sharp '
          + 'H/V instrument with its exits, the M analyser, the bank of tickets, the hands of Ada and Bea and the readings at '
          + 'which entries are made.'),
        block('By construction', 'The response of the comparator is supplied, so the recorded odds agree with the quantum rule by '
          + 'construction. A forecast that a later record meets tests the description Ada builds, not the origin of the odds.'),
        block('Shown', `From the counts in her own book Ada finds a Hermitian form with unit diagonal that two complex coordinates `
          + `carry, rank ${Q.rank(d.gram)}. The description predicts records it was not built from: ${d.held.bright} of ${d.held.total} `
          + `at a new reference, ${counted.firstCounts.H} H and ${counted.firstCounts.V} V on ${big(L.sharp.total)} first clicks, `
          + `${counted.matchedRepeats} agreeing repeats and ${counted.returnM} returns to M. Rivals with the same in-phase counts or the `
          + 'same first clicks miss held-out records.'),
        block('Open', 'On the rule alone the odds of a click that no supplied piece fixes are open. Deriving the odds of a click or '
          + 'the sharp update from repair, and extending the account to arbitrary effects, need further premises.'));
    }

    function drawRecords() {
      const src = records.sources;
      fill(recordsBox, h('summary', { text: 'Records behind this view' }),
        h('p', { text: `Stored output of the sketch\u2019s phase reader, hilbert.js. SHA-256 ${src['site/data/hilbert.js']}` }),
        h('p', { text: `Stored summary of the qubit journals, journal_qubit.js. SHA-256 ${src['site/data/journal_qubit.js']}` }),
        LEVELS.map((l) => h('p', { text: `Raw journal of Level ${l}: ${big(records.levels[l].originals)} originals at edition 8. SHA-256 ${records.levels[l].rawSha256}` })),
        h('p', { text: 'The page computes every count, matrix, forecast and comparison from these records. A test compares each '
          + 'with the output of the sketch\u2019s own code.' }));
    }

    const tally = (l) => { const c = Q.countSequence(records.levels[l].sharp); return canon([c.firstCounts, c.paths, c.matchedRepeats, c.returnM, c.mismatches, c.bypassM]); };
    const sameCounts = LEVELS.every((l) => tally(l) === tally(LEVELS[0]));
    const otherShots = LEVELS.some((l) => records.levels[l].sharp.first !== records.levels[LEVELS[0]].sharp.first);
    function drawControlNote() {
      fill(controlNote, `${sameReplies ? `The replies of Ada\u2019s book are the same at all ${LEVELS.length} levels. ` : ''}`
        + `${otherShots ? 'The tickets of the sharp instrument depend on the level, so its clicks fall on other shots' : 'The clicks fall on the same shots'}`
        + `${sameCounts ? ' and every count of the clicks agrees across the levels. ' : '. '}`
        + (state.arm === 'conjugate' ? 'The conjugate comparator compares the complex conjugates of the four preparations: a second '
          + 'instrument of the sketch, kept as a control.' : ''));
    }

    function redrawBook() { readBook(); drawBook(); drawDescription(); }
    function redrawAll() {
      redrawBook(); drawClock(); drawClockCaption(); drawForecasts(); drawRivals(); drawStanding(); drawRecords(); drawControlNote();
    }

    // ---- Interaction.
    levelSelect.addEventListener('change', () => { state.level = levelSelect.value; redrawAll(); });
    armSelect.addEventListener('change', () => { state.arm = armSelect.value; redrawBook(); drawClock(); drawControlNote(); });
    damageSelect.addEventListener('change', () => { state.damage = Number(damageSelect.value); readBook(); drawDescription(); });
    recomputeBook.addEventListener('click', () => { readBook(); drawDescription(); flash(verdict); });
    labButton.addEventListener('click', () => { drawLab(); flash(labLine); });
    slider.addEventListener('input', () => { stop(); state.step = Number(slider.value); drawClock(); });
    play.addEventListener('click', () => (timer ? stop() : start()));
    svg.addEventListener('keydown', (event) => {
      const step = { ArrowLeft: -0.12, ArrowRight: 0.12 }[event.key];
      const tilt = { ArrowUp: 0.06, ArrowDown: -0.06 }[event.key];
      if (step == null && tilt == null) return;
      event.preventDefault();
      if (step != null) state.azimuth += step;
      if (tilt != null) state.elevation = Math.max(0.05, Math.min(1.2, state.elevation + tilt));
      drawClock();
    });
    let drag = null;
    svg.addEventListener('pointerdown', (event) => { drag = { x: event.clientX, y: event.clientY, az: state.azimuth, el: state.elevation }; svg.setPointerCapture(event.pointerId); });
    svg.addEventListener('pointermove', (event) => {
      if (!drag) return;
      state.azimuth = drag.az + (event.clientX - drag.x) * 0.012;
      state.elevation = Math.max(0.05, Math.min(1.2, drag.el + (event.clientY - drag.y) * 0.006));
      drawClock();
    });
    const release = () => { drag = null; };
    svg.addEventListener('pointerup', release);
    svg.addEventListener('pointercancel', release);

    function flash(node) {
      if (calm) return;
      node.classList.remove('flash');
      void node.offsetWidth;
      node.classList.add('flash');
    }
    function start() {
      if (state.step >= STEPS) state.step = 0;
      play.textContent = 'Stop the hand';
      const marksAt = entries().map((e) => Math.round(Number(e.at) * 4));
      timer = setInterval(() => {
        if (!alive) return stop();
        if (calm) {
          const next = marksAt.find((m) => m > state.step);
          state.step = next ?? STEPS;
        } else {
          state.step += 1;
        }
        drawClock();
        if (state.step >= STEPS) stop();
      }, calm ? 900 : 140);
    }
    function stop() {
      if (timer) clearInterval(timer);
      timer = 0;
      play.textContent = 'Run the hand';
    }

    redrawAll();
    drawLab();
    if (auto.box.checked && !state.step) start();
  }

  return {
    destroy() {
      alive = false;
      if (timer) clearInterval(timer);
      timer = 0;
      view.remove();
    },
  };
}
