#!/usr/bin/env node
// Replay complete v5 spheres from the angular preparation and addressed draws.
// The observed outcomes are checked only after the JS and CLI passes agree.
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {decodeContact, readContact} from '../docs/LSS/v5-directory.js';
import {sphere, law, sphereSeed} from '../docs/LSS/v5-contacts.js';
import {portAt} from '../docs/LSS/whole-sphere.js';
import {ballot, offers} from '../docs/LSS/native-preparation.js';
import {simulate, loads, charges} from '../docs/LSS/v5-kernel.js';

const job = '20261216-v5-r13952-02';
const base = 'https://dovybzrnzxfo1.cloudfront.net/local-replays/joined-law/' + job + '/observations/';
const usage = `Usage: node tools/verify-v5-spheres.mjs OBSERVATIONS | --online
Check the complete v5 passes at Levels 1 through 4 of ${job}.
OBSERVATIONS contains inputs.json and level1/ through level4/.
Only --online contacts CloudFront (about 27 MB). Both modes print JSON.`;
const args = process.argv.slice(2);
if (args.length === 1 && args[0] === '--help') {
  console.log(usage);
  process.exit(0);
}
const online = args[0] === '--online';
if (args.length !== 1 || !args[0] || (!online && args[0].startsWith('-'))) {
  console.error(usage);
  process.exit(2);
}
const src = fileURLToPath(new URL('../', import.meta.url));
const disk = online ? null : resolve(args[0]);
const read = (dir, file) => readFileSync(join(dir, file));
const sha = b => createHash('sha256').update(b).digest('hex');
const hash64 = b => createHash('sha256').update(b).digest('base64');

// Authenticate manifests before using them to select any further files.
// Fetch each archive object once, including all the raw material tables.
async function archive(file, digest) {
  let data;
  if (online) {
    const res = await fetch(base + file, {
      headers:{'Accept-Encoding':'identity'}, redirect:'error', signal:AbortSignal.timeout(120_000)
    });
    if (res.status !== 200) {
      await res.body?.cancel();
      throw Error(file + ' returned HTTP ' + res.status);
    }
    data = Buffer.from(await res.arrayBuffer());
  } else {
    data = read(disk, file);
  }
  assert.equal(sha(data), digest, 'SHA-256 mismatch for ' + file);
  return data;
}
const checked=[
  '464bb991a20658c92f919cbe7994b8a3a74c897bb52b8b8f4645b283bd26accc',
  '99e86256181f142248650516a51807caf5f6bbc4341a97c15328f0b4a718d807',
  '27d2885e379fd3a3a09e00d6f90ce41de0528bd15fa675a27fdffa66bdc31c4e',
  '74d873e58f2edb1e7c263de43d7ddc32ce76d0c77cc1700c37ca51548cc8cacf',
];
const ports = 'docs/LSS/data/reciprocal_seam_v5/ports.json';
const primary = 'science/reciprocal_seam_v5/primary.cpp';
const writer = 'science/reciprocal_seam_v5/catalogue.cpp';
const sourceFiles = [
  'docs/LSS/v5-directory.js', 'docs/LSS/v5-contacts.js', 'docs/LSS/v5-kernel.js',
  'docs/LSS/native-preparation.js', 'docs/LSS/whole-sphere.js', ports, 'tools/v5.mjs', primary, writer,
];
const geo = JSON.parse(read(src, ports));
const inputBytes = await archive('inputs.json', '382ade89f902178a115ac10325c33ff948a928d1f82d504456b8a4a156650f2e');
const inputs = JSON.parse(inputBytes);
assert.equal(inputs.law, law.id);
assert.equal(inputs.release, law.release);
assert.equal(sphereSeed, 2026120113);
assert.equal(law.id,'reciprocal_seam_v5');
assert.equal(law.release,'20261216-recorded-seam-v5');
assert.equal(law.campaign,job);
const answer={law:law.id,release:law.release,job,inputs:sha(inputBytes),rer:law.rer.pin,
  files:Object.fromEntries(sourceFiles.map(f=>[f,sha(read(src,f))])),levels:[]};
