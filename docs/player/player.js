// The Collider replay player. Left: the sphere of homes being settled, write by write,
// or what one home has received by its own write, or the decoded 2+1D continuum. Right:
// the instruments of the chosen home and a census of the sphere, with a moving cursor.
import {tracksFor,chooseTrack,showTrack} from './paths.js';
import {sphere,distances} from './geometry.js';
import {createSphereView,LOAD_RGB,COLORS,divergingColor,COOL_CSS,WARM_CSS,MID_CSS} from './sphere-view.js?v=2';
import {registry,openStored,openLocal,label,LAWS,GROUPS} from './replay.js';
import {instruments,SEAM_COLORS} from './plots.js';
import {harmonics,evaluate,CHANNELS} from './continuum.js';

const by=id=>document.getElementById(id);
const fmt=n=>Number(n).toLocaleString('en-US');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const pct=x=>(100*x).toLocaleString('en-US',{maximumFractionDigits:0})+'%';
const params=new URLSearchParams(location.search);
const VIEWS=['loads','records','continuum','tracks'];
const S={list:[],R:null,view:VIEWS.includes(params.get('view'))?params.get('view'):'loads',home:0,t:0,
  playing:false,speed:1,channel:Math.min(3,Math.max(0,Number(params.get('ch'))||0)),dist:null,ecc:0,loading:0,cursor:null};
const SKIN=sphere(4), basisCache=new Map();
const skinValues=new Float64Array(SKIN.homes);

const view=createSphereView(by('sphere'),{onPick:h=>{
  if(!tracking()) return setHome(h);
  if(S.t!==S.panel.prefix) return;
  const atStart=S.panel.run.tracks.find(x=>x.start===h);
  if(atStart) pickPath(h);
}});

function message(text){const box=by('alert');box.hidden=!text;box.textContent=text||'';}
function saveState(){
  // Keep history off the playback loop. Browsers rate-limit URL changes.
  if(!S.R||S.playing) return;
  const q=new URLSearchParams();
  if(!S.R.entry.local) q.set('run',S.R.entry.id);
  if(S.view!=='loads') q.set('view',S.view);
  if(S.home) q.set('home',S.home);
  if(S.channel) q.set('ch',S.channel);
  if(tracking()){
    q.set('track',S.track.start);
    if(by('path-meter').value==='1') q.set('meter','1');
  }
  if(S.t) q.set('t',S.t);
  // A pathname beginning with // can be parsed as a different host.
  const url=new URL(location.href);
  url.pathname=url.pathname.replace(/^\/{2,}/,'/');
  url.search=q.toString();
  if(url.href===location.href) return;
  try{history.replaceState(null,'',url);}
  catch(e){if(e.name!=='SecurityError') throw e;}
}

const tracking=()=>S.view==='tracks' && !!S.track;
const firstFrame=()=>tracking()?S.panel.prefix:0;
const lastFrame=()=>tracking()?S.track.until:S.R?S.R.W:0;
function pickPath(start){
  if(!S.panel) return;
  stop();
  S.track=chooseTrack(S.panel,start,t=>{stop();S.t=t;paint();});
  S.t=S.panel.prefix;
  view.face(S.R.geom.centres[S.track.start]);
  paint();
}

function setHome(h){
  if(!S.R) return;
  h=Math.max(0,Math.min(S.R.n-1,h|0));
  S.home=h;by('home').value=h;
  S.dist=distances(S.R.geom.neighbors,h);
  S.ecc=Math.max(...S.dist);
  by('inst-title').textContent=`Instruments of home ${h}`;
  S.cursor=instruments(by('traces'),S.R,h,{onScrub:t=>{stop();S.t=t;paint();}});
  paint();
}

function setView(v,repaint=true){
  if(v==='continuum'&&S.R&&!S.R.coef) v='loads';
  if(v==='tracks'&&S.R&&!S.panel) v='loads';
  if(S.view!==v && (S.view==='tracks'||v==='tracks')) stop();
  S.view=v;
  const active=v==='tracks';
  for(const id of ['path-controls','path-readings']) by(id).hidden=!active;
  for(const id of ['home-box','single-instrument']) by(id).hidden=active;
  if(!active) view.setTrail([]);
  if(active&&S.track&&repaint){S.t=S.panel.prefix;view.face(S.R.geom.centres[S.track.start]);}
  for(const b of document.querySelectorAll('#views button')) b.setAttribute('aria-pressed',String(b.dataset.view===v));
  by('channel-box').hidden=v!=='continuum';
  if(repaint&&S.dist) paint();
}

