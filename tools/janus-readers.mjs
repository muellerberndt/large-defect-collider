#!/usr/bin/env node
// The readers of Janus v1, the repair law, on runs of the Collider's own kernel.
//
//   node tools/janus-readers.mjs causal [--homes 20|80] [--seed S] [--observer H] [--order 0|1|2]
//                                       [--prepare FILE.json] [--export FILE]
//       the causal set one observer reconstructs from its final book, and the order witness
//       (fields/causal.py; prints what `python -m model.candidate_laws.janus.fields.causal` prints)
//   node tools/janus-readers.mjs books     [--write FILE]   the archived books        (fields/collect.py)
//   node tools/janus-readers.mjs readings  [--write FILE]   order, shell field, signs  (fields/readings.py)
//   node tools/janus-readers.mjs geometry  [--write FILE]   all pairs and the limit    (fields/geometry.py)
//   node tools/janus-readers.mjs pair      [--order N] [--write FILE]   two loops, forecast, control (fields/pair.py)
//   node tools/janus-readers.mjs cores                      simple zeros on every triangulation (fields/cores.py)
//   node tools/janus-readers.mjs control   [--write FILE]   a prepared failure of closure (fields/control.py)
//   node tools/janus-readers.mjs stencil   [--write FILE]   the six-direction equation (fields/stencil.py)
//   node tools/janus-readers.mjs words     [--homes 20|80] [--seed S] [--observer H] [--prepare FILE.json]
//       the bit words of the records before one home's last record (hierarchy/causal_reader.py;
//       for the last home and no prepared tape, one row of records/hierarchy/results.json, as JSON)
//   node tools/janus-readers.mjs pasts     [--write FILE]   127 words on two single pasts (hierarchy/pasts.py)
//   node tools/janus-readers.mjs corners   [--homes N] [--seed S] [--corner H1,H2,...] [--prepare FILE.json]
//       how long a corner keeps its turn, on a sphere of 20 to 5,120 homes: the runs of consecutive
//       versions at which the projected detector of the player's field reader turns the same way
//       around one corner, every home read at one version. --corner names a corner by the homes
//       around it and adds its winding at every version. This reader is the player's, not a port.
//   node tools/janus-readers.mjs check [--only PART] [--also FILE.json]
//       runs every reader on fresh runs of the kernel and compares with fixtures/janus/readers/,
//       which tools/janus-reader-fixtures.py wrote from the law's own Python. One line per
//       comparison, then `N of N checks passed`. Exit code 1 if anything differs.
//       --only PART runs one part (law, screen, books, readings, geometry, causal, pair, fields,
//       control, stencil, hand, hierarchy, corners, also). The part corners counts the runs on
//       1,280 homes (fixtures/janus/corner-runs.json) and reads every corner at every version a
//       second time with the pair arithmetic of the law's folder. --also FILE.json adds the
//       comparisons of a file of further expected values:
//       { "cases": [ { "seed", "n": 20|80, "change": [home, slot]|null, "digest",
//         "rings": [[home, ...], ...], "ticks": [ { "v", "since_seal", "xy", "nonzero" } ] } ] }
//       change turns the pole of that home in that slot (counted from 1) to its opposite.
//       xy[home][0 or 1][port] are the sums of the two signs of the pages a home holds at
//       its version v, on their requested ports; nonzero maps the number of a ring to its
//       net index, read from those sums; since_seal is the law's modular parameter of version
//       v less that of the seal, v du - 4 du with du = (pi / 6) / ln 3.
//
// --write FILE writes the text of the law's record file (records/books.json and so on), byte
// for byte as the law's own command writes it. --prepare FILE.json (causal, words) replaces the
// private input of named homes and nothing else:
// { "home": { "opening": p, "requests": [q1, q2, q3], "poles": [u1, u2, u3] } }, null keeps a value.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { law, settle, readings, collect, geometry, causal, pair, cores, control, stencil, hierarchy, dumps, plain, sha256Text, same, ValueError, AssertionError } from '../docs/kernel/janus-readers.js';
import { contactRows, corners as cornersOf, reader, windings, entry, edgeTurn, turnRuns, cornerOf, cornerTurns, TICK } from '../docs/kernel/janus-fields.js';
import { run as kernelRun } from '../docs/kernel/janus.js';
import { sha256Hex } from '../docs/kernel/sha256.js';
import { BASE_ACROSS, BASE_BACK } from '../docs/kernel/janus-tables.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [command, ...rest] = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = rest.indexOf('--' + name);
  return i < 0 ? fallback : rest[i + 1];
};
const say = (line) => console.log(line);
const fixture = (name) => JSON.parse(readFileSync(join(root, 'fixtures/janus/readers', name + '.json'), 'utf8'));
const seedOf = (text) => (Number.isSafeInteger(Number(text)) ? Number(text) : BigInt(text));
function emit(value, style) {
  const text = dumps(value, style) + '\n';
  const file = arg('write');
  if (file) {
    writeFileSync(file, text);
    say(`wrote ${file} (${text.length} bytes, sha256 ${sha256Text(text)})`);
  }
  return text;
}
// A Python dict or list as print() shows it.
const pyRepr = (v) => (v instanceof Map ? `{${[...v].map(([k, x]) => `${k}: ${pyRepr(x)}`).join(', ')}}` : Array.isArray(v) ? `[${v.map(pyRepr).join(', ')}]` : v !== null && typeof v === 'object' ? `{${Object.entries(v).map(([k, x]) => `'${k}': ${pyRepr(x)}`).join(', ')}}` : typeof v === 'string' ? `'${v}'` : String(v?.value ?? v));

