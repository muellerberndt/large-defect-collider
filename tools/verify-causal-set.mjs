// Check the observer causal set against the research receipts of release 20261203-electric-seams-v1
// and against independent brute-force counts. The pinned numbers are quoted from the research
// repository's observer-past.json, causal.json, chain-readout.json, causal-reading.json and causal-growth.json.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {decodeCamera} from '../docs/LSS/player-camera.js';
import {enrolledBall,enrolledSphere,offers,homeLoad,registeredSeeds} from '../docs/LSS/native-preparation.js';
import {wholeSpherePorts} from '../docs/LSS/whole-sphere.js';
import {enrolledWiring,wiringFromPorts,causalSet,canonicalSet,scopeEvents,orderStatistics,orderAxioms,agreement,growth,certifiedReach,firstReceipts,
  between,downSet,pastOf,chartAgreement,orderRecord,myrheimMeyer,flatOrderingFraction,rules,joinHistories,orderFromLinks} from '../docs/LSS/causal-set.js';

const data=new URL('../docs/LSS/data/',import.meta.url);
const camera=async name=>decodeCamera(JSON.parse(await readFile(new URL('player-electric/'+name+'.json',data))));
const stats=(set,scope,tip,options)=>orderStatistics(set,scopeEvents(set,{scope,tip}),options);

// Level 202, radius-3,000 cut. Observer 0 is the central receiver.
const level202=await camera('journal'),wiring=enrolledWiring(level202),centre=level202.center;
assert.equal(centre,1597151118);
assert.deepEqual(certifiedReach(wiring,centre),{tip:82,sealed:false,owners:10169});

// The reconstructed first receipts equal the archived central journal on every reported owner.
{
  const archived=new Map(level202.cells.filter(c=>c.arrival).map(c=>[c.offset,c.arrival]));
  const {receipts,complete}=firstReceipts(wiring,centre,82);
  assert.ok(complete);
  let checked=0;
  for(const r of receipts){
    const arrival=archived.get(r.offset);
    assert.ok(arrival,'missing archived receipt at '+r.offset);
    assert.deepEqual([r.version,r.slot],arrival.slice(0,2));checked++;
  }
  assert.equal(checked,9510);
}

// Past and closed interval at six tips: events, owners, ordered pairs, links.
const productive={
  4:[49,20,313,19,9,81,38,17,46],8:[271,86,5910,78,20,1248,207,76,1095],16:[1951,344,220001,455,85,29682,1333,453,28775],
  24:[6304,786,2155114,1509,187,282824,4800,1507,279809],32:[14758,1405,11269945,3543,329,1514182,11694,3541,1507099],
  48:[48836,3207,118795414,11693,737,16349380,39738,11691,16325997]};
const full=causalSet(wiring,centre,{tip:48});
assert.deepEqual([full.tip,full.requestedTip,full.certifiedThrough,full.sealed],[48,48,82,false]);
assert.equal(full.size,48836);assert.equal(full.parents.length,165000);
for(const [tip,[events,owners,pairs,closedEvents,closedOwners,closedPairs,closedLinks,openEvents,openPairs]] of Object.entries(productive)){
  const k=Number(tip),set=causalSet(wiring,centre,{tip:k});
  const past=stats(set,'past'),closed=stats(set,'interval'),open=stats(set,'interior');
  assert.deepEqual([past.events,past.owners,past.ordered],[events,owners,pairs]);
  assert.deepEqual([closed.events,closed.owners,closed.ordered,closed.links,closed.directLinks],[closedEvents,closedOwners,closedPairs,closedLinks,closedLinks]);
  assert.deepEqual([open.events,open.ordered],[openEvents,openPairs]);
  assert.equal(closed.longestChain,k+1);
  // The history computed once at tip 48 contains every earlier tip as a nested scope.
  const nested=stats(full,'interval',k,{keep:false}),nestedPast=scopeEvents(full,{scope:'past',tip:k});
  assert.deepEqual([nested.events,nested.ordered,nested.links,nestedPast.length],[closedEvents,closedPairs,closedLinks,events]);
}

// The exported order of the tip-16 past is byte-identical to the research deposit.
{
  const set=causalSet(wiring,centre,{tip:16}),members=scopeEvents(set,{scope:'past'});
  const source={release:'20261203-electric-seams-v1',run:'level202-r3000'};
  const record=orderRecord(set,members,{addressBase:level202.addressBase,scope:'past',source});
  assert.deepEqual([record.rule,record.tip_version,record.requested_tip_version,record.last_certified_version,record.journal_sealed,record.cut_owners,record.cut_open_owners],
    ['credited',16,16,82,false,10210,235]);
  assert.throws(()=>orderRecord(set,members,{scope:'past'}),/manifest/);
  assert.equal(record.events_owner_offset_and_version.length,1951);assert.equal(record.covers_earlier_later_indices.length,5878);
  const deposit=JSON.stringify({schema:'reciprocal-seam-v3.observer-read-from.v1',key_offset_base:record.key_offset_base,center_offset:record.center_offset,
    tip_version:16,events_owner_offset_and_version:record.events_owner_offset_and_version,covers_earlier_later_indices:record.covers_earlier_later_indices})+'\n';
  assert.equal(createHash('sha256').update(deposit).digest('hex'),'1966b05902bb43d740bb258b0766fc413c6451ceaf22f7c1743e982a71971649');
  const own=record.covers_earlier_later_indices.filter(([a,b])=>record.events_owner_offset_and_version[a][0]===record.events_owner_offset_and_version[b][0]).length;
  assert.deepEqual([own,5878-own],[1607,4271]);
}

