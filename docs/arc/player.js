// The Collider player for the Unison Arc law. Native screen: the loads of every home after
// each pass, a census of the replay that no single observer holds. Observer records: what
// one named home has received by each of its own versions, one contact per version.
// Field description: the zonal profiles that the receivers fitted from delivered packets.
import {sphere,distances} from './geometry.js';
import {decodeHistory,readNpz} from './records.js';
import {createSphereView,LOAD_RGB,COLORS,fieldColor} from './sphere-view.js';
import {RELEASE,RUN_IDS,DEFAULT_RUN,openRelease,openLocal,releaseManifest} from './runs.js';
import {fieldSection} from './field-plots.js';

const by=id=>document.getElementById(id);
const fmt=n=>Number(n).toLocaleString('en-US');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const params=new URLSearchParams(location.search);
const S={run:null,hist:null,geom:null,mode:params.get('mode')==='observer'?'observer':'screen',home:0,dist:null,ecc:0,
  frame:0,playing:false,speed:1,color:params.get('color')==='rate'?'rate':'loads',field:null,fieldScale:1,tab:params.get('mode')==='observer'?'observer':'pass',loading:0};

const view=createSphereView(by('sphere'),{onPick:h=>{setHome(h);}});

function message(text,kind='alert'){
  const box=by('alert');
  box.hidden=!text;box.className=kind;box.textContent=text||'';
}
function saveState(){
  const q=new URLSearchParams();
  if(S.run?.kind==='release') q.set('run',S.run.id);
  if(S.mode!=='screen') q.set('mode',S.mode);
  if(S.home) q.set('home',S.home);
  if(S.color!=='loads') q.set('color',S.color);
  if(S.frame) q.set('t',S.frame);
  history.replaceState(null,'',location.pathname+(q.size?'?'+q:''));
}

const lastFrame=()=>S.mode==='screen'?S.hist.P:S.hist.P+S.ecc+1;

function setHome(h){
  if(!S.hist) return;
  h=Math.max(0,Math.min(S.hist.n-1,h|0));
  S.home=h;by('home').value=h;
  S.dist=distances(S.geom.neighbors,h);
  S.ecc=Math.max(...S.dist);
  if(S.mode==='observer') S.frame=Math.min(S.frame,lastFrame());
  syncSlider();paint();saveState();
}

function setMode(m){
  S.mode=m;
  for(const b of document.querySelectorAll('#modes button')) b.setAttribute('aria-pressed',String(b.dataset.mode===m));
  if(m==='observer' && S.tab==='pass') S.tab='observer';
  if(m==='screen' && S.tab==='observer') S.tab='pass';
  S.frame=Math.min(S.frame,lastFrame());
  syncSlider();paint();saveState();
}

function syncSlider(){
  const s=by('slider');s.max=lastFrame();s.value=S.frame;
}

// Pass of origin j that home S.home holds at its own version v.
const heldPass=(v,j)=>{const w=v-S.dist[j];return w<0?-1:Math.min(w,S.hist.P);};

function colors(){
  const {n,P,loads}=S.hist, f=new Array(n), d=new Array(n);
  const rate=S.color==='rate'&&S.field;
  const C=S.geom.corners;
  for(let j=0;j<n;j++){
    const t=S.mode==='screen'?S.frame:heldPass(S.frame,j);
    if(t<0){f[j]=COLORS.unknown;d[j]=null;continue;}
    const load=loads[t*n+j];
    if(rate){
      if(t===0){f[j]=COLORS.zero;}
      else{
        const [a,b,c]=S.geom.faces[j], base=(t-1)*C;
        const v=(S.field[(base+a)*4+1]+S.field[(base+b)*4+1]+S.field[(base+c)*4+1])/3;
        f[j]=fieldColor(v,S.fieldScale);
      }
      d[j]=null;
    }else{
      const rgb=LOAD_RGB[load];
      f[j]=[rgb[0]*.5,rgb[1]*.5,rgb[2]*.5];d[j]=rgb;
    }
  }
  return [f,d];
}

