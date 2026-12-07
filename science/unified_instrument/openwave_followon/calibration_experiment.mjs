#!/usr/bin/env node
// One calibration and held-out prediction harness over the public instrument.
// All state evolution and reads are delegated to work-bay-runtime.js.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {
  UnifiedInstrument,sharedClock,decodeClock,controlledResponse,NUMERICAL_TOLERANCE,
} from '../../../docs/LSS/work-bay-runtime.js';
import {strictBirths,mountedBirth} from '../../../docs/LSS/work-bay.js';

const ROOT=new URL('../../../',import.meta.url),HERE=new URL('./',import.meta.url);
const UNIT=Math.PI/6;
const names={protocol:'calibration_protocol.json',sources:'calibration_sources.json',training:'calibration_training.json',prediction:'calibration_predictions.json',holdout:'calibration_holdout.json.gz'};
const read=name=>{const filename=names[name]??name,data=readFileSync(new URL(filename,HERE));return JSON.parse((filename.endsWith('.gz')?gunzipSync(data):data).toString('utf8'));};
const write=(name,value)=>{const filename=names[name]??name,data=Buffer.from(JSON.stringify(value,null,2)+'\n');writeFileSync(new URL(filename,HERE),filename.endsWith('.gz')?gzipSync(data,{level:9,mtime:0}):data);};
const hash=data=>createHash('sha256').update(data).digest('hex');
const digest=url=>{const data=readFileSync(url);return {bytes:data.length,sha256:hash(data)};};
const fileDigest=name=>digest(new URL(names[name]??name,HERE));
// Portable replay equality: V8/libm versions can differ in the last bit of
// calculated readouts. Everything else, including controls, source hashes,
// outcomes, counts, shape and record order, remains exact.
const REPLAY_TOLERANCE=1e-12;
const NUMERIC_READOUT=/\.(?:probability|conditionalProbability|probabilities|density|modularU|angleErrors|separations|margins|gap|eigenResidual|estimate|gainEstimate|gainInterval|phaseRadius|observedNorm|complexErrorRadius|parameterProbabilityBound|compilerProbabilityBound|nominal|interval|freeReturn|coupledReturn|exactCoupledReturn|recordErrorBound|initialEnergy|finalEnergy|netWork|absoluteWork|energyBefore|energyAfter|work)(?:\[\d+\])*$/;
function same(left,right){
  function finite(value){
    if(typeof value==='number')assert.ok(Number.isFinite(value),'Nonfinite replay value');
    else if(value&&typeof value==='object')for(const item of Object.values(value))finite(item);
  }
  finite(left);finite(right);
  function compare(a,b,path){
    if(typeof a==='number'&&typeof b==='number'){
      if(NUMERIC_READOUT.test(path)||path.endsWith('.fit.phase'))
        assert.ok(Math.abs(a-b)<=REPLAY_TOLERANCE,`${path}: ${a} differs from ${b}`);
      else assert.equal(a,b,path);
    }else if(Array.isArray(a)){
      assert.ok(Array.isArray(b),path);assert.equal(a.length,b.length,path);
      a.forEach((item,index)=>compare(item,b[index],`${path}[${index}]`));
    }else if(a!==null&&typeof a==='object'){
      assert.ok(b!==null&&typeof b==='object'&&!Array.isArray(b),path);
      assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort(),path);
      for(const key of Object.keys(a))compare(a[key],b[key],`${path}.${key}`);
    }else assert.equal(a,b,path);
  }
  compare(JSON.parse(JSON.stringify(left)),JSON.parse(JSON.stringify(right)),'record');
}
function checkReplayComparator(){
  same({compilerProbabilityBound:0.000015721053156067927},{compilerProbabilityBound:0.000015721053156067924});
  assert.throws(()=>same({probability:.3},{probability:.300001}));
  assert.throws(()=>same({count:12},{count:13}));
  assert.throws(()=>same({count:12},{count:12+64*Number.EPSILON}));
  assert.throws(()=>same({outcomes:[0,1]},{outcomes:[0,1+Number.EPSILON]}));
  assert.throws(()=>same({theta:0.3},{theta:0.3+Number.EPSILON}));
  assert.throws(()=>same({sha256:'original'},{sha256:'changed'}));
  assert.throws(()=>same([0,1,'refused'],[0,1]));
  assert.throws(()=>same({probability:Infinity},{probability:null}));
}
const near=(left,right,tolerance=2e-10)=>assert.ok(Math.abs(left-right)<=tolerance,`${left} differs from ${right}`);
const rounded=(value,quantum)=>Math.max(0,Math.min(1,Math.round(value/quantum)*quantum));
const interval=(center,radius)=>[Math.max(0,center-radius),Math.min(1,center+radius)];
const contains=(range,value)=>value>=range[0]&&value<=range[1];
const maxAbs=values=>Math.max(...values.map(Math.abs));

