#!/usr/bin/env node
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {exchangeMenu,exchangeTrial} from '../docs/LSS/exchange-lab.js';
const root=new URL('../docs/LSS/',import.meta.url),args=process.argv.slice(2);
const sha=b=>createHash('sha256').update(b).digest();
const check=(c,s)=>{if(!c)throw Error(s);};
const data=async p=>readFile(new URL(p,root));
async function run(){
 if(args.includes('--help')){console.log('node tools/exchange-campaign.mjs --run | --verify | --trial ID [--detail]');return;}
 const input=await Promise.all(['data/exchange-rings.json','engine/exchange.wasm'].map(data));
 const survey=JSON.parse(input[0]),api=(await WebAssembly.instantiate(input[1])).instance.exports;
 const menu=exchangeMenu(survey),rigs=new Map(survey.rings.map(s=>[s.id,s]));
 const replay=(c,d)=>exchangeTrial(c,rigs.get(c.fixture),api,d);
 if(args[0]==='--trial'){const c=menu.find(r=>r.id===args[1]);check(c,'Unknown exchange trial.');
  const r=replay(c,args.includes('--detail'));console.log(JSON.stringify({cfg:c,reading:r.reading,...(args.includes('--detail')?r:{})}));return;}
 check(args.length===1&&['--run','--verify'].includes(args[0]),'Supply --run, --verify or --trial.');
 const ledger=[],results=new Map(),stats={completed:menu.length,by_board:{l202:0,l13:0},pointer_exposures:0,held_clock_settings:0,
  held_clock_passed:0,uniform_rest_trials:0,uniform_exchange_clicks:0,pair_trials:0,pair_neighbor_clicks:0,pair_shots:0,
  pair_against_separated_reference:[],signed_kick_pairs:[],side_openings:[],examples:{}};
 for(const c of menu){const r=replay(c,false),v=r.reading;
  results.set(c.id,v);ledger.push(sha(JSON.stringify(v)));stats.by_board[c.board]++;
  stats.pointer_exposures+=c.shots*(2*v.open_seams+4+v.ports+Number(v.neighbor_clicks!==null));
  if(v.clock_pass!==null){stats.held_clock_settings++;stats.held_clock_passed+=Number(v.clock_pass);}
  if(v.rest_exchange_reference===0){stats.uniform_rest_trials++;stats.uniform_exchange_clicks+=r.energy.reduce((a,b)=>a+b.value,0);}
  if(v.dispersed_reference_energy!==null){stats.pair_trials++;stats.pair_neighbor_clicks+=v.neighbor_clicks;stats.pair_shots+=c.shots;}
 }
 for(const ring of survey.rings){
  const prefix=[ring.board,ring.id,'exchange'].join('-'),get=(g,p,m,t)=>results.get([prefix,g,p,m,t].join('-'));
  for(const t of [1,3,6]){
   const a=get('ring','single',1,t),b=get('ring','single',-1,t);
   check(a.translation_matching_modes.length===1&&a.translation_matching_modes[0]===1&&b.translation_matching_modes.length===1&&b.translation_matching_modes[0]===-1,'Translation reader missed the signed kick.');
   const k=2*Math.PI/ring.sites.length;
   const lo=(a.current_interval[0]-b.current_interval[1])/2,hi=(a.current_interval[1]-b.current_interval[0])/2;
   check(lo>0,'Signed recoil current unresolved.');
   stats.signed_kick_pairs.push({fixture:ring.id,t,measured_inertia:2*k/(a.measured_ring_current-b.measured_ring_current),
    interval:[k/hi,k/lo],finite_spacing_prediction:k/Math.sin(k)});
   const bound=get('ring','paired',9,t),split=get('ring','apart',9,t);
   const difference=split.observed_exchange_energy-bound.observed_exchange_energy;
   const interval=[split.exchange_energy_interval[0]-bound.exchange_energy_interval[1],split.exchange_energy_interval[1]-bound.exchange_energy_interval[0]];
   check(interval[0]>0&&interval[0]<=1&&interval[1]>=1,'Independent separation energy was not resolved.');
   const free=[];
   for(const [ka,kb] of [[0,9],[1,8],[2,7],[4,5]]){
    const a=get('ring','single',ka,t),b=get('ring','single',kb,t);
    const flo=a.exchange_energy_interval[0]+b.exchange_energy_interval[0]-bound.exchange_energy_interval[1];
    const fhi=a.exchange_energy_interval[1]+b.exchange_energy_interval[1]-bound.exchange_energy_interval[0];
    check(flo>0&&flo<=1&&fhi>=1,'Failed independent two-copy dissociation energy.');
    check(a.translation_matching_modes.includes(ka)&&b.translation_matching_modes.includes(kb),'Free momentum mismatch.');
    free.push({modes:[ka,kb],independent_energy:a.observed_exchange_energy+b.observed_exchange_energy,
      separation_energy:a.observed_exchange_energy+b.observed_exchange_energy-bound.observed_exchange_energy,interval:[flo,fhi]});
   }
   stats.pair_against_separated_reference.push({fixture:ring.id,t,difference,interval,free});
   stats.side_openings.push({fixture:ring.id,t,closed:bound.neighbor_probability,
    one:get('side','paired',9,t).neighbor_probability,six:get('six','paired',9,t).neighbor_probability});
  }
 }
 stats.examples={stationary:'l202-4293383343-exchange-ring-single-0-3',kick:'l202-4293383343-exchange-ring-single-1-3',
    bound:'l202-4293383343-exchange-ring-paired-9-6',separated:'l202-4293383343-exchange-ring-apart-9-6',
    marked:'l202-4293383343-exchange-ring-pointpair-0-6',bypass:'l202-4293383343-exchange-six-paired-9-6'};
 const records=Buffer.concat(ledger),summary=JSON.stringify({schema:1,...stats,input_sha256:input.map(b=>sha(b).toString('hex')),
  receipt_sha256:sha(records).toString('hex')},null,2)+'\n';
 for(const [file,blob] of [['data/exchange-campaign.json',Buffer.from(summary)],['data/exchange-receipts.bin',records]]){
  if(args[0]==='--verify')check((await data(file)).equals(blob),'Receipt mismatch '+file);else await writeFile(new URL(file,root),blob);
 }
 const {signed_kick_pairs,pair_against_separated_reference,side_openings,...totals}=stats;
 console.log(JSON.stringify({...totals,kick:signed_kick_pairs[1],pair:pair_against_separated_reference[2],bypasses:side_openings[2]}));
}
run().catch(e=>{console.error(e);process.exitCode=1;});
