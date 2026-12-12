#!/usr/bin/env node
import assert from 'node:assert/strict';
import {readFile,open} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {repeat} from '../docs/LSS/observer-shots.js';
import {decodeOwner,reader} from '../docs/LSS/observer-record-reader.js';
import {archiveRoot} from '../docs/LSS/electric-archive.js';
const data=new URL('../docs/LSS/data/',import.meta.url);
const json=async name=>JSON.parse(await readFile(new URL(name+'.json',data),'utf8'));
const idx=await json('observer-directory/index');
const sha=b=>createHash('sha256').update(b).digest('hex');
const total=createHash('sha256');
let rows=0,present=0,home=0;
for(const [i,digest] of idx.arrivals.entries()){
  const raw=gunzipSync(await readFile(new URL('observer-directory/'+i+'.bin',data)));
  assert.equal(sha(raw),digest);
  let n=0;
  for(let p=0;p<raw.length;p+=2){
    n=(n+raw.readUInt16LE(p))&65535;
    raw.writeUInt16LE(n,p);
    if(n!==65535){assert.ok((n>>2)<=idx.through);present++;if(n<4){assert.equal(n,3);home++;}}
    rows++;
  }
  total.update(raw);
}
assert.equal(total.digest('hex'),idx.arrival_table_sha256);
assert.deepEqual([rows,present,home],[96012001,91149110,1]);
const field=await json('observer-field'), material=await json('observer-material');
assert.equal(field.seams.length,193);
assert.equal(field.seams.filter(e=>e.first_change).length,116);
assert.equal(field.seams.filter(e=>e.first_change&&!e.routed_owners.length).length,96);
assert.equal(material.panel.length,288);
assert.equal(material.panel.filter(r=>Math.abs(r[6])>r[7]).length,49);
console.log(rows,'row locations,',present,'first arrivals, 193 field seams and 288 signed contrasts.');
// Each gateway mark holds the guard in its high four bits, the peer's load in bits 2 and 3 and the owner's
// own load in bits 0 and 1. A guard of 3 is an abstention, which has no reading.
{
  const words=new Uint8Array(48);
  words.set([2,2,0,255,0x06,0x12,0x39,0b101]);
  words.set([5,0,6,0,7,0],8);
  words[23]=255;words.set([255,255,255],37);words[45]=255;words[47]=1;
  const index={release:'r',manifest_sha256:'m',journal_sha256:'j',through:7904};
  const links=[0,1,2].map(s=>({offset:10+s,port:s,peerSlot:s,peerPort:s,reporting:true}));
  const flux=[0,3,-128,-128,-128,-3,0,-128];
  const owner=decodeOwner(index,5,7,words,flux,links,12<<2|1,'1000');
  assert.deepEqual(owner.gateway.map(g=>[g.guard,g.load,g.peerLoad,g.change,g.offered,g.dependencyRank]),
    [['Quiet',2,1,0,true,5],['Strict',2,0,3,false,6],['Abstained',1,2,null,true,7]]);
  assert.deepEqual([owner.address,owner.load,owner.charge,owner.booking,owner.observer0],
    ['1005',[2,2],[-3,0],null,{version:12,ingress:1,load:2}]);
  assert.throws(()=>decodeOwner(index,5,7,words,[0,3,0,-128,-128,-3,0,-128],links,65535,'0'),/Guard and readout disagree/);
  assert.throws(()=>decodeOwner(index,5,7,words,[0,0,-128,-128,-128,-3,0,-128],links,65535,'0'),/Charge or coverage/);
}
// A read that fails names its source, and a refused one its file and status. An abort passes unchanged.
const offline=new TypeError('Failed to fetch'), torn=new TypeError('network error'), stop=new DOMException('stopped','AbortError');
const brokenBody=error=>new Response(new ReadableStream({start(c){c.error(error);}}));
const archiveAnswers=answer=>reader(async url=>{
  if(url.protocol==='file:')return new Response(await readFile(url));
  assert.ok(url.href.startsWith(archiveRoot.href));
  return answer();
});
await assert.rejects(archiveAnswers(()=>{throw offline;}),
  error=>error.cause===offline && error.message==='The Level 202 observation archive could not be reached.');
await assert.rejects(archiveAnswers(()=>brokenBody(torn)),
  error=>error.cause===torn && error.message==='The transfer of manifest.json from the Level 202 observation archive was interrupted.');
await assert.rejects(archiveAnswers(()=>new Response('denied',{status:403})),{message:'Could not read manifest.json (403).'});
await assert.rejects(archiveAnswers(()=>{throw stop;}),error=>error===stop);
await assert.rejects(reader(async()=>{throw offline;}),
  error=>error.cause===offline && error.message==='The observer directory could not be reached.');
