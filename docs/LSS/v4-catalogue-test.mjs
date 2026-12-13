// Run offline from the repository root. With WORK, authenticate and decode every directory page.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {receiptDigest,lookup} from './v4-arrivals.js';
import {files,pin} from './v4-archive.js';
import {beatURL,loadGaps} from './v4-gap.js';
import {historyURL,decodeHistory,simulate} from './v4-player-kernel.js';

const load=name=>readFile(new URL(name,files));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const c=JSON.parse(await load('census.json'));
const dir=await load('directory.json');
const d=JSON.parse(dir);
const eligible=JSON.parse(await load('eligible.json'));
const issuers=await load('eligible.bin');
assert.equal(hash(dir),c.index_sha256);
assert.equal(hash(issuers),eligible.issuer_index.sha256);
assert.equal(hash(await load('anchors.bin')),d.anchors.sha256);
for(const rec of [c,d,eligible,JSON.parse(await load('runs.json'))])assert.equal(rec.manifest_sha256,pin);
const sum=a=>a.reduce((n,m)=>n+m,0);
assert.equal(3*c.reporting,2*(c.primary.strict+c.primary.quiet+c.primary.abstained)+c.one_reporting_end.primary_slots);
assert.equal(c.primary.strict-c.primary.moving,d.groups['strict/0'].count);
assert.equal(sum(d.classes.map(k=>k.count)),c.footprints.complete_components);
assert.equal(sum(d.classes.map(k=>k.count*k.size)),c.footprints.complete_seams);
assert.equal(d.classes.length,104);
for(const [name,counts] of Object.entries(c.signed_change_from_minus4_to_plus4))
  counts.forEach((n,j)=>assert.equal(d.groups[name+'/'+(j-4)]?.count??0,n));
assert.equal(sum(Object.values(d.groups).map(g=>g.count)),437981184+52699118+62787);
const data=await decodeHistory(await readFile(historyURL));
const lines=await loadGaps(new Response(await readFile(beatURL)));
for(const id of Object.keys(lines)){
  const e=lines[id],history=simulate(data,data.panels[id]);
  for(const w of e.readings){
    let x=0,y=0;
    for(let k=0;k<1024;k++){
      const t=k+w.first_sweep,r=history(2*t);
      const a=(1+r[2]-2*r[3])*Math.sin(Math.PI*k/1024)**2/256;
      x+=a*Math.cos(e.gap*t);y-=a*Math.sin(e.gap*t);
    }
    assert.ok(Math.abs(Math.hypot(x,y)-w.amplitude)<1e-9);
    assert.ok(w.amplitude>.155&&Math.hypot(...w.changed_odd_price)<.008&&Math.hypot(...w.shifted)<.005);
  }
}
const owners=new Set();
for(const g of eligible.issuer_index.groups){
  const raw=issuers.subarray(g.byte_offset,g.byte_offset+4*g.count);
  assert.equal(hash(raw),g.sha256);
  let prev=-1;
  for(let i=0;i<raw.length;i+=4){
    const row=raw.readUInt32LE(i);
    assert.ok(row>prev&&row<c.coverage.owners);
    prev=row;owners.add(row);
  }
  for(const id of g.panels)assert.ok(lines[id]);
}
assert.equal(owners.size,164592);
const receipt=await load('arrivals.json'), arrivals=JSON.parse(receipt);
const directory=await load('arrivals.bin');
assert.equal(hash(receipt),receiptDigest);
assert.equal(hash(directory),arrivals.binary_sha256);
assert.equal(hash(issuers),arrivals.issuer_index_sha256);
const words=new Int32Array(directory.buffer,directory.byteOffset,directory.length/4);
const rows=new Uint32Array(issuers.buffer,issuers.byteOffset,issuers.length/4);
assert.equal(words.length,3*owners.size);
const coverage=[0,0,0,0];
let early=0,late=0;
for(let i=0;i<rows.length;i++){
  const ticks=[0,1,2].map(j=>words[3*i+j]>>4);
  const heard=ticks.filter(t=>t>=0);
  coverage[heard.length]++;
  if(heard.length===3&&Math.max(...heard)<=7904)early++;
  if(Math.min(...ticks)>7904)late++;
  for(const j of [1,2]){
    if(ticks[0]>=0&&ticks[j]>=0)assert.ok(Math.abs(ticks[0]-ticks[j])<=1);
    else if(ticks[0]!==ticks[j])assert.equal(Math.max(ticks[0],ticks[j]),13952);
  }
}
assert.deepEqual(coverage,[4026,11,13,160542]);
assert.deepEqual(coverage,arrivals.covered.homes_per_triple);
assert.equal(early,arrivals.covered.all_early);
assert.equal(late,arrivals.covered.all_late);
assert.equal(sum(coverage.map((c,i)=>c*i)),arrivals.covered.origins);
const ex={rows:[rows[0]],loads:[...words.slice(0,3)].map(x=>x&3)};
assert.deepEqual(lookup(arrivals,rows,words,ex).map(a=>a?16*a[0]+4*a[1]+a[2]:-1),[...words.slice(0,3)]);
assert.throws(()=>lookup(arrivals,rows,words,{...ex,rows:[-1]}));
const upper=Object.values(data.panels).map(panel=>{
  const r=simulate(data,panel)(20);
  return r[3]-r[2];
}).sort((a,b)=>a-b);
assert.equal(upper.length,12);
assert.ok(upper.slice(1).every((p,i)=>p-upper[i]>.02379));
console.log('Verified observer 0 arrival counts and all twelve neutral occupancy predictions.');
const work=process.argv[2];
if(work)for(const kind of ['contacts','footprints']){
  const bytes=await readFile(join(work,kind+'.bin'));
  assert.equal(hash(bytes),d[kind].sha256);
  const groups=kind==='contacts'?Object.values(d.groups):d.classes;
  let total=0;
  for(const g of groups){
    let previous=-1;
    assert.equal(sum(g.pages.map(p=>p[2])),g.count);
    for(const [start,n,k,sha] of g.pages){
      const raw=bytes.subarray(start,start+n);
      assert.equal(hash(raw),sha);
      total+=n;
      const page=gunzipSync(raw);
      assert.equal(page.length,k*4);
      let id=0;
      for(let i=0;i<k;i++){
        id+=page[i]+256*page[k+i]+65536*page[2*k+i]+16777216*page[3*k+i];
        if(id<=previous||id>=3*c.coverage.owners)throw Error('Invalid page ordering');
        previous=id;
      }
    }
  }
  assert.equal(total,bytes.length);
}
console.log('Verified the entire reporting cut, 104 footprint classes, 164,592 issuers and 24 stationary windows'+(work?' including every compressed page.':'.'));
