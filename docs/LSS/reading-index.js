import {
  linkFootprints,
  sum,
  entropy,
  posterior,
  footprints,
  trajectory,
  fraction,
  chargedRoutePrediction,
} from './reading-model.js';
import { checkedJSON } from './receipts.js';
import { catalogueView, hashParts } from './catalogue-view.js';

const el = (id) => document.getElementById(id),
  body = el('reading-body');
const base = 'LSS/data/observer-readings/',
  cache = new Map(),
  fmt = (x) => x.toLocaleString('en-US');
const bits = (x) => (x == null ? '—' : x === 0 ? '0' : x < 0.0001 ? x.toPrecision(3) : x.toFixed(4));
const pct = (x) =>
  x === 1 ? '100%' : x < 0.0001 ? '<0.01%' : x > 0.9999 ? '>99.99%' : (x * 100).toFixed(2) + '%';
const missing = 'No matches for this comparison.';
const root =
  'https://github.com/FloatingPragma/observer-patch-holography/tree/4f4524aba92fa10bf51147f67c8a8acc1f491cb6/model/candidate_laws/reciprocal_seam/particles/observer_census/';
const file = (name) =>
  name === 'ranking'
    ? 'LSS/data/excitations/level202-r7904-lead-ranking.json'
    : (name === 'observer-material' ? 'LSS/data/' : base) + name + '.json';
function get(name) {
  if (!cache.has(name))
    cache.set(
      name,
      checkedJSON(file(name).slice('LSS/data/'.length), {base: new URL('data/', import.meta.url)})
        .catch((e) => {
          cache.delete(name);
          throw e;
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
const route = (...parts) =>
  history.replaceState(null, '', '#' + parts.map((part) => encodeURIComponent(part)).join('/'));
// A missing preference can open the first example. An explicit link must identify
// that exact record, including its preparation and shot, or show no answer.
function noMatch(key) {
  body.innerHTML = '<p role="alert" id="missing-reading">No matching record for this selection. ' +
    '<a href="#' + key + '">Choose a recorded example</a>.</p>';
}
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
  const choice = test == null ? tests[0] : tests.find((t) => t[0] === test);
  if (!choice) return noMatch(key);
  const [id, y, x] = choice;
  const t = data.comparisons.find((c) => c.id === id),
    opts = t.y_labels;
  if (value != null && !opts.includes(value)) return noMatch(key);
  if (value == null) value = opts.includes('0') ? '0' : opts[0];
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
  const panel = d.panel.find((r) => String(r[0]) === port && String(r[1]) === blade);
  if (!panel || !['plus', 'minus'].includes(result)) return noMatch('pulse');
  const [p, k, positive, a, negative, b, delta, width, expected] = panel;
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
  if (!us.includes(u) || !Object.hasOwn(receivers, r)) return noMatch('pattern');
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
const label = (p) => p[0] + '-' + p[1];
function downloadRecord(id, value) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2) + '\n'], { type: 'application/json' }),
  );
  const a = document.createElement('a');
  a.download = 'level202-r7904-' + id + '.json';
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
const caseLink = (id) => '<a href="#pairs/all/' + id + '/0">' + id + '</a>';
function describePair(d, record, s) {
  const { comparison: c, replay, archive, calibration } = record;
  const pop = d.openingDistribution;
  const observed = pop.counts[archive.opening];
  const members = [...new Set((c.sharedSeams || []).flatMap((t) => t.also))];
  const same = c.contributors.flatMap((t) => t.also);
  const observations = {
    active:
      'The opening is nonzero. ' +
      c.contributors.length +
      ' contact' +
      (c.contributors.length === 1 ? ' contributes.' : 's contribute.'),
    quiet: 'All contributing contacts have zero opening change.',
    cancelled: 'Two nonzero transfers cancel in this comparison.',
  };
  const plan =
    c.status === 'cancelled'
      ? 'Read the two contributing contacts separately and compare a shot where only one changes.'
      : same.length
        ? 'Vary the shared transfer once and compare all affected sums together.'
        : !replay.rank || replay.rank === 1
          ? 'Acquire an independent pulse to separate the spatial response from the restoring term.'
          : 'Follow this opening with a second receiver after release and compare with a balanced, confined launch.';
  const trace = replay.shots.find((r) => String(r[0]) === String(s))[1];
  return (
    '<div class="handoff"><strong>Archived shot 0 · ' +
    archive.opening +
    ' in thirds of e</strong><p>' +
    observations[c.status] +
    (same.length
      ? ' The same transfer also enters ' + [...new Set(same)].map(caseLink).join(', ') + '.'
      : '') +
    '</p>' +
    '<p><strong>Next comparison</strong> · ' +
    plan +
    '</p>' +
    '<button type="button" id="save-pair">Download this record ↓</button> <a download href="' +
    file('dossiers') +
    '">All 1,189 records ↓</a></div>' +
    more(
      'Information, overlap and exact replay',
      '<p>On ' +
        fmt(observed) +
        ' of ' +
        fmt(pop.sampleSize) +
        ' pairs the archived sum is ' +
        archive.opening +
        '. Choosing a pair uniformly gives ' +
        bits(-Math.log2(observed / pop.sampleSize)) +
        ' bits of surprisal for this value. The full opening distribution has entropy ' +
        bits(pop.entropyBits) +
        ' bits. Overlapping pairs count separately.</p>' +
        '<p>Holding the repairs fixed on this pair gives the assignments below. Equal weight per local binary assignment gives ' +
        bits(c.uniform_bits) +
        ' bits of entropy for the sum. This is a calibration choice. Witness shots establish which values are possible.</p>' +
        table(['Possible sum (e/3)', 'Local assignments'], c.histogram) +
        '<p>Shot ' +
        s +
        ' · ' +
        trace.join(' → ') +
        '. The predicted angular rate is ' +
        replay.radiansPerComparison.toFixed(6) +
        ' radians per matched comparison. A zero trace leaves that rate unobserved.</p>' +
        '<p>' +
        (members.length
          ? 'Other comparisons using any of the same contacts include ' +
            members.map(caseLink).join(', ') +
            '.'
          : 'No other listed pair uses these contacts.') +
        ' Face group ' +
        record.group.join(', ') +
        '.</p>' +
        '<p>The shot 0 replay gives ' +
        replay.rank +
        ' independent local constraint' +
        (replay.rank === 1 ? '' : 's') +
        '. Separate calibration gives a = ' +
        calibration.a +
        ' and μ = ' +
        calibration.mu +
        '. Species, spin, occupation, rest energy, free transport and receipt by observer 0 remain open.</p>',
    ) +
    more(
      'Which owners, ports and charges are involved?',
      '<p>Each row gives the two offsets with gateway slot and material port, then the two initial charges in thirds of e. Strict means the contact required a strict repair, even when its sharp transfer was zero.</p>' +
        table(
          ['Owner · slot · port', 'Peer · slot · port', 'Charges', 'Strict'],
          archive.seams.map((t) => [
            owner(t[0]) + ' · ' + t[1] + ' · ' + t[2],
            owner(t[3]) + ' · ' + t[4] + ' · ' + t[5],
            t[11] + ' / ' + t[12],
            t[8] ? 'Yes' : 'No',
          ]),
        ),
    )
  );
}
function preparationList(note) {
  return '<h4>Which comparisons count?</h4><ul>' + Object.values(note.preparations).map((p) => {
    const cut = p.run === 'level202-r7904' ? 'Radius 7,904' : p.run === 'level202-r3000' ?
      'Radius 3,000' : 'Level ' + p.level + ' · separate guide, no current run attached';
    const source = p.archived ? 'Archive' : 'Calculated comparison';
    const role = p.ranked ? 'Counts toward ' + p.credited.join(', ') : 'Outside the score';
    return '<li><strong>' + source + ' · ' + cut + '</strong> · ' + role + '<br>' + p.preparation +
      ' <a href="' + p.href + '">Evidence ↗</a>' +
      (p.control_href ? ' · <a href="' + p.control_href + '">Control ↗</a>' : '') +
      (p.study ? ' · <a href="' + p.study + '">Study ↗</a>' : '') + '</li>';
  }).join('') + '</ul>';
}
function leadEvidence(r, note, lead) {
  const citations = Object.entries(lead.measured).flatMap(([k, records]) =>
    records.map((x) => [
      k,
      x.reading,
      '<a href="LSS/data/excitations/' + x.receipt + '">' + x.design + ' ↗</a>',
    ]),
  );
  return (
    '<div class="handoff"><strong>Observations and follow-up tests</strong><p>' +
    note.reading +
    '</p><p>' +
    note.limit + '</p>' + preparationList(note) +
    '<strong>Proposed next test</strong><p>' +
    note.next +
    '</p><a href="' +
    note.href +
    '">Family evidence ↗</a> ' +
    lead.bookmarks
      .map((id) => '<a href="catalogue.html?run=level202-r7904&id=' + id + '">Footprint ' + id + ' ↗</a>')
      .join(' ') +
    '<button id="save-lead" type="button">Download candidate record ↓</button></div>' +
    more(
      'Scored measurements and sensitivity to omitted tests',
      (citations.length
        ? table(['Check', 'Record', 'Receipt'], citations)
        : '<p>This group has no credited measurement on the scored preparation.</p>') +
        '<p>Omitting one design at a time gives a score range of ' +
        lead.score_range.join('–') +
        ' and rank range of ' +
        lead.rank_range.join('–') +
        ' with ties. The notes include related experiments. Only the scored preparation enters this ranking.</p><a href="' +
        file('ranking') +
        '">Full ranking and controls ↓</a>',
    )
  );
}
function quantumTest(q) {
  const [one, coherent] = q.arms.map((r) => r.inferred);
  const labels = ['Heralded preparation', 'Matched coherent pulse', 'Vacuum', 'Half efficiency'];
  const scale = (x) => (x / 1e6).toFixed(6);
  return (
    '<h3>Single-quantum test · Separate three-face apparatus</h3><p>Observer ' +
    owner(q.sender) +
    ' flags the preparation. Observer ' +
    owner(q.diagnostic_station) +
    ' measures electric field components. Repeated readings give a simultaneous 99% lower bound of <strong>' +
    (one.single_probability_lower_millionths / 10000).toFixed(4) +
    '%</strong> on exactly one quantum across the three centred modes, conditional on the flag and the declared detector model.</p>' +
    more(
      'How the quantum test distinguishes equal mean signals',
      '<p>The second factorial moment counts ordered pairs. Its upper bound is ' +
        scale(one.factorial_second_millionths[1]) +
        ' for the heralded preparation. The coherent control has lower bound ' +
        scale(coherent.factorial_second_millionths[0]) +
        '. Negative statistical endpoints are retained in these intervals.</p>' +
        table(
          ['Launch', 'Mean quanta', 'Mean ordered pairs'],
          q.arms.map((arm, i) => [
            labels[i],
            ...['mean_quanta_millionths', 'factorial_second_millionths'].map((k) =>
              arm.inferred[k].map(scale).join(' to '),
            ),
          ]),
        ) +
        '<p>This simulation supplies quantization, the vacuum, controller and calibrated meter. These are ensemble bounds inferred from field measurements. They cannot be assigned to an individual pair above. <a href="particles-bosons.html#one-quantum">Experiment</a> · <a href="' +
        file('quantum') +
        '">Raw counts and bounds ↓</a></p>',
    ) +
    '<p><strong>Next detector</strong> · Split one released pulse between two independent counters. Compare coincidences at matched arrivals against a blank, a coherent pulse and a two-quantum control. Then resolve two transverse polarizations at fixed direction with a sensitive longitudinal control. Test charge response and propagation on the same signal. <a href="https://tsapps.nist.gov/publication/get_pdf.cfm?pub_id=904158#page=40">Two-detector method ↗</a></p>'
  );
}

