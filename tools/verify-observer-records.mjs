#!/usr/bin/env node
import assert from 'node:assert/strict';
import {readFile,open} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {repeat} from '../docs/LSS/observer-shots.js';
import {reader} from '../docs/LSS/observer-record-reader.js';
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
// The address lookup must explain which data are unavailable offline.
const offline=new TypeError('Failed to fetch');
await assert.rejects(reader(async url=>{
  if(url.protocol==='file:')return new Response(await readFile(url));
  assert.ok(url.href.startsWith(archiveRoot.href));
  throw offline;
}),error=>error.cause===offline && error.message==='The Level 202 observation archive could not be reached.');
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
assert.deepEqual(await r.lookup(rec.address),rec);
for(const offset of ['0','1.1','-1','9999999999'])await assert.rejects(r.lookup(offset));
// OW-01, opening / outward / inverse at the two vacancy receivers.
// Compare the unaltered observer records at both ends of each booking.
for(const [sender,receiver,change] of [[1359216921,1359216923,0],[1359225362,1359225363,-3]]){
  const a=await r.lookup(String(sender)), b=await r.lookup(String(receiver));
  assert.equal(a.gateway[a.booking.slot].offset,receiver);
  assert.equal(b.gateway[b.booking.slot].offset,sender);
  assert.deepEqual([a.booking.primary,a.booking.outward,a.booking.returned],[0,0-change,0]);
  assert.deepEqual([b.booking.primary,b.booking.outward,b.booking.returned],[0,change,0]);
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
