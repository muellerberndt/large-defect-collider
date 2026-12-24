// The player of the Large Defect Collider, for Janus v1, the repair law.
//
// Left: the screen of homes as the repair proceeds. Every home writes three replies (its
// versions 1 to 3), seals them (version 4) and then collects the seals of the homes around
// it, one contact farther per version. The slider is that version, taken by every home at
// once: one legal order of the law's moves. Every legal order leaves the same records.
//
// Right: what one named observer reads from the seals that have reached it. The experiment
// chooses the reading.
//   causal set    every event the observer reconstructs from the seals it holds, with the
//                 arrows; the part that precedes its record grows with its version.
//   curved fit    the order witness of the law on that causal set: every pair of events by
//                 its gap of versions and its distance along the tubes, on either side of the cone.
//   a field       the reading of every home whose seal the observer holds: two vectors, two
//                 sums or one sum, with the corners the reading turns around. A seal from d
//                 contacts away is d versions old, so the field grows outward from the
//                 observer and each home shows the newest version the observer can work out.
//   growth        the seals the observer holds and the events in the past of its record.
//   a pair        the projected field with every home at one version, opened where one + and
//                 one − winding remain; on 20 homes with the two loops of the law's pair reader.
//                 How long a corner keeps its turn, and one corner marked by the homes around
//                 it (corner=101,103,... in the link).
//   odds          every second and third reply among the pages the observer holds, by the angle
//                 between the port asked and the direction the author had kept: the share of
//                 requests reversed, beside the law's (1 − cos θ)/2 and the values for poles of
//                 equal weight; the returns of a repeated question and the words of two turns.
//   entropy       three pages whose questions an experimenter fixes, on 20 homes with seed 321:
//                 their signs in the run shown and which of them the observer's record fixes at
//                 its version; over every setting of their three private poles, the entropy of a
//                 summary and its openness, the mean log number of words that fit one value of it.
//   angles        every home asked the questions a, a and b of one pair, on 20 homes with seed
//                 321: the mark the observer reads from each seal it holds, 1 where the author's
//                 three pairs of signs are all different; over every setting of the three
//                 private poles, the cosine of the two questions from the probability of the mark.
//   survey        four pages of homes 0 and 1 on 20 homes with seed 321, their requests fixed by
//                 an experimenter: their signs in the run shown and which of them the observer's
//                 records hold at its version; over every preparation, the means of the products
//                 of their decisions; and the law's audit of a family of distributions of the two
//                 later replies: its Fisher metric, its scalar curvature and a local ceiling.
//   returns       three pages of home 0 on 20 homes with seed 321, its first and last question
//                 fixed by an experimenter: their signs in the run shown and how many of them the
//                 observer's records hold at its version; over every preparation, how often the
//                 last decision differs from the first where the two questions are the same, and
//                 the entropy change of the two-page and of the three-page record that those two
//                 returns predict, beside the change worked out from the record.
//   records       the observer's own sums and counts, version by version.
//
// Screens of 20 and 80 homes are settled in this page by the kernel (kernel/janus.js), for
// any seed, any observer and the prepared inputs of the law's pair, entropy, angle, survey and
// return records. The readers of the law (kernel/janus-readers.js, through views.js) work on that run. Larger
// screens are replays written by tools/replay/export_janus.py from run folders of the kernel.
// The fields are computed here from the pages by kernel/janus-fields.js.
import {readNpz} from './npz.js?v=10';
import {trace, curves} from './plots.js?v=11';
import {contactRows, corners as screenCorners, readerSteps, windings, entry, vectors, turnRuns, TURN_CONTROL, cornerOf, cornerTurns, TICK,
  oddsByVersion, oddsCounts, oddsTable, ODDS_LAW, ODDS_EQUAL} from '../kernel/janus-fields.js?v=11';

const by=id=>document.getElementById(id);
const fmt=n=>Number(n).toLocaleString('en-US');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const sign=v=>v>0?'+':'−';
const signed=v=>(v<0?'−':'')+fmt(Math.abs(v));
const net=v=>v>0?`+${v}`:v<0?`−${-v}`:'0';
const cap=s=>s[0].toUpperCase()+s.slice(1);
const params=new URLSearchParams(location.search);
const pick=(key,list,fallback)=>list.includes(params.get(key))?params.get(key):fallback;
const KINDS=['order','fit','projected','sums','decisions','growth','pair','odds','words','entropy','angles','survey','returns','records'], FIELDS=['projected','sums','decisions'], LAW_KINDS=['order','fit','growth','words'];
const SLICES=['arriving','version'], LEFT=['decisions','arrival','held'];
// corner=h1,h2,...: the homes around one corner of the screen, in any order. [] where the text names no homes.
function cornerAsked(){
  const text=params.get('corner');
  if(text===null) return null;
  const list=text.split(',').map(s=>s.trim());
  return list.length>2&&list.every(s=>/^\d+$/.test(s))?list.map(Number):[];
}
const KIND_TEXT={order:'Causal set of the observer',fit:'Curved 3+1D fit to the causal set',projected:'Gauge-projected two-sign field',sums:'Two-sign field (X, Y)',decisions:'Decision field U',
  growth:'Region the observer has surveyed',pair:'Pair of windings in the field',odds:'Odds of a reply',words:'Bit words of the observer\'s past',
  entropy:'Entropy and openness of a summary',angles:'Angle between two questions',survey:'Statistical area from later replies',returns:'Entropy change from two returns',records:'Records of the observer'};
const SLICE_TEXT={arriving:'As their seals arrive',version:'All at one version'};
const LEFT_TEXT={decisions:'Decisions of each home',arrival:'Arrival at the observer',held:'Seals each home holds'};
// want: the experiment asked for. view, field and pair: what the right panel shows for this replay.
const S={list:[],T:null,R:null,want:pick('view',KINDS,'projected'),view:'field',field:'projected',pair:false,layout:pick('layout',['screen','history'],'screen'),
  slice:pick('homes',SLICES,'arriving'),pairSlice:pick('homes',SLICES,'version'),left:pick('left',LEFT,'decisions'),t:0,playing:false,speed:1,loading:0,cursor:null,pick:-1,
  corner:cornerAsked()};
const kindNow=()=>S.view==='field'?(S.pair?'pair':S.field):S.view;
// the pair is read with every home at one version unless the other slice is chosen
const sliceNow=()=>S.pair?S.pairSlice:S.slice;
const cam={rot:[1,0,0,0,1,0,0,0,1],yaw:-.55,pitch:.5,zoom:1,pan:[0,0]};

const UNKNOWN=[17,36,40], FRESH=[197,255,255], PART=[60,120,128], EARLY=[63,209,177], LATE=[141,152,201], QUIET=[40,66,70];
const SUM_RGB=[[78,160,236],[62,116,166],[166,116,62],[240,160,80]];   // from every decision a difference to every decision an agreement
const SUM_TEXT=['three differences','two differences','one difference','three agreements'];
const PLUS='#ffd9a0', MINUS='#9fd0ff';
const css=c=>`rgb(${c[0]|0},${c[1]|0},${c[2]|0})`;
const mix=(a,b,x)=>[a[0]+(b[0]-a[0])*x,a[1]+(b[1]-a[1])*x,a[2]+(b[2]-a[2])*x];
// a share of agreements, 0 to 1, on the four colours above
function ramp(x){const k=Math.min(2,Math.floor(3*x)), f=3*x-k;return mix(SUM_RGB[k],SUM_RGB[k+1],f);}
// A direction as a colour, dimmed where the reading is small.
function phase(theta,mag,out){
  const k=.1+.9*Math.min(1,mag)**.8;
  out[0]=(40+215*(.5+.5*Math.cos(theta)))*k;out[1]=(40+215*(.5+.5*Math.cos(theta-2.0944)))*k;out[2]=(40+215*(.5+.5*Math.cos(theta+2.0944)))*k;
  return out;
}
const WHEEL=`linear-gradient(90deg,${Array.from({length:13},(_,k)=>css(phase(k*Math.PI/6,1,[])))})`;

// ---- the screen: cell c of level L, found by descending the four children of each triangle
const unit=v=>{const n=Math.hypot(v[0],v[1],v[2])||1;return [v[0]/n,v[1]/n,v[2]/n];};
function cellCorners(c,L,flat,T){
  let a,b,d;
  if(flat){a=[0,0,0];b=[1,0,0];d=[.5,Math.sqrt(3)/2,0];}
  else{const f=T.faces[Math.floor(c/4**L)];a=T.base_points[f[0]];b=T.base_points[f[1]];d=T.base_points[f[2]];}
  const mid=flat?(p,q)=>[(p[0]+q[0])/2,(p[1]+q[1])/2,0]:(p,q)=>unit([p[0]+q[0],p[1]+q[1],p[2]+q[2]]);
  for(let l=L-1;l>=0;l--){
    const k=Math.floor(c/4**l)%4, x=mid(a,b), y=mid(b,d), z=mid(d,a);
    if(k===0){b=x;d=z;}else if(k===1){a=b;b=y;d=x;}else if(k===2){a=d;b=z;d=y;}else{a=x;b=y;d=z;}
  }
  return [a,b,d];
}
const centroid=(p,flat)=>{const m=[(p[0][0]+p[1][0]+p[2][0])/3,(p[0][1]+p[1][1]+p[2][1])/3,(p[0][2]+p[1][2]+p[2][2])/3];return flat?m:unit(m);};
function distances(rows,from){
  const n=rows.length/3, d=new Int32Array(n).fill(-1), q=new Int32Array(n);
  let head=0,tail=0;
  d[from]=0;q[tail++]=from;
  while(head<tail){const h=q[head++];for(let k=0;k<3;k++){const j=rows[3*h+k];if(j>=0&&d[j]<0){d[j]=d[h]+1;q[tail++]=j;}}}
  return d;
}
const base=()=>({across:S.T.base_across,back:S.T.base_back});

// ---- reading a replay
const cache=new Map();
function fetchOnce(url,kind){
  if(!cache.has(url)) cache.set(url,fetch(url).then(r=>{
    if(!r.ok) throw Error(`Could not read ${url.split('/').pop()} (${r.status}).`);
    return kind==='json'?r.json():r.arrayBuffer();
  }).catch(e=>{cache.delete(url);throw e;}));
  return cache.get(url);
}

// buf: the .npz of a stored replay, or the arrays of a run settled in this page
async function openReplay(item,meta,buf){
  if(!meta) [meta,buf]=await Promise.all([fetchOnce(`data/janus/${item.id}.json`,'json'),fetchOnce(`data/janus/${item.id}.npz`)]);
  const z=buf instanceof ArrayBuffer?await readNpz(buf):buf, T=S.T, m=meta.mesh, n=m.cells, flat=m.flat, W=meta.last_version;
  const cell=z.cell?z.cell.data:null, every=!!z.version;
  const first=every?z.version.data:z.first.data, last=every?z.version.data:z.last.data, pages=every?z.pages.data:null;
  // where the observer sits, from its own home at the full depth of the screen
  const depth=meta.kind==='slice'?meta.depth:meta.level;
  const here=centroid(cellCorners(meta.observer.local,depth,flat,T),flat);
  const own=Math.floor(meta.observer.local/4**m.shift);
  // tangent frame at the observer, for the chart of the 2+1D drawing
  const up=Math.abs(here[1])<.9?[0,1,0]:[1,0,0];
  const e1=unit([up[1]*here[2]-up[2]*here[1],up[2]*here[0]-up[0]*here[2],up[0]*here[1]-up[1]*here[0]]);
  const e2=[here[1]*e1[2]-here[2]*e1[1],here[2]*e1[0]-here[0]*e1[2],here[0]*e1[1]-here[1]*e1[0]];
  const P=new Float32Array(9*n), Q=new Float32Array(6*n), far=new Uint8Array(n);
  let reach=1e-9, ownRow=-1;
  for(let i=0;i<n;i++){
    const c=cell?cell[i]:i, p=cellCorners(c,m.level,flat,T);
    if(c===own) ownRow=i;
    let hi=0;
    for(let k=0;k<3;k++){
      if(flat){
        const x=p[k][0]-here[0], y=p[k][1]-here[1];
        P[9*i+3*k]=x;P[9*i+3*k+1]=y;Q[6*i+2*k]=x;Q[6*i+2*k+1]=y;
        reach=Math.max(reach,Math.hypot(x,y));
      }else{
        P.set(p[k],9*i+3*k);
        const dot=Math.max(-1,Math.min(1,p[k][0]*here[0]+p[k][1]*here[1]+p[k][2]*here[2])), th=Math.acos(dot);
        const tx=p[k][0]-dot*here[0], ty=p[k][1]-dot*here[1], tz=p[k][2]-dot*here[2], len=Math.hypot(tx,ty,tz)||1;
        Q[6*i+2*k]=th/Math.PI*(tx*e1[0]+ty*e1[1]+tz*e1[2])/len;
        Q[6*i+2*k+1]=th/Math.PI*(tx*e2[0]+ty*e2[1]+tz*e2[2])/len;
        hi=Math.max(hi,th);
      }
    }
    // a cell that wraps the point opposite the observer has no place on the flat chart
    if(!flat&&hi>.9*Math.PI){
      const span=Math.max(Math.hypot(Q[6*i]-Q[6*i+2],Q[6*i+1]-Q[6*i+3]),Math.hypot(Q[6*i]-Q[6*i+4],Q[6*i+1]-Q[6*i+5]));
      if(span>.5) far[i]=1;
    }
  }
  if(flat){for(let k=0;k<P.length;k++) P[k]/=reach;for(let k=0;k<Q.length;k++) Q[k]/=reach;}
  // the observer's own series, by version 0..W
  const s=meta.series, held=new Float64Array(W+1), ring=new Float64Array(W+1), inc=new Float64Array(W+1), total=new Float64Array(W+1),
    likely=new Float64Array(W+1).fill(NaN), split=new Float64Array(W+1).fill(NaN);
  let h=0,u=0,dis=0;
  for(let v=4;v<=W;v++){
    const k=v-4;
    h+=s.seals[k];u+=s.sum[k];dis+=s.disagreements[k];
    held[v]=h;ring[v]=s.seals[k];inc[v]=s.sum[k];total[v]=u;
    if(s.comparison[k][0]) likely[v]=s.comparison[k][1]/s.comparison[k][0];
    split[v]=dis/(3*h);
  }
  return {item,meta,n,W,flat,every,cell,first,last,pages,P,Q,far,ownRow,here,held,ring,inc,total,likely,split,field:null,run:null,law:null,loops:undefined,opening:true};
}

// ---- screens the kernel settles in this page, and the readers of the law on them
// A whole sphere of 20 or 80 homes: the law is specified there, and its readers apply.
const liveable=e=>e.kind==='sphere'&&e.settled&&e.mesh.complete&&e.mesh.shift===0&&e.level<=1;
const LIVE_KEY={'sphere/0/all':0,'sphere/1/all':1};
const LIVE_SEEDS=[[321,881,1044,20261224],[321,881,2012,20261224]];
// the prepared inputs offered for a screen and seed (the same list as in views.js)
const SURVEY_INPUTS=['survey00','survey01','survey10','survey11'];
const RETURN_INPUTS=['returns00','returns11','returns55','returns10','returns15'];
const inputsOf=(level,seed)=>level===0&&String(seed)==='1044'?['seed','pole']:level===0&&String(seed)==='321'?['seed','entropy','angles0','angles1',...SURVEY_INPUTS,...RETURN_INPUTS]:['seed'];
const INPUT_TEXT={seed:'As the seed draws it',pole:'Opposite pole at home 2, slot 3',entropy:'Fixed questions at homes 0 and 1',
  angles0:'Two questions per home, block 0',angles1:'Two questions per home, block 1',
  ...Object.fromEntries(SURVEY_INPUTS.map(k=>[k,`Second replies asked ${k.at(-2)} and ${k.at(-1)}`])),
  ...Object.fromEntries(RETURN_INPUTS.map(k=>[k,`Home 0 asked ${k.at(-2)} first and ${k.at(-1)} last`]))};
// The entropy experiment has one record: 20 homes with seed 321, where an experimenter fixes
// the questions of three pages. isStudy: the run on the screen is that preparation.
const isStudy=m=>!!m.live&&m.level===0&&String(m.seed)==='321'&&m.input==='entropy';
// where it opens from another screen: the observer of a whole screen of 20 homes is kept
const studyCase=R=>({level:0,seed:'321',observer:R&&R.n===20&&R.meta.kind==='sphere'&&R.meta.mesh.complete?R.meta.observer.local:1,input:'entropy'});
const studyLink=R=>`?screen=20&seed=321&obs=${studyCase(R).observer}&view=entropy`;
// The angle experiment has one record as well: the same screen and seed, where an experimenter
// gives every home the questions a, a and b of one pair and all homes one setting of the three
// poles. Its 40 pairs make two blocks of 20 homes, and each block is a prepared input.
// isAngles: the run on the screen is the preparation of a block which the player shows.
const ANGLE_INPUTS=['angles0','angles1'];
const isAngles=m=>!!m.live&&m.level===0&&String(m.seed)==='321'&&ANGLE_INPUTS.includes(m.input);
// where it opens from another screen: block 0, read by the observer of a whole screen of 20
// homes, or by home 19, whose last book the reader of the law takes
const anglesCase=R=>({level:0,seed:'321',observer:R&&R.n===20&&R.meta.kind==='sphere'&&R.meta.mesh.complete?R.meta.observer.local:19,input:ANGLE_INPUTS[0]});
const anglesLink=R=>`?screen=20&seed=321&obs=${anglesCase(R).observer}&view=angles`;
// The survey has one record too: the same screen and seed, where an experimenter fixes the
// directions homes 0 and 1 open on, the requests of their first two replies and the poles of
// the first. Its four settings, the requests of the two second replies, are prepared inputs.
// isSurvey: the run on the screen is the preparation of a setting which the player shows.
const isSurvey=m=>!!m.live&&m.level===0&&String(m.seed)==='321'&&SURVEY_INPUTS.includes(m.input);
// where it opens from another screen: both second replies asked 0, read by the observer of a
// whole screen of 20 homes, or by home 4, the first receiver of the law's record
const surveyCase=R=>({level:0,seed:'321',observer:R&&R.n===20&&R.meta.kind==='sphere'&&R.meta.mesh.complete?R.meta.observer.local:4,input:SURVEY_INPUTS[0]});
const surveyLink=R=>`?screen=20&seed=321&obs=${surveyCase(R).observer}&view=survey`;
// The experiment on two returns has one record as well: the same screen and seed, where an
// experimenter gives home 0 one port as the direction it opens on, as its first question and
// as the pole of its first reply, and a port as its last question. Its five pairs of a first
// and a last question are prepared inputs.
// isReturns: the run on the screen is the preparation of one of them which the player shows.
const isReturns=m=>!!m.live&&m.level===0&&String(m.seed)==='321'&&RETURN_INPUTS.includes(m.input);
// where it opens from another screen: the questions 1 and 0, the first comparison of the law's
// note, read by the observer of a whole screen of 20 homes, or by home 5, the first receiver
// of the law's record
const RETURN_FIRST='returns10';
const returnsCase=R=>({level:0,seed:'321',observer:R&&R.n===20&&R.meta.kind==='sphere'&&R.meta.mesh.complete?R.meta.observer.local:5,input:RETURN_FIRST});
const returnsLink=R=>`?screen=20&seed=321&obs=${returnsCase(R).observer}&view=returns`;
// the input a screen and seed open with where the link or the chooser names none: the entropy,
// the angle and the survey experiment and the experiment on two returns open their own
// preparation, every other experiment the seeded input
const defaultInput=(level,seed,kind=S.want)=>kind==='entropy'&&inputsOf(level,seed).includes('entropy')?'entropy'
  :kind==='angles'&&inputsOf(level,seed).includes(ANGLE_INPUTS[0])?ANGLE_INPUTS[0]
  :kind==='survey'&&inputsOf(level,seed).includes(SURVEY_INPUTS[0])?SURVEY_INPUTS[0]
  :kind==='returns'&&inputsOf(level,seed).includes(RETURN_FIRST)?RETURN_FIRST:'seed';
// the named cases of the pair experiment
const CASES=[{id:'80',text:'80 homes · seed 20261224',level:1,seed:'20261224',observer:79,input:'seed'},
  {id:'1044',text:'20 homes · seed 1044',level:0,seed:'1044',observer:0,input:'seed'},
  {id:'1044-pole',text:'20 homes · seed 1044 · control',level:0,seed:'1044',observer:0,input:'pole'}];
const caseOf=m=>liveable(m)?CASES.find(c=>c.level===m.level&&c.seed===String(m.seed)&&c.input===(m.input||'seed')):undefined;
let V=null, viewsLoading=null;
const loadViews=()=>viewsLoading||(viewsLoading=import('./views.js?v=14').then(m=>{V=m;return m;}));
const pause=ms=>new Promise(r=>setTimeout(r,ms));
// The run of a whole small sphere. A stored replay has to equal the run the kernel makes here.
function runOf(R){
  if(R.run) return R.run;
  const m=R.meta, L=V.live({level:m.level,seed:m.seed,observer:m.observer.local,input:m.input||'seed'}), a=L.arrays;
  let same=a.version.data.length===R.n;
  for(let i=0;same&&i<R.n;i++) same=a.version.data[i]===R.first[i];
  for(let i=0;same&&i<3*R.n;i++) same=a.pages.data[i]===R.pages[i];
  if(!same) throw Error('The stored replay differs from the run the kernel makes here.');
  return R.run=L.run;
}
// the causal set the observer reconstructs and the order witness on it, worked out once per replay
function lawOf(R){
  if(R.law) return R.law;
  const L=R.law={state:'building'};
  (async()=>{
    try{
      await loadViews();await pause(30);
      Object.assign(L,V.reconstruct(runOf(R),R.meta.observer.local));
      V.fit(L);
      L.state='ready';
    }catch(e){L.state='failed';L.error=e.message;}
    if(S.R===R){S.cursor=instruments(R);paintAll();}
  })();
  return L;
}
const lawReady=R=>R.law?.state==='ready';
// the two loops of the law's pair reader, on 20 homes
function loopsOf(R){
  if(R.loops!==undefined) return R.loops;
  R.loops=null;
  if(R.n!==20||!liveable(R.meta)) return null;
  (async()=>{
    try{await loadViews();R.loops=V.loopReadings(runOf(R));}catch(e){R.loops=null;}
    if(S.R===R&&R.loops){S.cursor=instruments(R);paintAll();}
  })();
  return null;
}

// ---- entropy and openness of a summary of three pages
// What does not depend on the run on the screen, worked out once for the page: the words of
// every preparation from the inputs of the two authors, and which of the three pages the
// record of each home fixes at each of its versions (views.js).
const ENTROPY={state:'idle'};
// With no version asked for, the view opens at the first version at which the records of the
// observer fix all three pages; at its seal, version 4, until the labels are worked out.
const studyStart=R=>ENTROPY.state==='ready'?ENTROPY.masks[R.meta.observer.local].indexOf('ABC')+1||4:4;
function entropyOf(){
  if(ENTROPY.state!=='idle') return ENTROPY;
  ENTROPY.state='building';
  (async()=>{
    try{
      await loadViews();await pause(30);
      Object.assign(ENTROPY,V.entropyStudy());
      ENTROPY.state='ready';
    }catch(e){ENTROPY.state='failed';ENTROPY.error=e.message;}
    const R=S.R;
    if(!R||S.view!=='entropy') return;
    if(R.opening&&isStudy(R.meta)&&S.t===4&&!S.playing) S.t=studyStart(R);
    S.cursor=instruments(R);paintAll();
  })();
  return ENTROPY;
}
// the three pages of the run on the screen, where it is the preparation of the record
function pagesOf(R){
  if(R.entropy===undefined){
    try{R.entropy=V.entropyRun(runOf(R));}catch(e){R.entropy={why:e.message};}
  }
  return R.entropy;
}

// ---- the angle between two questions, read from one mark
// What does not depend on the run on the screen, worked out once for the page: over every
// setting of the three poles, the probability of the mark for each pair of questions, the
// table of the cosines it gives and the prepared check of one author (views.js).
const ANGLES={state:'idle'};
function anglesOf(){
  if(ANGLES.state!=='idle') return ANGLES;
  ANGLES.state='building';
  (async()=>{
    try{
      await loadViews();await pause(30);
      Object.assign(ANGLES,V.anglesStudy());
      ANGLES.state='ready';
    }catch(e){ANGLES.state='failed';ANGLES.error=e.message;}
    const R=S.R;
    if(!R||S.view!=='angles') return;
    S.cursor=instruments(R);paintAll();
  })();
  return ANGLES;
}
// what the observer reads from each seal on the run on the screen, where it is the preparation of the record
function marksOf(R){
  if(R.angles===undefined){
    try{R.angles=V.anglesRun(runOf(R),R.meta.observer.local,R.meta.input);}catch(e){R.angles={why:e.message};}
  }
  return R.angles;
}

