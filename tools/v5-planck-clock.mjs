// Optional unit conversion. A continuing centre contact is one tick in this hypothesis.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {job,pin} from '../docs/LSS/v5-world-model.js';
const root=new URL('../docs/LSS/data/reciprocal_seam_v5/world/',import.meta.url);
const bytes=readFileSync(new URL('mass-motion.json',root));
const {campaign,manifest,paths,case10}=JSON.parse(bytes);
assert.deepEqual([campaign,manifest],[job,pin]);
assert.deepEqual(paths[10].contacts,[[[0,1]],[[0,2]]]);
const h=6.62607015e-34,e=1.602176634e-19,hbar=h/(2*Math.PI*e);
const planckSeconds=5.391247e-44,uPlanckSeconds=.000060e-44;
const factor=hbar/planckSeconds;
const [phase,radius]=case10.phase;
// Complete coordinates in all four charts prevent assigning a phase by charge alone.
const reading=(u,n,q,b,phase,kind)=>({
  registration:u,centreContacts:n,chargeThirds:q,neighbourThirds:b,phasePerReturn:phase,kind
});
const p=paths[10],v=p.xyz[p.tag];
const examples=[reading([p.times[p.tag][0],v[0][0],...v.map(x=>x[1]),v[0][2],p.q[p.tag]],2,-3,0,phase,'Case 10')];
const read=s=>readFileSync(new URL(s,root));
const series=JSON.parse(read('stationary-openings.json'));
assert.equal(series.manifest,pin);
const wanted=new Set(series.stars.map(s=>s.example[0]));
function pick(name){
  const out=new Map();
  for(const row of gunzipSync(read(name)).toString().trim().split('\n').slice(1)){
    const home=Number(row.slice(0,row.indexOf(',')));
    if(wanted.has(home))out.set(home,row.split(',').map(Number));
  }
  assert.equal(out.size,6);
  return out;
}
const openings=pick(series.counts),fits=pick(series.observations);
for(const [home,a] of openings){
  const b=fits.get(home);
  assert.equal(b[10],4);
  assert.deepEqual(a.slice(11,13),b.slice(1,3));
  examples.push(reading(a.slice(4,12),3,b[1],b[2],b[12],'Three neighbours'));
}
const result={examples,
  campaign,manifest,level:202,shot:0,
  input:'mass-motion.json',sha256:createHash('sha256').update(bytes).digest('hex'),
  status:'Optional Planck-time hypothesis. No measured conversion to seconds or particle identification.',
  assumption:'One active contact at the continuing central detector takes one Planck time. A paired visit takes one tick. Use the actual number of centre contacts per return.',
  reference:'https://physics.nist.gov/cuu/Constants/Table/allascii.txt',
  codata2022:{hJs:h,eC:e,hbarEVs:hbar,planckSeconds,uPlanckSeconds},
  secondsPerTick:planckSeconds,
  eVPerRadianPerTick:factor,
  relativeStandardUncertainty:uPlanckSeconds/planckSeconds,
  returns:[1,2,3].map(ticks=>({ticks,seconds:ticks*planckSeconds,eVPerRadianPerReturn:factor/ticks})),
  case10:{keys:paths[10].keys,ticks:2,phasePerReturn:phase,radiansPerTick:phase/2,conditionalEV:phase*factor/2,samplingAllowanceEV:radius*factor/2},
  scope:'Local detector convention only. It neither retimes the archived opening counts nor assigns an absolute energy zero. The raw phase and all same-clock ratios are independent of this hypothesis.'
};
const file=new URL('planck-clock.json',root);
if(process.argv.includes('--write'))writeFileSync(file,JSON.stringify(result,null,2)+'\n');
assert.deepEqual(JSON.parse(readFileSync(file)),result);
assert(Math.abs(result.case10.conditionalEV*2*planckSeconds/hbar-phase)<1e-15);
console.log('Planck time per continuing centre contact (hypothesis)',planckSeconds,'s. eV per radian per tick',factor);
// Check each exact join and reject a changed opening count even at equal charge.
const {clockReading,clockLink}=await import('../docs/LSS/v5-world-clock.js');
for(const sample of examples){
  const hit=clockReading(sample.registration);
  assert.equal(hit.intrinsicRestEnergy,null);
  assert.equal(hit.conditionalSeconds,sample.centreContacts*planckSeconds);
  assert.equal(hit.radiansPerTick,sample.phasePerReturn/sample.centreContacts);
  assert.equal(hit.conditionalEV,hit.radiansPerTick*factor);
  assert(clockLink(sample).startsWith('./?mode=world&view=fields&'));
  const wrong=sample.registration.slice();wrong[0]++;
  assert.equal(clockReading(wrong),null);
}
