// Reconstruct a v5 primary pass from the angular preparation alone. No earlier-law outcomes.
import {chart, homeLoad, ballot, offers, level202Centre} from './native-preparation.js';
import {nativeRegion} from './native-settlement.js';
import {portAt} from './whole-sphere.js';
import {resolveLaw} from './laws.js';
import {simulate, initialLabel} from './v5-kernel.js';

export const law = resolveLaw('v5');
export const centre = level202Centre;
export const siteSeed = 2026120202, sphereSeed = 2026120113;
export const dataURL = new URL('./data/reciprocal_seam_v5/', import.meta.url);
export const archiveURL = 'https://floatingpragma.ai/experiments/lss202-data.html?law=v5';
export const loadOf = [0,1,1,1,1,1,2], chargeOf = [0,1,1,1,0,-3,-3];
const need = (ok, message) => { if (!ok) throw Error(message); };
const ranks = (a,b) => a>b ? -1 : a<b ? 1 : 0;
const before = (a,b) => ranks(a.hi,b.hi) || ranks(a.lo,b.lo);
const kinds = ['quiet','strict','tie'];
export const clips = Object.freeze(['all','tie','exchange','strict','current','residual']);
export function selected(row, clip) {
  return clip === 'all' || row.kind === clip || (clip === 'exchange' && row.kind === 'tie' &&
    row.outgoing[0] !== row.incoming[0]) || (clip === 'current' && !!row.flux) ||
    (clip === 'residual' && row.residual_strict);
}

// Pass order alone decides the earlier inputs of each contact. The display depth of
// a contact uses its larger support (both endpoints and all their neighbours).
function run(keys, contacts, seed, shot) {
  const byKey = new Map(keys.map((key,i) => [key,i]));
  const labels = keys.map(key => initialLabel(homeLoad(seed,key),key,seed,shot));
  const pairs = contacts.map(c => c.owners.map(k => byKey.get(k)));
  const result = simulate(labels,pairs,{seed,shot,keys});
  const records = contacts.map(({owners,slots,ports,depth},i) => {
    const v = result.visits[i], a = [v.left,v.right], b = [v.outLeft,v.outRight];
    return {id:i+1,owners,slots,ports,depth,kind:kinds[v.status],flux:v.flux,coin:v.coin,
      incoming:a.map(x=>loadOf[x]),outgoing:b.map(x=>loadOf[x]),
      charges_in:a.map(x=>chargeOf[x]),charges_out:b.map(x=>chargeOf[x]),
      residual_strict:Math.abs(loadOf[result.labels[v.i]]-loadOf[result.labels[v.j]])===2};
  });
  return {keys,records,seed,shot,initial:result.initial,final:result.labels,reference:result.reference,summary:result.summary};
}

export function sphere(geometry,level=1,seed=sphereSeed,shot=0) {
  need(Number.isInteger(level) && level>=1 && level<=4,'Choose a complete sphere from Level 1 to 4.');
  const {ports} = geometry.levels[level-1], n = 20*4**level;
  need(geometry.preparation==='20261203-electric-seams-v1' && ports.length===3*n,'Wrong sphere preparation.');
  const {peers,back} = nativeRegion({level,seed}), keys = Array.from({length:n},(_,i)=>i);
  const votes = keys.map(i => ballot(seed,i)), masks = keys.map(i => offers(seed,i));
  const entries = [];
  for (const a of keys) for (let s=0;s<3;s++) {
    const b = peers[3*a+s], t = back[3*a+s];
    if (votes[a] > votes[b] && (masks[a]>>s&1) && (masks[b]>>t&1))
      entries.push({owners:[a,b],slots:[s,t],ports:[ports[3*a+s],ports[3*b+t]],hi:votes[a],lo:votes[b]});
  }
  entries.sort(before);
  const last = new Uint16Array(n);
  for (const c of entries) {
    const support = c.owners.flatMap(k=>[k,...peers.subarray(3*k,3*k+3)]);
    c.depth = 1 + Math.max(...support.map(i=>last[i]));
    for (const i of support) last[i]=c.depth;
  }
  return {law:law.id,source:'Complete sphere · browser simulation',level,
    preparation:geometry.levels[level-1].archive_sha256,...run(keys,entries,seed,shot)};
}

