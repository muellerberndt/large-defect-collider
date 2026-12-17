// Compare actual spectral ratios, paired field reversals and the independent held-out readings.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {pin,job} from '../docs/LSS/v5-world-model.js';
const root=new URL('../docs/LSS/data/reciprocal_seam_v5/world/',import.meta.url);
const read=name=>readFileSync(new URL(name,root));
const json=name=>JSON.parse(read(name+'.json'));
const r=json('field-reversal'),s=json('stationary-openings');
assert.deepEqual([r.manifest,r.campaign,r.level,r.shot],[pin,job,202,0]);
const {abs,sqrt,asin}=Math;
const near=(x,y,e=1e-9)=>assert(abs(x-y)<=e,`${x} vs ${y}`);
const median=xs=>{xs.sort((a,b)=>a-b);return (xs[Math.floor((xs.length-1)/2)]+xs[Math.floor(xs.length/2)])/2};
const ratios=([a,b,c])=>[1,b/a,c/a,c/b,(c-a)/(b-a)];
const strict={1:[],3:[],4:[]};
for(const l of gunzipSync(read(s.observations)).toString().trim().split('\n').slice(1)){
  const t=l.split(',').map(Number);
  if(t[10]===4)strict[abs(t[1]-t[2])].push(t[9]);
}
const full=[],pairs=[];
for(const d of [1,3,4]){
  full.push(s.stars.find(t=>abs(t.q-t.background)===d).radians);
  pairs.push(median(s.controls.filter(x=>x.source==='pair'&&abs(x.q[0]-x.q[1])===d).map(x=>x.radians)));
}
for(const [name,energies] of Object.entries({allFour:Object.values(strict).map(median),closed:pairs,calibrated:full,leptons:[1,206.7682827,3477.23]})){
  const t=r.ratios[name];
  ratios(energies).forEach((v,j)=>near(v,(t.ratios??t)[j]));
}
assert.equal(r.rows.length,26);
assert.equal(r.meta.length,6);
assert.equal(r.trials,2**46);
const delta=counts=>{
  const [p,a,b]=counts.map(row=>row[1]/r.trials);
  const z=(b-a)/(2*p),v=Math.hypot(1,z);
  return 2*z*asin(sqrt(p)*v)/v;
};
const [g]=s.calibration.g,[chi]=s.calibration.chi;
const charge=new Map(r.meta.map(m=>[m.home,m.neighbour-m.q]));
for(const m of r.meta){
  assert.deepEqual(m.keys,s.stars.find(x=>x.q===m.q&&x.background===m.neighbour).example);
  assert(s.allFour.some(x=>x.home===m.home));
}
const miss={native:0,centre:0,common:0};
for(const [i,x] of r.rows.entries()){
  const d=charge.get(x.home);
  assert.equal(x.D,d*d+2*d*x.f);
  const mirror=r.early.find(v=>v.home===x.home&&v.field===-d-x.f);
  const A=r.early[i],B=r.later[i];
  for(const t of [A,B])assert.deepEqual([t.home,t.field],[x.home,x.f]);
  near((6*g+9*chi*x.D-x.gaps.reduce((a,b)=>a+b))/4,x.phase);
  near(x.phase,x.transfer,x.phaseError);
  if(x.D===0)near(x.phase,0,x.phaseError);
  if(x.D===3)near(x.phase,.0620904,x.phaseError);
  for(const name of Object.keys(miss)){
    const h=x[name];
    near(delta(A[name]),h.delta);
    near(-(delta(A[name])+delta(mirror[name]))/2,h.extra);
    near(h.extra,name==='centre'?.0125:0,h.allowance);
    for(const [j,row] of B[name].entries()){
      assert.equal(row.reduce((a,b)=>a+b),r.trials);
      for(const [k,n] of row.entries()){
        near(n/r.trials,h.forecast[j][k],h.radius[j]);
        if(abs(n/r.trials-x.native.forecast[j][k])>x.native.radius[j])miss[name]++;
      }
    }
  }
}
assert.deepEqual(miss,{native:0,centre:312,common:0});
console.log('Level 202 · 26 field settings, 936 later readings, three ratios and two offset controls verified.');
