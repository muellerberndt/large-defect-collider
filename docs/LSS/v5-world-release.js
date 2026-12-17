// Single contrast in the v5 World field. Inputs are measured charge,
// registered turns, records of closed exits and receiver charts.
import {job,pin,position,recover,lift} from './v5-world-model.js';
export const phases = new Map([
  ['sharp', 'Recorded start'], ['0','In phase'], ['+pi/2','Phase +π/2'],
  ['-pi/2','Phase −π/2'], ['pi','Phase π'], ['mixed','Copy at launch']
]);
export const last = 24;
const plus = (x,y) => x.map((a,i)=>a+y[i]);
const distance = (p,q) => Math.max(...p.map((a,i)=>Math.abs(a-q[i])));
const norm = ([x,y]) => x*x+y*y;
const rotate = ([x,y],t) => [Math.cos(t)*x-Math.sin(t)*y,Math.sin(t)*x+Math.cos(t)*y];

export function checkArchive(bank,sky) {
  if(bank.manifest!==pin || bank.campaign!==job || bank.join!==sky.shared ||
     bank.origins!==sky.total || bank.panel.join()!==sky.panel.join())
    throw Error('Replays require the matched Level 202 World registration.');
  const names = new Set();
  for(const entry of [...bank.replays,bank.star,bank.bend]) {
    if(!/^[a-z0-9-]+$/.test(entry.id) || names.has(entry.id)) throw Error('Invalid replay name.');
    names.add(entry.id);
    for(let chart=0;chart<4;chart++) for(let who=0;who<7;who++){
      if(entry===bank.bend) timedBend(entry,sky,who,chart);
      else if(entry===bank.star) threeDirections(entry,sky,who,chart);
      else region(entry,sky,who,chart);
    }
  }
  return bank;
}

// Recover all seven opening times from the selected observer's own triple and count.
export function region(entry,sky,who,chart) {
  const origin=sky.anchors[who], names=new Set(), cells=new Set();
  const points=entry.records.map((row,i)=>{
    const xyz=position(row.point,origin,chart);
    const raised=plus(recover(xyz,row.counts[who],who,chart),lift(origin,chart));
    if(names.has(row.home)||cells.has(xyz.join())||
       sky.anchors.some((a,j)=>distance(lift(a,chart),raised)!==row.counts[j]))
      throw Error('Unresolved position or inconsistent receiver records.');
    names.add(row.home); cells.add(xyz.join());
    return {i,xyz,home:row.home,opening:row.counts[who],charge:row.charge};
  });
  const active=entry.records.filter(r=>r.load===1);
  const n=active.length;
  if(n<3 || active.some((r,i)=>entry.records[i]!==r) ||
     entry.records.slice(n).some(r=>r.load!==2)) throw Error('Exterior must be closed.');
  const counts=active.map(r=>active.filter(s=>r.charge===s.charge).length);
  const tag=counts.indexOf(1), bg=counts.indexOf(n-1);
  if(tag===-1 || bg===-1 || ![0,-3].includes(active[bg].charge))
    throw Error('Expected one distinguishable charge on a uniform background.');
  const neighbours=active.map(()=>[]), edges=[], exits=new Set();
  for(const [i,r] of active.entries()) {
    if(r.visits.length!==3) throw Error('Missing comparison.');
    for(const slot of r.visits) {
      if(slot===null) continue;
      const [j,order,field]=slot;
      if(!Number.isInteger(order) || order<=0 || !points[j] || i===j) throw Error('Bad contact.');
      if(j>=n) { exits.add(j);continue; }
      if(field!==0 || !active[j].visits.some(t=>t && t[0]===i && t[1]===order && t[2]===0))
        throw Error('Unmatched or biased contact.');
      if(i<j) edges.push({i,j,order});
    }
  }
  const ready=active.map(()=>0), layers=[];
  for(const {i,j} of edges.sort((a,b)=>a.order-b.order)) {
    neighbours[i].push(j); neighbours[j].push(i);
    const turn=Math.max(ready[i],ready[j]);
    (layers[turn]??=[]).push([i,j]); ready[i]=ready[j]=turn+1;
  }
  const depth=active.map(()=>-1), queue=[tag]; depth[tag]=0;
  for(const i of queue) for(const j of neighbours[i])
    if(depth[j]<0){depth[j]=depth[i]+1;queue.push(j);}
  if(edges.length!==n-1 || depth.includes(-1) || exits.size!==points.length-n ||
      neighbours.some(ns=>ns.length>2)) throw Error('Incomplete or branched release.');
  const path=[];
  let k=neighbours.findIndex(v=>v.length===1);
  while(k!==undefined){path.push(k);k=neighbours[k].find(j=>!path.includes(j));}
  const background=active[bg].charge, charge=active[tag].charge;
  const energy=depth.map(d=>d*(charge-background)**2/108);
  return {points:points.slice(0,n),exterior:points.slice(n),tag,neighbours,depth,
          charge,background,layers,path,energy};
}