function basis(ell){
  if(!basisCache.has(ell)) basisCache.set(ell,harmonics(SKIN.centres,ell));
  return basisCache.get(ell);
}

function paint(){
  const R=S.R;
  if(!R) return;
  const {n,P,W,loads}=R, end=lastFrame();
  const t=S.t=Math.max(firstFrame(),Math.min(S.t,end));
  const slider=by('slider');slider.min=firstFrame();slider.max=end;slider.value=t;
  by('frame').textContent=`${!tracking()&&t>P?'delivery':'write'} ${fmt(t)} / ${fmt(end)}`;
  playLabel();
  if(tracking()){
    showTrack(S.panel,S.track,t,Number(by('path-meter').value),view);
    saveState();
    return;
  }
  let caption='', label='', legend='';
  const loadLegend=`<span><i style="background:rgb(${COLORS.vacant})"></i>vacancy</span><span><i style="background:rgb(${COLORS.single})"></i>single</span><span><i style="background:rgb(${COLORS.double})"></i>double</span>`;
  if(S.view==='continuum'){
    const ch=S.channel, w=Math.max(1,Math.min(t,P));
    let fill=null;
    if(t>=1&&P){
      const B=basis(R.ell), coef=R.coef(w).subarray(ch*R.K,(ch+1)*R.K);
      evaluate(B,R.K,coef,skinValues);
      fill=new Array(SKIN.homes);
      const c=R.centre[ch], s=R.spread[ch]||1;
      for(let i=0;i<SKIN.homes;i++) fill[i]=divergingColor((skinValues[i]-c)/s);
    }
    view.setColors(fill,null,SKIN);
    const r2=t>=1&&P?R.r2(w,ch):null;
    label=t<1?'Opening · no loop reports yet':t>P?`Delivery write ${fmt(t)} · no loop reports after the stop · showing write ${fmt(P)}`:`Write ${fmt(t)} of ${fmt(P)} · ${CHANNELS[ch]}`;
    const c=R.centre[ch], s=R.spread[ch];
    legend=`<span><i style="background:${COOL_CSS}"></i>${(c-s).toFixed(2)} or less</span><span><i style="background:${MID_CSS}"></i>${c.toFixed(2)}</span><span><i style="background:${WARM_CSS}"></i>${(c+s).toFixed(2)} or more</span>`;
    caption=`Effective 2+1D fit of degree ≤ ${R.ell} to the loop reports of this write.`+
      (r2!=null?` It explains ${pct(r2)} of their spread; noise alone, about ${pct(R.r2noise)}.`:'');
  }else{
    const f=new Array(n), d=new Array(n);
    let reached=0;
    for(let j=0;j<n;j++){
      let row=Math.min(t,P);
      if(S.view==='records'){const w=t-S.dist[j];if(w<0){f[j]=COLORS.unknown;d[j]=null;continue;}row=Math.min(w,P);reached++;}
      const v=loads[row*n+j], rgb=LOAD_RGB[v];
      f[j]=v<3?[rgb[0]*.5,rgb[1]*.5,rgb[2]*.5]:rgb;d[j]=v<3?rgb:null;
    }
    view.setColors(f,d);
    if(S.view==='records'){
      const sealed=t>=R.seal[S.home];
      label=`Home ${S.home} · own write ${fmt(t)} · holds records from ${fmt(reached)} of ${fmt(n)} homes${sealed?' · sealed':''}`;
      legend=loadLegend+`<span><i style="background:rgb(${COLORS.unknown});outline:1px solid #34575b"></i>not yet received</span>`;
      caption=`What home ${S.home} holds at its own write. Dark homes have not reached it yet. It seals at write ${fmt(R.seal[S.home])}.`;
    }else{
      const sealed=t>P?R.seal.reduce((k,s)=>k+(s<=t),0):0;
      if(R.entry.kind==='slice'){
        label=`Level ${R.entry.level} slice · ${fmt(n)} homes · after write ${fmt(Math.min(t,P))} of ${fmt(P)}`;
        legend=loadLegend+`<span><i style="background:rgb(${COLORS.unknown});outline:1px solid #34575b"></i>no record of this write</span>`;
        caption=`A disk of homes around observer 0 on the Level ${R.entry.level} sphere.`;
      }else{
        label=t<=P?`Level ${R.entry.level} · ${fmt(n)} homes · after write ${fmt(t)} of ${fmt(P)} · census of the replay`:`Delivery write ${fmt(t)} · loads settled · ${fmt(sealed)} of ${fmt(n)} homes sealed`;
        legend=loadLegend;
        caption=`Census of every home's load, which no single home holds. The repair stops by itself after write ${fmt(P)}; delivery and seals follow.`;
      }
    }
  }
  by('stage-label').textContent=label;
  by('legend').innerHTML=legend;
  by('caption').innerHTML=caption;
  const marks=[{home:S.home,label:'Home '+S.home}];
  R.geom.neighbors[S.home].forEach((j,s)=>{if(j>=0) marks.push({home:j,color:SEAM_COLORS[s],small:true});});
  view.setMarks(marks);
  by('inst-write').textContent=t<1?'opening':t<=P?`write ${fmt(t)}`:t<=R.seal[S.home]?`write ${fmt(t)} · delivery`:`sealed at write ${fmt(R.seal[S.home])}`;
  S.cursor?.(t);
  saveState();
}