// ---- a statistical area from later replies
// What does not depend on the run on the screen. Worked out once for the page, from the inputs
// of the two authors: the words of every preparation of the four settings and the means of the
// products of their decisions, and the leading model along the symmetric line (views.js). Read
// from a file: the result of the law's audit, which takes seconds of exact arithmetic. The
// check of the readers holds that file against them (data/janus/survey.json).
const SURVEY={state:'idle'};
function surveyOf(){
  if(SURVEY.state!=='idle') return SURVEY;
  SURVEY.state='building';
  (async()=>{
    try{
      const [audit]=await Promise.all([fetchOnce('data/janus/survey.json','json'),loadViews()]);
      await pause(30);
      Object.assign(SURVEY,V.surveyStudy(),{audit});
      SURVEY.state='ready';
    }catch(e){SURVEY.state='failed';SURVEY.error=e.message;}
    const R=S.R;
    if(!R||S.view!=='survey') return;
    S.cursor=instruments(R);paintAll();
  })();
  return SURVEY;
}
// the four pages of the run on the screen, and which of them the records of the observer hold
// at each of its versions, where the run is the preparation of the record
function repliesOf(R){
  if(R.survey===undefined){
    try{R.survey=V.surveyRun(runOf(R),R.meta.observer.local,R.meta.input);}catch(e){R.survey={why:e.message};}
  }
  return R.survey;
}
// With no version asked for, the view opens at the first version at which the records of the
// observer hold all four pages.
const surveyStart=R=>{const P=repliesOf(R);return P.why?4:P.held.findIndex(x=>x.length===4)+1||R.W;};

// ---- an entropy change predicted from two returns
// What does not depend on the run on the screen, worked out once for the page from the input
// of home 0: the words of every preparation of the five pairs of a first and a last question,
// and from them the result of the law's reader (views.js). No screen is settled for it and no
// file is read.
const RETURNS={state:'idle'};
function returnsOf(){
  if(RETURNS.state!=='idle') return RETURNS;
  RETURNS.state='building';
  (async()=>{
    try{
      await loadViews();await pause(30);
      Object.assign(RETURNS,V.returnsStudy());
      RETURNS.state='ready';
    }catch(e){RETURNS.state='failed';RETURNS.error=e.message;}
    const R=S.R;
    if(!R||S.view!=='returns') return;
    S.cursor=instruments(R);paintAll();
  })();
  return RETURNS;
}
// the three pages of home 0 on the run on the screen, and how many of them the records of the
// observer hold at each of its versions, where the run is the preparation of the record
function threeOf(R){
  if(R.returns===undefined){
    try{R.returns=V.returnsRun(runOf(R),R.meta.observer.local,R.meta.input);}catch(e){R.returns={why:e.message};}
  }
  return R.returns;
}
// With no version asked for, the view opens at the first version at which the records of the
// observer hold all three pages.
const returnsStart=R=>{const P=threeOf(R);return P.why?4:P.held.findIndex(n=>n===3)+1||R.W;};

// ---- the field a named observer can work out from the seals it holds
const FIELD_HOMES=5120, FIELD_REACH=80;
const nextFrame=()=>new Promise(r=>requestAnimationFrame(r));
function fieldPlan(R){
  const m=R.meta, whole=m.mesh.complete&&m.settled&&m.kind==='sphere';
  if(!R.every||R.ownRow<0) return null;
  if(whole&&R.n<=FIELD_HOMES) return {radius:-1,last:R.W};
  const reach=Math.min(FIELD_REACH,m.mesh.near??(m.settled?R.W-4:m.radius),R.W-4);
  return reach>=2?{radius:reach,last:4+reach}:null;
}
async function buildField(R){
  const plan=fieldPlan(R), f=R.field={state:'building',progress:0,plan};
  try{
    const rows=contactRows(R.flat?null:base(),R.meta.mesh.level,R.cell,R.n), C=screenCorners(rows);
    const steps=readerSteps(rows,R.pages,{centre:R.ownRow,radius:plan.radius});
    let F=null;
    while(!F){
      const t0=performance.now();
      for(;;){const s=steps.next();if(s.done){F=s.value;break;}f.progress=.7*s.value;if(performance.now()-t0>30) break;}
      if(!F){if(S.R===R) paintAll();await nextFrame();}
    }
    const wind=[];
    let t0=performance.now();
    for(let r=0;r<=F.last;r++){
      wind.push(windings(F,C,r));
      if(performance.now()-t0>30){f.progress=.7+.3*r/Math.max(1,F.last);if(S.R===R) paintAll();await nextFrame();t0=performance.now();}
    }
    const dist=distances(rows,R.ownRow);
    // where each corner sits (the point three consecutive homes around it share) and how far its farthest home is
    const site=new Int32Array(2*C.rings.length), away=new Int32Array(C.rings.length), P=R.P;
    C.rings.forEach((ring,id)=>{
      const [a,b,c]=ring.homes, tol=1e-6*((P[9*a]-P[9*a+3])**2+(P[9*a+1]-P[9*a+4])**2+(P[9*a+2]-P[9*a+5])**2);
      const shares=(k,o)=>{for(let j=0;j<3;j++){let d=0;for(let x=0;x<3;x++) d+=(P[9*a+3*k+x]-P[9*o+3*j+x])**2;if(d<tol) return true;}return false;};
      let k=0;
      while(k<2&&!(shares(k,b)&&shares(k,c))) k++;
      site[2*id]=a;site[2*id+1]=k;
      away[id]=Math.max(...ring.homes.map(h=>dist[h]));
    });
    // every winding as one event: corner, radius of the reading, sign, and the reach at which the observer can first work it out
    const events={};
    for(const name of ['projected','sums']){
      const list=[];
      wind.forEach((w,r)=>{for(const [ids,sg] of [[w[name].positive,1],[w[name].negative,-1]]) for(const id of ids) list.push([id,r,sg,r+away[id]]);});
      events[name]=list.sort((a,b)=>a[3]-b[3]);
    }
    Object.assign(f,{state:'ready',rows,C,F,wind,site,away,dist,events,W:plan.radius<0?4+F.last:plan.last,paint:null,track:undefined});
  }catch(e){
    Object.assign(f,{state:'failed',error:e.message});
  }
  if(S.R===R){if(S.pair) openPair(R);S.cursor=instruments(R);paintAll();}
}
const fieldReady=R=>R.field?.state==='ready';
const detector=()=>S.field==='decisions'?null:S.field;
// the observer's reach at the chosen version: the contacts from which it holds seals
const reachAt=(R,t)=>Math.min(Math.min(t,R.W)-4,R.field.plan.radius<0?Infinity:R.field.plan.radius);
// the radius of the reading shown for home i: the newest the observer can work out, or the slider's
const radiusOf=(R,i,t)=>{
  if(sliceNow()==='version') return t-4;
  const d=R.field.dist[i], reach=reachAt(R,t);
  return d<0||d>reach?-1:reach-d;
};
// the colour of every home for the chosen reading
function fieldPaint(R,t){
  const f=R.field, key=`${S.field}/${sliceNow()}/${sliceNow()==='version'?t:reachAt(R,t)}`;
  if(f.paint&&f.paint.key===key) return f.paint;
  const F=f.F, n=R.n, rgb=new Float32Array(3*n), rad=new Int32Array(n).fill(-1), v=new Float64Array(6), c=[0,0,0];
  for(let i=0;i<n;i++){
    const r=radiusOf(R,i,t), e=r<0?-1:entry(F,i,r);
    if(e<0) continue;
    rad[i]=Math.min(r,F.reach[i]);
    const seals=F.tot[4*e+3];
    if(S.field==='projected'){
      vectors(F,e,v);
      const a=v[0]*v[0]+v[1]*v[1]+v[2]*v[2], b=v[3]*v[3]+v[4]*v[4]+v[5]*v[5], ab=v[0]*v[3]+v[1]*v[4]+v[2]*v[5], p=a+b;
      if(p>0) phase(Math.atan2(2*ab,a-b),Math.hypot(a-b,2*ab)/p,c);else{c[0]=UNKNOWN[0];c[1]=UNKNOWN[1];c[2]=UNKNOWN[2];}
    }else if(S.field==='sums'){
      const x=F.tot[4*e+1], y=F.tot[4*e+2];
      phase(Math.atan2(y,x),Math.hypot(x,y)/Math.sqrt(6*seals)/1.6,c);
    }else{
      const u=F.tot[4*e]/Math.sqrt(3*seals), k=Math.min(1,Math.abs(u)/2)**.8, to=u<0?SUM_RGB[0]:SUM_RGB[3];
      for(let x=0;x<3;x++) c[x]=26+(to[x]-26)*k;
    }
    rgb[3*i]=c[0];rgb[3*i+1]=c[1];rgb[3*i+2]=c[2];
  }
  return f.paint={key,rgb,rad};
}
// the windings to mark at the chosen version: [corner, radius, sign]
function marksAt(R,t){
  const f=R.field, name=detector();
  if(!name||t<4) return [];
  if(sliceNow()==='version'){
    const w=f.wind[Math.max(0,Math.min(f.wind.length-1,t-4))][name];
    return [...w.positive.map(id=>[id,t-4,1]),...w.negative.map(id=>[id,t-4,-1])];
  }
  // as the seals arrive: each corner at the newest version at which the observer can read all homes around it
  const reach=reachAt(R,t), out=[];
  for(const e of f.events[name]){
    if(e[3]>reach) break;
    if(e[3]===reach) out.push(e);
  }
  return out;
}

// ---- the last pair of windings of the projected field, every home at one version
// The versions at whose end the field stops turning: as long as exactly one + and one −
// corner are left. With each row, the contacts between the homes around the two corners.
function apart(f,a,b){
  const A=f.C.rings[a].homes, B=f.C.rings[b].homes, shared=A.filter(h=>B.includes(h));
  if(shared.length) return {contacts:0,shared};
  let best=Infinity;
  for(const h of A){const d=distances(f.rows,h);for(const g of B) best=Math.min(best,d[g]);}
  return {contacts:best,shared};
}
function pairTrack(R){
  const f=R.field;
  if(f.track!==undefined) return f.track;
  const w=f.wind.map(x=>x.projected), any=r=>w[r].positive.length+w[r].negative.length+w[r].open.length>0;
  const one=r=>w[r].positive.length===1&&w[r].negative.length===1&&!w[r].open.length;
  let end=w.length-1;
  while(end>=0&&!any(end)) end--;
  if(end<0) return f.track=null;
  let start=end;
  if(one(end)) while(start>0&&one(start-1)) start--;
  const rows=[];
  for(let r=start;r<=end;r++) rows.push({version:4+r,plus:w[r].positive,minus:w[r].negative,apart:one(r)?apart(f,w[r].positive[0],w[r].negative[0]):null});
  return f.track={start:4+start,end:4+end,clean:one(end),rows};
}
// ---- one corner marked by the homes around it, on both panels of the pair view
const homeNumber=(R,i)=>R.cell?R.cell[i]:i;
// the number of the marked corner on this replay, or -1
const markOf=R=>S.pair&&S.corner&&fieldReady(R)&&R.field.mark&&R.field.mark.key===S.corner.join(',')?R.field.mark.id:-1;
// Find the corner that the link or a click names. Homes that lie around no corner of this
// screen are left out with a notice. True when the mark is new on this replay.
function findMark(R){
  const f=R.field;
  if(!S.corner||f.plan.radius>=0) return false;
  const key=S.corner.join(',');
  if(f.mark&&f.mark.key===key) return false;
  let rows=S.corner;
  if(R.cell){const at=new Map();for(let i=0;i<R.n;i++) at.set(R.cell[i],i);rows=rows.map(h=>at.has(h)?at.get(h):-1);}
  const id=rows.length&&rows.every(i=>i>=0&&i<R.n)?cornerOf(f.C,rows):-1;
  if(id<0){
    message(S.corner.length?`No corner of this screen has the homes ${S.corner.join(', ')} around it, so none is marked.`
      :'corner= takes the homes around one corner: whole numbers with commas between them.');
    S.corner=null;f.mark=null;
    return false;
  }
  // the link then names the homes in the order they lie around the corner
  S.corner=f.C.rings[id].homes.map(i=>homeNumber(R,i));
  f.mark={key:S.corner.join(','),id};
  return true;
}
// the runs of one corner turning the same way: [{sign, from, to}] in versions
function runsOfCorner(turns){
  const out=[];
  for(let r=0;r<turns.length;r++){
    const v=turns[r];
    if(!v) continue;
    let e=r;
    while(e+1<turns.length&&turns[e+1]&&(turns[e+1]>0)===(v>0)) e++;
    out.push({sign:v>0?1:-1,from:4+r,to:4+e});
    r=e;
  }
  return out;
}
function faceCorner(R,id){
  if(R.flat) return;
  const f=R.field, o=9*f.site[2*id]+3*f.site[2*id+1];
  facePoint([R.P[o],R.P[o+1],R.P[o+2]]);
}
// mark a corner by its number (or none, -1), turn both panels toward it and say what it shows
function markCorner(R,id){
  const f=R.field;
  S.corner=id<0?null:f.C.rings[id].homes.map(i=>homeNumber(R,i));
  f.mark=id<0?null:{key:S.corner.join(','),id};
  if(id>=0) faceCorner(R,id);
  S.cursor=instruments(R);
  paintAll();
}
// "−1 at versions 4, 7 to 10 · +1 at versions 5, 6, 11, 17 · 0 at every other version"
function cornerLine(turns){
  const at=new Map(), open=[];
  turns.forEach((v,r)=>{if(v===null) open.push(4+r);else if(v){if(!at.has(v)) at.set(v,[]);at.get(v).push(4+r);}});
  const groups=list=>{const out=[];for(let i=0;i<list.length;){let j=i;while(j+1<list.length&&list[j+1]===list[j]+1) j++;out.push(list.slice(i,j+1));i=j+1;}return out;};
  const spans=list=>groups(list).map(g=>g.length>2?`${fmt(g[0])} to ${fmt(g[g.length-1])}`:g.map(fmt).join(', ')).join(', ');
  const longest=list=>Math.max(...groups(list).map(g=>g.length));
  const parts=[...at.entries()].sort((a,b)=>longest(b[1])-longest(a[1])||a[1][0]-b[1][0]).map(([v,list])=>`${net(v)} at version${list.length>1?'s':''} ${spans(list)}`);
  if(open.length) parts.push(`undefined at version${open.length>1?'s':''} ${spans(open)}`);
  return parts.length?`${parts.join(' · ')} · 0 at every other version`:'0 at every version';
}

// The pair experiment opens on the first version of that pair, turned toward its corners.
// With a marked corner it turns toward that corner, at the start of its longest run where no version is asked for.
function openPair(R){
  if(!fieldReady(R)||R.field.plan.radius>=0) return;
  const opening=R.opening, fresh=findMark(R), id=markOf(R);
  R.opening=false;
  if(id>=0){
    if(!fresh&&!opening) return;
    if(opening){
      const runs=runsOfCorner(cornerTurns(R.field.wind,id));
      if(runs.length) S.t=runs.reduce((a,b)=>b.to-b.from>a.to-a.from?b:a).from;
    }
    faceCorner(R,id);
    return;
  }
  if(!opening) return;
  const track=pairTrack(R);
  if(!track) return;
  S.t=track.start;
  const f=R.field, P=R.P, c=[0,0,0], first=track.rows[0];
  for(const id of [...first.plus,...first.minus]){const o=9*f.site[2*id]+3*f.site[2*id+1];for(let k=0;k<3;k++) c[k]+=P[o+k];}
  const m=Math.hypot(c[0],c[1],c[2]);
  if(m>1e-9) facePoint([c[0]/m,c[1]/m+.15,c[2]/m]);
}

// ---- the odds of a reply, counted from the pages the observer holds
// A seal holds its author's three pages and, of each of the author's three contacts, the
// replies up to the one that contact gave to the author. The count of a version is taken over
// those pages of the seals that have arrived by then (kernel/janus-fields.js). Where a seal
// arrives whose contact this drawing does not store, the count ends at the version before:
// `exact`. A whole settled sphere is counted to its last version.
function oddsOf(R){
  if(R.odds) return R.odds;
  const m=R.meta;
  if(!R.every) return R.odds={why:`This drawing stores one cell for every ${fmt(4**m.mesh.shift)} homes and none of their pages, so the odds of a reply cannot be counted from it.`};
  try{
    const o=oddsByVersion(contactRows(R.flat?null:base(),m.mesh.level,R.cell,R.n),R.pages,R.first,R.W);
    if(o.exact<4) return R.odds={why:'This drawing does not store the pages of the homes around the observer, so the odds of a reply cannot be counted from it.'};
    const memo=new Map();
    o.at=v=>{if(!memo.has(v)) memo.set(v,oddsTable(oddsCounts(o.table,v)));return memo.get(v);};
    return R.odds=o;
  }catch(e){
    return R.odds={why:`The odds of a reply cannot be counted from this replay: ${e.message}`};
  }
}
// the count shown at version t: that of the observer's own version, or of the last version this drawing holds in full
function oddsAt(R,t){const o=oddsOf(R);return o.why||t<4?null:o.at(Math.min(t,R.W,o.exact));}

