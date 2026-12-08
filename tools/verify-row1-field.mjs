#!/usr/bin/env node
// Read-only verification of the native-current quantum field-loop construction.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const directory='science/row1_field_attachment/';
const python=process.env.LDC_PYTHON||'python3';
function run(command,args){
  return new Promise((resolve,reject)=>{
    const child=spawn(command,args,{cwd:root,env:process.env,stdio:['ignore','pipe','pipe']});
    let stdout='',stderr='';
    child.stdout.on('data',data=>{stdout+=data;});
    child.stderr.on('data',data=>{stderr+=data;});
    child.on('error',reject);
    child.on('close',code=>code===0?resolve({command:[command,...args],output:stdout.trim()}):
      reject(new Error([command,...args].join(' ')+' failed ('+code+'): '+stderr+'\n'+stdout)));
  });
}

try{
  const manifest=JSON.parse(await readFile(root+directory+'MANIFEST.json','utf8'));
  for(const entry of manifest.files){
    assert.ok(!entry.path.startsWith('/')&&!entry.path.split('/').includes('..'),'Manifest paths stay in checkout');
    const bytes=await readFile(root+entry.path);
    assert.equal(bytes.length,entry.bytes,entry.path+' bytes');
    assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256,entry.path+' SHA-256');
  }
  const checks=[
    [process.execPath,[directory+'native_source.mjs','--verify']],
    ...['study.py','weyl_exact.py','centre_exact.py','quadratic_oracle.py'].map(name=>
      [python,[directory+name,'--verify']]),
  ];
  const checked=await Promise.allSettled(checks.map(([command,args])=>run(command,args)));
  for(const result of checked)if(result.status==='rejected')throw result.reason;
  const result=JSON.parse(await readFile(root+directory+'result.json','utf8'));
  assert.equal(result.counts.nativeSourceColumns,147);
  assert.equal(result.counts.nativeSourceTerms,153);
  assert.equal(result.counts.nativePumpCases,490);
  assert.equal(result.counts.nativeReferencePathCases,35);
  assert.equal(result.counts.retainedTerminalOutcomes,196560);
  console.log(JSON.stringify({passed:true,manifestFiles:manifest.files.length,
    independentVerificationRoutes:checked.length,counts:result.counts,
    phase:'exp(-i * actual native current / 18)',
    scope:'Phase/current/centre attachment and finite generated-sector quantization on the declared quantum instrument; no official standing change.'},null,2));
}catch(error){console.error(error.stack??error);process.exitCode=1;}
