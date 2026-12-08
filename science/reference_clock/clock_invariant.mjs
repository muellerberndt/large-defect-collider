#!/usr/bin/env node
// A two-query invariant of the reference clock, read on the unified instrument.
//
// The strict pair code of one birth has two words. Word 0 keeps the prepared link value F of the
// seam and word 1 has moved it by one charge unit. The instrument has two readers on this code:
//   flux   P = diag(1, 0)                 the link kept its prepared value
//   phase  E = (1/2) [[1, -1], [-1, 1]]   the pair is the singlet of the two words
// The declared Strang circuit of controlledResponse compiles the generator
//   H_F = E + g δ(F) P,   δ(F) = (F² − moved²)/18,
// with F the declared incoming link value in thirds of the charge unit and g the declared field
// coupling. The runtime names it E + g diag(F², moved²)/18 and books its energy with the traceless
// form. Both differ from H_F by a multiple of the identity, which enters no reading.
// The reference clock is this circuit at F = 0: H_r = E + λ_r P with λ_r = g δ(0).
//
// The witness W = p_E + λ_r p_P = Tr[ρ H_r] is formed from the hit probability of one phase cohort
// and of one flux cohort. The reference clock keeps W at every booked exposure. A source flux F
// gives H_F = H_r + d P with d = g (δ(F) − δ(0)) and, from the flux preparation, ΔW = d (1 − p_P(t)).
//
// Every preparation, pulse and read goes through docs/LSS/work-bay-runtime.js.
//
//   node science/reference_clock/clock_invariant.mjs            run and write results.json
//   node science/reference_clock/clock_invariant.mjs --verify   replay, compare with results.json
//                                                               and run the mutation checks
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {UnifiedInstrument,controlledResponse,NUMERICAL_TOLERANCE,UNIFIED_VERSION} from '../../docs/LSS/work-bay-runtime.js';
import {strictBirths,mountedBirth,PIN,STOCK_NAMES} from '../../docs/LSS/work-bay.js';
import {registeredSeeds} from '../../docs/LSS/native-preparation.js';

const ROOT=new URL('../../',import.meta.url),RESULTS=new URL('results.json',import.meta.url);

// ---- the protocol ------------------------------------------------------------------------------
// Exposures are rational multiples of pi. Link values are thirds of the charge unit.
const PROTOCOL={
  schema:'ldc.reference-clock.protocol.v1',
  observerMount:{level:2,birth:0},
  backend:'auto',
  steps:512,
  preparation:'fluxPreparation(0)',
  orientations:['double_to_vacancy','vacancy_to_double'],
  requestedFluxThirds:[-6,-3,0,3,6],
  reference:{incomingFluxThirds:0,coupling:1,exposureOverPi:[1,2]},
  rateControls:{incomingFluxThirds:0,coupling:1,exposuresOverPi:[[1,4],[1,1],[3,2]]},
  sources:{incomingFluxThirds:[-6,-3,3,6],coupling:1,exposureOverPi:[1,2]},
  uncoupledNulls:{incomingFluxThirds:[-3,3],coupling:0,exposureOverPi:[1,2]},
  initialReaders:['flux','phase'],
  terminalReaders:['flux','phase','phase_y'],
  analyzer:{reader:'phase_y',setting:'flux',thetaOverPi:[-1,2]},
  expectedVerdict:{reference:'conserved',rate_control:'conserved',source:'violated',uncoupled_null:'conserved'},
  replayTolerance:1e-12,
};

// ---- custody -----------------------------------------------------------------------------------
const ENTRY=['docs/LSS/work-bay-runtime.js','docs/LSS/work-bay.js','docs/LSS/native-preparation.js'];
// The complete static import closure of the entry modules. boundInputs() refuses any other closure.
const MODULES=['docs/LSS/causal-set.js','docs/LSS/electric-field.js','docs/LSS/native-preparation.js',
  'docs/LSS/native-settlement.js','docs/LSS/sphere-frame.js','docs/LSS/sphere-geometry.js','docs/LSS/whole-sphere.js',
  'docs/LSS/work-bay-runtime.js','docs/LSS/work-bay.js'];
