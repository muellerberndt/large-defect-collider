// A source-bound headless session over the existing coherent instrument.
// Settlement and exact apparatus are reusable; each execution prepares fresh states,
// draws its own declared simulated cohort and retains every outcome and work pulse.
// The frozen compiler/runtime remain the authority for all operations. This wrapper's
// full receipts are checked against runWorkBay, not against a second physical law.
import {
  PIN,REMAINING,STOCK_NAMES,strictBirths,mountedBirth,workBay,admit,allColumns,
  recordRead,reservedTree,treeShots,coinCopied,hitProbability,fraction,
} from './work-bay.js';
import {
  UnifiedInstrument,UNIFIED_VERSION,NUMERICAL_TOLERANCE,
  completeTree,sharedClock,controlledResponse,
} from './work-bay-runtime.js';
import {registeredSeeds} from './native-preparation.js';

const frozen=value=>{
  if(value===null||typeof value!=='object')return value;
  if(!Array.isArray(value)&&Object.getPrototypeOf(value)!==Object.prototype)
    throw Error('Session records contain only plain JSON data.');
  return Object.freeze(Array.isArray(value)?value.map(frozen):
    Object.fromEntries(Object.entries(value).map(([k,v])=>[k,frozen(v)])));
};
const difference=(a,b)=>a.reduce((m,v,i)=>Math.max(m,Math.abs(v-b[i])),0);

function executeUnified(instrument,kernel,options){
  const tree=completeTree(instrument),start=instrument.strict();
  const direct=instrument.phase(start,'flux',Math.PI);
  const coherentReturn=instrument.read(direct,'phase')[0].probability;
  const prematurelyRead=instrument.read(start,'flux').reduce((sum,branch)=>sum+
    instrument.read(instrument.phase(branch.state,'flux',Math.PI),'phase')[0].probability,0);
  const read=instrument.read(start,'flux')[0].state;
  const undone=instrument.phaseSequence(read,[{setting:'flux',theta:.731},{setting:'flux',theta:-.731}]);
  return {
    version:UNIFIED_VERSION,backend:instrument.backend.name,
    exactCompiler:'Q=J G J, native coarse contrast; Q V=V E and F V=V P; staging collar reset',
    runtimeDomain:'Certified pair/link/private-collar code with untouched finite reference; exact compression identities precede floating-point execution',
    numericalTolerance:NUMERICAL_TOLERANCE,backendPolicy:instrument.backend.policy,
    probabilityConvention:'Absolute subnormalized weights; negative traces within numerical tolerance display as zero, with the density unchanged.',
    ...tree,clock:sharedClock(instrument,kernel,options),response:controlledResponse(instrument,options),
    controls:{coherentPhaseReturn:coherentReturn,prematureReadPhaseReturn:prematurelyRead,
      inverseResidual:difference(read.density,undone.density),inversePreservesJournal:undone.journal===read.journal},
    evidence:'New executable calculations and explicit coherent controls; simulated cohorts are separately labelled; no archived detector acquisition.',
  };
}

/** A session owns one census and at most cacheLimit certified apparatuses.
 * No state or finished numerical receipt is cached between executions.
 * Apparatus keys contain the source-derived orientation and declared link value.
 * Each returned receipt is immutable and compatible with ldc.work-bay.v2.
 */
