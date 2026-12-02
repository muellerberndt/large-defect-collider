import {assetBase, element, level, localLink, mountHeader, replayLink, scientificLink, searchMatches} from './player-shell.js';
import {experiments} from './player-experiments.js';
import {loadScreenScene,createScreenView} from './player-screen.js';
import {loadVolumeScene,createVolumeView} from './player-volume.js';
import {recordedInstruments} from './player-readings.js';
import {centralReadout,measuredQuantity} from './player-center-readout.js';
import {tagStyles} from './player-tags.js';
import {whatToWatch,stageHelp} from './player-replay-help.js';

mountHeader('Player');
const by = id => document.getElementById(id);
let screen,volume,current,controller,playing=false,progress=0,lastTime=0,animation=0,duration=16000;
let surrounding=null,wideRanks=null,contextJob=null,loadedTarget=0,cameraZoom=1,viewCount,viewError='',zoomSave;
let selectedTrack=null,trackLookup;
const screenView = createScreenView(by('screen'),{onZoom:cameraChanged,onViewport:viewChanged,onTrack:trackChanged});
const volumeView = createVolumeView(by('volume'));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let matches=[],selected=-1;
const frameAt=(scene,p)=>scene?.frames?.[Math.floor(p*(scene.frames.length-1)+1e-8)];


function wideAvailable() {
  return screen && ['l202','l13'].includes(screen.board);
}
function cameraMeta() {
  if(!screen)return;
  const count=screen.cells.length,fmt=n=>n.toLocaleString('en-US');
  const line=by('screen-meta');
  const wideView=cameraZoom<.85||Number.isInteger(screen.contextTarget);
  if(viewError && wideView){line.textContent='Wide cut unavailable';line.dataset.help=viewError;return;}
  if(contextJob && wideView){line.textContent='Loading wider cut…';line.dataset.help='Loading more neighboring native observers for the wider camera view.';return;}
  if(surrounding && viewCount!=null){
    line.textContent=fmt(viewCount)+' in view';
    line.dataset.help=screen.wideJournal || screen.repairSurvey
      ? fmt(surrounding.cells.length)+' observers in the wide survey.'
      : fmt(count)+' cells in the replay cut. '+fmt(surrounding.cells.length)+' observers loaded around its center.';
  }else{
    line.textContent=(screen.aperture?'Central cut':'Local cut')+' · '+fmt(count)+' cells';
    line.dataset.help=screen.aperture && current.board==='L202'
      ? 'This local cut surrounds Observer 0 within the 13,504,501-observer reporting core.'
      : screen.description||'Selected cut of the native screen';
  }
}
function viewChanged(view){
  viewCount=view.cells;cameraMeta();
}
function contextTarget(){
  if(Number.isInteger(screen.contextTarget))return screen.contextTarget;
  // At close range only the cells around the experiment can enter the frame.
  return cameraZoom<.85?10000:Math.min(10000,Math.max(384,screen.cells.length*4));
}
async function loadWide() {
  if(!wideAvailable()||contextJob)return;
  const targetCells=contextTarget();
  if(loadedTarget>=targetCells)return;
  const own=controller,target=screen,job={};contextJob=job;viewError='';cameraMeta();
  try{
    const {loadScreenContext}=await import('./player-context.js');
    const ctx=await loadScreenContext(target,{base:assetBase,signal:own.signal,targetCells});
    if(controller!==own||own.signal.aborted)return;
    if(!ctx){viewError='This centre lies outside the released wide-screen wiring.';return;}
    surrounding=ctx;loadedTarget=targetCells;
    if(screen.wideServiceRanks){
      wideRanks=new Map();
      for(const gate of ctx.gateways){
        if(gate.rank==null)continue;
        const counts=wideRanks.get(gate.rank)??[0,0];counts[gate.strict?0:1]++;wideRanks.set(gate.rank,counts);
      }
    }
    screenView.setContext(ctx);paint();
  }catch(error){if(controller===own&&!own.signal.aborted)viewError=error.message;}
  finally{if(contextJob===job){
    contextJob=null;cameraMeta();
    if(wideAvailable()&&contextTarget()>targetCells)loadWide();
  }}
}
function cameraChanged(zoom){
  cameraZoom=zoom;
  by('zoom-reset').textContent=(zoom>=1?Math.round(zoom*10)/10:Math.round(zoom*100)/100)+'×';
  by('zoom-out').disabled=!screen||zoom<=.0221;by('zoom-in').disabled=!screen||zoom>=9.49;
  if(screen){loadWide();cameraMeta();paint();
    clearTimeout(zoomSave);const own=controller;
    zoomSave=setTimeout(()=>{if(own!==controller)return;const u=new URL(location.href);
      if(Math.abs(zoom-(current.defaultZoom??1))<.001)u.searchParams.delete('zoom');else u.searchParams.set('zoom',String(Number(zoom.toFixed(3))));
      history.replaceState(null,'',u);},160);
  }
}
by('zoom-in').onclick=()=>screenView.setZoom(Math.min(9.5,cameraZoom*1.75));
by('zoom-out').onclick=()=>screenView.setZoom(Math.max(.022,cameraZoom/1.75));
by('zoom-reset').onclick=()=>{screenView.resetCamera();screenView.setZoom(current.defaultZoom??1);};

