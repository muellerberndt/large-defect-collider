#!/usr/bin/env node
// Reproduce the source-bound Level 4 audit and measured session comparison.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {cpus} from 'node:os';
import {fileURLToPath} from 'node:url';
import {nativeRegion,settle} from '../../docs/LSS/native-settlement.js';
import {strictBirths,mountedBirth,workBay,certify,allColumns,reservedTree,treeShots,runWorkBay} from '../../docs/LSS/work-bay.js';
import {UnifiedInstrument,completeTree,sharedClock,controlledResponse} from '../../docs/LSS/work-bay-runtime.js';
import {createWorkBaySession} from '../../docs/LSS/work-bay-session.js';
import {runReferenceStress} from './stress.mjs';

const HERE=new URL('./',import.meta.url),ROOT=new URL('../../',import.meta.url);
const args=process.argv.slice(2),write=args.includes('--write'),verify=args.includes('--verify');
if(args.includes('--help')||(!write&&!verify)){
  console.log('node science/level4_instrument/study.mjs --write | --verify\n\n--write retains a full source census, every named endpoint cohort, numerical stress evidence and five-round timings.\n--verify repeats the source/cohort/oracle acceptance against retained evidence without replacing receipts or repeating timings.\nAll work uses the shipped module and unchanged frozen compiler/runtime.');
  process.exit(args.includes('--help')?0:2);
}
assert.ok(write!==verify,'Choose exactly one mode');
const read=name=>readFileSync(new URL(name,HERE)),digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const protocol=JSON.parse(read('protocol.json'));
const frozenSources=['docs/LSS/work-bay.js','docs/LSS/work-bay-runtime.js','docs/LSS/native-settlement.js',
  'docs/LSS/native-preparation.js','docs/LSS/sphere-geometry.js','docs/LSS/engine/lss.wasm','docs/LSS/engine/module.json'];
const ownSources=['docs/LSS/work-bay-session.js','tools/work-bay-batch.mjs','tools/verify-work-bay-session.mjs',
  'science/level4_instrument/protocol.json','science/level4_instrument/study.mjs','science/level4_instrument/stress.mjs'];
const inputs=Object.fromEntries([...frozenSources,...ownSources].map(path=>{
  const bytes=readFileSync(new URL(path,ROOT));return [path,{bytes:bytes.length,sha256:digest(bytes)}];
}));
for(const path of frozenSources){
  const baseline=execFileSync('git',['show',protocol.baselineCommit+':'+path],{cwd:fileURLToPath(ROOT),maxBuffer:4*1024*1024});
  assert.equal(inputs[path].sha256,digest(baseline),'Frozen source changed: '+path);
}
const wasm=readFileSync(new URL('docs/LSS/engine/lss.wasm',ROOT)),kernel=(await WebAssembly.instantiate(wasm)).instance.exports;
const json=value=>JSON.stringify(value),readJSON=name=>JSON.parse(read(name));
const saveJSON=(name,value)=>writeFileSync(new URL(name,HERE),JSON.stringify(value,null,2)+'\n');
const median=values=>[...values].sort((a,b)=>a-b)[Math.floor(values.length/2)];
const clock=fn=>{const start=performance.now(),value=fn();return {value,milliseconds:performance.now()-start};};
const progress=message=>console.error(message);
// The standalone/session comparison within one process remains byte-exact. A
// retained floating readout may differ in its last place across V8/libm versions.
// Only these calculated readings have a numerical allowance; source identities,
// controls, integers, outcomes, journals' structure and every other value stay exact.
const floatingReadings=new Set([
  'reference.*','totalWeight','allBranches.*.probability',
  'allBranches.*.journal.*.probability','allBranches.*.journal.*.conditionalProbability',
  'clock.probabilities.*.*','clock.modularU','clock.separation.angleErrors.*',
  'clock.separation.separations.*','clock.separation.margins.*','clock.hand.probabilities.*',
  'clock.hand.gap','clock.hand.eigenResidual','clock.aliasControl.zero.*.*','clock.aliasControl.twelve.*.*',
  'response.freeReturn','response.coupledReturn','response.exactCoupledReturn','response.recordErrorBound',
  'response.controllerBudget.initialEnergy','response.controllerBudget.finalEnergy',
  'response.controllerBudget.netWork','response.controllerBudget.absoluteWork',
  'response.controllerBudget.ledger.*.theta','response.controllerBudget.ledger.*.energyBefore',
  'response.controllerBudget.ledger.*.energyAfter','response.controllerBudget.ledger.*.work',
  'controls.coherentPhaseReturn','controls.prematureReadPhaseReturn','controls.inverseResidual',
]);
let portableMaximumDifference=0;
function compareRetained(actual,expected,path='receipt'){
  assert.equal(typeof actual,typeof expected,path+' type');
  if(typeof actual==='number'){
    const prefix='receipt.unified.',field=path.startsWith(prefix)?path.slice(prefix.length).replace(/\.\d+(?=\.|$)/g,'.*'):null;
    if(floatingReadings.has(field)){
      assert.ok(Number.isFinite(actual)&&Number.isFinite(expected));
      const delta=Math.abs(actual-expected);assert.ok(delta<=2e-10,path+' differs by '+delta);
      portableMaximumDifference=Math.max(portableMaximumDifference,delta);
    }else assert.equal(actual,expected,path);
  }else if(actual===null||typeof actual!=='object')assert.equal(actual,expected,path);
  else{
    assert.equal(Array.isArray(actual),Array.isArray(expected),path+' shape');
    assert.deepEqual(Object.keys(actual),Object.keys(expected),path+' keys');
    for(const key of Object.keys(actual))compareRetained(actual[key],expected[key],path+'.'+key);
  }
}