// The archived books, as the kernel settles them now.
const archived = () => collect.record(fixture('books').archive, () => {}).runs;

// The windings of every corner on a whole sphere, every home read at one version: the kernel
// writes the pages, the player's field reader reads them.
function cornerRuns(homes, seed, prepare = null) {
  const level = [20, 80, 320, 1280, 5120].indexOf(homes);
  if (level < 0) throw new Error('--homes 20, 80, 320, 1280 or 5120');
  const text = BigInt(seed).toString();
  const { files } = kernelRun({ mode: 'sphere', level, seeds: [text], named: '0', radius: 1, ...(prepare ? { prepare } : {}) });
  const pages = files.get(`pages-${text}.bin`);
  const rows = contactRows({ across: BASE_ACROSS, back: BASE_BACK }, level, null, homes), C = cornersOf(rows), F = reader(rows, pages);
  const wind = Array.from({ length: F.last + 1 }, (_, r) => windings(F, C, r));
  return { level, homes, seed: text, pages, rows, C, F, wind, runs: turnRuns(wind) };
}
// The versions at which a corner shows each winding, and those at which it is undefined.
function cornerHistory(wind, id) {
  const turns = {}, open = [];
  cornerTurns(wind, id).forEach((v, r) => {
    if (v === null) open.push(4 + r);
    else if (v) (turns[v] ??= []).push(4 + r);
  });
  return { turns, undefined: open };
}
// The net index of every corner at every version by the pair arithmetic of the law's folder
// (fields/pair.py: commands, crossing). The commands of a home at version 4 + r are the two
// signs of the pages of the homes within r contacts, summed on their requested ports.
// Returns index[r][corner], null where the law's reader stops.
function pairIndices(rows, pages, C, last) {
  const n = rows.length / 3, commands = [], dist = new Int32Array(n), queue = new Int32Array(n);
  for (let h = 0; h < n; h++) {
    dist.fill(-1);
    let head = 0, tail = 0, r = 0;
    dist[h] = 0; queue[tail++] = h;
    const a = new Array(12).fill(0), b = new Array(12).fill(0), list = [];
    for (; head < tail; head++) {
      const g = queue[head];
      if (dist[g] > r) { list.push([a.slice(), b.slice()]); r++; }
      for (let k = 0; k < 3; k++) {
        const byte = pages[3 * g + k], q = (byte >> 3) & 15, x = byte & 1 ? 1 : -1, y = byte & 2 ? 1 : -1;
        if (x * y !== (byte & 4 ? 1 : -1)) throw new AssertionError('the decision is the product of the two signs');
        a[q] += x; b[q] += y;
        const j = rows[3 * g + k];
        if (dist[j] < 0) { dist[j] = dist[g] + 1; queue[tail++] = j; }
      }
    }
    list.push([a, b]);
    commands.push(list);
  }
  const at = (h, r) => commands[h][Math.min(r, commands[h].length - 1)];
  const index = [];
  for (let r = 0; r <= last; r++) {
    index.push(C.rings.map((ring) => {
      try {
        return pair.edges(ring.homes).reduce((sum, [i, j]) => sum + pair.crossing(at(i, r), at(j, r)), 0);
      } catch (exc) {
        if (exc instanceof ValueError) return null;
        throw exc;
      }
    }));
  }
  return index;
}

