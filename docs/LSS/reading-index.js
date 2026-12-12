import { sum, entropy, posterior, footprints, trajectory, fraction } from './reading-model.js';

const el = (id) => document.getElementById(id),
  body = el('reading-body');
const base = 'LSS/data/observer-readings/',
  cache = new Map(),
  fmt = (x) => x.toLocaleString('en-US');
const bits = (x) => (x === 0 ? '0' : x < 0.0001 ? x.toPrecision(3) : x.toFixed(4));
const pct = (x) =>
  x === 1 ? '100%' : x < 0.0001 ? '<0.01%' : x > 0.9999 ? '>99.99%' : (x * 100).toFixed(2) + '%';
const missing = 'No matches for this comparison.';
const root =
  'https://github.com/FloatingPragma/observer-patch-holography/tree/f1d24c87d955c58f1abef1008c2cb93e39fc4032/model/candidate_laws/reciprocal_seam/particles/observer_census/';
const file = (name) => (name === 'observer-material' ? 'LSS/data/' : base) + name + '.json';
function get(name) {
  if (!cache.has(name))
    cache.set(
      name,
      fetch(file(name)).then((r) => {
        if (!r.ok) throw Error('Missing receipt ' + name);
        return r.json();
      }),
    );
  return cache.get(name);
}
const owner = (x) => '<a href="observer-records.html?offset=' + x + '">' + x + '</a>';
const heading = (tag, title, intro) =>
  '<p class="micro">' + tag + '</p><h2>' + title + '</h2><p>' + intro + '</p>';
const stats = (items) =>
  '<div class="stats">' +
  items.map(([n, label]) => '<div><b>' + n + '</b>' + label + '</div>').join('') +
  '</div>';
const more = (label, info) => '<details><summary>' + label + '</summary>' + info + '</details>';
const sources = (path, ...names) =>
  '<div class="sources note"><a href="' +
  root +
  path +
  '">Method and controls ↗</a> &nbsp; ' +
  names.map((n) => '<a download href="' + file(n) + '">' + n + '.json ↓</a>').join(' &nbsp; ') +
  '</div>';
const table = (titles, rows) =>
  '<div class="scroll" role="table">' +
  [titles, ...rows]
    .map(
      (row, i) =>
        '<div class="grid-line" role="row">' +
        row.map((s) => '<span role="' + (i ? 'cell' : 'columnheader') + '">' + s + '</span>').join('') +
        '</div>',
    )
    .join('') +
  '</div>';
function bars(rows) {
  const n = sum(rows.map((x) => x[1]));
  return (
    '<div class="distribution">' +
    rows
      .filter((x) => x[1])
      .map(
        ([label, count]) =>
          '<div class="dist"><span>' +
          label +
          '</span><div class="bar"><i style="width:' +
          (100 * count) / n +
          '%"></i></div><span>' +
          fmt(count) +
          '</span><span>' +
          pct(count / n) +
          '</span></div>',
      )
      .join('') +
    '</div>'
  );
}
const select = (id, title, items, chosen) =>
  '<label>' +
  title +
  '<select id="' +
  id +
  '">' +
  items
    .map(
      ([value, name]) =>
        '<option value="' +
        value +
        '"' +
        (String(value) === String(chosen) ? ' selected' : '') +
        '>' +
        name +
        '</option>',
    )
    .join('') +
  '</select></label>';
