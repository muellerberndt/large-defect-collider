#!/usr/bin/env node
// Agreement energy and recorded sign words: complete outcome laws on the unified instrument.
//
//   node science/agreement_energy/agreement_energy.mjs            writes results.json
//   node science/agreement_energy/agreement_energy.mjs --verify   recomputes, compares, runs the mutation checks
//
// Section A binds the inputs and names the mount. Section B is the harness for the word register.
// The word register is declared apparatus outside the instrument menu, and Section B holds the only
// code that acts on it: the sector phases of the agreement energy, one declared mixing and the
// declared word readers. Section C runs command tapes through the public runtime. Every read, phase,
// exchange and refusal is an operation of UnifiedInstrument. Sections D to H build the panels, the
// comparisons, the controls and the record.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {posix} from 'node:path';
import {workBay,strictBirths,mountedBirth,CODE,PIN} from '../../docs/LSS/work-bay.js';
import {UnifiedInstrument,completeTree,runUnifiedProtocol,applyPairJS,NUMERICAL_TOLERANCE,UNIFIED_VERSION} from '../../docs/LSS/work-bay-runtime.js';
import {registeredSeeds} from '../../docs/LSS/native-preparation.js';
import {decodeCamera} from '../../docs/LSS/player-camera.js';

// ---------- A. Custody: inputs, kernel, mount ---------------------------------------------------
const root=new URL('../../',import.meta.url),here=new URL('./',import.meta.url);
const SELF='science/agreement_energy/agreement_energy.mjs';
const bytes=path=>readFileSync(new URL(path,root));
const sha=data=>createHash('sha256').update(data).digest('hex');
const receipt=path=>{const data=bytes(path);return {bytes:data.length,sha256:sha(data)};};
// Every module that this run loads, found from the import statements, and the four data inputs.
function loadedModules(entry){
  const seen=new Set(),queue=[entry];
  while(queue.length){
    const path=queue.pop();if(seen.has(path))continue;seen.add(path);
    const text=bytes(path).toString('utf8');
    for(const m of text.matchAll(/(?:import|export)\s[^;'"]*?from\s*['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)|import\s*['"](\.[^'"]+)['"]/g))
      queue.push(posix.normalize(posix.join(posix.dirname(path),m[1]??m[2]??m[3])));
  }
  return [...seen];
}
const DATA_INPUTS=['docs/LSS/engine/lss.wasm','docs/LSS/engine/module.json','docs/LSS/data/player-electric/birth-level2.json',
  'docs/LSS/data/player-electric/manifest.json'];
const inputs=Object.fromEntries([...loadedModules(SELF),...DATA_INPUTS].sort().map(path=>[path,receipt(path)]));

const PROTOCOL={
  schema:'ldc.agreement-energy.protocol.v1',
  date:'2026-12-08',
  question:'Do the complete records of an instrument whose admitted operations preserve the recorded sign word fix the sign or the size of an agreement-dependent energy?',
  release:'20261203-electric-seams-v1',
  electricLawPin:'161baf823dbdb809627b254cf5c2020964460dc2',
  runtimeVersion:'ldc.unified-instrument.v2',
  source:{level:2,birthIndex:0,end:0,incomingFluxThirds:0},
  definitions:{
    word:'Two collars, A and B, each publish one sign. The recorded word is w = ab, in the order 00, 01, 10, 11. The word register is declared apparatus with four levels. It is carried as part of the finite reference of the instrument, which no instrument operation touches.',
    agreement:'C is the projector onto equal signs, the words 00 and 11. c(w) is 1 for those words and 0 for 01 and 10.',
    sector:'The sector of a word w holds every state of pair code and reference in which the word register reads w. An operation preserves the sectors when it maps the sector of each word into itself. Every operation of the instrument menu does, because the menu acts on the pair code alone.',
    energyFamily:'H_chi = H_0 + chi C for a real number chi. The members of the family are counterfactual identification controls and no change of the law. H_0 is common to all members and preserves the sectors, so it commutes with C and exp(-i t H_chi) = exp(-i t H_0) exp(-i chi t C). The tapes hold the common part as instrument operations.',
    exposure:'A booked exposure t applies U_chi(t) = exp(-i chi t C) to the word register. The harness multiplies the density entry between the words w and v by phi(w) conj(phi(v)) with phi(w) = exp(-i chi t c(w)). The product is 1 for two words of equal agreement and exp(-i chi t) or its conjugate for two words of different agreement. An exposure is a dimensionless booking. It carries no elapsed time and no energy unit.',
    recordedWord:'A word is recorded when the density is block diagonal in the word. The coherent control prepares the word in (|00> + |01>)/sqrt(2), which is no recorded word.',
    outcomes:'Outcome 0 of a read is a hit of its projector, outcome 1 is the complement and refused is the retained refusal.'},
  words:['00','01','10','11'],
  agreementProjector:[1,0,0,1],
  chi:[-1,0,1],
  exposures:[0.37,1.1,Math.PI],
  ensembles:{
    p0:{title:'independent signs',weights:['1/4','1/4','1/4','1/4']},
    p1:{title:'agreeing signs',weights:['3/8','1/8','1/8','3/8']},
    w00:{title:'sharp word 00',weights:['1','0','0','0']},
    w01:{title:'sharp word 01',weights:['0','1','0','0']},
    w10:{title:'sharp word 10',weights:['0','0','1','0']},
    w11:{title:'sharp word 11',weights:['0','0','0','1']}},
  preparations:{
    strict:{reference:'none',referenceQubit:1,pair:'the strict preparation E of instrument.strict(), in every word'},
    flux0:{reference:'none',referenceQubit:1,pair:'the flux preparation of instrument.fluxPreparation(0), in every word'},
    bell:{reference:'qubit',referenceQubit:2,pair:'the pair code maximally correlated with a reference qubit, (|0,0> + |1,1>)/sqrt(2) in the layout of bell_reference, in every word'}},
  tapes:{},
  layout:{
    system:'The runtime orders the rows of a density with the pair index first and the reference index second. Row = pair * R + word * q + qubit, where q is 1 without a reference qubit and 2 with it, and R = 4 q is the reference dimension that the instrument receives.',
    density:'Arrays interleave real and imaginary parts. A stored block of a branch is the part of its density between two words, named row:column, on pair and reference qubit, with row = pair * q + qubit. Every entry outside the stored blocks is exactly zero.',
    branch:'probability is the absolute probability on the literal route and uninterrupted the one on the uninterrupted route. exposure is the sum of the booked exposures of the branch. carried lists, for each word-register operation of the tape, the weight under which the branch was prepared again, or null for a branch without weight. words lists the joint probability of each word with the outcome word.',
    journal:'A stored journal lists the read records of a branch in sequence order as [setting, outcome, absolute probability, conditional probability, reason]. The instrument records the weight of a read relative to the last preparation, and the absolute probability is that weight times the weights carried before it. Record 0 of every journal is the source record that names the mount. It is stored once.'},
  routes:{
    literal:'At a word-register operation the harness reads the density of a branch, applies the operation and prepares the conditional state again with the journal of the branch. prepare accepts a density of trace one only. The harness therefore carries the weight of the branch and multiplies it back. A branch without weight has the zero density, which the operation leaves in place, and continues on its own state.',
    uninterrupted:'The instrument runs the same tape on its own branch states with their absolute weights and journals. The harness keeps the word-register operator of each branch aside and applies it to the terminal density.',
    reference:'runUnifiedProtocol runs the tape with every exposure deleted.'},
  liveFloor:1e-6,
  nullCeiling:1e-15,
  zeroWeight:1e-12,
  replayTolerance:1e-12,
  recordPolicy:'Every terminal branch is kept with its outcome word, its absolute probability and its density, the refusals and the branches without weight included. No branch is selected, renormalized for display or simulated by shots.',
  scope:'Complete calculated outcome laws of a declared instrument on a specified coherent copy of a named strict birth. The word register, its ensembles, the exposures, the mixing and the word readers are declared apparatus. No laboratory or astronomical measurement and no native work reading is taken.'};
const [T1,T2,T3]=PROTOCOL.exposures;
const X=t=>({op:'exposure',t}),R=(setting,extra={})=>({op:'read',setting,...extra});
const PH=(setting,theta)=>({op:'phase',setting,theta}),SW={op:'swap'},MIX={op:'mix'};
const FIRST=cases=>({read:0,cases});
PROTOCOL.tapes={
  tree:{title:'the complete adaptive three-read tree of completeTree with an exposure before each read',
    operations:[X(T1),R('flux'),X(T2),R(FIRST({0:'flux',1:'phase',refused:'flux'})),X(T3),R('flux')]},
  phases:{title:'coherent phases on both settings between reads',
    operations:[X(T1),R('flux'),X(T2),PH('phase',0.7310585786300049),X(T3),PH('flux',1.2020569031595942),R('phase'),
      X(T1),PH('flux',2.2360679774997896),PH('phase',0.5772156649015329),X(T2),R('flux')]},
  swap:{title:'the booked exchange between two reads',
    operations:[X(T1),R('flux'),X(T2),SW,PH('phase',1.6180339887498949),X(T3),R('flux')]},
  refusal:{title:'a refused read between two admitted reads',
    operations:[X(T1),R('flux'),X(T2),R('phase',{admitted:false,reason:'reader withheld'}),X(T3),R('phase')]},
  adaptive_exposure:{title:'an exposure booked from the first record',
    operations:[R('flux'),X(FIRST({0:T1,1:T2,refused:T3})),PH('phase',2.718281828459045),R('phase')]}};

const wasm=bytes('docs/LSS/engine/lss.wasm');
const kernel=(await WebAssembly.instantiate(wasm)).instance.exports;
const moduleReceipt=JSON.parse(bytes('docs/LSS/engine/module.json'));
assert.equal(moduleReceipt.sha256,sha(wasm),'The engine receipt names other bytes.');
assert.equal(moduleReceipt.electric_pin,PIN);assert.equal(PIN,PROTOCOL.electricLawPin);
assert.equal(kernel.coherent_abi_version(),1);assert.equal(UNIFIED_VERSION,PROTOCOL.runtimeVersion);

// The named strict birth and both of its archived endpoint records. The records identify the
// preparation. Every panel runs on a fresh specified coherent copy.
const cameraBytes=bytes('docs/LSS/data/player-electric/birth-level2.json');
const cameraManifest=JSON.parse(bytes('docs/LSS/data/player-electric/manifest.json'));
assert.equal(cameraManifest.cameras['birth-level2'].sha256,sha(cameraBytes),'The camera differs from its release receipt.');
const camera=decodeCamera(JSON.parse(cameraBytes));
assert.equal(camera.release,PROTOCOL.release);assert.equal(camera.run,'level2');
assert.equal(camera.cells.length,20*4**PROTOCOL.source.level);
const births=strictBirths(PROTOCOL.source.level),birth=births[PROTOCOL.source.birthIndex];
const mount=mountedBirth(birth,PROTOCOL.source.end);
const cells=new Map(camera.cells.map(c=>[c.offset,c]));
const endpointRecords=[mount,mountedBirth(birth,1-PROTOCOL.source.end)].map(m=>{
  const record=cells.get(m.owner).neighbors[m.slot],word=m.orientation==='double_to_vacancy'?18:24;
  assert.equal(record.offset,m.peer);assert.equal(record.reverse_slot,m.peerSlot);
  assert.equal(record.service_rank,m.rank);assert.equal(record.service_receipt,word);
  return {owner:m.owner,peer:m.peer,slot:m.slot,peerSlot:m.peerSlot,serviceRank:m.rank,serviceWord:word};
});
const SOURCE_RECORD={sequence:0,operation:'source',level:PROTOCOL.source.level,birth:PROTOCOL.source.birthIndex,
  owner:mount.owner,peer:mount.peer,slot:mount.slot,peerSlot:mount.peerSlot,rank:mount.rank};

