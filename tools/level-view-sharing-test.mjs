// Test of the sharing demonstration: node tools/level-view-sharing-test.mjs
//
// The kernel docs/kernel/level-indexed/sharing.js against
//   fixtures/level-indexed/sharing/reference.json  a run of the law's own Python
//   fixtures/level-indexed/sharing/records.json    extracts of stored records of the law
//   fixtures/level-indexed/sharing/arrivals-N.npz  stored arrival arrays (Levels 4 to 6)
//   docs/kernel/level-indexed/sharing-data.json    the digests the page checks itself against
// and against plain recomputations inside this file. Exits non-zero on the first
// failure and prints one summary line.

import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import * as K from '../docs/kernel/level-indexed/sharing.js';
import {readNpz} from '../docs/player/npz.js';

const started = performance.now();
const file = name => readFileSync(new URL(name, import.meta.url));
const reference = JSON.parse(file('../fixtures/level-indexed/sharing/reference.json'));
const records = JSON.parse(file('../fixtures/level-indexed/sharing/records.json'));
const pageData = JSON.parse(file('../docs/kernel/level-indexed/sharing-data.json'));

let checks = 0;
const same = (actual, expected, what) => {
  checks++;
  assert.deepStrictEqual(actual, expected, what);
};
const ok = (value, what) => {
  checks++;
  assert.ok(value, what);
};
const fails = (fn, pattern, what) => {
  checks++;
  assert.throws(fn, pattern, what);
};

assert.equal(new Uint8Array(new Uint16Array([1]).buffer)[0], 1, 'little-endian platform');
const sha = typed => createHash('sha256').update(new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength)).digest('hex');
const fileSha = name => createHash('sha256').update(file(name)).digest('hex');
const list = typed => Array.from(typed);
const most = values => values.reduce((a, b) => Math.max(a, b), -Infinity);
const least = values => values.reduce((a, b) => Math.min(a, b), Infinity);
const rows = (typed, width) => Array.from({length: typed.length / width}, (_, i) => list(typed.subarray(i * width, (i + 1) * width)));

// ------------------------------------------------------------------ 1. the screen

const det = m => m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
const mul = (a, b) => [0, 1, 2].flatMap(i => [0, 1, 2].map(j => a[3 * i] * b[j] + a[3 * i + 1] * b[3 + j] + a[3 * i + 2] * b[6 + j]));
function inverse(m) {
  const d = det(m), c = (a, b, e, f) => (m[a] * m[b] - m[e] * m[f]) / d;
  return [c(4, 8, 5, 7), c(2, 7, 1, 8), c(1, 5, 2, 4), c(5, 6, 3, 8), c(0, 8, 2, 6), c(2, 3, 0, 5), c(3, 7, 4, 6), c(1, 6, 0, 7), c(0, 4, 1, 3)];
}
// The drawing coordinates are the law's corner points up to one rotation of the sphere.
function rotationCheck(mine, law, what) {
  const columns = points => [0, 1, 2].flatMap(i => [0, 1, 2].map(j => points[j][i]));
  const own = Array.from({length: law.length}, (_, c) => list(mine.subarray(3 * c, 3 * c + 3)));
  const R = mul(columns(law), inverse(columns(own)));
  const Rt = [0, 3, 6, 1, 4, 7, 2, 5, 8].map(i => R[i]), unit = mul(R, Rt);
  let off = 0, worst = 0;
  for (let i = 0; i < 9; i++) off = Math.max(off, Math.abs(unit[i] - (i % 4 === 0 ? 1 : 0)));
  for (let c = 0; c < law.length; c++) for (let i = 0; i < 3; i++) {
    const moved = R[3 * i] * own[c][0] + R[3 * i + 1] * own[c][1] + R[3 * i + 2] * own[c][2];
    worst = Math.max(worst, Math.abs(moved - law[c][i]));
  }
  ok(off < 1e-12 && Math.abs(det(R) - 1) < 1e-12, `${what}: a proper rotation`);
  ok(worst < 1e-12, `${what}: every corner point, largest deviation ${worst}`);
}

const screens = {};
for (const [key, law] of Object.entries(reference.screens)) {
  const level = Number(key), s = screens[level] = K.screen(level), what = `screen ${level}`;
  same([s.level, s.n, s.corners, s.sides], [level, law.homes, law.corners, law.sides], `${what}: counts`);
  same(s.n, 20 * 4 ** level, `${what}: homes`);
  same(sha(s.homes), law.homesSha256, `${what}: corners of every home`);
  same(sha(s.across), law.acrossSha256, `${what}: the home across every side`);
  same(sha(s.back), law.backSha256, `${what}: the side number in the neighbour`);
  same([list(s.homes.subarray(0, 3)), list(s.across.subarray(0, 3)), list(s.back.subarray(0, 3))],
    [law.firstHome.corners, law.firstHome.across, law.firstHome.back], `${what}: home 0`);
  same(Object.fromEntries(K.observers(s).map(o => [o.name, o.home])), law.observers, `${what}: observers`);
  if (law.points) rotationCheck(s.points, law.points, `${what} points`);
}
fails(() => K.screen(8), /Level/, 'screen: level out of range');
fails(() => K.screen(1.5), /Level/, 'screen: level not an integer');
{
  const s = screens[3], stored = records.level3;
  same([stored.level, stored.homeCount, stored.vertices.length], [3, s.n, s.corners], 'stored Level 3 screen: counts');
  same(stored.faces, rows(s.homes, 3), 'stored Level 3 screen: faces');
  same(stored.neighbors, rows(s.across, 3), 'stored Level 3 screen: neighbours');
  rotationCheck(s.points, stored.vertices, 'stored Level 3 screen: vertices');
}

