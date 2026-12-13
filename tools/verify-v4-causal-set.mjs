#!/usr/bin/env node
// Checks the causal set reader of Reciprocal Seam v4 (docs/LSS/v4-causal-set.js) and its replays (docs/LSS/v4-causal.js).
//
// 1. The transactions write the same records under every dispatch order and with a full scan of each neighbour's
//    version. Observer 0's records equal the archived journal of the v4 campaign on the complete spheres of Levels 1
//    to 4. Every journal equals the shortest-route compilation, the normal form that the specification proves, and
//    the registered Level 2 preparation makes 7,540 productive updates and 320 seals.
// 2. Every owner seals once, one comparison after its last version. No version reads a seal.
// 3. On the versioned records, the order equals that of the v3 reader under both readings, link by link and pair by
//    pair. The v4 reader adds the seals.
// 4. The chart scores of the consensus replay equal a count over every pair of records.
// 5. On the Level 202 slice, observer 0's records equal the arrivals in the camera of run r13952.
// 6. The release records follow the alternating layers of the release player.
// Controls: a changed supplier, a read outside a bounded run and a missing gateway are each detected.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {settleSphere,observerJournal,sphereDigests,sphereCamera} from '../docs/LSS/v4-spheres.js';
import {sphereWiring,cameraWiring,runJournals,sameRecords,causalOrder,closure,releaseOrder} from '../docs/LSS/v4-causal-set.js';
import {consensusReplay,growthReplay,chartScores} from '../docs/LSS/v4-causal.js';
import {wiringFromPorts,canonicalSet} from '../docs/LSS/causal-set.js';
import {causalReplay} from '../docs/LSS/player-causal.js';
import {decodeCamera} from '../docs/LSS/player-camera.js';
import {loadMaterialPortChart} from '../docs/LSS/material-ports.js';

const read=name=>JSON.parse(readFileSync(new URL('../docs/LSS/data/'+name,import.meta.url)));
const spheres=read('reciprocal_seam_v4/player/spheres.json');
let checks=0;
const NEVER=65535;

// Shortest routes from one owner over the enrolled gateways, with the lowest first slot among equal routes.
function routes(wiring,source){
  const n=wiring.size,d=new Int32Array(n).fill(-1),slot=new Int8Array(n).fill(-1),queue=[source];d[source]=0;slot[source]=3;
  for(let h=0;h<queue.length;h++){
    const a=queue[h];
    for(let s=0;s<3;s++){
      const b=wiring.peers[3*a+s];if(b<0)continue;
      const via=a===source?s:slot[a];
      if(d[b]<0){d[b]=d[a]+1;slot[b]=via;queue.push(b);}
      else if(d[b]===d[a]+1&&via<slot[b])slot[b]=via;
    }
  }
  return {d,slot};
}