function sourceAudit(){
  const r=nativeRegion({level:protocol.level}),s=settle(r),births=strictBirths(protocol.level);
  assert.equal(String(r.seed),protocol.nativeSeed);
  assert.deepEqual([r.owners,s.gateways,s.strict,s.quiet,s.abstained,s.maxDepth],[5120,7680,218,6571,891,55]);
  const tallies=x=>{const out=[0,0,0];for(const v of x)out[v]++;return out;};
  const before=tallies(s.home),after=tallies(s.load);
  assert.deepEqual(after,[before[0]-s.strict,before[1]+2*s.strict,before[2]-s.strict]);
  let reciprocal=0,strictEndpoints=0;
  for(let a=0;a<r.owners;a++)for(let slot=0;slot<3;slot++){
    const at=3*a+slot,b=r.peers[at],back=r.back[at],there=3*b+back;
    assert.equal(r.peers[there],a);assert.equal(r.back[there],slot);
    assert.equal(s.ranks[at],s.ranks[there]);
    const word=s.words[at],reverse=s.words[there];
    assert.equal(word>>4,reverse>>4);assert.equal(word&3,(reverse>>2)&3);assert.equal((word>>2)&3,reverse&3);
    assert.ok([0,1,3].includes(word>>4));reciprocal++;
    if(word>>4===1){assert.equal(s.partner[a],slot);assert.equal(s.formed[a],2);strictEndpoints++;}
  }
  assert.equal(strictEndpoints,2*births.length);
  for(const birth of births)for(const end of [0,1]){
    const m=mountedBirth(birth,end),word=s.words[3*m.owner+m.slot];
    assert.equal(m.peer,r.peers[3*m.owner+m.slot]);assert.equal(m.rank,s.ranks[3*m.owner+m.slot]);
    assert.equal(word,m.orientation==='double_to_vacancy'?18:24);
  }
  return {schema:'ldc.level4-instrument.source.v1',baselineCommit:protocol.baselineCommit,release:protocol.release,
    level:protocol.level,seed:String(r.seed),census:{owners:r.owners,gateways:s.gateways,served:s.served,strict:s.strict,
      quiet:s.quiet,abstained:s.abstained,highestRank:s.maxDepth,homeLoads:before,settledLoads:after},
    checks:{reciprocalEndpoints:reciprocal,strictEndpoints},births,
    records:{keys:Array.from(r.keys),peers:Array.from(r.peers),back:Array.from(r.back),home:Array.from(s.home),
      load:Array.from(s.load),formed:Array.from(s.formed),partner:Array.from(s.partner),words:Array.from(s.words),
      ranks:Array.from(s.ranks),offered:Array.from(s.offered)}};
}
const source=sourceAudit(),sourceText=json(source)+'\n';
if(write)writeFileSync(new URL('settlement.json.gz',HERE),gzipSync(sourceText,{level:9}));
else assert.equal(gunzipSync(read('settlement.json.gz')).toString(),sourceText);
progress(`Source verified: ${source.census.owners} owners, ${source.census.strict} strict births, ${source.checks.reciprocalEndpoints} reciprocal records.`);

