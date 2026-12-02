import {sha256} from './digest.js';
// Observer protocols shared by the static replay and the command-line campaign.
import {bondKey,createEngine} from './engine/engine.js';
import {endpointWork,thermalStrands} from './campaign-strand-instruments.js';

export const ensembleModes=['gas','plasma'];
export const strandModes=['fission','fusion','decay','sustain'];
export const encounterModes=['service','withhold','strict_control'];
export const pairNames=['original','facing'];
export const axes=['X','Z'];
export const jointOutcomes=['++','+−','−+','−−'];

function check(ok,message) { if(!ok)throw Error(message); }

export function entropy(counts) {
  const total=counts.reduce((a,b)=>a+b,0);
  if(!total)return 0;
  return counts.reduce((sum,n)=>n?sum-(n/total)*Math.log2(n/total):sum,0);
}

function rounded(value) {
  if(Array.isArray(value))return value.map(rounded);
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,rounded(v)]));
  if(typeof value==='number'){
    if(!Number.isFinite(value))throw Error('Non-finite observer reading.');
    return Math.abs(value)<.000000005?0:Math.round(value*1e8)/1e8;
  }
  return value;
}

export async function historyDigest(records) {
  // Only the signature is rounded. The actual browser and CLI readings retain full precision.
  const raw=new TextEncoder().encode(JSON.stringify(rounded(records)));
  const digest=new Uint8Array(await sha256(raw));
  return [...digest].map(n=>n.toString(16).padStart(2,'0')).join('');
}

export async function instrument(patch,module) {
  const [engine,blankEngine]=await Promise.all([createEngine(patch,{mode:null,module}),createEngine(patch,{mode:null,module})]);
  const instance=await WebAssembly.instantiate(module);
  const edgesByKey=new Map(patch.edges.map(([a,b],i)=>[bondKey(a,b),i]));
  const offsets=patch.nodes.map(n=>n.offset),index=new Map(offsets.map((o,i)=>[o,i]));
  const edgeIndices=patch.edges.map(([a,b])=>[index.get(a),index.get(b)]);
  const region=patch.nodes.filter(n=>n.ring<=2).map(n=>index.get(n.offset));
  check(region.length>0 && patch.coverage.complete_ball,'The preparation needs a complete measured ball.');
  return {patch,engine,blankEngine,reader:instance.exports,edgesByKey,edgeIndices,offsets,index,region,
    regionSet:new Set(region.map(i=>offsets[i]))};
}

function occupationCounts(values,region) {
  const counts=[0,0,0];
  for(const i of region)counts[values[i]+1]++;
  return counts;
}
function signedCount(values) {return values.reduce((a,b)=>a+b,0);}