const controls = (...items) => '<div class="choices">' + items.join('') + '</div>';
const on = (id, fn) => (el(id).onchange = () => fn(el(id).value));
const focus = (id) => el(id)?.focus({ preventScroll: true });
const route = (...parts) => history.replaceState(null, '', '#' + parts.join('/'));
const methods = more(
  'What do the bits mean?',
  '<p>Give each eligible record one vote. A reading seen in a fraction p of those records has surprisal −log₂ p bits. Entropy averages this quantity. The remaining entropy uses the distribution of possible explanations <strong>within that reading</strong>. Zero means one recorded alternative in this sample. It can still hide distinctions the experiment never tested.</p><p>Information gain for a particular reading compares the proportions after selection with those before selection using KL divergence. Its average is mutual information. Both depend on the chosen population. These figures describe record frequencies. They supply no thermodynamic entropy or independent probability law for the universe.</p>',
);
const context = {
  primary: [
    'Two neighbours · Radius 7,904 · Archived',
    'What does an electric change tell us?',
    'One observer reports the outward change. Its neighbour records the opposite sign. Choose a reading at the lower offset to see which pairs could have produced it.',
    [
      ['guard_primary', 'Signed change in thirds of e', 'Repair decision'],
      ['pair_primary', 'Signed change in thirds of e', 'Input loads at contact'],
      ['guard_U', 'Squared change U', 'Repair decision'],
      ['pair_U', 'Squared change U', 'Input loads at contact'],
      ['primary_U', 'Squared change U', 'Signed change'],
    ],
    'Quiet means no load repair. Strict means opposite loads became two singles. Each enrolled pair counts once. The 17,025,009 abstentions have no reading. U = d²/18 gives a field contrast relative to zero. Retaining the sign can distinguish which end held the double. Check both input loads to distinguish the two kinds of zero.',
    '<a href="catalogue.html?run=level202-r7904#observer-census">Inspect both copies</a> · <a href="#pattern">Compare complete footprints</a>',
  ],
  load: [
    'Local observer · Radius 7,904 · Archived',
    'Which loads fit the local reading?',
    'Select a measured charge or a settled load. Compare what the same reporting owners recorded in the material and electric registers.',
    [
      ['initial_charge', 'Initial charge in thirds of e', 'Initial load'],
      ['settled_charge', 'Settled charge in thirds of e', 'Settled load'],
      ['load_repair', 'Settled load', 'Prepared load'],
    ],
    'The sharp material code assigns one letter to a vacancy, five to a single and one to a double. A single with charge +1 in thirds of e still admits three colour letters. A second, colour-sensitive comparison would be needed to separate them.',
    '<a href="observer-records.html?offset=1597151118">Read observer 0</a> · <a href="#pulse">Compare pulse trials</a>',
  ],
  booked: [
    'Issuer and receiver · Radius 7,904 · Booked',
    'What moved and returned?',
    'The issuer compares its outward reading with its primary reading. The receiver checks the opposite transfer. A third reading after the inverse returns to the primary value.',
    [
      ['charge_pair_0', 'Transfer in thirds of e', 'Issuer and receiver charges'],
      ['route_0', 'Transfer in thirds of e', 'Booking class'],
      ['charge_pair_1', 'Transfer in thirds of e · Shot 1', 'Issuer and receiver charges'],
      ['charge_pair_2', 'Transfer in thirds of e · Shot 2', 'Issuer and receiver charges'],
    ],
    'The archive contains shot 0. Shots 1 and 2 repeat the sharp preparation in simulation. The idle test booked these exchanges. A detector reading only after return misses all 10,759,678 nonzero transfers in shot 0.',
    '<a href="observer-records.html?offset=1359216728#repeat">Repeat a named comparison</a>',
  ],
  arrival: [
    'Observer 0 · Radius 7,904 · Archived',
    'What reached the centre?',
    'Observer 0 records a prepared load and the inlet of its first arrival. Use the inlet to see which loads actually arrived through it. The separate coverage check includes owners outside this journal prefix.',
    [
      ['inlet', 'Receiving slot', 'Recorded load'],
      ['receipt', 'Coverage through version 7,904', 'Prepared load'],
    ],
    'The home double is time zero for observer 0. The other arrivals describe origins in that receiver’s journal. An absent arrival gives no load reading there. Only the separate local census reveals those owners’ preparations. No cosmic date follows.',
    '<a href="observer-records.html?offset=1360085543">Check a late arrival</a>',
  ],
};
function records(data, key, [test, value]) {
  const [tag, title, intro, tests, scope, example] = context[key];
  const [id, y, x] = tests.find((t) => t[0] === test) || tests[0];
  const t = data.comparisons.find((c) => c.id === id),
    opts = t.y_labels;
  if (!opts.includes(value)) value = opts.includes('0') ? '0' : opts[0];
  const sel = posterior(t, value);
  const note =
    key === 'primary'
      ? '<p class="note">Signing keeps the two possible directions distinct. Reading only U loses ' +
        bits(
          data.comparisons.find((c) => c.id === 'pair_primary').mutual_bits -
            data.comparisons.find((c) => c.id === 'pair_U').mutual_bits,
        ) +
        ' bits about the ordered loads on average. It keeps all the evidence for the strict versus quiet decision.</p>'
      : key === 'load'
        ? '<p class="note">Across all prepared owners the remaining code uncertainty averages at most ' +
          bits(data.substrate.load_only_unresolved_upper_bits) +
          ' bits with load alone and ' +
          bits(data.substrate.load_charge_unresolved_upper_bits) +
          ' with load and charge. These are bounds from the declared code.</p>'
        : '';
  const change = (test, v, what) => {
    records(data, key, [test, v]);
    route(key, test, el('outcome').value);
    focus(what);
  };
  body.innerHTML =
    heading(tag, title, intro) +
    controls(
      select(
        'comparison',
        'Comparison',
        tests.map(([i, a, b]) => [
          i,
          a
            .replace('Signed change in thirds of e', 'Signed d')
            .replace('Transfer in thirds of e', 'Transfer')
            .replace(' in thirds of e', '')
            .replace('Coverage through version 7,904', 'Coverage') +
            ' → ' +
            b,
        ]),
        id,
      ),
      select(
        'outcome',
        y,
        opts.map((v) => [v, v]),
        value,
      ),
    ) +
    (sel
      ? stats([
          [fmt(sel.n), 'matching records'],
          [bits(sel.surprise), 'bits of surprisal'],
          [bits(sel.remaining), 'bits still unresolved'],
        ]) +
        '<h3>' +
        x +
        ' consistent with this reading</h3>' +
        bars(t.x_labels.map((v, i) => [v.replaceAll('_', ' '), sel.counts[i]])) +
        '<p>' +
        scope +
        '</p><p>' +
        example +
        '</p>' +
        '<h3>Information about the substrate</h3><p>Among ' +
        fmt(t.n) +
        ' eligible records the reading has entropy <strong>' +
        bits(t.y_bits) +
        ' bits</strong>. This outcome shifts the distribution of ' +
        t.x.toLowerCase() +
        ' by <strong>' +
        bits(t.given_y[opts.indexOf(value)].shift_bits) +
        ' bits</strong>. The average gain over outcomes is ' +
        bits(t.mutual_bits) +
        ' bits.</p>' +
        note
      : missing) +
    methods +
    more(
      'All recorded outcomes',
      table(
        ['Reading', 'Records', 'Entropy (bits)'],
        data.rows.map((r) => [r.reading + ' · ' + r.id, fmt(r.n), bits(r.bits)]),
      ),
    ) +
    sources('information', 'information');
  on('comparison', (v) => change(v, undefined, 'comparison'));
  on('outcome', (v) => change(id, v, 'outcome'));
}
function pulses(d, [port = '8', blade = '2', result = 'plus']) {
  const [p, k, positive, a, negative, b, delta, width, expected] =
    d.panel.find((r) => String(r[0]) === port && String(r[1]) === blade) ||
    d.panel.find((r) => r[0] === 8 && r[1] === 2);
  const isPlus = result !== 'minus';
  const counts = isPlus ? [a, b] : [positive - a, negative - b];
  const options = (n) => Array.from({ length: n }, (_, i) => [i, String(i)]);
  const resolved = Math.abs(delta) > width;
  body.innerHTML =
    heading(
      'Issuer and receiver · Radius 7,904 · Driven',
      'Can a pulse reveal a response after an idle zero?',
      'Both observers recorded zero transfer on an idle comparison. On separate copies the receiver applied a signed pulse. The issuer compared the returned stock with its reference. Select the corrected reading to see which pulse signs produced it.',
    ) +
    controls(
      select('pulse-port', 'Pulse port', options(12), p),
      select('pulse-blade', 'Analyzer', options(24), k),
      select(
        'pulse-result',
        'Corrected reading',
        [
          ['plus', 'Plus'],
          ['minus', 'Minus'],
        ],
        isPlus ? 'plus' : 'minus',
      ),
    ) +
    stats([
      [fmt(sum(counts)), 'matching trials'],
      [bits(entropy(counts)), 'bits of sign uncertainty'],
      [resolved ? 'Resolved' : 'Unresolved', 'difference across signs'],
    ]) +
    '<h3>Pulse signs behind the selected reading</h3>' +
    bars([
      ['Positive pulse', counts[0]],
      ['Negative pulse', counts[1]],
    ]) +
    '<p>Each matching trial counts once. The two sign groups have different sizes. To compare the response, divide by all trials of each sign.</p>' +
    '<h3>How often did the issuer record plus?</h3>' +
    table(
      ['Pulse', 'Plus', 'All trials', 'Plus rate'],
      [
        ['Positive', fmt(a), fmt(positive), pct(a / positive)],
        ['Negative', fmt(b), fmt(negative), pct(b / negative)],
      ],
    ) +
    '<p>Difference <strong>' +
    delta.toFixed(4) +
    '</strong> with a simultaneous 95% interval of [' +
    (delta - width).toFixed(4) +
    ', ' +
    (delta + width).toFixed(4) +
    ']. The supplied calibration predicts ' +
    expected.toFixed(4) +
    '.</p>' +
    '<p class="note">Among ' +
    fmt(d.counts.matched_zero_pairs) +
    ' matched pairs, 49 of 288 settings resolved a sign response under the independent sampling assumptions. The detector is blind by construction at analyzers 22 and 23. All 24 blind controls included zero. A group difference cannot identify one preparation from a single outcome.</p>' +
    methods +
    sources('material', 'observer-material');
  for (const id of ['pulse-port', 'pulse-blade', 'pulse-result'])
    on(id, () => {
      const args = ['pulse-port', 'pulse-blade', 'pulse-result'].map((k) => el(k).value);
      route('pulse', ...args);
      pulses(d, args);
      focus(id);
    });
}

