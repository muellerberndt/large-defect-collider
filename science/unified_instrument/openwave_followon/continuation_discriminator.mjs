#!/usr/bin/env node
// Source-attached continuation ambiguity. The protocol is frozen before this producer runs.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {workBay,certify,strictBirths,mountedBirth,CODE} from '../../../docs/LSS/work-bay.js';
import {UnifiedInstrument} from '../../../docs/LSS/work-bay-runtime.js';
import {materialTerms} from '../../../docs/LSS/electric-field.js';
import {decodeCamera} from '../../../docs/LSS/player-camera.js';

const directory=new URL('./',import.meta.url),root=new URL('../../../',import.meta.url);
const bytes=async path=>readFile(new URL(path,root));
const digest=data=>createHash('sha256').update(data).digest('hex');
const protocolBytes=await readFile(new URL('continuation_protocol.json',directory));
const protocol=JSON.parse(protocolBytes),tol=protocol.numericalTolerance;
const wasmBytes=await bytes('docs/LSS/engine/lss.wasm');
const kernel=(await WebAssembly.instantiate(wasmBytes)).instance.exports;
const maximumDifference=(a,b)=>Math.max(0,...a.map((x,i)=>Math.abs(x-b[i])));
const close=(a,b,message)=>assert.ok(Math.abs(a-b)<tol,`${message}: ${a} versus ${b}`);

// Bind the named native birth to both archived endpoint records. These records identify
// the preparation; all continuations below run on fresh specified coherent copies.
const cameraBytes=await bytes('docs/LSS/data/player-electric/birth-level2.json');
const camera=decodeCamera(JSON.parse(cameraBytes));
assert.equal(camera.release,protocol.release);assert.equal(camera.run,'level2');
assert.equal(camera.cells.length,320);
const birth=strictBirths(protocol.source.level)[protocol.source.birthIndex];
const mount=mountedBirth(birth,protocol.source.end);
const cells=new Map(camera.cells.map(c=>[c.offset,c]));
const endpointRecords=[mount,mountedBirth(birth,1-protocol.source.end)].map(m=>{
  const cell=cells.get(m.owner),record=cell.neighbors[m.slot];
  assert.equal(record.offset,m.peer);assert.equal(record.reverse_slot,m.peerSlot);
  assert.equal(record.service_rank,m.rank);
  const word=m.orientation==='double_to_vacancy'?18:24;
  assert.equal(record.service_receipt,word);
  return {owner:m.owner,peer:m.peer,slot:m.slot,peerSlot:m.peerSlot,serviceRank:m.rank,serviceWord:word};
});

const domain=[],instruments=[];
for(const orientation of protocol.domainChecks.orientations)
  for(const incomingFlux of protocol.domainChecks.incomingFluxThirds){
    const bay=workBay({kernel,orientation,incomingFlux}),certificate=certify(bay);
    assert.ok(bay.S.equals(CODE.I.sub(CODE.E.add(CODE.E))));
    const sourceTerms=bay.labels.map(([left,right,flux],column)=>{
      const quiet=materialTerms(kernel,'repair',left,right),exchange=materialTerms(kernel,'exchange',left,right);
      assert.deepEqual(quiet,[{left,right,amplitudeHalves:2,coin:null,collar:null,changeThirds:0}]);
      assert.equal(exchange.length,1);assert.equal(exchange[0].amplitudeHalves,2);
      const target=[exchange[0].left,exchange[0].right,flux+exchange[0].changeThirds];
      assert.deepEqual(target,bay.labels[1-column]);
      return {input:[left,right,flux],quiet,exchange,target};
    });
    const instrument=new UnifiedInstrument({kernel,bay});instruments.push(instrument);
    domain.push({orientation,incomingFluxThirds:incomingFlux,codeLabels:bay.labels,
      sourceTerms,certificate,quietCodeOperator:'I',exchangeCodeOperator:'S=I-2E'});
  }

// The exact source intertwining identities justify working on this pair code. Compare
// the *complete correlated density*, rather than only its diagonal, in the numerical oracle.
const bell=new Float64Array(32);bell[0]=bell[30]=.5;bell[7]=-.5;bell[25]=.5;
let integerOracleCases=0,integerOracleMaximum=0,journalPreservation=true;
for(const instrument of instruments){
  const prepared=instrument.prepare(bell,{referenceDim:2,journal:[{sequence:0,operation:'source',owner:mount.owner}]});
  for(const q of [0,1])for(const n of protocol.domainChecks.integerBookings){
    let native=prepared;
    if(q)for(let i=0;i<n;i++)native=instrument.swap(native);
    for(const k of protocol.domainChecks.aliasIndices){
      const lift=instrument.phase(prepared,'phase',Math.PI*(q+2*k)*n);
      const error=maximumDifference(native.density,lift.density);
      assert.ok(error<tol);integerOracleMaximum=Math.max(integerOracleMaximum,error);integerOracleCases++;
      journalPreservation&&=lift.journal===prepared.journal&&native.journal===prepared.journal;
    }
  }
}
assert.ok(journalPreservation);