function ensembles(apparatus,trial) {
  const {engine,patch,edgeIndices,region}=apparatus;
  const closedEdges=trial.gatePolicy==='enrolled'?patch.gatewayFacts.flatMap((gate,i)=>gate.mutual?[]:[i]):[];
  const frames=[];const pooled=[0,0,0];
  let maxClosure=0,maxDisagreement=0,maxPoisson=0,changes=0;
  let initialEnergy,initialRegion,initialStock,previous;
  for(let step=0;step<=trial.sweeps;step++) {
    const run=step===0?engine.startEnsemble(trial.category,trial.seed,trial.pairs,{closedEdges,gatewayReadings:true}):engine.sweep();
    const counts=occupationCounts(run.occupied,region);
    counts.forEach((n,k)=>pooled[k]+=n);
    const energyOnLinks=edgeIndices.reduce((total,[i,j])=>{
      const field=run.potential[i]-run.potential[j];
      return total+.5*field*field;
    },0);
    const regionOccupied=counts[0]+counts[2];
    if(!step){initialEnergy=energyOnLinks;initialRegion=regionOccupied;initialStock=run.occupied;}
    if(previous)for(const i of region)changes+=Number(previous[i]!==run.occupied[i]);
    previous=run.occupied;
    check(run.count===2*trial.pairs && run.net===0,'Ensemble population or charge changed.');
    check(run.attempts===step*2*trial.pairs,'Missing reported proposal.');
    check(run.attempts===run.accepted+run.blocked+run.idle+run.rejected+run.closedProposals,'Outcome counters disagree.');
    check(signedCount(run.crossings)===run.accepted,'Gateway crossing records disagree with the counted hops.');
    const populationBefore=initialStock.map(Math.abs);
    const chargeBefore=trial.category==='plasma'?initialStock.slice():initialStock.map(()=>0);
    for(const [edge,[a,b]] of edgeIndices.entries()){
      populationBefore[a]-=run.populationFlow[edge]; populationBefore[b]+=run.populationFlow[edge];
      chargeBefore[a]-=run.chargeFlow[edge]; chargeBefore[b]+=run.chargeFlow[edge];
    }
    check(populationBefore.every((n,i)=>n===Math.abs(run.occupied[i]))&&
      chargeBefore.every((q,i)=>q===(trial.category==='plasma'?run.occupied[i]:0)),
    'Local station readings disagree with the reciprocal transport meters.');
    check(closedEdges.every(i=>run.crossings[i]===0),'A closed gateway carried a hop.');
    maxClosure=Math.max(maxClosure,Math.abs(energyOnLinks+run.bathReceived-run.bathSupplied-initialEnergy));
    maxDisagreement=Math.max(maxDisagreement,Math.abs(energyOnLinks-run.energy));
    maxPoisson=Math.max(maxPoisson,run.residual);
    frames.push({step,stage:step?'Sweep '+step:'Seeded preparation',occupied:run.occupied,potential:run.potential,
      proposals:run.attempts,accepted:run.accepted,blocked:run.blocked,rejected:run.rejected,idle:run.idle,
      closedProposals:run.closedProposals,crossings:run.crossings,populationFlow:run.populationFlow,chargeFlow:run.chargeFlow,
      lastGateway:run.from==null?null:[run.from,run.to],lastStatus:run.status,energyOnLinks,energyOnCharges:run.energy,
      bathReceived:run.bathReceived,bathSupplied:run.bathSupplied,net:run.net,residual:run.residual,regionOccupied,
      regionSigned:trial.category==='plasma'?counts[2]-counts[0]:0,counts,recordEntropy:entropy(counts)});
  }
  check(maxClosure<1e-7 && maxDisagreement<1e-7 && maxPoisson<1e-8,'Independent field or energy surveys disagree.');
  const last=frames.at(-1);
  return {frames,readings:{sweeps:trial.sweeps,accepted:last.accepted,attempts:last.proposals,
    blocked:last.blocked,idle:last.idle,rejected:last.rejected,closedProposals:last.closedProposals,
    crossingsOnStrict:last.crossings.reduce((s,n,i)=>s+(patch.gatewayFacts[i].strict?n:0),0),
    crossingsOnEnrolled:last.crossings.reduce((s,n,i)=>s+(patch.gatewayFacts[i].mutual?n:0),0),
    activeGateways:last.crossings.filter(n=>n>0).length,
    localReadingChanges:changes,regionalEntropyBits:entropy(pooled),regionalPopulationChange:last.regionOccupied-initialRegion,
    fieldEnergyInitial:initialEnergy,fieldEnergyFinal:last.energyOnLinks,bathReceived:last.bathReceived,
    bathSupplied:last.bathSupplied,netBath:last.bathReceived-last.bathSupplied,
    maxClosure,maxFieldDisagreement:maxDisagreement,maxPoisson,carriers:2*trial.pairs}};
}

