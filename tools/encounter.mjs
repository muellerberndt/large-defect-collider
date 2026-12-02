#!/usr/bin/env node
import {parseArgs} from 'node:util';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

const {values}=parseArgs({options:{
  help:{type:'boolean'}, board:{type:'string',default:'l202'},index:{type:'string',default:'0'},
  mode:{type:'string',default:'service'},pair:{type:'string',default:'original'},
  'axis-a':{type:'string',default:'Z'},'axis-b':{type:'string',default:'Z'}
}});
if(values.help) {
  console.log('node tools/encounter.mjs --board l13|l202 --index N --mode service|withhold|strict_control --pair original|encounter --axis-a X|Z --axis-b X|Z');process.exit(0);
}
const assets=new URL('../docs/LSS/',import.meta.url);
const path=name=>new URL(name,assets);
const mode=['service','withhold','strict_control'].indexOf(values.mode);
const pair=['original','encounter'].indexOf(values.pair);
const axes=[values['axis-a'],values['axis-b']].map(axis=>['X','Z'].indexOf(axis));
const index=Number(values.index);
if(!['l13','l202'].includes(values.board)||Math.min(mode,pair,...axes)<0||!Number.isSafeInteger(index)||index<0) {
  console.error('Invalid encounter settings. Use --help for the complete syntax.');process.exit(2);
}
const archive=JSON.parse(gunzipSync(readFileSync(path('data/encounters-'+values.board+'.json.gz'))));
if(!archive.rows[index]){console.error('Encounter index outside this archive.');process.exit(2);}
const record=Object.fromEntries(archive.columns.map((col,i)=>[col,archive.rows[index][i]]));
const labels=JSON.parse(readFileSync(path('data/collision-laws.json'),'utf8'));
const expected=labels.laws[[values.mode,values.pair,values['axis-a'],values['axis-b']].join('/')];
const {instance}=await WebAssembly.instantiate(readFileSync(path('engine/lss.wasm')));
const readings=labels.outcome_order.map((outcome,i)=>{
  const p=instance.exports.native_pair_quarters(mode,pair,...axes,i)/4;
  if(p!==expected[i])throw new Error('Rust result disagrees with registered detector law.');
  return {outcome,p};
});
console.log(JSON.stringify({board:values.board,index,archived_service:record,replica:{mode:values.mode,pair:values.pair,axes:[values['axis-a'],values['axis-b']],probabilities:readings}}));