const instrument=new UnifiedInstrument({kernel,orientation:mount.orientation,incomingFlux:protocol.source.incomingFluxThirds});
const panels=[];
function panel(id,{q=1,k=0,s=[0,1],readout='Z',native=false,launch=true,admitted=true}={}){
  const t=s[0]/s[1];
  if(native)assert.ok(Number.isInteger(t)&&t>=0);
  const start=instrument.strict();
  let branches=launch?instrument.read(start,'flux',{admitted,reason:admitted?null:'launch instrument withheld'}).map(b=>b.state):[start];
  const commands=launch?[{op:'read',setting:'flux',admitted}]:[];
  if(native){
    if(q)for(let i=0;i<t;i++){
      branches=branches.map(state=>instrument.swap(state));commands.push({op:'swap'});
    }
    // The quiet source terms above are exactly identity on both code columns.
    if(!q)commands.push({op:'source-quiet',completedBookings:t,codeAction:'identity'});
  }else{
    const theta=Math.PI*(q+2*k)*t;
    branches=branches.map(state=>instrument.phase(state,'phase',theta));
    commands.push({op:'phase',setting:'phase',theta,suppliedContinuation:{q,k,s}});
  }
  if(readout==='Y'){
    branches=branches.map(state=>instrument.phase(state,'flux',Math.PI/2));
    commands.push({op:'phase',setting:'flux',theta:Math.PI/2,role:'supplied quadrature analyzer'});
  }
  const setting=readout==='Y'||readout==='E'?'phase':'flux';
  branches=branches.flatMap(state=>instrument.read(state,setting).map(b=>b.state));
  commands.push({op:'read',setting});
  const records=branches.map(state=>({outcomes:state.journal.map(j=>j.outcome),probability:state.weight,journal:state.journal}));
  assert.equal(records.length,launch?9:3);
  assert.ok(records.every(r=>r.journal.length===(launch?2:1)));
  close(records.reduce((a,r)=>a+r.probability,0),1,'complete panel weight');
  const terminal=[0,1,'refused'].map(outcome=>records.filter(r=>r.outcomes.at(-1)===outcome).reduce((a,r)=>a+r.probability,0));
  const result={id,endpoint:q?'exchange':'quiet',implementation:native?'literal completed native code action':'supplied continuous lift',
    aliasIndex:native?null:k,exposure:s,readout,launch,launchAdmitted:admitted,commands,allBranches:records,
    terminalMarginal:terminal,totalWeight:records.reduce((a,r)=>a+r.probability,0)};
  panels.push(result);return result;
}
const probabilities=p=>p.allBranches.map(b=>b.probability);
const tv=(a,b)=>probabilities(a).reduce((sum,p,i)=>sum+Math.abs(p-b.allBranches[i].probability),0)/2;

// Completed bookings fix the native operation, including its coherent signs.
const calibration=[];
for(const n of protocol.calibration.bookings){
  const reference=panel(`native-exchange-${n}`,{native:true,s:[n,1]});
  for(const k of protocol.calibration.aliasIndices){
    const lifted=panel(`integer-lift-k${k}-${n}`,{k,s:[n,1]});
    const error=tv(reference,lifted);assert.ok(error<tol);
    calibration.push({nativePanel:reference.id,liftPanel:lifted.id,jointTotalVariation:error});
  }
}
const held=[];
for(const h of protocol.heldComparisons){
  const p=h.aliasIndices.map(k=>panel(`${h.id}-k${k}`,{q:h.endpoint==='quiet'?0:1,k,s:h.s,readout:h.readout}));
  const distance=tv(...p);close(distance,h.predictedJointTotalVariation,h.id);
  held.push({id:h.id,panels:p.map(x=>x.id),jointTotalVariation:distance,
    terminalMarginalTotalVariation:p[0].terminalMarginal.reduce((sum,x,i)=>sum+Math.abs(x-p[1].terminalMarginal[i]),0)/2});
}

// Retain the native-birth no-beat control. The strict E preparation is an eigenstate:
// without the launch record, every lifted exchange only changes its unobservable phase.
const nativeBirthControls=protocol.calibration.aliasIndices.map(k=>panel(`unread-birth-k${k}`,
  {k,s:[1,2],readout:'E',launch:false}));