console.log('Confirmed the gateway mark decoder and the named read failures.');
if(!process.argv[2])process.exit(0);
const site=process.argv[2]==='--online';
async function load(url,opts){
  if(url.protocol==='file:')return new Response(await readFile(url));
  if(site)return fetch(url,opts);
  assert.ok(url.href.startsWith(archiveRoot.href));
  const path=resolve(process.argv[2],url.href.slice(archiveRoot.href.length));
  if(!opts)return new Response(await readFile(path));
  const file=await open(path,'r');
  try{
    const [start,end]=opts.headers.Range.slice(6).split('-').map(Number);
    const len=end+1-start,buffer=Buffer.alloc(len);
    assert.equal((await file.read(buffer,0,len,start)).bytesRead,len);
    return new Response(buffer,{status:206,headers:{'Content-Range':'bytes '+start+'-'+end+'/'+(await file.stat()).size}});
  } finally {await file.close();}
}
const r=await reader(load), rec=await r.lookup('1597151118');
assert.deepEqual(rec.observer0,{version:0,ingress:'Home',load:2});
// Observer 0 keeps its double, and each of its three peers holds a single.
assert.deepEqual([rec.load,rec.gateway.map(g=>[g.load,g.peerLoad])],[[2,2],[[2,1],[2,1],[2,1]]]);
assert.deepEqual(await r.lookup(rec.address),rec);
// An address that names no certified record is refused as an address. A retry gives the same answer.
for(const offset of ['0','1.1','-1','9999999999'])await assert.rejects(r.lookup(offset),RangeError);
// A journal block that breaks off names its file.
const tornJournal=await reader(async(url,options)=>url.pathname.endsWith('.bin')?brokenBody(torn):load(url,options));
await assert.rejects(tornJournal.lookup('1597151118'),
  error=>error.cause===torn && /^The transfer of \d+\.bin from the observer directory was interrupted\.$/.test(error.message));
// OW-01, opening / outward / inverse at the two vacancy receivers.
// Compare the unaltered observer records at both ends of each booking.
for(const [sender,receiver,change] of [[1359216921,1359216923,0],[1359225362,1359225363,-3]]){
  const a=await r.lookup(String(sender)), b=await r.lookup(String(receiver));
  assert.equal(a.gateway[a.booking.slot].offset,receiver);
  assert.equal(b.gateway[b.booking.slot].offset,sender);
  assert.deepEqual([a.booking.primary,a.booking.outward,a.booking.returned],[0,0-change,0]);
  assert.deepEqual([b.booking.primary,b.booking.outward,b.booking.returned],[0,change,0]);
  // The receiver is a vacancy. Each end of the booking reads the other's load.
  assert.deepEqual(b.load,[0,0]);
  assert.deepEqual([a.gateway[a.booking.slot].peerLoad,b.gateway[b.booking.slot].peerLoad],
    [b.gateway[b.booking.slot].load,a.gateway[a.booking.slot].load]);
}
console.log('Confirmed the two OW-01 vacancy receivers and their reciprocal records.');
const pairs=await json('observer-census');
for(const pair of Object.values(pairs.examples))for(const [a,b] of [[pair.a,pair.b],[pair.b,pair.a]]){
  const row=await r.lookup(String(a.offset));
  assert.equal(row.row,a.row);
  assert.deepEqual(row.charge,[a.initial,a.settled]);
  assert.equal(row.gateway[a.slot].offset,b.offset);
  assert.equal(row.gateway[a.slot].change,a.primary);
  if(a.outward!==null)assert.deepEqual([row.booking.outward,row.booking.returned],[a.outward,a.returned]);
}
const x=await r.lookup('1359216728'), y=await r.lookup('1359216731');
assert.deepEqual((await repeat(x,y,3)).readings,[0,-3,1]);
assert.deepEqual((await repeat(y,x,3)).readings,[0,3,-1]);
const long=await repeat(x,y,256);
assert.equal(long.counts.reduce((sum,k)=>sum+k.hits,0),256);
assert.deepEqual(long.counts.map(k=>k.delta),[-4,-3,-1,0,1,3,4]);
await assert.rejects(repeat({...x,charge:[0,-3]},y,3),/differs/);
const broken=await reader(async(url,options)=>{
  const result=await load(url,options);
  if(!options)return result;
  const bytes=new Uint8Array(await result.arrayBuffer());bytes[0]^=1;
  return new Response(bytes,{headers:result.headers,status:206});
});
await assert.rejects(broken.lookup('1597151118'),/differ/);
console.log('Confirmed observer 0, direct address, five reciprocal examples and corrupted-byte control.');
