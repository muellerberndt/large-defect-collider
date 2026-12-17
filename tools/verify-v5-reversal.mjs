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

// Allow arbitrary common positive scaling and even a common shift at each shared field.
const bank=json('field-environment'),E=bank.environment;
assert.deepEqual([bank.campaign,bank.manifest],[job,pin]);
assert.equal(new Set(E.fields.map(t=>t.join(','))).size,729);
const target=r.ratios.leptons.ratios[4],range=r.ratios.leptons.ranges[4];
let tested=0,best=Infinity;
for(const [j,t] of E.fields.entries()){
  assert(t.length===3&&t.every(v=>Number.isInteger(v)&&abs(v)<=4));
  for(const h of [1,-1])for(const k of [3,-3])for(const l of [4,-4]){
    const indices=[h,k,l].map(d=>E.d.indexOf(d));
    const [x,y,z]=indices.map(i=>E.phases[j][i]).sort((a,b)=>a-b);
    const dr=Math.max(...indices.map(i=>E.errors[j][i]));
    const residual=z-x-target*(y-x);
    const tol=2*range[1]*dr+Math.max(target-range[0],range[1]-target)*(y-x);
    assert(abs(residual)>tol);
    if(y-x>2*dr)best=Math.min(best,abs((z-x)/(y-x)-target));
    tested++;
  }
}
assert.equal(tested,5832);
const closest=E.shared.closestRatio;
near(best,abs(closest.spanRatio-target));
near(1+closest.spanRatio*(r.ratios.leptons.ratios[1]-1),closest.highIfLowerTwoFitted);
assert(E.alias.maximumLowPhase<E.alias.absolutePhaseBound);
assert(E.alias.absolutePhaseBound<E.alias.muonAfterFiveTurns[0]);
// The first-leaf phase settings are π/2, π, then 0. The π reading reverses the fringe.
for(const group of bank.regional){
  const d=charge.get(group.home);
  const detuning=chi*d*d/2,angle=Math.hypot(g,detuning),transfer=(g*Math.sin(angle)/angle)**2;
  const [low,high]=group.held;
  near(low.action,high.action);
  for(const [j,rec] of group.records.entries()){
    const [pa,pb]=rec.populations.map(x=>x/r.trials);
    const diag=pa*transfer+pb*(1-transfer);
    const held=2*diag-rec.aux[1]/r.trials;
    const v=group.predicted[j],obs=group.held[j];
    near(held,v.forecast);near(held,obs.held/r.trials,v.allowance);
    near(held,obs.common[2]/r.trials,v.allowance);
    const norm=Math.hypot(pa-pb,v.x,v.y);
    const entropy=[1-pa-pb,(pa+pb+norm)/2,(pa+pb-norm)/2].reduce((s,p)=>s-p*Math.log(p),0);
    near(entropy,v.entropy);near(entropy,obs.exact,v.entropyAllowance);
    near(v.x,bank.preparations.X,v.err[0]);near(v.y,bank.preparations.Y[j],v.err[1]);
  }
  assert(group.entropyDifference<-.11&&group.heldDifference>.149);
}
console.log('5,832 shared-field comparisons and 12 withheld regional charge rates checked.');