const makeInstrument=backend=>new UnifiedInstrument({kernel,orientation:mount.orientation,
  incomingFlux:PROTOCOL.source.incomingFluxThirds,backend});
const instrument=makeInstrument('auto');
// The code operators that the reconstruction rebuilds: P, E and the exchange X = I - 2E.
const P2=[1,0,0,0,0,0,0,0],E2=[.5,0,-.5,0,-.5,0,.5,0],X2=[0,0,1,0,1,0,0,0],I2=[1,0,0,0,0,0,1,0];
assert.deepEqual(Array.from(instrument.projectors.flux),P2);
assert.deepEqual(Array.from(instrument.projectors.phase),E2);
{
  const bay=workBay({kernel,orientation:mount.orientation,incomingFlux:PROTOCOL.source.incomingFluxThirds});
  assert.ok(bay.S.equals(CODE.X)&&bay.S.equals(CODE.I.sub(CODE.E.add(CODE.E))),'The booked exchange is X = I - 2E on the code.');
  // Both orientations compile the same two readers and the same exchange. The mount names the owner of the records.
  const other=new UnifiedInstrument({kernel,orientation:mountedBirth(birth,1-PROTOCOL.source.end).orientation,incomingFlux:0});
  assert.notEqual(other.bay.orientation,instrument.bay.orientation);
  assert.deepEqual(other.projectors,instrument.projectors);
  assert.deepEqual(Array.from(other.swap(other.fluxPreparation(0)).density),Array.from(instrument.swap(instrument.fluxPreparation(0)).density));
}

// ---------- B. Harness for the word register (declared apparatus, outside the instrument menu) ---
const WORDS=PROTOCOL.words,AGREE=PROTOCOL.agreementProjector;
const cmul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],cconj=a=>[a[0],-a[1]];
const shapeOf=q=>({q,R:4*q,d:8*q,side:2*q});
const trace=(rho,d)=>{let sum=0;for(let i=0;i<d;i++)sum+=rho[2*(i*d+i)];return sum;};
const maxAbs=values=>{let m=0;for(const v of values)m=Math.max(m,Math.abs(v));return m;};
const maxDifference=(a,b)=>{assert.equal(a.length,b.length);let m=0;for(let i=0;i<a.length;i++)m=Math.max(m,Math.abs(a[i]-b[i]));return m;};
const fraction=text=>{const [n,d='1']=text.split('/');return Number(n)/Number(d);};
// phi(w) = exp(-i chi t c(w)).
const sectorPhases=(chi,t)=>WORDS.map((_,w)=>{const x=chi*t*AGREE[w];return [Math.cos(x),-Math.sin(x)];});
// U rho U* for the diagonal U: the entry between the words w and v is multiplied by phi(w) conj(phi(v)).
// The product is formed for equal words too, so the cancellation inside a sector is computed.
function applySectorPhases(rho,phi,s){
  const out=new Float64Array(rho.length);
  for(let a=0;a<2;a++)for(let w=0;w<4;w++)for(let x=0;x<s.q;x++)for(let b=0;b<2;b++)for(let v=0;v<4;v++)for(let y=0;y<s.q;y++){
    const k=2*((a*s.R+w*s.q+x)*s.d+b*s.R+v*s.q+y),f=cmul(phi[w],cconj(phi[v]));
    out[k]=f[0]*rho[k]-f[1]*rho[k+1];out[k+1]=f[0]*rho[k+1]+f[1]*rho[k];
  }
  return out;
}
// How far the multiplier phi(w) conj(phi(v)) lies from one: inside the sector of one word, between
// two words of equal agreement and between two words of different agreement.
const MULTIPLIER_KINDS=['insideSector','equalAgreement','differentAgreement'];
function multiplierDeviation(phi){
  const out={insideSector:0,equalAgreement:0,differentAgreement:0};
  for(let w=0;w<4;w++)for(let v=0;v<4;v++){
    const f=cmul(phi[w],cconj(phi[v])),size=Math.hypot(f[0]-1,f[1]);
    const kind=w===v?'insideSector':AGREE[w]===AGREE[v]?'equalAgreement':'differentAgreement';
    out[kind]=Math.max(out[kind],size);
  }
  return out;
}
const multiplierReport=audit=>({largestMultiplierDeviationInsideSector:audit.insideSector,
  largestMultiplierDeviationBetweenWordsOfEqualAgreement:audit.equalAgreement,
  largestMultiplierDeviationBetweenWordsOfDifferentAgreement:audit.differentAgreement});
// (I x A x I) rho (I x A x I)* for a 4 x 4 complex operator A on the word register.
function applyWordOperator(rho,A,s){
  const out=new Float64Array(rho.length);
  for(let a=0;a<2;a++)for(let x=0;x<s.q;x++)for(let b=0;b<2;b++)for(let y=0;y<s.q;y++)for(let w=0;w<4;w++)for(let v=0;v<4;v++){
    let re=0,im=0;
    for(let m=0;m<4;m++)for(let n=0;n<4;n++){
      const k=2*((a*s.R+m*s.q+x)*s.d+b*s.R+n*s.q+y),f=cmul(A[w][m],cconj(A[v][n]));
      re+=f[0]*rho[k]-f[1]*rho[k+1];im+=f[0]*rho[k+1]+f[1]*rho[k];
    }
    const k=2*((a*s.R+w*s.q+x)*s.d+b*s.R+v*s.q+y);out[k]=re;out[k+1]=im;
  }
  return out;
}
const ZERO4=()=>WORDS.map(()=>WORDS.map(()=>[0,0]));
const identity4=()=>{const m=ZERO4();for(let i=0;i<4;i++)m[i][i]=[1,0];return m;};
const diagonal4=phi=>{const m=ZERO4();phi.forEach((p,i)=>m[i][i]=p);return m;};
const multiply4=(a,b)=>a.map(row=>WORDS.map((_,j)=>row.reduce((sum,x,k)=>{const p=cmul(x,b[k][j]);return [sum[0]+p[0],sum[1]+p[1]];},[0,0])));
const projector4=vector=>vector.map(x=>vector.map(y=>cmul(x,cconj(y))));
const H=Math.SQRT1_2;
// The declared mixing: a real rotation of the words 00 and 01 into their sum and difference.
const MIXING=[[[H,0],[H,0],[0,0],[0,0]],[[H,0],[-H,0],[0,0],[0,0]],[[0,0],[0,0],[1,0],[0,0]],[[0,0],[0,0],[0,0],[1,0]]];
const OUTSIDE=diagonal4([[0,0],[0,0],[1,0],[1,0]]);
// The declared word readers. Each lists every outcome with its projector.
const READERS={
  signs:WORDS.map((word,i)=>({outcome:word,projector:projector4(WORDS.map((_,j)=>[i===j?1:0,0]))})),
  interferometric:[{outcome:'+',projector:projector4([[H,0],[H,0],[0,0],[0,0]])},
    {outcome:'-',projector:projector4([[H,0],[-H,0],[0,0],[0,0]])},{outcome:'outside',projector:OUTSIDE}],
  quadrature:[{outcome:'+i',projector:projector4([[H,0],[0,H],[0,0],[0,0]])},
    {outcome:'-i',projector:projector4([[H,0],[0,-H],[0,0],[0,0]])},{outcome:'outside',projector:OUTSIDE}]};
const READER_TEXT={
  signs:'reads both signs with the four projectors |w><w|',
  interferometric:'projects the word onto (|00> + |01>)/sqrt(2), onto (|00> - |01>)/sqrt(2) and onto the words 10 and 11',
  quadrature:'projects the word onto (|00> + i|01>)/sqrt(2), onto (|00> - i|01>)/sqrt(2) and onto the words 10 and 11'};
const DECLARED_READERS=Object.fromEntries(Object.entries(READER_TEXT).map(([name,text])=>
  [name,'Declared apparatus outside the instrument menu. It '+text+'. Its outcomes are listed in that order.']));
// A density word-state x tau: the entry between (a,w,x) and (b,v,y) is omega[w][v] tau[(a,x),(b,y)].
function embed(omega,tau,s){
  const rho=new Float64Array(2*s.d*s.d);
  for(let a=0;a<2;a++)for(let w=0;w<4;w++)for(let x=0;x<s.q;x++)for(let b=0;b<2;b++)for(let v=0;v<4;v++)for(let y=0;y<s.q;y++){
    const k=2*((a*s.R+w*s.q+x)*s.d+b*s.R+v*s.q+y),t=2*((a*s.q+x)*s.side+b*s.q+y),f=cmul(omega[w][v],[tau[t],tau[t+1]]);
    rho[k]=f[0];rho[k+1]=f[1];
  }
  return rho;
}
// The part of a density between the words w and v, on pair and reference qubit.
function blockOf(rho,w,v,s){
  const out=new Array(2*s.side*s.side);
  for(let a=0;a<2;a++)for(let x=0;x<s.q;x++)for(let b=0;b<2;b++)for(let y=0;y<s.q;y++){
    const k=2*((a*s.R+w*s.q+x)*s.d+b*s.R+v*s.q+y),t=2*((a*s.q+x)*s.side+b*s.q+y);
    out[t]=rho[k];out[t+1]=rho[k+1];
  }
  return out;
}
const blockTrace=(block,s)=>{let re=0,im=0;for(let i=0;i<s.side;i++){re+=block[2*(i*s.side+i)];im+=block[2*(i*s.side+i)+1];}return [re,im];};
// The density of pair and reference qubit alone: the word register is summed out.
function withoutWord(rho,s){
  const out=new Array(2*s.side*s.side).fill(0);
  for(let w=0;w<4;w++)blockOf(rho,w,w,s).forEach((v,i)=>out[i]+=v);
  return out;
}
const sumDensities=list=>{const out=new Float64Array(list[0].length);for(const rho of list)for(let i=0;i<out.length;i++)out[i]+=rho[i];return out;};
const readWord=(rho,reader,s)=>READERS[reader].map(({projector})=>trace(applyWordOperator(rho,projector,s),s.d));

