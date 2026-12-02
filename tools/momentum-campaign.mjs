#!/usr/bin/env node
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {momentumMenu,momentumTrial} from '../docs/LSS/recoil-spectrum.js';
const args=process.argv.slice(2),root=new URL('../docs/LSS/',import.meta.url),sha=b=>createHash('sha256').update(b).digest();
async function main(){
 if(args.includes('--help')){console.log('node tools/momentum-campaign.mjs --run | --verify | --trial ID');return;}
 const inputs=await Promise.all(['data/colour-routes.json','engine/exchange.wasm'].map(p=>readFile(new URL(p,root))));
 const menu=momentumMenu(JSON.parse(inputs[0])),api=(await WebAssembly.instantiate(inputs[1])).instance.exports;
 if(args[0]==='--trial'){const c=menu.find(r=>r.id===args[1]);if(!c)throw Error('Unknown momentum settings.');console.log(JSON.stringify({cfg:c,...momentumTrial(c,api)}));return;}
 if(args.length!==1||!['--run','--verify'].includes(args[0]))throw Error('Select --run, --verify or --trial.');
 const hashes=[],stats={completed:menu.length,by_board:{l13:0,l202:0},reference_settings:0,reference_mass_covered:0,
  native_settings:0,native_rejections:0,first_excluded_mode:{},readout_series:{},examples:{}};
 for(const c of menu){
  const r=momentumTrial(c,api),v=r.reading;hashes.push(sha(JSON.stringify(v)));stats.by_board[c.board]++;
  if(c.instrument==='exchange'){stats.native_settings++;stats.native_rejections+=Number(v.positive_relativistic_mass_excluded);
   if(v.positive_relativistic_mass_excluded)stats.first_excluded_mode[c.n]=Math.min(stats.first_excluded_mode[c.n]??999,Math.abs(c.mode));
  }else {stats.reference_settings++;stats.reference_mass_covered+=Number(v.reference_mass_interval_covers);}
  {
   const k=[c.fixture,c.n,c.instrument].join('/');
   (stats.readout_series[k]??=[]).push({mode:c.mode,k:v.measured_k,velocity:v.current,energy:v.energy,r:v.momentum_current_over_energy,interval:v.ratio_interval});
  }
 }
 stats.examples={rejected:'l202-4293383343-momentum-18-exchange-8',low:'l202-4293383343-momentum-18-exchange-1',
  positive:'l202-4293383343-momentum-18-dirac-heavy-8'};
 const receipts=Buffer.concat(hashes),summary={schema:1,...stats,receipt_sha256:sha(receipts).toString('hex'),input_sha256:inputs.map(b=>sha(b).toString('hex'))};
 for(const [file,blob] of [['data/momentum-campaign.json',Buffer.from(JSON.stringify(summary,null,2)+'\n')],['data/momentum-receipts.bin',receipts]]){
  if(args[0]==='--run')await writeFile(new URL(file,root),blob);else if(!(await readFile(new URL(file,root))).equals(blob))throw Error('Mismatch '+file);
 }
 const {readout_series,...counts}=stats;console.log(JSON.stringify(counts));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
