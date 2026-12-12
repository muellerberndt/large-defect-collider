// Independently propagate the two instrument outputs of a coherent comparison
// on the ABI 1 backend. The 2 by 2 command is supplied by the registered menu.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { PairBackend } from '../docs/LSS/work-bay-runtime.js';
const binary=readFileSync(new URL('../docs/LSS/engine/lss.wasm',import.meta.url));
assert.equal(createHash('sha256').update(binary).digest('hex'),
  '2942b3a5d670dceea255782c1ec41f2b06817da0b794d75f14c83c35918f5916');
const backend=new PairBackend((await WebAssembly.instantiate(binary)).instance.exports,'wasm');
const turns=JSON.parse(readFileSync(0,'utf8'));
const swap = [0,0, 1,0, 1,0, 0,0];
function compare(u, pair, [x,y]){
  const rho=new Float64Array(8);
  rho[6*pair]=1;
  const converted=[],other=[];
  for (const flag of [1,-1]) {
    const command=new Float64Array(8);
    for (let k=0;k<8;k+=2) {
      command[k]=(swap[k]+flag*(x*u[k]-y*u[k+1]))/2;
      command[k+1]=flag*(x*u[k+1]+y*u[k])/2;
    }
    const m=backend.apply(command,rho,1);
    converted.push(m[6*(1-pair)]);
    other.push(m[6*pair]);
  }
  const record=[...converted,other[0]+other[1]];
  assert(Math.abs(record.reduce((a,b)=>a+b)-1)<1e-12);
  return record;
}
assert.equal(turns.length,24);
console.log(JSON.stringify(turns.flatMap(u=>[0,1].map(pair=>
  [[1,0],[0,1],[-1,0],[0,-1]].map(z=>compare(u,pair,z))))));