// Chain and interval counts on the open interval, and the first tip where the two readings differ.
{
  const chain={4:{credited:[[17,46,33,0],[30,6,6,1,3]],consultations:[[17,46,33,0],[30,6,6,1,3]]},
    6:{credited:[[41,298,776,846],[95,60,53,4,40,2,2,6,20,0,0,4,3,2,4,0,0,2,1]],consultations:[[41,301,787,855],[96,62,50,5,42,0,4,6,20,0,0,2,5,2,4,0,0,2,1]]}};
  for(const [tip,readings] of Object.entries(chain))for(const [rule,[chains,intervals]] of Object.entries(readings)){
    const open=stats(causalSet(wiring,centre,{tip:Number(tip),rule}),'interior');
    assert.deepEqual(open.chains,chains);assert.deepEqual(open.intervals,intervals);assert.equal(open.links,intervals[0]);
  }
  const windows=[[1,2,1,0],[2,6,9,0],[3,10,27,0],[4,19,81,0],[5,28,176,0],[6,43,381,3]];
  for(const [tip,events,pairs,extra] of windows){
    const a=causalSet(wiring,centre,{tip}),b=causalSet(wiring,centre,{tip,rule:'consultations'});
    const first=scopeEvents(a),second=scopeEvents(b),left=orderStatistics(a,first),right=orderStatistics(b,second);
    const label=(set,members)=>Array.from(members,x=>set.offsetOf(x)+'/'+set.version[x]);
    assert.deepEqual(label(a,first),label(b,second));
    assert.deepEqual([left.events,left.ordered,right.ordered-left.ordered],[events,pairs,extra]);
  }
  const a=causalSet(wiring,centre,{tip:6}),b=causalSet(wiring,centre,{tip:6,rule:'consultations'});
  const sources=x=>Array.from(a.parents.subarray(a.parentStart[x],a.parentStart[x+1]),q=>[a.offsetOf(q),a.version[q]]);
  assert.deepEqual(sources(a.id(1597151114,3)),[[1597151114,2],[1597151115,2],[1597151161,2]]);
  assert.ok(!pastOf(a,a.id(1597151114,3)).seen[a.id(1597151117,2)]);
  assert.ok(pastOf(b,b.id(1597151114,3)).seen[b.id(1597151117,2)]);
}

// All consultations: two events are ordered exactly when the version gap reaches the enrolled distance.
{
  const consult={16:[456,86,30137],32:[3660,344,1588178],48:[12366,786,17710620]};
  for(const [tip,[events,owners,pairs]] of Object.entries(consult)){
    const closed=stats(causalSet(wiring,centre,{tip:Number(tip),rule:'consultations'}),'interval');
    assert.deepEqual([closed.events,closed.owners,closed.ordered],[events,owners,pairs]);
  }
  const set=causalSet(wiring,centre,{tip:16,rule:'consultations'}),members=scopeEvents(set),closed=orderStatistics(set,members);
  const distance=new Map();
  for(const x of members){
    const offset=set.offsetOf(x);
    if(!distance.has(offset))distance.set(offset,new Map(firstReceipts(wiring,offset,16).receipts.map(r=>[r.offset,r.version])));
  }
  for(let i=0;i<members.length;i++)for(let j=i+1;j<members.length;j++){
    const gap=set.version[members[j]]-set.version[members[i]],hops=distance.get(set.offsetOf(members[i])).get(set.offsetOf(members[j]));
    assert.equal(closed.related(i,j),gap>0&&hops<=gap);
  }
}

// Sixteen-version intervals between two of observer 0's own records hold the same counts at every start.
for(let start=0;start<=32;start++){
  const members=between(full,full.id(centre,start),full.id(centre,start+16));
  const interior=orderStatistics(full,members.subarray(1,-1));
  assert.deepEqual([members.length,interior.events,interior.ordered],[455,453,28775]);
}

// A second receiver reconstructs the same links on every event the two pasts share.
{
  const peer=1597151106,a=causalSet(wiring,centre,{tip:16}),b=causalSet(wiring,peer,{tip:16});
  const key=(set,x)=>set.offsetOf(x)+'/'+set.version[x];
  const sources=set=>new Map(Array.from({length:set.size},(_,x)=>[key(set,x),
    Array.from(set.parents.subarray(set.parentStart[x],set.parentStart[x+1]),q=>key(set,q)).join(' ')]));
  const left=sources(a),right=sources(b),shared=[...left.keys()].filter(k=>right.has(k));
  assert.deepEqual([b.size,shared.length,a.size-shared.length,b.size-shared.length],[2031,1811,140,220]);
  let links=0;
  for(const k of shared){assert.equal(left.get(k),right.get(k));links+=left.get(k)?left.get(k).split(' ').length:0;}
  assert.equal(links,5433);
}