function boundInputs(){
  const files=['docs/LSS/work-bay.js','docs/LSS/work-bay-runtime.js','docs/LSS/sphere-geometry.js','docs/LSS/engine/lss.wasm','docs/LSS/engine/module.json',
    'science/unified_instrument/openwave_followon/calibration_experiment.mjs',
    'science/unified_instrument/openwave_followon/calibration_protocol.json',
    'science/unified_instrument/openwave_followon/calibration_sources.json'];
  return Object.fromEntries(files.map(path=>[path,digest(new URL(path,ROOT))]));
}

function checkProtocol(protocol){
  assert.equal(protocol.schema,'ldc.unified.calibration-protocol.v1');
  assert.ok(protocol.probabilityQuantum>0&&protocol.probabilityQuantum<.01);
  assert.deepEqual(protocol.readers,['flux','phase','phase_y']);
  const calibrationKey=JSON.stringify([protocol.calibration.orientation,protocol.calibration.incomingFluxThirds,protocol.calibration.clockPulses]);
  assert.ok(protocol.heldOutDesigns.every(design=>JSON.stringify([design.orientation,design.incomingFluxThirds,design.clockPulses])!==calibrationKey));
  const module=JSON.parse(readFileSync(new URL('docs/LSS/engine/module.json',ROOT),'utf8'));
  assert.equal(module.electric_pin,protocol.sourceLawPin);
  assert.equal(module.sha256,digest(new URL('docs/LSS/engine/lss.wasm',ROOT)).sha256);
}

async function kernel(){return (await WebAssembly.instantiate(readFileSync(new URL('docs/LSS/engine/lss.wasm',ROOT)))).instance.exports;}
function instrument(w,protocol,design){
  const result=new UnifiedInstrument({kernel:w,orientation:design.orientation,incomingFlux:design.incomingFluxThirds,backend:protocol.backend});
  same(Array.from(result.projectors.flux),[1,0,0,0,0,0,0,0]);
  same(Array.from(result.projectors.phase),[.5,0,-.5,0,-.5,0,.5,0]);
  return result;
}
function sourceDelta(i){
  const [a,b]=i.bay.labels.map(label=>BigInt(label[2])),numerator=(a-b)*(a+b);
  return {numerator:String(numerator),denominator:'18',value:Number(numerator)/18};
}
function mount(protocol,design){
  const birth=strictBirths(protocol.observerMount.level)[protocol.observerMount.birth];
  const end=design.orientation==='double_to_vacancy'?0:1;
  const result=mountedBirth(birth,end);
  assert.equal(result.orientation,design.orientation);
  return result;
}
function clockInput(i,w,protocol,design){
  const raw=sharedClock(i,w,{pulses:design.clockPulses});
  const probabilities=raw.probabilities.map(row=>row.map(p=>rounded(p,protocol.probabilityQuantum)));
  const absoluteProbabilityError=protocol.probabilityQuantum/2+NUMERICAL_TOLERANCE;
  const decodedPulses=decodeClock(probabilities,{horizon:100,error:absoluteProbabilityError});
  assert.equal(decodedPulses,design.clockPulses);
  const pairReadCohorts=[0,-Math.PI/2].map((analyzer,index)=>{
    const commands=[{setting:'flux',theta:design.clockPulses*UNIT},{setting:'flux',theta:analyzer}];
    const all=branches(i.read(i.phaseSequence(i.strict(),commands),'phase'));
    near(all[0].probability,raw.probabilities[0][index]);
    return {quadrature:index?'sine':'cosine',commands,branches:all};
  });
  const handReadPartitions=raw.hand.probabilities.map((probability,index)=>({quadrature:index?'sine':'cosine',
    outcomes:[{outcome:0,probability},{outcome:1,probability:1-probability},{outcome:'refused',probability:0}],
    journal:null,evidence:'Complete coarse click/complement partition calculated by the existing slow-hand helper; this helper supplies no acquired detector journal.'}));
  return {raw,reportedProbabilities:probabilities,absoluteProbabilityError,decodedPulses,exposure:decodedPulses*UNIT,
    pairReadCohorts,handReadPartitions,
    custody:'Matched cohorts on the same declared exposure controller; neither pulses nor journal versions identify physical seconds.'};
}
function branches(rows){
  assert.equal(rows.length,3);
  same(rows.map(row=>row.outcome),[0,1,'refused']);
  near(rows.reduce((sum,row)=>sum+row.probability,0),1);
  return rows.map(row=>({outcome:row.outcome,probability:row.probability,referenceDim:row.state.referenceDim,
    density:Array.from(row.state.density),journal:row.state.journal}));
}
function responseCohort(i,state,reader,quantum){
  const analysis=reader==='phase_y'?[{setting:'flux',theta:-Math.PI/2}]:[];
  const actual=i.read(i.phaseSequence(state,analysis),reader==='flux'?'flux':'phase');
  const all=branches(actual),reportedProbability=rounded(all[0].probability,quantum);
  return {reader,analysisCommands:analysis,branches:all,reportedProbability,absoluteProbabilityError:quantum/2+NUMERICAL_TOLERANCE,
    reportInterval:interval(reportedProbability,quantum/2+NUMERICAL_TOLERANCE)};
}