const sphereData={};
for(const record of spheres.levels.filter(l=>l.level<=4)){
  const sphere=settleSphere(record.level,spheres.seed),wiring=sphereWiring(sphere),j=runJournals(wiring);
  sphereData[record.level]={sphere,wiring,journals:j,record};
  // 1. Dispatch orders and the full scan.
  assert.ok(sameRecords(j,runJournals(wiring,{dispatch:'reverse'})),'reverse dispatch on Level '+record.level);
  if(record.level<=2){
    for(const seed of [1,5,9])assert.ok(sameRecords(j,runJournals(wiring,{dispatch:'any',seed})),'seeded dispatch '+seed+' on Level '+record.level);
    assert.ok(sameRecords(j,runJournals(wiring,{literal:true})),'full scan on Level '+record.level);
  }
  // Observer 0's records against the archived journal of the campaign.
  const words=new Uint16Array(sphere.owners).fill(NEVER);
  for(let o=0;o<sphere.owners;o++){const v=j.held(0,o);if(v>=0)words[o]=v<<4|sphere.home[o]<<2|j.supplier[o];}
  const digests=await sphereDigests(sphere,{words});
  assert.equal(digests.journal,record.journal_sha256,'observer 0’s v4 records on Level '+record.level);
  // Every journal against the shortest routes, and the seal one comparison after the farthest origin.
  if(record.level<=3)for(let u=0;u<j.size;u++){
    const {d,slot}=routes(wiring,u);let far=0;
    for(let o=0;o<j.size;o++){assert.equal(j.held(u,o),d[o]);if(d[o]>=0){assert.equal(j.supplier[u*j.size+o],slot[o]);far=Math.max(far,d[o]);}}
    assert.equal(j.last[u],far);assert.equal(j.sealed[u],1);
  }
  checks++;
}
{
  const j=sphereData[2].journals;let productive=0,seals=0;
  for(let i=0;i<j.size;i++){productive+=j.last[i];seals+=j.sealed[i];}
  // The registered 320-observer preparation of the parent record (VERSIONED_REPAIR.md): 7,540 productive updates and 320 seals.
  assert.equal(productive,7540);assert.equal(seals,320);assert.equal(j.commits,7860);
  checks++;
}

// 2 and 3. Seals, and the order on the versioned records against the v3 reader.
for(const level of [1,2]){
  const {wiring,journals:j}=sphereData[level];
  const ports=Array.from({length:j.size},(_,a)=>[0,1,2].filter(s=>wiring.peers[3*a+s]>=0).map(s=>[s,wiring.peers[3*a+s]]));
  const v3wiring=wiringFromPorts({ports});
  for(const rule of ['credited','consultations']){
    const a=canonicalSet(v3wiring,{rule}),b=causalOrder(j,{rule});
    let seals=0;for(let y=0;y<b.size;y++)seals+=b.seal[y];
    assert.equal(seals,j.size);assert.equal(b.size,a.size+seals,'the v4 reader adds one seal per owner');
    for(let y=0;y<b.size;y++){
      if(!b.seal[y])for(let q=b.parentStart[y];q<b.parentStart[y+1];q++)assert.equal(b.seal[b.parents[q]],0,'a version reads no seal');
      else{assert.equal(b.version[y],j.last[b.owner[y]]+1);if(rule==='credited')assert.equal(b.parentStart[y+1]-b.parentStart[y],1);}
    }
    const map=Int32Array.from({length:a.size},(_,x)=>b.id(a.offsetOf(x),a.version[x]));
    assert.ok(map.every(y=>y>=0&&!b.seal[y]));
    const links=s=>{const out=[];for(let x=0;x<s.size;x++)for(let q=s.parentStart[x];q<s.parentStart[x+1];q++)out.push([s.parents[q],x]);return out;};
    const fromA=new Set(links(a).map(([p,x])=>map[p]+'>'+map[x])),fromB=new Set(links(b).filter(([p,x])=>!b.seal[p]&&!b.seal[x]).map(([p,x])=>p+'>'+x));
    assert.equal(fromA.size,fromB.size);for(const l of fromA)assert.ok(fromB.has(l),'link '+l+' on Level '+level+' '+rule);
    const ca=closure(a,Int32Array.from({length:a.size},(_,x)=>x)),versioned=Int32Array.from({length:b.size},(_,y)=>y).filter(y=>!b.seal[y]),cb=closure(b,versioned);
    for(let x=0;x<a.size;x++)for(let z=0;z<a.size;z++)if(x!==z&&ca.below(x,z)!==cb.below(cb.at[map[x]],cb.at[map[z]]))assert.fail('order of '+x+' and '+z+' on Level '+level+' '+rule);
    checks++;
  }
}

