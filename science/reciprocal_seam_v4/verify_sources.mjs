// Full byte-range exercise of the actual browser reader. Supply a local run or --cdn.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { open, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  files,
  root,
  run,
  read,
  compare,
  locate,
  releaseFrom,
  pin,
  pair,
  selectRecord,
} from '../../docs/LSS/v4-archive.js';
import { lookup } from '../../docs/LSS/v4-arrivals.js';

const folder = process.argv[2],
  cdn = folder === '--cdn';
if (!folder) throw Error('Expected path to level202-r13952 or --cdn');
const load = (name) => readFile(new URL(name, files));
const json = async (name) => JSON.parse(await load(name));
const history = await json('long_13952.json');
const census = await json('census.json');
const arrivals = await json('arrivals.json');
const typed = (T, bytes) => new T(bytes.buffer, bytes.byteOffset, bytes.length / T.BYTES_PER_ELEMENT);
const issuers = typed(Uint32Array, await load('eligible.bin'));
const words = typed(Int32Array, await load('arrivals.bin'));
const source = root + run + '/';
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const manifest = cdn
  ? Buffer.from(await (await fetch(source + 'manifest.json')).arrayBuffer())
  : await readFile(join(folder, 'manifest.json'));
assert.equal(digest(manifest), pin);
const original = globalThis.fetch;
let captures;
globalThis.fetch = async (url, opts) => {
  if (String(url).startsWith(files.href)) return new Response(await readFile(url));
  const catalogue = String(url).startsWith(root + 'catalogue/');
  if (catalogue && cdn) return original(url, opts);
  assert.ok(catalogue || String(url).startsWith(source + 'material/'));
  const name = String(url).slice(source.length);
  const [, start, end] = opts.headers.Range.match(/^bytes=(\d+)-(\d+)$/).map(Number);
  let response;
  if (cdn) {
    response = await original(url, opts);
  } else {
    const f = await open(catalogue ? join(process.argv[3], 'contacts.bin') : join(folder, name));
    try {
      const buf = Buffer.alloc(end - start + 1);
      const { bytesRead } = await f.read(buf, 0, buf.length, start);
      assert.equal(bytesRead, buf.length);
      response = new Response(buf, {
        status: 206,
        headers: { 'Content-Range': 'bytes ' + start + '-' + end + '/' + (await f.stat()).size },
      });
    } finally {
      await f.close();
    }
  }
  if (captures) captures[name.slice(9)] = Buffer.from(await response.clone().arrayBuffer());
  return response;
};
// Exercise all the displayed controls, including outward cancellation.
for (const r of Object.values({ ...census.examples, ...census.witnesses })) {
  if (!r) continue;
  const result = await pair(r.a.row, r.a.slot);
  for (const key of ['a', 'b']) {
    const expected = r[key],
      seen = result[key],
      contact = seen.contacts[expected.slot];
    assert.equal(seen.offset, expected.offset);
    assert.equal(contact.port, expected.port);
    assert.equal(contact.primary, expected.primary);
    assert.equal(contact.booking?.[0] ?? null, expected.outward ?? null);
    assert.equal(contact.booking?.[1] ?? null, expected.returned ?? null);
  }
}
if (cdn || (process.argv[3] && process.argv[3] !== '--print')) {
  const groups = (await json('directory.json')).groups;
  for (const [key, g] of Object.entries(groups)) {
    for (const ordinal of [1, g.count]) {
      const { row, slot } = await selectRecord(census, key, ordinal);
      const r = await pair(row, slot);
      assert.equal(key.includes('_to_') ? r.route + '/' + r.issuerDelta : r.group, key);
    }
  }
}
const verified = [];
for (const ex of history.examples) {
  const id = await locate(census, ex.owners[0]);
  const rows = [],
    endpoints = [];
  const capture = async (row) => {
    captures = {};
    endpoints.push(await read(row));
    rows.push(captures);
    captures = null;
  };
  await capture(id);
  await capture(endpoints[0].contacts[ex.birth[1]].peer);
  await capture(endpoints[0].contacts[ex.gate[1]].peer);
  const [a, h, b] = endpoints;
  const receipt = await releaseFrom(a, h);
  for (const key of ['owners', 'birth', 'gate', 'priority', 'panels', 'booked'])
    assert.deepEqual(receipt[key], ex[key], key);
  assert.deepEqual(lookup(arrivals, issuers, words, receipt), ex.arrival);
  const hash = digest(
    Buffer.concat(
      ['keys.u64', 'rows.u8', 'electric.i8', 'neighbors.u32', 'ports.u8', 'reverse.u8', 'core-mask.u8'].flatMap(
        (k) => rows.map((r) => r[k]),
      ),
    ),
  );
  verified.push({ owners: ex.owners, rows: receipt.rows, source_sha256: hash });
  const gate = ex.gate[1],
    back = ex.gate[4];
  const opposite = compare(b, back, a);
  assert.equal(opposite.issuerDelta, ex.booked[0]);
  assert.equal(opposite.delta, ex.booked[1]);
  for (const change of [
    (v) => (v.incoming ^= 1),
    (v) => v.booking[1]++,
    (v) => v.rank++,
    (v) => (v.enrolled = false),
  ]) {
    const broken = structuredClone(b);
    change(broken.contacts[back]);
    assert.throws(() => compare(a, gate, broken));
  }
  const wrong = structuredClone(h);
  wrong.held[1] ^= 1;
  await assert.rejects(releaseFrom(a, wrong), /Held partner/);
  if (ex.group !== 'catalogue') assert.equal(hash, ex.source_sha256);
}
if (process.argv[3] === '--print') console.log(JSON.stringify(verified));
else {
  const proof = await json('observer-audit.json');
  assert.deepEqual(
    verified,
    proof.records.map(({ reference, ...r }) => r),
  );
  console.log(
    'Matched every source byte digest, port, slot, order, booking, panel and arrival on 39 triples. Mutations rejected.',
  );
}
