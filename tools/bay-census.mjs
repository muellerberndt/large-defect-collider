#!/usr/bin/env node
/** Certify both readers of the strict pair code on the shipped strict column and list the strict births they mount on. */
import {readFile} from 'node:fs/promises';
import {writeFileSync,accessSync,constants} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {readOptions} from './options.mjs';
import {bayCensusReport,canonical} from '../docs/LSS/bay-census.js';
import {registeredSeeds} from '../docs/LSS/native-preparation.js';

const usage=`Usage: node tools/bay-census.mjs [--level L] [--seed S] [--out FILE | --output FILE]

Compiles both readers of the strict pair code from the shipped strict column and its
adjoint, certifies them in exact arithmetic and lists every strict birth of each
complete sphere with the journal of its reading owner. Prints one JSON document.

  certificates  One per orientation and declared link value of −6, −3, 0, 3 and 6 thirds:
                five bays, each seen from its two ends. Each holds the named exact checks
                of the full strict sector, of the strict-only bay of one blank input and
                four written words, and of the strict-only bay inside the sector: the echo
                J_b = I − (b − β)(b − β)ᵀ, the phase test, the logged-read identity of both
                readers with the two intertwining identities, the reserved three-read tree,
                the phase gates R(pi/4) and R(pi/2) with the quadrature read, the electric
                factor, two controls (the collar coin copied before the phase read and the
                pointer copied before the uncompute) and two checks of the published gate.
                A check is tagged separating when a named altered apparatus fails it. It
                is tagged construction when it holds for every column and every 0/1 flag
                by the way its operator is built, or follows from another check of the
                list: it tests the arithmetic and separates no column and no 0/1 flag.
                Each certificate carries the three conditions that remain with the reader
                and the SHA-256 of its canonical JSON.
  levels        Every strict birth of the settlement replayed from the seed, mounted at
                both ends: reading owner, peer, gateway slots, service rank, orientation,
                loads before the birth, the link reference, the quiet services at the
                reading owner after the birth, the last productive version D of the
                reading owner with the shell sizes s_1 … s_D, and the certificate of the
                orientation. The census runs no reader on a sphere. It assigns to each end
                of a birth the certificate of its orientation at the link reference. The
                two certificates are one bay seen from its two ends.

  --level L     One level or a range A-B of complete spheres, level 1 to 6 (default 1-4).
                Levels 1 to 4 take about a second and print 0.6 MB. Level 5 takes a few
                seconds and prints 2 MB. Level 6 takes about a minute and prints 14 MB.
  --seed S      Another unsigned 64-bit seed gives a fresh preparation under the same rule
                (default: the registered seed ${registeredSeeds.sphere}).
  --out FILE    Write the document there. Without it the document is printed.
                --output FILE is the same option under the name of the other tools.

The census over all births is a census of the replay. No single observer holds it. A
version counts the reading owner's own records and is no elapsed time. D is no time that
two owners share. A service rank places a service after the earlier services at its two
owners and their neighbours. It is no time. The link value 0 of a mount is the declared
reference of the law, from which the law counts changes. No owner reads it. A link value
is in thirds of the electric charge unit. The readers are commissioned apparatus on a
fresh private copy of the birth, and no reading is an archived detector acquisition.`;

const release='20261203-electric-seams-v1',nativeKernel='18e3153e4cdb4ee1e436a6807e6e43aa17cc34e5f7e7bee6fe30abab2518ebc1';
const {values:v}=readOptions({options:{help:{type:'boolean'},level:{type:'string',default:'1-4'},seed:{type:'string'},out:{type:'string'},output:{type:'string'}}});
if(v.help){console.log(usage);process.exit(0);}
const fail=message=>{console.error(message+' Use --help.');process.exit(2);};
if(v.out!=null&&v.output!=null)fail('--out and --output name the same file. Give one.');
const out=v.out??v.output;
if(!/^\d+(-\d+)?$/.test(v.level))fail('--level is one level or a range such as 1-4.');
const [low,high=low]=v.level.split('-').map(Number);
if(low<1||high>6||high<low)fail('--level names complete spheres of level 1 to 6, lowest first.');
if(v.seed!=null&&(!/^\d{1,20}$/.test(v.seed)||BigInt(v.seed)>=1n<<64n))fail('--seed is an unsigned 64-bit integer.');
if(out)try{accessSync(dirname(resolve(out)),constants.W_OK);}catch{fail('Cannot write '+out+'.');}

// Sorted keys at every depth. A list of plain values and a short record stay on one line. A list of
// records takes one line per record.
function layout(value,pad=''){
  const flat=canonical(value),list=Array.isArray(value),inner=pad+' ';
  if(value===null||typeof value!=='object'||(list?value.every(x=>x===null||typeof x!=='object'):flat.length<=1200))return flat;
  return list?'[\n'+value.map(x=>inner+layout(x,inner)).join(',\n')+'\n'+pad+']'
    :'{\n'+Object.keys(value).sort().map(k=>inner+JSON.stringify(k)+': '+layout(value[k],inner)).join(',\n')+'\n'+pad+'}';
}

try{
  const bytes=await readFile(new URL('../docs/LSS/engine/lss.wasm',import.meta.url));
  const kernel=(await WebAssembly.instantiate(bytes)).instance.exports;
  const levels=Array.from({length:high-low+1},(_,i)=>low+i),seed=String(BigInt(v.seed??registeredSeeds.sphere));
  const report=bayCensusReport({kernel,levels,seed});
  const text=layout({...report,source:{release,seed,native_kernel_sha256:nativeKernel,
    engine_module_sha256:createHash('sha256').update(bytes).digest('hex'),electric_pin:report.law.electricPin,
    preparation:'Complete spheres settled from the seed by the primary repair. Enrolled gateways rebuilt from the gateway offers. The strict column and the booked exchange are the terms of the shipped kernel.'}});
  if(out)writeFileSync(out,text+'\n');else console.log(text);
}catch(error){
  console.error(error.message);
  process.exitCode=1;
}
