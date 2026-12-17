// Rebuild frequencies and calibration from projected electric and intensity readings.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {pin,job,position,validate} from '../docs/LSS/v5-world-model.js';
const dir=new URL('../docs/LSS/data/reciprocal_seam_v5/',import.meta.url);
const read=s=>readFileSync(new URL(s,dir));
const file=s=>JSON.parse(read('world/'+s+'.json'));
const r=file('field-register'),sky=file('sky'),pairs=file('mass-pairs'),fork=file('mass-fork');
assert.equal(r.manifest,pin);assert.equal(r.campaign,job);assert.equal(r.level,202);assert.equal(r.shared,sky.shared);
assert.equal(r.reports,sky.total);assert.deepEqual(r.anchors,sky.anchors);assert.deepEqual(r.panel,sky.panel);
validate({...sky,rows:Object.values({...r.examples,...r.pairSites}).map(s=>[s.home,s.history[0][2],s.counts,s.slots,s.point])});
const catalogue=JSON.parse(read('catalogue.json'));
let full=0,missing=0;
for(const rec of catalogue.records){
  const sites=rec.owners.map(h=>r.examples[h]);
  if(sites.every(Boolean))full++;
  if(sites.every(s=>!s))missing++;
  sites.forEach((s,j)=>{
    if(!s||rec.kind==='abstain')return;
    const i=s.history.findIndex(v=>v[0]===rec.slots[j]);
    assert(i>=0);
    assert.deepEqual(s.history[i].slice(2),[rec.incoming[j],rec.charges_in[j]]);
    assert.deepEqual(s.history[i+1].slice(2),[rec.outgoing[j],rec.charges_out[j]]);
  });
}
assert.deepEqual([full,missing],[63,55]);
const {abs,sin,cos,acos,atan2,hypot,sqrt,PI}=Math;
const near=(a,b,e=1e-10)=>assert(abs(a-b)<e,`${a} vs ${b} beyond ${e}`);
let same=0,neg=0,held=0;
for(const a of r.pairs.rows){
  const b=pairs.records[a.index];
  assert.deepEqual(b.homes,a.homes);assert.deepEqual(a.charges,b.charges);
  let continuous=true;
  for(const [j,h] of a.homes.entries()){
    const s=r.pairSites[h];
    assert.deepEqual(s.counts,b.times[j]);assert.deepEqual(s.history,a.history[j]);
    for(const [k,m] of s.multiplicity.entries()){
      assert.deepEqual(m,[1,1]);assert.deepEqual(position(s.point,sky.anchors[0],k),b.coords[j][k]);
    }
    continuous&&=s.history.length===4&&s.history.every(t=>t[2]===1&&t[3]===a.charges[j]);
  }
  assert.equal(a.continuous,continuous);
  if(continuous){same++;if(a.charges.includes(-3))neg++;}
  const [x,y,z,t]=a.changes.map(n=>n/r.pairs.N);
  const w=acos((t-z+y-x)/(2*(z-y)));
  near(w,a.gap[0]);
  for(const est of b.estimates)near(w,est.gap[0],est.gap[1]+a.gap[1]);
  for(const [j,n] of r.pairs.late.entries()){
    const other=-y*(sin(n*w/2)/sin(9*w/2))**2;
    near(other,a.tests[j][0]);near(other,a.held[j]/r.pairs.N,a.tests[j][1]);held++;
  }
}
assert.deepEqual([r.pairs.rows.length,same,neg,held],[156,13,6,468]);
const O=r.one;
assert.deepEqual(O.calibration,file('mass-transfer').calibration);
const [chi,dc]=O.calibration.chi,[g]=O.calibration.g;
function readPulse(v){
  const [p,u,w]=v.map(t=>t/O.N);
  const h=acos((sqrt(u)+sqrt(w))/sqrt(8*p));
  const d=(sqrt(u)-sqrt(w))*h/(sqrt(8*p)*sin(h));
  return {h,d,g:sqrt(p)*h/sin(h)};
}
assert.equal(O.rows.length,5);assert.equal(O.registration.length,8);
for(const [i,a] of O.registration.entries()){
  const one=O.rows.find(t=>t.index===i);
  assert.equal(!!one,a.spatial.every(Boolean));
  for(let j=0;j<2;j++){
    const peer=a.exits[j].indexOf(a.homes[1-j]);assert(peer>=0);
    assert.equal(a.fields[j][peer],0);assert.equal(a.loads[j][peer],j);
    assert(a.loads[j].every((v,k)=>k===peer||v===(a.priority[j][k]?2:-1)));
  }
  if(!one)continue;
  for(const x of [one.base,one.changed]){
    const [l,c,m]=x.transfer.map(readPulse);
    near(l.g,l.h+x.sharp.low[0]-l.d);near(2*l.h,x.sharp.gap[0]);
    near(l.d,c.d,x.sharp.d[1]+x.common.d[1]);near(m.d-l.d,.0005,x.sharp.d[1]+x.local.d[1]);
    const d=chi*(9+6*x.initial)/2,h=hypot(g,d);
    const swap=(x.phase[0]-x.phase[1])*h/(O.N*g*sin(2*h));
    const E=g*(1-swap)+2*d*x.stationary[0]/O.N;
    near(E,x.components.low[0]);near(E,x.sharp.low[0],x.components.low[1]+x.sharp.low[1]);
    for(const t of x.stationary)near(t/O.N,x.stationary[0]/O.N,2*O.eps);
  }
}
assert.equal(O.fieldCalibration.length,25);
for(const a of O.rows){
  for(let f=-2;f<=2;f++){
    const t=O.fieldCalibration.find(s=>s.index===a.index&&s.setting===f);
    const [{d:x},{d:y}]=t.counts.map(readPulse);
    near((x/chi-4.5)/3,t.forward[0]);near(1.5*(x-y)/(x+y),t.both[0]);
    near((x+y)/9,chi,t.coefficient[1]+dc);
    for(const [v,e] of [t.both,t.forward]){near(v,f,e);assert(e<.00002);}
    near(t.counts[1][0]/O.N,t.reverseTest[0],t.reverseTest[1]);
    if(f===0||f===-1)assert.deepEqual(t.counts[0],(f?a.changed:a.base).transfer[0]);
  }
}
let trials=0,clean=0,mixed=0;
const phase=gunzipSync(read('world/'+r.phases.file)).toString().trim().split('\n');
assert.equal(phase.length,249);
for(const line of phase){
  const [k,s,...a]=line.split(',').map(Number);
  assert.equal(fork.rows[k].start,s);assert.equal(a.length,120);
  for(let i=0;i<24;i++){
    const [D,B,P]=a.slice(3*i,3*i+3);
    const x=2*D-P,y=D+P-B,rad=hypot(x,y)/(2*D);
    if(i<8){
      near(rad,1,r.phases.largestRadius);
      near(atan2(y,x),r.phases.phases[i>>1],.000073);clean++;
      if(i>=2){
        const j=72+((i>>1)-1)*16+4*(i%2);
        const angle=h=>atan2(a[h+1]-a[h+3],a[h]-a[h+2]);
        const dif=angle(j)-angle(j+8)-atan2(y,x);
        near(atan2(sin(dif),cos(dif)),0,.000012);trials++;
      }
    }else{assert(rad<1-r.phases.minDeficit);mixed++;}
  }
}
assert.deepEqual([trials,clean,mixed],[1494,1992,3984]);
console.log('Level 202 · 156 resolved pairs, 13 persistent, 5 single charges with vacancies, 25 field calibrations, 249 neutral controls');
