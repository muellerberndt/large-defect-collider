import {arrivals,receiptDigest} from './v4-arrivals.js';
import {read,releaseFrom} from './v4-archive.js';
import {lineText,loadGaps,result} from './v4-gap.js';
// Use the native camera, the observer volume and the causal view of the reference player. Settled replays
// read the shared primary records of the v4 runs. Release replays run the v4 exchange on prepared copies.
import {createScreenView} from './player-screen.js';
import {createVolumeView} from './player-volume.js';
import {createCausalView,prepareScene} from './causal-view.js';
import {releaseOrder} from './v4-causal-set.js';
import {placeSlice} from './sphere-geometry.js';
import {screenPoint} from './replay-data.js';
import {loadMaterialPortChart} from './material-ports.js';
import {checkedJSON} from './receipts.js';
import {dataDirectory} from './asset-directory.js';
import {placeSphere} from './v4-spheres.js';
import {columns,decodeHistory,historyDigest,historyURL,selectPanel,simulate} from './v4-player-kernel.js';
import {settledEntries,buildSettled} from './v4-settled.js';
import {playerLayout} from './v4-player-layout.js';

const archive = 'https://floatingpragma.ai/experiments/lss202-data.html?law=v4';
const assetBase = dataDirectory(new URLSearchParams(location.search).get('dataBase'));
const law = 'reciprocal_seam_v4';
const files = 'reciprocal_seam_v4/player/', completeFile = files+'complete.json';
const fmt = n=>n.toLocaleString('en-US');
const pct = p=>(p*100).toFixed(2)+'%';
const signed = x=>x<0?'−'+(-x):x>0?'+'+x:'0';
const detectorKeys=['negative','occupied','odd','upper'];
function reading(row, detector, marked=false){
  const i=marked?3:0;
  return detector===3 ? row[i+3]-row[i+2] : row[i+2+detector];
}
const detectors = [
  ['Negative at B','B reports the negative charge.'],
  ['B occupied','B reports either of the two singles.'],
  ['Odd A–B','A and B test the odd sign of a full exchange, including the electric transfer.'],
  ['Upper at B','Subtract the negative reading from occupancy to isolate the neutral upper at B. Count 20 distinguishes the twelve ideal templates.']
];

// The three owners of a release on the screen. On the slice the native chart gives their ports; on a complete
// sphere the run records them.
function makeScene(entry,chart) {
  const ex=entry.ex, sphere=entry.level!==202;
  const cells = ex.owners.map((offset,i)=>sphere?{offset,mouths:ex.mouths[i]}:{...screenPoint('l202',offset),mouths:chart.rule(offset)});
  const gateways = [ex.birth,ex.gate].map(([a,slot_a,port_a,b,slot_b,port_b],i)=>{
    if (a!==cells[0].offset || b!==cells[i+1].offset ||
        cells[0].mouths[slot_a]!==port_a || cells[i+1].mouths[slot_b]!==port_b)
      throw Error('The recorded ports differ from the native chart.');
    return {a,b,port_a,port_b,slot_a,slot_b};
  });
  const center = ex.owners[0];
  const geometry = sphere?placeSphere(entry.level,center,cells):placeSlice('l202',center,cells);
  return {center,cells,gateways,board:'l'+entry.level,geometry,frames:[null]};
}

// A release involves three cells. Their records give observer 0 no spatial effective description, so the
// volume stays empty, as for the experiments of the reference player. The versions at which observer 0 first
// holds the initial reports of A, H and B stand in the stage readings.
// The records that A, H and B append on a copy after release, in a window of the last 16 local counts. The v4
// reader lists them (v4-causal-set.js): a comparison reads both participants' previous records, a wait only the
// waiting participant's own.
const names=['A','H','B'],spots=[[0,0],[1.6,.9],[1.6,-.9]];
function releaseScene(birthFirst,through,width=16) {
  const contacts=birthFirst?[[0,1],[0,2]]:[[0,2],[0,1]],from=Math.max(0,through-width),set=releaseOrder(contacts,through,from);
  const members=Int32Array.from({length:set.size},(_,x)=>x),place=new Float32Array(3*set.size);
  for (const x of members) {const [px,py]=spots[set.owner[x]];place[3*x]=px;place[3*x+1]=py;place[3*x+2]=set.version[x]-from;}
  const describe=x=>{
    const who=names[set.owner[x]],k=set.version[x];
    if (!k) return who+', release record on a fresh copy of the preparation.';
    const earlier=k===from?' The record it read lies before this window.':'';
    if (set.kinds[x]===2) return who+', record '+fmt(k)+' from release: a wait while its neighbour compares. It read its own record '+fmt(k-1)+'.'+earlier;
    const [a,b]=contacts[(k-1)%2];
    return who+', record '+fmt(k)+' from release: the comparison of '+names[a]+' and '+names[b]+'. It read record '+fmt(k-1)+' of both.'+earlier;
  };
  return prepareScene({set,members,place,radius:2,height:Math.max(1,through-from),describe,appear:Int32Array.from(set.version),
    own:Uint8Array.from(set.owner,o=>o===0?1:0),captions:[0,1,2].map(p=>[set.id(p,through),names[p]]),
    summary:'Each dot is one record of A, H or B on a copy after release. Height is the local count from release, which is no clock. A comparison joins the previous records of both participants. A wait joins only the waiting participant’s own previous record. The horizontal directions only separate the three participants. Select a dot to see what lies below and above it.',
    legend:[['first','Records of A'],['event','Records of H and B']]});
}
const releaseMeta=['Release records · v4 reader','The records that A, H and B append on a copy after release, read by the v4 reader: one per local count, a comparison or a wait. The window shows the last 16 counts.'];