// ---- drawing: two surfaces, the screen on the left and the observer's reading on the right
let raf=0;
function request(){if(!raf) raf=requestAnimationFrame(()=>{raf=0;drawScreen(LEFT_G);drawView(VIEW_G);});}
function surface(id){
  const canvas=by(id), G={canvas,ctx:canvas.getContext('2d'),width:1,height:1,dpr:1,hit:[]};
  new ResizeObserver(()=>{
    const r=canvas.getBoundingClientRect();
    G.dpr=Math.min(2,window.devicePixelRatio||1);G.width=Math.max(1,r.width);G.height=Math.max(1,r.height);
    canvas.width=Math.round(G.width*G.dpr);canvas.height=Math.round(G.height*G.dpr);request();
  }).observe(canvas);
  return G;
}
const LEFT_G=surface('screen'), VIEW_G=surface('view');
const mul=(a,b)=>{const o=new Array(9);for(let i=0;i<3;i++)for(let j=0;j<3;j++)o[3*i+j]=a[3*i]*b[j]+a[3*i+1]*b[3+j]+a[3*i+2]*b[6+j];return o;};
const rx=t=>{const c=Math.cos(t),s=Math.sin(t);return [1,0,0,0,c,-s,0,s,c];};
const ry=t=>{const c=Math.cos(t),s=Math.sin(t);return [c,0,s,0,1,0,-s,0,c];};
function facePoint([x,y,z]){
  cam.zoom=1;cam.pan=[0,0];
  cam.rot=mul(rx(Math.atan2(y,Math.hypot(x,z))),ry(-Math.atan2(x,z)));
}
function faceObserver(){
  const R=S.R;
  cam.zoom=1;cam.pan=[0,0];cam.yaw=-.55;cam.pitch=.5;
  if(!R||R.flat){cam.rot=[1,0,0,0,1,0,0,0,1];return;}
  facePoint([R.here[0],R.here[1]+.3,R.here[2]]);
}
function clear(G){G.ctx.setTransform(G.dpr,0,0,G.dpr,0,0);G.ctx.clearRect(0,0,G.width,G.height);G.hit=[];}
// the place of a corner of a cell on a surface, with its depth toward the viewer
function placer(R,G){
  const r=Math.min(G.width,G.height)*.43*cam.zoom, cx=G.width/2+cam.pan[0], cy=G.height/2+cam.pan[1], M=cam.rot, P=R.P;
  const place=R.flat?(o=>[cx+r*P[o],cy-r*P[o+1],1])
    :(o=>[cx+r*(M[0]*P[o]+M[1]*P[o+1]+M[2]*P[o+2]),cy-r*(M[3]*P[o]+M[4]*P[o+1]+M[5]*P[o+2]),M[6]*P[o]+M[7]*P[o+1]+M[8]*P[o+2]]);
  return {place,r,cx,cy};
}
// Fill triangles in the given order, joining neighbours of one colour into one path.
function paint(ctx,tris,outline,alpha){
  let colour=null;
  ctx.globalAlpha=alpha;
  const flush=()=>{if(colour===null) return;ctx.fill();ctx.lineWidth=.6;ctx.strokeStyle=outline?'rgba(150,225,230,.2)':ctx.fillStyle;ctx.stroke();};
  for(const q of tris){
    const c=css(q[1]);
    if(c!==colour){flush();colour=c;ctx.fillStyle=c;ctx.beginPath();}
    ctx.moveTo(q[2],q[3]);ctx.lineTo(q[4],q[5]);ctx.lineTo(q[6],q[7]);ctx.closePath();
  }
  flush();
  ctx.globalAlpha=1;
}
// every cell on the sphere or the flat chart, coloured by colourOf
function cells(R,G,colourOf){
  const {place,r,cx,cy}=placer(R,G), ctx=G.ctx, tris=[];
  for(let i=0;i<R.n;i++){
    const o=9*i, a=place(o), b=place(o+3), c=place(o+6), depth=R.flat?1:(a[2]+b[2]+c[2])/3;
    if(depth<-.02) continue;
    const col=colourOf(i), shade=R.flat?1:.42+.58*Math.max(0,depth);
    tris.push([depth,[col[0]*shade,col[1]*shade,col[2]*shade],a[0],a[1],b[0],b[1],c[0],c[1],i]);
  }
  if(!R.flat){ctx.strokeStyle='rgba(128,231,238,.28)';ctx.lineWidth=1;ctx.beginPath();ctx.arc(cx,cy,r*1.035,0,2*Math.PI);ctx.stroke();}
  paint(ctx,tris,R.n<=1280,1);
  G.hit=tris;
  return place;
}
function tags(R,G){
  const ctx=G.ctx;
  for(const [row,label] of [[R.ownRow,R.meta.observer.label],[S.pick,null]]){
    const q=G.hit.find(x=>x[8]===row);
    if(row<0||!q) continue;
    const x=(q[2]+q[4]+q[6])/3, y=(q[3]+q[5]+q[7])/3;
    ctx.strokeStyle=label?'#80e7ee':'#ffffff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,label?7:5,0,2*Math.PI);ctx.stroke();
    if(!label) continue;
    ctx.font='600 11px "IBM Plex Mono",ui-monospace,Menlo,monospace';
    const text=cap(label), w=ctx.measureText(text).width+12, ly=y-30;
    ctx.fillStyle='rgba(6,16,18,.88)';ctx.fillRect(x-w/2,ly,w,19);ctx.strokeStyle='#80e7ee';ctx.lineWidth=1;ctx.strokeRect(x-w/2+.5,ly+.5,w-1,18);
    ctx.fillStyle='#80e7ee';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,x,ly+10);
  }
}
// the corners a reading turns around, each with its sign
function drawMarks(R,G,place,marks){
  const ctx=G.ctx, f=R.field;
  ctx.font='700 12px "IBM Plex Mono",ui-monospace,Menlo,monospace';ctx.textAlign='center';ctx.textBaseline='middle';
  for(const e of marks){
    const o=9*f.site[2*e[0]], k=f.site[2*e[0]+1], p=place(o+3*k), q=place(o+3*((k+1)%3)), col=e[2]>0?PLUS:MINUS;
    if(p[2]<.05) continue;
    const size=Math.max(2.6,Math.min(8,.45*Math.hypot(p[0]-q[0],p[1]-q[1])));
    if(size<6){ctx.fillStyle=col;ctx.strokeStyle='#061012';ctx.lineWidth=1;ctx.beginPath();ctx.arc(p[0],p[1],size,0,2*Math.PI);ctx.fill();ctx.stroke();continue;}
    const sure=S.field==='projected'&&f.wind[e[1]].projected.certified.includes(e[0]);
    ctx.fillStyle='rgba(6,16,18,.86)';ctx.strokeStyle=col;ctx.lineWidth=sure?2.6:1.4;
    ctx.beginPath();ctx.arc(p[0],p[1],size,0,2*Math.PI);ctx.fill();ctx.stroke();
    ctx.fillStyle=col;ctx.fillText(e[2]>0?'+':'−',p[0],p[1]+.5);
  }
}
// the homes around each marked corner, outlined on the screen: whole line +, broken line −
function outline(R,G,marks){
  const ctx=G.ctx, f=R.field, tri=new Map(G.hit.map(q=>[q[8],q]));
  ctx.lineJoin='round';ctx.lineWidth=2;
  for(const e of marks){
    ctx.strokeStyle=e[2]>0?PLUS:MINUS;ctx.setLineDash(e[2]>0?[]:[5,3]);
    ctx.beginPath();
    for(const h of f.C.rings[e[0]].homes){const q=tri.get(h);if(!q) continue;ctx.moveTo(q[2],q[3]);ctx.lineTo(q[4],q[5]);ctx.lineTo(q[6],q[7]);ctx.closePath();}
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

// the marked corner: a white ring with four ticks, the homes around it in a dotted line
function ring(ctx,x,y,r){
  for(const [colour,width] of [['rgba(6,16,18,.9)',5],['#ffffff',2]]){
    ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);
    for(let k=0;k<4;k++){const c=Math.cos(k*Math.PI/2), d=Math.sin(k*Math.PI/2);ctx.moveTo(x+c*r,y+d*r);ctx.lineTo(x+c*(r+6),y+d*(r+6));}
    ctx.stroke();
  }
}
function drawMark(R,G,place,homes){
  const id=markOf(R);
  if(id<0) return;
  const ctx=G.ctx, f=R.field, o=9*f.site[2*id], k=f.site[2*id+1], p=place(o+3*k), q=place(o+3*((k+1)%3));
  if(homes){
    const tri=new Map(G.hit.map(x=>[x[8],x]));
    ctx.lineJoin='round';ctx.lineWidth=1.4;ctx.strokeStyle='#ffffff';ctx.setLineDash([2,3]);ctx.beginPath();
    for(const h of f.C.rings[id].homes){const x=tri.get(h);if(!x) continue;ctx.moveTo(x[2],x[3]);ctx.lineTo(x[4],x[5]);ctx.lineTo(x[6],x[7]);ctx.closePath();}
    ctx.stroke();ctx.setLineDash([]);
  }
  if(p[2]>=.05) ring(ctx,p[0],p[1],Math.max(13,Math.min(22,.7*Math.hypot(p[0]-q[0],p[1]-q[1]))));
}

// The odds of a reply. Across: the four ports a request can ask about, seen from the direction
// the author had kept, placed by cos θ. Upward: the share of those requests that were
// reversed. Counted: a dot with two standard errors on either side. The law: a whole tick on
// the line (1 − cos θ)/2. Poles of equal weight: a broken tick.
const ODDS_MARK='#4af1f2', ODDS_INK='#e2eff0', ODDS_SUB='#9ab4b5';
const ODDS_PORT=['same','near','far','opposite'], ODDS_COS=['1','0.447','−0.447','−1'];
// formulas of the view, kept on one line
const ODDS_FORMULA='(1\u00a0−\u00a0cos\u00a0θ)/2', oneLine=s=>`<span style="white-space:nowrap">${s}</span>`;
function drawOdds(G,R,t){
  const o=oddsOf(R);
  if(o.why) return;
  const ctx=G.ctx, q=oddsAt(R,t), rowH=15, x0=76, x1=G.width-14;
  // the share stands beside its dot where the ports lie far enough apart, and in a row under the axis where they do not
  const beside=.4*(ODDS_LAW.cos[0]-ODDS_LAW.cos[1])*(x1-x0)>=75;
  const y1=G.pad.top+(beside?26:14), y0=Math.max(y1+36,G.height-G.pad.bottom-(beside?3:4)*rowH-16);
  const X=c=>x0+(x1-x0)*(.5-.4*c), Y=s=>y0-(y0-y1)*s;
  const say=(s,x,y,align='center',colour=ODDS_SUB,halo=false)=>{
    ctx.font='10.5px "IBM Plex Mono",ui-monospace,Menlo,monospace';ctx.textAlign=align;ctx.textBaseline='middle';
    if(halo){ctx.lineJoin='round';ctx.lineWidth=3.5;ctx.strokeStyle='#061012';ctx.strokeText(s,x,y);}
    ctx.fillStyle=colour;ctx.fillText(s,x,y);
  };
  const few=y0-y1<120;
  ctx.lineWidth=1;
  for(const s of [0,.25,.5,.75,1]){
    const y=Math.round(Y(s))+.5;
    ctx.strokeStyle=s?'rgba(52,87,91,.6)':'rgba(128,231,238,.4)';ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(x1,y);ctx.stroke();
    if(!few||s===0||s===.5||s===1) say(String(s),x0-8,y,'right');
  }
  ctx.save();ctx.translate(13,(y0+y1)/2);ctx.rotate(-Math.PI/2);say('share reversed',0,0);ctx.restore();
  ctx.strokeStyle='rgba(226,239,240,.3)';ctx.beginPath();ctx.moveTo(X(1),Y(0));ctx.lineTo(X(-1),Y(1));ctx.stroke();
  const rows=[0,1,2,3].map(k=>y0+16+k*rowH);
  say('port asked',x0-8,rows[0],'right');say('cos θ',x0-8,rows[1],'right');say('replies',x0-8,rows[2],'right');
  if(!beside) say('share',x0-8,rows[3],'right');
  for(let k=0;k<4;k++){
    const cx=X(ODDS_LAW.cos[k]), law=ODDS_LAW.reversed[k], equal=ODDS_EQUAL.reversed[k], c=q?q.classes[k]:null;
    if(equal!==law){ctx.strokeStyle=ODDS_SUB;ctx.lineWidth=1.5;ctx.setLineDash([4,3]);ctx.beginPath();ctx.moveTo(cx-15,Y(equal));ctx.lineTo(cx+15,Y(equal));ctx.stroke();ctx.setLineDash([]);}
    ctx.strokeStyle=ODDS_INK;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(cx-15,Y(law));ctx.lineTo(cx+15,Y(law));ctx.stroke();
    say(ODDS_PORT[k],cx,rows[0],'center',ODDS_INK);say(ODDS_COS[k],cx,rows[1]);say(c?fmt(c.of):'·',cx,rows[2],'center',ODDS_INK);
    if(!beside) say(c&&c.of?c.share.toFixed(3):'·',cx,rows[3],'center',ODDS_INK);
    if(!c||!c.of) continue;
    const y=Y(c.share), hi=Y(Math.min(1,c.share+2*c.error)), lo=Y(Math.max(0,c.share-2*c.error));
    ctx.strokeStyle=ODDS_MARK;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(cx,hi);ctx.lineTo(cx,lo);
    if(lo-hi>1){ctx.moveTo(cx-5,hi);ctx.lineTo(cx+5,hi);ctx.moveTo(cx-5,lo);ctx.lineTo(cx+5,lo);}
    ctx.stroke();
    ctx.fillStyle=ODDS_MARK;ctx.strokeStyle='#061012';ctx.lineWidth=2;ctx.beginPath();ctx.arc(cx,y,5,0,2*Math.PI);ctx.fill();ctx.stroke();
    if(!beside) continue;
    // the share beside its dot; above it for the last port, which stands at the right edge
    if(k===3&&y-13>=G.pad.top+7) say(c.share.toFixed(3),cx,y-13,'center',ODDS_INK,true);
    else say(c.share.toFixed(3),cx+(k===3?-22:22),Math.max(y1+8,Math.min(y0-9,y)),k===3?'right':'left',ODDS_INK,true);
  }
}

function arrivalColour(v,W){
  const x=(v-4)/Math.max(1,W-4), band=1-.22*((v-4)%4===3);
  return [(EARLY[0]+(LATE[0]-EARLY[0])*x)*band,(EARLY[1]+(LATE[1]-EARLY[1])*x)*band,(EARLY[2]+(LATE[2]-EARLY[2])*x)*band];
}
// A home on the screen at version t: what it has written, and whether the observer holds its seal.
function homeColour(R,i,t){
  const f=R.first[i];
  if(!R.every){
    if(!f||f>t) return t>=1?QUIET:UNKNOWN;
    const l=R.last[i];
    return !l||l>t?PART:arrivalColour(l,R.W);
  }
  if(t<1) return UNKNOWN;
  const held=!!f&&f<=t;
  if(held&&f===t&&t>4) return FRESH;
  if(S.left==='held'&&fieldReady(R)&&R.field.plan.radius<0){
    if(t<4) return QUIET;
    const F=R.field.F, share=F.tot[4*entry(F,i,t-4)+3]/R.n;
    return share>=1?[214,255,250]:mix(QUIET,[63,209,177],share**.6);
  }
  let c;
  if(S.left==='arrival') c=held?arrivalColour(f,R.W):QUIET;
  else{
    const k=Math.min(t,3), p=R.pages;
    let m=0;
    for(let j=0;j<k;j++) m+=(p[3*i+j]&4)?1:-1;
    c=ramp((m+k)/(2*k));
  }
  return held||S.left==='arrival'?c:mix(UNKNOWN,c,.3);
}
const pairMarks=R=>S.pair&&S.view==='field'&&fieldReady(R)&&S.t>=4;
// the entropy experiment: homes 0 and 1, which write its three pages, in a dotted outline with the pages named
const studyMarks=R=>S.view==='entropy'&&isStudy(R.meta);
// the survey: the same two homes, which write its four pages
const surveyMarks=R=>S.view==='survey'&&isSurvey(R.meta);
// the experiment on two returns: home 0, which writes its three pages
const returnMarks=R=>S.view==='returns'&&isReturns(R.meta);
function authors(G,pages=[[0,'A'],[1,'B · C']]){
  const ctx=G.ctx, tri=new Map(G.hit.map(q=>[q[8],q]));
  ctx.lineJoin='round';ctx.lineWidth=1.6;ctx.strokeStyle='#ffffff';ctx.setLineDash([2,3]);ctx.beginPath();
  for(const [h] of pages){const q=tri.get(h);if(!q) continue;ctx.moveTo(q[2],q[3]);ctx.lineTo(q[4],q[5]);ctx.lineTo(q[6],q[7]);ctx.closePath();}
  ctx.stroke();ctx.setLineDash([]);
  ctx.font='600 11px "IBM Plex Mono",ui-monospace,Menlo,monospace';ctx.textAlign='center';ctx.textBaseline='middle';
  for(const [h,text] of pages){
    const q=tri.get(h);if(!q) continue;
    const x=(q[2]+q[4]+q[6])/3, y=(q[3]+q[5]+q[7])/3+19, w=ctx.measureText(text).width+10;
    ctx.fillStyle='rgba(6,16,18,.82)';ctx.fillRect(x-w/2,y-8,w,16);ctx.fillStyle='#ffffff';ctx.fillText(text,x,y+.5);
  }
}
function drawScreen(G){
  clear(G);
  const R=S.R;
  if(!R) return;
  const place=cells(R,G,i=>homeColour(R,i,S.t));
  if(pairMarks(R)){const marks=marksAt(R,S.t);outline(R,G,marks);drawMarks(R,G,place,marks);}
  drawMark(R,G,place,true);
  if(studyMarks(R)) authors(G);
  else if(surveyMarks(R)) authors(G,[[0,'A · U'],[1,'B · V']]);
  else if(returnMarks(R)) authors(G,[[0,'three pages']]);
  tags(R,G);
}

// The room the label and the legend of the right panel take, so that a drawing with axes stays
// clear of both. It only grows while one view of one replay is shown, so the drawing does not jump.
function room(G,key){
  const box=G.canvas.getBoundingClientRect(), a=by('view-label'), b=by('view-legend');
  const top=Math.max(52,a.hidden?0:a.getBoundingClientRect().bottom-box.top), bottom=Math.max(34,b.hidden?0:box.bottom-b.getBoundingClientRect().top);
  G.pad=G.padKey===key?{top:Math.max(G.pad.top,top),bottom:Math.max(G.pad.bottom,bottom)}:{top,bottom};
  G.padKey=key;
}
function drawView(G){
  clear(G);
  const R=S.R;
  if(!R||S.view==='records'||S.view==='entropy'||S.view==='angles'||S.view==='survey'||S.view==='returns') return;
  if(S.view==='odds'){
    room(G,`odds|${R.meta.id}|${Math.round(G.width)}x${Math.round(G.height)}`);
    drawOdds(G,R,S.t);
    return;
  }
  if(LAW_KINDS.includes(S.view)){
    room(G,`${S.view}|${R.meta.id}|${Math.round(G.width)}x${Math.round(G.height)}`);
    if(S.view==='growth'){if(V) V.drawGrowth(G,R,S.t,cam);}
    else if(lawReady(R)){
      if(S.view==='order') V.drawCausal(G,R.law,S.t,R.meta.observer.label);
      else if(S.view==='fit') V.drawFit(G,R.law,S.t);
      else V.drawWords(G,R.law,S.t,R.meta.observer.label);
    }
    return;
  }
  if(!fieldReady(R)) return;
  const ctx=G.ctx, f=R.field, t=S.t, n=R.n, tone=t>=4?fieldPaint(R,t):null, marks=marksAt(R,t), slice=sliceNow();
  const colourOf=i=>tone&&tone.rad[i]>=0?[tone.rgb[3*i],tone.rgb[3*i+1],tone.rgb[3*i+2]]:UNKNOWN;
  if(S.layout==='history'){
    // the place on the chart around the observer, and the version of each home as height
    const r=Math.min(G.width,G.height)*.43*cam.zoom, cx=G.width/2+cam.pan[0], cy=G.height/2+cam.pan[1];
    const cy2=Math.cos(cam.yaw), sy=Math.sin(cam.yaw), cp=Math.cos(cam.pitch), sp=Math.sin(cam.pitch), H=1.25, span=Math.max(1,f.W-4);
    const rr=r*.82, oy=cy+rr*.12;
    const proj=(u,v,h)=>{const x=u*cy2+v*sy, zz=-u*sy+v*cy2, y=(h-.5)*H;return [cx+rr*x,oy-rr*(y*cp-zz*sp),y*sp+zz*cp];};
    const own=slice==='arriving'?reachAt(R,t):Math.min(t,f.W)-4, lo=proj(0,0,0), hi=proj(0,0,1), now=proj(0,0,Math.max(0,Math.min(1,own/span))), tris=[];
    if(tone) for(let i=0;i<n;i++){
      if(tone.rad[i]<0||R.far[i]) continue;
      const h=tone.rad[i]/span, a=proj(R.Q[6*i],R.Q[6*i+1],h), b=proj(R.Q[6*i+2],R.Q[6*i+3],h), c=proj(R.Q[6*i+4],R.Q[6*i+5],h);
      tris.push([a[2]+b[2]+c[2],colourOf(i),a[0],a[1],b[0],b[1],c[0],c[1],i]);
    }
    tris.sort((p,q)=>p[0]-q[0]);
    ctx.strokeStyle='rgba(128,231,238,.45)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(lo[0],lo[1]);ctx.lineTo(hi[0],hi[1]);ctx.stroke();
    // every winding the observer can work out so far, at its place and version
    const name=detector(), reach=t<4?-1:slice==='version'?Infinity:reachAt(R,t), newest=new Set(marks);
    const dot=(e,big)=>{
      const a=f.site[2*e[0]], k=f.site[2*e[0]+1];
      if(R.far[a]) return;
      const p=proj(R.Q[6*a+2*k],R.Q[6*a+2*k+1],e[1]/span);
      ctx.fillStyle=e[2]>0?PLUS:MINUS;ctx.beginPath();ctx.arc(p[0],p[1],big?5:2.4,0,2*Math.PI);ctx.fill();
      if(big){ctx.strokeStyle='#061012';ctx.lineWidth=1.2;ctx.stroke();}
    };
    if(name&&t>=4){
      ctx.globalAlpha=.8;
      for(const e of f.events[name]){if(e[3]>reach) break;if(slice==='version'&&e[1]>t-4) continue;if(!newest.has(e)) dot(e,false);}
      ctx.globalAlpha=1;
    }
    paint(ctx,tris,false,.88);
    for(const e of marks) dot(e,true);
    const mid=markOf(R);
    if(mid>=0&&t>=4){
      const a=f.site[2*mid], k=f.site[2*mid+1], at=slice==='version'?Math.min(t,f.W)-4:reachAt(R,t)-f.away[mid];
      if(!R.far[a]&&at>=0){const p=proj(R.Q[6*a+2*k],R.Q[6*a+2*k+1],at/span);ring(ctx,p[0],p[1],11);}
    }
    ctx.fillStyle='#c5ffff';ctx.beginPath();ctx.arc(now[0],now[1],3.5,0,2*Math.PI);ctx.fill();
    ctx.font='11px "IBM Plex Mono",ui-monospace,Menlo,monospace';ctx.fillStyle='#9ab4b5';ctx.textAlign='left';ctx.textBaseline='middle';
    ctx.fillText(`version ${fmt(f.W)}`,hi[0]+8,hi[1]);ctx.fillText('version 4',lo[0]+8,lo[1]+10);
    return;
  }
  const place=cells(R,G,colourOf);
  drawMarks(R,G,place,marks);
  drawMark(R,G,place,false);
  tags(R,G);
}

// ---- what the page says
function message(text){const box=by('alert');box.hidden=!text;box.textContent=text||'';}
function sealText(R,i,k=3){
  const p=R.pages, parts=[];
  for(let j=0;j<k;j++){const b=p[3*i+j];parts.push(`port ${(b>>3)&15}: ${sign(b&1?1:-1)}${sign(b&2?1:-1)} ${b&4?'agreed':'differed'}`);}
  return parts.join(' · ');
}
// the reading of one home at radius r, in numbers
function readingOf(R,i,r){
  const F=R.field.F, e=r<0?-1:entry(F,i,r);
  if(e<0) return null;
  const v=vectors(F,e,new Float64Array(6)), a=Math.hypot(v[0],v[1],v[2]), b=Math.hypot(v[3],v[4],v[5]);
  const angle=a&&b?Math.acos(Math.max(-1,Math.min(1,(v[0]*v[3]+v[1]*v[4]+v[2]*v[5])/(a*b))))*180/Math.PI:NaN;
  return {a,b,angle,u:F.tot[4*e],x:F.tot[4*e+1],y:F.tot[4*e+2],seals:F.tot[4*e+3],version:4+Math.min(r,F.reach[i])};
}
const nameOf=(R,i)=>`Home ${fmt(R.cell?R.cell[i]:i)}${R.meta.kind==='slice'?' of the slice':''}`;
const lastFrame=R=>fieldReady(R)&&R.field.plan.radius<0?Math.max(R.W,R.field.W):R.W;
const homesText=list=>list.join(', ');
// "A", "A and B", "A, B and C"
const listed=list=>list.length<2?list.join(''):`${list.slice(0,-1).join(', ')} and ${list[list.length-1]}`;
const swatch=(c,text,ring)=>`<span><i style="background:${css(c)}${ring?';outline:1px solid #34575b':''}"></i>${text}</span>`;
const dot=(colour,text)=>`<span><i style="background:${colour}"></i>${text}</span>`;
const stroke=(colour,text,dash)=>`<span><i style="width:1.3rem;height:0;border-radius:0;border-top:2px ${dash||'solid'} ${colour}"></i>${text}</span>`;
const ringed=text=>`<span><i style="background:transparent;outline:2px solid #ffffff"></i>${text}</span>`;
// this page with some of its link changed: {key: value, or null to leave the key out}
function linkWith(change){
  const q=new URLSearchParams(location.search);
  for(const [k,v] of Object.entries(change)){if(v===null) q.delete(k);else q.set(k,v);}
  return '?'+q.toString().replaceAll('%2C',',');
}

function paintAll(){
  const R=S.R;
  if(!R) return;
  const m=R.meta, who=m.observer.label, Who=cap(who), W=lastFrame(R);
  const t=S.t=Math.max(0,Math.min(S.t,W)), own=Math.min(t,R.W), held=R.held[own], reach=Math.max(0,own-4);
  const slider=by('slider');slider.max=W;slider.value=t;
  by('frame').textContent=`version ${fmt(t)} / ${fmt(W)}`;
  playLabel();
  // left: the repair on the screen
  const doing=t===0?'nothing is written yet':t<=3?`every home has written ${t} of its three replies`:t===4?'every home has sealed its replies and receipts'
    :`seals have travelled ${fmt(t-4)} contacts`;
  let label=`Every home at its own version ${fmt(t)} · ${doing}`;
  if(t>=4) label+=` · ${who} holds ${fmt(held)}${m.settled?` of ${fmt(m.screen_homes)}`:''}`;
  if(fieldReady(R)&&R.field.plan.radius<0&&t>4){const F=R.field.F;let done=0;for(let i=0;i<R.n;i++) done+=4+F.reach[i]<=t;label+=` · ${fmt(done)} of ${fmt(R.n)} homes hold every seal`;}
  let legend, caption;
  if(!R.every) legend=swatch(arrivalColour(4,R.W),`every seal of the cell reached ${esc(who)}, early`)+swatch(arrivalColour(R.W,R.W),'late')+swatch(PART,'some seals of the cell')+swatch(QUIET,'written, not received');
  else if(S.left==='held') legend=swatch(QUIET,'holds few seals')+swatch([63,209,177],'holds most')+swatch([214,255,250],'holds every seal')+swatch(FRESH,`reached ${esc(who)} at this version`);
  else if(S.left==='arrival') legend=swatch(arrivalColour(4,R.W),`reached ${esc(who)} early`)+swatch(arrivalColour(R.W,R.W),'late')+swatch(FRESH,'at this version')+swatch(QUIET,'written, not received');
  else legend=SUM_RGB.map((c,k)=>swatch(c,SUM_TEXT[k])).join('')+swatch(FRESH,`reached ${esc(who)} at this version`)+swatch(mix(UNKNOWN,SUM_RGB[3],.3),'dim: not received');
  if(pairMarks(R)) legend+=stroke(PLUS,'around a + corner')+stroke(MINUS,'around a − corner','dashed');
  if(markOf(R)>=0) legend+=ringed('the marked corner')+stroke('#ffffff','the homes around it','dotted');
  caption=`Every home takes the same version at once: one legal order of the law's moves, and every legal order leaves the same records. A seal travels one contact per version. Bright: the seals ${esc(who)} holds.`+(R.every?'':` Each drawn cell stands for ${fmt(4**m.mesh.shift)} homes.`)
    +(pairMarks(R)?' Outlined: the homes around each corner marked on the right.':'')
    +(studyMarks(R)?' Dotted outline: home 0 writes page A, home 1 writes B and C. Where they face away, drag the sphere to turn it.':'')
    +(surveyMarks(R)?' Dotted outline: home 0 writes pages A and U, home 1 writes B and V. Where they face away, drag the sphere to turn it.':'')
    +(returnMarks(R)?' Dotted outline: home 0 writes the three pages. Where it faces away, drag the sphere to turn it.':'');
  if(S.pick>=0&&R.every){
    const i=S.pick, f=R.first[i], k=Math.min(t,3);
    caption=`${nameOf(R,i)} at its version ${fmt(t)} · ${k?sealText(R,i,k):'nothing written'}${t>=4?` · ${f&&f<=t?`${esc(who)} holds its seal since version ${fmt(f)}`:`${esc(who)} does not hold its seal`}`:''}`;
  }
  by('stage-label').textContent=label;
  by('legend').innerHTML=legend;
  by('caption').innerHTML=caption;
  // right: what the observer reads
  const law=LAW_KINDS.includes(S.view)?lawOf(R):null, T=law?.T;
  by('view-title').textContent=S.view==='order'?`The causal set ${who} reconstructs`:S.view==='fit'?`A curved 3+1D fit to the order ${who} reconstructs`
    :S.view==='growth'?`The region ${who} has surveyed`:S.view==='words'?`The bit words of the records before ${who}`:S.view==='odds'?`The odds of a reply, counted by ${who}`
    :S.view==='entropy'?'Entropy and openness of a summary of three pages':S.view==='angles'?'The angle between two questions, read from one mark'
    :S.view==='survey'?'A statistical area from later replies':S.view==='returns'?'An entropy change predicted from two returns'
    :S.pair?'A pair of windings in the field':`What ${who} reads`;
  let vlabel='', vlegend='', vcaption='';
  const wait=law&&law.state!=='ready'?(law.state==='failed'?`The causal set could not be reconstructed: ${law.error}`:'Reconstructing the causal set from the seals…'):'';
  if(S.view==='order'){
    if(wait) vlabel=wait;
    else{
      const a=law.at[Math.min(t,T)];
      vlabel=t<1?`${Who} has written nothing yet`:`${Who} at its version ${fmt(own)} · ${fmt(a.events)} events up to its record · ${fmt(a.ordered)} pairs with an order · ${fmt(a.incomparable)} with none`;
      vlegend=dot('#ffc57c','reply')+dot('#3fd1b1','seal')+dot('#80e7ee','collection')+dot('#ffffff',`the record of ${esc(who)}`)+dot('#3b6166','not before that record');
      vcaption=`The replies, seals and collections ${esc(who)} reconstructs from the ${fmt(law.n)} seals it holds at its last version, one column per home, with their ${fmt(law.arcs.length)} arrows. Bright: its record at version ${fmt(own)} and what precedes it.`
        +` <span class="status">An arrow orders two records and measures no elapsed time. Columns and rows belong to the drawing.</span>`;
    }
  }else if(S.view==='fit'){
    if(wait) vlabel=wait;
    else{
      const a=law.at[Math.min(t,T)], f=law.fit.totals[Math.min(t,T)], c=law.witness.short_tube_control.path, j=Math.floor(c[1]/T);
      vlabel=t<1?`${Who} has written nothing yet`:`${Who} at its version ${fmt(own)} · ${fmt(f.ordered+f.unrelated)} pairs of ${fmt(a.events)} events`
        +(f.ordered+f.unrelated?` · ${fmt(f.ordered)} with an order, all inside the cone · ${fmt(f.unrelated)} with none, all outside · smallest gap along the tubes ${f.gap}/${T+2} of a version`:'');
      vlegend=swatch([255,197,124],'pairs with an order')+swatch([128,231,238],'pairs with none')+stroke('#ffffff','edge of the cone','dashed')+stroke('#ffc57c','edge with tubes a third as long','dotted');
      vcaption=`The order witness of the law: a round chamber per event, a tube of length ${T+1}/${T+2} per version along each arrow, the version as time. A cell counts the pairs up to the record of ${esc(who)}.`
        +` <span class="status">Supplied: the chambers, the tubes and the version as time, which is no measured synchronization. The same order fits two-dimensional chambers, so it selects no three spatial directions, no metric and no equation of gravity. Control: tubes a third as long put reply 1 of ${esc(who)} and reply 3 of home ${j}, which have no order, inside one cone.</span>`;
    }
  }else if(S.view==='words'){
    if(wait) vlabel=wait;
    else{
      const w=V.words(law), k=Math.min(t,T), a=law.at[k];
      vlabel=t<1?`${Who} has written nothing yet`:`${Who} at its version ${fmt(own)} · ${fmt(a.events)} records up to its record · among them ${w.count[0][k]} of 3 pairs of signs, ${w.count[1][k]} of 7 words of the first step, ${w.count[2][k]} of 127 of the second`;
      vlegend=swatch([255,197,124],'a − sign')+swatch([63,209,177],'bit of the first step')+swatch([128,231,238],'bit of the second step')+swatch([255,255,255],'at this version')+swatch([32,52,56],'0, or not yet among its records',true);
      vcaption=`A reply carries two signs. For each of the 3 nonempty sets of the two, the reader of the law keeps one bit per record: among the replies up to that record, is the number with a − sign, and every − sign inside the set, odd? The 3 bits are a word. Asked again of those words there are 7 sets, and once more 127.`
        +` <span class="status">Worked out by ${esc(who)} from the seals it holds at its last version, looking back. 127 counts questions that can be told apart on these records, not independent variables. The entropy balance of the law is open: no surveyed volume or area is identified.</span>`;
    }
  }else if(S.view==='growth'){
    const a=lawReady(R)?law.at[Math.min(t,T)]:null;
    vlabel=t<4?`${Who} at its version ${t} · it holds no seal yet`:`${Who} at its version ${fmt(own)} · seals from ${fmt(reach)} contacts · ${fmt(held)} of ${fmt(m.screen_homes)} seals`+(a?` · ${fmt(a.events)} events up to its record`:'');
    if(wait&&law.state==='failed') vlabel+=` · ${wait}`;
    vlegend=swatch(arrivalColour(4,R.W),'seal arrived early')+swatch(arrivalColour(R.W,R.W),'late')+swatch(FRESH,'at this version');
    vcaption=`Counted from its records: the seals ${esc(who)} holds and the events up to its record. Supplied by the drawing: the flat chart around ${esc(who)}, and the height, the version at which the first seal around a corner arrived.`
      +(R.far.some(x=>x)?` The home opposite ${esc(who)} is the rim of the chart and is not drawn.`:'')
      +` <span class="status">On a flat screen the seals from r contacts number 3r and those within r contacts 1 + 3r(r + 1)/2 (dashed below): the growth of a surface. No record here selects a third spatial direction, and the records of the law hold no surveyed volume.</span>`;
  }else if(S.view==='odds'){
    const o=oddsOf(R), q=oddsAt(R,t);
    if(o.why) vlabel=o.why;
    else{
      const k=Math.min(own,o.exact);
      vlabel=t<4?`${Who} at its version ${t} · it holds no seal yet`
        :`${Who} at its version ${fmt(own)} · `+(own>k?`counted at its version ${fmt(k)}, the last this drawing stores in full · `:'')
          +`${fmt(R.held[k])} seal${R.held[k]===1?'':'s'} · pages of ${fmt(q.authors)} authors · ${fmt(q.replies)} second and third replies counted`;
      vlegend=dot(ODDS_MARK,'counted, ± 2 standard errors')+stroke(ODDS_INK,`the law, ${ODDS_FORMULA}`)+stroke(ODDS_SUB,'poles of equal weight','dashed');
      vcaption=`Counted by ${esc(who)} from the pages it holds: of the second and third replies, the share whose request was reversed, by the angle θ between the port asked and the direction the author had kept.`
        +` <span class="status">Supplied by the law: the weights with which it draws an author's private pole. The odds ${ODDS_FORMULA} follow from those weights. A spin-½ prepared along the kept direction and measured along the port asked has the same odds, and the law is a classical rule that gives them. Poles of equal weight would give 0, 1/3, 2/3 and 1. A count has a sampling error: a bar spans two standard errors on either side.</span>`;
    }
  }else if(S.view==='entropy'){
    const E=isStudy(m)?entropyOf():null, P=E?pagesOf(R):null;
    if(!E) vcaption=`The record of this experiment is the screen of 20 homes with seed 321, where an experimenter fixes the questions of three pages: <a href="${esc(studyLink(R))}">open it with home ${studyCase(R).observer} as the observer</a>.`;
    else if(P.why) vcaption=esc(P.why);
    else if(E.state==='failed') vcaption=`The summaries could not be worked out: ${esc(E.error)}`;
    else{
      let line=own<1?`${Who} has written nothing yet`:`${Who} at its version ${fmt(own)}`;
      if(E.state!=='ready') line+=' · working out which pages its records fix…';
      else{
        // from the labels of the law's reader: the pages its records fix at this version, and the version from which they fix the others
        const row=E.masks[m.observer.local], now=own<1?'':row[own-1].replace('-',''), later=new Map();
        for(const p of 'ABC'){const s=row.findIndex(x=>x.includes(p))+1;if(s>own){if(!later.has(s)) later.set(s,[]);later.get(s).push(p);}}
        if(own>=1) line+=` · its records fix ${now.length===3?'all three pages':now.length?`page${now.length>1?'s':''} ${listed([...now])}`:'none of the three pages'}`;
        line+=[...later].sort((a,b)=>a[0]-b[0]).map(([s,list])=>` · ${listed(list)} from its version ${s}`).join('');
      }
      vcaption=`${esc(line)} <span class="status">Supplied by the experimenter: the questions of the three pages and the directions homes 0 and 1 open on. The entropies below are counted over every setting of three private poles, run by run. A home holds the pages of one run.</span>`;
    }
  }else if(S.view==='angles'){
    const A=isAngles(m)?anglesOf():null, P=A?marksOf(R):null;
    if(!A) vcaption=`The record of this experiment is the screen of 20 homes with seed 321, where an experimenter gives every home the questions a, a and b of one pair and all homes one setting of the three poles: <a href="${esc(anglesLink(R))}">open it with home ${anglesCase(R).observer} as the observer</a>.`;
    else if(P.why) vcaption=esc(P.why);
    else if(A.state==='failed') vcaption=`The cosines could not be worked out: ${esc(A.error)}`;
    else{
      // counted from the seals the observer holds at this version
      const got=P.rows.filter(r=>r.version<=own), marked=got.filter(r=>r.mark).length;
      const line=own<4?`${Who} at its version ${own} · it holds no seal yet`
        :`${Who} at its version ${fmt(own)} · it holds ${got.length} of ${P.rows.length} seals · the mark D is 1 under ${marked} of them`;
      vcaption=`${esc(line)} <span class="status">Supplied by the experimenter: the questions of every home and the three private poles of its replies. The probabilities below are sums over every setting of those poles, run by run. A home holds the pages of one run.</span>`;
    }
  }else if(S.view==='survey'){
    const Y=isSurvey(m)?surveyOf():null, P=Y?repliesOf(R):null;
    if(!Y) vcaption=`The record of this experiment is the screen of 20 homes with seed 321, where an experimenter fixes the directions homes 0 and 1 open on and the requests of their first two replies: <a href="${esc(surveyLink(R))}">open it with home ${surveyCase(R).observer} as the observer</a>.`;
    else if(P.why) vcaption=esc(P.why);
    else if(Y.state==='failed') vcaption=`The numbers of this experiment could not be worked out: ${esc(Y.error)}`;
    else{
      // from the seals the observer holds: the pages in its records at this version, and the version from which they hold the others
      const now=own<1?'':P.held[own-1], later=new Map();
      for(const p of P.pages) if(p.since>own){if(!later.has(p.since)) later.set(p.since,[]);later.get(p.since).push(p.name);}
      let line=own<1?`${Who} has written nothing yet`:`${Who} at its version ${fmt(own)} · its records hold ${now.length===4?'all four pages':now.length?`page${now.length>1?'s':''} ${listed([...now])}`:'none of the four pages'}`;
      line+=[...later].sort((a,b)=>a[0]-b[0]).map(([s,list])=>` · ${listed(list)} from its version ${s}`).join('');
      vcaption=`${esc(line)} <span class="status">Supplied by the experimenter: the directions homes 0 and 1 open on, the requests of the four pages and the poles of A and B. The means below are sums over every preparation, run by run. A home holds the pages of one run.</span>`;
    }
  }else if(S.view==='returns'){
    const Y=isReturns(m)?returnsOf():null, P=Y?threeOf(R):null;
    if(!Y) vcaption=`The record of this experiment is the screen of 20 homes with seed 321, where an experimenter fixes the first and the last question of home 0: <a href="${esc(returnsLink(R))}">open it with home ${returnsCase(R).observer} as the observer</a>.`;
    else if(P.why) vcaption=esc(P.why);
    else if(Y.state==='failed') vcaption=`The numbers of this experiment could not be worked out: ${esc(Y.error)}`;
    else{
      // from the seals the observer holds: how many of the three pages are in its records at this version, and the versions from which they hold more
      const count=n=>n===3?'all three':n===2?'the first two':n===1?'the first':'none', whose=m.observer.local===0?'its own three pages':'the three pages of home 0';
      const now=own<1?0:P.held[own-1], steps=[];
      for(let v=Math.max(own,1)+1,n=now;v<=P.held.length;v++) if(P.held[v-1]>n){n=P.held[v-1];steps.push(` · ${count(n)} from its version ${v}`);}
      const line=(own<1?`${Who} has written nothing yet`:`${Who} at its version ${fmt(own)} · its records hold ${now===3?whose:`${count(now)} of ${whose}`}`)+steps.join('');
      vcaption=`${esc(line)} <span class="status">Supplied by the experimenter: the direction home 0 opens on, its first and its last question and the pole of its first reply. The entropies below are those of a family of prepared runs. A home holds the pages of one run.</span>`;
    }
  }else if(S.view==='field'){
    const f=R.field, slice=sliceNow();
    if(!fieldReady(R)) vlabel=f?.state==='failed'?`The field could not be worked out: ${f.error}`:`Working out the field from the seals… ${Math.round(100*(f?.progress||0))}%`;
    else{
      const marks=marksAt(R,t), plus=marks.filter(e=>e[2]>0).length, minus=marks.length-plus, name=detector();
      const far=f.plan.radius>=0&&own-4>f.plan.radius?` · worked out here to ${fmt(f.plan.radius)} contacts`:'';
      if(t<4) vlabel=`${Who} at its version ${t} · it holds no seal yet`;
      else if(slice==='arriving') vlabel=`${Who} at its version ${fmt(own)} · ${(reach*TICK).toFixed(3)} on its modular hand since its seal · seals from ${fmt(reach)} contacts${far}`+(name?` · windings\u00a0+\u00a0${plus}\u00a0−\u00a0${minus}`:'');
      else vlabel=`Every home at its own version ${fmt(t)} · ${((t-4)*TICK).toFixed(3)} on its modular hand since its seal`+(name?` · windings\u00a0+\u00a0${plus}\u00a0−\u00a0${minus}`:'');
      const mid=markOf(R);
      if(mid>=0&&t>=4){
        // the marked corner as it is read in this slice
        const r=slice==='arriving'?reachAt(R,t)-f.away[mid]:t-4, d=r<0?undefined:f.wind[Math.min(r,f.wind.length-1)].projected.degree[mid];
        vlabel+=` · marked corner\u00a0${d===undefined?'not read yet':d===null?'undefined':net(d)}`;
      }
      const wheel=text=>`<span><i style="width:4.4rem;border-radius:2px;background:${WHEEL}"></i>${text}</span>`;
      const dark=text=>`<span><i style="background:${css(phase(0,0,[]))};outline:1px solid #34575b"></i>${text}</span>`;
      const turn=`<span><i style="background:#061012;outline:1.5px solid ${PLUS}"></i>turns once, +</span><span><i style="background:#061012;outline:1.5px solid ${MINUS}"></i>−</span>`;
      const none=swatch(UNKNOWN,slice==='arriving'?'no seal yet':'not worked out',true);
      const what=S.field==='projected'?`Colour: the direction of Z = (|A|² − |B|², 2A·B), where A and B add a home's two reported signs along their ports. Marked: corners that Z turns around once.`
        :S.field==='sums'?`Colour: the direction of (X, Y), the sums of a home's two reported signs. Marked: corners that (X, Y) turns around once.`
        :`Colour: U, the sum of the decisions a home holds. One number has no direction, so nothing turns around a corner.`;
      vlegend=(S.field==='projected'?wheel('direction of Z')+dark('A and B equal, at right angles')+turn:S.field==='sums'?wheel('direction of (X, Y)')+dark('both small')+turn
        :swatch(SUM_RGB[0],'more differences')+swatch(SUM_RGB[3],'more agreements'))+none+(mid>=0?ringed('the marked corner'):'');
      const how=slice==='arriving'?`What ${esc(who)} can work out from the seals it holds: a home d contacts away at its version ${fmt(own)} − d.`
        :`Every home at one version, worked out from the seals ${esc(who)} holds ${f.plan.radius<0?'at its last version':`within ${fmt(f.plan.radius)} contacts`}.`;
      vcaption=`${how} ${what}`+(S.layout==='history'?` Upward: the version of each home. Dots: windings found so far.`:'');
      if(S.pick>=0&&t>=4){
        const q=readingOf(R,S.pick,radiusOf(R,S.pick,t));
        vcaption=q?`${nameOf(R,S.pick)} at its version ${fmt(q.version)}, ${fmt(q.seals)} seals · |A| ${q.a.toFixed(2)} · |B| ${q.b.toFixed(2)} · angle between them ${Number.isFinite(q.angle)?q.angle.toFixed(0)+'°':'·'} · X ${signed(q.x)} · Y ${signed(q.y)} · U ${signed(q.u)}`
          :`${nameOf(R,S.pick)}: ${esc(who)} cannot work out a reading of this home at its version ${fmt(own)}.`;
      }else if(S.pair) vcaption+=` <span class="status">The detector and the filling between homes are choices of this reader. A winding counts a net index: no charge and no particle. Once every home holds every seal, all read alike and no corner turns.</span>`;
      else if(name) vcaption+=` <span class="status">The detector and the filling between homes are choices of this reader. A winding is no charge and no particle.</span>`;
    }
  }
  by('view-label').textContent=vlabel;by('view-label').hidden=!vlabel;
  by('view-legend').innerHTML=vlegend;by('view-legend').hidden=!vlegend;
  by('view-caption').innerHTML=vcaption;by('view-caption').hidden=!vcaption;
  S.cursor?.(t);
  request();
  saveState();
}

function runInfo(R){
  const m=R.meta, o=m.observer;
  const where=m.kind==='slice'?`Level ${m.level} slice`:`Level ${m.level}`;
  const homes=m.kind==='slice'?`${fmt(m.screen_homes)} homes of the slice around observer 0`:`${fmt(m.screen_homes)} homes`;
  const state=m.settled?'every seal delivered':m.kind==='slice'?`seals from ${fmt(m.radius)} contacts · a slice is never settled`:`seals from ${fmt(m.radius)} contacts`;
  const src=m.source?.url?` · <a href="${esc(m.source.url)}">source files</a>`:'';
  const made=m.live?` · settled in this page by the kernel${m.prepared?.length?` · prepared input at ${m.prepared.length===m.screen_homes?'every home':m.prepared.map(p=>`home ${p.home}`).join(', ')}, every other input as the seed draws it`:''}`:'';
  by('run-info').innerHTML=`<b>Janus v1</b>, the repair law · ${where} · seed ${m.seed} · ${homes} · ${esc(o.label)} · versions 1 to ${fmt(m.last_version)} · ${state}${made}${src}`;
}

function instruments(R){
  const host=by('traces'), m=R.meta, cursors=[], W=lastFrame(R), who=m.observer.label;
  host.textContent='';
  const onScrub=t=>{stop();S.t=t;paintAll();};
  const add=o=>cursors.push(trace(host,{W,P:W,onScrub,...o}));
  const section=text=>{const p=document.createElement('p');p.className='trace-section';p.textContent=text;host.append(p);};
  const note=html=>{const p=document.createElement('p');p.className='status';p.style.margin='.8rem 0 0';p.innerHTML=html;host.append(p);return p;};
  // a command line: it breaks between its words and never after a hyphen
  const cmd=text=>`<code>${text.split(' ').map(w=>`<span style="white-space:nowrap">${esc(w)}</span>`).join(' ')}</code>`;
  const table=(head,rows,numbers=true)=>{
    const el=document.createElement('table');el.className='mini';
    const cell=(tag,c,i)=>`<${tag}${numbers&&i?' class="num"':''}>${c}</${tag}>`;
    el.innerHTML=`<thead><tr>${head.map((c,i)=>cell('th',c,i)).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((c,i)=>cell('td',c,i)).join('')}</tr>`).join('')}</tbody>`;
    host.append(el);
  };
  // a table whose rows follow the playhead: rowsAt(t) gives them, keyAt(t) changes when they do
  const follow=(head,rowsAt,keyAt)=>{
    const wrap=document.createElement('div'), el=document.createElement('table');
    wrap.className='scroll';el.className='mini tight';
    const cell=(tag,c,i)=>`<${tag}${i?' class="num"':''}>${c}</${tag}>`;
    el.innerHTML=`<thead><tr>${head.map((c,i)=>cell('th',c,i)).join('')}</tr></thead><tbody></tbody>`;
    wrap.append(el);host.append(wrap);
    let shown=null;
    cursors.push(t=>{
      const key=keyAt(t);
      if(key===shown) return;
      shown=key;
      el.tBodies[0].innerHTML=rowsAt(t).map(r=>`<tr>${r.map((c,i)=>cell('td',c,i)).join('')}</tr>`).join('');
    });
  };
  // an element with its class and content, and a table in a box that scrolls sideways where the panel is narrower
  const make=(tag,cls,html)=>{const e=document.createElement(tag);if(cls) e.className=cls;if(html!==undefined) e.innerHTML=html;return e;};
  const scroll=e=>{const w=make('div','scroll');w.append(e);host.append(w);return e;};
  const done=()=>t=>{for(const c of cursors) c(t);};
  const ink='#a9c6c8', cool='#80e7ee', warm='#ffc57c';
  if(S.view==='odds'){
    const o=oddsOf(R);
    if(o.why) return ()=>{};
    const top=Math.min(R.W,o.exact), at=t=>oddsAt(R,t), key=t=>t<4?-1:Math.min(t,top), four=[0,1,2,3];
    const count=x=>x?fmt(x.count):'·', of=x=>x?fmt(x.of):'·', share=x=>x&&x.of?x.share.toFixed(4):'·', error=x=>x&&x.of?x.error.toFixed(4):'·';
    const value=v=>v===0||v===1?String(v):v.toFixed(4);
    section(`${who} · requests reversed, by the port asked`);
    follow(['port asked','same','near','far','opposite'],t=>{
      const c=at(t)?.classes||[];
      return [['cos θ','1','1/√5','−1/√5','−1'],['replies held',...four.map(k=>of(c[k]))],['reversed',...four.map(k=>count(c[k]))],
        ['share reversed',...four.map(k=>share(c[k]))],['standard error',...four.map(k=>error(c[k]))],
        ['the law',...ODDS_LAW.reversed.map(value)],['poles of equal weight',...ODDS_EQUAL.reversed.map(value)]];
    },key);
    note(`θ is the angle between the port asked and the direction the author had kept. Five ports are near that direction, ${oneLine('cos θ = 1/√5')}, and five are far, ${oneLine('cos θ = −1/√5')}. The law's value is ${ODDS_FORMULA}.`);
    section('Returns of a repeated question');
    follow(['second request','on that axis','off that axis'],t=>{
      const r=at(t)?.returns||[];
      return [['returns held',of(r[0]),of(r[1])],['came back reversed',count(r[0]),count(r[1])],['share reversed',share(r[0]),share(r[1])],['standard error',error(r[0]),error(r[1])],
        ['the law','0',`${ODDS_LAW.returns[1].toFixed(4)} <small>2/5</small>`],['poles of equal weight','0',`${ODDS_EQUAL.returns[1].toFixed(4)} <small>4/9</small>`]];
    },key);
    note(`A return: the third request of an author lies on the axis of its first. Reversed: its third reply leaves the direction opposite to the one its first reply left. Counted over the authors whose three pages ${esc(who)} holds.`);
    section('The two turns of an author');
    follow(['word','counted','share','the law'],t=>{
      const q=at(t);
      return [...(q?q.words:[]).map(w=>[w.name,fmt(w.count),share(w),w.law.toFixed(4)]),['authors with three pages',q?fmt(q.complete):'·','','']];
    },key);
    note('S: the direction stays on its port. A: it turns to a near port. B: it turns to a far port. A word is the two turns of one author, read from its three pages.');
    // the trace spans the versions counted; beyond them the playhead stays at its end
    section(`${who} · by its version, 4 to ${fmt(top)}`);
    const acute=t=>{const q=at(t);return q&&q.acute.of?q.acute:null;}, band='rgba(74,241,242,.42)';
    const pin=trace(host,{W:top,P:top,onScrub,title:'Turns to a near port, among the turns to another axis · scale 0.5 to 1',height:96,range:[.5,1],
      legend:`<span><i style="border-color:${ODDS_MARK}"></i>counted</span><span><i style="border-color:${band}"></i>± 2 standard errors</span><span><i class="dash" style="border-color:${ODDS_INK}"></i>the law, ${ODDS_LAW.acute.toFixed(4)}</span><span><i class="dot" style="border-color:${ODDS_SUB}"></i>poles of equal weight, ${ODDS_EQUAL.acute.toFixed(4)}</span>`,
      series:[{get:()=>ODDS_EQUAL.acute,from:4,to:top,color:ODDS_SUB,dash:'1 3'},{get:()=>ODDS_LAW.acute,from:4,to:top,color:ODDS_INK,dash:'4 3'},
        {get:t=>{const a=acute(t);return a?a.share+2*a.error:NaN;},from:4,to:top,color:band},{get:t=>{const a=acute(t);return a?a.share-2*a.error:NaN;},from:4,to:top,color:band},
        {get:t=>acute(t)?.share??NaN,from:4,to:top,color:ODDS_MARK}],
      readout:t=>{const a=acute(t);return a?`${a.share.toFixed(4)}\u00a0±\u00a0${a.error.toFixed(4)} <small>${fmt(a.count)} of ${fmt(a.of)}</small>`:'·';}});
    cursors.push(t=>pin(Math.min(t,top)));
    const tape=m.prepared?.length?`, with the prepared tape <code>${esc(JSON.stringify(Object.fromEntries(m.prepared.map(({home,...rest})=>[home,rest]))))}</code> in tape.json`:'';
    note(`Counted: every second and third reply among the pages ${esc(who)} holds at the version shown. A seal holds its author's three pages and, of each of the author's three contacts, the replies up to the one that contact gave to the author. Which home wrote those replies is read from the contacts of the screen.`
      +(o.exact<R.W?`<br>This drawing stores the pages for the count up to version ${fmt(o.exact)}. A seal that arrives later carries replies of homes the drawing leaves out, so later versions show the count of version ${fmt(o.exact)}.`:'')
      +`<br>A request is reversed where the author's two signs differ: the direction the author keeps is then the port opposite to the one asked. Where they agree it keeps the port asked. Its opening direction is private, so its first reply is not counted.`
      +`<br>Supplied by the law: the weights with which it draws an author's private pole, in proportion to |cos| of the angle between the pole and the port asked. The odds ${ODDS_FORMULA} and the 2/5 of a return follow from those weights. Twelve poles of equal weight would give 0, 1/3, 2/3 and 1, and 4/9 for a return.`
      +`<br>A share s counted on n replies has a sampling error. Its standard error is ${oneLine('√(s(1 − s)/n)')}. This estimate is 0 where none or all of the replies counted were reversed, however few they are.`
      +`<br>A version is a home's own count of its records. The same version of two homes is no common moment.`
      +(liveable(m)?`<br>The same numbers: ${cmd(`node tools/janus-readers.mjs odds --homes ${m.screen_homes} --seed ${m.seed} --observer ${m.observer.local}${tape?' --prepare tape.json':''}`)}${tape}`
        :`<br>The same numbers${o.exact<R.W?' and those of the later versions':''}, from the run folder of this screen with its files pages-${esc(m.seed)}.bin, journal-${esc(m.observer.local)}.u32 and kernel.json: ${cmd(`node tools/janus-fields.mjs odds --run ${m.source?.run||'DIR'} --seed ${m.seed} --observer ${m.observer.local}`)}`));
    return done();
  }
  if(S.view==='entropy'){
    // on any other run the caption names the screen of the record, and nothing is drawn here
    if(!isStudy(m)) return ()=>{};
    const E=entropyOf(), P=pagesOf(R);
    if(P.why||E.state==='failed') return ()=>{};
    if(E.state!=='ready'){note('Working out the three pages of every preparation from the inputs of homes 0 and 1…');return ()=>{};}
    const obs=m.observer.local, Who=cap(who), row=E.masks[obs], since=p=>row.findIndex(x=>x.includes(p))+1;
    const mark=v=>v>0?'+':'−', typed=s=>s.replaceAll('-','−');
    // a change with its sign, a value without; a number that rounds to nothing is written 0
    const change=(v,d=6)=>Math.abs(v)<.5/10**d?'0':(v<0?'−':'+')+Math.abs(v).toFixed(d), plain=v=>Math.abs(v)<5e-7?'0':v.toFixed(6);
    // [a, b, c] for (a + b·√5)/c
    const exact=([a,b,c])=>oneLine(`(${a} ${b<0?'−':'+'} ${Math.abs(b)===1?'':Math.abs(b)}√5)/${c}`);
    // How many words (or pairs of replies) fit the values of a summary: "4 or 8" for its table,
    // and in words, "of its 12 values, 8 have 4 words each and 4 have 8".
    const tally=list=>{const n=new Map();for(const d of list) n.set(d,(n.get(d)||0)+1);return [...n].sort((a,b)=>a[0]-b[0]);};
    const fits=list=>tally(list).map(([d])=>d).join(' or ');
    const spread=(list,unit)=>{
      const parts=tally(list), units=d=>`${unit}${d>1?'s':''}`;
      if(parts.length===1) return `each of its ${list.length} values has ${parts[0][0]} ${units(parts[0][0])}`;
      return `of its ${list.length} values, `+parts.map(([d,n],i)=>`${n} ${n>1?'have':'has'} ${d}${i?'':` ${units(d)}`}${i||n<2?'':' each'}`).join(' and ');
    };
    const key=(colour,text,cls)=>`<span><i${cls?` class="${cls}"`:''} style="border-color:${colour}"></i>${text}</span>`;
    // the numbers of the summaries, one column for each
    const kept=(corner,head,cols,along,unit)=>scroll(make('table','mini tight',`<thead><tr><th>${corner}</th>${head.map(h=>`<th class="num">${h}</th>`).join('')}</tr></thead><tbody>`
      +[['values',...cols.map(c=>c.labels)],[`${unit}s that fit a value`,...cols.map(c=>fits(c.completions))],['H',...cols.map(c=>plain(c.H))],['Ω',...cols.map(c=>plain(c.openness))],
        ['H + Ω',...cols.map(c=>plain(c.H+c.openness))],[`dH/d${along}`,...cols.map(c=>change(c.H_slope))],[`dΩ/d${along}`,...cols.map(c=>change(c.openness_slope))]]
        .map(r=>`<tr>${r.map((c,i)=>`<td${i?' class="num"':''}>${c}</td>`).join('')}</tr>`).join('')+'</tbody>'));

    section('Three pages · their questions fixed by the experimenter');
    const pages=scroll(make('table','mini tight pages',`<thead><tr><th>page</th><th>written by</th><th class="num">port asked</th><th class="num">x</th><th class="num">y</th><th class="num">w</th><th>in the records of ${esc(who)}</th></tr></thead><tbody>`
      +P.pages.map(p=>`<tr><td>${p.name}</td><td>home ${p.home}, ${['first','second','third'][p.reply-1]} reply, to home ${p.to}</td><td class="num">${p.page[1]}</td>`
        +`<td class="num">${mark(p.page[0])}</td><td class="num">${mark(p.page[2])}</td><td class="num">${mark(p.page[3])}</td><td data-page="${p.name}"></td></tr>`).join('')+'</tbody>'));
    const word=typed(P.word);
    note(`The run on the screen: homes 0 and 1 open on direction ${P.arm[0]===P.arm[1]?P.arm[0]:`${P.arm[0]} and ${P.arm[1]}`}, and the private poles of the three replies are ${listed(P.poles)}, as seed ${esc(m.seed)} draws them.`
      +` Its word, the nine signs: <b>${oneLine(`${word.slice(0,3)} ${word.slice(3,6)} ${word.slice(6)}`)}</b>. w is the product of x and y.`
      +` The comparison signs ${oneLine('(w<sub>A</sub>, w<sub>B</sub>, w<sub>B</sub>·w<sub>C</sub>)')} are ${oneLine(`(${P.signs.map(typed).join(', ')})`)}. k counts the − signs among them: ${oneLine(`k = ${P.k}`)}.`);

    section(`${who} · the pages its records fix, by its version`);
    const strip=scroll(make('table','mini versions',`<thead><tr><th>its version</th>${row.map((_,i)=>`<th data-v="${i+1}">${i+1}</th>`).join('')}</tr></thead>`
      +`<tbody><tr><td>pages fixed</td>${row.map((x,i)=>`<td data-v="${i+1}">${x==='-'?'·':x}</td>`).join('')}</tr></tbody>`));
    strip.addEventListener('click',e=>{const c=e.target.closest('[data-v]');if(c) onScrub(Number(c.dataset.v));});
    const mine=P.pages.filter(p=>p.home===obs).map(p=>p.name), others=P.pages.filter(p=>p.home!==obs).map(p=>p.name);
    note(`Fixed: over the 64 words of the reference below, the records of a home at that version differ between two runs exactly where the pages named differ. `
      +(!mine.length?`${Who} wrote none of the three pages. They reach it in the seals it collects.`
        :`${Who} wrote ${listed(mine)} itself. `+(others.every(p=>since(p)===4)?`${listed(others)} enter${others.length>1?'':'s'} its records with its own seal, at its version 4: a seal holds the replies a home wrote and its receipts.`
          :`${listed(others)} reach${others.length>1?'':'es'} it in the seals it holds.`))
      +`<br>The reader of the law takes the three pages twice: from the seal of home 1 at its version 4, and from the seals home 19 holds at its version 9. In every run of the record both give the same pages, and every home ends with the same seal of home 1.`);

    section('The reference · the 64 words of the openings 00');
    const most=Math.max(...E.groups.map(g=>g.group_value));
    scroll(make('table','mini tight reference',`<thead><tr><th>k</th><th class="num">words</th><th class="num">probability of each word</th><th class="num">probability of the group</th></tr></thead><tbody>`
      +E.groups.map(g=>`<tr${g.k===P.k?' class="now"':''}><td>${g.k}</td><td class="num">${g.words}</td><td class="num">${g.each_value.toFixed(6)}<small>${exact(g.each)}</small></td>`
        +`<td class="num">${g.group_value.toFixed(6)}<small>${exact(g.group)}</small><i class="bar" style="width:${(100*g.group_value/most).toFixed(1)}%"></i></td></tr>`).join('')+'</tbody>'));
    note(`Openings 00: homes 0 and 1 both open on direction 0. Over the 12³ settings of the three poles, each with the weight the law gives it, 64 words occur. A word has the probability ${oneLine('a<sup>3−k</sup>b<sup>k</sup>/8')}, with ${oneLine(`a = (1 + 1/√5)/2 = ${E.a.toFixed(6)}`)} and ${oneLine(`b = 1 − a = ${E.b.toFixed(6)}`)}. Marked: the group of the run on the screen.`);

    section('Three replies · entropy against openness along a family of preparations');
    host.append(make('div','trace-legend',key(ODDS_MARK,'ΔH, the change of the entropy of the summary')+key(warm,'ΔΩ, the change of its openness')+key(ODDS_INK,'ΔH + ΔΩ')+key(ODDS_SUB,'tangent of ΔH at t = 0','dash')));
    const grid=make('div','pair-grid'), tick=at=>String(at).replace('-','−');
    host.append(grid);
    for(const site of ['A','B']){
      const T=E.three[site], block=make('div'), line=value=>T.curve.map(c=>[c.t,value(c)]);
      grid.append(block);
      curves(block,{title:`Kept: the two signs of ${site}, and k`,height:190,x:[-.2,.2],y:[-.29,.09],
        xticks:[-.2,-.1,0,.1,.2].map(at=>({at,text:at===-.2?`t = ${tick(at)}`:tick(at)})),yticks:[-.2,-.1,0].map(at=>({at,text:tick(at)})),
        series:[{points:line(c=>c.dH+c.dOmega),color:ODDS_INK,width:1.5,fill:'rgba(226,239,240,.1)'},{points:[[-.2,-.2*T.H_slope],[.2,.2*T.H_slope]],color:ODDS_SUB,width:1.5,dash:'5 4'},
          {points:line(c=>c.dOmega),color:warm},{points:line(c=>c.dH),color:ODDS_MARK}],
        samples:T.curve.map(c=>c.t),
        rest:`<span>at t = 0</span><span>dH/dt ${change(T.H_slope)}</span><span>dΩ/dt ${change(T.openness_slope)}</span>`,
        readout:i=>{const c=T.curve[i];return `<span>t = ${change(c.t,3)}</span>${key(ODDS_MARK,`ΔH ${change(c.dH)}`)}${key(warm,`ΔΩ ${change(c.dOmega)}`)}${key(ODDS_INK,`sum ${change(c.dH+c.dOmega)}`)}`;},
        hint:`Change of the entropy and of the openness of the summary ${site} and k against t. The arrow keys read the values.`});
      block.append(make('table','mini snug',`<thead><tr><th class="num">t</th><th class="num">ΔH</th><th class="num">ΔΩ</th><th class="num">deficit</th></tr></thead><tbody>`
        +T.checks.map(c=>`<tr><td class="num">${change(c.t,2)}</td><td class="num">${change(c.dH,8)}</td><td class="num">${change(c.dOmega,8)}</td><td class="num">${c.KL.toFixed(8)}</td></tr>`).join('')+'</tbody>'));
    }
    kept('at t = 0',['A and k','B and k'],[E.three.A,E.three.B],'t','word');
    const same=spread(E.three.A.completions,'word')===spread(E.three.B.completions,'word');
    note(`A summary keeps part of a word: the two signs of A and the count k, or the two signs of B and k. `
      +(same?`${cap(spread(E.three.A.completions,'word'))}, for either summary.`:`For A and k, ${spread(E.three.A.completions,'word')}. For B and k, ${spread(E.three.B.completions,'word')}.`)
      +` H is the entropy of the summary over the preparations, in nats. Ω, its openness, is the mean of ln d, where d words fit the value.`
      +`<br>The family: the openings 11, 12, 21 and 22, the directions homes 0 and 1 open on, mixed with the probabilities ${oneLine('(a², ab − t, ab + t, b²)')}, ${oneLine('|t| < ab = 1/5')}. At t = 0 every word has its probability of the reference, and every group k keeps its probability along the family.`
      +`<br>At t = 0 what a summary gains in entropy it loses in openness: the slopes are ${oneLine(`±ln 2/√5 = ±${(Math.LN2/Math.sqrt(5)).toFixed(6)}`)}, and their sum is stationary there. The other summary has the opposite signs. The cancellation is of first order. Away from t = 0 the sum falls by the deficit, the relative entropy to the reference, so on this family it is largest at t = 0: at ${oneLine('t = +0.1')} both changes of the summary A and k are negative.`
      +`<br>The ceiling: at the reference ${oneLine(`H + Ω = ln(8/a³) + β·⟨k⟩ = ${E.ceiling.value.toFixed(6)}`)}, with ${oneLine(`β = ln(a/b) = ${E.ceiling.beta.toFixed(6)}`)} and the mean of k, ${oneLine(`⟨k⟩ = 3b = ${E.ceiling.mean_k.toFixed(6)}`)}. No distribution over the values of a summary with that mean of k has a larger H + Ω. It stays below ${oneLine(`ln 64 = ${E.ceiling.uniform.toFixed(6)}`)}, which 64 words of equal probability would reach.`);

    section('Two replies · A and B, with C summed over');
    const two=E.pairs;
    kept('at r = 0',['subset parities','equality alone','parities and B'],[two.subset_parity,two.equal_only,two.parity_and_B],'r','pair');
    note(`The openings 11, 12, 21 and 22 with the probabilities ${oneLine('(1 + r, 1 − r, 1 − r, 1 + r)/4')}. At r = 0 the sixteen pairs of replies A and B are equally probable, and every summary has ${oneLine(`H + Ω = ln 16 = ${Math.log(16).toFixed(6)}`)}.`
      +`<br>Subset parities: whether A and B report the same two signs and, if not, which two reports they are, without their order; ${spread(two.subset_parity.completions,'pair')}.`
      +` Equality alone: only whether they report the same; ${spread(two.equal_only.completions,'pair')}.`
      +` Parities and B: the parities with the report of B, which fix A; ${spread(two.parity_and_B.completions,'pair')}. Home 1 wrote B at its version 1: with B nothing stays open, and both slopes are zero.`);

    section('What is supplied, and what the count does not give');
    note(`Every probability is a sum over all 12³ pole settings of a pair of openings, each with the weight the law gives it. It has no sampling error.`
      +`<br>Supplied by the experimenter: the three questions, the directions homes 0 and 1 open on, the mixture of the openings and its parameters t and r. Supplied by the law: the pole weights. Chosen by the reader: which summary is kept.`
      +`<br>Limits: the count identifies no volume and no area. Which record belongs to a region is open: home 1 holds B from its version 1, and a rule for a region has to say why it keeps or leaves out B. The experiment varies the preparation from run to run and measures no elapsed time between runs. The slopes concern a family of preparations, with no claim that the law conserves k.`
      +`<br>This page works out the three pages of all ${fmt(E.runs)} preparations from the inputs of homes 0 and 1 with the law's own response, and settles 64 screens for the pages a record fixes. The check of the readers settles all ${fmt(E.runs)} screens and finds the same pages.`
      +`<br>A version is a home's own count of its records. The same version of two homes is no common moment.`
      +`<br>The same numbers: ${cmd('node tools/janus-readers.mjs entropy')} · the pages the records of every home fix: ${cmd('node tools/janus-readers.mjs entropy --arm 00')}`);

    const cells=[...pages.querySelectorAll('td[data-page]')], marks=[...strip.querySelectorAll('[data-v]')];
    cursors.push(t=>{
      const v=Math.min(t,row.length);
      for(const td of cells){const s=since(td.dataset.page), on=v>=s;td.className=on?'on':'off';td.textContent=on?`fixed since its version ${s}`:`not yet, from its version ${s}`;}
      for(const c of marks) c.classList.toggle('now',Number(c.dataset.v)===v);
    });
    return done();
  }
  if(S.view==='angles'){
    // on any other run the caption names the screen of the record, and nothing is drawn here
    if(!isAngles(m)) return ()=>{};
    const A=anglesOf(), P=marksOf(R);
    if(P.why||A.state==='failed') return ()=>{};
    // (a + b·√5)/d in lowest terms, with 1/√5 written for √5/5 as the note of the law writes it
    const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a), minus=v=>v<0?'−':'';
    const root5=([a,b,d])=>{
      const g=gcd(gcd(a,b),d)||1;
      a/=g;b/=g;d/=g;
      if(!b) return `${minus(a)}${Math.abs(a)}${d===1?'':`/${d}`}`;
      if(a%5||d%5) return `(${minus(a)}${Math.abs(a)} ${b<0?'−':'+'} ${Math.abs(b)===1?'':Math.abs(b)}√5)/${d}`;
      const part=`${Math.abs(b)}/√5`, over=d===5?'':`/${d/5}`;
      return a?`(${minus(a)}${Math.abs(a)/5} ${b<0?'−':'+'} ${part})${over}`:`${minus(b)}${over?`(${part})`:part}${over}`;
    };
    // a number to four places, a whole number as it is; the exact value under it where it is no whole number
    const num=v=>minus(v)+(Number.isInteger(v)?Math.abs(v):Math.abs(v).toFixed(4));
    const both=(v,exact)=>num(v)+(Number.isInteger(v)?'':`<small>${oneLine(root5(exact))}</small>`);

    section(`${who} · the mark it reads from each seal it holds`);
    const seals=scroll(make('table','mini tight marks',`<thead><tr><th>author</th><th class="num">held since its version</th><th class="num">a</th><th class="num">b</th><th>three pairs\u00a0(x,\u00a0y)</th><th class="num">D</th></tr></thead><tbody></tbody>`));
    let shown=-1;
    cursors.push(t=>{
      const v=Math.min(t,R.W);
      if(v===shown) return;
      shown=v;
      seals.tBodies[0].innerHTML=P.rows.map(r=>r.version<=v
        ?`<tr${r.version===v?' class="new"':''}><td>home ${r.author}</td><td class="num">${r.version}</td><td class="num">${r.a}</td><td class="num">${r.b}</td><td>${r.pairs.map(([x,y])=>sign(x)+sign(y)).join(' ')}</td><td class="num${r.mark?' one':''}">${r.mark}</td></tr>`
        :`<tr class="off"><td>home ${r.author}</td><td class="num">not yet</td><td class="num">·</td><td class="num">·</td><td>·</td><td class="num">·</td></tr>`).join('');
    });
    note(`D is 1 where the three pairs (x, y) of an author's pages are all different, and 0 otherwise. Reading it takes only whether two pairs are equal, and the labels of the questions: no sign has to be named. The pairs are listed so that the mark can be checked.`
      +`<br>The run on the screen is one of the ${fmt(12**3)} runs of block ${P.block}. Every home is asked a, a and b, the two questions of its ordered pair, and the private poles of its three replies are ${listed(P.poles)} at every home. Bar: a seal ${esc(who)} holds since the version shown.`);
    if(A.state!=='ready'){note('Working out the pages of every preparation from the input of each home…');return done();}

    section('Every setting of the three poles · the mark by the relation of the two questions');
    const relation={same:'same',near:'adjacent',far:'other oblique',opposite:'opposite'};
    scroll(make('table','mini tight exact',`<thead><tr><th>questions a and b</th><th class="num">tapes with D\u00a0=\u00a01</th><th class="num">Pr(D\u00a0=\u00a01)</th><th class="num">recovered cosine</th><th class="num">equal weight per tape</th></tr></thead><tbody>`
      +A.relations.map(r=>`<tr><td>${relation[r.relation]}<small>${r.pairs} ordered pairs</small></td><td class="num">${fmt(r.tapes)}<small>of ${fmt(A.tapes)}</small></td><td class="num">${both(r.probability_value,r.probability)}</td>`
        +`<td class="num">${both(r.cosine_value,r.cosine)}</td><td class="num">${both(r.equal_weight_value,[r.equal_weight[0],0,r.equal_weight[1]])}</td></tr>`).join('')+'</tbody>'));
    note(`Over all 12³ = ${fmt(A.tapes)} settings of an author's three private poles, each with the weight the law gives it. A tape is one setting. Equal weight per tape counts every setting once.`
      +`<br>An author asked a, a and b repeats its first decision. Its last decision changes with probability ${oneLine('(1 − a·b)/2')}, where a·b is the cosine of the angle between the two questions, and half of those changes give three different pairs. So the mark alone recovers the cosine, ${oneLine('1 − 4·Pr(D = 1)')}. The opening direction drops out.`
      +`<br>A question is one of the twelve ports. The two blocks hold the 36 ordered pairs of the questions ${listed(A.axes)}, one on each axis, and four pairs of opposite ports. Adjacent and other oblique: two ports on different axes, with the cosine ${oneLine('1/√5')} or ${oneLine('−1/√5')} in the law's chart of the ports.`);

    section('The cosines of the six questions');
    const grid=make('div','pair-grid'), tone=v=>`rgba(${v<0?'255,197,124':'74,241,242'},${(.1+.75*Math.abs(v)).toFixed(3)})`;
    host.append(grid);
    for(const [title,text,value] of [['The law\'s pole weights · G',(i,j)=>root5([...A.gram[i][j],A.den]),(i,j)=>A.cosines[i][j]],
      ['Equal weight per tape',(i,j)=>root5([A.control[i][j],0,A.tapes]),(i,j)=>A.control[i][j]/A.tapes]]){
      const block=make('div');
      const box=make('div','scroll');
      box.append(make('table','mini heat',`<thead><tr><th></th>${A.axes.map(b=>`<th>${b}</th>`).join('')}</tr></thead><tbody>`
        +A.axes.map((a,i)=>`<tr><th>${a}</th>${A.axes.map((_,j)=>{const v=value(i,j);return `<td style="background:${tone(v)};color:${Math.abs(v)>.7?'#061012':'#e2eff0'}">${text(i,j)}</td>`;}).join('')}</tr>`).join('')+'</tbody>'));
      block.append(make('p','status heat-title',title),box);
      grid.append(block);
    }
    const c=A.checks;
    note(`Rows and columns: the questions ${listed(A.axes)}. G, the table of the recovered cosines, is symmetric, has unit diagonal and satisfies ${oneLine('G² = 2G')} exactly, before the reader compares it with the law's chart of the ports. Its eigenvalues are 0 or 2 and its trace is ${root5(c.trace)}, hence its rank is ${c.rank}. This identifies the directions of the six questions up to an orthogonal transformation.`
      +`<br>The table with equal weight per tape has the same signs and fails the identity: the first entry of its square is ${root5(c.control_square_corner)}, where twice the table has ${2*A.control[0][0]/A.tapes}. It is ${oneLine('I + (√5/3)(G − I)')} and has rank ${c.control_rank}. The probabilities, beyond the set of possible records, carry the angular information.`);

    section('Three pages of one author · the mark at fixed decisions');
    scroll(make('table','mini tight exact',`<thead><tr><th>requests of home\u00a00</th><th class="num">different three-page records</th><th class="num">mixed tapes</th><th class="num">tapes with D\u00a0=\u00a01</th><th class="num">probability of D\u00a0=\u00a01</th></tr></thead><tbody>`
      +A.prepared.map(p=>`<tr><td>${p.requests.join(', ')}</td><td class="num">${fmt(p.records)}</td><td class="num">${fmt(p.mixed)}</td><td class="num">${fmt(p.marked)}</td><td class="num">${both(p.probability_value,p.probability)}</td></tr>`).join('')+'</tbody>'));
    const [first]=A.prepared;
    note(`The prepared check of the law: home 0 of the same screen opens on direction 0 and is asked ${A.prepared.map(p=>listed(p.requests)).join(', or ')}, under each of the ${fmt(first.runs)} settings of its three poles. Mixed: the three decisions w of a tape are not all the same.`
      +`<br>Reversing the pole of one of the two slots that share a decision, and the pole of the third slot, keeps the decisions, the weight of a tape and the XOR of its three pairs (plus as 0, minus as 1), and changes D. So D is exactly fair at any mixed word of decisions and any value of that XOR: ${fmt(first.marked)} of the ${fmt(first.mixed)} mixed tapes have it. With three equal decisions only two kinds of pairs occur, and D is 0.`);

    section('What is supplied, and what the test does not give');
    note(`Every probability is a sum over all 12³ settings of the poles, each with the weight the law gives it. These are exhaustive computations, with no sampling error.`
      +`<br>All homes of a run share one setting of the poles. This exhausts each author's own distribution, since a received copy never drives another author's replies. There is no claim of independent samples across homes.`
      +`<br>Supplied by the experimenter: the questions of every home and the settings of the poles. Supplied by the law: the pole weights. The reader of the law takes the labels of the questions and the mark from the last book of home 19, at its version 9. Every home receives the same seals.`
      +`<br>Limits: the test recovers the geometry of an installed instrument. A classical comparison produces it. Neither spatial ranging nor the complex effect algebra follows from the rank. The change of the last decision measures the same cosine with less sampling noise: the gain of the mark is that it can be read after all sign names are stripped.`
      +`<br>This page works out the pages of all ${fmt(A.screens)} preparations from the input of each home with the law's own response, and settles one screen. The check of the readers settles all ${fmt(A.screens)} screens and finds the same pages under every seal.`
      +`<br>A version is a home's own count of its records. The same version of two homes is no common moment.`
      +`<br>The table G: ${cmd('node tools/janus-readers.mjs angles')} · the record of this block: ${cmd(`node tools/janus-readers.mjs angles --block ${P.block}`)} · the prepared check: ${cmd('node tools/janus-readers.mjs triple --arm oblique')}`);
    return done();
  }
  if(S.view==='survey'){
    // on any other run the caption names the screen of the record, and nothing is drawn here
    if(!isSurvey(m)) return ()=>{};
    const Y=surveyOf(), P=repliesOf(R);
    if(P.why||Y.state==='failed') return ()=>{};
    const mark=v=>v>0?'+':'−', typed=s=>s.replaceAll('-','−'), minus=v=>v<0?'−':'';
    // a number with d places and its thousands apart, and the same with its sign; one that rounds to nothing is written 0
    const dec=(v,d=6)=>Math.abs(v)<.5/10**d?'0':minus(v)+Math.abs(v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
    const signedDec=(v,d=6)=>(v>=.5/10**d?'+':'')+dec(v,d);
    // (a + b·√5)/d in lowest terms, with 1/√5 written for √5/5 as the law's note writes it
    const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
    const root5=([a,b,d])=>{
      const g=gcd(gcd(a,b),d)||1;
      a/=g;b/=g;d/=g;
      if(!b) return `${minus(a)}${Math.abs(a)}${d===1?'':`/${d}`}`;
      if(a%5||d%5) return `(${minus(a)}${Math.abs(a)} ${b<0?'−':'+'} ${Math.abs(b)===1?'':Math.abs(b)}√5)/${d}`;
      const part=`${Math.abs(b)}/√5`, over=d===5?'':`/${d/5}`;
      return a?`(${minus(a)}${Math.abs(a)/5} ${b<0?'−':'+'} ${part})${over}`:`${minus(b)}${over?`(${part})`:part}${over}`;
    };
    // a number (a + b·√5)/d to six places with its exact value under it; a whole number as it is
    const both=x=>{const v=(x[0]+x[1]*Math.sqrt(5))/x[2];return Number.isInteger(v)?minus(v)+Math.abs(v):`${dec(v)}<small>${oneLine(root5(x))}</small>`;};
    // a fraction of whole numbers of any size, 'p/q', as a decimal with d places, and as a number
    const decimal=(text,d)=>{
      const [p,q='1']=text.split('/'), neg=p.startsWith('-'), den=BigInt(q), r=(2n*BigInt(neg?p.slice(1):p)*10n**BigInt(d)+den)/(2n*den), digits=r.toString().padStart(d+1,'0');
      return (neg&&r?'−':'')+digits.slice(0,-d)+'.'+digits.slice(-d);
    };
    const share=text=>{const [p,q='1']=text.split('/');return Number(p)/Number(q);};
    const under=text=>`${share(text)}<small>${text}</small>`;
    const key=(colour,text,cls)=>`<span><i${cls?` class="${cls}"`:''} style="border-color:${colour}"></i>${text}</span>`;
    const spot=(colour,text)=>`<span><i style="width:.5rem;height:.5rem;border:0;border-radius:50%;background:${colour}"></i>${text}</span>`;
    const head=list=>`<thead><tr>${list.map((c,i)=>`<th${i?' class="num"':''}>${c}</th>`).join('')}</tr></thead>`;
    const rows=list=>list.map(r=>`<tr>${r.map((c,i)=>`<td${i?' class="num"':''}>${c}</td>`).join('')}</tr>`).join('');
    const grid=(cls,top,list)=>scroll(make('table',`mini tight${cls?` ${cls}`:''}`,`${head(top)}<tbody>${rows(list)}</tbody>`));

    section('Four pages · their requests fixed by the experimenter');
    const pages=scroll(make('table','mini tight pages',`<thead><tr><th>page</th><th>written by</th><th class="num">port asked</th><th class="num">x</th><th class="num">y</th><th class="num">w</th><th>in the records of ${esc(who)}</th></tr></thead><tbody>`
      +P.pages.map(p=>`<tr><td>${p.name}</td><td>home ${p.home}, ${['first','second','third'][p.reply-1]} reply, to home ${p.to}</td><td class="num">${p.page[1]}</td>`
        +`<td class="num">${mark(p.page[0])}</td><td class="num">${mark(p.page[2])}</td><td class="num">${mark(p.page[3])}</td><td data-page="${p.name}"></td></tr>`).join('')+'</tbody>'));
    const word=typed(P.word);
    note(`The run on the screen: homes 0 and 1 open on ${P.arm[0]===P.arm[1]?`direction ${P.arm[0]}`:`directions ${P.arm[0]} and ${P.arm[1]}`}. A and B are asked port 1, with the private poles ${listed(P.first)}. U and V are asked ports ${listed(P.requests)}, with the poles ${listed(P.second)} that seed ${esc(m.seed)} draws.`
      +` It is preparation ${fmt(P.place+1)} of the ${fmt(P.count)} of this setting. Its word, the twelve signs: <b>${oneLine([0,3,6,9].map(k=>word.slice(k,k+3)).join(' '))}</b>. w, the decision of a page, is the product of x and y.`);

    section(`${who} · the pages its records hold, by its version`);
    const strip=scroll(make('table','mini versions',`<thead><tr><th>its version</th>${P.held.map((_,i)=>`<th data-v="${i+1}">${i+1}</th>`).join('')}</tr></thead><tbody>`
      +P.pages.map(p=>`<tr><td>page ${p.name}</td>${P.held.map((x,i)=>`<td data-v="${i+1}">${x.includes(p.name)?p.name:'·'}</td>`).join('')}</tr>`).join('')+'</tbody>'));
    strip.addEventListener('click',e=>{const c=e.target.closest('[data-v]');if(c) onScrub(Number(c.dataset.v));});
    const cells=[...pages.querySelectorAll('td[data-page]')], marks=[...strip.querySelectorAll('[data-v]')], since=new Map(P.pages.map(p=>[p.name,p.since]));
    cursors.push(t=>{
      const v=Math.min(t,P.held.length);
      for(const td of cells){const s=since.get(td.dataset.page), on=v>=s;td.className=on?'on':'off';td.textContent=on?`held since its version ${s}`:`not yet, from its version ${s}`;}
      for(const c of marks) c.classList.toggle('now',Number(c.dataset.v)===v);
    });
    note(`Held: a page ${esc(who)} wrote itself, from the version at which it wrote it, and a page under a seal it holds. A seal holds the three replies of its author and, of each of the author's three contacts, the replies up to the one that contact gave to the author. So a second reply comes with the first reply of its author.`
      +` The reader names the author of such a reply by the contacts of the screen, as the law's collector does.`);
    if(Y.state!=='ready'){note('Working out the four pages of every preparation from the inputs of homes 0 and 1…');return done();}
    const A=Y.audit, readers=new Map(), span=list=>!list.length?'·':list.length===1?String(list[0]):`${list[0]} to ${list[list.length-1]}`;
    for(const [at,held] of Y.masks){const [h,t]=at.split('.').map(Number);if(!readers.has(h)) readers.set(h,[[],[]]);readers.get(h)[held.length===4?1:0].push(t);}
    grid('',['receiver of the record','holds A, B and U at its version','holds all four at its versions'],[...readers].map(([h,[three,four]])=>[`home ${h}`,span(three),span(four)]));
    note(`The law's record reads these three receivers at these versions, on every one of its ${fmt(Y.runs)} preparations. It reads home 19 at its last version only.`);

    section('Every preparation · the decisions of the four pages');
    const now=s=>s.setting===P.setting?' class="now"':'', apart=(p,q)=>[p[0]*q[2]-q[0]*p[2],p[1]*q[2]-q[1]*p[2],p[2]*q[2]];
    scroll(make('table','mini tight reference',head(['U, V asked','words','⟨a·u⟩','⟨b·v⟩','⟨a·b·u·v⟩'])+'<tbody>'
      +Y.settings.map(s=>`<tr${now(s)}><td>${s.requests.join(' and ')}</td><td class="num">${s.words_per_arm}</td><td class="num">${both(s.reliability[0])}</td><td class="num">${both(s.reliability[1])}</td><td class="num">${both(s.product)}</td></tr>`).join('')+'</tbody>'));
    note(`a, b, u and v are the decisions of A, B, U and V. ⟨a·u⟩ is the mean of a·u over the ${fmt(Y.per)} preparations of a setting: the four pairs of openings 11, 12, 21 and 22 and the poles 1 and 2 of A and of B with equal weight, the twelve poles of U and of V with the weights the law gives them. Words: the different words of one pair of openings.`
      +` A later decision follows the first decision of its author with the mean 1 where port 1 is asked and ${oneLine('1/√5')} where port 0 is asked. Marked: the setting of the run on the screen.`);
    scroll(make('table','mini tight reference',head(['U, V asked','⟨u·v⟩, first decisions equal','⟨u·v⟩, first decisions opposite','difference'])+'<tbody>'
      +Y.settings.map(s=>`<tr${now(s)}><td>${oneLine(s.requests.join(' and '))}</td><td class="num">${both(s.uv.match)}</td><td class="num">${both(s.uv.mismatch)}</td><td class="num">${both(apart(s.uv.match,s.uv.mismatch))}</td></tr>`).join('')+'</tbody>'));
    const oblique=Y.settings.find(s=>s.requests[0]===0&&s.requests[1]===0), alone=Y.settings.every(s=>[s.u,s.v].every(x=>[x.match,x.mismatch].every(([a,b])=>!a&&!b)));
    note(`The openings 11 and 22 give equal first decisions, 12 and 21 opposite ones. The two pairs of a class have equal weight. With port 0 asked twice the mean of u·v differs by ${root5(apart(oblique.uv.match,oblique.uv.mismatch))} between the two classes.`
      +(alone?` The mean of u alone and of v alone is 0 in both classes of every setting, so neither later decision alone shows the difference.`:'')
      +` These are exact expectations under the stated weights. They are no agreement frequencies of one run.`);

    const ref=A.single_reference;
    section('One reference, two transfers · the calibration test');
    grid('exact',['transfer of probability','entropy derivative','scalar derivative'],[
      ['from 11 to 12',`${Math.log(3).toFixed(6)}<small>ln 3</small>`,decimal(ref.d11_to_12,8)],['from 22 to 12',`${Math.log(2).toFixed(6)}<small>ln 2</small>`,decimal(ref.d22_to_12,8)],
      ['ratio of the two',`${ref.target.toFixed(6)}<small>ln 3/ln 2</small>`,ref.ratio.toFixed(6)]]);
    note(`The reference: the pairs of openings 11, 12, 21 and 22 with the probabilities ${oneLine('(3, 1, 1, 2)/7')}, at ${oneLine('h = 1/6')}, which the next table explains. A transfer moves probability to the pair 12 at unit rate. Entropy: ${oneLine('H = −Σ p ln p')} over the four pairs, in nats.`
      +` Scalar: R, the scalar curvature of the Fisher metric on the family of distributions of the labelled later replies. At the reference ${oneLine(`R = ${ref.scalar.toFixed(6)}`)}.`
      +`<br>In the leading model ${oneLine('F = H − λR')} one gain λ balances both transfers only if the scalar derivatives have the ratio of the entropy derivatives, ${ref.target.toFixed(6)}. They have ${ref.ratio.toFixed(6)}: the larger increase of the entropy comes with the smaller change of the scalar.`
      +` Along the variation ${oneLine(`(${ref.transfer.map(x=>x==='0'?'0':(x.startsWith('-')?'':'+')+decimal(x,6)).join(', ')})`)} of the four probabilities the derivative of R is exactly zero, and the entropy changes by ${ref.minimum_common_error.toFixed(6)} nats per unit of the parameter. For every gain at least one of the two transfers misses by that much.`);

    const checks=A.curvature_checks, half=checks.filter(c=>c.z==='1/2'), proof=A.interval_proof;
    section('The scalar on the symmetric line · four checks');
    grid('',['h','z','R','dR/dt','area coefficient'],checks.map(c=>[c.h,c.z,c.scalar.toFixed(6),signedDec(c.minus_dR_dz),signedDec(c.area_coefficient)]));
    note(`The family of preparations: the four pairs of openings with the probabilities ${oneLine('(1 + a·x + b·y + a·b·z)/4')}, where x and y are the means of the first decisions a and b, and z is the mean of a·b. On the symmetric line ${oneLine('x = y = 0')}, and the first decisions agree with the probability ${oneLine('(1 + z)/2')}.`
      +` h is the share of second requests that lie on the axis of the first request, the same for both authors. Of the twelve ports two have the reliability 1 and ten have ${oneLine('1/√5')}, so ports asked equally often give ${oneLine('h = 1/6')}. The record settles one port of each kind, and h weights them.`
      +`<br>t lowers z from the value in the row. Area coefficient: the change per unit t of the boundary area of a ball of the fixed statistical volume ${oneLine('4πℓ³/3')} in the Fisher metric, to leading order and in units of ℓ⁴, ${oneLine('−(2π/15)·dR/dt')}.`
      +` At ${oneLine('z = 1/2')} the slope dR/dt is ${listed(half.map(c=>`${signedDec(c.minus_dR_dz)} for ${oneLine(`h = ${c.h}`)}`))}: the request frequencies change even its sign.`);
    grid('',['h','z','gain λ','F<sub>zz</sub>'],checks.map(c=>[c.h,c.z,dec(c.gain_for_negative_scalar),signedDec(c.objective_second)]));
    note(`Gain: the λ at which the first derivative of ${oneLine('F = H − λR')} along z is zero, ${oneLine('λ = −atanh(z)/R<sub>z</sub>')}. F<sub>zz</sub> is the second derivative of F along z at that gain.`
      +(checks.every(c=>c.objective_second>0)?` It is positive in all four checks: the stationary point is no maximum.`:'')
      +(checks.some(c=>c.gain_for_negative_scalar<0)?` Where the slope dR/dt is negative, at ${listed(checks.filter(c=>c.gain_for_negative_scalar<0).map(c=>oneLine(`h = ${c.h}`)))}, that gain is negative.`:'')
      +` For ${oneLine('h = 1/6')} the law's note proves a positive F<sub>zz</sub> for ${oneLine(`0 < z² ≤ ${proof.through_z_squared}`)}, and the audit finds the ${listed(proof.positive_coefficients)} positive coefficients of that proof.`);

    const top=A.local_ceiling, ex=top.example, lim=Y.limits;
    section('A local ceiling of the leading model');
    grid('exact',['for every gain in an interval','from','to'],[['gain λ',...top.gain],['z at the stationary point',...top.z.map(under)],['probability that the first decisions agree',...lim.agreement.map(under)]]);
    note(`For every fixed gain in that interval the leading model has exactly one stationary point on the symmetric line with z in the range shown, at ${oneLine('h = 1/6')}. There F has a strict local maximum in all three coordinates x, y and z.`
      +` The proof is written in the law's note. The audit repeats its exact checks: ${listed(top.axial_coefficients)} positive coefficients along the line, ${listed(top.transverse_coefficients)} across it. The gain interval was found in the analysis. Its physical value is unknown.`);
    grid('exact',[`the example, z = ${ex.z}`,''],[['gain λ',ex.gain.toFixed(11)],['scalar R',dec(ex.scalar)],['dR/dz',dec(ex.derivative)],['score F',ex.score.toFixed(6)],['score of the uniform preparation',ex.uniform_score.toFixed(6)],
      ['probability that the first decisions agree',under(lim.example.agreement)],['probability that the later decisions agree, port 0 asked twice',under(lim.example.later_agreement)]]);
    grid('',['second derivative along','of R','of F'],['(x\u00a0+\u00a0y)/√2','(x\u00a0−\u00a0y)/√2','z'].map((name,i)=>[name,dec(ex.scalar_hessian[i]),dec(ex.score_hessian[i])]));
    const zOf=p=>share(p.z), all=[...Y.line.coarse,...Y.line.points].map(p=>({...p,at:zOf(p)})), near=all.filter(p=>p.at>=.99);
    const flat={...Y.line.uniform,at:zOf(Y.line.uniform)}, peak={...Y.line.maximum,at:zOf(Y.line.maximum)}, low=.7741, high=.7755;
    const reading=list=>i=>{const p=list[i];return `<span>z = ${p.at.toFixed(4)}</span><span>H ${p.H.toFixed(6)}</span><span>R ${dec(p.R)}</span>${key(ODDS_MARK,`F ${p.F.toFixed(6)}`)}`;};
    const dotAt=(p,colour)=>({points:[[p.at,p.F],[p.at,p.F]],color:colour,width:8});
    host.append(make('div','trace-legend',key(ODDS_MARK,`F = H − λR at the gain of the example`)+spot(ODDS_INK,'the uniform preparation, z = 0')+spot(warm,`the local maximum, z = ${share(ex.z)}`)+key(ODDS_SUB,'the range of z of the ceiling','dash')));
    const two=make('div','pair-grid'), whole=make('div'), close=make('div');
    host.append(two);two.append(whole,close);
    curves(whole,{title:'The score along the symmetric line',height:190,x:[-.03,1.03],y:[.7,1.45],
      xticks:[0,.25,.5,.75,1].map(at=>({at,text:at?String(at):'z = 0'})),yticks:[.8,1,1.2,1.4].map(at=>({at,text:at.toFixed(1)})),
      series:[{points:all.map(p=>[p.at,p.F]),color:ODDS_MARK},dotAt(flat,ODDS_INK),dotAt(peak,warm)],samples:all.map(p=>p.at),readout:reading(all),
      rest:`<span>z = 0: F ${flat.F.toFixed(6)}</span><span>z = ${peak.at}: F ${peak.F.toFixed(6)}</span>`,
      hint:'The score F against z along the symmetric line. The arrow keys read the values.'});
    curves(close,{title:'The same from z = 0.99 on',height:190,x:[.99,1],y:[low,high],
      xticks:[.99,.9925,.995,.9975,1].map((at,i)=>({at,text:i%2?'':i?String(at):'z = 0.99'})),yticks:[.7742,.7746,.775,.7754].map(at=>({at,text:at.toFixed(4)})),
      series:[...lim.z.map(x=>({points:[[share(x),low],[share(x),high]],color:ODDS_SUB,width:1.5,dash:'5 4'})),{points:near.map(p=>[p.at,p.F]),color:ODDS_MARK},dotAt(peak,warm)],samples:near.map(p=>p.at),readout:reading(near),
      rest:`<span>z = ${peak.at}: F ${peak.F.toFixed(6)}</span><span>z = ${near[0].at}: F ${near[0].F.toFixed(6)}</span>`,
      hint:'The score F against z from 0.99 on. The arrow keys read the values.'}).classList.add('fine');
    note(`At this gain the three second derivatives of F at ${oneLine(`z = ${share(ex.z)}`)} are negative: a local maximum. The uniform preparation, with the four pairs of openings equally likely, has the larger score, ${ex.uniform_score.toFixed(6)} against ${ex.score.toFixed(6)}. The ceiling is local.`
      +` With that mixture of openings, home 4 from its version 6 and home 12 from its version 7 would find the two later decisions equal with the probability ${share(lim.example.later_agreement)} where port 0 is asked twice. The prediction is conditional on the preparation, which the experimenter supplies.`);

    section('What is supplied, and what the study does not give');
    note(`The means of the decisions are sums over every preparation of a setting with the stated weights. The scalar and its derivatives are exact fractions, written here as decimals. None of them has a sampling error.`
      +`<br>Supplied by the experimenter: the directions homes 0 and 1 open on and their mixture, the ports asked of the four pages, the poles 1 or 2 of A and B with equal weight, and how often a second request lies on the axis of the first. Supplied by the law: the weights of the poles of U and V.`
      +` Supplied by the reader: the restriction to the later replies, which leaves out every copy of A and B; the Fisher metric of that family of distributions; the leading model ${oneLine('F = H − λR')}; and the gain λ.`
      +`<br>Limits: this is a theorem about a statistical geometry. The curvature is that of a family of probability distributions. The preparation, the restriction to later replies and a physical area calibration remain open. Under the law's ordinary preparation, with both openings among the directions 1 and 2 and both first requests 1, the four pairs of openings are equally likely: ${oneLine('z = 0')}, and the first decisions and the later decisions each agree half the time. A balance at another z needs a reason for observers to select another mixture, and keeping only the agreements would impose it. A reader that keeps both first decisions and adds only data from a fixed conditional channel has the constant scalar 3/2: for balls inside the patch its area response at fixed volume is exactly zero.`
      +` At the gain of the example the uniform preparation has the larger score, so the ceiling is local. No stress and no length unit is measured. Conditional memory alone explains the recorded replies so far.`
      +`<br>This page works out the four pages of all ${fmt(Y.runs)} preparations from the inputs of homes 0 and 1 with the law's own response, and settles one screen. The check of the readers settles all ${fmt(Y.runs)} screens and finds the same pages.`
      +` The numbers of the calibration test, of the four checks and of the ceiling are the result of the law's audit, which takes seconds of exact arithmetic. The page reads them from <a href="data/janus/survey.json">a file</a> that the check holds against the readers, and works out the two charts itself.`
      +`<br>A version is a home's own count of its records. The same version of two homes is no common moment.`
      +`<br>The same numbers: ${cmd('node tools/janus-readers.mjs survey')} · the record of this setting: ${cmd(`node tools/janus-readers.mjs survey --setting ${P.setting}`)}`);
    return done();
  }
  if(S.view==='returns'){
    // on any other run the caption names the screen of the record, and nothing is drawn here
    if(!isReturns(m)) return ()=>{};
    const Y=returnsOf(), P=threeOf(R);
    if(P.why||Y.state==='failed') return ()=>{};
    const mark=v=>v>0?'+':'−', typed=s=>s.replaceAll('-','−'), minus=v=>v<0?'−':'', nth=['first','second','third'];
    // a change with its sign to six places; one that rounds to nothing is written 0
    const change=v=>Math.abs(v)<5e-7?'0':(v<0?'−':'+')+Math.abs(v).toFixed(6);
    // [a, b, d] for (a + b·√5)/d: in lowest terms, and as a number
    const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a), value=([a,b,d])=>(a+b*Math.sqrt(5))/d;
    const root5=([a,b,d])=>{
      const g=gcd(gcd(a,b),d)||1, over=d/g===1?'':`/${d/g}`, root=`${Math.abs(b/g)===1?'':Math.abs(b/g)}√5`;
      a/=g;b/=g;
      return !b?`${minus(a)}${Math.abs(a)}${over}`:!a?`${minus(b)}${root}${over}`:`(${minus(a)}${Math.abs(a)} ${b<0?'−':'+'} ${root})${over}`;
    };
    // the sum of two such numbers, exactly
    const plus=(x,y)=>[x[0]*y[2]+y[0]*x[2],x[1]*y[2]+y[1]*x[2],x[2]*y[2]];
    // such a number to six places with its exact value under it; a whole number as it is
    const both=(x,signed=false)=>{const v=value(x);return Number.isInteger(v)?(signed&&v>0?'+':minus(v))+Math.abs(v):`${signed?change(v):v.toFixed(6)}<small>${oneLine(root5(x))}</small>`;};
    const head=list=>`<thead><tr>${list.map((c,i)=>`<th${i?' class="num"':''}>${c}</th>`).join('')}</tr></thead>`;
    const rows=list=>list.map(r=>`<tr>${r.map((c,i)=>`<td${i?' class="num"':''}>${c}</td>`).join('')}</tr>`).join('');
    const grid=(cls,top,list)=>scroll(make('table',`mini tight${cls?` ${cls}`:''}`,`${head(top)}<tbody>${rows(list)}</tbody>`));
    const e=P.first, f=P.last, obs=m.observer.local, count=n=>n===3?'all three':n===2?'the first two':n===1?'the first':'none';

    section('Three pages of home 0 · its first and last question fixed by the experimenter');
    const pages=scroll(make('table','mini tight pages',`<thead><tr><th>page</th><th>sent to</th><th class="num">question</th><th class="num">x</th><th class="num">y</th><th class="num">w</th><th>in the records of ${esc(who)}</th></tr></thead><tbody>`
      +P.pages.map(p=>`<tr><td>${nth[p.reply-1]} reply</td><td>home ${p.to}</td><td class="num">${p.page[1]}</td>`
        +`<td class="num">${mark(p.page[0])}</td><td class="num">${mark(p.page[2])}</td><td class="num">${mark(p.page[3])}</td><td data-page="${p.reply}"></td></tr>`).join('')+'</tbody>'));
    const word=typed(P.word);
    note(`The run on the screen: home 0 opens on direction ${e}, is first asked ${e} and replies with the pole ${e}, so its first page reads ${oneLine('+ + +')}. Its middle question, ${P.question}, and the poles ${P.poles[1]} and ${P.poles[2]} of its second and third reply are those seed ${esc(m.seed)} draws. Its last question is ${f}.`
      +(P.oblique?` Question ${P.question} is oblique to ${e===f?'it':'both'}: neither that port nor the opposite one.`:'')
      +` This is run ${fmt(P.place+1)} of the ${fmt(P.count)} of the record for these two questions, and its word there is <b>${oneLine([0,3,6].map(k=>word.slice(k,k+3)).join(' '))}</b>. The decision w of a page is the product of x and y.`);

    section(`${who} · the pages of home 0 its records hold, by its version`);
    const strip=scroll(make('table','mini versions',`<thead><tr><th>its version</th>${P.held.map((_,i)=>`<th data-v="${i+1}">${i+1}</th>`).join('')}</tr></thead><tbody>`
      +P.pages.map(p=>`<tr><td>${nth[p.reply-1]} page</td>${P.held.map((n,i)=>`<td data-v="${i+1}">${n>=p.reply?p.reply:'·'}</td>`).join('')}</tr>`).join('')+'</tbody>'));
    strip.addEventListener('click',ev=>{const c=ev.target.closest('[data-v]');if(c) onScrub(Number(c.dataset.v));});
    const cells=[...pages.querySelectorAll('td[data-page]')], marks=[...strip.querySelectorAll('[data-v]')], since=new Map(P.pages.map(p=>[String(p.reply),p.since]));
    cursors.push(t=>{
      const v=Math.min(t,P.held.length);
      for(const td of cells){const s=since.get(td.dataset.page), on=v>=s;td.className=on?'on':'off';td.textContent=on?`held since its version ${s}`:`not yet, from its version ${s}`;}
      for(const c of marks) c.classList.toggle('now',Number(c.dataset.v)===v);
    });
    const to=P.pages.map(p=>p.to);
    note((obs===0?`Home 0 wrote the three pages itself, one at each of its versions 1 to 3. Any other home holds them under the seals it holds.`:`Held: a page under a seal ${esc(who)} holds.`)
      +` A seal carries the three replies of its author and, for each of the author's three contacts, the start of that contact's replies up to its reply to the author. Home 0 replies to homes ${listed(to)}, in that order: the seal of home ${to[0]} carries its first page, the seal of home ${to[1]} its first two, the seals of home ${to[2]} and of home 0 all three. Every delivered copy agrees.`);
    if(Y.state!=='ready'){note('Working out the three pages of every preparation from the input of home 0…');return done();}
    // what the record says a home holds, from its row of counts at the versions 4 to 9
    const told=h=>{
      const steps=Y.lengths[h].map((n,i)=>[n,4+i]).filter(([n],i,all)=>!i||n!==all[i-1][0]);
      return listed(steps.map(([n,v],i)=>{
        const next=steps[i+1]?.[1];
        return !n?`none before its version ${next??10}`:next===undefined?(i?`${count(n)} from its version ${v}`:`${count(n)} at each of these versions`):`${count(n)} at its version${next-v>1?`s ${v} to ${next-1}`:` ${v}`}`;
      }));
    };
    const receivers=[...new Set([5,19,obs])];
    grid('',['pages of home 0 held at its version','4','5','6','7','8','9'],receivers.map(h=>[`home ${h}`,...Y.lengths[h]]));
    note(`The record names these counts for every home at its versions 4 to 9, the same in each of its ${fmt(Y.runs)} runs. `+receivers.map(h=>`Home ${h} holds ${told(h)}.`).join(' '));

    section('The two returns · the same question first and last');
    const back=Y.menus.filter(x=>x.first===x.last), ports=back[0].differ.map((_,q)=>q), either=list=>list.length<2?list.join(''):`${list.slice(0,-1).join(', ')} or ${list[list.length-1]}`;
    // middle questions with the same probabilities in the three experiments share a row, the largest group last
    const alike=new Map();
    for(const q of ports){const key=back.map(x=>x.differ[q].join()).join(' ');alike.set(key,[...(alike.get(key)||[]),q]);}
    const across=(label,cell,cls='')=>`<tr${cls}><td>${label}</td>${back.map(x=>`<td class="num">${oneLine(cell(x))}</td>`).join('')}</tr>`;
    // of the 144 settings of the two later poles, how many reverse a return after a middle question off its axis
    const reversed=[...new Set(back.flatMap(x=>ports.filter(q=>q!==x.first&&q!==Y.opposite[x.first]).map(q=>x.equal_weight[q])))], ord=Y.ordinary;
    host.append(make('p','status heat-title','Probability that the last decision of home 0 differs from its first'));
    scroll(make('table','mini tight reference',head(['middle question',...back.map(x=>`first and last ${x.first}`)])+'<tbody>'
      +[...alike.values()].sort((x,y)=>x.length-y.length).map(list=>across(either(list),x=>root5(x.differ[list[0]]),list.includes(P.question)?' class="now"':'')).join('')
      +across('ten others less the two on the axis',x=>root5(x.contrast))+across('the same, poles of equal weight',x=>root5(x.equal_weight_contrast))+'</tbody>'));
    note(`A return: home 0 is asked the same question first and last. Each probability is a sum over the 144 settings of the poles of its second and third reply, with the weights the law gives them. Where the middle question is on the axis of the first, that port or the opposite one, the direction home 0 keeps returns exactly.`
      +` After any other middle question the return reverses where exactly one of its two turns is obtuse. A turn is the angle between the directions home 0 keeps after one page and after the next: straight after a question on the axis of the direction kept, otherwise acute with the probability ${oneLine('a = (1 + 1/√5)/2')} or obtuse with ${oneLine('b = 1 − a')}. So the return reverses with the probability ${oneLine('2ab = 2/5')}.`
      +`<br>Twelve poles of equal weight on the same inputs give 4/9 in place of 2/5${reversed.length===1?`: ${reversed[0]} of the 144 settings reverse the return`:''}.`
      +` On the law's five stored runs on 20 and 80 homes, with every input as the seed draws it, among the authors whose last question is on the axis of their first, all ${ord.aligned_match} returns after a middle question on that axis come back as they left, and ${ord.oblique_miss} of ${ord.oblique_miss+ord.oblique_match} after another come back reversed. A last question on the opposite port counts with its decision reversed. That sample cannot tell 2/5 from 4/9 reliably: the exact probabilities here come from the prepared exhaustive runs.`
      +`<br>${oneLine('M<sub>e</sub>')}, the return of a question e, is 2/5 times the probability that the middle question is oblique to e. Only the first and the last decision of a return enter the prediction below. Marked: the middle question of the run on the screen.`);

    section('The prediction and its test');
    const now=x=>x.menu===P.menu?' class="now"':'', pair=(got,want)=>`${change(got)}<small>${change(want)}</small>`;
    // the versions at which the record names two and three pages for home 5, and three for home 19
    const at=(h,n)=>4+Y.lengths[h].indexOf(n);
    const sum='M<sub>e</sub>\u00a0+\u00a0M<sub>f</sub>';
    const records=[['short',`Two pages · home 5 at its version ${at(5,2)}`,'δM<sub>e</sub>'],['full',`Three pages · home 5 from its version ${at(5,3)}`,`δ(M<sub>e</sub> +\u00a0M<sub>f</sub>)`]];
    // one table per record, side by side where the panel is wide enough: line(x, key) gives the cells of a pair of questions
    const twin=(list,line)=>{
      const two=make('div','pair-grid');
      host.append(two);
      for(const [key,title,moved] of records){
        const block=make('div'), box=make('div','scroll');
        box.append(make('table','mini tight snug reference',head(['first, last',moved,'full record','angular sector','log multi\u00adplicity'])+'<tbody>'
          +list.map(x=>`<tr${now(x)}><td>${oneLine(`${x.first}, ${x.last}`)}</td>${line(x,key).map(c=>`<td class="num">${c}</td>`).join('')}</tr>`).join('')+'</tbody>'));
        block.append(make('p','status heat-title',title),box);
        two.append(block);
      }
    };
    twin(Y.menus,(x,key)=>[oneLine(root5(x.moved[key])),...x[key].measured.map((v,k)=>pair(v,x[key].predicted[k]))]);
    const transfers=Y.menus[0].transfers;
    note(`Each row moves probability of the middle question from the two questions on the axis of the first to the ten others, evenly within each group, starting from twelve equal probabilities. Upper number: the derivative of the entropy of the record under that move, in nats per unit of probability moved, from the ${fmt(Y.per)} words of the record of the two questions. Lower number: the prediction from the two returns. Marked: the questions of the run on the screen.`
      +`<br>The prediction for the full record is ${oneLine(`(5h/2)·δ(${sum})`)}, with ${oneLine(`h = −a ln a − b ln b = ${Y.h.toFixed(6)}`)} nats. M<sub>e</sub> and M<sub>f</sub> are the returns of the first and of the last question, δ their change under the same move. For two pages only M<sub>e</sub> enters.`
      +` For the log multiplicity it is ${oneLine(`(5 ln 4/2)·δ(${sum})`)} where the two questions lie on different axes, and ${oneLine('(5 ln 5/2)·δM<sub>e</sub>')} where they are the same and for two pages. The angular sector is the difference.`
      +` With the same question first and last the two turns change together. With a last question on another axis, moving off the first axis makes the last turn straight one fifth of the time, so the net gain is 4/5 of a turn.`
      +` If the last question were independent and uniform instead, it would be oblique to any middle question with the probability 5/6, and the derivative of the full record would stay at h for the same move after the last page arrives as well.`
      +`<br>The law's audit holds each of the three scores against ${transfers} independent transfers of the middle question for every pair of questions, with no coefficient fitted. The formula was developed during the first comparison, of the returns of the questions 1 and 0 with the experiment that asks 1 first and 0 last. The experiment that asks 1 first and 5 last was reserved after that deduction.`
      +`<br>The readers of the returns need no access to the middle question in any single run. They need the same distribution of it in all three experiments. Over a family of runs so prepared, the entropy of the three pages home 5 holds from its version ${at(5,3)}, and home 19 from its version ${at(19,3)}, would change as the two returns predict. The prediction is conditional on the preparation, which the experimenter supplies.`
      +` A finite change needs the relative entropy of the middle distribution to the uniform one as well: ${oneLine(`ΔH = (5h/2)·Δ(${sum}) − D(p‖U)`)}. Moving probability between two opposite middle questions keeps both returns fixed and lowers the entropy of the full record by exactly that term.`);

    section('One final decision · a move of probability it does not show');
    const crossed=Y.menus.filter(x=>x.blind), two=make('div','pair-grid');
    host.append(two);
    for(const x of crossed){
      const b=x.blind, block=make('div'), box=make('div','scroll');
      box.append(make('table','mini tight exact',head(['middle question','rate','last decision differs',sum])+'<tbody>'
        +rows([...b.ports.map((q,i)=>[q,both(b.rates[i],true),both(b.differ[i]),both(b.returns[i])]),['change',both(b.rates.reduce(plus),true),b.final_mismatch,both(b.moved,true)]])+'</tbody>'));
      block.append(make('p','status heat-title',`Questions ${x.first} first and ${x.last} last`),box,
        make('p','status',`Three-page record: full\u00a0${change(b.derivatives[0])} · angular sector\u00a0${change(b.derivatives[1])} · log multiplicity\u00a0${change(b.derivatives[2])}`));
      two.append(block);
    }
    note(`Probability of the middle question moves between three questions at the rates shown, which add up to 0. Every probability stays positive for either sign of the parameter up to 1/24. Last row: the change of each column at those rates. The probability that the last decision differs from the first does not change: the changes cancel exactly. The last page keeps its whole distribution, since its orientation is fair.`
      +` The entropy of the three-page record changes all the same, at the rate ${oneLine(`h = ${Y.h.toFixed(6)}`)}. Two returns resolve the difference: ${oneLine(sum)} changes by 2/5, and ${oneLine('(5h/2)·(2/5) = h')}. The record names the three questions of each pair. The questions 1 and 5 repeat the test on the reserved pair.`);

    section('A move that keeps the number of oblique turns');
    twin(crossed,(x,key)=>[oneLine(root5(x.relocation.moved[key])),...x.relocation[key].map(change)]);
    note(`Probability moves from the middle question that repeats the first question to the one that repeats the last. Either way exactly one of the two later questions is oblique to the direction home 0 keeps: the last one before the move, the middle one after it. The last page has exactly the same distribution in both cases.`
      +` The two-page record changes at the rate h and the three-page record not at all. For the angular sector the two derivatives are ${oneLine('h − ln 5')} and 0, for the log multiplicity ${oneLine('ln 5')} and 0. A preparation can move a recorded turn between slots. No dynamics of a freely moving particle has been inferred.`
      +`<br>If the two-page and the three-page record were concentric balls of radii ${oneLine('r < R')} on one physical slice, and the chosen entropy derivative s measured a positive amount of stress moved inward with no other terms, the first law of a flat diamond would require ${oneLine('R·s<sub>R</sub> ≥ r·s<sub>r</sub>')}. A positive inner change followed by zero fails that for every finite ratio of the radii: at ${oneLine('R = 2r')} the common absolute error would be at least ${oneLine(`h/3 = ${Y.bounds.full_record.toFixed(6)}`)} nats per unit transfer, and at least ${oneLine(`(ln 5 − h)/3 = ${Y.bounds.angular.toFixed(6)}`)} for the angular sector alone with the opposite transfer proposed as inward. The test excludes the stated reading under those hypotheses only.`
      +` Versions provide neither a common stress slice nor radii. Other signed sources, further boundary or trace terms and other assignments of regions remain possible.`);

    section('What is supplied, and the limits');
    note(`Every probability is a sum over the ${fmt(Y.per)} preparations of a pair of questions. The enumeration is exhaustive, so these conditional predictions have no sampling error.`
      +`<br>Supplied by the experimenter: the direction home 0 opens on, its first question and the pole of its first reply; the three questions; the distribution of the middle question; and the settings of the two later poles, run through exhaustively. Supplied by the law: the pole weights.`
      +` Chosen by the reader: the words are grouped by the sequence of their turns, each straight, acute or obtuse. That group is the sector of a word, and the number of words of a sector is its edge. The law's note calls the score of the sector the angular bulk.`
      +`<br>Limits: the entropy of the full record is unique given the preparation. The allocation to bulk and edge depends on the algebra. Keeping all question labels and decisions as the sector instead leaves only the independent fair orientations. Their number is fixed, so the edge derivative is zero. Both decompositions reproduce the same full readings. A physical reason to select a sector is open.`
      +` The factor 2π with which the law's note writes the score of the sector is the normalization of a dimensionless modular score: there is no measurement of a boost generator or of conserved stress in physical units. The two returns are generated by the same question statistics and supply no independent stress measurement.`
      +`<br>This page works out the three pages of all ${fmt(Y.runs)} preparations from the input of home 0 with the law's own response, and settles one screen. The check of the readers settles all ${fmt(Y.runs)} screens and finds the same pages in every delivered copy.`
      +`<br>A version is a home's own count of its records. The same version of two homes is no common moment.`
      +`<br>The same numbers: ${cmd('node tools/janus-readers.mjs returns')} · the record of these two questions: ${cmd(`node tools/janus-readers.mjs returns --menu ${P.menu}`)}`);
    return done();
  }
  if(LAW_KINDS.includes(S.view)){
    const L=R.law;
    if(!lawReady(R)) return ()=>{};
    const T=L.T, at=t=>L.at[Math.max(0,Math.min(t,T))];
    if(S.view==='growth'){
      const r=t=>Math.min(t,R.W)-4;
      section(`${who} · the seals it holds`);
      add({title:'New seals at this version',
        legend:`<span><i style="border-color:${cool}"></i>seals from one contact farther</span><span><i class="dash" style="border-color:${ink}"></i>flat screen, 3r</span>`,
        series:[{get:t=>R.ring[t],from:4,to:R.W,color:cool},{get:t=>t===4?1:3*(t-4),from:4,to:R.W,color:ink,dash:'4 3'}],readout:t=>t<4||t>R.W?'·':`${fmt(R.ring[t])} <small>flat screen ${fmt(t===4?1:3*(t-4))}</small>`});
      add({title:'Seals held',
        legend:`<span><i style="border-color:${cool}"></i>seals within its reach</span><span><i class="dash" style="border-color:${ink}"></i>flat screen, 1 + 3r(r + 1)/2</span>`,
        series:[{get:t=>R.held[Math.min(t,R.W)],from:4,to:W,color:cool},{get:t=>1+3*r(t)*(r(t)+1)/2,from:4,to:W,color:ink,dash:'4 3'}],
        readout:t=>t<4?'·':`${fmt(R.held[Math.min(t,R.W)])} of ${fmt(m.screen_homes)} <small>flat screen ${fmt(1+3*r(t)*(r(t)+1)/2)}</small>`});
      section(`${who} · the past of its record`);
      add({title:'Events up to its record',series:[{get:t=>at(t).events,from:0,to:W,color:warm}],readout:t=>`${fmt(at(t).events)} <small>of ${fmt(L.size)} reconstructed</small>`});
      note(`The counts of a flat screen are those of the law's refinement limit. This screen is a closed sphere of ${fmt(m.screen_homes)} homes, so the shells shrink again and the last seal arrives at version ${fmt(R.W)}.`);
      return done();
    }
    if(S.view==='words'){
      const w=V.words(L), k=t=>Math.max(0,Math.min(t,T)), first=w.rank.indexOf(7);
      section(`${who} · different words among the records up to its record`);
      add({title:'Words of the second step, of 127',range:[0,127],series:[{get:t=>w.count[2][k(t)],from:0,to:W,color:cool}],readout:t=>`${w.count[2][k(t)]} of 127`});
      add({title:'Pairs of signs, of 3, and words of the first step, of 7',kind:'step',range:[0,7],
        legend:`<span><i style="border-color:${warm}"></i>pairs of signs</span><span><i style="border-color:#3fd1b1"></i>words of the first step</span>`,
        series:[{get:t=>w.count[0][k(t)],from:0,to:W,color:warm},{get:t=>w.count[1][k(t)],from:0,to:W,color:'#3fd1b1'}],readout:t=>`${w.count[0][k(t)]} of 3 · ${w.count[1][k(t)]} of 7`});
      section(`${who} · its own records`);
      add({title:'Independent words among its own second-step words, of 7',kind:'step',range:[0,7],series:[{get:t=>w.rank[k(t)],from:0,to:W,color:ink}],
        readout:t=>`${w.rank[k(t)]} of 7 <small>${2**w.rank[k(t)]-1} of 127 parity questions told apart</small>`});
      section('The three scopes of the law\'s reader · different words');
      const names={common:'Common to the last record of every home',receiver:`Up to the last record of ${esc(who)}`,reconstructed:'Every reconstructed event'};
      table(['','events','pairs of signs','first step','second step','third step'],w.scopes.map(s=>[names[s.name],fmt(s.events),...s.kinds.map(fmt)]));
      note(`Its own words of the second step, version 1 to ${T}: ${w.own[2].join(', ')}.`
        +(first>0?` Seven of them are independent from version ${first} on.`:' Fewer than seven of them are independent.')
        +(w.missing.length?` At its last version ${w.missing.length} of the 127 words ${w.missing.length===1?'is':'are'} not among the records up to its record${w.missing.length<=12?`: ${w.missing.join(', ')}`:''}.`:' At its last version all 127 words are among the records up to its record.')
        +`<br>The count of different words of one step is the rank of the next step on the same records.<br>The same numbers: ${cmd(`node tools/janus-readers.mjs words --homes ${m.screen_homes} --seed ${m.seed} --observer ${m.observer.local}${m.prepared?.length?' --prepare tape.json':''}`)}`
        +(m.prepared?.length?`, with the prepared tape <code>${esc(JSON.stringify(Object.fromEntries(m.prepared.map(({home,...rest})=>[home,rest]))))}</code> in tape.json`:''));
      return done();
    }
    section(`${who} · the past of its record, version by version`);
    if(S.view==='order') add({title:'Events up to its record',series:[{get:t=>at(t).events,from:0,to:W,color:cool}],readout:t=>`${fmt(at(t).events)} <small>of ${fmt(L.size)} reconstructed</small>`});
    add({title:S.view==='fit'?'Pairs decided by the witness':'Pairs of those events',
      legend:`<span><i style="border-color:${warm}"></i>with an order</span><span><i style="border-color:${cool}"></i>with none</span>`,
      series:[{get:t=>at(t).ordered,from:0,to:W,color:warm},{get:t=>at(t).incomparable,from:0,to:W,color:cool}],
      readout:t=>`${fmt(at(t).ordered)} · ${fmt(at(t).incomparable)}`});
    if(S.view==='fit'){
      const f=t=>L.fit.totals[Math.max(0,Math.min(t,T))];
      add({title:`Smallest gap from the cone along the tubes, in ${T+2}ths of a version`,range:[0,2],series:[{get:t=>Number.isFinite(f(t).gap)?f(t).gap:NaN,from:0,to:W,color:ink}],
        readout:t=>Number.isFinite(f(t).gap)?`${f(t).gap}/${T+2}`:'·'});
    }
    section('The three scopes of the law\'s reader');
    const s=L.scopes, row=(text,c)=>[text,fmt(c.events),fmt(c.ordered),fmt(c.incomparable)];
    table(['','events','pairs with an order','pairs with none'],[row('Common to the last record of every home',s.common),row(`Up to the last record of ${esc(who)}`,s.receiver),row('Every reconstructed event',s.reconstructed)]);
    const all=L.fit.totals[T+1];
    note(`${fmt(L.arcs.length)} arrows · order ${esc(L.order.slice(0,16))}… · run ${esc(L.digest.slice(0,16))}…`
      +(S.view==='fit'?` · the witness decides all ${fmt(all.ordered+all.unrelated)} pairs as the closure of the arrows does, with gap ${all.gap}/${T+2} along the tubes and at least ${L.witness.smooth_gap_lower_bound.join('/')} with the chambers`:'')
      +`<br>The same numbers: ${cmd(`node tools/janus-readers.mjs causal --homes ${m.screen_homes} --seed ${m.seed} --observer ${m.observer.local}${m.prepared?.length?' --prepare tape.json':''}`)}`
      +(m.prepared?.length?`, with the prepared tape <code>${esc(JSON.stringify(Object.fromEntries(m.prepared.map(({home,...rest})=>[home,rest]))))}</code> in tape.json`:''));
    return done();
  }
  if(S.view==='field'){
    if(!fieldReady(R)) return ()=>{};
    const f=R.field, me=R.ownRow, top=f.W, at=t=>t<4||t>top?null:readingOf(R,me,Math.min(t,R.W)-4);
    const count=(name,sgn)=>t=>t<4||t>top?NaN:sgn*f.wind[Math.min(t-4,f.wind.length-1)][name][sgn>0?'positive':'negative'].length;
    const text=name=>t=>{if(t<4||t>top) return '·';const w=f.wind[Math.min(t-4,f.wind.length-1)][name];return `+ ${w.positive.length} &nbsp;− ${w.negative.length}${w.open.length?` <small>${w.open.length} undefined</small>`:''}${w.certified?.length?` <small>${w.certified.length} with A and B at right angles</small>`:''}`;};
    const legend=`<span><i style="border-color:${PLUS}"></i>corners turned around once, +</span><span><i style="border-color:${MINUS}"></i>−, drawn downward</span>`;
    section(`Windings · every home at one version${f.plan.radius<0?'':`, within ${fmt(f.plan.radius)} contacts`}`);
    add({title:'Z of the two vectors A and B',kind:'step',height:S.pair?86:58,legend,series:[{get:count('projected',1),from:4,to:W,color:PLUS},{get:count('projected',-1),from:4,to:W,color:MINUS}],readout:text('projected')});
    if(S.pair){
      const single=t=>{if(t<4||t>top) return NaN;const w=f.wind[Math.min(t-4,f.wind.length-1)].projected;return w.positive.length===1&&w.negative.length===1&&!w.open.length?1:0;};
      add({title:'Exactly one + corner and one − corner',kind:'step',height:40,range:[0,1.25],series:[{get:single,from:4,to:W,color:'#ffffff'}],
        readout:t=>{const x=single(t);return Number.isNaN(x)?'·':x?'a pair':'no pair';}});
      // where the last + and − sit, version by version
      const track=f.plan.radius<0?pairTrack(R):null;
      if(track?.clean){
        const where=id=>`homes ${homesText(f.C.rings[id].homes)}`;
        const gap=a=>a.contacts?`${fmt(a.contacts)} contact${a.contacts>1?'s':''} apart`:`side by side, sharing home${a.shared.length>1?'s':''} ${homesText(a.shared)}`;
        section('The last + and −, by version of the homes');
        table(['Version','+ around','− around',''],[...track.rows.map(r=>[fmt(r.version),where(r.plus[0]),where(r.minus[0]),gap(r.apart)]),
          ...(track.end<top?[[`${fmt(track.end+1)} to ${fmt(top)}`,'no corner turns','','']]:[])],false);
      }else if(track) note(`The field last turns at version ${fmt(track.end)}, around more than one pair of corners.`);
      else note('No corner of this field turns at any version.');
      if(f.plan.radius<0){
        // how long a corner keeps its turn: runs of consecutive versions with the same sign of its winding
        const runs=f.runs||(f.runs=turnRuns(f.wind)), names=id=>homesText(f.C.rings[id].homes.map(i=>homeNumber(R,i)));
        if(runs.runs){
          const x=runs.longest[0], more=runs.longest.length-1, end=f.wind[f.wind.length-1].projected, still=end.positive.length+end.negative.length+end.open.length;
          section('How long a corner keeps its turn');
          table(['Versions in a row',...runs.byLength.slice(1).map((_,k)=>String(k+1))],[['Runs of one corner turning the same way',...runs.byLength.slice(1).map(fmt)]]);
          const line=note(`The longest: <a href="${esc(linkWith({t:x.from,corner:f.C.rings[x.corner].homes.map(i=>homeNumber(R,i)).join(',')}))}">the corner of homes ${names(x.corner)} turns ${x.sign>0?'+':'−'} at version${x.from===x.to?` ${fmt(x.from)}`:`s ${fmt(x.from)} to ${fmt(x.to)}`}</a>`
            +(more?` · ${fmt(more)} more run${more>1?'s':''} of that length`:'')+'.'+(still?'':` Every winding is gone once every home holds every seal, at version ${fmt(f.W)}.`));
          line.querySelector('a').addEventListener('click',e=>{e.preventDefault();stop();S.t=x.from;markCorner(R,x.corner);});
          // a control of this reading: the same seals on the homes in a random order (a record of the command line)
          const tc=TURN_CONTROL, four=x=>x.toFixed(4), signed=x=>`${x[2]<0?'−':'+'}${four(Math.abs(x[2]))} ± ${four(x[3])}`;
          section('Control · the same seals on the homes in a random order');
          table(['Of the corners that turn at a version','seals where the law wrote them','in a random order','difference'],
            [['keep the turn at the next version',tc.stay],['pass it to a corner across a side',tc.step],['lose it',tc.end]].map(([name,x])=>[name,four(x[0]),four(x[1]),signed(x)]));
          note(`${fmt(tc.spheres)} spheres of ${fmt(tc.homes)} homes, each against ${tc.orders===2?'two':fmt(tc.orders)} random orders of its own seals, every home read at its versions ${tc.versions[0]} to ${tc.versions[1]}. A seal keeps its three pages and is placed on another home: every page stays, and which pages sit next to which is redrawn. Within the errors a corner keeps, passes on and loses its turn as often in a random order as where the law wrote the seals. These rates say nothing about how the law places its pages.`
            +`<br>The same numbers: ${cmd(`node tools/janus-readers.mjs corners --homes ${tc.homes} --seeds ${tc.seeds.join('-')} --orders ${tc.orders}`)}`);
        }
        const mid=markOf(R);
        if(mid>=0){
          const turns=cornerTurns(f.wind,mid), lim=Math.max(1,...turns.map(v=>Math.abs(v||0)))+.5, here=t=>t<4||t>top?undefined:turns[Math.min(t-4,turns.length-1)];
          section('The marked corner');
          add({title:`Winding around the corner of homes ${names(mid)}`,kind:'step',height:44,range:[-lim,lim],series:[{get:t=>here(t)??NaN,from:4,to:W,color:'#ffffff'}],
            readout:t=>{const v=here(t);return v===undefined?'·':v===null?'undefined':net(v);}});
          const line=note(`This corner: ${cornerLine(turns)}. <a href="${esc(linkWith({corner:null}))}">Remove the mark</a>`);
          line.querySelector('a').addEventListener('click',e=>{e.preventDefault();markCorner(R,-1);});
        }
      }
      const loops=loopsOf(R);
      if(loops){
        const value=(t,k)=>t>=4&&t<=loops.last&&loops.index[t]?loops.index[t][k]:NaN, both=t=>t>=4&&t<=loops.last&&loops.index[t]?`(${net(loops.index[t][0])}, ${net(loops.index[t][1])})`:'·';
        section('The pair reader of the law · eight homes around two loops');
        add({title:'Net index of each loop, every home at its own version',kind:'step',range:[-1.5,1.5],
          legend:`<span><i style="border-color:${PLUS}"></i>loop of homes ${homesText(loops.loops[0])}</span><span><i style="border-color:${MINUS}"></i>loop of homes ${homesText(loops.loops[1])}</span>`,
          series:[{get:t=>value(t,0),from:4,to:W,color:PLUS},{get:t=>value(t,1),from:4,to:W,color:MINUS}],readout:both});
        const fc=loops.forecast, seeded=String(m.seed)==='1044';
        note((fc?`At version 6 the eight homes hold ${fc.known} of the 60 pages. Each of the ${fc.inputs} legal inputs of the one missing reply (${fc.legal} pages) gives (${net(fc.predicted[0])}, ${net(fc.predicted[1])}) at version 7. Read at version 7: ${both(7)}. At version 8: ${both(8)}.`
          :'At version 6 the eight homes cannot forecast version 7 on this run: the reader of the law stops.')
          +Object.entries(loops.stops).map(([v,why])=>` At version ${v} the reader of the law gives no index: ${esc(why.toLowerCase())}.`).join('')
          +(seeded&&m.input==='pole'?'<br>The control of the law: the pole of home 2 in slot 3 is turned to its opposite, and the pair is gone one version earlier.'
            :seeded?'<br>The record of the law: the pair lasts one interval of versions, 6 to 7, and is gone at version 8. The example was selected after inspection.':''));
      }
      note(`One version is ${TICK.toFixed(4)} on a home's modular hand, π / (6 ln 3). The same version of two homes is no common moment.`);
      return done();
    }
    add({title:'The two sums (X, Y)',kind:'step',legend,series:[{get:count('sums',1),from:4,to:W,color:PLUS},{get:count('sums',-1),from:4,to:W,color:MINUS}],readout:text('sums')});
    section(`${m.observer.label} · its own reading`);
    const spread=t=>{const q=at(t);return q?Math.sqrt(3*q.seals):NaN;};
    add({title:'Lengths of its two vectors',
      legend:`<span><i style="border-color:${cool}"></i>|A|</span><span><i style="border-color:${warm}"></i>|B|</span><span><i class="dash" style="border-color:${ink}"></i>fair, independent signs, √(3 × seals)</span>`,
      series:[{get:t=>at(t)?.a??NaN,from:4,to:W,color:cool},{get:t=>at(t)?.b??NaN,from:4,to:W,color:warm},{get:spread,from:4,to:W,color:ink,dash:'4 3'}],
      readout:t=>{const q=at(t);return q?`${q.a.toFixed(2)} · ${q.b.toFixed(2)} <small>of ${fmt(q.seals)} seals</small>`:'·';}});
    add({title:'Angle between A and B',range:[0,180],
      legend:`<span><i style="border-color:${cool}"></i>degrees</span><span><i class="dash" style="border-color:${ink}"></i>right angle</span>`,
      series:[{get:t=>at(t)?.angle??NaN,from:4,to:W,color:cool},{get:t=>at(t)?90:NaN,from:4,to:W,color:ink,dash:'4 3'}],
      readout:t=>{const q=at(t);return q&&Number.isFinite(q.angle)?`${q.angle.toFixed(1)}°`:'·';}});
    add({title:'Its two sums',
      legend:`<span><i style="border-color:${cool}"></i>X</span><span><i style="border-color:${warm}"></i>Y</span><span><i class="dash" style="border-color:${ink}"></i>±√(3 × seals)</span>`,
      series:[{get:t=>at(t)?.x??NaN,from:4,to:W,color:cool},{get:t=>at(t)?.y??NaN,from:4,to:W,color:warm},{get:spread,from:4,to:W,color:ink,dash:'4 3'},{get:t=>-spread(t),from:4,to:W,color:ink,dash:'4 3'}],
      readout:t=>{const q=at(t);return q?`X ${signed(q.x)} · Y ${signed(q.y)}`:'·';}});
    note(`One version is ${TICK.toFixed(4)} on a home's modular hand, π / (6 ln 3). The same version of two homes is no common moment.`);
    return done();
  }
  section(`${m.observer.label} · its own three replies`);
  const own=document.createElement('p');own.className='status';own.style.margin='.2rem 0 .1rem';
  own.innerHTML=m.own.map((r,k)=>`version ${k+1} · asked about port ${r[1]} · reported ${sign(r[0])} ${sign(r[2])} · ${r[3]>0?'the neighbour found agreement':'the neighbour found a difference'}`).join('<br>');
  host.append(own);
  const at=t=>Math.min(t,R.W);
  section('The seals it holds');
  add({title:'New seals at this version',series:[{get:t=>R.ring[t],from:4,to:R.W,color:cool}],readout:t=>t<4||t>R.W?'·':fmt(R.ring[t])});
  add({title:'Seals held',height:44,series:[{get:t=>R.held[at(t)],from:0,to:W,color:ink}],readout:t=>`${fmt(R.held[at(t)])}${m.settled?` of ${fmt(m.screen_homes)}`:''}`});
  section('Added up from the pages it holds');
  add({title:'Sum of the decisions that arrived at this version',series:[{get:t=>R.inc[t],from:4,to:R.W,color:cool}],readout:t=>t<4||t>R.W?'·':signed(R.inc[t])});
  const band=t=>Math.sqrt(3*R.held[at(t)]);
  add({title:'Running total of all decisions held',
    legend:`<span><i style="border-color:${cool}"></i>total</span><span><i class="dash" style="border-color:${ink}"></i>spread of fair, independent decisions, ±√(3 × seals)</span>`,
    series:[{get:t=>R.total[at(t)],from:4,to:W,color:cool},{get:band,from:4,to:W,color:ink,dash:'4 3'},{get:t=>-band(t),from:4,to:W,color:ink,dash:'4 3'}],
    readout:t=>t<4?'·':`${signed(R.total[at(t)])} <small>spread ±${fmt(Math.round(band(t)))}</small>`});
  const p=m.predicted.more_likely;
  add({title:'A later decision takes the sign the rule makes more likely',range:[.5,1],
    legend:`<span><i style="border-color:${warm}"></i>share of second and third replies on a new axis</span><span><i class="dash" style="border-color:${ink}"></i>predicted ${p.toFixed(4)}</span>`,
    series:[{get:t=>R.likely[at(t)],from:4,to:W,color:warm},{get:()=>p,from:4,to:W,color:ink,dash:'4 3'}],
    readout:t=>Number.isFinite(R.likely[at(t)])?`${R.likely[at(t)].toFixed(4)} <small>of ${fmt(m.series.comparison[at(t)-4][0])}</small>`:'·'});
  add({title:'Replies whose two signs differ',range:[0,1],
    legend:`<span><i style="border-color:${warm}"></i>share of all replies held</span><span><i class="dash" style="border-color:${ink}"></i>one half</span>`,
    series:[{get:t=>R.split[at(t)],from:4,to:W,color:warm},{get:()=>.5,from:4,to:W,color:ink,dash:'4 3'}],
    readout:t=>Number.isFinite(R.split[at(t)])?R.split[at(t)].toFixed(4):'·'});
  note(`A version counts the observer's own commitments. One version is ${TICK.toFixed(4)} on its modular hand.`);
  return done();
}