const shapes = {
  single_seam_dipole: 'Single seam dipole',
  extended_balanced_path: 'Balanced path',
  path_with_internal_face_sum: 'Interior-mark path',
  branched_component: 'Branched component',
  cycle: 'Loop',
};
const receivers = {
  any: 'Any record',
  no_third_receipt: 'No delivery',
  other_axes_only: 'Other axes only',
  lower_only: 'Lower Z only',
  upper_only: 'Upper Z only',
  both: 'Both Z signs',
};
function pattern(d, [u = '0', r = 'any']) {
  const us = ['any', ...new Set(d.cells.map((c) => String(c[0])).sort((a, b) => a - b))];
  if (!us.includes(u)) u = '0';
  if (!Object.hasOwn(receivers, r)) r = 'any';
  const a = footprints(d, u, r),
    params = new URLSearchParams({ run: 'level202-r7904' });
  if (u !== 'any') params.set('energy', u);
  if (r !== 'any') params.set('receiver', r);
  const href = 'catalogue.html?' + params;
  const classes = a.classes.map(([i, n]) => [
    '<a href="' + href + '&class_id=' + i + '#formations">' + i + '</a>',
    fmt(n),
    pct(n / a.n),
  ]);
  const change = (x, y, id) => {
    route('pattern', x, y);
    pattern(d, [x, y]);
    focus(id);
  };
  body.innerHTML =
    heading(
      'Grouped records · Radius 7,904 · Archived',
      'Which shapes fit the same measurements?',
      'Add the squared electric changes at one end of each repair, divided by 18. Compare this zero-reference U with the separately booked delivery and weak readings linked to the same complete footprint.',
    ) +
    controls(
      select(
        'energy-bin',
        'U in field units',
        us.map((v) => [v, v === 'any' ? 'Any value' : v]),
        u,
      ),
      select('arrival-bin', 'Tagged receiver', Object.entries(receivers), r),
    ) +
    (a.n
      ? stats([
          [fmt(a.n), 'matching footprints'],
          [fmt(a.classes.length), 'compatible signed classes'],
          [bits(a.remaining), 'bits of class uncertainty'],
        ]) +
        '<h3>Compatible shapes</h3>' +
        bars(a.shapes.map(([key, n]) => [shapes[key] || key, n])) +
        '<p><a href="' +
        href +
        '#formations">Browse these footprints →</a></p>' +
        '<h3>How much does the reading resolve?</h3><p>Before either selection, signed class entropy is ' +
        bits(d.overall.h_class) +
        ' bits per complete footprint. Across all ' +
        fmt(d.footprints) +
        ' footprints, U and receiver category together provide ' +
        bits(d.overall.i_class_joint) +
        ' bits about the class on average. With seam count already known, the readings add only ' +
        bits(d.conditional.i_class_joint_given_edges) +
        ' bits about class on average. Five combinations identify a single class in this census. Each occurred just once.</p>' +
        more('All compatible signed classes', table(['Class', 'Count', 'Share'], classes)) +
        more('Number of strict seams', bars(a.sizes.map(([k, n]) => [String(k), n])))
      : '<p>' + missing + ' This combination did not occur in the census.</p>') +
    '<p class="note">A footprint is an analyst’s grouping of endpoint records. This comparison assumes the grouping is available. The weak and electric trials belong to separate preparations. A missing Z reading supplies no sign. U omits any incoming field, material and binding contributions.</p>' +
    methods +
    sources('shape_information', 'shapes');
  on('energy-bin', (v) => change(v, r, 'energy-bin'));
  on('arrival-bin', (v) => change(u, v, 'arrival-bin'));
}

