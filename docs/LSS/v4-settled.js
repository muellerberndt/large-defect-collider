// Settled replays of the v4 player: the primary repair and observer 0's journal on complete spheres and on the
// Level 202 slice. v4 keeps the primary repair and the versioned home journal of v3, so these records are the
// ones v3 holds for the same seed. Every sphere is settled again in this browser from its seed, and its primary
// rows and observer 0's journal must equal the digests of the v4 campaign archive. The slice replays read the
// camera and the journal of run level202-r13952, built by science/reciprocal_seam_v4/player.py.
import {dataDirectory} from './asset-directory.js';
import {checkedJSON} from './receipts.js';
import {decodeCamera,fitCamera,arrivals,repairs} from './player-camera.js';
import {loadMaterialPortChart} from './material-ports.js';
import {sphereCamera,journalBins} from './v4-spheres.js';

const assetBase=dataDirectory(new URLSearchParams(globalThis.location?.search??'').get('dataBase'));
const number=new Intl.NumberFormat('en-US'),fmt=n=>number.format(n);
const files='reciprocal_seam_v4/player/';
const archive='https://dovybzrnzxfo1.cloudfront.net/local-replays/joined-law/20261213-v4-r13952-01/observations/';
const research='https://github.com/FloatingPragma/observer-patch-holography/blob/archive-2026-12-17/model/candidate_laws/reciprocal_seam_v4/openwave/slice202/';
const shared='v4 keeps the primary repair, the bookings and the versioned home journal of v3, so these records are the ones v3 holds for the same seed. v4 adds a release: on copies of a chosen preparation, the existing full exchange of two neighbours contributes to each later comparison, U = exp(−iH) with H = ΣE²/108 + (π/4)Σ(I − S). The release replays in the index run it.';

const sphereGroup='Complete spheres',sliceGroup='Level 202 slice';
export const settledEntries=[
  {id:'sphere-journal-3',group:sphereGroup,level:3,kind:'journal',category:'Settled journal',title:'Observer 0 hears the complete Level 3 sphere',
    summary:'Settle all 1,280 observers of the Level 3 sphere and follow observer 0’s journal version by version until every report of its component has arrived.'},
  {id:'sphere-settle-3',group:sphereGroup,level:3,kind:'repairs',category:'Settled gateways',title:'Settle the complete Level 3 sphere',
    summary:'Serve every gateway of the Level 3 sphere rank by rank. A strict service joins a double and a vacancy. A quiet one keeps both loads.'},
  {id:'sphere-consensus-2',group:sphereGroup,level:2,kind:'consensus',category:'Causal set',title:'One history for every observer of the Level 2 sphere',
    summary:'Step all observers of the complete Level 2 sphere through their own versions and place the history they agree on in a chart with three directions of space.'},
  {id:'sphere-journal-4',group:sphereGroup,level:4,kind:'journal',category:'Settled journal',title:'Observer 0 hears the complete Level 4 sphere',
    summary:'Settle all 5,120 observers of the Level 4 sphere and follow observer 0’s journal until it holds every report of its component.'},
  {id:'sphere-journal-8',group:sphereGroup,level:8,kind:'far',category:'Settled journal',title:'Observer 0 on the complete Level 8 sphere',
    summary:'Settle all 1,310,720 observers of the Level 8 sphere in this browser and follow observer 0’s journal in bins of 32 versions until it seals at version 1,536.'},
  {id:'slice-journal',group:sliceGroup,kind:'slice-journal',category:'Settled journal',title:'The first records on the Level 202 slice',
    summary:'Each shell counts the reports that first reach observer 0 at one version of its journal, on the cut of run r13952.'},
  {id:'slice-far',group:sliceGroup,kind:'slice-far',category:'Settled journal',title:'Observer 0’s journal through version 13,952',
    summary:'Follow observer 0’s certified journal of run r13952 in bins of 32 versions, up to 284,099,809 origins. The screen lights the origins that the cut holds.'},
  {id:'slice-repairs',group:sliceGroup,kind:'slice-repairs',category:'Settled gateways',title:'Track a reciprocal seam repair on Level 202',
    summary:'At each native service rank of run r13952, compare the two load words, the shared electric transfer and the later quiet contacts.'},
  {id:'slice-growth',group:sliceGroup,kind:'slice-growth',category:'Causal set',title:'Grow observer 0’s causal set',
    summary:'Step through the versions of observer 0 on run r13952. Each step adds the records that reach it, joined to the records they built on.'},
  {id:'collective',group:sliceGroup,kind:'collective',category:'Collective preparation',title:'A group of linked repairs on Level 202',
    summary:'Follow the services of three or more strict repairs that enrolled quiet contacts join, with every observer within two gateways read from the archive of run r13952. The catalogue lists all 139,530 groups.'},
];
for(const e of settledEntries)Object.assign(e,{settled:true,board:e.level?'L'+e.level:'L202'});