// Both saved flat charts reproduce every pair of the 19-event interval.
{
  const witness=JSON.parse(await readFile(new URL('observer-volume.json',data))).metric_witness;
  const set=causalSet(wiring,centre,{tip:witness.tip_version}),members=scopeEvents(set),closed=orderStatistics(set,members);
  const saved=new Map(witness.events.map(e=>[e.owner_offset+'/'+e.version,e]));
  assert.equal(saved.size,members.length);
  for(const chart of ['flat','lifted']){
    const check=chartAgreement(members,closed,x=>saved.get(set.offsetOf(x)+'/'+set.version[x])[chart]);
    assert.deepEqual(check,{pairs:171,agree:171,timelikeOrdered:81,spacelikeUnordered:90,lightlikeOrdered:0,lightlikeUnordered:0,misses:0});
  }
  assert.deepEqual([closed.ordered,closed.unordered],[witness.ordered,witness.incomparable]);
  // A chart that moves the lifted station too far breaks the order.
  const far=chartAgreement(members,closed,x=>{const p=saved.get(set.offsetOf(x)+'/'+set.version[x]).lifted;return [p[0],p[1],p[2],p[3]*2];});
  assert.ok(far.agree<171&&far.misses>0&&far.agree+far.misses+far.lightlikeOrdered+far.lightlikeUnordered===171);
}

// A tip that the cut does not certify is refused, so no uncertified record enters a comparison.
{
  const rim=level202.cells.find(c=>c.ring===82&&c.neighbors.some(p=>p.enrolled&&!p.verified)).offset;
  assert.equal(certifiedReach(wiring,rim).tip,0);
  assert.throws(()=>causalSet(wiring,rim,{tip:3}),/certifies observer \d+ through version 0/);
  assert.equal(causalSet(wiring,rim,{tip:0}).size,1);
  assert.throws(()=>causalSet(wiring,centre,{tip:83}),/through version 82/);
  assert.equal(causalSet(wiring,centre,{tip:82}).certifiedThrough,82);
  // A path of seven owners, observed from its middle. As a settled run the journal seals at version 3.
  // As a cut whose owners 2 and 4 have enrolled gateways leading outside, it certifies version 1 only.
  const ports=Array.from({length:7},(_,i)=>[...(i?[[0,i-1]]:[]),...(i<6?[[1,i+1]]:[])]);
  const settled=wiringFromPorts({ports}),cut=wiringFromPorts({ports,open:[2,4]});
  assert.deepEqual([certifiedReach(settled,3),certifiedReach(cut,3)],[{tip:3,sealed:true,owners:7},{tip:1,sealed:false,owners:7}]);
  assert.throws(()=>causalSet(cut,3,{tip:3}),/through version 1/);
  assert.equal(causalSet(settled,3,{tip:9}).tip,3);
  const a=causalSet(settled,3,{tip:1}),b=causalSet(cut,3,{tip:1}),source={release:'test',run:'path'};
  const first=orderRecord(a,scopeEvents(a,{scope:'past'}),{scope:'past',source}),second=orderRecord(b,scopeEvents(b,{scope:'past'}),{scope:'past',source});
  // The same certified events are exported, and the two records still differ in what they state about the cut.
  assert.deepEqual(first.events_owner_offset_and_version,[[2,0],[3,0],[4,0],[3,1]]);
  assert.deepEqual(first.events_owner_offset_and_version,second.events_owner_offset_and_version);
  assert.deepEqual([first.last_certified_version,first.journal_sealed,first.cut_open_owners],[3,true,0]);
  assert.deepEqual([second.last_certified_version,second.journal_sealed,second.cut_open_owners],[1,false,2]);
  assert.notEqual(JSON.stringify(first),JSON.stringify(second));
  // Histories with no shared event leave nothing to compare. Different reading rules are refused.
  const apart=agreement(causalSet(settled,0,{tip:0}),causalSet(settled,6,{tip:0}));
  assert.deepEqual([apart.comparable,apart.shared,apart.sameSources],[false,0,null]);
  assert.throws(()=>agreement(a,causalSet(settled,3,{tip:1,rule:'consultations'})),/different reading rules/);
}

// Chart signs are exact. This separation is spacelike by one unit and positive in double precision.
{
  const pair=links=>{
    const set={size:2,parentStart:Int32Array.from(links?[0,0,1]:[0,0,0]),parents:Int32Array.from(links?[0]:[]),owner:Int32Array.from([0,1]),version:Int32Array.from([0,1])};
    return orderStatistics(set,Int32Array.from([0,1]));
  };
  const members=[0,1],far=[2**40+1,2**20+1,2**40,2**20-1],[t,x,y,z]=far;
  assert.ok(t*t-x*x-y*y-z*z>0);
  assert.equal(BigInt(t)**2n-BigInt(x)**2n-BigInt(y)**2n-BigInt(z)**2n,-1n);
  const at=point=>i=>i?point:[0,0,0,0];
  assert.deepEqual(chartAgreement(members,pair(false),at(far)),{pairs:1,agree:1,timelikeOrdered:0,spacelikeUnordered:1,lightlikeOrdered:0,lightlikeUnordered:0,misses:0});
  assert.equal(chartAgreement(members,pair(true),at(far)).misses,1);
  assert.equal(chartAgreement(members,pair(true),at(far.map(String))).misses,1);
  // A pair on the light cone is counted apart from the timelike and spacelike pairs.
  assert.deepEqual(chartAgreement(members,pair(true),at([5,3,4,0])),{pairs:1,agree:0,timelikeOrdered:0,spacelikeUnordered:0,lightlikeOrdered:1,lightlikeUnordered:0,misses:0});
  assert.equal(chartAgreement(members,pair(false),at([5,3,4,0])).lightlikeUnordered,1);
  assert.equal(chartAgreement(members,pair(true),at([-5,3,4,0])).misses,1);
  assert.equal(chartAgreement(members,pair(true),at([5,3,0,0])).timelikeOrdered,1);
  assert.throws(()=>chartAgreement(members,pair(true),at([1.5,0,0,0])),/integers/);
}

