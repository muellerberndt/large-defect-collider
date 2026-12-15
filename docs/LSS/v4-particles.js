// The v4 particle pages. Their markup is the static frame of v4-particle-layout.js, in
// the layout of the v3 pages. This view runs the table, search and guide behaviour that
// v3 uses (particle-map.js), verifies the 39 source records, fills the archived examples
// and offers the candidate register for download.
import {archive, loadRecords, report} from './v4-particles-data.js';
import {enhanceFamily, enhanceGuide, enhanceMap} from './particle-map.js';

const fmt = (n) => n.toLocaleString('en-US');
const link = (href, text) => '<a href="' + href + '">' + text + '</a>';
const number = (x) => (x > 0 ? '+' : '') + String(x).replace('-', '−');
const label = (txt) => '<p class="technical">' + txt + '</p>';

// Three archived homes of one source and the calculated occupancy at B after release.
function example(data, ex) {
  const [a] = ex.owners;
  const [pa, pb] = ex.booked;
  const probe = data.probe.cases.find((c) => c.owners[0] === a)?.auxiliary;
  const pairLink = (edge, text) => link('catalogue.html?offset=' + edge.offsets[0] + '&amp;slot=' + edge.slots[0] + '#lookup', text);
  const panel = data.panels[ex.panels[0]];
  const readings = panel.stops[data.stops.indexOf(4)];
  const bars = [
    ['Occupied, free release', readings[3]],
    ['Occupied, every position copied between visits', readings[6]],
  ];
  const slot = (edge, j) => 'slot ' + edge[j + 1] + ' · port ' + edge[j + 2];
  const endpoint = (role, i, desc) =>
    '<div><span>' + role + '</span><strong>' + ex.owners[i] + '</strong><span>' + desc + '</span><small>Prepared load ' + ex.arrival[i][2] + (ex.arrival[i][2] === 2 ? ' (a double)' : ex.arrival[i][2] ? ' (a single)' : ' (a vacancy)') +
    ' · reached observer 0 at ' + link(archive + '&amp;tick=' + ex.arrival[i][0] + '#notebook', 'entry ' + fmt(ex.arrival[i][0])) + '</small></div>';
  return (
    label('Archived comparisons · native offsets') +
    '<div class="v4-route">' +
    endpoint('H · partner', 1, pa ? 'Neutral' : 'Negative') +
    endpoint('A · source', 0, pa ? 'Negative' : 'Neutral') +
    endpoint('B · receiver', 2, 'Vacant before booking') +
    '</div>' +
    '<p>A and H recorded a strict repair. On a separate booked exchange between A and B, they read ' + number(pa) + ' and ' + number(pb) +
    ' in thirds of e. The booked rule writes the return equal to the starting link. ' + (pa ? 'B received one negative unit.' : 'Zero change at B also fits no delivery.') + '</p>' +
    '<p class="v4-slots">A–H · ' + slot(ex.birth, 0) + ' ↔ ' + slot(ex.birth, 3) + '<br>A–B · ' + slot(ex.gate, 0) + ' ↔ ' + slot(ex.gate, 3) + '</p>' +
    '<p>The linked entries date the initial home reports on observer 0’s own clock. The charge reports stayed local.</p>' +
    (ex.reference ? '<p>The earlier bookmark came from radius 7,904. The download gives both sets of row numbers and hashes for these same three offsets.</p>' : '') +
    label('Separate occupancy probe after booking') +
    (probe
      ? '<p>On a fresh copy B tests a double supplied at ' + probe.offsets[1] + '. B reports a strict repair only when the booking is withheld, replaced by quiet repair or reversed. ' + pairLink(probe, 'Inspect the spare gateway') + '</p>'
      : '<p>No eligible spare gateway at B. No occupancy result for this booking.</p>') +
    label('Calculated v4 release · occupancy at B') +
    '<div class="v4-bars">' +
    bars.map(([name, value]) => '<div><span>' + name + '</span><span><i style="width:' + 100 * value + '%"></i></span><b>' + (100 * value).toFixed(2) + '%</b></div>').join('') +
    '</div>' +
    '<p>At four continuing counts from release, B checks whether it is occupied. Fresh matched copies start with the archived signs, zero field before repair and the exterior held fixed. We supply the isolation of the three homes and repeat the two contacts in their archived order. The control copies each position between visits. Neither trial uses the booking above. In the six preparations that the 39 entries share, three with a lower and three with an upper at A, the free release leaves B occupied with probability 86.70% to 87.91%, so the bars do not tell which single arrived.</p>' +
    '<p class="experiment-links">' +
    [
      link('catalogue.html?offset=' + a + '&amp;slot=' + ex.birth[1] + '#lookup', 'Inspect this source'),
      link('./?home=' + a + '&amp;detector=occupied&amp;field=0&amp;step=4', 'Open in player'),
      link(archive + '&amp;home=' + a + '&amp;field=0#exchange', 'Compare settings ↗'),
    ].join(' · ') +
    '</p>'
  );
}

