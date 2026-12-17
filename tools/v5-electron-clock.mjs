// A user-selected reference for one Level 202 experiment. No effect on the simulation or catalogue grades.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {job,pin} from '../docs/LSS/v5-world-model.js';
const root=new URL('../docs/LSS/data/reciprocal_seam_v5/world/',import.meta.url);
const bytes=readFileSync(new URL('mass-motion.json',root));
const {campaign,manifest,paths,case10,controls10}=JSON.parse(bytes);
assert.deepEqual([campaign,manifest],[job,pin]);
const path=paths[10];
assert.deepEqual(path.keys,[1576626790,1576626791,1576629657]);
assert.deepEqual(path.contacts,[[[0,1]],[[0,2]]]);
const visits=path.contacts.length;
const h=6.62607015e-34,e=1.602176634e-19,hbar=h/(2*Math.PI*e);
const electronEV=510998.95069,uElectronEV=.00016,planckSeconds=5.391247e-44,uPlanckSeconds=.000060e-44;
const [phase,radius]=case10.phase;
const scale=electronEV/phase,T=hbar/scale,dt=hbar*radius/electronEV;
const [f,df]=controls10.fields[5].phase;
assert.deepEqual(controls10.fields[5].field,[-1,-1]);
const result={
  campaign,manifest,level:202,shot:0,case:10,keys:path.keys,
  input:'mass-motion.json',sha256:createHash('sha256').update(bytes).digest('hex'),
  status:'Conditional electron reference. No identification, independent mass measurement or global clock.',
  assumption:'Assign the stationary phase on the (0,0) opening of Case 10 to the electron rest energy. Use the short branch and zero common waiting cost.',
  reference:'https://physics.nist.gov/cuu/Constants/Table/allascii.txt',
  codata2022:{hJs:h,eC:e,hbarEVs:hbar,electronEV,uElectronEV,planckSeconds,uPlanckSeconds},
  phaseRadians:phase,phaseSamplingAllowance:radius,
  clock:{secondsPerReturn:T,samplingAllowance:dt,standardUncertaintyFromElectron:T*uElectronEV/electronEV,
    centreContactsPerReturn:visits,meanSecondsPerCentreContact:T/visits,meanSamplingAllowance:dt/visits,
    visitsPerLeafPerReturn:1,planckTimesPerReturn:T/planckSeconds,planckTimesPerCentreContact:T/(visits*planckSeconds)},
  conversion:{eVPerRadianPerReturn:scale,samplingRange:[electronEV/(phase+radius),electronEV/(phase-radius)],
    stationaryEV:phase*scale,meanPulseEV:case10.mean[0]*scale,changedFieldEV:f*scale,
    changedFieldEVRange:[(f-df)*electronEV/(phase+radius),(f+df)*electronEV/(phase-radius)]},
  ifOnePlanckTime:{perCentreContactEV:phase*hbar/(visits*planckSeconds),perReturnEV:phase*hbar/planckSeconds,
    electronPhasePerPlanckTime:electronEV*planckSeconds/hbar},
  scope:'A return is one centre to first leaf contact followed by one centre to second leaf contact. The average divides the return by two. Individual durations, earlier opening counts and other experiments have no inferred conversion.'
};
const {clock,conversion,ifOnePlanckTime}=result;
assert(Math.abs(conversion.stationaryEV-electronEV)<1e-8);
assert(Math.abs(ifOnePlanckTime.perCentreContactEV/electronEV/clock.planckTimesPerCentreContact-1)<1e-12);
assert(Math.abs(phase/T-electronEV/hbar)/(electronEV/hbar)<1e-12);
const file=new URL('electron-clock.json',root);
if(process.argv.includes('--write'))writeFileSync(file,JSON.stringify(result,null,2)+'\n');
assert.deepEqual(JSON.parse(readFileSync(file)),result);
console.log(clock,conversion,ifOnePlanckTime);
