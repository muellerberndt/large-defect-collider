#!/usr/bin/env node
/** Headless reader for the causal set of an observer's recorded history. Prints one JSON document. */
import {readOptions} from './options.mjs';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {decodeCamera} from '../docs/LSS/player-camera.js';
import {enrolledWiring,wiringFromPorts,orderFromLinks,causalSet,canonicalSet,scopeEvents,orderStatistics,orderAxioms,agreement,growth,between,
  certifiedReach,orderRecord,myrheimMeyer,flatOrderingFraction,relationLimit,rules} from '../docs/LSS/causal-set.js';
import {enrolledBall,enrolledSphere,registeredSeeds} from '../docs/LSS/native-preparation.js';
import {searchChart,maxDirections} from '../docs/LSS/causal-chart.js';
import {screenPoint} from '../docs/LSS/replay-data.js';
import {placeSlice} from '../docs/LSS/sphere-geometry.js';

const usage=`node tools/causal-set.mjs <command> <records> [options]

Commands
  summary    Counts and order statistics of one observer's history at a tip (default)
  growth     One row per version of the observer, from its home record to the tip
  events     The order itself: every event with its owner and version, and every direct link
  check      The rules of a causal set on each history, and agreement between the named observers
  canonical  The order of a whole settlement or cut, with no observer singled out
  interval   The closed interval between two named events of the canonical order
  chart      Search for a flat chart of the observer's interval with one to four chart
             directions, score each found chart on every pair in exact arithmetic and save
             the result as an experiment file that the player can replay. The chart gives
             every owner one common chart time and measures no range or clock

Records (choose one)
  --level N         Replay the registered preparation from its seed: a complete sphere of
                    level 1 to 13, or 202 for the Level 202 slice chart. No archive is read.
  --seed S          Another unsigned 64-bit seed gives a fresh preparation under the same rule.
  --camera NAME     A verified camera cut shipped with the collider: journal, face, row9, birth-level2.
  --wiring FILE     Enrolled ports as JSON {"owners":[…],"ports":[[[slot,peer],…],…],"open":[…]}.
  --order FILE      Any order as events and direct links, such as an export of this reader or of
                    the research repository (JSON, optionally gzipped). For summary, canonical and interval.

Options
  --observer KEY    Native address or chart key. Default: observer 0, the centre of the Level 202
                    slices, owner 0 of a sphere, or the centre of a camera.
  --observers A,B   Two or more observers for check.
  --tip N           Journal version of the observer used as the later end (default 16, or the
                    last version of a journal that seals earlier).
  --rule R          credited: a link for each neighbour version that supplied a new report.
                    consultations: a link for every enrolled neighbour version that was read.
  --scope S         interval: between the observer's home record and the tip (default). past: everything below the tip.
  --from O/V --to O/V   Owner and version of the two ends for interval.
  --through N       Last version listed by canonical (required on Level 202 and on levels above 4).
  --pair-limit N    Largest scope that retains the whole order for the interval census (default ${relationLimit}).
  --space N[,N…]    Chart directions for chart: 1 to ${maxDirections} (default: 1, 2, 3 and 4 in turn).
  --searches N      Chart searches per number of directions (default 8). --steps N per search (default 20000).
  --title TEXT      Title of the saved experiment.
  --output FILE     Write the JSON there. Standard output otherwise.

Events are home records and productive journal versions. A version counts one owner's own
records. The counts describe the recorded order. A duration, a distance or a volume needs a
calibrated clock, ruler or event density on the same events.`;

const {values:v,positionals}=readOptions({allowPositionals:true,options:{help:{type:'boolean'},level:{type:'string'},seed:{type:'string'},
  camera:{type:'string'},wiring:{type:'string'},order:{type:'string'},observer:{type:'string'},observers:{type:'string'},tip:{type:'string'},rule:{type:'string',default:'credited'},
  scope:{type:'string',default:'interval'},space:{type:'string'},searches:{type:'string'},steps:{type:'string'},title:{type:'string'},from:{type:'string'},to:{type:'string'},through:{type:'string'},'pair-limit':{type:'string'},output:{type:'string'}}});
