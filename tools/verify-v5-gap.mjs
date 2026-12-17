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

// The fit never sees the label words. A separate linear estimator assumes the calibrated release.
{
  const a=receipt('central');
  assert.equal(a.manifest,pin);
  assert.equal(a.routes.length,10);
  let held=0,bounded=0;
  for(const r of a.routes){
    assert(new Set(r.labels.filter((x,i)=>i!==2)).size>1);
    assert(endpoints.forecasts.some(t=>t.names.join()===r.names.join()&&t.schedule.join()===r.schedule.join()));
  }
  for(const [i,o] of a.early.entries()){
    const f=a.forecast[i],r=a.summary.rows[i],l=a.late[i];
    assert.equal(o.n,2**34);assert.equal(l.n,o.n);
    assert.equal(o.hits.length,96);
    assert.deepEqual(o.s,a.routes[r.route].schedule);
    const [g,d,e]=f.x,u=hypot(g,d);
    const gap=2*asin(abs(cos(u)*sin(e/2)+d*sin(u)/u*cos(e/2)));
    near(gap,f.delta,1e-10);
    near(gap,r.target,1.1e-6);
    assert(f.norm<.000031&&Math.min(...f.alternates)>.037);
    const y=o.hits.map(x=>x/o.n),z=l.hits.flat().map(x=>x/o.n);
    for(const [j,v] of f.forecast.flat().entries()){
      near(v,z[j],.000014);held++;
    }
    if(!r.linear)continue;
    const C=a.calibrated[r.route];
    assert.equal(C.rank,23);
    assert.deepEqual(C.checks.map(b=>b.dim),[1,4,6,12]);
    for(const b of C.checks)assert(b.residual<1e-10);
    const labels=a.routes[r.route].labels;
    const permutations=labels.reduce((n,x,j)=>n*labels.slice(0,j+1).filter(t=>x===t).length,1);
    const w=r.mode==='mixed'?15/81:permutations/24;
    near(w,r.expectedSym,1e-12);
    for(const [j,row] of C.weights.entries()){
      const rad=sqrt((dot(row,row)+(j?1:0))*Math.log(2*520/.001)/(2*o.n))+1e-10;
      near(dot(row,y),j?z[j-1]:w,rad);
      bounded++;
    }
  }
  assert.equal(held,625);assert.equal(bounded,520);
  console.log('v5 centre receiver · 625 withheld predictions, 520 calibrated comparisons');
}
{
  const a=receipt('controlled');
  assert.equal(a.manifest,pin);
  let seen=0,hits=0,missed=0;
  for(const [i,t] of a.results.rows.entries()){
    const l=a.held.counts[i].counts,v=a.pred.rows[i],h=a.echo.results[i],b=a.future[i],s=a.realized[i];
    assert.deepEqual(s.homes,t.homes);
    assert.equal(h.home,b.home);
    assert.equal(b.home,s.homes[(s.homes.length-1)/2]);
    for(const [j,[lo,hi]] of v.rates.entries()){
      const x=l[j]/a.held.N;
      assert(lo-a.pred.eps<=x&&x<=hi+a.pred.eps);seen++;
    }
    for(const [j,x] of h.raw.entries()){
      const rad=(j+1)*b.alpha+a.echo.eps;
      near(x/a.train.N,b.p[j],rad);hits++;
      if(abs(s.raw[j]-b.p[j])>rad)missed++;
    }
  }
  assert.equal(seen,528);assert.equal(hits,512);assert.equal(missed,495);
  console.log('v5 controlled returns · 528 phase rates, 512 predictions, 495 misses without reversal');
}
{
  const a=receipt('directions'),n=a.copies;
  assert.equal(a.manifest,pin);
  assert.equal(a.train.length,24);
  assert.equal(n,2**32);
  assert.deepEqual(a.planes.rankCounts,[0,8761,888052,0]);
  const sub=(u,v)=>diff(u,v);
  const col=(z,k)=>z.map(row=>row[k]);
  const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
  const mean=(pair,X)=>[0,1,2].map(j=>dot(sub(...pair),col(X,j))/(2*n));
  const lin=(w,m)=>[0,1,2].map(j=>dot(w,col(m,j)));
  const maxAbs=v=>Math.max(...v.flat(Infinity).map(abs));
  let times=0,readings=0,contacts=0;
  for(const [i,t] of a.train.entries()){
    const Z=t.coords, h=a.test[i], p=a.predict[i], b=a.derived[i];
    const E=Z.slice(1).map((x,j)=>sub(x,Z[j]));
    assert.deepEqual(E.map(x=>dot(x,h.dir)),[1,-1,1]);
    assert.equal(abs(dot(E[0],cross(E[1],E[2]))),1);
    for(const e of t.echo){
      const k=t.names.indexOf(e.sender),l=t.names.indexOf(e.mirror);
      assert(k>=0&&l>=0&&k!==l);
      const distance=sub(Z[k],Z[l]).map(abs).reduce((a,b)=>a+b);
      assert.equal(e.returnAt-e.first,t.period*distance);
      assert(abs(e.contrast)>.01);times++;
    }
    for(const row of t.still){
      for(const [j,value] of row.entries())near(value/n,t.real[j]**2+t.imag[j]**2,.000022);
    }
    const columns=t.pairs.map((panel,k)=>{
      const m=panel.map(pair=>mean(pair,Z));
      const mixed=lin(h.dir,m);
      for(const [j,x] of mean(h.pairs[k],Z).entries()){
        near(x,mixed[j],.000022);near(mixed[j],p.hold[k][j],1e-12);readings++;
      }
      return m;
    });
    const [C,B]=columns;
    const det=dot(C[0],cross(C[1],C[2]));
    assert(abs(det)>.00093);
    assert(maxAbs(C.map((v,j)=>sub(v,col(C,j))))>.198);
    assert(maxAbs(C.map((v,j)=>sub(v,B[j].map(x=>x/2))))>.1874);
    const first=b.first/b.N;
    for(const [j,v] of E.entries()){
      const J=dot(v,lin(v,C)),u=t.still[0][j]/n,w=t.still[0][j+1]/n;
      near(J*J,4*first*u*w-first**2*(u+w)**2,.0000081);
      const s=a.work.rows[i].samples[j],N=a.work.n;
      near((s.initial[1]-s.initial[0])/N,2*first*(u-w),.000022);
      near(s.recorded[0]/N,s.recorded[1]/N,2*a.work.bound);
      assert(maxAbs(sub(s.initial,s.offset))/N<2*a.work.bound);contacts++;
    }
  }
  assert.equal(times,144);assert.equal(readings,216);assert.equal(contacts,72);
  console.log('v5 directional response · 144 echoes, 216 mixed components and 72 phase reversals');
}

