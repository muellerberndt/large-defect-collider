#!/usr/bin/env node
// Freeze sources by geometry, sharp orientation and address before running any native mode detector.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readIndexManifest,readIndexBoard,outcomeRow} from '../docs/LSS/campaign-index-core.js';
import {catalogueCell} from '../docs/LSS/compact-source.js';
import {heraldTrial} from '../docs/LSS/birth-herald.js';

const site=new URL('../docs/LSS/',import.meta.url),base=new URL('data/',site);
const read=name=>readFile(new URL(name,base)),sha=b=>createHash('sha256').update(b).digest('hex');
const nativeFetch=globalThis.fetch;
globalThis.fetch=async (request,options)=>{
 const url=new URL(request);
 if(url.protocol!=='file:')return nativeFetch(request,options);
 try{return new Response(await readFile(url));}catch{return new Response('Missing local asset',{status:404});}
};
const mode=process.argv[2];assert(['--run','--verify'].includes(mode),'Use --run or --verify');
const [geometry,projector,engine]=await Promise.all([read('compact-cells.json'),read('compact-exchange-audit.json'),readFile(new URL('engine/material-wave.wasm',site))]);
const packet=JSON.parse(geometry),certificate=JSON.parse(projector),api=(await WebAssembly.instantiate(engine)).instance.exports;
const indexBase=new URL('archive-index/',base),indexManifest=await readIndexManifest(indexBase);
const frozen=[];
for(const board of ['l13','l202']){
 const index=await readIndexBoard(indexManifest,board,indexBase);
 const avoided=new Set(packet.cases.filter(c=>c.board===board).map(c=>c.formation.source_offset));
 const groups=new Map(),cols=index.columns;
 for(let i=0;i<index.domain.rows;i++){
  if(avoided.has(cols.source_delta[i]))continue;
  const shape=indexManifest.classes[cols.shape_class[i]]??'supplemental';
  const group=shape+'/'+cols.birth_sign[i];if(!groups.has(group))groups.set(group,[]);
  groups.get(group).push(i);
 }
 assert.equal(groups.size,10,'Expected five coverage/shape categories and both original load orientations');
 for(const [stratum,pool] of [...groups.entries()].sort((a,b)=>a[0].localeCompare(b[0],'en'))){
  assert(pool.length>=4);
  for(let k=0;k<4;k++){
   const row=outcomeRow(index,pool[Math.floor((2*k+1)*pool.length/8)]);
   frozen.push({board,stratum,source:row.source,partner:row.partner,rank:row.formation_rank,
    component:row.shape_class?row.record:null,station:row.shape_class?null:row.supplemental_stations[0]});
  }
 }
}
const cases=[],stats={schema:1,completed:0,by_board:{l13:0,l202:0},issued_classification_births:0,
 eligible_sources:frozen.length,unmoved_accepted:0,single_swap_source_yes:0,single_swap_source_issued:0,
 double_swap_either_yes:0,double_swap_issued:0,accepted_clock_intervals:0,accepted_energy_intervals:0,
 accepted_terminal_external_clicks:0,accepted_terminal_position_surveys:0,
 source_selection_sha256:sha(JSON.stringify(frozen)),inputs_sha256:[geometry,projector,engine].map(sha),cases};
for(const source of frozen){
 const f=await catalogueCell(packet,{...source,radius:5},base);
 assert.equal(f.formation.partner_offset,source.partner);assert.equal(f.formation.formation_rank,source.rank);
 const kind=source.component==null?'station':'footprint';
 f.campaign_key=['catalogue',kind,f.id,source.source,'r'+f.completed_radius].join('-');
 const records=[];
 for(const [operation,herald] of [['none',true],['source',true],['both',true],['source',false]]){
  const row=heraldTrial(f,packet,certificate,api,operation,herald),cohort=row.classification_cohort;
  stats.completed++;stats.by_board[source.board]++;stats.issued_classification_births+=row.shots_per_instrument;
  if(operation==='none')stats.unmoved_accepted+=cohort[0]+cohort[1];
  if(operation==='source'&&herald){stats.single_swap_source_yes+=cohort[0];stats.single_swap_source_issued+=row.shots_per_instrument;}
  if(operation==='both'){stats.double_swap_either_yes+=cohort[0]+cohort[1];stats.double_swap_issued+=row.shots_per_instrument;}
  for(const b of [0,1]){
   if(!row.branch_readings[b])continue;
   const reading=row.branch_readings[b],last=row.journal.at(-1).position;
   stats.accepted_clock_intervals+=Number(reading.phase.interval[0]<=3&&3<=reading.phase.interval[1]);
   stats.accepted_energy_intervals+=Number(reading.energy_interval[0]<=3&&3<=reading.energy_interval[1]);
   stats.accepted_terminal_position_surveys+=last.denominators[b];
   stats.accepted_terminal_external_clicks+=last.denominators[b]-last.hits[b][b];
  }
  records.push({operation,herald,cohort,branch_readings:row.branch_readings,sha256:sha(JSON.stringify(row))});
 }
 const request=new URLSearchParams({board:source.board,[kind==='station'?'station':'id']:String(f.id),source:String(source.source),catalogue:'1',operation:'source',herald:'true',branch:'0',time:'16'});
 cases.push({...source,complete_radius:f.completed_radius,replay:'campaign-herald.html?'+request,records});
}
const file=new URL('birth-herald-strata.json',base),serialized=JSON.stringify(stats,null,2)+'\n';
if(mode==='--run')await writeFile(file,serialized);
else assert((await readFile(file,'utf8'))===serialized,'Stratified acquisitions differ from published receipts');
const {cases:ignored,...summary}=stats;console.log(summary);
