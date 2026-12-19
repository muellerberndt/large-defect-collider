// The Collider replay player. Left: the sphere of homes being settled, write by write,
// or what one home has received by its own write, or the decoded 2+1D continuum. Right:
// the instruments of the chosen home and a census of the sphere, with a moving cursor.
import {sphere,distances} from './geometry.js';
import {createSphereView,LOAD_RGB,COLORS,divergingColor,COOL_CSS,WARM_CSS,MID_CSS} from './sphere-view.js';
import {registry,openStored,openLocal,label,LAWS,GROUPS} from './replay.js';
import {instruments,SEAM_COLORS} from './plots.js';
import {harmonics,evaluate,CHANNELS} from './continuum.js';

const by=id=>document.getElementById(id);
const fmt=n=>Number(n).toLocaleString('en-US');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const pct=x=>(100*x).toLocaleString('en-US',{maximumFractionDigits:0})+'%';
const params=new URLSearchParams(location.search);
const VIEWS=['loads','records','continuum'];
const S={list:[],R:null,view:VIEWS.includes(params.get('view'))?params.get('view'):'loads',home:0,t:0,
  playing:false,speed:1,channel:Math.min(3,Math.max(0,Number(params.get('ch'))||0)),dist:null,ecc:0,loading:0,cursor:null};
const SKIN=sphere(4), basisCache=new Map();
const skinValues=new Float64Array(SKIN.homes);

const view=createSphereView(by('sphere'),{onPick:h=>setHome(h)});

function message(text){const box=by('alert');box.hidden=!text;box.textContent=text||'';}
function saveState(){
  if(!S.R) return;
  const q=new URLSearchParams();
  if(!S.R.entry.local) q.set('run',S.R.entry.id);
  if(S.view!=='loads') q.set('view',S.view);
  if(S.home) q.set('home',S.home);
  if(S.channel) q.set('ch',S.channel);
  if(S.t) q.set('t',S.t);
  history.replaceState(null,'',location.pathname+(q.size?'?'+q:''));
}

const lastFrame=()=>S.R?S.R.W:0;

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
  S.view=v;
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
  const {n,P,W,loads}=R, t=Math.min(S.t,W);
  const slider=by('slider');slider.max=W;slider.value=t;
  by('frame').textContent=`write ${fmt(t)} / ${fmt(W)}`;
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
    caption=`A fit of degree ≤ ${R.ell} to the loop reports of this write, which every receiver holds after delivery; an effective 2+1D description, not the state of the law.`+
      (r2!=null?` It accounts for ${pct(r2)} of the spread of this write’s ${CHANNELS[ch]} over the ${fmt(R.geom.corners)} corners; independent noise alone would give about ${pct(R.r2noise)}.`:'')+
      ` A 3+1D holographic decoding is not shown: it is not fully achieved under Spindle.`;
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
      caption=`At its own write <i>v</i>, home ${S.home} holds what every home within <i>v</i> contacts committed, up to as many writes earlier as there are contacts between them. The dark region has not reached it. It seals at write ${fmt(R.seal[S.home])}, when nothing new arrives.`;
    }else{
      const sealed=t>P?R.seal.reduce((k,s)=>k+(s<=t),0):0;
      if(R.entry.kind==='slice'){
        label=`Level ${R.entry.level} slice · ${fmt(n)} homes · after write ${fmt(Math.min(t,P))} of ${fmt(P)}`;
        legend=loadLegend+`<span><i style="background:rgb(${COLORS.unknown});outline:1px solid #34575b"></i>no record of this write</span>`;
        caption=`A disk of homes around observer 0 on the Level ${R.entry.level} sphere, with the load of every home after each write that the slice holds. The slice is not settled.`;
      }else{
        label=t<=P?`Level ${R.entry.level} · ${fmt(n)} homes · after write ${fmt(t)} of ${fmt(P)} · census of the replay`:`Delivery write ${fmt(t)} · loads settled · ${fmt(sealed)} of ${fmt(n)} homes sealed`;
        legend=loadLegend;
        caption=`The load of every home after each write: a census of the replay, which no single observer holds. Strict repairs turn a vacancy and a double into two singles. The repair stops by itself after write ${fmt(P)}; then the versions are delivered and each home seals.`;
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
  by('run-info').innerHTML=`<b>${esc(law)}</b>${e.law?` (${e.law==='spindle'?'reference':'control'})`:''} · Level ${e.level} · seed ${e.seed} · ${fmt(e.homes)} homes · ${fmt(e.writes)} active writes · ${fmt(e.strict)} strict repairs · ${e.settled?'settled':'not settled'} · every home sealed by write ${fmt(R.W)}${files}`+
    (twin?`<br><span class="muted">The same booking under ${LAWS[twin.law]} has the same loads, readings and stop word, record for record; only the hand signs differ.</span> <a href="?run=${encodeURIComponent(twin.id)}" data-run="${esc(twin.id)}">Open it</a>`:'');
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
    S.R=R;
    view.setGeometry(R.geom);
    by('home').max=R.n-1;
    runInfo(R);
    const h=keep?S.home:Math.min(R.n-1,Math.max(0,Number(params.get('home'))||0));
    const t=keep?S.t:Number(params.get('t'));
    S.t=Number.isFinite(t)&&t>=0?Math.min(t,R.W):0;
    if(!R.geom.flat) view.face(R.geom.centres[h].map((x,i)=>x+(i===1?0.35:0)));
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
function stop(){S.playing=false;by('play').textContent='Play';cancelAnimationFrame(raf);raf=0;}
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
  if(S.t>=lastFrame()) S.t=0;
  S.playing=true;by('play').textContent='Pause';lastTick=performance.now();acc=0;raf=requestAnimationFrame(tick);
});
by('prev').addEventListener('click',()=>{stop();S.t=Math.max(0,S.t-1);paint();});
by('next').addEventListener('click',()=>{stop();S.t=Math.min(lastFrame(),S.t+1);paint();});
by('slider').addEventListener('input',e=>{stop();S.t=Number(e.target.value);paint();});
by('speed').addEventListener('change',e=>{S.speed=Number(e.target.value);});
by('zoom-in').addEventListener('click',()=>view.zoomIn());
by('zoom-out').addEventListener('click',()=>view.zoomOut());
by('recentre').addEventListener('click',()=>{view.reset();if(S.R&&!S.R.geom.flat) view.face(S.R.geom.centres[S.home]);});
by('home').addEventListener('change',e=>setHome(Number(e.target.value)));
by('channel').addEventListener('change',e=>{S.channel=Number(e.target.value);paint();});
for(const b of document.querySelectorAll('#views button')) b.addEventListener('click',()=>setView(b.dataset.view));
document.addEventListener('keydown',e=>{
  if(e.target.closest('input,select,textarea')) return;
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
