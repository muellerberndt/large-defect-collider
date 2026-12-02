#!/usr/bin/env node
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {interferometerTrial,individual,expected,protocols} from '../docs/LSS/campaign-interferometer-core.js';

const base=fileURLToPath(new URL('../docs/LSS/',import.meta.url)),hash=buf=>createHash('sha256').update(buf).digest('hex');
const usage='node tools/volume-interferometer.mjs --board l202|l13 [--variant 0..999] [--efficiency .25|.50|.75|1]\n'+
  '  [--mode open|which|erase|copied|weak|sham --phase 0..15 --shot 0..4095]\nnode tools/volume-interferometer.mjs --all [--verify|--write]';
async function main(){
  const args=process.argv.slice(2),opts={};if(args.includes('--help')){console.log(usage);return;}
  for(let i=0;i<args.length;i++){
    const f=args[i];if(['--all','--verify','--write'].includes(f))opts[f.slice(2)]=true;
    else if(['--board','--variant','--efficiency','--mode','--phase','--shot'].includes(f)&&args[i+1]!=null)opts[f.slice(2)]=args[++i];
    else throw Error(usage);
  }
  if(opts.all&&Object.keys(opts).some(k=>!['all','write','verify'].includes(k))||
     !opts.all&&(!['l13','l202'].includes(opts.board)||opts.write||opts.verify))throw Error(usage);
  const [native,aperture,kernel,code]=await Promise.all(['data/volume-interferometer-native.json','data/volume-apertures.json',
    'engine/aperture-pointer.wasm','campaign-interferometer-core.js'].map(n=>readFile(join(base,n))));
  const routes=JSON.parse(native);
  if(hash(aperture)!==routes.aperture_sha256)throw Error('Native route aperture mismatch.');
  const wasm=(await WebAssembly.instantiate(kernel)).instance.exports;
  if(!opts.all){
    const variant=Number(opts.variant??0),efficiency=Number(opts.efficiency??.75),r=routes.boards[opts.board];
    if(!Number.isInteger(variant)||variant<0||variant>999||![.25,.50,.75,1].includes(efficiency))throw Error(usage);
    if(opts.shot!=null||opts.mode!=null||opts.phase!=null){
      if(!Object.hasOwn(protocols,opts.mode))throw Error(usage);
      console.log(JSON.stringify({route:r,...individual(r,variant,efficiency,opts.mode,Number(opts.phase??0),Number(opts.shot??0),wasm)},null,2));
    }else console.log(JSON.stringify({route:r,...interferometerTrial(r,variant,efficiency,wasm)},null,2));
    return;
  }
  let joint=0,references=0,held=0,heldPassed=0,models=0,modelsCovered=0,taggedExposures=0,consistentTrays=0,markerRefs=0,dualityChecks=0;
  const rows=[];
  for(const [board,count] of [['l202',48],['l13',16]])for(let v=0;v<count;v++){
    const q=[.75,1,.25,.5][v%4],trial=interferometerTrial(routes.boards[board],v,q,wasm);
    joint+=trial.exposures;references+=trial.calibrationExposures;
    taggedExposures+=trial.localOccupancy.jointExposures;
    markerRefs+=trial.pathInformation.newReferenceExposures;dualityChecks+=Number(trial.pathInformation.unitIdentityCovered);
    consistentTrays+=trial.localOccupancy.trays.filter(t=>t.exactlyOnePerExposure&&t.balanced&&t.unconditionedPortBalanced).length;
    const slope=(mode,group='all')=>trial.data[mode].fits[group].cosine;
    const hypotheses=[];
    for(const [mode,r] of Object.entries(trial.data))for(const group of r.groups){
      const f=r.fits[group];held+=f.checks.length;heldPassed+=f.checks.filter(c=>c.agreed).length;
      const target=expected(mode,group,q),covered=f.cosine.bounds[0]<=target&&target<=f.cosine.bounds[1];models++;
      if(covered)modelsCovered++;hypotheses.push({mode,group,cosine:f.cosine.value,covered});
    }
    const open=slope('open'),even=slope('erase','even'),odd=slope('erase','odd'),copied=slope('copied','even'),weak=slope('weak','no-click'),neutral=slope('sham','no-click');
    rows.push({board,variant:v,efficiency:q,sourceBalanced:trial.calibration.sourceBalanced,heldCalibration:trial.calibration.heldBalanced,
      exactMatchedReceiverBits:trial.matchedMarkerBases.every(Boolean),exactMatchedLocalZeroFlags:trial.matchedNoClicks.every(Boolean),
      openFringe:open.bounds[0]>0,oppositeEraserSlopes:even.bounds[0]>0&&odd.bounds[1]<0,
      erasedVsCopied:even.bounds[0]>copied.bounds[1],matchedNoClickSeparated:weak.bounds[1]<neutral.bounds[0],
      pairedNullSignificance:trial.pairedNoClick.oneSidedSignTestLog2P<Math.log2(.01/64),
      pairedVisibilityDeficit:trial.pairedNoClick.estimateVisibilityDeficit,
      slopes:hypotheses});
  }
  const tally=f=>rows.filter(r=>r[f]).length;
  const summary={format:1,trials:rows.length,boards:{l202:48,l13:16},pairedJointExposures:joint,calibrationExposures:references,
    separateOccupationExposures:taggedExposures,nativeOccupationTrayChecks:consistentTrays,additionalLocalMarkerExposures:markerRefs,
    measuredDistinguishabilityVisibilityIdentity:dualityChecks,
    observationsHeld:held,observationsHeldPassed:heldPassed,declaredSlopes:models,declaredSlopesCovered:modelsCovered,
    ordinaryFringes:tally('openFringe'),oppositeEraserSlopes:tally('oppositeEraserSlopes'),eraserVsDurableCopy:tally('erasedVsCopied'),
    identicalDetectorBits:tally('exactMatchedReceiverBits'),identicalClickFlags:tally('exactMatchedLocalZeroFlags'),
    matchedNoClickByStrength:Object.fromEntries([.25,.5,.75,1].map(q=>[q,{tested:rows.filter(r=>r.efficiency===q).length,
      separatedHarmonicBounds:rows.filter(r=>r.efficiency===q&&r.matchedNoClickSeparated).length,
      pairedExtremaSignificant:rows.filter(r=>r.efficiency===q&&r.pairedNullSignificance).length}])),
    inputs:{native:hash(native),aperture:hash(aperture),kernel:hash(kernel),reader:hash(code)},cases:rows};
  const bytes=JSON.stringify(summary)+'\n',file=join(base,'data/volume-interferometer.json');
  if(opts.write)await writeFile(file,bytes);if(opts.verify&&await readFile(file,'utf8')!==bytes)throw Error('Two-path release differs.');
  const {cases,...brief}=summary;console.log(JSON.stringify(brief,null,2));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
