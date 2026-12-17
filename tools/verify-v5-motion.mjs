// Recompute four readings on the same negative preparation from the public data.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pin,job} from '../docs/LSS/v5-world-model.js';
const data=JSON.parse(readFileSync(new URL('../docs/LSS/data/reciprocal_seam_v5/world/mass-motion.json',import.meta.url)));
const {N,eps,case10:z,interference:b,gravity:g}=data;
const {abs,PI,asin,sin,cos,hypot,atan2,sqrt,log}=Math;
const sum=xs=>xs.reduce((a,x)=>a+x,0);
const dot=(x,y)=>sum(x.map((v,i)=>v*y[i]));
const close=(x,y,t=1e-10)=>assert(abs(x-y)<=t,`${x} vs ${y}, allowance ${t}`);
const mult=(U,v)=>U.map(row=>[
  sum(row.map(([x,y],i)=>x*v[i][0]-y*v[i][1])),
  sum(row.map(([x,y],i)=>x*v[i][1]+y*v[i][0]))
]);
const step=(U,v,n)=>{while(n-->0)v=mult(U,v);return v.map(([x,y])=>x*x+y*y)};
assert.deepEqual([data.manifest,data.campaign,data.level,data.shot],[pin,job,202,0]);
assert.equal(data.intrinsicRestEnergy,null);
assert.deepEqual(data.paths[10].keys,[1576626790,1576626791,1576629657]);
assert.deepEqual(data.paths[10].times.map(v=>v[0]),[4626,4627,4625]);
assert.deepEqual(data.paths[10].q,[-3,0,0]);
assert.equal(N,2**46);
close(eps,sqrt(log(400000/.001)/(2*N))+1e-10,1e-16);
let count=0;
const fail=[0,0,0,0];
for(const [i,path] of data.paths.entries()){
  const r=data.reconstruction[i],u=r.unitary,e=r.estimate,n=path.keys.length;
  assert.equal(r.case,i);
  assert(r.stats.residual<=r.stats.tolerance && r.copied.residual>r.copied.tolerance);
  const probes=path.x.map((_,j)=>path.x.map((_,k)=>[+(j===k),0]));
  for(let j=0;j<n;j++)for(let k=j+1;k<n;k++)for(let t=0;t<4;t++)
    probes.push(path.x.map((_,l)=>[(+(l===j)+(l===k?cos(t*PI/2):0))/sqrt(2),l===k?sin(t*PI/2)/sqrt(2):0]));
  for(const [t,bank] of data.early[i][0].entries())for(const [j,v] of probes.entries()){
    assert.equal(sum(bank[j]),N);
    step(u,v,t+1).forEach((p,k)=>close(p,bank[j][k]/N,eps+(1+t)*r.stats.error));
  }
  for(const {t,counts,tolerance} of data.later[i]){
    close(tolerance,eps+t*r.stats.error,1e-14);
    for(const [j,v] of r.launch.entries()){
      for(const a of counts)assert.equal(sum(a[j]),N);
      step(u,v,t).forEach((p,k)=>{
        close(p,r.predicted[t][j][k]);
        counts.forEach((a,c)=>{if(abs(a[j][k]/N-p)>tolerance)fail[c]++});
        count++;
      });
    }
  }
  const kick=data.recoil[i],{freq,coeff,inertia}=kick.fit;
  assert.deepEqual(kick.keys,path.keys);
  close(1/dot(freq,coeff),inertia);
  close(1/dot(e.weights,e.gaps.slice(1)),e.m);
  assert(e.interval[0]<=inertia && inertia<=e.interval[1]);
  freq.forEach((w,k)=>close(w,e.gaps[k+1],e.dg));
  kick.d.forEach((s,j)=>close(dot(coeff,freq.map(w=>sin((j+1)*w))),s,1e-9));
  const edge=data.oneEdge[i],blank=data.neutral[i].fit;
  blank.gaps.forEach((w,j)=>close(w,2*edge.g-2*asin(sin(edge.g)*cos(PI*j/n)),blank.dg+4*edge.dg));
  for(const key of ['linear','discrete']){
    const a=data.comparison[i][key];
    a.p.forEach((p,j)=>{
      const w=e.gaps[j+1];close((p*p-w*w)/(2*w),a.atOne[j]);
    });
    assert(Math.max(...a.atOne.map((v,k)=>v-a.radius[k]))>Math.min(...a.atOne.map((v,k)=>v+a.radius[k])));
  }
}
assert.equal(count,1064);
assert.deepEqual(fail,[0,0,1018,998]);
// Differentiate the five measured kick settings at zero impulse.
const kick=data.kick10;
kick.rows.forEach((bank,t)=>{
  const y=bank.map(row=>dot(row,kick.x));
  const slope=sum([1,2].map(j=>2*j*dot(y,kick.pulse.map(q=>sin(j*q)))/5));
  close(slope,data.recoil[10].d[t]);
});
// Calibrate exchange and the cost of waiting on a leaf, then cancel electric detuning by reversal.
const [p,h,j]=b.cal.map(k=>k/b.M),k=(j-h)/(2*p);
const exchange=asin(sqrt(p*(1+k*k)))/hypot(1,k),d=exchange*k;
close(exchange,z.mirror.g);close(d,z.mirror.d);
for(const [label,target] of Object.entries({native:0,common:0,'active+':.0125,'active-':-.027})){
  const arms=b.raw.filter(r=>r.label===label).map(row=>[0,1].map(i=>{
    const q=row.hits.map((_,j)=>PI/2*(i?j%4:Math.floor(j/4)));
    return atan2(-dot(row.hits,q.map(sin)),dot(row.hits,q.map(cos)));
  }));
  assert.equal(arms.length,16);
  const a=sum(arms.flat())/32+PI-exchange;
  close(a,b.fit[label].mean);close(a,target,b.fit[label].allowance);
}
close(b.fit.native.mean,z.active.mean);
const T=4*(exchange+z.active.mean)+8*d;
close(T,z.trace[0]);
close(4*(z.mirror.dg+z.active.allowance)+8*z.mirror.dd+1e-10,z.trace[1]);
const e=data.reconstruction[10].estimate;
close((T-sum(e.gaps))/3,z.phase[0]);
close((z.trace[1]+2*e.dg)/3,z.phase[1]);
close((T-sum(data.recoil[10].fit.freq))/3,z.kickPhase);
close(z.phase[0],z.kickPhase,z.phase[1]);
const pulse=z.hits.map(row=>dot(row,z.binaryCoefficients)/N);
const gaps=pulse.slice(1).map(x=>x-pulse[0]);
close((T-sum(gaps))/3,z.mean[0]);
close((z.trace[1]+2*(2*eps*sum(z.binaryCoefficients.map(abs))+1e-10))/3,z.mean[1]);
close(z.mean[0]-z.phase[0],z.meanMinusPhase[0]);
assert(z.meanMinusPhase[0]>z.meanMinusPhase[1]);
for(const [i,a] of z.binaryCoefficients.entries())close(a,g.entropy.entropy_coefficients[i]*log(2));
close(z.mean[0],z.directMean[0],z.mean[1]);
close(z.phase[0],z.directPhase[0],z.phase[1]);
const areas=g.stationary.balls.map(o=>o.fixed_volume_area_per_G);
close(areas[1]/areas[0],14/9);
const [a,,,,,c]=data.controls10.fields;
assert.deepEqual(c.field,[-1,-1]);
assert(a.phase[0]-a.phase[1]>sum(c.phase));
console.log('12 paths,',count,'held rates, misses by control',fail,'phase',z.phase,'mean',z.mean);