// service orders
{
  const n = 80, ordinary = K.serviceOrder(n), reversed = K.serviceOrder(n, 'reversed');
  same(list(ordinary), Array.from({length: 3 * n}, (_, i) => i), 'ordinary order: receivers ascending, sides in turn');
  same(list(reversed), list(ordinary).reverse(), 'reversed order');
  const a = K.serviceOrder(n, {kind: 'shuffled', seed: 7}), b = K.serviceOrder(n, {kind: 'shuffled', seed: 7});
  const c = K.serviceOrder(n, {kind: 'shuffled', seed: 8});
  same(list(a), list(b), 'shuffled order: fixed by its seed');
  same(list(a).sort((x, y) => x - y), list(ordinary), 'shuffled order: every side once');
  ok(list(a).some((v, i) => v !== c[i]) && list(a).some((v, i) => v !== ordinary[i]), 'shuffled order: differs by seed and from ordinary');
  fails(() => K.serviceOrder(n, 'sideways'), /Unknown/, 'unknown order');
  fails(() => K.serviceOrder(n, {kind: 'shuffled', seed: 1.5}), /seed/, 'shuffle without an integer seed');
}

// ------------------------------------------------- 2. sharing on complete spheres

const runs = {}, tables = {};
function completion(run) {
  const complete = new Uint16Array(run.n);
  for (let h = 0; h < run.n; h++) {
    let last = 0;
    for (let i = 0; i < run.A; i++) last = Math.max(last, run.arrival[h * run.A + i]);
    complete[h] = last;
  }
  return complete;
}
const cumulative = (values, length) => {
  const histogram = new Array(length).fill(0);
  for (const v of values) histogram[v]++;
  for (let i = 1; i < length; i++) histogram[i] += histogram[i - 1];
  return histogram;
};

for (const [key, law] of Object.entries(reference.sharing)) {
  const level = Number(key), s = screens[level], n = s.n, what = `sharing ${level}`;
  const contacts = tables[level] = K.contactTable(s);
  let calls = 0;
  while (!contacts.rows(97)) calls++;
  ok(contacts.done && contacts.next === n && calls === Math.ceil(n / 97) - 1, `${what}: contact table in parts`);
  same(contacts.horizon, law.horizon, `${what}: editions per book (one more than the largest contact count)`);
  same([least(contacts.far), most(contacts.far)], law.eccentricity, `${what}: nearest and farthest last home`);

  const run = runs[level] = K.share(s, null, contacts.horizon, 'ordinary');
  ok(run.settled && run.everyHome, `${what}: settled, every home authors`);
  same(run.services, law.services, `${what}: side copies`);
  same(run.services, n * 3 * (law.horizon - 1), `${what}: three copies for every later page`);
  same(run.sweeps, law.horizon - 1, `${what}: one edition per sweep`);
  same(sha(run.arrival), law.arrivalSha256, `${what}: arrival table against the law's run`);
  same(sha(run.known), law.knownSha256, `${what}: originals on every page against the law's run`);
  same(sha(s.across), law.acrossSha256, `${what}: side table against the law's run`);
  same(pageData.levels[key], {homes: n, horizon: run.horizon, services: run.services, acrossSha256: sha(s.across),
    arrivalSha256: sha(run.arrival), knownSha256: sha(run.known)}, `${what}: the digests the page carries`);

  const check = K.contactCheck(run, contacts.table);
  same(check, {pairs: n * n, agree: n * n, holds: true}, `${what}: arrival = 1 + contact count, every home and author`);
  const complete = completion(run);
  same(sha(complete), law.completeSha256, `${what}: edition at which each book is complete`);
  same(cumulative(complete, law.horizon + 1), law.completeByEdition, `${what}: complete books by edition`);
  same(least(complete), law.firstComplete, `${what}: first complete book`);
  same(list(complete), list(contacts.far).map(d => d + 1), `${what}: complete one edition after the farthest home`);

  for (const {name, home} of K.observers(s)) {
    const g = K.growth(run, home), lawRow = law.observers[name], label = `${what} ${name}`;
    same(home, lawRow.home, `${label}: home`);
    same(contacts.table[home], lawRow.contactsFromAda, `${label}: contacts from Ada`);
    same(list(g.heard.subarray(1)), lawRow.known, `${label}: originals on each page`);
    same(list(g.rings), lawRow.rings, `${label}: homes by contact count`);
    same(g.complete, lawRow.complete, `${label}: complete at`);
    same([g.editions, g.authors, g.sameAt, g.countsAgree, g.arrivalOffBy, g.arrivalIsContactPlusOne],
      [law.horizon, n, law.horizon, true, 0, true], `${label}: the two counts agree at every edition`);
  }
  // every home of the smaller spheres, a sample of the largest
  for (let home = 0; home < n; home += level < 4 ? 1 : 61) {
    const g = K.growth(run, home);
    ok(g.countsAgree && g.arrivalIsContactPlusOne && g.farthest === contacts.far[home] && g.complete === complete[home], `${what}: growth of home ${home}`);
    let sum = 0;
    for (let e = 1; e <= run.horizon; e++) {
      sum += g.fresh[e];
      if (g.heard[e] !== sum || g.byContact[e] !== sum || g.depth[e] !== Math.min(e - 1, g.farthest)) assert.fail(`${what}: home ${home} edition ${e}`);
    }
    same(g.fresh[0], 0, `${what}: home ${home} holds every original`);
    same(list(g.ringOf), list(contacts.table.subarray(home * n, home * n + n)), `${what}: contact counts of home ${home}`);
    same(list(g.fresh.subarray(1, g.farthest + 2)), list(g.rings), `${what}: ring r arrives with edition r + 1 at home ${home}`);
  }

  // a changed table or record is seen
  const wrong = contacts.table.slice();
  wrong[1] ^= 1;
  same(K.contactCheck(run, wrong).agree, n * n - 1, `${what}: a changed contact count is seen`);
}
fails(() => K.share(screens[0], [0, 0], 6), /Invalid opening/, 'an author named twice');
fails(() => K.share(screens[0], [20], 6), /Invalid opening/, 'an author outside the sphere');
{
  // fewer pages than contacts to the farthest home: the run settles with books that are incomplete
  const run = K.share(screens[1], null, 5);
  let unheard = 0;
  for (const t of run.arrival) if (t === 0) unheard++;
  ok(run.settled && unheard > 0, 'five pages on 80 homes: some originals never arrive');
  same(K.contactCheck(run, tables[1].table).holds, false, 'five pages on 80 homes: the contact rule fails where nothing arrives');
}

