#!/usr/bin/env node
// Execute named source cohorts through one reusable session; retain every receipt.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {readOptions} from './options.mjs';
import {createWorkBaySession} from '../docs/LSS/work-bay-session.js';

try{
  const {values:v}=readOptions({options:{input:{type:'string'},backend:{type:'string'},help:{type:'boolean'}}});
  if(v.help){
    console.log(`node tools/work-bay-batch.mjs --input REQUESTS.json [--backend auto|wasm|js]

Input: {"level":4,"requests":[{"birth":0,"end":0,"shots":256,"steps":512}]}
Each request uses the controls accepted by createWorkBaySession.execute. The session
reuses the complete source census and a bounded set of certified apparatuses. Each
cohort starts fresh and retains its full compatible work-bay receipt: all branches,
simulated shot journals, clock records and controller pulses. No result is postselected.
The output binds the input and shipped WASM bytes and includes every named birth.
These are specified coherent controls at replayed native births, not acquired clocks.`);
  }else{
    if(!v.input)throw Error('Supply --input REQUESTS.json.');
    const input=await readFile(v.input),tape=JSON.parse(input);
    if(!tape||!Array.isArray(tape.requests)||tape.requests.length>4096||
       tape.requests.some(r=>!r||typeof r!=='object'||Array.isArray(r)))
      throw Error('Supply an object with at most 4,096 requests.');
    const module=await readFile(new URL('../docs/LSS/engine/lss.wasm',import.meta.url));
    const kernel=(await WebAssembly.instantiate(module)).instance.exports;
    const session=createWorkBaySession({kernel,level:tape.level??4,backend:v.backend??'auto'});
    const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
    const header={schema:'ldc.work-bay-batch.v1',inputSha256:digest(input),moduleSha256:digest(module),source:session.source};
    // Retain every receipt while bounding memory by one cohort, not the batch size.
    // Await stdout backpressure before executing the next potentially large cohort.
    const write=async text=>{
      if(!process.stdout.write(text))await new Promise(resolve=>process.stdout.once('drain',resolve));
    };
    await write(JSON.stringify(header).slice(0,-1)+',"executions":[\n');
    for(let i=0;i<tape.requests.length;i++){
      const result=session.execute(tape.requests[i]);
      await write((i?',\n':'')+JSON.stringify(result));
    }
    await write('\n],"statistics":'+JSON.stringify(session.statistics)+'}\n');
  }
}catch(error){console.error(error.message);process.exitCode=1;}
