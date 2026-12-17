// Read only published Level 202 counts. Two independent experiments with separate sampling budgets.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {job,pin} from '../docs/LSS/v5-world-model.js';
const data=JSON.parse(readFileSync(new URL('../docs/LSS/data/reciprocal_seam_v5/world/mass-gap.json',import.meta.url)));
const {sin,cos,acos,asin,abs,sqrt,PI,hypot,atan2}=Math;
assert.equal(data.manifest,pin);
assert.equal(data.campaign,job);
assert.equal(data.level,202);
assert.equal(data.shots,2**48);
assert.equal(data.tests,11395);
assert.equal(data.risk,.001);
const rate=x=>{
  assert(Number.isSafeInteger(x)&&x>=0&&x<=data.shots);
  return x/data.shots;
};
const tolerance=N=>sqrt(Math.log(2*N/data.risk)/(2*data.shots))+1e-10;
const near=(a,b,r)=>assert(abs(a-b)<=r);
const clamp=t=>Math.max(-1,Math.min(1,t));
function spectrum(d){
  const u=hypot(PI/4,d),p=(PI/4*sin(u)/u)**2;
  const gap=2*asin(abs(cos(u)*sin(d/2)+d*sin(u)/u*cos(d/2)));
  return {gap,p};
}
function fromSharp(x,eps){
  const [R,T]=x.map(rate);
  const p=1-sqrt(R),lo=1-sqrt(R+eps),hi=1-sqrt(R-eps);
  const h=sqrt(((1-p*p)**2-T)/(8*p*(1-p)));
  const top=lo<=.5&&hi>=.5?2:8*Math.max(lo*(1-lo),hi*(1-hi));
  const lowH=sqrt(((1-hi*hi)**2-T-eps)/top);
  const upperH=sqrt(((1-lo*lo)**2-T+eps)/(8*Math.min(lo*(1-lo),hi*(1-hi))));
  return {p,h,gap:acos(clamp(p+h)),low:acos(clamp(hi+upperH)),high:acos(clamp(lo+lowH))};
}
const eps=tolerance(data.tests);
let late=0;
assert.equal(data.rows.length,13);
for(const row of data.rows){
  const {contrast:q,field:f,early:e,late:l,stop:t}=row;
  const route=data.guide.find(x=>x.id===row.id),n=route.homes.length;
  assert.equal(route.pin,pin);assert.equal(route.homes[n/2],row.sensor);
  assert.equal(t,n/4-1);
  const {gap,p}=spectrum(q*(2*f+q)/216);
  const est=fromSharp(e.sharp,eps);
  assert(est.low<=gap+1e-10&&gap<=est.high+1e-10);
  near(est.p,p,2*eps);
  const [a,b]=e.base.map(rate);
  const ratio=g=>g?sin(t*g)/sin(g):t;
  near(rate(l.beat0),a+(b-a)*ratio(gap)**2,2*eps*(1+t*t));
  late++;
  const phase=pair=>atan2(1-n*rate(pair[0]),n*rate(pair[1])-1);
  const angle=b=>atan2(rate(b[3])-rate(b[1]),rate(b[0])-rate(b[2]));
  const wrap=x=>atan2(sin(x),cos(x));
  const zerr=b=>asin(2*sqrt(2)*eps/hypot(rate(b[0])-rate(b[2]),rate(b[3])-rate(b[1])));
  for(const [i,r] of e.runs.entries()){
    const k=data.pitches[i],w=acos(cos(gap)-p*(1-cos(k)));
    const dk=wrap(phase(r.pitch)-phase(e.origin)-k);
    near(dk,0,2*asin(n*sqrt(2)*eps/(2*sqrt(p*(1-p)))));
    const start=r.start.beat,base=start.reduce((sum,x)=>sum+rate(x)/4,0);
    const dz=wrap(angle(r.next.beat)-angle(start)-(w-gap));
    near(dz,0,zerr(start)+zerr(r.next.beat));
    for(const [turn,h] of [[0,r.start],[1,r.next],[t,l.runs[i]]]){
      const current=n*(rate(h.current[1])-rate(h.current[0]))/2;
      near(current,p*sin(k)/sin(w),n*eps);
      for(let j=0;j<4;j++){
        const rot=j*PI/2+turn*(w-gap);
        const predicted=base+.5*((rate(start[0])-rate(start[2]))*cos(rot)
          -(rate(start[3])-rate(start[1]))*sin(rot));
        near(rate(h.beat[j]),predicted,4*eps);
        near(rate(h.copied[j]),base,2*eps);
      }
    }
    late+=10;
  }
}
assert.equal(late,1053);
console.log('v5 Level 202 · currents, single-branch beats and 1,053 later frequencies on 13 panels');
function invert(gap){
  let a=0,b=.12;
  for(let j=0;j<54;j++){
    const m=(a+b)/2;
    if(spectrum(m).gap<gap)a=m;else b=m;
  }
  return (a+b)/2;
}
let maxResidual=0;
const epsilon=tolerance(96);
assert.equal(data.reversal.length,16);
for(const pair of data.reversal){
  const bands=pair.early.map((obs,i)=>{
    const m=fromSharp(obs,epsilon);
    const {p,h}=m,x=4*h*h+2*p*p-1,y=h*(4*p*p-2);
    near(rate(pair.late[i]),x*x*(1-p)**2+2*x*y*h+y*y,60*epsilon);
    return [invert(m.low)-1e-11,invert(m.high)+1e-11];
  });
  const low=(bands[0][0]-bands[1][1])/2,high=(bands[0][1]-bands[1][0])/2;
  assert(low<=pair.injected&&pair.injected<=high);
  if(pair.injected===0)maxResidual=Math.max(maxResidual,abs(low),abs(high));
  else assert(low*high>0);
}
assert(maxResidual<.00000397);
console.log('v5 field reversal · 16 pairs, 32 held rates, largest null bound',maxResidual);

