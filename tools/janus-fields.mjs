#!/usr/bin/env node
// The field reader of the Janus law, from the command line.
//   node tools/janus-fields.mjs check
//       reads the five reference books in fixtures/janus/fields.json and compares every reading and
//       every winding with the values an independent implementation recorded, and the odds of a
//       reply with the counts the law's own code gives (fixtures/janus/readers/modular.json)
//   node tools/janus-fields.mjs read --run DIR --level L --seed S [--observer H] [--radius R]
//       prints the windings a run folder of the kernel shows, version by version
//   node tools/janus-fields.mjs odds --run DIR --seed S [--level L] [--json]
//   node tools/janus-fields.mjs odds --pages FILE [--level L] [--json]
//       the odds of a reply over every author of a run folder, from pages-<seed>.bin alone (or
//       from a file of pages): second and third replies by the angle between the request and the
//       author's direction with those that were reversed, the turns, the returns of a repeated
//       question and the nine words, each with its share, its standard error, the law's value
//       and the value for poles of equal weight. --level checks the number of homes.
//   node tools/janus-fields.mjs odds --run DIR --seed S --observer H [--version V]
//       the same count over the pages home H holds at each of its versions, as JSON: the pages
//       of the seals that have reached it and the starts of replies those seals carry. The
//       arrivals are read from journal-<H>.u32; a settled sphere without that journal is read
//       by contact distance. --version V prints the count of one version as a table.
import {readFileSync, existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join, basename} from 'node:path';
import {contactRows, neighbour, corners, reader, windings, decodeContacts, entry, vectors, TICK,
  oddsOfPages, oddsByVersion, oddsCounts, oddsTable, ODDS_COLUMNS} from '../docs/kernel/janus-fields.js';
import {sha256Hex} from '../docs/kernel/sha256.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const screen = JSON.parse(readFileSync(join(root, 'docs/data/janus/screen.json'), 'utf8'));
const base = {across: screen.base_across, back: screen.base_back};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const [command, ...rest] = process.argv.slice(2);
const arg = (name, fallback) => { const i = rest.indexOf('--' + name); return i < 0 ? fallback : rest[i + 1]; };

// JSON with one line per row: a list of plain values, and a table of them, stay on one line
function lines(value, pad = '') {
  const plain = v => v === null || typeof v !== 'object' || (Array.isArray(v) && v.every(x => x === null || typeof x !== 'object'));
  if (plain(value) || (!Array.isArray(value) && Object.values(value).every(plain))) return JSON.stringify(value);
  const inner = pad + ' ';
  return Array.isArray(value) ? `[\n${value.map(v => inner + lines(v, inner)).join(',\n')}\n${pad}]`
    : `{\n${Object.entries(value).map(([k, v]) => `${inner}${JSON.stringify(k)}: ${lines(v, inner)}`).join(',\n')}\n${pad}}`;
}

function table(F, C, from = 0) {
  console.log('version  modular time   projected + / −        sums + / −');
  for (let r = from; r <= F.last; r++) {
    const w = windings(F, C, r), p = w.projected, s = w.sums;
    console.log(`${String(4 + r).padStart(7)}  ${(r * TICK).toFixed(3).padStart(12)}   ${JSON.stringify(p.positive)} / ${JSON.stringify(p.negative)}${p.open.length ? ` open ${p.open.length}` : ''}`
      + `   ${JSON.stringify(s.positive)} / ${JSON.stringify(s.negative)}${s.open.length ? ` open ${s.open.length}` : ''}${w.unread ? `   (${w.unread} corners not read)` : ''}`);
  }
}

