#!/usr/bin/env node
import {readFile} from 'node:fs/promises';
import {readOptions} from './options.mjs';
import {runWorkBay,strictBirths,mountedBirth} from '../docs/LSS/work-bay.js';

const whole=(value,flag)=>{
  if(value===undefined)return undefined;
  if(!/^-?\d+$/.test(value.trim()))throw new Error('Enter a whole number for --'+flag);
  return Number(value);
};
try{
  const {values}=readOptions({options:{
    level:{type:'string'},birth:{type:'string'},end:{type:'string'},'incoming-flux':{type:'string'},
    seed:{type:'string'},shots:{type:'string'},list:{type:'boolean'},refuse:{type:'boolean'},help:{type:'boolean'},
  }});
  if(values.help){
    console.log(`Usage: node tools/work-bay.mjs [--level 1-13] [--birth K] [--end 0|1]
       [--incoming-flux N] [--seed S] [--shots 1-4096] [--refuse]
       node tools/work-bay.mjs --level L --list

Mount the coherent work bay on strict birth K of the complete sphere of level L
(default Level 4, birth 0) from the registered seed and print its JSON receipt.
The reading owner is end 0 (the smaller address) or end 1 of the birth; its load
before the birth fixes the orientation. The incoming link value is in thirds of
the electric charge unit (default 0). Both readers share one echo of the joined
write, one neutral pointer and the owner's bay journal. The receipt lists the
exact certificates, both single reads, the reserved three-read tree, seeded shots
and the private-coin control. --refuse books no private collar custody: the
refusal runs nothing. --list prints the strict births of the sphere.`);
  }else{
    const level=whole(values.level,'level')??4;
    if(values.list){
      console.log(JSON.stringify(strictBirths(level).map((b,i)=>({birth:i,...mountedBirth(b,0)})),null,2));
    }else{
      const kernel=(await WebAssembly.instantiate(await readFile(new URL('../docs/LSS/engine/lss.wasm',import.meta.url)))).instance.exports;
      const booking=values.refuse?{prepared_source:true,private_collar_custody:false,booked_operation:true}:undefined;
      console.log(JSON.stringify(runWorkBay({kernel,level,birth:whole(values.birth,'birth')??0,end:whole(values.end,'end')??0,
        incomingFlux:whole(values['incoming-flux'],'incoming-flux')??0,seed:whole(values.seed,'seed')??1,
        shots:whole(values.shots,'shots')??256,booking}),null,2));
    }
  }
}catch(error){
  console.error(error.message);
  process.exitCode=1;
}
