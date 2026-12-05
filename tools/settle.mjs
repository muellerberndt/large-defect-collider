#!/usr/bin/env node
/** Settle a native region from its seed and print a census of the primary repair as JSON. */
import {parseArgs} from 'node:util';
import {totalmem} from 'node:os';
import {nativeRegion,settle} from '../docs/LSS/native-settlement.js';

const usage=`node tools/settle.mjs --level N [--radius R] [--center KEY] [--seed S]

Replays the primary repair of the Reciprocal Seam law from the seed and counts its records.
  --level N    A complete sphere of level 1 to 13, or 202 for a region of the Level 202 chart.
               A complete sphere takes about 53 bytes per owner: 1.1 GB on Level 10, 4.4 GB on
               Level 11, 18 GB on Level 12 and 71 GB on Level 13.
  --radius R   On Level 202, every owner within R native gateways of the centre.
  --center K   Chart key of the centre on Level 202 (default: observer 0).
  --seed S     Another unsigned 64-bit seed gives a fresh preparation under the same rule.

A gateway that both owners offer is served once. A double facing a vacancy forms two
singles, a strict service. Any other served pair is quiet. An unoffered gateway abstains.
On Level 202 the records within R minus 96 gateways of the centre are those of the full
sphere, because no service depends on a gateway more than 96 gateways away in the registered runs.`;
const {values:v}=parseArgs({options:{help:{type:'boolean'},level:{type:'string'},radius:{type:'string'},center:{type:'string'},seed:{type:'string'}}});
if(v.help||v.level==null){console.log(usage);process.exit(v.help?0:2);}
const whole=(text,name)=>{if(!/^\d+$/.test(text??'')){console.error(name+' is a whole number.');process.exit(2);}return Number(text);};
try{
  const level=whole(v.level,'--level'),started=performance.now();
  // Refuse a region whose arrays exceed the memory of this machine, with the size it would need.
  const owners=level===202?1+1.5*whole(v.radius??'0','--radius')*(whole(v.radius??'0','--radius')+1):level>=1&&level<=13?20*4**level:0,needed=53*owners;
  if(needed>.8*totalmem())throw Error('This region has '+owners.toLocaleString('en-US')+' owners and needs about '+(needed/1e9).toFixed(1)+' GB. This machine has '+(totalmem()/1e9).toFixed(0)+' GB. Choose a smaller sphere or radius.');
  const region=nativeRegion({level,seed:v.seed,radius:v.radius==null?undefined:whole(v.radius,'--radius'),center:v.center==null?undefined:whole(v.center,'--center')});
  const rows=settle(region),tally=values=>{const t=[0,0,0];for(const x of values)t[x]++;return t;};
  console.log(JSON.stringify({schema:'ldc.primary-settlement.census.v1',release:'20261203-electric-seams-v1',level,seed:region.seed.toString(),
    radius:region.radius,owners:region.owners,gateways:rows.gateways,gateways_served:rows.served,strict:rows.strict,quiet:rows.quiet,abstained:rows.abstained,highest_rank:rows.maxDepth,
    home_loads_0_1_2:tally(rows.home),settled_loads_0_1_2:tally(rows.load),owners_with_a_formed_partner:rows.formed.reduce((n,x)=>n+(x===2),0),
    seconds:Number(((performance.now()-started)/1000).toFixed(1)),
    reading:'Counts of the primary repair records of every owner in the region. Loads and services are records of the observers at their gateways. A particle name needs the readings listed in the Standard Model table.'},null,1));
}catch(error){console.error(error.message);process.exit(1);}