function paint(){
  if(!S.hist) return;
  const [f,d]=colors();
  view.setColors(f,d);
  const marks=[{home:S.home,label:'Home '+S.home}];
  const last=S.hist.n-1;
  if(last!==S.home) marks.push({home:last,label:'Home '+last,color:'#ffc57c',below:true});
  view.setMarks(marks);
  by('slider').value=S.frame;
  const {P}=S.hist;
  if(S.mode==='screen'){
    by('frame').textContent=`pass ${S.frame} / ${P}`;
    by('stage-label').textContent=`Level ${S.geom.level} · ${fmt(S.hist.n)} homes · census of the replay`;
  }else{
    const reached=S.dist.reduce((k,x)=>k+(x<=S.frame),0);
    by('frame').textContent=`version ${S.frame} / ${P+S.ecc+1}`;
    by('stage-label').textContent=`Home ${S.home} · own version ${S.frame} · received from ${fmt(reached)} of ${fmt(S.hist.n)} homes`;
  }
  by('legend').innerHTML=S.color==='rate'&&S.field?
    `<span><i style="background:rgb(${COLORS.negative})"></i>rate reading below zero</span><span><i style="background:rgb(${COLORS.positive})"></i>above zero</span><span>log scale</span>${S.mode==='observer'?`<span><i style="background:rgb(${COLORS.unknown});outline:1px solid #34575b"></i>not yet received</span>`:''}`:
    `<span><i style="background:rgb(${COLORS.vacant})"></i>vacancy</span><span><i style="background:rgb(${COLORS.single})"></i>single</span><span><i style="background:rgb(${COLORS.double})"></i>double</span>${S.mode==='observer'?`<span><i style="background:rgb(${COLORS.unknown});outline:1px solid #34575b"></i>not yet received</span>`:''}`;
  detail();
  saveState();
}