const once=fn=>{let p;return()=>p??=fn().catch(e=>{p=null;throw e;});};
const loadSpheres=once(()=>checkedJSON(files+'spheres.json',{base:assetBase}));
const loadCentral=once(()=>checkedJSON(files+'central.json',{base:assetBase}));
const loadSlice=once(async()=>{
  const [packet,chart]=await Promise.all([checkedJSON(files+'journal.json',{base:assetBase}),loadMaterialPortChart('l202')]);
  if(packet.run!=='level202-r13952')throw Error('The Level 202 camera belongs to another run.');
  const camera=decodeCamera(packet,{ports:chart.rule});
  camera.run=packet.run;camera.sources=packet.sources;
  return camera;
});

// Each level is settled once per visit, off the page's thread.
const settled=new Map();
function settle(level,seed){
  if(!settled.has(level))settled.set(level,new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./v4-sphere-worker.js',import.meta.url),{type:'module'});
    worker.onmessage=({data})=>{worker.terminate();data.error?reject(Error(data.error)):resolve(data);};
    worker.onerror=event=>{worker.terminate();reject(Error(event.message||'The sphere could not be settled.'));};
    worker.postMessage({level,seed});
  }).catch(error=>{settled.delete(level);throw error;}));
  return settled.get(level);
}

const short=hash=>hash.slice(0,12)+'…';
function verify(sphere,record){
  const differ=[];
  if(sphere.digests.primary!==record.primary_sha256)differ.push('primary rows');
  if(sphere.digests.journal!==record.journal_sha256)differ.push('observer 0’s journal');
  for(const key of ['strict','quiet','abstained','origins'])if((key==='origins'?sphere.journal.origins:sphere[key])!==record[key])differ.push(key);
  if(sphere.journal.last!==record.last_version)differ.push('last version');
  if(differ.length)throw Error('The settlement in this browser differs from the v4 run in its '+differ.join(', ')+'.');
  const source=record.archive?record.archive+' (SHA-256 '+short(record.archive_sha256)+')':'the Level 8 run manifest (SHA-256 '+short(record.manifest_sha256)+') and its material';
  return 'Settled in this browser from seed 2026120113: '+fmt(sphere.owners)+' observers, '+fmt(sphere.strict)+' strict, '+fmt(sphere.quiet)+' quiet and '+fmt(sphere.abstained)+
    ' abstained services. The primary rows and observer 0’s journal equal the digests of '+source+' of the v4 campaign 20261213-v4-r13952-01.';
}

const loadNames=['empty','single','double'];
const loadText=loads=>loads.map((n,i)=>fmt(n)+' '+loadNames[i]).join(' · ');
// Stage readings of a journal replay. On a complete sphere the journal seals: the version after the last adds nothing.
function journalStudy(frames,{total,never,level,sealed}){
  let held=0;
  return frames.map((f,i)=>{
    const loads=f.loads??[0,0,0],fresh=loads[0]+loads[1]+loads[2];held+=fresh;
    const end=i===frames.length-1;
    return {title:i?'Version '+fmt(i):'Home record',phase:'Observer 0’s journal',
      caption:i?'Observer 0 writes version '+fmt(i)+'. The new reports crossed '+fmt(i)+(i===1?' enrolled gateway':' enrolled gateways')+' to reach it.':'Observer 0 holds its own home load and no report from another observer.',
      rows:[['Its own version',fmt(i)],['New reports',fmt(fresh)],['Reports held',fmt(held)+' of '+fmt(total)],['Initial loads of the new reports',loadText(loads)],
        ...(end&&sealed?[['Seal','Version '+fmt(i+1)+' adds no report. The journal seals.'],['Never heard',fmt(never)+' observers in components that no enrolled gateway joins to observer 0']]:[]),
        ...(end&&!sealed?[['End of the replay','The cut holds every origin through version '+fmt(i)+'. Later reports start beyond it.']]:[])]};
  });
}