// ---------- C. Command tapes on the public runtime ---------------------------------------------
const readsOf=state=>state.journal.filter(record=>record.operation==='read');
function resolve(spec,state){
  if(spec===null||typeof spec!=='object')return spec;
  const record=readsOf(state)[spec.read];
  assert.ok(record,'An adaptive choice names an earlier read.');
  assert.ok(Object.hasOwn(spec.cases,String(record.outcome)),'An adaptive choice covers every outcome.');
  return spec.cases[String(record.outcome)];
}
const newAudit=()=>({prepared:0,passed:0,journalsCarried:0,smallestLive:Infinity,largestNull:0,insideSector:0,equalAgreement:0,differentAgreement:0});
function mergeAudit(into,from){
  for(const key of ['prepared','passed','journalsCarried'])into[key]+=from[key];
  into.smallestLive=Math.min(into.smallestLive,from.smallestLive);
  for(const key of ['largestNull',...MULTIPLIER_KINDS])into[key]=Math.max(into[key],from[key]);
}
// One operation on the word register. Literal route: apply it to the density that the instrument
// returns, then prepare the conditional state again with the journal of the branch. A branch at or
// below the null ceiling keeps its own state, because the operation leaves a zero density in place.
function wordStep(branch,{phi,operator},run){
  if(run.route==='uninterrupted')return {...branch,operator:multiply4(operator??diagonal4(phi),branch.operator)};
  if(phi){
    const size=multiplierDeviation(phi);
    for(const kind of MULTIPLIER_KINDS)run.audit[kind]=Math.max(run.audit[kind],size[kind]);
  }
  const before=branch.state.density;
  if(branch.state.weight>=PROTOCOL.liveFloor){
    const after=phi?applySectorPhases(before,phi,run.shape):applyWordOperator(before,operator,run.shape);
    const weight=trace(after,run.shape.d);
    const next=run.instrument.prepare(Float64Array.from(after,v=>v/weight),{referenceDim:run.shape.R,journal:branch.state.journal});
    assert.deepEqual(next.journal,branch.state.journal,'The journal of a branch is carried through its preparation.');
    run.audit.prepared++;run.audit.journalsCarried++;run.audit.smallestLive=Math.min(run.audit.smallestLive,branch.carry*branch.state.weight);
    return {...branch,state:next,carry:branch.carry*weight,carried:[...branch.carried,weight]};
  }
  const size=maxAbs(before);
  assert.ok(size<=PROTOCOL.nullCeiling,'A branch lies between the null ceiling and the live floor: '+branch.state.weight+', '+size);
  run.audit.passed++;run.audit.largestNull=Math.max(run.audit.largestNull,size);
  return {...branch,carried:[...branch.carried,null]};
}
// `coupling` belongs to the sensitivity control alone: at every exposure the pair code of a sharp
// word is also turned by the instrument's own phase commands by the angle chi t c(w).
function execute({instrument,shape,density,operations,chi,route,audit=newAudit(),omitPhases=false,coupling=null}){
  const run={instrument,shape,route,audit};
  const start=instrument.prepare(density,{referenceDim:shape.R,journal:[SOURCE_RECORD]});
  let branches=[route==='literal'?{state:start,carry:1,carried:[],carries:[],booked:[]}:{state:start,operator:identity4(),booked:[]}];
  for(let i=0;i<operations.length;i++){
    const c=operations[i];
    if(c.op==='exposure')branches=branches.map(b=>{
      const t=resolve(c.t,b.state);
      const next=wordStep({...b,booked:[...b.booked,t]},{phi:sectorPhases(omitPhases?0:chi,t)},run);
      if(coupling===null)return next;
      const theta=chi*t*coupling;
      return {...next,state:instrument.phaseSequence(next.state,[{setting:'phase',theta},{setting:'flux',theta}])};
    });
    else if(c.op==='mix')branches=branches.map(b=>wordStep(b,{operator:MIXING},run));
    else if(c.op==='read')branches=branches.flatMap(b=>instrument.read(b.state,resolve(c.setting,b.state),
      {admitted:Object.hasOwn(c,'admitted')?c.admitted:true,reason:c.reason??null})
      .map(r=>({...b,state:r.state,...(route==='literal'?{carries:[...b.carries,b.carry]}:{})})));
    else if(c.op==='phase'){
      const segment=[c];
      while(operations[i+1]?.op==='phase')segment.push(operations[++i]);
      // A single command uses phase. Consecutive commands use phaseSequence, as the protocol runner does.
      branches=branches.map(b=>({...b,state:segment.length===1?instrument.phase(b.state,c.setting,c.theta)
        :instrument.phaseSequence(b.state,segment.map(p=>({setting:p.setting,theta:p.theta})))}));
    }
    else if(c.op==='swap')branches=branches.map(b=>({...b,state:instrument.swap(b.state)}));
    else throw Error('Unknown tape command.');
  }
  return branches.map(b=>{
    const reads=readsOf(b.state),literal=route==='literal',scale=literal?b.carry:1;
    assert.deepEqual(b.state.journal[0],SOURCE_RECORD);
    assert.ok(b.state.journal.every((record,index)=>record.sequence===index));
    return {outcomes:reads.map(r=>r.outcome),reads,exposure:b.booked.reduce((sum,t)=>sum+t,0),
      probability:scale*b.state.weight,
      density:literal?Float64Array.from(b.state.density,v=>v*scale):applyWordOperator(b.state.density,b.operator,shape),
      ...(literal?{carried:b.carried,carries:b.carries}:{})};
  });
}
// The tape with every exposure deleted, in the dialect of the public protocol runner.
function withoutAgreementEnergy(density,operations,shape){
  assert.ok(operations.every(c=>c.op!=='mix'));
  const tape=operations.filter(c=>c.op!=='exposure').map(c=>c.op==='read'&&typeof c.setting==='object'
    ?{...c,setting:{record:c.setting.read,cases:c.setting.cases}}:c);
  return runUnifiedProtocol(kernel,{orientation:mount.orientation,incomingFlux:PROTOCOL.source.incomingFluxThirds,
    preparation:{density:Array.from(density),referenceDim:shape.R},operations:tape});
}

// ---------- D. Panels --------------------------------------------------------------------------
const TAU={strict:Array.from(instrument.strict().density),flux0:Array.from(instrument.fluxPreparation(0).density),
  bell:(()=>{const rho=new Array(32).fill(0);for(const i of [0,3])for(const j of [0,3])rho[2*(4*i+j)]=.5;return rho;})()};
assert.deepEqual(TAU.strict,E2);assert.deepEqual(TAU.flux0,P2);
assert.deepEqual(TAU.bell,Array.from(runUnifiedProtocol(kernel,{preparation:'bell_reference',operations:[]}).branches[0].density),
  'The reference preparation has the layout of bell_reference.');
const recordedWord=weights=>diagonal4(weights.map(text=>[fraction(text),0]));
const recordedBlocks=weights=>WORDS.map((_,w)=>[w,w]).filter(([w])=>fraction(weights[w])>0);
// The word (|i> + |j>)/sqrt(2) and the four blocks that its density fills.
const coherentWord=(i,j)=>{const m=ZERO4();for(const a of [i,j])for(const b of [i,j])m[a][b]=[.5,0];return m;};
const coherentBlocks=(i,j)=>[[i,i],[i,j],[j,i],[j,j]];
const COHERENT_WORD=coherentWord(0,1),COHERENT_BLOCKS=coherentBlocks(0,1);
const chiLabel=chi=>chi>0?'+'+chi:String(chi);
const CHI_PAIRS=[[-1,0],[0,1],[-1,1]],chiIndex=chi=>PROTOCOL.chi.indexOf(chi);
const KINDS=['probability','words','density','journal'];
// Runs one tape on both routes and against the tape without exposures. `stored` lists the word
// pairs whose blocks the record keeps. Every entry outside them must be exactly zero. `prepared` is
// a complete density that stands in place of the product of `omega` and the pair preparation.
function runPanel({omega,stored,preparation,operations,chi,device=instrument,reference=true,omitPhases=false,coupling=null,prepared=null}){
  const shape=shapeOf(PROTOCOL.preparations[preparation].referenceQubit),density=prepared??embed(omega,TAU[preparation],shape);
  const audit=newAudit(),common={instrument:device,shape,density,operations,chi,omitPhases,coupling};
  const literal=execute({...common,route:'literal',audit}),native=execute({...common,route:'uninterrupted'});
  assert.equal(literal.length,native.length);
  const routes={maximumProbabilityDifference:0,maximumDensityDifference:0,recordsCompared:0,maximumRecordProbabilityDifference:0};
  let outside=0;
  literal.forEach((b,i)=>{
    const n=native[i];
    assert.deepEqual(b.outcomes,n.outcomes);
    assert.deepEqual(b.reads.map(r=>[r.sequence,r.setting,r.outcome,r.reason]),n.reads.map(r=>[r.sequence,r.setting,r.outcome,r.reason]));
    routes.maximumProbabilityDifference=Math.max(routes.maximumProbabilityDifference,Math.abs(b.probability-n.probability));
    routes.maximumDensityDifference=Math.max(routes.maximumDensityDifference,maxDifference(b.density,n.density));
    b.records=b.reads.map((r,k)=>[r.setting,r.outcome,r.probability*b.carries[k],r.conditionalProbability,r.reason]);
    b.records.forEach((r,k)=>{
      routes.recordsCompared++;
      routes.maximumRecordProbabilityDifference=Math.max(routes.maximumRecordProbabilityDifference,Math.abs(r[2]-n.reads[k].probability));
    });
    b.uninterrupted=n.probability;
    const rest=Float64Array.from(b.density);
    for(const [w,v] of stored)for(let a=0;a<2;a++)for(let x=0;x<shape.q;x++)for(let c=0;c<2;c++)for(let y=0;y<shape.q;y++){
      const k=2*((a*shape.R+w*shape.q+x)*shape.d+c*shape.R+v*shape.q+y);rest[k]=rest[k+1]=0;
    }
    outside=Math.max(outside,maxAbs(rest));
  });
  const totalWeight=literal.reduce((sum,b)=>sum+b.probability,0);
  assert.ok(Math.abs(totalWeight-1)<1e-12,'A complete panel has weight one.');
  assert.equal(outside,0,'A density has an entry outside the stored word blocks.');
  let withoutEnergy=null;
  if(reference){
    const plain=withoutAgreementEnergy(density,operations,shape);
    assert.equal(plain.branches.length,literal.length);
    withoutEnergy={maximumProbabilityDifference:0,maximumDensityDifference:0};
    plain.branches.forEach((p,i)=>{
      assert.deepEqual(p.journal.map(r=>[r.setting,r.outcome,r.reason]),literal[i].reads.map(r=>[r.setting,r.outcome,r.reason]));
      withoutEnergy.maximumProbabilityDifference=Math.max(withoutEnergy.maximumProbabilityDifference,Math.abs(p.probability-literal[i].probability));
      withoutEnergy.maximumDensityDifference=Math.max(withoutEnergy.maximumDensityDifference,maxDifference(p.density,literal[i].density));
    });
  }
  return {shape,branches:literal,totalWeight,routes,withoutEnergy,audit};
}
// The stored form of a terminal branch.
const storedBranch=(b,stored,shape)=>({outcomes:b.outcomes,probability:b.probability,uninterrupted:b.uninterrupted,
  exposure:b.exposure,carried:b.carried,journal:b.records,
  words:WORDS.map((_,w)=>blockTrace(blockOf(b.density,w,w,shape),shape)[0]),
  density:Object.fromEntries(stored.map(([w,v])=>[WORDS[w]+':'+WORDS[v],blockOf(b.density,w,v,shape)]))});