const ENGINE=['docs/LSS/engine/lss.wasm','docs/LSS/engine/module.json'];
const SELF='science/reference_clock/clock_invariant.mjs';
const sha256=data=>createHash('sha256').update(data).digest('hex');
const bytesOf=path=>readFileSync(new URL(path,ROOT));
const digest=path=>{const data=bytesOf(path);return {bytes:data.length,sha256:sha256(data)};};
function importClosure(entries){
  const seen=new Set(),queue=[...entries];
  while(queue.length){
    const path=queue.pop();
    if(seen.has(path))continue;
    seen.add(path);
    const text=bytesOf(path).toString('utf8');
    assert.ok(!/\bimport\s*\(/.test(text),path+' holds a dynamic import.');
    for(const [,specifier] of text.matchAll(/\b(?:from|import)\s*['"](\.{1,2}\/[^'"]+)['"]/g))
      queue.push(new URL(specifier,new URL(path,'file:///')).pathname.slice(1));
  }
  return [...seen].sort();
}
function boundInputs(){
  assert.deepEqual(importClosure(ENTRY),MODULES,'The bound modules differ from the static import closure of the runtime.');
  return Object.fromEntries([...MODULES,...ENGINE,SELF].map(path=>[path,digest(path)]));
}
function engineReceipt(){
  const receipt=JSON.parse(bytesOf('docs/LSS/engine/module.json').toString('utf8'));
  assert.equal(receipt.sha256,digest('docs/LSS/engine/lss.wasm').sha256,'The engine receipt names other bytes.');
  assert.equal(receipt.electric_pin,PIN,'The engine receipt names another electric pin.');
  return {electricPin:PIN,engineModuleSha256:receipt.sha256};
}

// ---- exact small numbers -----------------------------------------------------------------------
const gcd=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a;};
const fraction=(n,d)=>{const g=gcd(n,d)||1n;n/=g;d/=g;return d===1n?String(n):n+'/'+d;};
const overPi=([n,d])=>({piNumerator:n,piDenominator:d,value:Math.PI*n/d});
const exposureLabel=([n,d])=>(n===1?'':n)+'pi'+(d===1?'':'/'+d);
const signed=x=>(x>0?'+':'')+x;
// δ = (kept² − moved²)/18 in exact integers from the two link labels of the code, as controlledResponse forms it.
function linkDelta(instrument){
  const [kept,moved]=instrument.bay.labels.map(label=>BigInt(label[2])),numerator=(kept-moved)*(kept+moved);
  return {numerator:String(numerator),denominator:'18',value:Number(numerator)/18};
}

// ---- the mount ---------------------------------------------------------------------------------
// One strict birth of the complete sphere, settled from the registered seed. Each orientation is
// read by the end of the birth that held the matching load: the double or the vacancy.
function mountBirth(){
  const {level,birth:index}=PROTOCOL.observerMount,births=strictBirths(level);
  assert.ok(Number.isInteger(index)&&index>=0&&index<births.length,'The protocol names a birth outside the sphere.');
  const birth=births[index],ends=[0,1].map(end=>({end,...mountedBirth(birth,end)}));
  const mounts=Object.fromEntries(PROTOCOL.orientations.map(orientation=>{
    const m=ends.find(e=>e.orientation===orientation);
    assert.ok(m,'No end of the birth reads '+orientation+'.');
    return [orientation,{birthIndex:index,end:m.end,readingOwner:m.owner,peer:m.peer,slot:m.slot,peerSlot:m.peerSlot,
      rank:m.rank,orientation:m.orientation}];
  }));
  return {sphere:{level,seed:registeredSeeds.sphere,strictBirths:births.length},
    birth:{index,owners:birth.owners,slots:birth.slots,loads:birth.loads,rank:birth.rank},mounts};
}

// ---- admission of the declared link values -----------------------------------------------------
// The constructor compiles the bay and runs its exact certificate. A refusal is kept with its reason.
function admit(kernel,orientation,flux){
  let instrument;
  try{instrument=new UnifiedInstrument({kernel,orientation,incomingFlux:flux,backend:PROTOCOL.backend});}
  catch(error){return {record:{orientation,incomingFluxThirds:flux,admitted:false,refusal:error.message}};}
  // The compiled readers on the code are P and E entry for entry (interleaved real and imaginary parts).
  assert.equal(JSON.stringify(Array.from(instrument.projectors.flux)),'[1,0,0,0,0,0,0,0]');
  assert.equal(JSON.stringify(Array.from(instrument.projectors.phase)),'[0.5,0,-0.5,0,-0.5,0,0.5,0]');
  assert.equal(instrument.version,UNIFIED_VERSION);
  assert.equal(instrument.bay.orientation,orientation);assert.equal(instrument.bay.incomingFlux,flux);
  return {instrument,record:{orientation,incomingFluxThirds:flux,admitted:true,codeLabels:instrument.bay.labels,
    codeWords:instrument.bay.labels.map(([left,right,link])=>({readingOwner:STOCK_NAMES[left],peer:STOCK_NAMES[right],linkThirds:link})),
    certificate:instrument.certificate}};
}