// Complete Level 2 sphere, observer 0, at every local tick and under both readings.
{
  const sphere=enrolledWiring(await camera('birth-level2'));
  const growth={credited:{
    closed:[1,2,6,10,16,22,33,44,60,76,99,122,153,184,224,264,318,372,439,506,578,653,744,836,874],
    past:[1,5,13,26,42,66,99,142,197,267,351,455,581,723,887,1064,1257,1472,1707,1960,2209,2468,2737,3014,3109],
    pairs:[0,1,9,27,62,127,256,468,809,1319,2101,3213,4817,6999,9978,13867,19042,25705,34367,45300,58087,74078,94089,118269,127490]},
  consultations:{
    closed:[1,2,6,10,18,26,39,52,71,90,117,144,180,216,262,308,367,426,500,574,663,752,861,970,1104],
    past:[1,5,13,26,45,72,108,154,213,287,376,485,619,779,961,1160,1376,1611,1867,2144,2435,2736,3046,3362,3679],
    pairs:[0,1,9,27,77,169,353,644,1132,1853,2959,4508,6734,9738,13832,19152,26172,35097,46589,60933,78959,101008,128188,160939,201029]}};
  assert.deepEqual(certifiedReach(sphere,0),{tip:24,sealed:true,owners:317});
  let events=0;
  for(let owner=0;owner<320;owner++)events+=certifiedReach(sphere,owner).tip+1;
  assert.equal(events,7860);
  for(const [rule,expected] of Object.entries(growth)){
    const set=causalSet(sphere,0,{tip:40,rule});
    assert.deepEqual([set.tip,set.requestedTip,set.certifiedThrough,set.sealed],[24,40,24,true]);
    for(let tip=0;tip<=24;tip++){
      const closed=stats(set,'interval',tip);
      assert.deepEqual([closed.events,scopeEvents(set,{scope:'past',tip}).length,closed.ordered??0],
        [expected.closed[tip],expected.past[tip],expected.pairs[tip]]);
      const direct=stats(causalSet(sphere,0,{tip,rule}),'interval');
      assert.deepEqual([direct.events,direct.ordered??0],[closed.events,closed.ordered??0]);
    }
  }
}

