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
//   node tools/janus-readers.mjs turns     [--write FILE]   the table of single services and the turns in
//       the pages every home of the archived books holds, version by version (modular/ordinary.py;
//       prints what `python -m model.candidate_laws.janus.modular.ordinary` prints)
//   node tools/janus-readers.mjs odds      [--homes 20|80] [--seed S] [--observer H] [--prepare FILE.json]
//       the odds of a reply, as JSON: what one home counts at each of its versions from the pages
//       it holds then (its seals' own pages and the starts of replies those seals carry), and at
//       its last version the shares with their standard errors, the law's values and the values
//       for poles of equal weight. Second and third replies by the angle between the request and
//       the author's direction, [held, reversed]; the turns S, A, B; the returns of a repeated
//       question; the nine words. The classes, returns and shares are the Collider's count on the
//       pages the law's reader holds (modular/ordinary.py reads the authors and the turns).
//   node tools/janus-readers.mjs corners   [--homes N] [--seed S] [--corner H1,H2,...] [--prepare FILE.json]
//       how long a corner keeps its turn, on a sphere of 20 to 5,120 homes: the runs of consecutive
//       versions at which the projected detector of the player's field reader turns the same way
//       around one corner, every home read at one version. --corner names a corner by the homes
//       around it and adds its winding at every version. This reader is the player's, not a port.
//   node tools/janus-readers.mjs corners   --homes N --seeds A[-B] --orders K [--each]
//       a control of that reading: what becomes of a turning corner at the next version (it stays,
//       a corner across one of its sides takes the turn, or it ends), where the law wrote the
//       seals and with the same seals placed on the homes in K random orders. A seal keeps its
//       three pages. Read from version 8 to two versions before the first home holds every seal.
//       Every sphere stands against the mean of its own K orders: the shares, their difference
//       and, over several spheres, its standard error. The orders are fixed by the seed.
//       --each adds the counts of every sphere and of every order.
//   node tools/janus-readers.mjs entropy   [--arm 00|11|12|21|22] [--words] [--gravity] [--direct] [--write FILE]
//       three pages with fixed questions under every setting of their private poles, on 20 homes
//       with seed 321 and schedule 2 (entropy/). The kernel settles the screens, then the
//       command prints what the law's command prints:
//         no option          all 8,640 screens, then records/entropy/results.json (entropy/check.py)
//         --gravity          all 8,640 screens, then records/entropy/gravity.json (entropy/gravity.py)
//         --arm 00           the 1,728 screens of one pair of openings, then
//                            records/entropy/views00.json (entropy/views.py)
//         --arm 00 --words   the same screens, then the line of entropy/run_stock.py: 00 1728 64
//       --write FILE writes the text of the record printed, and with --words that of
//       records/entropy/<arm>.json. --direct takes the words from the inputs of the two authors
//       by the law's own response and settles no screen (with no option, or with --arm and
//       --words). While the screens settle, one line per pair of openings goes to the error stream.
//   node tools/janus-readers.mjs triple    --arm oblique|aligned [--direct] [--write FILE]
//       three pages of one author under every setting of its poles (hierarchy/triple.py): home 0
//       of the 20 homes of seed 321 opens on 0 and is asked 1, 0, 1 (oblique) or 0, 0, 0 (aligned).
//       The kernel settles the 1,728 screens; prints the text of records/hierarchy/<arm>.json.
//   node tools/janus-readers.mjs angles    [--block 0|1] [--direct] [--write FILE]
//       the angle between two questions, read from one mark (hierarchy/angles.py): every home is
//       asked a, a, b of one ordered pair of questions, and all homes get one pole triple.
//         --block 0          the 1,728 screens of one block of 20 pairs, then the text of
//                            records/hierarchy/angles0.json
//         no option          the 3,456 screens of both blocks, then the two lines that
//                            `python -m model.candidate_laws.janus.hierarchy.angles check` prints
//   node tools/janus-readers.mjs operators [--write FILE]   invertible maps with a given fixed space (hierarchy/operators.py)
//   node tools/janus-readers.mjs encodings [--write FILE]   the recodings of three such maps (hierarchy/encodings.py)
//       algebra over the two-element field, no screen: they print the text of
//       records/hierarchy/operators.json and records/hierarchy/encodings.json.
//       --direct (triple, angles) takes the pages of every home from its own input by the law's
//       response and settles no screen. --write FILE writes the text printed (angles: with --block).
//   node tools/janus-readers.mjs survey    [--setting 00|01|10|11] [--direct] [--write FILE]
//       four pages of two authors under every setting of their poles, on 20 homes with seed 321
//       and schedule 2 (survey/): the first and the second reply of home 0 and of home 1. A
//       setting names the requests of the two second replies.
//         --setting 00       the 2,304 screens of one setting, then the text of
//                            records/survey/00.json (survey/collect.py)
//         no option          all 9,216 screens, then the text of records/survey/results.json
//                            (survey/audit.py); its exact arithmetic takes some seconds more
//       --direct takes the four pages from the inputs of the two authors by the law's own
//       response and settles no screen. While the screens settle, one line per setting goes to
//       the error stream: the line survey/collect.py prints.
//   node tools/janus-readers.mjs returns   [--menu 00|11|55|10|15] [--direct] [--write FILE]
//       three pages of one author between two fixed questions, on 20 homes with seed 321 and
//       schedule 2 (modular/collect.py, reader.py). A menu names the first and the last question
//       of home 0; its second question and the poles of its second and third reply run through
//       all 12³ settings.
//         --menu 10          the 1,728 screens of one menu, then the text of
//                            records/modular/menu10.json (modular/collect.py)
//         no option          all 8,640 screens, then the text of records/modular/results.json
//                            (modular/reader.py)
//       --direct takes the three pages from the input of home 0 by the law's own response and
//       settles no screen. While the screens settle, one line per menu goes to the error
//       stream: the line modular/collect.py prints.
//   node tools/janus-readers.mjs check [--only PART] [--also FILE.json]
//       runs every reader on fresh runs of the kernel and compares with fixtures/janus/readers/,
//       which tools/janus-reader-fixtures.py wrote from the law's own Python. One line per
//       comparison, then `N of N checks passed`. Exit code 1 if anything differs.
//       --only PART runs one part (law, screen, books, readings, geometry, causal, pair, fields,
//       control, stencil, hand, hierarchy, modular, entropy, angles, survey, returns, corners,
//       also). The part entropy settles all 8,640 screens of the law's entropy records and prints
//       how long it took. The part angles settles the 6,912 screens of the records of
//       hierarchy/triple.py and angles.py, holds the pages of every home on each of them against
//       the pages worked out from that home's own input, and prints how long it took. The part
//       survey does the same on the 9,216 screens of the law's survey records and on 32 more in
//       the two other schedules, and works out the audit of those records in exact arithmetic.
//       The part returns does the same on the 8,640 screens of the five menu records of
//       modular/collect.py and on 30 more in the two other schedules. On each of them it also
//       holds every delivered copy of the replies of home 0, in the book of every home at each
//       of its versions, against the pages worked out from the input of home 0. It then works
//       out the result of modular/reader.py. The part corners counts the runs on 1,280 homes
//       (fixtures/janus/corner-runs.json) and reads every corner at every version a second time
//       with the pair arithmetic of the law's folder. --also FILE.json adds the comparisons of a
//       file of further expected values:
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
import { law, settle, readings, collect, geometry, causal, pair, cores, control, stencil, hierarchy, triple, angles, operators, encodings, modular, entropy, survey, returns, python, dumps, plain, sha256Text, same, Float, ValueError, AssertionError } from '../docs/kernel/janus-readers.js';
import { contactRows, neighbour, corners as cornersOf, reader, windings, entry, edgeTurn, turnRuns, turnFates, reseated, orderOf, TURN_CONTROL, cornerOf, cornerTurns, TICK,
  oddsOfPages, oddsByVersion, oddsCounts, oddsTable, oddsClass, ODDS_COLUMNS, ODDS_CLASSES, ODDS_TURNS, ODDS_WORDS, ODDS_LAW, ODDS_EQUAL } from '../docs/kernel/janus-fields.js';
import { run as kernelRun, pageOf, wordsOf, journalVersions } from '../docs/kernel/janus.js';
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
// The text of a record: written to --write FILE, which must not exist yet, and printed (or `shown` in its place).
const put = (text, shown = text) => {
  if (arg('write')) writeFileSync(arg('write'), text, { flag: 'wx' });
  process.stdout.write(shown);
};
// A Python dict or list as print() shows it.
const pyRepr = (v) => (v instanceof Map ? `{${[...v].map(([k, x]) => `${k}: ${pyRepr(x)}`).join(', ')}}` : Array.isArray(v) ? `[${v.map(pyRepr).join(', ')}]` : v !== null && typeof v === 'object' ? `{${Object.entries(v).map(([k, x]) => `'${k}': ${pyRepr(x)}`).join(', ')}}` : typeof v === 'string' ? `'${v}'` : String(v?.value ?? v));

