#!/usr/bin/env node
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {recoilMenu,runBirthKick} from '../docs/LSS/birth-recoil.js';
const root=new URL('../docs/LSS/',import.meta.url),read=p=>readFile(new URL(p,root));
const argv=process.argv.slice(2),sha=b=>createHash('sha256').update(b).digest();
const [geometry,wasm]=await Promise.all(['data/compact-cells.json','engine/material-wave.wasm'].map(read));
const packet=JSON.parse(geometry),api=(await WebAssembly.instantiate(wasm)).instance.exports,menu=recoilMenu(packet);
const run=c=>runBirthKick(c,packet.cases.find(f=>f.id===c.fixture),packet,api);
if(argv[0]==='--trial'){
 const c=menu.find(c=>c.id===argv[1]);assert(c,'Unknown strict-birth recoil');
 console.log(JSON.stringify({cfg:c,reading:run(c).reading}));
}else{
 assert(['--run','--verify'].includes(argv[0]),'Use --run, --verify or --trial ID');
 const stats={schema:1,completed:menu.length,by_board:{l202:0,l13:0},resolved:0,null_controls:0,
  expected_curvature_covered:0,expected_current_covered:0,independent_displacement_signed:0,
  native_physical_impulse:null,native_rest_mass:null,examples:[],inputs_sha256:[geometry,wasm].map(x=>sha(x).toString('hex'))};
 const receipts=[];
 for(const c of menu){
  const r=run(c).reading;stats.by_board[c.board]++;
  receipts.push(sha(JSON.stringify(r)));
  const [a,b]=r.current_difference_interval;
  stats.expected_current_covered+=Number(a<=r.exact_current_difference&&b>=r.exact_current_difference);
  if(c.gate==='open'&&c.prep!=='marked'){
   const expected=2*c.impulse/r.exact_current_difference;
   if(r.response_interval){
    stats.resolved++;const [lo,hi]=r.response_interval;stats.expected_curvature_covered+=Number(lo<expected&&hi>expected);
   }
   const [lo,hi]=r.later_receiver_interval;
   stats.independent_displacement_signed+=Number(expected<0?hi<0:lo>0);
  }else stats.null_controls+=Number(r.response_interval==null);
  if(c.fixture===4293383343&&c.dwell===.25&&c.impulse===.4)stats.examples.push({id:c.id,reading:r});
 }
 const ledger=Buffer.concat(receipts);stats.receipt_sha256=sha(ledger).toString('hex');
 for(const [name,v]of [['birth-recoil.json',Buffer.from(JSON.stringify(stats,null,2)+'\n')],['birth-recoil.bin',ledger]])
  if(argv[0]==='--run')await writeFile(new URL('data/'+name,root),v);else assert((await read('data/'+name)).equals(v),name);
 const {examples,...totals}=stats;console.log(totals);
}