const releaseVolume={label:'No volume reading',
  description:'A release involves three cells: A, H and B. Their records support no spatial effective description at observer 0. Such a description needs the records of many observers. The settled journals of the large spheres and of the Level 202 slice show them.',
  frames:[{label:'',reading:'',marks:[]}]};

function plot(canvas,at,n,total,column) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const scale = Math.min(devicePixelRatio||1,2);
  if (canvas.width!==Math.round(w*scale)) canvas.width=Math.round(w*scale);
  if (canvas.height!==Math.round(h*scale)) canvas.height=Math.round(h*scale);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.clearRect(0,0,w,h);
  const start=Math.max(0,Math.min(total-32,n-16));
  const x=i=>42+(w-65)*(i-start)/32, y=p=>10+(h-38)*(1-p);
  ctx.font='11px '+getComputedStyle(canvas).getPropertyValue('--mono');
  ctx.textBaseline='middle';
  ctx.lineWidth=1;
  for (const r of [0,.25,.5,.75,1]) {
    ctx.strokeStyle='#1c3727';
    ctx.beginPath();ctx.moveTo(x(start),y(r));ctx.lineTo(x(start+32),y(r));ctx.stroke();
    ctx.fillStyle='#a1b7a6';ctx.textAlign='right';ctx.fillText(r*100+'%',33,y(r));
  }
  ctx.textAlign='center';
  for(let i=start;i<=start+32;i+=w>360?8:16) ctx.fillText(fmt(i),x(i),h-10);
  ctx.strokeStyle='#789481';
  ctx.beginPath();ctx.moveTo(x(n),y(0));ctx.lineTo(x(n),y(1));ctx.stroke();
  for (const [col,color] of [[column,'#78f799'],[column+3,'#ffc857']]) {
    ctx.lineWidth=2;
    ctx.strokeStyle=color;
    ctx.setLineDash(col===column?[]:[5,4]);
    ctx.beginPath();
    for(let i=start;i<=start+32;i++) ctx.lineTo(x(i),y(reading(at(i),column,col!==column)));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle=color;
    ctx.beginPath();ctx.arc(x(n),y(reading(at(n),column,col!==column)),col===column?5:3,0,Math.PI*2);ctx.fill();
  }
  return start;
}

// Replays are grouped as in the catalogue's list of prepared experiments.
const groupNames = {catalogue:'Earlier examples',interior:'Earlier journal search',beyond:'Extended journal search',prefix:'First eligible rows',archive:'From the archive'};
const two = n=>String(n).padStart(2,'0');
// Releases with the same panel share one calculation: the 48 on complete spheres have twelve panels.
const traceCache = new WeakMap();

function arrivalText(ex,level) {
  const heard = (ex.arrival??[]).filter(Boolean), word=level===202?'entry':'version';
  if (heard.length===3) return 'Observer 0 heard all three initial reports by '+word+' '+fmt(Math.max(...heard.map(x=>x[0])))+'.';
  if (!heard.length) return 'No initial report of the three reached observer 0 by entry 13,952.';
  return heard.length+' of the three initial reports reached observer 0 by entry 13,952.';
}

// The stage readings of a settled replay, in the markup of the v3 stage readings. The v3 renderer reads the v3 law
// context, so this page fills the same fields itself.
function createStudy(panel,adjacent) {
  const by=id=>panel.querySelector('#'+id);
  let study=null,index=-1;
  by('study-next').onclick=()=>adjacent(index+1);
  by('study-previous').onclick=()=>adjacent(index-1);
  return {
    start(data) {
      study=data;index=-1;panel.hidden=!data;
      if (!data) return;
      by('study-status').textContent='Reciprocal Seam v4 · '+data.status;
      by('study-scope').textContent=data.scope;
      by('study-receipt').href=data.receiptURL;
      by('study-program').href=data.program;
    },
    draw(i) {
      const f=study?.frames[i];
      if (!f||i===index) return;
      index=i;
      by('study-counter').textContent=(i+1)+' / '+study.frames.length;
      by('study-phase').textContent=f.phase;by('study-title').textContent=f.title;by('study-caption').textContent=f.caption;
      by('study-records').replaceChildren(...f.rows.map(([label,value])=>{
        const row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
        dt.textContent=label;dd.textContent=value;row.append(dt,dd);return row;
      }));
      by('study-next').disabled=i===study.frames.length-1;by('study-previous').disabled=i===0;
    }
  };
}

// One finder entry and one index card per replay, in the shape of the v3 player register.
function entries(data,complete) {
  const slice=data.examples.map((ex,i)=>{
    const first = data.panels[ex.panels[0]];
    const number = ex.group==='archive'?'Archive':two(i+1);
    return {type:'release',ex,data,level:202,seal:13952,index:i,id:String(ex.owners[0]),group:groupNames[ex.group]??groupNames.archive,board:'L202',
      title:(ex.group==='archive'?'From the archive':'Replay '+number)+' · A '+ex.owners[0],
      category:(first.birth_first?'A–H first':'A–B first')+' · A charge '+signed(first.charge_A),
      summary:'H '+ex.owners[1]+' and B '+ex.owners[2]+'. '+arrivalText(ex,202)};
  });
  const spheres=complete.examples.map(ex=>{
    const first = complete.panels[ex.panels[0]], own=complete.examples.filter(x=>x.level===ex.level), index=own.indexOf(ex);
    const seal=complete.spheres.find(s=>s.level===ex.level).seal;
    return {type:'release',ex,data:complete,level:ex.level,seal,index,count:own.length,id:ex.level+'-'+ex.owners[0],group:'Releases on the complete Level '+ex.level+' sphere',board:'L'+ex.level,
      title:'Level '+ex.level+' · A '+ex.owners[0],
      category:(first.birth_first?'A–H first':'A–B first')+' · A charge '+signed(first.charge_A),
      summary:'H '+ex.owners[1]+' and B '+ex.owners[2]+'. '+arrivalText(ex,ex.level)};
  });
  const settled=settledEntries.map(e=>({...e,type:'settled'}));
  return [...settled,...slice,...spheres];
}