// ---- cohorts -----------------------------------------------------------------------------------
// A cohort ends with one read. All three outcomes are kept, the refusal and zero weights included.
function branches(rows){
  assert.equal(rows.length,3,'A read keeps three outcomes.');
  assert.deepEqual(rows.map(row=>row.outcome),[0,1,'refused']);
  const total=rows.reduce((sum,row)=>sum+row.probability,0);
  assert.ok(Math.abs(total-1)<=NUMERICAL_TOLERANCE,'The outcome weights of a cohort sum to '+total+'.');
  assert.equal(rows[2].probability,0,'An admitted read has no refusal weight.');
  return rows.map(row=>{
    assert.equal(row.state.journal.length,1,'A cohort holds one read record.');
    return {outcome:row.outcome,probability:row.probability,journal:row.state.journal};
  });
}
function cohort(instrument,state,reader){
  const [n,d]=PROTOCOL.analyzer.thetaOverPi;
  const analysisCommands=reader===PROTOCOL.analyzer.reader?[{setting:PROTOCOL.analyzer.setting,theta:Math.PI*n/d}]:[];
  let analysed=state;
  for(const {setting,theta} of analysisCommands)analysed=instrument.phase(analysed,setting,theta);
  const setting=reader==='flux'?'flux':'phase';
  return {reader,setting,analysisCommands,branches:branches(instrument.read(analysed,setting))};
}
const hit=c=>c.branches[0].probability;
const weights=panel=>[...panel.initial.cohorts,...panel.terminal.cohorts].flatMap(c=>c.branches.map(b=>b.probability));

// ---- one panel ---------------------------------------------------------------------------------
function runPanel(design,mount,instrument,reference){
  const {id,orientation,role,incomingFluxThirds:F,coupling:g,exposureOverPi}=design,steps=PROTOCOL.steps;
  const exposure=overPi(exposureOverPi),t=exposure.value;
  assert.ok(Number.isInteger(g),'The exact gap comparison takes an integer coupling.');
  const delta=linkDelta(instrument),referenceDelta=linkDelta(reference);
  const [kept,moved]=instrument.bay.labels.map(label=>label[2]);
  assert.equal(kept,F,'Code word 0 keeps the declared incoming link value.');
  const lambdaR=g*referenceDelta.value,gDelta=g*delta.value,d=g*(delta.value-referenceDelta.value);
  const gNumerator=BigInt(g)*BigInt(delta.numerator);
  const gapSquared=fraction(324n+gNumerator*gNumerator,324n),gap=Math.sqrt(1+gDelta*gDelta);
  // The compiler bound of controlledResponse, by its own expression.
  const M=(1+Math.abs(gDelta))/2;
  const compilerBound=(M*Math.abs(t))**3*Math.exp(M*Math.abs(t)/steps)/(3*steps*steps);
  // A probability moves by at most twice the operator-norm error of the compiled circuit.
  const probabilityAllowance=2*compilerBound+NUMERICAL_TOLERANCE;
  // W adds two probabilities with the weights 1 and |λ_r|.
  const allowance=(1+Math.abs(lambdaR))*probabilityAllowance;

  // One Strang step in the order of controlledResponse.
  const dt=t/steps,step=[{setting:'phase',theta:dt/2},{setting:'flux',theta:g*delta.value*dt},{setting:'phase',theta:dt/2}];
  const preparation=instrument.fluxPreparation(0);
  const initial=PROTOCOL.initialReaders.map(reader=>cohort(instrument,preparation,reader));
  let state=preparation;
  for(let n=0;n<steps;n++)for(const {setting,theta} of step)state=instrument.phase(state,setting,theta);
  const terminal=PROTOCOL.terminalReaders.map(reader=>cohort(instrument,state,reader));
  const [pP0,pE0]=initial.map(hit),[pP,pE]=terminal.map(hit);
  // The untouched preparation reads the exact rationals 1 and 1/2, so W before carries no allowance.
  assert.equal(pP0,1);assert.equal(pE0,.5);

  // The runtime's own response on the same settings: same tape, same flux return, same bound.
  const response=controlledResponse(instrument,{exposure:t,coupling:g,steps});
  const ledger=response.controllerBudget.ledger;
  assert.equal(response.incomingFluxThirds,F);assert.equal(response.movedFluxThirds,moved);
  assert.equal(response.deltaThirdsSquared.numerator,delta.numerator);
  assert.equal(response.deltaThirdsSquared.denominator,delta.denominator);
  assert.equal(response.recordErrorBound,Math.min(1,compilerBound));
  assert.equal(ledger.length,3*steps);assert.equal(response.controllerBudget.pulses,3*steps);
  ledger.forEach((pulse,k)=>assert.ok(pulse.setting===step[k%3].setting&&pulse.theta===step[k%3].theta,
    'The tape differs from the controller ledger at pulse '+(k+1)+'.'));
  assert.equal(response.coupledReturn,pP,'The terminal flux probability differs from the coupled return of controlledResponse.');

  // The same tape through the kernel's sequence path, a second arithmetic of the public runtime.
  const sequenced=instrument.phaseSequence(preparation,Array.from({length:3*steps},(_,k)=>step[k%3]));
  const again=PROTOCOL.terminalReaders.map(reader=>cohort(instrument,sequenced,reader));
  const kernelDifference=Math.max(...terminal.flatMap((c,a)=>c.branches.map((b,k)=>Math.abs(b.probability-again[a].branches[k].probability))));
  assert.ok(kernelDifference<=NUMERICAL_TOLERANCE,'The kernel sequence path differs by '+kernelDifference+'.');

  const before=pE0+lambdaR*pP0,after=pE+lambdaR*pP,change=after-before;
  // Tr[ρ H_F] is constant under H_F, so ΔW = d (p_P(0) − p_P(t)) up to the compiler drift of that energy.
  const predictedChange=d*(pP0-pP),residual=change-predictedChange,identityAllowance=(1+Math.abs(gDelta))*probabilityAllowance;
  // That drift is the net work of the runtime's controller ledger, which reads the density and no cohort.
  const netWork=response.controllerBudget.netWork;
  assert.ok(Math.abs(residual-netWork)<=NUMERICAL_TOLERANCE,'The residual of the identity differs from the net work of the controller ledger.');
  return {id,orientation,readingOwner:mount.readingOwner,role,incomingFluxThirds:F,movedFluxThirds:moved,coupling:g,
    exposure,steps,delta,referenceDelta,lambdaR,gDelta,d,gapSquared,gap,compilerBound,probabilityAllowance,
    controller:{pulses:3*steps,step},
    initial:{cohorts:initial},terminal:{cohorts:terminal},
    witness:{before,after,change,allowance,verdict:Math.abs(change)<=allowance?'conserved':'violated',
      expected:PROTOCOL.expectedVerdict[role]},
    identity:{predictedChange,residual,allowance:identityAllowance,holds:Math.abs(residual)<=identityAllowance},
    runtimeResponse:{coupledReturn:response.coupledReturn,exactCoupledReturn:response.exactCoupledReturn,
      freeReturn:response.freeReturn,recordErrorBound:response.recordErrorBound,pulses:response.controllerBudget.pulses,netWork},
    kernelSequence:{commands:3*steps,maximumProbabilityDifference:kernelDifference}};
}