// The entropy, the angle and the survey experiment and the experiment on two returns open on every run: where the run is not their preparation, the view names the screen of their record.
const RECORDED=['entropy','angles','survey','returns'];
const can=(R,kind)=>kind==='records'||RECORDED.includes(kind)||(LAW_KINDS.includes(kind)?liveable(R.meta):kind==='odds'?!oddsOf(R).why:kind==='pair'?fieldPlan(R)?.radius<0:!!fieldPlan(R));
// the same from a line of the list, before the replay is read
const lineCan=(e,kind)=>kind==='records'||RECORDED.includes(kind)||(LAW_KINDS.includes(kind)?liveable(e):kind==='pair'?e.kind==='sphere'&&e.settled&&e.mesh.complete&&e.mesh.shift===0&&e.screen_homes<=FIELD_HOMES:e.mesh.shift===0);
// an experiment that no stored drawing of this journal can show opens on a screen settled here
const hasCase=kind=>kind==='pair'||kind==='odds'||LAW_KINDS.includes(kind);
const sameJournal=(a,b)=>screenKey(a)===screenKey(b)&&a.seed===b.seed&&a.observer.name===b.observer.name;
const otherDrawing=(R,kind)=>!R.item.local&&!R.item.live&&S.list.find(x=>sameJournal(x,R.item)&&lineCan(x,kind));
function fill(select,kinds,text,value){
  select.textContent='';
  for(const k of kinds) select.append(new Option(text[k],k));
  select.value=value;
}
function setKind(kind,repaint=true){
  const R=S.R, before=kindNow();
  if(R&&!can(R,kind)){
    // the odds need the pages of every home: say why this drawing cannot show them, and which drawing can
    if(kind==='odds'){const other=otherDrawing(R,kind);message(oddsOf(R).why+(other?` Under “Homes drawn”, “${drawnText(other)}” stores them.`:''));}
    kind=fieldPlan(R)?'projected':'records';
  }
  S.pair=kind==='pair';
  S.view=S.pair||FIELDS.includes(kind)?'field':kind;
  if(S.view==='field') S.field=S.pair?'projected':kind;
  for(const b of document.querySelectorAll('#layouts button')) b.setAttribute('aria-pressed',String(b.dataset.layout===S.layout));
  by('field-controls').hidden=S.view!=='field';
  by('case-box').hidden=!S.pair;
  by('view-canvas').hidden=S.view==='records'||RECORDED.includes(S.view);
  by('view-canvas').classList.toggle('odds',S.view==='odds');
  fill(by('field-slice'),SLICES,SLICE_TEXT,sliceNow());
  fill(by('experiment'),KINDS,KIND_TEXT,kind);
  if(!R) return;
  for(const o of by('experiment').options) o.disabled=!can(R,o.value)&&!hasCase(o.value)&&!otherDrawing(R,o.value);
  const whole=fieldPlan(R)?.radius<0, left=LEFT.filter(k=>k!=='held'||whole);
  if(!left.includes(S.left)) S.left='decisions';
  fill(by('colour'),left,LEFT_TEXT,S.left);
  by('colour-box').hidden=!R.every;
  by('layouts').querySelector('[data-layout=screen]').textContent=R.flat?'Screen':'Sphere';
  if(fieldPlan(R)&&!R.field) buildField(R);
  if(S.pair){
    const now=caseOf(R.meta), box=by('case');
    box.textContent='';
    if(!now) box.append(new Option('This run',''));
    for(const c of CASES) box.append(new Option(c.text,c.id));
    box.value=now?now.id:'';
    if(before!=='pair') R.opening=true;
    openPair(R);
  }
  S.cursor=instruments(R);
  if(repaint) paintAll();
}

