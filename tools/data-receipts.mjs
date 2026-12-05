#!/usr/bin/env node
/** Digest receipts of the shipped data files: verify them, or write them after a deliberate change of data. */
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,readdirSync,statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {readOptions} from './options.mjs';

const usage=`node tools/data-receipts.mjs [--write]

Compares every file under docs/LSS/data with its SHA-256 in docs/LSS/data/receipts.json and names each file
that differs, is missing or has no receipt. The many tiles of native-wiring/ share one receipt, the digest of
the list of their paths and digests.
  --write   Writes the receipts from the files as they are. Use it in the commit that changes a data file.`;
const {values:v}=readOptions({options:{help:{type:'boolean'},write:{type:'boolean'}}});
if(v.help){console.log(usage);process.exit(0);}
const folder=fileURLToPath(new URL('../docs/LSS/data/',import.meta.url)),target=folder+'receipts.json';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
function walk(path,found=[]){
  for(const name of readdirSync(folder+path).sort()){
    if(name.startsWith('.'))continue;
    const next=path+name;
    if(statSync(folder+next).isDirectory())walk(next+'/',found);else if(next!=='receipts.json')found.push(next);
  }
  return found;
}
const files={},tiles=[];
for(const name of walk('')){
  const sum=digest(readFileSync(folder+name));
  if(name.startsWith('native-wiring/')&&name!=='native-wiring/manifest.json')tiles.push(name+' '+sum);else files[name]=sum;
}
if(tiles.length)files['native-wiring/*']=digest(tiles.join('\n')+'\n');
const record={schema:'ldc.data-receipts.v1',
  note:'SHA-256 of every shipped data file, by its path below this folder. The entry native-wiring/* is the digest of the lines "path digest" of the wiring tiles in path order. Written by tools/data-receipts.mjs --write.',files};
if(v.write){writeFileSync(target,JSON.stringify(record,null,1)+'\n');console.log('Wrote '+Object.keys(files).length+' receipts.');process.exit(0);}
let saved;
try{saved=JSON.parse(readFileSync(target,'utf8'));}catch{console.error('docs/LSS/data/receipts.json is missing or unreadable. Write it with --write.');process.exit(1);}
const problems=[];
if(saved.schema!==record.schema)problems.push('unknown receipt format');
for(const name of new Set([...Object.keys(files),...Object.keys(saved.files??{})])){
  if(!Object.hasOwn(saved.files??{},name))problems.push(name+' has no receipt');
  else if(!Object.hasOwn(files,name))problems.push(name+' has a receipt and no file');
  else if(saved.files[name]!==files[name])problems.push(name+' differs from its receipt');
}
for(const line of problems)console.error(line);
console.log('Checked '+Object.keys(files).length+' data receipts, '+tiles.length+' wiring tiles among them: '+(problems.length?problems.length+' problems.':'every file equals its receipt.'));
process.exit(problems.length?1:0);
