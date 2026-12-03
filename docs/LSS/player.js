import {assetBase,element,mountHeader,localLink,level,searchMatches} from './player-shell.js';
import {experiments,setups} from './player-experiments.js';
import {loadCamera,fitCamera,catalogueCamera,arrivals,repairs} from './player-camera.js';
import {loadKernel} from './electric-kernel.js';
import {createScreenView} from './player-screen.js';
import {createVolumeView} from './player-volume.js';
import {loadObserverState,createObserverStateView,prepareObserverScreen,observerScreenFrames,pointerId} from './player-observer-state.js';
import {createMeasurementReplay} from './player-measurement-replay.js';
import {archiveRoot} from './electric-archive.js';

mountHeader('Player');
const by=id=>document.getElementById(id);
const choices=[...experiments,...setups];
const number=new Intl.NumberFormat('en-US');
const recordsURL=new URL('level202-r3000/manifest.json',archiveRoot).href;
let screen,volume,current,job,study,pointer,wide,track,birthScreen,birthWide,drawnScreen,progress=0,playing=false,last=0,loop,visible,view='volume';
let matches=[],selected=-1,duration=16000;
const screenView=createScreenView(by('screen'),{onZoom:cameraChanged,onViewport:v=>{visible=v.cells;cameraMeta();},onTrack:selectTrack});
const volumeView=createVolumeView(by('volume'));
const stateView=createObserverStateView(by('observer-state'),{onSettings:resetPointer,onFresh:resetPointer,onPerspective:paint,
  onRead:()=>stepTo(2),onShare:()=>stepTo(3)});
const studyView=createMeasurementReplay(by('observer-study'),stepTo);