for(const p of nativeBirthControls)close(p.terminalMarginal[0],1,'strict birth eigenstate');

const rational=[];
for(const s of protocol.rationalMenu.s)for(const readout of protocol.rationalMenu.readouts){
  const p=protocol.rationalMenu.indistinguishableAliasIndices.map(k=>panel(`rational-k${k}-${s.join('_')}-${readout}`,{k,s,readout}));
  const error=tv(...p);assert.ok(error<tol);
  rational.push({exposure:s,readout,panels:p.map(x=>x.id),jointTotalVariation:error});
}
const rationalHeld=protocol.rationalMenu.indistinguishableAliasIndices.map(k=>panel(`rational-held-k${k}`,
  {k,s:protocol.rationalMenu.heldExposure,readout:protocol.rationalMenu.heldReadout}));
const rationalHeldTV=tv(...rationalHeld);
close(rationalHeldTV,(Math.sqrt(6)+Math.sqrt(2))/4,'held rational-menu discriminator');
const refused=protocol.calibration.aliasIndices.map(k=>panel(`refused-launch-k${k}`,{k,s:[1,2],readout:'Y',admitted:false}));
close(tv(...refused),0,'withheld launch comparison');
assert.ok(refused.every(p=>p.allBranches.filter(b=>b.probability>tol).every(b=>b.outcomes[0]==='refused')));

const inputFiles=['docs/LSS/work-bay.js','docs/LSS/work-bay-runtime.js','docs/LSS/electric-field.js','docs/LSS/engine/lss.wasm'];
const inputs={};for(const path of inputFiles)inputs[path]=digest(await bytes(path));
const result={schema:'ldc.continuation-discriminator.results.v1',protocolSha256:digest(protocolBytes),
  producerSha256:digest(await readFile(new URL(import.meta.url))),source:{ophRevision:protocol.ophRevision,
    electricLawPin:protocol.electricLawPin,release:protocol.release,level:protocol.source.level,birthIndex:protocol.source.birthIndex,
    mount,cameraSha256:digest(cameraBytes),endpointRecords,preparation:'Fresh specified coherent copy of the named native strict birth; archived endpoints identify the source only.'},
  runtimeVersion:instrument.version,backend:instrument.backend,inputs,sourceDomain:domain,
  integerReferenceOracle:{cases:integerOracleCases,referenceDimension:2,preparation:'(|00> + i|11>)/sqrt(2)',
    maximumDensityDifference:integerOracleMaximum,publishedJournalPreserved:journalPreservation,
    scope:'Numerical correlated-state control; the exact endpoint and adaptive-instrument identities are proved separately.'},
  calibration,heldComparisons:held,rationalMenu:{denominatorLCM:protocol.rationalMenu.denominatorLCM,comparisons:rational,
    heldPanels:rationalHeld.map(p=>p.id),heldJointTotalVariation:rationalHeldTV,
    exactHeldJointTotalVariation:protocol.rationalMenu.predictedHeldJointTotalVariation},
  allPanels:panels,summary:{panels:panels.length,retainedBranches:panels.reduce((n,p)=>n+p.allBranches.length,0),
    completeReadJournals:true,shotSimulation:false,integerBookingsSelectUniqueLift:false,
    finiteRationalMenuSelectsUniqueLift:false,heldHalfBookingJointTV:held[0].jointTotalVariation,
    halfBookingFluxOnlyJointTV:held[1].jointTotalVariation,pooledHalfBookingTerminalTV:held[0].terminalMarginalTotalVariation,
    quietMidpointJointTV:held[2].jointTotalVariation,rationalHeldJointTV:rationalHeldTV},
  evidence:protocol.scope};
const target=new URL('continuation_results.json',directory);
if(process.argv.includes('--verify')){
  const expected=JSON.parse(await readFile(target));
  const compare=(a,b,path='')=>{
    if(typeof a==='number'&&typeof b==='number'){assert.ok(Math.abs(a-b)<tol,`Stored numeric result changed at ${path}`);return;}
    if(a&&b&&typeof a==='object'&&typeof b==='object'){
      assert.deepEqual(Object.keys(a),Object.keys(b),`Stored keys changed at ${path}`);
      for(const key of Object.keys(a))compare(a[key],b[key],path+'/'+key);
    }else assert.equal(a,b,`Stored result changed at ${path}`);
  };
  compare(result,expected);console.log(JSON.stringify({verified:true,...result.summary}));
}else if(process.argv.includes('--record')){
  await writeFile(target,JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify({recorded:'continuation_results.json',...result.summary}));
}else console.log(JSON.stringify(result,null,2));
