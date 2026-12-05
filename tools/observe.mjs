#!/usr/bin/env node
import {readOptions} from './options.mjs';
import {readFileSync} from 'node:fs';
import {createDetector,preparations,readers} from '../docs/LSS/observer-detector.js';
const {values:v}=readOptions({options:{help:{type:'boolean'},board:{type:'string',default:'l202'},prep:{type:'string',default:'plus'},reader:{type:'string',default:'local'},
  seed:{type:'string',default:'87'},trials:{type:'string',default:'1'},closed:{type:'boolean'},relay:{type:'boolean'}}});
if(v.help){console.log(`node tools/observe.mjs --board l13|l202 --prep central|peer|plus|minus|mixed --reader local|recombined --seed N --trials N [--closed] [--relay]

Operates the commissioned two-mode detector at the central observer and prints one JSON record per trial.
  --prep     The declared preparation: the excitation at the centre, at the peer, or shared with phase +, phase − or mixed.
  --reader   local reads the occupancy of the central mode. recombined reads after the two modes are recombined.
  --closed   Closes the aperture. The detector then records no click.
  --relay    Adds the copy of each record that the supplier acknowledges.
  --seed     Unsigned 32-bit seed (default 87). --trials: 1 to 1,000,000 fresh copies (default 1).

The outcome of a trial is a fixed function of the seed and the trial number. Two settings with the same click
probability therefore return identical records under one seed. Use another seed for an independent sample.
The detector is an ideal commissioned model with one excitation. Its click compares occupations. It measures
no range, bearing or elapsed time.`);process.exit(0);}
const fail=message=>{console.error(message+' Use --help.');process.exit(2);};
const root=new URL('../docs/LSS/',import.meta.url),boards=JSON.parse(readFileSync(new URL('data/observer-volume.json',root))).boards;
if(!['l13','l202'].includes(v.board)||!Object.hasOwn(boards,v.board))fail('--board is l13 or l202.');
if(!preparations.includes(v.prep))fail('--prep is one of '+preparations.join(', ')+'.');
if(!readers.includes(v.reader))fail('--reader is local or recombined.');
if(!/^\d+$/.test(v.seed)||Number(v.seed)>0xffffffff)fail('--seed is a whole number from 0 to 4,294,967,295.');
if(!/^\d+$/.test(v.trials)||Number(v.trials)<1||Number(v.trials)>1000000)fail('--trials is a whole number from 1 to 1,000,000.');
const data=boards[v.board],shots=Number(v.trials),seed=Number(v.seed);
const detector=await createDetector(await WebAssembly.compile(readFileSync(new URL('engine/lss.wasm',root))));
const peer=(BigInt(data.address_base)+BigInt(data.suppliers[0])).toString();
for(let i=0;i<shots;i++){
  const local=detector.acquire({preparation:v.prep,reader:v.reader,open:!v.closed},v.board,data.observer_address,peer,seed,i);
  console.log(JSON.stringify({local,relayed:v.relay?{recipient:peer,acknowledged_record:{...local}}:null}));
}
