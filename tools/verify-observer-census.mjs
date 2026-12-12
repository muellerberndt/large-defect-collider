#!/usr/bin/env node
/** Verify the shipped observer panel and its corruption controls. Optionally
 * replay all five endpoint pairs through the same bounded reader as the UI. */
import assert from 'node:assert/strict';
import {open,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {archiveRoot} from '../docs/LSS/electric-archive.js';
import {checkArchive,decodeCensus,distribution,validateCensus} from '../docs/LSS/observer-census.js';

const [, , mode, root, ...extra] = process.argv;
if (extra.length || !(!mode || (mode==='--online' && !root) || (mode==='--archive' && root)))
  throw Error('Usage: node tools/verify-observer-census.mjs [--archive OBSERVATIONS_DIR | --online]');

const file = name => readFile(new URL('../docs/LSS/data/'+name,import.meta.url));
const bytes = await file('observer-census.json');
const data = await decodeCensus(bytes);
const source = JSON.parse(await file('discovery/nested-catalogues.json'));
const cut = source.cuts[data.run];
assert.equal(source.release,data.release);
assert.equal(cut.native_manifest_sha256,data.manifest_sha256);
assert.equal(cut.reporting_owners,data.reporting);
assert.equal(cut.catalogue_sha256,data.catalogue_sha256);
assert.equal(cut.deliveries,data.booked.formed_third_complete);
const options = new Set([-3,0,1].flatMap(a=>[-3,0,1].map(b=>a-b)));
const bins = distribution(data,'all');
for (const [i,n] of bins.entries()) {
  if (!options.has(i-4)) assert.equal(n,0);
  assert.equal(n,Object.values(data.signed_change_from_minus4_to_plus4).reduce((s,v)=>s+v[i],0));
}
assert.equal(data.terminal_status.reduce((a,b)=>a+b,0),data.reporting);
assert.equal(data.acquired_trial_counts.reduce((a,b)=>a+b,0),data.terminal_status[1]);
// Complete strict pairs plus two-owner pairs on truncated components. The
// additional-station table counts each crossing only once.
const remaining = data.primary.strict-cut.seams;
assert.equal(remaining,data.primary.strict_boundary);
assert.equal(remaining*2+data.one_reporting_end.strict_slots,cut.boundary_owners);
assert.ok(data.primary.moving>0 && data.primary.moving<data.primary.strict);
assert.ok(data.booked.neither_moving>0 && data.booked.neither_moving<data.booked.neither_formed);

const damaged = Buffer.from(bytes);
damaged[0] ^= 1;
await assert.rejects(decodeCensus(damaged),/digest/);
for (const change of [
  d => d.shot++,
  d => d.one_reporting_end.primary_slots++,
  d => d.signed_change_from_minus4_to_plus4.held_to_held[4]++,
  d => d.booked.final_only++,
  d => d.booked.neither_moving=d.booked.neither_formed+1,
  d => d.examples.idle_moving.a.outward *= -1,
  d => d.examples.idle_moving.a.returned++,
  d => d.examples.idle_equal.a.formed=true,
  d => d.examples.quiet.a.primary=null,
  d => d.examples.primary_zero.a.primary=-128,
  d => d.examples.primary_moving.a.slot=3,
  d => d.examples.primary_moving.a.primary *= -1
]) {
  const altered = structuredClone(data);
  change(altered);
  assert.throws(()=>validateCensus(altered),/Detector records disagree/);
}
console.log('Verified Level 202 detector receipt, two preparation controls, missing readings and corruption tests.');

// A read that fails names its source, and a refused one its file and status. Neither is a disagreement of the
// detector records, which the page reports only for records it has read.
const dropped = new TypeError('Failed to fetch'), torn = new TypeError('network error');
const answers = answer => checkArchive(data,'idle_moving',async () => answer());
await assert.rejects(answers(() => { throw dropped; }),
  error => error.cause === dropped && error.message === 'The Level 202 observation archive could not be reached.');
await assert.rejects(answers(() => new Response('denied',{status:403})),{message:'Could not read manifest.json (403).'});
await assert.rejects(answers(() => new Response(new ReadableStream({start(c) { c.error(torn); }}))),
  error => error.cause === torn && error.message === 'The transfer of manifest.json from the Level 202 observation archive was interrupted.');
console.log('Unavailable archive reads named.');

async function mirror(url,{headers}={}) {
  assert.ok(url.href.startsWith(archiveRoot.href));
  const path = join(root,url.href.slice(archiveRoot.href.length));
  if (!headers) return new Response(await readFile(path));
  const [,first,last] = /^bytes=(\d+)-(\d+)$/.exec(headers.Range);
  const bytes = Buffer.alloc(Number(last)-Number(first)+1);
  const handle = await open(path);
  try {
    const {size} = await handle.stat();
    const {bytesRead} = await handle.read(bytes,0,bytes.length,Number(first));
    assert.equal(bytesRead,bytes.length);
    return new Response(bytes,{status:206,headers:{'Content-Range':'bytes '+first+'-'+last+'/'+size}});
  } finally {
    await handle.close();
  }
}

if (mode) {
  const load = mode === '--online' ? fetch : mirror;
  for (const key of ['idle_moving','idle_equal','primary_moving','primary_zero','quiet']) {
    await checkArchive(data,key,load);
    console.log('Both native observers verified for',key);
  }
  // A valid yet incorrect port should survive the local format test and fail
  // only when the corresponding observation is checked against the archive.
  const altered = structuredClone(data);
  const endpoint = altered.examples.idle_moving.a;
  endpoint.port = (endpoint.port+1)%12;
  await assert.rejects(checkArchive(altered,'idle_moving',load),/address, slot or port/);
  // A server that answers a range request with the whole file is refused before the body is read.
  const whole = async (url,options) => options?.headers ? new Response('whole file') : load(url,options);
  await assert.rejects(checkArchive(data,'idle_moving',whole),/^Error: The archive did not return the requested range of [a-z-]+\.(u8|u32|u64|i8)\.$/);
  console.log('Altered port and an unanswered range rejected.');
}