// Level 202 geometry certificate. The two rows and the orientation recurrence are
// fixed by the registered depth-16 ancestor before any contacts take place.
export function portLabels(key) {
  let orientation=0, angle=0;
  for (let i=0;i<16;i++,key=Math.floor(key/4)) {
    const d=key%4;
    if (d===3) orientation^=1;
    angle+=Math.min(2,d);
  }
  return [0,1,2].map(s=>(orientation ? [1,10,3] : [2,8,0])[(angle+s)%3]);
}

const {base} = chart({level:202});
export function neighbour(key,slot) {
  const [address,t] = portAt(202,base+BigInt(key),slot);
  return [Number(address-base),t];
}

// Integer barycentric minima of the three corners in the subdivided native face.
// Adjacent triangles change a single minimum by one. A shortest path alternates
// decrement/increment moves, reducing L1 at every step (sums differ by 0 or 1).
function barycentric(key) {
  let tri = [[65536,0,0],[0,65536,0],[0,0,65536]];
  for (let i=15;i>=0;i--) {
    const d=(key>>>(2*i))&3;
    const m=tri.map((p,j)=>p.map((x,k)=>(x+tri[(j+1)%3][k])/2));
    tri=d===3 ? m : [tri[d],m[d],m[(d+2)%3]];
  }
  return [0,1,2].map(i=>Math.min(...tri.map(p=>p[i])));
}
const origin=barycentric(centre);
export function ring(key) {
  need(Number.isSafeInteger(key) && key>=0 && key<2**32,'Key outside the Level 202 native chart.');
  return barycentric(key).reduce((s,x,i)=>s+Math.abs(x-origin[i]),0);
}

// Minimal material dependency closure. Include every service at each target and
// recursively every earlier service of either endpoint. This is sufficient for
// terminal loads and labels of the targets. No terminal claim for the other owners.
// Neighbouring writes used only to compute a service rank are deliberately omitted.
export function cone(targets,seed=siteSeed,shot=0,{includeNeighbours=false}={}) {
  need(targets.length>0 && targets.length<=256,'Select one local aperture.');
  const owners=new Map(), selected=new Map();
  function owner(key) {
    if (!owners.has(key)) {
      need(ring(key)<=14048,'Dependency outside the registered halo.');
      owners.set(key,{vote:ballot(seed,key),mask:offers(seed,key),ports:portLabels(key)});
    }
    return owners.get(key);
  }
  function earlier(a,limit) {
    const u=owner(a);
    for(let s=0;s<3;s++) {
      if (!(u.mask>>s&1)) continue;
      const [b,t]=neighbour(a,s);
      if (ring(b)>14048) continue;
      const v=owner(b);
      if (!(v.mask>>t&1)) continue;
      const c=u.vote>v.vote ? {hi:u.vote,lo:v.vote,owners:[a,b],slots:[s,t],ports:[u.ports[s],v.ports[t]]}
        : {hi:v.vote,lo:u.vote,owners:[b,a],slots:[t,s],ports:[v.ports[t],u.ports[s]]};
      const id=c.owners.join('/');
      if (selected.has(id) || (limit && before(c,limit)>=0)) continue;
      selected.set(id,c);
      earlier(a,c);
      earlier(b,c);
    }
  }
  const requested=new Set(targets);
  for (const key of targets) {
    need(ring(key)<=13952,'Choose a station inside the reporting cut.');
    if (includeNeighbours) for (let s=0;s<3;s++) requested.add(neighbour(key,s)[0]);
  }
  for (const key of requested) earlier(key);
  const contacts=[...selected.values()].sort(before);
  const keys=[...new Set([...targets,...contacts.flatMap(c=>c.owners)])];
  return run(keys,contacts,seed,shot);
}

// No sampled outcomes reach the forward calculation. Only the two addresses
// select the closure. Slot/port orientation, enrollment and end readings are tests.
export function verifyRecord(row,trial=cone(row.owners),rank=schedule()) {
  const [a,b]=row.owners, [s,t]=row.slots, [p,q]=row.ports;
  const [other,back]=neighbour(a,s);
  need(other===b && back===t && p===portLabels(a)[s] && q===portLabels(b)[t],'Slot or port mismatch.');
  if (row.rings) need(row.rings[0]===ring(a) && row.rings[1]===ring(b),'Native ring mismatch.');
  if (row.depth!=null) need(row.depth===rank(a,s),'Priority depth mismatch.');
  const pred=trial.records.find(r=>r.owners.includes(a) && r.owners.includes(b));
  if (!pred) {
    need(row.kind==='abstain' && row.flux==null && !row.residual_strict,'Missing enrolled visit.');
    for (const k of ['incoming','outgoing','charges_in','charges_out'])
      need(row[k].every(x=>x==null),'Unexpected reading at an unenrolled gateway.');
  } else {
    const reverse=a!==pred.owners[0];
    need(row.kind===pred.kind && row.residual_strict===pred.residual_strict,'Pass or terminal class mismatch.');
    need(row.flux===(reverse ? -pred.flux : pred.flux),'Signed charge discrepancy.');
    for (const k of ['incoming','outgoing','charges_in','charges_out'])
      for(let i=0;i<2;i++) need(row[k][i]===pred[k][reverse ? 1-i : i],'Endpoint mismatch in '+k+'.');
  }
  return trial.records.length;
}

