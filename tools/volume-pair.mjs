#!/usr/bin/env node
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {mount} from '../docs/LSS/campaign-volume-engine.js';
import {pairTrial} from '../docs/LSS/campaign-volume-pair-core.js';
const path=s=>new URL('../docs/LSS/'+s,import.meta.url),hash=x=>createHash('sha256').update(x).digest('hex');
const help='node tools/volume-pair.mjs --board l13|l202 [--variant 0..999] [--frame 0..4]\nnode tools/volume-pair.mjs --all [--write|--verify]';
async function run(){
  const a=process.argv.slice(2),opts={};
  for(let i=0;i<a.length;i++){
    if(a[i]==='--help'){console.log(help);return;}
    if(['--all','--write','--verify'].includes(a[i]))opts[a[i].slice(2)]=true;
    else if(['--board','--variant','--frame'].includes(a[i])&&a[i+1]!=null)opts[a[i].slice(2)]=a[++i];
    else throw Error(help);
  }
  if(opts.all?(opts.board||opts.variant!=null||opts.frame!=null):(!['l13','l202'].includes(opts.board)||opts.write||opts.verify))throw Error(help);
  const files=['data/volume-apertures.json','data/volume-marker-native.json','engine/aperture-pointer.wasm','campaign-volume-pair-core.js','campaign-volume-engine.js','data/volume-pair-routes.json'];
  const [aa,ss,w,c,base,rr]=await Promise.all(files.map(f=>readFile(path(f)))),sources=JSON.parse(ss).boards,apertures=JSON.parse(aa).boards,routes=JSON.parse(rr);
  if(routes.aperture_sha256!==hash(aa)||routes.target_sha256!==hash(ss))throw Error('Published enrolled routes belong to another mount');
  const boards=Object.fromEntries(Object.entries(apertures).map(([k,s])=>[k,mount(k,s)])),wm=(await WebAssembly.instantiate(w)).instance.exports;
  if(!opts.all){
    const result=pairTrial(boards[opts.board],sources[opts.board],routes.boards[opts.board],Number(opts.variant??0),wm);
    if(opts.frame!=null){
      const n=Number(opts.frame);if(!Number.isInteger(n)||n<0||n>4)throw Error(help);
      const {frames,...meta}=result;console.log(JSON.stringify({...meta,frame:frames[n]},null,2));
    }else console.log(JSON.stringify(result,null,2));return;
  }
  const cases=[];
  for(const [board,variants] of [['l202',48],['l13',16]])for(let variant=0;variant<variants;variant++){
    const r=pairTrial(boards[board],sources[board],routes.boards[board],variant,wm),separate=r.frames.filter(f=>f.epoch!==2),meeting=r.frames[2];
    const errors=separate.flatMap(f=>f.errors.flat()),checks=separate.flatMap(f=>f.arms.flatMap(a=>a.fit.checks));
    const solutions=separate.flatMap(f=>f.arms.flatMap(a=>a.fit.solutions)),labels=separate.every(f=>f.distinguishing.some(x=>x.reader!=='Q'&&x.distinguishes));
    cases.push({board,variant,exposures:r.exposures,assigned:solutions.length,covered:errors.filter(e=>e.covered).length,
      worstAngularError:Math.max(...errors.map(e=>e.bearing)),worstAngularHalfAngle:Math.max(...solutions.map(s=>s.halfAngle)),
      worstRangeError:Math.max(...errors.map(e=>e.range)),checks:checks.length,passingChecks:checks.filter(c=>c.passed).length,
      identitySwapsResolved:labels?separate.length:separate.filter(f=>f.distinguishing.some(x=>x.reader!=='Q'&&x.distinguishes)).length,
      meetingCommon:meeting.common.length,meetingQuadrupole:meeting.distinguishing.at(-1).distinguishes,
      heldCalibration:[...r.secondOrderSurvey,...r.firstOrderSurvey].filter(s=>s.held.passed).length+r.quadrupoleSurveys.filter(s=>s.passed).length,
      crossFrame:r.previousFrameAgreements.filter(Boolean).length,calibratedRankThree:r.rankBounds.filter(d=>d[0]*d[1]>0).length,
      mirrorCommon:r.mirror.common.length,tiltedSeparated:r.mirror.separated,mirroredPlaneCovered:r.mirror.arms.filter(a=>a.fit.covered).length,
      maxPlaneUncertainty:Math.max(...r.mirror.arms.map(a=>a.fit.halfAngle)),heldTilted:r.mirror.tiltedStandards.filter(s=>s.passed).length,heldTensors:r.mirror.tensorSurvey.filter(s=>s.held.passed).length,
      speedSigns:r.speedIntervals.flatMap(v=>v.orderedRangeRates).filter(rate=>rate.zeroExcluded).length});
  }
  const total=k=>cases.reduce((z,r)=>z+r[k],0),results={format:1,configurations:cases.length,boards:{l202:48,l13:16},
    inputs:{aperture:hash(aa),target:hash(ss),kernel:hash(w),reader:hash(c),original:hash(base),routes:hash(rr)},exposures:total('exposures'),
    assignedBearings:total('assigned'),bearingsAndRangesCovered:total('covered'),separatedRangeSwapEpochs:total('identitySwapsResolved'),
    worstBearingErrorDegrees:Math.max(...cases.map(c=>c.worstAngularError)),widestBearingConeDegrees:Math.max(...cases.map(c=>c.worstAngularHalfAngle)),
    worstRangeError:Math.max(...cases.map(c=>c.worstRangeError)),passingHeldAndConsistencyChecks:total('passingChecks'),
    totalHeldAndConsistencyChecks:total('checks'),holdingAllThirteenAtCoincidence:cases.filter(c=>c.meetingCommon===13).length,
    resolvingCoincidentReferencePair:cases.filter(c=>c.meetingQuadrupole).length,newIndependentCalibrationChecks:total('heldCalibration'),
    independentPriorFrameAgreements:total('crossFrame'),calibratedRankThreeFrames:total('calibratedRankThree'),identicalFourteenReadoutMirrors:cases.filter(c=>c.mirrorCommon===14).length,
    tiltedQuadrupoleResolutions:cases.filter(c=>c.tiltedSeparated).length,mirroredAzimuthsCovered:total('mirroredPlaneCovered'),
    widestAzimuthHalfAngleDegrees:Math.max(...cases.map(c=>c.maxPlaneUncertainty)),tiltedStandardsHeld:total('heldTilted'),heldTransverseTensors:total('heldTensors'),signedRangeChangesResolved:total('speedSigns'),cases};
  const bytes=JSON.stringify(results)+'\n',out=path('data/volume-pair.json');
  if(opts.write)await writeFile(out,bytes);
  if(opts.verify&&bytes!==await readFile(out,'utf8'))throw Error('The paired-source release differs from its recomputation');
  const {cases:all,...summary}=results;console.log(JSON.stringify(summary,null,2));
}
run().catch(e=>{console.error(e.message);process.exitCode=1;});
