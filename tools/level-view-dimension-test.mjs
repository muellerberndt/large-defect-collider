// Ten pairs of first payments and the charts that hold them: Node test of the view `dimension`.
//
// Every number the view shows comes from docs/kernel/level-indexed/dimension.js, run in the
// browser on a history the kernel settles from a stored opening. This test runs the same
// functions on the same openings and compares them with records made with the law's own code
// (fixtures/level-indexed/dimension/reference.json, see its README.md) and with the stored
// record of run LIR-01-UNLABELLED-SURVEY (excerpts and digests in
// docs/kernel/level-indexed/dimension-data.json). It checks both accounts: the flat charts
// against every relation of the paid order, the crossing count of the plane, and the routes
// on the two-lane surface.
//
//   node tools/level-view-dimension-test.mjs           all three screens
//   node tools/level-view-dimension-test.mjs --quick   without the region of size 202
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import * as D from '../docs/kernel/level-indexed/dimension.js';
import {decodeInputs} from '../docs/kernel/level-indexed/experiments.js';
import {compute} from '../docs/player/level-view-dimension-worker.js';
import {compare} from '../docs/player/level-view-dimension.js';

const root = new URL('..', import.meta.url);
const read = path => fs.readFileSync(new URL(path, root));
const json = path => JSON.parse(read(path));
const plain = value => JSON.parse(JSON.stringify(value));
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const pick = (o, keys) => Object.fromEntries(keys.map(k => [k, o[k]]));
const quick = process.argv.includes('--quick');

let checks = 0;
const equal = (actual, expected, why) => {
  assert.deepStrictEqual(actual, expected, why);
  checks++;
};
const ok = (condition, why) => {
  assert.ok(condition, why);
  checks++;
};

const reference = json('fixtures/level-indexed/dimension/reference.json');
const data = json('docs/kernel/level-indexed/dimension-data.json');
equal([data.format, data.law, reference.law], [D.FORMAT, D.LAW, D.LAW], 'formats and law');
equal(data.record, reference.record, 'one stored record behind the data and the fixture');

// The relation of two events in the paid order: i in the paid past of j.
const before = (order, i, j) => Math.floor(order.ancestors[j] / 2 ** i) % 2 === 1;

// The order read here against a stored order: same events, same relation.
function sameOrder(mine, stored, why) {
  for (const [i, a] of mine.names.entries()) {
    const si = stored.names.indexOf(a);
    ok(si >= 0, `${why}: event ${a} is in the stored order`);
    if (stored.events) equal(mine.events[i], stored.events[si], `${why}: event ${a}`);
    for (const [j, b] of mine.names.entries()) {
      if (i === j) continue;
      assert.equal(before(mine, i, j), before(stored, si, stored.names.indexOf(b)), `${why}: ${a} before ${b}`);
    }
    checks++;
  }
}

// A chart keeps the order when, for every ordered pair of its events, the second lies in or on
// the future light cone of the first exactly when the first is in the second's paid past. Written
// here once more, apart from checkChart, and counted by kind.
function relations(points, order) {
  const names = Object.keys(points), count = {timelike: 0, spacelike: 0, earlier: 0, wrong: []};
  for (const p of names) {
    for (const q of names) {
      if (p === q) continue;
      const u = points[p], v = points[q], dt = v[0] - u[0];
      const space = u.slice(1).reduce((s, x, k) => s + (v[k + 1] - x) ** 2, 0);
      const inCone = dt > 0 && dt * dt >= space;
      const paid = before(order, order.names.indexOf(p), order.names.indexOf(q));
      if (inCone !== paid) count.wrong.push(p + '<' + q);
      else if (paid) count.timelike++;
      else if (dt * dt < space) count.spacelike++;
      else count.earlier++;
    }
  }
  return count;
}