if (command === 'causal') {
  const homes = Number(arg('homes', 20)), seed = seedOf(arg('seed', '1044')), order = Number(arg('order', 0));
  const receiver = Number(arg('observer', homes - 1));
  if (![20, 80].includes(homes) || ![0, 1, 2].includes(order)) throw new Error('--homes 20 or 80, --order 0, 1 or 2');
  if (!(receiver >= 0 && receiver < homes)) throw new Error('observer outside the screen');
  let data;
  if (arg('prepare')) {
    const run = law.replay(settle(homes === 80 ? 1 : 0, seed, { prepare: JSON.parse(readFileSync(arg('prepare'), 'utf8')) }), order);
    const { law: name, homes: n, seed: s, ...others } = causal.replayRun(run, receiver);
    data = { law: name, homes: n, seed: s, prepared: run.prepared, ...others };
  } else data = causal.replay(homes, seed, receiver, order);
  if (arg('export')) writeFileSync(arg('export'), dumps(data) + '\n', { flag: 'wx' });
  say(dumps(causal.summary(data), { indent: 2 }));
} else if (command === 'books') {
  emit(collect.record(fixture('books').archive, say));
} else if (command === 'readings') {
  const out = readings.record(archived(), say);
  say(`${pyRepr(out[0].order)} ${pyRepr(out.at(-1).order)}`);
  say(`${pyRepr(out.at(-1).one.readings)} ${pyRepr(out.at(-1).two.readings)}`);
  say(`${pyRepr(out[0].field.observer_0)} ${pyRepr(out[0].field.shells[0])}`);
  emit(out, { indent: 2 });
} else if (command === 'geometry') {
  const out = geometry.record(archived());
  for (const row of [...out.orders, ...out.limits]) say(pyRepr(row));
  emit(out, { indent: 2 });
} else if (command === 'pair') {
  const result = pair.certificate(Number(arg('order', 0)));
  emit(result);
  for (const key of ['original', 'opposite_pole_author_2_slot_3']) say(`${key} ${pyRepr(result[key].measured)} ${result[key].certified_contacts_v6_v7.length}`);
} else if (command === 'cores') {
  const result = pair.certificate();
  for (const key of ['original', 'opposite_pole_author_2_slot_3']) {
    for (const v of [6, 7, 8]) say(`${key} v${v} [positive, negative] zeros of each loop, every triangulation: ${JSON.stringify(pair.LOOPS.map((loop) => cores.possible_counts(loop.map((h) => result[key].rows.get(v).get(h)))))}`);
  }
} else if (command === 'control') {
  const result = control.record();
  emit(result, { indent: 2 });
  say(pyRepr(result));
} else if (command === 'stencil') {
  emit(stencil.check(say), { indent: 2 });
} else if (command === 'words') {
  const homes = Number(arg('homes', 80));
  const options = {};
  if (arg('observer') !== undefined) options.observer = Number(arg('observer'));
  if (arg('prepare')) options.prepare = JSON.parse(readFileSync(arg('prepare'), 'utf8'));
  const row = hierarchy.run(homes, seedOf(arg('seed', '321')), options);
  say(`${row.n} ${row.seed} ${pyRepr(Object.values(row.scopes).map((v) => v.ranks))}`);
  say(dumps(row, { indent: 2 }));
} else if (command === 'pasts') {
  const text = dumps(hierarchy.compare(), { indent: 2 }) + '\n';
  if (arg('write')) writeFileSync(arg('write'), text, { flag: 'wx' });
  process.stdout.write(text);
} else if (command === 'corners') {
  const got = cornerRuns(Number(arg('homes', 1280)), seedOf(arg('seed', '321')), arg('prepare') ? JSON.parse(readFileSync(arg('prepare'), 'utf8')) : null);
  const out = { law: 'Janus v1', homes: got.homes, seed: seedOf(got.seed), detector: 'projected', last_version: 4 + got.F.last, corners: got.C.rings.length, runs: got.runs.runs,
    by_length: got.runs.byLength.slice(1), longest: got.runs.longest.map((x) => ({ homes: got.C.rings[x.corner].homes, sign: x.sign, from: x.from, to: x.to })) };
  if (arg('prepare')) out.prepared = true;
  if (arg('corner')) {
    const asked = arg('corner').split(',').map(Number), id = asked.every(Number.isInteger) ? cornerOf(got.C, asked) : -1;
    if (id < 0) throw new Error(`no corner of this screen has the homes ${arg('corner')} around it`);
    out.corner = { homes: got.C.rings[id].homes, number: id, ...cornerHistory(got.wind, id) };
  }
  say(dumps(out, { indent: 2 }));
} else if (command === 'check') {
  check();
} else {
  say('usage: node tools/janus-readers.mjs causal|books|readings|geometry|pair|cores|control|stencil|words|pasts|corners|check  (see the head of this file)');
  process.exit(2);
}

// --- check ---------------------------------------------------------------------------------------