// The archived books, as the kernel settles them now.
const archived = () => collect.record(fixture('books').archive, () => {}).runs;
// A tally of the modular reader as one row of numbers, in the columns of the player's count.
const tallyRow = (t) => [t.authors, t.pages, t.complete, ...ODDS_CLASSES.flatMap((c) => t.replies[c]), ...ODDS_TURNS.map((x) => t.turns[x]), ...t.returns.aligned, ...t.returns.oblique, ...ODDS_WORDS.map((w) => t.words[w])];
// JSON with one line per row: a list of plain values, and a table of them, stay on one line.
function lines(value, pad = '') {
  const flat = (v) => v === null || typeof v !== 'object' || (Array.isArray(v) && v.every((x) => x === null || typeof x !== 'object'));
  if (flat(value) || (!Array.isArray(value) && Object.values(value).every(flat))) return JSON.stringify(value);
  const inner = pad + ' ';
  return Array.isArray(value) ? `[\n${value.map((v) => inner + lines(v, inner)).join(',\n')}\n${pad}]`
    : `{\n${Object.entries(value).map(([k, v]) => `${inner}${JSON.stringify(k)}: ${lines(v, inner)}`).join(',\n')}\n${pad}}`;
}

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
// What becomes of a turning corner at the next version, on the versions 8 to two before the first home holds every
// seal: where the law wrote the seals, and with the same seals on the homes in `orders` random orders.
const orderSeed = (got, k) => parseInt(sha256Hex(new TextEncoder().encode(`${got.seed}:${got.homes}:${k}`)).slice(0, 8), 16);
function cornerFates(got, orders) {
  const from = 8, to = 4 + Math.min(...got.F.reach) - 2;
  const read = (wind) => {
    const f = turnFates(wind, got.C, from - 4, to - 4), runs = turnRuns(wind.slice(from - 4, to - 3));
    return { ...f, runs_of_three_or_more: runs.byLength.slice(3).reduce((a, b) => a + b, 0) };
  };
  const random = [];
  for (let k = 0; k < orders; k++) {
    const F = reader(got.rows, reseated(got.pages, orderOf(got.homes, orderSeed(got, k))));
    random.push(read(Array.from({ length: F.last + 1 }, (_, r) => windings(F, got.C, r))));
  }
  return { versions: [from, to], law: read(got.wind), random };
}
// The control over the spheres of the seeds first to last: every sphere against the mean of its own orders.
function cornerControl(homes, first, last, orders, each = false, tick = () => {}) {
  const keys = ['stays', 'steps', 'ends'], rows = [], spheres = [];
  const share = (f, key) => (f.turning ? f[key] / f.turning : NaN);
  let versions = null;
  for (let seed = first; seed <= last; seed++) {
    const f = cornerFates(cornerRuns(homes, seed), orders), mean = (get) => f.random.reduce((a, x) => a + get(x), 0) / f.random.length;
    versions = f.versions;
    rows.push({ law: [...keys.map((k) => share(f.law, k)), f.law.turning, f.law.runs_of_three_or_more], random: [...keys.map((k) => mean((x) => share(x, k))), mean((x) => x.turning), mean((x) => x.runs_of_three_or_more)] });
    if (each) spheres.push({ seed, law: f.law, random_orders: f.random });
    tick(seed - first + 1, last - first + 1);
  }
  const column = (j, digits) => {
    const a = rows.map((r) => r.law[j]), b = rows.map((r) => r.random[j]), d = a.map((x, i) => x - b[i]), n = d.length;
    const mean = (xs) => xs.reduce((x, y) => x + y, 0) / xs.length, m = mean(d);
    const out = { law: Number(mean(a).toFixed(digits)), random_order: Number(mean(b).toFixed(digits)), difference: Number(m.toFixed(digits)) };
    if (n > 1) out.standard_error = Number(Math.sqrt(d.reduce((x, y) => x + (y - m) ** 2, 0) / (n - 1) / n).toFixed(digits));
    return out;
  };
  const out = { law: 'Janus v1', homes, seeds: [first, last], spheres: rows.length, orders_per_sphere: orders, detector: 'projected', versions,
    of_the_turning_corner_readings: { stay: column(0, 4), step_to_a_corner_across_a_side: column(1, 4), end: column(2, 4) },
    per_sphere: { turning_corner_readings: column(3, 1), runs_of_three_versions_or_more: column(4, 2) } };
  if (each) out.each = spheres;
  return out;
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
} else if (command === 'turns') {
  const text = modular.text({ transition: modular.transition_check(), books: modular.check_views(archived()) });
  if (arg('write')) writeFileSync(arg('write'), text, { flag: 'wx' });
  process.stdout.write(text);
} else if (command === 'odds') {
  const homes = Number(arg('homes', 80)), seed = seedOf(arg('seed', '321'));
  const options = {};
  if (arg('observer') !== undefined) options.observer = Number(arg('observer'));
  if (arg('prepare')) options.prepare = JSON.parse(readFileSync(arg('prepare'), 'utf8'));
  const out = modular.odds(homes, seed, options);
  const last = out.versions.at(-1), { version, seals, ...counts } = last;
  say(lines({ ...out, seed: typeof seed === 'bigint' ? seed.toString() : seed,
    versions: out.versions.map((v) => ({ version: v.version, seals: v.seals, authors: v.authors, pages: v.pages, complete: v.complete, replies: v.replies, turns: v.turns, returns: v.returns, words: v.words })),
    last: { version, seals, ...oddsTable(counts) } }));
} else if (command === 'corners' && arg('seeds')) {
  const [first, last = first] = arg('seeds').split('-').map(Number), orders = Number(arg('orders', 2)), homes = Number(arg('homes', 1280));
  if (!(Number.isSafeInteger(first) && Number.isSafeInteger(last) && last >= first && Number.isInteger(orders) && orders >= 1)) throw new Error('--seeds A or A-B, --orders K');
  const tty = process.stderr.isTTY;
  const out = cornerControl(homes, first, last, orders, rest.includes('--each'), (done, all) => { if (tty) process.stderr.write(`\r${done} of ${all} spheres`); });
  if (tty) process.stderr.write('\n');
  say(JSON.stringify(out, null, 1));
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
} else if (command === 'entropy') {
  const arm = arg('arm'), has = (name) => rest.includes('--' + name), fix = fixture('entropy');
  const note = (line) => process.stderr.write(line + '\n');
  // The law's commands hold a fresh run against the stored record of its pair of openings.
  const held = (doc) => {
    if (sha256Text(entropy.stock_text(doc)) !== fix.arms[doc.arm].stock.sha256) throw new AssertionError(`the words of the openings ${doc.arm} are those of records/entropy/${doc.arm}.json`);
    return doc;
  };
  const line = (doc) => `${doc.arm} ${doc.words.length} ${new Set(doc.words).size}`;
  if (arm !== undefined) {
    if (!entropy.ARMS.includes(arm) || has('gravity') || (has('direct') && !has('words'))) throw new Error('--arm 00, 11, 12, 21 or 22; not with --gravity; --direct only with --words');
    if (has('words')) {
      const doc = held(has('direct') ? entropy.direct(arm) : entropy.run(arm));
      put(entropy.stock_text(doc), line(doc) + '\n');
    } else {
      const out = entropy.views_main(arm);
      held(out.doc);
      put(entropy.text(out));
    }
  } else {
    if (has('direct') && has('gravity')) throw new Error('--gravity reads the books of the settled screens: not with --direct');
    const docs = new Map(), receipts = new Map(), tables = new Map();
    for (const a of entropy.ARMS) {
      const out = has('gravity') ? entropy.views_main(a) : null;
      const doc = held(out ? out.doc : has('direct') ? entropy.direct(a) : entropy.run(a));
      docs.set(a, doc);
      receipts.set(a, out);
      tables.set(a, entropy.load(a, doc)[0]);
      note(`${line(doc)}${has('direct') ? '  (no screen settled)' : ''}`);
    }
    put(has('gravity') ? entropy.text({ janus: entropy.contrast(receipts, tables), external: entropy.comparison(hierarchy.compare()) })
      : entropy.text(entropy.portable(entropy.analyze(docs, archived()))));
  }
} else if (command === 'triple') {
  const arm = arg('arm');
  if (!triple.ARMS.includes(arm)) throw new Error('--arm oblique or aligned');
  put(triple.text(triple.experiment(arm, { direct: rest.includes('--direct') })));
} else if (command === 'angles') {
  const block = arg('block'), direct = rest.includes('--direct');
  if (block !== undefined) {
    if (block !== '0' && block !== '1') throw new Error('--block 0 or 1');
    put(angles.text(angles.experiment(Number(block), { direct })));
  } else {
    if (arg('write')) throw new Error('--write needs --block 0 or 1: the two lines of the check are no record');
    say(angles.check([0, 1].flatMap((b) => angles.experiment(b, { direct }))).join('\n'));
  }
} else if (command === 'survey') {
  const setting = arg('setting'), direct = rest.includes('--direct'), fix = fixture('survey');
  if (setting !== undefined && !survey.SETTINGS.includes(setting)) throw new Error('--setting 00, 01, 10 or 11');
  // The law's command holds a fresh run against the stored record of its setting.
  const held = (doc) => {
    if (sha256Text(survey.receipt_text(doc)) !== fix.settings[doc.setting].record.sha256) throw new AssertionError(`the words of the setting ${doc.setting} are those of records/survey/${doc.setting}.json`);
    process.stderr.write(`${doc.setting} ${doc.words.length} ${pyRepr(Object.fromEntries(doc.masks))}${direct ? '  (no screen settled)' : ''}\n`);
    return doc;
  };
  const docOf = (s) => held(direct ? survey.direct(s) : survey.collect.run(s));
  if (setting !== undefined) put(survey.receipt_text(docOf(setting)));
  else put(survey.text(survey.audit.analyze(new Map(survey.SETTINGS.map((s) => [s, docOf(s)])))));
} else if (command === 'returns') {
  const menu = arg('menu'), direct = rest.includes('--direct'), fix = fixture('returns');
  if (menu !== undefined && !returns.MENUS.includes(menu)) throw new Error('--menu 00, 11, 55, 10 or 15');
  // The law's command holds a fresh run against the stored record of its menu.
  const held = (m, doc) => {
    if (sha256Text(returns.receipt_text(doc)) !== fix.menus[m].record.sha256) throw new AssertionError(`the words of the menu ${m} are those of records/modular/menu${m}.json`);
    process.stderr.write(`${m[0]} ${m[1]} ${doc.words.length}${direct ? '  (no screen settled)' : ''}\n`);
    return doc;
  };
  const docOf = (m) => held(m, direct ? returns.direct(m) : returns.collect.run(Number(m[1]), Number(m[0])));
  if (menu !== undefined) put(returns.receipt_text(docOf(menu)));
  else put(returns.text(returns.reader.analyze(new Map(returns.MENUS.map((m) => [m, docOf(m)])))));
} else if (command === 'operators') {
  put(operators.text(operators.enumerate_lifts()));
} else if (command === 'encodings') {
  put(encodings.text(encodings.count()));
} else if (command === 'check') {
  check();
} else {
  say('usage: node tools/janus-readers.mjs causal|books|readings|geometry|pair|cores|control|stencil|words|pasts|turns|odds|corners|entropy|triple|angles|survey|returns|operators|encodings|check  (see the head of this file)');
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

  // ---- modular/ordinary.py, and the same pages counted for the player's odds of a reply
  guarded('modular', () => {
    const fix = fixture('modular');
    const cases = books ?? archived();
    const transition = modular.transition_check();
    const views = modular.check_views(cases);
    record('modular', modular.text({ transition, books: views }), fix);

    // the table of single services
    const byPage = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3];
    const root5 = Math.sqrt(5), value = ([a, b], denominator) => (a + b * root5) / denominator, close = (x, y) => Math.abs(x - y) < 1e-15;
    equal('modular: the weights of the twelve poles of every request, all 144 (law.weight)', law.ports.map((q) => law.ports.map((u) => law.weight(q, u))), fixture('law').weight);
    for (const p of modular.PORTS) {
      const mine = { S: [], A: [], B: [] };
      let masses = true;
      for (const [page, mass] of transition.step.get(p).values()) {
        const t = modular.turn(p, modular.signed(page[1], page[3]));
        mine[t].push(page);
        masses &&= same(mass, fix.steps.mass[t]);
      }
      const want = fix.steps.pages[p];
      expect(`modular: direction ${p}, the pages of its 144 services: ${fix.steps.count.S} on its port, ${fix.steps.count.A} to a near port, ${fix.steps.count.B} to a far port, with their masses`,
        masses && Object.keys(fix.steps.count).every((t) => mine[t].length === fix.steps.count[t] && same(mine[t].sort(byPage), JSON.parse(want[t]))));
    }
    const first = [...transition.first.values()];
    expect(`modular: the ${fix.transition.first_words} first pages, each of mass ${fix.steps.first_word_mass[0]}/40`, same(first.map(([page]) => page).sort(byPage), JSON.parse(fix.steps.first_words)) && first.every(([, mass]) => same(mass, fix.steps.first_word_mass)));
    equal('modular: how many words of three pages make each of the nine words of two turns', plain(transition.counts), fix.transition.counts);
    equal(`modular: ${fix.transition.triple_words} words of three pages from ${fix.transition.local_services} single services, masses over ${fix.transition.mass_denominator}`,
      [transition.triple_words, transition.local_services, transition.first_words, transition.mass_denominator], [fix.transition.triple_words, fix.transition.local_services, fix.transition.first_words, fix.transition.mass_denominator]);
    equal('modular: the mass of a word of three pages, for each of the nine words', plain(transition.triple_word_mass), fix.transition.triple_word_mass);

    // the five books
    views.runs.forEach((r, i) => {
      const f = fix.books[i], who = `modular: ${r.size} homes, seed ${r.seed}`;
      equal(`${who}: digest, receiver, last version, seals and collections`, [r.size, r.seed, r.digest, r.receiver, r.last_version, r.seals_and_collections], [f.size, f.seed, f.digest, f.receiver, f.last_version, f.seals_and_collections]);
      equal(`${who}: authors and turns S, A, B in the pages every home holds at each of its versions (${r.seals_and_collections} collections)`, r.views, f.views.map((v) => JSON.parse(v)));
      equal(`${who}: the words of its ${r.size} authors (final_turn_pairs)`, plain(r.final_turn_pairs), f.final_turn_pairs);
    });
    equal(`modular: ${fix.total_views} collections on the five books`, views.total_views, fix.total_views);
    equal(`modular: words of two turns to another axis ${JSON.stringify(fix.two_oblique_turns)}`, plain(views.two_oblique_turns), fix.two_oblique_turns);
    equal(`modular: returns of a repeated question ${JSON.stringify(fix.ordinary_returns)}`, plain(views.ordinary_returns), fix.ordinary_returns);

    // the law's values that the player's view of the odds shows
    const classes = {};
    let onePerClass = true;
    for (const p of law.ports) for (const q of law.ports) {
      const poles = law.ports.filter((u) => law.side(p, u) !== law.side(q, u));
      const got = { mass: modular.plus([0, 0], ...poles.map((u) => law.weight(q, u))), poles: poles.length }, name = modular.requestClass(p, q);
      onePerClass &&= same(classes[name]?.mass ?? got.mass, got.mass) && (classes[name]?.poles ?? got.poles) === got.poles && ODDS_CLASSES[oddsClass(p, q)] === name;
      classes[name] = got;
    }
    equal('modular: the weight of the poles that reverse a request, by the angle between request and direction, on all 144 pairs', onePerClass ? classes : null, fix.reversal.classes);
    const near = fix.reversal.classes.near.mass, far = fix.reversal.classes.far.mass, both = modular.times(near, far);
    expect('modular: the player\'s odds of a reversal are those weights, (1 − cos θ)/2: 0, (5 − √5)/10, (5 + √5)/10, 1; equal weights 0, 1/3, 2/3, 1',
      ODDS_CLASSES.every((name, k) => close(ODDS_LAW.reversed[k], value(fix.reversal.classes[name].mass, 40)) && close(ODDS_LAW.reversed[k], (1 - ODDS_LAW.cos[k]) / 2) && close(ODDS_EQUAL.reversed[k], fix.reversal.classes[name].poles / 12))
      && ODDS_LAW.acute === ODDS_LAW.reversed[2] && ODDS_EQUAL.acute === ODDS_EQUAL.reversed[2]);
    expect('modular: a question repeated after a request off its axis comes back reversed with 2ab = 2/5; equal weights 4/9',
      both[1] === 0 && ODDS_LAW.returns[1] === 2 * both[0] / 1600 && ODDS_LAW.returns[1] === 2 / 5 && ODDS_LAW.returns[0] === 0 && close(ODDS_EQUAL.returns[1], 2 * (8 / 12) * (4 / 12)) && ODDS_EQUAL.returns[0] === 0);
    expect('modular: the player\'s probabilities of the three turns and of the nine words are the masses of the table',
      ODDS_TURNS.every((t, k) => close(ODDS_LAW.turns[k], modular.COUNT[t] * value(modular.MASS[t], 480)))
      && ODDS_WORDS.every((w, k) => close(ODDS_LAW.words[k], fix.transition.counts[w] * value(fix.transition.triple_word_mass[w], fix.transition.mass_denominator)))
      && close(ODDS_LAW.words.reduce((s, v) => s + v, 0), 1));

    // the player's count against the reader, on fresh runs of the kernel
    expect('modular: the columns of the player\'s count', same(ODDS_COLUMNS, fix.count_columns));
    const base = { across: BASE_ACROSS, back: BASE_BACK };
    cases.forEach((c, i) => {
      const f = fix.books[i], who = `modular: ${c.n} homes, seed ${c.seed}`, level = c.n === 20 ? 0 : 1;
      const settled = law.run(level, law.opening(c.n, c.seed), 2);
      const bytes = Uint8Array.from(settled.own.flat().map(([x, q, y, w]) => (x > 0 ? 1 : 0) | (y > 0 ? 2 : 0) | (w > 0 ? 4 : 0) | (q << 3)));
      const rows = contactRows(base, level, null, c.n);
      const whole = modular.tally(settled.own);
      equal(`${who}: every author's replies by the angle of the request, turns, returns and words, as the law's own code counts them`, Object.fromEntries(ODDS_COLUMNS.map((name, k) => [name, tallyRow(whole)[k]])), f.whole);
      const counted = oddsOfPages(bytes);
      expect(`${who}: the player's count over every author is the reader's`, counted.silent === 0 && same(Array.from(counted.row), tallyRow(whole)) && difference(oddsCounts(counted.row), whole) === null);
      const all = [];
      let agree = same(Array.from(rows), settled.near.flat()), firstOff = agree ? null : 'the contacts of the screen';
      for (let h = 0; h < c.n; h++) {
        const mine = modular.held(settled, h).map(tallyRow), last = 3 + mine.length, arrival = new Uint16Array(c.n);
        settled.arrivals[h].forEach((batch, r) => { for (const j of batch) arrival[j] = 4 + r; });
        const got = oddsByVersion(rows, bytes, arrival, last);
        for (let r = 0; r < mine.length && agree; r++) {
          if (!same(Array.from(got.table.subarray(ODDS_COLUMNS.length * (4 + r), ODDS_COLUMNS.length * (5 + r))), mine[r])) { agree = false; firstOff = `home ${h} at version ${4 + r}`; }
        }
        if (agree && got.exact !== last) { agree = false; firstOff = `home ${h}: counted to version ${got.exact} of ${last}`; }
        all.push(mine);
      }
      expect(`${who}: the count of every home at every version by angle, turn, return and word, as the law's own code counts it (sha256 ${f.rows_sha256.slice(0, 16)}…)`, sha256Text(JSON.stringify(all)) === f.rows_sha256);
      expect(`${who}: the player's count from the page bytes and the arrivals is the reader's, every home and version`, agree, firstOff ?? '');
      equal(`${who}: what home ${f.receiver} counts at each of its versions (modular.odds)`, modular.odds(c.n, c.seed).versions.map(tallyRow), f.rows_of_receiver.map((r) => JSON.parse(r)));
    });
    // A larger sphere and a slice of the screen. The kernel keeps the receipts under every seal:
    // the count has to be the reader's tally of exactly those pages, also from the homes a
    // stored replay holds.
    for (const [mode, level, radius, seed] of [['sphere', 2, null, '321'], ['face', 4, 8, '321'], ['face', 5, 9, '881']]) {
      const face = mode === 'face', screen = face ? null : base;
      const { files, info } = kernelRun(face ? { mode, level, labelLevel: 202, seeds: [seed], named: 'centre', radius, receipts: true } : { mode, level, seeds: [seed], named: 'last', full: true, receipts: true });
      const n = info.homes, H = info.named[0].home, P = files.get(`pages-${seed}.bin`), R = files.get(`receipts-${seed}.bin`);
      const who = face ? `modular: a slice of ${n} homes, seed ${seed}, seals from ${radius} contacts to home ${H}` : `modular: a settled sphere of ${n} homes, seed ${seed}, home ${H}`;
      const arrived = [], arrival = new Uint32Array(n), versions = journalVersions(wordsOf(files.get(`journal-${H}.u32`)));
      for (const { version, runs } of versions) for (let i = 0; i < runs.length; i += 2) for (let x = runs[i]; x < runs[i + 1]; x++) { arrived.push(x); arrival[x] = version; }
      const last = versions.at(-1).version, seals = new Map(), contacts = [];
      let starts = true;
      for (const h of arrived) {
        const heard = [], near = [];
        for (let k = 0; k < 3; k++) {
          const [j, m] = neighbour(screen, h, k, level), prefix = [];
          for (let e = 0; e < 3 && R[9 * h + 3 * k + e] !== 0xff; e++) prefix.push(R[9 * h + 3 * k + e]);
          starts &&= j >= 0 && prefix.length === m + 1 && prefix.every((b, e) => b === P[3 * j + e]);
          heard.push(prefix.map(pageOf));
          near.push(j);
        }
        seals.set(h, [[0, 1, 2].map((k) => pageOf(P[3 * h + k])), heard]);
        contacts[h] = near;
      }
      expect(`${who}: every receipt under a seal that arrived is the start of the replies of the contact across its slot (${arrived.length} seals, versions 4 to ${last})`, starts);
      const direct = [];
      for (let v = 4; v <= last; v++) direct.push(tallyRow(modular.tally(modular.starts(new Map(arrived.filter((h) => arrival[h] <= v).map((h) => [h, seals.get(h)])), contacts).values())));
      const rowsOf = (got) => Array.from({ length: got.exact - 3 }, (_, r) => Array.from(got.table.subarray(ODDS_COLUMNS.length * (4 + r), ODDS_COLUMNS.length * (5 + r))));
      const whole = oddsByVersion(contactRows(screen, level, null, n), P, arrival, last);
      expect(`${who}: the player's count at every version is the reader's tally of the pages under those seals`, whole.exact === last && same(rowsOf(whole), direct));
      if (!face) {
        expect(`${who}: at its last version, ${last}, it holds every seal and its count is that of every author of the sphere`, arrived.length === n && same(rowsOf(whole).at(-1), Array.from(oddsOfPages(P).row)));
        continue;
      }
      const cells = arrived.slice().sort((a, b) => a - b), held = new Uint8Array(3 * cells.length), when = new Uint16Array(cells.length);
      cells.forEach((h, x) => { held.set(P.subarray(3 * h, 3 * h + 3), 3 * x); when[x] = arrival[h]; });
      const stored = oddsByVersion(contactRows(null, level, cells, cells.length), held, when, last);
      expect(`${who}: from the homes whose seals arrived alone, as a stored replay holds them, the count is the same up to version ${last - 1} and ends there`, stored.exact === last - 1 && same(rowsOf(stored), direct.slice(0, -1)));
    }
  });

  // ---- entropy/run_stock.py, views.py, check.py, gravity.py: every screen of the study, settled again
  guarded('entropy', () => {
    const fix = fixture('entropy'), began = performance.now(), before = [total, failed];
    const count = (n) => n.toLocaleString('en-US'), root5 = Math.sqrt(5);
    const docs = new Map(), receipts = new Map(), tables = new Map();
    let screens = 0;
    for (const arm of entropy.ARMS) {
      const f = fix.arms[arm], who = `entropy, openings ${arm}`;
      const out = entropy.views_main(arm);
      const { words, ...head } = out.doc;
      docs.set(arm, out.doc);
      receipts.set(arm, out);
      tables.set(arm, entropy.load(arm, out.doc)[0]);
      screens += words.length;
      record(`${who}, the words`, entropy.stock_text(out.doc), { record: f.stock });
      expect(`${who}: ${count(f.settlements)} screens settled by the kernel, one per setting of the three poles; on each the seal of home 1 at its version 4 and the last book of home 19 at its version 9 give the same three pages (every check of run_stock.run)`, words.length === f.settlements);
      equal(`${who}: screen, seed, schedule, readers, requests and slots as the record names them`, head, f.head);
      const tally = {};
      for (const w of words) tally[w] = (tally[w] ?? 0) + 1;
      equal(`${who}: ${Object.keys(f.words).length} different words of nine signs, and how many settings give each`, tally, f.words);
      expect(`${who}: the word of every setting, in the order of the settings`, sha256Text(words.join('')) === f.words_sha256);
      record(`${who}, the books`, entropy.text(out), { record: f.views });
      equal(`${who}: all settings with one word deliver the same collections to every home at every version; their SHA-256 by word (views.receipt)`, plain(out.public), f.public);
      if (arm === '00') {
        equal(`${who}: which of A, B and C the record of each of the 20 homes fixes at each of its versions 1 to 9 (views.labels)`, out.masks.map((row) => row.join(' ')), f.masks);
        equal(`${who}: how many of those 180 records fix each set of pages`, plain(out.histogram), f.histogram);
        const few = entropy.books(arm);
        screens += few.size;
        expect(`${who}: the same labels from the books of the first setting of each word alone, ${few.size} screens, which is how the player reads them`, same(entropy.labels(few), out.masks));
      }
      // the same words without a screen
      const direct = entropy.direct(arm), off = direct.words.findIndex((w, i) => w !== words[i]);
      expect(`${who}: the three pages worked out from the inputs of homes 0 and 1 alone, by the law's response (law.reports, law.compare, law.pole), are the pages of the settled screen on all ${count(words.length)} settings`,
        direct.words.length === words.length && off < 0 && f.direct_equal === true, off < 0 ? '' : `setting ${off}: ${direct.words[off]} worked out, ${words[off]} settled`);
      equal(`${who}: the first setting [u, v, z] that gives each word`, Object.fromEntries(entropy.first(arm)), JSON.parse(f.first));
    }

    // check.py on the settled words
    const result = entropy.portable(entropy.analyze(docs, books ?? archived())), value = plain(result);
    record('entropy, the result', entropy.text(result), fix.results);
    equal('entropy: every number of check.analyze: two replies, three replies with their four recorded checks each, the shared slots of the five archived books', value, fix.results.value);
    expect(`entropy: ${count(value.complete_runs)} complete runs; in each of the five archived books homes 0 and 1 share 10 and 8 reply slots with the other seals, and every home 8, 9 or 10 (test_entropy.py)`,
      value.complete_runs === 8640 && [...docs.values()].reduce((sum, doc) => sum + doc.words.length, 0) === 8640 && value.seals.every((run) => {
        const middle = run.n === 20 ? 12 : 40, outside = (run.n - middle) / 2;
        return same(run.slots, [10, 8]) && Object.keys(run.hist).length === 3 && run.hist['8'] === outside && run.hist['9'] === middle && run.hist['10'] === outside;
      }));
    expect('entropy: two replies, the entropy slope is negative for the subset parities and positive for equality alone; three replies, it is ln 2/√5 for A and k and 2 ln((1 + √5)/2) for A alone (test_entropy.py)',
      value.pairs.equal_only.H_slope > 0 && value.pairs.subset_parity.H_slope < 0 && Math.abs(value.triples.projections.A.H_slope - python.log(2) / root5) < 1e-11
      && Math.abs(value.triples.no_count_entropy_slope - 2 * python.log((1 + root5) / 2)) < 1e-11);

    // gravity.py on the receipts of the settled books
    const other = { janus: entropy.contrast(receipts, tables), external: entropy.comparison(hierarchy.compare()) }, g = plain(other);
    record('entropy, the contrast', entropy.text(other), fix.gravity);
    equal('entropy: every number of entropy/gravity.py: the entropy of each kind of record against the correlation of the two openings (contrast), and its external comparison (comparison)', g, fix.gravity.value);
    expect('entropy: that entropy changes only where a record fixes both A and B: slope 0 for A, B and BC, ln 3/2 for AB and ABC; with the other conditions of the law\'s test (test_entropy.py)',
      ['A', 'B', 'BC'].every((key) => g.janus[key].entropy_slope === 0) && ['AB', 'ABC'].every((key) => Math.abs(g.janus[key].entropy_slope - python.log(3) / 2) < 1e-11)
      && Object.entries(g.external).every(([key, x]) => Math.abs(x - fix.gravity.value.external[key]) < 1e-12 * Math.abs(x)) && g.external.relative_difference_ppm > -95 && g.external.relative_difference_ppm < -94);

    // the logarithms the two scripts take
    const logs = [...JSON.parse(fix.logarithms.log).map((row) => ['log', ...row]), ...JSON.parse(fix.logarithms.log2).map((row) => ['log2', ...row])];
    const apart = (list) => list.length ? `${list.length} differ, the first at ${list[0][0]}(${list[0][1]})` : '';
    const mine = logs.filter(([name, x, , nearest]) => !Object.is(python[name](x), nearest));
    expect(`entropy: at each of the ${logs.length} arguments at which check.py and gravity.py take a logarithm, the readers return the double nearest to it, worked out with integers (python.log, python.log2)`, logs.length === fix.logarithms.arguments && !mine.length, apart(mine));
    const theirs = logs.filter(([, , returned, nearest]) => returned !== nearest);
    expect('entropy: Python\'s math.log and math.log2 returned that same double at every one of them when the fixture was written', !theirs.length && !fix.logarithms.off.length, apart(theirs));
    const engine = logs.filter(([name, x, , nearest]) => Math[name](x) !== nearest);
    say(`note     entropy: Math.log and Math.log2 of this JavaScript engine differ from the nearest double at ${engine.length} of those ${logs.length} arguments; the readers do not use them`);

    // the selection of the law's test, in the two other schedules
    const t = fix.tests.other_schedules;
    let again = 0, firstOff = '';
    for (const { arm, poles: [u, v, z], word } of t.selection) {
      for (const order of t.orders) {
        const got = entropy.word(entropy.triple(law.run(0, entropy.start(arm, u, v, z), order)));
        again++;
        if (!firstOff && (got !== word || docs.get(arm).words[144 * u + 12 * v + z] !== word)) firstOff = `openings ${arm}, poles ${u}, ${v}, ${z}, schedule ${order}: ${got} here, ${word} in the law`;
      }
    }
    screens += again;
    expect(`entropy: ${again} further screens, the settings ${[...new Set(t.selection.map((s) => `(${s.poles.join(', ')})`))].join(', ')} of every pair of openings in schedules ${t.orders.join(' and ')}, give the words of schedule 2 (test_entropy.py)`,
      again === t.selection.length * t.orders.length && !firstOff && fix.tests.passed.length === 3, firstOff);

    // the one preparation the player settles on its screen
    const s = fix.shown, plan = entropy.shown();
    const run = law.replay(settle(0, 321, { prepare: plan.tape }), 2), pages = entropy.triple(run);
    screens++;
    expect(`entropy: the preparation the player shows, seed 321 with homes 0 and 1 opening on 0 and asked 1, 1 and 0, is the law's run of the openings ${s.arm} with the three poles as the seed draws them (digest ${s.digest.slice(0, 16)}…)`,
      plan.arm === s.arm && same(plan.poles, s.poles) && run.digest === s.digest, run.digest);
    equal(`entropy: its pages A, B and C, its word ${s.word} at setting ${plan.setting + 1} of ${count(docs.get(s.arm).words.length)}, and version 9 as the last of every home`,
      [pages, entropy.word(pages), docs.get(s.arm).words[plan.setting], [...new Set(run.clocks.map((c) => c.at(-1)))]], [s.pages, s.word, s.word, s.last_versions]);

    // what the player's view shows, worked out without a screen
    const view = entropy.study(), settled = entropy.study(docs), shownOf = (x) => JSON.stringify([x.runs, x.groups, x.pairs, x.three, x.ceiling, plain(entropy.portable(x.triples))]);
    expect('entropy: the numbers of the player\'s view are the same from the words worked out without a screen and from the words of the settled screens', shownOf(view) === shownOf(settled));
    equal('entropy: the view\'s three replies are the record\'s: the four groups, both summaries with entropy, openness, slopes and recorded checks', plain(entropy.portable(view.triples)), fix.results.value.triples);
    equal('entropy: the view\'s two replies are the record\'s: subset parities and equality alone, with entropy, openness and slopes to 12 digits',
      Object.fromEntries(['subset_parity', 'equal_only'].map((name) => [name, Object.fromEntries(['labels', 'H', 'openness', 'H_slope', 'openness_slope'].map((key) => [key, key === 'labels' ? view.pairs[name][key] : python.round(view.pairs[name][key], 12)]))])),
      Object.fromEntries(['subset_parity', 'equal_only'].map((name) => [name, Object.fromEntries(['labels', 'H', 'openness', 'H_slope', 'openness_slope'].map((key) => [key, fix.results.value.pairs[name][key]]))])));
    const both = view.pairs.parity_and_B;
    expect('entropy: the view\'s third summary of two replies, the parities with B: 16 labels with one completion each, entropy ln 16, openness 0, both slopes 0; the completions of the other two are one 4 and six 2, and 4 and 12',
      both.labels === 16 && both.completions.length === 16 && both.completions.every((d) => d === 1) && both.H === python.log(16) && both.openness === 0 && both.H_slope === 0 && both.openness_slope === 0
      && same(view.pairs.subset_parity.completions, [2, 2, 2, 2, 2, 2, 4]) && same(view.pairs.equal_only.completions, [4, 12]));
    const a = entropy.A, b = entropy.B;
    equal('entropy: the view\'s reference, the 64 words of the openings 00 by k: 8, 24, 24, 8 words of probability (5 + 2√5)/200, (5 + √5)/400, (5 − √5)/400, (5 − 2√5)/200 each',
      view.groups.map((x) => [x.k, x.words, x.each, x.group]), [[0, 8, [5, 2, 200], [5, 2, 25]], [1, 24, [5, 1, 400], [15, 3, 50]], [2, 24, [5, -1, 400], [15, -3, 50]], [3, 8, [5, -2, 200], [5, -2, 25]]]);
    expect('entropy: those probabilities are a³⁻ᵏ bᵏ/8 with a = (1 + 1/√5)/2 and b = 1 − a, the groups hold a³, 3a²b, 3ab², b³, and their sizes are the record\'s',
      view.groups.every((x) => Math.abs(x.each_value - a ** (3 - x.k) * b ** x.k / 8) < 1e-16 && Math.abs(x.group_value - [1, 3, 3, 1][x.k] * a ** (3 - x.k) * b ** x.k) < 1e-15 && fix.results.value.triples.sector_sizes[x.k] === x.words)
      && Math.abs(view.groups.reduce((sum, x) => sum + x.group_value, 0) - 1) < 1e-15);
    const top = view.ceiling;
    expect(`entropy: at the reference both summaries of three replies have H + Ω = ln(8/a³) + β·⟨k⟩ = ${top.value.toFixed(6)}, with β = ln(a/b) and ⟨k⟩ = 3b: the ceiling at that mean of k, below ln 64 = ${top.uniform.toFixed(6)}; on the curves of both the two changes never add up to more than zero`,
      ['A', 'B'].every((site) => Math.abs(view.triples.projections[site].H.value + view.triples.projections[site].openness.value - top.value) < 1e-12 && view.three[site].curve.every((c) => c.dH + c.dOmega <= 0))
      && Math.abs(top.beta - python.log(a / b)) < 1e-15 && Math.abs(top.mean_k - 3 * b) < 1e-15 && top.value < top.uniform);
    for (const site of ['A', 'B']) {
      const curve = view.three[site].curve, recorded = fix.results.value.triples.projections[site].checks;
      const at = (parameter) => curve.find((c) => c.t === parameter);
      expect(`entropy: the view's curves of the summary ${site} and k: ${curve.length} values of t from ${curve[0].t} to ${curve.at(-1).t}; at the four recorded values they are the record's changes to 12 digits, and everywhere the two changes add up to minus the divergence`,
        curve.length === 199 && curve.every((c) => Math.abs(c.dH + c.dOmega + c.KL) < 1e-12 && c.KL >= 0)
        && recorded.every((c) => at(c.parameter) && python.round(at(c.parameter).dH, 12) === c.dH && python.round(at(c.parameter).dOmega, 12) === c.dOmega && python.round(at(c.parameter).KL, 12) === c.KL)
        && same(view.three[site].completions, [4, 4, 4, 4, 4, 4, 4, 4, 8, 8, 8, 8]));
    }
    say(`entropy: ${total - before[0] - (failed - before[1])} of ${total - before[0]} comparisons equal · ${count(screens)} screens settled by the kernel · ${((performance.now() - began) / 1000).toFixed(1)} s`);
  });

  // ---- hierarchy/triple.py, angles.py, operators.py, encodings.py: every screen of the two studies, settled again
  guarded('angles', () => {
    const fix = fixture('angles'), began = performance.now(), before = [total, failed];
    const count = (n) => n.toLocaleString('en-US');
    let screens = 0;
    // Every settled screen of an experiment: its digest, and the three pages of every home in
    // the last book of home 19 against the pages worked out from that home's own input.
    const watch = () => {
      const seen = { screens: 0, homes: 0, differ: 0, first: '', digests: [] };
      seen.each = (poles, run, start) => {
        seen.screens++;
        seen.digests.push(run.digest);
        const last = new Set(run.books[19].at(-1));
        start.forEach((input, h) => {
          seen.homes++;
          if (last.has(h) && same(law.replies(input), run.seals[h][0])) return;
          seen.differ++;
          seen.first ||= `poles ${poles.join(', ')}, home ${h}`;
        });
      };
      return seen;
    };
    const direct = (who, seen, f) => expect(`${who}: the three pages of every home, worked out from its own input by the law's response (law.reports, law.compare, law.pole), are the pages under its seal in the last book of home 19 on all ${count(seen.screens)} screens (${count(seen.homes)} homes compared; the law's Python finds the same)`,
      seen.differ === 0 && seen.homes === f.homes_compared && f.direct_equal === true, seen.first);
    const digests = (who, seen, f) => expect(`${who}: each of them is the screen the law's Python settled: SHA-256 over the ${count(seen.screens)} digests of pages, seals and collections, one after another (network.digest)`, sha256Text(seen.digests.join('')) === f.digests_sha256);

    // triple.py: three pages of home 0
    const arms = new Map();
    for (const arm of triple.ARMS) {
      const f = fix.arms[arm], who = `angles, home 0 asked ${triple.REQUESTS[arm].join(', ')}`;
      const seen = watch(), out = triple.experiment(arm, { each: seen.each });
      arms.set(arm, out);
      screens += seen.screens;
      record(who, triple.text(out), f);
      expect(`${who}: ${count(f.settlements)} screens settled by the kernel, one per setting of its three poles; on each, home 19 ends at its version 9 with 20 seals and every last book holds the same seal of home 0 (every check of triple.experiment)`, seen.screens === f.settlements && out.runs === f.settlements);
      digests(who, seen, f);
      equal(`${who}: ${out.different_journals} different three-page records, ${out.paired_tapes} tapes with a mixed verdict word, ${out.tapes_by_distinct.get(1) ?? 0} tapes with three different pairs, their mass, the eight moments and the example, as triple.experiment returns them`, plain(out), f.value);
      direct(who, seen, f);
      expect(`${who}: the same record from those pages alone, with no screen settled`, triple.text(triple.experiment(arm, { direct: true })) === triple.text(out));
    }

    // angles.py: the questions a, a, b of every home
    const rows = [];
    for (const block of [0, 1]) {
      const f = fix.blocks[block], who = `angles, block ${block}`;
      const seen = watch(), out = angles.experiment(block, { each: seen.each });
      rows.push(...out);
      screens += seen.screens;
      record(who, angles.text(out), f);
      expect(`${who}: ${count(f.settlements)} screens settled by the kernel, one per pole triple, every home asked a, a, b of its pair; on each, home 19 ends at its version 9 and every last book holds the same 20 seals (every check of angles.experiment)`, seen.screens === f.settlements);
      digests(who, seen, f);
      equal(`${who}: per ordered pair of questions the tapes with the mark, their mass and the reading 1 − 4·mass, as angles.experiment writes them`, out, f.rows);
      direct(who, seen, f);
      expect(`${who}: the same rows from those pages alone, with no screen settled`, angles.text(angles.experiment(block, { direct: true })) === angles.text(out));
    }
    equal('angles: on the 40 rows the table of the six questions is symmetric with unit diagonal and its square is twice the table; with equal tape counts it is not; only then the chart of the ports gives the same cosines (every check of angles.check, and the two lines it prints)', angles.check(rows), fix.check.lines);

    // operators.py and encodings.py: algebra, no screen
    const lifts = operators.enumerate_lifts(), recodings = encodings.count();
    record('angles, the operator counts', operators.text(lifts), fix.operators);
    equal(`angles: the invertible maps of each of the seven fixed spaces, ${lifts.unrestricted.join(', ')}; those that read the first pair before the second, one bit of it, or its verdict alone; the witnesses; the 24 permutations of the entries (operators.enumerate_lifts)`, lifts, fix.operators.value);
    record('angles, the recodings', encodings.text(recodings), fix.encodings);
    equal(`angles: of 2,520 ordered triples, ${recodings.verdict.each_target} leave every target a map that reads the verdict alone and ${recodings.verdict.jointly_independent} leave seven independent ones (encodings.count)`, recodings, fix.encodings.value);

    // the law's own tests of these records, made again on the settled screens
    const oblique = arms.get('oblique'), aligned = arms.get('aligned');
    const bySummary = new Map();
    let agree = true;
    for (const a of [0, 1, 2, 3]) for (const b of [0, 1, 2, 3]) for (const c of [0, 1, 2, 3]) {
      const summary = Number(hierarchy.inside(a, 2) ^ hierarchy.inside(b, 2) ^ hierarchy.inside(c, 2)), reading = [a ^ b ^ c, Number(new Set([a, b, c]).size === 3)];
      if (!bySummary.has(summary)) bySummary.set(summary, reading);
      agree &&= same(bySummary.get(summary), reading);
    }
    expect('angles: over all 64 triples of pair types, the XOR of the three membership words fixes the net type and the mark and takes 8 values; these are the record\'s; the mass is (41600 + 3200√5)/64000 without the mark and (22400 − 3200√5)/64000 with it; at every mixed verdict word the mark is fair; with the requests 0, 0, 0 no tape has it (test_hierarchy.py)',
      agree && bySummary.size === 8 && new Set([...bySummary.values()].map(String)).size === 8
      && same([...bySummary].map(([s, [z, d]]) => [z, d, s]).sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]), oblique.net_distinct_summary)
      && same(['a0', 'b0', 'a1', 'b1'].map((key) => oblique.total.get(key)), [41600, 3200, 22400, -3200]) && oblique.total.size === 4 && same(oblique.histogram_moments[3], [12800, 0])
      && [...oblique.by_verdict_and_net].every(([key, mass]) => new Set(key.slice(0, 3)).size === 1 || (mass.get('a0') === mass.get('a1') && mass.get('b0') === mass.get('b1')))
      && same([...aligned.total], [['a0', 64000], ['b0', 0]]));
    const example = oblique.example;
    let twice = example !== null && same(example.types.map((row) => new Set(row).size), [2, 3]);
    for (const [k, poles] of (example?.poles ?? []).entries()) {
      const run = law.run(0, triple.start('oblique', poles), 2), reports = run.seals[0][0];
      screens++;
      twice &&= run.clocks[19].at(-1) === 9 && run.books[19].at(-1).includes(0) && same(reports.map(([x, , y]) => 2 * (x < 0) + (y < 0)), example.types[k])
        && reports.map((r) => (r[3] === 1 ? '+' : '-')).join('') === example.verdicts && example.types[k].reduce((a, b) => a ^ b) === example.net;
    }
    expect(`angles: the two pole triples of the record's example, (${(example?.poles ?? []).map((p) => p.join(', ')).join(') and (')}), settled once more: the same verdicts ${example?.verdicts} and the same net type, two different pairs in one and three in the other (test_hierarchy.py)`,
      twice && fix.tests.passed.length === 4);

    // the one preparation of each block that the player settles on its screen
    for (const block of [0, 1]) {
      const s = fix.shown[block], plan = angles.shown(block), who = `angles, block ${block}`;
      const run = law.replay(settle(0, 321, { prepare: plan.tape }), 2), again = law.run(0, angles.start(block, plan.poles), 2);
      screens += 2;
      expect(`${who}: the preparation the player shows, seed 321 with every home asked a, a, b of its pair and the pole triple (${plan.poles.join(', ')}) for all, is the law's run of the block at setting ${plan.setting + 1} of 1,728 (digest ${s.digest.slice(0, 16)}…), as a prepared tape of the kernel and as an opening of law.run`,
        same(plan.poles, s.poles) && plan.setting === s.setting && same(plan.pairs, s.pairs) && run.digest === s.digest && again.digest === s.digest && same((run.prepared ?? []).map((p) => p.home), run.seals.map((_, h) => h)), run.digest);
      equal(`${who}: on it the pages of every home, version 9 as the last of every home, and those pages worked out from each home's own input`,
        [run.seals.map((seal) => seal[0]), [...new Set(run.clocks.map((c) => c.at(-1)))], angles.start(block, plan.poles).map((input) => law.replies(input))], [JSON.parse(s.pages), s.last_versions, JSON.parse(s.pages)]);
      const held = (h) => run.clocks[h].filter((v) => v >= 4).map((v) => angles.held(run, h, v).map((r) => [r.author, r.version, r.a, r.b, r.mark]));
      expect(`${who}: what each of the 20 homes reads at each of its versions 4 to 9: per seal it holds the author, the version at which the seal came, the two questions and the mark (angles.read)`, sha(run.seals.map((_, h) => held(h))) === s.held_sha256);
      equal(`${who}: those rows for home 19, which holds ${held(19).map((r) => r.length).join(', ')} seals at its versions 4 to 9, and for home 7`, [held(19), held(7)], [JSON.parse(s.held_by_19), JSON.parse(s.held_by_7)]);
      const last = angles.held(run, 19, 9);
      expect(`${who}: at its version 9 home 19 reads the mark of homes 0 to 19 as ${s.marks}: ${s.marked} of 20 authors have three different pairs, and the three pairs shown are those of the pages`,
        last.map((r) => r.mark).join('') === s.marks && last.filter((r) => r.mark).length === s.marked && s.direct_equal === true
        && last.every((r) => same(r.pairs, run.seals[r.author][0].map(([x, , y]) => [x, y])) && r.mark === Number(new Set(r.pairs.map(String)).size === 3)));
    }

    // what the player's view shows, worked out without a screen
    const view = angles.study(), settled = angles.study({ rows, arms });
    const shownOf = (x) => JSON.stringify([x.runs, x.pairs, x.axes, x.relations, x.gram, x.cosines, x.control, x.checks, x.prepared, x.lines]);
    expect('angles: the numbers of the player\'s view are the same from the pages worked out without a screen and from the settled screens', shownOf(view) === shownOf(settled));
    equal(`angles: the view's table by the relation of the two questions: ${view.relations.map((r) => `${r.pairs} pairs ${r.relation}`).join(', ')}; the probability of the mark 0, (5 − √5)/20, (5 + √5)/20, 1/2; the cosine 1, √5/5, −√5/5, −1; with equal weight per tape 1, 1/3, −1/3, −1`,
      [view.runs, view.pairs, view.axes, view.relations], [fix.study.runs, fix.study.pairs, fix.study.axes, fix.study.relations]);
    equal('angles: the view\'s table of the cosines of the six questions over 64000, and the table with equal weight per tape over 1728', [view.gram, view.control], [fix.study.gram, fix.study.control]);
    equal(`angles: what the view says of the two tables, in exact arithmetic here and with fractions in the fixture: the cosines symmetric with unit diagonal, their square twice the table, trace ${view.checks.trace[0]}, rank ${view.checks.rank}; the control with the same signs, its square not twice the table (first entry ${view.checks.control_square_corner[0]}/${view.checks.control_square_corner[2]} against 2), rank ${view.checks.control_rank}, equal to I + (√5/3)(G − I)`,
      view.checks, fix.study.checks);
    expect('angles: the cosines the view writes as numbers are those values, and 1 − 4·probability in each row', view.cosines.every((row, i) => row.every((x, j) => x === (view.gram[i][j][0] + Math.sqrt(5) * view.gram[i][j][1]) / 64000))
      && view.relations.every((r) => Math.abs(1 - 4 * r.probability_value - r.cosine_value) < 1e-15));
    equal(`angles: the view's prepared check of three pages of home 0: ${view.prepared.map((p) => `requests ${p.requests.join(', ')}: ${p.records} records, ${p.mixed} mixed tapes, ${p.marked} with the mark`).join('; ')}; probability (7 − √5)/20 and 0`, view.prepared, fix.study.prepared);
    say(`angles: ${total - before[0] - (failed - before[1])} of ${total - before[0]} comparisons equal · ${count(screens)} screens settled by the kernel · ${((performance.now() - began) / 1000).toFixed(1)} s`);
  });

  // ---- survey/collect.py, audit.py, fisher.py, tensor.py, interval.py, ceiling.py: every screen of the study, settled again
  guarded('survey', () => {
    const fix = fixture('survey'), began = performance.now(), before = [total, failed];
    const count = (n) => n.toLocaleString('en-US'), F = python.fraction;
    const parse = (text) => {
      const [n, d = '1'] = text.split('/');
      return F(BigInt(n), BigInt(d));
    };
    // The book of a home as the law holds it, origin -> seal; r counts its collections, −1 is the last.
    const bookAt = (run, h, r) => new Map(run.books[h].at(r).map((i) => [i, run.seals[i]]));
    let screens = 0;
    // Every settled screen: its digest, and the three pages of every home in the last book of
    // home 19 against the pages worked out from that home's own input.
    const watch = () => {
      const seen = { screens: 0, homes: 0, differ: 0, first: '', digests: [] };
      seen.each = (preparation, run, start) => {
        seen.screens++;
        seen.digests.push(run.digest);
        const last = new Set(run.books[19].at(-1));
        start.forEach((input, h) => {
          seen.homes++;
          if (last.has(h) && same(law.replies(input), run.seals[h][0])) return;
          seen.differ++;
          seen.first ||= `preparation ${preparation.join(', ')}, home ${h}`;
        });
      };
      return seen;
    };
    const direct = (who, seen, f) => expect(`${who}: the three pages of every home, worked out from its own input by the law's response (law.reports, law.compare, law.pole), are the pages under its seal in the last book of home 19 on all ${count(seen.screens)} screens (${count(seen.homes)} homes compared; the law's Python finds the same)`,
      seen.differ === 0 && seen.homes === f.homes_compared && f.direct_differs === 0 && f.direct_equal === true, seen.first);
    const digests = (who, seen, f) => expect(`${who}: each of them is the screen the law's Python settled: SHA-256 over the ${count(seen.screens)} digests of pages, seals and collections, one after another (network.digest)`,
      seen.screens === f.settlements && sha256Text(seen.digests.join('')) === f.digests_sha256);

    // collect.py: the first and the second reply of home 0 and of home 1
    const docs = new Map();
    for (const setting of survey.SETTINGS) {
      const f = fix.settings[setting], who = `survey, second requests ${setting[0]} and ${setting[1]}`;
      const seen = watch(), doc = survey.collect.run(setting, { each: seen.each });
      const { words, masks, ...head } = doc;
      docs.set(setting, doc);
      screens += seen.screens;
      record(`${who}, the words`, survey.receipt_text(doc), f);
      expect(`${who}: ${count(f.settlements)} screens settled by the kernel, one per pair of openings, pair of first poles and pair of second poles; on each, every home has the versions 1 to 9, every last book holds the same 20 seals, and each page a reader holds at one of its versions read is the page of the last book (every check of collect.run)`,
        seen.screens === f.settlements && words.length === f.settlements);
      digests(who, seen, f);
      equal(`${who}: screen, seed, schedule, the order of the preparations and the columns of a word as the record names them`, head, f.head);
      equal(`${who}: which of A, B, U and V the seals of a reader carry, the same on every screen: home 4 ${masks.get('4.5')} at its version 5 and ${masks.get('4.6')} from 6 on, home 12 ${masks.get('12.6')} at its version 6 and ${masks.get('12.7')} from 7 on, home 19 ${masks.get('19.9')} at its version 9 (collect.delivered)`,
        Object.fromEntries(masks), f.masks);
      expect(`${who}: ${f.different_words} different words of twelve signs, and the word of every preparation in the order of the preparations`, new Set(words).size === f.different_words && sha256Text(words.join('')) === f.words_sha256);
      direct(who, seen, f);
      expect(`${who}: the same record from the inputs of homes 0 and 1 alone, with no screen settled (survey.direct)`, survey.receipt_text(survey.direct(setting)) === survey.receipt_text(doc));
    }

    // audit.py on the settled words, with fisher.py, tensor.py, interval.py and ceiling.py
    const audited = performance.now(), result = survey.audit.analyze(docs), value = plain(result);
    say(`note     survey: the exact arithmetic of audit.analyze took ${((performance.now() - audited) / 1000).toFixed(1)} s here; the player's view reads its result from a file and does not repeat it`);
    record('survey, the result', survey.text(result), fix.results);
    equal('survey: every number of audit.analyze: the four channels with the digests of their records, the two transfers at one reference, the four curvature checks, the coefficients of the interval proof and the local ceiling with its example', value, fix.results.value);
    const site = readFileSync(join(root, fix.site.file), 'utf8');
    expect(`survey: ${fix.site.file}, the file the player's view reads, holds that text`, site === survey.text(result) && sha256Text(site) === fix.site.sha256);

    // test_survey_results, as it stands
    const close = (a, b) => a === b || Math.abs(a - b) <= Math.max(1e-13 * Math.max(Math.abs(a), Math.abs(b)), 1e-13);
    const alike = (a, b) => {
      if (a instanceof Float) return typeof b === 'number' && close(a.value, b);
      if (a instanceof Map) a = Object.fromEntries(a);
      if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => alike(x, b[i]));
      if (a !== null && typeof a === 'object') return b !== null && typeof b === 'object' && !Array.isArray(b) && same(Object.keys(a).sort(), Object.keys(b).sort()) && Object.keys(a).every((key) => alike(a[key], b[key]));
      return a === b;
    };
    const branch = value.local_ceiling, comparison = value.single_reference, [unit, ref, balanced, rare] = value.curvature_checks;
    expect('survey: the result against the record as the law\'s test compares them, every float within 1e-13 and everything else exactly; 9,216 complete runs; 18, 32 and 49 positive coefficients; 68 and 68 across the line; at the example every second derivative of the score is negative and the score is below that of the uniform preparation; the ratio of the two transfers is below 1 and the required ratio above it; the least common error is above 0.216; the area coefficient is negative at h = 1/6 and at h = 1/2 and positive at h = 1/100; the second derivative of the score is positive at z = 1/3 and above 3 at z = 1/2 (test_survey.py)',
      alike(result, fix.results.value) && value.complete_runs === 9216 && same(value.interval_proof.positive_coefficients, [18, 32, 49]) && same(branch.transverse_coefficients, [68, 68])
      && Math.max(...branch.example.score_hessian) < 0 && branch.example.score < branch.example.uniform_score && comparison.ratio < 1 && 1 < comparison.target && comparison.minimum_common_error > 0.216
      && ref.area_coefficient < 0 && 0 < rare.area_coefficient && unit.objective_second > 0 && ref.objective_second > 3 && balanced.area_coefficient < 0 && fix.tests.passed.includes('test_survey_results'));

    // test_tensor_and_symmetric_formula_agree, as it stands
    let agree = true, where = '';
    const hold = (ok, what) => {
      if (ok) return;
      agree = false;
      where ||= what;
    };
    for (const h of [F(1, 6), F(1, 2), F(1, 100), F(1)]) for (const z of [F(1, 2), F(1, 3)]) {
      const [r, dr, ddr] = survey.fisher.curvature(h, z), at = `h = ${h}, z = ${z}`;
      const full = survey.tensor.full([0, 0, z], [0, 0, 1], h), quadratic = survey.tensor.quadratic([0, 0, z], [0, 0, 1], h);
      hold(full.length === 2 && full[0].eq(r) && full[1].eq(dr), `tensor.full at ${at}`);
      hold(quadratic.length === 3 && quadratic[0].eq(r) && quadratic[1].eq(dr) && quadratic[2].eq(ddr), `tensor.quadratic at ${at}`);
      if (h.eq(1)) hold(r.eq(F(3, 2)) && dr.eq(0) && ddr.eq(0), `the constant scalar at ${at}`);
    }
    const origin = survey.fisher.curvature(F(1, 6), 0);
    hold(origin[0].eq(F(3, 2)) && origin[1].eq(0) && origin[2].eq(F(-592, 1125)), 'fisher.curvature at z = 0');
    for (const [point, axis] of [[[F(2, 5), 0, 0], [1, 0, 0]], [[0, F(1, 2), 0], [0, 1, 0]]]) {
      const [r, dr] = survey.tensor.full(point, axis);
      hold(r.eq(F(3, 2)) && dr.eq(0), `tensor.full at the point ${point.join(', ')}`);
    }
    expect('survey: at h = 1/6, 1/2, 1/100 and 1 and at z = 1/2 and 1/3, the contraction of the full tensor and its contraction through second order give the scalar and the derivatives of the symmetric formula, as Fractions; at h = 1 they are 3/2, 0 and 0; at h = 1/6 and z = 0 they are 3/2, 0 and −592/1125; off the line, along x at x = 2/5 and along y at y = 1/2, the scalar is 3/2 and its first derivative 0 (test_survey.py)',
      agree && fix.tests.passed.includes('test_tensor_and_symmetric_formula_agree'), where);
    const curved = fix.exact.curvature.map(({ h, z }) => {
      const [r, dr, ddr, metric] = survey.fisher.curvature(parse(h), parse(z));
      return { h, z, scalar: String(r), first: String(dr), second: String(ddr), metric: metric.map(String) };
    });
    equal(`survey: the scalar, its two derivatives along z and the three diagonal entries of the metric at ${curved.length} points of the symmetric line, as Fractions in lowest terms (fisher.curvature)`, curved, fix.exact.curvature);
    const [numerator, denominator] = survey.interval.rational(survey.ceiling.H), clearing = survey.ceiling.denominator();
    expect(`survey: the ${numerator.length} and ${denominator.length} coefficients of the two polynomials whose quotient is the scalar at h = 1/6 (interval.rational), and the ${clearing.length} of the polynomial that clears the denominators across the line (ceiling.denominator), as Fractions`,
      JSON.stringify(numerator.c.map(String)) === fix.exact.rational.numerator && JSON.stringify(denominator.c.map(String)) === fix.exact.rational.denominator && JSON.stringify(clearing.c.map(String)) === fix.exact.denominator);

    // the inverse hyperbolic tangents and the logarithms the files take
    const taken = [...JSON.parse(fix.functions.atanh).map((row) => ['atanh', ...row]), ...JSON.parse(fix.functions.log).map((row) => ['log', ...row])];
    const apart = (list) => (list.length ? `${list.length} differ, the first at ${list[0][0]}(${list[0][1]})` : '');
    const mine = taken.filter(([name, x, , nearest]) => !Object.is(python[name](x), nearest));
    expect(`survey: at each of the ${taken.length} arguments at which the files of survey/ take an inverse hyperbolic tangent or a logarithm, the readers return the double nearest to it, worked out with integers (python.atanh, python.log)`, taken.length === fix.functions.arguments && !mine.length, apart(mine));
    const theirs = taken.filter(([, , returned, nearest]) => returned !== nearest);
    expect('survey: Python\'s math.atanh and math.log returned that same double at every one of them when the fixture was written', !theirs.length && !fix.functions.off.length, apart(theirs));
    const engine = taken.filter(([name, x, , nearest]) => Math[name](x) !== nearest);
    say(`note     survey: Math.atanh and Math.log of this JavaScript engine differ from the nearest double at ${engine.length} of those ${taken.length} arguments${engine.length ? ` (${engine.map(([name, x]) => `${name} of ${x}`).join(', ')})` : ''}; the readers do not use them`);

    // test_later_replies_in_other_schedules, as it stands
    const t = fix.tests.other_schedules, other = watch();
    let selected = 0, off = '';
    for (const setting of survey.SETTINGS) {
      const words = docs.get(setting).words, [q, r] = [...setting].map(Number);
      survey.ARMS.forEach((arm, i) => {
        for (const order of [0, 1]) {
          const f = 1 + (i % 2), g = 1 + Math.floor(i / 2), [u, v] = order ? [11, 4] : [0, 1], preparation = [arm, f, g, u, v];
          const start = survey.start(setting, preparation), run = law.run(0, start, order), s = t.selection[selected++];
          other.each(preparation, run, start);
          const final = bookAt(run, 19, -1);
          const pages = [final.get(0)[0][0], final.get(1)[0][0], final.get(0)[0][1], final.get(1)[0][1]];
          const word = survey.word(pages), idx = survey.place(preparation);
          const ok = run.books.every((book) => book.at(-1).length === final.size && book.at(-1).every((j) => final.has(j))) && same(pages.map((p) => p[1]), [1, 1, q, r])
            && [[4, 5], [12, 6]].every(([h, first]) => run.clocks[h][first - 1] === first && same(survey.collect.delivered(bookAt(run, h, first - 4)), [...pages.slice(0, 3), null]) && same(survey.collect.delivered(bookAt(run, h, first - 3)), pages))
            && words[idx] === word
            && s !== undefined && s.setting === setting && s.arm === arm && s.order === order && same(s.poles, [f, g, u, v]) && s.place === idx && s.word === word;
          if (!ok) off ||= `second requests ${setting}, openings ${arm}, schedule ${order}: the word ${word} here`;
        }
      });
    }
    screens += other.screens;
    const others = 'survey, the two other schedules';
    expect(`${others}: ${count(other.screens)} further screens, one preparation of every setting and pair of openings in each of the schedules ${t.orders.join(' and ')}; on each, every last book is that of home 19, homes 4 and 12 hold A, B and U at their versions 5 and 6 and all four pages one version later, and the word is the record's word of schedule 2 (test_survey.py)`,
      other.screens === t.settlements && selected === t.selection.length && !off && fix.tests.passed.includes('test_later_replies_in_other_schedules'), off);
    digests(others, other, t);
    direct(others, other, t);

    // the one preparation of each setting that the player settles on its screen
    let near = null;
    for (const setting of survey.SETTINGS) {
      const s = fix.shown[setting], plan = survey.shown(setting), who = `survey, second requests ${setting[0]} and ${setting[1]}`;
      const run = law.replay(settle(0, 321, { prepare: plan.tape }), 2), begin = survey.start(setting, plan.preparation), again = law.run(0, begin, 2);
      screens += 2;
      near = run.near.map((row) => [...row]);
      expect(`${who}: the preparation the player shows, seed 321 with homes 0 and 1 opening on 1 and 2, both asked 1 with the pole 1 and then ${setting[0]} and ${setting[1]} with the poles the seed draws, is the law's run at preparation ${count(plan.place + 1)} of ${count(docs.get(setting).words.length)} (digest ${s.digest.slice(0, 16)}…), as a prepared tape of the kernel and as an opening of law.run`,
        same(plan.preparation, s.preparation) && plan.place === s.place && run.digest === s.digest && again.digest === s.digest && same((run.prepared ?? []).map((p) => p.home), [0, 1]), run.digest);
      const pages = survey.collect.delivered(bookAt(run, 19, -1));
      equal(`${who}: its pages A, B, U and V, its word ${s.word}, the homes the four replies go to, version 9 as the last of every home, and the same four pages from the inputs of homes 0 and 1 alone (survey.pages)`,
        [pages, survey.word(pages), docs.get(setting).words[plan.place], [near[0][0], near[1][0], near[0][1], near[1][1]], [...new Set(run.clocks.map((c) => c.at(-1)))], survey.pages(begin)],
        [s.pages, s.word, s.word, s.to, s.last_versions, s.pages]);
      let whole = true;
      const held = run.clocks.map((clock, h) => clock.map((version) => {
        const items = survey.held(run, h, version);
        whole &&= items.every((p, i) => p === null || same(p, pages[i]));
        return items.map((p, i) => (p ? survey.NAMES[i] : '')).join('') || '-';
      }).join(' '));
      equal(`${who}: which of the four pages the records of each of the 20 homes hold at each of its versions 1 to 9, its own replies up to version 3 and then what its seals carry (survey.held); home 4: ${held[4]}`, [held, whole], [s.held, true]);
    }
    equal('survey: the contacts of the 20 homes, which the law\'s collector takes from the screen to name the author of a reply that another seal carries', near, fix.contacts);

    // what the player's view shows, worked out without a screen
    const view = survey.study(), settled = survey.study(docs), rowOf = (p) => [p.z, p.H, p.R, p.F];
    expect('survey: the numbers of the player\'s view are the same from the pages worked out without a screen and from the settled screens', JSON.stringify(view) === JSON.stringify(settled));
    equal(`survey: the view's table of the settings: ${view.settings.map((x) => `requests ${x.requests.join(' and ')}, ${x.words_per_arm} words per pair of openings`).join('; ')}; the mean of the product of a first verdict and the later verdict of its author, 1 at the request 1 and √5/5 at the request 0; the mean of the product of the four verdicts; and the means of u·v, of u and of v over matching and over mismatching openings`,
      [view.runs, view.settings], [fix.study.runs, fix.study.settings]);
    const oblique = view.settings[0], zero = [0, 0, 1];
    expect('survey: at two requests 0 the mean of u·v is 1/5 over matching and −1/5 over mismatching openings, a difference of 2/5, and the means of u and of v alone are 0 in both',
      same(oblique.requests, [0, 0]) && same(oblique.uv.match, [1, 0, 5]) && same(oblique.uv.mismatch, [-1, 0, 5]) && [oblique.u, oblique.v].every((x) => same(x.match, zero) && same(x.mismatch, zero)));
    equal('survey: what the view says each reader holds is what the four records name', Object.fromEntries(view.masks), fix.settings['00'].masks);
    const line = view.line, told = value.local_ceiling.example, coarse = JSON.parse(fix.study.line.coarse), points = JSON.parse(fix.study.line.points), peak = line.points.findIndex((p) => p.z === told.z);
    const sameRows = (mine, theirs) => mine.length === theirs.length && mine.every((p, i) => same(rowOf(p), theirs[i]));
    expect(`survey: the view's two charts of the leading model on the symmetric line at the gain of the record's example: ${line.coarse.length} values of z from ${line.coarse[0].z} to ${line.coarse.at(-1).z} and ${line.points.length} from ${line.points[0].z} to ${line.points.at(-1).z}, each with the entropy, the scalar and the score that the law's Python gives with fisher.curvature, bit for bit`,
      line.gain === fix.study.line.gain && same(rowOf(line.uniform), fix.study.line.uniform) && same(rowOf(line.maximum), fix.study.line.maximum) && sameRows(line.coarse, coarse) && sameRows(line.points, points)
      && same(rowOf(line.coarse[0]), rowOf(line.uniform)));
    const elsewhere = [...line.coarse.slice(1), ...line.points].map((p) => p.F);
    expect(`survey: on those charts the score at z = ${told.z} is the record's ${told.score}, above both of its neighbours; the score of the uniform preparation, at z = 0, is the record's ${told.uniform_score}, above every other value`,
      line.gain === told.gain && line.maximum.F === told.score && line.uniform.F === told.uniform_score && peak > 0 && peak < line.points.length - 1 && line.points[peak].F === told.score
      && line.points[peak].F > line.points[peak - 1].F && line.points[peak].F > line.points[peak + 1].F && line.uniform.F > Math.max(...elsewhere));
    equal('survey: the interval of z of the local ceiling and the z of its example, each with the probability (1 + z)/2 that the two first verdicts agree, and (1 + z/5)/2 for two later verdicts to the request 0 at the example', view.limits, fix.study.limits);
    expect('survey: that interval and that z are the record\'s', same(view.limits.z, value.local_ceiling.z) && view.limits.example.z === told.z);
    say(`survey: ${total - before[0] - (failed - before[1])} of ${total - before[0]} comparisons equal · ${count(screens)} screens settled by the kernel · ${((performance.now() - began) / 1000).toFixed(1)} s`);
  });

  // ---- modular/collect.py, reader.py: every screen of the five menus, settled again
  guarded('returns', () => {
    const fix = fixture('returns'), began = performance.now(), before = [total, failed];
    const count = (n) => n.toLocaleString('en-US'), F = python.fraction, near = returns.contacts();
    // The book of a home as the law holds it, origin -> seal; r counts its collections, −1 is the last.
    const bookAt = (run, h, r) => new Map(run.books[h].at(r).map((i) => [i, run.seals[i]]));
    let screens = 0;
    // Every settled screen: its digest; the three pages of every home in the last book of home
    // 19 against the pages worked out from that home's own input; and, in the book of every
    // home at each of its versions 4 to 9, what collect.read finds of the replies of home 0 and
    // every copy of them, one by one, against the pages worked out from the input of home 0.
    const watch = () => {
      const seen = { screens: 0, homes: 0, differ: 0, books: 0, apart: 0, copies: 0, unlike: 0, first: '', digests: [] };
      seen.each = (preparation, run, start) => {
        seen.screens++;
        seen.digests.push(run.digest);
        const last = new Set(run.books[19].at(-1)), mine = law.replies(start[0]);
        start.forEach((input, h) => {
          seen.homes++;
          if (last.has(h) && same(law.replies(input), run.seals[h][0])) return;
          seen.differ++;
          seen.first ||= `preparation ${preparation.join(', ')}, home ${h}`;
        });
        run.books.forEach((log, h) => log.forEach((origins, r) => {
          const where = `preparation ${preparation.join(', ')}, home ${h} at its version ${4 + r}`;
          const prefix = returns.collect.read(bookAt(run, h, r), near);
          seen.books++;
          if (!same(prefix, mine.slice(0, prefix.length))) {
            seen.apart++;
            seen.first ||= where;
          }
          for (const origin of origins) {
            const [own, heard] = run.seals[origin];
            for (const copy of [...(origin === 0 ? [own] : []), ...heard.filter((_, k) => near[origin][k] === 0)]) {
              seen.copies++;
              if (same(copy, mine.slice(0, copy.length))) continue;
              seen.unlike++;
              seen.first ||= `${where}, under the seal of home ${origin}`;
            }
          }
        }));
      };
      return seen;
    };
    const direct = (who, seen, f) => expect(`${who}: the three pages of every home, worked out from its own input by the law's response (law.reports, law.compare, law.pole), are the pages under its seal in the last book of home 19 on all ${count(seen.screens)} screens (${count(seen.homes)} homes compared; the law's Python finds the same)`,
      seen.differ === 0 && seen.homes === f.homes_compared && f.direct_differs === 0 && f.direct_equal === true, seen.first);
    const copies = (who, seen, f) => expect(`${who}: on each of those screens, in the book of every home at each of its versions 4 to 9, every delivered copy of the replies of home 0 (the pages under its own seal and the receipt under the seal of each of its contacts) is a start of the three pages worked out from the input of home 0 alone, and so is what collect.read returns (${count(seen.copies)} copies in ${count(seen.books)} books; the law's Python finds the same)`,
      seen.apart === 0 && seen.unlike === 0 && seen.books === f.books_compared && seen.copies === f.copies_compared && f.books_differ === 0 && f.copies_differ === 0, seen.first);
    const digests = (who, seen, f) => expect(`${who}: each of them is the screen the law's Python settled: SHA-256 over the ${count(seen.screens)} digests of pages, seals and collections, one after another (network.digest)`,
      seen.screens === f.settlements && sha256Text(seen.digests.join('')) === f.digests_sha256);

    // collect.py: the three pages of home 0 in the 1,728 preparations of each menu
    const docs = new Map();
    for (const menu of returns.MENUS) {
      const [first, last] = [...menu].map(Number), f = fix.menus[menu], who = `returns, questions ${first} first and ${last} last`;
      const seen = watch(), doc = returns.collect.run(last, first, { each: seen.each });
      const { words, prefix_lengths: lengths, ...head } = doc;
      docs.set(menu, doc);
      screens += seen.screens;
      record(`${who}, the words`, returns.receipt_text(doc), f);
      expect(`${who}: ${count(f.settlements)} screens settled by the kernel, one per second question of home 0, pole of its second reply and pole of its third; on each, every home has the versions 1 to 9, every last book holds the same 20 seals, the three pages of home 0 answer the questions ${first}, q and ${last}, and what a book holds of them is a start of the three (every check of collect.run)`,
        seen.screens === f.settlements && words.length === f.settlements);
      digests(who, seen, f);
      equal(`${who}: screen, seed, schedule, author, first page, last question, the order of the preparations, the columns of a word and the versions as the record names them`, head, f.head);
      equal(`${who}: how many pages of home 0 the book of each home holds at its versions 4 to 9, the same on every screen: home 5 ${lengths[5].join(', ')}; home 19 ${lengths[19].join(', ')} (prefix_lengths)`, lengths, f.prefix_lengths);
      expect(`${who}: the route that settles no screen takes that same table (returns.PREFIX_LENGTHS)`, same(lengths, returns.PREFIX_LENGTHS));
      expect(`${who}: ${f.different_words} different words of nine signs, and the word of every preparation in the order of the preparations`, new Set(words).size === f.different_words && sha256Text(words.join('')) === f.words_sha256);
      direct(who, seen, f);
      copies(who, seen, f);
      expect(`${who}: the same record from the input of home 0 alone, with no screen settled (returns.direct)`, returns.receipt_text(returns.direct(menu)) === returns.receipt_text(doc));
    }

    // reader.py on the settled words
    const result = returns.reader.analyze(docs), value = plain(result), sites = returns.logarithms();
    record('returns, the result', returns.text(result), fix.results);
    equal('returns: every number of reader.analyze: per menu the digest of its record, the number of words per sector of the two-page and of the three-page record, the probability per second question that the last decision differs from the first, its contrast with the law\'s pole weights and with equal weights, and the three derivatives of both records; for the two mixed menus the test with one final decision and the move of probability between the second questions that repeat the first and the last question', value, fix.results.value);

    // test_turn_surveys, as it stands
    const isclose = (a, b, rel, abs) => a === b || Math.abs(a - b) <= Math.max(rel * Math.max(Math.abs(a), Math.abs(b)), abs);
    const alike = (a, b) => {
      if (a instanceof Float) return typeof b === 'number' && isclose(a.value, b, 1e-12, 1e-12);
      if (a instanceof Map) a = Object.fromEntries(a);
      if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => alike(x, b[i]));
      if (a !== null && typeof a === 'object') return b !== null && typeof b === 'object' && !Array.isArray(b) && same(Object.keys(a).sort(), Object.keys(b).sort()) && Object.keys(a).every((key) => alike(a[key], b[key]));
      return a === b;
    };
    const menus = Object.entries(value.menus), mixed = menus.filter(([name]) => name[0] !== name[1]), repeats = menus.filter(([name]) => name[0] === name[1]);
    expect('returns: the result against the record as the law\'s test compares them, every float within 1e-12 and everything else exactly; 8,640 complete runs; home 5 holds two pages and then three, home 19 ends with three and three; every menu has 1,728 runs and 11 transfers; in the two mixed menus the change of the final mismatch is 0, the derivative of the full record is above 0.58 and the three derivatives of the three-page record under that move of probability are below 1e-12; in the three repeats the contrast is 2/5 and with equal weights 4/9 (test_turn_surveys of test_modular.py)',
      alike(result, fix.results.value) && value.complete_runs === 8640 && same(value.home5.slice(0, 2), [2, 3]) && same(value.home19.slice(-2), [3, 3])
      && menus.length === 5 && menus.every(([, d]) => d.directions === 11 && d.runs === 1728)
      && mixed.length === 2 && mixed.every(([, d]) => d.blind_transfer.final_mismatch === 0 && d.blind_transfer.derivatives[0] > 0.58 && Math.max(...d.relocation.full.map(Math.abs)) < 1e-12)
      && repeats.length === 3 && repeats.every(([, d]) => python.isclose(d.mismatch_contrast, 2 / 5) && python.isclose(d.uniform_poles_contrast, 4 / 9))
      && fix.tests.passed.includes('test_turn_surveys'));

    // test_direct_entropy_and_blind_prediction, as it stands
    let finite = true, largest = 0, gapAt = '';
    {
      const { real, load } = returns.reader, { log, sum } = python;
      for (const name of ['10', '15']) {
        const tables = load(name, docs.get(name))[0], back = [...name].map((q) => load(q + q, docs.get(q + q))[0]);
        const entropyOf = (t) => -sum([...t.values()].map(([, m]) => real(m) / 1600).filter((v) => v > 0).map((v) => v * log(v)));
        const miss = (t) => sum([...t.values()].filter(([[, last]]) => last.at(-1) < 0).map(([, m]) => real(m) / 1600));
        const eps = 1 / 40, ref = 1 / 12;
        const kl = sum([eps, -eps].map((s) => (ref + s) * log((ref + s) / ref)));
        if (!(kl > 0)) finite = false;
        for (let q = 0; q < 12; q++) {
          const r = (q + 1) % 12;
          const prediction = 2.5 * returns.reader.H * sum(back.map((a) => miss(a[r]) - miss(a[q])));
          const flat = sum(tables.map((t) => ref * entropyOf(t) - ref * log(ref)));
          let after = 0.0;
          tables.forEach((t, k) => {
            const weight = ref + eps * ((k === r) - (k === q));
            after += weight * (entropyOf(t) - log(weight));
          });
          const gap = Math.abs(after - flat - eps * prediction + kl);
          largest = Math.max(largest, gap);
          if (!(gap < 1e-12)) {
            finite = false;
            gapAt ||= `menu ${name}, from the second question ${q} to ${r}: ${gap}`;
          }
        }
      }
    }
    expect('returns: in the menus 10 and 15, moving the probability 1/40 of the second question from each port q to the next, starting from twelve equal probabilities: the entropy of the full record changes by 1/40 of 5h/2 times the change of the two return probabilities, less the relative entropy of the new distribution of the second question, within 1e-12 in all 24 moves and with no grouping by turns (test_direct_entropy_and_blind_prediction of test_modular.py)',
      finite && fix.tests.passed.includes('test_direct_entropy_and_blind_prediction'), gapAt);

    // the logarithms reader.py takes
    const taken = JSON.parse(fix.logarithms.log), far = (list) => (list.length ? `${list.length} differ, the first at log(${list[0][0]})` : '');
    expect(`returns: the reader takes a logarithm at the ${taken.length} arguments at which reader.py takes one, and at no other`, taken.length === fix.logarithms.arguments && same(sites, taken.map(([x]) => x)));
    const mine = taken.filter(([x, , nearest]) => !Object.is(python.log(x), nearest));
    expect('returns: at each of them the readers return the double nearest to the logarithm, worked out with integers (python.log)', !mine.length, far(mine));
    const theirs = taken.filter(([, returned, nearest]) => returned !== nearest);
    expect('returns: Python\'s math.log returned that same double at every one of them when the fixture was written', !theirs.length && !fix.logarithms.off.length, far(theirs));
    const engine = taken.filter(([x, , nearest]) => Math.log(x) !== nearest);
    say(`note     returns: Math.log of this JavaScript engine differs from the nearest double at ${engine.length} of those ${taken.length} arguments${engine.length ? ` (log of ${engine.map(([x]) => x).join(', ')})` : ''}; the readers do not use it`);

    // test_receipts_other_schedules, as it stands
    const t = fix.tests.other_schedules, other = watch();
    let selected = 0, off = '';
    for (const menu of returns.MENUS) for (const order of [0, 1]) for (const [q, u, v] of [[0, 2, 4], [7, 5, 11], [1, 8, 0]]) {
      const [e, f] = [...menu].map(Number), start = returns.start(e, f, [q, u, v]), run = law.run(0, start, order), s = t.selection[selected++];
      other.each([q, u, v], run, start);
      const final = bookAt(run, 19, -1).get(0)[0], word = returns.word(final), idx = q * 144 + u * 12 + v;
      const ok = same(returns.collect.read(bookAt(run, 5, 0), near), final.slice(0, 2)) && same(returns.collect.read(bookAt(run, 5, 1), near), final) && same(returns.collect.read(bookAt(run, 19, 4), near), final)
        && same(final.map((p) => p[1]), [e, q, f]) && docs.get(menu).words[idx] === word
        && s !== undefined && s.menu === menu && s.order === order && same(s.inputs, [q, u, v]) && s.place === idx && s.word === word;
      if (!ok) off ||= `questions ${e} and ${f}, preparation ${q}, ${u}, ${v}, schedule ${order}: the word ${word} here`;
    }
    screens += other.screens;
    const others = 'returns, the two other schedules';
    expect(`${others}: ${count(other.screens)} further screens, three preparations of every menu in each of the schedules ${t.orders.join(' and ')}; on each, the book of home 5 holds the first two pages of home 0 at its version 4 and all three at its version 5, the book of home 19 holds all three at its version 8, the three pages answer the questions of the preparation, and the word is the record's word of schedule 2 (test_receipts_other_schedules of test_modular.py)`,
      other.screens === t.settlements && selected === t.selection.length && !off && fix.tests.passed.includes('test_receipts_other_schedules'), off);
    digests(others, other, t);
    direct(others, other, t);
    copies(others, other, t);

    // the one preparation of each menu that the player settles on its screen
    const onScreen = watch();
    let contacts = null;
    for (const menu of returns.MENUS) {
      const s = fix.shown[menu], plan = returns.shown(menu), [q, u, v] = plan.preparation, who = `returns, questions ${plan.first} first and ${plan.last} last`;
      const run = law.replay(settle(0, 321, { prepare: plan.tape }), 2), begin = returns.start(plan.first, plan.last, plan.preparation), again = law.run(0, begin, 2);
      onScreen.each(plan.preparation, run, begin);
      onScreen.each(plan.preparation, again, begin);
      contacts = run.near.map((row) => [...row]);
      expect(`${who}: the preparation the player shows, seed 321 with home 0 opening on ${plan.first} and asked ${plan.first} with the pole ${plan.first}, then ${q} with the pole ${u} as the seed draws them, then ${plan.last} with the pole ${v} of the seed, is the law's run at preparation ${count(plan.place + 1)} of ${count(docs.get(menu).words.length)} (digest ${s.digest.slice(0, 16)}…), as a prepared tape of the kernel and as an opening of law.run`,
        same(plan.preparation, s.preparation) && plan.place === s.place && plan.place === returns.place(plan.preparation) && run.digest === s.digest && again.digest === s.digest && same((run.prepared ?? []).map((p) => p.home), [0]), run.digest);
      const pages = returns.collect.read(bookAt(run, 19, -1), near);
      equal(`${who}: its three pages, its word ${s.word}, the homes the three replies go to, version 9 as the last of every home, and the same three pages from the input of home 0 alone (law.replies)`,
        [pages, returns.word(pages), docs.get(menu).words[plan.place], contacts[0], [...new Set(run.clocks.map((c) => c.at(-1)))], law.replies(begin[0])],
        [s.pages, s.word, s.word, s.to, s.last_versions, s.pages]);
      let whole = true;
      const held = run.clocks.map((clock, h) => clock.map((version) => {
        const items = returns.held(run, h, version);
        whole &&= same(items, pages.slice(0, items.length));
        return items.length;
      }));
      equal(`${who}: how many of the three pages the records of each of the 20 homes hold at each of its versions 1 to 9, its own replies up to version 3 and then what its seals carry (returns.held); home 0: ${held[0].join(' ')}; home 5: ${held[5].join(' ')}; home 19: ${held[19].join(' ')}; from version 4 on this is the table of the record`,
        [held, whole, held.map((row) => row.slice(3))], [s.held, true, docs.get(menu).prefix_lengths]);
    }
    screens += onScreen.screens;
    expect(`returns: on those ${count(onScreen.screens)} screens too, the pages of every home and every delivered copy of the replies of home 0 are the pages worked out from the inputs (${count(onScreen.homes)} homes, ${count(onScreen.copies)} copies in ${count(onScreen.books)} books)`,
      onScreen.screens === 2 * returns.MENUS.length && onScreen.differ === 0 && onScreen.apart === 0 && onScreen.unlike === 0 && onScreen.homes === 20 * onScreen.screens && onScreen.books === 120 * onScreen.screens && onScreen.copies > 0, onScreen.first);
    equal('returns: the contacts of the 20 homes, which the law\'s collector takes from the screen to find the receipts of the replies of home 0: from the settled run and from the table of the screen', [contacts, near], [fix.contacts, fix.contacts]);

    // what the player's view shows, worked out without a screen
    const view = returns.study(), settled = returns.study(docs);
    const pick = (keys) => (m) => Object.fromEntries(keys.map((key) => [key, m[key]]));
    const fine = (x, y) => isclose(x, y, 2e-13, 2e-13), six = (list) => list.map((x) => `${x < 0 ? '−' : '+'}${Math.abs(x).toFixed(6)}`).join(', ');
    expect('returns: the numbers of the player\'s view are the same from the pages worked out without a screen and from the settled screens', JSON.stringify(view) === JSON.stringify(settled));
    equal(`returns: the head of the view: ${count(view.runs)} preparations; h = −a ln a − b ln b = ${view.h.toFixed(6)} with a = (1 + 1/√5)/2, the doubles of the law's Python; and how many pages of home 0 each home holds at its versions 4 to 9`,
      [view.runs, view.h, view.a, view.b, view.lengths, view.menus.map((m) => m.menu)], [fix.study.runs, fix.study.h, fix.study.a, fix.study.b, fix.study.lengths, returns.MENUS]);
    const twoReturns = pick(['menu', 'first', 'last', 'runs', 'transfers', 'differ', 'equal_weight', 'contrast', 'equal_weight_contrast', 'moved']);
    equal('returns: the view\'s table of the returns, in exact arithmetic here and with fractions in the fixture: per menu and second question the probability that the last decision of home 0 differs from its first, how many of the 144 pairs of poles give a negative last decision, and the difference of the means over the second questions off and on the axis of the first question',
      view.menus.map(twoReturns), fix.study.menus.map(twoReturns));
    const onAxis = (m, q) => !returns.reader.oblique(m.first, q), repeated = view.menus.filter((m) => m.first === m.last), crossed = view.menus.filter((m) => m.first !== m.last);
    expect('returns: in the menus 00, 11 and 55 that probability is 0 after a second question on the axis of the first and 2/5 after each of the ten others; with poles of equal weight it is 0 and 64 of 144, a difference of 4/9 in place of 2/5',
      repeated.length === 3 && repeated.every((m) => m.differ.every((x, q) => same(x, onAxis(m, q) ? [0, 0, 1] : [2, 0, 5])) && m.equal_weight.every((c, q) => c === (onAxis(m, q) ? 0 : 64))
        && same(m.contrast, [2, 0, 5]) && same(m.equal_weight_contrast, [4, 0, 9]) && same([m.moved.short, m.moved.full], [[2, 0, 5], [4, 0, 5]])));
    expect('returns: in the menus 10 and 15 the two returns differ by 2/5 for the two-page record and by 8/25 for the three-page record, and the single last decision differs from the first with a difference of 2√5/25',
      crossed.length === 2 && crossed.every((m) => same([m.moved.short, m.moved.full], [[2, 0, 5], [8, 0, 25]]) && same(m.contrast, [0, 2, 25])));
    const derivatives = pick(['menu', 'short', 'full']);
    equal('returns: the three derivatives of the two-page and of the three-page record of every menu (short_response and full_response of the result: full record, angular sector, log multiplicity), the number of words per sector, and the three values the two returns give: 5/2 times the difference of the return probabilities, times h, h less the edge and the edge (edge ln 5 for two pages, ln 5/2 for three pages of a repeat, ln 4 for three pages of a mixed menu)',
      view.menus.map(derivatives), fix.study.menus.map(derivatives));
    const lines = [['two pages', view.menus[0].short], ['three pages of a repeat', view.menus[0].full], ['three pages of a mixed menu', crossed[0].full]];
    expect(`returns: every measured derivative is within 2e-13 of the value the two returns give, in all five menus; to six digits those values are the note's: ${lines.map(([name, x]) => `${name} ${six(x.predicted)}`).join('; ')}`,
      view.menus.every((m) => [m.short, m.full].every((x) => x.measured.every((y, i) => fine(y, x.predicted[i]))))
      && same(lines.map(([, x]) => six(x.predicted)), ['+0.589514, −1.019923, +1.609438', '+1.179029, −0.430409, +1.609438', '+0.471612, −0.637424, +1.109035']));
    equal('returns: the test with one final decision in the menus 10 and 15: the three second questions whose probabilities change, their rates −1, (1 + √5)/2 and (1 − √5)/2, the probability of a differing last decision after each of them, a change of that probability of 0, the sum of the two return probabilities at each of them with its change at those rates, and the three derivatives of the three-page record',
      crossed.map((m) => [m.menu, m.blind]), fix.study.menus.filter((m) => m.blind).map((m) => [m.menu, m.blind]));
    const cross = ([a, b, d], [p, q, e]) => [F(a * p + 5 * b * q, d * e), F(a * q + b * p, d * e)];
    const nought = (pairs) => [0, 1].every((i) => pairs.reduce((s, x) => s.add(x[i]), F(0)).eq(0));
    expect('returns: in both, the rates add up to zero and so do the rates times those probabilities, (5 − √5)/10, 2/5 and 3/5, in exact arithmetic; the derivative of the full record is h within 2e-13 all the same, and that of the log multiplicity ln 4',
      crossed.every((m) => same(m.blind.rates, [[-1, 0, 1], [1, 1, 2], [1, -1, 2]]) && same(m.blind.differ, [[5, -1, 10], [2, 0, 5], [3, 0, 5]]) && m.blind.final_mismatch === 0
        && nought(m.blind.rates.map((x) => cross(x, [1, 0, 1]))) && nought(m.blind.rates.map((x, i) => cross(x, m.blind.differ[i])))
        && fine(m.blind.derivatives[0], view.h) && fine(m.blind.derivatives[2], python.log(4))));
    const [gained] = [0, 1].map((i) => crossed.map((m) => m.blind.rates.map((x, k) => cross(x, m.blind.returns[k])).reduce((sum, x) => sum.add(x[i]), F(0))));
    expect('returns: in both, the two return probabilities add up to 2/5, 4/5 and 4/5 at those three questions, and at those rates their sum changes by 2/5, in exact arithmetic: 5/2 of h times that change is h, the derivative of the full record',
      crossed.every((m, i) => same(m.blind.returns, [[2, 0, 5], [4, 0, 5], [4, 0, 5]]) && same(m.blind.moved, [2, 0, 5]) && gained[i].eq(F(2, 5)) && fine(2.5 * (2 / 5) * view.h, m.blind.derivatives[0])));
    equal('returns: in the menus 10 and 15, probability moved from the second question that repeats the first question to the one that repeats the last: the three derivatives of the two-page record and of the three-page record, and the change of the return probabilities under that move',
      crossed.map((m) => [m.menu, m.relocation]), fix.study.menus.filter((m) => m.relocation).map((m) => [m.menu, m.relocation]));
    expect(`returns: those derivatives are h, h − ln 5 and ln 5 for the two-page record (${six(crossed[0].relocation.short)}) and 0, 0 and 0 for the three-page record, each within 2e-13; under that move the first return probability changes by 2/5 and the sum of the two by 0`,
      crossed.every((m) => [view.h, view.h - python.log(5), python.log(5)].every((x, i) => fine(m.relocation.short[i], x)) && m.relocation.full.every((x) => fine(x, 0))
        && same(m.relocation.moved.short, [2, 0, 5]) && same(m.relocation.moved.full, [0, 0, 1])));
    equal(`returns: the two numbers of the record that the note derives under stated hypotheses, h/3 and (ln 5 − h)/3: ${view.bounds.full_record.toFixed(6)} and ${view.bounds.angular.toFixed(6)}`,
      [view.bounds, view.bounds.full_record, view.bounds.angular], [fix.study.bounds, view.h / 3, (python.log(5) - view.h) / 3]);
    equal(`returns: the returns of the law's five books with every input as the seed draws it, which the view names beside the exact probabilities, are those of records/modular/views.json: ${view.ordinary.aligned_match} of ${view.ordinary.aligned_match} came back as they left after a second question on the axis of the first, ${view.ordinary.oblique_miss} of ${view.ordinary.oblique_miss + view.ordinary.oblique_match} came back reversed after another`,
      [view.ordinary, { ...returns.ORDINARY }], [fixture('modular').ordinary_returns, fixture('modular').ordinary_returns]);
    say(`returns: ${total - before[0] - (failed - before[1])} of ${total - before[0]} comparisons equal · ${count(screens)} screens settled by the kernel · ${((performance.now() - began) / 1000).toFixed(1)} s`);
  });

  // ---- how long a corner keeps its turn (the player's field reader on larger spheres)
  guarded('corners', () => {
    {
      const record = JSON.parse(readFileSync(join(root, 'fixtures/janus/corner-control.json'), 'utf8')), run = record.run, again = record.first_spheres;
      const shown = { homes: run.homes, seeds: run.seeds, spheres: run.spheres, orders: run.orders_per_sphere, versions: run.versions,
        ...Object.fromEntries([['stay', 'stay'], ['step', 'step_to_a_corner_across_a_side'], ['end', 'end']].map(([k, name]) => { const x = run.of_the_turning_corner_readings[name]; return [k, [x.law, x.random_order, x.difference, x.standard_error]]; })) };
      equal(`corners: the control the player shows is the record of \`${record.command}\` (stay ${shown.stay[0]} and ${shown.stay[1]}, step ${shown.step[0]} and ${shown.step[1]}, end ${shown.end[0]} and ${shown.end[1]})`, TURN_CONTROL, shown);
      const got = cornerControl(again.homes, again.seeds[0], again.seeds[1], again.orders_per_sphere, true);
      equal(`corners: the first ${again.spheres} spheres of that control come out again, sphere by sphere and order by order`, got, again);
    }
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
      if (c.next_version) {
        const f = cornerFates(got, 0);
        equal(`${who}: of ${c.next_version.turning} turning corner readings at the versions ${f.versions.join(' to ')}, ${c.next_version.stays} stay, ${c.next_version.steps} step to a corner across a side and ${c.next_version.ends} end`,
          { versions: f.versions, turning: f.law.turning, stays: f.law.stays, steps: f.law.steps, ends: f.law.ends }, c.next_version);
        const moved = reseated(got.pages, orderOf(got.homes, orderSeed(got, 0)));
        const seals = (pg) => Array.from({ length: got.homes }, (_, h) => (pg[3 * h] << 16) | (pg[3 * h + 1] << 8) | pg[3 * h + 2]).sort((x, y) => x - y).join(',');
        let stayed = 0;
        for (let h = 0; h < got.homes; h++) stayed += moved[3 * h] === got.pages[3 * h] && moved[3 * h + 1] === got.pages[3 * h + 1] && moved[3 * h + 2] === got.pages[3 * h + 2];
        expect(`${who}: a random order holds the same ${got.homes} seals, each with its three pages, and moves them (pages equal to their own at ${stayed} of ${got.homes} homes)`, seals(moved) === seals(got.pages) && stayed < got.homes / 4);
      }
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