// Independent counts on small synthetic orders and on random cuts.
{
  const synthetic=links=>{
    const size=links.length,parentStart=new Int32Array(size+1),list=[];
    links.forEach((sources,x)=>{parentStart[x]=list.length;list.push(...sources);});
    parentStart[size]=list.length;
    return {size,parentStart,parents:Int32Array.from(list),owner:Int32Array.from({length:size},(_,x)=>x),version:new Int32Array(size)};
  };
  const all=set=>Int32Array.from({length:set.size},(_,x)=>x);
  const brute=set=>{
    const n=set.size,below=Array.from({length:n},()=>new Set());
    for(let x=0;x<n;x++)for(let q=set.parentStart[x];q<set.parentStart[x+1];q++){below[x].add(set.parents[q]);for(const y of below[set.parents[q]])below[x].add(y);}
    let ordered=0,three=0,four=0;const intervals=[];
    for(let b=0;b<n;b++)for(const a of below[b]){
      ordered++;
      const inside=[...below[b]].filter(z=>below[z].has(a));
      intervals[inside.length]=(intervals[inside.length]??0)+1;three+=inside.length;
      for(const z of inside)for(const y of inside)if(below[z].has(y))four++;
    }
    return {ordered,chains:[n,ordered,three,four],intervals:Array.from(intervals,v=>v??0)};
  };
  const chain=orderStatistics(synthetic([[],[0],[1],[2],[3]]),all({size:5}));
  assert.deepEqual([chain.chains,chain.intervals,chain.orderingFraction,chain.longestChain],[[5,10,10,5],[4,3,2,1],1,5]);
  const loose=orderStatistics(synthetic([[],[],[],[],[]]),all({size:5}));
  assert.deepEqual([loose.chains,loose.orderingFraction,loose.longestChain],[[5,0,0,0],0,1]);
  const diamond=orderStatistics(synthetic([[],[0],[0],[1,2]]),all({size:4}));
  assert.deepEqual([diamond.chains,diamond.intervals,diamond.links],[[4,5,2,0],[4,0,1],4]);
  // A shortcut beside a longer route is a direct link and no link of the order.
  assert.equal(orderStatistics(synthetic([[],[0],[0,1]]),all({size:3})).links,2);
  let seed=20261205;
  const random=()=>(seed=Math.imul(seed^seed>>>15,2246822519)+0x9e3779b9|0,(seed>>>0)/2**32);
  for(let trial=0;trial<40;trial++){
    const size=2+Math.floor(random()*60),set=synthetic(Array.from({length:size},(_,x)=>Array.from({length:x},(_,y)=>y).filter(()=>random()<.08)));
    const fast=orderStatistics(set,all(set)),slow=brute(set),lean=orderStatistics(set,all(set),{keep:false});
    assert.deepEqual([fast.ordered,fast.chains,fast.intervals],[slow.ordered,slow.chains,slow.intervals]);
    assert.deepEqual([lean.ordered,lean.chains,lean.links],[fast.ordered,fast.chains,fast.links]);
    assert.equal(fast.links,slow.intervals[0]??0);
  }
  // A cut supplied as plain ports gives the same history as the decoded camera.
  const cells=level202.cells.filter(c=>c.ring<=12),inside=new Set(cells.map(c=>c.offset));
  const plain=wiringFromPorts({owners:cells.map(c=>c.offset),
    ports:cells.map(c=>c.neighbors.filter(p=>p.enrolled&&inside.has(p.offset)).map(p=>[p.slot,p.offset])),
    open:cells.filter(c=>c.neighbors.some(p=>p.enrolled&&!inside.has(p.offset))).map(c=>c.offset)});
  const reach=certifiedReach(plain,centre).tip,a=causalSet(plain,centre,{tip:reach}),b=causalSet(wiring,centre,{tip:reach});
  assert.ok(reach>=12);
  assert.deepEqual([a.size,Array.from(a.parents)],[b.size,Array.from(b.parents)]);
  assert.throws(()=>wiringFromPorts({ports:[[[0,1]],[]]}),/One-ended/);
  // Three gateways of one owner lead to three different owners, as in the research engine.
  assert.throws(()=>wiringFromPorts({ports:[[[0,1],[1,1]],[[0,0],[1,0]]]}),/lead to one owner/);
  // A joined history names no event beyond the versions it holds.
  const first=causalSet(wiring,centre,{tip:4}),other=causalSet(wiring,first.offsetOf(first.parents[first.parentStart[first.apex]+1]??first.apex),{tip:3}),joined=joinHistories(first,other);
  assert.equal(joined.offsetOf(joined.id(centre,4)),centre);
  for(const k of [5,6,-1,2.5])assert.equal(joined.id(centre,k),-1);
}
// An event with 300 direct sources keeps its exact counts.
{
  const events=Array.from({length:301},(_,i)=>[i,i===300?1:0]),links=Array.from({length:300},(_,i)=>[i,300]);
  const fan=orderFromLinks(events,links),counts=orderStatistics(fan,Int32Array.from({length:301},(_,i)=>i));
  assert.deepEqual([counts.directLinks,counts.links,counts.ordered,Math.max(...counts.perEvent.sources),Math.max(...counts.perEvent.linksInto)],[300,300,300,300,300]);
}

// Flat reference fractions and their inverse.
for(const [d,fraction] of [[1,1],[2,1/2],[3,8/35],[4,1/10]]){
  assert.ok(Math.abs(flatOrderingFraction(d)-fraction)<1e-12);
  assert.ok(Math.abs(myrheimMeyer(fraction)-d)<1e-9);
}
assert.equal(myrheimMeyer(0),null);

// The rules of a causal set and one canonical order per settlement.
// `literal` executes the journal rule itself: each owner keeps its catalogue of origins per
// version and commits a version once every enrolled neighbour offers the previous one or
// has sealed. It shares no code with the distance replay. Its commit order is the schedule.
function literal(wiring,rule,schedule){
  const n=wiring.size,W=n+31>>>5,books=[],sources=[],sealed=new Uint8Array(n),name=(u,k)=>wiring.offsets[u]+'/'+k;
  for(let u=0;u<n;u++){const home=new Uint32Array(W);home[u>>>5]|=1<<(u&31);books.push([home]);sources.push([[]]);}
  let seed=typeof schedule==='number'?schedule:0;
  const random=()=>(seed=Math.imul(seed^seed>>>15,2246822519)+0x9e3779b9|0,(seed>>>0)/2**32);
  const turn=()=>{
    const order=Array.from({length:n},(_,u)=>u);
    if(schedule==='descending')order.reverse();
    if(typeof schedule==='number'){for(let i=n-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}return order.filter(()=>random()<.5);}
    return order;
  };
  for(let idle=0;idle<64;){
    let moved=false;
    for(const u of turn()){
      if(sealed[u]||wiring.open[u])continue;
      const r=books[u].length,peers=[0,1,2].map(s=>wiring.peers[3*u+s]).filter(p=>p>=0);
      if(!peers.every(p=>books[p].length>=r||sealed[p]))continue;
      const merged=books[u][r-1].slice(),cited=[[wiring.rank[u],name(u,r-1)]];
      for(const p of peers){
        const at=Math.min(r-1,books[p].length-1),offered=books[p][at];
        let fresh=false;
        for(let w=0;w<W;w++){if(offered[w]&~merged[w])fresh=true;merged[w]|=offered[w];}
        if(fresh)assert.equal(at,r-1);
        if(fresh||rule==='consultations')cited.push([wiring.rank[p],name(p,at)]);
      }
      moved=true;
      if(merged.every((word,w)=>word===books[u][r-1][w])){sealed[u]=1;continue;}
      books[u].push(merged);sources[u].push(cited.sort((a,b)=>a[0]-b[0]).map(c=>c[1]));
    }
    idle=moved?0:idle+1;
  }
  const record=new Map();
  for(let u=0;u<n;u++)books[u].forEach((_,k)=>record.set(name(u,k),sources[u][k].join(' ')));
  return record;
}
const recorded=set=>new Map(Array.from({length:set.size},(_,x)=>[set.offsetOf(x)+'/'+set.version[x],
  Array.from(set.parents.subarray(set.parentStart[x],set.parentStart[x+1]),q=>set.offsetOf(q)+'/'+set.version[q]).join(' ')]));