// Compares two complete laws branch by branch. Labels must be equal. Numbers are counted and the
// largest absolute difference is kept. A conditional probability or a carried weight that exists in
// one law alone is refused. The sensitivity control on an agreeing word passes over it, because its
// laws differ.
function compareLaws(A,B,shape,{tolerant=false}={}){
  const tally=()=>({count:0,maximum:0}),out={probability:tally(),words:tally(),density:tally(),journal:tally()};
  const note=(kind,x,y)=>{out[kind].count++;out[kind].maximum=Math.max(out[kind].maximum,Math.abs(x-y));};
  const both=(x,y)=>{
    if((x===null)===(y===null))return x!==null;
    assert.ok(tolerant,'A weight exists in one law alone.');return false;
  };
  assert.equal(A.length,B.length);
  A.forEach((a,i)=>{
    const b=B[i];
    assert.deepEqual(a.outcomes,b.outcomes);
    assert.deepEqual(a.records.map(r=>[r[0],r[1],r[4]]),b.records.map(r=>[r[0],r[1],r[4]]));
    assert.equal(a.exposure,b.exposure);
    note('probability',a.probability,b.probability);
    for(let w=0;w<4;w++)note('words',blockTrace(blockOf(a.density,w,w,shape),shape)[0],blockTrace(blockOf(b.density,w,w,shape),shape)[0]);
    for(let k=0;k<a.density.length;k++)note('density',a.density[k],b.density[k]);
    a.records.forEach((r,k)=>{
      note('journal',r[2],b.records[k][2]);
      if(both(r[3],b.records[k][3]))note('journal',r[3],b.records[k][3]);
    });
    a.carried.forEach((v,k)=>{if(both(v,b.carried[k]))note('journal',v,b.carried[k]);});
  });
  return out;
}
// What the instrument itself records: branch probabilities and the densities of pair and reference qubit.
function compareInstrumentLaws(runs){
  const out={count:0,maximum:0};
  for(const [x,y] of CHI_PAIRS){
    const A=runs[chiIndex(x)].branches,B=runs[chiIndex(y)].branches,shape=runs[0].shape;
    A.forEach((a,i)=>{
      assert.deepEqual(a.outcomes,B[i].outcomes);
      out.count++;out.maximum=Math.max(out.maximum,Math.abs(a.probability-B[i].probability));
      const p=withoutWord(a.density,shape),q=withoutWord(B[i].density,shape);
      out.count+=p.length;out.maximum=Math.max(out.maximum,maxDifference(p,q));
    });
  }
  return out;
}
const allFamilies=function*(){
  for(const [ensemble,{weights}] of Object.entries(PROTOCOL.ensembles))for(const preparation of Object.keys(PROTOCOL.preparations))
    for(const [tape,{operations}] of Object.entries(PROTOCOL.tapes))yield {ensemble,weights,preparation,tape,operations};
};
const panelId=(ensemble,preparation,tape,chi)=>[ensemble,preparation,tape,'chi'+chiLabel(chi)].join('.');

function recordedPanels(){
  const panels=[],families=[],live=new Map(),audit=newAudit();
  const routes={maximumProbabilityDifference:0,maximumDensityDifference:0,recordsCompared:0,maximumRecordProbabilityDifference:0};
  const energyFree={panels:0,maximumProbabilityDifference:0,maximumDensityDifference:0};
  for(const {ensemble,weights,preparation,tape,operations} of allFamilies()){
    const omega=recordedWord(weights),stored=recordedBlocks(weights);
    const runs=PROTOCOL.chi.map(chi=>runPanel({omega,stored,preparation,operations,chi}));
    runs.forEach((run,i)=>{
      const chi=PROTOCOL.chi[i],id=panelId(ensemble,preparation,tape,chi);
      mergeAudit(audit,run.audit);energyFree.panels++;routes.recordsCompared+=run.routes.recordsCompared;
      for(const key of ['maximumProbabilityDifference','maximumDensityDifference']){
        routes[key]=Math.max(routes[key],run.routes[key]);energyFree[key]=Math.max(energyFree[key],run.withoutEnergy[key]);
      }
      routes.maximumRecordProbabilityDifference=Math.max(routes.maximumRecordProbabilityDifference,run.routes.maximumRecordProbabilityDifference);
      live.set(id,run);
      panels.push({id,ensemble,reference:PROTOCOL.preparations[preparation].reference,preparation,tape,chi,
        referenceDimension:run.shape.R,arithmetic:run.shape.R>=8?'WASM kernel':'JavaScript',
        totalWeight:run.totalWeight,terminalBranches:run.branches.length,
        zeroWeightBranches:run.branches.filter(b=>b.probability<=PROTOCOL.zeroWeight).length,
        refusalBranches:run.branches.filter(b=>b.outcomes.includes('refused')).length,
        routes:run.routes,withoutAgreementEnergy:run.withoutEnergy,
        branches:run.branches.map(b=>storedBranch(b,stored,run.shape))});
    });
    families.push({ensemble,preparation,tape,
      pairs:CHI_PAIRS.map(([x,y])=>({chi:[x,y],...compareLaws(runs[chiIndex(x)].branches,runs[chiIndex(y)].branches,runs[0].shape)}))});
  }
  const tallyOf=members=>Object.fromEntries(KINDS.map(kind=>[kind,{
    count:members.reduce((sum,f)=>sum+f.pairs.reduce((s,p)=>s+p[kind].count,0),0),
    maximum:Math.max(...members.flatMap(f=>f.pairs.map(p=>p[kind].maximum)))}]));
  const grouped=key=>[...new Set(families.map(f=>f[key]))].map(name=>{
    const members=families.filter(f=>f[key]===name);
    return {[key]:name,families:members.length,...tallyOf(members)};
  });
  const comparisons={families:families.length,pairsPerFamily:CHI_PAIRS,...tallyOf(families),
    statement:'For a fixed ensemble, preparation and tape the three values of chi are compared in pairs. probability counts the terminal branch probabilities, words the joint probabilities of a word and an outcome word, density the real numbers of the complete density arrays and journal the recorded probabilities and carried weights.',
    byTape:grouped('tape'),byPreparation:grouped('preparation'),byEnsemble:grouped('ensemble'),byFamily:families};
  return {panels,comparisons,live,audit,routes,energyFree};
}

// ---------- E. Checks of the layout, the runtime tree and the two backends ------------------------
function layoutCheck(){
  const pair=[.7,0,.2,-.1,.2,.1,.3,0];
  const mul2=(a,b)=>{const o=new Array(8).fill(0);
    for(let r=0;r<2;r++)for(let c=0;c<2;c++)for(let k=0;k<2;k++){
      const p=cmul([a[2*(2*r+k)],a[2*(2*r+k)+1]],[b[2*(2*k+c)],b[2*(2*k+c)+1]]);o[2*(2*r+c)]+=p[0];o[2*(2*r+c)+1]+=p[1];}
    return o;};
  const dagger=a=>{const o=new Array(8);for(let r=0;r<2;r++)for(let c=0;c<2;c++){o[2*(2*r+c)]=a[2*(2*c+r)];o[2*(2*r+c)+1]=-a[2*(2*c+r)+1];}return o;};
  const sandwich=K=>mul2(mul2(K,pair),dagger(K)),minus=q=>I2.map((v,i)=>v-q[i]);
  // I + (exp(-i theta) - 1) q, the phase operator of the runtime.
  const turn=(q,theta)=>I2.map((v,i)=>i%2?v+(Math.cos(theta)-1)*q[i]-Math.sin(theta)*q[i-1]:v+(Math.cos(theta)-1)*q[i]+Math.sin(theta)*q[i+1]);
  let cases=0,maximumDeviation=0,wrongOrderDeviation=Infinity,kernelDifference=0;
  for(const Rdim of [4,8]){
    // A fixed positive reference density with unequal entries: A A* / trace.
    const A=Array.from({length:Rdim},(_,j)=>Array.from({length:Rdim},(_,k)=>[(1+(3*j+5*k)%7)/10,((2*j+k)%5-2)/10]));
    const ref=new Array(2*Rdim*Rdim).fill(0);let norm=0;
    for(let u=0;u<Rdim;u++)for(let v=0;v<Rdim;v++)for(let k=0;k<Rdim;k++){
      const p=cmul(A[u][k],cconj(A[v][k]));ref[2*(u*Rdim+v)]+=p[0];ref[2*(u*Rdim+v)+1]+=p[1];}
    for(let u=0;u<Rdim;u++)norm+=ref[2*(u*Rdim+u)];
    const d=2*Rdim,kron=(left,order)=>{ // order 'pair' puts the pair index first, as the runtime does
      const out=new Float64Array(2*d*d);
      for(let a=0;a<2;a++)for(let b=0;b<2;b++)for(let u=0;u<Rdim;u++)for(let v=0;v<Rdim;v++){
        const p=cmul([left[2*(2*a+b)],left[2*(2*a+b)+1]],[ref[2*(u*Rdim+v)]/norm,ref[2*(u*Rdim+v)+1]/norm]);
        const k=order==='pair'?2*((a*Rdim+u)*d+b*Rdim+v):2*((u*2+a)*d+v*2+b);out[k]=p[0];out[k+1]=p[1];
      }
      return out;
    };
    const state=instrument.prepare(kron(pair,'pair'),{referenceDim:Rdim});
    const check=(actual,K)=>{
      cases++;maximumDeviation=Math.max(maximumDeviation,maxDifference(actual,kron(K?sandwich(K):new Array(8).fill(0),'pair')));
      if(!K)return;
      wrongOrderDeviation=Math.min(wrongOrderDeviation,maxDifference(actual,kron(sandwich(K),'reference')));
      kernelDifference=Math.max(kernelDifference,maxDifference(actual,applyPairJS(K,state.density,Rdim)));
    };
    for(const [setting,q] of [['flux',P2],['phase',E2]]){
      const admitted=instrument.read(state,setting),refused=instrument.read(state,setting,{admitted:false,reason:'layout check'});
      check(admitted[0].state.density,q);check(admitted[1].state.density,minus(q));check(admitted[2].state.density,null);
      check(refused[0].state.density,null);check(refused[1].state.density,null);check(refused[2].state.density,I2);
      check(instrument.phase(state,setting,.9).density,turn(q,.9));
    }
    check(instrument.phaseSequence(state,[{setting:'flux',theta:.4},{setting:'phase',theta:1.3}]).density,mul2(turn(E2,1.3),turn(P2,.4)));
    check(instrument.swap(state).density,X2);
  }
  assert.ok(maximumDeviation<1e-14&&wrongOrderDeviation>1e-3&&kernelDifference<1e-14);
  // The two harness operations agree on a diagonal operator.
  const shape=shapeOf(2),rho=embed(COHERENT_WORD,TAU.bell,shape),phi=sectorPhases(1,T1);
  const harness=maxDifference(applySectorPhases(rho,phi,shape),applyWordOperator(rho,diagonal4(phi),shape));
  assert.ok(harness<1e-15);
  return {cases,maximumDeviation,wrongOrderDeviation,kernelAgainstJavaScriptDifference:kernelDifference,harnessOperationsDifference:harness,
    bellReferenceLayout:'equal to the density that runUnifiedProtocol prepares for bell_reference',
    statement:'Each instrument operation on a product of a pair density and a reference density of dimension 4 or 8 is compared with the operation on the pair density alone. The instrument acts on the first index of a row and leaves the reference index in place. wrongOrderDeviation is the smallest deviation that the opposite order would give.'};
}
// The runtime's own tree: the strict preparation without a word register.
function runtimeTree(live){
  const tree=completeTree(instrument);let maximum=0,panels=0;
  for(const [id,run] of live)if(id.includes('.strict.tree.')){
    panels++;
    assert.deepEqual(run.branches.map(b=>b.outcomes),tree.allBranches.map(b=>b.outcomes));
    run.branches.forEach((b,i)=>maximum=Math.max(maximum,Math.abs(b.probability-tree.allBranches[i].probability)));
    maximum=Math.max(maximum,maxDifference(withoutWord(sumDensities(run.branches.map(b=>b.density)),run.shape),tree.reference));
  }
  return {panels,branches:tree.allBranches.length,maximumDifference:maximum,
    statement:'The tree tape on the strict preparation is compared with completeTree of the runtime: the 27 outcome words, their probabilities and the summed density of the pair.'};
}
// Each backend alone: the JavaScript implementation and the WASM kernel.
function backendCheck(live){
  const out={};
  for(const name of ['js','wasm']){
    const device=makeInstrument(name);let maximum=0,count=0;
    assert.equal(device.backend.name,name);
    for(const {ensemble,weights,preparation,tape,operations} of allFamilies()){
      const run=runPanel({omega:recordedWord(weights),stored:recordedBlocks(weights),preparation,operations,chi:1,device,reference:false});
      const base=live.get(panelId(ensemble,preparation,tape,1));
      run.branches.forEach((b,i)=>{maximum=Math.max(maximum,Math.abs(b.probability-base.branches[i].probability),maxDifference(b.density,base.branches[i].density));count++;});
    }
    out[name]={branches:count,maximumDifference:maximum};
  }
  return {...out,statement:'Every panel at chi = +1 is run again on the JavaScript implementation alone and on the WASM kernel alone and compared with the automatic choice, which uses JavaScript for reference dimension 4 and the kernel for reference dimension 8.'};
}