export function createWorkBaySession({kernel,level=4,backend='auto',cacheLimit=8}={}){
  if(!['auto','wasm','js'].includes(backend))throw Error('Backend must be auto, wasm or js.');
  if(!Number.isInteger(cacheLimit)||cacheLimit<1||cacheLimit>32)
    throw Error('The session retains between 1 and 32 certified apparatuses.');
  const births=strictBirths(level),seed=registeredSeeds.sphere,apparatus=new Map();
  let columns=null,executions=0,compilations=0,cacheHits=0,refusals=0;
  const source=frozen({level,seed,births:births.length,lawPin:PIN,
    preparation:'Strict births of the full primary settlement replayed from the registered seed; fresh specified coherent preparations at named endpoints.',
    allBirths:births});

  function compiled(mount,incomingFlux){
    const key=mount.orientation+':'+incomingFlux;
    if(apparatus.has(key)){
      const result=apparatus.get(key);apparatus.delete(key);apparatus.set(key,result);
      cacheHits++;return result;
    }
    const bay=workBay({kernel,orientation:mount.orientation,incomingFlux});
    // The constructor performs the complete exact certificate before compression.
    const instrument=new UnifiedInstrument({kernel,bay,backend});
    const tree=reservedTree(bay),flux=recordRead(bay,'flux',bay.birth),phase=recordRead(bay,'phase',bay.birth);
    columns??=allColumns(kernel);
    const exact=frozen({
      bay:{blankInputs:bay.dims.blank,writtenOutputs:bay.dims.written,echo:bay.dims.echo,
        code:bay.labels.map(([l,r,f])=>({left:STOCK_NAMES[l],right:STOCK_NAMES[r],linkThirds:f})),
        columns,certificate:instrument.certificate},
      singleReads:{flux:{hit:fraction(flux[0].probability),complement:fraction(flux[1].probability)},
        phase:{hit:fraction(phase[0].probability),complement:fraction(phase[1].probability)}},
      reservedTree:{leaves:tree.leaves.map(l=>({outcomes:l.outcomes,readers:l.readers,probability:fraction(l.probability)})),reference:tree.reference},
      controls:{coinCopiedPhaseHit:fraction(hitProbability(bay,'phase',coinCopied(bay))),intactPhaseHit:fraction(phase[0].probability)},
    });
    const result={bay,instrument,exact};apparatus.set(key,result);compilations++;
    if(apparatus.size>cacheLimit)apparatus.delete(apparatus.keys().next().value);
    return result;
  }

  function execute({birth:index=0,end=0,incomingFlux=0,seed:drawSeed=1,shots=256,booking,
    pulses=43,exposure=4,coupling=1,steps=512}={}){
    if(!Number.isInteger(index)||index<0||index>=births.length)
      throw Error('Choose a birth from 0 to '+(births.length-1)+' on Level '+level+'.');
    if(!Number.isSafeInteger(incomingFlux))throw Error('The incoming link value is a whole number of charge thirds.');
    const mount=mountedBirth(births[index],end);
    const admission=admit(booking??{prepared_source:true,private_collar_custody:true,booked_operation:true});
    const ordinal=executions;
    const base={schema:'ldc.work-bay.v2',law:{pin:PIN,
      sources:['model/experiments/joined_seam/replay.py','model/candidate_laws/contrast_memory_spherical_v1/law.py','model/candidate_laws/reciprocal_seam/electric.py']},
      evidence:{
        birth:'A strict birth of the primary settlement replayed from the registered seed'+(level===2?'; the archived Level 2 camera holds the same service word.':'.'),
        write:'The strict column and booked exchange are the shipped kernel’s terms. A fresh matched private preparation is specified at the named replayed birth; no unknown historical state is copied.',
        declared:'Incoming link value, coherent exposure and coupling are declared controls. Exact unphased pair readers are flux-offset independent; the controlled field response can depend on it.',
        commissioned:'The full echo, private work collar, coarse-query staging collar, coherent flag and reset are executable apparatus controls. Their deployment here is not an archived detector acquisition or a physical clock/stress calibration.'},
      labels:'Outcome label 0 is a hit: journal bit 1. Label 1 is the complement: journal bit 0.',
      sphere:{level,seed,births:births.length},
      mount:{...mount,birthIndex:index,readingOwner:mount.owner,incomingFluxThirds:incomingFlux},
      admission:{granted:admission.granted,...(admission.refusal?{refusal:admission.refusal}:{})},
      journal:[admission.record]};
    if(!admission.granted){
      refusals++;executions++;
      return frozen({execution:{ordinal,reusedApparatus:false,sourceReused:true},
        receipt:{...base,reads:[],note:'The refusal ran no quantum operation and left the input in place.'}});
    }
    const prior=cacheHits,{bay,instrument,exact}=compiled(mount,incomingFlux);
    const receipt={...base,bay:exact.bay,singleReads:exact.singleReads,reservedTree:exact.reservedTree,
      shots:treeShots(bay,{seed:drawSeed,shots}),controls:exact.controls,
      clock:'Each read commits one record to the reading owner’s bay journal. The record count orders the reads. No elapsed time or phase is assigned to a record.',
      unified:executeUnified(instrument,kernel,{pulses,exposure,coupling,steps}),remaining:REMAINING};
    const result=frozen({execution:{ordinal,reusedApparatus:cacheHits>prior,sourceReused:true},receipt});
    executions++;return result;
  }
  return Object.freeze({schema:'ldc.work-bay-session.v1',source,execute,
    get statistics(){return Object.freeze({executions,refusals,compilations,cacheHits,cachedApparatuses:apparatus.size,cacheLimit});}});
}
