#!/usr/bin/env node
// Export closed-order interval interiors of the registered preparation at fixed owners and tips.
// Levels 3 and 4, seed 2026120113, owners 0, 3, N/4, N/2 and N-1, tips 8, 16 and 24, credited suppliers.
// The pinned modules of commit 1b9758b644a0da8408e3016a0f63827647534f6b are loaded from --native-dir.
import {parseArgs} from 'node:util';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const {values:v}=parseArgs({options:{'native-dir':{type:'string'},output:{type:'string'}}});
if(!v['native-dir']||!v.output)throw Error('Supply --native-dir DIRECTORY_OF_PINNED_MODULES --output FILE.json');
const root=resolve(v['native-dir']);
const {enrolledSphere}=await import(pathToFileURL(resolve(root,'native-preparation.js')));
const {causalSet,scopeEvents,canonicalSet}=await import(pathToFileURL(resolve(root,'causal-set.js')));
const seeds=['2026120113'],levels=[3,4],tips=[8,16,24],records=[],totals=[];
for(const level of levels)for(const seed of seeds){
 const {wiring}=enrolledSphere({level,seed});
 const native=canonicalSet(wiring,{rule:'credited'});
 totals.push({level,seed,events:native.size,direct_dependencies:native.parents.length});
 const owners=[0,3,Math.floor(wiring.size/4),Math.floor(wiring.size/2),wiring.size-1];
 for(const owner of owners)for(const tip of tips){
  const set=causalSet(wiring,owner,{tip,rule:'credited'});
  if(set.tip!==tip)throw Error('Protocol interval tip was not reached; retain and report this failure.');
  const members=scopeEvents(set,{scope:'interior'}),local=new Int32Array(set.size).fill(-1);
  members.forEach((x,i)=>{local[x]=i;});
  const links=[];
  for(let i=0;i<members.length;i++){
   const x=members[i];
   for(let q=set.parentStart[x];q<set.parentStart[x+1];q++){
    const j=local[set.parents[q]];
    if(j>=0)links.push([j,i]);
   }
  }
  records.push({level,seed,owner,tip,scope:'open interval between (owner,0) and (owner,tip)',
   complete_history_events:set.size,events:Array.from(members,x=>[set.offsetOf(x),set.version[x]]),links});
 }
 console.error(`Level ${level}: ${native.size} total events; all 15 protocol intervals exported`);
}
const sourceFiles=['native-preparation.js','native-settlement.js','causal-set.js','whole-sphere.js','sphere-geometry.js','sphere-frame.js'];
const files=sourceFiles.map(path=>({path:'docs/LSS/'+path,sha256:createHash('sha256').update(readFileSync(resolve(root,path))).digest('hex')}));
const report={schema:'ldc.evidence.order-interval-export.v1',
 source:{repository:'muellerberndt/large-defect-collider',commit:'1b9758b644a0da8408e3016a0f63827647534f6b',files},
 protocol:{seed:seeds[0],levels,tips,owners:'[0, 3, N/4, N/2, N-1]',rule:'credited',
  selection:'fixed endpoints and tips; every specified interval retained; no selection by statistic',
  scope:'exact convex intervals of the settled whole-sphere order; endpoints excluded from dimension estimator'},
 totals,records};
writeFileSync(v.output,JSON.stringify(report)+'\n');
