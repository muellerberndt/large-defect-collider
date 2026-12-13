// Six views share one candidate register. All addresses are offsets on the named cut.
import {
  archive,
  census,
  designs,
  digest,
  families,
  groups,
  law,
  loadRecords,
  manifest,
  recordURL,
  report,
  standings,
  study,
  tests,
} from './v4-particles-data.js';

const raw = (name) => new URL('./data/reciprocal_seam_v4/' + name + '.json', import.meta.url).href;
const methods =
  'https://github.com/muellerberndt/large-defect-collider/blob/main/science/reciprocal_seam_v4/MARKERS.md';
const pairLink = (edge, text) =>
  link('catalogue.html?offset=' + edge.offsets[0] + '&amp;slot=' + edge.slots[0] + '#v4-find', text);
const pages = [
  ['standard-model.html', 'Standard Model candidates', 'All particles'],
  ['particle-guide.html', 'Particle guide', 'Guide'],
  ...families.map((name) => ['particles-' + name.toLowerCase() + '.html', name, name]),
  ['reciprocal-seam-particle-catalogue.html', 'Source catalogue', 'Sources'],
];
const url = (path, hash = '', home = '') =>
  path + '?law=' + law + (home ? '&amp;home=' + home : '') + (hash ? '#' + hash : '');
const link = (href, text) => '<a href="' + href + '">' + text + '</a>';
const fmt = (n) => n.toLocaleString('en-US');
const scoreFor = (id, ranks = standings()) => ranks.find((r) => r.id === id);
const familyURL = (g) => url('particles-' + g.family.toLowerCase() + '.html', 'v4-' + g.experiment);
const guide = (g) => url('particle-guide.html', g.id);
const source = (path, text) => link(study + path, text);
const explore = (a, label = 'Excitation catalogue', slot) =>
  link(url('catalogue.html', '', a) + (a ? '&amp;offset=' + a + '&amp;slot=' + slot + '#v4-find' : ''), label);
const replay = (a) => link(url('./', '', a) + '&amp;detector=occupied&amp;field=0&amp;step=4', 'Open in player');
const band = (links) => '<div class="vp-links">' + links.join('') + '</div>';
const number = (x) => (x > 0 ? '+' : '') + String(x).replace('-', '−');
const detail = (id, title, answer, body) =>
  '<details class="experiment" id="v4-' +
  id +
  '"><summary><strong>' +
  title +
  '</strong> ' +
  answer +
  '</summary>' +
  body +
  '</details>';
const note = (txt) => '<p>' + txt + '</p>';
const label = (txt) => '<span class="vp-label">' + txt + '</span>';

function meter(g) {
  const { score, passed } = scoreFor(g.id);
  return (
    '<span class="vp-meter" title="' +
    (passed.join(' · ') || 'No credited test') +
    '">' +
    '<span aria-hidden="true">' +
    tests.map((t) => '<i' + (passed.includes(t) ? ' class="vp-yes"' : '') + '></i>').join('') +
    '</span><b>' +
    score +
    '/5</b></span>'
  );
}

function rubric() {
  const subset = groups.filter((g) => scoreFor(g.id).score > 0);
  const rows = [
    ['All designs', ''],
    ['Archive only', 'archive'],
    ...designs.map((d) => ['Without ' + d.name.toLowerCase(), d.name]),
  ];
  return (
    '<details class="vp-rubric"><summary>How evidence is counted <span>Five questions per group</span></summary>' +
    note(
      'One point each for a candidate source, a different receiver, a controlled response, spin or a defining field response, and a test separating species. One design can earn at most one point. Ties share rank. Repeating the same test adds no points.',
    ) +
    note(
      'This v4 assessment uses the selected Level 202 records. The archive supplies the primary readings and booked transfers. The field step and occupancy probe give controlled responses on matched copies. Archive only excludes both. A silent electric booking earns no receiver point.',
    ) +
    '<div style="overflow-x:auto"><table class="vp-sensitivity"><thead><tr><th>Score · rank</th>' +
    subset.map((g) => '<th>' + g.name + '</th>').join('') +
    '<th>Others</th></tr></thead><tbody>' +
    rows
      .map(([name, omit]) => {
        const ranks = standings(omit);
        return (
          '<tr><th>' +
          name +
          '</th>' +
          [...subset, groups.find((g) => !scoreFor(g.id).score)]
            .map((g) => {
              const row = scoreFor(g.id, ranks);
              return '<td>' + row.score + '/5 · ' + row.rank + '</td>';
            })
            .join('') +
          '</tr>'
        );
      })
      .join('') +
    '</tbody></table></div>' +
    note(
      'Dropping a design removes its evidence alone. All assignments still share a run and its assumptions. No score is a probability. ' +
        link(
          'https://github.com/muellerberndt/large-defect-collider/blob/main/science/electric_catalogue/RANKING.md',
          'Evidence checklist ↗',
        ),
    ) +
    '</details>'
  );
}