// Test the velocity in the same cells and return clock even when both c and E0 are unknown.
// For any candidate momentum P, a relativistic shell requires 1/v² affine in 1/P².
{
  const a=receipt('velocity');
  assert.equal(a.manifest,pin);assert.equal(a.shots,data.shots);
  assert.deepEqual(a.guide,data.guide);
  const radius=tolerance(5000);
  const inverseSpeed=(rows,sine,synthetic=false)=>{
    const x=k=>1/(sine?2*sin(k/2):k)**2;
    const bands=rows.map(({k,err,v,dv})=>{
      const y=synthetic?2+4*.113**2*x(k):0;
      return {p:[x(k+err),x(k-err)],low:synthetic?y:1/(v+dv)**2,high:synthetic?y:1/(v-dv)**2};
    });
    let min=Infinity,max=-Infinity;
    const [u,b,c]=bands;
    for(const x0 of u.p)for(const x1 of b.p)for(const x2 of c.p){
      assert(x0>x1&&x1>x2);
      const r=(x1-x2)/(x0-x2);
      min=Math.min(min,b.low-r*u.high-(1-r)*c.high);
      max=Math.max(max,b.high-r*u.low-(1-r)*c.low);
    }
    return [min-1e-11,max+1e-11];
  };
  let combos=0;
  for(const panel of a.rows){
    const {early:e,late:l,contrast:q,field:f}=panel;
    const g=a.guide.find(x=>x.id===panel.id),n=g.homes.length;
    const {gap,p}=spectrum(q*(2*f+q)/216);
    const pitch=pair=>{
      const x=n*rate(pair[1])-1,y=1-n*rate(pair[0]);
      return [atan2(y,x),asin(n*sqrt(2)*radius/hypot(x,y))];
    };
    const [k0,e0]=pitch(e.origin);
    for(const sign of [1,-1])for(const last of [false,true]){
      const rows=a.pitches.flatMap((nominal,i)=>{
        if(nominal*sign<=0)return [];
        const r=e.runs[i],[u,d]=pitch(r.pitch);
        const k=abs(atan2(sin(u-k0),cos(u-k0))),err=d+e0;
        near(k,abs(nominal),err);
        const pair=(last?l.runs[i]:r.start).current;
        const v=n*abs(rate(pair[1])-rate(pair[0]))/2,dv=n*radius;
        const W=acos(cos(gap)-p*(1-cos(nominal)));
        near(v,abs(p*sin(nominal)/sin(W)),dv);
        if(abs(nominal)===.65){
          const theta=z=>atan2(z[3]-z[1],z[0]-z[2]);
          const raw=theta(r.next.beat)-theta(r.start.beat);
          const b=abs(atan2(sin(raw),cos(raw)));
          const omega=atan2(2*sin(b/2)**2,sin(b)-v*Math.tan(k/2));
          near(omega-b,gap,.000011);
        }
        return [{k,err,v,dv}];
      });
      assert.equal(rows.length,4);
      for(const sine of [false,true]){
        const points=[rows[0],rows[2],rows[3]];
        const control=inverseSpeed(points,sine,true);
        assert(control[0]<=0&&control[1]>=0);
        assert(inverseSpeed(points,sine)[1]<0);
      }
      combos++;
    }
  }
  assert.equal(combos,52);
  console.log('v5 velocity · 26 signed settings at two stops, two momentum tests and planted controls');
}