function setupPlayer(root,data,complete,chart,lines) {
  if (!root.querySelector('#v4-screen')) root.innerHTML=playerLayout;
  const el=id=>root.querySelector('#v4-'+id);
  const list=entries(data,complete);
  const timeline=el('timeline'), step=el('step');
  // A notice about the address stays until the visitor opens another replay.
  let notice=null;
  const showNotice=()=>{
    el('status').replaceChildren();
    if (!notice) return;
    const a=document.createElement('a');a.href='./';a.textContent='Choose one of the replays';
    el('status').append(notice+' ',a);
  };
  const fail=text=>{notice=text;showNotice();};
  // The replay a link names: ?replay= a settled replay, ?home= a release, with ?level= on a complete sphere.
  function fromURL(params) {
    if (params.has('replay')) return list.find(e=>e.type==='settled'&&e.id===params.get('replay'));
    if (params.has('home')) {
      const level=params.get('level')??'202', home=params.get('home');
      return list.find(e=>e.type==='release'&&String(e.level)===level&&e.ex.owners.some(key=>String(key)===home));
    }
    return list.find(e=>e.id==='slice-journal');
  }
  let current, view='state', active=null, chosenView=null;
  // A replay link holds the replay, the view a visitor chose and a data folder given to the page.
  const linkBase=()=>{
    const url=new URL(location.pathname,location.href), folder=new URL(location.href).searchParams.get('dataBase');
    if (folder) url.searchParams.set('dataBase',folder);
    return url;
  };
  const withView=url=>{if (chosenView) url.searchParams.set('view',chosenView);return url.href;};
  const screen=createScreenView(el('screen'),{onZoom:z=>{el('reset').textContent=(z>=1?Number(z.toFixed(1)):Number(z.toFixed(2)))+'×';if(active?.zoomed)active.zoomed(z);},
    onViewport:v=>active?.viewport?.(v)});
  const volumeView=createVolumeView(el('volume'));
  const causalView=createCausalView(el('causal'),{onSelect:(x,cones)=>active?.select?.(x,cones)});
  const studyView=createStudy(root.querySelector('#observer-study'),i=>active?.stage?.(i));
  el('out').onclick=()=>screen.setZoom(screen.getZoom()/1.25);
  el('in').onclick=()=>screen.setZoom(screen.getZoom()*1.25);
  el('reset').onclick=()=>screen.resetCamera();
  el('causal-clear').onclick=()=>causalView.select(-1);
  const causalHelp=el('right-causal').dataset.help;

  // The right pane, as in the v3 player: the observer's receipt shells, the readings of the instrument, or the causal set.
  function changeView(mode,remember) {
    if (mode==='causal'&&el('right-causal').hidden) mode='volume';
    view=mode;el('observer').dataset.view=mode;
    el('volume-layer').hidden=mode!=='volume';el('state').hidden=mode!=='state';el('causal-layer').hidden=mode!=='causal';
    for (const name of ['volume','state','causal']) el('right-'+name).setAttribute('aria-pressed',String(mode===name));
    active?.meta?.();
    if (remember) {chosenView=mode;active?.sync();}
    active?.paint();
  }
  for (const name of ['volume','state','causal']) el('right-'+name).onclick=()=>changeView(name,true);
  const paneMeta=(text,help)=>{el('volume-meta').textContent=text;el('volume-meta').dataset.help=help;};
  const releaseOnly=root.querySelectorAll('#v4-stage label,#v4-end,#v4-speed,#v4-stops,#v4-detector');

  // A release on prepared copies: the v4 exchange on A, H and B, read by four detectors at each local count.
  function releaseReplay(entry,params) {
    const data=entry.data, total=data.local_horizon;
    let field=params.get('field')??'0';
    if (!['0','-1'].includes(field)) {fail('This field setting is unavailable.');field='0';}
    let n=Math.min(total,Math.max(0,Math.floor(Number(params.get('step'))||0)));
    let detector=Math.max(0,detectorKeys.indexOf(params.get('detector')));
    let at,ex=entry.ex,panel,id,scene,records,playing=false,timer,plotStart;
    if (!traceCache.has(data)) traceCache.set(data,new Map());
    const traces=traceCache.get(data), sphere=entry.level!==202;
    const link=()=>{
      const url=linkBase();
      for (const [key,value] of Object.entries({home:ex.owners[0],field,step:n,detector:detectorKeys[detector]})) url.searchParams.set(key,value);
      if (sphere) url.searchParams.set('level',entry.level);
      if (ex.group==='archive') url.searchParams.set('sourceRow',ex.rows[0]);
      return withView(url);
    };
    const sync=()=>{if (location.href!==link()) history.replaceState(history.state,'',link());};
    const drawChart=()=>{plotStart=plot(el('chart'),at,n,total,detector);};
    const volume=releaseVolume;
    function paint() {
      const row=at(n), contact=n===0?null:((n%2===1)===panel.birth_first?ex.birth:ex.gate);
      const pair=contact===ex.birth?'A–H':'A–B';
      const status=contact?pair+' compared · '+(contact===ex.birth?'B':'H')+' waited':'Release · before first visit';
      scene.frames[0]={
        label:'Local count '+fmt(n),reading:status,
        cellWeights:ex.owners.map((owner,i)=>[owner,row[i]]),
        portWeights:contact?[[contact[0],contact[2],1],[contact[3],contact[5],1]]:[],
        observerTags:ex.owners.map((offset,i)=>({offset,key:'ACB'[i],label:'AHB'[i]+' '+Math.round(row[i]*100)+'%'}))
      };
      screen.draw(scene);
      el('now').textContent=status;
      el('ports').textContent=contact?pair+' · ports '+contact[2]+' ↔ '+contact[5]:'A–H opening · B vacant';
      el('live').textContent=pct(reading(row,detector));
      if (!sphere) el('energy-line').textContent='Relative gap · '+lineText(lines[id])+'. At this stop, vacancy minus upper at B = '+(1+row[2]-2*row[3]).toFixed(5)+'.';
      el('control').textContent=pct(reading(row,detector,true));
      const change=Math.round((reading(row,detector)-reading(row,detector,true))*1e4)/100;
      el('diff').textContent=(change>0?'+':'')+change.toFixed(2)+' pp';
      timeline.value=n;
      timeline.setAttribute('aria-valuetext','Local count '+fmt(n));
      if (document.activeElement!==step) step.value=n;
      el('prev').disabled=n===0;
      el('next').disabled=n===total;
      for(const [i,tag] of root.querySelectorAll('.v4-home').entries()) {
        tag.querySelector('strong').textContent=pct(row[i]);
        tag.style.setProperty('--portion',pct(row[i]));
      }
      if (view==='volume') {volumeView.draw(volume,1);el('volume-reading').textContent=volume.frames[0].reading;}
      if (view==='state') drawChart();
      if (view==='causal') {
        records=releaseScene(panel.birth_first,n);causalView.draw(records,n,1);
        const waiter=contact?(contact===ex.birth?'B':'H'):null;
        el('causal-reading').textContent='Local count '+fmt(n)+' from release. '+(contact?pair.replace('–',' and ')+' compared, and '+waiter+' waited. ':'A, H and B each appended a release record on a fresh copy. ')+
          'A count runs from release, is no clock and extends no sealed home journal.';
        el('causal-legend').replaceChildren(...records.legend.map(([tone,text])=>{const item=document.createElement('li');item.textContent=text;item.dataset.tone=tone;return item;}));
      }
    }
    function pause() {
      if (!playing) return;
      playing=false;
      cancelAnimationFrame(timer);
      el('play').dataset.playing='false';
      el('play').setAttribute('aria-label','Play replay');
      sync();
    }
    function seek(value) {
      pause();
      n=Math.max(0,Math.min(total,Math.round(value)));
      step.value=n;
      paint();
      sync();
    }
    function play() {
      if (playing) {pause();return;}
      if (n===total) seek(0);
      playing=true;
      el('play').dataset.playing='true';
      el('play').setAttribute('aria-label','Pause replay');
      let last=performance.now(), ticks=0;
      function frame(now) {
        if (!playing || !root.isConnected) {pause();return;}
        ticks+=Math.max(0,now-last)*Number(el('speed').value)/1000;
        last=now;
        if(ticks>=1) {
          n=Math.min(total,n+Math.floor(ticks));
          ticks%=1;
          paint();
          if(n===total){pause();return;}
        }
        timer=requestAnimationFrame(frame);
      }
      timer=requestAnimationFrame(frame);
    }
    function choose() {
      pause();
      ({id,panel}=selectPanel(data,ex,Number(field)));
      if(!traces.has(id)) traces.set(id,simulate(data,panel));
      at=traces.get(id);
      scene=makeScene(entry,chart);
      screen.setContext(null);
      el('number').textContent='Reciprocal Seam v4 · '+(sphere?'complete Level '+entry.level+' sphere · release '+(entry.index+1)+' of '+entry.count:'Level 202 · '+(ex.group==='archive'?'archive lookup':'replay '+two(entry.index+1)+' of 39'));
      el('receiver').textContent='Receiver B · '+ex.owners[2]+' ·';
      el('end').textContent='/ '+fmt(total);
      el('screen-meta').textContent='A, H and B · '+(sphere?'complete Level '+entry.level+' sphere':'Level 202 slice');
      el('screen-meta').dataset.help='The three owners of the release and their two gateways. '+(sphere?'Their places come from the native subdivision of the complete sphere, and their ports from the run.':'Their places and ports come from the native chart of the slice.');
      for (const b of el('fields').children) b.setAttribute('aria-pressed',String(b.dataset.field===field));
      root.querySelector('.v4-homes').replaceChildren(...ex.owners.map((owner,i)=>{
        const tag=document.createElement('div');
        tag.className='v4-home';
        if(!ex.arrival?.[i]){
          tag.innerHTML='<span>'+'AHB'[i]+' · '+owner+'</span><strong></strong><div></div><span>No initial report at observer 0 through entry 13,952</span>';
          return tag;
        }
        const [tick,slot,load]=ex.arrival[i];
        tag.innerHTML='<span>'+'AHB'[i]+' · '+owner+'</span><strong></strong><div></div><span>Initial load '+load+' · slot '+slot+' at observer 0 · '+
          (sphere?'version '+fmt(tick):'<a href="'+archive+'&tick='+tick+'#notebook">entry '+fmt(tick)+'</a>')+'</span>';
        return tag;
      }));
      const booked=ex.booked.every(x=>x===0)?'In a separate booked comparison A and B recorded no change.':'In a separate booked comparison A and B recorded changes of '+ex.booked.map(signed).join(' and ')+' thirds.';
      el('opening').textContent=entry.group+' · The A–H opening gave A a charge of '+signed(panel.charge_A)+' thirds and a link change of '+signed(panel.write_AH)+'. A–B initially compared quietly. '+booked;
      el('wiring').textContent=[ex.birth,ex.gate].map((g,i)=>'A–'+'HB'[i]+' uses gateway slots '+g[1]+' and '+g[4]+', ports '+g[2]+' and '+g[5]+', priority '+ex.priority[i]+'.').join(' ')+' Each native cell has slots 0–2 and material ports 0–11.';
      el('arrival-where').textContent=sphere?'The initial loads reached observer 0 at the versions of its journal shown above, on the complete sphere.':'The initial loads reached observer 0 at the journal entries linked above.';
      el('source').textContent=sphere?'Complete Level '+entry.level+' sphere · seed '+data.seed+' · '+id+' · RER primary records SHA-256 '+data.primary_sha256+' · detector readings SHA-256 '+data.clock_sha256+' · source SHA-256 '+ex.source_sha256
        :'Level 202 · shot 0 · seed '+data.seed+' · '+id+' · Manifest SHA-256 '+data.manifest_sha256;
      el('energy-line').hidden=el('gap-note').hidden=sphere;
      el('archive').href=archive+'&home='+ex.owners[0]+'&field='+field+'#exchange';
      el('archive').hidden=sphere||ex.group==='archive';
      el('records').href=sphere?new URL(completeFile,assetBase).href:historyURL;
      el('records').textContent=ex.group!=='archive'?'Source records (JSON)':'Reference templates (JSON)';
      el('read-pair').href='catalogue.html?offset='+ex.owners[0]+'&slot='+ex.birth[1]+'#lookup';
      el('read-pair').hidden=sphere;
      el('stops').replaceChildren(...(sphere?data.stops:[0,2,4,2582,3000,7904,total]).map(k=>{
        const b=document.createElement('button');
        b.type='button';b.textContent=fmt(k);b.setAttribute('aria-label','Jump to local count '+fmt(k));b.onclick=()=>seek(k);
        return b;
      }));
      timeline.min=0;timeline.max=step.max=total;timeline.step=1;
      paneMeta(...(view==='causal'?releaseMeta:['No spatial reconstruction from three cells',volume.description]));
      el('volume-empty').hidden=false;
      el('right-causal').hidden=false;
      el('right-causal').dataset.help='Show the records of A, H and B after release as a causal set: one dot per record, one line per record it read.';
      screen.resetCamera();
      paint();
    }
    function setDetector(i) {
      detector=i;
      for (const [k,item] of [...root.querySelector('.v4-detectors').children].entries()) item.setAttribute('aria-pressed',String(k===i));
      el('description').textContent=detectors[i][1]+' Each point uses fresh copies. The dashed line shows the marked control.';
    }
    for (const [i,b] of [...root.querySelector('.v4-detectors').children].entries()) b.onclick=()=>{setDetector(i);paint();sync();};
    for (const b of el('fields').children) b.onclick=()=>{field=b.dataset.field;choose();sync();};
    el('play').onclick=play;
    el('prev').onclick=()=>seek(n-1);
    el('next').onclick=()=>seek(n+1);
    timeline.oninput=()=>{pause();n=timeline.valueAsNumber;paint();};
    timeline.onchange=sync;
    timeline.onkeydown=null;
    step.onfocus=pause;
    step.onchange=()=>seek(Number.isFinite(step.valueAsNumber)?step.valueAsNumber:n);
    step.onkeydown=e=>{if(e.key==='Enter')step.blur();};
    el('chart').onclick=e=>{
      if (Number.isInteger(plotStart)) seek(plotStart+Math.max(0,Math.min(32,(e.offsetX-42)*32/(el('chart').clientWidth-65))));
    };
    setDetector(detector);
    choose();
    return {entry,paint,pause,play,link,sync,
      step:d=>seek(n+d),
      // Leaving the replay stops it without writing its link over the address of the next one.
      close() {
        if (!playing) return;
        playing=false;cancelAnimationFrame(timer);
        el('play').dataset.playing='false';el('play').setAttribute('aria-label','Play replay');
      },
      meta(){paneMeta(...(view==='causal'?releaseMeta:['No spatial reconstruction from three cells',volume.description]));},
      select(x) {
        const note=el('causal-selection');
        el('causal-clear').hidden=note.hidden=x==null||x<0;
        if (x!=null&&x>=0&&records) note.textContent=records.describe(x);
      },
      receipt(){
        return {law,run:data.run??'level'+entry.level,seed:data.seed,shot:0,
          ...(sphere?{level:entry.level,primary_records_sha256:data.primary_sha256,detector_readings_sha256:data.clock_sha256,source_sha256:ex.source_sha256}:{manifest_sha256:data.manifest_sha256,history_sha256:historyDigest}),
          example:ex,panel:id,field:panel.gate_reference,
          local_count:n,source:'Calculated v4 terminal probabilities on separate sharp releases. The marked control records the complete word after every visit.',
          ...(sphere?{}:{stationary_comparison:result(lines[id],at(n))}),
          detector:detectorKeys[detector],upper_at_B:reading(at(n),3),marked_upper_at_B:reading(at(n),3,true),
          probabilities:Object.fromEntries(columns.map((k,i)=>[k,at(n)[i]])),url:link()};
      },
      file:()=>'v4-'+(sphere?'L'+entry.level+'-':'')+ex.owners[0]+'-'+id+'-'+n+'.json',
      resize:()=>{if(view==='state')drawChart();if(view==='causal')paint();}};
  }

  // A settled replay: the shared primary repair and observer 0's journal, stage by stage as in the v3 player.
  function settledReplay(entry,query) {
    const job=new AbortController(), signal=job.signal;
    let screenData,volume,causal,study,progress=0,playing=false,loop,last=0,duration=16000,visible=null,metaStage;
    const legends={one:[['first','This observer’s own records'],['fresh','Records added at this version'],['event','Earlier records']],
      chosen:[['mark','Selected record'],['below','Records below it'],['above','Records above it']]};
    const frameIndex=()=>screenData?Math.floor(progress*(screenData.frames.length-1)+1e-8):0;
    const link=()=>{
      const url=linkBase();
      url.searchParams.set('replay',entry.id);
      for (const key of ['tip','scope','rule','group']) if (query.has(key)) url.searchParams.set(key,query.get(key));
      return withView(url);
    };
    function causalLegend() {
      const scene=causal?.scenes[causal.frames[frameIndex()].scene];
      const rows=causalView.selected>=0?legends.chosen:scene?.legend??legends.one;
      el('causal-legend').replaceChildren(...rows.map(([tone,text])=>{const item=document.createElement('li');item.textContent=text;item.dataset.tone=tone;return item;}));
    }
    function cameraMeta() {
      if (!screenData) return;
      const stage=screenData.frames[frameIndex()],lit=new Set(stage?.activeOffsets??[]);
      for (const gate of stage?.events??[]) {lit.add(gate.a);lit.add(gate.b);}
      el('screen-meta').textContent=fmt(visible??screenData.cells.length)+' observers in view · '+fmt(lit.size)+' lit';
      el('screen-meta').dataset.help=fmt(screenData.cells.length)+' native observers and '+fmt(screenData.gateways.length)+' reciprocal gateways in this replay.';
    }
    function meta() {
      if (!volume) return;
      const shown=view==='causal'&&causal;
      paneMeta(shown?causal.meta:volume.label,shown?causal.description:volume.description);
    }
    function paint() {
      if (!screenData) return;
      const index=frameIndex(),f=screenData.frames[index],within=playing?progress*(screenData.frames.length-1)-index:1;
      screen.draw(screenData,progress,within);
      if (view==='volume') volumeView.draw(volume,progress);
      if (view==='causal'&&causal) {
        const s=causal.frames[index],exact=progress*(screenData.frames.length-1);
        causalView.draw(causal.scenes[s.scene],s.step,playing?Math.min(1,exact-index):1);
        el('causal-reading').textContent=s.reading;causalLegend();
      }
      studyView.draw(index);
      el('label').textContent=f.label;
      el('now').textContent=f.label;
      el('now').dataset.help=study.frames[index]?.caption??f.reading??f.label;
      if (f!==metaStage) {metaStage=f;cameraMeta();}
      timeline.value=Math.round(progress*1000);timeline.setAttribute('aria-valuetext',f.label);
      el('prev').disabled=index===0;el('next').disabled=index===screenData.frames.length-1;
      el('ports').textContent=f.reading??'';el('ports').dataset.help=f.reading??'';
      const vf=volume.frames[Math.floor(progress*(volume.frames.length-1)+1e-8)];
      el('volume-reading').textContent=vf?.reading??'';
    }
    function pause() {
      cancelAnimationFrame(loop);playing=false;last=0;
      el('play').dataset.playing='false';el('play').setAttribute('aria-label',progress===1?'Replay from beginning':'Play replay');
    }
    function tick(now) {
      if (!playing) return;
      if (last) {progress=Math.min(1,progress+(now-last)/duration);if(causal&&view==='causal')causalView.turn((now-last)*.00009);}
      last=now;paint();
      if (progress===1) pause(); else loop=requestAnimationFrame(tick);
    }
    function play() {
      if (!screenData||el('play').disabled||document.body.classList.contains('inspecting-help')) return;
      if (playing) {pause();return;}
      if (progress>=1) progress=0;
      playing=true;last=0;el('play').dataset.playing='true';el('play').setAttribute('aria-label','Pause replay');loop=requestAnimationFrame(tick);
    }
    function stage(i) {
      if (!screenData||i<0||i>=screenData.frames.length) return;
      pause();progress=i/Math.max(1,screenData.frames.length-1);paint();
    }
    el('play').onclick=play;
    el('prev').onclick=()=>stage(frameIndex()-1);
    el('next').onclick=()=>stage(frameIndex()+1);
    timeline.min=0;timeline.max=1000;timeline.step=1;timeline.value=0;
    timeline.oninput=()=>{pause();progress=timeline.valueAsNumber/1000;paint();};
    timeline.onchange=null;
    timeline.onkeydown=e=>{
      if (!screenData||e.altKey||e.ctrlKey||e.metaKey) return;
      const end=screenData.frames.length-1,move={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,PageUp:5,PageDown:-5}[e.key];
      if (move!=null) stage(Math.max(0,Math.min(end,frameIndex()+move)));
      else if (e.key==='Home') stage(0);
      else if (e.key==='End') stage(end);
      else return;
      e.preventDefault();
    };
    el('number').textContent='Reciprocal Seam v4 · '+(entry.level?'complete Level '+entry.level+' sphere':'Level 202 slice')+' · '+entry.category.toLowerCase();
    el('settled-title').textContent=entry.title;
    for (const name of ['settled-text','settled-check','settled-scope','settled-sources']) el(name).replaceChildren();
    el('export').disabled=true;
    el('now').textContent=entry.title;
    el('status').textContent=entry.level===8?'Settling 1,310,720 observers in this browser…':entry.level?'Settling the sphere in this browser…':'Reading records…';
    el('play').disabled=el('prev').disabled=el('next').disabled=timeline.disabled=true;
    el('screen').style.visibility=el('volume').style.visibility='hidden';
    studyView.start(null);
    (async()=>{
      try {
        const built=await buildSettled(entry,{query,signal});
        if (!built||signal.aborted) return;
        ({volume,causal,study}=built);screenData=built.screen;
        el('right-causal').hidden=!causal;
        if (chosenView==='causal'&&!causal) chosenView=null;
        changeView(chosenView??built.view);
        studyView.start({status:study.status,scope:study.scope,receiptURL:built.receiptURL??new URL(files+(entry.level?'spheres.json':'journal.json'),assetBase).href,
          program:'https://github.com/FloatingPragma/observer-patch-holography/blob/archive-2026-12-17/model/candidate_laws/reciprocal_seam_v4/SPEC.md',frames:study.frames});
        el('settled-title').textContent=built.context.title;
        el('settled-text').textContent=built.context.text;
        el('settled-check').textContent=built.context.check;
        el('settled-scope').textContent=built.context.scope;
        el('settled-sources').innerHTML=built.context.sources;
        el('seam-legend').hidden=!screenData.serviceSequence;
        el('volume-empty').hidden=!volume.empty;
        duration=screenData.serviceSequence?screenData.frames.length*1100:Math.min(60000,Math.max(9500,screenData.frames.length*900));
        screen.setContext(null);
        screen.draw(screenData,0,1);
        if (built.wide&&built.wide.cells.length>screenData.cells.length) screen.setContext(built.wide);
        el('screen').style.visibility=el('volume').style.visibility='visible';
        showNotice();
        el('export').disabled=false;
        el('play').disabled=timeline.disabled=screenData.frames.length<2;
        meta();
        screen.resetCamera();
        paint();
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches&&screenData.frames.length>1) play();
      } catch (error) {
        if (signal.aborted) return;
        el('status').textContent=error.message+' ';
        const retry=document.createElement('button');retry.type='button';retry.textContent='Retry';retry.onclick=()=>open(entry,false);
        el('status').append(retry);
        console.error(error);
      }
    })();
    return {entry,paint,pause,play,link,stage,meta,
      sync:()=>{if (location.href!==link()) history.replaceState(history.state,'',link());},
      step:d=>stage(frameIndex()+d),
      viewport:v=>{visible=v.cells;cameraMeta();},
      select(x,cones) {
        const note=el('causal-selection');
        el('causal-clear').hidden=note.hidden=x==null;
        if (x!=null&&causal) {
          const frame=causal.frames[frameIndex()],scene=causal.scenes[frame.scene];
          let below=0,above=0;
          for (const y of scene.members) if (scene.enter[y]<=frame.step) {below+=cones.below[y];above+=cones.above[y];}
          note.textContent=scene.describe(x)+' In this view '+fmt(below)+(below===1?' record lies':' records lie')+' below it and '+fmt(above)+' above it.';
        }
        causalLegend();
      },
      receipt() {
        const i=frameIndex(),f=study?.frames[i];
        return {law,replay:entry.id,title:entry.title,check:el('settled-check').textContent,stage:i,
          ...(f?{stage_title:f.title,readings:Object.fromEntries(f.rows)}:{}),url:link()};
      },
      file:()=>'v4-'+entry.id+'-'+frameIndex()+'.json',
      close() {job.abort();pause();},
      resize:()=>{}};
  }

  // A replay opened from the finder or the index starts at its defaults. One opened from an address reads it.
  function open(entry,push) {
    // Read the address before the previous replay stops: a replay that stops writes its own link.
    const params=push?new URLSearchParams():new URL(location.href).searchParams, wanted=params.get('view');
    const previous=active;active=null;previous?.close();
    current=entry;
    const settled=entry.type==='settled';
    if (push) notice=null;
    showNotice();
    el('ports').dataset.help='The reading of the current stage.';delete el('now').dataset.help;
    el('export').disabled=false;
    el('release-context').hidden=settled;el('settled-context').hidden=!settled;
    el('seam-legend').hidden=true;el('volume-empty').hidden=true;
    el('label').hidden=!settled;
    for (const node of releaseOnly) node.hidden=settled;
    el('detector').hidden=settled;
    el('right-state').textContent=settled?'Stage readings':'Detector';
    el('right-state').dataset.help=settled?'The readings of the current stage, each with the observer or the instrument that took it.':'The readings of the four detectors on fresh copies at each local count.';
    el('right-causal').hidden=true;el('right-causal').dataset.help=causalHelp??'';el('causal-selection').hidden=el('causal-clear').hidden=true;el('causal-reading').textContent='';
    el('screen').style.visibility=el('volume').style.visibility='visible';
    el('play').disabled=el('prev').disabled=el('next').disabled=timeline.disabled=false;
    for (const card of root.querySelectorAll('#experiment-index a[data-id]')) card.toggleAttribute('aria-current',card.dataset.id===entry.id);
    chosenView=['volume','state','causal'].includes(wanted)?wanted:null;
    view=chosenView??(settled?'volume':'state');
    if (!settled) studyView.start(null);
    active=settled?settledReplay(entry,params):releaseReplay(entry,params);
    changeView(view);
    if (push) history.pushState(null,'',active.link()); else active.sync();
  }

  // The finder lists matches group by group, as the v3 player does.
  const find=el('find'), box=el('matches');
  let matches=[], selected=-1;
  const close=()=>{box.hidden=true;find.setAttribute('aria-expanded','false');find.removeAttribute('aria-activedescendant');};
  const words=e=>[e.title,e.group,e.category,e.summary,e.board,e.ex?.owners.join(' ')].join(' ').toLowerCase();
  const where=e=>(e.board==='L202'?'Level 202':'Level '+e.board.slice(1))+' · '+e.category;
  function search() {
    const text=find.value.trim().toLowerCase();
    matches=list.filter(e=>text.split(/\s+/).every(w=>words(e).includes(w)));
    selected=-1;box.replaceChildren();box.hidden=false;find.setAttribute('aria-expanded','true');
    let heading='';
    for (const [i,e] of matches.entries()) {
      if (e.group!==heading) {heading=e.group;const t=document.createElement('p');t.className='group';t.textContent=heading;t.setAttribute('role','presentation');box.append(t);}
      const opt=document.createElement('div');
      opt.id='v4-match-'+i;opt.setAttribute('role','option');opt.setAttribute('aria-selected','false');opt.dataset.help=e.summary;
      const strong=document.createElement('strong'), small=document.createElement('small');
      strong.textContent=e.title;small.textContent=where(e);
      opt.append(strong,small);
      opt.onmousedown=event=>event.preventDefault();
      opt.onclick=()=>pick(e);
      box.append(opt);
    }
    if (!matches.length) {const p=document.createElement('p');p.className='empty';p.textContent='No matching replays.';box.append(p);}
  }
  function focusResult(i) {
    if (!matches.length) return;
    selected=Math.max(0,Math.min(matches.length-1,i));
    const options=[...box.querySelectorAll('[role=option]')];
    options.forEach((o,k)=>o.setAttribute('aria-selected',String(k===selected)));
    find.setAttribute('aria-activedescendant',options[selected].id);
    options[selected].scrollIntoView({block:'nearest'});
  }
  const href=e=>e.type==='settled'?'./?replay='+e.id:'./?home='+e.ex.owners[0]+(e.level===202?'':'&level='+e.level);
  function pick(e) {close();find.value='';open(e,true);scrollTo({top:0,behavior:'smooth'});}
  find.onfocus=find.oninput=search;
  find.onkeydown=e=>{
    if (e.key==='Escape') {close();find.blur();}
    if (e.key==='ArrowDown'||e.key==='ArrowUp') {e.preventDefault();if(box.hidden)search();focusResult(selected+(e.key==='ArrowDown'?1:-1));}
    if (e.key==='Enter'&&!box.hidden&&matches.length) {e.preventDefault();pick(matches[Math.max(0,selected)]);}
  };
  find.addEventListener('blur',close);
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.finder'))close();});
  document.addEventListener('keydown',e=>{
    if (e.target.closest('input,textarea,button,a,select,canvas')||e.ctrlKey||e.metaKey||e.altKey) return;
    if (e.key==='/') {e.preventDefault();find.focus();}
    else if (e.key===' ') {e.preventDefault();active?.play();}
    else if (e.key==='ArrowRight') active?.step(1);
    else if (e.key==='ArrowLeft') active?.step(-1);
  });
  // The index under the player lists every replay with its summary, in the v3 card layout.
  const index=root.querySelector('#experiment-index');
  index.replaceChildren();
  for (const name of [...new Set(list.map(e=>e.group))]) {
    const section=document.createElement('section'), cards=document.createElement('div'), h=document.createElement('h3');
    cards.className='cards';h.textContent=name;
    section.append(h,cards);
    for (const e of list.filter(x=>x.group===name)) {
      const card=document.createElement('a');
      card.href=href(e);card.dataset.id=e.id;
      const strong=document.createElement('strong'), small=document.createElement('small'), span=document.createElement('span');
      strong.textContent=e.title;small.textContent=where(e);span.textContent=e.summary;
      card.append(strong,small,span);
      card.onclick=event=>{if(event.metaKey||event.ctrlKey||event.shiftKey||event.button)return;event.preventDefault();pick(e);};
      cards.append(card);
    }
    index.append(section);
  }
  for (const [label,description] of detectors) {
    const b=document.createElement('button');
    b.type='button';b.textContent=label;b.dataset.help=description;
    root.querySelector('.v4-detectors').append(b);
  }
  el('copy').onclick=async()=>{
    active?.pause();
    try {await navigator.clipboard.writeText(active.link());el('copy').textContent='Copied';}
    catch {active?.sync();el('copy').textContent='Use address bar';}
    setTimeout(()=>{el('copy').textContent='Copy link';},1800);
  };
  el('export').onclick=()=>{
    if (!active) return;
    active.pause();
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(active.receipt(),null,2)+'\n'],{type:'application/json'}));
    a.download=active.file();
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  addEventListener('popstate',()=>{const e=fromURL(new URL(location.href).searchParams);if(e){notice=null;open(e,false);}});
  const first=fromURL(new URL(location.href).searchParams);
  open(first??list.find(e=>e.id==='slice-journal'),false);
  if (!first) fail('This replay is unavailable.');
  const resize=new ResizeObserver(()=>active?.resize());
  resize.observe(el('chart'));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)active?.pause();});
}