const receipt=name=>JSON.parse(readFileSync(new URL('../docs/LSS/data/reciprocal_seam_v5/world/mass-'+name+'.json',import.meta.url)));
const methods=receipt('methods');
assert.equal(methods.manifest,pin);
const two=methods.twoStop;
assert.deepEqual(two.pitches,[.2,.4,-.4,.8,0]);
assert.equal(two.panels.length,8);
const cosw=([a,b])=>{
  const x=sqrt(a/two.shots),y=sqrt(b/two.shots);
  const e=sqrt(Math.log(2*512/.001)/two.shots);
  return [.5*sqrt(((y-e)**2-1e-11)/((x+e)**2+1e-11)),.5*sqrt(((y+e)**2+1e-11)/((x-e)**2-1e-11))];
};
const weights=[.2,.4,.8].map(x=>1-cos(x));
for(const panel of two.panels){
  const [a,b]=panel.early.rates.map(cosw),later=panel.late.cases.map(cosw);
  const coeff=[(a[0]-b[1])/(weights[1]-weights[0]),(a[1]-b[0])/(weights[1]-weights[0])];
  const exact=spectrum(panel.q*(2*panel.f+panel.q)/216);
  assert(coeff[0]<=exact.p && coeff[1]>=exact.p);
  assert(a[0]+coeff[0]*weights[0]<=cos(exact.gap)&&a[1]+coeff[1]*weights[0]>=cos(exact.gap));
  const step=weights[2]-weights[0];
  assert(a[0]-coeff[1]*step<=later[1][1]&&a[1]-coeff[0]*step>=later[1][0]);
  assert(b[0]<=later[0][1]&&b[1]>=later[0][0]);
  for(const arm of panel.early.phase){
    const [[x,y],[u,v]]=arm.counts.map(([a,b,c,d])=>[(a-b)*panel.early.n/2/two.shots,(c-d)*panel.early.n/2/two.shots]);
    if(arm.name==='marked'){assert(hypot(x,y)<.00001&&hypot(u,v)<.00001);continue;}
    const inferred=.5*atan2(2*x*y-v,x*x-y*y-u);
    near(inferred,exact.gap-(arm.name==='armSlip' ? .005 : 0),.0001);
  }
}
console.log('v5 moving launches · 8/8 held 0.8 pitches and the two-stop phase controls');
const diff=(a,b)=>a.map((x,j)=>x-b[j]);
const dot=(a,b)=>a.reduce((s,x,j)=>s+x*b[j],0);
function speed(probe){
  const vectors=probe.obs.map(([a,b])=>{
    const x=diff(b,a);return [0,2,4].map(j=>18*(x[j]-x[j+1]));
  });
  let best=0,out=0;
  for(const b of vectors)for(const c of vectors){
    const [i,j,k]=diff(b,vectors[0]),[x,y,z]=diff(c,vectors[0]);
    const w=[j*z-k*y,k*x-i*z,i*y-j*x],norm=hypot(...w);
    if(norm>best){best=norm;out=abs(dot(w,vectors[0]))/norm;}
  }
  assert(best>1e-9);return out;
}
let held=0;
for(const r of methods.kicks){
  assert.equal(r.id,'L202-72');
  const fit=r.early.filter(x=>x.k>0).sort((x,y)=>x.carrier-y.carrier);
  const [x,y]=fit.map(t=>(sin(.1)/speed(t))**2+cos(.1)**2);
  const A=(x+y)/2,B=(y-x)/(2*cos(.1));
  const {gap,p}=spectrum(r.q*(2*r.f+r.q)/216);
  near(A-B-1,(sin(gap)/p)**2,1e-10);
  for(const h of r.late){
    const z=(-1)**h.carrier*cos(h.k);
    near(speed(h),abs(sin(h.k))/sqrt(A-B*z-z*z),1e-9);
    held++;
  }
}
assert.equal(held,160);
console.log('v5 recoil · 160 held speeds from two gradient calibrations per panel');
const windows=receipt('windows');
assert.equal(windows.manifest,pin);
const {archive,extensions,endpoints}=windows;
assert.equal(archive.centers,896813);
assert.equal(new Set(archive.passes.map(w=>w.homes[2])).size,10);
assert.equal(archive.byClass.reduce((n,r)=>n+r.both,0),15);
for(const w of archive.passes){
  const q=w.bg-w.tag;
  assert.deepEqual(w.outward,[-q,0,0,-q]);
  assert.equal(w.compared.agreeTwo,3);assert.equal(w.compared.agreeThree,0);
}
assert.equal(extensions.routes.length,6);
for(const row of Object.values(extensions.bank)){
  assert.equal(row.matchThrough[2],3);assert.equal(row.matchThrough[3],0);
}
let rates=0,changed=0;
for(const [i,u] of endpoints.forecasts.entries()){
  const obs=endpoints.measurements[i];
  assert.deepEqual(u.names,obs.names);
  for(const [j,y] of u.forecast.entries())for(const [k,x] of y.entries()){
    near(x,obs.counts[j][k]/endpoints.shots,endpoints.summary.bound);
    if(abs(obs.changed[j][k]-x)>endpoints.summary.bound)changed++;
    rates++;
  }
}
assert.equal(rates,644);assert.equal(changed,644);
console.log('v5 archive screening · 10 registered centres, 644 finite-route predictions and colour controls');
const collision=receipt('collision');
assert.equal(collision.manifest,pin);
const tv=x=>x.reduce((sum,t)=>sum+abs(t),0)/2;
assert.equal(collision.records.length,8);
for(const {observed:o,report:r} of collision.records){
  const shift=o.pairEnd.map((row,j)=>diff(row,o.pairStart[j]));
  const d=shift.map(tv);
  if(r.blocked!==null){assert(d[2]>.01);continue;}
  assert(d[0]>.03&&d[1]>.03&&d[2]<1e-10);
  assert(o.soloEnd.every((x,i)=>tv(diff(x,o.soloStart[i]))<1e-10));
  const current=r.finalJ[1]-r.soloJ[1];
  assert(current*(r.reflect?-1:1)>.005);
  const phase=Array.from({length:r.M},(_,i)=>2*PI*(i<r.M/2?i:i-r.M)/r.M);
  for(const [i,left] of [-PI,-PI/2,0].entries()){
    const winding=phase.map(x=>x<left-1e-11?x+2*PI:x);
    near(dot(shift[1],winding)/current,r.naiveMass[i],1e-9);
  }
}
console.log('v5 two-tag collision · reversed impulses, circular conservation and broken links');
const symmetry=receipt('symmetry');
assert.equal(symmetry.manifest,pin);
const {records,summary}=symmetry.tests;
const sampleError=sqrt(Math.log(2*336/.001)/(2*2**32))+1e-10;
let total=0;
for(const x of records){
  const m=symmetry.estimates[x.code];
  const margin=m.gap>.12 ? .12 : .0215;
  const target=endpoints.forecasts.find(w=>w.names[(w.names.length-1)/2]===x.center && w.schedule.join('')===x.code.split('_')[1]);
  assert(target);
  for(const b of m.allBlocks)assert(b.residual<1e-10&&(b.dimension===1||b.margin>margin));
  assert.equal(summary.copies,2**32);
  for(const trial of x.tests){
    total+=trial.frequencies.length;
    const obs=trial.frequencies.map(t=>t/summary.copies);
    const delta=m.cap-dot(m.weights,obs);
    assert((delta-sampleError)/m.cap<=trial.actual&&trial.actual<=(delta+sampleError)/margin);
    if(trial.actual===0){
      assert((delta+sampleError)/margin<.00215);
      for(const [j,value] of obs.slice(-4).entries()){
        near(value,target.forecast[j+3][(target.names.length-1)/2],sampleError+1e-9);
      }
    }else assert((delta-sampleError)/m.cap>.236);
  }
}
assert.equal(total,336);
console.log('v5 background symmetry · 336 simulated readings and later checks');
