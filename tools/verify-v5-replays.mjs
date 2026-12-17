import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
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
console.log({cases,visits,worst,copied,spatialViews:28,bendViews:28});
