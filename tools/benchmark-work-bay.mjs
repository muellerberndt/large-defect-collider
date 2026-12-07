#!/usr/bin/env node
// Reproducible method; timing values depend on the host and are not a CI threshold.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {cpus} from 'node:os';
import {PairBackend} from '../docs/LSS/work-bay-runtime.js';
import {readOptions} from './options.mjs';

const {values:v}=readOptions({options:{wasm:{type:'string'},output:{type:'string'},help:{type:'boolean'}}});
if(v.help){
  console.log('node tools/benchmark-work-bay.mjs [--wasm path/to/lss.wasm] [--output result.json]\n\nCompare the same numerical code/reference operation through the public JS and WASM adapters.\nReports five-round medians including buffer transfer and output copies, with equality checks.\nIt does not compare numerical arithmetic against the exact compiler, nor impose a host-specific speed gate.');
  process.exit(0);
}
const modulePath=v.wasm??new URL('../docs/LSS/engine/lss.wasm',import.meta.url);
const bytes=await readFile(modulePath),{instance}=await WebAssembly.instantiate(bytes),kernel=instance.exports;
const js=new PairBackend(kernel,'js'),wasm=new PairBackend(kernel,'wasm');
const median=values=>[...values].sort((a,b)=>a-b)[Math.floor(values.length/2)];
const phase=(setting,theta)=>{
  const re=Math.cos(theta),im=-Math.sin(theta);
  return setting==='flux'?new Float64Array([re,im,0,0,0,0,1,0]):
    new Float64Array([(1+re)/2,im/2,(1-re)/2,-im/2,(1-re)/2,-im/2,(1+re)/2,im/2]);
};
function density(r){
  const d=2*r,vector=Array.from({length:d},(_,i)=>[Math.sin(i+.3),Math.cos(2*i-.7)]);
  const norm=vector.reduce((s,[a,b])=>s+a*a+b*b,0),out=new Float64Array(2*d*d);
  for(let i=0;i<d;i++)for(let j=0;j<d;j++){
    const at=2*(i*d+j),[a,b]=vector[i],[c,e]=vector[j];
    out[at]=(a*c+b*e)/norm;out[at+1]=(b*c-a*e)/norm;
  }
  return out;
}
let checksum=0;
function elapsed(fn,repetitions){
  const start=performance.now();
  for(let i=0;i<repetitions;i++)checksum+=fn()[0];
  return performance.now()-start;
}
function compare(makeJS,makeWasm,repetitions){
  const a=makeJS(),b=makeWasm();let maxDifference=0;
  for(let i=0;i<a.length;i++)maxDifference=Math.max(maxDifference,Math.abs(a[i]-b[i]));
  assert.ok(maxDifference<3e-11,`backends differ by ${maxDifference}`);
  for(let i=0;i<Math.min(200,repetitions);i++){checksum+=makeJS()[0];checksum+=makeWasm()[0];}
  const times={js:[],wasm:[]};
  // Alternate order to reduce a consistent warmup/thermal ordering advantage.
  for(let round=0;round<5;round++)for(const name of round%2?['wasm','js']:['js','wasm'])
    times[name].push(elapsed(name==='js'?makeJS:makeWasm,repetitions));
  const jsMs=median(times.js),wasmMs=median(times.wasm);
  return {repetitionsPerRound:repetitions,rounds:5,jsMedianMs:jsMs,wasmMedianMs:wasmMs,
    speedupJSOverWasm:jsMs/wasmMs,maximumAbsoluteDifference:maxDifference,
    roundMilliseconds:times};
}
const one=phase('phase',.61),single=[];
for(const [r,repetitions] of [[1,20000],[2,10000],[8,1500],[32,150],[64,60]]){
  const rho=density(r);
  single.push({referenceDimension:r,logicalDimension:2*r,
    ...compare(()=>js.apply(one,rho,r),()=>wasm.apply(one,rho,r),repetitions)});
}
const sequences=[];
for(const [length,repetitions] of [[32,2000],[512,200],[1536,75]]){
  const commands=Array.from({length},(_,i)=>phase(i%2?'phase':'flux',i%2?.021:-.013)),r=2,rho=density(r);
  sequences.push({referenceDimension:r,logicalDimension:2*r,coherentOperators:length,
    ...compare(()=>js.sequence(commands,rho,r),()=>wasm.sequence(commands,rho,r),repetitions)});
}
assert.ok(Number.isFinite(checksum));
const output={schema:'ldc.coherent-benchmark.v1',
  engine:{abi:kernel.coherent_abi_version(),moduleSha256:createHash('sha256').update(bytes).digest('hex')},
  sources:{
    adapterSha256:createHash('sha256').update(await readFile(new URL('../docs/LSS/work-bay-runtime.js',import.meta.url))).digest('hex'),
    benchmarkScriptSha256:createHash('sha256').update(await readFile(new URL(import.meta.url))).digest('hex'),
  },
  host:{node:process.version,v8:process.versions.v8,platform:process.platform,arch:process.arch,cpu:cpus()[0]?.model??null},
  method:'Five alternating-order rounds after warmup. Same f64 operators and correlated reference density. Timed public PairBackend adapters include input transfer, output copy, and sequence transfer/composition. Exact symbolic compiler and preparation validation are excluded from both timings.',
  singleOperations:single,coherentSegments:sequences,
  scope:'Performance of an already certified code operation on this host. Batching returns only the final density and cannot replace intermediate measurement or per-pulse work records.'};
const text=JSON.stringify(output,null,2)+'\n';
if(v.output){await mkdir(dirname(v.output),{recursive:true});await writeFile(v.output,text);}
console.log(text);