function saveState(){
  if(!S.R||S.playing||S.R.item.local) return;
  const q=new URLSearchParams(), m=S.R.meta;
  if(S.R.item.live){
    q.set('screen',m.screen_homes);q.set('seed',String(m.seed));q.set('obs',m.observer.local);
    // the input is named where it is not the one this link would open with
    if(m.input!==defaultInput(m.level,m.seed,kindNow())) q.set('input',m.input);
  }else q.set('run',S.R.item.id);
  if(kindNow()!=='projected') q.set('view',kindNow());
  if(S.view==='field'){
    if(S.layout!=='screen') q.set('layout',S.layout);
    if(sliceNow()!==(S.pair?'version':'arriving')) q.set('homes',sliceNow());
    if(markOf(S.R)>=0) q.set('corner',S.corner.join(','));
  }
  if(S.left!==LEFT[0]) q.set('left',S.left);
  if(S.t) q.set('t',S.t);
  const url=new URL(location.href);
  url.pathname=url.pathname.replace(/^\/{2,}/,'/');
  url.search=q.toString().replaceAll('%2C',',');
  if(url.href===location.href) return;
  try{history.replaceState(null,'',url);}catch(e){if(e.name!=='SecurityError') throw e;}
}

async function show(R,first){
  S.R=R;S.pick=-1;
  const plan=fieldPlan(R);
  const t=first&&params.has('t')?Number(params.get('t')):NaN;
  // with no version asked for, the pair experiment opens on its pair
  R.opening=!(Number.isFinite(t)&&t>=0);
  S.t=R.opening?(plan?4+Math.round(.6*(plan.last-4)):Math.min(R.W,4+Math.round(.4*(R.W-4)))):t;
  // the odds open on the last version this drawing counts in full
  if(R.opening&&S.want==='odds'&&can(R,'odds')) S.t=oddsOf(R).exact;
  // the entropy experiment opens where the records of the observer fix its three pages
  if(R.opening&&S.want==='entropy'&&isStudy(R.meta)) S.t=studyStart(R);
  // the angle experiment opens at the last version of the observer, where it holds every seal
  if(R.opening&&S.want==='angles'&&isAngles(R.meta)) S.t=R.W;
  // the survey opens where the records of the observer hold its four pages
  if(R.opening&&S.want==='survey'&&isSurvey(R.meta)) S.t=surveyStart(R);
  // the experiment on two returns opens where the records of the observer hold the three pages of home 0
  if(R.opening&&S.want==='returns'&&isReturns(R.meta)) S.t=returnsStart(R);
  // a replay of about twenty seconds, whatever the length of the journal
  const speeds=[.25,.5,1,2,4,8,16,32], want=(plan?plan.last:R.W)/4/20;
  S.speed=speeds.find(s=>s>=want)||32;by('speed').value=String(S.speed);
  faceObserver();
  runInfo(R);
  chooser(R.item);
  setKind(S.want,false);
  S.want=kindNow();
  paintAll();
}
async function choose(id,first=false){
  const item=S.list.find(e=>e.id===id);
  if(!item) return;
  const token=++S.loading;
  stop();message('');
  by('stage-label').textContent='Reading the replay…';
  try{
    const R=await openReplay(item);
    if(token===S.loading) await show(R,first);
  }catch(e){
    if(token===S.loading){message(e.message);by('stage-label').textContent='';}
  }
}
// a screen of 20 or 80 homes, settled here by the kernel: {level, seed, observer, input}
async function openLive(spec,first=false){
  const token=++S.loading;
  stop();message('');
  by('stage-label').textContent='Reading the kernel…';
  try{
    await loadViews();
    const L=V.live(spec), R=await openReplay(L.meta,L.meta,L.arrays);
    R.run=L.run;
    if(token===S.loading) await show(R,first);
  }catch(e){
    if(token===S.loading){message(e.message);by('stage-label').textContent='';}
  }
}
// a replay written by the exporter on this computer: its .json and its .npz
async function openLocal(files){
  const json=[...files].find(f=>f.name.endsWith('.json')), npz=[...files].find(f=>f.name.endsWith('.npz'));
  if(!json||!npz){message('Choose the two files of one replay: its .json and its .npz.');return;}
  const token=++S.loading;
  stop();message('');
  try{
    const meta=JSON.parse(await json.text()), R=await openReplay({...meta,local:true},meta,await npz.arrayBuffer());
    if(token===S.loading) await show(R,false);
  }catch(e){
    if(token===S.loading) message(`This replay could not be read: ${e.message}`);
  }
}