if(v.help||process.argv.length<3){console.log(usage);process.exit(0);}
const fail=message=>{console.error(message+'\nSee --help.');process.exit(2);};
const command=positionals[0]??'summary';
if(positionals.length>1||!['summary','growth','events','check','canonical','interval','chart'].includes(command))fail('Unknown command.');
if(!rules.includes(v.rule))fail('Choose --rule credited or consultations.');
if(!['interval','past'].includes(v.scope))fail('Choose --scope interval or past.');
if([v.level,v.camera,v.wiring,v.order].filter(x=>x!=null).length!==1)fail('Name the records with one of --level, --camera, --wiring or --order.');
if(v.order!=null&&!['summary','canonical','interval'].includes(command))fail('A supplied order has no observer or tip. Use summary, canonical or interval.');
const whole=(text,label)=>{if(!/^\d+$/.test(String(text)))fail(label+' is a whole number.');return Number(text);};
const pairLimit=v['pair-limit']==null?relationLimit:whole(v['pair-limit'],'--pair-limit');
const release='20261203-electric-seams-v1',kernel='18e3153e4cdb4ee1e436a6807e6e43aa17cc34e5f7e7bee6fe30abab2518ebc1';
const reading='Events are home records and productive journal versions. A version counts one owner’s own records. These counts describe the journal order, whose records are stored on the two-dimensional screen. The Myrheim–Meyer reading belongs to that order. The holographic description with three directions of space rests on what observers measure with clocks, ranges and signals, and a duration, a distance or a volume needs those calibrated readings on the same events.';
const label=text=>/^\d+$/.test(text)&&Number.isSafeInteger(Number(text))?Number(text):text;

// Records: a wiring for one observer and tip, and a description of where it comes from.
async function records(observer,tip){
  if(v.level!=null){
    const level=whole(v.level,'--level'),seed=v.seed??(level===202?registeredSeeds.level202:registeredSeeds.sphere);
    const registered=seed===(level===202?registeredSeeds.level202:registeredSeeds.sphere);
    const ball=enrolledBall({level,seed,observer,radius:tip});
    return {wiring:ball.wiring,observer:ball.observer,addressBase:ball.addressBase,source:{release,level,seed:ball.seed,native_kernel_sha256:kernel,
      preparation:registered?'Enrolled gateways replayed from the registered seed.':'Fresh preparation under the registered rule with another seed.',
      owners_read:ball.owners}};
  }
  if(v.camera!=null){
    if(!['journal','face','row9','birth-level2'].includes(v.camera))fail('Unknown camera.');
    const folder=new URL('../docs/LSS/data/player-electric/',import.meta.url),manifest=JSON.parse(await readFile(new URL('manifest.json',folder)));
    const bytes=await readFile(new URL(v.camera+'.json',folder)),digest=createHash('sha256').update(bytes).digest('hex');
    if(digest!==manifest.cameras[v.camera].sha256)throw Error('The camera file differs from its release receipt.');
    const camera=decodeCamera(JSON.parse(bytes)),run=v.camera==='birth-level2'?'level2':manifest.run,base=BigInt(camera.addressBase);
    let named=observer==null?camera.center:BigInt(observer);
    if(typeof named==='bigint')named=Number(base&&named>=base?named-base:named);
    return {wiring:enrolledWiring(camera),observer:named,addressBase:camera.addressBase,source:{release,run,camera:v.camera,camera_sha256:digest,records:manifest.sources[run]}};
  }
  const bytes=await readFile(v.wiring),description=JSON.parse(bytes),wiring=wiringFromPorts(description);
  const named=observer==null?wiring.offsets[0]:wiring.index.has(label(observer))?label(observer):observer;
  return {wiring,observer:named,addressBase:description.key_offset_base??null,
    source:{...(description.source??{}),wiring_file:v.wiring,wiring_sha256:createHash('sha256').update(bytes).digest('hex')}};
}
function history(wiring,observer,rule,tip){
  const reach=certifiedReach(wiring,observer);
  return causalSet(wiring,observer,{tip:tip==null?Math.min(16,reach.tip):tip,rule});
}
const tipOf=set=>({requested:set.requestedTip,used:set.tip,last_certified:set.certifiedThrough,journal_sealed:set.sealed});
const address=(base,offset)=>base==null||typeof offset!=='number'&&!/^\d+$/.test(String(offset))?null:(BigInt(base)+BigInt(offset)).toString();
function counts(set,members){
  const s=orderStatistics(set,members,{keep:members.length<=pairLimit});
  const result={events:s.events,owners:s.owners,direct_links:s.directLinks,longest_chain:s.longestChain,events_per_version:s.eventsPerVersion};
  if(s.ordered!=null)Object.assign(result,{ordered_pairs:s.ordered,unordered_pairs:s.unordered,ordering_fraction:s.orderingFraction,links:s.links,chains_of_1_2_3_4_events:s.chains});
  if(s.intervals)result.pairs_by_events_between=s.intervals;
  return result;
}
const dimension=fraction=>fraction==null?null:myrheimMeyer(fraction);
const references={'1+1':flatOrderingFraction(2),'2+1':flatOrderingFraction(3),'3+1':flatOrderingFraction(4),
  note:'Ordering fraction of points sprinkled uniformly into a causal interval of flat spacetime. The Myrheim–Meyer reading is the flat dimension with the same fraction.'};
