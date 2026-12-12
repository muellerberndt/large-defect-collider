#!/usr/bin/env node
// Independent inverse for both complex signs using measured products on eight turns.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const bytes=name=>readFileSync(new URL('../docs/LSS/data/observer-readings/'+name+'.json',import.meta.url));
const free=JSON.parse(bytes('free-tests')), prior=free.collectiveCharge;
const data=bytes('private-cut'), record=JSON.parse(data);
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-10,[x,y].join(' vs '));
const graph=Array.from({length:80},()=>new Set());
for(const [a,b] of [[12,16],[17,19],[45,65],...free.charged.reports.map(row=>row.slice(2,4))]){
  graph[a].add(b);
  graph[b].add(a);
}
function check(r){
  for(const k of ['release','manifest_sha256','archive_sha256','seed','source','contacts'])assert.deepEqual(r[k],prior[k]);
  assert.equal(r.prior_sha256,free.inputs.collectiveCharge.sha256);
  assert.deepEqual(r.groups,prior.assignments[0]);
  assert.deepEqual(r.tips,r.groups.flatMap(a=>a.slice(1)).sort((a,b)=>a-b));
  assert.equal(r.cuts.length,4);
  for(const [i,c] of r.cuts.entries()){
    assert.deepEqual(c.pairs,[i>>1,i%2]);
    const selected=new Set([...r.tips,...r.contacts.flatMap((p,k)=>c.pairs[k]?p:[])]);
    const cut=[...selected].flatMap(a=>[...graph[a]].filter(b=>!selected.has(b)).map(b=>[a,b])).sort(([a,b],[x,y])=>a-x||b-y);
    assert.equal(cut.length,c.seams);
    assert.equal(new Set(cut.map(p=>p[1])).size,c.external);
    assert.equal(c.target,6-3*(c.pairs[0]+c.pairs[1]));
    if(i===3)assert.deepEqual(r.boundary,cut);
  }
  assert.equal(r.boundary.length,8);
  assert.deepEqual(r.controls.moved,[46,64]);
  assert.equal(r.controls.moved_sum,-1);
  assert.deepEqual(r.controls.replay,[0,0]);
  assert.equal(r.controls.parity_retained,true);
  assert.equal(r.turns,24);
  assert.equal(r.epsilon,.01);
  assert.deepEqual(r.eight.masks,[0,3,4,8,9,12,18,20].map(x=>[x,7*x%24]));
  const grid=[0,8,16];
  assert.deepEqual(r.nine.masks,grid.flatMap(x=>grid.map(y=>[x,y])));
  assert.equal(r.records.length,prior.signals.length);
  for(const [i,z] of r.records.entries()){
    const orig=prior.signals[i];
    assert.equal(z.count,orig.count);
    for(const j of [0,1]){
      near(z.moduli[j],orig.moduli[j]);
      near(z.individual[j],orig.moduli[j]**2);
    }
  }
  const z=r.records.find(s=>s.count===131);
  assert.equal(z.raw.length,8);
  assert.ok(Math.min(...z.individual)>.9081);
  // On each diagonal interpolate a real Fourier basis at orders zero through two.
  // Each of the four observed products is inverted independently.
  for(const [j,d] of [1,-1].entries()){
    const m=[];
    r.eight.masks.forEach(([a,b],i)=>{
      if((a-d*b)%24)return;
      const x=Math.PI*a/12;
      m.push([1,Math.cos(x),Math.sin(x),Math.cos(2*x),Math.sin(2*x),...z.raw[i],
        ...Array.from({length:5},(_,k)=>Number(m.length===k))]);
    });
    assert.equal(m.length,5);
    for(let k=0;k<5;k++){
      const best=m.reduce((b,row,i)=>i>=k&&Math.abs(row[k])>Math.abs(m[b][k])?i:b,k);
      [m[k],m[best]]=[m[best],m[k]];
      const scale=m[k][k];assert.ok(Math.abs(scale)>1e-7);
      m[k]=m[k].map(x=>x/scale);
      for(let i=0;i<5;i++)if(i!==k){
        const a=m[i][k];
        m[i]=m[i].map((x,h)=>x-a*m[k][h]);
      }
    }
    const [a,b,c,f]=m[3].slice(5,9),[g,h,k,l]=m[4].slice(5,9);
    const re=(a-d*f+k+d*h)/2,im=(c+d*b-g+d*l)/2;
    near(Math.hypot(re,im),z.moduli[j]);
    const [xx,xy,yx,yy]=prior.signals.find(s=>s.count===131).products;
    near(re,xx-d*yy);near(im,yx+d*xy);
    const weights=m[3].slice(9).map((x,i)=>Math.hypot(x,m[4][9+i])/2);
    for(const design of [r.eight,r.nine]){
      const gain=design===r.eight?weights.reduce((a,b)=>a+b):1;
      const loss=2*Math.SQRT2*gain*r.epsilon;
      assert.equal(design.settings,4*design.masks.length);
      near(design.gain[j],gain);
      near(design.error[j],loss);
      near(design.bell[j],prior.cases[j].fringe-loss);
      near(design.individual[j],design.bell[j]**2);
    }
  }
}
check(record);
const changes=[
  x=>x.boundary.pop(), x=>x.contacts.reverse(), x=>x.cuts[3].target=6,
  x=>x.eight.masks[4].reverse(), x=>x.eight.gain[0]=1,
  x=>x.nine.individual[1]=1, x=>x.controls.moved_sum=0,
  x=>x.records.find(s=>s.count===131).raw[2][0]+=.01,
  x=>x.records[1].moduli[1]=.5
];
for(const change of changes){
  const r=structuredClone(record);
  change(r);
  assert.throws(()=>check(r));
}
assert.equal(createHash('sha256').update(data).digest('hex'),'38467c1437a887758959774b851d308993a7beda1c15909fab289238ecf2f81c');
console.log('Verified eight boundary readings, both phase responses, two noise budgets and nine damaged records.');