// ---- comparisons between panels ----------------------------------------------------------------
// A supplied-rate control keeps the reference generator and changes the booked exposure by a known factor.
function rateControl(control,reference){
  const [rn,rd]=PROTOCOL.reference.exposureOverPi,n=BigInt(control.exposure.piNumerator)*BigInt(rd),d=BigInt(control.exposure.piDenominator)*BigInt(rn);
  return {orientation:control.orientation,readingOwner:control.readingOwner,panel:control.id,reference:reference.id,
    rateFactor:fraction(n,d),
    witness:{change:control.witness.change,allowance:control.witness.allowance,verdict:control.witness.verdict},
    detections:PROTOCOL.terminalReaders.map((reader,k)=>{
      const referenceProbability=hit(reference.terminal.cohorts[k]),controlProbability=hit(control.terminal.cohorts[k]);
      const change=controlProbability-referenceProbability,allowance=reference.probabilityAllowance+control.probabilityAllowance;
      return {reader,referenceProbability,controlProbability,change,allowance,detected:Math.abs(change)>allowance};
    })};
}
// Pairs of settings with the same spectral gap and booked exposure whose flux returns agree and whose phase queries differ.
function equalGapPairs(panels){
  const pairs=[];
  for(let a=0;a<panels.length;a++)for(let b=a+1;b<panels.length;b++){
    const A=panels[a],B=panels[b];
    if(A.orientation!==B.orientation||A.exposure.value!==B.exposure.value||A.steps!==B.steps||A.gapSquared!==B.gapSquared)continue;
    const allowance=A.probabilityAllowance+B.probabilityAllowance;
    const readers=PROTOCOL.terminalReaders.map((reader,k)=>{
      const probabilities=[hit(A.terminal.cohorts[k]),hit(B.terminal.cohorts[k])],difference=probabilities[1]-probabilities[0];
      return {reader,probabilities,difference,allowance,distinguishes:Math.abs(difference)>allowance};
    });
    if(readers[0].distinguishes||!readers[1].distinguishes)continue;
    const difference=B.witness.change-A.witness.change,witnessAllowance=A.witness.allowance+B.witness.allowance;
    pairs.push({orientation:A.orientation,readingOwner:A.readingOwner,panels:[A.id,B.id],roles:[A.role,B.role],
      incomingFluxThirds:[A.incomingFluxThirds,B.incomingFluxThirds],gDelta:[A.gDelta,B.gDelta],
      gapSquared:A.gapSquared,gap:A.gap,exposure:A.exposure,readers,
      witness:{changes:[A.witness.change,B.witness.change],allowances:[A.witness.allowance,B.witness.allowance],
        verdicts:[A.witness.verdict,B.witness.verdict],difference,allowance:witnessAllowance,
        distinguishes:Math.abs(difference)>witnessAllowance}});
  }
  return pairs;
}
// The bay of the peer at the negated link value is the same bay seen from the other end of the seam.
function otherEnd(panels){
  const [first,second]=PROTOCOL.orientations;
  return panels.filter(p=>p.orientation===first).flatMap(A=>{
    const B=panels.find(p=>p.orientation===second&&p.role===A.role&&p.coupling===A.coupling&&
      p.exposure.value===A.exposure.value&&p.incomingFluxThirds===-A.incomingFluxThirds);
    if(!B)return [];
    const a=weights(A),b=weights(B);
    assert.equal(a.length,b.length);
    return [{panels:[A.id,B.id],readingOwners:[A.readingOwner,B.readingOwner],
      incomingFluxThirds:[A.incomingFluxThirds,B.incomingFluxThirds],probabilitiesCompared:a.length,
      maximumProbabilityDifference:Math.max(...a.map((x,k)=>Math.abs(x-b[k])))}];
  });
}

