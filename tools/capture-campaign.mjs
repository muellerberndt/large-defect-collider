#!/usr/bin/env node
import {readFile,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {captureTrial,captureMenu} from '../docs/LSS/capture-lab.js';
const root=new URL('../docs/LSS/',import.meta.url),args=process.argv.slice(2),sha=b=>createHash('sha256').update(b).digest();
async function main(){
 if(args.includes('--help')){console.log('node tools/capture-campaign.mjs --run | --verify | --trial ID [--detail]');return;}
 const inputs=await Promise.all(['data/exchange-rings.json','data/capture-kernel.json','engine/exchange.wasm'].map(p=>readFile(new URL(p,root))));
 const rings=JSON.parse(inputs[0]),kernel=JSON.parse(inputs[1]),api=(await WebAssembly.instantiate(inputs[2])).instance.exports;
 const menu=captureMenu(rings),by=new Map(rings.rings.map(r=>[r.id,r]));
 const execute=(c,d)=>captureTrial(c,by.get(c.fixture),kernel,api,d);
 if(args[0]==='--trial'){const cfg=menu.find(c=>c.id===args[1]);if(!cfg)throw Error('Invalid capture trial.');
  const r=execute(cfg,args.includes('--detail'));console.log(JSON.stringify({cfg,reading:r.reading,...(args.includes('--detail')?r:{})}));return;}
 if(args.length!==1||!['--run','--verify'].includes(args[0]))throw Error('Choose --run, --verify or --trial.');
 const stats={completed:menu.length,by_board:{l13:0,l202:0},independent_balances:0,receiver_agreements:0,energy_delivering_runs:0,
  absorbing_runs:0,full_matched:0,full_matched_joint_clicks:0,inactive_controls:0,inactive_weight_changes:0,largest_front_fusion:null,collision_without_capture:null};
 const hashes=[];for(const c of menu){
  const r=execute(c,false),v=r.reading;hashes.push(sha(JSON.stringify(v)));stats.by_board[c.board]++;
  stats.independent_balances+=Number(v.independent_balance);stats.receiver_agreements+=Number(v.independent_receiver_agrees);
  stats.energy_delivering_runs+=Number(v.work_delta>0);stats.absorbing_runs+=Number(v.work_delta<0);
  if(c.sensor==='current-full'&&c.kick==='hold'&&(c.source==='d2-pi'&&!c.stored||c.source==='bound-pi'&&c.stored)){
   stats.full_matched++;stats.full_matched_joint_clicks+=v.changed_weight_joint;
  }
  if(['idle','even-exchange','detuned'].includes(c.sensor)){stats.inactive_controls++;stats.inactive_weight_changes+=v.changed_weight_joint;}
  if(c.board==='l202'&&c.sensor==='current-full'&&!c.stored&&c.source.endsWith('fronts')&&r.accepted>(stats.largest_front_fusion?.fraction??-1)){
   stats.largest_front_fusion={id:c.id,fraction:r.accepted,work:v.work_delta,adjacent:r.preKick.adjacent};
  }
  if(c.board==='l202'&&c.sensor==='current-full'&&!c.stored&&c.source==='far-fronts'&&c.kick==='hold'&&r.preKick.adjacent>(stats.collision_without_capture?.fraction??-1)){
   stats.collision_without_capture={id:c.id,fraction:r.preKick.adjacent,accepted:r.accepted,work:v.work_delta};
  }
 }
 const receipts=Buffer.concat(hashes),summary={schema:1,...stats,receipt_sha256:sha(receipts).toString('hex'),input_sha256:inputs.map(b=>sha(b).toString('hex'))};
 for(const [p,b] of [['data/capture-campaign.json',Buffer.from(JSON.stringify(summary,null,2)+'\n')],['data/capture-receipts.bin',receipts]]){
  if(args[0]==='--verify'){if(!(await readFile(new URL(p,root))).equals(b))throw Error('Mismatch '+p);}else await writeFile(new URL(p,root),b);
 }
 console.log(JSON.stringify(stats));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