function paint() {
  if (!screen || !volume) return;
  screenView.draw(screen,progress);
  const vp=volume.progressForScreen ? volume.progressForScreen(screen,progress) : progress;
  volumeView.draw(volume,vp);
  const f=frameAt(screen,progress), v=frameAt(volume,vp);
  const tag=by('field-tag');
  const nativeOnly=f?.taggedExcitation || selectedTrack && f?.rank>=selectedTrack.birth.rank;
  tag.hidden=!nativeOnly;
  if(volume.label==='No volume reading')by('volume-empty').hidden=!!nativeOnly;
  if(nativeOnly){
    tag.style.setProperty('--tag-color',tagStyles.A);
    by('field-tag-note').textContent='Bulk position unmeasured';
  }
  const label=f?.label || v?.label || 'Recorded comparison';
  const arrival=f?.version!=null && f.activeOffsets ? f.activeOffsets.length+' newly recorded '+(f.activeOffsets.length===1?'origin':'origins') : '';
  const counts=cameraZoom<.85 && f?.rank>0 ? wideRanks?.get(f.rank) : null;
  const source=counts ? 'Wide cut · '+counts[0]+' strict · '+counts[1]+' quiet' : (f?.reading || arrival || screen.reading || '');
  by('screen-reading').textContent=(source.length>115?source.slice(0,112)+'…':source);
  by('screen-reading').dataset.help=[source,whatToWatch(current)].filter(Boolean).join('. ');
  by('volume-reading').textContent=v?.reading || volume.reading || '';
  const range=by('timeline');
  range.value=Math.round(progress*1000);
  range.setAttribute('aria-valuetext',label);
  const index=Math.floor(progress*(Math.max(1,screen.frames?.length||volume.frames?.length||1)-1)+1e-8);
  by('stage').textContent = label.length<=23 ? label : String(index+1)+' / '+String(screen.frames.length);
  by('stage').dataset.help=stageHelp(f,label);
  if(selectedTrack && screen.repairSurvey){
    const {birth,contacts}=selectedTrack;
    const reached=f.rank>=birth.rank;
    const later=contacts.filter(contact=>contact.rank<=f.rank).length;
    by('track-reading').textContent=reached
      ? 'Homes '+birth.a+' / '+birth.b+' · '+later+' of '+contacts.length+' later primary comparisons'
      : 'Awaiting the selected formation at rank '+birth.rank;
    by('track-record').hidden=!reached || !by('track-record').hasAttribute('href');
  }
}
async function trackChanged(track){
  trackLookup?.abort();selectedTrack=track;
  const link=by('track-record');
  link.hidden=true;link.removeAttribute('href');
  by('track-reading').hidden=!track;
  by('track-example').textContent=track?'Clear track':'Track a formation';
  paint();
  if(!track || !screen?.repairSurvey)return;
  const own=trackLookup=new AbortController(),board=screen.board;
  try{
    const {findIndexedFormation}=await import('./campaign-index-core.js');
    const record=await findIndexedFormation(board,track.birth,new URL('archive-index/',assetBase),own.signal);
    if(own.signal.aborted||selectedTrack!==track||!record)return;
    if(record.shape_class && record.terminal==='third_in_core'){
      link.href=localLink('./',{board,id:record.record,source:record.source,track:'tag'});
      link.textContent='Follow recorded handoff';
    }else{
      const recordKey=record.shape_class?{id:record.record}:{station:record.record};
      link.href=localLink('catalogue.html',{board,...recordKey});
      link.textContent='Open formation record';
    }
    paint();
  }catch(error){if(!own.signal.aborted)by('track-reading').dataset.help='Catalogue lookup unavailable. '+error.message;}
}
function trackExample(){
  if(selectedTrack){screenView.setTrack(null);return;}
  const rings=new Map(screen.preloadedContext.cells.map(c=>[c.offset,c.ring]));
  const preferred=screen.repairSurvey.tracks.filter(t=>t.contacts.length>0).sort((a,b)=>
    Math.min(rings.get(a.birth.a),rings.get(a.birth.b))-Math.min(rings.get(b.birth.a),rings.get(b.birth.b)) ||
    a.birth.rank-b.birth.rank)[0];
  if(!preferred)return;
  const birthFrame=screen.frames.findIndex(f=>f.rank===preferred.birth.rank);
  stop();progress=birthFrame/(screen.frames.length-1);
  screenView.setTrack(preferred);screenView.focusTrack(preferred);paint();
  if(matchMedia('(max-width:640px)').matches)by('screen').closest('.viewport').scrollIntoView({block:'start',behavior:'instant'});
}
by('track-example').onclick=trackExample;
function showTrackTools(e,s){
  const links=by('related-replays'),n=s.board.slice(1);
  links.replaceChildren();
  const wideId='level-'+n+'-wide-repairs',protectedId='level-'+n+'-protected-endpoint';
  const add=(id,title)=>{
    const next=experiments.find(x=>x.id===id);
    const a=element('a',title);
    a.href=replayLink(id);
    a.dataset.help=whatToWatch(next);
    a.onclick=event=>{
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();choose(next);
    };
    links.append(a);
  };
  if(s.repairSurvey){
    add(protectedId,'Test endpoint protection');
    if(n==='202')add('repair-to-observer-0','Follow a repair to Observer 0');
  }else if(e.id==='tagged-charge-handoff'||e.screenSpec?.trackTag||e.id==='repair-to-observer-0'){
    add('tagged-source-position','Locate a calibrated source');
    add('pair-gated-emission','Compare tagged detector windows');
    add(wideId,'Track seam repairs');
  }else if(e.id==='pair-gated-emission'||e.id==='tagged-source-position'){
    add('tagged-charge-handoff','Follow a tagged excitation');
    add('resolved-source-motion','Compare five spatial readings');
  }else if(['crowded-gas','signed-plasma','plasma-thermometer'].includes(e.id)){
    if(e.id!=='crowded-gas')add('crowded-gas','Watch the crowded gas');
    if(e.id!=='signed-plasma')add('signed-plasma','Read plasma heat exchange');
    if(e.id!=='plasma-thermometer')add('plasma-thermometer','Read the thermometer');
    if(e.id==='plasma-thermometer'){
      const calibration=element('a','Inspect the temperature fit');
      calibration.dataset.help='Open the original thermometer and compare the observed energy frequencies with the calibrated bath settings.';
      calibration.href=scientificLink(e);links.append(calibration);
    }
  }else if(e.group==='opening'||e.id===protectedId){
    add(wideId,'Track seam repairs');
    if(n==='202')add('tagged-charge-handoff','Follow a tagged excitation');
  }
  by('track-example').hidden=!s.repairSurvey;
  by('track-tools').hidden=!s.repairSurvey && !links.children.length;
}
function stop() {
  cancelAnimationFrame(animation);playing=false;lastTime=0;
  by('play').dataset.playing='false';by('play').setAttribute('aria-label',progress===1?'Replay from beginning':'Play replay');
}
function tick(now) {
  if(!playing)return;
  if(lastTime)progress=Math.min(1,progress+(now-lastTime)/duration);
  lastTime=now;paint();
  if(progress===1)stop();else animation=requestAnimationFrame(tick);
}
function start() {
  if(!screen||by('play').disabled||document.body.classList.contains('inspecting-help'))return;
  if(progress>=1)progress=0;
  playing=true;lastTime=0;by('play').dataset.playing='true';
  by('play').setAttribute('aria-label','Pause replay');animation=requestAnimationFrame(tick);
}
by('play').onclick=()=>playing?stop():start();
document.addEventListener('ldc-help-mode',e=>{if(e.detail.active)stop();});
const spatialExample=experiments.find(e=>e.id==='resolved-source-motion');
by('spatial-replay').href=replayLink(spatialExample.id);
by('spatial-replay').onclick=event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();choose(spatialExample);
};
function showOpeningLink(e){
  const link=by('opening-replay');
  const match=/^level-(13|202)-(wide-)?opening$/.exec(e.id);
  if(!match){link.hidden=true;return;}
  const targetId='level-'+match[1]+(match[2]?'-opening':'-wide-opening');
  link.textContent=match[2]?'View central close-up':'Open wide cut';
  link.href=replayLink(targetId);
  link.onclick=event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();choose(experiments.find(r=>r.id===targetId));
  };
  link.hidden=false;
}
by('timeline').oninput=()=>{stop();progress=Number(by('timeline').value)/1000;paint();};
new ResizeObserver(()=>paint()).observe(document.querySelector('.views'));
document.addEventListener('visibilitychange',()=>{if(document.hidden)lastTime=0;});
function closeSearch(){
  by('matches').hidden=true;by('find').setAttribute('aria-expanded','false');by('find').removeAttribute('aria-activedescendant');
}
function focusResult(index){
  if(!matches.length)return;
  selected=Math.max(0,Math.min(matches.length-1,index));
  [...by('matches').children].forEach((n,i)=>n.setAttribute('aria-selected',String(i===selected)));
  const active=by('matches').children[selected];by('find').setAttribute('aria-activedescendant',active.id);
  active.scrollIntoView({block:'nearest'});
}
function search(){
  const text=by('find').value.trim();
  matches=experiments.filter(e=>searchMatches(e,text));
  if(text)matches.sort((a,b)=>Number(b.title.toLowerCase().includes(text.toLowerCase()))-Number(a.title.toLowerCase().includes(text.toLowerCase())));
  selected=-1;const box=by('matches');box.replaceChildren();box.hidden=false;by('find').setAttribute('aria-expanded','true');
  for(const [i,e] of matches.entries()){
    const opt=element('div');opt.id='match-'+i;opt.setAttribute('role','option');opt.setAttribute('aria-selected','false');
    opt.dataset.help=whatToWatch(e);
    opt.append(element('strong',e.title),element('small',level(e.board)+' · '+e.category));
    opt.onmousedown=event=>event.preventDefault();opt.onclick=()=>choose(e);
    box.append(opt);
  }
  if(!matches.length)box.append(element('p','No matching experiments.','empty'));
  by('find').removeAttribute('aria-activedescendant');
}
function choose(e){
  if(e.standalone){location.assign(scientificLink(e));return;}
  closeSearch();by('find').value='';by('find').blur();history.pushState(null,'',replayLink(e.id));open(e);
}
by('find').addEventListener('focus',search);by('find').addEventListener('input',search);
by('find').onkeydown=e=>{
  if(e.key==='Escape'){closeSearch();by('find').blur();}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(by('matches').hidden)search();focusResult(selected+(e.key==='ArrowDown'?1:-1));}
  if(e.key==='Enter'&&!by('matches').hidden&&matches.length){e.preventDefault();choose(matches[Math.max(0,selected)]);}
};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.finder'))closeSearch();});
by('find').addEventListener('blur',closeSearch);
document.addEventListener('keydown',e=>{
  if(e.target.closest('input,textarea,button,a')||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='/'){e.preventDefault();by('find').focus();}
  if(e.code==='Space'&&!by('play').disabled){e.preventDefault();by('play').click();}
});
function fromURL(){
  const params=new URLSearchParams(location.search);
  const id=params.get('experiment');
  if(id)return experiments.find(e=>e.id===id);
  if((params.has('id')||params.has('station'))&&['l202','l13'].includes(params.get('board'))){
    const component=params.get('id'),source=params.get('source')||params.get('station'),board=params.get('board');
    const number=x=>x!=null&&/^\d{1,12}$/.test(x)?Number(x):undefined;
    if(number(component)==null&&number(source)==null)return;
    const native=localLink('native-inspection.html',Object.fromEntries(params));
    return {id:'custom-record',board:board.toUpperCase(),title:component?'Footprint '+component:'Station '+source,
      category:'Recorded repair',kind:'archive',path:'native-inspection.html',href:native,params:Object.fromEntries(params),
      screenSpec:{componentId:number(component),centerOffset:number(source),archive:true,radius:3,
        trackTag:number(component)!=null && params.get('track')==='tag'},observations:[]};
  }
  return experiments.find(e=>e.id==='level-202-opening');
}
async function readInstrument(e,signal) {
  if(e.path==='campaign-dynamics.html' && /-(gas|plasma)-d\d+-/.test(e.params?.trial)){
    const {loadGasReplay}=await import('./player-gas.js');
    return loadGasReplay(e,assetBase,signal);
  }
  if(!recordedInstruments.has(e.id))return null;
  const response=await fetch(new URL('player-readings/'+e.id+'.json.gz',assetBase),{signal});
  if(!response.ok)throw Error('Instrument cuts could not load ('+response.status+').');
  let bytes=new Uint8Array(await response.arrayBuffer());
  if(bytes[0]===31&&bytes[1]===139)bytes=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const data=JSON.parse(new TextDecoder().decode(bytes));
  if(data.href!==e.href||data.schema!==1||!data.frames?.length)throw Error('Replay settings differ from the published instrument.');
  return data;
}
async function open(e){
  if(e?.standalone){location.replace(scientificLink(e));return;}
  controller?.abort();const own=controller=new AbortController();stop();screen=null;volume=null;progress=0;
  trackLookup?.abort();selectedTrack=null;by('track-tools').hidden=true;by('track-example').textContent='Track a formation';
  by('track-reading').hidden=true;by('track-reading').dataset.help='Homes are the original endpoint addresses. The count gives their later primary comparisons reached in the replay.';by('track-record').hidden=true;by('track-record').removeAttribute('href');
  clearTimeout(zoomSave);surrounding=null;wideRanks=null;contextJob=null;loadedTarget=0;viewCount=undefined;viewError='';cameraZoom=1;
  by('field-tag').hidden=true;
  screenView.setContext?.(null);
  for(const id of ['zoom-in','zoom-out','zoom-reset'])by(id).disabled=true;
  by('zoom-reset').textContent='1×';
  by('volume-empty').hidden=true;by('spatial-replay').hidden=true;by('opening-replay').hidden=true;
  for(const name of ['screen','volume']){const canvas=by(name);canvas.style.visibility='hidden';}
  for(const name of ['screen-reading','volume-reading','screen-meta','volume-meta','stage'])by(name).textContent='';
  by('play').disabled=true;by('timeline').disabled=true;by('timeline').value=0;
  current=e;by('notes').hidden=!e;
  if(!e){by('now').textContent='Unknown experiment';by('status').textContent='Use experiment search to open a published replay.';return;}
  by('now').textContent=e.title;by('level').textContent=level(e.board)+' / '+e.category;
  by('now').dataset.help=whatToWatch(e);
  document.querySelector('.mast .help-toggle').dataset.help=whatToWatch(e)+' Turn on ? to pause and inspect a mark or control. Turn it off to resume using the controls.';
  by('notes').dataset.help=e.id==='custom-record'?'Open this footprint or station in the excitation catalogue.':'Open the observations, scope and original records for this experiment.';
  by('notes').href=e.id==='custom-record'?localLink('catalogue.html',{board:e.board.toLowerCase(),id:e.params.id,station:e.params.station}):localLink('journal.html')+'#'+e.id;
  by('status').textContent='Reading archived records…';
  try{
    const opts={base:assetBase,signal:own.signal};
    const [s,instrument]=await Promise.all([loadScreenScene(e,opts),readInstrument(e,own.signal)]);
    let v=await loadVolumeScene(e,{...opts,screen:s});
    if(controller!==own)return;
    if(e.playerTimeline==='resolved-epochs'){
      const readings=new Map();
      v.frames.forEach((f,index)=>{if(f.complete&&Number.isInteger(f.epoch))readings.set(f.epoch,index);});
      if(readings.size!==5||v.nativeFrames?.length!==v.frames.length)throw Error('Incomplete paired spatial acquisition.');
      const indices=[...readings.values()];
      const nativeFrames=indices.map(i=>{
        const stations=new Set();
        for(const [j,frame] of v.frames.entries()){
          if(frame.epoch===v.frames[i].epoch)for(const offset of v.nativeFrames[j].activeOffsets)stations.add(offset);
        }
        return {...v.nativeFrames[i],activeOffsets:[...stations],reading:stations.size+' stations contributed to this acquisition'};
      });
      v={...v,label:'Detector-inferred positions',frames:indices.map(i=>v.frames[i]),nativeFrames};
    }
    if(v.nativeFrames?.length){s.frames=v.nativeFrames;s.kind='instrument';}
    if(instrument){
      if(v.nativeFrames?.length)throw Error('Two different acquisition clocks were assigned to this replay.');
      s.frames=instrument.frames;s.instrumentLabel=instrument.label;s.readingQuantity=measuredQuantity(e);
      if(v.label==='No volume reading')v=centralReadout(e,s,instrument)??v;
    }
    if(s.preloadedContext){
      surrounding=s.preloadedContext;loadedTarget=s.contextTarget;
    }else if(s.wideJournal){
      const {loadScreenContext}=await import('./player-context.js');
      const context=await loadScreenContext(s,{...opts,targetCells:s.contextTarget});
      if(controller!==own)return;
      if(!context || context.cells.length!==s.contextTarget)throw Error('The complete recorded wide cut could not be loaded.');
      surrounding=context;loadedTarget=s.contextTarget;
    }
    screen=s;volume=v;by('screen').style.visibility='visible';by('volume').style.visibility='visible';
    cameraMeta();
    const missing=v.label==='No volume reading';
    by('volume-empty').hidden=!missing;
    by('spatial-replay').hidden=!(missing || v.localOnly || v.label==='Central gateway receipts');
    showOpeningLink(e);
    showTrackTools(e,s);
    by('volume-meta').textContent=missing?'No central spatial survey':v.label||'Central journal';
    by('volume-meta').dataset.help=v.description||'Identifies the central readout used by this experiment.';
    by('volume-reading').dataset.help=v.description||'This is the central reading at the current stage.';
    by('volume').setAttribute('aria-description',v.description||'');
    by('screen').setAttribute('aria-description',s.description||e.scope||'');
    by('status').textContent='';
    const count=Math.max(s.frames?.length||0,v.frames?.length||0);
    by('play').disabled=count<=1;by('timeline').disabled=count<=1;
    duration=Math.min(60000,Math.max(9500,count*900));
    const defaultZoom=e.defaultZoom??1;
    const requestedZoom=Number(new URLSearchParams(location.search).get('zoom')??defaultZoom);
    paint();
    if(surrounding)screenView.setContext(surrounding);
    by('zoom-reset').disabled=false;
    screenView.resetCamera?.();
    screenView.setZoom?.(Number.isFinite(requestedZoom)&&requestedZoom>0?Math.max(.022,Math.min(9.5,requestedZoom)):defaultZoom);
    cameraChanged(screenView.getZoom?.()??1);
    if(!reducedMotion.matches&&count>1)start();
  }catch(error){
    if(controller===own&&!own.signal.aborted){
      stop();screen=null;volume=null;
      for(const name of ['play','timeline','zoom-in','zoom-out','zoom-reset'])by(name).disabled=true;
      for(const name of ['screen','volume'])by(name).style.visibility='hidden';
      by('status').textContent=error.message+' ';
      const retry=element('button','Retry');retry.onclick=()=>open(current);by('status').append(retry);
    }
  }
}
addEventListener('popstate',()=>{closeSearch();open(fromURL());});
addEventListener('pagehide',()=>{stop();controller?.abort();});
addEventListener('pageshow',e=>{if(e.persisted)open(fromURL());});
open(fromURL());