function cohortAudit(){
  const session=createWorkBaySession({kernel,level:protocol.level}),lines=[],spec=protocol.cohorts;
  let count=0,leaves=0,journals=0,pulses=0;
  for(let birth=0;birth<source.births.length;birth++)for(const end of [0,1]){
    const options={birth,end,incomingFlux:spec.incomingFluxCycle[birth%spec.incomingFluxCycle.length],
      shots:spec.shots,steps:spec.steps,exposure:spec.exposure,coupling:spec.couplingsByEndpoint[end],
      pulses:birth%101,seed:1+2*birth+end};
    const expected=runWorkBay({kernel,level:protocol.level,...options}),actual=session.execute(options);
    assert.equal(json(actual.receipt),json(expected),'Complete receipt differs at '+birth+'/'+end);
    assert.equal(actual.receipt.mount.owner,source.births[birth].owners[end]);
    assert.equal(actual.receipt.mount.peer,source.births[birth].owners[1-end]);
    assert.equal(actual.receipt.unified.allBranches.length,27);
    assert.ok(actual.receipt.unified.allBranches.every(row=>row.journal.length===3));
    assert.ok(Math.abs(actual.receipt.unified.totalWeight-1)<2e-10);
    assert.equal(actual.receipt.shots.journal.length,spec.shots);
    assert.equal(actual.receipt.unified.response.controllerBudget.ledger.length,3*spec.steps);
    lines.push(json({request:options,...actual}));count++;leaves+=27;journals+=spec.shots;pulses+=3*spec.steps;
  }
  const text=lines.join('\n')+'\n';
  if(write)writeFileSync(new URL('cohorts.jsonl.gz',HERE),gzipSync(text,{level:9}));
  else{
    const retained=gunzipSync(read('cohorts.jsonl.gz')).toString(),prior=readJSON('validation.json');
    assert.equal(digest(retained),prior.cohorts.logicalReceiptSha256,'Retained cohort-byte custody');
    const stored=retained.trimEnd().split('\n');assert.equal(stored.length,lines.length);
    lines.forEach((line,i)=>{
      const a=JSON.parse(line),b=JSON.parse(stored[i]);
      assert.deepEqual(a.request,b.request);assert.deepEqual(a.execution,b.execution);
      compareRetained(a.receipt,b.receipt);
    });
  }
  return {completeReceiptComparisons:count,completeAdaptiveLeaves:leaves,simulatedShotJournals:journals,
    controllerPulses:pulses,receiptBytes:Buffer.byteLength(text),logicalReceiptSha256:digest(text),statistics:session.statistics};
}
const cohorts=cohortAudit();progress(`Cohorts verified: ${cohorts.completeReceiptComparisons} full receipts are byte-identical to the existing standalone runner.`);
const stress=runReferenceStress(kernel,protocol,mountedBirth(source.births[0]));
if(write)writeFileSync(new URL('reference-stress.json.gz',HERE),gzipSync(JSON.stringify(stress,null,2)+'\n',{level:9}));
else{
  const prior=JSON.parse(gunzipSync(read('reference-stress.json.gz')));
  assert.equal(stress.summary.preparations,prior.summary.preparations);
  assert.equal(stress.summary.fullDensityOracleComparisons,prior.summary.fullDensityOracleComparisons);
  assert.equal(stress.summary.adaptiveLeaves,prior.summary.adaptiveLeaves);
  assert.equal(stress.receipts.length,prior.receipts.length);
  for(let i=0;i<stress.receipts.length;i++){
    const a=stress.receipts[i],b=prior.receipts[i];
    assert.deepEqual([a.referenceDimension,a.backend,a.noiseWeight],[b.referenceDimension,b.backend,b.noiseWeight]);
    for(let t=0;t<a.trees.length;t++){
      assert.deepEqual(a.trees[t].allBranches.map(x=>x.outcomes),b.trees[t].allBranches.map(x=>x.outcomes));
      a.trees[t].allBranches.forEach((row,j)=>assert.ok(Math.abs(row.probability-b.trees[t].allBranches[j].probability)<2e-10));
    }
  }
}
progress(`Reference stress verified: ${stress.summary.fullDensityOracleComparisons} full-density comparisons; maximum error ${stress.summary.maximumErrors.oracle}.`);

const focused=JSON.parse(execFileSync(process.execPath,['tools/verify-work-bay-session.mjs'],{cwd:fileURLToPath(ROOT),encoding:'utf8'}));
const acceptance={schema:'ldc.level4-instrument.validation.v1',passed:true,baselineCommit:protocol.baselineCommit,
  moduleSha256:digest(wasm),inputs,source:{...source.census,...source.checks},cohorts,stress:stress.summary,focused,
  scope:protocol.scope};