function check() {
  let total = 0, failed = 0;
  const difference = (a, b, path = '') => {
    if (a === b) return null;
    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return `${path || 'value'}: ${JSON.stringify(a)} here, ${JSON.stringify(b)} in the law`;
    if (Array.isArray(a) !== Array.isArray(b)) return `${path}: a list against a table`;
    const keys = Array.isArray(a) ? null : [...new Set([...Object.keys(a), ...Object.keys(b)])];
    if (Array.isArray(a) && a.length !== b.length) return `${path}: ${a.length} entries here, ${b.length} in the law`;
    for (const k of keys ?? a.keys()) {
      const d = difference(a[k], b[k], Array.isArray(a) ? `${path}[${k}]` : `${path}.${k}`);
      if (d) return d;
    }
    return null;
  };
  const expect = (what, ok, detail = '') => {
    total++;
    if (!ok) failed++;
    say(`${ok ? 'equal  ' : 'DIFFERS'}  ${what}${ok || !detail ? '' : ' :: ' + detail}`);
  };
  const equal = (what, got, want) => {
    const d = difference(got, want);
    expect(what, d === null, d ?? '');
  };
  const record = (what, text, fix) => {
    expect(`${what}: the text of ${fix.record.file}, byte for byte (sha256 ${fix.record.sha256.slice(0, 16)}…)`, sha256Text(text) === fix.record.sha256, `sha256 ${sha256Text(text)} here`);
    expect(`${what}: the law's own code returns its stored record`, fix.record.equal === true, fix.record.first_difference ?? '');
  };
  const sha = (value) => sha256Text(dumps(value));
  const only = arg('only', null);
  const guarded = (what, body) => {
    if (only && only !== what) return;
    try {
      body();
    } catch (exc) {
      expect(`${what}: ran to the end`, false, `${exc.name}: ${exc.message}`);
    }
  };

  // ---- the law's tables and its three schedules
  guarded('law', () => {
    const fix = fixture('law');
    equal('law: on which side of a pole a direction lies (network.side), all 144', law.ports.map((p) => law.ports.map((u) => law.side(p, u))), fix.side);
    equal('law: opposite ports (network.opp)', [...law.opp], fix.opp);
    equal('readings: NEAR, the port calibration of the readers', readings.NEAR, fix.near);
    equal('readings: OPP', readings.OPP, fix.reader_opp);
    for (const s of fix.schedules) {
      const who = `law: ${s.homes} homes, seed ${s.seed}`;
      const level = s.homes === 20 ? 0 : 1;
      const start = law.opening(s.homes, s.seed);
      expect(`${who}: the opening (law.opening)`, sha(start) === s.opening_sha256);
      for (const o of s.orders) {
        const run = law.run(level, start, o.order);
        expect(`${who}, schedule ${o.order}: digest of pages, seals and collections (network.digest)`, run.digest === s.digest, run.digest);
        expect(`${who}, schedule ${o.order}: the ${o.moves} moves in the order the law makes them`, run.scheduler.length === o.moves && sha(run.scheduler) === o.scheduler_sha256);
        expect(`${who}, schedule ${o.order}: the order of the replies`, sha(run.pages.map(([key]) => key)) === o.page_order_sha256);
      }
    }
  });

  // ---- the screens the geometry readers walk
  guarded('screen', () => {
    const bytes = (words) => sha256Hex(new Uint8Array(words.buffer, words.byteOffset, words.byteLength));
    for (const s of fixture('screen').screens) {
      const mine = new geometry.Screen(s.level);
      expect(`screen level ${s.level}: ${s.homes} homes, ${s.corners} corners, the home across every side and the corners of every home (Screen)`,
        mine.n_homes === s.homes && mine.n_corners === s.corners && bytes(mine.across) === s.across_sha256 && bytes(mine.homes) === s.corners_of_homes_sha256);
    }
  });

  // ---- fields/collect.py: the archived books
  let books = null;
  guarded('books', () => {
    const fix = fixture('books');
    const out = collect.record(fix.archive);
    books = out.runs;
    record('books', dumps(out) + '\n', fix);
    out.runs.forEach((r, i) => {
      const f = fix.runs[i], who = `books: ${r.n} homes, seed ${r.seed}`;
      equal(`${who}: digest, receiver, ambiguous slots, archive flag`, [r.n, r.seed, r.digest, r.receiver, r.ambiguous, r.archive], [f.n, f.seed, f.digest, f.receiver, f.ambiguous, f.archive]);
      expect(`${who}: the seals home ${r.receiver} holds at its last version`, sha(r.seals) === f.seals_sha256);
      expect(`${who}: the deliveries of every home, version by version`, sha(r.arrivals) === f.arrivals_sha256);
      expect(`${who}: the contacts found from the seals are the addresses`, sha(r.addresses) === f.addresses_sha256);
    });
    equal('books: one pole of home 0 turned, read by home 19 at version 9 (perturb)', plain(out.intervention), fix.intervention);
  });

  // ---- fields/readings.py
  guarded('readings', () => {
    const fix = fixture('readings');
    const out = readings.record(books);
    record('readings', dumps(out, { indent: 2 }) + '\n', fix);
    out.forEach((c, i) => {
      const f = fix.cases[i], who = `readings: ${c.n} homes, seed ${c.seed}`;
      equal(`${who}: consensus order (events, arrows, ordered and unrelated pairs, common past, digest)`, c.order, f.order);
      equal(`${who}: shell field, predictions kept`, [c.field.scalar_predictions, c.field.unit_errors_detected, c.field.weighted_predictions], [f.field.scalar_predictions, f.field.unit_errors_detected, f.field.weighted_predictions]);
      equal(`${who}: shell field of observer 0, tick by tick`, c.field.observer_0, f.field.observer_0);
      expect(`${who}: shells of every home`, sha(c.field.shells) === f.field.shells_sha256 && same(c.field.shells.at(-1), f.field.shells_of_last_home));
      equal(`${who}: third sign from the second (counts, probability, expected, deviation, tail)`, plain(c.one.readings), f.one.readings);
      equal(`${who}: third sign from the first`, plain(c.two.readings), f.two.readings);
      expect(`${who}: forecast, oblique count and observed sign of every home`, sha(c.one.forecast_oblique_count_observed) === f.one.clues_sha256 && sha(c.two.forecast_oblique_count_observed) === f.two.clues_sha256);
    });
  });

  // ---- fields/geometry.py
  guarded('geometry', () => {
    const fix = fixture('geometry');
    const out = geometry.record(books);
    record('geometry', dumps(out, { indent: 2 }) + '\n', fix);
    out.orders.forEach((o, i) => equal(`geometry: ${o.n} homes, every pair of ${o.vertices} events decided, smallest gap ${o.margin_numerator}/${o.denominator} (embedding)`, o, fix.value.orders[i]));
    out.limits.forEach((l, i) => equal(`geometry: refinement K = ${l.K}, ${l.homes} homes: ball, overlap, diamond, ratios (limit)`, plain(l), fix.value.limits[i]));
  });

  // ---- fields/causal.py
  guarded('causal', () => {
    const fix = fixture('causal');
    for (const f of fix.runs) {
      const who = `causal: ${f.homes} homes, seed ${f.seed}, observer ${f.receiver}`;
      const data = causal.replay(f.homes, f.seed, f.receiver, f.order);
      const T = data.last_version, e = (h, v) => h * T + v - 1;
      equal(`${who}: what the law's command prints (scopes, witness, digests)`, plain(causal.summary(data)), f.summary);
      expect(`${who}: the printed text`, sha256Text(dumps(causal.summary(data), { indent: 2 }) + '\n') === f.summary_sha256);
      const text = dumps(data) + '\n';
      expect(`${who}: the export of book, arrows and deliveries, ${f.export_bytes} bytes, byte for byte`, text.length === f.export_bytes && sha256Text(text) === f.export_sha256);
      expect(`${who}: all ${f.pair_decisions} pair decisions of the closure`, sha256Text(data.past.map((p) => p.toString(16)).join(',')) === f.past_sha256);
      equal(`${who}: the past of its record at each of its ${T} versions (events, ordered, unrelated)`, f.receiver_versions.map((r) => ({ version: r.version, ...causal.counts(data.past, data.past[e(f.receiver, r.version)] | (1n << BigInt(e(f.receiver, r.version)))) })), f.receiver_versions);
      equal(`${who}: events in the past of the last record of every home`, f.last_record_of_every_home.map((_, h) => causal.counts(data.past, data.past[e(h, T)] | (1n << BigInt(e(h, T)))).events), f.last_record_of_every_home);
      for (const o of f.other_orders_equal_apart_from_schedule ?? []) {
        const other = causal.replay(f.homes, f.seed, f.receiver, o);
        expect(`${who}: schedule ${o} gives the same result`, other.schedule === o && dumps({ ...other, schedule: 0 }) === dumps(data));
      }
    }
    // the reader fails closed
    const book = books.find((c) => c.n === fix.book_of_errors.n && c.seed === fix.book_of_errors.seed);
    const copy = () => JSON.parse(JSON.stringify(book.seals));
    const attempts = [
      () => causal.reconstruct(book.seals, 19, 8),
      () => { const bad = copy(); bad[0][1][0] = []; causal.reconstruct(bad, 19, 9); },
      () => { const bad = copy(); bad[0][0][0][3] *= -1; causal.reconstruct(bad, 19, 9); },
      () => { const bad = copy(); bad[0][1][0][0][1] = 42; causal.reconstruct(bad, 19, 9); },
      () => { const swapped = JSON.parse(JSON.stringify(book)); [swapped.arrivals[0][1], swapped.arrivals[0][2]] = [swapped.arrivals[0][2], swapped.arrivals[0][1]]; geometry.embedding(swapped); },
    ];
    fix.errors.forEach((f, i) => {
      let got = 'accepted';
      try {
        attempts[i]();
      } catch (exc) {
        got = exc instanceof ValueError || exc instanceof AssertionError ? `${exc.name}: ${exc.python ?? exc.message}` : `${exc.name}`;
      }
      expect(`causal: refuses ${f.change} (${f.error}${f.message ? ': ' + f.message : ''})`, got === `${f.error}: ${f.message}`, got);
    });
  });

  // ---- fields/pair.py and fields/cores.py
  guarded('pair', () => {
    const fix = fixture('pair');
    const result = pair.certificate();
    record('pair', dumps(result) + '\n', fix);
    equal('pair: law, seed, loops, observers, versions', Object.fromEntries(Object.keys(fix.head).map((k) => [k, plain(result)[k]])), fix.head);
    for (const key of ['original', 'opposite_pole_author_2_slot_3']) {
      const run = result[key], f = fix.runs[key], who = `pair, ${key === 'original' ? 'seed 1044' : 'opposite pole at home 2, slot 3'}`;
      expect(`${who}: digest of the run`, run.digest === f.digest, run.digest);
      equal(`${who}: forecast from 59 pages at version 6 (missing prefix, 44 legal pages, predicted indices)`, plain(run.forecast), f.forecast);
      equal(`${who}: net indices of the two loops at versions 6, 7, 8`, plain(run.measured), f.measured);
      equal(`${who}: contacts certified clear between versions 6 and 7`, run.certified_contacts_v6_v7, f.certified_contacts_v6_v7);
      expect(`${who}: seals and the collections of the eight homes`, sha(run.seals) === f.seals_sha256 && sha(run.patch_collections) === f.patch_collections_sha256);
      for (const v of [6, 7, 8]) {
        equal(`${who}: simple zeros of each loop at version ${v}, every triangulation (cores.possible_counts)`, pair.LOOPS.map((loop) => cores.possible_counts(loop.map((h) => run.rows.get(v).get(h)))), f.simple_zeros_on_every_triangulation[v]);
      }
    }
    let got = 'accepted';
    try {
      pair.crossing(pair.commands([]), pair.commands([]));
    } catch (exc) {
      got = `${exc.name}: ${exc.message}`;
    }
    expect('pair: two empty readings are no zero winding (crossing refuses)', got === `${fix.crossing_of_two_empty_readings.error}: ${fix.crossing_of_two_empty_readings.message}`, got);
    expect('pair: schedule 2 gives the same record', dumps(pair.certificate(2)) === dumps(result));

    // Every legal last input of home 19 on the kernel (test_pair.py): 144 prepared runs.
    const start = law.opening(20, pair.SEED);
    const early = law.run(0, start);
    const prediction = pair.forecast(new Map(pair.PATCH.map((h) => [h, new Map(early.books[h][2].map((i) => [i, early.seals[i]]))])));
    const observed = new Map();
    let held = true, forecast = true, zeros = true;
    for (const q of law.ports) {
      for (const u of law.ports) {
        const changed = start.slice();
        changed[19] = [start[19][0], [...start[19][1].slice(0, 2), [q, u]]];
        const run = law.run(0, changed, 2);
        held &&= pair.PATCH.every((h) => same(run.books[h].slice(0, 3).map((b) => [...b].sort((x, y) => x - y)), early.books[h].slice(0, 3).map((b) => [...b].sort((x, y) => x - y))) && early.books[h][2].every((i) => same(run.seals[i], early.seals[i])));
        const last = run.seals[19][0][2];
        const first = !observed.has(String(last));
        observed.set(String(last), [last, (observed.get(String(last))?.[1] ?? 0) + 1]);
        const row = new Map(pair.PATCH.map((h) => [h, pair.held(run, h, 7)]));
        forecast &&= same(pair.indices(row), prediction.predicted_v7);
        if (first) zeros &&= same(pair.LOOPS.map((loop) => cores.possible_counts(loop.map((h) => row.get(h)))), [[[1, 0]], [[0, 1]]]);
      }
    }
    expect('pair: on all 144 legal last inputs of home 19 the eight homes keep their first three collections', held);
    expect('pair: on all 144 the indices at version 7 are the forecast (+1, −1)', forecast && same(prediction.predicted_v7, [1, -1]));
    equal('pair: the 44 last pages that occur, with their counts, are the forecast\'s legal pages', [...observed.values()].sort((a, b) => a[0][0] - b[0][0] || a[0][1] - b[0][1] || a[0][2] - b[0][2] || a[0][3] - b[0][3]), prediction.possible_pages);
    expect('pair: each of the 44 has one positive and one negative simple zero at version 7', zeros);
  });

  // ---- the field reader of the player against readings.py and pair.py
  guarded('fields', () => {
    const base = { across: BASE_ACROSS, back: BASE_BACK };
    const REP = [0, 1, 4, 5, 8, 9];
    const result = pair.certificate();
    for (const key of ['original', 'opposite_pole_author_2_slot_3']) {
      const run = result[key].run, who = `fields, ${key === 'original' ? '20 homes, seed 1044' : 'the control'}`;
      const bytes = Uint8Array.from(run.own.flat().map(([x, q, y, w]) => (x > 0 ? 1 : 0) | (y > 0 ? 2 : 0) | (w > 0 ? 4 : 0) | (q << 3)));
      const rows = contactRows(base, 0, null, 20), C = cornersOf(rows), F = reader(rows, bytes);
      const shells = readings.shells(run);
      let counts = true, decisions = true;
      for (let h = 0; h < 20; h++) {
        for (let r = 0; r <= F.reach[h]; r++) {
          const e = entry(F, h, r), [a, b] = pair.held(run, h, 4 + r);
          counts &&= REP.every((q, j) => F.odd[12 * e + j] === a[q] - a[pair.OPP[q]] && F.odd[12 * e + 6 + j] === b[q] - b[pair.OPP[q]]);
          counts &&= F.tot[4 * e + 1] === a.reduce((s, v) => s + v, 0) && F.tot[4 * e + 2] === b.reduce((s, v) => s + v, 0) && F.tot[4 * e + 3] === run.books[h][r].length;
          decisions &&= F.tot[4 * e] === shells[h].slice(0, r + 1).reduce((s, v) => s + v, 0);
        }
      }
      expect(`${who}: the player's port counts and sums are the projected commands of pair.py, every home and version`, counts);
      expect(`${who}: the player's sum of decisions is the running sum of the shells of readings.py`, decisions);
      for (const v of [6, 7, 8]) {
        const row = result[key].rows.get(v);
        const turns = pair.LOOPS.map((loop) => pair.edges(loop).map(([i, j]) => [edgeTurn(F, entry(F, i, v - 4), entry(F, j, v - 4)), pair.crossing(row.get(i), row.get(j))]));
        const w = windings(F, C, v - 4);
        const degree = pair.LOOPS.map((loop) => {
          const id = C.rings.findIndex((ring) => ring.homes.length === loop.length && loop.every((h) => ring.homes.includes(h)));
          const ring = C.rings[id].homes, at = ring.indexOf(loop[0]);
          return (ring[(at + 1) % ring.length] === loop[1] ? 1 : -1) * w.projected.degree[id];
        });
        expect(`${who}, version ${v}: the player's turn on every contact of the two loops is the crossing of pair.py, and its windings are the indices ${JSON.stringify(result[key].measured.get(v))}`,
          turns.every((loop) => loop.every(([t, c]) => t === c)) && same(degree, result[key].measured.get(v)), JSON.stringify({ turns, degree }));
      }
    }
  });

  // ---- fields/control.py
  guarded('control', () => {
    const fix = fixture('control');
    const out = control.record();
    record('control', dumps(out, { indent: 2 }) + '\n', fix);
    equal('control: the three changed pages, the readings of home 0 and its neighbours, the next reading 10 against 8', plain(out), fix.value);
  });

  // ---- fields/stencil.py
  guarded('stencil', () => {
    const fix = fixture('stencil');
    const out = stencil.check();
    record('stencil', dumps(out, { indent: 2 }) + '\n', fix);
    equal('stencil: the 53 terms and the twelve cancellations', out, fix.value);
  });

  // ---- network.hand
  guarded('hand', () => {
    const fix = fixture('hand');
    equal('hand: the modular parameter of versions 0 to 15 (network.hand)', fix.modular_parameter.map((_, v) => law.hand(v).modular_parameter), fix.modular_parameter);
    expect(`hand: one version is (pi / 6) / ln 3 with the law's ln 3 = ${fix.ln3}, and the step of the player's field reader`, law.du === fix.pi / 6 / fix.ln3 && fix.pi === Math.PI && TICK === law.du, `${law.du}, ${TICK}`);
  });

  // ---- hierarchy/causal_reader.py, verify.py, pasts.py
  guarded('hierarchy', () => {
    const fix = fixture('hierarchy');
    const out = hierarchy.compare();
    record('hierarchy, pasts', dumps(out, { indent: 2 }) + '\n', fix.pasts);
    equal('hierarchy, pasts: homes 8 and 79 on 80 homes, seed 321, schedule 1, each on its own past of 760 events: 127 and 124 words', plain(out), fix.pasts.value);
    for (const row of fix.results.runs) {
      const { archive, ...want } = row.value;
      const who = `hierarchy: ${want.n} homes, seed ${want.seed}`;
      expect(`${who}: the law's own code returns its stored row (${row.recomputed_by})`, row.equal === true);
      equal(`${who}: words of home ${want.receiver}, ranks ${JSON.stringify(want.scopes.past.ranks)} on its past and ${JSON.stringify(want.scopes.full.ranks)} on every event, controls, grouping`, plain(hierarchy.run(want.n, want.seed)), want);
    }
  });

  // ---- how long a corner keeps its turn (the player's field reader on larger spheres)
  guarded('corners', () => {
    const fix = JSON.parse(readFileSync(join(root, 'fixtures/janus/corner-runs.json'), 'utf8'));
    for (const c of fix.cases) {
      const who = `corners: ${c.homes} homes, seed ${c.seed}`;
      const got = cornerRuns(c.homes, c.seed);
      const stored = join(root, `docs/data/janus/janus-L${got.level}-${c.seed}-last.json`);
      const want = existsSync(stored) ? JSON.parse(readFileSync(stored, 'utf8')).source?.files?.[`pages-${c.seed}.bin`] : undefined;
      if (want) expect(`${who}: the pages the kernel writes are the pages of the stored replay (sha256 ${want.slice(0, 16)}…)`, sha256Hex(got.pages) === want, sha256Hex(got.pages));
      else say(`skipped  ${who}: no stored replay to compare the pages with`);
      equal(`${who}: ${got.runs.runs} runs of one corner turning the same way, by their length in versions ${JSON.stringify(c.by_length)}`, got.runs.byLength.slice(1), c.by_length);
      equal(`${who}: the longest, ${c.longest.map((x) => `homes ${x.homes.join(', ')} ${x.sign > 0 ? '+' : '−'} at versions ${x.from} to ${x.to}`).join('; ')}`,
        got.runs.longest.map((x) => ({ homes: got.C.rings[x.corner].homes, sign: x.sign, from: x.from, to: x.to })), c.longest);
      const end = got.wind.at(-1).projected;
      expect(`${who}: at version ${4 + got.F.last}, when every home holds every seal, no corner turns`, 4 + got.F.last === c.last_version && end.positive.length + end.negative.length + end.open.length === 0);
      for (const k of c.corners ?? []) {
        const id = cornerOf(got.C, k.homes);
        equal(`${who}: the corner of homes ${k.homes.join(', ')} by version: ${Object.entries(k.turns).map(([v, at]) => `${v > 0 ? '+' : '−'}${Math.abs(v)} at ${at.join(', ')}`).join('; ')}`, id < 0 ? null : cornerHistory(got.wind, id), { turns: k.turns, undefined: k.undefined });
      }
      // the same corners a second time, by the arithmetic of the law's pair reader
      const index = pairIndices(got.rows, got.pages, got.C, got.F.last);
      let readings = 0, open = 0, first = null;
      index.forEach((row, r) => row.forEach((v, id) => {
        const mine = got.wind[r].projected.degree[id];
        readings++;
        if (v === null) open++;
        if (first === null && mine !== v) first = `corner ${id} (homes ${got.C.rings[id].homes.join(', ')}) at version ${4 + r}: ${mine} here, ${v} by the law's arithmetic`;
      }));
      expect(`${who}: the winding of each of the ${got.C.rings.length} corners at each of the ${index.length} versions is the net index by the law's pair arithmetic (${readings} readings, ${open} undefined in both)`, first === null, first ?? '');
    }
  });

  // ---- further expected values, from a file named on the command line
  const also = arg('also', null);
  if (also) guarded('also', () => {
    const extra = JSON.parse(readFileSync(also, 'utf8'));
    const base = { across: BASE_ACROSS, back: BASE_BACK };
    const before = [total, failed];
    for (const c of extra.cases) {
      const level = c.n === 20 ? 0 : c.n === 80 ? 1 : null;
      const who = `also: ${c.n} homes, seed ${c.seed}${c.change ? `, opposite pole at home ${c.change[0]}, slot ${c.change[1]}` : ''}`;
      if (level === null) {
        expect(`${who}: a screen of 20 or 80 homes`, false, `${c.n} homes`);
        continue;
      }
      let prepare = null;
      if (c.change) {
        const [home, slot] = c.change, [, slots] = law.opening(c.n, c.seed)[home], poles = [null, null, null];
        poles[slot - 1] = law.opp[slots[slot - 1][1]];
        prepare = { [home]: { poles } };
      }
      const run = settle(level, c.seed, { prepare });
      equal(`${who}: digest of the run`, run.digest, c.digest);
      // the rings of the file against the corners the player's field reader walks around
      const C = cornersOf(contactRows(base, level, null, c.n));
      const turned = (ring) => { const k = ring.indexOf(Math.min(...ring)); return [...ring.slice(k), ...ring.slice(0, k)]; };
      const key = (ring) => { const a = turned(ring), b = turned([...ring].reverse()); return String(a[1] < a[a.length - 1] ? a : b); };
      const mine = new Set(C.rings.map((ring) => key(ring.homes)));
      expect(`${who}: its ${c.rings.length} rings are the ${C.rings.length} corners of the screen`, c.rings.length === C.rings.length && c.rings.every((ring) => mine.has(key(ring))));
      for (const t of c.ticks) {
        // a home that holds every seal before version v reads all of them
        const row = new Map(Array.from({ length: c.n }, (_, h) => [h, pair.held(run, h, Math.min(t.v, 3 + run.books[h].length))]));
        equal(`${who}, version ${t.v}: the sums of the two signs on each port, every home`, [...row.values()], t.xy);
        const nonzero = {};
        c.rings.forEach((ring, k) => {
          let index;
          try {
            index = pair.edges(ring).reduce((sum, [i, j]) => sum + pair.crossing(row.get(i), row.get(j)), 0);
          } catch (exc) {
            index = `${exc.name}: ${exc.message}`;
          }
          if (index !== 0) nonzero[k] = index;
        });
        equal(`${who}, version ${t.v}: the net index of every ring ${JSON.stringify(t.nonzero)}`, nonzero, t.nonzero);
        equal(`${who}, version ${t.v}: ${t.since_seal} on the modular hand since the seal, the hand at version ${t.v} less the hand at version 4`,
          law.hand(t.v).modular_parameter - law.hand(4).modular_parameter, t.since_seal);
      }
    }
    say(`also: ${total - before[0] - (failed - before[1])} of ${total - before[0]} comparisons with the file equal`);
    expect(`also: one version on the hand, ${law.du}, is the step of the player's field reader`, law.du === TICK, `${law.du} against ${TICK}`);
  });

  say(`${total - failed} of ${total} checks passed`);
  process.exit(failed ? 1 : 0);
}