const metric=(k,v,cls='')=>`<div><dt>${k}</dt><dd class="${cls}">${v}</dd></div>`;
function sparkline(){
  const {census,P}=S.hist, w=320, h=70;
  const mixed=census.map(c=>Math.min(c[0],c[2]));
  const max=Math.max(1,...mixed);
  const x=t=>4+(w-8)*t/Math.max(1,P), y=v=>h-6-(h-14)*v/max;
  const path=mixed.map((v,t)=>`${t?'L':'M'}${x(t).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const cur=S.mode==='screen'?S.frame:null;
  return `<svg class="plot" viewBox="0 0 ${w} ${h}" role="img" aria-label="Pairs of vacancy and double left after each pass">
    <path d="${path}" fill="none" stroke="#80e7ee" stroke-width="1.4"/>
    ${cur!=null?`<line x1="${x(Math.min(cur,P))}" x2="${x(Math.min(cur,P))}" y1="4" y2="${h-4}" stroke="#ffc57c" stroke-width="1"/>`:''}
    <text x="${w-6}" y="12" text-anchor="end">vacancy and double pairs left · start ${fmt(max)}</text></svg>`;
}

function detail(){
  const {P,n,census,strict,exchanges}=S.hist, out=by('detail');
  for(const b of document.querySelectorAll('#tabs button')) b.setAttribute('aria-pressed',String(b.dataset.tab===S.tab));
  if(S.tab==='pass'){
    const t=Math.min(S.frame,P), c=census[t];
    const done=strict.slice(1,t+1).reduce((a,b)=>a+b,0);
    const flag=S.run.home.stop_flags[t];
    out.innerHTML=`<p class="kicker">${t?`Pass ${t} of ${P}`:'Opening'}</p>
      <h3>${flag===3?'A vacancy and a double remain: repair continues':'Settled: no vacancy and double remain together'}</h3>
      <dl class="metrics">${metric('Vacancies',fmt(c[0]))}${metric('Singles',fmt(c[1]))}${metric('Doubles',fmt(c[2]),'warm')}${metric('Strict repairs so far',fmt(done))}${metric('Exchanges this pass',fmt(t?exchanges[t]:0))}</dl>
      ${sparkline()}
      <p class="note">Each pass, every seam takes two noisy readings of the same difference of its corner memories. The two homes even out their loads; an odd unit goes to the side with the higher reading. The contrast of the two readings is pure noise, so each allocation is a fair coin. A strict repair turns a vacancy and a double into two singles. The homes agree by neighbour-to-neighbour flooding whether a vacancy and a double are left anywhere, and stop together.</p>
      <p class="note">This view is a census over every home. No single observer holds it: switch to <b>Observer records</b> for what one home has received.</p>`;
  }else if(S.tab==='observer'){
    const v=S.mode==='observer'?S.frame:null;
    const reached=v==null?null:S.dist.reduce((k,x)=>k+(x<=v),0);
    const seal=P+S.ecc+1;
    const rec=S.run.result?.receipts, last=n-1;
    const receipt=rec?(S.home===rec.first?.receiver?rec.first:S.home===rec.last?.receiver?rec.last:null):null;
    out.innerHTML=`<p class="kicker">Home ${S.home} · its own records</p>
      <h3>${v==null?'Pick a home, then play its versions':v>=seal?'Sealed: every home’s stop version has arrived':`Version ${v}: a ball of ${fmt(Math.min(v,S.ecc))} contacts`}</h3>
      <dl class="metrics">${metric('Own versions to seal',fmt(seal))}${metric('Farthest home',fmt(S.ecc)+' <small>contacts</small>')}${v==null?'':metric('Homes received',fmt(reached)+' <small>of '+fmt(n)+'</small>')}${metric('Last repair pass',fmt(P),'warm')}</dl>
      <p class="note">A version of home <i>j</i> reaches home ${S.home} exactly <i>d</i> versions after it was written, where <i>d</i> is the number of contacts between them. So at its version <i>v</i> this home holds the history of every home within <i>v</i> contacts: its journal is a ball, and the edge of the ball is its light cone. It seals at the last repair pass plus its farthest distance plus one.</p>
      ${receipt?`<h3>Receipt at the seal</h3><table><tbody>
        <tr><th>Receiver</th><td class="num">${receipt.receiver}</td></tr>
        <tr><th>Last repair received</th><td class="num">${receipt.last_repair}</td></tr>
        <tr><th>Last receipt · seal</th><td class="num">${receipt.last_receipt} · ${receipt.seal}</td></tr>
        <tr><th>Active history SHA-256</th><td class="hash">${receipt.active_sha256}</td></tr></tbody></table>
        ${rec.first&&rec.last?`<p class="${rec.first.active_sha256===rec.last.active_sha256?'match':'warning'}">${rec.first.active_sha256===rec.last.active_sha256?`Home ${rec.first.receiver} and home ${rec.last.receiver} reconstruct the same active history from different arrival records.`:'The two receivers disagree.'}</p>`:''}`:
        rec?`<p class="note">The published receipts are those of home ${rec.first?.receiver} and home ${rec.last?.receiver}. <button type="button" id="pick-first">Home ${rec.first?.receiver}</button> <button type="button" id="pick-last">Home ${rec.last?.receiver}</button></p>`:''}`;
    by('pick-first')?.addEventListener('click',()=>setHome(rec.first.receiver));
    by('pick-last')?.addEventListener('click',()=>setHome(rec.last.receiver));
  }else{
    const r=S.run, h=r.home;
    const files=(r.files||[]).map(f=>`<tr><td>${f.url?`<a href="${f.url}">${esc(f.name)}</a>`:esc(f.name)}</td><td class="num">${f.bytes?fmt(f.bytes):''}</td><td class="hash">${f.sha256||''}${r.checks?.[f.name]===true?' <span class="tag ok">verified</span>':r.checks?.[f.name]===false?' <span class="tag warm">mismatch</span>':''}</td></tr>`).join('');
    out.innerHTML=`<p class="kicker">${esc(r.kind==='release'?'Release '+RELEASE.id:'Local replay')}</p>
      <h3>Level ${h.level} · seed ${h.seed}</h3>
      <dl class="metrics">${metric('Homes',fmt(n))}${metric('Passes',fmt(P))}${metric('Strict repairs',fmt(h.strict_repairs))}${metric('Schedules compared',fmt(h.schedules_checked))}</dl>
      <table><tbody>
        <tr><th>Law</th><td><a href="${RELEASE.law}">Unison Arc</a></td></tr>
        ${r.manifest?.detector?`<tr><th>Preparation</th><td style="white-space:normal">${esc(r.manifest.detector)}</td></tr>`:''}
        ${r.kind==='release'?`<tr><th>Kernel</th><td class="hash">${RELEASE.kernel}</td></tr>`:''}
        <tr><th>Comparison stream</th><td class="hash">${h.records_sha256} <span class="tag ok">verified</span></td></tr>
      </tbody></table>
      ${files?`<h3>Files</h3><div class="scroll"><table><thead><tr><th>File</th><th class="num">Bytes</th><th>SHA-256</th></tr></thead><tbody>${files}</tbody></table></div>`:''}
      <p class="note">Repeat this run with the command line: <code class="mono">node tools/arc.mjs run ${h.level} ${h.seed}${r.manifest?.detector?.includes('impulse')?' --pulse 1,home,262144':''}</code>.</p>`;
  }
}

async function loadField(){
  if(!S.run?.passArchive){S.field=null;return;}
  const mb=(S.run.passBytes||0)/1e6;
  by('color-note').textContent=`Reading the meter archive (${mb.toFixed(1)} MB)…`;
  try{
    const arrays=await readNpz(await S.run.passArchive());
    S.field=arrays.rate.data;
    let max=0;
    for(let k=1;k<S.field.length;k+=4){const a=Math.abs(S.field[k]);if(a>max)max=a;}
    S.fieldScale=Math.log1p(max)||1;
    by('color-note').textContent='';
  }catch(e){S.field=null;S.color='loads';by('color').value='loads';by('color-note').textContent=e.message;}
}

async function setColor(c){
  S.color=c;
  if(c==='rate'&&!S.field){
    if(!S.run.passArchive){by('color-note').textContent='This replay has no pass.npz.';S.color='loads';by('color').value='loads';}
    else if((S.run.passBytes||0)>60e6){by('color-note').textContent=`The meter archive of this run is ${(S.run.passBytes/1e6).toFixed(0)} MB. Read it with the command line.`;S.color='loads';by('color').value='loads';}
    else await loadField();
  }
  paint();
}

async function open(source){
  const token=++S.loading;
  stop();
  message('');
  by('status').textContent='Reading the records…';
  try{
    const run=await source();
    if(token!==S.loading) return;
    const hist=await decodeHistory(run.home);
    if(token!==S.loading) return;
    S.run=run;S.hist=hist;S.field=null;
    S.geom=sphere(run.home.level);
    view.setGeometry(S.geom);
    const t=Number(params.get('t'));
    S.home=Math.min(hist.n-1,Math.max(0,Number(params.get('home'))||0));
    by('home').max=hist.n-1;
    S.dist=distances(S.geom.neighbors,S.home);S.ecc=Math.max(...S.dist);
    S.frame=Number.isFinite(t)&&t>=0?Math.min(t,lastFrame()):0;
    view.face(S.geom.centres[0].map((x,i)=>x+(i===1?0.35:0)));
    by('home').value=S.home;
    by('status').textContent=run.kind==='release'?`${run.id} · release ${RELEASE.id}`:run.id;
    by('run').value=run.kind==='release'?run.id:'';
    if(S.color==='rate') await setColor('rate');
    syncSlider();paint();
    by('field-section').innerHTML=fieldSection(run);
  }catch(e){
    if(token===S.loading){message(e.message);by('status').textContent='';}
  }
}

// Transport
let raf=0,lastTick=0,acc=0;
function stop(){S.playing=false;by('play').textContent='Play';cancelAnimationFrame(raf);raf=0;}
function tick(now){
  if(!S.playing) return;
  const fps=8*S.speed;
  acc+=Math.min(.25,(now-lastTick)/1000)*fps;lastTick=now;
  if(acc>=1){
    const step=Math.floor(acc);acc-=step;
    S.frame=Math.min(lastFrame(),S.frame+step);
    paint();
    if(S.frame>=lastFrame()){stop();return;}
  }
  raf=requestAnimationFrame(tick);
}
by('play').addEventListener('click',()=>{
  if(!S.hist) return;
  if(S.playing){stop();return;}
  if(S.frame>=lastFrame()) S.frame=0;
  S.playing=true;by('play').textContent='Pause';lastTick=performance.now();acc=0;raf=requestAnimationFrame(tick);
});
by('prev').addEventListener('click',()=>{stop();S.frame=Math.max(0,S.frame-1);paint();});
by('next').addEventListener('click',()=>{stop();S.frame=Math.min(lastFrame(),S.frame+1);paint();});
by('slider').addEventListener('input',e=>{stop();S.frame=Number(e.target.value);paint();});
by('speed').addEventListener('change',e=>{S.speed=Number(e.target.value);});
by('zoom-in').addEventListener('click',()=>view.zoomIn());
by('zoom-out').addEventListener('click',()=>view.zoomOut());
by('recentre').addEventListener('click',()=>{view.reset();view.face(S.geom.centres[S.home]);});
by('color').addEventListener('change',e=>setColor(e.target.value));
by('home').addEventListener('change',e=>setHome(Number(e.target.value)));
for(const b of document.querySelectorAll('#modes button')) b.addEventListener('click',()=>setMode(b.dataset.mode));
for(const b of document.querySelectorAll('#tabs button')) b.addEventListener('click',()=>{S.tab=b.dataset.tab;detail();});
document.addEventListener('keydown',e=>{
  if(e.target.closest('input,select,textarea')) return;
  if(e.key===' '){e.preventDefault();by('play').click();}
  if(e.key==='ArrowRight') by('next').click();
  if(e.key==='ArrowLeft') by('prev').click();
});

// Runs
const select=by('run');
for(const id of RUN_IDS){
  const [L,seed]=id.slice(1).split('-');
  select.add(new Option(`Level ${L} · ${(20*4**L).toLocaleString('en-US')} homes · seed ${seed}`,id));
}
select.add(new Option('Replay from this computer…',''));
select.addEventListener('change',()=>{
  if(select.value) open(()=>openRelease(select.value));
  else by('local').click();
});
by('local').addEventListener('change',e=>{if(e.target.files.length) open(()=>openLocal(e.target.files));});
const zone=by('stage-canvas');
zone.addEventListener('dragover',e=>{e.preventDefault();});
zone.addEventListener('drop',e=>{e.preventDefault();if(e.dataTransfer.files.length) open(()=>openLocal(e.dataTransfer.files));});

for(const b of document.querySelectorAll('#modes button')) b.setAttribute('aria-pressed',String(b.dataset.mode===S.mode));
by('color').value=S.color;
open(()=>openRelease(RUN_IDS.includes(params.get('run'))?params.get('run'):DEFAULT_RUN));
releaseManifest().then(({verified})=>{by('release-check').textContent=verified?`Release manifest SHA-256 verified · ${RELEASE.manifest_sha256.slice(0,16)}…`:'The release manifest does not match its published SHA-256.';}).catch(()=>{});