// At a disjoint turn the full one-contrast field splits into local
// two-point rotations and phase advances on the other positions.
function advance(wave,layer,energy) {
  const g=Math.PI/4;
  const next=wave.map((z,i)=>rotate(z,-energy[i]));
  for(const [i,j] of layer) {
    const d=(energy[i]-energy[j])/2, r=Math.hypot(g,d), s=Math.sin(r)/r;
    const common=-g-(energy[i]+energy[j])/2;
    const mix=([x,y],[a,b],h)=>rotate([
      Math.cos(r)*x+s*(h*y-g*b), Math.cos(r)*y-s*(h*x-g*a)
    ],common);
    next[i]=mix(wave[i],wave[j],d);
    next[j]=mix(wave[j],wave[i],-d);
  }
  return next;
}

export function release(field,partner,launch,copied=false) {
  const {tag,neighbours,layers,energy,points}=field;
  if(!neighbours[tag].includes(partner) || !phases.has(launch)) throw Error('Invalid launch.');
  const at=(i,a)=>points.map((_,j)=>[i===j?a:0,0]);
  let waves=[at(tag,1)];
  if(launch!=='sharp'){
    const front=at(tag,Math.sqrt(.8)), side=at(partner,Math.sqrt(.2));
    if(launch==='mixed') waves=[front,side];
    else {
      front[partner]=rotate(side[partner],{'0':0,'+pi/2':Math.PI/2,'-pi/2':-Math.PI/2,pi:Math.PI}[launch]);
      waves=[front];
    }
  }
  const intensity=()=>points.map((_,i)=>waves.reduce((p,w)=>p+norm(w[i]),0));
  const history=[intensity()];
  for(let t=1;t<=last;t++){
    for(const layer of layers){
      waves=waves.map(w=>advance(w,layer,energy));
      if(copied) waves=intensity().map((p,i)=>at(i,Math.sqrt(p)));
    }
    history.push(intensity());
  }
  return history;
}

// Forward model of a two-position launch. Invert only the two early
// detector histories. The target's later counts never enter this fit.
export function forecast(field,partner,target,early,from='both') {
  if(early.length!==8 || !early.every(x=>x>=0 && x<=1) ||
     [field.tag,partner].includes(target) || !field.points[target])
    throw Error('Need eight early frequencies and an independent detector.');
  const [sharp,mixed,x,y]=['sharp','mixed','0','+pi/2'].map(key=>release(field,partner,key));
  function sensor(i,n){
    const m=mixed[n][i], z=(sharp[n][i]-m)/.4;
    return [sharp[n][i]-z,z,(x[n][i]-m)/.8,(y[n][i]-m)/.8];
  }
  if(!['both','first','second'].includes(from)) throw Error('Unknown reporting group.');
  const homes=from==='both'?[field.tag,partner]:[from==='first'?field.tag:partner];
  const offset=from==='second'?4:0;
  const rows=homes.flatMap(i=>[1,2,3,4].map(n=>sensor(i,n)));
  const eq=[1,2,3].map(i=>[1,2,3,0].map(j=>
    rows.reduce((s,r,k)=>s+r[i]*(j?r[j]:early[k+offset]-r[0]),0)));
  // The three columns are independent on every registered branch.
  for(let i=0;i<3;i++){
    const d=eq[i][i];
    if(!(d>1e-9)) throw Error('This preparation is unresolved.');
    eq[i]=eq[i].map(v=>v/d);
    for(let j=0;j<3;j++) if(j!==i)
      eq[j]=eq[j].map((v,k)=>v-eq[j][i]*eq[i][k]);
  }
  // Match the independent single-detector protocol. Keep the raw norm
  // since a very large value itself rejects the launch assumption.
  const raw=eq.map(e=>e[3]), magnitude=Math.hypot(...raw);
  const launch=from==='both'?raw:raw.map(x=>x/Math.max(1,magnitude));
  // The pooled linear estimates are never clipped.
  const prediction=sharp.map((_,t)=>{
    const [base,...r]=sensor(target,t);
    return launch.reduce((v,e,i)=>v+e*r[i],base);
  });
  return {launch,prediction,magnitude};
}

