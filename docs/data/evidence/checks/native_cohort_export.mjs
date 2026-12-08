#!/usr/bin/env node
// Settle the 51 native preparations of the evidence cohort and export every strict pair.
// Levels 1, 3 and 4 with the registered seed 2026120113 and the sixteen seeds 2026120800 to 2026120815.
// The pinned modules of commit 1b9758b644a0da8408e3016a0f63827647534f6b are loaded from --native-dir.
import {parseArgs} from 'node:util';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const {values:v}=parseArgs({options:{'native-dir':{type:'string'},output:{type:'string'}}});
if(!v['native-dir']||!v.output)throw Error('Supply --native-dir DIRECTORY_OF_PINNED_MODULES --output FILE.json');
const root=resolve(v['native-dir']);
const {nativeRegion,settle}=await import(pathToFileURL(resolve(root,'native-settlement.js')));
const levels=[1,3,4],freshSeeds=Array.from({length:16},(_,i)=>String(2026120800+i));
const seeds=['2026120113',...freshSeeds],topologies=[],rows=[];
for(const level of levels){
 for(const seed of seeds){
  const region=nativeRegion({level,seed}),s=settle(region),pairs=[];
  if(seed===seeds[0])topologies.push({level,owners:region.owners,peers:Array.from(region.peers),back:Array.from(region.back)});
  let sumBefore=0,sumAfter=0,drop=0;
  for(let a=0;a<region.owners;a++){
   sumBefore+=s.home[a];sumAfter+=s.load[a];drop+=s.home[a]**2-s.load[a]**2;
   for(let slot=0;slot<3;slot++){
    const b=region.peers[3*a+slot];if(a>=b)continue;
    const word=s.words[3*a+slot];if((word>>4)!==1)continue;
    const back=region.back[3*a+slot];
    const before=[word&3,(word>>2)&3];
    if(before[0]+before[1]!==2||before[0]===1)throw Error('Invalid strict pre-service pair');
    if(s.load[a]!==1||s.load[b]!==1)throw Error('Strict pair did not stay settled');
    pairs.push({owners:[a,b],slots:[slot,back],service_rank:s.ranks[3*a+slot],
      pre_service_loads:before,home_loads:[s.home[a],s.home[b]],settled_loads:[s.load[a],s.load[b]]});
   }
  }
  if(pairs.length!==s.strict||sumBefore!==sumAfter||drop!==2*s.strict)throw Error('Settlement invariant failed');
  rows.push({level,seed,owners:region.owners,offered:Array.from(s.offered),
    counts:{strict:s.strict,quiet:s.quiet,abstained:s.abstained,served:s.served,max_service_rank:s.maxDepth,
    load_in:sumBefore,load_out:sumAfter,squared_load_drop:drop},strict_pairs:pairs});
 }
 console.error(`Native Level ${level}: all 17 seeds completed`);
}
const sourceFiles=['native-preparation.js','native-settlement.js','causal-set.js','whole-sphere.js','sphere-geometry.js','sphere-frame.js'];
const source={repository:'muellerberndt/large-defect-collider',commit:'1b9758b644a0da8408e3016a0f63827647534f6b',
 files:sourceFiles.map(path=>({path:'docs/LSS/'+path,sha256:createHash('sha256').update(readFileSync(resolve(root,path))).digest('hex')}))};
const result={schema:'ldc.evidence.native-cohort.v1',source,
 protocol:{levels,registered_seed:seeds[0],fresh_seeds:freshSeeds,all_seeds:seeds,
 selection:'All named seeds retained. Registered seed reported separately; fresh cohort defines spread.'},topologies,rows};
writeFileSync(v.output,JSON.stringify(result)+'\n');