if (command === 'check') {
  const books = JSON.parse(readFileSync(join(root, 'fixtures/janus/fields.json'), 'utf8')).books;
  let checks = 0, failed = 0;
  const expect = (ok, what) => { checks++; if (!ok) { failed++; console.log('DIFFERS', what); } };
  for (const b of books) {
    const pages = Uint8Array.from(Buffer.from(b.pages, 'hex'));
    const rows = contactRows(base, b.level, null, b.homes), C = corners(rows), who = `${b.homes} homes seed ${b.seed}`;
    const found = decodeContacts(rows, pages);
    expect(found.ambiguous === 0 && same(Array.from(found.rows), Array.from(rows)), `${who}: contacts found from the seals`);
    expect(same(C.rings.map(r => r.homes), b.corners), `${who}: corners`);
    const F = reader(rows, pages);
    expect(4 + F.last === b.versions.at(-1).version, `${who}: last version`);
    for (const v of b.versions) {
      const r = v.version - 4, w = windings(F, C, r);
      const got = Array.from({length: b.homes}, (_, i) => { const e = entry(F, i, r); return [F.tot[4 * e], F.tot[4 * e + 1], F.tot[4 * e + 2]]; });
      expect(same(got, v.readings), `${who} v${v.version}: readings U, X, Y`);
      expect(same(w.projected.positive, v.projected.positive) && same(w.projected.negative, v.projected.negative) && same(w.projected.open, v.projected.open), `${who} v${v.version}: projected windings`);
      expect(same(w.projected.certified, v.projected.certified), `${who} v${v.version}: certified corners`);
      expect(same(w.sums.positive, v.sums.positive) && same(w.sums.negative, v.sums.negative) && same(w.sums.open, v.sums.open), `${who} v${v.version}: windings of the two sums`);
    }
    // the same readings worked out by an observer from the seals within its reach
    const centre = b.homes - 1, far = F.reach[centre], cone = reader(rows, pages, {centre, radius: far});
    let agree = true;
    for (let i = 0; i < b.homes && agree; i++) for (let r = 0; r <= cone.reach[i] && agree; r++) {
      const e = entry(F, i, r), f = entry(cone, i, r);
      for (let k = 0; k < 12; k++) agree = agree && F.odd[12 * e + k] === cone.odd[12 * f + k];
      for (let k = 0; k < 4; k++) agree = agree && F.tot[4 * e + k] === cone.tot[4 * f + k];
    }
    expect(agree && cone.reach[centre] === far, `${who}: the readings within the reach of home ${centre}`);
  }
  // the odds of a reply: the counts the law's own code gives on the same five books
  const odds = JSON.parse(readFileSync(join(root, 'fixtures/janus/readers/modular.json'), 'utf8'));
  expect(same(ODDS_COLUMNS, odds.count_columns), 'odds: the columns of a count');
  for (const b of books) {
    const want = odds.books.find(o => o.size === b.homes && o.seed === b.seed), who = `${b.homes} homes seed ${b.seed}`;
    if (!want) { expect(false, `${who}: no counts of the law for this book`); continue; }
    const pages = Uint8Array.from(Buffer.from(b.pages, 'hex')), rows = contactRows(base, b.level, null, b.homes);
    const whole = oddsOfPages(pages);
    expect(whole.silent === 0 && same(Object.fromEntries(ODDS_COLUMNS.map((c, k) => [c, whole.row[k]])), want.whole), `${who}: odds of a reply over every author`);
    // every home as the observer: a seal from d contacts away arrives at version 4 + d
    const all = [], dist = new Int32Array(b.homes), queue = new Int32Array(b.homes), arrival = new Uint16Array(b.homes);
    let exact = true;
    for (let h = 0; h < b.homes; h++) {
      dist.fill(-1);
      let head = 0, tail = 0, last = 4;
      dist[h] = 0; queue[tail++] = h;
      while (head < tail) { const g = queue[head++]; for (let k = 0; k < 3; k++) { const j = rows[3 * g + k]; if (dist[j] < 0) { dist[j] = dist[g] + 1; queue[tail++] = j; } } }
      for (let i = 0; i < b.homes; i++) { arrival[i] = 4 + dist[i]; last = Math.max(last, arrival[i]); }
      const got = oddsByVersion(rows, pages, arrival, last);
      exact = exact && got.exact === last;
      all.push(Array.from({length: last - 3}, (_, r) => Array.from(got.table.subarray(ODDS_COLUMNS.length * (4 + r), ODDS_COLUMNS.length * (5 + r)))));
    }
    const at = name => ODDS_COLUMNS.indexOf(name);
    expect(exact && same(all.map(home => home.map(r => [r[at('authors')], r[at('S')], r[at('A')], r[at('B')]])), want.views.map(v => JSON.parse(v))),
      `${who}: authors and turns in the pages every home holds, version by version, as the law reads them`);
    expect(same(all[want.receiver], want.rows_of_receiver.map(r => JSON.parse(r))), `${who}: the count of home ${want.receiver} at each of its versions`);
    expect(sha256Hex(new TextEncoder().encode(JSON.stringify(all))) === want.rows_sha256, `${who}: the count of every home at every version, by class of request, returns and words`);
  }
  console.log(`${checks - failed} of ${checks} comparisons equal`);
  process.exit(failed ? 1 : 0);
} else if (command === 'read') {
  const level = Number(arg('level')), seed = arg('seed'), n = 20 * 4 ** level;
  const pages = new Uint8Array(readFileSync(join(arg('run'), `pages-${seed}.bin`)));
  if (pages.length !== 3 * n) throw Error(`pages-${seed}.bin does not hold ${n} homes`);
  const rows = contactRows(base, level, null, n), C = corners(rows);
  const observer = Number(arg('observer', n - 1)), radius = Number(arg('radius', -1));
  const F = reader(rows, pages, {centre: observer, radius});
  console.log(`Janus v1, the repair law · ${n} homes · seed ${seed} · ${C.rings.length} corners · ${radius < 0 ? 'every home to its last version' : `as home ${observer} works it out from the seals within ${radius} contacts`}`);
  table(F, C);
  const out = new Float64Array(6), e = entry(F, observer, Math.min(F.reach[observer], 4));
  vectors(F, e, out);
  console.log(`home ${observer} at version ${4 + Math.min(F.reach[observer], 4)}: A = (${Array.from(out.subarray(0, 3), v => v.toFixed(3)).join(', ')})  B = (${Array.from(out.subarray(3), v => v.toFixed(3)).join(', ')})`);
} else if (command === 'odds' && (arg('pages') || (arg('run') && arg('seed') !== undefined))) {
 try {
  const file = arg('pages') ?? join(arg('run'), `pages-${arg('seed')}.bin`);
  const pages = new Uint8Array(readFileSync(file));
  if (pages.length % 3) throw Error(`${basename(file)} is no file of pages: it does not hold three bytes per home`);
  // the screen of a run folder, from its kernel.json: a sphere of 20 · 4^level homes or one face of 4^level
  const info = arg('run') && existsSync(join(arg('run'), 'kernel.json')) ? JSON.parse(readFileSync(join(arg('run'), 'kernel.json'), 'utf8')) : null;
  if (info && arg('level') !== undefined && Number(arg('level')) !== info.level) throw Error(`kernel.json of this folder says level ${info.level}`);
  const face = info ? info.mode === 'face' : false, level = info ? info.level : arg('level') === undefined ? null : Number(arg('level'));
  if (level !== null && pages.length !== 3 * (face ? 1 : 20) * 4 ** level) throw Error(`${basename(file)} does not hold the ${(face ? 1 : 20) * 4 ** level} homes of this screen`);
  const fmt = v => v.toLocaleString('en-US'), dec = v => Number.isFinite(v) ? v.toFixed(4) : '·', minus = v => (v < 0 ? '−' : ' ') + Math.abs(v).toFixed(4);
  const line = (name, cells) => console.log('  ' + name.padEnd(24) + cells.map(c => String(c).padStart(12)).join(''));
  // one count with its shares, as text
  const report = T => {
    console.log(`\nSecond and third replies (${fmt(T.replies)}), by the angle θ between the request and the author's direction`);
    line('request', ['cos θ', 'replies', 'reversed', 'share', '± s.e.', 'law', 'equal']);
    const names = {same: 'the same port', near: 'a near port', far: 'a far port', opposite: 'the opposite port'};
    for (const c of T.classes) line(names[c.name], [minus(c.cos), fmt(c.of), fmt(c.count), dec(c.share), dec(c.error), dec(c.law), dec(c.equal)]);
    console.log('\nTurns of the author\'s direction');
    line('turn', ['', 'replies', 'turns', 'share', '± s.e.', 'law', 'equal']);
    const turns = {S: 'S, on its port', A: 'A, to a near port', B: 'B, to a far port'};
    for (const t of T.turns) line(turns[t.name], ['', fmt(t.of), fmt(t.count), dec(t.share), dec(t.error), dec(t.law), '']);
    line('A among A and B', ['', fmt(T.acute.of), fmt(T.acute.count), dec(T.acute.share), dec(T.acute.error), dec(T.acute.law), dec(T.acute.equal)]);
    console.log('\nReturns of a repeated question: the third request lies on the axis of the first');
    line('second request', ['', 'returns', 'reversed', 'share', '± s.e.', 'law', 'equal']);
    for (const r of T.returns) line(r.name === 'aligned' ? 'on that axis' : 'off that axis', ['', fmt(r.of), fmt(r.count), dec(r.share), dec(r.error), dec(r.law), dec(r.equal)]);
    console.log('\nWords: the two turns of an author');
    line('word', ['', 'authors', 'count', 'share', '± s.e.', 'law', '']);
    for (const w of T.words) line(w.name, ['', fmt(w.of), fmt(w.count), dec(w.share), dec(w.error), dec(w.law), '']);
    console.log('\nlaw: what follows from the weights with which the law draws an author\'s private pole; reversed with probability (1 − cos θ)/2.');
    console.log('equal: the same for twelve poles of equal weight. s.e.: the standard error of a share counted on n replies, √(share · (1 − share) / n).');
  };
  if (arg('observer') === undefined) {
    const {row, homes, silent} = oddsOfPages(pages), counts = oddsCounts(row), T = oddsTable(counts);
    if (rest.includes('--json')) {
      console.log(lines({law: 'Janus v1', file: basename(file), homes, authors: T.authors, complete: T.complete, wrote_nothing: silent, replies: T.replies,
        counts: {replies: counts.replies, turns: counts.turns, returns: counts.returns, words: counts.words},
        classes: T.classes, turns: T.turns, acute: T.acute, returns: T.returns, words: T.words}));
    } else {
      console.log(`Janus v1, the repair law · ${basename(file)} · ${fmt(homes)} homes · ${fmt(T.authors)} authors${T.complete === T.authors ? '' : `, ${fmt(T.complete)}`} with their three pages${silent ? ` · ${fmt(silent)} homes wrote nothing` : ''}`);
      report(T);
    }
  } else {
    // What one home holds, version by version: the pages of the seals that have reached it,
    // and the starts of replies those seals carry. Which seal arrived at which version is read
    // from the journal of the home; on a settled sphere without one, a seal from d contacts
    // away arrives at version 4 + d.
    if (!arg('run')) throw Error('--observer reads a run folder: give --run DIR and --seed S');
    if (level === null) throw Error('the folder holds no kernel.json: give --level L');
    const dir = arg('run'), n = pages.length / 3, H = Number(arg('observer'));
    if (!(Number.isInteger(H) && H >= 0 && H < n)) throw Error(`this screen has homes 0 to ${n - 1}`);
    const contacts = face ? null : base, journal = join(dir, `journal-${H}.u32`);
    let rows, held = pages, arrival, last = 4, from;
    if (existsSync(journal)) {
      // The journal: per version, the runs [first, end) of homes whose seals arrived then. Everything is
      // kept in flat arrays, so a slice with millions of arrived seals is read in the memory of its files.
      const bytes = readFileSync(journal), words = bytes.length >> 2, word = i => bytes.readUInt32LE(4 * i);
      const each = visit => {
        for (let k = 0; k < words;) {
          const v = word(k), runs = word(k + 1);
          if (k + 2 + 2 * runs > words) throw Error(`journal-${H}.u32 is broken`);
          for (let r = 0; r < runs; r++) visit(v, word(k + 2 + 2 * r), word(k + 3 + 2 * r));
          k += 2 + 2 * runs;
        }
      };
      let arrived = 0;
      each((v, first, end) => {
        if (end < first || end > n) throw Error(`journal-${H}.u32 names homes this screen does not have`);
        arrived += end - first; last = Math.max(last, v);
      });
      from = `journal-${H}.u32`;
      if (arrived === n) {
        arrival = new Uint32Array(n);
        each((v, first, end) => { arrival.fill(v, first, end); });
        rows = contactRows(contacts, level, null, n);
      } else {
        // the homes whose seals arrived, in the order of the journal, then their contacts: those wrote the replies the seals carry
        const index = new Int32Array(n).fill(-1), order = new Uint32Array(arrived), when = new Uint32Array(arrived), extra = [];
        let x = 0;
        each((v, first, end) => { for (let h = first; h < end; h++) { index[h] = x; order[x] = h; when[x] = v; x++; } });
        for (let i = 0; i < arrived; i++) for (let k = 0; k < 3; k++) { const [N] = neighbour(contacts, order[i], k, level); if (N >= 0 && index[N] < 0) { index[N] = arrived + extra.length; extra.push(N); } }
        const total = arrived + extra.length;
        arrival = new Uint32Array(total); arrival.set(when);
        rows = new Int32Array(3 * total); held = new Uint8Array(3 * total);
        for (let i = 0; i < total; i++) {
          const h = i < arrived ? order[i] : extra[i - arrived];
          for (let k = 0; k < 3; k++) { const [N] = neighbour(contacts, h, k, level); rows[3 * i + k] = N < 0 ? -1 : index[N]; }
          held[3 * i] = pages[3 * h]; held[3 * i + 1] = pages[3 * h + 1]; held[3 * i + 2] = pages[3 * h + 2];
        }
      }
    } else {
      if (face || (info && info.delivery !== 'full')) throw Error(`the folder holds no journal-${H}.u32: name the home when the run is made (--named ${H})`);
      rows = contactRows(contacts, level, null, n);
      const dist = new Int32Array(n).fill(-1), queue = new Int32Array(n);
      let head = 0, tail = 0;
      dist[H] = 0; queue[tail++] = H;
      while (head < tail) { const g = queue[head++]; for (let k = 0; k < 3; k++) { const j = rows[3 * g + k]; if (dist[j] < 0) { dist[j] = dist[g] + 1; queue[tail++] = j; } } }
      arrival = new Uint32Array(n);
      for (let i = 0; i < n; i++) { arrival[i] = 4 + dist[i]; last = Math.max(last, arrival[i]); }
      from = 'contact distances on the settled sphere';
    }
    const got = oddsByVersion(rows, held, arrival, last), seals = new Float64Array(last + 2);
    for (const v of arrival) if (v) seals[v]++;
    for (let v = 1; v <= last; v++) seals[v] += seals[v - 1];
    const head = {law: 'Janus v1', file: basename(file), homes: n, seed: arg('seed'), observer: H, arrivals: from, last_version: last, ...(got.exact < last ? {counted_to_version: got.exact} : {})};
    if (arg('version') !== undefined) {
      const v = Number(arg('version'));
      if (!(Number.isInteger(v) && v >= 4 && v <= got.exact)) throw Error(`--version from 4 to ${got.exact}`);
      const T = oddsTable(oddsCounts(got.table, v));
      console.log(`Janus v1, the repair law · ${basename(file)} · home ${H} at its version ${v} of ${last} · ${fmt(seals[v])} seals · pages of ${fmt(T.authors)} authors, ${fmt(T.complete)} with their three pages`);
      report(T);
    } else {
      const versions = [];
      for (let v = 4; v <= got.exact; v++) versions.push({version: v, seals: seals[v], ...oddsCounts(got.table, v)});
      const end = versions.at(-1), {version, seals: sealed, ...counts} = end;
      console.log(lines({...head, versions, last: {version, seals: sealed, ...oddsTable(counts)}}));
    }
  }
 } catch (err) {
  console.error('janus-fields odds: ' + err.message);
  process.exit(1);
 }
} else {
  console.log('usage: node tools/janus-fields.mjs check | read --run DIR --level L --seed S [--observer H] [--radius R] | odds --run DIR --seed S [--level L] [--json] | odds --pages FILE [--level L] [--json] | odds --run DIR --seed S --observer H [--version V]');
  process.exit(2);
}
