// The additive session must preserve every public runWorkBay receipt and avoid shared-state leaks.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {runWorkBay} from '../docs/LSS/work-bay.js';
import {createWorkBaySession} from '../docs/LSS/work-bay-session.js';

const kernel=(await WebAssembly.instantiate(readFileSync(new URL('../docs/LSS/engine/lss.wasm',import.meta.url)))).instance.exports;
const json=value=>JSON.parse(JSON.stringify(value));
let comparisons=0;
for(const backend of ['js','wasm','auto']){
  const session=createWorkBaySession({kernel,level:4,backend,cacheLimit:2});
  for(const options of [
    {birth:0,end:0,incomingFlux:0,shots:16,steps:64},
    {birth:217,end:1,incomingFlux:3,seed:72,shots:8,pulses:12,coupling:-.8,exposure:1,steps:32},
    {birth:109,end:0,incomingFlux:-3,shots:3,pulses:0,steps:1},
    {birth:0,end:0,incomingFlux:0,shots:8,steps:32},
    {birth:0,end:0,incomingFlux:0,shots:17,steps:64},
    {birth:3,booking:{prepared_source:true,private_collar_custody:false,booked_operation:true}},
  ]){
    const result=session.execute(options);
    assert.deepEqual(json(result.receipt),json(runWorkBay({kernel,level:4,backend,...options})));
    assert.ok(Object.isFrozen(result)&&Object.isFrozen(result.receipt));
    if(result.receipt.unified){
      assert.equal(result.receipt.unified.allBranches.length,27);
      assert.equal(result.receipt.unified.response.controllerBudget.ledger.length,3*(options.steps??512));
      assert.throws(()=>{result.receipt.unified.allBranches[0].probability=99;},TypeError);
    }
    comparisons++;
  }
  assert.deepEqual(session.statistics,{executions:6,refusals:1,compilations:4,cacheHits:1,cachedApparatuses:2,cacheLimit:2});
  assert.throws(()=>{session.source.allBirths[0].owners[0]=999;},TypeError);
  assert.equal(session.source.allBirths[0].owners[0],0);
  const before=session.statistics.executions;
  for(const options of [{birth:-1},{birth:218},{end:2},{incomingFlux:NaN},{incomingFlux:1.2},{steps:0},{shots:0},{pulses:101},{coupling:Infinity}])
    assert.throws(()=>session.execute(options));
  assert.equal(session.statistics.executions,before);
}
for(const options of [{level:0},{level:9},{cacheLimit:0},{cacheLimit:33},{backend:'unsafe'}])
  assert.throws(()=>createWorkBaySession({kernel,...options}));
const help=spawnSync(process.execPath,[new URL('work-bay-batch.mjs',import.meta.url).pathname,'--help'],{encoding:'utf8'});
assert.equal(help.status,0);assert.match(help.stdout,/every receipt|full compatible work-bay receipt/);
console.log(JSON.stringify({passed:true,completeReceiptComparisons:comparisons,backends:['js','wasm','auto'],
  boundedEviction:true,immutableSourceAndOutputs:true,freshCohorts:true,invalidCallsPublishNoReceipt:true}));
