#!/usr/bin/env node
import {parseArgs} from 'node:util';
import {readFileSync} from 'node:fs';
import {createDetector} from '../docs/LSS/observer-detector.js';
const {values:v}=parseArgs({options:{help:{type:'boolean'},board:{type:'string',default:'l202'},prep:{type:'string',default:'plus'},reader:{type:'string',default:'local'},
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
const root=new URL('../docs/LSS/',import.meta.url),data=JSON.parse(readFileSync(new URL('data/observer-volume.json',root))).boards[v.board];
const shots=Number(v.trials),seed=Number(v.seed);
if(!data||!Number.isSafeInteger(shots)||shots<1||shots>1000000||!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff){console.error('Invalid board, seed or number of trials. See --help.');process.exit(2);}
const detector=await createDetector(await WebAssembly.compile(readFileSync(new URL('engine/lss.wasm',root))));
const peer=(BigInt(data.address_base)+BigInt(data.suppliers[0])).toString();
for(let i=0;i<shots;i++){
  const local=detector.acquire({preparation:v.prep,reader:v.reader,open:!v.closed},v.board,data.observer_address,peer,seed,i);
  console.log(JSON.stringify({local,relayed:v.relay?{recipient:peer,acknowledged_record:{...local}}:null}));
}