function signedVolume(axes,chart) {
  const [[a,b,c],[d,e,f],[g,h,i]]=axes;
  const determinant=a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);
  if(Math.abs(determinant)!==(chart%2?12:8))throw Error('Lost a direction.');
  return determinant;
}

// The calculation of the four-charge evolution is stored with the experiment.
// Reconstruct its locations anew from each receiver's own count and triple.
export function timedBend(entry,sky,who,chart){
  if(entry.manifest!==pin || entry.homes.length!==4 || entry.homes[2]!==sky.panel[0])
    throw Error('Wrong opening for the bend.');
  const origin=sky.anchors[who];
  const points=entry.homes.map((home,i)=>{
    const xyz=position(entry.point[i],origin,chart), opening=entry.counts[i][who];
    const raised=plus(recover(xyz,opening,who,chart),lift(origin,chart));
    const [atCentre,,load]=entry.firstReports[i];
    if(atCentre!==entry.counts[i][0] || load!==entry.archivedLoads[i] ||
        sky.anchors.some((a,j)=>distance(lift(a,chart),raised)!==entry.counts[i][j]))
      throw Error('Opening records disagree on the bend.');
    return {i,home,opening,xyz,load};
  });
  const axes=points.slice(1).map((p,k)=>p.xyz.map((v,i)=>v-points[k].xyz[i]));
  for(const arm of [entry,entry.sameColourControl]) for(const rows of [arm.free,arm.copied]){
    if(rows.length!==3 || rows.some(row=>row.length!==4 ||
      row.some(x=>!Number.isFinite(x)||x<0||x>1) || Math.abs(row.reduce((a,b)=>a+b,0)-1)>1e-10))
      throw Error('Invalid conditional charge rates.');
  }
  return {points,axes,determinant:signedVolume(axes,chart)};
}

// Separate four-position preparation around observer 0. This apparatus
// replaces the archived double and supplies the three electric references.
export function threeDirections(star,sky,who,chart,launch='sharp') {
  if(star.manifest!==pin || !['sharp','positive','negative','mixed'].includes(launch))
    throw Error('Unknown three-direction preparation.');
  const points=star.homes.map((home,i)=>{
    const [,load,counts,,point]=sky.rows.find(row=>row[0]===home);
    const xyz=position(point,sky.anchors[who],chart);
    const rebuilt=plus(recover(xyz,counts[who],who,chart),lift(sky.anchors[who],chart));
    if(distance(rebuilt,lift(point,chart))!==0) throw Error('Inconsistent view.');
    return {i,home,xyz,load,opening:counts[who]};
  });
  if(points[0].home!==sky.panel[0] || points[0].load!==2)throw Error('Wrong central opening.');
  const axes=points.slice(1).map(p=>p.xyz.map((v,i)=>v-points[0].xyz[i]));
  const determinant=signedVolume(axes,chart);
  const phases=[0,1,2,4].map(k=>Math.PI*k/8);
  const energy=[0,1/36,1/36,1/36];
  let waves=launch==='sharp'?[[[1,0],[0,0],[0,0],[0,0]]]:
    launch==='mixed'?points.map(p=>points.map(q=>[p===q ? .5 : 0,0])):
    [phases.map(t=>rotate([.5,0],launch==='positive'?t:-t))];
  const read=()=>points.map((_,k)=>waves.reduce((sum,v)=>sum+norm(v[k]),0));
  const history=[read()];
  for(const j of [1,2,3]){
    waves=waves.map(v=>advance(v,[[0,j]],energy));
    history.push(read());
  }
  return {points,axes,determinant,history};
}