function table(root, family) {
  const entries = groups
    .filter((g) => !family || family === g.family)
    .flatMap((g) => g.particles.map((p) => ({ p, g })));
  root.insertAdjacentHTML(
    'beforeend',
    rubric() +
      '<div class="vp-controls">' +
      (!family
        ? '<div class="vp-filter" role="group" aria-label="Particle family">' +
          ['All', ...families]
            .map((f) => '<button type="button" aria-pressed="' + (f === 'All') + '">' + f + '</button>')
            .join('') +
          '</div>'
        : '') +
      '<input type="search" aria-label="Search particle names or readings" placeholder="Particle or reading">' +
      '<select aria-label="Order particles"><option value="score">Evidence first</option><option value="family">By family</option><option value="name">Name A–Z</option></select></div>' +
      '<p class="vp-count" role="status"></p><table class="vp-register" aria-label="Particle candidates"><thead><tr>' +
      '<th scope="col">Particle</th><th scope="col">What observers can distinguish</th><th scope="col">Evidence</th><th scope="col">Compare</th></tr></thead><tbody></tbody></table>',
  );
  const search = root.querySelector('input'),
    order = root.querySelector('select'),
    body = root.querySelector('.vp-register tbody');
  const buttons = root.querySelectorAll('.vp-filter button');
  let filter = 'All';
  const clean = (s) => s.toLowerCase().replace(/[-−]/g, '').replaceAll('colour', 'color').trim();
  const render = () => {
    const q = clean(search.value);
    const items = entries.filter(
      ({ g, p }) =>
        (filter === 'All' || filter === g.family) &&
        q
          .split(/\s+/)
          .every((term) => clean([p.name, p.symbol, p.id, g.name, g.reading, g.gap].join(' ')).includes(term)),
    );
    if (order.value === 'score') items.sort((a, b) => scoreFor(b.g.id).score - scoreFor(a.g.id).score);
    if (order.value === 'name') items.sort((a, b) => a.p.name.localeCompare(b.p.name, 'en'));
    root.querySelector('.vp-count').textContent = items.length
      ? items.length + ' of ' + entries.length + ' entries · Names in one group share the evidence.'
      : 'No matches. Try another name or clear the filter.';
    body.parentNode.hidden = !items.length;
    body.innerHTML = items
      .map(
        ({ g, p }) =>
          '<tr id="v4-' +
          p.id +
          '"><th scope="row"><a href="' +
          guide(g) +
          '"><span class="vp-glyph">' +
          p.symbol +
          '</span><span>' +
          p.name +
          '<small>' +
          g.family +
          (p.generation ? ' · Gen ' + p.generation : '') +
          '</small></span></a></th><td>' +
          g.reading +
          ' ' +
          g.gap +
          '</td><td>' +
          meter(g) +
          '</td><td>' +
          link(family ? '#v4-' + g.experiment : guide(g), family ? 'Test ↓' : 'Guide →') +
          '</td></tr>',
      )
      .join('');
  };
  for (const b of buttons)
    b.addEventListener('click', () => {
      filter = b.textContent;
      for (const k of buttons) k.setAttribute('aria-pressed', String(b === k));
      render();
    });
  search.addEventListener('input', render);
  order.addEventListener('change', render);
  render();
}

