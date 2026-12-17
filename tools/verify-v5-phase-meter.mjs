// Decode a regional phase offset before consulting the control settings.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {pin} from '../docs/LSS/v5-world-model.js';
const read=f=>readFileSync(new URL('../docs/LSS/data/reciprocal_seam_v5/world/phase-meter/'+f+'.json',import.meta.url));
const data=JSON.parse(read('fields')),study=JSON.parse(read('result'));
assert.equal(study.manifest,pin);
assert.equal(study.level,202);
assert.equal(study.samples,data.fringes.flat(Infinity).length);
const delta=2*Math.SQRT2*(Math.sqrt(Math.log(2*study.samples/study.risk)/(2*data.shots))+1e-10);
const results=data.fringes.map(row=>{
  const panels=row.map(counts=>data.delays.map((delay,j)=>{
    const x=(counts[0][j]-counts[2][j])/data.shots;
    const y=(counts[3][j]-counts[1][j])/data.shots;
    return {delay,phase:Math.atan2(y,x),amplitude:Math.hypot(x,y)};
  }));
  const base=panels[0].reduce((a,b)=>a.amplitude>b.amplitude?a:b);
  const k=panels[0].indexOf(base);
  assert(panels[4].every(v=>v.amplitude<delta));
  return panels.slice(1,4).map(p=>{
    const v=p[k],phase=v.phase-base.phase;
    assert(Math.min(v.amplitude,base.amplitude)>delta);
    return {value:Math.atan2(Math.sin(phase),Math.cos(phase)),
      error:Math.asin(delta/v.amplitude)+Math.asin(delta/base.amplitude)};
  });
});
const settings=JSON.parse(read('settings')),blind=JSON.parse(read('blind'));
assert.equal(study.prediction,createHash('sha256').update(read('blind')).digest('hex'));
let count=0;
for(const [i,panels] of results.entries())for(const [j,p] of panels.entries()){
  assert(Math.abs(p.value-blind.measured[i][j])<1e-12);
  const angle=settings[i].angles[j];
  assert(Math.abs(p.value-angle)<=p.error);
  assert.equal(Math.abs(p.value)>p.error,angle!==0);
  if(angle!==0)count++;
}
assert.equal(count,96);
assert.equal(results.length,48);
console.log('v5 · 96 imposed regional shifts resolved and 48 shared phase controls compatible with zero');
