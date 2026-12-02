#!/usr/bin/env node
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {heraldTrial} from '../docs/LSS/birth-herald.js';
const root=new URL('../docs/LSS/',import.meta.url),digest=b=>createHash('sha256').update(b).digest('hex');
const names=['data/compact-cells.json','data/compact-exchange-audit.json','engine/material-wave.wasm','data/birth-campaign.json'];
const args=process.argv.slice(2);
if(!['--run','--verify','--trial'].includes(args[0]))throw Error('Use --run, --verify or --trial ID.');
const bytes=await Promise.all(names.map(n=>readFile(new URL(n,root)))),packet=JSON.parse(bytes[0]),cert=JSON.parse(bytes[1]);
const api=(await WebAssembly.instantiate(bytes[2])).instance.exports;const runs=[];
for(const f of packet.cases)for(const sw of ['none','source','partner','both'])for(const h of [false,true]){
 const id=[f.board,f.id,sw,h?'herald':'unheralded'].join('-');if(args[0]==='--trial'&&args[1]!==id)continue;
 runs.push(heraldTrial(f,packet,cert,api,sw,h));
}
if(args[0]==='--trial'){if(runs.length!==1)throw Error('Unknown herald trial.');console.log(JSON.stringify(runs[0]));}
else{
 const totals=runs.reduce((a,r)=>{a.issued+=r.issued;a.source_yes+=r.all_enrollments[0];a.partner_yes+=r.all_enrollments[1];a[r.herald?'rejected':'unheralded']+=r.all_enrollments[2];return a;},{issued:0,source_yes:0,partner_yes:0,rejected:0,unheralded:0});
 const summary={schema:'oph.ldc.birth-local-herald.v1',trials:runs.length,native_fixtures:packet.cases.length,inputs:Object.fromEntries(names.map((n,i)=>[n,digest(bytes[i])])),totals,runs};
 const raw=Buffer.from(JSON.stringify(summary)+'\n'),target=new URL('data/birth-herald.json',root);
 if(args[0]==='--verify'){if(!(await readFile(target)).equals(raw))throw Error('Native herald replay differs.');}
 else await writeFile(target,raw);
 console.log(JSON.stringify({trials:runs.length,totals,sha256:digest(raw),example:runs.find(r=>r.footprint===4293383343&&r.herald&&r.operation==='both').branch_readings}));
}
