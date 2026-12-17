// Independent inversion of terminal readings. All coefficients are estimated on separate copies.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {job,pin} from '../docs/LSS/v5-world-model.js';
const root=new URL('../docs/LSS/data/reciprocal_seam_v5/world/',import.meta.url);
const read=s=>readFileSync(new URL(s,root));
const bank=s=>{
  const r=JSON.parse(read('mass-'+s+'.json'));
  assert.equal(r.level,202);assert.equal(r.campaign,job);assert.equal(r.manifest,pin);
  return r;
};
const pairs=bank('pairs'),source=bank('source'),fork=bank('fork'),contact=bank('transfer');
const {abs,log,hypot,sqrt,sin,cos,acos,asin,atan2}=Math;
const near=(a,b,d)=>assert(abs(a-b)<=d,`difference ${a-b} beyond ${d}`);
const eps=(n,m)=>sqrt(log(2*m/.001)/(2*n))+1e-10;
function spectrum(x,n){
  const [p,y,z]=x.map(t=>t/n);
  const r=x.length===2?acos(sqrt(y/(4*p))):acos((sqrt(y)+sqrt(z))/sqrt(8*p));
  const d=x.length===2?r*sqrt(1-p/sin(r)**2):r*(sqrt(y)-sqrt(z))/sqrt(8*p)/sin(r);
  return {gap:2*r,higher:r-d,transfer:t=>p*(sin(t*r)/sin(r))**2};
}
const C=contact.calibration,ref=source.sourceChecks.scores;
const seen=new Set(),counts={1:0,3:0,4:0},reduced=[];
let ends=0,wrong=0;
for(const s of pairs.records){
  const q=abs(s.charges[0]-s.charges[1]);
  counts[q]++;
  for(let i=0;i<2;i++){
    const home=s.homes[i],other=s.homes[1-i],j=s.adjacent[i].indexOf(other);
    assert(!seen.has(home));seen.add(home);
    assert(j>=0&&s.priority[i][j]>0&&s.fields[i][j]===0);
    assert.equal(s.priority[i][j],s.priority[1-i][s.adjacent[1-i].indexOf(home)]);
    for(const [k,d] of s.priority[i].entries()){
      if(!d){assert.equal(s.adjacent[i][k],null);continue;}
      assert.equal(s.terminalLoads[i][k],k===j?1:2);
    }
    assert.equal(s.times[i].length,7);
    for(let k=0;k<4;k++)assert.notDeepEqual(s.coords[i][k],s.coords[1-i][k]);
    const n=pairs.confirmation.earlyN,meas=spectrum(i?s.early.slice(2):s.early.slice(0,2),n);
    const [w,ew]=s.estimates[i].gap;
    near(w,meas.gap,1e-13);near(s.estimates[i].higher[0],meas.higher,1e-12);
    near(w,s.estimates[1-i].gap[0],ew+s.estimates[1-i].gap[1]);
    const [chi,b]=C.chi;
    const low=sqrt((w-ew)**2-((chi+b)*q*q)**2),high=sqrt((w+ew)**2-((chi-b)*q*q)**2);
    reduced.push([low,high]);
    for(const [k,t] of pairs.confirmation.stops.entries()){
      const e=eps(n,10000),a=s.early[i?2:0]/n;
      const lo=(a-e)/sin((w+ew)/2)**2,hi=(a+e)/sin((w-ew)/2)**2;
      const radius=hi-lo+t*ew/2+e;
      near(s.late[i][k]/n,meas.transfer(t),radius);
      if(k===1)assert(abs(s.late[i][2]/n-meas.transfer(t))>radius);
    }
    if(i===0){
      const key=ref.find(x=>x.q===q).pulse;
      const theta=key.d[0]/key.half[0];
      for(const [m,row] of s.stationary.entries()){
        for(const [k,t] of [1,61].entries()){
          near(row[k]/pairs.test.M,(1+(m?theta:-theta))/2,pairs.test.eps+t*(key.g[1]+key.d[1]));
        }
      }
    }
    for(const line of ref){
      const failures=line.pulse.test.filter(([x,b],k)=>abs(s.transfers[i][k]/pairs.test.M-x)>pairs.test.eps+b).length;
      if(line.q===q)assert.equal(failures,0);
      else {assert.equal(failures,6);wrong++;}
    }
    ends++;
  }
}
assert.deepEqual(counts,{1:146,3:60,4:146});assert.equal(ends,704);assert.equal(wrong,1408);
for(const [i,r] of ref.entries()){
  const hit=source.early.panel[i].hits;
  for(const [k,input] of [hit.slice(0,2),[hit[0],hit[2],hit[3]]].entries()){
    const result=spectrum(input,source.early.N),key=k?r.pulse:r.passive;
    near(result.gap,key.gap[0],1e-13);near(result.higher,key.higher[0],1e-12);
    for(const [j,[expected,tol]] of key.test.entries()){
      near(result.transfer(source.stops[j]),expected,1e-11);
      for(const m of [0,1])near(source.late[i][j][m]/source.early.N,expected,tol);
      assert(abs(source.late[i][j][2]/source.early.N-expected)>tol);
    }
  }
}
const ratio=s=>s.split('/').map(Number).reduce((x,y)=>x/y);
for(const pool of source.sourceChecks.pools){
  for(const link of ['7','11']){
    const data=pool[link];
    near(data.localEntropy,log(1.5)*ratio(data.ready),1e-14);
    const price=data.delta.reduce((sum,[word,p])=>{
      const line=ref.find(r=>r.word.join('')===word);
      return sum+(line?line.pulse.higher[0]*ratio(p):0);
    },0);
    near(data.excess[0],price,1e-14);
  }
}
assert.equal(source.extended.length,2);
for(const t of source.extended)assert(t.closest>.0094&&t.miss===6);
let outer=0;
for(const r of fork.rows){
  r.readings.forEach((v,j)=>near(v/fork.N,fork.predicted[r.start][j],fork.eps+4*fork.stops[j]*C.g[1]));
  if(r.start<2)continue;
  const g=asin(sqrt(r.mixing/fork.N));
  near(r.g,g,1e-13);
  reduced.push([2*(g-r.uncertainty),2*(g+r.uncertainty)]);
  for(const [j,p] of r.panels.entries()){
    const [a,b,c,d]=p.hits;
    if(j===3){assert(hypot(a-c,d-b)/(4*fork.N)<fork.eps);continue;}
    const phase=-atan2(b-d,c-a);
    near(phase,p.phase,1e-13);
    near(phase-g,j===1 ? .001 : 0,p.tolerance);
    if(j===1)assert(phase-g>p.tolerance);
  }
  outer++;
}
assert.equal(fork.rows.length,249);assert.equal(outer,125);
reduced.push([2*(C.g[0]-C.g[1]),2*(C.g[0]+C.g[1])]);
const [l,h]=pairs.comparison.reduced;
near(l,Math.max(...reduced.map(x=>x[0])),1e-13);
near(h,Math.min(...reduced.map(x=>x[1])),1e-13);assert(l<h);
const f=read(fork.counts),e=fork.entropy;
assert.equal(createHash('sha256').update(f).digest('hex'),fork.sha256);
const rows=gunzipSync(f).toString().trim().split('\n').slice(1);
assert.equal(rows.length,5976);
for(const [n,line] of rows.entries()){
  const [study,arm,k,ac,b,d,isolated,full]=line.split(',').map(Number);
  assert.equal((study*2+arm)*249+k,n);
  assert.equal(ac+b+d,e.N);
  near((b+d)/e.N*sin(e.g)**2,isolated/e.N,2*e.bound+e.dg);
  const [a,c]=e.studies[study].move;
  const goal=[.25,.25,0,.5];
  near(full/e.N,.25+(arm?1:-1)*e.t*(goal[c]-goal[a]),e.bound);
}
console.log('v5 · 352 paired spectra, 249 neutral forks, 5,976 entropy comparisons and 6 source controls passed');
// Reconstruct both endpoint responses, including the outcomes that prevent release.
assert.equal(source.branches.length,36);
for(const block of source.sourceChecks.pools){
  const [mode,cont]=block.experiment.split('-');
  const lookup=mode==='shield'?{7:-1,11:1}:{7:1,11:1,9:-2};
  for(const [ix,link] of ['7','11'].entries()){
    const shift=new Map(),before=new Map();
    for(const row of source.branches){
      if(row.field!==346||cont==='double'&&row.ingress!==6||cont==='selected'&&!row.stays)continue;
      const ingress=cont==='double' ? 1 : (row.ingress===6 ? .25 : .75);
      const equalLoads=(row.ingress===6)===(row.pivot!==11);
      const count=cont==='selected'||equalLoads ? 1 : 2;
      const weight=(lookup[row.pivot]??0)*ingress/(12*count);
      const w=row.terminal.slice(2*ix,2*ix+2).join('');
      shift.set(w,(shift.get(w)??0)+weight);
      const word=row.contact[ix].join();
      before.set(word,(before.get(word)??0)+weight);
    }
    const key=block[link];
    const ref=source.baseline[2*ix+Number(cont==='double')];
    const entropy=(entries,change)=>entries.reduce((s,[w,p])=>s-(change.get(w)??0)*log(ratio(p)),0);
    near(entropy(ref.terminal.map(([x,p])=>[x.join(''),p]),shift),key.terminalEntropy,1e-14);
    near(entropy(ref.local.map(([x,p])=>[x.join(),p]),before),key.localEntropy,1e-14);
    for(const [w,f] of key.delta){near(shift.get(w),ratio(f),1e-14);shift.delete(w);}
    for(const v of shift.values())near(v,0,1e-14);
  }
}