function strands(apparatus,trial) {
  const {patch,engine,offsets,edgesByKey,regionSet}=apparatus;
  const route=patch.path.slice(0,4);
  check(route.length===4&&new Set(route).size===4,'Strand needs four distinct native observers.');
  const markedEdge=bondKey(route[1],route[2]);
  const tension=key=>key===markedEdge?trial.linkGap:1;
  const globalEnergy=state=>state.endpoints.size*trial.endGap+[...state.bonds].reduce((sum,key)=>sum+tension(key),0);
  const frames=[];let storage=64,preparationStorage,strokeReading,initialStrokeEnergy,preparationStep,productStep;
  engine.select('park',0);
  function acquire(state,stage,command,delivered=0,blankPointer=0) {
    const survey=engine.survey(regionSet);
    check(survey.cutParity===survey.enclosedParity,'Independent enclosing measurements disagree.');
    const global=globalEnergy(state);
    check(global+storage===64,'Global strand-energy survey disagrees with local transfer pointer.');
    const occupied=offsets.map(offset=>Number(state.endpoints.has(offset)));
    const counts=occupationCounts(occupied,apparatus.region);
    frames.push({step:frames.length,stage,command,bonds:[...state.bonds],occupied,conducted:state.flips,
      storage,delivered,blankPointer,energy:global,endpoints:state.endpoints.size,
      enclosed:survey.enclosedCount,crossings:survey.activeCrossings,recordEntropy:entropy(counts)});
  }
  function stroke(a,b,stage) {
    const state=engine.snapshot(),key=bondKey(a,b),index=edgesByKey.get(key);
    check(index!==undefined,'A prescribed strand command would leave native wiring.');
    const change=(state.bonds.has(key)?-1:1)*tension(key) +
      ((state.endpoints.has(a)?-1:1)+(state.endpoints.has(b)?-1:1))*trial.endGap;
    check(storage-change>=0 && storage-change<=128,'The work store reached its finite boundary.');
    storage-=change;
    const after=engine.driveBond(index);
    acquire(after,stage,[a,b],-change);
    return -change;
  }
  acquire(engine.snapshot(),'Empty reference',null);
  const fuse=trial.category==='fusion',split=trial.category==='fission',decay=trial.category==='decay';
  stroke(route[0],route[1],'Prepare left link');
  if(split||trial.category==='sustain')stroke(route[1],route[2],'Prepare middle link');
  if(!decay)stroke(route[2],route[3],fuse?'Prepare separate right link':'Prepare right link');
  preparationStorage=storage;
  initialStrokeEnergy=globalEnergy(engine.snapshot());preparationStep=frames.length-1;
  // The matched blank arm is operated by the same locally guarded actuator. It reads zero bonds
  // and zero endpoints. Consequently it executes zero flips and the pointer retains its tare.
  const left=decay?route[0]:route[1],right=decay?route[1]:route[2],key=bondKey(left,right);
  function licensed(nA,nB,on) {
    if(fuse)return !on&&nA&&nB;
    if(split)return on&&!nA&&!nB;
    if(decay)return on&&nA&&nB;
    return false;
  }
  const blankEngine=apparatus.blankEngine;
  blankEngine.select('park',0);
  const blankBefore=blankEngine.snapshot();
  const tare=licensed(blankBefore.endpoints.has(left),blankBefore.endpoints.has(right),blankBefore.bonds.has(key));
  check(!tare,'Empty control unexpectedly discharged the actuator.');
  const blankAfter=blankEngine.hold(),blankRelease=globalEnergy(blankBefore)-globalEnergy(blankAfter);
  check(blankRelease===0&&blankAfter.flips===0,'Blank control register changed.');
  const heldBefore=engine.snapshot();
  const reference=engine.hold();
  const heldRelease=globalEnergy(heldBefore)-globalEnergy(reference);
  check(heldRelease===0&&reference.flips===heldBefore.flips,'Held preparation unexpectedly transferred work.');
  acquire(reference,'Matched hold and blank survey',null,heldRelease,blankRelease);
  if(trial.category==='sustain'){
    for(let i=0;i<trial.holds;i++)acquire(engine.hold(),'Hold and survey '+(i+1),null);
    strokeReading=storage-preparationStorage;
  } else {
    check(licensed(reference.endpoints.has(left),reference.endpoints.has(right),reference.bonds.has(key)),
      'Local gate did not find the intended prepared incidence.');
    strokeReading=stroke(left,right,split?'Sever the middle link':fuse?'Join the two fragments':'Remove the prepared pair');
  }
  productStep=frames.length-1;
  const product=engine.snapshot(),endpointChange=product.endpoints.size-reference.endpoints.size;
  const expected=split?2:fuse||decay?-2:0;
  check(endpointChange===expected,'Wrong endpoint change on the driven stroke.');
  const productEnergy=globalEnergy(product),activeCost=productEnergy-initialStrokeEnergy;
  check(strokeReading===-activeCost,'Storage difference disagrees with pre/post surveys.');
  const drivenFlips=product.flips-reference.flips;
  if(trial.category!=='sustain'){
    stroke(left,right,'Reverse the measured stroke');
    check(storage===preparationStorage,'Inverse stroke failed to restore the pointer.');
  }
  const endCounts=occupationCounts(frames[productStep].occupied,apparatus.region);
  return {frames,readings:{endGap:trial.endGap,linkGap:trial.linkGap,preparationStep,productStep,
    preparationDriveGaps:64-preparationStorage,productEnergyGaps:productEnergy,strokeReleaseGaps:strokeReading,
    blankReleaseGaps:blankRelease,heldReleaseGaps:heldRelease,endpointChange,strokeFlips:drivenFlips,regionEntropyBits:entropy(endCounts),
    inverseBalanceGaps:storage-preparationStorage}};
}

