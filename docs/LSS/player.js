import {assetBase,element,mountHeader,localLink,level,searchMatches,currentLaw,lawHasPage} from './player-shell.js';
import {entryLaw,lawById} from './laws.js';
import {experiments,runExperiment,setups,groups,pages} from './player-experiments.js';
import {loadCamera,fitCamera,catalogueCamera,arrivals,repairs} from './player-camera.js';
import {loadKernel} from './electric-kernel.js';
import {createScreenView} from './player-screen.js';
import {createVolumeView} from './player-volume.js';
import {loadObserverState,createObserverStateView,prepareObserverScreen,observerScreenFrames,pointerId} from './player-observer-state.js';
import {createMeasurementReplay} from './player-measurement-replay.js';
import {createCausalView} from './causal-view.js';
import {archiveRoot} from './electric-archive.js';

mountHeader();
const by=id=>document.getElementById(id);
// The finder offers the entries recorded under the selected law.
const choices=[...experiments,...setups].filter(e=>entryLaw(e)===currentLaw?.id);
const number=new Intl.NumberFormat('en-US');
const recordsURL=new URL('level202-r3000/manifest.json',archiveRoot).href;
let screen,volume,current,job,study,pointer,causal,wide,track,drawnScreen,progress=0,playing=false,last=0,loop,visible,view='volume';
let matches=[],selected=-1,duration=16000;
let framedStage,framedCenter,metaStage;
const screenView=createScreenView(by('screen'),{onZoom:cameraChanged,onViewport:v=>{visible=v.cells;cameraMeta();},onTrack:selectTrack});
const volumeView=createVolumeView(by('volume'));
const stateView=createObserverStateView(by('observer-state'),{onSettings:resetPointer,onFresh:resetPointer,onPerspective:paint,
  onRead:()=>stepTo(2),onShare:()=>stepTo(3)});
const studyView=createMeasurementReplay(by('observer-study'),stepTo);
const causalView=createCausalView(by('causal'),{onSelect:describeSelection});
const causalRecord='https://github.com/FloatingPragma/observer-patch-holography/blob/archive-2026-12-17/model/candidate_laws/reciprocal_seam/observer_tests/causality/ORDER.md';
const detectorRecord='https://github.com/muellerberndt/large-defect-collider/blob/main/ENGINE.md#native-readout-checks-and-webassembly';
const legends={one:[['first','This observer’s own records'],['fresh','Records added at this version'],['event','Earlier records']],
  two:[['event','In both histories'],['first','Only in the first observer’s'],['second','Only in the second observer’s']],
  chosen:[['mark','Selected record'],['below','Records below it'],['above','Records above it']]};
function causalLegend(){
  const scene=causal?.scenes[causal.frames[frameIndex()].scene];
  const rows=causalView.selected>=0?legends.chosen:scene?.legend??(scene?.appearSecond?legends.two:legends.one);
  by('causal-legend').replaceChildren(...rows.map(([tone,text])=>{const item=element('li',text);item.dataset.tone=tone;return item;}));
}
function describeSelection(x,cones){
  const note=by('causal-selection');
  by('causal-clear').hidden=note.hidden=x==null;
  if(x!=null){
    const frame=causal.frames[frameIndex()],scene=causal.scenes[frame.scene];
    let below=0,above=0;
    for(const y of scene.members)if(scene.enter[y]<=frame.step){below+=cones.below[y];above+=cones.above[y];}
    note.textContent=scene.describe(x)+' In this view '+number.format(below)+(below===1?' record lies':' records lie')+' below it and '+number.format(above)+' above it.';
  }
  causalLegend();
}
by('causal-clear').onclick=()=>causalView.select(-1);
for(const button of by('causal-scope').children)button.onclick=()=>{
  const url=new URL(location.href);url.searchParams.set('scope',button.dataset.scope);history.replaceState(null,'',url);open(current);
};