/** The fitter has no fixture gain, exact probability or held-out response input. */
export function fitSignedGain({cosine,sine,absoluteProbabilityError,sourceDelta,exposure,gainDomain}){
  for(const p of [cosine,sine])assert.ok(Number.isFinite(p)&&p>=0&&p<=1);
  assert.ok(absoluteProbabilityError>0&&sourceDelta!==0&&exposure>0);
  assert.ok(Math.abs(sourceDelta*exposure)*maxAbs(gainDomain)<Math.PI);
  const x=2*cosine-1,y=2*sine-1,observedNorm=Math.hypot(x,y);
  const complexErrorRadius=2*Math.SQRT2*absoluteProbabilityError;
  assert.ok(complexErrorRadius<observedNorm,'Quadrature precision does not resolve a phase.');
  const phase=Math.atan2(y,x),phaseRadius=Math.asin(complexErrorRadius/observedNorm);
  assert.ok(Math.abs(phase)+phaseRadius<Math.PI,'The principal phase crosses its branch cut.');
  const scale=sourceDelta*exposure,estimate=phase/scale;
  const raw=[(phase-phaseRadius)/scale,(phase+phaseRadius)/scale].sort((a,b)=>a-b);
  const gainInterval=[Math.max(raw[0],gainDomain[0]),Math.min(raw[1],gainDomain[1])];
  assert.ok(gainInterval[0]<=gainInterval[1]&&contains(gainInterval,estimate));
  return {estimate,gainInterval,phase,phaseRadius,observedNorm,complexErrorRadius,
    inference:'atan2 of rounded sine/cosine records; a Euclidean error disk encloses the phase and the no-wrap gain domain selects its branch.'};
}

