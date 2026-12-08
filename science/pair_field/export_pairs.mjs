#!/usr/bin/env node
// Export the native wiring, the enrolled mask and the strict pairs of complete spheres for the
// pair-in-field analysis. One JSON file per level: <folder>/pairs_L<level>.json.
//
// Usage: node science/pair_field/export_pairs.mjs <output folder> <level> [<level> ...] [--seed S]
//
// Source: native replay from the registered seed (settle), the strict births of work-bay.js and the
// strict column of the shipped kernel. Each pair names both owners, their gateway slots, the loads
// before the birth and the service rank. A service rank orders the births. It is no clock reading.
// `tips` are the last productive versions of the two owners' journals (certifiedReach), `shells` the
// number of first receipts per version of end 0 (firstReceipts).
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {nativeRegion,settle} from '../../docs/LSS/native-settlement.js';
import {enrolledSphere,registeredSeeds} from '../../docs/LSS/native-preparation.js';
import {certifiedReach,firstReceipts} from '../../docs/LSS/causal-set.js';
import {materialTerms} from '../../docs/LSS/electric-field.js';
import {strictBirths,mountedBirth,nativeStrictWrite,ORIENTATIONS,CHARGE_THIRDS,STOCK_NAMES,BAY_LEVELS} from '../../docs/LSS/work-bay.js';

const args=process.argv.slice(2),at=args.indexOf('--seed');
const seed=at<0?registeredSeeds.sphere:args.splice(at,2)[1];
const [folder,...levels]=args;
if(!folder||!levels.length||!/^\d+$/.test(String(seed))||levels.some(l=>!/^\d+$/.test(l)||Number(l)<BAY_LEVELS.min||Number(l)>BAY_LEVELS.max)){
  console.error('Usage: node science/pair_field/export_pairs.mjs <output folder> <level 1-8> [<level> ...] [--seed S]');
  process.exit(2);
}
mkdirSync(folder,{recursive:true});
const kernel=(await WebAssembly.instantiate(readFileSync(new URL('../../docs/LSS/engine/lss.wasm',import.meta.url)))).instance.exports;

// The shipped strict column in both orientations. nativeStrictWrite refuses a column that differs
// from the joined write. changeThirds is the change of the link read outward from the left owner.
const strictWrite={};
for(const [name,[left,right]] of Object.entries(ORIENTATIONS)){
  nativeStrictWrite(kernel,left,right);
  strictWrite[name]={left:STOCK_NAMES[left],right:STOCK_NAMES[right],
    terms:materialTerms(kernel,'repair',left,right).map(t=>({coin:t.coin,collar:t.collar,left:STOCK_NAMES[t.left],right:STOCK_NAMES[t.right],
      amplitudeHalves:t.amplitudeHalves,changeThirds:t.changeThirds,
      chargeThirds:[CHARGE_THIRDS[t.left],CHARGE_THIRDS[t.right]]}))};
}

for(const text of levels){
  const level=Number(text),region=nativeRegion({level,seed}),s=settle(region),n=region.owners;
  const enrolled=new Uint8Array(3*n);
  for(let i=0;i<3*n;i++)enrolled[i]=(s.words[i]>>4)!==3?1:0;
  const {wiring}=enrolledSphere({level,seed});
  for(let i=0;i<3*n;i++)if((wiring.peers[i]>=0)!==(enrolled[i]===1))throw Error('The settled enrolment differs from the enrolled wiring.');
  const births=strictBirths(level,seed).map(b=>{
    const mount=mountedBirth(b,0),receipts=firstReceipts(wiring,b.owners[0],wiring.size);
    const shells=new Array(receipts.last+1).fill(0);
    for(const r of receipts.receipts)shells[r.version]++;
    return {owners:b.owners,slots:b.slots,loads:b.loads,rank:b.rank,orientation:mount.orientation,
      tips:b.owners.map(o=>certifiedReach(wiring,o).tip),shells};
  });
  if(births.length!==s.strict)throw Error('The birth census differs from the settlement.');
  const out={schema:'ldc.pair-field.wiring.v1',level,seed:String(region.seed),owners:n,
    counts:{strict:s.strict,quiet:s.quiet,abstained:s.abstained,gateways:s.gateways,maxRank:s.maxDepth},
    peers:Array.from(region.peers),back:Array.from(region.back),enrolled:Array.from(enrolled),
    strictWrite,births};
  writeFileSync(`${folder}/pairs_L${level}.json`,JSON.stringify(out));
  console.log(`pairs_L${level}.json owners ${n} strict ${s.strict} abstained ${s.abstained}`);
}