if(write)saveJSON('validation.json',acceptance);
else{
  const retained=readJSON('validation.json');assert.deepEqual(inputs,retained.inputs);
  const structure=({receiptBytes,logicalReceiptSha256,...rest})=>rest;
  assert.deepEqual(structure(cohorts),structure(retained.cohorts));
  assert.equal(retained.moduleSha256,acceptance.moduleSha256);
}

function benchmark(){
  const spec=protocol.benchmark,requests=source.births.map((_,birth)=>({birth,end:0,incomingFlux:spec.incomingFlux,
    seed:1+birth,shots:spec.shots,steps:spec.steps,pulses:spec.pulses,exposure:spec.exposure,coupling:spec.coupling}));
  const warm=createWorkBaySession({kernel,level:4});
  for(const request of requests.slice(0,4)){runWorkBay({kernel,level:4,...request});warm.execute(request);}
  const times={standalone:[],session:[]},hashes={standalone:[],session:[]};let statistics=null;
  for(let round=0;round<spec.rounds;round++)for(const mode of round%2?['session','standalone']:['standalone','session']){
    const measured=clock(()=>{
      const session=mode==='session'?createWorkBaySession({kernel,level:4}):null,h=createHash('sha256');
      for(const request of requests){
        const receipt=session?session.execute(request).receipt:runWorkBay({kernel,level:4,...request});
        h.update(json(receipt));h.update('\n');
      }
      if(session)statistics=session.statistics;return h.digest('hex');
    });
    times[mode].push(measured.milliseconds);hashes[mode].push(measured.value);
    progress(`Batch timing ${round+1}/${spec.rounds} ${mode}: ${measured.milliseconds.toFixed(1)} ms.`);
  }
  assert.equal(new Set([...hashes.standalone,...hashes.session]).size,1,'Every complete benchmark output must match');
  const mount=mountedBirth(source.births[0]),bay=workBay({kernel,orientation:mount.orientation});
  const instrument=new UnifiedInstrument({kernel,bay}),session=createWorkBaySession({kernel,level:4});
  session.execute(requests[0]);const single=runWorkBay({kernel,level:4});
  const components={
    nativeGeometry:()=>nativeRegion({level:4}),
    primarySettlement:()=>settle(nativeRegion({level:4})),
    sourceBirthLookup:()=>strictBirths(4),
    exactBayConstruction:()=>workBay({kernel,orientation:mount.orientation}),
    exactCertification:()=>certify(bay),
    allSourceColumns:()=>allColumns(kernel),exactAdaptiveTree:()=>reservedTree(bay),
    simulatedShots256:()=>treeShots(bay,{seed:1,shots:256}),
    numericalCompleteTree:()=>completeTree(instrument),sharedClock:()=>sharedClock(instrument,kernel),
    response512:()=>controlledResponse(instrument),standaloneReceipt:()=>runWorkBay({kernel,level:4}),
    reusedSessionReceipt:()=>session.execute(),jsonExport:()=>json(single),
  };
  const profile=Object.fromEntries(Object.entries(components).map(([name,fn])=>{
    fn();const rounds=Array.from({length:5},()=>clock(fn).milliseconds);return [name,{medianMs:median(rounds),roundMilliseconds:rounds}];
  }));
  const a=median(times.standalone),b=median(times.session);
  return {schema:'ldc.level4-instrument.benchmark.v1',inputs,host:{node:process.version,v8:process.versions.v8,
    platform:process.platform,arch:process.arch,cpu:cpus()[0]?.model??null},method:spec.method,
    batch:{births:requests.length,rounds:spec.rounds,options:spec,standaloneMedianMs:a,sessionMedianMs:b,
      speedup:a/b,roundMilliseconds:times,outputSha256:hashes.standalone[0],statistics},
    componentProfile:profile,peakResidentKiB:process.resourceUsage().maxRSS,
    scope:'Measured headless execution on this host. Session setup, every fresh cohort, full JSON serialization and hashing are included. No render-frame or universal speed claim is made.'};
}
if(write)saveJSON('benchmark.json',benchmark());
console.log(JSON.stringify({passed:true,mode:write?'write':'verify',source:acceptance.source,
  cohorts:acceptance.cohorts,stress:acceptance.stress,focused:acceptance.focused,portableMaximumDifference},null,2));