/** Independent closed-form prediction; no instrument, runtime outcome or fixture gain. */
export function analyticResponse(gain,delta,exposure){
  const lambda=gain*delta,omega=Math.hypot(1,lambda),c=Math.cos(omega*exposure),s=Math.sin(omega*exposure);
  return {flux:1-(1-c)/(2*omega*omega),phase:.5+lambda*(1-c)/(2*omega*omega),phase_y:.5-s/(2*omega)};
}
function prediction(fit,setup,protocol){
  const t=setup.clock.exposure,delta=setup.delta.value;
  const gainRadius=Math.max(fit.estimate-fit.gainInterval[0],fit.gainInterval[1]-fit.estimate);
  const parameterProbabilityBound=Math.abs(t*delta)*gainRadius/2;
  const M=(1+maxAbs(fit.gainInterval)*Math.abs(delta))/2;
  const compilerOperatorBound=(M*Math.abs(t))**3*Math.exp(M*Math.abs(t)/protocol.compilerSteps)/(3*protocol.compilerSteps**2);
  // A deliberately conservative 2||U-V|| bound works for every terminal projector.
  const compilerProbabilityBound=Math.min(1,2*compilerOperatorBound);
  const reportPrecisionBound=protocol.probabilityQuantum/2+NUMERICAL_TOLERANCE;
  const radius=parameterProbabilityBound+compilerProbabilityBound+reportPrecisionBound+NUMERICAL_TOLERANCE;
  const nominal=analyticResponse(fit.estimate,delta,t);
  return {gainEstimate:fit.estimate,gainInterval:fit.gainInterval,exposure:t,delta:setup.delta,
    parameterProbabilityBound,compilerProbabilityBound,reportPrecisionBound,
    records:Object.fromEntries(protocol.readers.map(reader=>[reader,{nominal:nominal[reader],interval:interval(nominal[reader],radius)}]))};
}
function forecasts(fits,setups,protocol){
  return fits.flatMap(({fixtureId,fit})=>setups.map(setup=>({fixtureId,designId:setup.id,
    calibrated:prediction(fit,setup,protocol),
    wrongSign:prediction({estimate:-fit.estimate,gainInterval:[-fit.gainInterval[1],-fit.gainInterval[0]]},setup,protocol),
    removedCoupling:prediction({estimate:0,gainInterval:[0,0]},setup,protocol)})));
}

function acquireCalibration(w,protocol){
  const setup=(id,design)=>{const i=instrument(w,protocol,design);return {id,design,mount:mount(protocol,design),labels:i.bay.labels,delta:sourceDelta(i),clock:clockInput(i,w,protocol,design),certificate:i.certificate};};
  const calibration=setup('calibration',protocol.calibration);
  // These clock readings are prediction inputs, independent of the held response.
  const heldClockInputs=protocol.heldOutDesigns.map(design=>setup(design.id,design));
  const cohorts=protocol.fixtures.map(fixture=>{
    const i=instrument(w,protocol,protocol.calibration);
    const sourceCommand={setting:'flux',theta:fixture.programmedCoupling*calibration.delta.value*calibration.clock.exposure};
    const values=[['cosine',0],['sine',-Math.PI/2]].map(([quadrature,analysis])=>{
      const commands=[sourceCommand,{setting:'flux',theta:analysis}];
      const rows=branches(i.read(i.phaseSequence(i.strict(),commands),'phase'));
      const reportedProbability=rounded(rows[0].probability,protocol.probabilityQuantum);
      return {quadrature,commands,branches:rows,reportedProbability,
        absoluteProbabilityError:protocol.probabilityQuantum/2+NUMERICAL_TOLERANCE};
    });
    return {fixtureId:fixture.id,cohorts:values};
  });
  return {schema:'ldc.unified.calibration-training.v1',evidence:protocol.evidence,
    calibration,heldClockInputs,cohorts,
    precision:'Each calculated probability is rounded to the fixed 1/4096 grid. The interval is a software report contract, not a measured detector accuracy or sampling confidence interval.'};
}
function fitTraining(training,protocol){
  return training.cohorts.map(item=>{
    const [cosine,sine]=item.cohorts;
    assert.equal(cosine.quadrature,'cosine');assert.equal(sine.quadrature,'sine');
    const inputs={cosine:cosine.reportedProbability,sine:sine.reportedProbability,
      absoluteProbabilityError:cosine.absoluteProbabilityError,sourceDelta:training.calibration.delta.value,
      exposure:training.calibration.clock.exposure,gainDomain:protocol.gainDomain};
    return {fixtureId:item.fixtureId,inputs,fit:fitSignedGain(inputs)};
  });
}

