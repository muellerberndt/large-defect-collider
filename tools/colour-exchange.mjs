#!/usr/bin/env node
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {colourMenu,colourTrial} from '../docs/LSS/colour-exchange.js';
const root=new URL('../docs/LSS/',import.meta.url),args=process.argv.slice(2),sha=b=>createHash('sha256').update(b).digest();
async function main(){
 if(args.includes('--help')){console.log('node tools/colour-exchange.mjs --run | --verify | --trial ID [--detail]');return;}
 const input=await Promise.all(['data/colour-routes.json','engine/colour.wasm'].map(p=>readFile(new URL(p,root))));
 const menu=colourMenu(JSON.parse(input[0])),api=(await WebAssembly.instantiate(input[1])).instance.exports;
 if(args[0]==='--trial'){const c=menu.find(x=>x.id===args[1]);if(!c)throw Error('Unknown colour trial.');
  const v=colourTrial(c,api,args.includes('--detail'));console.log(JSON.stringify({cfg:c,reading:v.reading,...(args.includes('--detail')?{frames:v.frames.map(f=>({time:f.time,port:f.port,compact:f.compact,freeCompact:f.freeCompact,tv:f.tv}))}:{})}));return;}
 if(args.length!==1||!['--verify','--run'].includes(args[0]))throw Error('Use --run, --verify or --trial.');
 const receipts=[],stats={completed:menu.length,by_board:{l13:0,l202:0},singlet_comparisons:0,
   max_singlet_position_TV:0,independent_spectral_tests:0,spectral_passes:0,ground_clocks:[],contrast_examples:[],pointer_exposures:0};
 for(const c of menu){
  const r=colourTrial(c,api),v=r.reading;receipts.push(sha(JSON.stringify(v)));stats.by_board[c.board]++;
  stats.pointer_exposures+=c.shots*(c.n+c.n+2)+c.phaseShots*(4+(v.one_stock_clocks?12:0));
  if(c.flavor==='singlet'){stats.singlet_comparisons++;stats.max_singlet_position_TV=Math.max(stats.max_singlet_position_TV,r.fullTV);}
  if(v.free_reference_pass!==null){stats.independent_spectral_tests++;stats.spectral_passes+=Number(v.free_reference_pass);}
  if(c.fixture===4293383343&&c.flavor==='singlet'&&c.prep==='ground'&&c.t===6)stats.ground_clocks.push({n:c.n,clock:v.clock_energy,sum:r.freeSum,expected:r.expectedFrequency});
  if(c.fixture===4293383343&&c.n===18&&c.prep==='packed'&&c.t===3)stats.contrast_examples.push({flavor:c.flavor,reading:v.observed_contact_energy,compact:v.observed_adjacent_links[2]/c.shots,free:v.independent_compact_clicks/c.shots,tv:r.fullTV});
 }
 const bin=Buffer.concat(receipts),meta={schema:1,...stats,receipt_sha256:sha(bin).toString('hex'),
  input_sha256:input.map(b=>sha(b).toString('hex')),examples:{ground:'l202-4293383343-colour-exchange-18-singlet-ground-6',
  compact:'l202-4293383343-colour-exchange-18-singlet-packed-3',symmetric:'l202-4293383343-colour-exchange-18-symmetric-packed-3'}};
 for(const [p,d] of [['data/colour-exchange.json',Buffer.from(JSON.stringify(meta,null,2)+'\n')],['data/colour-exchange-receipts.bin',bin]]){
  if(args[0]==='--verify'){if(!(await readFile(new URL(p,root))).equals(d))throw Error('Mismatch '+p);}else await writeFile(new URL(p,root),d);
 }
 console.log(JSON.stringify(stats));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
