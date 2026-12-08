#!/usr/bin/env node
// Print the gateway wiring of one complete sphere as JSON: owners, peers, back, enrolled.
// Usage: node export_wiring.mjs LEVEL [SEED]. A gateway is enrolled when its settled status is 0 or 1.
import {nativeRegion,settle} from '../../docs/LSS/native-settlement.js';

const [level,seed]=process.argv.slice(2);
if(!/^\d+$/.test(level??'')||Number(level)<1||Number(level)>8||(seed!==undefined&&!/^\d+$/.test(seed))){
  console.error('Usage: node export_wiring.mjs LEVEL(1..8) [SEED]');
  process.exit(2);
}
const region=nativeRegion(seed===undefined?{level:Number(level)}:{level:Number(level),seed});
const settled=settle(region),n=region.owners,enrolled=new Array(3*n);
for(let i=0;i<3*n;i++)enrolled[i]=(settled.words[i]>>4)!==3?1:0;
process.stdout.write(JSON.stringify({level:Number(level),seed:String(region.seed),owners:n,
  peers:Array.from(region.peers),back:Array.from(region.back),enrolled}));
