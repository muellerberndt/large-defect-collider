#!/usr/bin/env node
import {readFile} from 'node:fs/promises';
import {heraldTrial} from '../docs/LSS/birth-herald.js';
import {catalogueCell} from '../docs/LSS/compact-source.js';import {compactTrial} from '../docs/LSS/compact-exchange.js';
const args=process.argv.slice(2),site=new URL('../docs/LSS/',import.meta.url),base=new URL('data/',site);
async function run(){
 if(args.includes('--help')){console.log('node tools/compact-catalogue.mjs --board l202 (--id footprint | --station reporting-address) [--source forming-address] [--radius 1|3|5] [--prep birth-singlet|birth-marked|birth-symmetric|gateway|internal|compact-a|compact-b|phase-flat|dephased|half-exchange|half-marked|uniform|two-plus|two-i] [--pattern open|external-cut|half-seam|cut-seam] [--time 1|4|12|60] [--operation none|source|partner|both --herald yes|no]');return;}
 const options={board:'l202',radius:3,prep:'gateway',pattern:'open',t:4};const keys={board:'board',id:'component',station:'station',source:'source',radius:'radius',prep:'prep',pattern:'pattern',time:'t',operation:'operation',herald:'herald'};
 for(let j=0;j<args.length;j+=2){const k=keys[args[j].replace(/^--/,'')];if(!k||args[j+1]==null)throw Error('Invalid argument pair.');
  options[k]=['board','prep','pattern','operation','herald'].includes(k)?args[j+1]:Number(args[j+1]);}
 if(!['birth-singlet','birth-marked','birth-symmetric','gateway','internal','compact-a','compact-b','phase-flat','dephased','half-exchange','half-marked','uniform','two-plus','two-i'].includes(options.prep)||
 !['open','external-cut','half-seam','cut-seam'].includes(options.pattern)||![1,4,12,60].includes(options.t))throw Error('Unknown acquisition setting.');
 const fetch0=globalThis.fetch;globalThis.fetch=async(p,o)=>{const u=new URL(p);if(u.protocol!=='file:')return fetch0(p,o);try{return new Response(await readFile(u));}catch{return new Response('Missing local asset',{status:404});}};
 const [packet,w]=await Promise.all([readFile(new URL('compact-cells.json',base)).then(b=>JSON.parse(b)),readFile(new URL('engine/material-wave.wasm',site))]);
 const caseInfo=await catalogueCell(packet,options,base),api=(await WebAssembly.instantiate(w)).instance.exports;
 const id=[options.board,options.component==null?'station':'footprint',caseInfo.id,caseInfo.formation.source_offset,'compact',options.radius,options.pattern,options.prep,options.t].join('-');
 if(options.operation!=null){
  if(!['none','source','partner','both'].includes(options.operation)||!['yes','no'].includes(options.herald))throw Error('Choose a source operation and --herald yes or no.');
  const data=JSON.parse(await readFile(new URL('compact-exchange-audit.json',base)));
  caseInfo.campaign_key=['catalogue',options.component==null?'station':'footprint',caseInfo.id,caseInfo.formation.source_offset,'r'+(caseInfo.completed_radius)].join('-');
  const result=heraldTrial(caseInfo,packet,data,api,options.operation,options.herald==='yes');
  console.log(JSON.stringify({formation:caseInfo.formation,completed_radius:caseInfo.completed_radius,result}));return;
 }
 const cfg={...options,id,fixture:caseInfo.id};
 const r=compactTrial(cfg,caseInfo,packet,api);console.log(JSON.stringify({cfg,formation:caseInfo.formation,completed_radius:caseInfo.completed_radius,reading:r.reading}));
}
run().catch(e=>{console.error(e);process.exitCode=1;});