function wave(lambda, x) {
  const values = trajectory(lambda, x),
    scale = Math.max(...values.map(Math.abs), 1);
  const points = values.map((v, i) => [10 + i * 20, 70 - (58 * v) / scale]);
  return (
    '<svg role="img" aria-label="Predicted reading for comparisons zero through 32, range plus or minus ' +
    scale.toFixed(2) +
    '" class="wave" viewBox="0 0 660 140" preserveAspectRatio="none"><path d="M10 70H650 M170 8V132 M330 8V132 M490 8V132" fill="none" stroke="#284d36"/><polyline stroke="#73d28b" stroke-width="1.6" fill="none" points="' +
    points.map((p) => p.join(',')).join(' ') +
    '"/>' +
    points
      .map(
        ([a, b], i) =>
          '<circle cx="' +
          a +
          '" cy="' +
          b +
          '" r="2.3" fill="#b8fac6"><title>' +
          i +
          ' · ' +
          values[i].toFixed(6) +
          '</title></circle>',
      )
      .join('') +
    '</svg><p class="note">Comparisons 0–32 · Vertical scale ±' +
    scale.toFixed(3) +
    ' · Lines connect discrete predictions.</p>'
  );
}
const label = (p) => p[0] + '–' + p[1];
function pairs(d, all, [filter = 'live', ref, shot], query = '') {
  const filters = [
    ['live', 'Nonzero at opening'],
    ['all', 'Every eligible pair'],
    ['other', 'Only on a fresh shot'],
    ['silent', 'Silent for these repairs'],
    ['6', 'λ = 6'],
    ['7', 'λ = 7'],
    ['unequal', 'Different face areas'],
  ];
  if (!filters.some((a) => a[0] === filter)) filter = 'live';
  const rows = all.filter(
    (p) =>
      ({
        live: p[6] !== 0,
        all: true,
        other: !p[6] && p[7].length > 1,
        silent: p[7].length === 1,
        6: p[2] === 6,
        7: p[2] === 7,
        unequal: p[4] !== p[5],
      })[filter] &&
      (!query ||
        label(p).includes(query) ||
        p[8].some((e) => String(e[0]).includes(query) || String(e[3]).includes(query))),
  );
  body.innerHTML =
    heading(
      'Radius 7,904 · Archived opening → simulation',
      'Which oscillations survive an exterior change?',
      'Neighbours compare outward electric changes around two faces. Their weighted sum isolates a signal even when each individual reading is disturbed. Later samples are predictions of the free field step.',
    ) +
    stats([
      ['1,189', 'face pairs'],
      ['1,175', 'independent patterns'],
      ['233', 'nonzero in shot 0'],
      ['2', 'distinct rates'],
    ]) +
    controls(
      select('pair-filter', 'Show', filters, filter),
      '<label>Face or observer offset<input id="find-pair" type="search" inputmode="numeric" placeholder="e.g. 1360103509" size="16"></label>',
      '<button id="locate">Find</button>',
    ) +
    '<div id="pair-view"></div>' +
    more(
      'Coverage, controls and open cases',
      '<p>The search covers all positive modes supported on one or two closed faces with known neighbours in the chart of observer 0. None has just one face. Fourteen triples create one redundant comparison each. With the same material repairs, changing the sharp draw can excite 425 of the pairs, including the 233 active at opening.</p><p>For all 1,189 pairs, changing the environment altered individual seam readings but left the projected trace unchanged through 16 simulated comparisons. A one-face test leaked every time. Wider modes, uncertain boundaries and other detector types remain open. A confined oscillation establishes no freely travelling particle.</p><p>Across ' +
        fmt(d.measurement.nonbridge_measured) +
        ' nonbridge contacts with both faces known, the first step predicts ' +
        fmt(d.measurement.first_changes) +
        ' changes. A seam with a zero opening can respond. This count concerns individual readings, independently of the pair test.</p>',
    ) +
    sources('free_field', 'spectrum', 'pairs');
  el('find-pair').value = query;
  const change = (type, ref, k, id, q = '') => {
    pairs(d, all, [type, ref, k], q);
    route('pairs', type, el('face-pair')?.value || '', el('selected-shot')?.value || '');
    focus(id);
  };
  on('pair-filter', (v) => change(v, null, null, 'pair-filter'));
  el('locate').onclick = () =>
    change('all', null, null, 'find-pair', el('find-pair').value.replace(/[^0-9]/g, ''));
  el('find-pair').onkeydown = (e) => {
    if (e.key === 'Enter') el('locate').click();
  };
  if (!rows.length) {
    el('pair-view').textContent =
      'No supported pair at this offset in the table. Clear the search to see all pairs.';
    return;
  }
  const row = rows.find((r) => label(r) === ref) || rows[0];
  const [a, b, l, m, ka, kb, x0, draws, edges] = row;
  const [x, s] = draws.find(([v, k]) => k === Number(shot)) || draws.find(([v]) => v === x0);
  const ua = kb / Math.min(ka, kb),
    ub = ka / Math.min(ka, kb);
  const signal = edges.map(([from, slot, port, to, t, pt, e, c, g]) => [
    owner(from) + ' · ' + port,
    owner(to) + ' · ' + pt,
    String(e),
    String(c),
    String(c * e),
  ]);
  el('pair-view').innerHTML =
    controls(
      select(
        'face-pair',
        fmt(rows.length) + ' pairs · Face IDs',
        rows.map((r) => [label(r), label(r)]),
        label(row),
      ),
      select(
        'selected-shot',
        'Measured opening or replay',
        draws.map(([v, k]) => [k, 'Shot ' + k + ' · ' + v + (k === 0 ? ' (archive)' : '')]),
        s,
      ),
    ) +
    '<h3>Reading ' +
    x +
    ' → ' +
    fraction(x * (9 - l), 9) +
    ' → ' +
    fraction(x * ((18 - l) * (9 - l) - 81), 81) +
    ' in thirds of e</h3>' +
    wave(l, x) +
    '<p>For this comparison take <strong>' +
    ua +
    ' × circulation on face ' +
    a +
    ' minus ' +
    ub +
    ' × circulation on face ' +
    b +
    '</strong>. The two faces share ' +
    m +
    ' seam' +
    (m === 1 ? '' : 's') +
    '. Their areas are ' +
    ka / 6 +
    ' and ' +
    kb / 6 +
    ' hexagon units.</p>' +
    (x
      ? '<p>Successive readings obey Xₙ₊₂ = (2 − ' +
        l +
        '/9) Xₙ₊₁ − Xₙ. This rate fits ' +
        fmt(d.frequencies[String(l)].pairs) +
        ' different pairs in the chart. Frequency alone cannot locate the excitation.</p>'
      : '<p>The selected preparation has zero projection. A zero trace alone cannot establish its rate. A separate calibrated launch gives λ = ' +
        l +
        '.</p>') +
    more(
      'Reconstruct shot 0 from ' + edges.length + ' endpoint comparisons',
      '<p>Each row is oriented from the first owner to the second. Each owner link opens the archived record. Multiply d by the displayed coefficient and add the contributions to obtain ' +
        x0 +
        '. These are the archived inputs even when a simulated shot is selected.</p>' +
        table(['Offset · port', 'Peer · port', 'd', 'Weight', 'Contribution'], signal),
    ) +
    '<p class="note">The list gives one witness shot per possible opening sum for this pair, with enrollment and strict repairs held fixed. The reading uses matched incoming fields and zero magnetic contrast. It is a comparison across local records. Delivery to observer 0 has not been established.</p>';
  on('face-pair', (v) => change(filter, v, null, 'face-pair', query));
  on('selected-shot', (v) => change(filter, label(row), v, 'selected-shot', query));
}
function modes(data, changed, support, [id]) {
  const m = data.modes.find((x) => String(x.id) === id) || data.modes[0];
  const taps = Object.keys(data.listeners).filter((k) => m[k]);
  const sp = support.supports.map((row) => [
    row.factors.join(' + ').replace('p', '25 lines') || 'Quiet',
    String(row.frequencies),
    row.edges.join(', ') || 'None',
    row.listener_degrees.join(' / '),
  ]);
  body.innerHTML =
    heading(
      'Radius 3,000 · Separate closed chart',
      'What can a frequency identify?',
      'Two pairs of observers recorded opposite signs at each end of their seams. Their first 54 changes reveal the same 25 lines. Both predicted all 2,946 remaining changes exactly. Other preparations reveal two more lines.',
    ) +
    '<div class="trace" aria-label="Chart modes">' +
    data.modes
      .map(
        (a) =>
          '<button aria-label="Line ' +
          a.id +
          '" title="Line ' +
          a.id +
          ' · ' +
          a.radians_per_sample.toFixed(5) +
          ' rad/sample" aria-pressed="' +
          (a === m) +
          '" data-line="' +
          a.id +
          '" ' +
          (a.excited ? '' : 'data-off') +
          ' style="height:' +
          (100 * a.radians_per_sample) / data.modes.at(-1).radians_per_sample +
          '%"></button>',
      )
      .join('') +
    '</div>' +
    '<p class="note">Height gives angular frequency. Lines 13 and 18 require changed preparations. Select any line.</p>' +
    controls(
      select(
        'mode-id',
        'Frequency line',
        data.modes.map((a) => [
          a.id,
          'Line ' + a.id + ' · ' + a.radians_per_sample.toFixed(6) + ' rad/sample',
        ]),
        m.id,
      ),
    ) +
    stats([
      [m.excited ? 'Present' : 'Absent', 'archived opening'],
      [m.period_samples.toFixed(4), 'samples per cycle'],
      [m.lambda.toFixed(5), 'field eigenvalue λ'],
    ]) +
    '<p><strong>Detectors sensitive to this line</strong> · ' +
    taps.map((k) => k[0].toUpperCase() + k.slice(1) + ' (' + data.listeners[k].join(' → ') + ')').join(', ') +
    '.</p>' +
    '<p>' +
    (m.excited
      ? 'Every changing opening among the 64 sharp draws on the original six strict contacts excites this entire 25-line set. Its presence alone cannot distinguish the 15 changing histories.'
      : 'This line rules out every sharp draw on the original six strict contacts. Changing the initial load at offset ' +
        changed.contacts[m.lambda === 6 ? 0 : 1].changed +
        ' excites it. The original two listeners remain blind to this line.') +
    '</p>' +
    '<h3>What changes the spectrum?</h3>' +
    table(
      ['Preparation', 'Sharp lines', 'λ = 6 projection', 'λ = 7 projection'],
      Object.entries(changed.trials).map(([key, v]) => [
        { reference: 'Original', minus: 'One less', plus: 'One more', joint: 'Both' }[key],
        v.frequencies,
        ...v.projections,
      ]),
    ) +
    '<p>The joint test takes one unit from 1597173337 and adds one at 1597173435. A separate matched control at shot 829 also keeps the initial sharp charges fixed. Both resolve all 27 lines with suitable detectors.</p>' +
    more(
      'All eight possible line sets for sharp openings',
      '<p>The 25 ordinary lines occur together. The other two can occur independently. Each row gives one simulation with all singles except the named extreme pairs. The last column counts lines at Near, Far, Isolated and Connected in that order.</p>' +
        table(['Lines present', 'Total', 'Seam numbers', 'By detector'], sp) +
        '<p>A preparation selects a line set. The reverse inference can leave many preparations consistent with it.</p>',
    ) +
    more(
      'How much can frequency alone tell us?',
      '<p>As a calibration, give equal weight to each of the 64 possible openings on the original six contacts. There are 6 bits of opening choice. The changing history distinguishes 16 equally sized groups, retaining 4 bits. Keeping only the frequency set distinguishes silence from the same 25 lines, retaining just 0.3373 bits. This is a designed comparison. It assumes no prevalence across other preparations.</p>',
    ) +
    '<p class="note">The 27 active faces have a closed exterior and no further drive. These periods use the sampling convention of that chart. They do not give rest masses. The radius-7,904 comparison uses different boundaries.</p><a href="observer-records.html#field">Inspect the seam records ↗</a>' +
    sources('free_modes', 'modes', 'changed', 'supports');
  const change = (v, what) => {
    route('modes', v);
    modes(data, changed, support, [v]);
    focus(what);
  };
  on('mode-id', (v) => change(v, 'mode-id'));
  for (const b of body.querySelectorAll('[data-line]'))
    b.onclick = () => {
      change(b.dataset.line);
      body.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
    };
}
function motion(d, [which = '1_to_2']) {
  if (!Object.hasOwn(d.witnesses, which)) which = '1_to_2';
  const w = d.witnesses[which].longest_with_later_read;
  const rows = w.contacts.map((c) => [
    c.rank,
    c.owners.map(owner).join(' / '),
    c.sham.join(' → '),
    c.trial.join(' → '),
    c.difference_now,
  ]);
  body.innerHTML =
    heading(
      'Radius 7,904 · Simulated interventions',
      'Which neighbours read the difference again?',
      'Compare a release with the same contact schedule and one starting load changed by one. The two participants at each service compare their input and output loads. There is no terminal exchange.',
    ) +
    stats([
      [fmt(d.one_unit_interventions), 'legal interventions'],
      [fmt(d.completed_and_moved), 'moved and stayed inside'],
      [fmt(d.completed_and_moved_with_later_read), 'also read again'],
    ]) +
    controls(
      select(
        'load-choice',
        'Initial load change',
        Object.keys(d.witnesses).map((k) => [k, k.replace('_to_', ' → ')]),
        which,
      ),
    ) +
    '<h3>' +
    w.transfers +
    ' transfers before a further reading</h3><p>The difference starts at ' +
    owner(w.path[0]) +
    ' and reaches ' +
    owner(w.path.at(-1)) +
    '. Links show the reference archive. The rank orders contacts.</p>' +
    table(['Rank', 'Owners', 'Reference', 'Trial', 'Difference at'], rows) +
    '<p>Successive load comparisons locate the difference. They do not establish that one stock moved along this path. All completed primary contacts were balanced at settlement. Repeating those same comparisons cannot move a settled load further.</p>' +
    '<p class="note">The sweep stopped ' +
    fmt(d.stopped_at_first_exit) +
    ' paths at a first exit. Other triggers and collective preparations remain open.</p>' +
    sources('free_material', 'motion');
  on('load-choice', (v) => {
    route('motion', v);
    motion(d, [v]);
    focus('load-choice');
  });
}