// ---- the experiment ----------------------------------------------------------------------------
async function experiment(){
  const inputs=boundInputs(),law=engineReceipt();
  const kernel=(await WebAssembly.instantiate(bytesOf('docs/LSS/engine/lss.wasm'))).instance.exports;
  const {sphere,birth,mounts}=mountBirth();

  // Which of the requested link values the bay certificate admits at each orientation.
  const instruments=new Map(),admission=[];
  for(const orientation of PROTOCOL.orientations)for(const flux of PROTOCOL.requestedFluxThirds){
    const {instrument,record}=admit(kernel,orientation,flux);
    admission.push(record);
    if(instrument)instruments.set(orientation+' '+flux,instrument);
  }
  const designs=[];
  for(const orientation of PROTOCOL.orientations){
    const add=(role,flux,coupling,exposureOverPi,label)=>{
      if(instruments.has(orientation+' '+flux))designs.push({id:orientation+':'+label,orientation,role,incomingFluxThirds:flux,coupling,exposureOverPi});
    };
    const {reference:r,rateControls:c,sources:s,uncoupledNulls:u}=PROTOCOL;
    assert.ok(instruments.has(orientation+' '+r.incomingFluxThirds),'The reference link value is refused at '+orientation+'.');
    add('reference',r.incomingFluxThirds,r.coupling,r.exposureOverPi,'reference');
    for(const e of c.exposuresOverPi)add('rate_control',c.incomingFluxThirds,c.coupling,e,'rate:t='+exposureLabel(e));
    for(const f of s.incomingFluxThirds)add('source',f,s.coupling,s.exposureOverPi,'source:F='+signed(f));
    for(const f of u.incomingFluxThirds)add('uncoupled_null',f,u.coupling,u.exposureOverPi,'null:F='+signed(f));
  }
  const panels=designs.map(design=>runPanel(design,mounts[design.orientation],
    instruments.get(design.orientation+' '+design.incomingFluxThirds),
    instruments.get(design.orientation+' '+PROTOCOL.reference.incomingFluxThirds)));
  assert.equal(new Set(panels.map(p=>p.id)).size,panels.length);

  const referenceOf=orientation=>panels.find(p=>p.orientation===orientation&&p.role==='reference');
  const rateControls=panels.filter(p=>p.role==='rate_control').map(p=>rateControl(p,referenceOf(p.orientation)));
  const equalGap=equalGapPairs(panels),ends=otherEnd(panels);
  const any=instruments.values().next().value;

  const count=(list,test)=>list.filter(test).length,sum=(list,f)=>list.reduce((n,x)=>n+f(x),0);
  const quiet=panels.filter(p=>p.witness.expected==='conserved'),loud=panels.filter(p=>p.witness.expected==='violated');
  const detections=rateControls.flatMap(r=>r.detections);
  const expectations=[
    {name:'The witness is conserved on the reference, supplied-rate and uncoupled panels.',
      cases:quiet.length,met:count(quiet,p=>p.witness.verdict==='conserved')},
    {name:'The witness is violated on the source panels.',
      cases:loud.length,met:count(loud,p=>p.witness.verdict==='violated')},
    {name:'The witness change equals d (p_P(0) − p_P(t)) within the compiler drift of Tr[ρ H_F].',
      cases:panels.length,met:count(panels,p=>p.identity.holds)},
    {name:'Every supplied-rate control moves the flux and phase probabilities beyond their allowances.',
      cases:2*rateControls.length,met:count(detections,x=>x.reader!=='phase_y'&&x.detected)},
    {name:'Each orientation has an equal-gap pair of the reference and a source, separated by the witness.',
      cases:PROTOCOL.orientations.length,
      met:count(PROTOCOL.orientations,o=>equalGap.some(pair=>pair.orientation===o&&pair.roles.includes('reference')&&
        pair.roles.includes('source')&&pair.witness.distinguishes))},
    {name:'The two ends of the birth record equal probabilities at negated link values.',
      cases:ends.length,met:count(ends,x=>x.maximumProbabilityDifference<=NUMERICAL_TOLERANCE)},
  ];
  const summary={
    panels:panels.length,
    initialCohorts:sum(panels,p=>p.initial.cohorts.length),
    initialBranches:sum(panels,p=>sum(p.initial.cohorts,c=>c.branches.length)),
    terminalCohorts:sum(panels,p=>p.terminal.cohorts.length),
    terminalBranches:sum(panels,p=>sum(p.terminal.cohorts,c=>c.branches.length)),
    controllerPulses:sum(panels,p=>p.controller.pulses),
    analyzerPulses:sum(panels,p=>sum(p.terminal.cohorts,c=>c.analysisCommands.length)),
    conserved:count(panels,p=>p.witness.verdict==='conserved'),
    violated:count(panels,p=>p.witness.verdict==='violated'),
    rateControlComparisons:detections.length,
    rateControlDetections:count(detections,x=>x.detected),
    equalGapPairs:equalGap.length,
    otherEndPairs:ends.length,
    otherEndMaximumProbabilityDifference:Math.max(0,...ends.map(x=>x.maximumProbabilityDifference)),
    kernelSequenceMaximumProbabilityDifference:Math.max(...panels.map(p=>p.kernelSequence.maximumProbabilityDifference)),
    controllerNetWorkMaximumDifference:Math.max(...panels.map(p=>Math.abs(p.identity.residual-p.runtimeResponse.netWork))),
    expectations:expectations.length,
    expectationsMet:count(expectations,x=>x.met===x.cases),
  };
  return {
    schema:'ldc.reference-clock.two-query-invariant.v1',
    evidence:{
      birth:'A strict birth of the complete sphere, replayed from the registered seed. It names the two reading owners.',
      instrument:'The bay of each orientation and link value is compiled against the shipped kernel and passes its exact certificate.',
      cohorts:'Calculated outcome weights of fresh specified preparations of the pair code. No detector shot is acquired and no archived state is continued.',
      declared:'The circuit, its phase dial, the booked exposure, the field coupling and the incoming link value are declared controls.',
    },
    protocol:PROTOCOL,
    law,
    runtime:{version:UNIFIED_VERSION,backend:any.backend.name,backendPolicy:any.backend.policy,numericalTolerance:NUMERICAL_TOLERANCE},
    inputs,
    sphere,birth,mounts,
    queries:{
      flux:'p_P = Tr[ρ P], P = diag(1, 0). The seam link kept its prepared value.',
      phase:'p_E = Tr[ρ E], E = (1/2) [[1, -1], [-1, 1]]. The pair is the singlet of its two code words.',
      phase_y:'A phase read after one flux pulse of -pi/2. It reads the second quadrature.',
      outcomes:'Outcome 0 is a hit of the projector. Outcome 1 is its complement. The refusal is kept as the third outcome.',
    },
    witness:{
      definition:'W = p_E + lambdaR p_P = Tr[ρ H_r], H_r = E + lambdaR P, lambdaR = g delta(0).',
      sourceIdentity:'H_F = H_r + d P, d = g (delta(F) - delta(0)). From the flux preparation the change of W is d (1 - p_P(t)).',
      compilerBound:'(M t)^3 exp(M t / n) / (3 n^2), M = (1 + |g delta(F)|)/2, t the booked exposure, n the steps.',
      probabilityAllowance:'2 compilerBound + numericalTolerance.',
      allowance:'(1 + |lambdaR|) probabilityAllowance. The untouched preparation reads the exact rationals 1 and 1/2.',
      verdict:'conserved when |change| <= allowance, violated otherwise.',
    },
    declared:{
      circuit:'Strang circuit of controlledResponse. One step is phase(dt/2), flux(g delta dt), phase(dt/2) with dt = exposure/steps.',
      phaseDial:'instrument.phase(state, setting, theta) applies exp(-i theta Q) for the projector Q of the setting.',
      exposure:'The booked exposure t is the total angle of the phase dial over the circuit. The flux dial turns by g delta t.',
      coupling:'The field coupling g weights the link energy diag(F^2, moved^2)/18.',
      incomingFlux:'The incoming link value F is a prepared setting of the bay in thirds of the charge unit.',
      preparation:'fluxPreparation(0) prepares code word 0, the word that keeps the incoming link value.',
    },
    admission,
    panels,
    rateControls,
    equalGap,
    otherEnd:ends,
    expectations,
    summary,
    scope:[
      'The Strang circuit, its phase dial, the common booked exposure and the field coupling g are declared controls of the instrument.',
      'The allowances bound the compiler approximation and the numerical tolerance of the runtime. They are no sampling errors.',
      'The numerical tolerance is the declared tolerance of the runtime. It is no proved rounding bound.',
      'The booked exposure is not calibrated as proper time.',
      'The result separates a source-dependent change of the generator, a detuning, from a rate change of this reference clock. It identifies no gravitational time dilation.',
      'A zero witness change is necessary for a pure rate change. It is not sufficient.',
    ],
  };
}

