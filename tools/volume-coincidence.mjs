#!/usr/bin/env node
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {mount} from '../docs/LSS/campaign-volume-engine.js';
import {pairTrial} from '../docs/LSS/campaign-volume-pair-core.js';
import {coincidenceTrial,oneCoincidence} from '../docs/LSS/campaign-volume-coincidence-core.js';
const path=s=>new URL('../docs/LSS/'+s,import.meta.url),hash=d=>createHash('sha256').update(d).digest('hex');
async function main(){
 const args=process.argv.slice(2),flags={};
 for(let i=0;i<args.length;i++){
  if(['--all','--write','--verify'].includes(args[i]))flags[args[i].slice(2)]=true;
  else if(['--board','--variant','--mode','--shot'].includes(args[i])&&args[i+1]!=null)flags[args[i].slice(2)]=args[++i];
  else throw Error('Use --all [--write|--verify] or --board l202|l13 --variant 0 --mode idle|strong|copied --shot 11');
 }
 const [t,r,a,w,c,prior]=await Promise.all(['data/volume-marker-native.json','data/volume-pair-routes.json','data/volume-apertures.json','engine/aperture-pointer.wasm','campaign-volume-coincidence-core.js','data/volume-pair.json'].map(f=>readFile(path(f))));
 const target=JSON.parse(t).boards,route=JSON.parse(r).boards,priorChart=JSON.parse(prior);
 if(priorChart.inputs.target!==hash(t)||priorChart.inputs.routes!==hash(r)||priorChart.inputs.aperture!==hash(a)||priorChart.inputs.kernel!==hash(w))throw Error('Spatial calibration and native weak pair do not share the registered apparatus');
 const wm=(await WebAssembly.instantiate(w)).instance.exports,models=Object.fromEntries(Object.entries(JSON.parse(a).boards).map(([b,s])=>[b,mount(b,s)]));
 const execute=(b,v)=>coincidenceTrial(b,target[b],route[b],pairTrial(models[b],target[b],route[b],v,wm),v,wm);
 if(!flags.all){
  if(!['l202','l13'].includes(flags.board)||flags.write||flags.verify)throw Error('Supply --all or --board l202|l13');
  const tr=execute(flags.board,Number(flags.variant??0));
  const model=models[flags.board];
  console.log(JSON.stringify({trial:tr,shot:oneCoincidence(tr,flags.mode??'idle',Number(flags.shot??11),wm,model)},null,2));return;
 }
 const cases=[];
 for(const [b,count] of [['l202',16],['l13',8]])for(let v=0;v<count;v++){
  const tr=execute(b,v),x=Object.values(tr.results),m=['idle','copied','strong'].map(k=>tr.results[k].reading);
  cases.push({board:b,variant:v,shots:tr.shots,exposures:tr.exposures,cover:x.filter(s=>s.finiteCovered).length,directChecks:x.filter(s=>s.reading.independentlyAgreed).length,
   heldShutters:tr.axes.filter(s=>s.heldBoth.passed).length,conditionalIndependence:tr.independentReference.filter(q=>q.passed).length,spatialStandards:tr.spatial.radialStandards.filter(s=>s.passed).length,
   movingPastWindow:tr.spatial.stationarySlotsDistinguish.filter(Boolean).length,sorted:m[0].g2Bounds[1]<m[1].g2Bounds[0]&&m[1].g2Bounds[1]<m[2].g2Bounds[0],
   g2:m.map(s=>s.g2),singleRateSpan:[0,1].map(i=>Math.max(...m.map(s=>s.targets[i]))-Math.min(...m.map(s=>s.targets[i])))});
 }
 const sum=k=>cases.reduce((s,c)=>s+c[k],0),result={configurations:cases.length,boards:{l202:16,l13:8},exposures:sum('exposures'),finiteProductIntervalsCovered:sum('cover'),independentEndpointAgreements:sum('directChecks'),
  heldBothShuttersPassed:sum('heldShutters'),conditionalPairNoiseChecksPassed:sum('conditionalIndependence'),heldSpatialStandardsPassed:sum('spatialStandards'),parkedWindowsSeparatingReassignedRanges:sum('movingPastWindow'),distinctG2Triple:cases.filter(c=>c.sorted).length,maxObservedSingleRateShift:Math.max(...cases.flatMap(c=>c.singleRateSpan)),inputs:{target:hash(t),routes:hash(r),aperture:hash(a),kernel:hash(w),reader:hash(c),chart:hash(prior)},cases};
 const bytes=JSON.stringify(result)+'\n',out=path('data/volume-coincidence.json');
 if(flags.write)await writeFile(out,bytes);if(flags.verify&&await readFile(out,'utf8')!==bytes)throw Error('New central coincidence release differs');
 const {cases:details,...summary}=result;console.log(JSON.stringify(summary,null,2));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
