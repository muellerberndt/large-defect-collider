#!/usr/bin/env node
// Offline observer tests. The normal run also requires the registered sample.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeRegion} from '../docs/LSS/native-settlement.js';
import {homeLoad,offers} from '../docs/LSS/native-preparation.js';
import {law,centre,siteSeed,sphereSeed,cone,sphere,ring,neighbour,portLabels,loadOf,chargeOf,
  checkCampaign,verifyRecord,schedule,dataURL,clips,selected} from '../docs/LSS/v5-contacts.js';
import {histories} from '../docs/LSS/v5-histories.js';
import {readContact} from '../docs/LSS/v5-directory.js';
import {frames} from '../docs/LSS/v5-frames.js';
import {lawPages} from '../docs/LSS/laws.js';

const read=name=>JSON.parse(readFileSync(new URL(name,dataURL),'utf8'));
assert.deepEqual(Object.keys(frames).sort(),lawPages(law).sort());
for(const [page,frame] of Object.entries(frames)) {
  assert.ok(frame.html.includes('<h1>'),page);
  assert.doesNotMatch(frame.html,/v4-player|reciprocal_seam_v4|\/v4\//);
}
const geometry=read('ports.json');
const known=[[105,2,37,18,3],[411,10,161,86,9],[1671,44,614,320,26],[6789,183,2505,1291,100]];
for (let l=1;l<=4;l++) {
  const t=sphere(geometry,l),s=t.summary;
  assert.deepEqual([s.offers,s.strict,s.odd,s.exchanges,s.residualStrict],known[l-1]);
  assert.deepEqual(t.initial.map(i=>loadOf[i]),t.keys.map(k=>homeLoad(sphereSeed,k)));
  const {peers,back}=nativeRegion({level:l,seed:sphereSeed});
  const loads=t.initial.map(i=>loadOf[i]),charges=t.initial.map(i=>chargeOf[i]);
  const incident=new Set();
  for (const r of t.records) {
    const [a,b]=r.owners,[p,q]=r.slots;
    assert.equal(peers[3*a+p],b);assert.equal(back[3*a+p],q);
    for (const [j,k] of r.owners.entries()) {
      assert.equal(loads[k],r.incoming[j]);
      assert.equal(charges[k],r.charges_in[j]);
      assert.equal(r.charges_out[j]-charges[k],j?-r.flux||0:r.flux);
      const slot=3*k+r.slots[j];
      assert.equal(geometry.levels[l-1].ports[slot],r.ports[j]);
      assert.ok(offers(sphereSeed,k)>>r.slots[j]&1);
      assert.ok(!incident.has(slot));incident.add(slot);
      loads[k]=r.outgoing[j];charges[k]=r.charges_out[j];
    }
  }
  assert.deepEqual(t.final.map(i=>loadOf[i]),loads);
  assert.deepEqual(t.final.map(i=>chargeOf[i]),charges);
  for (const r of t.records) assert.equal(r.residual_strict,Math.abs(loads[r.owners[0]]-loads[r.owners[1]])===2);
  if(l===1) {
    const other=sphere(geometry,l,sphereSeed,1);
    assert.deepEqual(t.records.map(r=>r.owners),other.records.map(r=>r.owners));
    assert.notDeepEqual(t.records.map(r=>r.flux),other.records.map(r=>r.flux));
    for(const clip of clips) assert.ok(t.records.some(r=>selected(r,clip)));
    assert.ok(t.records.some(r=>selected(r,'exchange') && r.flux===0));
    assert.ok(t.records.some(r=>selected(r,'exchange') && r.flux!==0));
  }
}

const patch=nativeRegion({level:202,radius:36});
for(const [i,k] of patch.keys.entries()) {
  assert.equal(ring(k),patch.ring[i]);
  assert.equal(new Set(portLabels(k)).size,3);
  for(let s=0;s<3;s++){
    const p=patch.peers[3*i+s];
    if(p>=0) assert.deepEqual(neighbour(k,s),[patch.keys[p],patch.back[3*i+s]]);
  }
}
const out=cone([centre]),home=out.records.filter(r=>r.owners.includes(centre));
assert.equal(out.keys.length,6);
const rank=schedule();
// Independent support closure in science/reciprocal_seam_v5/verify_catalogue.py.
assert.deepEqual([0,1,2].map(s=>rank(centre,s)),[15,19,6]);
assert.throws(()=>verifyRecord({...home[0],depth:65535}),/depth/);
assert.deepEqual(home.map(r=>r.owners.find(k=>k!==centre)),[1597151113,1597151106,1597151119]);
for(const row of home) {assert.equal(row.flux,0);assert.equal(row.kind,'tie');assert.deepEqual(row.incoming,row.outgoing);}
assert.throws(()=>cone([0]),/reporting cut/);
const nearby=[...patch.keys.slice(0,40)],large=cone(nearby);
for(const r of large.records.filter(r=>r.owners.every(k=>nearby.includes(k)))) {
  verifyRecord(r);
  const rev={...r,flux:-r.flux};
  for(const k of ['owners','ports','slots','incoming','outgoing','charges_in','charges_out']) rev[k]=r[k].slice().reverse();
  verifyRecord(rev);
  assert.throws(()=>verifyRecord({...r,flux:r.flux+1}),/charge/);
  assert.throws(()=>verifyRecord({...r,residual_strict:!r.residual_strict}),/terminal/);
  assert.throws(()=>verifyRecord({...r,ports:[12,12]}),/port/);
}
const stops={level:202,seed:siteSeed,keys:[centre,1597151113],tips:[4,4]};
const matched=histories(stops);
assert.deepEqual([matched.shared,matched.sharedLinks,matched.common.length,matched.sameSources],[38,74,18,true]);
assert.equal(histories({...stops,tips:[0,0]}).sameSources,null);
const shifted=histories({...stops,tips:[6,3]});
assert.equal(shifted.shared,29);
assert.ok(shifted.common.every(x=>x.loads[0]===x.loads[1]));
assert.notEqual(histories({...stops,tips:[16,16]}).shared,histories({...stops,tips:[16,16],rule:'consultations'}).shared);
assert.throws(()=>histories({...stops,keys:[centre,centre]}),/distinct/);
assert.throws(()=>histories({...stops,tips:[20,21]}),/version/);

// Wire-format control. This fabricated directory has two entries. Only the
// second range should be requested. No synthetic bytes enter the website.
const saved=globalThis.fetch;
try {
  const bytes=new ArrayBuffer(24),d=new DataView(bytes);
  d.setUint32(0,1597151113,true);d.setUint32(4,centre,true);d.setUint16(12,rank(centre,2),true);
  new Uint8Array(bytes,14).set([2,2,1,100,100,0,0,0,0,100]);
  const fake={directory:{tie_stay:{url:'offline',bytes:48,count:2}}};
  globalThis.fetch=async (url,options)=>{
    assert.equal(url,'offline');assert.equal(options.headers.Range,'bytes=24-47');
    return new Response(bytes,{status:206,headers:{'Content-Range':'bytes 24-47/48'}});
  };
  verifyRecord(await readContact(fake,'tie_stay',2));
  await assert.rejects(readContact(fake,'tie_stay',0),RangeError);
  await assert.rejects(readContact(fake,'tie_stay',3),RangeError);
  globalThis.fetch=async()=>new Response(bytes,{status:200});
  await assert.rejects(readContact(fake,'tie_stay',2),/range/);
} finally {globalThis.fetch=saved;}
console.log('v5 local checks · four complete spheres, addressed transfers, terminal pairs and independent version stops');

if(!process.argv.includes('--local')) {
  const data=checkCampaign(read('catalogue.json'));
  const records=data.records, central=records.filter(r=>r.panel==='central');
  assert.equal(new Set(central.filter(r=>r.owners.includes(centre)).map(r=>r.slots[r.owners.indexOf(centre)])).size,3);
  const visits=records.map(r=>verifyRecord(r));
  for (const k of ['quiet','strict','tie','abstain']) assert.ok(records.some(r=>r.kind===k),'No '+k+' in archive');
  assert.ok(records.some(r=>r.residual_strict));
  assert.throws(()=>checkCampaign({...data,law:'reciprocal_seam_v4'}),/campaign/);
  assert.throws(()=>checkCampaign({...data,shot:1}),/campaign/);
  assert.throws(()=>checkCampaign({...data,summary:{...data.summary,strict:data.summary.strict+1}}),/counts/);
  if(data.directory) assert.equal(Object.values(data.directory).reduce((n,g)=>n+g.count,0),data.summary.offers);
  console.log('v5 archive · '+records.length+' comparisons, '+central.length+' central, '+Math.max(...visits)+' visits in the largest local replay');
}

// Range control for a one-member complete formation. Face signs and fields
// are independently checked by the actual Level 202 local replay. Storage row
// numbers and directory offsets in this transport fixture are deliberately local.
{
  const {readFormation}=await import('../docs/LSS/v5-formations.js');
  const savedFetch=globalThis.fetch;
  const index=new ArrayBuffer(32),h=new DataView(index),bytes=new ArrayBuffer(40),d=new DataView(bytes);
  h.setBigUint64(0,4791451039n,true);
  for(const [i,x] of [2,1,2,5].entries()) h.setUint32(8+4*i,x,true);
  for(const [i,id] of [4791451039n,4791451034n,4791451036n].entries()) d.setBigUint64(i*8,id,true);
  d.setUint32(24,1,true);d.setUint32(28,2,true);
  new Int8Array(bytes,32).set([1,1,-1,1,7,-128,1,1]);
  const data={formations:{index:{url:'index',bytes:64,count:2},footprints:{url:'rows',bytes:120,count:3}}};
  try {
    globalThis.fetch=async (url,options)=>{
      const first=url==='index';
      const span=first?'32-63':'80-119';
      assert.equal(options.headers.Range,'bytes='+span);
      return new Response(first?index:bytes,{status:206,headers:{'Content-Range':'bytes '+span+(first?'/64':'/120')}});
    };
    const found=await readFormation(data,2);
    assert.ok(found.verified);
    assert.deepEqual(found.members[0].owners,[1597150346,1597150347]);
    assert.deepEqual(found.members[0].fields,[7,null]);
    await assert.rejects(readFormation(data,0),/one-based/);
    await assert.rejects(readFormation(data,3),/outside/);
    d.setInt8(36,8);
    await assert.rejects(readFormation(data,2),/flux/);
    d.setInt8(36,7);d.setInt8(32,2);
    await assert.rejects(readFormation(data,2),/gateway/);
    globalThis.fetch=async()=>new Response(index,{status:200});
    await assert.rejects(readFormation(data,2),/range/);
  } finally {globalThis.fetch=savedFetch;}
  console.log('v5 formations · byte ranges, native incidence, signed fields, retention and damaged controls');
}

// Pinned RER v5 readings.json. The two controls coincide on the primary
// sharp read and separate at the next unmarked contact.
{
  const {release}=await import('../docs/LSS/v5-release.js');
  const pair=release('pair'),birth=release('triple');
  const close=(x,y)=>assert.ok(Math.abs(x-y)<6e-12,[x,y]);
  for(const x of [...pair.curves.recorded,...pair.curves.marked]) close(x,.5);
  close(pair.curves.unrecorded[0],.5);close(pair.curves.conjugate[0],.5);
  close(pair.curves.unrecorded[1],1);close(pair.curves.conjugate[1],0);
  for(const [i,a,b] of [[0,.25,0],[1,.25,0],[2,.28366961631,.23660213893],
    [3,.28366961631,.23660213893],[4,.32948656196,.31651002417],
    [5,.32948656196,.31651002417],[6,.26232500122,.27835612006],[13,.27030011108,.23135907159]]) {
    close(birth.curves.recorded[i],a);close(birth.curves.omitted[i],b);
  }
  console.log('v5 prepared releases · private placement, phase controls and strict-birth terminal predictions');
}