function displayLinks(found, index) {
  const n = found.length;
  const show = found.map(({ id, profile: p, strict, nonzero, offsets }) => [
    '<a href="catalogue.html?run=level202-r7904&id=' +
      id +
      '">' +
      id +
      ' ↗</a><br>' +
      (shapes[p.shape] || p.shape),
    (nonzero.length ? 'Nonzero transfer' : strict.length ? 'Strict, zero transfer' : 'Address only') +
      '<br>' +
      offsets.map(owner).join(' '),
    p.class_id + ' · ' + bits(p.information_bits),
    p.edges + ' · ' + p.energy18 / 18,
    '<a href="#pattern/' +
      p.energy18 / 18 +
      '/' +
      p.readout_group +
      '">' +
      (receivers[p.readout_group] || p.readout_group) +
      '</a>',
  ]);
  const matched = n
    ? table(['Footprint and shape', 'Shared record', 'Class · bits', 'Seams · U', 'Booked weak record'], show)
    : '<p>No support address appears in the complete footprint index. A calibrated pulse can still elicit a response.</p>';
  return more(
    'Linked footprints · ' + n,
    matched +
      '<p>Of ' +
      fmt(index.summary.observers) +
      ' observers on the detector supports, ' +
      fmt(index.summary.linked) +
      ' have routes to ' +
      index.summary.footprints +
      ' complete footprints. A strict link requires both endpoints in the same footprint index entry. Address alone can include a booked receiver. This comparison cannot assign a source to a field signal.</p><p>U sums squared primary changes divided by 18 over the whole footprint with a zero reference. It omits material and binding contributions. Bits give the surprisal of its signed class among all 3,668,264 complete footprints. Weak signs come from separate bookings. Select a sign to compare other shapes with that U and receiver record.</p>',
  );
}
function pairs(d, all, counts, dossiers, index, [filter = 'live', ref, shot], query = '') {
  const linked = Object.fromEntries(
    Object.entries(dossiers.pairs).map(([id, r]) => [id, linkFootprints(r, index)]),
  );
  const filters = [
    ['live', 'Nonzero at opening'],
    ['all', 'Every eligible pair'],
    ['cancelled', 'Opposite transfers cancel'],
    ['shared', 'Transfer used more than once'],
    ['quiet', 'No nonzero transfer at opening'],
    ['none', 'No linked footprint'],
    ['address', 'Address links only'],
    ['multi', 'Strict links to multiple footprints'],
    ['weak', 'Linked strict repair with a Z record'],
    ...Object.entries(shapes)
      .filter(([k]) => Object.values(index.footprints).some((p) => p.shape === k))
      .map(([k, v]) => [k, v + ' · strict link']),
    ['singular', 'Nonzero with unresolved coefficients'],
    ['other', 'Only on a fresh shot'],
    ['silent', 'Silent for these repairs'],
    ['6', 'λ = 6'],
    ['7', 'λ = 7'],
    ['unequal', 'Different face areas'],
  ];
  if (!filters.some((a) => a[0] === filter)) return noMatch('pairs');
  const rows = all.filter(
    (p) =>
      ({
        live: p[6] !== 0,
        none: !linked[label(p)].length,
        address: !!linked[label(p)].length && !linked[label(p)].some((t) => t.strict.length),
        multi: linked[label(p)].filter((t) => t.strict.length).length > 1,
        weak: linked[label(p)].some((t) => t.strict.length && (t.profile.lower_z || t.profile.upper_z)),
        ...(Object.hasOwn(shapes, filter)
          ? { [filter]: linked[label(p)].some((t) => t.strict.length && t.profile.shape === filter) }
          : {}),
        cancelled: dossiers.pairs[label(p)].comparison.status === 'cancelled',
        shared: dossiers.pairs[label(p)].comparison.contributors.some((t) => t.also.length),
        quiet: dossiers.pairs[label(p)].comparison.status === 'quiet',
        singular: p[6] !== 0 && dossiers.pairs[label(p)].replay.fit === null,
        all: true,
        other: !p[6] && p[7].length > 1,
        silent: p[7].length === 1,
        6: p[2] === 6,
        7: p[2] === 7,
        unequal: p[4] !== p[5],
      })[filter] &&
      (!query ||
        label(p).includes(query) ||
        linked[label(p)].some((t) => String(t.id).includes(query)) ||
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
      [fmt(counts.spatial_rank), 'spatial directions'],
      ['233', 'nonzero in shot 0'],
      ['2', 'distinct rates'],
    ]) +
    '<p>These are detector comparisons. The 233 nonzero sums span ' +
    fmt(counts.active_groups) +
    ' groups of faces. A single transfer can register twice. The number of individual particles is unknown.</p>' +
    controls(
      select('pair-filter', 'Show', filters, filter),
      '<label>Face, observer or footprint<input id="find-pair" type="search" inputmode="numeric" placeholder="e.g. 1360103509" size="16"></label>',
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
    more(
      'How often is one reading counted twice?',
      '<p>Fourteen triples each add one redundant pair. Five triples and 222 isolated pairs have a nonzero signal. The active rows span ' +
        counts.active_row_rank +
        ' independent directions. The same transfer at offsets 1458965640 and 1458965688 contributes to ' +
        caseLink('7729378-7729391') +
        ' and ' +
        caseLink('7729378-7729392') +
        '. Both sums are +3. The third difference vanishes.</p><p>' +
        fmt(dossiers.observers) +
        ' observers participate in these comparisons. Of ' +
        counts.distinct_nonzero_strict_contacts +
        ' distinct nonzero contacts, ' +
        counts.repeated_sources.length +
        ' enter two sums. Normalizing by each nonzero opening leaves two simulated time profiles. <a href="#species">Compare candidate types ↗</a></p>',
    ) +
    sources('free_field', 'spectrum', 'pairs') +
    sources('free_field/rest_term', 'pair-counts', 'dossiers', 'footprint-links');
  el('find-pair').value = query;
  const change = (type, ref, k, id, q = '') => {
    pairs(d, all, counts, dossiers, index, [type, ref, k], q);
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
      'No supported pair matches these digits. Clear the search to see all pairs.';
    return;
  }
  const row = ref == null ? rows[0] : rows.find((r) => label(r) === ref);
  if (!row) return noMatch('pairs');
  const [a, b, l, m, ka, kb, x0, draws, edges] = row;
  const record = dossiers.pairs[label(row)];
  // Witnesses are ordered by opening sum. Shot zero identifies the archive.
  const draw = draws.find(([, k]) => String(k) === String(shot ?? 0));
  if (!draw) return noMatch('pairs');
  const [x, s] = draw;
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
    describePair(dossiers, record, s) +
    (edges.some((t) => t[8]) ?
      '<p><a href="#witness/all/' + record.id + '">Can quiet observers locate the neutral partner on shot 0?</a></p>' : '') +
    displayLinks(linked[record.id], index) +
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
    '<p><a href="#rest/all/' +
    label(row) +
    '">Test the rest term</a> · <a href="#flight/' +
    label(row) +
    '">Compare travelling and confined pulses</a></p>' +
    more(
      'Reconstruct shot 0 from ' + edges.length + ' endpoint comparisons',
      '<p>Each row is oriented from the first owner to the second. Each owner link opens the archived record. Multiply d by the displayed coefficient and add the contributions to obtain ' +
        x0 +
        '. These are the archived inputs even when a simulated shot is selected.</p>' +
        table(['Offset · port', 'Peer · port', 'd', 'Weight', 'Contribution'], signal),
    ) +
    '<p class="note">The list gives one witness shot per possible opening sum for this pair, with enrollment and strict repairs held fixed. The reading uses matched incoming fields and zero magnetic contrast. It is a comparison across local records. Delivery to observer 0 has not been established.</p>';
  el('save-pair').onclick = () => {
    const { pairs, ...header } = dossiers;
    downloadRecord(record.id, {
      ...header,
      method: root + 'free_field/rest_term',
      selectedShot: s,
      record,
      footprintLinks: {
        catalogue_sha256: index.catalogue_sha256,
        guide: index.guide,
        inputs: index.inputs,
        items: linked[record.id],
      },
    });
  };
  on('face-pair', (v) => change(filter, v, null, 'face-pair', query));
  on('selected-shot', (v) => change(filter, label(row), v, 'selected-shot', query));
}
function releaseLinks(row, journal) {
  return '<div class="sources note"><a href="' + row.source + '">Calculation and records ↗</a> · ' +
    '<a href="journal.html#' + journal + '">Journal</a> · <a download href="' +
    file('release-comparisons') + '">Four release comparisons ↓</a></div>';
}

function remoteLinks(row, journal) {
  return '<div class="sources note"><a href="' + row.source + '">Calculation and records ↗</a> · ' +
    '<a href="journal.html#' + journal + '">Journal</a> · <a download href="' +
    file('remote-readings') + '">Four follow-up tests ↓</a></div>';
}

function twoModeCount(row) {
  const { bounds, prediction } = row.coverage;
  const base = prediction.results.compensated;
  const pct = (v) => (v*100).toFixed(2) + '%';
  return '<h4>What if the receiver could collect two modes?</h4>' +
    '<p>Consider two particular patterns of the travelling field. Allow any amount of radiation in the other patterns. The distant readings limit what a proposed collector would find. This needs a separate calibration of the intensity of each of the 26 lines to ' +
    bounds.allowed_intensity_error + ' absolute error. The second column uses the readings and calibration. The third predicts the result from the launch.</p>' +
    table(['After release', 'Above', 'Prediction'], [
      ['At least one in the two modes',pct(bounds.nonempty_floor),pct(base.given_release.nonempty)],
      ['Exactly one in the two modes',pct(bounds.one_in_pair_floor),pct(base.given_release.one)],
      ['One and filter passes',pct(bounds.filter_success_floor),pct(base.given_release.filter_success)],
      ['Bell overlap after filtering',bounds.bell_overlap_floor.toFixed(4),base.bell_given_filter_success.toFixed(5)]
    ]) +
    '<p>These fractions use only releases that passed both original checks with phase correction. The collector must count one quantum without recording which of the two modes carried it. It would then compare three pairs of signs with the reference. A perfect match scores one. A measure-and-replace device can reach half.</p>' +
    table(['Launch model', 'Passes per million starts', 'Bell overlap'],
      [['compensated','Corrected'],['uncompensated','Uncorrected'],['marked','Position recorded']].map(([key,label]) => {
        const p = prediction.results[key];
        return [label, (p.per_prepared_triple.filter_success * 1e6).toFixed(2), p.bell_given_filter_success.toFixed(5)];
      })) +
    '<p>These are predictions for extra equipment. The original observers only measured the electric signal and reference on matched copies. <a href="' + row.source + '/coverage">Proof and collector controls ↗</a></p>';
}

function distantReport(row) {
  const { receiver: r, banks, two_setting: cal, counterfeit } = row;
  return more('Can a distant pair hear the phase?',
    '<p>On fresh Level 1 copies, keep exactly one of the three moves without recording which one. Keep a reference to its phase. After one record, undo the openings. Count every attempt where all three contacts return blank. All original charges are home before the receivers start. With phase correction just <strong>' +
    (100 * banks.compensated.total).toFixed(5) + '%</strong> of prepared triples pass both selections.</p>' +
    '<p>Observers ' + r.owners.join(' and ') + ' are ' + r.distance +
    ' contacts from the nearest launch address. They square their electric reading after subtracting the steady background and compare it to a sign at the source. Each copy supplies one comparison. The ' +
    fmt(r.settings) + ' appointments span ' + fmt(r.first) + ' to ' + fmt(r.last) + ' local records. A device that only reads the input and sends a replacement can score at most zero on this test.</p>' +
    table(['Preparation', 'One quantum on success', 'Distant score', 'Lower bound'],
      [['compensated','Phase corrected'],['raw','Uncorrected'],['marked','Position recorded'],['uniform','No reference tag']].map(([key,label]) => {
        const b = banks[key];
        return [label, b.one.toFixed(6), b.witness?.toFixed(8) ?? 'Untested', b.lower?.toFixed(7) ?? 'Untested'];
      })) +
    '<p>The quantum fraction comes from the source calculation. The distant score uses the receiver readings and a trusted reference. It needs identical preparations, no other shared entanglement, calibrated frequencies to ' +
    r.phase_error + ' radian per record and moment error at most ' + r.moment_error +
    ' in the stated units. These are simulated expectations. A field prepared with the same correlations would pass. A travelling material charge remains unverified.</p>' +
    twoModeCount(row) +
    '<h4>Why check two settings?</h4><p>In a separate calibration on 1–3, an altered background and ' +
    counterfeit.scale + ' times the gain give ' + counterfeit.contrast.toFixed(6) +
    ' contrast. That clears the one-count threshold of 0.99142. Two settings at right angles remove the unknown stable phase. Allowing ' + cal.error +
    ' error in their combined length gives a recoverable overlap above ' + cal.retention_floor +
    ' at every wait with both other charge reports, the specified vacuum and suitable corrections for that wait.</p>' +
    remoteLinks(row, 'charge-release'));
}

function deliveredSplit(row) {
  return more('Can the same launch reach a silent split?',
    '<p>On separate Level 1 copies disclose all nine charges. Keep the outside probe at 7. Exchange 37 with 78 and 6 with 20. Wait ' +
    fmt(row.wait) + ' field updates, then deliver the middle group to ' + row.detectors.groups[1].join(', ') +
    '. Three of 81 neutral records succeed. The overall share including preparation is ' + row.overall +
    '. The routes have different final holdings from the two separately prepared examples with the probe at 0.</p>' +
    table(['Record', 'Exchanges', 'Peak change after a move ≤', 'Last change without wait ≥'],
      row.routes.map((r) => [r.record, r.bookings, (Math.ceil(r.peak_upper*1e5)/1e5).toFixed(5), (Math.floor(r.instant_lower*1e5)/1e5).toFixed(5)])) +
    '<p>Every move costs less in total field work than that copy had at launch. No positive record qualifies with these destinations and the final transfer between two updates. The delay was chosen by search. Reading out the charges destroys interference. This tests guided separation with controller work excluded.</p>' +
    '<p>All ' + row.detectors.contrasts + ' local comparisons across the split stay silent. The other two groups still hear one another at ' +
    row.detectors.active.first + ' per unit pulse after one update. Allowing an outside path from 12 to 19 restores a signal.</p>' +
    remoteLinks(row, 'silent-exit'));
}

function sameNine(row, i) {
  const l = row.layouts[i];
  const bound = row.floors.layouts[i];
  const interval = (v) => v.map((x) => x.toFixed(8)).join(' to ');
  return more('Can we subtract the outside charge?',
    '<p>On Level 202 layout ' + l.name +
    ', compare all pairs inside the same nine on matched copies. Use each pair of charge readings together before averaging. After removing circulating radiation and the companion contribution, the internal interaction costs more for neutral than positive by <strong>' +
    interval(l.gradient_pair_N_minus_P) + '</strong> field work units. Multiplying separate charge averages gives ' + interval(l.means_control) + ' and misses this interval.</p>' +
    table(['Outside probe', 'Whole gradient, neutral minus positive'],
      l.probes.map((p,k) => [['Original','Opposite','Near'][k], interval(p.gradient_N_minus_P)])) +
    '<p>The whole field including the companion gives the opposite sign on both layouts. The bounds allow unknown connections outside the ' +
    fmt(row.component) + ' surveyed owners. A common change in how we divide mean work between the nine and their companion reverses the inferred mass order while preserving every reading. The signed interaction alone cannot weigh an isolated group.</p>' +
    '<h4>What if more neighbours report?</h4><p>Compare the minimum field work consistent with the readings. At zero distance only the nine sites report. Each extra ring adds their neighbours. For each charge record, allow the cheapest of three or eight return sites. The entries are the difference between two lower bounds, neutral minus positive.</p>' +
    table(['Rings', 'Observers', 'Three sites', 'Eight sites'],
      bound.owners.map((n,k) => [k, n, bound.gap_three[k].toFixed(5), bound.gap_eight[k].toFixed(5)])) +
    '<h4>When is the return site chosen?</h4><p>Keep all five rings. Compare one site chosen for the whole experiment with a fresh choice for each disclosed charge record. The fourth site is the vacant address of observer ' + bound.fourth_owner + '.</p>' +
    table(['Sites offered', 'One fixed site', 'Choose per record'],
      bound.fixed.map((c) => [c.count, c.fixed.toFixed(5), c.conditional.toFixed(5)])) +
    '<p>At the fourth site a separate clock comparison on simulated copies gives <strong>' + bound.fourth_clock +
    '</strong> for the whole opening, neutral minus positive. Even choosing the cheapest opening on each record from four sites leaves ' +
    bound.fixed[1].best_conditional_clock +
    '. A difference between two lower bounds cannot determine the difference between actual costs. No adaptive controller ran on these copies.</p>' +
    remoteLinks(row, 'common-reference'));
}

function freeClock(row) {
  const k = row.rates_per_record.indexOf('1/36');
  return more('Does the free beat set the response scale?',
    '<p>On a different Level 4 preparation the clock at ' + row.owners.join('–') + ' advances by 1/36 radian per record. A single visit costs the same at all ' +
    row.slots + ' start positions. Insert two booked swaps 128 records apart. Move them together while preserving the return measured without a visit across the four schedules.</p>' +
    table(['Records to first swap', 'Response at 1/36', 'Half point per record'],
      row.comparisons.map((c) => [c.after ?? 'No swaps', c.normalized_response[k].toFixed(5), c.half_per_record?.toFixed(7) ?? 'None'])) +
    '<p>The half point shifts fivefold. The reader distinguishes one visit from two. Without swaps the accumulated phase measures total exposure alone. This timing effect leaves the physical size and the intrinsic coupling open.</p>' +
    remoteLinks(row, 'free-scale'));
}

function referenceTests(free) {
  const {levels,rates,error}=free.reference;
  const low=f=>(Math.floor(1e5*Math.min(...levels.map(f)))/1000).toFixed(3)+'%';
  const high=f=>(Math.ceil(1e5*Math.max(...levels.map(f)))/1000).toFixed(3)+'%';
  const arms=levels.flatMap(x=>x.sharp_histories);
  return more('Can two launches check each other without a reference wave?',
    '<p>Prepare two independent copies of the same launch. Mix their signals when both are flagged. Four yes or no detectors record which outputs click. Test each input alone too. With both clocks showing the same age, all '+fmt(rates.nonbridge)+' launching contacts give at least <strong>'+
    low(x=>x.pair.matched.any_phase.min_low)+'</strong> probability of exactly one quantum in a common packet and none elsewhere. No waveform or relative phase setting is needed.</p>'+
    '<p>Two stopped copies would also agree. Launch one copy 13 local records earlier. The squared overlap of the two inferred directions now falls to at most <strong>'+
    high(x=>x.pair[13].any_phase.max_principal_directions_squared)+'</strong>. A one-record difference is inconclusive. Copying which path the charge took leaves at most '+
    high(x=>x.pair.controls_upper.marked)+' in the calibrated packet.</p>'+
    '<p>A separate receiver builds its own reference from '+fmt(Math.min(...arms))+' to '+fmt(Math.max(...arms))+
    ' definite charge paths and needs phase control. It gives at least '+low(x=>x.sharp.matched.low[0])+
    ' at equal ages. These simulations assume calibrated mixing, complete detection and error at most '+error+
    ' per distribution or dark probability. Including failed contacts, two simultaneous flags average only '+
    (1e6*rates.two_independent_flags_mean).toFixed(3)+' per million attempts.</p>'+
    freeTestLinks(free,'reference','paired-receiver'));
}

function radiationTests(free) {
  const {match:m,spectrum:s,supply:u}=free;
  const miss=s.examples.at(-1), n=u.necessary_to_exceed_seven;
  const [a,b]=u.any_single_gap.score_ceiling.split('/').map(Number);
  const probe=m.appointments.find(x=>x.n===150);
  return more('Can radiation pay the price of a charge move?',
    '<p>On Level 1 the stationary prices are rational. No combination of changes in the '+free.lines.k.length+
    ' radiation counts can supply a nonzero rational difference exactly. Trying to pay 1/18 with '+miss.quanta+
    ' quanta on each side can miss by just '+(Math.abs(Number(miss.mismatch_floor_1e20))/1e20).toExponential(3)+
    '. A meter accurate to one millionth could miss that difference.</p>'+
    '<p>Two separate four-contact changes can balance each other. This works on '+m.records.length+
    ' of the 810 neutral OW-14 assignments. Compare moving early with moving late. After '+probe.n+
    ' local records a simulated phase probe gives '+probe.take[1].toFixed(6)+' and '+probe.give[1].toFixed(6)+
    ' for the two changes separately. Together it reads '+probe.joint[1].toFixed(5)+
    ', just as if neither happened. The charge reports distinguish them. A controller books the exchanges. Ordinary release leaves both groups in place.</p>'+
    '<p>For the positive OW-13 split ending at holder '+u.end[8]+', a two-level store with gap '+u.external_gap+
    ' leaves '+u.unchanged_ladder.length+' possible outputs and caps the exchange score at '+u.score_ceiling+
    '. Even retuning the gap gives at most '+(a/b).toFixed(3)+'. Beating seven needs at least '+n.distinct_gaps+
    ' distinct positive energy gaps among at least '+n.distinct_levels+
    ' levels. These bounds assume exact total work conservation through delivery. Free binding remains open.</p>'+
    freeTestLinks(free,'match','radiation-price'));
}

function equalReturn(free) {
  const m=free.mass, [a,b]=m.ports, rows=m.records_x1e9;
  const show=x=>(x>0?'+':'')+(x/1e9).toFixed(6);
  return more('Can the outside partner have one fixed price?',
    '<p>On Level 1, compare neutral and positive groups of nine. Give the four outside contacts the same total cost on each trial. Swap two balancing charges and average both readings to remove their contribution. Route the return through holder '+
    b+' instead of '+a+'. A fixed extra price for the return would shift both families the same way.</p>'+
    table(['Preparation','Positive price via '+a,'Via '+b,'Change'],
      rows.map(r=>['OW-'+r.preparation,...r.positive_with_return.map(x=>(x/1e9).toFixed(6)),show(r.positive_port_shift)]))+
    '<p>The signs disagree. After accounting for the interaction, assigning 0.1 or 0.9 to the return at '+a+
    ' reproduces the very same totals. At full duty the neutral price minus the inferred positive price becomes '+
    rows[1].assigned_neutral_minus_positive.map(show).join(' or ')+
    '. These stationary calculations leave both orders of isolated rest mass possible.</p>'+
    freeTestLinks(free,'mass','equal-return'));
}

function threeOpenings(free) {
  const x=free.response, first=x.joint[0];
  const ppm=Math.ceil(1e8*Math.max(...x.registered.relative_to_static))/100;
  return more('Can three openings stay linked when two local signals fade?',
    '<p>Release the Level 1 pairs '+x.contacts.map(c=>c.join('–')).join(', ')+
    ' together. After '+first.wait+' local records the first two interference signals have strengths '+
    first.local_visibility.slice(0,2).map(z=>z.toFixed(6)).join(' and ')+
    '. Compare each group’s phase with the other two locations on fresh copies. The agreement beats every mixture where one group is separate on each trial.</p>'+
    table(['Local records','Joint fidelity at least','Separate limit','Copy third location'],
      x.joint.map(r=>[r.wait,(Math.floor(r.fidelity_lower*1e5)/1e5).toFixed(5),
        (Math.ceil(r.biseparable_upper*1e5)/1e5).toFixed(5),r.copied_third_score.toFixed(5)]))+
    '<p>Copying the third location destroys the evidence. Does a new interaction appear near the charge frequencies? Over '+
    x.filter_waits+' waits the bound in the band '+x.low_band.join(' to ')+' radians per record is '+ppm.toFixed(2)+
    ' parts per million of each static coupling. Two inserted responses can cancel between groups yet still register locally.</p>'+
    '<p>These are simulations with calibrated phase measurements. The band test assumes a positive spectral response and probability errors at most '+
    x.eps_per_probability.toExponential(0)+'. The comparison leaves the onset of a changing coupling unresolved.</p>'+
    freeTestLinks(free,'response','three-openings'));
}

function oneContact(free) {
  const r=free.local;
  const source=r.records.map(t=>t.owners.join('–')+' ('+t.distance+' contacts, '+(100*t.flag).toFixed(4)+'% flagged)').join(', ');
  const stop=r.waits.indexOf(13);
  const ties=r.records[0].equivalent_contacts.map(p=>p.join('–')).join(', ');
  return more('Can one distant contact count the travelling packet?',
    '<p>On fresh simulated copies, '+r.receiver.join(' and ')+' compare their shared contact. The sources and their success rates are '+
    source+'. Failed launches count against the rate. Each successful test uses '+r.slots.length+' pulses through '+fmt(r.slots.at(-1))+
    ' further records after a wait of '+r.waits.map(fmt).join(', ')+'. The two averages require separate copies.</p>'+
    '<p>Across all settings the probability of just one quantum in the expected packet with no other radiation is at least <strong>'+
    (Math.floor(10000*Math.min(...r.records.map(t=>t.lower)))/100).toFixed(2)+'%</strong>. A stop for 13 records gives at most '+
    (Math.ceil(10000*Math.max(...r.records.map(t=>t.missed_wait_upper[stop])))/100).toFixed(2)+
    '%. Missing a single record is inconclusive. These readings leave '+ties+' tied. Keep the source report.</p>'+
    '<p>The estimate requires accurate pulse calibration. A conservative 99% sampling plan needs '+fmt(r.per_bank_99)+
    ' successful copies per setting and sign. This is a simulated bound. The source charge stays home.</p>'+
    freeTestLinks(free,'local','local-flight'));
}

function intactLocation(free) {
  const {neutral:n,positive:p,permission:b}=free.intact;
  const test=b.readers.charge.first;
  const responses=test.accept.map(x=>x.reply.join(', ')+' for 38–'+x.donor).join(' or ');
  return more('Can the nine keep their joint signal elsewhere?',
    '<p>For the two uniform launches the original holders score above 7.999999 of eight. On this sphere, another nine score at most <strong>'+
    n.changed_score_upper+'</strong> even when still connected. This assumes the same stocks, exact energy conservation and no outside work. It can also happen if the group is pinned.</p>'+
    '<p>A relocated group scoring seven needs charge reports outside the admitted patterns on at least '+
    (n.outside_per_million_at_seven/10000).toFixed(4)+'% of neutral or '+(p.outside_per_million_at_seven/10000).toFixed(4)+
    '% of positive trials. A sharp split that loses the joint signal is still possible.</p>'+
    '<p>On a separate path preparation, read holders '+test.holders.join(', ')+'. Of '+b.launch_count+' assignments, '+b.evidence.length+
    ' support balanced work. The two replies in thirds are '+responses+'. Charge alone ties 48 with 405 and 129 with 414. Six holders reading charge and occupancy distinguish all six.</p>'+
    '<p>Ordinary release changes neither sum. Book both moves and holders 11 and 38 record +4 and +3, although the joint clock reads idle. A fresh permission can reach 11 by the route '+
    b.permission_path.join(' → ')+'. This is a message path. It supplies no work.</p>'+freeTestLinks(free,'intact','intact-release'));
}

function twoStandards(free) {
  const x=free.recoil;
  const gap=w=>x.positive_minus_neutral.find(v=>v.weight_X_16===w).gaps_x1e9.slice(1).map(n=>(n/1e9).toFixed(6)).join(' and ');
  return more('Can the standard change which group looks heavier?',
    '<p>Use the same nine and the same return. At full and half exposure the positive group minus the neutral one gives <strong>'+
    gap(16)+'</strong> against the reference at '+x.X.join(', ')+'. Move one reference colour to '+x.Y[2]+
    '. The two assigned differences become <strong>'+gap(0)+'</strong>.</p>'+
    '<p>Moving the nine still costs '+x.positive_shift_x1e9.map(n=>(n/1e9).toFixed(6)).join(' and ')+
    ' on the field comparison in both accounts. Both agree on the whole bill. This does not tell observers which group has the greater rest mass.</p>'+
    freeTestLinks(free,'recoil','recoil-reference'));
}

function lowestPrice(free) {
  const [a,b]=free.edge.banks;
  const rates=a.rows.filter(x=>[64,67].includes(x.site)).map(x=>x.site+' gives '+Number(x.swap_ratio).toFixed(5)+' times the calibrated change').join(', ');
  return more('Why does the lowest work reading jump?',
    '<p>Try '+a.rows.length+' visitor sites with the return charge at '+a.return_site+'. The cheapest charge pattern switches at '+
    a.switched.join(', ')+'. Select that reading and reverse the exchange at 10–11. After allowing for the direct response, '+
    rates+'.</p><p>Move the return charge to '+b.return_site+' and the switch count falls to '+b.switched.length+
    '. Keeping each charge pattern fixed or averaging all starting reports for the reverse exchange recovers one strength. Adjusting which outcome counts can imitate a change in coupling.</p>'+
    freeTestLinks(free,'edge','charged-edge'));
}

function launchDirection(free) {
  const r=free.resolve;
  const ties=free.local.records[0].equivalent_contacts.map(p=>p.join('–')).join(', ');
  return more('Which end sent the packet?',
    '<p>Radiation alone ties '+ties+'. On fresh simulated launches fix the balancing charges at '+r.guards.join(', ')+
    '. Only '+(100*r.rate_stay).toFixed(5)+'% of attempts give the required flag. On these stays the chance of exactly the predicted quantum and no other radiation is at least <strong>'+
    (Math.floor(1e4*r.corrected_packet_lower)/100).toFixed(2)+'%</strong>.</p>'+
    '<p>After recording the packet sign, '+r.listener.join(' and ')+' take two yes-or-no readings of the steady charge background. The source then exchanges its stocks on schedule. One further reading distinguishes all '+
    r.bits.length+' ordered launches. The chance of a wrong label is below '+(Math.ceil(1e5*r.wrong_label_upper)/1000).toFixed(3)+
    '%. That label uses the extra exchange. The packet estimate uses many copies.</p>'+
    '<p>Allow different balancing charges and '+r.collision.map(x=>x.source.join(' → ')+' with '+x.guards.join(', ')).join(' and ')+
    ' give the same readings. Retain both alternatives unless another record identifies the charges.</p>'+freeTestLinks(free,'resolve','source-resolve'));
}

function movedTogether(free) {
  const m=free.motion;
  const pair=f=>['neutral','positive'].map(k=>f(m[k].together,free.mixed[k],k)).join(' and ');
  const percent=n=>(n/1e4).toFixed(4)+'%';
  return more('Can all nine move together below the separation price?',
    '<p>Compare neutral first, then positive. A controller moves every tagged stock. The connected groups occupy '+pair(t=>t.changed_sites)+
    ' new sites. The joint score stays above 7.999999 out of eight. The upper bounds on final mean field work are '+
    pair(t=>(Math.ceil(1e9*t.released_upper/m.unit)/1e9).toFixed(9))+'. If every copy splits at this average score, mean work is at least '+
    pair((t,x,k)=>(Math.floor(1e9*m.floor[k]/m.unit)/1e9).toFixed(9))+'.</p>'+
    '<p>The controller books '+pair(t=>fmt(t.circulation_swaps))+' correction exchanges. After the first correction alone, mean transverse work exceeds <strong>'+
    pair(t=>fmt(t.first_transverse_whole_units))+'</strong>. The comparison assumes the apparatus can take that work back.</p>'+
    '<p>Allow a mean increase of '+m.budget+' by the end. Randomly split some trials and leave the rest untouched. The achievable fractions are <strong>'+
    pair((t,x)=>percent(x.achievable_ppm))+'</strong>. Counting failures as lost groups gives upper bounds of '+
    pair((t,x)=>percent(x.cases.budget.upper_ppm))+'. Without a mean increase the limits fall to '+
    pair((t,x)=>percent(x.cases.zero_deposit.upper_ppm))+'. These limits require the joint signal. They give no spontaneous breakup rate.</p>'+
    freeTestLinks(free,'motion','common-motion'));
}

function jointWork(free) {
  const {scan:q,binary:b}=free.joint;
  return more('What does a round trip reveal about the three groups?',
    '<p>On simulated copies, move the groups out and back. Subtract each change that one group can explain alone. Across '+
    fmt(q.strata)+' comparisons on '+fmt(q.paths)+' routes the remaining work varies more for the neutral nine. The simple mean costs more for positive on '+
    fmt(q.means[0].positive_costs_more)+' routes at full exposure.</p>'+
    '<p>Seven yes-or-no probabilities predict an eighth of <strong>'+(b.forecast_x1e10/1e10).toFixed(6)+
    '</strong>. Independent contributions would give '+(b.independent_x1e10/1e10).toFixed(6)+
    '. This tests how the groups respond together to a scheduled push. It leaves their free recoil and rest masses open.</p>'+
    freeTestLinks(free,'joint','common-response'));
}

function staggeredPhase(free) {
  const s=free.scale;
  const a=s.measured_angle_six[2];
  return more('What changes when one pair reads a record later?',
    '<p>On matched copies, compare 10–11 and 25–66 at six records. Reading together hides the phase. Read the second pair one record later and the simulated phase is '+
    a.toFixed(6)+' radians. Reverse the order and it is +'+(-a).toFixed(6)+' radians.</p>'+
    '<p>Two comparisons each recover relative strength one across '+s.lines.length+' travelling frequencies. Insert a strength rising from '+
    s.lines[0][5].toFixed(3)+' to '+s.lines.at(-1)[5].toFixed(3)+
    ' and the same detector recovers the rise. At a sign error of one in ten billion the gain error is bounded by '+
    s.gain_error_if_sign_error_1e_10+'. A change confined to stationary prices can escape. No threshold for changing strength follows.</p>'+
    freeTestLinks(free,'scale','scale-response'));
}

function blindOrigin(free) {
  const b=free.blind;
  const links=b.ports.map(p=>p.join('–'));
  return more('Can observers locate the launch without knowing the balancing charges?',
    '<p>Repeat one hidden launch along '+b.path.join('–')+' in the simulation. The balancing charges can move between trials. At '+links[0]+
    ', accompanying radiation gives a mean sign of +'+b.odd.forward[0].toFixed(6)+' in the forward direction and '+b.odd.reverse[0].toFixed(6)+
    ' in reverse. The packet count alone misses the direction.</p>'+
    '<p>Only '+(100*b.launch_rate).toFixed(5)+'% of attempts give the launch flag. With the stated calibration, <strong>'+
    fmt(b.odd.successful_trials)+'</strong> independent flagged trials suffice to bound the direction error by 1%. This is a sample requirement.</p>'+
    '<p>To locate the contact, add steady electric readings at '+links.slice(1).join(', ')+'. Errors up to '+b.error.toFixed(3)+
    ' per reading still separate the contacts across '+fmt(b.menu.ordered)+' possible preparations once the direction is known. No later source exchange is needed. Restrict all links to endpoints outside the launch region and '+
    fmt(b.menu.fully_remote_ties)+' ties remain.</p>'+freeTestLinks(free,'blind','blind-origin'));
}

function releaseStandard(free) {
  const s=free.standard;
  const value=x=>{const [n,d=1]=x.split('/');return Number(n)/Number(d);};
  const fourth=s.readings.find(r=>r.wait===4);
  return more('Does a pulse that reaches the nine make them recoil?',
    '<p>Send a pulse around a separate circuit of '+(s.circuit.length-1)+' contacts. On fresh simulated copies, observers '+s.pair.join(' and ')+
    ' can read all '+s.phase_hankel.size+' moving field components by varying the wait. For an exchange of four thirds of a unit charge, phases at counts 3 and 5 predict a work change of <strong>+'+
    value(fourth.work4).toFixed(6)+'</strong> at count 4. Ignoring the magnetic correction would give +'+(value(fourth.raw)*4/9).toFixed(6)+'.</p>'+
    '<p>Across exchanges that change charge, the mean squared phase responses of neutral and positive groups are in the ratio '+
    s.neutral.mean_square_nonzero+' to '+s.positive.mean_square_nonzero+'. Matching the exchanged charges removes the difference. Averaging over opposite pulses leaves the whole added '+
    s.even_work+' work unit in the field. The nine stocks stay in place until the detector acts. Their free recoil and mass order remain open.</p>'+
    freeTestLinks(free,'standard','release-standard'));
}

function chargedStandard(free) {
  const s=free.charged;
  const price=s.standard_prices['1'][0];
  const [num,den]=s.resistance.split('/').map(Number);
  const next=(3+num/den)/18;
  const example=k=>s.reports[s.analysis.examples[k]];
  const change=r=>r[2]+' → '+r[3]+' gives '+(r[4]>r[6]?'+':'')+((r[4]-r[6])/s.unit).toFixed(9);
  return more('When does the cheapest local charge become visible outside?',
    '<p>On the simulated chart, the lowest steady field work for a balanced pattern with local charge is '+price+
    '. At any of '+s.first_centers.length+' centres, three neighbours balance one negative charge. A visitor exchanging places outside those four sees no change in cost.</p>'+
    '<p>Move one balancing colour by one link in the next cheapest pattern. The work rises to <strong>'+next.toFixed(12)+
    '</strong>. Compare the visitor’s original bill minus the new one. The exchange '+change(example('displaced'))+' and the separate check at '+change(example('holdout'))+'.</p>'+
    '<p>Moving a charge changes the field profile. Across '+s.analysis.lines+' spatial scales, an extra cost fixed by the charge inventory remains invisible to all '+
    s.reports.length+' bill differences. These thresholds measure balanced preparations. They leave the lightest charged mass and any change of interaction strength with scale open.</p>'+
    freeTestLinks(free,'charged','charged-standard'));
}

function boundedDrive(free) {
  const b=free.drive;
  const pair=f=>['neutral','positive'].map(k=>f(b[k])).join(' and ');
  const range=t=>fmt(t.lower)+'–'+fmt(t.upper);
  return more('Can a finite supply pay for every exchange?',
    '<p>Compare neutral first, then positive. On matched simulated copies, stop after any one of the '+
    pair(x=>fmt(x.together.bookings))+' exchanges. Placing corrections before and after the move gives peak mean field work of <strong>'+
    pair(x=>range(x.together.mean))+'</strong>. The earlier schedule exceeded 572,000 units in its first correction.</p>'+
    '<p>Separate the groups instead. The peaks fall to '+pair(x=>range(x.apart.mean))+
    ', yet the final cost rises. Only the intact routes stay within the mean increase of 1/150 if everyone follows the chosen route. All four keep a joint score above 7.999999 of eight.</p>'+
    '<p>With random control and the same average allowance, at least '+pair(x=>(x.split_ppm/1e4).toFixed(4)+'%')+
    ' of trials can split. Both the supply and the schedule are external. Initial supply energy stays below '+fmt(b.store.initial_upper)+
    ' units. Exact tuning and roughly 3.63 × 10<sup>146</sup> labels are required by this design. Turning off bookings leaves the nine in place.</p>'+
    freeTestLinks(free,'drive','bounded-drive'));
}

function passiveOrigin(free) {
  const p=free.passive;
  const lower=x=>(Math.floor(x*1e4)/100).toFixed(2)+'%';
  const upper=x=>(Math.ceil(x*1e4)/100).toFixed(2)+'%';
  const stop=p.waits.indexOf(13);
  return more('Can an ordinary opening launch a clean packet?',
    '<p>In the simulation, try '+p.records.map(r=>r.owners.join('–')).join(', ')+
    ' separately. Opening alone gives less than '+upper(Math.max(...p.records.map(r=>r.unclosed_any_one)))+
    ' chance of one quantum per attempt. On matched copies calibrate a phase, then undo the opening after one comparison. The lowest guaranteed release rate is '+
    (Math.floor(Math.min(...p.records.map(r=>r.rate_min))*1e7)/1e5).toFixed(5)+'%.</p>'+
    '<p>On flagged launches, observers '+p.receiver.join(' and ')+' infer at least <strong>'+
    lower(Math.min(...p.records.map(r=>r.packet_lower)))+
    '</strong> probability of one quantum in the predicted packet and none elsewhere. This covers '+fmt(p.records[0].placements)+
    ' fixed placements of the balancing charges per contact. Stop the field for 13 records and the upper bound falls to '+
    upper(Math.max(...p.records.map(r=>r.frozen_upper[stop])))+'. The return and the selection of a release still require apparatus.</p>'+
    freeTestLinks(free,'passive','passive-origin'));
}

function clockOrigin(free) {
  const c=free.clockOrigin;
  const nine=c.port9.clock;
  const signed=x=>(x>0?'+':'')+x.toFixed(6);
  return more('Can nine clocks put both preparations on one scale?',
    '<p>Keep the same nine holders and compare the neutral and positive groups together with their companion. With the companion at 9, shifting the clock at 7 changes the simulated mean work difference from '+
    signed(nine.reference.raw_mean)+' to '+signed(nine.one_site.raw_mean)+
    '. Calibrating '+c.standards.length+' contacts restores <strong>'+signed(nine.one_site.corrected_mean)+
    '</strong> across '+c.port9.bridges+' matched conversions. Moving the companion to 7 and exchanging the two holders’ roles gives '+
    signed(c.port7.clock.reference.corrected_mean)+'.</p>'+
    '<p>Add a cost that depends on the two charges at 6 and 7 together. The calibration readings stay fixed, yet the first comparison now gives '+
    signed(nine.pair_control)+'. A common extra price per signed charge cancels with the companion in every test. The mass order of the groups alone remains open.</p>'+
    freeTestLinks(free,'clockOrigin','common-origin'));
}

function chargeOrigin(free) {
  const s=free.chargeOrigin;
  const c=s.calibration;
  const target=c.covered.find(r=>r.center===10);
  const h=s.comparisons.find(r=>r.records===113);
  return more('Can observers measure the price of one charged source?',
    '<p>Compare three simulated exchanges from 10 to '+target.tip_and_reference.map(p=>p[0]).join(', ')+
    ' on separate copies. Each costs '+c.common_bill+'. If the field bill adds across links, these readings give <strong>'+
    c.native_total+'</strong> for a charge balanced by its three neighbours. The test works at '+c.covered.length+
    ' centres. An extra cost per colour leaves every exchange unchanged while raising the total to '+c.contact_actual+'.</p>'+
    '<p>A proposed detector would have to switch coherently between the balanced source and an uncharged preparation. With no compensating rest cost it predicts probabilities '+
    h.supplied_native[0].toFixed(9)+' and '+h.supplied_contact[0].toFixed(9)+' after '+h.records+
    ' records. Leave a perfect record of which preparation was used and both give '+h.uncleared[0].toFixed(1)+
    '. This detector needs extra apparatus. The price of an isolated particle remains unknown.</p>'+
    freeTestLinks(free,'chargeOrigin','charge-origin'));
}

function freeInteraction(free) {
  const r=free.interaction, x=free.basis, f=free.flavours;
  const n=f.alternative.ordered.rank + 2*f.alternative.symmetric.rank;
  const data=['neutral','positive'].flatMap(key=>['launch','together','apart'].map(route=>{
    const caseData=r[key][route];
    return [key+' · '+route,caseData.decoded.join(', '),caseData.connected?'Yes':'No',
      caseData.coarse, (caseData.prediction_pp12/r.unit).toFixed(6)];
  }));
  return more('Can three phase comparisons locate all nine holders?',
    '<p>Let each group wait freely, then compare how a second group changes the timing of interference. In these simulations an analyst gets three signed differences and the slot labels. The instrument knows the addresses, the analyst does not. With absolute error below 0.0000001 in the calibrated units, only one placement fits each record.</p>'+
    table(['Preparation','Nine recovered addresses','Connected?','Coarse matches','Fourth prediction'],data)+
    '<p>Widen the search from 0.0000002 to 0.000002 around the predicted values. Every extra match breaks up at least one triple. A separate check of those triples resolves the ties. Even the two split preparations have a signal. Both moves use a controller.</p>'+
    '<p>Regroup the same nine to expose a cost at 6 and 7 together. A phase of '+x.readings[0].phase.toFixed(6)+' becomes '+
    x.control.with_interaction.toFixed(6)+' radians. Testing both weak readings gives <strong>'+n+
    ' independent comparisons</strong>. Changing the last grouping removes a one-third-turn ambiguity. A price for each holder separately still cancels.</p>'+
    freeTestLinks(free,'interaction','free-interaction'));
}


function sourceCopies(free) {
  const s=free.selection;
  const r=s.records.find(x=>x.n===13);
  const last=s.records[s.records.length-1];
  return more('Can two copies test persistence without selecting launches?',
    '<p>Open '+s.contacts.map(c=>c.join('–')).join(', ')+
    ' together on two simulated copies. Reset the sources and keep every outcome. Exactly one quantum occurs on '+
    (100*s.one).toFixed(4)+'% of attempts per copy. Compare the radiation and the retained source bits together. The signed score stays at <strong>'+
    last.matched[0].toFixed(8)+'</strong> for equal waits through '+fmt(last.n)+' local records.</p>'+
    '<p>Let just one copy advance by '+r.n+' records. The score falls to '+r.joint.toFixed(8)+
    ', as predicted from the frequencies. Even with equal waits, leaving an extra permanent record of which sources moved cuts the initial score to '+
    s.marked.joint.toFixed(8)+'. The reset and the two-copy detector still require apparatus.</p>'+
    freeTestLinks(free,'selection','selection-free'));
}

function pairedMass(free) {
  const p=free.paired;
  const a=p.layouts['9'];
  const signed=band=>(band[0]>0?'+':'')+(band[0]/p.unit).toFixed(6);
  const lower=band=>(Math.floor(band[0]*1e6/p.unit)/1e6).toFixed(6);
  return more('Can opposite charges remove the price of a companion?',
    '<p>Give each of the nine slots a partner made of four holders. Outside its region the partner gives the opposite electric reading. In layout 9, compare the neutral pair’s field work with the charged pair’s. The difference is '+
    signed(a.matched.whole)+' for matched patterns. Rearrange the partners while keeping all '+a.neutral.least_perm.length+
    ' patterns equally common and the difference can reach '+signed(a.least.whole)+'.</p>'+
    '<p>Correct for the local field shift on each partner’s three links. The neutral pair now costs at least <strong>'+
    lower(a.least.corrected)+'</strong> more for every pairing, and at least '+lower(p.layouts['7'].least.corrected)+
    ' more in layout 7. The interaction between the two sides remains. Opposite exterior readings alone do not establish equal rest masses.</p>'+
    freeTestLinks(free,'paired','paired-mass'));
}

function freeResponse(free) {
  const s=free.responseFree;
  const c=s.readings.find(x=>x.owners[0]===10);
  const t=c.tests;
  const pct=x=>(100*x/s.unit).toFixed(4)+'%';
  return more('Can a charged opening absorb a passing quantum?',
    '<p>Send one quantum into the simulated opening at '+c.owners.join('–')+
    '. The detector finds no outgoing radiation on <strong>'+pct(t.ordinary.matched)+
    '</strong> of attempts. Change only the phases, keeping the power at every frequency fixed, and that chance falls to zero. After subtracting spontaneous emission, the full incident energy still comes through on average.</p>'+
    '<p>Insert a '+(100*s.loss/s.unit).toFixed(0)+'% loss in the matched direction on charge transfer. The second packet still never leaves an empty field. Pick a random input from all '+
    s.frequencies.length+' frequency lines and the empty reading rises from '+pct(t.ordinary.mixed)+' to '+pct(t.hidden.mixed)+
    '. The test can expose this loss. It cannot yet tell whether the underlying interaction strength changes with energy.</p>'+
    freeTestLinks(free,'responseFree','free-response'));
}

function sharedPhase(free) {
  const s=free.shared;
  const z=s.native;
  const score=z.products.reduce((v,x,i)=>v+(i===1?-x:x),0)/s.unit;
  const copies=Object.values(s.cases).flatMap(Object.values);
  const floor=Math.min(...copies.map(row=>row.lower))/s.unit;
  return more('Can three groups develop a joint signal while left alone?',
    '<p>At '+z.contacts.map(c=>c.join('–')).join(', ')+
    ' each team independently chooses one of two yes-or-no comparisons at the end. After '+fmt(z.wait)+
    ' free records the four mean sign products give <strong>'+score.toFixed(3)+
    '</strong>. If only two teams at a time shared quantum correlations, the score could reach at most 2.83. Every reset outcome counts.</p>'+
    '<p>Repeat with independent switches at the nine holders. All '+copies.reduce((n,x)=>n+x.count,0)+
    ' simulated cases score at least '+(Math.floor(1000*floor)/1000).toFixed(3)+
    ' before instrument error. The split controls pass too. The shared field can create this correlation without binding the three groups.</p>'+
    table(['Preparation','Sharp cases','Score at least'],['neutral','positive'].flatMap(k=>
      Object.entries(s.cases[k]).map(([name,r])=>[k+' · '+name,r.count,(Math.floor(1000*r.lower/s.unit)/1000).toFixed(3)])))+
    freeTestLinks(free,'shared','shared-phase'));
}


function localCopies(free) {
  const s=free.localCopies;
  const r=s.records.find(x=>x.n===1);
  return more('Can one distant pair check the two-copy result?',
    '<p>At '+s.receiver.join('–')+' take at most two electric readings per simulated trial. Compare them with the three source reports across '+
    s.slots.length+' appointments. The estimated chance of one quantum is <strong>'+
    (100*r.matched[0]).toFixed(4)+'%</strong>. The one-quantum signal together with its source records has purity at least '+
    (Math.floor(s.limits.matched_purity_lower*1e4)/100).toFixed(2)+'%.</p>'+
    '<p>Let one copy advance by one record. The joint score drops from '+r.matched[1].toFixed(8)+' to '+
    r.crossed[1].toFixed(8)+'. A frozen signal misses that drop. An extra quantum can hide in the averages, but changes how the readings vary together. These bounds require absolute errors as small as 10⁻¹² in the measured averages.</p>'+
    freeTestLinks(free,'localCopies','local-copies'));
}

function oppositeWork(free) {
  const s=free.opposite;
  const a=s.anchors.mean.layouts['9'], b=s.anchors.peak.layouts['9'];
  const sign=n=>(n>0?'+':'')+(n/s.unit).toFixed(6);
  return more('Can the nine be weighed after subtracting their opposite partner?',
    '<p>In layout 9 exchange the charges at 10 and 11. Change only the partner’s pattern. The simulated work switches from '+
    sign(a.exchange[0].whole)+' to '+sign(a.exchange[1].whole)+'. Independent calibration predicts this interaction.</p>'+
    '<p>Subtract the partner and its interaction using two reference choices. Minimize the average assigned price of a unit charge across '+
    s.exposures+' stations and the neutral nine cost <strong>'+sign(a.gap)+'</strong> more than the positive nine. Minimize the largest station price and the difference becomes '+
    sign(b.gap)+'. Both rules reproduce all '+fmt(Object.keys(s.anchors.mean.layouts).length*s.pairs_per_layout)+' complete comparisons. The isolated mass order remains open.</p>'+
    freeTestLinks(free,'opposite','opposite-work'));
}

function chargeProbe(free) {
  const s=free.chargeProbe;
  const c=s.contacts.find(x=>x.owners[0]===10);
  const changed=c.checks.rotation.map(x=>(x.deficit_pp12/1e12).toFixed(6));
  const sign=x=>(x>0?'+':'')+(x/s.unit).toFixed(8);
  return more('Can two charge records detect a change in the travelling modes?',
    '<p>At '+c.owners.join('–')+' try to undo the opening after a free wait. Compare a blank input with a randomly chosen quantum. The simulated score for different motion at the two charge locations is <strong>zero</strong>. Change the motion while keeping every frequency fixed and the score rises to '+
    changed[0]+' after one record and '+changed[1]+' after '+s.waits[1]+' records. The blank alone misses the change.</p>'+
    '<p>Move a balancing colour from '+s.guards[2]+' to '+s.alternative[2]+'. The charge beat changes from '+
    sign(c.stationary)+' to '+sign(c.relocated)+' radians per record. The calibrated strength of the opening stays constant across all '+
    c.ordinary.lines.length+' frequencies. A change of interaction strength with energy remains unproven.</p>'+
    freeTestLinks(free,'chargeProbe','charge-probe'));
}

function sharpFloor(free) {
  const r=free.sharpFloor, p=free.sharpPositive, n=free.sharpSource;
  const k=r.stationary, low=(name,i)=>k[name][1].components[i].work.toFixed(6);
  return more('How much work does it take to separate three identified groups?',
    '<p>Two openings keep both lower charges in place on '+n.outputs.LL.probability+
    ' of attempts with the chosen inputs. To break up the nine by individual exchanges, the temporary increase in field work must reach <strong>1/18</strong> for the neutral example and <strong>'+
    (Math.floor(p.gap*1e6)/1e6).toFixed(6)+'</strong> for the positive one. The preparation costs are separate.</p>'+
    '<p>Check occupancy at 8. Replacing it by a neutral holder at 7 leaves all electric readings unchanged, yet moving 7 to 5 then separates the nine for free. Only '+
    r.neutral.pinned+' of '+r.neutral.groupings+' neutral groupings at minimum work block this kind of escape.</p>'+
    '<p>Now keep three connected triples with their charges and put the companion at least two contacts away. The neutral price rises from '+low('neutral',0)+' to '+low('neutral',1)+
    ' on separation. Both positive prices are '+low('positive',0)+'. The minimum extra cost for the neutral split comes from the same unit difference at '+
    r.dipole.sites.join(' and ')+' used for the charge calibration.</p>'+
    '<p>On other copies allow the companion to touch. A visitor exchanging 77 with 79 pays '+r.visitor.bills[0].toFixed(6)+
    ' for the connected neutral minimum and '+r.visitor.bills[1].toFixed(6)+' for the split one and both positive minima. This meter cannot tell whether the positive groups are together.</p>'+
    '<p><a href="'+free.inputs.sharpSource.url+'">Neutral source ↗</a> · <a href="'+free.inputs.sharpPositive.url+'">Positive source ↗</a></p>'+freeTestLinks(free,'sharpFloor','sharp-floor'));
}


function localInput(free) {
  const s=free.localInput;
  const a=s.contacts.find(x=>x.owners[0]===10);
  const peak=(test,n)=>a.comparisons.find(c=>c.test===test&&c.wait===n).max_loss.toFixed(5);
  return more('Can one local kick test how a charge signal travels?',
    '<p>At '+s.receiver.join('–')+' give one electric kick per illuminated trial. Try both signs and a blank on separate copies, varying the delay across '+
    s.simple.ages.length+' settings. At '+a.owners.join('–')+' count how often the opening can be undone. In the simulation the score for different motion at the two charge locations stays at zero.</p>'+
    '<p>Change the motion but keep every frequency fixed. The blank misses the change. The largest score with a kick is <strong>'+
    peak('rotation',1)+'</strong> after one record and '+peak('rotation',13)+' after thirteen. An extra thirteenth of a turn per record on one line gives '+
    peak('wrapped',1)+' after one record yet disappears at thirteen. These are changes in interference, with no direct measurement of energy lost.</p>'+
    freeTestLinks(free,'localInput','local-input'));
}

function sharpReference(free) {
  const s=free.sharpReference;
  const bill=r=>(s.references.find(x=>x.radius===r).minimum/s.unit).toFixed(6);
  return more('Which energy orders survive a distant return?',
    '<p>In the sharp positive preparation, two calibration routes predict a bill of <strong>'+
    (s.held.price/s.unit).toFixed(9)+'</strong> for moving a colour from '+s.held.contact[0]+' to '+s.held.contact[1]+
    '. The direct exchange agrees. Around the neutral group’s upper at '+s.profiles.neutral.upper+', separate work probes recover shell charges of '+
    s.profiles.neutral.upper_shells.join(', ')+' in thirds.</p>'+
    '<p>Compare averages of balancing responses and require nonnegative field prices for each single charge. With returns at least three contacts away, the lowest positive price is '+
    bill(3)+'. At four it rises to '+bill(4)+', above the neutral '+s.neutral+'. At five, the actual companion distance, it reaches '+
    bill(5)+'. If positivity applies only after adding a price for the stocks, an unknown price per signed charge still permits either mass order.</p>'+
    freeTestLinks(free,'sharpReference','sharp-reference'));
}

function dynamicScale(free) {
  const s=free.dynamicScale;
  const [num,den]=s.cases[0].work[0].split('/').map(Number);
  const rate=125;
  const value=c=>(c.windows.find(w=>w.rate===rate).response/s.unit).toFixed(6);
  return more('Does the cheapest active charge change another pair’s price?',
    '<p>At each of the '+s.dark_stars+' cheapest charged arrangements, every neighbour of the double is occupied. Freeing a place for an ordinary opening raises the minimum field work to <strong>'+
    (num/den).toFixed(9)+'</strong>. A second pair sees half the price change of a definite transfer, exactly as the opening probabilities predict.</p>'+
    '<p>Now let the first pair coherently undo its opening. At the same averaging rate of '+(rate/s.rate_unit).toFixed(4)+
    ' per record, the normalized responses for '+s.cases.map(c=>c.opening.join('–')).join(', ')+
    ' are '+s.cases.map(value).join(', ')+'. A permanent record of which charge moved erases the extra signal. These differences depend on the reversal apparatus.</p>'+
    freeTestLinks(free,'dynamicScale','dynamic-scale'));
}

function fieldTags(free) {
  const s=free.fieldTags, d=s.detector, z=s.branches, u=s.control.positive;
  return more('Can ordinary repairs form both charge patterns on the same nine holders?',
    '<p>Place six prepared colours around two doubles. Only '+s.services.map(a=>a.join('–')).join(' and ')+
    ' can open. Neither order needs transport bookings. All four outcomes give the same three groups, with '+s.tags.probe+
    ' outside. Half are neutral and half positive.</p>'+
    '<p>At '+d.station.join('–')+' the first transfer can be detected after '+d.first+' counts. At '+d.count+
    ' the difference of the averages is <strong>'+d.change.toFixed(6)+'</strong>. A single ideal reading guesses that transfer correctly just '+
    (100*d.single_shot).toFixed(2)+'% of the time. The other transfer changes the total charge and costs '+(z.LU.work-z.LL.work).toFixed(1)+
    ' on the companion link alone. It sends no pulse to this receiver.</p>'+
    '<p>All '+s.isolation.branches[0].matchings+' ways to change charges on disjoint contacts fail the isolated energy test in each outcome. A controller can split one positive example and extract '+
    (-s.positive_exit.parts_and_excess[1][1]).toFixed(6)+'. In a different preparation every charge change costs at least '+
    u.first_unequal.toFixed(6)+', but moving a neutral holder from '+u.escape.join(' to ')+
    ' separates the nine for free. Occupancy resolves what the electric readings miss.</p>'+
    freeTestLinks(free,'fieldTags','field-tags'));
}


function ordinarySignal(free) {
  const s=free.ordinarySignal;
  const percent=x=>(100*x).toFixed(4)+'%';
  return more('Can one pair follow a signal without choosing the launch?',
    '<p>Keep all '+s.outcomes+' outcomes of the openings at '+s.birth.map(a=>a.join('–')).join(' and ')+
    '. At '+s.receiver.join('–')+' compare the electric readings at different ages. With calibrated products of readings accurate to within 10⁻¹¹, the predicted chance of exactly one moving quantum lies between <strong>'+
    percent(s.one_lower)+' and '+percent(s.one_upper)+'</strong>. That includes trials with no pulse.</p>'+
    '<p>Change the way the signal rotates while keeping the same frequencies. The first two tests miss the change. The mismatch rises to '+
    s.hidden_rotation[2].toFixed(8)+' at count two and '+s.hidden_rotation[3].toFixed(8)+
    ' at thirteen. This tests how the signal travels. It does not establish that an individual charged stock travelled with it.</p>'+
    freeTestLinks(free,'ordinarySignal','ordinary-signal'));
}

function ordinaryMass(free) {
  const s=free.ordinaryMass, a=s.source;
  return more('Can two ordinary openings give the neutral nine a higher stationary price?',
    '<p>Use the same nine holders and keep '+s.probe+' outside. Compare both openings after '+s.waits.slice(1).join(', ')+
    ' records. Once the moving radiation is separated, even the cheaper neutral pattern costs <strong>'+
    a.comparisons['UL-UU'].full.toFixed(6)+'</strong> more than the dearer positive pattern across the complete chart.</p>'+
    '<p>The mean difference is '+a.mean.full.toFixed(6)+'. Count each internal contact fully and keep any fixed fraction of each other contact’s stationary work. The smallest mean difference rounds to '+
    a.mean.least.toFixed(6)+'. Move one prepared colour from '+a.groups[0][1]+' to '+s.control.groups[0][1]+
    '. The same shell readings now accompany a whole-chart difference of '+s.control.mean.full.toFixed(6)+
    '. The comparison still includes a companion. An isolated mass order remains open.</p>'+
    freeTestLinks(free,'ordinaryMass','ordinary-mass'));
}

function ordinaryScale(free) {
  const s=free.ordinaryScale;
  const value=x=>(x/s.unit).toFixed(6);
  const odds=s.bands_predicted[0], changed=s.gains.changed.silence;
  return more('Do different frequency bands need different charge strengths?',
    '<p>After '+s.age+' records compare all '+s.locations+' location patterns. Among trials with no radiation in the selected band, the log odds ratio for transfers at '+
    s.openings.slice(0,2).map(a=>a.join('–')).join(' and ')+' changes from '+value(odds[0])+' to '+value(odds[1])+
    ' between the first two bands. Interference explains the sign change. The radiation and work tests recover the same strength on all <strong>'+
    s.rank+' lines</strong>.</p>'+
    '<p>Weakening the emitted waves makes the measured power factors fall from '+value(changed[0])+' to '+value(changed[changed.length-1])+
    '. A detector that misses counts gives the same silence reports, but only weaker emission changes the work reading. This test finds no intrinsic change of coupling.</p>'+
    freeTestLinks(free,'ordinaryScale','ordinary-scale'));
}

function colourSelection(free) {
  const {selection:s,references:r,branches:b}=free.colourSelection;
  const crossed=s.cases.find(x=>x.sign);
  return more('Can three local comparisons select the joint colour signal?',
    '<p>Shuffle three identical coherent pairs among six colour holders. Ask the contacts '+s.contacts.map(p=>p.join('–')).join(', ')+
    ' to compare what happens when they exchange colours. Only '+s.crossed+' of '+s.cases.length+' source layouts can give three odd signs. Across all attempts the chance is <strong>'+
    s.pooled.OOO+'</strong>. Each charge pattern contributes '+b.LL.per_attempt+'. Count the '+s.reject+' that failed as well.</p>'+
    '<p>On the successful layouts a phase change at one source preserves all eight sign frequencies. Read each colour in a second, calibrated Fourier setting. The pass rate falls from '+
    crossed.clean.fourier+' to '+crossed.drift.fourier+'. Independent single colours by themselves cannot give the joint signal with these measurements.</p>'+
    '<p>Alternatively, keep six separate references and compare them in pairs. Only '+r.target_labels+' of '+r.matching_labels+
    ' combinations can yield the target. Including the signs gives '+r.success+' per attempt. Another '+(r.alias_fourier['0']+r.alias_fourier['1/2'])+
    ' combinations imitate the first colour reading. Of these, '+r.alias_fourier['0']+' fail the second setting every time and '+r.alias_fourier['1/2']+
    ' pass half the time. These are simulated preparations. The selected colours alone establish no binding.</p>'+
    freeTestLinks(free,'colourSelection','colour-selection'));
}

function missingColours(free) {
  const s=free.collisions, c=s.calibration;
  const cases=s.labels.filter(v=>v.aliases);
  const count=Object.values(s.three_questions).reduce((a,b)=>a+b,0);
  return more('Can two contacts at a time verify the joint colour signal?',
    '<p>First confirm three odd signs. Call the contacts '+s.contacts.map(p=>p.join('–')).join(', ')+
    ' A, B and C in that order. On each fresh copy ask two contacts which colour each is missing. Compare AB and AC, once in the ordinary chart and again in the Fourier chart. The joint signal predicts zero matches for all four questions. All '+
    count+' ways to choose just three questions leave alternatives.</p>'+
    '<p>With imperfect readings include BC. Sum the six match probabilities. With one independent contact the sum is at least <strong>'+
    s.settings[0].biseparable+'</strong>. For three independent contacts it is at least '+s.settings[0].separable+
    '. Among the lookalikes, '+cases[0].aliases+' give a sum of '+cases[0].two+' and '+cases[1].aliases+' give '+cases[1].two+
    '. All '+s.native.touch_colour+' ordinary service inputs touching a colour return it unchanged.</p>'+
    '<p>Check the readers first. Repeating the same chart can give a false zero. A proposed check of the four charts uses '+
    c.pilot_inputs+' pilot preparations and '+c.pilot_pulses+' adjustable port turns plus routing for one trial each. These are calculated requirements. The archive supplies no measured pilot precision.</p>'+
    freeTestLinks(free,'collisions','missing-colours'));
}

function privateSignal(free) {
  const s=free.privateSignal,a=s.trials[0];
  return more('Can a relay replace a pulse when the appointment is public?',
    '<p>On each fresh copy keep the starting side at '+s.openings[0].join('–')+' private until '+s.receiver.join('–')+' has finished its readings. The relay knows the appointment and final charge location. The predicted error in the arriving pulse is at most <strong>'+s.score_upper.toFixed(8)+'</strong>.</p>'+
    '<p>A relay that measures one released field and prepares a fresh signal must leave at least '+a.relay_lower.toFixed(6)+' error. Even if every average matches, extra noise can give away the replacement. The chance of exactly one moving quantum on the ordinary launch is '+(100*a.actual_one).toFixed(4)+'%.</p>'+
    freeTestLinks(free,'privateSignal','private-signal'));
}

function isolatedResponse(free) {
  const s=free.isolatedResponse;
  return more('Can one pair isolate the part of the price that changes with the nine?',
    '<p>At '+s.openings[1].join('–')+' compare two settings of a return test after '+s.waits[2]+' records. The other opening can go unread. Among '+s.layouts.length+' connected arrangements the closest two neutral excesses in stationary field work are <strong>'+s.least_gap.toFixed(6)+'</strong> apart.</p>'+
    '<p>Moving one colour from 46 to 69 lowers the neutral excess by '+s.locality.hold_46_to_69.toFixed(6)+'. A rule reaching two contacts can mimic all six arrangements. In a separate control move 53 to 73 instead, breaking one group. That rule predicts zero change. The original reading minus the changed one gives '+s.outside.inferred.toFixed(6)+'. A common charge offset still prevents an isolated mass comparison.</p>'+
    freeTestLinks(free,'isolatedResponse','isolated-response'));
}

function dressedScale(free) {
  const s=free.dressedScale,a=s.cases[0],p=s.pair;
  return more('Can a charge move with no change in total field work?',
    '<p>Of '+s.layouts.toLocaleString('en-US')+' placements on active contacts, '+s.cases.length+' give equal stationary prices before and after a move. At '+a.contact.join('–')+' with no incoming quantum the chance of seeing both a move and zero field work is <strong>'+(100*a.native.zero_and_moved[0]/s.unit).toFixed(4)+'%</strong>. Move a colour from '+a.shifted.relocate.join(' to ')+' and that chance falls to zero.</p>'+
    '<p>Send one quantum at a time at each of '+s.work.length+' frequencies. Compare fluctuations in work when two openings face the same way or opposite ways. They predict a stationary interaction of '+(p.native.static_from_noise/s.unit).toFixed(8)+'. A changed response that matches the individual blank tests gives '+(p.changed.static_from_noise/s.unit).toFixed(8)+' on the same test. This checks a supplied field response.</p>'+
    freeTestLinks(free,'dressedScale','dressed-scale'));
}

function isolatedGroups(free) {
  const {charts:[a,b,c],gaps}=free.isolatedGroups;
  const near=free.splitClocks.records.reduce((x,y)=>Math.abs(y.measured)<Math.abs(x.measured)?y:x);
  const shift=x=>x.neutral_excess.map(v=>v.toFixed(6)).join(' and ');
  return more('Can three intact groups separate at the same energy?',
    '<p>Start with doubles at '+a.weak.slice(0,2).join(' and ')+'. Let both openings happen. Each charge outcome has just one arrangement of charges at its stationary price. All six colour holders stay connected under exact isolation with ten loads. The same is true starting at '+b.weak.slice(0,2).join(' and ')+'. Starting at '+c.weak.slice(0,2).join(' and ')+
    ' can give a different answer. Even when both lower charges stay, the three intact groups can separate at the same price.</p>'+
    '<p>Subtract the positive stationary price from the neutral one at fixed first outcome. The first preparation gives '+shift(a)+'. The second gives '+shift(b)+'. Protection alone leaves the ordering undecided.</p>'+
    '<p>Check '+gaps.per_sign.toLocaleString('en-US')+' detached arrangements per sign. The closest difference in the first example is <strong>'+
    near.measured.toExponential(3)+'</strong> with a simulated clock allowance of '+near.radius.toExponential(3)+'. The negative sign means a split costs less. The longest comparison needs '+
    free.splitClocks.waits.at(-1).toLocaleString('en-US')+' local records. A neutral member can also leave at zero cost by destroying a group. Full binding remains open.</p>'+
    freeTestLinks(free,'isolatedGroups','isolated-groups'));
}

function publicSignal(free) {
  const s=free.publicSignal,v=Math.min(...s.rows.map(row=>row.contrast));
  const floor=Math.min(...s.rows.map(row=>row.separated_min)),ceiling=Math.max(...s.rows.map(row=>row.fraction_upper));
  return more('Can the launch be public?',
    '<p>Use the ordinary opening at '+s.openings[0].join('–')+'. On separate copies either ask the source to undo the opening or ask '+s.receiver.join('–')+' to compare electric readings at '+s.width+' consecutive offsets. Choose the detector at the end. The smallest return contrast is '+v.toFixed(5)+' over '+s.rows.length+' ages. Copying the charge location and sending a fresh pulse can match every distant reading but erases that contrast.</p>'+
    '<p>At the observed contrasts, independent preparations mixed using classical records must leave at least '+(Math.floor(floor*1e6)/1e6).toFixed(6)+' displaced occupation. The longer test allows '+s.occupation_upper.toFixed(8)+'. A separable component can account for less than '+(Math.ceil(ceiling*1e6)/1e4).toFixed(4)+'% of the joint output. This requires a calibrated return, a common process until the detector choice and precise averages on fresh copies. A coherent re-creation with access to both records remains possible.</p>'+
    freeTestLinks(free,'publicSignal','public-signal'));
}

function materialLoss(free) {
  const r=free.materialLoss,a=r.immediate.A,m=r.matched[0],p=m.comparison;
  return more('Can a neutral member leave without changing the field?',
    '<p>After two ordinary openings, let the upper at '+a.edge[0]+' exchange with the vacancy at '+a.edge[1]+' if present. On <strong>'+r.conditional_loss+' of selected attempts</strong> the three groups can no longer be identified. All electric readings and the colour signal still agree. This move requires a booking.</p>'+
    '<p>Now compare intact and failed relocations. Hide the first opening result. Across '+r.matched.length+' matched comparisons every material region spanning at most two contacts gives identical statistics. No sum of costs on those regions makes loss uniformly more expensive.</p>'+
    '<p>Three contacts suffice. Compare '+p[0]+' with '+p.at(-1)+' in the first example. When '+p[0]+' holds the lower, '+p.at(-1)+' must be vacant for the intact result. Otherwise it must hold the upper. This identifies the loss without establishing a breakup price.</p>'+
    freeTestLinks(free,'materialLoss','material-loss'));
}

function independentOffset(free) {
  const s=free.independentOffset,p=s.probes[2],h=s.targets[0].held;
  return more('Can a second opening supply the missing mass reference?',
    '<p>A price change inside the nine can be hidden by an equal change at the outside holder. On a fresh copy leave both outside slots empty. Exchange the weak labels along '+p.path.join('–')+
    '. The sine reading changes from <strong>'+p.signs[0][1].toFixed(6)+' to '+p.signs[1][1].toFixed(6)+'</strong>. After accounting for the field this exposes a difference of '+p.inferred[1].toFixed(3)+'.</p>'+
    '<p>Let the change reach one contact farther. The calibration misses it. On the first ordinary preparation the reading at count '+h.wait+' changes from '+h.nominal[1].toFixed(6)+' to '+h.longer[1].toFixed(6)+
    '. On a calibrated phase branch, the rank of the exchange test is '+s.rank.toLocaleString('en-US')+' of '+s.coefficients.toLocaleString('en-US')+' possible price terms. A constant per signed charge still leaves the isolated mass order open.</p>'+
    freeTestLinks(free,'independentOffset','independent-offset'));
}

function privateTransfer(free) {
  const s=free.privateTransfer,t=s.rows.find(row=>row.age===13);
  return more('Can a relay pass every frequency test and lose the signal?',
    '<p>Yes, if it knows which way the second pair starts. Keep that choice private at '+s.contacts[1].join('–')+' until '+s.receiver.join('–')+' finishes reading. The average electric change first distinguishes the two starts after '+s.first+' counts. At 13 the difference is '+(t.prediction/s.unit).toFixed(6)+' in electric thirds.</p>'+
    '<p>One extra test with no incoming quantum links all '+s.overlaps.length+' alternatives. A relay that simply reads the frequency and prepares it again can break a superposition. With protected choices and the assumed detector precision, the calculated chance of keeping any superposition is <strong>above '+(Math.floor(10000*(1-s.code_loss/s.unit))/100).toFixed(2)+'%</strong>.</p>'+
    '<p>The same readings predict how often both charges move for zero field work. No extra change in interaction strength survives the calibration.</p>'+
    freeTestLinks(free,'privateTransfer','private-transfer'));
}

function twoReturns(free) {
  const s=free.twoReturns,t=s.rows.find(r=>r.age===s.half&&r.sign===1);
  const contacts=s.contacts.map(x=>x.join('–')),format=n=>n.toLocaleString('en-US');
  return more('Can two ordinary openings produce a joint signal on their own?',
    '<p>At count '+format(s.half)+' ask '+contacts[0]+' to try to undo the opening while '+contacts[1]+' report the charge location. Swap questions on fresh copies. With no extra quantum the two signed products sum to <strong>'+((t.vacuum[0]+t.vacuum[1])/s.unit).toFixed(4)+'</strong>. Mixtures of independent contacts reach at most 1 under the calibrated tests.</p>'+
    '<p>Simulated counts give at least '+(Math.floor(s.bell_lower/s.unit*10000)/100).toFixed(2)+'% overlap with a maximally entangled pair at 99% simultaneous confidence. The prediction includes both orientations and all 27 incident preparations. At '+format(s.full)+' the sum on vacuum falls below 0.01.</p>'+
    '<p>A separate comparison at '+s.receiver.join('–')+' uses a coherent pointer and much higher precision to test the travelling radiation. Neither charge needs to leave its contact.</p>'+
    freeTestLinks(free,'twoReturns','two-returns'));
}

function relocationWork(free) {
  const r=free.relocationWork,a=r.records[0],ways=r.records.flatMap(v=>v.replacements).length;
  return more('Does losing the neutral member cost more than moving it?',
    '<p>In the first comparison the upper starts at '+a.path[a.depth]+'. Use the same '+a.bookings+' booked contacts in either order. One ending restores the three groups and the other loses one. Every move after this choice writes <strong>'+r.peak_field_work+' extra field work</strong>. Reaching the starting place can cost work.</p>'+
    '<p>In '+ways+' neutral cases a spare can replace the departing upper at the same appointment. Every identification still passes. For the positive groups there is no spare. At fixed charge locations one round of disjoint exchanges cannot move an upper and keep the groups intact.</p>'+
    '<p>Compare two reports three contacts apart. After learning the answer a detector can transfer '+r.receiver_debits[1]+' work units between its own counters. Reversing the payment gives the same group readings. This prices the detector and leaves the breakup threshold open.</p>'+
    freeTestLinks(free,'relocationWork','relocation-work'));
}

function relativeMotion(free) {
  const s=free.relativeMotion,r=s.native.currents;
  return more('Can a direction carried by the field weigh the nine?',
    '<p>At '+s.receiver.join('–')+' compare the phases of two nearby frequencies of the ordinary signal. With the positive nine on A, the signed reading goes from <strong>'+r[3][1].toFixed(6)+' to '+r[5][1].toFixed(6)+'</strong> between counts '+s.windows[3].age+' and '+s.windows[5].age+'. On B it reverses from '+r[3][3].toFixed(6)+' to '+r[5][3].toFixed(6)+'.</p>'+
    '<p>On calibration copies add one or two quanta before opening. The extra work is '+s.work[0].toFixed(6)+' or '+s.work[1].toFixed(6)+' for both charge classes. The added signal keeps over 99% of its initial direction through count 32 and points the opposite way at count 909. The radiation accounts for all this extra work. The nine still have no measured recoil.</p>'+
    freeTestLinks(free,'relativeMotion','relative-motion'));
}

function delayedWork(free) {
  const d=free.delayedWork,g=d.target.map(x=>x/d.unit);
  return more('Can a rare burst fool the work test?',
    '<p>After '+d.age+' counts choose between checking the pulse at '+d.receiver.join('–')+' and asking one question about the field bill. Is it low enough that no radiation remains? This one-bit test gives <strong>unit strength on all '+g.length+' lines</strong> after accounting for the two writes.</p>'+
    '<p>In a control, an extremely rare burst leaves the average bills and every empty reading unchanged. Squaring the bills now suggests the strength rises from '+g[0].toFixed(3)+' to '+g.at(-1).toFixed(3)+'. The one-bit test catches this false rise. With one extra rate error in ten thousand and a receiver failure budget of one in a million, '+d.budgets[2].exclude.length+' lines still distinguish it. The model supplies no new onset here.</p>'+
    freeTestLinks(free,'delayedWork','delayed-work'));
}

function receiverFirst(free) {
  const d=free.receiverFirst,r=d.rows.find(t=>t.age===d.half&&t.sign===1);
  const [a,b]=r.products[0].map(v=>(v/d.unit).toFixed(6));
  return more('Can the receiver finish before either opening resets?',
    '<p>Let '+d.receiver.join('–')+' finish first. Only then ask '+d.contacts[0].join('–')+' to undo their opening. The other pair report where their charge is. The two products of signs at '+d.half.toLocaleString('en-US')+' counts are <strong>'+a+' and '+b+'</strong> on vacuum. Their difference is one. A restored opening can now restart without spoiling the comparison.</p>'+
    '<p>With a supplied oscillator the same receiver can flag a wrong answer on one trial. If all '+d.trials.toLocaleString('en-US')+' trials on each of '+d.tests+' settings pass, the simultaneous 99% lower bound on retention for the four addressed words exceeds '+(Math.floor(d.address_both/d.unit*10000)/100).toFixed(2)+'% including both ends. This is a prediction with exact instruments. No such sample was collected.</p>'+
    '<p>Both tests concern radiation. Neither requires a material stock to travel.</p>'+
    freeTestLinks(free,'receiverFirst','receiver-first'));
}

function carriedGroups(free) {
  const r=free.carriedGroups,a=r.layouts[0],ref=a.reference;
  const val=s=>{const [x,y]=s.split('/').map(Number);return Math.abs(x/y).toFixed(5);};
  return more('Can a whole constituent move below the price of detaching it?',
    '<p>Follow two colour reports and one neutral member on two outcomes of A. Moving them together to holders '+ref.connected.join(', ')+' changes the stationary work by '+val(ref.costs[2].matched)+' or '+val(ref.costs[3].matched)+' in magnitude. All <strong>'+ref.count+' detached placements</strong> require a larger exchange in the corresponding trial.</p>'+
    '<p>Keep the other groups and companion fixed at readout. A second chart can balance the connected move. Limit that chart to the measured return and it cannot pay for separation. On B and C it can do both.</p>'+
    '<p>Mean work gives another answer. With '+a.drain.length+' booked rounds the same three members can separate while mean field work stays below the launch value. In '+a.moves[0].length+' rounds even identical field readings can hide a split. These interventions leave free binding open.</p>'+
    freeTestLinks(free,'carriedGroups','carried-groups'));
}

function boundaryRecoil(free) {
  const s=free.boundaryRecoil,a=s.readings[3],b=s.ranges[3];
  const fix=x=>x.toFixed(6);
  return more('Can work crossing the boundary weigh the nine?',
    '<p>Who pays for a shared contact? Let each end pay any nonnegative share of its stationary field work, provided neither bill falls as the reading grows in the same direction. Across both layouts and both first openings the neutral nine cost <strong>at least '+fix(Math.floor(1e6*Math.min(...s.ranges.map(r=>r.lower)))/1e6)+' more</strong> in these units. Include the entire exterior and the order reverses on B. For its U opening the difference becomes '+fix(b.whole)+'.</p>'+
    '<p>On A with both openings U the directed flow across three contacts changes by '+fix(a.current.at(-1)-a.current[0])+' in six records. The ends alone predict +'+fix(a.ends.reduce((x,y)=>x+y,0)/3)+'. Measuring the sides too explains the full change, including the field of the balancing charge. An exchange booked at count three changes the flow by '+fix(a.kick.after-a.current[3])+' on a control copy. The ordinary records show no extra recoil in this comparison. Identifying a rest mass still requires an independent calibration.</p>'+
    freeTestLinks(free,'boundaryRecoil','boundary-recoil'));
}

function localThreshold(free) {
  const d=free.localThreshold, m=x=>(x*1e6/d.unit).toFixed(3), price=x=>(6*x/d.unit).toFixed(6);
  const [a,b]=d.rows;
  return more('Does crossing the charge price change the interaction?',
    '<p>Five local comparisons price the cheapest preparation that can open at <strong>'+price(d.threshold)+'</strong> field units on this chart. Reading the clock at '+d.receiver.join('–')+' also lets the empty-field test predict the joint half turn at count '+d.phase.half.toLocaleString("en-US")+'. Using the raw beat as work puts '+d.misplaced+' of '+d.windows+' comparisons on the wrong side.</p>'+
    '<p>Look for output line '+a.out+' after '+d.age+' counts. Changing the input from '+a.source+' to '+b.source+' crosses that price, from '+price(a.drop)+' to '+price(b.drop)+'. Forward events jump from '+m(a.observed[0])+' to '+m(b.observed[0])+' per million. Empty readings already predict the entire jump. A control that redirects half the higher events cuts the rate to '+m(b.routed[0])+' per million while preserving the mean. These are simulated rates. The launch can supply work and this threshold gives no measured change in coupling.</p>'+
    freeTestLinks(free,'localThreshold','local-threshold'));
}

function clockedImpulses(free) {
  const d=free.clockedImpulses,fmt=x=>x.toLocaleString('en-US');
  const total=k=>d.trials.reduce((n,t)=>n+t[k],0);
  return more('Can eighteen delays test an entire flight?',
    '<p>Compare two possible launch times for the same electric pulse. The arms should cancel at a predicted phase. In the simulation there were <strong>'+fmt(total("dark"))+' dark-port events in '+fmt(total("flashes"))+' successful preparations</strong>. The source succeeds on '+(100*d.launch/d.unit).toFixed(3)+'% of attempts. Count the failures too.</p>'+
    '<p>The '+d.trials.length+' delays combine into a test of every wait through '+fmt(d.max_age)+' records. At 99% simultaneous confidence the predicted one-quantum retention exceeds '+(Math.floor(1e4*d.sample.one/d.unit)/100).toFixed(2)+'%. This needs calibrated pulses, repeatable free propagation and an unchanged blank reference. A pulse launched at '+d.receiver.join('–')+' can still have little overlap with its starting direction.</p>'+
    '<p>The test can miss a device that converts two quanta into one. The much rarer changes of line need a separate work comparison.</p>'+
    freeTestLinks(free,'clockedImpulses','clocked-impulses'));
}

function mobilePartner(free) {
  const r=free.mobilePartner,z=r.rows[3],guard=z.guard[1];
  return more('What changes when the companion can move?',
    '<p>Keep two groups in place and let the other three holders and the companion move anywhere. On A, <strong>none of '+r.detached.toLocaleString('en-US')+' detached placements</strong> matches either sharp price. The second chart can still balance moving the three together.</p>'+
    '<p>Change the work account. Let it pay or receive any rational amount up to the same size. On UU this admits '+z.wide+' detached placements. In '+z.tight.signed_count+' cases the two colours touch and the measured positive charge identifies just one grouping.</p>'+
    '<p>A neutral member can still leave silently. After the connected move on UU look for one upper in each list, '+guard.first.join(', ')+' and '+guard.second.join(', ')+'. A swap from 34 to 35 fails the test without a field change. No unrestricted breakup threshold follows.</p>'+
    freeTestLinks(free,'mobilePartner','mobile-partner'));
}

function partnerReference(free) {
  const s=free.partnerReference,[a,b]=s.cases;
  const bound=Math.min(...s.cases.flatMap(c=>c.comparisons.map(x=>x.lower)));
  return more('What can moving the companion tell us about the nine?',
    '<p>Move just the balancing stock from '+a.route[0]+' to '+a.route.at(-1)+' on A and from '+b.route[0]+' to '+b.route.at(-1)+' on B. The neutral companion leaves the electric readings unchanged. Moving the negative one gives a squared field difference of <strong>'+a.detector.inferred.toFixed(6)+' and '+b.detector.inferred.toFixed(6)+'</strong> in work units, after removing the radiation.</p>'+
    '<p>Suppose the nine pay for their measured charge cuts and the entire change from moving the companion belongs to the remaining field. That change needs enough work on the two copies together. In this comparison the neutral nine cost at least '+(Math.floor(bound*1e6)/1e6).toFixed(6)+' more than the positive nine. The exchange was booked. An extra cost carried by the stocks could still reverse the isolated mass order.</p>'+
    freeTestLinks(free,'partnerReference','partner-reference'));
}

function closedPrice(free) {
  const d=free.closedPrice,q=x=>x/d.unit,parts=d.inventory.price.split('/').map(Number);
  const n=Object.values(d.inventory.matches).reduce((a,b)=>a+b[1],0),r=d.rows[1];
  return more('Which charge can move without a work payment?',
    '<p>At '+d.exchange.bridge.join('–')+' a booked exchange flips the reading from −2 to +2 thirds. The cheapest preparation costs <strong>'+(parts[0]/parts[1]).toFixed(6)+'</strong> field units. With one negative holder all '+n.toLocaleString("en-US")+' balanced moves in one round use only bridges. The travelling wave sees no change. Moving one compensating colour makes the same exchange cost an extra 4/9.</p>'+
    '<p>The separate two-opening experiment shows the same rare counts at release and '+d.age+' records later. A control changes only a phase while conserving work. On the reversed launch, when both charges move, the signed comparison for '+r.source+' to '+r.out+' flips from +'+q(r.sign[1]).toFixed(6)+' to −'+Math.abs(q(r.control[1])).toFixed(6)+'. All the line counts still agree. The ordinary flight shows no such extra response. These are simulated comparisons.</p>'+
    freeTestLinks(free,'closedPrice','closed-price'));
}

function bothParities(free) {
  const d=free.bothParities,u=d.unit,fmt=x=>x.toLocaleString('en-US');
  const all=field=>d.blind.reduce((s,r)=>s+(field?r[field]:r.words.reduce((a,b)=>a+b)),0);
  return more('Can one ordinary opening test every radiation line?',
    '<p>After two ordinary openings, '+d.receiver.join('–')+' choose when to stop and check whether removing the predicted signal gives back the original counts. Over <strong>'+fmt(all())+' simulated trials</strong> the free process missed '+all('misses')+' times. A change of phase kept every separate line count intact but produced <strong>'+fmt(all('marked'))+' failed returns</strong>.</p>'+
    '<p>On each of the three movement patterns that emit radiation, the opening reaches every line. If work and the two charge reports are preserved, a perfect return on a blank input would fix the radiation response for every occupation. Even a long run without misses cannot prove a perfect return. A phase shared by a whole movement pattern still escapes this comparison.</p>'+
    '<p>Another test uses timed pulses on '+d.sizes.reduce((a,b)=>a+b)+' single and double inputs, including two quanta on different lines. Under the stated timing and calibration assumptions their joint span with the vacuum has a 99% lower confidence bound above '+(Math.floor(1e4*d.retention/u)/100).toFixed(2)+'% retention. A change that needs three occupied lines can escape every pulse. The ordinary opening detects it.</p>'+
    '<p><strong>Can the silent location hide a change?</strong> Privately reverse the second opening. A location silent in one preparation emits in the other. Compare the first source sign on forward trials and the second sign on reversed trials. With exact work and fixed charge locations, two perfect signs fix the radiation response and the relative phases if the same process sees neither starting label. Revealing the label lets a controller pass both tests while changing a held signal.</p>'+
    '<p><a href="https://github.com/FloatingPragma/observer-patch-holography/blob/3b3181bf159c1fe717951be9424c768c2b4183eb/model/candidate_laws/reciprocal_seam/openwave/row_04/both_parities/ADDRESSES.md">Two-sign proof</a> · <a href="https://github.com/FloatingPragma/observer-patch-holography/blob/3b3181bf159c1fe717951be9424c768c2b4183eb/model/candidate_laws/reciprocal_seam/openwave/row_04/both_parities/addresses.json">Derived comparisons</a></p>'+
    freeTestLinks(free,'bothParities','both-parities'));
}

function neutralIdentity(free) {
  const r=free.neutralIdentity,q=r.pilots,t=r.monitor,fee=b=>{const [x,y]=b.threshold.split('/');return (+x/+y).toFixed(6)};
  return more('Can the owners detect a neutral replacement?',
    '<p>Repeat the same route without revealing which way either opening went. Two lower reports in each trial test all four origins across the four outcomes. Only '+q.reject[0]+' of '+q.routes+' routing patterns passes every time. A wrong pattern fails at least half the time. A separate colour comparison checks the pairings.</p>'+
    '<p>The smallest worst change in stationary price is '+r.checks.map(fee).join(' before carriage and ')+' afterwards, with the six colour sites checked. The '+r.bookings+' exchanges that actually carry the group need a supplied drive.</p>'+
    '<p>Let the route see the opening and it can exchange identical uppers without a field change. On UL the first occupancy reports at '+t.sites.join(', ')+' read '+t.first.map(a=>a.join('')).join(', ')+' for idle, loss and replacement. At the end idle and replacement agree. This leaves unrestricted binding open.</p>'+
    freeTestLinks(free,'neutralIdentity','neutral-identity'));
}

function stockPrice(free) {
  const s=free.stockPrice,[a,b]=s.readings,t=s.terminal;
  return more('Can a receiver set the price of the stock itself?',
    '<p>Moving the balancing stock leaves one vacancy out of reach. Move a colour aside, pass through and put it back. If the nine pay for their measured charge cuts and the remaining field accounts for the change, the neutral nine cost at least <strong>'+(Math.floor(a.restored_gap*1e6)/1e6).toFixed(6)+'</strong> more in stationary field work. The same test still passes after an upper moves from '+a.site+' to '+b.site+' and breaks a group.</p>'+
    '<p>A separate price of '+s.offset.toFixed(2)+' per unit charge on top of one per stock reverses this order while preserving the total. A receiver that pays the opposite change reproduces all '+t.held.toLocaleString('en-US')+' calibrated held probabilities. With an independently priced receiver, two pulses would instead separate the predicted rates by '+(t.fixed[0]-t.fixed[1]).toFixed(6)+'. That calibration is still missing.</p>'+
    freeTestLinks(free,'stockPrice','stock-price'));
}

function phaseScale(free){
  const d=free.phaseScale,r=d.cases[0].rows.find(x=>x.age===13),num=x=>(x/d.unit).toFixed(6);
  return more('Can a charge hide an interaction in phase alone?',
    '<p>Both charges move on one launch in four. After '+r.age+' records, '+d.receiver.join('–')+' see a signed change of <strong>'+num(r.mean[3])+'</strong> compared with neither charge moving. The price switch gives '+num(r.controlled[0])+'. Reversing only the sign of two quanta gives '+num(r.controlled[1])+'. Every line count stays the same.</p>'+
    '<p>On separate copies a randomized probe tests '+(d.locality.kick.length+1)+' signed readings per charge pattern. Their exact simulated values fix the radiation phase for every number of quanta if the flight preserves work and the material reports. The ordinary comparison shows no added change of strength. Both phase switches are controls.</p>'+
    freeTestLinks(free,'phaseScale','phase-scale'));
}

function materialSignal(free) {
  const d=free.materialSignal,low=Math.min(...d.cases.map(c=>c.lower))/d.unit;
  const count=x=>x.toLocaleString('en-US');
  return more('Can a second material pair recover the signal?',
    '<p>At '+count(d.half)+' counts the first pair sends one sign. The second pair combines it with a local reading. On both sender choices the simulated 99% lower bound on recovery exceeds <strong>'+(Math.floor(10000*low)/100).toFixed(2)+'%</strong> under the shared calibration. Without that sign opposite input phases give identical receiver readings.</p>'+
    '<p>Of '+count(d.cover.active+d.cover.inactive)+' pairs of contacts with no competition, '+count(d.cover.active)+' support this comparison after adjusting for local prices. Every exception includes a bridge. On the three recorded birth sites, a simulated follow-up keeps the third pair. Its report improves recovery in all six directions.</p>'+
    '<p>The comparison follows a charge together with its electric record. Each lower stays at its own contact. These are simulated readings, separate from the original archive.</p>'+
    '<p><strong>Can the third pair stay silent?</strong> Yes. Measure the charge prices on fresh copies. Use the same signed axes at counts 34,816, 106,397 and 11,463. An initial bound reached only 79.61% for one pair. A tighter calculation of the launch power puts all six directions above 80% with the stated calibration.</p>'+
    '<p><a href="https://github.com/FloatingPragma/observer-patch-holography/blob/f6fb867cb27a886fd7150af6e93ccc5ff16e8d1d/model/candidate_laws/reciprocal_seam/openwave/row_04/material_signal/NATIVE.md">One-sign comparison</a> · <a href="https://github.com/FloatingPragma/observer-patch-holography/blob/f6fb867cb27a886fd7150af6e93ccc5ff16e8d1d/model/candidate_laws/reciprocal_seam/openwave/row_04/material_signal/native.json">Predictions</a> · <a href="https://github.com/FloatingPragma/observer-patch-holography/blob/f6fb867cb27a886fd7150af6e93ccc5ff16e8d1d/model/candidate_laws/reciprocal_seam/openwave/row_04/material_signal/CALIBRATION.md">Work calibration</a> · <a href="https://github.com/FloatingPragma/observer-patch-holography/blob/f6fb867cb27a886fd7150af6e93ccc5ff16e8d1d/model/candidate_laws/reciprocal_seam/openwave/row_04/material_signal/calibration.json">Signed bills</a></p>'+
    freeTestLinks(free,'materialSignal','material-signal'));
}

function protectedRoute(free){
  const r=free.protectedRoute,n=r.rows.reduce((s,z)=>s+z.counts[0]+z.counts[1],0),low=Math.min(...r.rows.map(z=>z.windows[0].floor/r.unit));
  return more('Can partners trade places without losing a group?',
    '<p>A colour and its weak partner can trade places at '+r.active.join('–')+'. The four opening outcomes keep their three signed groups. The controller may know the outcome and use different exchanges each time.</p>'+
    '<p>Check the stationary field price and the outward sum at 13 after a secretly chosen round. Across '+n.toLocaleString('en-US')+' competing matchings, a wrong step that clears 13 misses both prices by more than '+(Math.floor(low*1e6)/1e6).toFixed(6)+'. Without the extra check one exact price match loses a group.</p>'+
    '<p>With three coherent decisions at 13–15 a colour leaves its partners on '+(r.rows[0].trials[1].free[2]*100)+'% of trials. Recording the first decision drops that to '+(r.rows[0].trials[1].marked[2]*100)+'%. Use fresh copies for early readings.</p>'+
    '<p>On the control, '+r.control.edge.join('–')+' splits the nine into '+r.control.split[0].join(' and ')+' for zero field work. The working trade needs a drive. The separate bound including radiation needs an isolated work reference at every round. Neither supplies free travel.</p>'+
    freeTestLinks(free,'protectedRoute','protected-route'));
}

function bareReference(free) {
  const s=free.bareReference,c=s.capacity,p=s.parity;
  const flip=s.menu.trials.find(v=>v[0]===10)[1];
  return more('How much work could the receiver be hiding?',
    '<p>Send an upper or a lower from 34 to 35. The selected pulse changes the label in <strong>'+(100*flip).toFixed(4)+'%</strong> of trials either way. At the proposed precision, finding the final receiver energy on separate copies inside the same '+(2*c.radius).toFixed(2)+'-wide window at least 95% of the time for each input would limit the stock price difference to '+c.split.toFixed(3)+'. This energy measurement is still needed.</p>'+
    '<p>Use the receiver twice and compare the two returned labels together with their links. The minus sign occurs with probability '+p.same[1].toFixed(6)+' for a shared register and '+p.replaced[1].toFixed(6)+' for fresh records. Even the shared register can hide enough work to reverse the mass order.</p>'+
    '<p><a href="https://github.com/FloatingPragma/observer-patch-holography/blob/f6fb867cb27a886fd7150af6e93ccc5ff16e8d1d/model/candidate_laws/reciprocal_seam/openwave/row_14/bare_reference/README.md#would-two-means-suffice">Compare two mean changes</a> in receiver energy. The alternatives give the same interference but predict 0 and 0.21742410. A measured upper bound below 0.21056 including errors would exclude a tie under the stated assumptions.</p>'+
    freeTestLinks(free,'bareReference','bare-reference'));
}

function chargeClock(free){
  const d=free.chargeClock,x=d.cross,fmt=y=>(y/d.unit).toFixed(6),g=x.bands.filter(a=>a.stride===1);
  return more('Can two charge prices predict the half point?',
    '<p>The pair at '+d.cases[0].contact.join('–')+' opens once. On different copies a balancing charge starts at '+x.probe[0]+' or '+x.probe[1]+'. The pair waits undisturbed and tries to undo its opening once. The observers total the field work on every outcome. A smaller test charge predicts a reversal from +'+fmt(x.direct.gates[0].measured)+' at 100 records to '+fmt(x.direct.gates[1].measured)+' at 300.</p>'+
    '<p>Compared with keeping a record of which charge moved, the price difference falls from <strong>'+fmt(g[0].read[0])+' to '+fmt(g[5].read[0])+'</strong> as the observation time shortens. Separate charge prices predict a crossing of half between 0.030 and 0.032 per record. The measured ratios are '+fmt(g[3].read[0])+' and '+fmt(g[4].read[0])+'. Sampling only even waits gives the same bracket.</p>'+
    '<p>Keeping the location record gives one throughout. The final comparison converts the accumulated charge phase into work. This clock depends on the charge arrangement. An intrinsic change of the interaction strength remains open.</p>'+
    freeTestLinks(free,'chargeClock','charge-clock'));
}

function localCurrent(free) {
  const r=free.localCurrent,c=r.compact,a=c.contacts.flatMap(z=>z.patterns),u=r.unit;
  const span=(k,i)=>{const v=a.map(z=>100*z[k][i]/u);return Math.min(...v).toFixed(3)+'% to '+Math.max(...v).toFixed(3)+'%';};
  const count=c.contacts.filter(z=>z.archived!==0).length;
  const rows=r.late.map(z=>[z.positions.map(i=>['1–3','10–11','25–66'][i]).join(' → '),z.age.toLocaleString('en-US'),(100*z.share/u).toFixed(3)+'%',(100*z.outward/u).toFixed(3)+'%']);
  return more('Can one contact count a trapped quantum?',
    '<p>Level 202 · The two holders use <strong>five pulses</strong> at their shared contact. One supplied detector takes up the oscillation while ignoring the steady charge. Four consecutive linear pulses cannot do this with one such detector. Reading it disturbs the field.</p>'+
    '<p>Of '+c.contacts.length+' openings, '+count+' wrote and '+(c.contacts.length-count)+' recorded zero. The table uses fresh simulated copies with all '+a.length+' nearby patterns. First count how often the release succeeds. Only then ask how often the detector sees exactly one quantum on this line.</p>'+
    table(['Return','Release per attempt','One given release'],[['Ordinary',span('plain',0),span('plain',1)],['Corrected by 1/12 radian',span('corrected',0),span('corrected',1)],['Record the address first','25%',span('plain',2)]])+
    '<p>The count probability lasts for every free wait. A stopped oscillation would keep that number too. The phase changes by the next comparison. The archive supplies the openings. The calibration, coherent return and quantum readings are simulated.</p>'+
    '<p>Level 1 · Does the message bring all the work with it? At the chosen recovery times compare work near the receiver with the sender’s launch, using signed differences. A negative outward share means work enters in the next comparison. The charge stays at its contact.</p>'+
    table(['Sender → receiver','Wait','At receiver','Outward next'],rows)+
    freeTestLinks(free,'localCurrent','local-current'));
}

function passiveGroups(free) {
  const r=free.passiveGroups;
  const width=(k)=>{
    const rows=r.rows.filter(z=>z.pair[1]<4&&z.pair.every(i=>i%2===k));
    return (1e6*Math.min(...rows.map(z=>{const [a,b]=z.change.split('/');return Math.abs(a/b)}))).toFixed(6);
  };
  const single=Math.min(...r.forms.slice(0,4).map(z=>{const [a,b]=z.alone.split('/');return a/b}));
  return more('Can two nines stay together without a referee?',
    '<p>For a single nine the first loss of a signed group costs '+(single*1e6).toFixed(3)+' millionths of a field unit under the rational account below. All nine holders still connect at this price.</p>'+
    '<p>Isolate two copies and let both rearrange on disjoint contacts. Neither needs a fixed destination or a check at holder 13. With both nines neutral, the first breakup needs an account width of '+width(0)+' millionths of a field unit. With both positive it needs '+width(1)+' millionths. These are thresholds for two ordinary releases with rational work differences.</p>'+
    '<p>When the signs differ, opposite bookings on 17–19 transfer half a work unit and exchange the two charge assignments. Both groups of nine retain their three tags. Another preparation comes apart at zero. Its '+r.control.edge.join('–')+' booking leaves '+r.control.split[0].join(' and ')+' holders with all three triples still identifiable.</p>'+
    '<p>These bounds assume isolated contact operations. Overlapping exchanges paid only at the end can break them. Free travel remains open.</p>'+
    freeTestLinks(free,'passiveGroups','passive-groups'));
}

function groupInertia(free) {
  const s=free.groupInertia,r=s.cases;
  const [n,p]=r[4].blocks[0].rows,q=r[5].blocks[0].rows[1];
  const [a,b]=s.gap.split('/').map(Number);
  return more('Can moving all nine together measure their inertia?',
    '<p>Move each of the nine one contact and check the three tags at delivery. The return clock gives the same extra <strong>'+(a/b).toFixed(6)+'</strong> work for the neutral nine on all three routes. Moving just one triple gives it too. Two routes give incompatible rest energies if that whole work is counted as motion.</p>'+
    '<p>Now preserve all 36 internal distances. One booked transfer costs '+n.work.toFixed(6)+' for the neutral nine and '+p.work.toFixed(6)+' for the positive nine. Let the charged companion follow and the positive cost falls to '+q.work.toFixed(6)+'. The nine made the same trip. The reading includes field rearrangement and radiation, leaving the rest order open.</p>'+
    '<p>Keep the 17–19 opening coherent. All '+free.pairedDelivery.comparisons+' comparisons give the same difference, with visibility '+free.pairedDelivery.visibility.toFixed(6)+'. Missing a circulation changes the answer to '+free.pairedDelivery.missed_pulse.gap.toFixed(6)+' without changing a charge. <a href="'+free.inputs.pairedDelivery.url+'">Check both return settings ↗</a></p>'+
    freeTestLinks(free,'groupInertia','group-inertia'));
}

function intrinsicWork(free){
  const d=free.intrinsicWork,u=d.rows[5],v=d.rows[6],half=k=>(-Math.log(k.half_continue/d.unit)).toFixed(6),r=x=>(x/d.unit).toFixed(6);
  return more('Does the charge clock change a visitor’s bill?',
    '<p>One ordinary opening at '+d.rows[0].contact.join('–')+' sends out a pulse. The pair stays untouched. A colour at 78 exchanges with one neighbour. The visitor sees half the steady price effect at <strong>'+half(u)+' per record towards 20</strong> and '+half(v)+' towards 79. No one needs to report where the opening put the charge.</p>'+
    '<p>Near the earlier return’s half point the two visitors still see '+r(u.observed[1])+' and '+r(v.observed[1])+' of their steady effects. Propagation explains both. Under a stationary passive linear response, '+d.initial_bills.length+' exact mean bills at the opening fix the possible frequencies. A separate check detects a one-percent change planted at the charged beat. Intrinsic running remains open.</p>'+
    freeTestLinks(free,'intrinsicWork','intrinsic-work'));
}

function terminalLine(free) {
  const d=free.terminalLine,u=d.unit,v=d.contacts.flatMap(r=>r.patterns),a=v.flatMap(s=>s.ages);
  const low=k=>(Math.floor(Math.min(...a.map(r=>r[k].one))*10000/u)/100).toFixed(2)+'%';
  const upper=(Math.ceil(Math.max(...a.map(r=>r.marked.upper))*10000/u)/100).toFixed(2)+'%';
  return more('Can one final reading test for one quantum?',
    '<p>Each pair takes just one electric reading on each fresh copy. Choose one of '+d.certificate.weights.length+' delays after release. Count how often the voltage falls near the two values favoured by one quantum. The bound includes all larger numbers of quanta, however rare.</p>'+
    '<p>The corrected opening releases the signal on about 0.22% to 0.29% of attempts. Given release, '+d.contacts.length+' contacts and all '+v.length+' local patterns give these simultaneous 99% limits in simulated counts.</p>'+
    table(['Reference and preparation','Exactly one on the line'],[['Original zero, corrected','At least '+low('zero')],['Predicted midpoint, corrected','At least '+low('centre')],['Original zero, ordinary return','At least '+low('plain')],['Original zero, address recorded early','At most '+upper]])+
    '<p>Changing the zero changes the question. The midpoint comes from the two calibrated alternatives. A second test finds a change by count five that a stopped line misses. The electric scale and the rotation during the additional 50 records must be calibrated. Other lines can carry any number of quanta.</p>'+
    freeTestLinks(free,'terminalLine','terminal-line'));
}

function freeGroups(free){
  const r=free.freeGroups;
  const [a,b,c]=r.signals.slice(2);
  const [x,y]=r.rows[1].change.split('/');
  return more('What changes when the three groups are left alone?',
    '<p>Two openings at '+r.birth.map(k=>k.join('–')).join(' and ')+' leave three identifiable groups. The first reader distinguishes which of two groups gets the negative reading. The second checks whether the third makes the nine neutral or positive.</p>'+
    '<p>Separate quantum memories with shared randomness can score at most one. With no further swaps the score rises to '+a.score.toFixed(3)+' at count '+a.count+', falls to '+b.score.toFixed(3)+' at '+b.count+' and returns to '+c.score.toFixed(3)+' at '+c.count+'. It exceeds '+r.bound.minimum.toFixed(2)+' at least once every '+r.bound.window+' counts for the same incoming coherent wave. A permanent record of the two alternatives gives zero.</p>'+
    '<p>The three groups keep their addresses. An extra opening at 10–13 gives '+r.aliases[1].length+' possible assignments on the earlier preparation and only one here. On this nine alone the first possible loss releases '+(-x/y*1e6).toFixed(3)+' millionths of a field unit to a rational work account under isolated contact exchanges. The joint score alone cannot establish binding or free travel.</p>'+
    freeTestLinks(free,'freeGroups','free-groups'));
}

function recoilAccount(free) {
  const [a,b]=free.recoilAccount.layouts;
  return more('Can the nine be priced without choosing where the companion waits?',
    '<p>Compare '+a.paths.length+' routes on the earlier layout and '+b.paths.length+' on the new one. Individual readings change when a wave is added. The weighted average cancels it. Moving the companion to holder 10 leaves the same answer.</p>'+
    '<p>The nine charge readings fix a part of the field work. On the new layout the neutral group needs <strong>'+b.records[0].banks[0].gap.toFixed(6)+' or '+b.records[1].banks[0].gap.toFixed(6)+'</strong> more, depending on the first opening. A separate price for the two upper labels can reverse the mean difference to '+b.two_upper.toFixed(6)+' while keeping every return signal. Under the additive and nonnegative regional assumptions, a separate upper-versus-vacancy cost below '+(Math.floor(b.extra_upper.after_error*1e6)/1e6).toFixed(6)+' would settle both signs. This cost is unmeasured.</p>'+
    freeTestLinks(free,'recoilAccount','recoil-account'));
}

function phaseResponse(free){
  const d=free.phaseResponse,h=d.rows.find(r=>r.age===13),r=x=>(x/d.unit).toFixed(6),n=x=>x.toLocaleString('en-US');
  return more('Can a charged opening hide a phase on two incoming quanta?',
    '<p>On fresh Level 1 copies compare the exchange sign at '+d.contact.join('–')+' after 13 records. One incoming quantum at a time predicts the signs for all '+(d.pairs-d.prices.length)+' distinct pairs of frequencies. For lines '+d.held[1].join(' and ')+' the sign average is <strong>'+r(h.native[1][0])+'</strong>. An inserted phase gives '+r(h.switch[1][0])+' while keeping the same work probabilities for these inputs.</p>'+
    '<p>With randomly varied incoming waves the ordinary exchange gives no wrong signs in '+n(d.attempts)+' simulated trials. The inserted phase gives '+n(d.counts.relative[0])+'. Apply it to both charge paths and the sign test misses it. A separate receiver at '+d.receiver.join('–')+' catches it on '+n(d.counts.common[1])+' trials. For the ordinary opening, the two tests give a joint match above '+(Math.floor(1e6*d.average/d.unit)/10000).toFixed(4)+'% on average over these random waves at 99% confidence. This needs calibrated swaps, incoming waves and a receiver. Exact agreement would fix the opening on this preparation. The finite run leaves higher counts open. No intrinsic change of strength appears here.</p>'+
    freeTestLinks(free,'phaseResponse','phase-response'));
}

function wholeOpening(free) {
  const d=free.wholeOpening,s=d.contacts.flatMap(r=>r.patterns),a=s.flatMap(p=>p.records),later=a.filter(k=>k.age);
  const low=(Math.floor(Math.min(...a.map(k=>k.bounds[3]))*1e4/d.unit)/100).toFixed(2);
  return more('Can one contact recognize the whole opening?',
    '<p>At '+d.contacts.length+' Level 202 contacts keep every attempt. The two holders read location and voltage together. On fresh copies they compare exchanging the two charges and updating the link with leaving both alone. The simulated 99% lower bound for joint agreement with the prediction is <strong>'+low+'%</strong>.</p>'+
    '<p>Can the line and the address be explained separately, even allowing shared randomness? This depends on how the two holders assign the field to the charge.</p>'+
    table(['Comparison','Separate accounts excluded'],[['Agreement alone, charge includes the full link change',a.filter(k=>k.bounds[3]>k.bounds[4]).length+' of '+a.length],['Using both readings directly, same convention after launch',later.length+' of '+later.length],['Leaving the transverse wave on the line, including launch',a.length+' of '+a.length]])+
    '<p>When the other writes are zero, every adjacent pair of appointments through count six rules out making both separable by any fixed change of line coordinates for each address. All '+(6*d.contacts.length)+' pairs pass. An early copy of the location removes the sign. Stopping the wave spoils the voltage. Even a phase change invisible to number counts can spoil the sign. The addresses stay fixed. The test requires calibrated clocks, exchange and voltage.</p>'+
    freeTestLinks(free,'wholeOpening','whole-opening'));
}

function collectiveCharge(free){
  const r=free.collectiveCharge,z=r.signals.find(s=>s.count===131);
  const pct=x=>(100*x).toFixed(1)+'%';
  return more('Can two local readers locate six unseen charges?',
    '<p>Leave the six colour names random. Two ordinary openings at '+r.contacts.map(a=>a.join('–')).join(' and ')+' and four local sign comparisons locate a single arrangement among '+r.candidates.toLocaleString('en-US')+' possible six-holder sets. There is only one way to make three connected triples in a connected nine.</p>'+
    '<p>The readings at count '+z.count+' certify at least '+pct(Math.min(...z.moduli)**2)+' intact on each charge pattern. Even with 0.01 error per sign product, the calculated readings certify more than '+Math.floor(100*Math.min(...r.cases.map(v=>v.noisy)))+'% at any count. The comparison allows collective changes that conserve total work. A separate store can start at any price or mixture of prices, without coherence between different prices.</p>'+
    '<p>A neutral move from '+r.controls.split[0]+' to '+r.controls.split[2]+' can split the ten holders into '+r.controls.parts.join(' and ')+' at zero final field cost. Both joint signs vanish. A driven colour move can fool the readers. These are charge groups. Their physical flavour and unrestricted binding remain open.</p>'+
    '<h4>Can a fresh replacement fool both readers?</h4><p>Privately change the two opening phases on fresh copies. Seven neighbours report eight boundary readings. Each endpoint must hold a single, with one upper and one lower per pair. At count 131 the predicted signs certify at least 90.8% recovery of each charge pattern without a work assumption.</p>'+
    '<p>A driven colour move fails the boundary sum, missing neutral members fail the load check and a fresh copy misses the private phases. This requires a common response with no access to the settings except through the prepared signal. Recovery at an appointment leaves earlier separation and return possible.</p>'+
    '<p>Eight pairs of phase choices give 32 sign products. The private choices can reveal a replay even if it produces the correct charge pattern. The comparison still permits a record of whether the two opening bits agree.</p>'+
    '<p class="sources"><a href="LSS/data/observer-readings/private-cut.json">32 predicted products</a> · <a href="journal.html#private-cut">Private phase test</a> · <a href="https://github.com/FloatingPragma/observer-patch-holography/blob/1c68a106ed618e539c1a073d6326edd32c2ac4e3/model/candidate_laws/reciprocal_seam/openwave/row_13/collective_charge/private_cut/README.md">Derivation and controls</a></p>'+
    freeTestLinks(free,'collectiveCharge','collective-charge'));
}

function upperCost(free) {
  const s=free.upperCost,d=s.requirement;
  return more('Can one upper be weighed against a vacancy?',
    '<p>Move one neutral upper across 12–16 and back. Count only the outward strokes on one alternative and only the returns on the other. A complete local work meter accurate to 1/36 on 95% of summed readings in each direction would make '+d.needed+' repetitions useful.</p>'+
    '<p>A plus rate above <strong>'+d.max_plus.toFixed(6)+'</strong> would bound the price by 1/180 and leave a neutral excess of at least '+(Math.floor(d.guarantee[1]*1e6)/1e6).toFixed(6)+'. The electric meter gives a perfect return even when a separate stock price reverses the ordering. Its charged calibration alone cannot settle that price.</p>'+
    freeTestLinks(free,'upperCost','upper-cost'));
}

function sourceScale(free){
  const d=free.sourceScale,r=x=>(x/d.unit).toFixed(6),t=d.tests.find(t=>t.age===2);
  return more('When does a moving colour first change the other charge’s phase?',
    '<p>Move one colour from '+d.visitor_contact.join(' to ')+' before an ordinary opening at '+d.contact.join('–')+' on Level 1. The steady charge and the pulse it sends cancel in the first phase reading. After two records both contacts predict the same shift of <strong>−1/135 radian</strong>. Changing just the pulse keeps the first reading at zero and shifts the second from '+r(t.observed)+' to '+r(t.altered)+'.</p>'+
    '<p>On fresh copies each of '+d.lines.length+' frequencies gives the same calibrated strength. Together they predict the steady price difference '+r(d.static_link)+'. Random incoming waves and two colour placements give a mean joint match above '+(Math.floor(1e4*Math.min(...d.signs.map(s=>s.lower))/d.unit)/100).toFixed(2)+'% in each simulated comparison at 99% confidence, assuming exact calibration.</p>'+
    '<p>A changed rule passes every first step, then changes the chance of staying on lines '+d.held[1].join(' and ')+' from one half to '+r(d.stay[1])+'. With a fixed step and no hidden memory, exact tests across all commands would also determine later steps in this sector. Finite counts leave rare inputs open. The delay here comes from propagation. No intrinsic change in coupling was resolved.</p>'+
    freeTestLinks(free,'sourceScale','source-scale'));
}

function freeTestLinks(free, key, anchor) {
  const scope = ['terminalLine','wholeOpening'].includes(key) ? 'Simulated Level 202 · ' : key === 'localCurrent' ? 'Simulated Level 202 and Level 1 · ' :
    free[key]?.manifest_sha256 === free.materialSignal.manifest_sha256 ? 'Simulated Level 1 · ' : '';
  return '<div class="sources note">' + scope + '<a href="' + free.inputs[key].url +
    '">Calculation and controls ↗</a> · <a href="journal.html#' + anchor +
    '">Journal</a> · <a download href="' + file('free-tests') +
    '">Download data and controls ↓</a></div>';
}

function equalVisit(free) {
  const r = free.visit;
  return more('Can equal visits launch a single quantum?',
    '<p>On each copy two neighbours open a pair. After one local record they exchange their stocks. One record later they try to undo the opening. A launch flag means two singles remain and the charge is back on its original side. Count failures too. Now let the radiation travel freely.</p>' +
    controls(select('equal-level','Contacts to compare',[
      ['all','All four levels'], ...r.levels.map((_,i)=>[i+1,'Level '+(i+1)]),
      ['native','Archived strict contacts only']],'all')) +
    '<div id="equal-report" aria-live="polite"></div>' +
    '<p>The receiver compares the detected radiation with a packet predicted from the two possible charge paths. In the control the field stands still while the receiver advances its prediction. A count of quanta alone misses this difference. A clock mismatch could also make the packet fail.</p>' +
    '<p>Only the contact geometry and original strict service labels come from the archive. The launch, free comparison and detector are simulated. The resulting bound concerns radiation after a successful preparation.</p>' +
    freeTestLinks(free,'visit','equal-visit'));
}

function wireEqualVisit(free) {
  const v=free.visit;
  function show(key) {
    const x=key==='all'?v.all:key==='native'?v.native:v.levels[Number(key)-1];
    const z=free.binary, b=key==='all'?z.all:key==='native'?z.native:z.levels[Number(key)-1];
    el('equal-report').innerHTML=
      '<p><strong>'+fmt(x.launching)+' of '+fmt(x.contacts)+'</strong> contacts can launch. The '+fmt(x.contacts-x.launching)+
      ' bridges never give the flag. Across all selected contacts, both directions included, the flag rate is <strong>'+
      (100*x.mean_success).toFixed(5)+'%</strong> per attempt.</p>' +
      '<p>Given a flag, the detector gives a probability of at least <strong>'+(Math.floor(x.detector_lower*1e5)/1000).toFixed(3)+
      '%</strong> for exactly one quantum in the predicted packet and none elsewhere, at every available wait. Keep a private record of the charge path and the best such probability is below '+
      (Math.ceil(x.marked_max*1e4)/100).toFixed(2)+'%.</p>' +
      table(['Records after launch','Best packet match with field stopped','Contacts above 94% in control'],
        x.frozen.map(r=>[fmt(r.wait),(100*r.maximum).toFixed(3)+'%',fmt(r.over_94)])) +
      '<h4>Can one yes or no answer identify the packet?</h4>' +
      '<p>Mix the signal with a reference shaped like the predicted packet. Keep the power fixed and vary the phase at random among twelve settings. Ask only whether the retained output clicks. If the field stops while the reference advances, the upper bound after 13 records rules out a 94% match.</p>' +
      table(['Reference powers','Lowest bound after a flag','Highest stopped bound at 13'],
        [['One',b.single_min,b.stopped[2].single_upper],['Two',b.two_min,b.stopped[2].upper],['Three',b.minimum,b.stopped[2].upper]]
        .map(([name,lo,hi])=>[name,(Math.floor(lo*1e5)/1000).toFixed(3)+'%',(Math.ceil(hi*1e5)/1000).toFixed(3)+'%'])) +
      '<p>These are simulated probabilities allowing an error of 0.0001 per dark reading rate. One and two powers were tested after the three-power plan. With two powers even an error of 0.0015 leaves a lower bound of '+(Math.floor(b.two_min_relaxed*1e5)/1000).toFixed(3)+'%. A conservative 99% interval for one appointment at that precision costs '+fmt(z.two_per_power_at_99)+' successful copies per power. This assumes a complete detector and an independently calibrated reference.</p>'+
      '<p><a href="journal.html#binary-packet">Detector controls</a> · <a href="'+free.inputs.binary.url.replace('/tree/','/blob/')+'/BINARY.md">How to read the bounds ↗</a></p>';
  }
  show(el('equal-level').value);
  on('equal-level',show);
}

function freeBarrier(free) {
  const b=free.barrier;
  return more('Can separation cost nothing at the end but require work on the way?',
    '<p>On Level 1, try moving the middle triple from 10, 11 and 36 to 33, 35 and 74. Allow every order of exchanges within the seven-site patch, including simultaneous moves on disjoint contacts. The field can end at the same price. What is the least extra work needed along the way?</p>' +
    table(['Launch','Eligible assignments','Smallest lower bound with waits','Least peak without waits'],
      [b.neutral,b.positive].map((x,i)=>{
        const p=x.peak_index_relaxed_nominal;
        const low=k=>Math.min(...p.map(t=>t[k]))/b.unit;
        return [i?'Positive':'Neutral',p.length+' of 81',low(1).toFixed(9),low(2).toFixed(9)];
      })) +
    '<p>The table uses a stationary start and lets each assignment pick its route. Even allowing the small starting radiation, the peak exceeds 0.0122797 with free waits. One shared plan of '+b.common.schedule.length+
    ' exchanges needs about <strong>'+(b.common.peak/b.unit).toFixed(6)+'</strong> without waits.</p>' +
    '<p>Require exact energy conservation at each set of disjoint exchanges, including the supply, with every other link untouched. No charge can start moving on these launches. A changed layout lets a store of 2/9 pay to move a triple. On the original positive launch '+
    b.positive.counts.neutral_moves+' assignments can separate all three triples just by moving neutral members. A separate probe can still connect them. These are controlled moves. The result gives no general breakup energy.</p>' +
    '<h4>How small a change can move charge?</h4>'+
    '<p>Require exact energy conservation, including any supply. If only two different charges swap places, the steady part of at least 101 of the 105 seam readings must change. Several holders acting together can change the pattern on just four. None can do it on three.</p>'+
    table(['Preparation','Disjoint choices rejected','Four seams taking 1/18','Four seams returning 1/18','No store needed from'],
      Object.entries(free.change.families).map(([name,r])=>{
        const read=cost=>r.changes.find(([n,z])=>n===4 && z===cost)?.[2]??0;
        const [row,sign]=name.split('_');
        return ['OW-'+row+' '+sign,fmt(r.matchings),fmt(read('1/18')),fmt(read('-1/18')),row==='13'?'5 seams':'6 seams'];
      }))+
    '<p>Counts include distinct moves of the same preparation. The last column gives the smallest operation achieved anywhere in that family. These moves need a controller. Neutral movement can separate the nine without changing their charges. Relocating a companion even allows a one-seam charge change.</p>'+
    '<p><a href="journal.html#first-change">First charge change</a> · <a href="'+free.inputs.change.url+'">All supports ↗</a></p>'+
    freeTestLinks(free,'barrier','free-barrier'));
}

function commonRest(free) {
  const r=free.rest, full=r.launches.find(x=>x.duty_x2===2);
  const amount=n=>(n/1e9).toFixed(6);
  return more('What does the whole separated product cost?',
    '<p>On Level 1, compare a neutral group of nine with a positive group and its balancing negative companion. Keep the full field price, including the companion. Let the nine rearrange on any connected set of holders or on a ten-site path with one gap. At full preparation the neutral mean is '+
    amount(full.N_mean)+'.</p>' +
    table(['Minimum distance to companion','Least product price','Gap from neutral mean'],
      full.thresholds.map((x,i)=>[x.clearance+(x.clearance===1?' contact':' contacts'),
        amount(Math.min(...Object.values(r.floors).map(y=>y.records[i].minimum_lo))),
        (x.min_gap>0?'+':'')+amount(x.min_gap)])) +
    '<p>Now allow any layout on the sphere, but keep the complete energy distribution, with no outside power. For a separation of at least four contacts only one arrangement of charges has an allowed energy. Its colour at '+
    r.spectrum.far[0].colours[0]+' is too far from any other colour to form a connected triple. Three such triples are impossible under these conditions.</p>' +
    '<p>At two contacts, moving only neutral members can give three connected triples on one assignment. These comparisons test a closed reaction. They leave the two isolated rest masses unresolved.</p>' +
    freeTestLinks(free,'rest','common-rest'));
}

function freeCrossing(free) {
  const r=free.crossing, first=r.comparisons[0];
  return more('Can a nearby opening change the price of a crossing?',
    '<p>At '+r.contacts+' Level 202 contacts a separate opening on the same face changes a later exchange price. For example, compare a transfer with zero at '+
    first.writer.map(owner).join('–')+'. At '+first.to.map(owner).join('–')+
    ' the difference in electrical work starts at zero and reaches '+first.price1+' after one local record. Its long-wait average is '+
    first.stationary+'. Nobody intervenes during the wait.</p>' +
    '<p>At each opportunity either read the price or wait one more record. Change the chance of continuing. Divide by the long-wait average. Use the first four prices to predict the full comparison.</p>' +
    table(['Chance to continue','Counts 0 to 16','Full prediction','Start one later'],
      r.schedule.map(x=>{
        const [a,b]=x.q.split('/').map(Number);
        return [(100*a/b).toFixed(2)+'%',x.finite.toFixed(7),x.predicted.toFixed(7),x.one_late.toFixed(7)];
      })) +
    '<p>The response passes half at a continuation chance of <strong>'+(100*r.half_q).toFixed(5)+
    '%</strong>. Later counts cannot reverse the results at 42.50% and 42.51%. Start one record later and the response stays above half.</p>' +
    '<p>A separate calibration predicts all '+r.summary.phase_checks+' phase readings. The stationary and oscillating parts give the same strength. Free propagation and the timing of the reading explain this change in price. The interaction itself has no resolved change on these contacts.</p>' +
    '<p>Compare the work including the magnetic term. Its half point moves to <strong>'+(100*free.work.work_half).toFixed(5)+'%</strong>. Starting a record later moves this one to '+(100*free.work.late_work_half).toFixed(5)+'%.</p>' +
    '<p>On separate Level 1 copies use the equal visits launch. Count one and two quanta in each line with none elsewhere. The inferred strength is 1/54 across all 26 frequencies. The last column shows a deliberately varied response on the same reader.</p>'+
    table(['Source','Smallest two-count probability','Largest','Planted strength range'],free.lines.contacts.map(r=>{
      const show=v=>v.toExponential(3);
      const a=r.control.strength;
      return [r.owners.join('–'),show(Math.min(...r.observed.two)),show(Math.max(...r.observed.two)),Math.min(...a).toFixed(5)+' to '+Math.max(...a).toFixed(5)];
    }))+
    '<p>These are predictions per attempt. A finite measurement can easily miss the weakest lines.</p>'+
    '<p><a href="'+free.inputs.lines.url+'">Count comparison ↗</a></p>'+
    '<h4>Do slower and faster signals give different strengths?</h4>'+
    '<p>Use the three sharp Level 1 pulses. Split each pulse, delay one arm by three local records and recombine. One output favours slow oscillations and the other fast ones. Use a fresh copy for each click. Compare the faster strength divided by the slower strength after calibrating each output.</p>'+
    table(['Contact','Three-record ratio','Inserted rise','Two separate bands','Inserted rise in bands'],
      free.delay.records.map(r=>{
        const {registered:a,planted:b}=r.cases;
        return [r.owners.join('–'),...[a.soft_ratio,b.soft_ratio,a.hard_ratio,b.hard_ratio].map(x=>x.toFixed(5))];
      }))+
    '<p>Any steady rise or fall across the 26 illuminated frequencies would change the exact ratio. Increases and decreases can cancel. The separate bands use 27 settings. The readings assume calibrated delays and sharp pulses. Nothing here identifies a particle mass at the band edge.</p>'+
    '<p><a href="journal.html#port-delay">Delay test</a> · <a href="'+free.inputs.delay.url+'">Frequency controls ↗</a></p>'+
    freeTestLinks(free,'crossing','free-crossing'));
}

function confinedLinks(confined, key, anchor) {
  return '<div class="sources note"><a href="' + confined.inputs[key].url +
    '">Calculation and controls ↗</a> · <a href="journal.html#' + anchor +
    '">Journal</a> · <a download href="' + file('confined-and-mediated') +
    '">Download comparisons and raw traces ↓</a></div>';
}

function confinedBirth(confined) {
  const b = confined.birth;
  return more('Can a birth stay on just two faces?',
    '<p>On Level 202 at radius 7,904, ' + b.shared + ' of ' + fmt(b.register) +
    ' pairs of faces have a strict opening on their common seam. The archived draw moved charge there in ' +
    b.written + ' cases. A zero is a genuine reading on the others.</p>' +
    controls(select('confined-case','Shared opening', b.records.map((r,i) =>
      [i, r.faces.join('–') + ' · ' + (r.archived ? 'transfer' : 'zero')]), 0)) +
    '<div aria-live="polite" id="confined-report"></div>' +
    '<p>Compare the two possible outcomes of that one opening on matched copies. Three successive readings at another edge always show a change. Its size exceeds 1/11 in thirds on at least one interval. It never reaches an outside seam. Other signals can still cross the same region. All ' +
    b.rim_controls + ' comparison openings on an outer edge change an outside reading immediately.</p>' +
    '<p>On separate coherent copies, try to undo the opening. Nearby charges can rotate the interference signal in different directions. Compare each group of reports before averaging their strengths. Pooling first can hide a strong signal. The archive holds sharp readings only.</p>' +
    confinedLinks(confined, 'birth', 'confined-birth') +
    '<h4>Can two holders recognize the transfer on their own?</h4>' +
    '<p>Use only three successive readings on the selected contact. The simulation starts from the archived draw. Try another interval. A nearby transfer can make a zero oscillate.</p>' +
    controls(select('single-start','First record', Array.from({length:15},(_,i)=>[i,i+' to '+(i+2)]),14)) +
    '<div id="single-local" aria-live="polite"></div>' +
    '<p>Compute (9 × first − 11 × middle + 9 × last) / 7. Above 15/14 read +3, below −15/14 read −3. Otherwise read zero. Use the unrounded numbers. Check for a change greater than 1/22 separately.</p>' +
    '<p>All 1,230 simulated windows pass. Three archived zeros pick up nearby oscillations. A separate quantum pointer reads the stationary part with worst predicted error below 0.51% at the stated precision. That instrument alone cannot establish oscillation.</p>' +
    confinedLinks(confined, 'single', 'local-transfer'));
}

function wireConfinedBirth(confined) {
  function local() {
    const i=Number(el('confined-case').value), n=Number(el('single-start').value);
    const r=confined.single.contacts[i];
    const values=confined.traces[i][r.shot0].slice(n,n+3).map(fraction=>{
      const [a,b]=fraction.split('/').map(Number);
      return a/b;
    });
    const [a,b,c]=values;
    const g=(9*a-11*b+9*c)/7;
    const result=g>15/14?3:g< -15/14?-3:0;
    const moving=Math.max(Math.abs(b-a),Math.abs(c-b))>1/22;
    el('single-local').innerHTML=table(['First','Middle','Last','Stationary part'],
      [[...values,g].map(x=>x.toFixed(5))]) +
      '<p>Recovered transfer <strong>' + result + ' thirds</strong>. ' +
      (moving?'The signal changes.':'The signal stays flat.') + '</p>';
  }
  on('single-start',local);
  function show(value) {
    local();
    const r = confined.birth.records[Number(value)];
    const outside = r.controls.length ?
      table(['Outer opening','Outside witnesses','First change in thirds'],
        r.controls.map(c=>[c.owners.map(owner).join('–'),c.outside.map(owner).join('–'),c.change])) :
      '<p>No other strict opening on this rim. No outside control is available for this case.</p>';
    el('confined-report').innerHTML =
      '<p>Faces ' + r.faces.join(' and ') + ' share the contact between ' + r.owners.map(owner).join(' and ') +
      '. The first holder records <strong>' + r.archived + ' thirds</strong> on draw 0. Compare ' +
      r.write + ' thirds with zero. At the first update a different seam changes by ' +
      r.rim1 + ' thirds. The pair has ' + r.seams + ' seams.</p>' +
      outside +
      table(['Comparison of the interference signal','Strength'],
        [['Keep nearby reports separate · lower bound at every wait',r.all_wait_visibility_floor.toFixed(10)],
         ['Pool first · weakest among waits 0–256, at ' + r.weakest,r.blind_min_0_256.toFixed(10)]]);
  }
  show(el('confined-case').value);
  on('confined-case',show);
}

function localExit(confined) {
  const r=confined.exit;
  return more('How many seams must change for a breakup?',
    '<p>On Level 1, give the nine any number of moves. Each must preserve the energy distribution of every input. Limit how many electric links a single move can change. Track whether a colour reaches a new site and whether three separate, internally connected triples retain the original charge totals.</p>' +
    table(['Launch','Five seams · colour leaves','Six seams · three separate triples','Three seams · changed layout, colour leaves'],
      [r.neutral,r.positive].map((x,i)=>{
        const w=x.gates.words;
        return [i?'Positive':'Neutral', w.five_edge_colour+' of 81',w.six_edge_three+' of 81',w.three_edge_control+' of 81'];
      })) +
    '<p>These are successful assignments for supplied moves. With four seams or fewer a colour cannot leave the original nine. Five still cannot give all three pieces with a colour gone. Both exclusions allow a radiation probability below one in ten million per terminal observation.</p>' +
    '<p>A probe outside the nine can still link the groups. The last column changes the placement and breaks up a triple. The original groups resist the same move. The model has yet to show the successful moves happening on their own.</p>' +
    confinedLinks(confined, 'exit', 'local-exit'));
}

function restResponse(confined) {
  const r=confined.rest, original=r.comparisons[0].original;
  const amount=x=>(x/1e9).toFixed(6);
  return more('What remains after moving the nine out and back?',
    '<p>On Level 1, shift every member one place, then return them all. Compare the extra field energy once the holders have stopped. A positive gap means the neutral launch left more. Try all ' +
    fmt(r.directed_paths) + ' directed paths. Each holder counts the waits on its own record.</p>' +
    table(['Launch setting','Smallest gap with varied waits','Largest gap','Reversals with short waits'],
      r.comparisons.map(x=>[x.duty_x2===2?'Full':'Half',amount(x.trip.minimum),amount(x.trip.maximum),
        x.fixed_legs.negative + ' paths'])) +
    '<p>Independent waits from ' + r.waits.join(' to ') + ' records cancel interference on average. On the original holders the full-setting gap is <strong>' + amount(original.trip_gap) +
    '</strong> wherever the companion sits. Keep a varied wait only at the turn and allow just one record between moves on each leg. Some signs reverse.</p>' +
    '<p>A controller supplied the trip. The energy left behind measures a response to motion. It cannot by itself tell which group has the greater rest mass.</p>' +
    confinedLinks(confined, 'rest', 'rest-response'));
}

function mediatedPrice(confined) {
  const rows=confined.mediated.flatMap(x=>{
    const turn=x.banks.find(b=>b.kappa===18 && b.arm==='turn');
    return [9,19].map(n=>{
      const [score,both,one]=turn.samples[n];
      return [x.radius+' bonds',n,one.toFixed(6),both.toFixed(6),score.toFixed(6)];
    });
  });
  return more('Can a third charge link disjoint crossings?',
    '<p>On Level 4, the 288–290 and 481–482 transfers share no link. Each overlaps the possible transfer of a third charge. Leave that charge alone. Moving the first probe makes no difference to the second probe’s bill.</p>' +
    '<p>Now use one controlled operation that mixes the two locations of the third charge. Move that appointment within the same ' +
    confined.prices.total + ' local records. Compare the size of the price change for one crossing direction with the result of combining both directions. Every outcome counts.</p>' +
    table(['Third charge radius','Mix at record','One direction','Both directions','Joint test'],rows) +
    '<p>On calibrated detectors any mixture of independent probe preparations scores at most 1 in the joint test. At record 19 the two-bond case scores 2.932817 and the 1.5-bond case scores 0.745918, even though the price changes agree. Keeping an initial private record of the third charge’s location erases the price change and the excess.</p>' +
    '<p>Both radii first pass half the maximum change at record 7 for one direction and 4 for both. The timing and the choice of comparison set this scale. No automatic mixing has been shown.</p>' +
    confinedLinks(confined, 'mediated', 'mediated-price'));
}

function separationLinks(t, key, anchor) {
  return '<div class="sources note"><a href="' + t.inputs[key].url +
    '">Calculation and controls ↗</a> · <a href="journal.html#' + anchor +
    '">Journal</a> · <a download href="' + file('charge-and-separation') +
    '">Download comparisons and raw traces ↓</a></div>';
}

function movingEnds(t) {
  const long=t.ends.records.long;
  return more('Do both changes leave the sender?',
    '<p>Level 202, radius 7,904. Compare a double to a vacancy at one address. No exchange is booked. The first sender and its current are archived. Other settings and repeated openings are simulated. Switch senders and compare the final charge averages with the first signed record.</p>' +
    controls(select('ends-sender','Opening with the double',[
      ['split', t.openings.split.source+' · archived'], ['rival',t.openings.rival.source+' · reversed']],'split')) +
    '<div aria-live="polite" id="ends-report"></div>' +
    '<p>Both senders give the same final charge distribution. For the archived sender, both extra load units have left home after three changed repairs. A relay of new pairs explains the readings. A wave added to fixed charges cannot do this.</p>' +
    '<p><strong>Try a longer path.</strong> This separate comparison starts at ' + owner(t.openings.long.source) +
    ' and reaches ' + owner(long.path[0]) + '. One end stays at home. Average successive cuts from the far end towards the sender. Each cut reads a difference of zero or −e. Can their average be exactly −e/2?</p>' +
    controls(select('ends-width','Number of cuts',long.weighted.map(row=>[row.width,String(row.width)]),8)) +
    '<div aria-live="polite" id="ends-ramp"></div>' +
    '<p>These counts are exact model weights. Every sharp sum on the path stays integral. Half a charge in the average does not identify a separate half-charged particle.</p>' +
    separationLinks(t,'ends','two-ends'));
}

function wireMovingEnds(t) {
  function sender(key) {
    const r=t.ends.records[key], a=t.openings[key].events[0];
    const [x,y,current]=a[3][1];
    el('ends-report').innerHTML=table(['Observer','Mean difference in e'],
      r.path.map((k,i)=>[owner(k),(r.double_minus_vacant_q2[i]/2).toFixed(1)])) +
      '<p>First changed contact, viewed from ' + owner(a[1]) + '. Signed load contrast <strong>' +
      (x>y?'+':'') + (x-y) + '</strong>. Outward change on the matched draw <strong>' +
      current + ' thirds</strong>. The contrast always identifies the sender. A zero electric change alone fits both.</p>';
  }
  function ramp(n) {
    const row=t.ends.records.long.weighted[Number(n)-1], counts=row.counts;
    el('ends-ramp').innerHTML='<p>Exactly −e/2 on <strong>' + (counts[n/2] || 0) + ' of ' +
      counts.reduce((x,y)=>x+y,0) + '</strong> equally weighted assignments. Variance in e² is ' + row.variance + '.</p>' +
      table(['Mean in e', 'Assignments'],counts.map((v,i)=>[(-i/n).toFixed(3),v]));
  }
  sender(el('ends-sender').value);
  ramp(el('ends-width').value);
  on('ends-sender',sender);
  on('ends-width',ramp);
}

function separationLimit(t) {
  const r=t.isolation, groups=[r.neutral,r.positive], shells=t.outside.results;
  const mean=x=>(x/1e9).toFixed(6);
  return more('Can all nine keep their readings after separation?',
    '<p>On Level 1, choose one final observation. Among copies with the same nine occupied sites require both weak and colour reports at each site, each on at least 30% of those copies. Keep the full energy distribution and the original stocks. How often can a disconnected placement pass?</p>' +
    table(['Launch','Upper probability','Companion located','Three separate groups possible without the test'],groups.map((x,i)=>[
      i?'Positive':'Neutral',(x.pooled_at_30_percent_upper_in_1e10/1e10).toFixed(10),
      (x.split_at_30_percent_upper_in_1e10/1e10).toFixed(10),x.sharp.words.three+' of '+x.prices+' patterns'])) +
    '<p>The first two limits are below one in a million. Equal-energy splits losing the local signature are possible. The last column counts opportunities, not decay probabilities. Free waits also leave an already separated control still.</p>' +
    separationLinks(t,'isolation','separation-limit')) +
    more('Does a more distant receiver fix the ordering?',
      '<p>Keep the nine together on the 80-owner sphere. A positive gap means the neutral group costs more. First blend the electric readings at each placement, then square. Use the most favourable fixed blend for each minimum distance. Compare actually routing to a receiver chosen at random with those weights.</p>' +
      table(['Minimum contacts','Full blend','Half blend','Full random return'],shells[0].shells.map((x,i)=>[
        x.radius,mean(x.gap_equalized),mean(shells[1].shells[i].gap_equalized),mean(x.gap_schedule)])) +
      '<p>Full and half describe two launch settings. At four contacts or more every fixed blend gives the positive preparation a higher mean price. These comparisons include the return. The isolated rest ordering remains open.</p>' +
      separationLinks(t,'outside','outside-return'));
}

function incidentResponse(t) {
  const banks=t.gain.banks, sample=banks[1].example;
  return more('Does the radius set the change in price?',
    '<p>The 1–3 opening can feel an incoming wave. Hold its radius at half a bond. On fresh copies illuminate it at each of 26 spatial scales and measure the price of crossing. Change only the time between the two returns. The half point is relative to each timing’s own peak.</p>' +
    table(['Records','Half point × radius','Last k below','First k above'],banks.map(x=>[
      x.records_per_window,x.half_kR.toFixed(6),...x.bracketing_lines.map(j=>Math.sqrt(t.prices.modes[j][1]/t.prices.modes[j][0]).toFixed(6))])) +
    '<p>One calibrated strength accounts for all 104 contrasts. Correcting for the power seen between visits leaves a spread below 10⁻¹¹. The half point moves with the timing.</p>' +
    '<p>At spatial scale ' + sample.k.toFixed(6) + ', the single-quantum price ratio ' + sample.one_ratio.toFixed(8) +
    ' falls below ' + sample.classical_lower.toFixed(8) + ', the limit for independent random coherent additions on this isolated line matching the three measured powers. This example was chosen after the scan. It distinguishes the incident signal.</p>' +
    separationLinks(t,'gain','incident-response'));
}

function terminalLinks(t, key, anchor) {
  return '<div class="sources note"><a href="' + t.inputs[key].url +
    '">Calculation and controls ↗</a> · <a href="journal.html#' + anchor +
    '">Journal</a> · <a download href="' + file('terminal-comparisons') +
    '">Four simulated comparisons ↓</a></div>';
}

function staggeredReception(t) {
  const c=t.capture, p=t.ports;
  const pass=Object.entries(c.fixed).filter(([,x])=>x[0]>0).map(([k])=>k.split('/')[0]);
  return more('Can two pairs catch a quantum signal?',
    '<p>On fresh Level 1 copies, 10–11 closes after one record. Start 26–60 after 43 more and 65–67 two later. Stop both after another two records. Ignore the field. No result from the sender guides either receiver.</p>' +
    table(['Comparison', 'Lower bound', 'Upper bound'], [
      ['Six inputs with blank flag',c.fixed[c.selected]], ['Source path copied privately',c.controls.marked],
      ['Trials shuffled',c.controls.shuffled], ['All eight local flags corrected',p.bounds[c.selected]],
      ['Corrections lost',p.no_correction]
    ].map(([name, a])=>[name, ...a.map(x=>x.toFixed(9))])) +
    '<p>Above zero rules out a measurement followed by preparation. The first test counts failures in the denominator. Its fixed detector passes delays ' +
    pass.join(', ') + ' among 0 through 50. The second uses local coherent memories and keeps every opening. Both assume error at most 10⁻⁶ per signed expectation. These settings were chosen after exploration.</p>' +
    '<p>With one write per pair and no further controls, opening together and closing together always admits a classical explanation on this detector. One record of head start suffices with a separately chosen detector. Radiation between stationary pairs explains the successful readings.</p>' +
    terminalLinks(t,'capture','staggered-reception'));
}

function terminalGroups(t) {
  const percent=x=>(x[0]/1e8).toFixed(4)+'%';
  const [full,half]=t.transfer.preparations;
  const assignments=t.interaction.measurements[0].cuts;
  const middle=x=>((x[0]+x[1])/2e9).toFixed(6);
  return more('Can observers follow the same three groups?',
    '<p>On the Level 202 contacts, two colour comparisons and a separate charge test identify the same three groups after release. A controller can move one group to a second ring while keeping this identification. Which routes stay within each charge arrangement’s starting mean field energy?</p>' +
    table(['Launch', 'Return in thirds', 'Of 810', 'Full', 'Half'],t.branch.cases.map(r=>[
      r.source==='N'?'Neutral':'Positive', r.return_thirds,r.admitted_of_810,
      percent(r.rate_x1e10.full),percent(r.rate_x1e10.half)])) +
    '<p>Arrangements have different probabilities. Each accepted route goes to a fixed destination. Every other arrangement is already too expensive there. The controller selects the order of exchanges. Its own energy cost and stability without it remain open.</p>' +
    terminalLinks(t,'branch','three-identities')) +
    more('Which receiver gets energy from the conversion?',
    '<p>Use the same preparation recipe on a complete Level 1 sphere. Compare the neutral price to the positive price including the companion. A positive difference pays the meter. A different receiver or a different preparation reverses the sign.</p>' +
    table(['Receiver','Full difference','Half difference'],full.prices.map((r,i)=>[r.probe,middle(r.gain_x1e9),middle(half.prices[i].gain_x1e9)])) +
    '<p>Only ' + full.survey.positive_at_least + ' of ' + fmt(full.survey.unoriented) +
    ' layouts pay out on average at full preparation. At half preparation ' + half.survey.positive_at_least + ' do.</p>' +
    table(['Colour positions with the return', 'Colour pass', 'After subtraction'],[assignments[0], assignments.at(-1)].map(c=>[
      c.return_colours.join(', '),c.two_singlets,middle(c.excess_x1e9)])) +
    '<p>At receiver 78, subtract the measured interaction of two neutral parts. Swapping which colours accompany the return leaves the complete readings unchanged and gives opposite answers. Neither calibration isolates the rest energy of the nine.</p>' +
    terminalLinks(t,'interaction','whole-transfer'));
}

function crossingPrice(t) {
  const d=t.price.direct;
  return more('Does the price change with wavelength?',
    '<p>At 3665–3676 on Level 4, a visitor makes two controlled returns. Give the first visit extra records and shorten the second by the same amount. Compare a private record of the intermediate charge with keeping both possibilities coherent.</p>' +
    table(['Extra records', 'Coherent price', 'Private record'], d.tables.original.map(([u,a,b])=>[u,a.toFixed(6),b.toFixed(6)])) +
    '<p>Now hold the schedule fixed. Change the spatial variation of the incoming electric pattern. Reverse its sign and compare the two payments.</p>' +
    table(['Spatial variation', 'Approach difference','Bridge difference'],t.wave.scales.map(v=>[v.k_rms.toFixed(6),v.signed_price.toFixed(6),'0'])) +
    '<p>The approach detects the change. All ' + fmt(t.wave.radiating_modes) + ' circulating modes vanish on the bridge. The timing effect does not establish a change in interaction strength with wavelength.</p>' +
    terminalLinks(t,'price','crossing-price'));
}

function releasedTestLinks(t, key, anchor) {
  return '<div class="sources note"><a href="' + t.inputs[key].url +
    '">Calculation and controls ↗</a> · <a href="journal.html#' + anchor +
    '">Journal</a> · <a download href="' + file('released-tests') +
    '">Four release comparisons ↓</a></div>';
}

function jointBirth(t) {
  const b=t.station.bounds, array=t.array;
  const lower = x => (Math.floor(x * 1e6) / 1e6).toFixed(6);
  return more('What stays linked to the opening pair?',
    '<p>On fresh Level 1 copies, 1 and 3 let a pair form once. They compare a charge or an interference reading with outside electric readings. Keep every opening. A positive lower bound rules out separate preparations on these calibrated instruments.</p>' +
    table(['Wait', 'Station and neighbours', 'Trials shuffled', '26 pairs'], Object.keys(array.lower).map(k=>
      [fmt(+k), lower(b.ordinary[k][0]), lower(b.shuffled[k][0]), lower(array.lower[k])])) +
    '<p>54–55 and its two adjoining faces pass ' + array.small_positive + ' of 21 tests. Shuffling one side preserves both sets of individual readings and loses the joint signal. Privately copying the charge also fails. Negative values are inconclusive.</p>' +
    '<p>The wider array includes closer receivers and passes all 21. Each column has its own scale. The assumed absolute error is 10⁻⁶ per station input and 10⁻⁹ for the array, plus calibration allowances. Under the exact field and clock rules the array signal stays positive at every finite wait after opening. It can get arbitrarily weak. The charge stays at the source.</p>' +
    '<p><strong>Try two consecutive appointments.</strong> Use fresh copies one record apart. At least one full array reading must clear ' +
    t.window.pair_reported_lower.toFixed(5) + ' under the stated error limits. This follows from the first measured change and the free rotation. ' +
    '<a href="' + t.inputs.window.url + '">Check the bound ↗</a></p>' +
    releasedTestLinks(t,'array','joint-birth'));
}

function releasedGroups(t) {
  const d=t.delivery, scale=d.probability_and_score_scale;
  const P=t.ranks.readings.find(r=>r.group==='P');
  const prices=P.launches.find(r=>r.preparation_duty_x2===2).prices;
  const diff=pair=>((pair[0]+pair[1])/2e8).toFixed(6);
  return more('Can a finite supply power the separation?',
    '<p>Yes, on a controlled Level 1 split. A precisely tuned supply can conserve the combined energy on each transfer. The calculation bounds a finite approximation to the two scheduled operations. The detector is supplied separately.</p>' +
    table(['Comparison', 'Result'],[
      ['Selected score, lower bound',(Math.floor(d.conditional_score[0]/1000)/1e9).toFixed(9)],
      ['Score with path copied',d.route_copy_score],
      ['Splits per signalled start',(100*d.split_given_herald[0]/scale).toFixed(4)+'%'],
      ['Splits per preparation',(100*d.split_including_herald[0]/scale).toFixed(5)+'%'],
      ['Supply labels, approximately',Number(d.external_basis_size).toExponential(2)]]) +
    '<p>Seven limits the score when the interfering routes have equal field work. Here the supply can take up a different amount on each route. Free stability remains open.</p>' +
    releasedTestLinks(t,'delivery','finite-delivery')) +
    more('What survives when the drive stops?',
    '<p>Switch off the drive and the checks on position. All nine stay in place on the Level 202 ring. A terminal comparison can still read the kick. In each group ' + fmt(P.slide_counts.reduce((s,v)=>s+v,0)) +
    ' out of 3,888 pairs of reports rule out independent fragments on the measured inventory. The neutral core stays positive and the outer shells stay negative.</p>' +
    table(['Return in thirds', 'Open path', 'Ring', 'Ring and companion'],prices.map(p=>
      [p.return_thirds,diff(p.open_path_difference_x1e8),diff(p.ring_difference_x1e8),diff(p.whole_difference_x1e8)])) +
    '<p>These are positive minus neutral field prices for the full preparation setting. The order on the ring changes between −1 and −2. The whole price keeps the same order. The free rest masses remain unknown.</p>' +
    releasedTestLinks(t,'ranks','released-ranks'));
}

function releasedRadius(t) {
  const d=t.radius, i=d.times.indexOf(4);
  return more('Can a probe read the width of a charge?',
    '<p>Let two probes accumulate phase on Level 4. After four records, compare the power left in their interference signal with that from one sharp location. Change the distance between the two possible charge locations. Keep both probes fixed.</p>' +
    table(['Radius in bonds', 'Preparation', 'Same signs', 'Opposite signs', 'With source phase'],
      d.examples.filter(e=>e.kind!=='changed').map(e=>{
        const [,sum,difference,w]=e.rows[i];
        return [e.radius,e.kind==='marked'?'Location copied':'Released',(sum*100).toFixed(2)+'%',(difference*100).toFixed(2)+'%',w.toFixed(6)];
      })) +
    '<p>The probes alone leave a lottery over positions tied. Include the source phase and separate preparations can score at most one. The wider unmarked charge exceeds that limit. Its width comes from the preparation. The price per shared bond stays fixed.</p>' +
    releasedTestLinks(t,'radius','released-radius'));
}

function controlLinks(d, key, anchor) {
  return '<div class="sources note"><a href="' + d.inputs[key].url + '">Derivation and records ↗</a> · ' +
    '<a href="journal.html#' + anchor + '">Journal</a> · <a download href="' +
    file('receiver-controls') + '">Four follow-up comparisons ↓</a></div>';
}

function oneSign(d) {
  const rows = d.sign.records;
  const percent = x => (Math.floor(100000*x + 1e-8)/1000).toFixed(3) + '%';
  const score = (r, label, k) => {
    const b = r.results[k];
    return [label, percent(b.X.success), percent(b.Y.success), percent(b.Z.success),
      percent(b.all.minimum), k === 'corrected' ? percent(r.bounds.any_axis) : '—'];
  };
  return more('Can the listeners guess one hidden sign?',
    '<p>On each successful copy the 26 pairs report one electric reading each. The reference owner chooses a direction, reveals it and keeps the sign private until the pairs submit their guess. A guess using only the bias of the corrected source can reach at most 53.13%.</p>' +
    table(['Wait or control', 'X', 'Y', 'Z', 'All axes, model floor', 'Count floor'],
      [...rows.map(r=>score(r,fmt(r.start),'corrected')),score(rows[1],'150, uncorrected','raw'),score(rows[1],'150, copied','marked')]) +
    '<p>The first four percentages use the specified launch. The last uses the earlier electric count and a calibrated meter, allowing other inputs. Its bound at release is inconclusive. The guesses concern one copy at a time. Many matched copies are needed to check the rates. All figures are simulated. No one pair has recovered an unknown qubit.</p>' +
    controlLinks(d, 'sign', 'single-sign'));
}

function visitorTurn(d) {
  const p=d.pulse;
  return more('Can a visitor calibrate the travelling signal?',
    '<p>52–56 exchange a visitor for one record and put it back. At record ' + p.fringe_wait +
    ', 1–3 compare their interference with and without the visit. They subtract a fixed offset from the first record. The reverse experiment measures an exchange price contrast of ' +
    p.relative_price + ' at record ' + p.price_age + '.</p>' +
    table(['Preparation', 'Turn in radians', 'Step per action'],[['Registered','registered'],['Mixed and shifted','mixed'],['Changed action','changed']].map(([label,key])=>
      [label,p.banks[key].phase.toFixed(9),p.banks[key].scale.toFixed(9)])) +
    '<p>This comparison needs visible interference, matched inputs, a common response law and synchronized appointments on local clocks. The earlier electric products remove extra whole turns. Even without the 12–16 bridge or a known ground the one-quantum match at release remains above 97.23% on successful launches. One fixed interaction still explains these comparisons.</p>' +
    controlLinks(d,'pulse','pulse-scale'));
}

function supplyAndRecoil(d) {
  const b=d.supply.bounds[0];
  return more('Can the work meter also power the split?',
    '<p>Try to supply the positive split with an isolated source that conserves total energy, including all drives. Keep the same split rate of 4.5126% after the start signal. Seven is the independent-fragment limit.</p>' +
    table(['Supply above its floor', 'At most'], [['Up to 1.762',(b.small_supply_upper_millionths/1e6).toFixed(6)],['Only 0 and 0.436',(b.ladder_upper_millionths/1e6).toFixed(6)]]) +
    '<p>Balancing mean prices with the meter allows a larger score when another drive does the work. These ceilings assume the indicated energy support and the stated detector. A larger supply could give a different answer.</p>' +
    controlLinks(d,'supply','energy-reference')) +
    more('Does the group with the larger recoil stay ahead?',
      '<p>On a monitored Level 202 ring the same small kick costs more for the positive group. Compare how far each of the nine positions responds using opposite kicks. The order changes with the reading time.</p>' +
      table(['Exposure', 'Positive / neutral curvature', 'Farther at 2³²', 'Farther at 2³³'],
        d.recoil.readings.map(r=>[r.electric_duty_twice===2?'Full':'Half',r.curvature_P_over_N_x1e6[0].map(x=>(x/1e6).toFixed(6)).join(' to '),'Positive','Neutral'])) +
      '<p>The hand counts controlled exchange action. An additive cost per unit charge cancels in the kick comparison. The group moves in a guide and its free mass remains unresolved.</p>' +
      controlLinks(d,'recoil','invariant-recoil'));
}

function electricCount(data) {
  const { registered, changed } = data.result.banks;
  const ranges = registered.records;
  const control = (kind) => ranges.find((r) => r.input === kind).upper;
  const percent = (x) => (x * 100).toFixed(4) + '%';
  return more('How many quanta travelled?',
    '<p>Run the three-contact experiment again on simulated Level 1 copies. Keep all launches that pass both checks, about 0.07337% of preparations. This time 26 pairs compare signed electric readings with one another and with the retained reference. Each copy gives one appointment. Four consecutive appointments on matched copies suffice for each estimate below.</p>' +
    '<p>The target is exactly one quantum in the predicted travelling signal, entangled with the reference, and none elsewhere in the 26 radiative modes. A score of 100% means a perfect match. A sender that measures the input and sends a replacement can reach 50% without another entangled channel.</p>' +
    table(['First wait', 'Minimum match', 'Without bridge', 'Fixed at most', 'Reversed at most'],
      ranges.filter((r) => r.without_bridge != null).map((r) => {
        const upper = (packet) => r.start ?
          percent(ranges.find((a) => a.start === r.start && a.packet === packet).upper) : 'Same';
        return [fmt(r.start),percent(r.lower),percent(r.without_bridge),upper('fixed'),upper('reverse')];
      })) +
    '<p>At 150, keeping a copy of the launch address limits the match to ' + percent(control('marked')) +
    '. Skipping the phase correction limits it to ' + percent(control('raw')) +
    '. Every charge is home. An identical radiative signal made another way would pass.</p>' +
    '<p>Observers 12 and 16 separately compare two phases on their only connecting link. This fixes the step per action at ' +
    registered.scale.toFixed(8) + ' under the shared phase rule. Changing the action unit gives ' +
    changed.scale.toFixed(8) + '. The third column omits that comparison. Both bounds assume calibrated pulses and clocks, an isolated reference and product errors no larger than ' +
    data.result.product_error + '. No finite sample accuracy is claimed.</p>' +
    '<p>On separate copies, the same pulse calibration predicts the two exchange prices at 52–56 over all ' +
    data.prices.appointments + ' appointments. <a href="#modes">Compare the timing control</a>.</p>' +
    '<div class="sources note"><a href="' + data.source + '">Derivation and readings ↗</a> · <a href="journal.html#electric-count">Journal</a> · <a download href="' + file('electric-count') + '">Bounds and listener addresses ↓</a></div>');
}

function memory(data, remote, count, followup, releasedTests, terminal, separation, confined, free, [pair = '1-3', wait = '594']) {
  const row = data.rows['04'];
  const calibration = row.ordinary_calibration;
  const arm = row.results.find((r) => r.owners.join('-') === pair);
  const bank = arm?.banks.find((b) => String(b.wait) === wait);
  if (!bank) return noMatch('memory');
  const lower = (x) => (Math.floor(x * 100000) / 100000).toFixed(5);
  const others = row.results.filter((r) => r !== arm).map((r) => r.owners.join('–'));
  body.innerHTML =
    heading('Level 1 · Simulated copies of three births',
      'Does the pair remember its preparation?',
      'Give one pair a phase tag, leave all three alone and then compare the returns at the birth sites. Each other pair reports which end carries charge. Try keeping all four combinations of answers, then merging some of them.') +
    controls(
      select('memory-pair', 'Reporting pair', row.results.map((r) => [r.owners.join('-'), r.owners.join('–')]), pair),
      select('memory-wait', 'Free records before return', arm.banks.map((b) => [b.wait, fmt(b.wait)]), wait)) +
    stats([[bank.release[3].toFixed(5), 'overlap with all reports'], [bank.release[2].toFixed(5), 'best with three messages'],
      [lower(arm.all_wait_floor), 'floor from four tags at every wait']]) +
    '<p id="memory-report">The observers at ' + others.join(' and ') +
    ' each send one yes or no. In each column we allow the best grouping into that many messages and one phase correction per message. The score measures how closely the recovered phases match the four inputs across many copies. A fresh pair unaware of the tag scores 0.5.</p>' +
    table(['Messages', 'Released', 'Marked', 'Isolated', 'Double kick'],
      [0,1,2,3].map((k) => [k + 1, ...['release','fresh_or_marked','isolated','twice_kick'].map((name) => bank[name][k].toFixed(5))])) +
    '<p>The marked control records the charge location at birth. The isolated control removes mutual phase shifts. Doubling all kicks changes the field response outside this law. The two final settings count every blank and both other returns.</p>' +
    more('Why do four answers matter?',
      '<p>At 594 records for 1–3, 1,144 for 10–11 and 712 for 25–66, even the best three messages fall below 0.94. These waits were chosen after inspecting predictions. The comparison applies to one message per copy derived from the other charge locations. Other measurements could behave differently.</p>' +
      '<p>With trusted inputs and output calibration, a device that measures the tag and prepares a replacement scores at most 0.75. The test with separate phase calibrations uses every joint count, even if the reports occur with unequal frequencies.</p>') +
    more('What if nobody adds a tag?',
      '<p>With the original birth alone, two return settings on these simulated copies give a lower bound of <strong>' + lower(bank.ordinary.four_lower) +
      '</strong> with four messages at this wait. Even a general decoder of the same qubit and reports has a three-message ceiling of ' +
      (Math.ceil(bank.ordinary.three_upper * 100000) / 100000).toFixed(5) + '. This comparison assumes perfect retention of the two sharp charge locations and a trusted detector. It includes a pair correlated with another observer.</p>' +
      '<p>At 1–3 after one record, ' + fmt(calibration.blanks) + ' of ' + fmt(calibration.trials) +
      ' ordinary copies returned blank. With zero extra reference phase, if one gain sets both the electric phase and the loss, this single count puts the recoverable overlap above 0.94474 for all three pairs at every free wait. It allows 0.0002 error on the signed contrast. The required phase corrections still need separate calibration. A distant reader cannot tell opposite phases apart while one endpoint keeps a perfect charge record.</p>') +
    more('What if the phase convention is unknown?',
      '<p>The original four-tag test instead uses the length of the first pair of contrasts. On the selected contact, visibility is at least ' + lower(arm.first_visibility_lower) +
      '. The measured geometry limits how far the field can reduce that visibility later. The floor allows 0.0003 for sampling, another 0.0001 of visibility uncertainty and a calibrated phase correction for each wait. It assumes the specified vacuum, clocks and free evolution. It gives no bound on a drifting phase reference.</p>') +
    '<p>Two fixed storage sites could retain this joint material and electric signal. Motion and rest mass remain open. <a href="#witness">Compare archived Level 202 births</a>.</p>' +
    releaseLinks(row, 'released-memory') +
    distantReport(remote.rows['04']) + electricCount(count) + oneSign(followup) + jointBirth(releasedTests) + staggeredReception(terminal) + movingEnds(separation) + confinedBirth(confined) + equalVisit(free) + referenceTests(free) + oneContact(free) + launchDirection(free) + blindOrigin(free) + passiveOrigin(free) + sourceCopies(free) + localCopies(free) + localInput(free) + ordinarySignal(free) + privateSignal(free) + publicSignal(free) + twoReturns(free) + receiverFirst(free) + clockedImpulses(free) + bothParities(free) + materialSignal(free) + localCurrent(free) + terminalLine(free) + wholeOpening(free);
  wireMovingEnds(separation);
  wireConfinedBirth(confined);
  wireEqualVisit(free);
  for (const key of ['memory-pair', 'memory-wait']) on(key, () => {
    const choice = [el('memory-pair').value, el('memory-wait').value];
    route('memory', ...choice);
    memory(data, remote, count, followup, releasedTests, terminal, separation, confined, free, choice);
    focus(key);
  });
}

function lateChoice(row) {
  return more('Can three intact groups still signal on Level 1?',
    '<p>In a separate calculation an observer changes a local charge position late. Another group detects which choice was made. At sensitivity ' + row.sensitivity +
    ', only ' + row.silent + ' of ' + fmt(row.placements) + ' placements lose every detectable link across some split. All three groups must remain internally connected.</p>' +
    table(['Preparation', 'Release work', 'Least silent work', 'Protected launches'],
      Object.entries(row.limits).map(([name,r]) => [name, r.launch.toFixed(7), r.floor.toFixed(7), r.protected + ' / ' + row.assignments])) +
    '<p>The last column allows 0.000001 extra field work for each launch with all charges revealed. Both gaps disappear at coarser resolution. Distant groups sharing an electric field could also signal. Mechanical binding remains open.</p>' +
    '<h4>What if one group breaks apart?</h4><p>Keep the same nine holders and the outside probe at 0 in two new examples. At 12, 16 and 19, only 12 and 16 can exchange internally. They can see their own choice. No internal choice changes a signed reading across this split, even at finer resolution. The other two groups still hear each other.</p>' +
    table(['Nine holders', 'Work at this endpoint', 'Launch records with at least this much work'], row.dissolved.endpoints.map((r,i) =>
      [i ? 'Positive' : 'Neutral', r.cost, r.affordable_sharp_count + ' / 81'])) +
    '<p>Moving the charge between 4 and 0 connects the two examples. Allowing a path through outside stations makes the silent group detectable again. The examples show why keeping groups intact matters. A route to those exact endpoints remains open. The separate delivery test keeps the outside probe at 7.</p><p>The same 0–4 transfer changes from −1/36 to +0.00905762 radians when a separately supplied field is added to both openings. Every material charge is unchanged. This is a control on the clock, with no assumption that ordinary exchanges produce the added field.</p>' +
    releaseLinks(row, 'local-response'));
}

function transferClock(row, i) {
  const layout = row.layouts[i];
  return more('Does the outside probe change the transition?',
    '<p>On fresh copies of layout ' + layout.name +
    ' compare switching from neutral to positive before or after one free record. The same nine remain in place. Only the companion probe moves.</p>' +
    table(['Probe position', 'Observer', 'Positive minus neutral'],
      layout.probes.map((id,k) => [['Original', 'Opposite', 'Near'][k], owner(id), layout.delta[k]])) +
    '<p>The move across the group changes this clock by ' + row.layouts[0].shift + ' on I and zero on II. A common exit price misses at least one reading by ' +
    row.shared_exit_fit.max_error_floor + '. Subtracting the separate track price gives a neutral excess of ' +
    layout.far.balanced_excess + ' on the long route and ' + layout.near.balanced_excess +
    ' on the short one. That reversal leaves the free rest ordering open.</p>' + releaseLinks(row, 'transfer-clock'));
}

function twoCut(row) {
  const trial = row.trials[0];
  return more('Does changing the probe change the price on Level 4?',
    '<p>A separate preparation on ' + row.owners.join('–') + ' repeats two electric returns every ' +
    row.records_per_cycle + ' records. The broad and fine probes see changes of opposite sign. The charge profile stays the same. The last column locates half the signed correction in spatial phase, in radians per link.</p>' +
    table(['Rise per cycle', 'Broad change', 'Fine change', 'Half point'], row.rise.map((v,k) =>
      [v, ...trial.price[k].map((p) => (p > 0 ? '+' : '') + (100*p).toFixed(4) + '%'),
        trial.spatial_half[k]?.toFixed(5) ?? 'None'])) +
    '<p>Recording the charge location or skipping the returns erases the correction. A prepared charge responding to these repeated visits can explain the effect with a fixed electric coefficient. A universal change in interaction strength remains open.</p>' +
    releaseLinks(row, 'two-cut'));
}

function priceSpectrum(row) {
  const source = 'https://github.com/FloatingPragma/observer-patch-holography/tree/' +
    row.source_revision + '/' + row.source_path;
  return more('Can timing make a charge look less responsive?',
    '<p>On a separate complete Level 1 sphere the observers at ' + row.receiver.join(' and ') +
    ' compare the price of a single exchange. On fresh copies at each appointment they compare both launch locations at ' +
    row.contacts.map((p) => p.join('–')).join(', ') +
    ', retaining every outcome at the other two contacts. The locations stay fixed after opening. One booked swap reverses every location in a separate control.</p>' +
    '<p>The price of moving a positive charge at ' + row.exact_coverage.appointment_rank +
    ' waits resolves every travelling frequency. It predicts the readings for a negative charge three times as large and ' +
    row.hold.length + ' additional waits. Each observer counts local records from formation under the supplied clock convention.</p>' +
    table(['Radians per record', 'On time', 'One early or late', 'Timing prediction'],
      [0,8,9,25].map((i) => {
        const [phi,,gain,,,blur,expected] = row.lines[i];
        return [phi,gain,blur,expected].map((x) => x.toFixed(6));
      })) +
    '<p>Both charges show the same apparent weakening if the visitor arrives one record early or late with equal chances. The timing alone predicts the loss. With the agreed appointment every line gives the same calibrated strength. These simulated prices leave other charged signals and scales open.</p>' +
    '<div class="sources note"><a href="journal.html#price-spectrum">Journal</a> · <a href="' +
    source + '">Method and controls ↗</a> · <a download href="' + file('price-spectrum') +
    '">All 26 lines and final prices ↓</a></div>');
}

function modes(data, changed, support, release, remote, prices, followup, releasedTests, terminal, separation, confined, free, [id]) {
  const m = id == null ? data.modes[0] : data.modes.find((x) => String(x.id) === id);
  if (!m) return noMatch('modes');
  const taps = Object.keys(data.listeners).filter((k) => m[k]);
  const sp = support.supports.map((row) => [
    row.factors.map((f) => (f === 'p' ? '25 lines' : 'λ = ' + f)).join(' + ') || 'Quiet',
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
    '<p><a href="#rest">Can the neighbours account for these frequencies?</a> · <a href="#species">Compare particle types</a></p>' +
    more('Can two lines calibrate a clock?', '<p>On fresh copies the two extra lines give loss ratios 10/3 and 29/9. Together they recover the two sampling intervals in all 64 schedules. A single phase predicts 31 others. The delay of a relayed signal changes from 8 to 40 records with the detection threshold. <a href="journal.html#two-line-delay">Read the clock test</a>.</p>') +
    twoCut(release.rows['23']) +
    freeClock(remote.rows['23']) +
    priceSpectrum(prices) + visitorTurn(followup) + releasedRadius(releasedTests) + crossingPrice(terminal) + incidentResponse(separation) + mediatedPrice(confined) + freeCrossing(free) + threeOpenings(free) + lowestPrice(free) + staggeredPhase(free) + chargedStandard(free) + chargeOrigin(free) + freeResponse(free) + chargeProbe(free) + dynamicScale(free) + ordinaryScale(free) + dressedScale(free) + privateTransfer(free) + delayedWork(free) + localThreshold(free) + closedPrice(free) + phaseScale(free) + chargeClock(free) + intrinsicWork(free) + phaseResponse(free) + sourceScale(free) +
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
    '<p>The Isolated and Connected listener pairs together cover all 27 lines in the changed preparation. ' +
    'Near and Far miss lines 13 and 18. <a href="journal.html#noise-control">What a fringe test would add →</a></p>' +
    sources('free_modes', 'modes', 'changed', 'supports');
  const change = (v, what) => {
    route('modes', v);
    modes(data, changed, support, release, remote, prices, followup, releasedTests, terminal, separation, confined, free, [v]);
    focus(what);
  };
  on('mode-id', (v) => change(v, 'mode-id'));
  for (const b of body.querySelectorAll('[data-line]'))
    b.onclick = () => {
      change(b.dataset.line);
      body.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
    };
}
function selectedSplit(r) {
  const value = (ratio) => {
    const [x,y] = ratio.split('/').map(Number);
    return x / y;
  };
  const bound = (ratio) => (Math.ceil(value(ratio)*1e6)/1e6).toFixed(6);
  return more('Does selecting one split change the answer?',
    '<p><strong>Separate Level 1 calculation.</strong> Keep the positive group and wait ' + fmt(r.delay) +
    ' comparisons between the two rounds. Station 79 then stands apart from the other eight on the selected outcome.' +
    ' A programmed detector can still distinguish the group from independent fragments. Only ' +
    (100*value(r.given_herald)).toFixed(4) + '% of trials with a start signal give this split, or ' +
    (100*value(r.including_herald)).toFixed(5) + '% of all preparation attempts.</p>' +
    table(['Which records count?', 'Joint score'], [
      ['Only this split', 'above ' + (Math.floor(value(r.score_lower)*1e5)/1e5).toFixed(5)],
      ['This split across all starts', 'at most ' + bound(r.per_herald_upper)],
      ['Selected, keep the input label', 'at most ' + bound(r.input_tape_upper)],
      ['Selected, keep the route', r.route_tape],
      ['Selected, omit detector corrections', 'at most ' + (r.no_loops_upper_millionths/1e6).toFixed(6)],
    ]) +
    '<p>The detector itself uses ' + r.analyzer_exchanges.map(fmt).join(' to ') +
    ' exchanges on each active branch. The movement budget excludes the controller and detector.' +
    ' This comparison establishes neither spontaneous breakup nor binding.</p>' +
    '<p><a href="journal.html#selected-split">Read the controls</a> · <a href="' +
    r.source + '">Proof and replay ↗</a> · <a download href="' + file('selected-split') +
    '">Download the Level 1 comparison ↓</a></p>');
}
function groupControls(extra) {
  const {work, ring} = extra;
  const w = work.record, r = ring.record;
  const links = (entry, anchor) => '<p><a href="journal.html#' + anchor +
    '">Journal</a> · <a href="' + entry.source +
    '">Proof and replay ↗</a> · <a download href="' + file('group-controls') +
    '">Both calculations ↓</a></p>';
  return more('What if the controller keeps a work record?',
    '<p>On separate Level 1 copies the nine holders compare their signed exchanges. If all routes that can interfere use exactly the same net field work, a separated group scores at most seven. The same holds if the apparatus keeps a specific ' +
    BigInt(w.modulus).toString(2).length + '-bit sum of the currents. This covers any finite number of full exchanges and waits on either launch.</p>' +
    '<h4>Try the split at site 79</h4><p>Keep only the positive split above. The two-level register accounts for the mean work of each route. A more precise record can distinguish those routes and remove the advantage.</p>' +
    controls(select('split-record', 'What the controller retains', [
      ['two_levels_0_and_0436_lower', 'Two levels, 0 and 0.436'],
      ['sigma_at_most_02158_upper', 'Standard deviation at most 0.2158'],
      ['orthogonal_at_gap_above_008_upper', 'Distinguish differences above 0.08'],
      ['work_residue_upper', 'Signed current sum'],
      ['route_record_upper', 'Every route'],
      ['no_work_record_lower', 'No work record'],
    ], 'two_levels_0_and_0436_lower')) +
    '<p id="split-result" aria-live="polite"></p>' +
    '<p>The two-level register has standard deviation at most ' + work.register_levels[1]/2 +
    '. Both comparisons with a spread limit require the same mean work on each route. The split occurs on only 4.5126% of trials after a start signal, or about 0.04178% of all preparations. Across all signalled trials its contribution is at most 0.316405. These calculated readings assume an external controller and detector. Free breakup remains open.</p>' +
    links(work, 'work-record')) +
    more('Which part of a moving group costs more to run?',
      '<p>Use a separate monitored ring at Level 202, radius ' + fmt(ring.radius) +
      '. Exchange a weak member with the companion at ' + owner(r.enrollment.leg) +
      ' before or after travel. Compare the far detector on fresh copies. The ring and its link to the companion can be switched separately.</p>' +
      controls(select('ring-duty', 'Electric exposure', [['2', 'Full'], ['1', 'Half']], '2')) +
      '<div id="ring-result" aria-live="polite"></div>' +
      '<p>Prices are neutral minus positive per exposure. Travel predictions use the averaged switching limit at ' + fmt(ring.travel_hand_actions) +
      ' actions of the calibrated hand. The starting acceptance is below 0.001%. Recording the timing choice erases the interference used to measure the price. Adding a quarter unit per signed charge leaves the complete readings unchanged and reverses the assigned free order. Rest masses need an independent reference.</p>' +
      links(ring, 'integer-balance'));
}

function showGroupControls(extra) {
  const split = extra.work.record.selected_positive;
  const displayWork = (key) => {
    const score = split.score_bounds[key] / split.score_scale;
    el('split-result').textContent = 'Conditional score ' +
      (key.endsWith('_lower') ? 'at least ' : 'at most ') + score.toFixed(9) +
      (score > 7 ? '. This exceeds the limit for independent fragments.' : '. This cannot rule out independent fragments.');
  };
  const displayRing = (duty) => {
    const row = extra.ring.record.readings.find((r) => r.duty_twice === Number(duty));
    const price = (interval) => (interval[0] / 1e12).toFixed(6);
    el('ring-result').innerHTML = table(['Switched on', 'Mean price difference'], [
      ['Ring', price(row.ring_x1e12)], ['Ring and companion link', price(row.whole_x1e12)],
    ]) + table(['Change of member', 'Far detector acceptance'], [
      ['Before travel', row.tagged.early_2T.map(pct).join(' to ')], ['After travel', pct(row.tagged.late_2T)],
    ]);
  };
  for (const [id, draw] of [['split-record', displayWork], ['ring-duty', displayRing]]) {
    on(id, draw);
    draw(el(id).value);
  }
}

function groups(d, selected, release, remote, extra, followup, releasedTests, terminal, separation, confined, free, [layout = 'I', tag = 'N', how = 'unsharp']) {
  if (!['I','II'].includes(layout) || !['P','N'].includes(tag)) return noMatch('groups');
  const i = layout === 'II' ? 1 : 0;
  const row = d.layouts[i], record = row[tag], split = record.separation;
  const policies = split.binary.strategies;
  if (!Object.hasOwn(policies, how)) return noMatch('groups');
  const policy = policies[how];
  const decimal = (f, lower = false) => {
    const [a, b = 1] = f.split('/').map(Number);
    return (lower ? Math.floor(1000 * a / b) / 1000 : a / b).toFixed(3);
  };
  const overlaps = d.footprints.map((id) => '<a href="?run=' + d.run + '&id=' + id + '">' + id + '</a>');
  body.innerHTML =
    heading('Radius 7,904 · New preparations on archived contacts',
      'Can the nine split and still share a signal?',
      'At ' + overlaps.join(' and ') + ' the archived charges add to zero on two overlapping sets of nine sites. The original colours fail the joint test. These fresh copies use two replacements, a filter and vacant exits. Only one attempt in 3,456 passes preparation for each charge class on average.') +
    controls(
      select('group-layout', 'Layout', [['I', 'I'], ['II', 'II']], i ? 'II' : 'I'),
      select('group-probe', 'Group', [['N', 'Neutral'], ['P', 'Positive']], tag),
      select('group-rule', 'How to decide where to split', [['unsharp', '90% accurate reading'], ['sharp', 'Exact reading'], ['uninformed', 'Random choice']], how)) +
    stats([[record.radial_e[0] + ' e', 'mean central charge'], [decimal(record.lower.weighted[2], true), 'score floor after two waits'],
      [decimal(policy.score), 'split score at launch'], [policy.mean, 'mean change in field work']]) +
    '<h3>Wait with no further bookings</h3><p>' + owner(row.offsets[4]) +
    ' is the centre by the shortest paths within the nine. Its charge and the three shells are averages on matched copies. The second table gives lower bounds on the shared signal, out of eight. A score above seven excludes mixtures of independent fragments with the same inventory.</p>' +
    table(['Distance in contacts', 'Mean charge'], record.radial_e.map((q,j) => [j, q + ' e'])) +
    table(['Free waits', 'Score floor', 'Weighted score floor'], record.lower.weighted.map((q,j) =>
      [j, decimal(record.lower.raw[j],true), decimal(q,true)])) +
    more('Why two scores?', '<p>The source makes one of three placements four times more often than either of the others. Giving that placement half the weight in each arm makes the three contributions equal at launch. The same limit of seven applies to both scores. The split test uses the weighted score.</p>') +
    '<h3>Split immediately on separate copies</h3><p>' + owner(row.offsets[0]) +
    ' asks whether its charge is +e/3. A yes moves that member. A no swaps two members and moves a third. Both choices disconnect the nine. The detector follows the original groups, returning the stocks for the final comparison.</p>' +
    table(['Answer', 'Share', 'Mean work change', 'Split score'], policy.replies.map((r,j) =>
      [j ? 'Yes' : 'No', r.probability, r.mean_given_reply, r.weighted_score])) +
    '<p id="group-interpretation">' + (how === 'unsharp'
      ? 'The imperfect reading leaves enough interference to pass on both answers. Some trials cost work even though the average falls. Taking an exact reading and then misreporting it 10% of the time gives the same average price but only 20/3 points.'
      : how === 'sharp'
        ? 'The exact answer leaves a distinguishing record. Both routes lose enough interference to bring the score to seven or below.'
        : 'The random choice uses the same answer frequencies as the 90% detector. It preserves every comparison but raises mean work.') +
    ' The price excludes control and memory. Neither free binding nor rest mass follows.</p>' +
    transferClock(release.rows['14'], i) +
    sameNine(remote.rows['14'], i) +
    lateChoice(release.rows['13']) +
    deliveredSplit(remote.rows['13']) +
    selectedSplit(selected) +
    groupControls(extra) + supplyAndRecoil(followup) + releasedGroups(releasedTests) + terminalGroups(terminal) + separationLimit(separation) + localExit(confined) + restResponse(confined) + freeBarrier(free) + radiationTests(free) + commonRest(free) + equalReturn(free) + intactLocation(free) + twoStandards(free) + movedTogether(free) + jointWork(free) + boundedDrive(free) + releaseStandard(free) + freeInteraction(free) + clockOrigin(free) + sharedPhase(free) + pairedMass(free) + sharpFloor(free) + oppositeWork(free) + fieldTags(free) + sharpReference(free) + colourSelection(free) + missingColours(free) + ordinaryMass(free) + isolatedGroups(free) + isolatedResponse(free) + materialLoss(free) + independentOffset(free) + relocationWork(free) + relativeMotion(free) + carriedGroups(free) + boundaryRecoil(free) + mobilePartner(free) + partnerReference(free) + neutralIdentity(free) + stockPrice(free) + protectedRoute(free) + bareReference(free) + passiveGroups(free) + groupInertia(free) + freeGroups(free) + recoilAccount(free) + collectiveCharge(free) + upperCost(free) +
    more('Which sites were used?', table(['Triple', 'First', 'Second', 'Third'], [0,1,2].map((k) =>
      ['ABC'[k], ...row.offsets.slice(3*k,3*k+3).map(owner)])) +
      '<p>The exterior probe is ' + owner(row.offsets[9]) + '. Layouts I and II share eight of nine members. They reuse the same two openings.</p>') +
    '<div class="sources note"><a href="' + d.source + '">Derivation and tests ↗</a> · <a href="journal.html#overlapping-exits">What if every route has a spending limit?</a> · ' +
    '<a download href="' + file('three-groups') + '">Both layouts and controls ↓</a></div>';
  showGroupControls(extra);
  for (const key of ['group-layout', 'group-probe', 'group-rule']) on(key, () => {
    const choice = ['group-layout', 'group-probe', 'group-rule'].map((id) => el(id).value);
    route('groups', ...choice);
    groups(d, selected, release, remote, extra, followup, releasedTests, terminal, separation, confined, free, choice);
    focus(key);
  });
}

// Filters count mentions in face panels. Counts at the top deduplicate by the two owners.
function witness(d, comparison, [stage = 'all', pair, idx]) {
  const stages = [
    ['all', 'All comparisons'],
    ['inner', 'First wait · nearby'],
    ['outer', 'First wait · wider group'],
    ['later', 'Second wait'],
    ['paired', 'Needs a local answer'],
  ];
  if (!stages.some(([k]) => k === stage)) return noMatch('witness');
  const entries = d.panels.filter((p) => stage === 'all' || p.stage === stage);
  const hits = pair == null ? entries.slice(0, 1) : entries.filter((e) =>
    idx == null ? e.pair === pair : e.key === pair + '/' + idx);
  if (hits.length !== 1) return noMatch('witness');
  const [p] = hits;
  const added = d.additions[p.pair];
  const address = (t, i) => owner(t[i]) + ' · ' + t[i+1] + ' · ' + t[i+2];
  const [a,,,b] = p.contact;
  const match = comparison.additional_locations.find((r) => r.contact[0] === Math.min(a,b) && r.contact[1] === Math.max(a,b));
  const condition = match?.sufficient || (p.stage === 'paired' ? 'extra_local' : 'any_real');
  const meaning = {
    any_real: 'The two quiet waits identify this transfer even if it could be any real amount.',
    bounded: 'This case also needs a bound. The empty side received between −e and zero.',
    binary: 'This is the one case where the two quiet waits still need the two-choice assumption after bounding the transfer.',
    extra_local: 'Two assignments survive here even with the two-choice assumption. An extra local report distinguishes them.',
  };
  const s = d.scope;
  const link = (k) => '#witness/' + k + '/' + d.panels.find((r) => r.stage === k).key;
  const charge = (q) => q === 0 ? 'neutral' : 'charged (−e)';
  body.innerHTML =
    heading(
      'Radius 7,904 · Archived openings and simulated follow-up',
      'Where did the neutral partner form?',
      'A double beside a vacancy becomes two occupied singles. This test allows only zero and −e. Hide both answers and ask neighbours who took part in no such repair. Can their electric readings tell which end is neutral?',
    ) +
    stats([
      [s.contacts, 'distinct repairs'],
      [s.contacts - s.stage_counts.paired, 'identified by quiet neighbours'],
      [s.stage_counts.paired, 'ambiguous contacts'],
      [s.minimum_binary_additions, 'extra yes-or-no answers needed'],
    ]) +
    '<p>The nearest group identifies 455 contacts. A wider group adds four. ' +
    '<a href="' + link('later') + '">A second reading</a> adds four more. ' +
    '<a href="' + link('paired') + '">See why the last 18 stay ambiguous</a>.</p>' +
    controls(
      select('witness-stage', 'Who can tell?', stages, stage),
      select('witness-case', fmt(entries.length) + ' entries · Faces / seam index',
        entries.map((e) => [e.key, e.pair + ' / ' + e.index]), p.key),
    ) +
    '<p class="note">A repair can occur in more than one panel. The totals count each repair once. Read each address as observer · gateway slot · material port. Electric readings use thirds of e.</p>' +
    '<h3>Repair at ' + owner(a) + ' and ' + owner(b) + '</h3>' +
    '<p>From ' + address(p.contact, 0) + ' to ' + address(p.contact, 3) +
    '. The first observer starts ' + (p.incoming === -3 ? 'with a double.' : 'empty.') + '</p>' +
    (p.stage === 'paired'
      ? '<div class="handoff"><strong>Either end could be neutral.</strong>' +
        '<p>Two repairs on this panel can swap their answers. The changes cancel around every face. All later electric changes are identical, however long the witnesses wait.</p>' +
        '<p>Ask ' + owner(added.addresses[0][0]) + ' whether it ended up neutral. The other repair can now be read too.</p>' +
        '<button id="reveal-witness" type="button" aria-expanded="false" aria-controls="witness-answer">Add the local answer</button>'
      : table(['Wait', 'From', 'To', 'Change', 'Error below'],
          p.readings.map(([n,t,v,m]) => [n, address(t,0), address(t,3), v, m])) +
        '<div class="handoff"><strong>The witnesses identify ' + owner(p.inferred_neutral) + ' as neutral.</strong>' +
        '<p>Every allowed explanation of these changes agrees. The error column gives a sufficient bound for each reading, with the preparation and calibration held fixed. The subset was selected after the calculation.</p>' +
        '<button id="reveal-witness" type="button" aria-expanded="false" aria-controls="witness-answer">Check the archived answer</button>') +
    '<div id="witness-answer" hidden>' +
    (p.stage === 'paired' ?
      '<p>' + owner(added.addresses[0][0]) + ' ended up ' + charge(added.added) +
      '. Together with the two full rounds of comparisons this predicts that ' + owner(added.addresses[1][0]) +
      ' ended up ' + charge(added.predicted) + '.</p>' : '') +
    '<p>On shot 0, ' + owner(a) + ' starts at ' + p.incoming + ' and records a change of ' +
    p.archived_change + '. Its partner records the opposite. The neutral product formed at ' + owner(p.checked_neutral) + '.</p></div>' +
    '<p><a href="#pairs/all/' + p.pair + '/0">Open the signed pair comparison</a>' +
    '<button id="save-witness" type="button">Download this case ↓</button></p></div>' +
    more('What is known before a reading?', '<p>' + d.assumptions.join(' ') +
      '</p><p>Each repair allows the two placements of one neutral and one negative product. ' +
      'The calculation varies the other outcomes too. At the first wait 447 contacts can be identified for every allowed opening on at least one panel.</p>') +
    more('What if the transfer could be any amount?',
      '<p id="transfer-condition">' + meaning[condition] + '</p>' +
      '<p>Pooling both waits across all quiet pairs locates 448 unrestricted transfers. A bound resolves 14 more, and two allowed values resolve one more. That leaves 18. <a download href="' +
      file('transfer-assumptions') + '">Download the comparison ↓</a></p>' +
      '<p>A wider test also uses seams with just one quiet end. It locates 450 unrestricted transfers after one wait. Fifteen local readings resolve the remaining 31.</p>' +
      (p.key === '7431580-7431622/4'
        ? '<p>Here the quiet readings rule out two equal halves. They also fit a split into two fifths and three fifths if three other transfers vary. The first change from 1458034272 towards 1458034368 distinguishes the openings. The replay gives −1/15. The split would give +1/15.</p>'
        : p.stage === 'paired'
          ? '<p>Here both empty ends could receive half a unit. The changes would cancel around every affected face. Their local reports could tell the difference.</p>'
          : '<p><a href="#witness/later/7431580-7431622/4">Open a case where ruling out halves leaves another split possible.</a></p>') +
      '<p><a href="journal.html#quiet-currents">How much can neighbours recover?</a> The original two-choice calculation and its download keep the zero and −e assumption.</p>') +
    more('Why do nine answers suffice?', '<p>Nine disjoint pairs of repairs each admit two assignments after both waits. The choices are independent, so ' +
      '512 different assignments give identical field changes. Eight binary answers can separate at most 256. One local answer per pair resolves all nine choices on this record.</p>') +
    '<p>These comparisons locate formation. Whether a material particle moves or has a particular mass remains open. ' +
    '<a href="#motion">Follow a moving load difference</a> or ' +
    '<a href="journal.html#same-load">compare two signals with identical loads on a smaller sphere</a>.</p>' +
    '<div class="sources note"><a href="' + d.source + '">Method, code and independent check ↗</a> · ' +
    '<a download href="' + file('quiet-witness') + '">All witness records ↓</a></div>';
  const change = (k, id, focusId) => {
    const parts = id ? [k, ...id.split('/')] : [k];
    route('witness', ...parts);
    witness(d, comparison, parts);
    focus(focusId);
  };
  on('witness-stage', (k) => change(k, '', 'witness-stage'));
  on('witness-case', (id) => change(stage, id, 'witness-case'));
  el('reveal-witness').onclick = () => {
    const answer = el('witness-answer');
    answer.hidden = !answer.hidden;
    el('reveal-witness').setAttribute('aria-expanded', String(!answer.hidden));
  };
  el('save-witness').onclick = () => {
    const {panels, additions, ...header} = d;
    downloadRecord('witness-' + p.pair + '-' + p.index, {...header, panel: p, addition: added || null, pooled_two_wait_condition: condition, comparison: comparison.source});
  };
}

function motion(d, [which = '1_to_2']) {
  if (!Object.hasOwn(d.witnesses, which)) return noMatch('motion');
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
    '<p><a href="#witness">Identify the neutral partner at formation</a> · <a href="journal.html#collective-relay">What a relay can reproduce on a small sphere</a></p>' +
    sources('free_material', 'motion');
  on('load-choice', (v) => {
    route('motion', v);
    motion(d, [v]);
    focus('load-choice');
  });
}

// The keys are LDC target groups. Several groups use the same physical reading.
const signatures = {
  'charged-leptons': 'A negative source and a delivery',
  neutrinos: 'A neutral source and a delivery',
  'anti-down-type': 'A positive third arrives',
  photon: 'A circulation changes at a receiver',
  'up-type': 'Two neighbours sum to +2e/3',
  'down-type': 'Three neighbours sum to −e/3',
  'anti-up-type': 'Two neighbours sum to −2e/3',
  'charged-antileptons': 'A peer reads positive flux',
  gluon: 'Colour changes at fixed charge',
  'w-plus': 'Positive charge transfer',
  'w-minus': 'Negative charge transfer',
  'z-boson': 'A weak analyzer reports a sign',
  higgs: 'A bond gives a return line',
};
const routeChoices = {
  two: 'One single crosses both links',
  reversed: 'Two singles cross one link each',
  double: 'One double crosses both links',
  one: 'Stop at the middle receiver',
  park: 'Keep the charge at home',
  upper: 'Send the neutral partner instead',
};
function chargedRoute(data, checks, key) {
  const arm = data.arms[key];
  const { transfers, fourth } = chargedRoutePrediction(arm.increments.slice(0, 3));
  const rivals = Object.keys(routeChoices).filter((k) =>
    data.arms[k].increments.every((value, i) => value === arm.increments[i]),
  );
  const signed = (x) => String(x).replace('-', '−');
  const endpoint = ([offset, slot, port]) => owner(offset) + ' · ' + slot + ' · ' + port;
  const probe = (x) => x === null ? 'split, no swap' : 'quiet, ' + (x === 3 ? '+3' : x);
  return (
    '<h3>Can four pairs of neighbours count the arrivals?</h3>' +
    '<p>On copies of the recorded contacts, follow a route from ' + owner(1553752664) +
    ' through ' + owner(1553752667) + ' to ' + owner(1553752665) +
    '. The four pairs take no part in the delivery. They compare electric changes after one field update against a matched opening. All six trials are calculations.</p>' +
    controls(select('charged-case', 'Preparation', Object.entries(routeChoices), key)) +
    '<div id="charged-answers" aria-live="polite">' +
    stats(arm.increments.map((x, i) => [signed(x), 'pair ' + (i + 1) + ' · e/3'])) +
    '<p>From pairs 1–3 we infer the transfers at formation and on the two hops, in thirds of e. They give <strong>' +
    transfers.join(', ') + '</strong> and predict <strong>' + signed(fourth) + '</strong> at pair 4.</p>' +
    '<p><strong>' + rivals.length + ' of 6 preparations match the four readings.</strong></p>' +
    '<p>Now each receiver compares its delivery with an empty neighbour on a separate copy. A double splits. If nothing splits, a swap and return tests the charge. Only a negative single gives a quiet comparison and +3 on the first swap.</p>' +
    table(['Matching preparation', 'Middle', 'Far end', 'Negative singles at receivers'],
      rivals.map((k) => [k === key ? '<strong>' + routeChoices[k] + '</strong>' : routeChoices[k],
        ...data.arms[k].probes.map(probe), data.arms[k].tags])) +
    '</div>' +
    '<p>For two singles we start with an extra one in the middle and send it first. For the double we skip the initial split. The field changes agree even though the preparations differ. A zero from the swap is compatible with a neutral arrival or an empty place.</p>' +
    more('Can one pair tell if the charge came back?',
      '<p>On separate copies of the first leg, pair 2 listens three times. After each operation the field spreads for one step. Compare the first observer’s reading with the same opening left idle. The peer reads the opposite sign. All values below are in thirds of the elementary charge.</p>' +
      table(['Simulation', 'Formation', 'Delivery', 'Last reading'], [
        ['Charge goes out and back', '0', '1/3', '7/18'],
        ['Leave it at the receiver', '0', '1/3', '13/18'],
        ['Send the neutral partner', '−1/3', '−13/18', '−137/162'],
        ['Two halves, one goes out and back', '−1/6', '−7/36', '−37/162'],
      ]) +
      '<p>The first signal keeps spreading after the charge returns. Averaging the two ways the whole charge can go gives exactly the half-charge result. Keep each trial separate to tell them apart. An intact double taking the same trip as the charged single gives the same three readings.</p>' +
      '<p><a href="journal.html#charge-return">See the calibration</a> · <a download href="' +
        file('charge-return') + '">Download the three readings and controls ↓</a></p>') +
    more('Can a longer wait hide a split?',
      '<p>Run the repair before the trip on one copy, after the return on another. At the end, the sender compares its own two links. Subtract the second result from the first. Repeat with an intact delivery to set the scale.</p>' +
      table(['Share sent to the partner', 'Immediate', 'One update', 'Two updates'], [
        ['Zero', '0', '0', '0'],
        ['Half (control)', '0', '−1', '−20/9'],
        ['Whole', '0', '−2', '−40/9'],
      ]) +
      '<p>Immediate return hides every split. Add the results of two consecutive waits, then divide by the same sum for the intact delivery. On this geometry the answer recovers the share for any positive number of updates in exact arithmetic. Small signals can fall below a real meter’s resolution.</p>' +
      '<p><a href="journal.html#charge-wait">Why the reference works</a> · <a download href="' +
        file('charge-wait') + '">Download the wait comparison ↓</a></p>') +
    more('What if the contact remembers which product moved?',
      '<p>One owner sends a product to a neighbour and gets it back. The other keeps the partner. Both compare signs on the same axis after the turn is undone. In the Level 202 idle sample they sometimes agree on X and Y.</p>' +
      table(['Axis', 'Matching signs', 'Opposite signs'], [
        ['X', '42', '56'], ['Y', '65', '59'], ['Z', '0', '119'],
      ]) +
      '<p>Half charges alone would give opposite signs every time. Try a different control. Let each contact keep an unread yes or no mark when a particular label crosses. The halves now give exactly the same material probabilities as the whole charge on every released setting. The electric measurements distinguish them.</p>' +
      '<p><a href="journal.html#ow01-unread">A stronger comparison</a> · <a download href="' +
        file('ow01-unread') + '">Download the counts and controls ↓</a></p>') +
    more('What does the same crossing cost three times?',
      '<p>At 726 and 1049, send a double across into a vacancy. The neighbours supply both visitors. Measure the work on that crossing and undo the visit. Repeat with the intact parent across the link, then after the ordinary repair. These visits are simulated additions to the Level 3 record.</p>' +
      table(['Shares under test', 'Price for order 4, 5', 'Price for order 5, 4'], [
        ['Zero and whole', '+½', '−½'],
        ['⅓ and ⅔', '+⅙', '−⅙'],
        ['¼ and ¾', '+¼', '−¼'],
        ['Two halves', '0', '0'],
      ]) +
      '<p>Here the first two prices set the endpoints at +½ and −½. Look where each final bill falls between them. Both orders occur equally often. Averaging the bills would give zero on every row. The model sets the charge assignment before these readings.</p>' +
      '<p><a href="journal.html#charge-crossing-work">Why the sign matters</a> · <a download href="' +
        file('charge-probe') + '">Download the crossings, returns and boundary prices ↓</a></p>') +
    more('Can a family match tell a whole from thirds?',
      '<p>On Level 2 the two occupied seats at 112 and 113 have just one enrolled neighbour, vacant 115. In a simulated test each visits 115 for two turns and comes back. One shared pointer gives plus if their families match. First require their charges to add to zero without any other source.</p>' +
      table(['Weak shares', 'Balanced pairs out of 25', 'Balanced pairs giving plus'], [
        ['Zero and whole', '1', '1'],
        ['⅓ and ⅔', '6', '0'],
        ['½ and ½', '0', '0'],
      ]) +
      '<p>The actual shot had two quiet links and a starting total of a third. It lacks this balance and the visits. Without checking the total, 13 pairs give plus for every split.</p>' +
      '<p><a href="journal.html#charge-balance">What would make this decisive?</a> · <a download href="' +
        file('charge-balance') + '">Download the 25 comparisons ↓</a></p>') +
    more('Which reading separates halves from wholes on Level 202?',
      '<p>Prepare only doubles, colour singles and vacancies. Seven local arrangements leave one ordinary repair available. On fresh copies, observers 1360241243 and 1360241240 compare their contact one field count later. The first average hides the split. The second squares each change before averaging and removes the background contribution.</p>' +
      table(['Product shares', 'Mean change', 'Mean square'], [
        ['Zero and whole', '−1/6', '1/18'],
        ['¼ and ¾', '−1/6', '5/144'],
        ['½ and ½', '−1/6', '1/36'],
      ]) +
      '<p>The first row uses the registered electric rule. The other rows keep the same preparation and change the rule. Only the first leaves the mean field energy unchanged here. Whether the opening must obey that balance is open.</p>' +
      '<p><a href="journal.html#charge-voltage">How the seven preparations work</a> · <a download href="' +
        file('charge-voltage') + '">Download the Level 202 split test ↓</a></p>') +
    more('Can two neighbours untangle three distant signals?',
      '<p>Observers 52 and 56 listen to their shared contact once per copy. At count 2 they hear the background. At count 3 two signals overlap. Compare the change in average and spread with the signal strengths predicted by the geometry. For independent openings with the same two equally likely shares, this gives a simple ratio.</p>' +
      table(['Shares', 'Ratio at first arrival', 'Fourth moment test'], [
        ['Whole and zero', '1', '0'],
        ['Quarter and three quarters', '¼', '729/256'],
        ['Half and half', '0', '81/16'],
      ]) +
      '<p>The last column uses 16 appointments and all three openings. It averages the square of the received amount times the square of its difference from the full step, after separating the sources. Only zero or a full step can give exactly zero. The openings can be correlated. The background must be independent. These simulated readings use the assigned charges. The archived shot alone cannot give the averages.</p>' +
      '<p><a href="journal.html#charge-moments">How to separate the signals</a> · <a download href="' +
        file('charge-moments') + '">Download the distant readings ↓</a></p>') +
    more('Can counting the other seats rule out halves?',
      '<p>Count a double twice, a single once and a vacancy zero times. On three Level 1 copies, let every weak single be of either kind. Ask which counts could make all the contact readings balance without an outside source. The last column tests a different charge rule with different contents.</p>' +
      table(['Copy', 'Total load', 'Colour stocks', 'Colour stocks for a quarter split'], [
        ['A', '80', '3', '36'],
        ['B', '79', '3', '39'],
        ['C', '80', '9', '42'],
      ]) +
      '<p>Only 44 of 376,200 count combinations balance in the first test. Every one puts the whole charge on one product and zero on the other. Either order works. The charge table helped choose the contents of the copies. The archived sphere starts with a net charge of −46 thirds. It records changes from that starting point.</p>' +
      '<p><a href="journal.html#charge-hosts">Why the spare vacancy matters</a> · <a download href="' +
        file('charge-hosts') + '">Download the three preparations ↓</a></p>') +
    more('Can a single comparison rule out a split?',
      '<p>On fresh Level 1 copies, observers 1 and 3 compare their link with its opening value. On a match they turn a phase and erase the answer. They repeat once and then try to undo the formation. The table gives the chance of success. The other columns change what the reader compares.</p>' +
      table(['Charges', 'Opening', 'Pair 10 and 11', 'After exchange'], [
        ['Zero and whole', '0%', '0%', '0%'],
        ['¼ and ¾', '100%', '0%', '0%'],
        ['½ and ½', '100%', '100%', '100%'],
      ]) +
      '<p>The first reader needs no units. Only a zero change can match the opening. A second reading gives a reference that can distinguish two different fractions. With a private exchange and a comparison that accepts ties, quarters can mimic every sequence of these memory answers. The fractions test alternative electric rules. The simulation assigns the zero in advance.</p>' +
      '<p><a href="journal.html#charge-flag">How the test works</a> · <a download href="' +
        file('charge-flag') + '">Download every reader setting ↓</a></p>') +
    more('Can the signs tell us how much charge moved?',
      '<p>Compare a separate sample of 989 archived pairs at radius 3,000. One owner keeps a product while the other sends its partner out and back. Each owner chooses a setting and records one of two signs. Here both use the same setting.</p>' +
      table(['Setting', 'Opposite signs', 'After undoing the turn'], [
        ['X', '46/98', '56/98'],
        ['Y', '73/124', '59/124'],
        ['Z', '80/119', '119/119'],
      ]) +
      '<p>All 119 pairs on Z gave opposite signs after correction. The detector treats the two Z labels differently. It gives exactly the same chances for a quarter and three quarters as for zero and one. These comparisons leave the electron, muon and tau tied.</p>' +
      '<p><a href="journal.html#charge-signs">Test the twelve directions</a> · <a download href="' +
        file('charge-signs') + '">Download the pair counts and controls ↓</a></p>') +
    more('Can splitting early or late cancel the electric cost?',
      '<p>On fresh copies, send the charge from ' + owner(1553752664) + ' to ' + owner(1553752667) +
      ' and back. Split the double before sending it or after its return. After one field update the four listener pairs read the following changes in thirds of e. Each row compares a separate replay.</p>' +
      table(['Final partner', 'Split', 'At the receiver', 'Four changes'], [
        ['Neutral', 'Early', 'Negative single', '0, ⅓, 0, −⅓'],
        ['Neutral', 'Late', 'Double', '0, ⅓, 0, −⅓'],
        ['Negative', 'Early', 'Neutral single', '⅓, −⅓, 0, 0'],
        ['Negative', 'Late', 'Double', '0, ⅓, 0, −⅓'],
      ]) +
      '<p>The first two deliveries differ locally, yet all measured field changes agree. This cancels the electric cost. The scale needs the total work against an empty receiver with the same neutral partner. <a href="journal.html#charged-supplier">Test the scale</a> · <a download href="' +
      file('charged-supplier') + '">Download both orders ↓</a></p>') +
    more('Can two neighbours separate the cost of moving from the light emitted?',
      '<p>On simulated Level 202 copies, leave both outcomes of a split open. Wait, try to reverse it and count successes. The second setting turns one alternative by a quarter cycle. The first two waits predict both rates at the third.</p>' +
      table(['Wait', 'First setting', 'Quarter turn'], [
        ['One', '99.42%', '50.20%'], ['Two', '98.13%', '51.27%'],
        ['Third, predicted', '97.07%', '53.38%'], ['Third, simulated', '97.07%', '53.38%'],
      ]) +
      '<p>When the charge moves from ' + owner(1553752664) + ' to ' + owner(1553752688) +
      ' the light carries 1/14 of a field unit and the stationary field loses 1/12. Move the other negative charge and prepare the field again. The light carries the same energy and the stationary field gains 5/84. Both outcomes include the same material, so the single’s rest energy cancels. <a href="journal.html#charged-support">Check both routes</a> · <a download href="' +
      file('charged-reversal') + '">Download the reversal probabilities ↓</a></p>') +
    more('Can the charge arrive without a new wave?',
      '<p>On copies of 79044661257994, two neighbours first make room for the transfer. Then 16 booked exchanges send the negative single from ' + owner(1553752664) + ' to ' + owner(1553752691) + '. Three positive charges also change places. The added field stays steady. With the original archive placements, no such transfer fits the same limits.</p>' +
      table(['Extra charges nearby', 'Field work', 'Phase after 27 waits'], [
        ['Neither', '0', '0'], ['First', '−1/18', '½ radian'], ['Second', '−1/18', '½ radian'], ['Both', '−1/9', '1 radian'],
      ]) +
      '<p>With an extra device comparing the whole transfer before or after the waits, the first three settings predict the last. The field work leaves the rest energy of the single unknown. <a href="journal.html#quiet-charge">Check the preparation and timing</a> · <a download href="' +
      file('quiet-charge') + '">Download the quiet transfer readings ↓</a></p>') +
    more('Can the charge move while the wave stays behind?',
      '<p>On a separate pair of Level 202 faces, compare three electric readings at the same contact. In the simulation the negative charge moves from ' + owner(1596276371) + ' to ' + owner(1596276374) + '. Each reading rises by 3/2. The oscillation stays unchanged.</p>' +
      table(['Program', 'Charge ends at', 'Wave energy'], [
        ['No transfer', owner(1596276371), '1/24'], ['Two waits during transfer', owner(1596276374), '1/24'],
        ['Both waits before transfer', owner(1596276374), '971/5832'], ['No initial wave', owner(1596276374), '0'],
      ]) +
      '<p>The same charge arrives with three different wave energies. This wave cannot tell us the rest energy of the charge. <a href="journal.html#charge-trapped">Compare the timing</a> · <a download href="' +
      file('charge-trapped') + '">Download the trapped wave readings ↓</a></p>') +
    more('Can a wave tell us what the charge weighs?',
      '<p>On simulated copies of the opening between ' + owner(1553752664) + ' and ' + owner(1553752688) + ', the same small change of phase produces less current when the loop holds more energy. The first two responses predict 0.941351 for the third if one conversion measures added inertia. The third gives 0.940865.</p>' +
      '<p>The wave could remain in the loop while the charge moves. This test gives no rest energy. <a href="journal.html#charge-inertia">Compare both exchange rates</a> · <a download href="' +
      file('charge-inertia') + '">Download the current readings ↓</a></p>') +
    more('What can neighbours measure without moving the charges?',
      '<p>On a simulated copy of 79044661257994, the singles at ' + owner(1553752664) + ' and ' + owner(1553752999) + ' stay in place. Four probes and two charge readings give 355/1008 of stationary field energy. A fifth probe measures the predicted phase of −41/378 radians.</p>' +
      '<p>This weighs the field on the three loops. The price of a single stays unknown. <a href="journal.html#stationary-probes">Compare the two preparations</a> · <a download href="' +
      file('stationary-probes') + '">Download the spectator readings ↓</a></p>') +
    more('How much of the added field energy stays?',
      '<p>For footprint 79044661257994, compare delivery from ' + owner(1553752664) + ' to ' + owner(1553752667) + ' with the reverse trial. Nine other pairs of simulated transfers predict a stationary increase of 1/28. The direct move gives 1/28 plus 1/14 in radiation.</p>' +
      '<p>A test cost at the receiver changes the signal. A price carried everywhere by the single cancels. <a href="journal.html#reverse-delivery">See the comparison</a> · <a download href="' +
      file('reverse-delivery') + '">Download the lead readings ↓</a></p>') +
    more('What does an empty receiver gain?',
      '<p>On a fresh Level 202 replica, ten exchanges and two waits take the single from 1553777120 to 1553777122. The direct path leaves 1/6 circulating. The detour clears it on one isolated face. An extra face spoils this cancellation. Changing the positive neighbours between trials gives stationary field differences of 0 and ±1/6.</p>' +
      '<p>The donor loses the single that arrives. <a href="journal.html#empty-arrival">Compare the two clocks</a> · <a download href="' +
      file('empty-arrival') + '">Download the arrival readings ↓</a></p>') +
    more('Can the charge return without leaving a pulse?',
      '<p>On a twelve-observer replica around 1553777120, ten scheduled exchanges send one negative charge round the loop. Each link records the transfer and the field returns exactly. A longer trip lowers the peak field work to 7/36.</p>' +
      '<p>Both paths hold the single for the same time as their idle controls. Its own rest energy cancels in each comparison. <a href="journal.html#charge-circuit">Compare the routes</a> · <a download href="' +
      file('charge-circuit') + '">Download the charge circuit readings ↓</a></p>') +
    more('What if two charges share a neighbour?',
      '<p>On a separate Level 202 replica around 1553777120 a negative centre and three positive neighbours cost 1/12 of a field unit. Two separate groups cost 1/6. Sharing a neighbour raises the result to 5/24. The extra 1/24 enters circulation on separation.</p>' +
      '<p><a href="https://github.com/FloatingPragma/observer-patch-holography/blob/81f4db8df4744a579ba12b8d93f0d6dd077d4aa5/model/candidate_laws/reciprocal_seam/openwave/row_02/enclosure/pair/RADIAL.md">Four positions of the second charge</a> let the observers recover 1/12 without removing either charge. The calculation uses the voltage differences between positions.</p>' +
      '<p>The original double gives the same field readings. This measures the groups together. <a href="journal.html#screened-pair">Read the controls</a> · <a download href="' +
      file('screened-pair') + '">Download the screened pair readings ↓</a></p>') +
    more('Can two phase readings fix the rest energy?',
      '<p>One detector compares the weak response with the colour response. A second compares the original double with its two products. Even with fully calibrated detectors and additive prices, both miss a common cost per unit of material. <a href="journal.html#charged-reference">Test an extra detector against an empty receiver</a></p>') +
    more('Where does a pattern carry charge?',
      '<p>Four pairs open around a circuit. Mark a move as 1 and a stay as 0. Check all groups of five consecutive observers. At a change of answer one group sees a whole charge. The sign depends on the direction of the change.</p>' +
      '<p>0010 and 1010 both cost 27/704 above a uniform pattern, with two and four boundaries respectively. <a href="journal.html#charged-walls">Why the cost agrees</a> · <a download href="' +
      file('charged-walls') + '">Download all 16 patterns ↓</a></p>') +
    more('What doubles when the charge moves twice?',
      '<p>On two simulated rings, one move releases 1/24 of a field unit on average. Independent moves release 1/12. With two more paths open, the second reader detects the first move after two waits. Five readings predict 7/52 for both moves.</p>' +
      '<p>Each ring has one negative single either way. This measures a change of place. <a href="journal.html#charged-copies">Compare the layouts</a> · <a download href="' +
      file('charged-copies') + '">Download the two-ring readings ↓</a></p>') +
    more('Does a zero average mean every transfer pays for itself?',
      '<p>On a simulated four-loop preparation, two neighbours count reversals at two settings after one and two waits. The first comparison gives zero mean field change on transfer. The second gives a standard deviation of 0.412918 field units. About 97% of transfers leave no light. The rarer transfers give the field a net gain.</p>' +
      '<p>A fixed starting total would require the rest of the apparatus to cover these differences. <a href="journal.html#charged-support">See the balance</a> · <a download href="' +
      file('charged-spread') + '">Download the work comparison ↓</a></p>') +
    more('Can the standing field alone pay for the light?',
      '<p>Compare a negative single and three balancing positive charges with a blank missing all four. On Level 202 copies, five contacts use arrival rates and magnetic readings to measure the stationary field difference. Add one loop at a time. Short addresses here start at 1553752000.</p>' +
      table(['Added loop across', 'Field difference', 'Source and partner neutral'], [
        ['None', '5/36', '0'], ['688–691', '67/468', '2'], ['644–968', '5/36', '9'],
        ['996–999', '5/36', '0'], ['968–1016', '5/36', '14'],
      ]) +
      '<p>Keep the charges inside. How many placements could pay that difference to light without extra work? On the original loops 24 of 36,036 pass. The last column counts those still possible if the source and its partner both read zero.</p>' +
      '<p>Instead check the blank readings at ' + owner(1553752664) + ' (zero) and ' + owner(1553752999) +
      ' (−e). No placement passes on any layout. At least 1/63 of a field energy unit is missing. No single original charge reading suffices across all five. The original double gives the same field difference, leaving the single’s rest energy open. <a href="journal.html#charged-support">How the test works</a> · <a download href="' +
      file('charged-support') + '">Download the five field comparisons ↓</a></p>') +
    more('Can a change in light energy weigh the charge?',
      '<p>On simulated copies of three Level 202 loops, two pulses let the negative charge move. Send in one quantum of light. Count deliveries with exactly one quantum coming out at the other frequency. These are calculated rates per million launches of the negative charge. A, B and C are observers 1553752664, 1553752667 and 1553752665.</p>' +
      table(['Delivery', 'High to low', 'Low to high'], [
        ['A to C', '710.43', '698.12'], ['B to C', '107.68', '106.11'], ['A to B', '0', '0'],
      ]) +
      '<p>Comparing the two routes to C predicts a delivery cost of 1/28 of a field energy unit from A to B. The low line is silent there. A separate check with the high line and empty field agrees. Sending the original double gives the same readings. The energy of the charge at rest remains unknown. <a href="journal.html#charged-light">What powers the light?</a> · <a download href="' +
      file('charged-light') + '">Download the light tests ↓</a></p>') +
    more('Can the partner help weigh the charge?',
      '<p>Compare both delivery orders on simulated copies of the same contact. Keep the choice of order open until the end. When the partner finishes neutral, the receiver sees one weak load in the early delivery and two in the late one. Both carry the same electric charge.</p>' +
      table(['Pulse setting', 'Chance of a positive result with a neutral partner at the end'], [
        ['Off', '½'], ['Forward at receiver', '¾'], ['Reverse at receiver', '¼'],
        ['Forward at receiver and partner', '½'], ['Forward with order recorded', '½'],
      ]) +
      '<p>The partner holds the other load during the early delivery. Pulsing both places gives two turns either way. Changing the assumed energy per load leaves all five predictions unchanged. <a href="journal.html#charged-phase">How this test works</a> · <a download href="' +
      file('charged-phase') + '">Download the phase and charge checks ↓</a></p>') +
    more('Where did the four readings come from?',
      table(['Pair', 'Observer · slot · port', 'Peer · slot · port', 'Face corners'],
        data.listeners.map((p, i) => [i + 1, endpoint(p.first), endpoint(p.peer), p.corners.join(' / ')])) +
      '<p>For this geometry, call the first three readings a, b and c. The inferred transfers are 9a, 9(a + b) and 18c. The fourth pair should report −a − b − 2c. Each peer reads the opposite sign. All selected operations precede the field update.</p>') +
    '<p>These readings recover charge transfers. They give no rest energy and leave the electron, muon and tau tied. <a href="journal.html#charged-route">Read the energy control</a> · <a href="journal.html#charged-three-pushes">Recoil and the two loops</a> · <a download href="' +
    file('charged-route') + '">All six comparisons ↓</a></p>' +
    more('Did the neighbours predict a different receiver’s reading? All 11 checks',
      '<p>These are separate contacts on the same cut. In 60 bookings a member of a pair exchanged with someone else. Neighbours identified the negative end in 57 cases from simulated field changes. Eleven of those bookings had an empty receiver.</p>' +
      '<p>Compare the predicted change with the two archived readings in thirds of e. Four receivers read −3 and seven read zero. All eleven matched using the two allowed formation charges. A zero leaves a neutral arrival and an empty place tied. Every inverse restored both opening readings.</p>' +
      '<p>A separate simulation inserts one field update before undoing the exchange. Can neighbours recover both the formation and booking currents if every transfer could be any amount? Only six of the eleven cases pass, including three of the four negative arrivals. A neutral send and a neutral hold still look alike.</p>' +
      table(['Formation', 'Booked sender', 'Receiver', 'Predicted at receiver', 'Archived sender / receiver', 'Both currents unrestricted in simulation'],
        checks.cases.map((r) => [
          '<a href="#witness/all/' + r.key + '">' + r.key + '</a>', owner(r.gate[0]), owner(r.gate[3]),
          signed(-r.predict), r.read.map(signed).join(' / '), r.simulation.unrestricted ? 'Yes' : 'No',
        ])) +
      '<p>Open a formation to check its witnesses. The download separates the archived readings from a further simulation that inserts a field update before the inverse swap. <a download href="' +
        file('charged-crosscheck') + '">Download all 11 cases ↓</a></p>')
  );
}

function species(d, g, notes, ranking, delivery, checks, [id, size = '3', q = size === '3' ? '-1' : null, arm]) {
  const rows = Object.keys(signatures).map((k) => d.rows.find((r) => r.id === k));
  const r = id == null ? rows[0] : rows.find((item) => item.id === id);
  if (!r) return noMatch('species');
  const showRoute = r.id === 'charged-leptons';
  if (arm != null && (!showRoute || !Object.hasOwn(routeChoices, arm))) return noMatch('species');
  const chosen = arm ?? 'two';
  const cases = g.groups.find((group) => String(group.owners) === size);
  if (!cases) return noMatch('species');
  const current = q == null ? cases.by_sum[0] : cases.by_sum.find((b) => String(b.q) === q);
  if (!current) return noMatch('species');
  const charged = (v) => fraction(v, 3).replace('-', '−') + (v ? ' e' : '');
  const labels = {
    source: 'Source',
    receiver: 'Receiver',
    control: 'Control',
    representation: 'Spin or field',
    species: 'Species',
  };
  const credits = Object.entries(labels)
    .map(
      ([key, name]) =>
        '<span class="' +
        (r.credited.includes(key) ? 'yes' : '') +
        '">' +
        (r.credited.includes(key) ? '✓ ' : r.measured.includes(key) ? '↔ ' : '· ') +
        name +
        '</span>',
    )
    .join('');
  const tuples = cases.tuples.filter((row) => sum(row.q) === current.q);
  const counts = (tuple) => tuple.q.map((v) => charged(v)).join(' , ');
  const selectGroup = rows.map((group) => [group.id, signatures[group.id] + ' · ' + group.score + '/5']);
  const all = [
    [2, 'Two independent checks'],
    [1, 'One check'],
    [0, 'No credited check'],
  ].map(([n, text]) => [text, d.scores[n]]);
  body.innerHTML =
    heading(
      'Level 202 · Radius 7,904 · Candidate comparison',
      'How much of the Standard Model can we distinguish?',
      'Select a signal to inspect the assignments that share it. The register tests particle identities on a single preparation. Repeating a spatial pattern, or counting its frequency lines, cannot by itself identify a species.',
    ) +
    stats([
      [d.conventional_targets, 'elementary targets'],
      [d.groups, 'groups tested'],
      [d.criteria.source, 'groups with a source signature'],
      [d.identified, 'species identified'],
    ]) +
    controls(select('signature', 'Signal or proposed detector', selectGroup, r.id)) +
    '<h3>Candidate assignment · ' +
    r.targets.join(', ') +
    '</h3>' +
    '<div class="credits">' +
    credits +
    '</div>' +
    leadEvidence(r, notes[r.id], ranking.leads[r.id]) +
    (showRoute ? chargedRoute(delivery, checks, chosen) : '') +
    '<p><strong>Another explanation still fits</strong> · ' +
    r.alternative +
    '</p>' +
    '<p class="note">A tick means one credited design. A shared design (↔) earns credit once. A dot means the question remains open. Scores rank follow-up tests and give no probability of a match.</p>' +
    '<p class="note">The four scored footprint IDs have no station match among these <a href="#pairs">1,189 detector pairs</a>. The tests use different preparations. A match needs evidence on the same released signal.</p>' +
    '<p><a href="standard-model.html#' +
    r.id +
    '">See the measured evidence and gaps ↗</a> · <a href="#flight">Can a field pulse identify a photon?</a></p>' +
    more(
      'How 17 targets relate to 13 groups',
      '<p>We count six quark flavours, six leptons, four kinds of force carrier and the Higgs, grouping antiparticles, colours and W signs in the usual <a href="https://home.cern/science/physics/standard-model/">Standard Model overview</a>. The Collider groups unresolved flavours but splits some charge conjugates. Four groups reach two of five checks. None resolves physical spin or field representation and a species discriminator on the same preparation.</p>' +
        bars(all) +
        table(
          ['Signal', 'Proposed assignment', 'Score'],
          rows.map((item) => [
            '<a href="#species/' + item.id + '">' + signatures[item.id] + '</a>',
            item.targets.join(', '),
            item.score + '/5',
          ]),
        ),
    ) +
    more(
      'Would an early hot universe give a fixed number of signals?',
      '<p>In the ideal high-temperature Standard Model plasma, the fields contribute 28 bosonic and 90 fermionic internal degrees of freedom. Weighting the latter by 7/8 gives 106.75 for radiation energy density. An actual detection count depends on temperature, sampled volume, duration and detector response. Level 202 has no established correspondence to that thermal epoch. <a href="https://w0.ned.ipac.caltech.edu/level5/Sept19/Giovannini/paper.pdf#page=161">Relativistic degree count ↗</a></p>',
    ) +
    '<h3>Can adding local charges imitate a particle?</h3><p>The sharp charge reader has three local values in the declared code. Add the readings of enrolled neighbours and compare the result with independently re-paired readings preserving the charge frequencies at each position.</p>' +
    controls(
      select(
        'group-size',
        'Records to add',
        [
          [1, 'One owner'],
          [2, 'Two ends of a seam'],
          [3, 'Centre and two neighbours'],
        ],
        cases.owners,
      ),
      select(
        'group-sum',
        'Total charge',
        cases.by_sum.map((row) => [row.q, charged(row.q)]),
        current.q,
      ),
    ) +
    stats([
      [fmt(current.count), 'matching groups'],
      [((100 * current.count) / cases.n).toFixed(5) + '%', 'observed share'],
      [(100 * current.product_share).toFixed(5) + '%', 'independent control'],
    ]) +
    '<p>All ' +
    cases.readings +
    ' totals in these comparisons are also possible in the independent control. The frequencies can differ. A matching sum does not demonstrate a bound group or its transport.</p>' +
    more(
      'Inputs and example owner offsets',
      table(
        ['Charges', 'Count', 'Example offsets'],
        tuples.map((row) => [counts(row), fmt(row.count), row.owners.map(owner).join(' ')]),
      ),
    ) +
    '<p class="note">Each comparison uses the archived settled charge. A three-owner path counts once by its centre and two distinct local contacts. Owners recur across paths. These sums are audit comparisons of local readings. No receipt says one receiver collected them all.</p>' +
    sources('species', 'species', 'identification') +
    sources('charge_groups', 'charge-groups');
  const change = (tag, k, v, focusId, selection = chosen) => {
    const tail = tag === 'charged-leptons' ? [selection] : [];
    species(d, g, notes, ranking, delivery, checks, [tag, k, v, ...tail]);
    route('species', tag, k, el('group-sum').value, ...tail);
    focus(focusId);
  };
  el('save-lead').onclick = () =>
    downloadRecord(r.id, {
      release: d.release,
      run: d.run,
      manifest_sha256: d.manifest_sha256,
      method: root + 'species',
      ranking_sha256: d.ranking_sha256,
      sourceBase: new URL('LSS/data/excitations/', location.href).href,
      scope: 'The top-level run and manifest apply to the scored evidence. Each research preparation has its own source. A null run has no verified join to this release.',
      researchBase: new URL('./', location.href).href,
      criteria: r,
      evidence: ranking.leads[r.id],
      research: notes[r.id],
      ...(showRoute ? {
        calculatedDelivery: { selected: chosen, ...delivery }, separateBookings: checks,
        studies: {
          calculatedDelivery: notes[r.id].preparations.other.study,
          separateBookings: notes[r.id].preparations.other.study.replace('README.md', 'CROSSCHECK.md'),
        },
      } : {}),
    });
  if (showRoute) on('charged-case', (v) => change(r.id, String(cases.owners), String(current.q), 'charged-case', v));
  on('signature', (v) => change(v, cases.owners + '', String(current.q), 'signature'));
  on('group-size', (v) => {
    const options = g.groups.find((item) => String(item.owners) === v).by_sum;
    change(r.id, v, options.some((b) => b.q === current.q) ? String(current.q) : null, 'group-size');
  });
  on('group-sum', (v) => change(r.id, String(cases.owners), v, 'group-sum'));
}

function rest(d, all, flat, small, [filter = 'active', pair]) {
  const filters = [
    ['active', 'Nonzero at opening'],
    ['all', 'Every pair'],
    ['2', 'Opening replay resolves both'],
    ['1', 'Only one constraint'],
    ['0', 'No local constraint'],
  ].filter(([k]) => !/^\d$/.test(k) || d.rows.some((row) => String(row[2]) === k));
  if (!filters.some(([k]) => k === filter)) return noMatch('rest');
  const choices = d.rows.filter(
    (r, i) => filter === 'all' || (filter === 'active' ? all[i][6] !== 0 : String(r[2]) === filter),
  );
  const item = pair == null ? choices[0] : choices.find((r) => label(r) === pair);
  if (!item) return noMatch('rest');
  const [a, b, rank, n2, n3, far, sharp, samples] = item,
    row = all[d.rows.indexOf(item)];
  const comment =
    [
      'Neither face gives a constraint here.',
      'The two readings give only one independent equation.',
      'The two readings determine both coefficients under a common local law.',
    ][rank] || 'The second ring is incomplete.';
  const titles = [
    'Opening · ' + a,
    'Opening · ' + b,
    'Pulse · ' + a,
    'Equal pulse on centre and neighbours',
    'Pulse on a neighbour',
  ];
  const measured = samples.map((vals, i) => [titles[i + (rank < 0 ? 2 : 0)], vals[1], vals[0], vals[2]]);
  body.innerHTML =
    heading(
      'Radius 7,904 · Free field simulation',
      'What remains after accounting for the neighbours?',
      'Each receiver compares three successive circulations. A wave can oscillate because nearby readings differ. We measure how much of the local change remains after including those differences.',
    ) +
    stats([
      [fmt(d.counts.faces), 'distinct faces tested'],
      [d.propagation, 'propagation coefficient'],
      [d.rest_term, 'common rest term μ'],
    ]) +
    '<p>With both faces and their neighbours, ' +
    d.rank.active['2'] +
    ' of 233 nonzero openings give two independent equations in replay. The other three require an extra preparation. <a href="#pairs/singular">Inspect those three ↗</a></p>' +
    controls(
      select('rest-filter', 'Show', filters, filter),
      select(
        'rest-pair',
        fmt(choices.length) + ' pairs · Face IDs',
        choices.map((r) => [label(r), label(r)]),
        label(item),
      ),
    ) +
    '<h3>What the selected pair establishes</h3><p>' +
    comment +
    ' The archive supplies only the opening. The later readings use the declared field step. Separate test pulses distinguish propagation from an extra restoring term at each face.</p>' +
    table(['Preparation', 'Circulation t', 'Spatial S', 'Temporal D'], measured) +
    '<p>At each face, the test is <strong>D = a S + μ t</strong>. The independently calibrated coefficient a = ' +
    d.propagation +
    ' accounts for the change, leaving μ = ' +
    d.rest_term +
    '. ' +
    (row[6]
      ? 'The paired signal alone gives D/X = ' +
        fraction(row[2], 9) +
        '. That single ratio would also fit a different propagation speed and a positive rest term.'
      : 'The opening gives zero on the paired detector. Its silence alone yields no rest-frequency measurement.') +
    '</p>' +
    '<p><a href="#pairs/all/' +
    label(row) +
    '/0">Reconstruct the opening ↗</a> · <a href="#flight/' +
    label(row) +
    '">Check where the pulse went ↗</a></p>' +
    more(
      'How the test could have failed',
      '<p>The temporal change is twice the middle circulation minus the first and last. Spatial variation sums the difference in circulation per unit area across every common seam. Separate pulses drive the centre alone, then the centre and its neighbours together. The neighbour pulse is a held test.</p><p>An independent calibration makes the middle reading equal per unit area on the centre and all adjacent faces. An added term of ' +
        flat.planted_mu +
        ' then becomes visible on all ' +
        fmt(flat.planted_recovered) +
        ' tested faces. Changing the field step to ¼ gives a = ' +
        d.rate_control[0] +
        ' and μ = ' +
        d.rate_control[1] +
        '.</p>',
    ) +
    '<h3>Independent records at radius 3,000</h3><p>The first ' +
    small.archive.prefix +
    ' changes at Near recover the same zero term on ' +
    small.archive.visible +
    ' visible lines. The two listeners predict ' +
    fmt(small.archive.near_held + small.archive.far_held) +
    ' held changes exactly. A changed preparation tests all 27 directions and predicts ' +
    fmt(small.panel.held) +
    ' additional circuit readings.</p>' +
    '<p class="note">The inferred term belongs to the tested field equation under the supplied clock, areas and comparisons. The result is compatible with a classical field. No material rest energy, photon identity or complete particle spectrum follows.</p>' +
    sources('free_field/rest_term', 'rest', 'flat') +
    sources('free_modes/rest_term', 'aperture');
  const change = (f, p, id) => {
    rest(d, all, flat, small, [f, p]);
    route('rest', f, el('rest-pair').value);
    focus(id);
  };
  on('rest-filter', (v) => change(v, null, 'rest-filter'));
  on('rest-pair', (v) => change(filter, v, 'rest-pair'));
}

function flight(d, all, small, quantum, [ref, kind = 'seam']) {
  const item = d.rows.find((row) => ref == null ? row[6] !== null : label(row) === ref);
  if (!item) return noMatch('flight');
  const [a, b, , n2, n3, far, sharp] = item;
  const edges = all[d.rows.indexOf(item)][8];
  const endpoint = (e) => owner(e[0]) + ' → ' + owner(e[3]);
  const offerings = [
    ['seam', 'Isolated strict transfer'],
    ['loop', 'Supplied field loop'],
    ['distributed', 'Supplied distributed field'],
  ];
  if (!offerings.some((r) => r[0] === kind)) return noMatch('flight');
  const trial = kind === 'loop' ? 'local_loop_series' : 'series';
  const who = small.listeners;
  const contrasts = Array.from({ length: small.common_steps }, (_, i) => [
    String(i + 1),
    ...who.map((r) => r[trial][i]),
  ]);
  const notes = {
    seam: 'Both receivers first read zero. In the simulation the difference between shots 40 and 17 isolates a single opening transfer on seam 71. All 32 matched comparisons give the same early signal while the prepared load journals are unchanged.',
    loop: 'A closed field loop on a separately prepared aperture with no strict repairs reaches both receivers. This is a supplied pulse. It gives no evidence for spontaneous emission.',
    distributed:
      'With no strict repair and a supplied distributed electric opening, all 10,036 signed seam increments match the isolated transfer. The absolute opening differs. The observers could tell these preparations apart by saving the opening as well as the increments.',
  };
  body.innerHTML =
    heading(
      'Level 202 · Matched detector tests',
      'Does a field signal identify a photon?',
      'A receiver can detect a changing field without a passing material repair. A classical wave can reproduce these readings. Identifying a photon needs additional measurements on that same signal.',
    ) +
    more('Does a sender have to report its result?', '<p>In a separate Level 1 test, two controlled round trips return all charges home. Observers 4 and 8 can still distinguish opposite input phases after one extra wait. Three later start times and an idle comparison exclude a measurement followed by a classical replacement on the calibrated instrument. <a href="journal.html#distant-phase">Read the controls</a>.</p>') +
    '<h3>Two receivers · Closed chart at radius 3,000</h3>' +
    controls(select('launch', 'Preparation or contrast', offerings, kind)) +
    '<p>' +
    notes[kind] +
    '</p>' +
    (kind === 'distributed'
      ? '<p>Absolute openings in thirds of e are ' +
        who
          .map(
            (t) =>
              t.label +
              ' ' +
              '≈ ' +
              t.distributed_opening
                .split('/')
                .map(Number)
                .reduce((n, v) => n / v)
                .toFixed(6),
          )
          .join(' and ') +
        '.</p>'
      : '') +
    table(['Sample', 'Near · ΔE', 'Far · ΔE'], contrasts) +
    '<p class="note">Changes are in thirds of e. Near reads from ' +
    who[0].owners.join(' to ') +
    '. Far reads from ' +
    who[1].owners.join(' to ') +
    '. These are simulated comparisons. The shot-0 listeners also agree with every archived sample. <a href="catalogue.html?run=level202-r3000&id=' +
    small.source.footprint +
    '">Visit the source footprint ↗</a></p>' +
    '<h3>Where does a pulse go at radius 7,904?</h3>' +
    controls(
      select(
        'flight-pair',
        'Pair of faces',
        d.rows.map((r) => [label(r), label(r)]),
        label(item),
      ),
    ) +
    stats([
      [fmt(n2), 'receivers at step 2'],
      [fmt(n3), 'receivers at step 3'],
    ]) +
    '<p>A pulse on face ' +
    a +
    ' reaches contacts with neither owner on the source boundaries or any strict repair. At ' +
    endpoint(far) +
    ' the first change is ' +
    far[6] +
    ' at step 3. Balancing the launch across both faces confines it. The same distant receivers then read zero.</p>' +
    (sharp
      ? '<p>In another trial a strict contact at ' +
        endpoint(edges[sharp[0]]) +
        ' supplies a transfer at opening. A separate seam at ' +
        endpoint(edges[sharp[1]]) +
        ' reads ' +
        sharp[3] +
        ' on the first free step. In shot ' +
        sharp[2] +
        ' the source transfer vanishes and that reading becomes ' +
        sharp[4] +
        '. The other inputs in this ' +
        sharp[5] +
        '-seam comparison are matched.</p>'
      : '<p>There is no nonzero sharp opening transfer on this pair to isolate. The pulse test uses a commissioned field.</p>') +
    '<p><a href="#rest/all/' +
    label(item) +
    '">Test the rest term for these faces ↗</a></p>' +
    quantumTest(quantum) +
    sources('free_modes/photon', 'signal') +
    sources('free_field/rest_term', 'rest');
  const change = (name, trial, id) => {
    route('flight', name, trial);
    flight(d, all, small, quantum, [name, trial]);
    focus(id);
  };
  on('flight-pair', (v) => change(v, kind, 'flight-pair'));
  on('launch', (v) => change(label(item), v, 'launch'));
}

let serial = 0;
const links = [...document.querySelectorAll('#instruments a')];
async function show() {
  const ticket = ++serial;
  // An address that opens the footprint index names it, so that a reload or a change of cut keeps it.
  if (!location.hash && catalogueView() === 'formations') history.replaceState(null, '', '#formations');
  // Earlier links wrote a face pair with an en dash.
  const [key, ...args] = (location.hash ? hashParts() : ['primary']).map((part) => part.replace(/–/g, '-'));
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
    species: [species, 'species', 'charge-groups', 'identification', 'ranking', 'charged-route', 'charged-crosscheck'],
    rest: [rest, 'rest', 'pairs', 'flat', 'aperture'],
    flight: [flight, 'rest', 'pairs', 'signal', 'quantum'],
    pulse: [pulses, 'observer-material'],
    pairs: [pairs, 'spectrum', 'pairs', 'pair-counts', 'dossiers', 'footprint-links'],
    modes: [modes, 'modes', 'changed', 'supports', 'release-comparisons', 'remote-readings', 'price-spectrum', 'receiver-controls', 'released-tests', 'terminal-comparisons', 'charge-and-separation', 'confined-and-mediated', 'free-tests'],
    pattern: [pattern, 'shapes'],
    motion: [motion, 'motion'],
    memory: [memory, 'release-comparisons', 'remote-readings', 'electric-count', 'receiver-controls', 'released-tests', 'terminal-comparisons', 'charge-and-separation', 'confined-and-mediated', 'free-tests'],
    groups: [groups, 'three-groups', 'selected-split', 'release-comparisons', 'remote-readings', 'group-controls', 'receiver-controls', 'released-tests', 'terminal-comparisons', 'charge-and-separation', 'confined-and-mediated', 'free-tests'],
    witness: [witness, 'quiet-witness', 'transfer-assumptions'],
  }[key] || [(d, a) => records(d, key, a), 'information'];
  try {
    const data = await Promise.all(files.map(get));
    if (ticket === serial) {
      const count = {species: 4, pulse: 3, pairs: 3, witness: 3, groups: 3, modes: 1, motion: 1}[key] ?? 2;
      while (args.at(-1) === '') args.pop();
      if (args.length > count || args.includes('')) noMatch(key);
      else draw(...data, args);
      body.dataset.ready = key;
    }
  } catch (e) {
    if (ticket === serial)
      body.innerHTML =
        '<p role="alert">Could not verify this measurement table against its receipt. Reload to retry or <a href="#formations">inspect the footprint index</a>.</p>';
    console.error(e);
  }
}
addEventListener('hashchange', show);
show();
