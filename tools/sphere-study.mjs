#!/usr/bin/env node
/** Complete-sphere study: settle whole spheres from the seed and read observer 0's records through closure. */
import {readOptions} from './options.mjs';
import {writeFileSync,accessSync,constants} from 'node:fs';
import {totalmem} from 'node:os';
import {dirname,resolve} from 'node:path';
import {nativeRegion,settle} from '../docs/LSS/native-settlement.js';
import {wiringFromPorts,causalSet,scopeEvents,orderStatistics,growth,myrheimMeyer} from '../docs/LSS/causal-set.js';
import {searchChart} from '../docs/LSS/causal-chart.js';
import {refinedFace} from '../docs/LSS/sphere-geometry.js';

const usage=`node tools/sphere-study.mjs [--levels 1-10] [--output FILE]

  --levels A-B   Complete spheres of level A to B, each from 1 to 13 (default 1-10). One level: --levels 4.
                 A level takes about 70 bytes per owner: 1.6 GB on Level 10 and 6 GB on Level 11.
  --output FILE  Write the study there. Without it the study is printed.

Settles each complete sphere from the registered seed and reads, for observer 0 (owner 0):
the census of the primary repair, its last productive version and the seal one version
later, the number of new reports per version, the growth of its causal interval, how its
catalogue overlaps those of four other observers, and a search for flat charts of the
interval between its home record and its last productive version.
Every number is a count of records. A version counts one observer's own records. Two
observers have no common version: a comparison names the version of each.`;
const {values:v}=readOptions({options:{help:{type:'boolean'},levels:{type:'string',default:'1-10'},output:{type:'string'}}});
if(v.help){console.log(usage);process.exit(0);}
const fail=message=>{console.error(message+' Use --help.');process.exit(2);};
if(!/^\d+(-\d+)?$/.test(v.levels))fail('--levels is one level or a range such as 1-6.');
const [low,high=low]=v.levels.split('-').map(Number),levels=Array.from({length:high-low+1},(_,i)=>low+i);
if(low<1||high>13||high<low)fail('--levels names complete spheres of level 1 to 13, lowest first.');
// A level takes about 70 bytes per owner above a floor of 0.2 GB. Refuse a sphere that exceeds the memory of
// this machine.
const needed=1.7e8+70*20*4**high;
// LDC_MEMORY_BYTES states the memory of the machine for a test of this refusal.
const memory=Number(process.env.LDC_MEMORY_BYTES)||totalmem();
if(needed>.8*memory)fail('Level '+high+' needs about '+(needed/1e9).toFixed(1)+' GB and this machine has '+(memory/1e9).toFixed(0)+' GB. Choose lower levels.');
if(v.output)try{accessSync(dirname(resolve(v.output)),constants.W_OK);}catch{fail('Cannot write '+v.output+'.');}
const NONE=-1,bins=120;

// Enrolled distances from one owner: the version at which each origin first reaches it.
function distances(region,rows,source){
  const {owners:n,peers,back}=region,{offered}=rows,d=new Int32Array(n).fill(NONE),queue=new Int32Array(n);
  let head=0,tail=0;
  d[source]=0;queue[tail++]=source;
  while(head<tail){
    const a=queue[head++];
    for(let s=0;s<3;s++){
      const b=peers[3*a+s];
      if(d[b]!==NONE||!(offered[a]>>s&1)||!(offered[b]>>back[3*a+s]&1))continue;
      d[b]=d[a]+1;queue[tail++]=b;
    }
  }
  return {d,reached:tail,last:d[queue[tail-1]]};
}
// A profile over versions, resampled to a fixed number of bins of the sealed journal.
const resample=(values,seal)=>Array.from({length:bins},(_,i)=>{
  const from=Math.floor(i*(seal+1)/bins),to=Math.max(from+1,Math.floor((i+1)*(seal+1)/bins));
  let sum=0;for(let k=from;k<to;k++)sum+=values[k]??0;
  return sum/(to-from);
});
const round=(x,digits=6)=>Number(x.toPrecision(digits));
// The centre of a cell on the unit sphere.
function centre(level,key){
  const digits=[];let rest=key;
  for(let i=0;i<level;i++){digits.unshift(rest%4);rest=Math.floor(rest/4);}
  const corners=refinedFace(rest,digits),sum=[0,1,2].map(k=>corners[0][k]+corners[1][k]+corners[2][k]),length=Math.hypot(...sum);
  return sum.map(x=>x/length);
}