// ---------- F. Controls ------------------------------------------------------------------------
// Control 1: the word is not recorded.
function coherentControl({omitPhases=false}={}){
  const preparations=['strict','bell'],law=(signal)=>[(1+signal)/2,(1-signal)/2,0];
  const seenBy=run=>{
    const total=sumDensities(run.branches.map(b=>b.density));
    return {total,coherence:blockTrace(blockOf(total,0,1,run.shape),run.shape),
      interferometric:readWord(total,'interferometric',run.shape),quadrature:readWord(total,'quadrature',run.shape)};
  };
  const singleExposure=[];
  for(const preparation of preparations)for(const t of PROTOCOL.exposures){
    const operations=[X(t),...PROTOCOL.tapes.tree.operations.filter(c=>c.op==='read')];
    const runs=PROTOCOL.chi.map(chi=>runPanel({omega:COHERENT_WORD,stored:COHERENT_BLOCKS,preparation,operations,chi,omitPhases}));
    const seen=runs.map(seenBy),zero=seen[chiIndex(0)],shape=runs[0].shape;
    singleExposure.push({preparation,exposure:t,terminalBranches:runs[0].branches.length,instrumentRecordLaw:compareInstrumentLaws(runs),
      rows:runs.map((run,i)=>{
        const chi=PROTOCOL.chi[i],s=seen[i],angle=chi*t,phase=[Math.cos(angle),-Math.sin(angle)];
        const offDiagonal=blockOf(s.total,0,1,shape),base=blockOf(zero.total,0,1,shape);
        let blockDeviation=0,diagonalDifference=0;
        for(let k=0;k<base.length;k+=2){
          const e=cmul(phase,[base[k],base[k+1]]);
          blockDeviation=Math.max(blockDeviation,Math.abs(offDiagonal[k]-e[0]),Math.abs(offDiagonal[k+1]-e[1]));
        }
        for(const w of [0,1])diagonalDifference=Math.max(diagonalDifference,maxDifference(blockOf(s.total,w,w,shape),blockOf(zero.total,w,w,shape)));
        return {chi,probabilities:run.branches.map(b=>b.probability),
          coherence:{measured:s.coherence,expected:[phase[0]/2,phase[1]/2]},
          shiftFromChiZero:{measured:Math.hypot(s.coherence[0]-zero.coherence[0],s.coherence[1]-zero.coherence[1]),
            expected:Math.hypot(1-phase[0],phase[1])/2},
          offDiagonalBlockDeviation:blockDeviation,diagonalBlockDifference:diagonalDifference,
          interferometric:{measured:s.interferometric,expected:law(Math.cos(angle))},
          quadrature:{measured:s.quadrature,expected:law(Math.sin(angle))}};
      })});
  }
  // The five tapes of the panels on the unrecorded word: every booked exposure must leave its phase.
  const tapes=[];
  for(const preparation of preparations)for(const [tape,{operations}] of Object.entries(PROTOCOL.tapes)){
    const runs=PROTOCOL.chi.map(chi=>runPanel({omega:COHERENT_WORD,stored:COHERENT_BLOCKS,preparation,operations,chi,omitPhases}));
    tapes.push({preparation,tape,bookedExposures:[...new Set(runs[0].branches.map(b=>b.exposure))].sort((a,b)=>a-b),
      instrumentRecordLaw:compareInstrumentLaws(runs),
      rows:runs.map((run,i)=>{
        const chi=PROTOCOL.chi[i],s=seenBy(run);let deviation=0;
        const expected={interferometric:[0,0,0],quadrature:[0,0,0]};
        for(const b of run.branches){
          const angle=chi*b.exposure,c=blockTrace(blockOf(b.density,0,1,run.shape),run.shape);
          deviation=Math.max(deviation,Math.abs(c[0]-b.probability*Math.cos(angle)/2),Math.abs(c[1]+b.probability*Math.sin(angle)/2));
          law(Math.cos(angle)).forEach((v,k)=>expected.interferometric[k]+=b.probability*v);
          law(Math.sin(angle)).forEach((v,k)=>expected.quadrature[k]+=b.probability*v);
        }
        return {chi,branchesChecked:run.branches.length,branchCoherenceDeviation:deviation,
          interferometric:{measured:s.interferometric,expected:expected.interferometric},
          quadrature:{measured:s.quadrature,expected:expected.quadrature}};
      })});
  }
  // Two words of equal agreement in superposition. The exposure multiplies their shared block by one,
  // so the complete density of every terminal branch is the same for every chi.
  const equalAgreement=[];
  for(const [i,j] of [[0,3],[1,2]])for(const [tape,{operations}] of Object.entries(PROTOCOL.tapes)){
    const runs=PROTOCOL.chi.map(chi=>runPanel({omega:coherentWord(i,j),stored:coherentBlocks(i,j),preparation:'strict',operations,chi,omitPhases}));
    const shape=runs[0].shape,completeDensity={count:0,maximum:0};
    for(const [x,y] of CHI_PAIRS)runs[chiIndex(x)].branches.forEach((a,k)=>{
      const b=runs[chiIndex(y)].branches[k];
      assert.deepEqual(a.outcomes,b.outcomes);
      completeDensity.count+=a.density.length;completeDensity.maximum=Math.max(completeDensity.maximum,maxDifference(a.density,b.density));
    });
    equalAgreement.push({words:[WORDS[i],WORDS[j]],tape,terminalBranches:runs[0].branches.length,completeDensity,
      coherence:runs.map((run,k)=>({chi:PROTOCOL.chi[k],
        measured:blockTrace(blockOf(sumDensities(run.branches.map(b=>b.density)),i,j,shape),shape),expected:[.5,0]}))});
  }
  return {
    wordPreparation:'The word register starts in (|00> + |01>)/sqrt(2) with the pair preparation in both words. The word is not recorded.',
    declaredReaders:{interferometric:DECLARED_READERS.interferometric,quadrature:DECLARED_READERS.quadrature},
    readings:'coherence is the entry of the word density between 00 and 01 after the tape, summed over all branches. instrumentRecordLaw compares, across chi, every branch probability and every branch density of pair and reference qubit. equalAgreement prepares (|00> + |11>)/sqrt(2) and (|01> + |10>)/sqrt(2) on the strict preparation. Its completeDensity compares, across chi, the complete density of every terminal branch, the blocks between the two words included, and its coherence is the entry of the word density between the two words.',
    singleExposure,tapes,equalAgreement};
}
function acceptCoherent(control){
  const tight=1e-12,close=(a,b,what)=>a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<tight,what+': '+v+' against '+b[i]));
  for(const row of control.singleExposure){
    assert.ok(row.instrumentRecordLaw.maximum<tight,'The instrument record law of the coherent control depends on chi.');
    for(const r of row.rows){
      close(r.coherence.measured,r.coherence.expected,'coherence');
      close([r.shiftFromChiZero.measured],[r.shiftFromChiZero.expected],'coherence shift');
      assert.ok(r.offDiagonalBlockDeviation<tight&&r.diagonalBlockDifference<tight);
      close(r.interferometric.measured,r.interferometric.expected,'interferometric reader');
      close(r.quadrature.measured,r.quadrature.expected,'quadrature reader');
    }
    // The control responds: chi = 0 and chi = +1 differ in the interferometric reader.
    const hit=chi=>row.rows.find(r=>r.chi===chi).interferometric.measured[0];
    assert.ok(Math.abs(hit(0)-hit(1))>1e-2,'The coherent control did not respond.');
  }
  for(const row of control.tapes){
    assert.ok(row.instrumentRecordLaw.maximum<tight);
    for(const r of row.rows){
      assert.ok(r.branchCoherenceDeviation<tight,'A booked exposure left no phase.');
      close(r.interferometric.measured,r.interferometric.expected,'interferometric reader on a tape');
      close(r.quadrature.measured,r.quadrature.expected,'quadrature reader on a tape');
    }
    const hit=chi=>row.rows.find(r=>r.chi===chi).quadrature.measured[0];
    assert.ok(Math.abs(hit(-1)-hit(1))>1e-2,'The coherent control on a tape did not respond.');
  }
  // Coherence between two words of equal agreement is present and shows no chi.
  for(const row of control.equalAgreement){
    assert.ok(row.completeDensity.maximum<tight,'A superposition of two words of equal agreement depends on chi.');
    for(const r of row.coherence)close(r.measured,r.expected,'coherence between two words of equal agreement');
  }
}

// Control 3: one operation that leaves the word sectors.
const MIXING_ARMS={
  none:{first:false,second:false,title:'no mixing'},
  before:{first:true,second:false,title:'the mixing once, before the second exposure'},
  both:{first:true,second:true,title:'the mixing before and after the second exposure'}};
