#!/usr/bin/env node
// Export the native wiring of complete spheres for the sphere light analysis (science/sphere_light).
//
// One document per sphere: owner a, gateway slot s leads to owner peers[3a+s], slot back[3a+s].
// enrolled[3a+s] is 1 when the settlement status of that gateway differs from 3 (abstained).
// The script checks that this mask equals the mutual offers of the two owners.
//
//   node science/sphere_light/export_wiring.mjs [--out DIR] [--receipts] [--geometry] LEVEL[:SEED] ...
//
// Without --out one sphere goes to standard output. With --out each sphere goes to
// DIR/wiring_L<level>_s<seed>.json. The seed defaults to the registered sphere seed.
// --receipts adds, for every owner X, the version of observer 0's journal that first holds the
//            home record of X (the reader firstReceipts of docs/LSS/causal-set.js), -1 for an
//            owner outside observer 0's enrolled component.
// --geometry adds the three corner directions of every owner's native triangle on the unit
//            sphere (refinedFace of docs/LSS/sphere-geometry.js), a layout of the screen.
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {nativeRegion,settle} from '../../docs/LSS/native-settlement.js';
import {enrolledSphere,registeredSeeds,offers} from '../../docs/LSS/native-preparation.js';
import {firstReceipts} from '../../docs/LSS/causal-set.js';
import {refinedFace} from '../../docs/LSS/sphere-geometry.js';

const argv=process.argv.slice(2),flags=new Set(),specs=[];
let out=null;
for(let i=0;i<argv.length;i++){
  if(argv[i]==='--out')out=argv[++i];
  else if(argv[i]==='--receipts'||argv[i]==='--geometry'||argv[i]==='--help')flags.add(argv[i].slice(2));
  else if(/^\d+(:\d+)?$/.test(argv[i]))specs.push(argv[i]);
  else{console.error('Unknown argument '+argv[i]+'. Use --help.');process.exit(2);}
}
if(flags.has('help')||!specs.length){
  console.log('Usage: node science/sphere_light/export_wiring.mjs [--out DIR] [--receipts] [--geometry] LEVEL[:SEED] ...\n'+
    'Exports peers, back and the enrolled mask of complete spheres (levels 1 to 13).\n'+
    'A journal version counts one observer\'s own records. The corner directions are a layout of the screen.');
  process.exit(flags.has('help')?0:2);
}
if(!out&&specs.length!==1){console.error('Standard output takes one sphere. Use --out DIR for several. Use --help.');process.exit(2);}

function build(spec){
  const [levelText,seedText]=spec.split(':'),level=Number(levelText),seed=seedText??registeredSeeds.sphere;
  const region=nativeRegion({level,seed}),s=settle(region),n=region.owners;
  const enrolled=new Uint8Array(3*n);
  let count=0;
  for(let i=0;i<3*n;i++)if((s.words[i]>>4)!==3){enrolled[i]=1;count++;}
  // Independent reading of the same mask: a gateway is enrolled when both owners offer it.
  for(let a=0;a<n;a++)for(let k=0;k<3;k++){
    const b=region.peers[3*a+k],t=region.back[3*a+k];
    const mutual=(offers(seed,a)>>k&1)&&(offers(seed,b)>>t&1)?1:0;
    if(mutual!==enrolled[3*a+k])throw Error('Settlement status and mutual offers differ at owner '+a+' slot '+k+'.');
    if(region.peers[3*b+t]!==a||region.back[3*b+t]!==k)throw Error('The gateway at owner '+a+' slot '+k+' has no matching far end.');
  }
  const doc={schema:'ldc.sphere-light.wiring.v1',level,seed:String(region.seed),owners:n,
    settlement:{strict:s.strict,quiet:s.quiet,abstained:s.abstained,gateways:s.gateways,highest_rank:s.maxDepth},
    enrolled_gateway_ends:count,
    peers:Array.from(region.peers),back:Array.from(region.back),enrolled:Array.from(enrolled)};
  if(flags.has('receipts')){
    const {wiring}=enrolledSphere({level,seed}),versions=new Int32Array(n).fill(-1);
    for(let i=0;i<3*n;i++)if((wiring.peers[i]>=0)!==(enrolled[i]===1))throw Error('The enrolled wiring differs from the settlement mask at gateway end '+i+'.');
    const read=firstReceipts(wiring,0,wiring.size);
    for(const r of read.receipts)versions[r.offset]=r.version;
    doc.first_receipts={observer:0,complete:read.complete,last_productive_version:read.last,versions:Array.from(versions)};
  }
  if(flags.has('geometry')){
    const corners=new Array(9*n);
    for(let a=0;a<n;a++){
      const digits=[];let rest=a;
      for(let i=0;i<level;i++){digits.unshift(rest%4);rest=Math.floor(rest/4);}
      const tri=refinedFace(rest,digits);
      for(let k=0;k<3;k++)for(let c=0;c<3;c++)corners[9*a+3*k+c]=tri[k][c];
    }
    doc.corners=corners;
  }
  return doc;
}

for(const spec of specs){
  const doc=build(spec),text=JSON.stringify(doc);
  if(out){
    const file=join(out,`wiring_L${doc.level}_s${doc.seed}.json`);
    writeFileSync(file,text);
    console.log(`${file} owners ${doc.owners} strict ${doc.settlement.strict} quiet ${doc.settlement.quiet} abstained ${doc.settlement.abstained}`);
  }else process.stdout.write(text+'\n');
}
