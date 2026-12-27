#!/usr/bin/env node
import fs from 'node:fs';
import {parseArgs} from 'node:util';
import {attachExtended,arms,experiments,runExperiment,decodeInputs,makeReplay,checkReplay,address} from '../docs/kernel/level-indexed/experiments.js';

import {decodeHands} from '../docs/kernel/level-indexed/hands.js';
import {handArms,handStudy} from '../docs/kernel/level-indexed/locate.js';
import {current} from './level-current.mjs';
import '../docs/player/level-reunion-data.js';
import '../docs/player/level-folded-data.js';

const help=`Large Defect Collider · the repair law
node tools/ldc.mjs list
node tools/ldc.mjs reunion
node tools/ldc.mjs folded
node tools/ldc.mjs current [--level 202|4] [--track]
node tools/ldc.mjs hands [--level 202|4] [--arm joint|first|second|blank|three|spread]
node tools/ldc.mjs run [--experiment flight] [--arm single] [--seed 1477]
     [--observer Ada|Bea] [--frame N] [--out replay.json] [--journal | --track]
node tools/ldc.mjs replay FILE
node tools/ldc.mjs verify
For current, compare one or two extra units at Ada with the four-counter reference. --track prints the one-unit contacts.
For run, a frame follows the pooled path for one free unit or the selected observer's journal otherwise.
For hands, each frame compares matched sections of local books after settlement. No shared clock is assumed.`;
function main(){
  const {values:v,positionals:[command,file,...extra]}=parseArgs({allowPositionals:true,options:{
    level:{type:'string'},law:{type:'string'},experiment:{type:'string'},arm:{type:'string'},seed:{type:'string'},observer:{type:'string'},
    frame:{type:'string'},out:{type:'string'},journal:{type:'boolean'},track:{type:'boolean'},help:{type:'boolean'}}});
  if(v.help || !command) return console.log(help);
  if(v.law && !['repair','level-indexed','level_indexed_repair'].includes(v.law)) throw Error('This Collider runs the repair law only.');
  if(extra.length || (command==='replay')!==Boolean(file)) throw Error(help);
  if(command==='hands'){
    if(Object.keys(v).some(k=>!['law','level','arm'].includes(k))) throw Error(help);
    const data=decodeHands(fs.readFileSync(new URL('../docs/kernel/level-indexed/hands.json',import.meta.url)));
    console.log(JSON.stringify(handStudy(data,Number(v.level??202),v.arm??'joint'),null,2));
    return;
  }
  if(command==='current'){
    if(Object.keys(v).some(k=>!['law','level','track'].includes(k))) throw Error(help);
    const data=decodeInputs(fs.readFileSync(new URL('../docs/kernel/level-indexed/inputs.json',import.meta.url)));
    const {track,...result}=current(data,Number(v.level??202));
    if(v.track){
      for(const row of track) console.log(JSON.stringify(row));
    }else console.log(JSON.stringify(result,null,2));
    return;
  }
  if(v.level) throw Error('--level is only available with hands or current');
  if(command!=='run' && Object.keys(v).some(k=>k!=='law')) throw Error('These options require run');
  if(command==='list'){
    console.log('folded','archived','Which range rankings fit Ada’s two direct returns? Use the folded subcommand.');
    console.log('reunion','archived','Which path reached 28 first? Use the reunion subcommand.');
    console.log('current','reference/one/two','Can the local books distinguish a single release in traffic? Use the current subcommand.');
    console.log('hands',handArms.join('/'),'What do the pooled books reveal after settlement? Use the hands subcommand.');
    for(const [id,e] of Object.entries(experiments)) console.log(id,arms(id).join('/'),e.question);
    return;
  }
  if(command==='reunion'){
    console.log(JSON.stringify(globalThis.lirReunion,null,2));
    return;
  }
  if(command==='folded'){
    console.log(JSON.stringify(globalThis.lirFolded,null,2));
    return;
  }
  const data=decodeInputs(fs.readFileSync(new URL('../docs/kernel/level-indexed/inputs.json',import.meta.url)));
  if(command==='verify'||v.arm==='wide'||command==='replay'){
    attachExtended(data,fs.readFileSync(new URL('../docs/kernel/level-indexed/extended.json',import.meta.url)));
  }
  if(command==='verify'){
    for(const id of Object.keys(experiments)) for(const arm of arms(id)){
      const {summary:s}=runExperiment(data,id,arm);
      console.log('OK',id,arm,s.payments,'payments',s.tapeSHA256);
    }
    return;
  }
  if(command!=='run' && command!=='replay') throw Error(help);
  const input=file?JSON.parse(fs.readFileSync(file,'utf8')):null;
  if(file && !input?.summary) throw Error('Missing replay summary');
  const id=input?.summary.experiment??v.experiment??'flight';
  if(!Object.hasOwn(experiments,id)) throw Error('Unknown experiment');
  const arm=input?.summary.arm??v.arm??arms(id)[0];
  const result=runExperiment(data,id,arm,input?.summary.seed??Number(v.seed??1477));
  const observer=['Ada','Bea'].indexOf(v.observer??'Ada');
  const replay=input??makeReplay(result.summary,observer,Number(v.frame??0));
  checkReplay(replay,result);
  if(v.journal && v.track) throw Error('Choose --journal or --track');
  if(v.track && !result.track.length) throw Error('Only a single release determines a unique path.');
  if(v.out) fs.writeFileSync(v.out,JSON.stringify(replay,null,2)+'\n',{flag:'wx'});
  if(v.journal || v.track){
    const a=data.openings[arm==='wide'?'wide':experiments[id].key], reader=result.summary.readers[observer];
    for(const row of v.track?result.track:result.books[observer]){
      console.log(JSON.stringify({...row,law:data.law,id,arm,observer:v.journal?reader.address:undefined,
        sender:address(a,row.from),recipient:address(a,row.to)}));
    }
  }else console.log(JSON.stringify(replay,null,2));
}
try{main();} catch(e){console.error(e.message);process.exitCode=1;}