function runInfo(R){
  const e=R.entry;
  const law=e.law?LAWS[e.law]:'Law not recorded in the files';
  by('law-title').textContent=e.law?LAWS[e.law]:'A run from this computer';
  const twin=e.twin&&S.list.find(x=>x.id===e.twin);
  const files=e.source?.url?` · <a href="${esc(e.source.url)}">source files</a>`:'';
  by('run-info').innerHTML=`${e.law?(e.law==='spindle'?'Reference law':'Control'):esc(law)} · Level ${e.level} · seed ${e.seed} · ${fmt(e.homes)} homes · ${fmt(e.writes)} active writes · ${fmt(e.strict)} strict repairs · ${e.settled?'settled':'not settled'}${files}`+
    (twin?` · <a href="?run=${encodeURIComponent(twin.id)}" data-run="${esc(twin.id)}">same run under ${LAWS[twin.law]}</a>`:'');
  by('run-info').querySelector('[data-run]')?.addEventListener('click',ev=>{ev.preventDefault();choose(twin.id);});
  by('views').querySelector('[data-view=continuum]').disabled=!R.coef;
}

async function open(source,{keep=false}={}){
  const token=++S.loading;
  stop();message('');
  by('stage-label').textContent='Reading the replay…';
  try{
    const R=await source(token);
    if(token!==S.loading) return;
    const panel=await tracksFor(R.entry,S.list).catch(err=>{if(token===S.loading) message(err.message);return null;});
    if(token!==S.loading) return;
    const same=keep && S.R?.entry.seed===R.entry.seed && S.R?.entry.level===R.entry.level;
    const start=same?S.track?.start:(!keep && params.has('track')?Number(params.get('track')):null);
    S.panel=panel;
    S.track=panel?chooseTrack(panel,start,t=>{stop();S.t=t;paint();}):null;
    by('views').querySelector('[data-view=tracks]').hidden=!panel;
    S.R=R;
    view.setGeometry(R.geom);
    by('home').max=R.n-1;
    runInfo(R);
    const h=keep?S.home:Math.min(R.n-1,Math.max(0,Number(params.get('home'))||0));
    const t=keep?(same?S.t:0):Number(params.get('t'));
    S.t=Number.isFinite(t)&&t>=0?Math.min(t,R.W):0;
    if(!R.geom.flat) view.face(R.geom.centres[h].map((x,i)=>x+(i===1?0.35:0)));
    if(tracking()&&!same&&keep) S.t=S.panel.prefix;
    S.dist=null;
    setView(S.view,false);
    setHome(h);
  }catch(e){
    if(token===S.loading){message(e.message);by('stage-label').textContent='';}
  }
}