// The arms whose word reader must depend on chi: the exposure lies between two operations that
// leave the word sectors, and the ensemble distinguishes the words 00 and 01.
const mixingDepends=(ensemble,arm,reader)=>ensemble!=='p0'&&
  (arm==='before'?['interferometric','quadrature']:arm==='both'?['signs','quadrature']:[]).includes(reader);
function mixingControl(){
  const tapeOf=({first,second})=>[X(T1),R('flux'),...(first?[MIX]:[]),X(T2),...(second?[MIX]:[]),R('phase')],rows=[];
  // After the mixing the words 00 and 01 share blocks.
  const stored=[[0,0],[0,1],[1,0],[1,1],[2,2],[3,3]];
  for(const ensemble of ['w00','p1','p0'])for(const arm of Object.keys(MIXING_ARMS))for(const reader of ['none','signs','interferometric','quadrature']){
    const weights=PROTOCOL.ensembles[ensemble].weights,omega=recordedWord(weights);
    const laws=PROTOCOL.chi.map(chi=>{
      const run=runPanel({omega,stored,preparation:'strict',operations:tapeOf(MIXING_ARMS[arm]),chi,reference:arm==='none'});
      const joint=run.branches.map(b=>reader==='none'?[b.probability]:readWord(b.density,reader,run.shape));
      return {joint,marginal:joint[0].map((_,k)=>joint.reduce((sum,row)=>sum+row[k],0)),instrument:run.branches.map(b=>b.probability)};
    });
    let joint=0,marginal=0,count=0,instrumentMaximum=0;
    for(const [x,y] of CHI_PAIRS){
      const a=laws[chiIndex(x)],b=laws[chiIndex(y)];
      a.joint.forEach((row,i)=>row.forEach((v,k)=>{count++;joint=Math.max(joint,Math.abs(v-b.joint[i][k]));}));
      a.marginal.forEach((v,k)=>marginal=Math.max(marginal,Math.abs(v-b.marginal[k])));
      a.instrument.forEach((v,i)=>instrumentMaximum=Math.max(instrumentMaximum,Math.abs(v-b.instrument[i])));
    }
    // Expected law of the word reader, from the weights of the words 00 and 01 and the exposure 1.1.
    const p=weights.map(fraction),span=p[0]+p[1],bias=p[0]-p[1],outside=p[2]+p[3];
    const expected=PROTOCOL.chi.map(chi=>{
      const cos=bias*Math.cos(chi*T2),sin=bias*Math.sin(chi*T2);
      if(reader==='none')return [1];
      if(arm==='none')return reader==='signs'?p:[span/2,span/2,outside];
      if(arm==='before')return reader==='signs'?[span/2,span/2,p[2],p[3]]
        :reader==='interferometric'?[(span+cos)/2,(span-cos)/2,outside]:[(span+sin)/2,(span-sin)/2,outside];
      return reader==='signs'?[(span+cos)/2,(span-cos)/2,p[2],p[3]]
        :reader==='interferometric'?[span/2,span/2,outside]:[(span-sin)/2,(span+sin)/2,outside];
    });
    rows.push({ensemble,mixing:arm,wordReader:reader,comparisons:count,maximumDifferenceAcrossChi:joint,
      maximumReaderLawDifferenceAcrossChi:marginal,instrumentOutcomesMaximumDifference:instrumentMaximum,dependsOnChi:joint>1e-9,
      wordReaderLaw:PROTOCOL.chi.map((chi,i)=>({chi,measured:laws[i].marginal,expected:expected[i]})),
      maximumDeviationFromExpected:Math.max(...laws.flatMap((l,i)=>l.marginal.map((v,k)=>Math.abs(v-expected[i][k]))))});
  }
  return {
    operation:'Declared apparatus outside the instrument menu: the real rotation of the word register that sends 00 to (|00> + |01>)/sqrt(2) and 01 to (|00> - |01>)/sqrt(2) and leaves 10 and 11 in place. It is its own inverse. It does not preserve the word sectors.',
    arms:Object.fromEntries(Object.entries(MIXING_ARMS).map(([arm,{title}])=>[arm,title])),
    tape:'exposure 0.37, read flux, the mixing in the arms before and both, exposure 1.1, the mixing again in the arm both, read phase, then the word reader on every terminal branch. The pair preparation is strict without a reference qubit.',
    readers:DECLARED_READERS,
    law:'maximumDifferenceAcrossChi compares the joint probability of the outcome word of the instrument and the outcome of the word reader, over all branches and outcomes. maximumReaderLawDifferenceAcrossChi compares the law of the word reader alone. instrumentOutcomesMaximumDifference compares the branch probabilities of the instrument without a word reader.',
    rows};
}
function acceptMixing(control){
  for(const row of control.rows){
    const expected=mixingDepends(row.ensemble,row.mixing,row.wordReader);
    assert.equal(row.dependsOnChi,expected,'Mixing control '+row.ensemble+' '+row.mixing+' '+row.wordReader);
    assert.ok(row.maximumDeviationFromExpected<1e-12&&row.instrumentOutcomesMaximumDifference<1e-12);
    if(expected)assert.ok(row.maximumReaderLawDifferenceAcrossChi>1e-2);
    else assert.ok(row.maximumDifferenceAcrossChi<1e-12);
  }
}

// Control 4: sensitivity of the comparison. An agreement-dependent operation that is no scalar in a sector.
function sensitivityControl(){
  const rows=[];
  for(const ensemble of ['w00','w01','w10','w11'])for(const [tape,{operations}] of Object.entries(PROTOCOL.tapes)){
    const weights=PROTOCOL.ensembles[ensemble].weights,coupling=AGREE[weights.indexOf('1')];
    const runs=PROTOCOL.chi.map(chi=>runPanel({omega:recordedWord(weights),stored:recordedBlocks(weights),preparation:'strict',operations,chi,reference:false,coupling}));
    // A disagreeing word is turned by the angle zero, so its three laws must hold the same weights.
    // An agreeing word may have a weight for one chi alone, because its laws differ.
    const pairs=CHI_PAIRS.map(([x,y])=>compareLaws(runs[chiIndex(x)].branches,runs[chiIndex(y)].branches,runs[0].shape,{tolerant:coupling===1}));
    const row={ensemble,agreement:coupling,tape,comparisons:pairs.reduce((sum,p)=>sum+p.probability.count+p.density.count,0),
      maximumProbabilityDifferenceAcrossChi:Math.max(...pairs.map(p=>p.probability.maximum)),
      maximumDensityDifferenceAcrossChi:Math.max(...pairs.map(p=>p.density.maximum))};
    row.responds=row.maximumProbabilityDifferenceAcrossChi>1e-9;
    // Closed form on the tree tape: the first two reads both hit with probability (1 + cos(chi c t2))/4.
    if(tape==='tree')row.firstTwoHits=PROTOCOL.chi.map((chi,i)=>({chi,
      measured:runs[i].branches.filter(b=>b.outcomes[0]===0&&b.outcomes[1]===0).reduce((sum,b)=>sum+b.probability,0),
      expected:(1+Math.cos(chi*coupling*T2))/4}));
    rows.push(row);
  }
  return {
    operation:'At every booked exposure t the pair code of the sharp word is also turned by two phase commands of the instrument, on the phase setting and then on the flux setting, each by the angle chi t c(w). This stands for an agreement-dependent energy that acts on the pair code inside a sector. It is no scalar in a sector and lies outside the hypothesis of the result.',
    purpose:'The comparison of the panels is run on a signal that the instrument menu can read. The pair preparation is strict without a reference qubit.',
    rows};
}
function acceptSensitivity(control){
  for(const row of control.rows){
    assert.equal(row.responds,row.agreement===1,'Sensitivity control '+row.ensemble+' '+row.tape);
    if(row.agreement===1)assert.ok(row.maximumProbabilityDifferenceAcrossChi>1e-2);
    else assert.ok(row.maximumProbabilityDifferenceAcrossChi<1e-12&&row.maximumDensityDifferenceAcrossChi<1e-12);
    for(const r of row.firstTwoHits??[])assert.ok(Math.abs(r.measured-r.expected)<1e-12);
  }
}

// Control 5: exposures whose computed multiplier inside a sector differs from one in the last place.
function roundingControl(){
  const exposures=[0.36,1.12,2.5],swap=new Map(PROTOCOL.exposures.map((t,i)=>[t,exposures[i]]));
  const moved=operations=>operations.map(c=>c.op!=='exposure'?c:typeof c.t==='number'?X(swap.get(c.t))
    :X({read:c.t.read,cases:Object.fromEntries(Object.entries(c.t.cases).map(([k,t])=>[k,swap.get(t)]))}));
  const audit=newAudit(),tally={probability:{count:0,maximum:0},density:{count:0,maximum:0}};
  for(const ensemble of ['p0','p1','w00'])for(const preparation of Object.keys(PROTOCOL.preparations))for(const {operations} of Object.values(PROTOCOL.tapes)){
    const weights=PROTOCOL.ensembles[ensemble].weights;
    const runs=PROTOCOL.chi.map(chi=>runPanel({omega:recordedWord(weights),stored:recordedBlocks(weights),preparation,operations:moved(operations),chi}));
    runs.forEach(run=>mergeAudit(audit,run.audit));
    for(const [x,y] of CHI_PAIRS){
      const c=compareLaws(runs[chiIndex(x)].branches,runs[chiIndex(y)].branches,runs[0].shape);
      for(const kind of ['probability','density']){tally[kind].count+=c[kind].count;tally[kind].maximum=Math.max(tally[kind].maximum,c[kind].maximum);}
    }
  }
  return {exposures,ensembles:['p0','p1','w00'],
    statement:'The five tapes with the exposures 0.37, 1.1 and pi replaced by 0.36, 1.12 and 2.5, on three ensembles and all three preparations. For these exposures the computed product phi(w) conj(phi(w)) differs from one in the last place.',
    ...multiplierReport(audit),
    probability:tally.probability,density:tally.density};
}

