import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {lift,recover} from '../docs/LSS/v5-world-model.js';
import {pairedForecast,pairedRecords,pairedPoints,samples} from '../docs/LSS/v5-world-paired.js';
import {checkArchive,forecast,phases,region,release,last,threeDirections,timedBend} from '../docs/LSS/v5-world-release.js';

const load=name=>JSON.parse(readFileSync(new URL('../docs/LSS/data/reciprocal_seam_v5/world/'+name+'.json',import.meta.url)));
const sky=load('sky'),bank=checkArchive(load('replays'),sky);
assert.equal(bank.replays.length,12);
let cases=0, visits=0, worst=0, copied=1;
for(const entry of bank.replays){
  const f=region(entry,sky,0,0);
  assert.deepEqual(entry.banks.map(t=>t.partner).sort(),[...f.neighbours[f.tag]].sort());
  for(const b of entry.banks){
    cases++;
    assert.equal(b.detector===b.partner||b.detector===f.tag,false);
    for(const launch of [...phases.keys(),'copied']){
      const mark=launch==='copied';
      const rates=release(f,b.partner,mark?'0':launch,mark);
      const readings=b.trials[launch];
      assert.equal(readings.length,16);
      assert.ok(readings.every(n=>Number.isInteger(n)&&n>=0&&n<=bank.trials));
      assert.equal(rates.length,last+1);
      assert.ok(rates.every(row=>Math.abs(row.reduce((s,p)=>s+p,0)-1)<1e-12));
      const calibration=[f.tag,b.partner].flatMap(i=>bank.early.map(t=>rates[t][i]));
      const terminal=bank.held.map(t=>rates[t][b.detector]);
      assert.ok(calibration.concat(terminal).every((p,i)=>Math.abs(p-readings[i]/bank.trials)<.005));
      const fit=forecast(f,b.partner,b.detector,readings.slice(0,8).map(n=>n/bank.trials));
      const max=Math.max(...bank.held.map((t,i)=>Math.abs(fit.prediction[t]-readings[i+8]/bank.trials)));
      if(mark){copied=Math.min(copied,max);continue;}
      const exact=forecast(f,b.partner,b.detector,calibration);
      assert.ok(rates.every((p,t)=>Math.abs(p[b.detector]-exact.prediction[t])<1e-11));
      for(const from of ['first','second']){
        const own=forecast(f,b.partner,b.detector,calibration,from);
        assert.ok(rates.every((p,t)=>Math.abs(p[b.detector]-own.prediction[t])<1e-9));
        const sample=forecast(f,b.partner,b.detector,readings.slice(0,8).map(n=>n/bank.trials),from);
        assert.ok(bank.held.every((t,i)=>Math.abs(sample.prediction[t]-readings[i+8]/bank.trials)<.0404));
      }
      worst=Math.max(worst,max);
      visits+=bank.held.length;
    }
  }
}
assert.equal(cases,17);
assert.equal(visits,816);
assert.ok(worst<.00417 && copied>.18);
for(const change of [
  r=>r[0].counts[4]++,
  r=>r[0].point=r[1].point,
  r=>r.at(-1).load=0,
  r=>r[0].visits.pop(),
  r=>r[0].visits[2][1]++,
  r=>r[0].visits[2][2]++
]){
  const broken=structuredClone(bank);
  change(broken.replays[0].records);
  assert.throws(()=>checkArchive(broken,sky));
}
const {star}=bank, signs=star.comparisons.at(-1);
for(let who=0;who<7;who++) for(let chart=0;chart<4;chart++){
  for(const [launch,expected] of Object.entries({sharp:star.sharp,mixed:star.copied,
    positive:signs.plus,negative:signs.minus})){
    const {history,axes,determinant}=threeDirections(star,sky,who,chart,launch);
    const b=chart%2;
    assert.equal(Math.abs(determinant),b?12:8);
    assert.deepEqual(axes,[[0,0-b,-2],[-2,0-b,0],[0,-2-b,0]]);
    for(const [j,p] of expected.entries()){
      assert.ok(Math.abs(history[3][j]-p)<1e-12);
      if(j>0){
        assert.ok(Math.abs(history[j][j]-p)<1e-12);
        assert.ok(signs.plus[j]>.25 && signs.minus[j]<.25);
      }
    }
  }
}
const {bend}=bank;
assert.deepEqual(bend.admission,[205,262144]);
assert.deepEqual(bend.archivedLoads,[2,1,2,1]);
assert.deepEqual(bend.visitsPerList,bend.homes.map((_,i)=>bend.contactOrder.filter(edge=>edge.includes(i)).length));
assert.deepEqual(bend.free[1],bend.copied[1]);
assert.ok(bend.free[2][0]-bend.copied[2][0]>.22);
assert.ok(bend.sameColourControl.free[2][1]-bend.free[2][1]>.015);
for(let who=0;who<7;who++) for(let chart=0;chart<4;chart++){
  const {axes,determinant}=timedBend(bend,sky,who,chart), b=chart%2;
  assert.equal(Math.abs(determinant),b?12:8);
  assert.deepEqual(axes,[[-2,-2-b,-2],[2,b,0],[0,-2-b,0]]);
}
for(const damage of [d=>d.counts[3][6]++, d=>d.free[1][1]=1]){
  const broken=structuredClone(bank);
  damage(broken.bend);
  assert.throws(()=>checkArchive(broken,sky));
}
// The first home alone supplies every estimate. Rebuild the exact pair response
// and all seven receiver counts independently for both named ends.
const raw=readFileSync(new URL('../docs/LSS/data/reciprocal_seam_v5/world/mass-pairs.json',import.meta.url));
assert.equal(createHash('sha256').update(raw).digest('hex'),'ffd874575516b24d321ec003f1a6e6b0f547b99af1cd0967c54b0c90a7f79522');
const bank15=JSON.parse(raw), pairs=pairedRecords(bank15);
let checks=0, worstFree=0, smallestSeparation=1;
for(const r of pairs){
  const f=pairedForecast(r), q=Math.abs(r.charges[0]-r.charges[1]);
  for(let j=1;j<257;j++){
    const delta=i=>Math.abs(f.free[i]-f.copied[i]);
    assert.ok(Math.max(delta(j),delta(j+1))>.34);
  }
  const g=Math.PI/4, angle=Math.hypot(g,q*q/216);
  const hit=n=>(g*Math.sin(n*angle)/angle)**2;
  const expected=[hit(1),hit(2),hit(103),hit(257),hit(1)+(1-2*hit(1))*hit(256)];
  assert.ok(f.counts.every((n,i)=>Math.abs(n/samples-expected[i])<f.epsilon));
  assert.equal(f.free.length,258);
  assert.equal(f.copied.length,258);
  assert.ok(f.free.concat(f.copied).every(p=>p>=0&&p<=1));
  for(const [i,c] of f.checks.entries()){
    const err=Math.abs(c.observed-c.predicted);
    assert.ok(err<c.allowance);
    if(i<2)worstFree=Math.max(worstFree,err);
    checks++;
  }
  assert.ok(Math.abs(f.checks[2].observed-f.free[257])>f.checks[1].allowance);
  smallestSeparation=Math.min(smallestSeparation,Math.abs(f.checks[1].observed-f.checks[2].observed));
  const masked={early:r.early.slice(0,2),late:[r.late[0]]};
  assert.deepEqual(pairedForecast(masked),f);
  assert.deepEqual(pairedForecast({...masked,late:[[0,0,0]]}).free,f.free);
  for(let who=0;who<7;who++)for(let chart=0;chart<4;chart++){
    const points=pairedPoints(r,sky,who,chart);
    assert.notDeepEqual(points[0].xyz,points[1].xyz);
    for(const p of points){
      const a=lift(sky.anchors[who],chart);
      const origin=recover(p.xyz,p.opening,who,chart).map((x,j)=>x+a[j]);
      const times=sky.anchors.map(h=>Math.max(...lift(h,chart).map((x,j)=>Math.abs(origin[j]-x))));
      assert.deepEqual(times,r.times[p.i]);
    }
  }
}
const corrupt=structuredClone(bank15);
corrupt.records[0].terminalLoads[0][1]=1;
assert.throws(()=>pairedRecords(corrupt));
assert.equal(checks,1056);
console.log({cases,visits,worst,copied,spatialViews:28,bendViews:28,pairs:pairs.length,checks,worstFree,smallestSeparation});