const sameRecord=(a,b)=>{assert.equal(a.size,b.size);for(const [event,cited] of a)assert.equal(b.get(event),cited,event);};
const lawful=report=>assert.deepEqual([report.acyclic,report.irreflexive,report.antisymmetric,report.transitive,report.locallyFinite],[true,true,true,true,true]);
// Two readings of the same events carry the same order when every pair gets the same label.
function sameOrder(a,first,b,second){
  const left=orderStatistics(a,first),right=orderStatistics(b,second);
  let pairs=0;
  for(let i=0;i<first.length;i++)for(let j=i+1;j<first.length;j++){assert.equal(left.related(i,j),right.related(i,j));pairs++;}
  return pairs;
}
{
  const sphere=enrolledWiring(await camera('birth-level2'));
  for(const rule of rules){
    // One order for the whole settlement, the same under every commit schedule.
    const canon=canonicalSet(sphere,{rule}),axioms=orderAxioms(canon);
    assert.equal(canon.size,7860);lawful(axioms);
    assert.equal(axioms.orderedPairs,orderStatistics(canon,Int32Array.from({length:canon.size},(_,x)=>x),{keep:false}).ordered);
    for(const schedule of ['ascending','descending',1,2,3])sameRecord(literal(sphere,rule,schedule),recorded(canon));
    // Every observer's history is the past of its last record in that one order.
    let events=0;
    for(let owner=0;owner<320;owner++){
      const last=certifiedReach(sphere,owner).tip,set=causalSet(sphere,owner,{tip:last,rule}),check=agreement(set,canon);
      assert.ok(check.sameSources);assert.equal(check.shared,set.size);
      assert.deepEqual(Array.from(check.second),Array.from(downSet(canon,canon.id(owner,last))));
      events+=last+1;
    }
    assert.equal(events,canon.size);
  }
  // Observer 0 and its three enrolled neighbours: every pair of shared events gets the same label
  // in both histories and in the canonical order.
  const canon=canonicalSet(sphere),views=[0,...[0,1,2].map(s=>sphere.offsets[sphere.peers[s]])].map(o=>causalSet(sphere,o,{tip:certifiedReach(sphere,o).tip}));
  for(const set of views)lawful(orderAxioms(set));
  for(let i=0;i<views.length;i++){
    const withCanon=agreement(views[i],canon);
    assert.equal(sameOrder(views[i],withCanon.first,canon,withCanon.second),views[i].size*(views[i].size-1)/2);
    for(let j=i+1;j<views.length;j++){
      const check=agreement(views[i],views[j]);
      assert.ok(check.sameSources&&check.shared>1000);
      assert.equal(sameOrder(views[i],check.first,views[j],check.second),check.shared*(check.shared-1)/2);
    }
  }
  // Counts do not depend on how the events are listed.
  const set=views[0],members=scopeEvents(set),listed=orderStatistics(set,members);
  const shuffled=Array.from(members).sort((x,y)=>set.version[x]-set.version[y]||set.offsetOf(y)-set.offsetOf(x)),index=new Map(shuffled.map((x,i)=>[x,i]));
  const relisted={size:shuffled.length,owner:Int32Array.from(shuffled,x=>set.owner[x]),version:Int32Array.from(shuffled,x=>set.version[x]),parentStart:new Int32Array(shuffled.length+1),parents:null};
  const cited=[];
  shuffled.forEach((x,i)=>{relisted.parentStart[i]=cited.length;for(let q=set.parentStart[x];q<set.parentStart[x+1];q++)if(index.has(set.parents[q]))cited.push(index.get(set.parents[q]));});
  relisted.parentStart[shuffled.length]=cited.length;relisted.parents=Int32Array.from(cited);
  const again=orderStatistics(relisted,Int32Array.from({length:relisted.size},(_,x)=>x));
  assert.deepEqual([again.ordered,again.links,again.chains,again.intervals],[listed.ordered,listed.links,listed.chains,listed.intervals]);
}
{
  // On a cut of Level 202 the literal rule can only commit what the cut certifies. That is the canonical order.
  const cells=level202.cells.filter(c=>c.ring<=14),inside=new Set(cells.map(c=>c.offset));
  const part=wiringFromPorts({owners:cells.map(c=>c.offset),
    ports:cells.map(c=>c.neighbors.filter(p=>p.enrolled&&inside.has(p.offset)).map(p=>[p.slot,p.offset])),
    open:cells.filter(c=>c.neighbors.some(p=>p.enrolled&&!inside.has(p.offset))).map(c=>c.offset)});
  for(const rule of rules){
    const canon=canonicalSet(part,{rule});
    lawful(orderAxioms(canon));
    for(const schedule of ['ascending',7])sameRecord(literal(part,rule,schedule),recorded(canon));
    const reach=certifiedReach(part,centre).tip,set=causalSet(part,centre,{tip:reach,rule}),check=agreement(set,canon);
    assert.ok(reach>=14&&check.sameSources);assert.equal(check.shared,set.size);
    assert.equal(sameOrder(set,check.first,canon,check.second),set.size*(set.size-1)/2);
  }
  // Fifteen observers on the wide cut: each history obeys the rules and agrees with each other on all shared events.
  const canon=canonicalSet(wiring,{through:12}),named=level202.cells.filter(c=>c.ring<=2).map(c=>c.offset);
  const views=named.map(o=>causalSet(wiring,o,{tip:12}));
  for(const set of views){
    lawful(orderAxioms(set));
    const check=agreement(set,canon);
    assert.ok(check.sameSources);assert.equal(check.shared,set.size);
  }
  let compared=0;
  for(let i=0;i<views.length;i++)for(let j=i+1;j<views.length;j++){
    const check=agreement(views[i],views[j]);
    assert.ok(check.comparable&&check.sameSources);
    compared+=sameOrder(views[i],check.first,views[j],check.second);
  }
  assert.ok(compared>1e6);
  lawful(orderAxioms(full,scopeEvents(full,{tip:32})));
  assert.ok(orderAxioms(full).acyclic);
}