function chapters(root) {
  root.insertAdjacentHTML(
    'beforeend',
    '<div class="vp-chapters"><nav aria-label="Particle groups">' +
      groups.map((g) => link('#' + g.id, g.name)).join('') +
      '</nav><article></article></div>',
  );
  const article = root.querySelector('article');
  function show() {
    const hash = location.hash.slice(1);
    const g = groups.find((g) => g.id === hash || g.particles.some((p) => p.id === hash)) || groups[0];
    for (const a of root.querySelectorAll('.vp-chapters nav a')) {
      if (a.hash === '#' + g.id) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    article.innerHTML =
      label(g.family + ' · ' + scoreFor(g.id).score + '/5 evidence questions') +
      '<h2>' +
      g.name +
      '</h2><div class="vp-roster">' +
      g.particles.map((p) => '<span><b>' + p.symbol + '</b> ' + p.name + '</span>').join('') +
      '</div>' +
      '<h3>' +
      g.question +
      '</h3>' +
      note(g.reading + ' ' + g.gap) +
      '<h3>What would separate the explanations?</h3>' +
      note(g.alternative) +
      '<ul class="vp-checks">' +
      tests
        .map(
          (t) =>
            '<li>' + t + ' <span>' + (scoreFor(g.id).passed.includes(t) ? 'Supported' : 'Open') + '</span></li>',
        )
        .join('') +
      '</ul>' +
      band([link(familyURL(g), 'Compare the measurements →'), link(url('standard-model.html'), 'All candidates')]);
    document.title = g.name + ' · Particle guide · Reciprocal Seam v4';
  }
  window.addEventListener('hashchange', show);
  show();
}

function example(data, ex) {
  const [a, h, b] = ex.owners;
  const [pa, pb] = ex.booked;
  const panel = data.panels[ex.panels[0]];
  const probe = data.probe.cases.find((c) => c.owners[0] === a).auxiliary;
  const readings = panel.stops[data.stops.indexOf(4)];
  const rows = [
    ['Free comparison', readings[3]],
    ['Copy positions', readings[6]],
  ];
  const slot = (edge, j) => 'slot ' + edge[j + 1] + ' · port ' + edge[j + 2];
  const endpoint = (role, i, desc) =>
    '<div>' +
    label(role) +
    '<strong>' +
    ex.owners[i] +
    '</strong><span>' +
    desc +
    '</span><small>Home load ' +
    ex.arrival[i][2] +
    ' · received at ' +
    link(archive + '&amp;tick=' + ex.arrival[i][0] + '#notebook', fmt(ex.arrival[i][0])) +
    '</small></div>';
  return (
    '<div class="vp-example">' +
    label('Archived comparisons · native offsets') +
    '<div class="vp-route">' +
    endpoint('H · partner', 1, pa ? 'Neutral' : 'Negative') +
    endpoint('A · source', 0, pa ? 'Negative' : 'Neutral') +
    endpoint('B · receiver', 2, 'Vacant before booking') +
    '</div>' +
    note(
      'A and H recorded a strict repair. On a separate booked exchange between A and B, they read ' +
        number(pa) +
        ' and ' +
        number(pb) +
        ' in thirds of e. The return restored the starting link. ' +
        (pa ? 'B received one negative unit.' : 'Zero flux change at B also fits no delivery.'),
    ) +
    '<small>A–H · ' +
    slot(ex.birth, 0) +
    ' ↔ ' +
    slot(ex.birth, 3) +
    '<br>A–B · ' +
    slot(ex.gate, 0) +
    ' ↔ ' +
    slot(ex.gate, 3) +
    '</small>' +
    note(
      'The linked counts date the initial home reports on observer 0’s own clock. The charge reports stayed local.',
    ) +
    (ex.reference
      ? note(
          'The earlier bookmark came from radius 7,904. The download gives both sets of row numbers and hashes for these same three offsets.',
        )
      : '') +
    label('Separate occupancy probe after booking') +
    (probe
      ? note(
          'On a fresh copy B tests a double supplied at ' +
            probe.offsets[1] +
            '. B reports a strict repair only when the booking is withheld, replaced by quiet repair or reversed. ' +
            pairLink(probe, 'Inspect the spare gateway'),
        )
      : note('No eligible spare gateway at B. No occupancy result for this booking.')) +
    label('Calculated v4 release · occupancy at B') +
    '<div class="vp-bars">' +
    rows
      .map(
        ([name, value]) =>
          '<div><span>' +
          name +
          '</span><span><i style="width:' +
          100 * value +
          '%"></i></span><b>' +
          (100 * value).toFixed(2) +
          '%</b></div>',
      )
      .join('') +
    '</div>' +
    note(
      'At four continuing counts from release, B checks whether it is occupied. Fresh matched copies start with the measured signs, zero field before repair and the exterior held fixed. The control records each position between visits. Neither trial uses the booking above.',
    ) +
    band([
      explore(a, 'Inspect this source', ex.birth[1]),
      replay(a),
      link(archive + '&amp;home=' + a + '&amp;field=0#exchange', 'Compare settings ↗'),
    ]) +
    '</div>'
  );
}

function experiments(root, family, data) {
  const home = Number(new URLSearchParams(location.search).get('home'));
  const selected = data.examples.find((e) => e.owners[0] === home);
  const pick = (isCharged, fallback) =>
    selected && Boolean(selected.booked[0]) === isCharged
      ? selected
      : data.examples.find((e) => e.owners[0] === fallback);
  const charged = pick(true, 1442341204),
    neutral = pick(false, 1358976341);
  const n = data.examples.filter((e) => e.booked[0] === 3).length;
  const [low, high] = data.markers.windows;
  const sample = low.bookings.first['1'];
  const field = low.field.first.signal;
  const remote = field.faces[0][0];
  const sourceEdge = field.faces.flat().find((x) => x.decision === 1);
  const totals = (key) => fmt(low.bookings.by_charge[key] + high.bookings.by_charge[key]);
  const recordLinks = (section, name = 'markers') =>
    band([
      link(raw(name), 'Readings and controls (JSON)'),
      link(methods + '#' + section, 'Method and independent check ↗'),
    ]);
  const studyLinks = (section, name = 'encounter') =>
    band([
      link(raw(name), 'Readings and controls (JSON)'),
      link(methods.replace('MARKERS.md', 'DISCRIMINATION.md') + '#' + section, 'Method and independent check ↗'),
    ]);
  const fractional = data.encounter.cases.find((row) => row[0] === 1 && row[8]);
  const delayed = data.delayed.windows[0].first;
  const notes = {
    Leptons: [
      detail(
        'equal-charge',
        'Can a second input change the negative or neutral reply?',
        'A charged encounter distinguishes two exchange predictions. For neutral inputs the detector stays blind to that distinction.',
        note(
          'On fresh copies hold H fixed. Release a single at A toward vacant B and supply another at X with the same charge. At B compare vacancy frequencies after three matched counts. One charged case lacks a spare gateway. The other 19 charged and 19 neutral cases admit this test.',
        ) +
          note(
            'Set both links toward B to −18 thirds, with an uncertainty of one third each. With two identical negative inputs B is vacant 71.61–73.37% of the time. A distinguishable tag predicts 48.86–54.32%. Reversing the field reverses the ordering. Marking every position gives another result. The tag is a rival model. These predictions leave electron, muon and tau tied.',
          ) +
          note(
            'At zero charge, a symmetry forces both predictions to agree for every sequence of these two contacts. The neutral test needs a different observable. Neither comparison measures rest mass or physical spin.',
          ) +
          band([
            link('#v4-probe', 'How B detects a vacancy'),
            link('particles-quarks.html#v4-reference-bank', 'Compare equal-charge controls'),
          ]) +
          studyLinks('two-inputs-one-vacancy'),
      ),

      detail(
        'probe',
        'Did the silent booking leave B occupied?',
        'An added detector distinguishes delivery from a report sent to an empty receiver.',
        note(
          'All 19 silent bookings and 19 of the 20 charged controls have a spare quiet gateway. On separate copies B meets a double after each intervention. A vacancy triggers a strict repair with certainty. A single never does. The full exchange gives no strict repair. Withholding, ordinary repair and a round trip each restore the vacancy response.',
        ) +
          note(
            'B at 1360016499 has no qualifying spare gateway. The probe cannot tell an arriving single from an identical replacement. The archive records the original link readings. The added detector earns one controlled response point per group, with no new receiver point.',
          ) +
          band([
            pairLink(
              data.probe.cases.find((t) => t.branch === 'neutral' && t.auxiliary).auxiliary,
              'Silent case · inspect the original B–X link',
            ),
            pairLink(
              data.probe.cases.find((t) => t.branch === 'negative' && t.auxiliary).auxiliary,
              'Charged control · inspect B–X',
            ),
          ]) +
          recordLinks('a-probe-for-the-silent-booking', 'probe'),
      ),
      detail(
        'silent-partner',
        'Can charge alone reveal a neutral neighbour?',
        'At one supplied field setting, a delayed charge reading separates the paired launch from a vacancy control.',
        note(
          'On fresh copies of each of the 39 recorded triples, keep the negative partner and replace the neutral one with a vacancy. B measures negative charge after eight matched counts from release. At field −1 the probability changes by at least 2.45 percentage points across the six preparations. At field zero two preparations show no difference through count eight.',
        ) +
          note(
            'The setting and stop were selected after comparing the results. Copying every position erases the contrast. Swapping the neutral partner and the vacancy leaves the charge test unchanged. The reading cannot locate the neutral partner, prove a booked arrival, or identify a neutrino.',
          ) +
          band([link(url('./', '', 1442341204) + '&amp;field=-1&amp;step=8', 'Replay the paired launch')]) +
          recordLinks('a-silent-partner', 'contrast'),
      ),
      detail(
        'comparison-gap',
        'Does a stationary frequency identify the electron?',
        'The first triple resolves a gap, with no absolute electron mass.',
        note(
          'At home 1442341207 compare vacancy with neutral occupancy. The line at 0.86217157 radians per sweep on the zero-field launch occurs in two disjoint time windows of the same calculation. A common price per upper cancels. The response is shared across possible species.',
        ) +
          band([source('openwave/rest_reference/README.md', 'Relative line and controls ↗'), replay(1442341204)]),
      ),
      detail(
        'charged',
        'Where did the negative charge go?',
        'A vacant receiver gains a unit on the booked exchange.',
        note(
          'Among the 39 selected triples, ' +
            n +
            ' give this signed reading. A positive outward change at A accompanies the loss of negative charge. Counting that sign again as a positive lepton would count one transfer twice.',
        ) +
          example(data, charged) +
          band([
            link('#v4-probe', 'Check the occupancy control'),
            source('openwave/slice202/follow.md', 'Sharp readings and controls ↗'),
            source('openwave/slice202/long_13952.md', 'Extended cut ↗'),
          ]),
      ),
      detail(
        'neutral',
        'Can the receiver see a neutral arrival?',
        'Occupancy can distinguish what charge alone misses.',
        note(
          'The other ' +
            (39 - n) +
            ' bookings give zero electric change. A and H identify a neutral single by settled load and charge. B has no archived occupancy report after the booking. The separate probe tests this on a fresh copy. A spinless neutral signal could also pass this check.',
        ) +
          example(data, neutral) +
          note(
            'The predicted occupancy contrast exceeds 24.2 percentage points at both tested field settings. Errors below 12 points per probability would preserve the sign. This distinguishes copying the route from leaving it unresolved on these preparations.',
          ) +
          band([
            link('#v4-probe', 'Check the occupancy control'),
            source('openwave/slice202/follow_test.py', 'Independent calculation ↗'),
            source('openwave/slice202/long_13952.md', 'All 39 trials ↗'),
          ]),
      ),
      detail(
        'sign',
        'Does an interference sign identify the family?',
        'Changing the preparation can reverse the sign.',
        note(
          'On fresh coherent copies, B compares the negative charge probability with and without a mark of which partner formed where. In the ten examples where A began with a double, inserting a whole A–B exchange before release reverses this contrast at count three. A sign cannot identify a species independently of that operation.',
        ) + band([source('openwave/slice202/intrinsic.md', 'Sources and controls ↗')]),
      ),
    ],
    Quarks: [
      detail(
        'fractional-probe',
        'Does the positive third leave B occupied?',
        'After the booking a separate probe distinguishes occupancy from a vacancy on matched copies.',
        note(
          'Of 1,239 positive-third bookings, 1,182 have a second quiet contact inside the tested window. The other 57 remain untested. Give X a double at the stop. B and X record a strict repair with probability zero after the exchange and one after withholding, ordinary repair or the round trip. All three compatible inputs agree.',
        ) +
          note(
            'This is the same occupancy control as for the leptons. It contributes one controlled response point. An identical replacement at B would also pass.',
          ) +
          band([
            pairLink({ offsets: [fractional[1]], slots: [fractional[2]] }, 'Read the booked pair'),
            pairLink({ offsets: [fractional[3]], slots: [fractional[5]] }, 'Inspect the spare contact'),
          ]) +
          studyLinks('an-occupancy-check-for-a-positive-third'),
      ),
      detail(
        'reference-bank',
        'Can a charge-blind detector distinguish equal positive thirds?',
        'The predicted vacancy rate depends on how many distinct equal-charge inputs the apparatus can supply.',
        note(
          'On separate copies use a second +e/3 input at X. At count three B reports only vacancy. With both fields toward B set to −18 ± 1 thirds, one internal alternative predicts 1.87–1.94% vacancy. An equal mixture of three orthogonal references gives 13.65–14.73%.',
        ) +
          note(
            'At one percentage point of absolute error the three-reference result separates from one or two alternatives. Four still overlap. The apparatus supplies the reference choices. An external tag can mimic a distinction. No colour representation, spin or flavour point follows.',
          ) +
          studyLinks('equal-positive-thirds'),
      ),

      detail(
        'single-transfer',
        'Can a vacant neighbour receive +e/3?',
        'Both ends confirm a fractional transfer and its return.',
        note(
          'On the first and last 65,536 rows of this cut, 2,048 bookings link a settled single to a vacant receiver. B gained +e/3 in ' +
            totals('1') +
            ' cases and −e in ' +
            totals('-3') +
            '. The remaining ' +
            totals('0') +
            ' were electrically silent. Every inverse restored the primary link.',
        ) +
          note(
            'At ' +
              sample.offsets.join(' and ') +
              ' the quiet pair read zero. On the booked copy A read −1 and B read +1 in thirds of e. A single charge can give this signal without any antiquark identity. No colour rotation, confinement or flavour has been measured here.',
          ) +
          band([
            pairLink(sample, 'Read the first pair'),
            pairLink(high.bookings.first['1'], 'Repeat on the other window'),
            pairLink(low.bookings.first['0'], 'Zero control'),
          ]) +
          band([
            link('#v4-fractional-probe', 'Test occupancy'),
            link('#v4-reference-bank', 'Compare equal charges'),
          ]) +
          recordLinks('a-third-at-the-receiver'),
      ),
      detail(
        'field-reversal',
        'Can the same gate distinguish three charges?',
        'Reversing a supplied electric field changes the two charged responses in opposite directions.',
        note(
          'On isolated copies of the bookmarked pairs, B checks occupancy after two continuing counts. For starting fields +18 and −18 in thirds of e, the +e/3 branch gives 95.81% and 95.33%. The negative unit gives 60.34% and 70.10%. A neutral single arrives with certainty in both calculations. Parking the exchange leaves B empty.',
        ) +
          note(
            'A common rest price leaves these probabilities unchanged. The field settings and isolation are supplied. These predicted responses add no archive points.',
          ) +
          recordLinks('reversing-the-field', 'contrast'),
      ),
      detail(
        'charge-cut',
        'Did a positive group stay together?',
        'Requiring net charge removes the gain in retention.',
        note(
          'At count 84 on a prepared guide, three positive reports fit inside seven sites with probability 0.773564. A net +1 reading occurs with probability 0.161244. Moving the negative return far away gives 0.161334 on the same charge test.',
        ) + band([source('openwave/charged_bound/README.md', 'Charged guide and controls ↗')]),
      ),
      detail(
        'fraction',
        'Can one meter distinguish the fractions?',
        'A transfer through a vacancy gives two different signed answers.',
        note(
          'Prepare two colour readings with one weak partner. Move all three through a vacancy. Subtract the initial link reading and compare the change with delivery of one negative unit on the same meter. The neutral partner gives +2/3 and the negative partner gives −1/3. A single colour gives +1/3. The neutral four-member control gives zero.',
        ) +
          note(
            'The comparison works with two starting link readings. An error below one sixth of a unit resolves adjacent answers. The charge assignments and whole exchanges are supplied. This experiment leaves the identity of a freely moving group open.',
          ) +
          band([
            source('openwave/row_12/README.md', 'Charge test and controls ↗'),
            source('research/group_records/adjacent.json', 'Prepared transfers ↗'),
          ]),
      ),

      detail(
        'constituents',
        'Do three prepared groups keep their partners?',
        'Most launches fail the combined test after two counts.',
        note(
          'In a separate v4 trial on the earlier radius 7,904 path, two colour contributions of +e/3 and a neutral or negative partner give +2e/3 or −e/3. Prepare three such groups and a balancing tenth member. A vacancy beside them lets them spread.',
        ) +
          note(
            'After two counts, 13.90% of the neutral launches and 13.82% of the positive launches still pass the original tests of partner placement, colour correlations and no gaps together. Other assignments may survive a rearrangement. This is a calculated release of a supplied preparation.',
          ) +
          band([
            source('openwave/row_13/README.md', 'Preparation and controls ↗'),
            source('openwave/row_14/README.md', 'Charge profiles ↗'),
          ]),
      ),
      detail(
        'triple',
        'Does moving together identify three quarks?',
        'Even three identical neutral signals can stay close.',
        note(
          'On the radius 13,952 route, 2,049 neighbours provide the comparison order. The release uses a prepared packet of three identical neutral signals. At any of 319 complete stops, the probability of fewer than 200 vacancies in each of the two gaps exceeds 63.72% with exact calibration. A second packet fails the same separation test.',
        ) +
          note(
            'On a separate 24-holder preparation the neighbouring observers 1375516542 and 1375516543 both report occupancy in 1.225% of trials. Placing one signal in each of three fixed blocks forbids this joint answer. These are occupancy and separation tests. They supply neither distinct colour tags nor a proton or neutron identity.',
          ) +
          band([
            source('openwave/slice202/threshold.md', 'Bound and control ↗'),
            source('openwave/slice202/occupancy.md', 'Two local readings ↗'),
          ]),
      ),
    ],
    Bosons: [
      detail(
        'delayed-field',
        'Can a distant source be silent at the first comparison?',
        'The second field comparison predicts a delayed signal in 77 cases and cancellation in 24 more.',
        note(
          'The receiver and every edge on both adjoining faces start quiet. Ten complete enrolled faces fix the second comparison. On matched copies the first response is zero. At the second comparison, 77 pairs read opposite changes of magnitude e/81. Another 24 show cancellation despite a nonzero source. All 90 strict zero controls remain silent.',
        ) +
          note(
            'Reversing the input reverses the signal. A gradient or parked field gives zero. A single signed circulation per face reproduces every result. This longer run establishes neither two polarizations nor quantization and earns no extra point.',
          ) +
          band([
            pairLink(delayed.signal.source, 'Read the source'),
            pairLink(delayed.signal.receiver, 'Delayed receiver'),
            pairLink(delayed.cancel.source, 'Source with cancellation'),
            pairLink(delayed.cancel.receiver, 'Silent receiver'),
          ]) +
          studyLinks('a-delayed-field-reading', 'delayed'),
      ),

      detail(
        'remote-field',
        'Can another pair detect the measured circulation?',
        'One field step predicts opposite electric readings at two separate receivers.',
        note(
          'The first source pair, ' +
            sourceEdge.offsets.join(' and ') +
            ', recorded a strict transfer. The two complete contours at the quiet receiver pair ' +
            remote.offsets.join(' and ') +
            ' have signed sums 0 and +e. Those changes are archived. The next reading is a calculation on a matched copy.',
        ) +
          note(
            'Keep the matter fixed and match the initial magnetic readings. After one inherited field step, the receivers read differences of +e/9 and −e/9. Reversing the input reverses the signs. Holding the field still or withholding the input gives zero.',
          ) +
          note(
            'Both calculations agree on 818 signal comparisons and 844 strict zero controls across two windows. One point comes from the measured source, one from the controlled field response. A classical field passes too. Polarization and quantized delivery remain open.',
          ) +
          band([
            pairLink(sourceEdge, 'Read the source'),
            pairLink(remote, 'Read the quiet receiver'),
            pairLink(high.field.first.signal.faces[0][0], 'Opposite sign'),
            pairLink(low.field.first.strict_zero.faces[0][0], 'Zero control'),
          ]) +
          band([link('#v4-delayed-field', 'Check the second comparison')]) +
          recordLinks('a-remote-electric-reading'),
      ),
      detail(
        'price-test',
        'Does the interaction strength vary with frequency?',
        'The motion varies at a fixed electric coefficient.',
        note(
          'On four prepared holders the direct signal varies nearly 39-fold. The simultaneous exchange-sign comparison returns 1/108 across nine tests. This calibration identifies no mediator.',
        ) + band([source('openwave/threshold_readout/inverse.md', 'Price and transfer controls ↗')]),
      ),
      detail(
        'field',
        'Can a distant receiver sense charge motion?',
        'A stopped release can feed a second field measurement.',
        note(
          'On a separate Level 1 experiment, stop the v4 release on 11–10–13 and use its electric report as input to one field step. On the link from 0 to 3 the three changes are −2/29, 0 and +2/29, depending on the final location of the charge. Neighbour 3 reads the opposite sign. Holding the field fixed makes all three zero.',
        ) +
          note(
            'An error below 1/29 in the difference resolves the three readings. The handoff and clock alignment are supplied. A classical field also passes this detector.',
          ) +
          band([source('research/observer_clock/RECEIVER.md', 'Independent receiver and controls ↗')]),
      ),
      detail(
        'current',
        'Do opposite signs mean two charged particles?',
        'Both receipts can describe the same transfer.',
        note(
          'In the radius 13,952 archive A records +3 thirds and B records −3 thirds on one booked comparison. A negative unit moves to B. No independent resonance or weak reaction has been identified.',
        ) +
          example(data, charged) +
          band([source('openwave/slice202/census.md', 'Source and booking checks ↗')]),
      ),
      detail(
        'ports',
        'What do the twelve port readings establish?',
        'They separate local responses on a prepared signal.',
        note(
          'A prepared five-level signal undergoes two free comparisons and a booked detector test. Raw and corrected probe settings jointly distinguish twelve independent directions. Leaving an extra copy of the input label reduces this to six with the same filter.',
        ) +
          note(
            'The result tests access to colour and weak responses. Identifying a travelling gluon, a neutral massive mediator or a scalar resonance would require separate measurements.',
          ) +
          band([source('GAUGE.md', 'Port measurements and calibration ↗')]),
      ),
    ],
  };
  root.insertAdjacentHTML(
    'beforeend',
    '<section class="vp-experiments"><h2>What the receivers tested</h2>' + notes[family].join('') + '</section>',
  );
}

function catalogue(root, data) {
  root.insertAdjacentHTML(
    'beforeend',
    note(
      'The reporting core contains ' +
        fmt(census.strict_pairs) +
        ' strict pairs with both ends inside. The separate booked instrument recorded ' +
        fmt(census.third_copies) +
        ' copies with all three homes inside. Of these, 164,592 admit a prepared release to a vacant B. ' +
        link(url('catalogue.html', 'v4-releases'), 'Explore every eligible triple') +
        ' · ' +
        link(census.source, 'Core census ↗'),
    ) +
      note(
        'Here A and H repaired a double beside a vacancy. A also has a quiet contact with B. In the sharp electric trial, B was vacant before the booked exchange. Open an entry to compare those readings with v4 motion on a fresh copy.',
      ) +
      '<div class="vp-controls"><input type="search" aria-label="Find a native offset" placeholder="Native offset" inputmode="numeric">' +
      '<select aria-label="Booked transfer"><option value="all">All booked readings</option><option value="3">B receives −e</option><option value="0">No charge change</option></select></div>' +
      '<p class="vp-count" role="status"></p><div class="vp-experiments"></div>',
  );
  const input = root.querySelector('input'),
    filter = root.querySelector('select');
  const list = root.querySelector('.vp-experiments');
  function render() {
    const items = data.examples.filter(
      (e) =>
        (filter.value === 'all' || Number(filter.value) === e.booked[0]) &&
        e.owners.some((x) => String(x).includes(input.value.trim())),
    );
    root.querySelector('.vp-count').textContent =
      items.length + ' of 39 selected triples · 117 distinct native offsets across the full selection';
    list.innerHTML = items
      .map((ex) =>
        detail(
          'home-' + ex.owners[0],
          'A ' + ex.owners[0],
          'B ' + ex.owners[2] + (ex.booked[0] ? ' · received −e' : ' · zero change'),
          example(data, ex) +
            band([
              link(
                url('particles-leptons.html', 'v4-' + (ex.booked[0] ? 'charged' : 'neutral'), ex.owners[0]),
                'Compare this lepton candidate →',
              ),
            ]),
        ),
      )
      .join('');
  }
  input.oninput = filter.onchange = render;
  render();
  const home = Number(new URLSearchParams(location.search).get('home'));
  const chosen = root.querySelector('#v4-home-' + home);
  if (chosen) {
    chosen.open = true;
    chosen.scrollIntoView();
  }
}

function openSection(root) {
  const id = location.hash.slice(1);
  if (!id) return;
  const target = Array.from(root.querySelectorAll('[id]')).find((el) => el.id === id || el.id === 'v4-' + id);
  if (!target) return;
  if (target.tagName === 'DETAILS') target.open = true;
  target.scrollIntoView({ block: 'start' });
}

export async function showParticles(root, pageFilename) {
  const [page, title] = pages.find(([p]) => p === pageFilename) || pages[0];
  const family = families.find((f) => title === f);
  const css = document.createElement('link');
  css.href = new URL('./v4-particles.css', import.meta.url);
  css.rel = 'stylesheet';
  document.head.append(css);
  root.className = 'vp';
  const oldReceipt = document.querySelector('.atlas-masthead [data-discovery-receipt]');
  if (oldReceipt) {
    oldReceipt.removeAttribute('data-discovery-receipt');
    oldReceipt.href = archive + '#v4-files';
    oldReceipt.textContent = 'v4 simulation data';
  }
  const data = await loadRecords();
  const intro = {
    'Standard Model candidates':
      'Thirty names share thirteen groups of possible readings. Charge narrows the search. No species has been identified.',
    'Particle guide':
      'Start with an observer’s reading. Choose a group to see what else could explain it and which measurement would tell the difference.',
    Leptons:
      'One repair leaves two occupied homes. One carries negative charge and the other is neutral. A third neighbour can test what gets delivered.',
    Quarks:
      'Observers can add local charge readings. Following the same group when its members move takes another test.',
    Bosons:
      'A field can transmit a change. Identifying the particle that could account for it takes measurements of that same signal.',
    'Source catalogue':
      'Each entry joins three local records to observer 0’s receipt of their home loads. These deliberately selected examples cannot estimate particle abundance.',
  };
  document.title = title + ' · Reciprocal Seam v4 · Large Defect Collider';
  root.innerHTML =
    '<div class="vp-head"><div>' +
    label('Reciprocal Seam v4 · Level 202 · Radius 13,952') +
    '<h1>' +
    title +
    '</h1>' +
    note(intro[title]) +
    '</div><a class="vp-download" download="v4-particles-r13952.json">Download JSON ↓</a></div>' +
    '<nav class="vp-nav" aria-label="Particle views">' +
    pages
      .map(
        ([path, , text]) =>
          '<a href="' + url(path) + '"' + (path === page ? ' aria-current="page"' : '') + '>' + text + '</a>',
      )
      .join('') +
    '</nav>';
  const download = root.querySelector('.vp-download');
  const json = URL.createObjectURL(
    new Blob([JSON.stringify(report(data), null, 2) + '\n'], { type: 'application/json' }),
  );
  download.href = json;
  window.addEventListener(
    'pagehide',
    (e) => {
      if (!e.persisted) URL.revokeObjectURL(json);
    },
    { once: true },
  );
  if (page === 'particle-guide.html') chapters(root);
  else if (page === 'reciprocal-seam-particle-catalogue.html') catalogue(root, data);
  else {
    table(root, family);
    if (family) experiments(root, family, data);
  }
  root.insertAdjacentHTML(
    'beforeend',
    '<footer class="vp-footer">' +
      band([
        explore(''),
        ' <a href="' + recordURL.href + '" download>39 source records ↓</a>',
        link(archive + '#v4-files', 'Run and checksums ↗'),
        source('openwave/slice202/long_13952.md', 'Methods and controls ↗'),
      ]) +
      '<details><summary>Run details</summary>' +
      note(
        'Level 202 · radius 13,952 · release 20261203-electric-seams-v1 · seed 2026120202 · sharp electric shot 0. The primary repair is shared with the reference law. Predictions after release use v4 on separate copies.',
      ) +
      note(
        'The eleven catalogue anchors retain earlier local digests. The larger cut independently checks their local comparisons and home reports.',
      ) +
      note('Manifest SHA-256 <code>' + manifest + '</code>') +
      note('Verified selection SHA-256 <code>' + digest + '</code>') +
      '</details></footer>',
  );
  if (page !== 'particle-guide.html') {
    window.addEventListener('hashchange', () => openSection(root));
    requestAnimationFrame(() => openSection(root));
  }
}