// ---- transport and pointer
let anim=0,lastTick=0,acc=0;
function playLabel(){by('play').textContent=S.playing?'Pause':S.R&&S.t>=lastFrame(S.R)?'Replay':'Play';}
function stop(){const was=S.playing;S.playing=false;cancelAnimationFrame(anim);anim=0;playLabel();if(was) saveState();}
function tick(now){
  if(!S.playing) return;
  const W=lastFrame(S.R);
  acc+=Math.min(.25,(now-lastTick)/1000)*4*S.speed;lastTick=now;
  if(acc>=1){
    const step=Math.floor(acc);acc-=step;
    S.t=Math.min(W,S.t+step);
    paintAll();
    if(S.t>=W){stop();return;}
  }
  anim=requestAnimationFrame(tick);
}
by('play').addEventListener('click',()=>{
  if(!S.R) return;
  if(S.playing){stop();return;}
  if(S.t>=lastFrame(S.R)){S.t=0;paintAll();}
  S.playing=true;playLabel();lastTick=performance.now();acc=0;anim=requestAnimationFrame(tick);
});
by('prev').addEventListener('click',()=>{stop();S.t=Math.max(0,S.t-1);paintAll();});
by('next').addEventListener('click',()=>{stop();if(S.R) S.t=Math.min(lastFrame(S.R),S.t+1);paintAll();});
by('slider').addEventListener('input',e=>{stop();S.t=Number(e.target.value);paintAll();});
by('speed').addEventListener('change',e=>{S.speed=Number(e.target.value);});
by('zoom-in').addEventListener('click',()=>{cam.zoom=Math.min(40,cam.zoom*1.3);request();});
by('zoom-out').addEventListener('click',()=>{cam.zoom=Math.max(.5,cam.zoom/1.3);request();});
by('recentre').addEventListener('click',()=>{faceObserver();request();});
by('colour').addEventListener('change',e=>{S.left=e.target.value;paintAll();});
by('field-slice').addEventListener('change',e=>{if(S.pair) S.pairSlice=e.target.value;else S.slice=e.target.value;paintAll();});
for(const b of document.querySelectorAll('#layouts button')) b.addEventListener('click',()=>{S.layout=b.dataset.layout;setKind(kindNow());});
by('experiment').addEventListener('change',e=>{
  const R=S.R, kind=S.want=e.target.value;
  message('');
  // the entropy experiment has one record: chosen on another run, it opens the screen of that record
  if(R&&kind==='entropy'&&!isStudy(R.meta)) return openLive(studyCase(R));
  // and so has the angle experiment: it opens the first block of its record
  if(R&&kind==='angles'&&!isAngles(R.meta)) return openLive(anglesCase(R));
  // and the survey: it opens the setting with both second replies asked 0
  if(R&&kind==='survey'&&!isSurvey(R.meta)) return openLive(surveyCase(R));
  // and the experiment on two returns: it opens the questions 1 first and 0 last
  if(R&&kind==='returns'&&!isReturns(R.meta)) return openLive(returnsCase(R));
  if(R&&!can(R,kind)){
    // a field needs every home drawn: the other drawing of the same journal has them
    const other=otherDrawing(R,kind);
    if(other) return choose(other.id);
    if(hasCase(kind)) return openLive(CASES[0]);
  }
  setKind(kind);
});
by('case').addEventListener('change',e=>{const c=CASES.find(x=>x.id===e.target.value);if(c){S.want='pair';openLive(c);}});
document.addEventListener('keydown',e=>{
  if(e.target.closest('input,select,textarea,summary')||(e.key===' '&&e.target.closest('button'))) return;
  if(e.key===' '){e.preventDefault();by('play').click();}
  if(e.key==='ArrowRight') by('next').click();
  if(e.key==='ArrowLeft') by('prev').click();
});

