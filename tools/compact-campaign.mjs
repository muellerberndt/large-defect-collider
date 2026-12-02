#!/usr/bin/env node
import {readFile,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {compactMenu,compactTrial} from '../docs/LSS/compact-exchange.js';
const args=process.argv.slice(2),root=new URL('../docs/LSS/',import.meta.url),sha=v=>createHash('sha256').update(v).digest();
async function main(){
 if(args.includes('--help')){console.log('node tools/compact-campaign.mjs --run | --verify | --trial ID [--detail]');return;}
 const bytes=await Promise.all(['data/compact-cells.json','engine/material-wave.wasm'].map(p=>readFile(new URL(p,root))));
 const packet=JSON.parse(bytes[0]),api=(await WebAssembly.instantiate(bytes[1])).instance.exports;
 const menu=compactMenu(packet),by=new Map(packet.cases.map(r=>[r.id,r])),execute=(c,d)=>compactTrial(c,by.get(c.fixture),packet,api,d);
 if(args[0]==='--trial'){const cfg=menu.find(c=>c.id===args[1]);if(!cfg)throw Error('Invalid compact trial ID.');
  const v=execute(cfg,args.includes('--detail'));console.log(JSON.stringify({cfg,reading:v.reading,...(args.includes('--detail')?{frames:v.frames}:{} )}));return;}
 if(args.length!==1||!['--run','--verify'].includes(args[0]))throw Error('Supply --run or --verify.');
 const hashes=[],stats={completed:menu.length,by_board:{l202:0,l13:0},compact_preparations:0,compact_escaped:0,compact_position_trials:0,
  exact_spectral_reads:0,spectral_passed:0,first_gateway_reads:0,gateway_prepared_dark_clicks:0,internal_port_reads:0,internal_port_dark_clicks:0,
  two_home_trials:0,two_home_external_clicks:0,examples:{},diagnostics:[],equal_position_comparisons:0,position_witness:null};
 const twins=new Map();
 for(const c of menu){const v=execute(c,false),r=v.reading;
  hashes.push(sha(JSON.stringify(r)));stats.by_board[c.board]++;
  if(['compact-a','phase-flat','dephased'].includes(c.prep)&&c.t!==60){
   const key=[c.fixture,c.radius,c.pattern,c.t].join('/'),reads=twins.get(key)??{};
   reads[c.prep]=r;twins.set(key,reads);
   if(reads['phase-flat']&&reads.dephased&&reads['compact-a']){
    const a=reads['compact-a'],b=reads['phase-flat'],d=reads.dephased;
    if(JSON.stringify(a.initial_home_port_hits)!==JSON.stringify(b.initial_home_port_hits)||JSON.stringify(b.initial_home_port_hits)!==JSON.stringify(d.initial_home_port_hits))throw Error('Matched sharp input readings differ.');
    stats.equal_position_comparisons++;
    if(c.fixture===4293383343&&c.radius===5&&c.pattern==='open'&&c.t===12)stats.position_witness=
     {entropy:a.initial_position_entropy_bits,energy:[a.energy,b.energy,d.energy],intervals:[a.energy_interval,b.energy_interval,d.energy_interval],
      outside:[a.outside_clicks,b.outside_clicks,d.outside_clicks]};
   }
  }
  if(r.phase_frequency){stats.exact_spectral_reads++;stats.spectral_passed+=Number(r.phase_frequency.passed);}
  if(['compact-a','compact-b'].includes(c.prep)&&['open','external-cut'].includes(c.pattern)){stats.compact_preparations++;stats.compact_escaped+=r.outside_clicks;stats.compact_position_trials+=r.shots;}
  if(c.pattern==='open'&&c.prep==='gateway'){stats.first_gateway_reads+=r.shots;stats.gateway_prepared_dark_clicks+=r.center_compact_clicks;}
  if(c.pattern==='open'&&c.prep==='internal'){stats.internal_port_reads+=r.shots;stats.internal_port_dark_clicks+=r.center_compact_clicks;}
  if(c.pattern==='open'&&c.prep.startsWith('two-')){stats.two_home_trials+=r.shots;const p=by.get(c.fixture).partner_cell;stats.two_home_external_clicks+=r.shots-r.all_cell_hits[0]-r.all_cell_hits[p];}
  if(c.fixture===4293383343&&c.radius===5&&[12,60].includes(c.t)){
   stats.diagnostics.push({id:c.id,frequency:r.phase_frequency,energy:r.energy,energy_interval:r.energy_interval,outside:r.outside_clicks,compact:r.center_compact_clicks,entropy:r.observed_position_entropy_bits});
  }
 }
 stats.examples={localized:'l202-4293383343-compact-5-open-compact-a-12',long:'l202-4293383343-compact-5-open-compact-a-60',gateway:'l202-4293383343-compact-5-open-gateway-12',delivery:'l202-4293383343-compact-5-open-internal-12',broken:'l202-4293383343-compact-5-cut-seam-compact-a-12',protected:'l202-4293383343-compact-5-cut-seam-compact-b-12'};
 const records=Buffer.concat(hashes);
 const summary={schema:1,...stats,receipt_sha256:sha(records).toString('hex'),inputs:bytes.map(b=>sha(b).toString('hex'))};
 for(const [p,b]of [['data/compact-campaign.json',Buffer.from(JSON.stringify(summary,null,2)+'\n')],['data/compact-receipts.bin',records]]){
  if(args[0]==='--run')await writeFile(new URL(p,root),b);else if(!(await readFile(new URL(p,root))).equals(b))throw Error('Mismatched '+p);
 }
 const {diagnostics,...brief}=stats;console.log(JSON.stringify(brief));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