function splitmix32(seed) {
  let x=seed>>>0;
  return ()=>{
    x=(x+0x9e3779b9)>>>0;
    let z=Math.imul(x^(x>>>16),0x21f0aaad);
    z=Math.imul(z^(z>>>15),0x735a2d97);
    return (z^(z>>>15))>>>0;
  };
}
function collisions(apparatus,trial) {
  const {patch,reader}=apparatus,contact=patch.encounter;
  check(contact && contact.rank_a<contact.contact_rank && contact.rank_b<contact.contact_rank,'Missing collision preparation.');
  const mode=encounterModes.indexOf(trial.mode),pair=pairNames.indexOf(trial.pair);
  const settings=trial.axes.map(axis=>axes.indexOf(axis));
  check(mode>=0 && pair>=0 && !settings.includes(-1),'Invalid pair detector settings.');
  const probabilities=jointOutcomes.map((_,i)=>reader.native_pair_quarters(mode,pair,...settings,i)/4);
  check(probabilities.every(p=>p>=0)&&signedCount(probabilities)===1,'Invalid joint readout law.');
  const loads=mode===2?[2,0]:[1,1],enrolled=mode===1?0:1;
  const decision=reader.native_service_kind(...loads,enrolled);
  const after=[0,1].map(side=>reader.native_service_after(...loads,enrolled,side));
  check(decision===[1,0,2][mode] && signedCount(after)===signedCount(loads),'Control service failed the sharp load check.');
  const random=splitmix32(trial.seed),counts=[0,0,0,0],frames=[];
  const cumulative=probabilities.map((p,i)=>probabilities.slice(0,i).reduce((a,b)=>a+b,0)+p);
  // Integer quarters use the high two bits and need no floating-point probability interpolation.
  const record=shots=>frames.push({step:frames.length,stage:shots?'Exposure '+shots:'Prepared before acquisition',shots,
    counts:counts.slice(),expected:probabilities,recordEntropy:entropy(counts),decision,loads:loads.slice(),after:after.slice()});
  record(0);
  for(let shot=1;shot<=trial.exposures;shot++){
    const quarter=random()>>>30;
    const i=cumulative.findIndex(c=>quarter<c*4);
    counts[i]++;
    if(shot%16===0||shot===trial.exposures)record(shot);
  }
  const h=entropy(counts),ha=entropy([counts[0]+counts[1],counts[2]+counts[3]]),
    hb=entropy([counts[0]+counts[2],counts[1]+counts[3]]);
  const maxFractionError=Math.max(...counts.map((n,i)=>Math.abs(n/trial.exposures-probabilities[i])));
  return {frames,readings:{decision,counts,probabilities,exposures:trial.exposures,opposite:counts[1]+counts[2],
    empiricalJointBits:h,expectedJointBits:entropy(probabilities),empiricalMutualBits:ha+hb-h,maxFractionError}};
}

export function runTrial(apparatus,trial) {
  if(ensembleModes.includes(trial.category))return ensembles(apparatus,trial);
  if(strandModes.includes(trial.category))return strands(apparatus,trial);
  if(trial.category==='collision')return collisions(apparatus,trial);
  if(trial.category==='endpoint_work')return endpointWork(apparatus,trial);
  if(trial.category==='thermal_strand')return thermalStrands(apparatus,trial);
  throw Error('Unknown campaign preparation.');
}