// Drag turns the sphere on both sides together; in a tilted drawing it turns that drawing.
function pointer(G,live,tilted,pickable){
  let drag=null;
  const canvas=G.canvas;
  canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,moved:0};canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{
    if(!drag||!S.R||!live()) return;
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    drag.moved+=Math.abs(dx)+Math.abs(dy);drag.x=e.clientX;drag.y=e.clientY;
    if(tilted()){cam.yaw+=dx*.008;cam.pitch=Math.max(.08,Math.min(1.5,cam.pitch+dy*.006));}
    else if(S.R.flat){cam.pan=[cam.pan[0]+dx,cam.pan[1]+dy];}
    else{const k=2.2/Math.max(120,Math.min(G.width,G.height)*cam.zoom);cam.rot=mul(mul(ry(dx*k),rx(dy*k)),cam.rot);}
    request();
  });
  canvas.addEventListener('pointerup',e=>{
    const d=drag;drag=null;
    if(!d||d.moved>4||!S.R||!pickable()||!S.R.every) return;
    const rect=canvas.getBoundingClientRect(), x=e.clientX-rect.left, y=e.clientY-rect.top;
    let best=-1,depth=-2;
    for(const q of G.hit){
      const s=(ax,ay,bx,by_)=>(bx-ax)*(y-ay)-(by_-ay)*(x-ax);
      const d1=s(q[2],q[3],q[4],q[5]), d2=s(q[4],q[5],q[6],q[7]), d3=s(q[6],q[7],q[2],q[3]);
      if(!((d1<0||d2<0||d3<0)&&(d1>0||d2>0||d3>0))&&q[0]>depth){best=q[8];depth=q[0];}
    }
    S.pick=best;paintAll();
  });
  canvas.addEventListener('wheel',e=>{if(!live()) return;e.preventDefault();cam.zoom=Math.min(40,Math.max(.5,cam.zoom*Math.exp(-e.deltaY*.0015)));request();},{passive:false});
}
pointer(LEFT_G,()=>true,()=>false,()=>true);
pointer(VIEW_G,()=>S.view==='field'||S.view==='growth',()=>S.view==='growth'||S.layout==='history',()=>S.view==='field'&&S.layout==='screen');

