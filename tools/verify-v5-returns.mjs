// Charge and colour labels enter only after the return count prediction.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {decodeReturns} from '../docs/LSS/v5-return.js';
import {job,pin} from '../docs/LSS/v5-world-model.js';
const base=new URL('../docs/LSS/data/reciprocal_seam_v5/world/',import.meta.url);
const read=name=>readFileSync(new URL(name,base));
const bank=JSON.parse(read('mass-returns.json'));
const samples=JSON.parse(read('mass-samples.json'));
const stationary=JSON.parse(read('mass-stationary.json'));
for(const b of [bank,samples,stationary]){
  assert.equal(b.campaign,job);assert.equal(b.manifest,pin);assert.equal(b.level,202);
}
const data=read(bank.stars);
assert.equal(createHash('sha256').update(data).digest('hex'),bank.sha256);
const [head,...rows]=gunzipSync(data).toString().trim().split('\n');
assert.equal(head,bank.columns.join());assert.equal(rows.length,46966);
const observed=new Map(),Q=[null,1,1,1,0,-3];
const levels=[0,0,0,0],counts=Array(11).fill(0);
let selected=0;
for(const line of rows){
  const a=line.split(',').map(Number);
  assert.equal(a.length,bank.columns.length);
  const origin=a[0];
  assert(!observed.has(origin));observed.set(origin,a);
  const result=decodeReturns(bank,a.slice(21,23));
  assert.equal(result?.options.length,1);
  const [tag,bg]=a.slice(11,13),labels=a.slice(14,17);
  assert.equal(Q[a[13]],tag);
  assert(labels.every(l=>Q[l]===bg)&&bg!==tag);
  assert.equal(result.contrast,Math.abs(tag-bg));
  assert.deepEqual(result.pattern,labels.map(l=>labels.filter(v=>v!==l).length));
  assert.equal(result.uniform,a[23]===13);
  if(result.uniform)selected++;
  counts[result.idx]++;
  for(const [j,t] of bank.menu.tests.entries()){
    const rate=a[17+j]/t.N;
    let best=Infinity,choice;
    for(const [k,row] of bank.menu.templates.entries()){
      const d=Math.abs(rate-row[t.after-1]);
      if(d<best){best=d;choice=bank.menu.pattern[k];}
    }
    const same=choice.slice(1).every(k=>k===0)===result.uniform;
    const exact=choice[0]===result.contrast;
    if([same,exact,same&&exact,choice.join()===bank.menu.pattern[result.idx].join()][j])levels[j]++;
  }
}
assert.equal(selected,13231);
assert.deepEqual(counts,bank.examples.map(x=>x.n));
assert(levels.every(k=>k===rows.length));
for(const r of bank.examples){
  const a=observed.get(r.home);
  assert.deepEqual(a.slice(21,23),r.counts);assert.deepEqual(a.slice(4,12),r.opening);
}
assert.equal(decodeReturns(bank,[0,0]).options.length,0);
assert.equal(decodeReturns(bank,[-1,200]),null);
const near=(x,y,t)=>assert(Math.abs(x-y)<=t,`difference ${x-y} exceeds ${t}`);
const words=new Set();
const n=samples.copies;
for(const r of samples.records){
  const a=observed.get(r.home);
  assert.deepEqual(a.slice(13,17),r.labels);
  words.add(r.labels.join());
  const p=r.one.map(v=>v/n);
  near(p.reduce((x,y)=>x+y),1,0);
  let before=1;
  for(const [j,t] of r.comparison.entries()){
    const hop=p[j+1]/before;
    before-=p[j+1];
    let x=0,y=0;
    for(let k=0;k<3;k++)for(let l=0;l<3;l++){
      const ph=2*Math.PI*(l-k)/3,v=t[k][l]/(9*n);
      x+=v*Math.cos(ph);y+=v*Math.sin(ph);
    }
    const vis=Math.hypot(x,y)/(p[j+1]*Math.sqrt(p[0]*(1-hop)));
    const m=r.labels.slice(1).filter(v=>v!==r.labels[j+1]).length;
    near(vis,2**(-m/2),.00072);
  }
  assert.equal(!!r.spectral,a[23]===13);
  if(r.spectral){
    const {angles,weight}=r.spectral;
    assert.equal(angles.length,6);
    for(const [i,t] of samples.unforcedStops.entries()){
      const z=angles.reduce((s,b,j)=>s+weight[j+1]*Math.cos(t*b),weight[0]);
      near(z,r.later[i]/n,.000022);
    }
  }
}
assert.equal(words.size,62);
let checks=0,mismatches=0,drives=0;
const m=stationary.trace.shots;
assert.equal(m,2**48);assert.equal(m,stationary.drive.shots);
assert.equal(stationary.forecast.length,24);
for(const [i,f] of stationary.forecast.entries()){
  const sig=stationary.spectral[i],raw=stationary.trace.rows[i];
  const tolerance=t=>f.eps+f.initError+t*f.operatorError;
  f.spectrum.forEach((a,j)=>near(a,sig.phases[j],3.3e-7));
  for(let t=0;t<64;t++){
    let s=0;
    for(let j=0;j<4;j++){
      const w=raw.returns[j];
      s+=(w[1][t]-w[0][t])/(4*raw.population[j]);
      for(let k=0;k<2;k++){
        near(w[k][t]/m,f.returns[j][k][t],tolerance(t+1));
        checks++;
      }
    }
    if(t>=32)near(s,sig.later[t-32],.00000225);
  }
  const prior=mismatches;
  for(const [g,series] of stationary.drive.rows[i].responses.entries()){
    for(const [t,block] of series.entries()){
      assert.equal(block.reduce((a,b)=>a+b),m);
      const tol=tolerance(f.stops[t]);
      block.forEach((h,j)=>{
        if(g<2){near(h/m,f.drive[t][j],tol);drives++;}
        else if(Math.abs(h/m-f.drive[t][j])>tol)mismatches++;
      });
    }
  }
  assert(mismatches>prior);
}
assert.equal(checks,12288);assert.equal(drives,1728);assert.equal(mismatches,854);
console.log('Level 202 returns verified across 46,966 centres, 62 label words and 24 stationary preparations.');
