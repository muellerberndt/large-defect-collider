#!/usr/bin/env node
/** The field on the chart of observer 0 of a complete sphere in exact rational arithmetic: the chart, its checks, the exact steps and the chart export. */
import {writeFileSync,accessSync,existsSync,constants} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {readOptions} from './options.mjs';
import {sphereChart,chartExportChunks,fieldLevels} from '../docs/LSS/sphere-field.js';
import {levelReport,wholeStudy,documentHead,documentText,REGISTERED_SEED} from '../science/sphere_field/study.mjs';

const usage=`Usage: node tools/sphere-field.mjs [--steps N] [--out FILE | --output FILE]
       node tools/sphere-field.mjs --level L [--seed S | --full] [--steps N] [--export FILE] [--out FILE]

Reads the field on the chart of observer 0 of a complete icosahedral sphere in
exact rational arithmetic and prints one JSON document.

Without --level the tool runs the registered study: Levels 1 to 8 with the seeded
and the fully enrolled chart of each. Levels 1 to 4 are stepped exactly. Levels 5
to 8 give the counts of the chart alone. The study adds the registered step on a
patch of hexagons, the current response, the local forms on Levels 1 and 2, a run
of 200 steps on Level 4, two seeds with a ring of enrolled gateways outside the
component, and the controls. science/sphere_field/results.json is this document.

With --level the tool reads one chart: its digest and checks with the corner
identity, and on Levels 1 to 4 the conserved form, the Gauss sums, the
antisymmetric form, the dual scalar form, the signal cone, the records inside the
cone, the brackets and the support of one update. A seeded chart is also
compared with the fully enrolled chart of its sphere, step by step.

  --level L      The complete sphere of level ${fieldLevels.min} to ${fieldLevels.max}.
  --seed S       Seed of the settlement that enrols the gateways (default ${REGISTERED_SEED}).
  --full         Enrol every gateway. The seed plays no part.
  --steps N      Steps of the conservation run and of the potential run, 1 to 2000
                 (default 12). Exact stepping covers Levels 1 to 4.
  --export FILE  Write the chart as canonical JSON: owners, seams, the two faces and
                 the sign of each seam, areas and corner counts. Needs --level.
  --out FILE     Write the JSON document to FILE and print nothing. --output FILE
                 does the same.
  --help         Show this text.

The chart of observer 0 holds the owners of its enrolled component, the enrolled
gateways between them as seams, and the regions of the screen they enclose as
faces. It is built from the wiring and the settlement words of the whole sphere,
and no single observer holds it. A face step is one update of that chart and
no reading of a clock. The form Q is no calibrated energy. Every number is a
diagnostic of the computation.`;

const fail=message=>{console.error(message+' Use --help.');process.exit(2);};
const whole=(value,flag,low,high)=>{
  if(value===undefined)return undefined;
  if(!/^\d+$/.test(value.trim())||Number(value)<low||Number(value)>high)fail('Enter a whole number from '+low+' to '+high+' for --'+flag+'.');
  return Number(value);
};

const {values}=readOptions({options:{level:{type:'string'},seed:{type:'string'},full:{type:'boolean'},steps:{type:'string'},export:{type:'string'},
  out:{type:'string'},output:{type:'string'},help:{type:'boolean'}}});
if(values.help){console.log(usage);process.exit(0);}
if(values.out!==undefined&&values.output!==undefined)fail('Name one file with --out.');
const out=values.out??values.output;
const level=whole(values.level,'level',fieldLevels.min,fieldLevels.max),steps=whole(values.steps,'steps',1,2000);
if(values.seed!==undefined&&(!/^\d+$/.test(values.seed.trim())||BigInt(values.seed)>=1n<<64n))fail('Enter an unsigned 64-bit whole number for --seed.');
if(values.seed!==undefined&&values.full)fail('A fully enrolled chart has no seed.');
if(level===undefined&&(values.full||values.export!==undefined||values.seed!==undefined))fail('Name the level of the chart with --level.');
const seed=values.seed===undefined?REGISTERED_SEED:String(BigInt(values.seed));
// A file that cannot be written ends the run before any work.
for(const file of [out,values.export])if(file!==undefined)try{accessSync(existsSync(file)?file:dirname(resolve(file)),constants.W_OK);}catch{fail('Cannot write '+file+'.');}
try{
  if(level>4&&steps!==undefined)throw Error('Exact stepping covers Levels 1 to 4. Level '+level+' gives the counts of the chart alone.');
  let document;
  if(level===undefined)document={...documentHead({whole:true}),...wholeStudy({steps})};
  else{
    const chart=sphereChart({level,seed,full:values.full});
    if(values.export!==undefined)writeFileSync(values.export,[...chartExportChunks(chart)].join(''));
    const fine=!values.full&&level<=4?sphereChart({level,full:true}):null;
    document={...documentHead({seed,full:values.full}),level,enrollment:chart.enrollment,...levelReport(chart,{steps,fine})};
  }
  const text=documentText(document);
  if(out!==undefined)writeFileSync(out,text);else process.stdout.write(text);
}catch(error){
  console.error(error.message);
  process.exitCode=1;
}