// ---- the list of experiments: screen, seed, observer and which homes are drawn
const screenKey=e=>`${e.kind}/${e.level}/${e.radius??'all'}`;
const screenText=e=>e.kind==='slice'?`Level ${e.level} slice · seals from ${fmt(e.radius)} contacts`
  :`${fmt(e.screen_homes)} homes`+(e.settled?'':` · seals from ${fmt(e.radius)} contacts`);
const drawnText=e=>e.mesh.shift?`Cells of ${fmt(4**e.mesh.shift)} homes · the whole journal`:e.mesh.near?`Every home within ${fmt(e.mesh.near)} contacts`:'Every home';
function chooser(item){
  const where=by('where'), seed=by('seed'), observer=by('observer'), drawn=by('drawn');
  const here=!item.local&&liveable(item);
  by('seed-free-box').hidden=!here;by('input-box').hidden=true;by('seed-free').value='';
  if(item.local){where.value='';seed.textContent='';observer.textContent='';by('drawn-box').hidden=true;return;}
  where.value=screenKey(item);
  seed.textContent='';observer.textContent='';
  if(here){
    // settled in this page: any seed, every home as the observer, and the prepared inputs of the law's records
    const seeds=new Set([...LIVE_SEEDS[item.level],...S.list.filter(e=>screenKey(e)===screenKey(item)).map(e=>e.seed)].map(String));
    for(const v of [...seeds].sort((a,b)=>Number(a)-Number(b))) seed.append(new Option(v,v));
    if(!seeds.has(String(item.seed))) seed.append(new Option(String(item.seed),String(item.seed)));
    seed.value=String(item.seed);
    for(let h=0;h<item.screen_homes;h++) observer.append(new Option(`Home ${h}`,String(h)));
    observer.value=String(item.observer.local);
    const inputs=inputsOf(item.level,item.seed);
    fill(by('input'),inputs,INPUT_TEXT,item.input||'seed');
    by('input-box').hidden=inputs.length<2;
    by('drawn-box').hidden=true;
    return;
  }
  const same=S.list.filter(e=>screenKey(e)===screenKey(item)), ofSeed=same.filter(e=>e.seed===item.seed);
  for(const v of new Set(same.map(e=>e.seed))) seed.append(new Option(String(v),String(v)));
  seed.value=String(item.seed);
  for(const e of ofSeed) if(![...observer.options].some(o=>o.value===e.observer.name)) observer.append(new Option(cap(e.observer.label),e.observer.name));
  observer.value=item.observer.name;
  const drawings=ofSeed.filter(e=>e.observer.name===item.observer.name);
  drawn.textContent='';
  for(const e of drawings) drawn.append(new Option(drawnText(e),e.id));
  drawn.value=item.id;
  by('drawn-box').hidden=drawings.length<2;
}
// the stored replay nearest to a choice: the same seed and observer where the screen has them
function nearest(key,seed,name){
  let c=S.list.filter(e=>screenKey(e)===key);
  if(!c.length) return null;
  c=c.filter(e=>e.seed===(c.some(x=>x.seed===seed)?seed:c[0].seed));
  const who=[name,'centre','last'].find(k=>c.some(e=>e.observer.name===k))||c[0].observer.name;
  c=c.filter(e=>e.observer.name===who);
  return c.find(e=>lineCan(e,S.want))||c[0];
}
const SEED=/^\d{1,20}$/;
const validSeed=text=>SEED.test(text)&&BigInt(text)<(1n<<64n);
// what the chooser asks for: a screen settled here, or the nearest stored replay
function chosen(seed=by('seed').value){
  const key=by('where').value, level=LIVE_KEY[key], who=by('observer').value;
  if(level===undefined){
    // a home number of a small screen names the first or the last observer of a stored one
    const e=nearest(key,Number(seed),/^\d+$/.test(who)?(who==='0'?'home0':'last'):who);
    if(e) choose(e.id);
    return;
  }
  const n=20*4**level, home=/^\d+$/.test(who)?Math.min(Number(who),n-1):who==='home0'?0:n-1;
  if(!validSeed(seed)){message('A seed is a whole number from 0 to 2⁶⁴ − 1.');return;}
  const input=!by('input-box').hidden&&inputsOf(level,seed).includes(by('input').value)?by('input').value:defaultInput(level,seed);
  openLive({level,seed,observer:home,input});
}
for(const id of ['where','seed','observer','input']) by(id).addEventListener('change',()=>chosen());
by('seed-free').addEventListener('change',e=>{const text=e.target.value.trim();if(text) chosen(text);});
by('drawn').addEventListener('change',e=>choose(e.target.value));
by('open-local').addEventListener('click',()=>by('local').click());
by('local').addEventListener('change',e=>{if(e.target.files.length) openLocal(e.target.files);e.target.value='';});
Promise.all([fetchOnce('data/janus/screen.json','json'),fetch('data/janus/index.json',{cache:'no-cache'}).then(r=>{if(!r.ok) throw Error('Could not read the list of experiments.');return r.json();})]).then(([T,index])=>{
  S.T=T;S.list=index.experiments;
  const where=by('where'), seen=new Set();
  // the two screens the law is specified on are settled in this page, whether or not a replay of them is stored
  const small=document.createElement('optgroup');small.label='Settled in this page, any seed';
  for(const [key,level] of Object.entries(LIVE_KEY)){seen.add(key);small.append(new Option(`${20*4**level} homes`,key));}
  where.append(small);
  const groups=[['Settled spheres',e=>e.kind==='sphere'&&e.settled],['Level 202 slice',e=>e.kind==='slice'],['Larger spheres, named observers',e=>e.kind==='sphere'&&!e.settled]];
  for(const [name,test] of groups){
    const g=document.createElement('optgroup');g.label=name;
    for(const e of S.list.filter(test)){const k=screenKey(e);if(!seen.has(k)){seen.add(k);g.append(new Option(screenText(e),k));}}
    if(g.children.length) where.append(g);
  }
  // a link names a stored replay (run) or a screen settled here (screen, seed, obs, input)
  const homes=params.get('screen'), level=homes==='20'?0:homes==='80'?1:-1;
  if(level>=0&&!params.has('run')){
    const n=20*4**level, seed=validSeed(params.get('seed')||'')?params.get('seed'):'20261224', obs=Number(params.get('obs'));
    const input=inputsOf(level,seed).includes(params.get('input'))?params.get('input'):defaultInput(level,seed);
    return openLive({level,seed,observer:Number.isInteger(obs)&&obs>=0&&obs<n?obs:n-1,input},true);
  }
  const start=S.list.find(e=>e.id===params.get('run'))||S.list.find(e=>e.kind==='sphere'&&e.level===1&&e.seed===20261224&&e.observer.name==='last')||S.list[0];
  if(start) choose(start.id,true);else openLive(CASES[0],true);
}).catch(e=>message(e.message));
setKind(S.want,false);