// 4. The chart scores of the consensus replay against a count over every pair of versioned records.
for(const level of [1,2]){
  const {sphere,journals}=sphereData[level],record=sphereData[level].record;
  const keys=Array.from({length:sphere.owners},(_,i)=>i),camera=sphereCamera(sphere,observerJournal(sphere),{keys,mouths:record.mouths,readings:record.readings});
  const built=consensusReplay(camera,sphere,{observer:0}),set=built.set;
  const component=[];for(let o=0;o<journals.size;o++)if(journals.held(0,o)>=0)component.push(o);
  const m=component.length,index=new Map(component.map((o,i)=>[o,i])),members=Int32Array.from({length:set.size},(_,x)=>x).filter(x=>index.has(set.owner[x]));
  const last=Int16Array.from(component,o=>journals.last[o]),antipodal=Math.max(...last),order=closure(set,members);
  const threshold=new Int16Array(m*m);
  // Any thresholds serve the comparison of the two counts: here a placeless threshold that varies by pair.
  for(let i=0;i<m;i++)for(let k=0;k<m;k++)threshold[i*m+k]=i===k?0:1+(i*7+k*7)%(antipodal+1);
  const fast=chartScores(set,members,component,component,index,last,threshold,antipodal);
  const charted=Array.from(members).filter(x=>!set.seal[x]);
  let kept=0,pairs=0;const hist=new Float64Array(2*(antipodal+2));let same=0;
  for(let p=0;p<charted.length;p++)for(let q=p+1;q<charted.length;q++){
    const x=charted[p],y=charted[q],a=index.get(set.owner[x]),b=index.get(set.owner[y]),d=set.version[y]-set.version[x];
    const related=order.below(order.at[x],order.at[y])||order.below(order.at[y],order.at[x]);
    pairs++;
    if(a===b){same++;if(related)kept++;continue;}
    if(related===(Math.abs(d)>=threshold[a*m+b]))kept++;
    hist[2*Math.abs(d)+(related?1:0)]++;
  }
  let best=0;for(let t=1;t<=antipodal+1;t++){let k=same;for(let ad=0;ad<=antipodal+1;ad++)k+=ad>=t?hist[2*ad+1]:hist[2*ad];best=Math.max(best,k);}
  assert.equal(fast.pairs,pairs);assert.equal(fast.sphere,kept);assert.equal(fast.placeless,best);
  if(level===2){
    // The replay's own scores equal those of the v3 replay, whose order is the closed form on the separations.
    const v3=await causalReplay({causal:{kind:'consensus',observer:0}},camera,new URLSearchParams());
    const said=v3.frames.at(-1).reading.match(/keeps the order of ([\d,]+) of ([\d,]+) pairs/);
    assert.equal(built.scores.sphere_kept,Number(said[1].replaceAll(',','')));assert.equal(built.scores.pairs,Number(said[2].replaceAll(',','')));
    assert.equal(built.scores.seals,317);assert.equal(built.scores.versioned+built.scores.seals,built.scores.records);
    assert.match(built.meta,/^All 317 observers .* v4 reader$/);
  }
  checks++;
}

// 5. The Level 202 slice: observer 0's records equal the camera's arrivals, and the replay reads as before.
{
  const packet=read('reciprocal_seam_v4/player/journal.json'),chart=await loadMaterialPortChart('l202'),wide=decodeCamera(packet,{ports:chart.rule});
  for(const [scope,rule] of [['interval','credited'],['past','credited'],['interval','consultations'],['past','consultations']]){
    const built=growthReplay(wide,{tip:16,scope,rule}),j=built.journals,root=j.local[j.wiring.index.get(wide.center)];
    for(const cell of wide.cells){
      const i=j.local[j.wiring.index.get(cell.offset)];
      if(i<0)continue;
      const v=j.held(root,i);
      if(v>=0){assert.ok(cell.arrival,'arrival of '+cell.offset);assert.equal(v,cell.arrival[0]);assert.equal(j.supplier[root*j.size+i],cell.arrival[1]);}
      else assert.ok(!cell.arrival||cell.arrival[0]>j.last[root],'origin '+cell.offset+' arrives later than the run');
    }
    const v3=await causalReplay({causal:{kind:'growth',tip:16}},wide,new URLSearchParams({scope,rule}));
    assert.deepEqual(built.frames.map(f=>f.reading),v3.frames.map(f=>f.reading),'slice readings, '+scope+', '+rule);
    assert.match(built.meta,/v4 reader$/);
  }
  checks++;
}