const result={schema:'ldc.sphere-study.v2',release:'20261203-electric-seams-v1',seed:null,observer:0,bins,levels:[],
  reading:'Every entry counts records of the observers on a complete settled sphere. A version counts one observer’s own records and is no shared clock. The last productive version of a journal is the last one that adds a report, and the journal seals at the next version. The profiles compare spheres at equal fractions of the productive versions of observer 0. Observer 0 reaches the owners of its own enrolled component, which may be fewer than the whole sphere.'};
for(const level of levels){
  const started=performance.now(),region=nativeRegion({level}),rows=settle(region),n=region.owners;
  result.seed=region.seed.toString();
  const tally=values=>{const t=[0,0,0];for(const x of values)t[x]++;return t;};
  // `seal` is the last productive version of observer 0, the enrolled distance to its farthest origin.
  const {d,reached,last:seal}=distances(region,rows,0),shell=new Float64Array(seal+1);
  for(let i=0;i<n;i++)if(d[i]!==NONE)shell[d[i]]++;
  let peak=0,known=0,half=NONE;
  for(let k=0;k<=seal;k++){if(shell[k]>shell[peak])peak=k;known+=shell[k];if(half===NONE&&known>=reached/2)half=k;}
  const entry={level,owners:n,strict:rows.strict,quiet:rows.quiet,abstained:rows.abstained,highest_rank:rows.maxDepth,
    strict_per_owner:round(rows.strict/n),home_loads_0_1_2:tally(rows.home),settled_loads_0_1_2:tally(rows.load),
    observer_0:{origins_in_its_component:reached,last_productive_version:seal,seal_version:seal+1,version_with_most_new_reports:peak,most_new_reports:shell[peak],version_holding_half_the_origins:half,
      new_reports_per_version_over_owners:resample(shell,seal).map(x=>round(x*(seal+1)/reached,5))}};
  if(level<=6)entry.observer_0.new_reports_per_version=Array.from(shell);
  // Overlap of catalogues. Observer 0 at its version i and another observer at its version j hold a common
  // origin exactly when i + j reaches the number of enrolled gateways between them. Each holds the complete
  // catalogue of the component from its own last productive version on. The curve compares the two
  // catalogues where each observer has written the same number of versions, one line through all (i, j).
  const far=d.indexOf(seal),pairs=[];
  for(const [name,target] of [['next to observer 0',1],['a quarter of the way',Math.round(seal/4)],['half way',Math.round(seal/2)],['farthest',seal]]){
    const other=name==='farthest'?far:d.indexOf(target),theirs=distances(region,rows,other),end=Math.max(seal,theirs.last);
    const both=new Float64Array(end+1),either=new Float64Array(end+1);
    let least=Infinity;
    for(let i=0;i<n;i++)if(d[i]!==NONE){both[Math.max(d[i],theirs.d[i])]++;either[Math.min(d[i],theirs.d[i])]++;least=Math.min(least,d[i]+theirs.d[i]);}
    let b=0,e=0;const curve=[];
    for(let k=0;k<=end;k++){b+=both[k];e+=either[k];curve.push(b/e);}
    pairs.push({pair:name,other_owner:region.keys[other],enrolled_distance:d[other],least_sum_of_their_versions_with_a_common_origin:least,
      last_productive_version_of_the_other:theirs.last,equal_version_counts_compared_through:end,
      shared_fraction_at_equal_version_counts:resample(curve,end).map(x=>round(x,5))});
  }
  entry.agreement=pairs;
  // The last productive version of every observer in observer 0's component, exactly on the small spheres.
  if(level<=5){
    let least=Infinity,most=0;
    for(let i=0;i<n;i++)if(d[i]!==NONE){const {last}=distances(region,rows,i);least=Math.min(least,last);most=Math.max(most,last);}
    entry.observers_of_the_component={count:reached,earliest_last_productive_version:least,latest_last_productive_version:most,
      note:'Each observer of the component holds its complete catalogue from its own last productive version on. The two numbers are the least and the greatest of those versions.'};
  }
  // The causal interval of observer 0 through its last productive version.
  if(level<=5){
    const ports=Array.from({length:n},(_,a)=>[0,1,2].filter(s=>rows.offered[a]>>s&1&&rows.offered[region.peers[3*a+s]]>>region.back[3*a+s]&1).map(s=>[s,region.peers[3*a+s]]));
    const wiring=wiringFromPorts({ports}),set=causalSet(wiring,0,{tip:seal}),table=growth(set,{pairs:level<=4});
    entry.causal_interval={rule:'credited',records_in_the_whole_past_at_the_last_productive_version:set.size,
      rows:table.map(r=>({version:r.version,records:r.events,added:r.added,ordered_pairs:r.ordered??null,
        myrheim_meyer_reading:myrheimMeyer(r.interiorFraction??0)==null?null:round(myrheimMeyer(r.interiorFraction),5)}))};
    if(level===1){
      // Flat charts of observer 0's interval from its home record to its last productive version on the smallest
      // sphere. The first guess with three chart directions is the sphere itself.
      const members=scopeEvents(set),closed=orderStatistics(set,members),place=new Map(Array.from({length:n},(_,i)=>[i,centre(level,i)]));
      const home=place.get(0),east=(()=>{const a=Math.abs(home[2])<.9?[0,0,1]:[1,0,0],dot=a[0]*home[0]+a[1]*home[1]+a[2]*home[2],e=a.map((x,k)=>x-dot*home[k]),l=Math.hypot(...e);return e.map(x=>x/l);})();
      const north=[home[1]*east[2]-home[2]*east[1],home[2]*east[0]-home[0]*east[2],home[0]*east[1]-home[1]*east[0]];
      const flat=w=>{const p=place.get(w),c=p[0]*home[0]+p[1]*home[1]+p[2]*home[2],angle=Math.acos(Math.max(-1,Math.min(1,c))),side=p.map((x,k)=>x-c*home[k]),l=Math.hypot(...side)||1;
        return [angle*(side[0]*east[0]+side[1]*east[1]+side[2]*east[2])/l,angle*(side[0]*north[0]+side[1]*north[1]+side[2]*north[2])/l,0];};
      entry.charts=[2,3].map(space=>{
        let fewest=null,tried=0;
        for(const margin of [.01])for(let seed=1;seed<=4;seed++){
          tried++;
          const scale=(space===3?2.2:2.6)*(.8+.1*(seed%5));
          const found=searchChart(set,members,closed,{space,margin,apart:.05,seed,steps:20000,restarts:4,start:x=>(space===3?place.get(set.offsetOf(x)):flat(set.offsetOf(x))).map(c=>c*scale)});
          if(found.found)return {space,found:true,records:members.length,agreement:found.agreement,unit:found.unit,points:found.points,search:{margin,seed,steps:found.steps}};
          fewest=fewest==null?found.brokenConstraints:Math.min(fewest,found.brokenConstraints);
        }
        return {space,found:false,records:members.length,searches:tried*4,fewest_open_constraints:fewest};
      });
    }
  }
  entry.seconds=round((performance.now()-started)/1000,3);
  result.levels.push(entry);
  console.error('level '+level+': '+n+' owners, last productive version '+seal+', strict per owner '+entry.strict_per_owner+', '+entry.seconds+' s');
}
const text=JSON.stringify(result)+'\n';
if(v.output)writeFileSync(v.output,text);else process.stdout.write(text);