const axioms=report=>({events:report.events,direct_links:report.directLinks,no_cycle:report.acyclic,irreflexive:report.irreflexive??null,
  antisymmetric:report.antisymmetric??null,transitive:report.transitive??null,every_interval_finite:report.locallyFinite,
  ordered_pairs:report.orderedPairs??null,largest_past_with_its_event:report.largestPast??null});

// A supplied order: events and direct links, with either set of field names.
async function supplied(){
  let bytes=await readFile(v.order);
  if(bytes[0]===31&&bytes[1]===139)bytes=gunzipSync(bytes);
  const data=JSON.parse(bytes),events=data.events_owner_offset_and_version??data.events_owner_offset_and_journal_version??data.events;
  const links=data.covers_earlier_later_indices??data.covering_edges_earlier_later_ids??data.links;
  if(!Array.isArray(events)||!Array.isArray(links))throw Error('The file needs a list of events and a list of direct links.');
  return {set:orderFromLinks(events,links),source:{...(data.source??{}),order_file:v.order,order_sha256:createHash('sha256').update(bytes).digest('hex'),
    stated_rule:data.rule??null,stated_scope:data.scope??null}};
}
const ends=set=>{
  const end=text=>{const m=/^(\d+)\/(\d+)$/.exec(text??'');if(!m)fail('Name each end as OWNER/VERSION.');
    const x=[label(m[1]),m[1]].map(who=>set.id(who,Number(m[2]))).find(i=>i>=0);if(x==null)fail('Event '+text+' is outside the certified order.');return x;};
  return [end(v.from),end(v.to)];
};
function interval(set,source,rule){
  const [a,b]=ends(set),members=between(set,a,b),inside=members.length>3?counts(set,members.subarray(1,-1)):null;
  return {schema:'ldc.causal-interval.v1',source,rule,from:v.from,to:v.to,ordered:members.length>0,
    interval:members.length?counts(set,members):null,
    ...(inside?{interior:{...inside,myrheim_meyer_reading:dimension(inside.ordering_fraction)}}:{}),flat_references:references,reading};
}

