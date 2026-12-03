import {hashHex} from './discovery-source.js';
import {pageLink, webPage} from './excitation-catalogue.js';
import {element} from './player-shell.js';

const largest = 'level202-r7904';
const count = new Intl.NumberFormat('en-US');
const asset = name => new URL('data/excitations/' + name, import.meta.url);
const methods = 'https://github.com/muellerberndt/large-defect-collider/blob/69695400454849f5990d9a4f3c644534399b1888/science/electric_catalogue/RANKING.md';

async function checked(url, digest) {
  const response = await fetch(url);
  if (!response.ok) throw Error('Could not load the ranking evidence (HTTP ' + response.status + ').');
  const bytes = await response.arrayBuffer();
  if (await hashHex(bytes) !== digest) throw Error('Ranking evidence differs from the published checksum.');
  return JSON.parse(new TextDecoder().decode(bytes));
}

function annotate(row, ranking, report) {
  row.cells[0].append(element('small', 'Rank ' + ranking.rank + ' · ' + ranking.score + '/5', 'lead-score'));
  const detail = element('details', null, 'candidate-comparison');
  detail.append(element('summary', 'Evidence behind this score'));
  for (const [key, label] of Object.entries(report.questions)) {
    const proof = ranking.credited[key];
    const line = element('p');
    line.append(element('strong', label + '. '));
    if (proof) {
      line.append(proof.reading + ' ', pageLink('Receipt', asset(proof.receipt)));
    } else {
      const shared = ranking.measured[key]?.length;
      line.append(shared ? 'Measured in a design already credited for another question.' : 'Open on this candidate preparation.');
    }
    detail.append(line);
  }
  const range = values => values[0] === values[1] ? String(values[0]) : values.join('–');
  detail.append(element('p', 'When any one design is removed, this lead has ' + range(ranking.score_range) +
    '/5 points and rank ' + range(ranking.rank_range) + '.'));
  if (ranking.bookmarks.length) {
    const specimens = element('p');
    for (const id of ranking.bookmarks) {
      if (specimens.childNodes.length) specimens.append(' · ');
      specimens.append(pageLink('Scored footprint ' + id, webPage('catalogue.html', report.run, {board:'l202', id})));
    }
    detail.append(specimens);
  }
  detail.append(element('p', 'Closest alternative. ' + ranking.alternative));
  row.cells[2].append(detail);
}

export async function showLeadRanking(run, survey, roster, rows) {
  const panel = document.querySelector('#lead-ranking');
  const status = panel.querySelector('[data-ranking-status]');
  if (run !== largest) {
    status.replaceChildren('The second-round experiments used the radius-7,904 preparation. ',
      pageLink('Open that cut’s ranked leads', webPage('standard-model.html', largest) + '#lead-ranking'));
    return;
  }
  const url = asset(largest + '-lead-ranking.json');
  const r = await checked(url, roster.runs[run].lead_ranking_sha256);
  if (r.schema !== 'ldc.particle-lead-ranking.v1' || r.run !== run ||
      r.release !== survey.release || r.native_manifest_sha256 !== survey.native_manifest_sha256 ||
      r.catalogue_sha256 !== survey.catalogue_sha256 || rows.length !== Object.keys(r.leads).length ||
      rows.some(row => !r.leads[row.id])) throw Error('Ranking and selected catalogue disagree.');
  for (const row of rows) annotate(row, r.leads[row.id], r);
  const tbody = rows[0].parentElement;
  rows.slice().sort((a,b) => r.leads[a.id].rank - r.leads[b.id].rank).forEach(row => tbody.append(row));
  status.textContent = 'Each lead can earn one point for a measured source signature, a linked receiver, a controlled response, physical spin or a defining field representation, and a species discriminator. ' +
    'Each design earns at most one point. Tied targets share a rank. A score of zero keeps the assignment open. These points measure evidence coverage.';
  const controls = element('details', null, 'candidate-comparison');
  controls.append(element('summary', 'How the competing explanations scored'));
  for (const experiment of r.panels) {
    const line = element('p');
    line.append(element('strong', experiment.label + '. '), experiment.result + ' ', pageLink('Experiment and controls', asset(experiment.receipt)));
    controls.append(line);
    const list = element('ul');
    for (const score of experiment.scores)
      list.append(element('li', 'Rank ' + score.rank + ' · ' + score.label + ' · ' + score.matched + '/' + score.comparisons + ' matched'));
    controls.append(list);
  }
  panel.append(controls);
  const bookings = element('details', null, 'candidate-comparison');
  bookings.append(element('summary', 'Highest-priority weak receiver bookings'),
    element('p', 'Three selection points mark an idle Z/Z reference, an initially vacant destination in the settled preparation and two fully read incident faces. These points select a repeatable experiment.'));
  for (const [key, b] of Object.entries(r.bookings)) {
    const p = element('p');
    p.append(element('strong', (key === 'lower' ? 'Lower' : 'Upper') + ' weak branch. '),
      count.format(b.first_place_ties) + ' of ' + count.format(b.bookings) + ' bookings share the highest score of ' + b.best_score + '/3. ',
      pageLink('Inspect footprint ' + b.component_id, webPage('catalogue.html', run, {board:'l202', id:b.component_id})));
    if (Number.isInteger(b.separate_sharp_charge_thirds)) {
      const charge = b.separate_sharp_charge_thirds === -3 ? '−e' : b.separate_sharp_charge_thirds + 'e/3';
      p.append(' The separately prepared sharp source at this address reads ' + charge + '.');
    }
    bookings.append(p);
  }
  bookings.append(pageLink('All first-place bookings and score counts', asset(r.specimen_receipt)));
  panel.append(bookings);
  const links = element('p', null, 'candidate-evidence');
  links.append(pageLink('Scoring rules', methods),
    pageLink('Results and reproduction', 'https://github.com/muellerberndt/large-defect-collider/blob/main/science/electric_catalogue/RANKING.md#results'),
    pageLink('Download scores and sensitivity results', url));
  panel.append(links);
}