// Service order control: reversed, shuffled, and single side services drawn at random.
const sameWhole = (a, b, what) => {
  const r = K.sameRun(a, b);
  same(r, {arrivals: a.n * a.A, arrivalsEqual: a.n * a.A, pages: a.n * a.horizon, pagesEqual: a.n * a.horizon,
    services: [a.services, a.services], same: true}, what);
};
for (const level of [0, 1, 2, 3, 4]) {
  const s = screens[level], base = runs[level];
  const orders = level < 4 ? ['reversed', {kind: 'shuffled', seed: 1}, {kind: 'shuffled', seed: 20261227}] : ['reversed', {kind: 'shuffled', seed: 7}];
  for (const order of orders) {
    const other = K.share(s, null, base.horizon, order);
    same(other.order, typeof order === 'string' ? {kind: order} : order, `order ${level}: kept in the run`);
    sameWhole(base, other, `order ${level} ${JSON.stringify(order)}: every arrival and every page as in ordinary order`);
    same(sha(other.arrival), reference.sharing[level].arrivalSha256, `order ${level} ${JSON.stringify(order)}: arrival digest`);
  }
}
for (const level of [0, 1, 2]) {
  const s = screens[level], base = runs[level], job = K.sharing(s, null, base.horizon);
  let state = 12345 + level, draws = 0;
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  while (job.run.services < base.services) {
    job.serve(Math.floor(random() * 3 * s.n));
    if (++draws > 5e7) assert.fail('random services do not settle');
  }
  job.finish();
  ok(job.run.settled && draws > base.services, `order ${level}: settled by ${draws} single services drawn at random`);
  sameWhole(base, job.run, `order ${level}: random single services give every arrival and every page as in ordinary order`);
}
{
  const base = runs[2], other = K.share(screens[2], null, base.horizon, 'reversed');
  const seen = () => {
    const r = K.sameRun(base, other);
    return [r.arrivals - r.arrivalsEqual, r.pages - r.pagesEqual, r.same];
  };
  same(seen(), [0, 0, true], 'reversed order on 320 homes: the same run');
  other.parents[4 * 400 + 2]++;
  same(seen(), [0, 1, false], 'a changed entry of one page is seen');
  other.parents[4 * 400 + 2]--;
  other.known[7]++;
  same(seen(), [0, 1, false], 'a changed count of originals on one page is seen');
  other.known[7]--;
  other.arrival[5]++;
  same(seen(), [1, 0, false], 'a changed arrival is seen');
  other.arrival[5]--;
  other.services++;
  same(seen(), [0, 0, false], 'a changed number of side copies is seen');
  other.services--;
  same(seen(), [0, 0, true], 'the run restored');
  fails(() => K.sameRun(base, K.share(screens[2], null, base.horizon, 'ordinary', {records: 'arrival'})), /kept no pages/, 'comparison needs pages');
  fails(() => K.sameRun(base, runs[1]), /different shape/, 'comparison needs equal shapes');
}

// ------------------------------------------------------ 3. stored records of the law

