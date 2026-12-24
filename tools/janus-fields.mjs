#!/usr/bin/env node
// The field reader of the Janus law, from the command line.
//   node tools/janus-fields.mjs check
//       reads the five reference books in fixtures/janus/fields.json and compares every reading and
//       every winding with the values an independent implementation recorded
//   node tools/janus-fields.mjs read --run DIR --level L --seed S [--observer H] [--radius R]
//       prints the windings a run folder of the kernel shows, version by version
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';
import {contactRows, corners, reader, windings, decodeContacts, entry, vectors, TICK} from '../docs/kernel/janus-fields.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const screen = JSON.parse(readFileSync(join(root, 'docs/data/janus/screen.json'), 'utf8'));
const base = {across: screen.base_across, back: screen.base_back};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const [command, ...rest] = process.argv.slice(2);
const arg = (name, fallback) => { const i = rest.indexOf('--' + name); return i < 0 ? fallback : rest[i + 1]; };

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
} else {
  console.log('usage: node tools/janus-fields.mjs check | read --run DIR --level L --seed S [--observer H] [--radius R]');
  process.exit(2);
}