// Detector control for the dimension reading: points sprinkled uniformly into flat causal
// diamonds read their own dimension, and the growth table repeats the direct counts.
{
  let seed=77;
  const random=()=>(seed=Math.imul(seed^seed>>>15,2246822519)+0x9e3779b9|0,(seed>>>0)/2**32);
  for(const dimension of [2,3,4]){
    const points=[];
    while(points.length<1500){
      const point=Array.from({length:dimension},()=>2*random()-1);
      if(Math.hypot(...point.slice(1))<1-Math.abs(point[0]))points.push(point);
    }
    points.sort((a,b)=>a[0]-b[0]);
    const parentStart=new Int32Array(points.length+1),cited=[];
    points.forEach((b,j)=>{
      parentStart[j]=cited.length;
      for(let i=0;i<j;i++)if(b[0]-points[i][0]>Math.hypot(...b.slice(1).map((v,k)=>v-points[i][k+1])))cited.push(i);
    });
    parentStart[points.length]=cited.length;
    const sprinkled={size:points.length,parentStart,parents:Int32Array.from(cited),owner:Int32Array.from(points.keys()),version:new Int32Array(points.length)};
    const read=myrheimMeyer(orderStatistics(sprinkled,Int32Array.from(points.keys()),{keep:false}).orderingFraction);
    assert.ok(Math.abs(read-dimension)<.12,'flat '+dimension+' reads '+read);
  }
  const rows=growth(full);
  for(const [tip,[,,,events,,pairs,links,inside,between]] of Object.entries(productive)){
    const row=rows[tip];
    assert.deepEqual([row.events,row.ordered,row.links,row.interiorEvents,row.interiorOrdered],[events,pairs,links,inside,between]);
  }
  // Regression values of the reading on observer 0's interior at tips 48 and 82.
  const wide=growth(causalSet(wiring,centre,{tip:82})).at(-1);
  assert.equal(wide.events,58429);assert.equal(wide.ordered,389189463);
  assert.ok(Math.abs(myrheimMeyer(rows[48].interiorFraction)-2.9454)<1e-3);
  assert.ok(Math.abs(myrheimMeyer(wide.interiorFraction)-3.0034)<1e-3);
}
// The registered preparation replayed from its seed. Loads and gateway offers follow from the
// owner's key, so the collider rebuilds the enrolled wiring of a sphere or slice without the archive.
{
  let loads=0,gateways=0;
  for(const [name,board,seed,cut] of [['journal','l202',registeredSeeds.level202,level202],['birth-level2','l2',registeredSeeds.sphere,await camera('birth-level2')]]){
    const base=BigInt(cut.addressBase);
    for(const cell of cut.cells){
      if(cell.arrival){assert.equal(homeLoad(seed,cell.offset),cell.arrival[2]);loads++;}
      const mine=offers(seed,cell.offset),geometry=wholeSpherePorts(board,base+BigInt(cell.offset));
      for(const port of cell.neighbors){
        const there=geometry[port.slot],peer=BigInt(there.offset)-base;
        assert.equal(Number(peer),port.offset);
        assert.equal(!!(mine>>port.slot&1)&&!!(offers(seed,peer)>>there.reverse_slot&1),port.enrolled,name+' '+cell.offset+'/'+port.slot);
        gateways++;
      }
    }
  }
  assert.deepEqual([loads,gateways],[10189,3*(10210+320)]);
  // A generated Level 202 slice gives the deposited tip-16 order byte for byte.
  const ball=enrolledBall({level:202,radius:16}),set=causalSet(ball.wiring,ball.observer,{tip:16});
  const record=orderRecord(set,scopeEvents(set,{scope:'past'}),{addressBase:ball.addressBase,scope:'past',source:{release:'20261203-electric-seams-v1'}});
  const deposit=JSON.stringify({schema:'reciprocal-seam-v3.observer-read-from.v1',key_offset_base:record.key_offset_base,center_offset:record.center_offset,
    tip_version:16,events_owner_offset_and_version:record.events_owner_offset_and_version,covers_earlier_later_indices:record.covers_earlier_later_indices})+'\n';
  assert.equal(createHash('sha256').update(deposit).digest('hex'),'1966b05902bb43d740bb258b0766fc413c6451ceaf22f7c1743e982a71971649');
  assert.deepEqual([ball.owners,ball.observer,set.certifiedThrough,set.sealed],[344,centre,16,false]);
  // The generated Level 2 sphere has the gateways of the archived camera.
  const generated=enrolledSphere({level:2}).wiring,archived=enrolledWiring(await camera('birth-level2'));
  for(let i=0;i<320;i++)for(let slot=0;slot<3;slot++){
    const j=archived.peers[3*archived.index.get(i)+slot];
    assert.equal(generated.peers[3*i+slot],j<0?-1:archived.offsets[j]);
  }
  // Level 1 is not shipped with the collider. Its generated sphere reproduces the research table at every tick.
  const level1={credited:{closed:[1,2,6,9,15,21,32,43,62,81,109,120],past:[1,5,13,24,43,71,108,157,217,286,360,396],pairs:[0,1,9,23,60,121,247,440,799,1333,2232,2785]},
    consultations:{closed:[1,2,6,10,18,26,39,52,73,94,124,154],past:[1,5,13,26,47,77,116,167,230,303,381,461],pairs:[0,1,9,27,77,163,333,592,1050,1721,2813,4375]}};
  const sphere=enrolledSphere({level:1}).wiring;
  for(const [rule,expected] of Object.entries(level1)){
    const history=causalSet(sphere,0,{tip:30,rule}),rows=growth(history),below=growth(history,{scope:'past',pairs:false});
    assert.deepEqual([history.tip,history.sealed],[11,true]);
    assert.deepEqual([rows.map(r=>r.events),below.map(r=>r.events),rows.map(r=>r.ordered)],[expected.closed,expected.past,expected.pairs]);
  }
  const whole=canonicalSet(sphere);
  assert.equal(whole.size,978);lawful(orderAxioms(whole));
  for(const schedule of ['ascending',11])sameRecord(literal(sphere,'credited',schedule),recorded(whole));
  // Four Level 1 readers: 326 events are common to all four, and all 52,975 pairs get the same label in each history.
  const readers=[0,16,3,4].map(o=>causalSet(enrolledBall({level:1,observer:o}).wiring,o,{tip:11}));
  assert.deepEqual(readers.map(r=>r.size),[396,370,387,419]);
  const named=set=>new Set(Array.from({length:set.size},(_,x)=>set.offsetOf(x)+'/'+set.version[x]));
  const common=readers.map(named).reduce((a,b)=>new Set([...a].filter(e=>b.has(e))));
  assert.equal(common.size,326);
  const pick=set=>Int32Array.from({length:set.size},(_,x)=>x).filter(x=>common.has(set.offsetOf(x)+'/'+set.version[x]));
  for(const other of readers.slice(1)){
    assert.ok(agreement(readers[0],other).sameSources);
    assert.equal(sameOrder(readers[0],pick(readers[0]),other,pick(other)),52975);
  }
  // A ball and the complete sphere give the same history.
  const a=causalSet(enrolledBall({level:3,observer:5,radius:9}).wiring,5,{tip:9}),b=causalSet(enrolledSphere({level:3}).wiring,5,{tip:9});
  assert.deepEqual([a.size,Array.from(a.parents)],[b.size,Array.from(b.parents)]);
  assert.throws(()=>enrolledBall({level:14}),/level 1 to 13/);
  assert.throws(()=>enrolledBall({level:202,observer:'1'+'0'.repeat(120)}),/outside the registered/);
  if(process.argv.includes('--deep')){
    // The complete Level 8 sphere: observer 0 reaches 1,307,271 origins and seals after version 1,535, as its run manifest records.
    assert.deepEqual(certifiedReach(enrolledBall({level:8,observer:0}).wiring,0),{tip:1535,sealed:true,owners:1307271});
    // The largest published interval of observer 0 on Level 202: version 128 under all consultations.
    const wide=enrolledBall({level:202,radius:128}),last=growth(causalSet(wide.wiring,wide.observer,{tip:128,rule:'consultations'})).at(-1);
    assert.deepEqual([wide.owners,last.events,last.ordered,last.interiorEvents,last.interiorOrdered],[23502,243531,6529994194,243529,6529507135]);
  }
}
console.log('Verified observer causal sets on the Level 202 cut and the complete Level 2 sphere: research receipts, causal-set rules, one canonical order under every schedule, agreement of every observer, the seeded preparation.');