// ---- replay comparison -------------------------------------------------------------------------
// Structure, counts, hashes, labels and declared numbers are exact. Readouts computed with sine,
// cosine, exponential or power may differ in the last place between engines: 1e-12 absolute.
const COMPUTED=new Set(['probability','conditionalProbability','probabilities','compilerBound','probabilityAllowance',
  'allowance','allowances','before','after','change','changes','predictedChange','residual','difference','gap',
  'referenceProbability','controlProbability','coupledReturn','exactCoupledReturn','freeReturn','recordErrorBound',
  'maximumProbabilityDifference','otherEndMaximumProbabilityDifference','kernelSequenceMaximumProbabilityDifference',
  'netWork','controllerNetWorkMaximumDifference']);
function same(stored,replayed){
  const refuse=(path,message)=>{throw Object.assign(Error(path+': '+message),{path});};
  const walk=(a,b,path,key)=>{
    if(typeof a==='number'||typeof b==='number'){
      if(typeof a!=='number'||typeof b!=='number')refuse(path,'a number against another type');
      if(COMPUTED.has(key)){if(!(Math.abs(a-b)<=PROTOCOL.replayTolerance))refuse(path,a+' differs from '+b+' by more than '+PROTOCOL.replayTolerance);}
      else if(a!==b)refuse(path,a+' differs from '+b);
    }else if(Array.isArray(a)||Array.isArray(b)){
      if(!Array.isArray(a)||!Array.isArray(b))refuse(path,'a list against another type');
      if(a.length!==b.length)refuse(path,a.length+' entries against '+b.length);
      a.forEach((item,index)=>walk(item,b[index],path+'['+index+']',key));
    }else if(a!==null&&typeof a==='object'){
      if(b===null||typeof b!=='object')refuse(path,'an object against another type');
      const ka=Object.keys(a),kb=Object.keys(b);
      if(ka.length!==kb.length||ka.some((k,i)=>k!==kb[i]))refuse(path,'keys '+ka.join(',')+' against '+kb.join(','));
      for(const k of ka)walk(a[k],b[k],path+'.'+k,k);
    }else if(a!==b)refuse(path,JSON.stringify(a)+' differs from '+JSON.stringify(b));
  };
  walk(JSON.parse(JSON.stringify(stored)),JSON.parse(JSON.stringify(replayed)),'record',null);
}