for (const [name, digest] of Object.entries(records.sources)) {
  if (name.endsWith('.npz')) same(fileSha(`../fixtures/level-indexed/sharing/${name}`), digest, `stored ${name}: file digest`);
}
{
  // The stored Level 3 settlement.
  const stored = records.settlement, run = runs[3], n = run.n, what = 'stored settlement (Level 3)';
  same([stored.homeCount, stored.editionCount, stored.serviceCount], [n, run.horizon, run.services], `${what}: homes, editions, services`);
  same(stored.checkedPriorities, 2, `${what}: two service orders in the record`);
  same(stored.parents, rows(screens[3].across, 3), `${what}: the three sides of every home`);
  same(stored.known, rows(run.known, run.horizon), `${what}: originals on every page of every home`);
  same(stored.completeEdition, list(completion(run)), `${what}: complete edition of every home`);
  same(stored.reservedSealEdition, Array.from({length: n}, (_, h) => run.arrival[h * n + stored.reservedAuthor]),
    `${what}: arrival of the original of home ${stored.reservedAuthor} at every home`);
}

async function arrivals(level) {
  const raw = file(`../fixtures/level-indexed/sharing/arrivals-${level}.npz`);
  const archive = await readNpz(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  return {times: archive.times.data, shape: archive.times.shape, authors: Array.from(archive.authors.data, Number)};
}
const published = {};
for (const stored of records.publication) {
  const level = stored.level, s = screens[level], n = s.n, what = `stored arrivals (Level ${level})`;
  const {times, shape, authors} = await arrivals(level);
  same(shape, [n, authors.length], `${what}: shape`);
  same(authors, [0, 1, 3, 4, 6, 7, 12, 48], `${what}: authors`);
  // The record gives the number of editions. A shorter run would leave originals undelivered.
  const run = published[level] = K.share(s, authors, stored.complete, 'ordinary', {records: 'arrival'});
  ok(run.settled && !run.everyHome && run.known === null && run.parents === null, `${what}: settled, arrival table only`);
  ok(run.arrival.length === times.length && run.arrival.every((t, i) => t === times[i]), `${what}: every arrival, ${times.length} entries`);
  const row = new Int32Array(n);
  for (const [i, author] of authors.entries()) {
    K.distances(s, author, row);
    for (let h = 0; h < n; h++) if (run.arrival[h * authors.length + i] !== row[h] + 1) assert.fail(`${what}: home ${h}, author ${author}`);
    checks++;
  }
  const complete = completion(run), byEdition = cumulative(complete, stored.complete + 1);
  same(stored.homes, n, `${what}: homes`);
  same(most(complete), stored.complete, `${what}: last complete edition`);
  same(least(complete), stored.firstComplete, `${what}: first complete edition`);
  same(complete.indexOf(stored.complete), stored.finalReader, `${what}: the last reader`);
  same(complete[0], stored.receiver, `${what}: home 0 complete at`);
  same(byEdition, stored.allCompleteByEdition, `${what}: complete homes by edition`);
  same(byEdition.findIndex(count => count >= n >> 1), stored.halfComplete, `${what}: half of the homes complete at`);
  same(n * run.horizon, stored.evaluatedUnions, `${what}: pages published`);
  same(run.services, n * 3 * (stored.complete - 1), `${what}: side copies`);
  if (runs[level]) {
    const whole = runs[level];
    ok(authors.every((author, i) => {
      for (let h = 0; h < n; h++) if (whole.arrival[h * n + author] !== times[h * authors.length + i]) return false;
      return true;
    }), `${what}: the same arrivals in the run in which every home authors`);
    same(whole.horizon, stored.complete, `${what}: editions of the run in which every home authors`);
    same(K.observers(s)[3].home, stored.finalReader, `${what}: Dee sits at the last reader`);
  }
}
same(Object.keys(published), ['4', '5', '6'], 'stored arrivals: Levels 4, 5 and 6');

// The stored consensus view: the pages under page 3 of home 0, and what its three neighbours hold of them.
for (const level of [4, 5, 6]) {
  const stored = records.consensus[level], s = screens[level], n = s.n, what = `stored consensus view (Level ${level})`;
  same(stored.readers, [0, ...s.across.subarray(0, 3)], `${what}: home 0 and its three neighbours`);
  const editions = stored.frames.length, firsts = stored.nodes.filter(node => node.edition === 1).map(node => node.home);
  const run = level === 4 ? runs[4] : K.share(s, firsts, editions);
  const top = K.book(run, 0, 3), key = node => `${node.home}:${node.edition}`;
  const pages = [];
  for (let f = 1; f <= 3; f++) for (const u of K.homesAt(top, f)) pages.push(`${u}:${f}`);
  same(stored.nodes.map(key).sort(), pages.sort(), `${what}: the pages under page 3 of home 0`);
  for (const node of stored.nodes) {
    same(node.parents.map(i => key(stored.nodes[i])).sort(), K.restsOn(top, node.home, node.edition).map(key).sort(),
      `${what}: what page ${node.edition} of home ${node.home} rests on`);
  }
  for (const frame of stored.frames) {
    const held = stored.readers.map(reader => {
      const bk = K.book(run, reader, frame.edition);
      return stored.nodes.map((node, i) => K.holds(bk, node.home, node.edition) ? i : -1).filter(i => i >= 0);
    });
    same(held, frame.readers, `${what}: pages each reader holds at edition ${frame.edition}`);
    same(held.reduce((sum, row) => sum + row.length, 0), frame.occurrences, `${what}: copies at edition ${frame.edition}`);
    same(new Set(held.flat()).size, frame.unique, `${what}: different pages at edition ${frame.edition}`);
    same(stored.nodes.map((_, i) => i).filter(i => held.every(row => row.includes(i))), frame.agreed, `${what}: pages all four hold at edition ${frame.edition}`);
  }
  if (level === 4) {
    const counts = K.orderCounts(run, top), audit = stored.audit;
    same([counts.events, counts.pairs], [stored.nodes.length, audit.pairs], `${what}: pages and pairs`);
    same(counts.related, audit.timelike + audit.null, `${what}: related pairs`);
    same(counts.unrelated, audit.spacelike, `${what}: unrelated pairs`);
    same(audit.mismatch, 0, `${what}: no mismatch in the record`);
  }
}

// ------------------------------------------------------------------- 4. the books

const ids = set => {
  const out = [];
  for (let f = 1; f <= set.edition; f++) for (const u of K.homesAt(set, f)) out.push((f - 1) * set.n + u);
  return out;
};
// A plain closure over the recorded entries, apart from the walk of the kernel.
function closure(run, home, edition) {
  const seen = new Set(), stack = [(edition - 1) * run.n + home];
  while (stack.length) {
    const id = stack.pop();
    if (seen.has(id)) continue;
    seen.add(id);
    for (let j = 0; j < 4; j++) if (run.parents[4 * id + j] >= 0) stack.push(run.parents[4 * id + j]);
  }
  return Array.from(seen).sort((a, b) => a - b);
}

for (const [key, law] of Object.entries(reference.books)) {
  const level = Number(key), s = screens[level], n = s.n, versions = law.versions, what = `books ${level}`;
  const run = K.share(s, null, versions);
  const pairs = new Int32Array(n * versions * 8).fill(-1);
  for (let h = 0; h < n; h++) for (let v = 1; v < versions; v++) for (let j = 0; j < 4; j++) {
    const p = run.parents[4 * (v * n + h) + j], at = ((h * versions + v) * 4 + j) * 2;
    pairs[at] = p % n;
    pairs[at + 1] = Math.floor(p / n) + 1;
  }
  same(sha(pairs), law.parentsSha256, `${what}: what every page rests on, against the law's run`);

  const books = [];
  for (let h = 0; h < n; h++) {
    books.push([]);
    for (let v = 1; v <= versions; v++) {
      const bk = K.book(run, h, v), counts = K.orderCounts(run, bk);
      books[h].push(bk);
      if (bk.events !== law.events[h][v - 1] || counts.related !== law.related[h][v - 1]) assert.fail(`${what}: home ${h}, edition ${v}`);
      if (counts.events !== bk.events || counts.pairs !== bk.events * (bk.events - 1) / 2 || counts.unrelated !== counts.pairs - counts.related ||
        counts.links !== 4 * (bk.events - bk.sizes[0])) assert.fail(`${what}: counts of home ${h}, edition ${v}`);
    }
  }
  checks += 2 * n * versions;

  for (const {name, home} of K.observers(s)) {
    const lawRow = law.readers[name], last = books[home][versions - 1], label = `${what} ${name}`;
    same([home, last.events], [lawRow.home, lawRow.events], `${label}: pages in the last book`);
    const keys = [];
    for (let f = 1; f <= versions; f++) for (const u of K.homesAt(last, f)) keys.push(u, f);
    same(sha(Int32Array.from(keys)), lawRow.eventsSha256, `${label}: the pages of the last book, against the law's run`);
    same(books[home].map(bk => list(bk.sizes)), lawRow.layers, `${label}: pages by edition in every book`);
  }

  // every page of a book rests on pages of the book, and the walk over the book's own copies
  // returns the pages a plain closure returns
  let walks = 0, sumRelated = 0;
  for (let h = 0; h < n; h += level === 2 ? 37 : 1) {
    const bk = books[h][Math.min(versions, 7) - 1], top = K.tops(bk);
    same(ids(bk), closure(run, h, bk.edition), `${what}: book of home ${h} is the closure of its last page`);
    same(K.pagesOn(top, Array.from({length: n}, (_, u) => u)), bk.events, `${what}: tops of the book of home ${h}`);
    same(list(bk.top), list(top), `${what}: the highest edition of every home in the book of home ${h}`);
    sumRelated = 0;
    for (let f = 1; f <= bk.edition; f++) for (const u of K.homesAt(bk, f)) {
      const past = K.pastIn(bk, u, f);
      if (past.unheld) assert.fail(`${what}: a page of the book of home ${h} names a page the book lacks`);
      if (walks++ % 23 === 0) {
        same(ids(past), closure(run, u, f), `${what}: pages under page ${f} of home ${u} in the book of home ${h}`);
        same(list(past.layers), list(K.reach(run, u, f).layers), `${what}: the same pages from the run`);
        same(K.restsOn(bk, u, f).map(p => (p.edition - 1) * n + p.home), f === 1 ? [] : list(run.parents.subarray(4 * ((f - 1) * n + u), 4 * ((f - 1) * n + u) + 4)),
          `${what}: entries of page ${f} of home ${u}`);
        same(K.slot(bk, u, f) >= 0 && bk.homes[K.slot(bk, u, f)], u, `${what}: place of page ${f} of home ${u}`);
        ok(K.holds(bk, u, f) && top[u] >= f, `${what}: page ${f} of home ${u} is held`);
      }
      sumRelated += past.events - 1;
    }
    same(K.orderCounts(run, bk).related, sumRelated, `${what}: related pairs of the book of home ${h}, counted page by page`);
  }

  // two books
  const who = K.observers(s);
  for (let i = 0; i < who.length; i++) for (let j = i + 1; j < who.length; j++) {
    const a = who[i], b = who[j], lawRows = law.common[`${a.name}-${b.name}`], label = `${what} ${a.name} and ${b.name}`;
    const o = K.overlap(run, a.home, b.home), mine = [];
    for (let v = 1; v <= versions; v++) {
      const g = K.agreement(run, books[a.home][v - 1], books[b.home][v - 1]);
      mine.push([g.both, g.onlyA, g.onlyB, g.related]);
      const firsts = g.common.sizes[0];
      if (!g.agreed || g.conflicts.length || g.entries !== firsts + 4 * (g.both - firsts) || g.pairs !== g.both * (g.both - 1) / 2 ||
        g.unrelated !== g.pairs - g.related || g.edition !== v) assert.fail(`${label}: comparison at edition ${v}`);
      if (o.both[v] !== g.both || o.onlyA[v] !== g.onlyA || o.onlyB[v] !== g.onlyB) assert.fail(`${label}: overlap at edition ${v}`);
      const page = K.controlPage(g.common);
      if (g.both === 0 ? page !== null : !(K.holds(g.common, page.home, page.edition) && !g.common.sizes[page.edition] &&
        page.home === K.homesAt(g.common, page.edition)[0])) assert.fail(`${label}: control page at edition ${v}`);
    }
    same(mine, lawRows, `${label}: pages in both, in one, and related pairs among the common pages, against the law's run`);
    // a run of fewer editions ends before distant books meet: 0 says the record holds no such edition
    const d = tables[level].table[a.home * n + b.home], within = e => e <= versions ? e : 0;
    same([o.aHearsB, o.bHearsA], [within(d + 1), within(d + 1)], `${label}: each holds the other's original after ${d} contacts`);
    same(o.firstShared, within(1 + Math.ceil(d / 2)), `${label}: first common page`);
  }

  // The control of the law's publication: an altered copy of one event is refused.
  {
    const control = law.control, [victim, victimEdition] = control.alteredEvent, neighbour = s.across[3 * control.home];
    same([victim, victimEdition, control.version], [neighbour, 1, 3], `${what}: the law's control alters the first page of the first neighbour`);
    const own = K.book(run, control.home, control.version - 1), received = K.book(run, neighbour, control.version - 1);
    ok(K.agreement(run, own, received).agreed, `${what}: the true copies agree`);
    const before = sha(received.rests) + sha(received.original);
    const forged = K.tamper(received, victim, victimEdition), result = K.agreement(run, own, forged);
    same(sha(received.rests) + sha(received.original), before, `${what}: the true book keeps its copy`);
    same(result.agreed, false, `${what}: the altered copy is flagged`);
    same(result.conflicts.map(c => c.refusal), [control.refusal], `${what}: the refusal of the law's publication`);
    same([result.conflicts[0].home, result.conflicts[0].edition, result.conflicts[0].under], [victim, 1, 0], `${what}: the flagged page`);
    same(forged.altered, {home: victim, edition: 1, entry: 'original', from: victim, to: victim === 0 ? 1 : 0}, `${what}: what the control changed`);
  }
  // The same control on a later page, in each of its three received entries.
  for (const entry of [1, 2, 3]) {
    const a = books[who[0].home][versions - 1], b = books[who[1].home][versions - 1];
    const page = K.controlPage(K.agreement(run, a, b).common);
    const forged = K.tamper(a, page.home, page.edition, entry), result = K.agreement(run, forged, b);
    same(result.conflicts.length, 1, `${what}: one flagged page (entry ${entry})`);
    const conflict = result.conflicts[0], truth = list(run.parents.subarray(4 * ((page.edition - 1) * n + page.home)).subarray(0, 4));
    same([conflict.home, conflict.edition, conflict.refusal], [page.home, page.edition, `Conflicting copies of event (${page.home}, ${page.edition})`], `${what}: the flagged page (entry ${entry})`);
    same(conflict.b, truth, `${what}: the other book keeps the true copy (entry ${entry})`);
    same(conflict.a.map((p, j) => p === truth[j]), [0, 1, 2, 3].map(j => j !== entry), `${what}: one entry differs (entry ${entry})`);
    ok(!truth.includes(conflict.a[entry]) && Math.floor(conflict.a[entry] / n) === page.edition - 2, `${what}: the altered entry names another page of the edition below`);
    const pa = K.pastIn(forged, page.home, page.edition), pb = K.pastIn(b, page.home, page.edition);
    const inA = new Set(ids(pa)), inB = new Set(ids(pb));
    same([...inA].filter(id => !inB.has(id)).length + [...inB].filter(id => !inA.has(id)).length, conflict.under, `${what}: pages under it in one book only (entry ${entry})`);
    ok(conflict.under > 0, `${what}: the two copies give different orders (entry ${entry})`);
    same(result.both, K.agreement(run, a, b).both, `${what}: the same common pages (entry ${entry})`);
  }
  fails(() => K.tamper(books[0][2], 0, 3, 0), /received/, `${what}: the control leaves the home's own previous page`);
  fails(() => K.tamper(books[0][0], 1, 1), /no such page/, `${what}: no control on a page the book lacks`);
  fails(() => K.pastIn(books[0][0], 1, 1), /no such page/, `${what}: no past of a page the book lacks`);
  fails(() => K.restsOn(books[0][0], 1, 1), /no such page/, `${what}: no entries of a page the book lacks`);
}

// Books on the settled spheres of section 2: sizes, the shift between editions, pairs, two books.
for (const level of [0, 1, 2, 3, 4]) {
  const s = screens[level], run = runs[level], n = s.n, H = run.horizon, what = `books on the settled sphere ${level}`;
  const who = K.observers(s);
  const homes = level < 3 ? Array.from({length: n}, (_, h) => h) : who.map(o => o.home).concat([1, 77, n - 1]);
  const editions = level < 3 ? Array.from({length: H}, (_, i) => i + 1) : [1, 2, 3, 7, 12, H >> 1, H - 1, H];
  for (const h of homes) {
    const last = K.reach(run, h, H);
    let sum = 0, at = 0;
    for (const E of editions) {
      const bk = K.book(run, h, E);
      for (; at < E; at++) sum += run.known[h * H + at];
      // page g of the book at edition E is page g + H - E of the last book
      if (bk.events !== sum || !bk.layers.every((word, i) => word === last.layers[(H - E) * bk.words + i])) assert.fail(`${what}: home ${h}, edition ${E}`);
      // the book's own copies: every page in its place with the entries the run recorded
      const top = K.tops(bk);
      for (let i = 0, f = 1; f <= E; f++) for (const u of K.homesAt(bk, f)) {
        const id = (f - 1) * n + u;
        if (bk.homes[i] !== u || K.slot(bk, u, f) !== i || bk.original[i] !== (f === 1 ? u : -1) || bk.top[u] !== top[u] ||
          bk.rests[4 * i] !== run.parents[4 * id] || bk.rests[4 * i + 1] !== run.parents[4 * id + 1] ||
          bk.rests[4 * i + 2] !== run.parents[4 * id + 2] || bk.rests[4 * i + 3] !== run.parents[4 * id + 3]) assert.fail(`${what}: copy of page ${f} of home ${u} in the book of home ${h} at edition ${E}`);
        i++;
      }
      checks++;
    }
  }
  // related pairs counted page by page on small books
  for (const {name, home} of who) for (const E of [1, 2, 4, level < 3 ? Math.min(H, 9) : 8]) {
    const bk = K.book(run, home, E);
    let sum = 0;
    for (let f = 1; f <= E; f++) for (const u of K.homesAt(bk, f)) sum += K.pastIn(bk, u, f).events - 1;
    same(K.orderCounts(run, bk).related, sum, `${what}: related pairs in ${name}'s book at edition ${E}`);
  }
  for (let i = 0; i < who.length; i++) for (let j = i + 1; j < who.length; j++) {
    const a = who[i], b = who[j], o = K.overlap(run, a.home, b.home), d = tables[level].table[a.home * n + b.home];
    for (const E of level < 3 ? editions : [1, 2, 5, 13, H >> 1, H]) {
      const g = K.agreement(run, K.book(run, a.home, E), K.book(run, b.home, E));
      same([o.both[E], o.onlyA[E], o.onlyB[E], true, 0], [g.both, g.onlyA, g.onlyB, g.agreed, g.conflicts.length], `${what}: ${a.name} and ${b.name} at edition ${E}`);
      // the control page on the line a drawing shows: of the highest common edition, and on that line
      const line = K.span(s, a.home, b.home).homes, lowest = K.controlPage(g.common), shown = K.controlPage(g.common, line);
      if (g.both === 0) same([lowest, shown], [null, null], `${what}: no control page without common pages`);
      else ok(shown.edition === lowest.edition && line.includes(shown.home) && K.holds(g.common, shown.home, shown.edition) &&
        shown.home === list(line).find(u => K.holds(g.common, u, shown.edition)), `${what}: control page of ${a.name} and ${b.name} on their line at edition ${E}`);
    }
    same([o.firstShared, o.aHearsB, o.bHearsA], [1 + Math.ceil(d / 2), d + 1, d + 1], `${what}: ${a.name} and ${b.name}, ${d} contacts apart`);
  }
  // the control at the largest books
  const a = K.book(run, who[0].home, H), b = K.book(run, who[3].home, H), fair = K.agreement(run, a, b);
  const page = K.controlPage(fair.common), flagged = K.agreement(run, K.tamper(a, page.home, page.edition), b);
  same([fair.agreed, flagged.agreed, flagged.conflicts.length, flagged.conflicts[0].refusal],
    [true, false, 1, `Conflicting copies of event (${page.home}, ${page.edition})`], `${what}: the control on the last books of Ada and Dee`);
  ok(flagged.conflicts[0].under > 0, `${what}: the altered copy changes the order under the page`);
}
fails(() => K.orderCounts(published[4], null), /every home authors/, 'pair counts need a run in which every home authors');
fails(() => K.reach(published[4], 0, 1), /kept no pages/, 'a walk needs pages');
fails(() => K.reach(runs[0], 0, 7), /No such edition/, 'a walk needs an edition of the run');
fails(() => K.growth(published[4], 0), /kept no page counts/, 'growth needs page counts');

// ------------------------------------------------------- 5. lines for the drawings

for (const level of [0, 1, 2, 3, 4]) {
  const s = screens[level], n = s.n, table = tables[level].table, what = `lines ${level}`;
  const touch = (u, v) => s.across[3 * u] === v || s.across[3 * u + 1] === v || s.across[3 * u + 2] === v;
  const chain = homes => list(homes).every((u, i) => i === 0 || touch(homes[i - 1], u));
  const who = K.observers(s);
  for (const a of who) {
    const m = K.meridian(s, a.home), far = most(table.subarray(a.home * n, a.home * n + n));
    const arms = [m.centre, m.homes.length - 1 - m.centre];
    same(m.homes[m.centre], a.home, `${what}: ${a.name} on the line`);
    ok(chain(m.homes) && new Set(m.homes).size === m.homes.length, `${what}: the line through ${a.name}'s home, each home touching the next`);
    ok(list(m.homes).every((u, i) => list(m.homes).every((v, j) => table[u * n + v] === Math.abs(i - j))),
      `${what}: the line through ${a.name}'s home is a shortest line between any two of its homes`);
    const towards = K.line(s, a.home, list(table.subarray(a.home * n, a.home * n + n)).indexOf(far));
    same(list(m.homes.subarray(m.centre)), list(towards.subarray(0, arms[1] + 1)), `${what}: its right arm heads for the farthest home from ${a.name}`);
    ok(arms[0] >= 1 && arms[1] >= 1 && arms[0] + arms[1] <= far, `${what}: arms of ${arms[0]} and ${arms[1]} homes, the farthest home ${far} contacts from ${a.name}`);
    // no other number of steps towards the farthest home leaves a longer shorter arm, and none as long goes further
    const shorter = Array.from({length: far}, (_, i) => Math.min(i + 1, K.lineAway(s, a.home, towards[i + 1]).length - 1));
    same([Math.min(...arms), arms[1]], [most(shorter), shorter.lastIndexOf(most(shorter)) + 1], `${what}: the choice of the line through ${a.name}'s home`);
    for (const b of who) {
      if (a === b) continue;
      const d = table[a.home * n + b.home], path = K.line(s, a.home, b.home);
      ok(path.length === d + 1 && path[0] === a.home && path[d] === b.home && chain(path), `${what}: shortest line ${a.name} to ${b.name}`);
      const sp = K.span(s, a.home, b.home);
      same([sp.homes[sp.at[0]], sp.homes[sp.at[1]], sp.at[1] - sp.at[0]], [a.home, b.home, d], `${what}: ${a.name} and ${b.name} on their line, ${d} contacts apart`);
      ok(chain(sp.homes) && new Set(sp.homes).size === sp.homes.length, `${what}: the line through ${a.name} and ${b.name}, each home touching the next`);
      ok(list(sp.homes).every((u, i) => table[a.home * n + u] === Math.abs(i - sp.at[0])), `${what}: contact counts from ${a.name} along the whole line`);
      ok(list(sp.homes).every((u, i) => table[b.home * n + u] === Math.abs(i - sp.at[1])), `${what}: contact counts from ${b.name} along the whole line`);
      const behind = K.lineAway(s, b.home, a.home);
      ok(behind[0] === b.home && chain(behind) && list(behind).every((u, i) => table[b.home * n + u] === i && table[a.home * n + u] === d + i),
        `${what}: the line behind ${b.name}, away from ${a.name}`);
      ok(!list(table.subarray(a.home * n, a.home * n + n)).some((far, u) => far === d + table[b.home * n + u] && table[b.home * n + u] > behind.length - 1),
        `${what}: no home lies further behind ${b.name}`);
    }
  }
}

const seconds = ((performance.now() - started) / 1000).toFixed(1);
console.log(`level-view-sharing: ${checks} checks passed in ${seconds} s (screens of Levels 0 to 6, sharing on Levels 0 to 4 in ordinary, reversed, shuffled and random service order, books and the control against the law's run, stored settlement, Level 3 screen, arrivals of Levels 4 to 6, publication summaries and consensus view)`);