async function run(){
  const tip=v.tip==null?null:whole(v.tip,'--tip');
  if(v.order!=null){
    const {set,source}=await supplied();
    if(command==='interval')return interval(set,source,'supplied');
    const all=Int32Array.from({length:set.size},(_,x)=>x);
    return {schema:'ldc.supplied-order.v1',source,order:counts(set,all),causal_set_rules:axioms(orderAxioms(set)),flat_references:references,reading};
  }
  if(command==='canonical'||command==='interval'){
    const through=v.through==null?Infinity:whole(v.through,'--through');
    let wiring,source,addressBase;
    if(v.level!=null){
      const level=whole(v.level,'--level');
      if((level===202||level>4)&&through===Infinity)fail('Give --through N: this sphere is too large to list every version.');
      if(level===202){({wiring,source,addressBase}=await records(v.observer,through));source.note='Owners within '+through+' enrolled gateways of the named observer.';}
      else{
        const sphere=enrolledSphere({level,seed:v.seed});
        wiring=sphere.wiring;addressBase='0';
        source={release,level,seed:sphere.seed,native_kernel_sha256:kernel,preparation:'Enrolled gateways replayed from the seed. Every owner of the sphere is included.'};
      }
    }else({wiring,source,addressBase}=await records(v.observer,null));
    const set=canonicalSet(wiring,{through,rule:v.rule});
    if(command==='canonical'){
      const all=Int32Array.from({length:set.size},(_,x)=>x),report=orderAxioms(set);
      const record=orderRecord(set,all,{addressBase,scope:'canonical',source});
      return {schema:'ldc.canonical-causal-set.v1',source,rule:v.rule,through:through===Infinity?null:through,events:set.size,owners:set.owners,
        direct_links:set.parents.length,causal_set_rules:axioms(report),reading,
        ...(v.output?{events_owner_offset_and_version:record.events_owner_offset_and_version,covers_earlier_later_indices:record.covers_earlier_later_indices}:{})};
    }
    return interval(set,source,v.rule);
  }
  if(command==='check'){
    const names=(v.observers??v.observer??'').split(',').filter(Boolean);
    const first=await records(names[0],tip??16),sets=[history(first.wiring,first.observer,v.rule,tip)],views=[first];
    for(const name of names.slice(1)){const next=await records(name,tip??16);views.push(next);sets.push(history(next.wiring,next.observer,v.rule,tip));}
    const histories=sets.map((set,i)=>({observer:{offset:set.observer,native_address:address(views[i].addressBase,set.observer)},tip:tipOf(set),
      causal_set_rules:axioms(orderAxioms(set))}));
    const comparisons=[];
    for(let i=0;i<sets.length;i++)for(let j=i+1;j<sets.length;j++){
      const c=agreement(sets[i],sets[j]);
      comparisons.push({observers:[sets[i].observer,sets[j].observer],shared_events:c.shared,only_first:c.onlyFirst,only_second:c.onlySecond,
        shared_direct_links:c.sharedLinks,same_sources_on_every_shared_event:c.sameSources,
        finding:!c.comparable?'Nothing to compare: the two certified histories share no event.':c.sameSources?'The two histories carry the same order on every shared event.':'The two histories differ on a shared event.'});
    }
    return {schema:'ldc.observer-causal-set.check.v1',source:first.source,rule:v.rule,histories,comparisons,reading};
  }
  const view=await records(v.observer,tip??16),set=history(view.wiring,view.observer,v.rule,tip);
  const head={source:view.source,observer:{offset:set.observer,native_address:address(view.addressBase,set.observer)},rule:v.rule,tip:tipOf(set)};
  if(command==='growth'){
    const rows=growth(set,{scope:v.scope}).map(r=>({version:r.version,events:r.events,added:r.added,owners:r.owners,direct_links:r.directLinks,longest_chain:r.longestChain,
      ordered_pairs:r.ordered??null,links:r.links??null,chains_of_1_2_3_4_events:r.chains??null,
      ...(v.scope==='interval'?{interior_events:r.interiorEvents??null,interior_ordered_pairs:r.interiorOrdered??null,interior_ordering_fraction:r.interiorFraction??null,
        myrheim_meyer_reading:dimension(r.interiorFraction)}:{})}));
    // The doubling exponent compares the interior count at a version with the count at half that version.
    if(v.scope==='interval')for(const row of rows){const half=rows[row.version/2];
      row.doubling_exponent=row.version%2||!half?.interior_events||!row.interior_events?null:Math.log2(row.interior_events/half.interior_events);}
    return {schema:'ldc.observer-causal-set.growth.v1',...head,scope:v.scope,rows,flat_references:references,reading};
  }
  if(command==='chart'){
    // A screen placement of the owners gives the search a first guess where the records supply one.
    const members=scopeEvents(set),closed=orderStatistics(set,members,{spectrum:false}),guess=new Map();
    if(v.level==='202'){
      const nodes=[...new Set(Array.from(members,x=>set.offsetOf(x)))].map(offset=>({offset,...screenPoint('l202',offset)}));
      placeSlice('l202',set.observer,nodes);
      const home=nodes.find(n=>n.offset===set.observer).tangent,spacing=1.7;
      for(const n of nodes)guess.set(n.offset,[(n.tangent[0]-home[0])/spacing,(n.tangent[1]-home[1])/spacing,0]);
    }
    const spaces=v.space==null?[1,2,3,4]:v.space.split(',').map(n=>whole(n,'--space')),searches=v.searches==null?8:whole(v.searches,'--searches'),steps=v.steps==null?20000:whole(v.steps,'--steps');
    const charts=spaces.map(space=>{
      let fewest=null,tried=0;
      for(const margin of [.01,.03])for(let seed=1;seed<=Math.ceil(searches/2);seed++){
        tried++;
        const found=searchChart(set,members,closed,{space,margin,apart:.05,seed,steps,restarts:4,
          start:guess.size?x=>guess.get(set.offsetOf(x)).map(c=>c*(.8+.05*(seed%5))):undefined});
        if(found.found)return {space,found:true,unit:found.unit,time:'version times unit',points:found.points,agreement:found.agreement,search:{margin,seed,steps:found.steps,searches:tried*4}};
        fewest=fewest==null?found.brokenConstraints:Math.min(fewest,found.brokenConstraints);
      }
      return {space,found:false,searches:tried*4,steps,fewest_open_constraints:fewest};
    });
    const record=orderRecord(set,members,{addressBase:view.addressBase,scope:'interval',source:view.source});
    return {schema:'ldc.causal-experiment.v2',title:v.title??'Flat charts of '+members.length+' records',...head,scope:'interval',
      events:members.length,ordered_pairs:closed.ordered,unordered_pairs:closed.unordered,
      events_owner_offset_and_version:record.events_owner_offset_and_version,covers_earlier_later_indices:record.covers_earlier_later_indices,charts,
      chart_reading:'A chart gives each record a place along the stated number of chart directions and a time equal to its version times the unit. Each row of points holds that time and then one coordinate per chart direction, padded with zeros to four entries. The chart fits when every ordered pair lies inside the cone and every unordered pair outside it. It supplies one common time to all owners and measures no range or clock. A chart with fewer directions is also a chart with more, and a search that finds no chart proves nothing. The number of directions belongs to the chart and is no reading of the dimension of space.',reading};
  }
  const members=scopeEvents(set,{scope:v.scope});
  if(command==='events')return {...orderRecord(set,members,{addressBase:view.addressBase,scope:v.scope,source:view.source}),reading};
  const interior=v.scope==='interval'&&set.tip>1?counts(set,scopeEvents(set,{scope:'interior'})):null;
  return {schema:'ldc.observer-causal-set.summary.v1',...head,scope:v.scope,[v.scope]:counts(set,members),
    ...(interior?{interior:{...interior,myrheim_meyer_reading:dimension(interior.ordering_fraction)}}:{}),
    past_events:set.size,flat_references:references,reading};
}
try{
  const result=await run(),text=JSON.stringify(result,null,command==='events'||result.events_owner_offset_and_version?0:1)+'\n';
  const brief=command==='chart'?{charts:result.charts.map(c=>c.found?{space:c.space,found:true,pairs:c.agreement.pairs,agree:c.agreement.agree}:c)}:{};
  if(v.output){await writeFile(v.output,text);console.log(JSON.stringify({written:v.output,bytes:Buffer.byteLength(text),sha256:createHash('sha256').update(text).digest('hex'),...brief}));}
  else process.stdout.write(text);
}catch(error){console.error(error.message);process.exitCode=1;}