// ---- mutations of the stored record ------------------------------------------------------------
// Each mutation edits a copy of the stored record. The replay comparison must refuse it at the named path.
const panelOf=(record,id)=>{const p=record.panels.find(x=>x.id===id);assert.ok(p,'No panel '+id);return p;};
const MUTATIONS=[
  {name:'the refusal branch of one terminal cohort dropped',at:/\.terminal\.cohorts\[0\]\.branches$/,
    apply:r=>{panelOf(r,'double_to_vacancy:source:F=-3').terminal.cohorts[0].branches.pop();}},
  {name:'one terminal probability moved by 1e-6',at:/\.terminal\.cohorts\[1\]\.branches\[0\]\.probability$/,
    apply:r=>{panelOf(r,'double_to_vacancy:reference').terminal.cohorts[1].branches[0].probability+=1e-6;}},
  {name:'the flux cohort of one panel labelled phase',at:/\.terminal\.cohorts\[0\]\.reader$/,
    apply:r=>{const c=panelOf(r,'vacancy_to_double:source:F=+3').terminal.cohorts[0];
      c.reader='phase';c.setting='phase';for(const b of c.branches)b.journal[0].setting='phase';}},
  {name:'the reference detuning lambdaR of one panel changed',at:/\.lambdaR$/,
    apply:r=>{panelOf(r,'double_to_vacancy:source:F=+3').lambdaR=-.25;}},
  {name:'the booked exposure of one supplied-rate control changed',at:/\.exposure\.value$/,
    apply:r=>{panelOf(r,'double_to_vacancy:rate:t=pi/4').exposure.value=Math.PI/2;}},
  {name:'one source panel relabelled as conserved',at:/\.witness\.verdict$/,
    apply:r=>{panelOf(r,'vacancy_to_double:source:F=-6').witness.verdict='conserved';}},
  {name:'the reading owner of one panel changed',at:/\.readingOwner$/,
    apply:r=>{panelOf(r,'vacancy_to_double:reference').readingOwner=1;}},
  {name:'the witness allowance of one source panel enlarged',at:/\.witness\.allowance$/,
    apply:r=>{panelOf(r,'double_to_vacancy:source:F=-6').witness.allowance=1;}},
];
const LAST_PLACE={name:'one terminal probability moved by 1e-14',
  apply:r=>{panelOf(r,'double_to_vacancy:reference').terminal.cohorts[1].branches[0].probability+=1e-14;}};