function permutations(items) {
  if (items.length <= 1) return [items.slice()];
  return items.flatMap((x, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map(p => [x, ...p]));
}
const LABELLINGS = permutations([0, 1, 2, 3, 4]);
// The fewest crossings of a straight drawing of these edges over every labelling of the five places.
function fewestCrossings(edges) {
  let fewest = Infinity;
  for (const perm of LABELLINGS) {
    const places = {};
    perm.forEach((station, place) => { places[station] = D.FLAT_PLACES[place]; });
    fewest = Math.min(fewest, D.crossings(places, edges).length);
  }
  return fewest;
}

// The plane: the ten pairs cross in every labelling of the five places; each set of nine draws
// without a crossing; the shown drawing of the ten pairs has exactly one crossing, 0·1 with 3·4.
equal(fewestCrossings(D.PAIRS), 1, 'ten pairs: one crossing at the fewest');
for (const missing of D.PAIRS) {
  const nine = D.PAIRS.filter(k => k !== missing);
  equal(D.flatDrawing(nine).crossings.length, 0, 'nine pairs without ' + missing + ' draw without crossings');
}
const ten = D.flatDrawing(D.PAIRS);
equal(ten.crossings.map(c => c.pairs), [['01', '34']], 'the shown drawing of ten pairs');
equal(D.INDEPENDENT.length, 15, 'fifteen pairs of pairs with no common station');

const summary = [];
const keys = ['sources', 'selectedPast', 'pairs', 'witnesses'];
for (const [key, label] of [['sphere1', 'sphere 1'], ['sphere2', 'sphere 2'], ['region', 'region']]) {
  if (quick && key === 'region') continue;
  const ref = reference.domains[key], domain = data.domains[key];
  equal(pick(domain, ['run', 'file', 'archiveSha256', 'history', 'homes', 'paid']),
    pick(ref, ['run', 'file', 'archiveSha256', 'history', 'homes', 'paid']), key + ': data and fixture name one run');
  let opening = domain.opening;
  if (!opening) {
    const bytes = read('docs/kernel/level-indexed/' + domain.inputs.file);
    equal(sha(bytes), domain.inputs.sha256, key + ': stored openings');
    opening = decodeInputs(bytes).openings[domain.inputs.key];
  }

  // The history.
  const x = D.settleOpening(opening);
  equal(D.historyFingerprint(opening, x), ref.history, key + ': history fingerprint');
  equal(x.payments, ref.paid, key + ': payments');

  // The reading.
  const r = D.readDomain(opening, x, {selections: ['spread', 'installed', 'oneBook'], orders: ['spread', 'installed'], routes: key === 'sphere1'});
  equal(pick(r, ['homes', 'registers', 'working', 'entries']), pick(ref, ['homes', 'registers', 'working', 'entries']), key + ': counts');
  equal(r.stations, ref.stations, key + ': stations and their contact spacing');
  equal(r.common, ref.common, key + ': the common paid past of Ada and Bea');
  for (const sel of ['spread', 'installed', 'oneBook']) {
    equal(plain(pick(r.tests[sel], keys)), pick(ref.tests[sel], keys), `${key}: survey with selection ${sel}`);
  }
  for (const sel of ['spread', 'installed']) sameOrder(r.order[sel], ref.tests[sel].order, `${key}: order ${sel}`);
  equal(plain(pick(r.tests.spread, keys)), pick(domain.stored.spread, keys), key + ': stored survey');
  sameOrder(r.order.spread, domain.stored.order, key + ': stored order');
  const found = D.foundPairs(r.tests.spread);
  equal(Object.keys(r.pasts).sort(), found.slice().sort(), key + ': one paid past per pair found');
  for (const k of found) {
    const {lanes, ...past} = r.pasts[k];
    equal(past, ref.pasts[k], `${key}: paid past of the receipt of ${k}`);
    equal(lanes.reduce((n, f) => n + (f ? 1 : 0), 0), past.homes, `${key}: homes drawn for ${k}`);
  }

  // Flat chart with two directions: the stored smallest chart, its check, and the drawing.
  const {check, ...panel} = r.panel;
  equal(plain(panel), ref.panel, key + ': smallest flat chart');
  equal(plain(panel), domain.stored.panel, key + ': stored smallest flat chart');
  equal(check.agree, check.comparisons, key + ': the smallest flat chart keeps every comparison');
  const drawing = D.flatDrawing(found);
  if (found.length === 10) {
    equal(panel.minimumSpatialDimension, 3, key + ': ten pairs need three directions on a flat chart');
    equal(fewestCrossings(found), 1, key + ': every drawing of the ten pairs in the plane crosses');
    equal(drawing.crossings.map(c => c.pairs), [['01', '34']], key + ': the shown crossing');
  } else {
    equal(panel.minimumSpatialDimension, 2, key + ': these pairs fit a plane');
    equal(drawing.crossings.length, 0, key + ': the shown drawing has no crossing');
    const plane = relations(panel.coordinates, r.order.spread);
    equal(plane.wrong, [], key + ': the plane keeps every relation');
  }

  // Flat chart with three directions, the one the view turns: every timelike and spacelike relation.
  equal(plain(r.solid.coordinates), ref.solid.coordinates, key + ': chart with three directions');
  equal(pick(r.solid.check, ['events', 'comparisons', 'agree']), pick(ref.solid, ['events', 'comparisons', 'agree']), key + ': its check');
  const solid = relations(r.solid.coordinates, r.order.spread);
  equal(solid.wrong, [], key + ': the chart with three directions keeps every relation');
  equal(solid.timelike + solid.spacelike + solid.earlier, r.solid.check.comparisons, key + ': every comparison counted');
  if (found.length === 10) equal(plain(r.solid.coordinates), plain(panel.coordinates), key + ': the turned chart is the stored chart');

  // The two-lane surface and the twenty routes.
  let surfaceNote = '';
  if (r.routes) {
    equal(plain(r.routes.paths), ref.routes.paths, key + ': routes');
    equal(plain(r.routes.paths), domain.stored.routes.paths, key + ': stored routes');
    equal(r.routes.paidLinkLengths, ref.routes.paidLinkLengths, key + ': paid hops');
    equal(r.routes.paidLinkLengths, domain.stored.routes.paidLinkLengths, key + ': stored paid hops');
    equal(r.routes.independent, ref.routes.independent, key + ': routes of pairs with no common station');
    equal(r.routes.independent.map(x => x.pairs), domain.stored.routes.independentPairs, key + ': stored pairs of pairs');
    const surface = pick(r.surface, Object.keys(ref.surface));
    equal(plain(surface), ref.surface, key + ': two-lane surface');
    equal(plain(pick(r.surface, Object.keys(domain.stored.surface))), domain.stored.surface, key + ': stored two-lane surface');
    equal(r.surface.contacts, ref.contacts, key + ': payments along the surface');
    equal(r.surface.contacts, domain.stored.contacts, key + ': stored payments along the surface');
    const lengths = Object.values(r.routes.paidLinkLengths).flat();
    equal([lengths.length, Math.min(...lengths), Math.max(...lengths)], [20, 3, 6], key + ': twenty routes of three to six paid hops');
    equal(r.routes.independent.filter(x => x.sharedStations.length).length, 0, key + ': no station shared by independent pairs');
    equal([r.surface.vertices, r.surface.edges, r.surface.faces, r.surface.euler, r.surface.orientableGenus], [160, 240, 72, -8, 5],
      key + ': stations, contacts, faces, Euler characteristic and handles');
    equal(r.surface.vertices - r.surface.edges + r.surface.faces, r.surface.euler, key + ': Euler characteristic');
    const meet = r.routes.independent.filter(x => x.sharedHomes.length);
    surfaceNote = `, surface ${r.surface.vertices}/${r.surface.edges}/${r.surface.faces}, ` +
      `${r.routes.independent.length - r.routes.independent.filter(x => x.sharedStations.length).length} of 15 route pairs apart` +
      (meet.length ? ` (${meet.map(x => x.pairs.join('x') + ' meet at homes ' + x.sharedHomes.join(', ')).join('; ')})` : '');
  }

  // The worker of the view computes the same reading from the opening (in the browser it
  // fetches the region's opening first), and the view finds it equal to the stored record.
  const shown = await compute({opening}, {routes: key === 'sphere1'});
  equal(plain(pick(shown.tests.spread, keys)), plain(pick(r.tests.spread, keys)), key + ': the worker reads the same survey');
  equal(compare(shown, domain), [], key + ': the view finds its reading equal to the stored record');

  summary.push(`${label}: ${found.length} pairs, ${found.length === 10 ? 'no plane (1 crossing at the fewest)' : 'a plane holds them ' +
    `(${check.agree}/${check.comparisons})`}, three directions keep ${r.solid.check.agree}/${r.solid.check.comparisons} ` +
    `(${solid.timelike} timelike, ${solid.spacelike} spacelike)${surfaceNote}`);
}

console.log(`level-view-dimension: ${checks} checks passed; ${summary.join('; ')}${quick ? '; region skipped' : ''}`);