// Control 6: a pair preparation matched to the signs. The pair holds the flux preparation in the
// words of equal signs and the strict preparation in the words of different signs. The density is
// block diagonal in the word, so the hypothesis of the result holds, and the outcome word of the
// reading owner depends on the agreement of the signs.
const MATCHED=w=>AGREE[w]?'flux0':'strict';
function matchedControl(live){
  const shape=shapeOf(1),stored=WORDS.map((_,w)=>[w,w]),rows=[];
  for(const ensemble of ['p0','p1'])for(const [tape,{operations}] of Object.entries(PROTOCOL.tapes)){
    const weights=PROTOCOL.ensembles[ensemble].weights.map(fraction),prepared=new Float64Array(2*shape.d*shape.d);
    WORDS.forEach((_,w)=>{
      const sharp=ZERO4();sharp[w][w]=[weights[w],0];
      embed(sharp,TAU[MATCHED(w)],shape).forEach((v,i)=>prepared[i]+=v);
    });
    const runs=PROTOCOL.chi.map(chi=>runPanel({prepared,stored,preparation:'strict',operations,chi}));
    const acrossChi=Object.fromEntries(KINDS.map(kind=>[kind,{count:0,maximum:0}]));
    for(const [x,y] of CHI_PAIRS){
      const c=compareLaws(runs[chiIndex(x)].branches,runs[chiIndex(y)].branches,shape);
      for(const kind of KINDS){acrossChi[kind].count+=c[kind].count;acrossChi[kind].maximum=Math.max(acrossChi[kind].maximum,c[kind].maximum);}
    }
    // The joint probability of an outcome word and the word w is the weight of w times the
    // probability of that outcome word in the panel of the sharp word w on its own preparation.
    const mixture={count:0,maximum:0};
    const laws=runs.map((run,i)=>({chi:PROTOCOL.chi[i],branches:run.branches.map((b,k)=>{
      const words=WORDS.map((_,w)=>blockTrace(blockOf(b.density,w,w,shape),shape)[0]);
      WORDS.forEach((word,w)=>{
        const sharp=live.get(panelId('w'+word,MATCHED(w),tape,PROTOCOL.chi[i])).branches[k];
        assert.deepEqual(sharp.outcomes,b.outcomes);
        mixture.count++;mixture.maximum=Math.max(mixture.maximum,Math.abs(words[w]-weights[w]*sharp.probability));
      });
      return {outcomes:b.outcomes,probability:b.probability,words};
    })}));
    // The law of the outcome word for equal signs and for different signs.
    const given=agreement=>{
      const members=WORDS.map((_,w)=>w).filter(w=>AGREE[w]===agreement),weight=members.reduce((sum,w)=>sum+weights[w],0);
      return laws[chiIndex(0)].branches.map(b=>members.reduce((sum,w)=>sum+b.words[w],0)/weight);
    };
    const equal=given(1),different=given(0);
    rows.push({ensemble,tape,terminalBranches:runs[0].branches.length,acrossChi,mixtureOfSharpWordPanels:mixture,
      largestRouteDifference:Math.max(...runs.flatMap(run=>[run.routes.maximumProbabilityDifference,run.routes.maximumDensityDifference])),
      largestDifferenceFromTapeWithoutExposures:Math.max(...runs.flatMap(run=>[run.withoutEnergy.maximumProbabilityDifference,run.withoutEnergy.maximumDensityDifference])),
      outcomeLawDistance:{measured:equal.reduce((sum,p,k)=>sum+Math.abs(p-different[k]),0)/2,expected:.5},
      laws});
  }
  return {
    preparation:'The pair holds the flux preparation of instrument.fluxPreparation(0) in the words 00 and 11 and the strict preparation of instrument.strict() in the words 01 and 10, without a reference qubit. The word is recorded: the density is block diagonal in the word.',
    readings:'acrossChi compares the three values of chi in pairs, as the panels do. mixtureOfSharpWordPanels compares the joint probability of an outcome word and a word w with the weight of w times the probability of that outcome word in the panel of the sharp word w on its own preparation. outcomeLawDistance is half the sum, over all outcome words, of the absolute difference between the law of the outcome word for equal signs and its law for different signs. Every tape starts its pair operations with an admitted flux read, which hits with certainty on the flux preparation and with probability 1/2 on the strict preparation, so the distance is 1/2. laws lists every terminal branch with its probability and its joint probability with each word.',
    rows};
}
function acceptMatched(control){
  assert.equal(control.rows.length,2*Object.keys(PROTOCOL.tapes).length);
  for(const row of control.rows){
    for(const kind of KINDS)assert.ok(row.acrossChi[kind].maximum<1e-12,'The matched control depends on chi.');
    assert.ok(row.mixtureOfSharpWordPanels.maximum<1e-12&&row.largestRouteDifference<1e-12&&row.largestDifferenceFromTapeWithoutExposures<1e-12);
    assert.ok(Math.abs(row.outcomeLawDistance.measured-row.outcomeLawDistance.expected)<1e-12,'The outcome word of the matched control has another dependence on the agreement.');
  }
}

// Control 2: energy bookkeeping on declared tables, exact rationals.
function energyBookkeeping(){
  const gcd=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a;};
  const Q=(n,d=1n)=>{n=BigInt(n);d=BigInt(d);if(d<0n){n=-n;d=-d;}const g=gcd(n,d)||1n;return {n:n/g,d:d/g};};
  const parse=text=>{const [n,d='1']=String(text).split('/');return Q(n,d);};
  const add=(a,b)=>Q(a.n*b.d+b.n*a.d,a.d*b.d),sub=(a,b)=>add(a,Q(-b.n,b.d)),mul=(a,b)=>Q(a.n*b.n,a.d*b.d);
  const show=a=>a.d===1n?String(a.n):a.n+'/'+a.d,equal=(a,b)=>a.n===b.n&&a.d===b.d;
  const mean=(weights,table)=>weights.reduce((sum,p,i)=>add(sum,mul(parse(p),table[i])),Q(0));
  const p0=PROTOCOL.ensembles.p0.weights,p1=PROTOCOL.ensembles.p1.weights;
  const additive=(hA,hB)=>[0,1,2,3].map(i=>add(parse(hA[i>>1]),parse(hB[i&1])));
  const tables={
    zero:['0','0','0','0'].map(parse),
    additive:additive(['1/3','-2/5'],['7/4','1/6']),
    interacting:['2/7','-1/3','5/11','3/2'].map(parse),
    additive_and_agreement:additive(['-5/2','4/9'],['1/8','-3/7']).map((v,i)=>add(v,mul(parse('5/9'),Q(AGREE[i]))))};
  const strokes=table=>({W1:sub(table[0],table[1]),W2:sub(table[3],table[2])});
  const allowances={e1:parse('1/50'),e2:parse('1/40'),e0:parse('1/100')},eighth=Q(1,8),half=Q(1,2);
  const propagated=mul(add(add(allowances.e1,allowances.e2),allowances.e0),eighth);
  const rows=[];
  for(const [name,H0] of Object.entries(tables)){
    const base=strokes(H0),D0=add(base.W1,base.W2),contrast0=sub(mean(p1,H0),mean(p0,H0));
    assert.ok(equal(contrast0,mul(D0,eighth)));
    for(const chi of PROTOCOL.chi){
      const table=H0.map((v,i)=>add(v,mul(Q(chi),Q(AGREE[i])))),{W1,W2}=strokes(table);
      const contrast=sub(mean(p1,table),mean(p0,table)),additional=sub(contrast,contrast0);
      const estimate=mul(sub(add(W1,W2),D0),half),estimatedContrast=mul(sub(add(W1,W2),D0),eighth);
      assert.ok(equal(additional,Q(chi,4))&&equal(estimate,Q(chi))&&equal(estimatedContrast,additional));
      // The worst case over the eight sign choices of the three allowances.
      let worst=Q(0);
      for(let signs=0;signs<8;signs++){
        const s=k=>Q(signs>>k&1?1:-1);
        const shifted=mul(sub(add(add(W1,mul(s(0),allowances.e1)),add(W2,mul(s(1),allowances.e2))),add(D0,mul(s(2),allowances.e0))),eighth);
        const error=sub(shifted,estimatedContrast),size=error.n<0n?Q(-error.n,error.d):error;
        if(size.n*worst.d>worst.n*size.d)worst=size;
      }
      assert.ok(equal(worst,propagated));
      rows.push({table:name,chi,energies:table.map(show),meanIndependent:show(mean(p0,table)),meanAgreeing:show(mean(p1,table)),
        ensembleContrast:show(contrast),additionalContrast:show(additional),W1:show(W1),W2:show(W2),D0:show(D0),
        chiFromStrokes:show(estimate),additionalContrastFromStrokes:show(estimatedContrast),worstCaseAllowance:show(worst)});
    }
  }
  // An additive one-collar part of H_0 cancels in W1 + W2.
  const cancellation=[];
  for(const [name,H0] of Object.entries(tables))for(const [hA,hB] of [[['1/3','-2/5'],['7/4','1/6']],[['-11/7','9/2'],['0','13/3']]]){
    const part=additive(hA,hB),a=strokes(H0),b=strokes(H0.map((v,i)=>add(v,part[i]))),alone=strokes(part);
    assert.ok(equal(add(a.W1,a.W2),add(b.W1,b.W2))&&equal(add(alone.W1,alone.W2),Q(0)));
    cancellation.push({table:name,hA,hB,strokeSumWithoutPart:show(add(a.W1,a.W2)),strokeSumWithPart:show(add(b.W1,b.W2)),
      strokeSumOfPartAlone:show(add(alone.W1,alone.W2))});
  }
  return {
    statement:'Identities on declared energy tables in exact rationals. They show which work readings would fix chi. No native work reading is taken.',
    strokes:'W1 = E(00) - E(01) is the work of the reversible stroke 01 to 00. W2 = E(11) - E(10) is the work of the reversible stroke 10 to 11. D0 is W1 + W2 for H_0. chi = (W1 + W2 - D0)/2 and the additional ensemble contrast is (W1 + W2 - D0)/8.',
    tables:Object.fromEntries(Object.entries(tables).map(([name,table])=>[name,table.map(show)])),
    additionalContrast:PROTOCOL.chi.map(chi=>({chi,additionalContrast:show(Q(chi,4))})),
    allowances:{e1:show(allowances.e1),e2:show(allowances.e2),e0:show(allowances.e0),propagated:show(propagated),rule:'(e1 + e2 + e0)/8'},
    rows,cancellation};
}