// 6. Release records: the comparisons alternate as in the release player, and a wait reads only its own record.
for(const birthFirst of [true,false]){
  const contacts=birthFirst?[[0,1],[0,2]]:[[0,2],[0,1]],set=releaseOrder(contacts,8);
  for(let k=1;k<=8;k++){
    const partner=(k%2===1)===birthFirst?1:2,waiter=3-partner;
    for(const p of [0,partner]){const x=set.id(p,k);assert.equal(set.kinds[x],1);assert.deepEqual(Array.from(set.parents.subarray(set.parentStart[x],set.parentStart[x+1])),[set.id(0,k-1),set.id(partner,k-1)].sort((a,b)=>a-b));}
    const w=set.id(waiter,k);assert.equal(set.kinds[w],2);assert.deepEqual(Array.from(set.parents.subarray(set.parentStart[w],set.parentStart[w+1])),[set.id(waiter,k-1)]);
  }
  checks++;
}

// A window of counts holds the same records and links as the whole order, less the links into earlier counts.
{
  const whole=releaseOrder([[0,1],[0,2]],20),part=releaseOrder([[0,1],[0,2]],20,12);
  assert.equal(part.size,27);
  for(let k=12;k<=20;k++)for(let p=0;p<3;p++){
    const x=part.id(p,k),y=whole.id(p,k),inner=Array.from(part.parents.subarray(part.parentStart[x],part.parentStart[x+1]),q=>[part.owner[q],part.version[q]].join('/'));
    const outer=Array.from(whole.parents.subarray(whole.parentStart[y],whole.parentStart[y+1]),q=>[whole.owner[q],whole.version[q]]).filter(([,v])=>v>=12).map(r=>r.join('/'));
    assert.deepEqual(inner,outer);assert.equal(part.kinds[x],whole.kinds[y]);
  }
  checks++;
}

// Controls.
{
  const {sphere,wiring,journals}=sphereData[1],copy={...journals,supplier:journals.supplier.slice()};
  const k=copy.supplier.findIndex((s,i)=>s>=0&&s<3&&i%journals.size!==Math.floor(i/journals.size));
  copy.supplier[k]=(copy.supplier[k]+1)%3;
  assert.equal(sameRecords(journals,copy),false,'a changed supplier is detected');
  const cap=new Int32Array(wiring.size).fill(2);
  assert.throws(()=>runJournals(wiring,{owners:[0],cap}),/outside this run/);
  // Without one enrolled gateway the transactions write another journal for observer 0, and the archive refuses it.
  const cut={...sphere,offered:sphere.offered.slice()},gate=[0,1,2].find(slot=>wiring.peers[slot]>=0);
  cut.offered[0]&=~(1<<gate);
  const other=runJournals(sphereWiring(cut)),words=new Uint16Array(sphere.owners).fill(NEVER);
  for(let o=0;o<sphere.owners;o++){const v=other.held(0,o);if(v>=0)words[o]=v<<4|sphere.home[o]<<2|other.supplier[o];}
  assert.notEqual((await sphereDigests(sphere,{words})).journal,sphereData[1].record.journal_sha256,'a missing gateway is detected');
  checks++;
}

console.log('v4 causal set reader: '+checks+' groups of checks passed (dispatch orders and the full scan, observer 0 against the archived journals of Levels 1 to 4, every journal against the shortest routes, the registered 7,540 updates and 320 seals, the order on versions against the v3 reader, chart scores against every pair, the slice against run r13952, the release layers and three controls that fail).');
