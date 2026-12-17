// 2a. Retrospective Level 202 test with measured principal phase differences.
// k is the guide phase gradient. All frequencies refer to one complete return.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {job,pin} from '../docs/LSS/v5-world-model.js';
const root=new URL('../docs/LSS/data/reciprocal_seam_v5/world/',import.meta.url);
const load=name=>JSON.parse(readFileSync(new URL(name+'.json',root),'utf8'));
const guides=load('spectra').results.filter(g=>g.level===202);
const pooled=load('field-spectra');
assert.equal(guides.length,6);
const speedSquared=2; // dΩ/dp at p=0 from Ω=2 asin(sin(p)/sqrt(2)) on the guide.
const inferred=(w,k,c2=speedSquared)=>(c2*k*k-w*w)/(2*w);
const kinetic=(R,k,c2=speedSquared)=>c2*k*k/(Math.sqrt(R*R+c2*k*k)+R);
const margin=1e-10;
function band(l){
  return [Math.min(l.omega,l.other)-l.error-margin,Math.max(l.omega,l.other)+l.error+margin];
}
function finiteSpeed(g,lines){
  const j=Math.floor((g.length-1)/2);
  const a=g.lines[j-1],b=g.lines[g.length-j-1];
  assert(Math.abs(a.k-b.k)<margin);
  const dk=Math.PI-2*a.k;
  const value=(b.omega-a.omega)/dk;
  const low=(band(b)[0]-band(a)[1])/dk-margin;
  const high=(band(b)[1]-band(a)[0])/dk+margin;
  const intervals=lines.map(l=>[
    inferred(band(l)[1],l.k,low**2)-margin,inferred(band(l)[0],l.k,high**2)+margin]);
  const trial=lines.map(l=>inferred(l.omega,l.k,value**2));
  // Only the first two low modes enter this comparison. They do not supply the speed.
  assert(intervals[0][0]>intervals[1][1]);
  return {modes:[a.mode,b.mode],value,range:[low,high],trial,intervals,
    disjointFirstTwo:true,thirdModeAlsoUsedForSpeed:j===3};
}
function analyze(lines){
  const modes=lines.map(({mode,k,omega,other,error})=>{
    const low=Math.min(omega,other)-error-margin,high=Math.max(omega,other)+error+margin;
    assert(low>0);
    // R decreases with the measured difference frequency.
    return {mode,k,omega,other,band:[low,high],inferred:inferred(omega,k),
      range:[inferred(high,k)-margin,inferred(low,k)+margin]};
  });
  const lower=Math.max(...modes.map(m=>m.range[0]),0),upper=Math.min(...modes.map(m=>m.range[1]));
  const [one,two,three]=modes;
  // Independent test in measurement space. Predict later modes from the first alone.
  const predict=({k})=>[kinetic(one.range[1],k)-margin,kinetic(one.range[0],k)+margin];
  const held=[two,three].map(m=>{
    const interval=predict(m);
    return {mode:m.mode,interval,overlap:interval[0]<=m.band[1]&&interval[1]>=m.band[0]};
  });
  return {modes,commonNonnegativeOffset:lower<=upper,held};
}
function fitSpeed(one,two,three){
  const [a,b]=[one.omega,two.omega];
  const ratio=(two.k/one.k)**2;
  const offset=(b*b-ratio*a*a)/(2*(ratio*a-b));
  const c2=a*(a+2*offset)/one.k**2;
  return {offset,speed:Math.sqrt(c2),speedRatio:Math.sqrt(c2/speedSquared),
    thirdPrediction:kinetic(offset,three.k,c2),thirdReading:three.omega};
}
const results=guides.map(g=>{
  assert.equal(g.manifest,pin);
  const lines=g.lines.slice(0,3);
  for(const [i,l] of lines.entries()){
    assert(Math.abs(l.k-(i+1)*Math.PI/g.length)<margin);
    assert(Math.abs(Math.asin(Math.sin(l.k)**2)-l.omega)<=l.error+margin);
  }
  const test=analyze(lines);
  assert(!test.commonNonnegativeOffset && test.held.every(h=>!h.overlap));
  const free=fitSpeed(...lines);
  const prior=g.heldout.dispersion;
  assert(Math.abs(free.thirdPrediction-prior.predictedThird)<1e-7);
  assert(prior.residualSquared[1]<0);
  const synthetic=lines.map(l=>({...l,omega:kinetic(1,l.k),other:kinetic(1,l.k)}));
  const control=analyze(synthetic);
  assert(control.commonNonnegativeOffset&&control.held.every(h=>h.overlap));
  // Anonymous spatial data resolve these beats on the seven-station guides.
  // Assigning them the wave numbers above additionally uses the phase panels.
  const pooledDifferences=g.length===7?lines.map(l=>Math.min(...pooled.empiricalLines.map(w=>Math.abs(l.omega-w)))):null;
  if(pooledDifferences)assert(pooledDifferences.every(x=>x<1e-6));
  return {guide:g.id,stations:g.length,writesPerReturn:g.period,finiteSpeed:finiteSpeed(g,lines),...test,
    fitWithFreeSpeed:free,freeFitThirdResidualSquared:prior.residualSquared,pooledDifferences};
});
const result={law:'reciprocal_seam_v5',campaign:job,manifest:pin,level:202,
  question:'Do the first three neutral principal lines share one rest offset on the guide ruler?',
  selection:'Simulated terminal occupation panels on six guides. Retrospective comparison of previously measured lines.',
  clock:'One complete return. No conversion to proper seconds.',
  assumptions:'The neutral uniform reference represents k=0. Physical momentum is proportional to the measured guide wave number. The slope of the envelope near the other carrier supplies a trial speed. Test the finite measured slope and the exact guide limiting slope separately.',
  equation:'omega^2 + 2 R omega = c^2 k^2',trialSpeedSquared:speedSquared,
  range:'Envelope of the two phase panels with reported errors, conditional on the guide preparation, branch, reference and clock. Numerical margin 1e-10. No physical systematic errors included.',
  control:'Synthetic kinetic differences with R=1 pass all six tests. The guide relation sin(omega)=sin(k)^2 describes every tested line.',
  results,restEnergy:null,
  interpretation:'The quadratic coefficient gives a conditional scale only. No common relativistic offset fits these lines. No identification with a charged or archived signal.'};
const path=new URL('rest-test.json',root);
if(process.argv.includes('--write'))writeFileSync(path,JSON.stringify(result,null,2)+'\n');
else {
  // Math library last bits can differ across engines.
  const normalize=x=>JSON.stringify(x,(_,v)=>typeof v==='number'?Math.round(v*1e10)/1e10:v);
  assert.equal(normalize(result),normalize(load('rest-test')));
}
for(const r of results)console.log(r.guide,r.modes.map(m=>m.inferred.toFixed(7)),r.held.map(m=>m.overlap));