function uri(item){
  if(item.href)return localLink(item.href);
  return localLink('./',{[experiments.includes(item)?'experiment':'setup']:item.id});
}
function cameraMeta(){
  if(!screen)return;
  by('screen-meta').textContent=number.format(visible??screen.cells.length)+' observers in view';
  by('screen-meta').dataset.help=number.format((birthScreen&&progress===0?birthWide:wide)?.cells.length??screen.cells.length)+' native observers and '+number.format((birthScreen&&progress===0?birthWide:wide)?.gateways.length??screen.gateways.length)+' reciprocal gateways available in this cut.'+(wide?.clippedOwners?' '+number.format(wide.clippedOwners)+' neighboring sites outside the certified reporting core are omitted.':'');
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
  by('volume-layer').hidden=mode!=='volume';by('observer-state').hidden=mode!=='state';
  by('right-volume').setAttribute('aria-pressed',String(mode==='volume'));by('right-state').setAttribute('aria-pressed',String(mode==='state'));
  if(remember){const url=new URL(location.href);url.searchParams.set('view',mode);history.replaceState(null,'',url);}
  paint();
}
by('right-volume').onclick=()=>changeView('volume',true);by('right-state').onclick=()=>changeView('state',true);
function resetPointer(reader){if(pointer&&screen){screen.frames=observerScreenFrames(pointer,reader);stepTo(0);}}
function stepTo(i){
  if(!screen||i<0||i>=screen.frames.length)return;
  stop();progress=i/Math.max(1,screen.frames.length-1);paint();
}
function paint(){
  if(!screen||!volume)return;
  const index=Math.floor(progress*(screen.frames.length-1)+1e-8),f=birthScreen&&index===0?birthScreen.frames[0]:screen.frames[index];
  const level2=birthScreen&&index===0;
  const shown=level2?birthScreen:screen;
  if(drawnScreen!==shown){
    screenView.setContext(null);screenView.draw(shown,level2?0:progress);
    const context=level2?birthWide:wide;
    if(context&&context.cells.length>shown.cells.length)screenView.setContext(context);
    drawnScreen=shown;
  }else screenView.draw(shown,level2?0:progress);
  if(current?.id==='row-9')by('level').textContent=(level2?'Level 2':'Level 202')+' / '+current.category;
  if(view==='volume')volumeView.draw(volume,progress);
  if(study)studyView.draw(index);
  if(pointer)stateView.draw(index);
  by('stage').textContent=f.label;
  by('stage').dataset.help=study?.frames[index]?.caption??f.reading??f.label;
  by('timeline').value=Math.round(progress*1000);by('timeline').setAttribute('aria-valuetext',f.label);
  by('screen-reading').textContent=f.reading;by('screen-reading').dataset.help=f.reading;
  const vf=volume.frames[Math.floor(progress*(volume.frames.length-1)+1e-8)];
  by('volume-reading').textContent=vf.reading??'';by('volume-reading').dataset.help=volume.description;
  if(track)by('track-reading').textContent='Homes '+track.birth.a+' / '+track.birth.b+' · '+track.contacts.filter(g=>g.rank<=f.rank).length+' later comparisons';
}
function stop(){cancelAnimationFrame(loop);playing=false;last=0;by('play').dataset.playing='false';by('play').setAttribute('aria-label',progress===1?'Replay from beginning':'Play replay');}
function tick(now){
  if(!playing)return;
  if(last)progress=Math.min(1,progress+(now-last)/duration);
  last=now;paint();if(progress===1)stop();else loop=requestAnimationFrame(tick);
}
function start(){
  if(by('play').disabled||document.body.classList.contains('inspecting-help'))return;
  if(progress>=1)progress=0;
  playing=true;last=0;by('play').dataset.playing='true';by('play').setAttribute('aria-label','Pause replay');loop=requestAnimationFrame(tick);
}
by('play').onclick=()=>playing?stop():start();
by('timeline').oninput=()=>{stop();progress=Number(by('timeline').value)/1000;paint();};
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
  stepTo(screen.frames.findIndex(f=>f.rank===next.birth.rank));screenView.focusTrack(next);screenView.setTrack(next);
};
function addRelated(item,label=item.title){
  const a=element('a',label);a.href=uri(item);a.dataset.help=item.summary;
  by('related-replays').append(a);
}
function closeSearch(){by('matches').hidden=true;by('find').setAttribute('aria-expanded','false');by('find').removeAttribute('aria-activedescendant');}
function focusResult(i){
  if(!matches.length)return;selected=Math.max(0,Math.min(matches.length-1,i));
  [...by('matches').children].forEach((n,k)=>n.setAttribute('aria-selected',String(k===selected)));
  const active=by('matches').children[selected];by('find').setAttribute('aria-activedescendant',active.id);active.scrollIntoView({block:'nearest'});
}
function choose(e){closeSearch();by('find').value='';if(e.href){location.href=uri(e);return;}history.pushState(null,'',uri(e));open(e);}
function search(){
  const text=by('find').value.trim();matches=choices.filter(e=>searchMatches(e,text));
  selected=-1;const box=by('matches');box.replaceChildren();box.hidden=false;by('find').setAttribute('aria-expanded','true');
  for(const [i,e] of matches.entries()){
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
  const p=new URLSearchParams(location.search),id=p.get('experiment')??p.get('setup');
  if(id)return choices.find(e=>e.id===id);
  if(p.has('id')||p.has('station')||p.has('source'))return {id:'custom-record',board:p.get('board'),title:p.has('id')?'Footprint '+p.get('id'):'Station '+(p.get('station')??p.get('source')),category:'Catalogue wiring',summary:'Registered catalogue origin and reciprocal native wiring.'};
  return setups[0];
}
function studyFrames(e,stages){
  const face=[1597173462,1597173417,1597173422,1597173410,1597173457,1597173468], birth=[1597173463,1597173462];
  const r9=[1569394661,1569394682,1569394663],receiver=[1597173419,1597173417];
  return stages.map((s,index)=>{
    let holders;
    if(e.id==='row-9')holders=index===0||index===4?[]:r9;
    else if(e.id==='row-30')holders=index===0?[...birth,1597173460,1597173461,1597173416]:face;
    else holders=index===0?[...birth,...receiver]:receiver;
    return {label:s.title,reading:e.id==='row-9'&&index===0?'Measured Level 2 birth · Level 202 wiring prepared for the next stage':s.rows[0].join(' · '),
      activeOffsets:holders,events:[],observerTags:holders.length===2?holders.map((offset,i)=>({offset,key:i?'B':'A',label:i?'B':'A'})):[]};
  });
}
async function open(e){
  job?.abort();const own=job=new AbortController();const signal=own.signal;
  stop();screen=volume=pointer=study=track=wide=birthScreen=birthWide=drawnScreen=null;progress=0;visible=null;screenView.setContext(null);
  by('track-tools').hidden=true;by('track-reading').hidden=true;by('track-record').hidden=true;by('track-example').hidden=true;by('related-replays').replaceChildren();
  by('field-tag').hidden=true;by('volume-empty').hidden=true;by('opening-replay').hidden=true;by('spatial-replay').hidden=true;
  for(const name of ['play','timeline','zoom-in','zoom-out','zoom-reset'])by(name).disabled=true;
  for(const name of ['screen','volume'])by(name).style.visibility='hidden';
  for(const name of ['screen-reading','volume-reading','screen-meta','volume-meta','stage'])by(name).textContent='';
  stateView.start(null);studyView.start(null);by('notes').hidden=!e;current=e;
  if(!e){by('now').textContent='Unknown experiment';by('status').textContent='Use the finder to open an experiment or setup.';return;}
  if(e.href){location.replace(uri(e));return;}
  const query=new URLSearchParams(location.search),wideOpening=query.get('wide')==='1';
  const wantedZoom=Number(query.get('zoom')??1);
  by('now').textContent=e.title;by('now').dataset.help=e.summary;by('level').textContent=level(e.board)+' / '+e.category;
  by('notes').href=e.id==='custom-record'?localLink('catalogue.html',Object.fromEntries(query)):
    experiments.includes(e)?localLink('journal.html')+'#'+e.id:e.id===pointerId?localLink('observer-volume.html'):recordsURL;
  by('status').textContent='Reading native records…';changeView(query.get('view')??(e.id===pointerId||experiments.includes(e)?'state':'volume'));
  try{
    const opts={base:assetBase,signal};
    const registeredRecord=e.id==='custom-record'&&query.has('run');
    const all=registeredRecord?await (await import('./player-archive-camera.js')).archiveCamera(query.get('run'),query.get('station')??query.get('source'),{
      signal,row:query.get('row'),partner:query.get('partner'),radius:wideOpening?82:6}):
      e.id==='custom-record'?await catalogueCamera(query,opts):await loadCamera(e.cut,opts);
    if(signal.aborted)return;
    const s=fitCamera(all,wideOpening?82:6);
    let v={label:'No volume reading',description:'This preparation does not supply measured physical range and bearing at Observer 0.',frames:[{label:'',reading:'',marks:[]}]};
    if(e.id==='central-journal'||e.id==='native-repairs'){
      const source=e.id==='central-journal'?arrivals(s):repairs(s);
      s.frames=source.native;s.kind=e.id==='central-journal'?'origins':'services';v={label:source.label,description:source.description,frames:source.central};
      if(source.tracks?.length){s.repairSurvey={tracks:source.tracks};by('track-example').hidden=false;}
      const toggle=by('opening-replay');const target=new URL(location.href);target.searchParams.set('wide',wideOpening?'0':'1');target.searchParams.delete('zoom');
      toggle.href=target;toggle.hidden=false;toggle.textContent=wideOpening?'View central close-up':'Open wide cut';
      addRelated(e.id==='central-journal'?setups[1]:setups[0]);
    }else if(e.id===pointerId){
      const pd=await loadObserverState(s);if(signal.aborted)return;
      prepareObserverScreen(s,pd);pointer=pd;s.frames=observerScreenFrames(pd,'local');stateView.start(pd);
      addRelated(setups[0]);
    }else if(e.id==='custom-record'){
      if(registeredRecord){
        const measured=repairs(s);s.frames=measured.native;s.kind='services';s.repairSurvey={tracks:measured.tracks};
        v={label:measured.label,description:measured.description,frames:measured.central};
        const anchor=s.gateways.find(g=>g.strict&&[g.a,g.b].includes(s.center)&&(!all.target||[g.a,g.b].includes(all.target)));
        if(anchor)progress=s.frames.findIndex(f=>f.rank===anchor.rank)/Math.max(1,s.frames.length-1);
        by('track-example').hidden=!measured.tracks.length;
        const link=by('opening-replay'),dest=new URL(location.href);dest.searchParams.set('wide',wideOpening?'0':'1');
        link.href=dest;link.hidden=false;link.textContent=wideOpening?'View central close-up':'Open wide cut';
      }else{s.frames=[{label:'Catalogue origin',reading:e.summary,activeOffsets:[s.center],events:[]}];s.kind='instrument';}
      const dest=element('a','Inspect native record');dest.href=localLink('native-inspection.html',Object.fromEntries(query));by('related-replays').append(dest);
    }else{
      const [run,kernel]=await Promise.all([e.load(),loadKernel()]);if(signal.aborted)return;
      const stages=run(kernel);
      if(e.id==='row-9'){
        const measured=await loadCamera('birth-level2',opts);if(signal.aborted)return;
        birthWide=measured;birthScreen=fitCamera(measured,3);
        const gate=birthScreen.gateways.find(g=>g.a===122&&g.b===125&&g.strict);
        const home=birthScreen.cells.find(c=>c.offset===122);
        if(!gate||gate.outward!==3||home.electric[5]!==-3||home.electric[6]!==0)throw Error('The Level 2 birth disagrees with its settled electric record.');
        birthScreen.frames=[{label:stages[0].title,reading:'122 → 125 · opposite outward flux changes +3 / −3 thirds of e',
          activeOffsets:[122,123,125],events:[gate],observerTags:[{key:'A',label:'A',offset:122},{key:'B',label:'B',offset:125}]}];
      }
      const sd={journal:e.id,status:'Electric seam replay',scope:e.scope,receiptURL:e.receiptURL,
        frames:stages.map(s=>({title:s.title,caption:s.description,phase:e.category,rows:s.rows.map(([label,value])=>({label,value}))}))};
      study=sd;studyView.start(sd);by('state-unavailable').hidden=true;
      s.frames=studyFrames(e,stages);s.kind='instrument';
      for(const related of experiments.filter(other=>other!==e))addRelated(related);
    }
    screen=s;volume=v;wide=all;by('screen').style.visibility='visible';by('volume').style.visibility='visible';
    by('volume-meta').textContent=v.label==='No volume reading'?'Range and bearing unmeasured':v.label;
    by('volume-meta').dataset.help=v.description;by('volume-empty').hidden=v.label!=='No volume reading';
    by('track-tools').hidden=by('track-example').hidden&&!by('related-replays').children.length;
    by('status').textContent='';by('play').disabled=by('timeline').disabled=s.frames.length<2;
    for(const id of ['zoom-reset','zoom-in','zoom-out'])by(id).disabled=false;
    duration=Math.min(60000,Math.max(9500,s.frames.length*900));
    paint();
    screenView.resetCamera();if(Number.isFinite(wantedZoom)&&wantedZoom>0)screenView.setZoom(wantedZoom);cameraChanged(screenView.getZoom());paint();
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&s.frames.length>1&&e.id!==pointerId)start();
  }catch(error){
    if(signal.aborted)return;by('status').textContent=error.message+' ';
    const retry=element('button','Retry');retry.onclick=()=>open(current);by('status').append(retry);
  }
}
window.addEventListener('popstate',()=>{closeSearch();open(fromURL());});window.addEventListener('pagehide',()=>{stop();job?.abort();});window.addEventListener('pageshow',e=>{if(e.persisted)open(fromURL());});
open(fromURL());
