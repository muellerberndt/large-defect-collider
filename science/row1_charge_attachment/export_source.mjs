// Algebra input only: replay the shipped source term API without consulting a
// charge table. These are computed source columns, not acquired observer data.
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const root=resolve(process.argv[2]);
const {materialTerms}=await import(pathToFileURL(resolve(root,'docs/LSS/electric-field.js')));
const {jointWrite}=await import(pathToFileURL(resolve(root,'docs/LSS/work-bay.js')));
const kernel=(await WebAssembly.instantiate(await readFile(resolve(root,'docs/LSS/engine/lss.wasm')))).instance.exports;
const native=[],joined=[];
for(const operation of ['repair','exchange','withhold'])for(let a=0;a<7;a++)for(let b=0;b<7;b++)
  native.push({operation,input:[a,b],terms:materialTerms(kernel,operation,a,b)});
for(let a=0;a<7;a++)for(let b=0;b<7;b++)
  joined.push({input:[a,b],terms:jointWrite(a,b).map(t=>({...t,amplitude:String(t.amplitude)}))});
console.log(JSON.stringify({native,joined}));