function mutationChecks(stored,replayed){
  let rejected=0;
  for(const mutation of MUTATIONS){
    const copy=structuredClone(stored);
    mutation.apply(copy);
    assert.notEqual(JSON.stringify(copy),JSON.stringify(stored),'A mutation left the record unchanged: '+mutation.name);
    let refusal=null;
    try{same(copy,replayed);}catch(error){refusal=error;}
    assert.ok(refusal,'The replay accepted a mutated record: '+mutation.name);
    assert.ok(mutation.at.test(refusal.path),'The replay refused "'+mutation.name+'" at '+refusal.path);
    rejected++;
  }
  // The last-place allowance is in force: a change below the replay tolerance is accepted.
  const copy=structuredClone(stored);
  LAST_PLACE.apply(copy);
  assert.notEqual(JSON.stringify(copy),JSON.stringify(stored));
  same(copy,replayed);
  return {specified:MUTATIONS.length,rejected,lastPlaceAccepted:1};
}

// ---- output ------------------------------------------------------------------------------------
// JSON with one line for each list or object whose text fits in 200 characters.
function inline(value){
  if(value===null||typeof value!=='object')return JSON.stringify(value);
  return Array.isArray(value)?'['+value.map(inline).join(', ')+']':
    '{'+Object.entries(value).map(([k,v])=>JSON.stringify(k)+': '+inline(v)).join(', ')+'}';
}
function layout(value,indent=''){
  const line=inline(value);
  if(value===null||typeof value!=='object'||line.length<=200)return line;
  const list=Array.isArray(value),inner=indent+'  ';
  const rows=list?value.map(v=>inner+layout(v,inner)):Object.entries(value).map(([k,v])=>inner+JSON.stringify(k)+': '+layout(v,inner));
  return (list?'[':'{')+'\n'+rows.join(',\n')+'\n'+indent+(list?']':'}');
}
function table(result){
  const fixed=(x,n=10)=>(x<0?'':'+')+x.toFixed(n);
  const rows=[['panel','owner','F','g','exposure','lambdaR','g delta','d','change of W','allowance','verdict']];
  for(const p of result.panels)rows.push([p.id,String(p.readingOwner),signed(p.incomingFluxThirds),String(p.coupling),
    exposureLabel([p.exposure.piNumerator,p.exposure.piDenominator]),String(p.lambdaR),String(p.gDelta),String(p.d),
    fixed(p.witness.change),p.witness.allowance.toFixed(10),p.witness.verdict]);
  const width=rows[0].map((_,c)=>Math.max(...rows.map(r=>r[c].length)));
  return rows.map(r=>r.map((cell,c)=>cell.padEnd(width[c])).join('  ').trimEnd()).join('\n');
}
function unmet(result){return result.expectations.filter(x=>x.met!==x.cases);}

const mode=process.argv[2]??'--record';
assert.ok(['--record','--verify'].includes(mode)&&process.argv.length<=3,'Use no option to run and write results.json, or --verify.');
const result=await experiment(),text=layout(result)+'\n',failed=unmet(result);
assert.deepEqual(JSON.parse(text),JSON.parse(JSON.stringify(result)),'The written layout differs from the record.');
if(mode==='--record'){
  writeFileSync(RESULTS,text);
  console.log(table(result));
  console.log(JSON.stringify({...result.summary,results:{bytes:Buffer.byteLength(text),sha256:sha256(text)}},null,2));
  for(const x of failed)console.error('UNMET  '+x.name+' '+x.met+' of '+x.cases);
  if(failed.length)process.exitCode=1;
}else{
  const bytes=readFileSync(RESULTS),stored=JSON.parse(bytes.toString('utf8'));
  same(stored,result);
  assert.equal(failed.length,0,'Unmet expectation: '+failed.map(x=>x.name).join(' '));
  const s=result.summary,m=mutationChecks(stored,result);
  console.log(`ok  ${s.panels} panels replayed through the public runtime; results.json agrees (exact custody, ${PROTOCOL.replayTolerance} on computed readouts)`);
  console.log(`ok  ${s.conserved} conserved and ${s.violated} violated witness changes, each as declared; ${s.expectationsMet} of ${s.expectations} expectations met`);
  console.log(`ok  ${s.rateControlDetections} of ${s.rateControlComparisons} supplied-rate probability changes detected; ${s.equalGapPairs} equal-gap pairs; ${s.otherEndPairs} panel pairs agree between the two ends`);
  console.log(`ok  ${s.terminalCohorts} terminal cohorts, ${s.terminalBranches} terminal branches, ${s.initialCohorts} initial cohorts, ${s.controllerPulses} controller pulses`);
  console.log(`ok  ${m.rejected} of ${m.specified} specified mutations of the stored record rejected; ${m.lastPlaceAccepted} last-place control accepted`);
  console.log(`    results.json ${bytes.length} bytes, sha256 ${sha256(bytes)}, ${bytes.equals(Buffer.from(text))?'byte-identical to this replay':'equal to this replay within the replay tolerance'}`);
}