let serial = 0;
const links = [...document.querySelectorAll('#instruments a')];
const initialFootprint = new URLSearchParams(location.search);
const legacy =
  [
    'id',
    'station',
    'class_id',
    'shape',
    'energy',
    'seams',
    'q',
    'receiver',
    'kind',
    'candidate',
    'sort',
    'page',
  ].some((k) => initialFootprint.has(k)) ||
  (initialFootprint.has('run') && initialFootprint.get('run') !== 'level202-r7904');
async function show() {
  const ticket = ++serial;
  const [key, ...args] = (location.hash.slice(1) || (legacy ? 'formations' : 'primary')).split('/');
  const selected = links.find((a) => a.hash === '#' + key);
  el('formations').hidden = !!selected;
  el('reading-index').hidden = !selected;
  for (const a of [...links, el('show-readings'), el('show-formations')]) {
    if (a === selected || a === el(selected ? 'show-readings' : 'show-formations'))
      a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  if (!selected) {
    if (location.hash === '#cut-audit' || location.hash === '#observer-census')
      requestAnimationFrame(() => el(key).scrollIntoView());
    return;
  }
  delete body.dataset.ready;
  body.innerHTML = '<p role="status">Checking the measurement tables…</p>';
  const [draw, ...files] = {
    pulse: [pulses, 'observer-material'],
    pairs: [pairs, 'spectrum', 'pairs'],
    modes: [modes, 'modes', 'changed', 'supports'],
    pattern: [pattern, 'shapes'],
    motion: [motion, 'motion'],
  }[key] || [(d, a) => records(d, key, a), 'information'];
  try {
    const data = await Promise.all(files.map(get));
    if (ticket === serial) {
      draw(...data, args);
      body.dataset.ready = key;
    }
  } catch (e) {
    if (ticket === serial)
      body.innerHTML =
        '<p role="alert">Could not read this measurement table. Reload to retry or <a href="#formations">inspect the footprint index</a>.</p>';
    console.error(e);
  }
}
addEventListener('hashchange', show);
show();
