#!/usr/bin/env node
import {readFile,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {custodyMenu,custodyTrial} from '../docs/LSS/compact-custody.js';
const root=new URL('../docs/LSS/',import.meta.url),args=process.argv.slice(2),sha=b=>createHash('sha256').update(b).digest();
async function run(){
 if(args.includes('--help')){console.log('node tools/custody-campaign.mjs --run | --verify | --trial ID [--detail]');return;}
 const data=await Promise.all(['data/compact-custody-routes.json','engine/material-wave.wasm'].map(p=>readFile(new URL(p,root))));
 const survey=JSON.parse(data[0]),api=(await WebAssembly.instantiate(data[1])).instance.exports,menu=custodyMenu(survey);
 const lookup=new Map(survey.routes.map(r=>[r.board+'/'+r.id,r])),exec=(c,d)=>custodyTrial(c,lookup.get(c.board+'/'+c.route),survey,api,d);
 if(args[0]==='--trial'){const cfg=menu.find(v=>v.id===args[1]);if(!cfg)throw Error('Unknown custody trial.');
 const v=exec(cfg,args.includes('--detail'));console.log(JSON.stringify({cfg,reading:v.reading,receipts:v.receipts,...(args.includes('--detail')?{frames:v.frames}:{})}));return;}
 if(args.length!==1||!['--run','--verify'].includes(args[0]))throw Error('Choose --run or --verify.');
 const stats={completed:menu.length,by_board:{l13:0,l202:0},certified_receiver_energy:0,full_original_returns:0,full_original_shots:0,
  partial_gateway_controls:0,central:[],examples:{}},ledger=[];
 for(const cfg of menu){
  const v=exec(cfg,false),r=v.reading;ledger.push(sha(JSON.stringify(r)));stats.by_board[cfg.board]++;
  stats.certified_receiver_energy+=Number(r.energy_interval[0]<=v.localEnergy&&v.localEnergy<=r.energy_interval[1]);
  if(cfg.cap===6&&['stock','both'].includes(cfg.protocol)){stats.full_original_returns+=r.reference_reunion_hits;stats.full_original_shots+=cfg.shots;}
  stats.partial_gateway_controls+=Number(cfg.cap<6);
  if(cfg.route==='observer0'&&cfg.cap===6)stats.central.push({id:cfg.id,reading:r});
 }
 stats.examples={original:'l202-observer0-custody-both-6',report:'l202-observer0-custody-report-only-6',dephased:'l202-observer0-custody-measured-code-6',replacement:'l202-observer0-custody-replacement-6',level13:'l13-observer0-custody-both-6'};
 const bytes=Buffer.concat(ledger),result={schema:1,...stats,receipt_sha256:sha(bytes).toString('hex'),input_sha256:data.map(x=>sha(x).toString('hex'))};
 for(const [p,b] of [['data/compact-custody.json',Buffer.from(JSON.stringify(result,null,2)+'\n')],['data/custody-receipts.bin',bytes]]){
  if(args[0]==='--run')await writeFile(new URL(p,root),b);else if(!(await readFile(new URL(p,root))).equals(b))throw Error('Mismatched '+p);
 }
 const {central,...summary}=stats;console.log(JSON.stringify(summary));
}
run().catch(e=>{console.error(e);process.exitCode=1;});