// ---------- G. The record ----------------------------------------------------------------------
function compute(){
  const layout=layoutCheck(),{panels,comparisons,live,audit,routes,energyFree}=recordedPanels();
  const tree=runtimeTree(live),backends=backendCheck(live);
  const coherent=coherentControl(),energy=energyBookkeeping(),mixing=mixingControl(),sensitivity=sensitivityControl(),rounding=roundingControl();
  const matched=matchedControl(live);
  const summary={
    panels:panels.length,panelFamilies:comparisons.families,terminalBranches:panels.reduce((sum,p)=>sum+p.terminalBranches,0),
    zeroWeightBranches:panels.reduce((sum,p)=>sum+p.zeroWeightBranches,0),
    refusalBranches:panels.reduce((sum,p)=>sum+p.refusalBranches,0),
    crossChiComparisons:comparisons.probability.count+comparisons.words.count+comparisons.density.count+comparisons.journal.count,
    crossChiProbabilityComparisons:comparisons.probability.count,crossChiDensityComparisons:comparisons.density.count,
    largestProbabilityDifferenceAcrossChi:comparisons.probability.maximum,
    largestDensityDifferenceAcrossChi:comparisons.density.maximum,
    largestWordJointDifferenceAcrossChi:comparisons.words.maximum,
    largestJournalDifferenceAcrossChi:comparisons.journal.maximum,
    ...multiplierReport(audit),
    conditionalPreparations:audit.prepared,journalsCarried:audit.journalsCarried,nullBranchesPassed:audit.passed,
    smallestLiveWeight:audit.smallestLive,largestNullEntry:audit.largestNull,
    largestRouteProbabilityDifference:routes.maximumProbabilityDifference,largestRouteDensityDifference:routes.maximumDensityDifference,
    largestDifferenceFromTapeWithoutExposures:Math.max(energyFree.maximumProbabilityDifference,energyFree.maximumDensityDifference),
    coherentControlRuns:3*(coherent.singleExposure.length+coherent.tapes.length+coherent.equalAgreement.length),
    largestDensityDifferenceForWordsOfEqualAgreement:Math.max(...coherent.equalAgreement.map(row=>row.completeDensity.maximum)),
    mixingControlArms:mixing.rows.length,mixingArmsThatDependOnChi:mixing.rows.filter(r=>r.dependsOnChi).length,
    sensitivityRows:sensitivity.rows.length,sensitivityRowsThatRespond:sensitivity.rows.filter(r=>r.responds).length,
    largestProbabilityDifferenceInRoundingControl:rounding.probability.maximum,
    largestDensityDifferenceInRoundingControl:rounding.density.maximum,
    matchedControlRows:matched.rows.length,
    largestDifferenceAcrossChiInMatchedControl:Math.max(...matched.rows.flatMap(row=>KINDS.map(kind=>row.acrossChi[kind].maximum))),
    smallestOutcomeLawDistanceInMatchedControl:Math.min(...matched.rows.map(row=>row.outcomeLawDistance.measured))};
  return {
    schema:'ldc.agreement-energy.results.v1',
    protocol:PROTOCOL,
    source:{release:PROTOCOL.release,electricLawPin:PIN,engineModuleSha256:moduleReceipt.sha256,seed:registeredSeeds.sphere,
      level:PROTOCOL.source.level,strictBirths:births.length,birthIndex:PROTOCOL.source.birthIndex,
      readingOwner:{nativeAddress:mount.owner,gatewaySlot:mount.slot,peerAddress:mount.peer,peerSlot:mount.peerSlot,
        serviceRank:mount.rank,orientation:mount.orientation},
      observers:{
        readingOwner:'The native cell at address '+mount.owner+' of the Level '+PROTOCOL.source.level+' sphere. It owns gateway slot '+mount.slot+' of strict birth '+PROTOCOL.source.birthIndex+'. The other end of the birth is slot '+mount.peerSlot+' of the cell at address '+mount.peer+'. Every read record of the instrument journal is a record of the reading owner: a setting with its outcome or its refusal.',
        wordHolder:'A declared register that holds the two published signs of the collars A and B. In a recorded panel it holds one word, drawn with the weight of the ensemble. It is declared apparatus and no native cell.',
        comparison:'The reading owner and the word holder compare one outcome word of the journal with one word of the register. In a stored branch the entry words lists the probability of each such pair.'},
      mount,endpointRecords,cameraSha256:sha(cameraBytes),sourceRecord:SOURCE_RECORD,
      preparation:'A fresh specified coherent copy of the named strict birth for every panel. The archived endpoint records identify the birth. No archived state is copied.',
      orientations:'Both orientations of the birth compile the same two readers and the same exchange. The mount names the owner of the records.'},
    runtime:{version:instrument.version,backend:instrument.backend,certificate:instrument.certificate,
      projectors:{flux:P2,phase:E2},exchange:X2,numericalTolerance:NUMERICAL_TOLERANCE},
    inputs,
    layoutCheck:layout,
    panels,
    comparisons,
    routeAgreement:{...routes,conditionalPreparations:audit.prepared,journalsCarried:audit.journalsCarried,
      nullBranchesPassed:audit.passed,smallestLiveWeight:audit.smallestLive,largestNullEntry:audit.largestNull,
      ...multiplierReport(audit),
      statement:'The literal route and the uninterrupted route are compared on every terminal branch of every panel: probability, complete density and the absolute probability of every read record. The multiplier deviations state how far the applied products phi(w) conj(phi(v)) lie from one inside the sector of one word, between two words of equal agreement and between two words of different agreement.'},
    withoutAgreementEnergy:{...energyFree,
      statement:'Every panel is compared with the public protocol runner on the same tape with every exposure deleted: branch probabilities and complete densities.'},
    runtimeTree:tree,
    backends,
    controls:{coherent,energy,mixing,sensitivity,rounding,matched},
    summary,
    evidence:PROTOCOL.scope};
}
function accept(result){
  const tight=1e-12,s=result.summary;
  assert.equal(s.panels,270);assert.equal(s.terminalBranches,5346);
  for(const key of ['largestProbabilityDifferenceAcrossChi','largestDensityDifferenceAcrossChi','largestWordJointDifferenceAcrossChi',
    'largestJournalDifferenceAcrossChi','largestRouteProbabilityDifference','largestRouteDensityDifference','largestDifferenceFromTapeWithoutExposures',
    'largestProbabilityDifferenceInRoundingControl','largestDensityDifferenceInRoundingControl','largestNullEntry',
    'largestDifferenceAcrossChiInMatchedControl'])
    assert.ok(s[key]<tight,key+' is '+s[key]);
  assert.ok(result.runtimeTree.maximumDifference<tight&&result.backends.js.maximumDifference<tight&&result.backends.wasm.maximumDifference<tight);
  assert.ok(s.largestMultiplierDeviationBetweenWordsOfDifferentAgreement>1,'The applied phases are trivial.');
  assert.ok(s.largestMultiplierDeviationInsideSector<tight&&s.largestMultiplierDeviationBetweenWordsOfEqualAgreement<tight);
  acceptCoherent(result.controls.coherent);acceptMixing(result.controls.mixing);acceptSensitivity(result.controls.sensitivity);
  acceptMatched(result.controls.matched);
}

// ---------- H. Replay and mutation checks --------------------------------------------------------
// Portable replay: structure, counts, labels and digests are compared exactly. Calculated
// probabilities, densities and their differences are compared within the replay tolerance.
const CALCULATED=/^(probability|probabilities|uninterrupted|carried|journal|words|density|totalWeight|measured|expected|maximum\w*|largest\w*|smallest\w*|\w*Deviation|\w*Difference)$/;
function same(actual,stored){
  const walk=(a,b,path,calculated)=>{
    if(typeof a==='number'&&typeof b==='number'){
      if(calculated)assert.ok(Math.abs(a-b)<=PROTOCOL.replayTolerance,path+': '+a+' differs from '+b);
      else assert.equal(a,b,path);
    }else if(Array.isArray(a)){
      assert.ok(Array.isArray(b),path);assert.equal(a.length,b.length,path+' has another length');
      a.forEach((item,i)=>walk(item,b[i],path+'['+i+']',calculated));
    }else if(a!==null&&typeof a==='object'){
      assert.ok(b!==null&&typeof b==='object'&&!Array.isArray(b),path);
      assert.deepEqual(Object.keys(a),Object.keys(b),path+' has other keys');
      for(const key of Object.keys(a))walk(a[key],b[key],path+'.'+key,calculated||CALCULATED.test(key));
    }else assert.equal(a,b,path);
  };
  walk(JSON.parse(JSON.stringify(actual)),stored,'record',false);
}
// One branch per line, short values on one line, everything else indented.
function format(value,indent=''){
  if(value===null||typeof value!=='object')return JSON.stringify(value);
  const flat=JSON.stringify(value),plain=v=>v===null||typeof v!=='object';
  if(Array.isArray(value)){
    if(value.every(plain)||flat.length<=110)return flat;
    return '[\n'+value.map(v=>indent+' '+format(v,indent+' ')).join(',\n')+'\n'+indent+']';
  }
  if(flat.length<=110||Object.hasOwn(value,'outcomes'))return flat;
  return '{\n'+Object.entries(value).map(([k,v])=>indent+' '+JSON.stringify(k)+': '+format(v,indent+' ')).join(',\n')+'\n'+indent+'}';
}

const result=compute();accept(result);
const target=new URL('results.json',here);
if(process.argv.includes('--verify')){
  const text=readFileSync(target,'utf8'),stored=JSON.parse(text);
  same(result,stored);
  const find=(record,id)=>record.panels.find(p=>p.id===id);
  // The coherent control computed without its sector phases must fail its own acceptance.
  const omitted=JSON.parse(JSON.stringify(coherentControl({omitPhases:true})));
  assert.throws(()=>acceptCoherent(omitted));
  const mutations=[
    ['a refusal branch with weight is dropped',r=>{const p=find(r,'p1.strict.refusal.chi+1'),i=p.branches.findIndex(b=>b.outcomes.join()==='0,refused,0');
      assert.ok(p.branches[i].probability>.1);p.branches.splice(i,1);}],
    ['one probability is moved by 1e-6',r=>{find(r,'p0.bell.tree.chi-1').branches[0].probability+=1e-6;}],
    ['one chi label is changed',r=>{find(r,'w01.flux0.swap.chi-1').chi=1;}],
    ['a sector phase is omitted from the coherent control',r=>{r.controls.coherent=omitted;}],
    ['a zero-weight branch is removed',r=>{const p=find(r,'w00.strict.tree.chi0'),i=p.branches.findIndex(b=>b.outcomes.join()==='0,0,refused');
      assert.equal(p.branches[i].probability,0);p.branches.splice(i,1);}],
    ['an ensemble weight is changed',r=>{r.protocol.ensembles.p1.weights[0]='1/2';}],
    ['one density entry is moved by 1e-6',r=>{find(r,'p1.bell.phases.chi+1').branches[0].density['00:00'][0]+=1e-6;}],
    ['an outcome label of a journal is changed',r=>{const b=find(r,'w11.strict.refusal.chi0').branches.find(x=>x.outcomes.join()==='1,refused,1');
      assert.equal(b.journal[1][1],'refused');b.journal[1][1]=1;}],
    ['a booked exposure of a tape is changed',r=>{assert.equal(r.protocol.tapes.tree.operations[2].t,1.1);r.protocol.tapes.tree.operations[2].t=1.2;}],
    ['an input digest is changed',r=>{const e=r.inputs['docs/LSS/engine/lss.wasm'];e.sha256=(e.sha256[0]==='0'?'1':'0')+e.sha256.slice(1);}],
    ['the reading owner is changed',r=>{r.source.readingOwner.nativeAddress=r.source.readingOwner.peerAddress;}],
    ['a comparison count is changed',r=>{r.comparisons.density.count-=1;}],
    ['a joint probability of the matched control is moved by 1e-6',r=>{const b=r.controls.matched.rows[5].laws[2].branches[0];
      assert.ok(b.words[0]>.05);b.words[0]+=1e-6;}],
  ];
  let rejected=0;
  for(const [name,mutate] of mutations){
    const copy=JSON.parse(text);mutate(copy);
    let refused=false;try{same(result,copy);}catch{refused=true;}
    assert.ok(refused,'An altered record passed: '+name);rejected++;
  }
  // The comparator itself: a last-place difference of a calculated number passes, a label never does.
  same({probability:.3},{probability:.3+Number.EPSILON});
  assert.throws(()=>same({chi:1},{chi:1+Number.EPSILON}));assert.throws(()=>same({outcomes:[0,1,'refused']},{outcomes:[0,1]}));
  console.log(JSON.stringify({verified:true,resultsSha256:sha(text),...result.summary,
    mutations:{specified:mutations.length,rejected,names:mutations.map(m=>m[0])}},null,1));
}else{
  const text=format(result)+'\n';
  writeFileSync(target,text);
  console.log(JSON.stringify({recorded:'science/agreement_energy/results.json',bytes:Buffer.byteLength(text),sha256:sha(text),...result.summary},null,1));
}