function choose(id){
  const e=S.list.find(x=>x.id===id);
  if(!e) return;
  by('run').value=id;
  const mb=(e.bytes/1e6).toFixed(1);
  open(token=>openStored(e,(got,total)=>{if(token===S.loading) by('stage-label').textContent=`Reading the replay · ${(got/1e6).toFixed(1)} of ${mb} MB`;}),{keep:!!S.R});
}

// Transport
let raf=0,lastTick=0,acc=0;
function playLabel(){
  by('play').textContent=S.playing?'Pause':S.R&&S.t>=lastFrame()?'Replay':'Play';
}
function stop(){
  const wasPlaying=S.playing;
  S.playing=false;cancelAnimationFrame(raf);raf=0;playLabel();
  if(wasPlaying) saveState();
}
function tick(now){
  if(!S.playing) return;
  acc+=Math.min(.25,(now-lastTick)/1000)*8*S.speed;lastTick=now;
  if(acc>=1){
    const step=Math.floor(acc);acc-=step;
    S.t=Math.min(lastFrame(),S.t+step);
    paint();
    if(S.t>=lastFrame()){stop();return;}
  }
  raf=requestAnimationFrame(tick);
}
by('play').addEventListener('click',()=>{
  if(!S.R) return;
  if(S.playing){stop();return;}
  if(S.t>=lastFrame()){S.t=firstFrame();paint();}
  S.playing=true;playLabel();lastTick=performance.now();acc=0;raf=requestAnimationFrame(tick);
});
by('prev').addEventListener('click',()=>{stop();S.t=Math.max(0,S.t-1);paint();});
by('next').addEventListener('click',()=>{stop();S.t=Math.min(lastFrame(),S.t+1);paint();});
by('slider').addEventListener('input',e=>{stop();S.t=Number(e.target.value);paint();});
by('speed').addEventListener('change',e=>{S.speed=Number(e.target.value);});
by('zoom-in').addEventListener('click',()=>view.zoomIn());
by('zoom-out').addEventListener('click',()=>view.zoomOut());
by('recentre').addEventListener('click',()=>{view.reset();if(tracking()) paint();else if(S.R&&!S.R.geom.flat) view.face(S.R.geom.centres[S.home]);});
by('path-meter').value=params.get('meter')==='1'?'1':'0';
by('path-meter').addEventListener('change',paint);
by('path-choice').addEventListener('change',e=>pickPath(Number(e.target.value)));
by('home').addEventListener('change',e=>setHome(Number(e.target.value)));
by('channel').addEventListener('change',e=>{S.channel=Number(e.target.value);paint();});
for(const b of document.querySelectorAll('#views button')) b.addEventListener('click',()=>setView(b.dataset.view));
document.addEventListener('keydown',e=>{
  if(e.target.closest('input,select,textarea,summary') || (e.key===' '&&e.target.closest('button'))) return;
  if(e.key===' '){e.preventDefault();by('play').click();}
  if(e.key==='ArrowRight') by('next').click();
  if(e.key==='ArrowLeft') by('prev').click();
});
CHANNELS.forEach((c,j)=>by('channel').add(new Option(c,j)));
by('channel').value=S.channel;

// Stored experiments, grouped by law; a run folder from this computer opens too.
const select=by('run');
select.addEventListener('change',()=>{if(select.value==='__local'){by('local').click();if(S.R&&!S.R.entry.local) select.value=S.R.entry.id;}else choose(select.value);});
by('local').addEventListener('change',e=>{if(e.target.files.length) open(()=>openLocal(e.target.files));});
const zone=by('stage-canvas');
zone.addEventListener('dragover',e=>e.preventDefault());
zone.addEventListener('drop',e=>{e.preventDefault();if(e.dataTransfer.files.length) open(()=>openLocal(e.dataTransfer.files));});

registry().then(list=>{
  S.list=list;
  for(const law of Object.keys(GROUPS)){
    const group=document.createElement('optgroup');group.label=GROUPS[law];
    for(const e of list.filter(x=>x.law===law)) group.append(new Option(label(e),e.id));
    if(group.children.length) select.append(group);
  }
  select.append(new Option('Replay a run folder from this computer…','__local'));
  const want=params.get('run');
  choose(list.some(e=>e.id===want)?want:(list.find(e=>e.law==='spindle'&&e.level===2)||list[0]).id);
}).catch(e=>message(e.message));
setView(S.view,false);