function uri(item){
  if(item.href)return localLink(item.href);
  return localLink('./',{[experiments.includes(item)?'experiment':'setup']:item.id});
}
function cameraMeta(){
  if(!screen)return;
  // The owners that the current stage lights: those it names and the two ends of every gateway it draws.
  const stage=screen.frames?.[frameIndex()],lit=new Set(stage?.activeOffsets??[]);
  for(const gate of stage?.events??[]){lit.add(gate.a);lit.add(gate.b);}
  by('screen-meta').textContent=number.format(visible??screen.cells.length)+' observers in view · '+number.format(lit.size)+' lit';
  by('screen-meta').dataset.lit=lit.size;
  by('screen-meta').dataset.help=number.format(wide?.cells.length??screen.cells.length)+' native observers and '+number.format(wide?.gateways.length??screen.gateways.length)+' reciprocal gateways available in this cut.'+(wide?.clippedOwners?' '+number.format(wide.clippedOwners)+' neighboring sites outside the certified reporting core are omitted.':'');
}
function cameraChanged(zoom){
  by('zoom-reset').textContent=(zoom>=1?Number(zoom.toFixed(1)):Number(zoom.toFixed(2)))+'×';
  by('zoom-in').disabled=zoom>=9.5;by('zoom-out').disabled=zoom<=.022;
  const url=new URL(location.href);if(zoom!==1)url.searchParams.set('zoom',zoom.toFixed(3));else url.searchParams.delete('zoom');
  history.replaceState(null,'',url);cameraMeta();
}
by('zoom-in').onclick=()=>screenView.setZoom(screenView.getZoom()*1.4);
by('zoom-out').onclick=()=>screenView.setZoom(screenView.getZoom()/1.4);
by('zoom-reset').onclick=()=>screenView.resetCamera();
function changeView(mode,remember){
  view=mode;by('observer-viewport').dataset.view=mode;
  by('volume-layer').hidden=mode!=='volume';by('observer-state').hidden=mode!=='state';by('causal-layer').hidden=mode!=='causal';
  by('right-volume').setAttribute('aria-pressed',String(mode==='volume'));by('right-state').setAttribute('aria-pressed',String(mode==='state'));by('right-causal').setAttribute('aria-pressed',String(mode==='causal'));
  paneMeta();
  if(remember){const url=new URL(location.href);url.searchParams.set('view',mode);history.replaceState(null,'',url);}
  paint();
}
by('right-volume').onclick=()=>changeView('volume',true);by('right-state').onclick=()=>changeView('state',true);by('right-causal').onclick=()=>changeView('causal',true);
function paneMeta(){
  if(!volume)return;
  const shown=view==='causal'&&causal;
  by('volume-meta').textContent=shown?causal.meta:volume.label==='No volume reading'?'Range and bearing unmeasured':volume.label;
  by('volume-meta').dataset.help=shown?causal.description:volume.description;
}
const frameIndex=()=>screen?Math.floor(progress*(screen.frames.length-1)+1e-8):0;
function resetPointer(reader){if(pointer&&screen){screen.frames=observerScreenFrames(pointer,reader);stepTo(0);}}
function stepTo(i){
  if(!screen||i<0||i>=screen.frames.length)return;
  stop();progress=i/Math.max(1,screen.frames.length-1);paint();
}
function paint(){
  if(!screen||!volume)return;
  const index=Math.floor(progress*(screen.frames.length-1)+1e-8),f=screen.frames[index];
  const within=playing?progress*(screen.frames.length-1)-index:1;
  if(!current?.evidence&&drawnScreen!==screen){
    screenView.setContext(null);screenView.draw(screen,progress,within);
    if(wide&&wide.cells.length>screen.cells.length)screenView.setContext(wide);
    drawnScreen=screen;
  }else if(!current?.evidence)screenView.draw(screen,progress,within);
  if(current?.camera&&f!==framedStage){
    // A row replay frames every lit owner when some of them lie outside the close-up of the cut.
    framedStage=f;
    const offsets=f.activeOffsets??[],inside=new Set(screen.cells.map(c=>c.offset));
    const outside=offsets.some(o=>!inside.has(o)),target=outside?offsets.join(','):screen.center;
    if(framedCenter!==target&&(outside||framedCenter!=null))screenView.focusOffsets(outside?offsets:[screen.center],{fit:outside});
    framedCenter=target;
  }else if(current?.archive&&f!==framedStage){
    framedStage=f;
    const offsets=f.activeOffsets??[];
    const first=offsets[0];
    const target=first!=null&&!screen.cells.some(c=>c.offset===first)?first:screen.center;
    if(framedCenter!=null&&framedCenter!==target)screenView.focusOffsets(target===screen.center?[screen.center]:offsets);
    framedCenter=target;
  }
  if(view==='volume')volumeView.draw(volume,progress);
  if(study)studyView.draw(index);
  if(causal&&view==='causal'){
    const step=causal.frames[index],exact=progress*(screen.frames.length-1);
    causalView.draw(causal.scenes[step.scene],step.step,playing?Math.min(1,exact-index):1);
    by('causal-reading').textContent=step.reading;causalLegend();
  }
  if(pointer)stateView.draw(index);
  by('stage').textContent=f.label;
  if(f!==metaStage){metaStage=f;cameraMeta();}
  by('stage').dataset.help=study?.frames[index]?.caption??f.reading??f.label;
  by('timeline').value=Math.round(progress*1000);by('timeline').setAttribute('aria-valuetext',f.label);
  by('timeline').dataset.stage=index;by('timeline').dataset.stages=screen.frames.length;
  by('previous-stage').disabled=by('timeline').disabled||index===0;by('next-stage').disabled=by('timeline').disabled||index===screen.frames.length-1;
  by('screen-reading').textContent=f.reading;by('screen-reading').dataset.help=f.reading;
  const vf=volume.frames[Math.floor(progress*(volume.frames.length-1)+1e-8)];
  by('volume-reading').textContent=vf.reading??'';by('volume-reading').dataset.help=volume.description;
  if(track)by('track-reading').textContent='Homes '+track.birth.a+' / '+track.birth.b+' · '+track.contacts.filter(g=>screen.serviceStep?(screen.serviceStep.get(g)??Infinity)<=(f.step??0):g.rank<=f.rank).length+' later comparisons';
}
function stop(){cancelAnimationFrame(loop);playing=false;last=0;by('play').dataset.playing='false';by('play').setAttribute('aria-label',progress===1?'Replay from beginning':'Play replay');}
function tick(now){
  if(!playing)return;
  if(last){progress=Math.min(1,progress+(now-last)/duration);if(causal&&view==='causal')causalView.turn((now-last)*.00009);}
  last=now;paint();if(progress===1)stop();else loop=requestAnimationFrame(tick);
}
function start(){
  if(by('play').disabled||document.body.classList.contains('inspecting-help'))return;
  if(progress>=1)progress=0;
  playing=true;last=0;by('play').dataset.playing='true';by('play').setAttribute('aria-label','Pause replay');loop=requestAnimationFrame(tick);
}
by('play').onclick=()=>playing?stop():start();
by('timeline').oninput=()=>{stop();progress=Number(by('timeline').value)/1000;paint();};
// A key press on the timeline moves whole stages: an arrow one, a page key five, Home and End to the ends.
by('timeline').addEventListener('keydown',e=>{
  if(!screen||e.altKey||e.ctrlKey||e.metaKey)return;
  const last=screen.frames.length-1,move={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,PageUp:5,PageDown:-5}[e.key];
  if(move!=null)stepTo(Math.max(0,Math.min(last,frameIndex()+move)));
  else if(e.key==='Home')stepTo(0);
  else if(e.key==='End')stepTo(last);
  else return;
  e.preventDefault();
});
by('previous-stage').onclick=()=>stepTo(frameIndex()-1);by('next-stage').onclick=()=>stepTo(frameIndex()+1);
document.addEventListener('ldc-help-mode',e=>{if(e.detail.active)stop();});
new ResizeObserver(paint).observe(document.querySelector('.views'));
document.addEventListener('visibilitychange',()=>{if(document.hidden)last=0;});
function selectTrack(t){
  track=t;by('track-example').textContent=t?'Clear track':'Track a formation';
  by('track-reading').hidden=!t;by('track-record').hidden=!t;
  if(t){by('track-record').href=localLink('instruments.html',{run:wide?.run??'level202-r3000',row:t.birth.archiveRows[0]})+'#archive';
    by('track-record').textContent='Read this observer';}
  paint();
}
by('track-example').onclick=()=>{
  if(track){screenView.setTrack(null);return;}
  const next=screen?.repairSurvey?.tracks[0];if(!next)return;
  const own=screen.frames.findIndex(f=>f.comparison&&f.events[0]===next.birth);
  stepTo(own>=0?own:screen.frames.findIndex(f=>f.rank===next.birth.rank));screenView.focusTrack(next);screenView.setTrack(next);
};
function addRelated(item,label=item.title){
  const a=element('a',label);a.href=uri(item);a.dataset.help=item.summary;
  by('related-replays').append(a);
}
function closeSearch(){by('matches').hidden=true;by('find').setAttribute('aria-expanded','false');by('find').removeAttribute('aria-activedescendant');}
function focusResult(i){
  if(!matches.length)return;selected=Math.max(0,Math.min(matches.length-1,i));
  const options=[...by('matches').querySelectorAll('[role=option]')];
  options.forEach((n,k)=>n.setAttribute('aria-selected',String(k===selected)));
  const active=options[selected];by('find').setAttribute('aria-activedescendant',active.id);active.scrollIntoView({block:'nearest'});
}
function choose(e){closeSearch();by('find').value='';if(e.href){location.href=uri(e);return;}history.pushState(null,'',uri(e));open(e);scrollTo({top:0,behavior:'smooth'});}
const grouped=list=>groups.map(name=>[name,list.filter(e=>e.group===name)]).filter(([,items])=>items.length);
function search(){
  const text=by('find').value.trim();matches=choices.filter(e=>searchMatches(e,text));
  selected=-1;const box=by('matches');box.replaceChildren();box.hidden=false;by('find').setAttribute('aria-expanded','true');
  // List the matches group by group, in the order of the index under the player.
  matches=grouped(matches).flatMap(([,items])=>items);
  let heading='';
  for(const [i,e] of matches.entries()){
    if(e.group!==heading){heading=e.group;const title=element('p',heading,'group');title.setAttribute('role','presentation');box.append(title);}
    const opt=element('div');opt.id='match-'+i;opt.setAttribute('role','option');opt.setAttribute('aria-selected','false');opt.dataset.help=e.summary;
    opt.append(element('strong',e.title),element('small',[level(e.board),e.category].filter(Boolean).join(' · ')));
    opt.onmousedown=event=>event.preventDefault();opt.onclick=()=>choose(e);box.append(opt);
  }
  if(!matches.length)box.append(element('p','No matching experiments or setups.','empty'));
}
by('find').onfocus=by('find').oninput=search;
by('find').onkeydown=e=>{
  if(e.key==='Escape'){closeSearch();by('find').blur();}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(by('matches').hidden)search();focusResult(selected+(e.key==='ArrowDown'?1:-1));}
  if(e.key==='Enter'&&!by('matches').hidden&&matches.length){e.preventDefault();choose(matches[Math.max(0,selected)]);}
};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.finder'))closeSearch();});by('find').addEventListener('blur',closeSearch);
document.addEventListener('keydown',e=>{
  if(e.target.closest('input,textarea,button,a,select')||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='/'){e.preventDefault();by('find').focus();}if(e.code==='Space'&&!by('play').disabled){e.preventDefault();by('play').click();}
});
function fromURL(){
  // Two saved chart replays were renamed. Their earlier links open the same replays.
  const renamed={'causal-three-directions':'causal-flat-chart-58','causal-three-directions-78':'causal-flat-chart-78'};
  const p=new URLSearchParams(location.search),named=p.get('experiment')??p.get('setup'),id=renamed[named]??named;
  // An earlier entry that opened a separate page still resolves to that page, or to its replay here.
  if(pages[id])return {id,href:pages[id]};
  if(id)return choices.find(e=>e.id===id);
  if(p.has('id')||p.has('station')||p.has('source'))return {id:'custom-record',board:p.get('board'),title:p.has('id')?'Footprint '+p.get('id'):'Station '+(p.get('station')??p.get('source')),category:'Catalogue wiring',summary:'Registered catalogue origin and reciprocal native wiring.'};
  return setups.find(e=>choices.includes(e))??choices[0];
}
// The screen needs the stage of each comparison and of each owner's strict service.
function sequenceComparisons(s,source){
  Object.assign(s,{serviceSequence:source.sequence,serviceStep:source.serviceStep,repairStep:source.repairStep,repairRank:source.repairRank});
}
function studyFrames(e,stages){
  const birth=[1597173463,1597173462],receiver=[1597173419,1597173417];
  return stages.map((s,index)=>{
    // A stage that reads another cut says so on the screen pane, which keeps the cut of the entry.
    if(e.archive||e.evidence||e.camera)return {label:s.title,reading:(s.offCut?'Read in another cut, outside this view · ':'')+s.rows[0].join(' · '),activeOffsets:s.activeOffsets??[],events:s.events??[],...(s.observerTags?{observerTags:s.observerTags}:{})};
    const holders=index===0?[...birth,...receiver]:receiver;
    return {label:s.title,reading:s.rows[0].join(' · '),
      activeOffsets:holders,events:[],observerTags:holders.length===2?holders.map((offset,i)=>({offset,key:i?'B':'A',label:i?'R₂':'R₁',role:'receiver'})):[]};
  });
}
async function open(e){
  if(!lawHasPage)return;
  job?.abort();const own=job=new AbortController();const signal=own.signal;
  stop();screen=volume=pointer=study=causal=track=wide=drawnScreen=null;progress=0;visible=null;screenView.setContext(null);
  by('right-causal').hidden=true;by('causal-scope').hidden=true;by('causal-clear').hidden=true;by('causal-selection').hidden=true;by('causal-reading').textContent='';
  framedStage=framedCenter=metaStage=null;
  by('track-tools').hidden=true;by('track-reading').hidden=true;by('track-record').hidden=true;by('track-example').hidden=true;by('related-replays').replaceChildren();
  by('volume-empty').hidden=true;by('opening-replay').hidden=true;by('seam-legend').hidden=true;
  for(const name of ['play','timeline','previous-stage','next-stage','zoom-in','zoom-out','zoom-reset'])by(name).disabled=true;
  for(const name of ['screen','volume'])by(name).style.visibility='hidden';
  for(const name of ['screen-reading','volume-reading','screen-meta','volume-meta','stage'])by(name).textContent='';
  stateView.start(null);studyView.start(null);by('notes').hidden=!e;current=e;
  for(const card of by('experiment-index').querySelectorAll('a[data-id]'))card.toggleAttribute('aria-current',card.dataset.id===e?.id);
  document.querySelector('.views').toggleAttribute('data-record-only',!!e?.evidence);
  if(!e){
    by('now').textContent='Unknown experiment';
    by('status').textContent='Use the finder to open an experiment or setup.';
    return;
  }
  if(e.href){location.replace(uri(e));return;}
  const query=new URLSearchParams(location.search),wideOpening=query.get('wide')==='1';
  const wantedZoom=Number(query.get('zoom')??1);
  by('now').textContent=e.title;by('now').dataset.help=e.summary;
  // An experiment lists the readings of each stage. Any other entry shows what one observer holds.
  {
    const staged=experiments.includes(e),heading=document.querySelector('#observer-viewport h2');
    by('right-state').textContent=staged?'Stage readings':'Observer state';
    heading.textContent=staged?'Readings':'Observer view';
    heading.dataset.help=staged?'This pane lists the readings of the current stage, each with the observers or the instrument that took it. A count over every owner of the cut is a census of the replay, which no single observer holds.'
      :'This pane shows what an observer can infer from its available records. The journal can contain a reading before it can assign a spatial position.';
  }by('level').textContent=[lawById(entryLaw(e))?.label,level(e.board),e.category].filter(Boolean).join(' / ');
  // The record behind the replay: its journal entry, its section of the engine reference or its research record.
  by('notes').href=e.id==='custom-record'?localLink('catalogue.html',Object.fromEntries(query)):
    !e.notes?recordsURL:/^https:/.test(e.notes)?e.notes:localLink(e.notes.split('#')[0])+'#'+e.notes.split('#')[1];
  by('status').textContent='Reading records…';changeView(e.evidence?'state':e.causal?(query.get('view')==='volume'?'volume':'causal'):query.get('view')??(e.id===pointerId||experiments.includes(e)?'state':'volume'));
  try{
    const opts={base:assetBase,signal};
    const registeredRecord=e.id==='custom-record'&&query.has('run')&&(query.has('station')||query.has('source'));
    const all=e.evidence?null:registeredRecord?await (await import('./player-archive-camera.js')).archiveCamera(query.get('run'),query.get('station')??query.get('source'),{
      signal,row:query.get('row'),partner:query.get('partner'),radius:wideOpening?82:6}):
      e.id==='custom-record'?await catalogueCamera(query,opts):await loadCamera(e.cut,opts);
    if(signal.aborted)return;
    const s=all?fitCamera(all,wideOpening||e.wide?82:6):{cells:[],gateways:[]};
    let v={label:'No volume reading',description:'This preparation does not supply measured physical range and bearing at Observer 0.',frames:[{label:'',reading:'',marks:[]}]};
    if(e.id==='central-journal'||e.id==='native-repairs'){
      const source=e.id==='central-journal'?arrivals(s):repairs(s);
      s.frames=source.native;s.kind=e.id==='central-journal'?'origins':'services';v={label:source.label,description:source.description,frames:source.central};
      if(source.sequence)sequenceComparisons(s,source);
      if(source.tracks?.length){s.repairSurvey={tracks:source.tracks};by('track-example').hidden=false;}
      const toggle=by('opening-replay');const target=new URL(location.href);target.searchParams.set('wide',wideOpening?'0':'1');target.searchParams.delete('zoom');
      toggle.href=target;toggle.hidden=false;toggle.textContent=wideOpening?'View central close-up':'Open wide cut';
      addRelated(setups.find(other=>other.id===(e.id==='central-journal'?'native-repairs':'central-journal')));
      if(e.id==='central-journal')addRelated(setups.find(other=>other.id==='observer-journal'));
    }else if(e.id==='observer-journal'){
      const far=await (await import('./player-far-journal.js')).farJournal(s,opts);if(signal.aborted)return;
      s.frames=far.native;s.kind='origins';v={label:far.label,description:far.description,frames:far.central};
      addRelated(setups.find(other=>other.id==='central-journal'));
    }else if(e.causal){
      const built=await (await import('./player-causal.js')).causalReplay(e,all,query,opts);if(signal.aborted)return;
      Object.assign(s,built.screen);s.frames=built.frames.map(f=>({label:f.label,reading:f.screen,activeOffsets:f.activeOffsets,events:[]}));s.kind='instrument';
      causal=built;by('right-causal').hidden=false;by('causal-scope').hidden=!built.controls;
      for(const button of by('causal-scope').children)button.setAttribute('aria-pressed',String(button.dataset.scope===built.scope));
      for(const other of setups.filter(other=>other.causal&&other!==e))addRelated(other);
    }else if(e.id===pointerId){
      const pd=await loadObserverState(s);if(signal.aborted)return;
      prepareObserverScreen(s,pd);pointer=pd;s.frames=observerScreenFrames(pd,'local');stateView.start(pd);
      addRelated(setups[0]);
    }else if(e.id==='custom-record'){
      if(registeredRecord){
        const measured=repairs(s);s.frames=measured.native;s.kind='services';s.repairSurvey={tracks:measured.tracks};
        if(measured.sequence)sequenceComparisons(s,measured);
        v={label:measured.label,description:measured.description,frames:measured.central};
        const anchor=s.gateways.find(g=>g.strict&&[g.a,g.b].includes(s.center)&&(!all.target||[g.a,g.b].includes(all.target)));
        if(anchor){const own=s.frames.findIndex(f=>f.comparison&&f.events[0]===anchor);progress=(own>=0?own:s.frames.findIndex(f=>f.rank===anchor.rank))/Math.max(1,s.frames.length-1);}
        by('track-example').hidden=!measured.tracks.length;
        const link=by('opening-replay'),dest=new URL(location.href);dest.searchParams.set('wide',wideOpening?'0':'1');
        link.href=dest;link.hidden=false;link.textContent=wideOpening?'View central close-up':'Open wide cut';
      }else{s.frames=[{label:'Catalogue origin',reading:e.summary,activeOffsets:[s.center],events:[]}];s.kind='instrument';}
      const dest=element('a','Inspect native record');dest.href=localLink('native-inspection.html',Object.fromEntries(query));by('related-replays').append(dest);
    }else{
      const stages=await runExperiment(e,await loadKernel(),{...opts,camera:all});if(signal.aborted)return;
      const sd={law:entryLaw(e),program:e.program,journal:e.journal??/^journal\.html#(.+)$/.exec(e.notes??'')?.[1]??e.id,status:e.status??(e.evidence?'Observer measurement record':e.archive?'Level 202 archive and detector controls':e.openwave?(e.board==='L2'?'Journal reconstruction on the complete Level 2 wiring':'Reciprocal Seam comparison on a registered camera'):'Electric seam replay'),scope:e.scope,receiptURL:e.receiptURL,
        receipt:stages.find(s=>s.receipt)?.receipt??null,
        frames:stages.map(s=>({title:s.title,caption:s.description,phase:e.category,rows:s.rows.map(([label,value])=>({label,value}))}))};
      study=sd;studyView.start(sd);by('state-unavailable').hidden=true;
      s.frames=studyFrames(e,stages);s.kind='instrument';
      // An OpenWave row links the rows before and after it. Any other experiment links the experiments outside the rows.
      const rows=experiments.filter(other=>other.row!=null);
      const near=e.row!=null?[rows.findLast(other=>other.row<e.row),rows.find(other=>other.row>e.row)].filter(Boolean):experiments.filter(other=>other!==e&&other.row==null);
      for(const related of near)addRelated(related);
    }
    screen=s;volume=v;wide=all;by('screen').style.visibility='visible';by('volume').style.visibility='visible';
    paneMeta();by('volume-empty').hidden=v.label!=='No volume reading';
    by('track-tools').hidden=by('track-example').hidden&&!by('related-replays').children.length;
    by('status').textContent='';by('play').disabled=by('timeline').disabled=s.frames.length<2;
    for(const id of ['zoom-reset','zoom-in','zoom-out'])by(id).disabled=!!e.evidence;
    duration=s.serviceSequence?s.frames.length*1100:Math.min(60000,Math.max(9500,s.frames.length*900));
    by('seam-legend').hidden=!s.serviceSequence;
    paint();
    if(!e.evidence){screenView.resetCamera();if(Number.isFinite(wantedZoom)&&wantedZoom>0)screenView.setZoom(wantedZoom);cameraChanged(screenView.getZoom());}
    // The reset above undoes the framing of the first stage of a row replay, so it is framed again.
    if(e.camera&&!query.has('zoom'))framedStage=framedCenter=null;
    paint();
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&s.frames.length>1&&e.id!==pointerId)start();
  }catch(error){
    if(signal.aborted)return;by('status').textContent=error.message+' ';
    const retry=element('button','Retry');retry.onclick=()=>open(current);by('status').append(retry);
  }
}
window.addEventListener('popstate',()=>{closeSearch();open(fromURL());});window.addEventListener('pagehide',()=>{stop();job?.abort();});window.addEventListener('pageshow',e=>{if(e.persisted)open(fromURL());});
// The index under the player lists every entry of the finder with its summary. Each one plays here.
{
  const index=by('experiment-index');
  for(const [name,items] of grouped(choices)){
    const section=element('section'),list=element('div',null,'cards');
    section.append(element('h3',name),list);
    for(const e of items){
      const card=element('a');card.href=uri(e);card.dataset.id=e.id;
      card.append(element('strong',e.title),element('small',[level(e.board),e.category].filter(Boolean).join(' · ')),element('span',e.summary));
      card.onclick=event=>{if(event.metaKey||event.ctrlKey||event.shiftKey||event.button)return;event.preventDefault();choose(e);};
      list.append(card);
    }
    index.append(section);
  }
}
open(fromURL());