export function checkCampaign(data) {
  need(data.law===law.id && data.release===law.release && data.campaign===law.campaign &&
    data.run==='level202-r13952' && Number(data.seed)===siteSeed && Number(data.shot)===0 &&
    /^[\da-f]{64}$/.test(data.manifest_sha256),'Unrecognised Level 202 campaign.');
  const s=data.summary, ids=new Set();
  need(s.receiver_key===centre && [s.owners,s.core,s.quiet,s.strict,s.ties,s.offers,s.abstained,s.residual_strict]
    .every(n=>Number.isSafeInteger(n)&&n>=0) && s.core<=s.owners,'Invalid campaign counts.');
  need(s.offers===s.strict+s.ties+s.quiet+s.abstained,'Unbalanced offer counts.');
  for(const r of data.records) {
    need(Number.isSafeInteger(r.id) && !ids.has(r.id) && ['sample','central'].includes(r.panel) &&
      [...kinds,'abstain'].includes(r.kind),'Invalid record identity.');
    ids.add(r.id);
    for (const [key,cap] of [['owners',2**32],['slots',3],['ports',12]])
      need(r[key].length===2 && r[key].every(x=>Number.isSafeInteger(x) && x>=0 && x<cap),'Invalid '+key+'.');
    need(Number.isInteger(r.depth) && (r.kind==='abstain'?r.depth===0:r.depth>0),'Missing priority depth.');
    need(typeof r.residual_strict==='boolean' && (r.kind==='abstain'?r.flux==null:
      Number.isInteger(r.flux) && Math.abs(r.flux)<=4),'Invalid assigned transfer.');
    for (const k of ['incoming','outgoing','charges_in','charges_out'])
      need(r[k].length===2 && r[k].every(x=>r.kind==='abstain'?x==null:Number.isInteger(x)),'Bad paired record.');
  }
  return data;
}

// Independent priority-depth check. A visit reads and then updates the largest
// depth on its two closed neighbourhoods. Any predecessor affecting it must
// therefore have an endpoint at distance at most two from an endpoint here.
// Strictly earlier priorities make this recursion acyclic.
export function schedule(seed=siteSeed) {
  const owners=new Map(), depths=new Map();
  function station(a) {
    if (!owners.has(a)) {
      const contacts=ring(a)>14048?[]:[0,1,2].map(s=>neighbour(a,s));
      owners.set(a,{key:a,vote:ballot(seed,a),mask:offers(seed,a),contacts});
    }
    return owners.get(a);
  }
  function edge(u,s) {
    const [b,t]=u.contacts[s],v=station(b);
    if (!v.contacts.length || !(u.mask>>s&1) || !(v.mask>>t&1)) return null;
    const [x,y]=u.vote>v.vote?[u,v]:[v,u];
    return {hi:x.vote,lo:y.vote,id:x.key+'/'+y.key,ends:[x,y]};
  }
  function depth(c) {
    if (!c) return 0;
    if (depths.has(c.id)) return depths.get(c.id);
    let drivers=new Set(c.ends);
    for(let hop=0;hop<2;hop++) for (const u of [...drivers])
      for (const [b] of u.contacts) drivers.add(station(b));
    let d=1;
    for (const u of drivers) for (const s of u.contacts.keys()) {
      const prev=edge(u,s);
      if(prev && before(prev,c)<0) d=Math.max(d,1+depth(prev));
    }
    depths.set(c.id,d);
    return d;
  }
  return (key,s)=>{
    need(ring(key)<=13952 && Number.isInteger(s) && s>=0 && s<3,'Requested rank outside the cut.');
    return depth(edge(station(key),s));
  };
}