// Shells from bins of observer 0's own versions. `inCut` gives the origins of a bin that the screen holds.
function binned(bins,total,through,center,inCut,seal){
  const native=[],central=[],shells=[],study=[];let received=0;
  for(const bin of bins){
    const {first_version:first,last_version:last,count,loads}=bin,held=inCut(first,last);received+=count;
    const beyond=count-held.length;
    const where=!beyond?'':!held.length?', all from beyond the screen':', '+fmt(held.length)+' on the screen';
    const reading='+'+fmt(count)+' reports'+where+' · '+fmt(received)+' / '+fmt(total)+' received.';
    const label='Journal '+fmt(first)+' to '+fmt(last);
    shells.push({version:last,radius:last/through,count,loads});
    native.push({version:last,label,reading,activeOffsets:held.length?held:[center],events:[]});
    central.push({label,reading,shells:[...shells],count:received,centralPulse:count,loads});
    study.push({title:label,phase:'Observer 0’s journal',caption:'The reports that first reach observer 0 at versions '+fmt(first)+' to '+fmt(last)+' of its own journal.',
      rows:[['New reports',fmt(count)],['Initial loads',loadText(loads)],['Reports held',fmt(received)+' of '+fmt(total)],['Origins on the screen',fmt(held.length)+(held.length?'':'. The screen lights observer 0, which records them.')],
        ...(seal&&last===through?[['Seal','Version '+fmt(seal)+' adds no report. The journal seals.']]:[])]});
  }
  return {native,central,shells,study};
}

const scopeJournal='A version counts observer 0’s own records and is no elapsed time. A shell’s radius is the version of first receipt. The journal supplies neither physical range nor bearing.';