// The examples of the family pages: a charged and a neutral source, or the source named
// by ?home= when it has that kind of reading.
function fillExamples(root, data) {
  const home = Number(new URLSearchParams(location.search).get('home'));
  const selected = data.examples.find((e) => e.owners[0] === home);
  const pick = (charged, fallback) =>
    selected && Boolean(selected.booked[0]) === charged ? selected : data.examples.find((e) => e.owners[0] === fallback);
  const chosen = {charged: pick(true, 1442341204), neutral: pick(false, 1358976341)};
  for (const box of root.querySelectorAll('[data-example]')) {
    box.classList.add('v4-example');
    box.innerHTML = example(data, chosen[box.dataset.example]);
  }
}

// The source catalogue: one collapsed entry per selected triple, with a filter.
function sources(root, data) {
  const input = root.querySelector('#source-search'),
    filter = root.querySelector('#source-filter'),
    list = root.querySelector('#source-list');
  const home = Number(new URLSearchParams(location.search).get('home'));
  function render() {
    const items = data.examples.filter(
      (e) => (filter.value === 'all' || Number(filter.value) === e.booked[0]) && e.owners.some((x) => String(x).includes(input.value.trim())),
    );
    root.querySelector('#source-count').textContent =
      items.length + ' of 39 selected triples · 117 distinct native offsets across the full selection';
    list.innerHTML =
      items
        .map(
          (ex) =>
            '<details class="experiment" id="home-' + ex.owners[0] + '"' + (ex.owners[0] === home ? ' open' : '') + '><summary><strong>A ' + ex.owners[0] +
            '</strong> · B ' + ex.owners[2] + (ex.booked[0] ? ' · received −e' : ' · zero change') + '</summary><div class="v4-example">' + example(data, ex) +
            '<p>' + link('particles-leptons.html?home=' + ex.owners[0] + '#v4-' + (ex.booked[0] ? 'charged' : 'neutral'), 'Compare this lepton candidate →') + '</p></div></details>',
        )
        .join('');
  }
  input.oninput = filter.onchange = render;
  render();
  document.getElementById('home-' + home)?.scrollIntoView({block: 'start'});
}

export async function showParticles(root, page) {
  if (page === 'standard-model.html') enhanceMap();
  else if (page === 'particle-guide.html')
    enhanceGuide({title: (h) => h + ' · Particle guide · Reciprocal Seam v4 · Large Defect Collider'});
  else if (page !== 'reciprocal-seam-particle-catalogue.html') enhanceFamily();
  const state = root.querySelector('#source-state');
  let data;
  try {
    data = await loadRecords();
  } catch (e) {
    if (state) state.textContent = 'Could not verify the 39 source records. ' + e.message;
    for (const box of root.querySelectorAll('[data-example]')) box.textContent = 'Source records unavailable.';
    return;
  }
  if (state) state.textContent = 'Radius 13,952 · 39 source records verified';
  const json = URL.createObjectURL(new Blob([JSON.stringify(report(data), null, 2) + '\n'], {type: 'application/json'}));
  for (const a of root.querySelectorAll('[data-v4-register]')) a.href = json;
  addEventListener('pagehide', (e) => { if (!e.persisted) URL.revokeObjectURL(json); }, {once: true});
  fillExamples(root, data);
  if (page === 'reciprocal-seam-particle-catalogue.html') sources(root, data);
}