function acquireHoldout(w,protocol,training,predictions){
  const records=[];
  for(const fixture of protocol.fixtures)for(const setup of training.heldClockInputs){
    const i=instrument(w,protocol,setup.design),delta=sourceDelta(i);
    same(delta,setup.delta);
    const response=controlledResponse(i,{exposure:setup.clock.exposure,coupling:fixture.programmedCoupling,steps:protocol.compilerSteps});
    const commands=response.controllerBudget.ledger.map(({setting,theta})=>({setting,theta}));
    const state=i.phaseSequence(i.fluxPreparation(0),commands);
    const cohorts=protocol.readers.map(reader=>responseCohort(i,state,reader,protocol.probabilityQuantum));
    near(cohorts[0].branches[0].probability,response.coupledReturn);
    const forecast=predictions.predictions.find(p=>p.fixtureId===fixture.id&&p.designId===setup.id);
    const decisions=cohorts.map(cohort=>({reader:cohort.reader,reportedProbability:cohort.reportedProbability,
      calibratedAccepts:contains(forecast.calibrated.records[cohort.reader].interval,cohort.reportedProbability),
      wrongSignAccepts:contains(forecast.wrongSign.records[cohort.reader].interval,cohort.reportedProbability),
      removedCouplingAccepts:contains(forecast.removedCoupling.records[cohort.reader].interval,cohort.reportedProbability)}));
    const commonPhase=2*3*setup.clock.exposure;
    let common=i.phase(state,'flux',commonPhase);common=i.swap(common);common=i.phase(common,'flux',commonPhase);common=i.swap(common);
    const shifted=protocol.readers.map(reader=>responseCohort(i,common,reader,protocol.probabilityQuantum));
    let commonOffsetMaximumDifference=0;
    for(let a=0;a<cohorts.length;a++)for(let b=0;b<3;b++)commonOffsetMaximumDifference=Math.max(commonOffsetMaximumDifference,
      Math.abs(cohorts[a].branches[b].probability-shifted[a].branches[b].probability));
    assert.ok(commonOffsetMaximumDifference<NUMERICAL_TOLERANCE);
    records.push({fixtureId:fixture.id,designId:setup.id,mount:setup.mount,clockInput:setup.id,sourceLabels:i.bay.labels,
      response,cohorts,decisions,
      commonOffsetControl:{suppliedOffsetPerLoad:3,totalLoad:2,phase:commonPhase,
        commands:[{operation:'phase',setting:'flux',theta:commonPhase},{operation:'swap'},{operation:'phase',setting:'flux',theta:commonPhase},{operation:'swap'}],
        cohorts:shifted,maximumProbabilityDifference:commonOffsetMaximumDifference,
        interpretation:'The command word is a scalar phase on the certified pair. It witnesses the energy-dictionary ambiguity; it is not an independent work reading.'}});
  }
  const decisions=records.flatMap(record=>record.decisions.map(decision=>({fixtureId:record.fixtureId,...decision})));
  const nonzero=decisions.filter(decision=>decision.fixtureId!=='zero');
  const summary={responses:records.length,readouts:decisions.length,
    retainedOutcomeBranches:records.reduce((n,r)=>n+r.cohorts.reduce((s,c)=>s+c.branches.length,0),0),
    retainedCommonOffsetBranches:records.reduce((n,r)=>n+r.commonOffsetControl.cohorts.reduce((s,c)=>s+c.branches.length,0),0),
    retainedControllerPulses:records.reduce((n,r)=>n+r.response.controllerBudget.ledger.length,0),
    calibratedAccepted:decisions.filter(d=>d.calibratedAccepts).length,
    wrongSignRejected:nonzero.filter(d=>!d.wrongSignAccepts).length,
    wrongSignSignedPhaseRejected:nonzero.filter(d=>d.reader==='phase'&&!d.wrongSignAccepts).length,
    wrongSignFluxRejected:nonzero.filter(d=>d.reader==='flux'&&!d.wrongSignAccepts).length,
    removedCouplingRejected:nonzero.filter(d=>!d.removedCouplingAccepts).length,
    zeroControlAccepted:decisions.filter(d=>d.fixtureId==='zero'&&d.removedCouplingAccepts).length,
    maximumCommonOffsetProbabilityDifference:Math.max(...records.map(r=>r.commonOffsetControl.maximumProbabilityDifference))};
  assert.equal(summary.calibratedAccepted,summary.readouts);
  assert.ok(summary.wrongSignSignedPhaseRejected>0);
  assert.equal(summary.wrongSignFluxRejected,0);
  assert.ok(summary.removedCouplingRejected>0);
  return {schema:'ldc.unified.calibration-holdout.v1',evidence:protocol.evidence,records,summary,
    conclusion:'The specified relative gain is recoverable and predicts disjoint programmed responses at the declared precision. Native autonomous coupling, an absolute energy zero, physical seconds and the same-excitation rest-energy identification remain unmeasured.'};
}