export async function buildSettled(entry,{query,signal}){
  if(entry.level){
    const data=await loadSpheres(),record=data.levels.find(l=>l.level===entry.level);
    if(!record)throw Error('No record of the Level '+entry.level+' sphere.');
    const sphere=await settle(entry.level,data.seed);
    if(signal?.aborted)return null;
    const check=verify(sphere,record),journal={words:sphere.journal.words};
    const keys=record.patch?record.patch.owners:Array.from({length:sphere.owners},(_,i)=>i);
    const camera=sphereCamera(sphere,journal,{keys,mouths:record.patch?.mouths??record.mouths,readings:record.patch?.readings??record.readings});
    const never=sphere.owners-sphere.journal.origins,sources='Archive: <a href="'+archive+(entry.level===8?'level8/manifest.json':'spheres/manifest.json')+'">v4 campaign manifest</a> · <a href="'+research+'README.md#runs-and-independent-checks">runs and checks</a>';
    const context={title:entry.title,text:shared,check,scope:scopeJournal,sources};
    if(entry.kind==='journal'){
      const a=arrivals(camera),study=journalStudy(a.central,{total:sphere.journal.origins,never,level:entry.level,sealed:true});
      return {screen:{...camera,frames:a.native,kind:'origins'},volume:{label:a.label,description:'Shell radius represents the version of first receipt, counted in observer 0’s own records. On a complete sphere the journal closes: after version '+fmt(a.last)+' it holds every origin of its component. '+scopeJournal,frames:a.central},
        study:{status:'Complete Level '+entry.level+' sphere · settled in this browser',scope:check+' '+scopeJournal,frames:study},context,view:'volume',meta:fmt(sphere.journal.origins)+' origins · seal at version '+fmt(a.last+1)};
    }
    if(entry.kind==='repairs'){
      const r=repairs(camera);let done=0;
      const study=r.native.map((f,i)=>{
        const strict=f.events.filter(g=>g.strict).length;done+=strict;
        return {title:f.label,phase:'Primary repair',caption:f.reading,rows:[['Service rank',f.rank?fmt(f.rank):'none yet'],['Strict services at this rank',fmt(strict)],['Quiet services at this rank',fmt(f.events.length-strict)],
          ['Repairs so far',fmt(done)+' of '+fmt(sphere.strict)],...(i===r.native.length-1?[['Abstained gateways',fmt(sphere.abstained)+' gateways where one end offers no service']]:[])]};
      });
      const screen={...camera,frames:r.native,kind:'services'};
      if(r.sequence)Object.assign(screen,{serviceSequence:r.sequence,serviceStep:r.serviceStep,repairStep:r.repairStep,repairRank:r.repairRank});
      return {screen,volume:{label:r.label,description:r.description,frames:r.central},study:{status:'Complete Level '+entry.level+' sphere · settled in this browser',scope:check,frames:study},context,view:'state',
        meta:fmt(sphere.strict)+' strict services in '+fmt(sphere.maxDepth)+' ranks'};
    }
    if(entry.kind==='consensus'){
      // Every journal of the sphere, written by the v4 transactions, with its seals.
      const {consensusReplay}=await import('./v4-causal.js');
      const built=consensusReplay(camera,sphere,{observer:0});
      if(signal?.aborted)return null;
      const a=arrivals(camera),volumeFrames=built.frames.map(f=>a.central[Math.min(f.step,a.central.length-1)]);
      const study=built.frames.map(f=>({title:f.label,phase:'Agreed history',caption:f.reading,rows:[['Screen',f.screen]]}));
      Object.assign(built.screen,{frames:built.frames.map(f=>({label:f.label,reading:f.screen,activeOffsets:f.activeOffsets,events:[]})),kind:'instrument'});
      return {screen:built.screen,causal:built,volume:{label:a.label,description:'Observer 0’s receipt shells at the version of each stage. '+scopeJournal,frames:volumeFrames},
        study:{status:'Complete Level 2 sphere · settled in this browser',scope:check+' '+built.description,frames:study},context:{...context,text:shared+' '+built.description},view:'causal',meta:built.meta};
    }
    // The Level 8 sphere: the screen holds the owners within 24 gateways of observer 0.
    const held=new Map();
    for(const c of camera.cells)if(c.arrival){if(!held.has(c.arrival[0]))held.set(c.arrival[0],[]);held.get(c.arrival[0]).push(c.offset);}
    const last=sphere.journal.last,bins=journalBins(sphere.counts,last);
    const b=binned(bins,sphere.journal.origins,last,0,(lo,hi)=>{const out=[];for(let v=lo;v<=hi;v++)out.push(...held.get(v)??[]);return out;},record.seal);
    return {screen:{...camera,frames:b.native,kind:'origins'},volume:{label:'Receipt shells through version '+fmt(last),description:'Each shell collects the reports that first reached observer 0 within 32 of its own versions. The journal seals at version '+fmt(record.seal)+'. '+scopeJournal,frames:b.central},
      study:{status:'Complete Level 8 sphere · settled in this browser',scope:check+' '+scopeJournal,frames:b.study},view:'volume',
      context:{...context,text:shared+' Observer 0 hears '+fmt(sphere.journal.origins)+' of the '+fmt(sphere.owners)+' observers. The others lie in '+fmt(record.components-1)+' smaller components that no enrolled gateway joins to it. The screen holds the '+fmt(camera.cells.length)+' observers within 24 gateways of observer 0. The deepest origin, '+fmt(record.deepest[0])+', reports at version '+fmt(last)+'. The Level 10 and Level 13 runs of the same campaign seal at versions 6,144 and 49,152.'},
      meta:fmt(sphere.journal.origins)+' origins · seal at version '+fmt(record.seal)};
  }
  if(entry.kind==='collective')return (await import('./v4-collective-replay.js')).collectiveReplay(query,{signal});
  const wide=await loadSlice();
  if(signal?.aborted)return null;
  const sources='Run <a href="'+archive+'level202-r13952/manifest.json">level202-r13952</a> (manifest SHA-256 '+short(wide.sources.manifest_sha256)+') · central journal SHA-256 '+short(wide.sources.journal_sha256)+' · <a href="'+research+'README.md">What seven receivers can agree on</a>';
  const sliceCheck='The camera holds the '+fmt(wide.cells.length)+' owners within 82 gateways of observer 0, read from the material of run level202-r13952. The camera decoder checks every reciprocal relation of the release rows, and the pinned port chart checks every port label.';
  const context={title:entry.title,text:shared,check:sliceCheck,scope:scopeJournal,sources};
  if(entry.kind==='slice-journal'){
    // The whole cut of 82 gateways around observer 0: it holds every origin through version 82.
    const a=arrivals(wide);
    return {screen:{...wide,frames:a.native,kind:'origins'},volume:{label:a.label,description:a.description,frames:a.central},
      study:{status:'Level 202 slice · run r13952',scope:sliceCheck+' '+scopeJournal,frames:journalStudy(a.central,{total:a.central.at(-1).count,sealed:false})},
      context,view:'volume',meta:'Receipt shells'};
  }
  if(entry.kind==='slice-repairs'){
    const s=fitCamera(wide,6),r=repairs(s);
    const screen={...s,frames:r.native,kind:'services'};
    if(r.sequence)Object.assign(screen,{serviceSequence:r.sequence,serviceStep:r.serviceStep,repairStep:r.repairStep,repairRank:r.repairRank});
    const study=r.native.map(f=>({title:f.label,phase:'Primary repair',caption:f.reading,rows:[['Service rank',f.rank?fmt(f.rank):'none yet'],['Gateways compared at this stage',fmt(f.events.length)]]}));
    return {screen,wide,volume:{label:r.label,description:r.description,frames:r.central},study:{status:'Level 202 slice · run r13952',scope:sliceCheck,frames:study},context,view:'volume',meta:'Central gateway receipts'};
  }
  if(entry.kind==='slice-growth'){
    // Observer 0's records and every record below them, written by the v4 transactions on the cut.
    const {growthReplay}=await import('./v4-causal.js');
    const scope=query?.get('scope')==='past'?'past':'interval',rule=query?.get('rule')==='consultations'?'consultations':'credited';
    const tip=/^\d+$/.test(query?.get('tip')??'')?Number(query.get('tip')):16;
    const built=growthReplay(wide,{tip,scope,rule});
    if(signal?.aborted)return null;
    const a=arrivals(wide),volumeFrames=built.frames.map(f=>a.central[Math.min(f.step??0,a.central.length-1)]);
    const screen={...fitCamera(wide,6),...built.screen,frames:built.frames.map(f=>({label:f.label,reading:f.screen,activeOffsets:f.activeOffsets,events:[]})),kind:'instrument'};
    return {screen,wide,causal:built,volume:{label:a.label,description:a.description,frames:volumeFrames},
      study:{status:'Level 202 slice · run r13952',scope:sliceCheck+' '+built.description,frames:built.frames.map(f=>({title:f.label,phase:'Causal set',caption:f.reading,rows:[['Screen',f.screen]]}))},
      context:{...context,text:shared+' '+built.description},view:'causal',meta:built.meta};
  }
  // Observer 0's journal through version 13,952 in bins of 32 versions. The camera holds every origin through
  // version 82, so the first bins must count exactly the camera's origins.
  const record=await loadCentral();
  if(record.observer_offset!==wide.center)throw Error('The journal belongs to another observer.');
  const held=new Map();
  for(const c of wide.cells)if(c.arrival){if(!held.has(c.arrival[0]))held.set(c.arrival[0],[]);held.get(c.arrival[0]).push(c.offset);}
  const reach=arrivals(wide).last,inCut=(lo,hi)=>{const out=[];for(let v=lo;v<=hi;v++)out.push(...held.get(v)??[]);return out;};
  for(const bin of record.shell_bins)if(bin.last_version<=reach&&inCut(bin.first_version,bin.last_version).length!==bin.count)
    throw Error('The camera and the journal disagree at versions '+bin.first_version+' to '+bin.last_version+'.');
  const b=binned(record.shell_bins,record.origins,record.complete_through_version,wide.center,inCut,null);
  return {screen:{...wide,frames:b.native,kind:'origins'},volume:{label:'Receipt shells through version '+fmt(record.complete_through_version),
    description:'Each shell collects the reports that first reached observer 0 within 32 of its own versions. The run certifies the journal through version '+fmt(record.complete_through_version)+' and records no seal. The screen holds every origin through version '+reach+'. '+scopeJournal,frames:b.central},
    study:{status:'Level 202 slice · run r13952',scope:sliceCheck+' '+scopeJournal,frames:b.study},view:'volume',
    context:{...context,text:shared+' Observer 0 learns '+fmt(record.origins)+' initial loads through version '+fmt(record.complete_through_version)+'. At version '+fmt(record.first_halo_version)+' the journal would first depend on an owner of the halo outside the stored cut. The run certifies no seal at observer 0.'},
    meta:fmt(record.origins)+' origins'};
}