export async function showPlayer(root) {
  root.classList.add('player','v4-player');
  if (!root.querySelector('#v4-screen')) root.innerHTML=playerLayout;
  const css=new URL('./v4-player.css', import.meta.url).href;
  if (![...document.querySelectorAll('link[rel=stylesheet]')].some(l=>l.href===css)) {
    const style=document.createElement('link');
    style.rel='stylesheet';
    style.href=css;
    document.head.append(style);
  }
  try {
    const [response,chart,lines,complete]=await Promise.all([fetch(historyURL),loadMaterialPortChart('l202'),loadGaps(),checkedJSON(completeFile,{base:assetBase})]);
    if(!response.ok) throw Error('The v4 release data are unavailable.');
    const data=await decodeHistory(await response.arrayBuffer());
    if(complete.local_horizon!==49152||complete.examples.length!==48) throw Error('The complete-sphere releases differ from their record.');
    const params=new URL(location.href).searchParams;
    if(params.has('sourceRow')){
      const ex=await releaseFrom(await read(Number(params.get('sourceRow'))));
      if(!ex||String(ex.owners[0])!==params.get('home'))throw Error('Archive source does not match the request.');
      const saved=data.examples.find(x=>x.owners[0]===ex.owners[0]);
      ex.arrival=await arrivals(ex);
      ex.arrival_receipt_sha256=receiptDigest;
      if(!saved)data.examples.push(ex);
      else if(JSON.stringify(saved.arrival)!==JSON.stringify(ex.arrival))throw Error('Source arrivals disagree.');
    }
    setupPlayer(root,data,complete,chart,lines);
  } catch (error) {
    const status=root.querySelector('#v4-status');
    status.textContent='Cannot replay this v4 release. '+error.message;
    status.setAttribute('role','alert');
    root.querySelector('#v4-now').textContent='Replay unavailable';
    console.error(error);
  }
}