async function main(){
  const mode=process.argv[2];
  assert.ok(['--calibrate','--holdout','--verify'].includes(mode),'Use --calibrate, then --holdout, then --verify.');
  const protocol=read('protocol');checkProtocol(protocol);
  const w=await kernel();
  if(mode==='--calibrate'){
    const training=acquireCalibration(w,protocol);write('training',training);
    const fits=fitTraining(training,protocol);
    const frozen={schema:'ldc.unified.calibration-predictions.v1',evidence:protocol.evidence,
      inputFiles:boundInputs(),trainingReceipt:fileDigest('training'),fits,
      predictions:forecasts(fits,training.heldClockInputs,protocol),
      custody:'This file is persisted before the held-out response stage. It contains calibration estimates, exposure inputs and predictions; no held-out matter response has been acquired.'};
    write('prediction',frozen);
    console.log(JSON.stringify({stage:'calibration-frozen',predictions:fileDigest('prediction'),fits:fits.map(({fixtureId,fit})=>({fixtureId,...fit}))},null,2));
    return;
  }
  const training=read('training'),predictions=read('prediction'),frozenDigest=fileDigest('prediction');
  same(predictions.inputFiles,boundInputs());same(predictions.trainingReceipt,fileDigest('training'));
  same(predictions.fits,fitTraining(training,protocol));
  same(predictions.predictions,forecasts(predictions.fits,training.heldClockInputs,protocol));
  const actual=acquireHoldout(w,protocol,training,predictions);
  same(fileDigest('prediction'),frozenDigest);
  if(mode==='--holdout'){
    write('holdout',{...actual,frozenPredictionReceipt:frozenDigest,predictionUnchanged:true});
    const logical=gunzipSync(readFileSync(new URL(names.holdout,HERE)));
    console.log(JSON.stringify({stage:'holdout-complete',...actual.summary,receipt:fileDigest('holdout'),logicalReceipt:{bytes:logical.length,sha256:hash(logical)}},null,2));
    return;
  }
  const retained=read('holdout');
  same(retained,{...actual,frozenPredictionReceipt:frozenDigest,predictionUnchanged:true});
  same(training,acquireCalibration(w,protocol));
  // Closed-form sign symmetries must agree before accepting this reader's controls.
  for(const setup of training.heldClockInputs){
    const a=analyticResponse(.8,setup.delta.value,setup.clock.exposure),b=analyticResponse(-.8,setup.delta.value,setup.clock.exposure);
    near(a.flux,b.flux);near(a.phase_y,b.phase_y);near(a.phase+b.phase,1);
  }
  // A genuinely ambiguous phase contract must refuse, not choose a convenient alias.
  assert.throws(()=>fitSignedGain({cosine:.5,sine:.5,absoluteProbabilityError:.01,sourceDelta:-.5,exposure:1,gainDomain:[-1,1]}));
  assert.throws(()=>fitSignedGain({cosine:1,sine:.5,absoluteProbabilityError:.001,sourceDelta:-.5,exposure:20,gainDomain:[-1,1]}));
  console.log(`ok  6 rounded calibration cohorts; frozen signed gains predict ${actual.summary.readouts}/${actual.summary.readouts} held-out readouts`);
  console.log(`ok  ${actual.summary.wrongSignSignedPhaseRejected} wrong-sign phase and ${actual.summary.removedCouplingRejected} removed-coupling controls rejected; opposite gains remain tied on flux return`);
  console.log(`ok  ${actual.summary.retainedOutcomeBranches+actual.summary.retainedCommonOffsetBranches} complete main/control outcomes and ${actual.summary.retainedControllerPulses} controller pulses retained`);
  checkReplayComparator();
  console.log('ok  shared-clock exposure decoding, exact source/hash/discrete custody, portable numeric replay (atol 1e-12) and common offset controls');
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===fileURLToPath(new URL(process.argv[1],'file://'+process.cwd()+'/'))){
  main().catch(error=>{console.error(error.stack);process.exitCode=1;});
}