const groups=['strict_electric','strict_silent','tie_exchange','tie_stay','quiet','abstain'];
const labelPair=(a,b)=>a+16*b;
const reverseIf=(ab,rev)=>rev?[ab[1],ab[0]]:ab;
const nulls=[null,null];

// Exercise the public, one-based reader on the authenticated group bytes
// without making 10,200 HTTP requests. This tests the reader, not CDN policy.
async function rangeRead(dir, group, index, blob) {
  const previous = globalThis.fetch;
  let requests = 0;
  try {
    globalThis.fetch = async (url, options) => {
      assert.equal(url, 'offline://' + group);
      const start = index * 24, end = start + 23;
      assert.equal(options.headers.Range, 'bytes=' + start + '-' + end);
      requests++;
      return new Response(blob.subarray(start, end + 1), {status:206,
        headers:{'Content-Range':'bytes ' + start + '-' + end + '/' + blob.length, 'Content-Length':'24'}});
    };
    const record = await readContact(dir, group, index + 1);
    assert.equal(requests, 1);
    return record;
  } finally {
    globalThis.fetch = previous;
  }
}

async function level(k) {
  const run='level'+k,seed=sphereSeed,shot=0;
  const series=sphere(geo,k,seed,shot);
  const cli=JSON.parse(execFileSync(process.execPath,['tools/v5.mjs','--law','v5','sphere',String(k),'--json'],
    {cwd:src,env:{...process.env,LDC_LAW:''},maxBuffer:20_000_000}));
  assert.deepEqual(cli,series);
  // Recreate both ends of every offer. Native priority order differs from
  // the ascending key order used by the directory, including the flux sign.
  const n=series.keys.length;
  const active=new Map(),abstentions=new Set();
  const marks=simulate(series.initial,series.records.map(r=>r.owners),{seed,shot,keys:series.keys});
  const votes=series.keys.map(i=>ballot(seed,i)),mask=series.keys.map(i=>offers(seed,i));
  const peers=series.keys.map(i=>[0,1,2].map(s=>portAt(k,BigInt(i),s)).map(([j,t])=>[Number(j),t]));
  let prior=null;
  for(const [i,r] of series.records.entries()){
    const [a,b]=r.owners;
    const high=votes[a],low=votes[b];
    assert.ok(high>low && (!prior || high<prior[0] || high===prior[0] && low<prior[1]));
    prior=[high,low];
    const rev=a>b,id=3*(rev?b:a)+r.slots[rev?1:0];
    assert.ok(!active.has(id));
    active.set(id,{r,v:marks.visits[i],rev});
  }
  for(const a of series.keys)for(let s=0;s<3;s++){
    const [b,t]=peers[a][s];
    if(a>=b)continue;
    const id=3*a+s,enrolled=Boolean(mask[a]>>s&1 && mask[b]>>t&1);
    assert.equal(active.has(id),enrolled);
    if(!enrolled)abstentions.add(id);
  }
  assert.equal(active.size+abstentions.size,3*n/2);
  const raw=await archive(run+'/manifest.json',checked[k-1]);
  const m=JSON.parse(raw),input=inputs.preparation[run];
  assert.deepEqual([m.job,m.run,m.level,m.law,m.release,m.seed,m.shot,m.passes,m.owners,m.reporting_owners],
    [job,run,k,law.id,law.release,seed,shot,1,n,n]);
  assert.equal(m.reference_manifest_sha256,input.reference_manifest_sha256);
  assert.equal(series.preparation,input.archive_sha256);
  assert.equal(m.primary_sha256,answer.files[primary]);
  assert.equal(m.catalogue_sha256,answer.files[writer]);
  const blobs={};
  for (const [f,x] of Object.entries(m.files)) {
    assert.ok(f.startsWith(run+'/')&&!f.includes('..'));
    const b=await archive(f,x.sha256);
    assert.equal(b.length,x.bytes,f);
    assert.equal(hash64(b),x.s3_checksum_sha256,f);
    blobs[f.slice(run.length+1)]=b;
  }
  const counts=JSON.parse(blobs['catalogue/counts.json']),records=blobs['material/rows.u8'];
  const tape=blobs['material/visits.u8'],electric=blobs['material/electric.i8'];
  assert.deepEqual([...blobs['material/ports.u8']],geo.levels[k-1].ports);
  assert.equal(records.length,48*n);
  assert.equal(tape.length,12*n);
  assert.equal(electric.length,8*n);
  const controls=new Set();
  const seen=new Set(),stats={level:k,manifest:sha(raw),hashedFiles:Object.keys(blobs).length,owners:n,
    contacts:0,enrolled:0,abstentions:0,strict:0,ties:0,exchanges:0,quiet:0,residual:0,live:0,depth:0,
    reversed:0,currentsSquared:0,contactGroups:counts.group_counts};
  for(const i of series.keys){
    assert.deepEqual([tape[12*i],tape[12*i+1],tape[12*i+11]],[series.initial[i],series.final[i],series.reference[i]]);
    assert.deepEqual([records[48*i],records[48*i+1]],[loads[series.initial[i]],loads[series.final[i]]]);
    assert.deepEqual([electric.readInt8(8*i+5),electric.readInt8(8*i+6)],[charges[series.initial[i]],charges[series.final[i]]]);
  }
  for (const group of groups) {
    const count=counts.group_counts[group],blob=blobs['catalogue/'+group+'.bin'];
    if (count===0 && !blob) {
      if (!online) assert.ok(!existsSync(join(disk,run,'catalogue',group+'.bin')));
      continue;
    }
    assert.equal(blob.length,24*count);
    const dir={directory:{[group]:{count,url:'offline://'+group,bytes:blob.length}}};
    for (let j=0;j<count;j++) {
      const packet=blob.subarray(j*24,j*24+24);
      const r=decodeContact(packet.buffer.slice(packet.byteOffset,packet.byteOffset+24),group);
      assert.deepEqual(await rangeRead(dir,group,j,blob),r);
      if(j===0){
        // Test a different group, a forged transfer and the terminal flag.
        const mutate=(offset,bit)=>{const out=Uint8Array.from(packet);out[offset]^=bit;return out.buffer;};
        assert.throws(()=>decodeContact(mutate(20,1),group)); controls.add('terminal flag');
        assert.throws(()=>decodeContact(mutate(19,1),group)); controls.add('signed transfer or absent sentinel');
        const badGroup=group==='abstain'?'quiet':'abstain';
        assert.throws(()=>decodeContact(Uint8Array.from(packet).buffer,badGroup));controls.add('enrollment');
        // A different *positive* rank still decodes. Only replay identifies the mismatch.
        if(group!=='abstain') {
          const altered=decodeContact(mutate(12,64),group);
          assert.notEqual(altered.depth,active.get(altered.id).r.depth);controls.add('rank at replay');
        }
      }
      const {id,owners:[a,b],slots:[s,t]}=r;
      assert.ok(a<b && !seen.has(id));seen.add(id);
      assert.equal(packet.readUInt32LE(8),id);
      assert.equal(id,3*a+s);
      assert.deepEqual(peers[a][s],[b,t]);assert.deepEqual(peers[b][t],[a,s]);
      assert.deepEqual(r.ports,[geo.levels[k-1].ports[3*a+s],geo.levels[k-1].ports[3*b+t]]);
      assert.equal(r.depth,records.readUInt16LE(48*a+8+2*s));
      assert.equal(r.depth,records.readUInt16LE(48*b+8+2*t));
      assert.equal(packet[21],series.reference[a]);assert.equal(packet[22],series.reference[b]);
      assert.equal(packet[23],labelPair(series.final[a],series.final[b]));
      stats.contacts++;
      if (abstentions.has(id)) {
        assert.equal(group,'abstain');
        assert.deepEqual([r.kind,r.incoming,r.outgoing,r.charges_in,r.charges_out,r.depth,r.flux,r.residual_strict],
          ['abstain',nulls,nulls,nulls,nulls,0,null,false]);
        for(const [i,h] of [[a,s],[b,t]]) {
          assert.equal(records[48*i+4+h]>>4,3);
          assert.equal(electric.readInt8(8*i+h),-128);
          assert.equal(tape[12*i+2+h],255);assert.equal(tape[12*i+5+h],255);
        }
        stats.abstentions++;
        continue;
      }
      const {r:p,v,rev}=active.get(id);
      const flip=list=>reverseIf(list,rev);
      for(const key of ['owners','slots','ports','incoming','outgoing','charges_in','charges_out'])
        assert.deepEqual(r[key],flip(p[key]),run+'/'+group+'/'+j+'/'+key);
      assert.equal(r.depth,p.depth);assert.equal(r.kind,p.kind);
      assert.equal(r.residual_strict,p.residual_strict);
      assert.equal(r.residual_strict,Math.abs(loads[series.final[a]]-loads[series.final[b]])===2);
      const current=(rev?-p.flux:p.flux)||0;
      assert.equal(r.flux,current);assert.equal(r.charges_out[0]-r.charges_in[0],current);
      assert.equal(r.charges_out[1]-r.charges_in[1],-current||0);
      const incoming=flip([v.left,v.right]),outgoing=flip([v.outLeft,v.outRight]);
      assert.equal(packet[17],labelPair(...incoming));assert.equal(packet[18],labelPair(...outgoing));
      for(const [i,h,side] of [[a,s,0],[b,t,1]]) {
        const word=records[48*i+4+h];
        assert.equal(word>>4,v.status);
        assert.equal(word&3,r.incoming[side]);
        assert.equal((word>>2)&3,r.incoming[1-side]);
        assert.equal(tape[12*i+2+h],incoming[side]);assert.equal(tape[12*i+5+h],outgoing[side]);
        assert.equal(electric.readInt8(8*i+h),side?-current||0:current);
        if(v.status===2) assert.equal(tape[12*i+8+h],v.coin^Number(i!==v.i));
        if(v.status===1) assert.equal(tape[12*i+8+h],v.coin);
      }
      const expected=p.kind==='tie'?(v.exchanged?'tie_exchange':'tie_stay'):
        p.kind==='strict'?(current?'strict_electric':'strict_silent'):'quiet';
      assert.equal(group,expected);
      stats.enrolled++;
      stats.reversed+=Number(rev);
      stats.residual+=Number(r.residual_strict);
      stats[p.kind==='tie'?'ties':p.kind]++;
      stats.exchanges+=Number(v.exchanged);
      stats.live+=Number(r.flux!==0);
      stats.depth=Math.max(stats.depth,r.depth);
      stats.currentsSquared+=r.flux**2;
    }
  }
  assert.equal(seen.size,3*n/2);
  const counters = {
    owners:'owners', strict:'strict', quiet:'quiet', ties:'ties', exchanges:'all_exchanges',
    residual:'residual_strict', abstentions:'abstained', currentsSquared:'price_times_18'
  };
  for (const [key,field] of Object.entries(counters)) assert.equal(stats[key],counts[field],run+'/'+field);
  assert.equal(controls.size,4);
  stats.controls=[...controls];
  return stats;
}
for (let k=1;k<=checked.length;k++) answer.levels.push(await level(k));
const summed = [
  'owners','contacts','enrolled','abstentions','strict','ties','exchanges',
  'quiet','live','residual','reversed','currentsSquared'
];
answer.totals=Object.fromEntries(summed.map(key=>[key,answer.levels.reduce((s,x)=>s+x[key],0)]));
assert.equal(answer.totals.contacts,10200);
assert.equal(answer.totals.enrolled + answer.totals.abstentions, answer.totals.contacts);
console.log(JSON.stringify(answer,null,2));
