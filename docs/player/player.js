// The player of the Large Defect Collider, for Janus v1, the repair law.
//
// Left: the screen of homes as the repair proceeds. Every home writes three replies (its
// versions 1 to 3), seals them (version 4) and then collects the seals of the homes around
// it, one contact farther per version. The slider is that version, taken by every home at
// once: one legal order of the law's moves. Every legal order leaves the same records.
//
// Right: what one named observer reads from the seals that have reached it. The experiment
// chooses the reading.
//   a field       the reading of every home whose seal the observer holds: two vectors, two
//                 sums or one sum, with the corners the reading turns around. A seal from d
//                 contacts away is d versions old, so the field grows outward from the
//                 observer and each home shows the newest version the observer can work out.
//   records       the observer's own sums and counts, version by version.
//   causal order  every event of a small sphere with its order.
//
// Replays are written by tools/replay/export_janus.py from run folders of the kernel. The
// field is computed here from the stored pages by kernel/janus-fields.js. Nothing on this
// page runs the law.
import {readNpz} from './npz.js?v=6';
import {trace} from './plots.js?v=6';
import {contactRows, corners as screenCorners, readerSteps, windings, entry, vectors, TICK} from '../kernel/janus-fields.js?v=6';

const by=id=>document.getElementById(id);
const fmt=n=>Number(n).toLocaleString('en-US');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const sign=v=>v>0?'+':'−';
const signed=v=>(v<0?'−':'')+fmt(Math.abs(v));
const cap=s=>s[0].toUpperCase()+s.slice(1);
const params=new URLSearchParams(location.search);
const pick=(key,list,fallback)=>list.includes(params.get(key))?params.get(key):fallback;
const KINDS=['projected','sums','decisions','records','order'], FIELDS=['projected','sums','decisions'], SLICES=['arriving','version'], LEFT=['decisions','arrival','held'];
const KIND_TEXT={projected:'Gauge-projected two-sign field',sums:'Two-sign field (X, Y)',decisions:'Decision field U',records:'Records of the observer',order:'Causal order of the events'};
const SLICE_TEXT={arriving:'As their seals arrive',version:'All at one version'};
const LEFT_TEXT={decisions:'Decisions of each home',arrival:'Arrival at the observer',held:'Seals each home holds'};
// want: the experiment asked for. view and field: what the right panel shows for this replay.
const S={list:[],T:null,R:null,want:pick('view',KINDS,'projected'),view:'field',field:'projected',layout:pick('layout',['screen','history'],'screen'),
  slice:pick('homes',SLICES,'arriving'),left:pick('left',LEFT,'decisions'),t:0,playing:false,speed:1,loading:0,cursor:null,pick:-1};
const kindNow=()=>S.view==='field'?S.field:S.view;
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

async function openReplay(item,meta,buf){
  if(!meta) [meta,buf]=await Promise.all([fetchOnce(`data/janus/${item.id}.json`,'json'),fetchOnce(`data/janus/${item.id}.npz`)]);
  const z=await readNpz(buf), T=S.T, m=meta.mesh, n=m.cells, flat=m.flat, W=meta.last_version;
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
  return {item,meta,n,W,flat,every,cell,first,last,pages,P,Q,far,ownRow,here,held,ring,inc,total,likely,split,events:null,field:null};
}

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
    Object.assign(f,{state:'ready',rows,C,F,wind,site,away,dist,events,W:plan.radius<0?4+F.last:plan.last,paint:null});
  }catch(e){
    Object.assign(f,{state:'failed',error:e.message});
  }
  if(S.R===R){S.cursor=instruments(R);paintAll();}
}
const fieldReady=R=>R.field?.state==='ready';
const detector=()=>S.field==='decisions'?null:S.field;
// the observer's reach at the chosen version: the contacts from which it holds seals
const reachAt=(R,t)=>Math.min(Math.min(t,R.W)-4,R.field.plan.radius<0?Infinity:R.field.plan.radius);
// the radius of the reading shown for home i: the newest the observer can work out, or the slider's
const radiusOf=(R,i,t)=>{
  if(S.slice==='version') return t-4;
  const d=R.field.dist[i], reach=reachAt(R,t);
  return d<0||d>reach?-1:reach-d;
};
// the colour of every home for the chosen reading
function fieldPaint(R,t){
  const f=R.field, key=`${S.field}/${S.slice}/${S.slice==='version'?t:reachAt(R,t)}`;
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
  if(S.slice==='version'){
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

// ---- the order of events on a small sphere
function eventOrder(R){
  if(R.events) return R.events;
  const rows=contactRows(base(),R.meta.level,null,R.n), n=R.n, obs=R.meta.observer.local, ac=h=>[rows[3*h],rows[3*h+1],rows[3*h+2]];
  const dist=distances(rows,obs), ecc=Array.from({length:n},(_,h)=>Math.max(...distances(rows,h)));
  const col=Array.from({length:n},(_,h)=>h).sort((a,b)=>dist[a]-dist[b]||a-b), colOf=new Int32Array(n);
  col.forEach((h,j)=>{colOf[h]=j;});
  // events by version: replies 1..3, the seal 4, then one collection per contact of reach
  const ev=[], id=new Map(), key=(h,v)=>h*4096+v;
  for(let v=1;v<=R.W;v++) for(let h=0;h<n;h++) if(v<=4+ecc[h]){id.set(key(h,v),ev.length);ev.push({h,v,pre:[]});}
  for(let h=0;h<n;h++){
    for(let k=0;k<3;k++){
      if(k) ev[id.get(key(h,k+1))].pre.push(id.get(key(h,k)));
      ev[id.get(key(ac(h)[k],4))].pre.push(id.get(key(h,k+1)));      // a reply precedes its questioner's seal
    }
    ev[id.get(key(h,4))].pre.push(id.get(key(h,3)));
    for(let r=1;r<=ecc[h];r++){
      const e=ev[id.get(key(h,4+r))];
      e.pre.push(id.get(key(h,3+r)));
      for(const j of ac(h)) e.pre.push(id.get(key(j,4+Math.min(r-1,ecc[j]))));
    }
  }
  const words=Math.ceil(ev.length/32), past=new Uint32Array(ev.length*words);
  let ordered=0;
  const bits=x=>{x-=(x>>>1)&0x55555555;x=(x&0x33333333)+((x>>>2)&0x33333333);return (((x+(x>>>4))&0x0f0f0f0f)*0x01010101)>>>24;};
  ev.forEach((e,i)=>{
    const row=past.subarray(i*words,(i+1)*words);
    for(const p of e.pre){
      const src=past.subarray(p*words,(p+1)*words);
      for(let w=0;w<words;w++) row[w]|=src[w];
      row[p>>>5]|=1<<(p&31);
    }
    for(let w=0;w<words;w++) ordered+=bits(row[w]);
  });
  const all=ev.length*(ev.length-1)/2;
  return R.events={ev,id,key,past,words,ordered,unordered:all-ordered,dist,colOf,n,obs,rings:Math.max(...dist)};
}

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
function faceObserver(){
  const R=S.R;
  cam.zoom=1;cam.pan=[0,0];cam.yaw=-.55;cam.pitch=.5;
  if(!R||R.flat){cam.rot=[1,0,0,0,1,0,0,0,1];return;}
  const [x,y,z]=[R.here[0],R.here[1]+.3,R.here[2]];
  cam.rot=mul(rx(Math.atan2(y,Math.hypot(x,z))),ry(-Math.atan2(x,z)));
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
function drawScreen(G){
  clear(G);
  const R=S.R;
  if(!R) return;
  cells(R,G,i=>homeColour(R,i,S.t));
  tags(R,G);
}

function drawView(G){
  clear(G);
  const R=S.R;
  if(!R||S.view==='records') return;
  if(S.view==='order') return drawOrder(R,G);
  if(!fieldReady(R)) return;
  const ctx=G.ctx, f=R.field, t=S.t, n=R.n, tone=t>=4?fieldPaint(R,t):null, marks=marksAt(R,t);
  const colourOf=i=>tone&&tone.rad[i]>=0?[tone.rgb[3*i],tone.rgb[3*i+1],tone.rgb[3*i+2]]:UNKNOWN;
  if(S.layout==='history'){
    // the place on the chart around the observer, and the version of each home as height
    const r=Math.min(G.width,G.height)*.43*cam.zoom, cx=G.width/2+cam.pan[0], cy=G.height/2+cam.pan[1];
    const cy2=Math.cos(cam.yaw), sy=Math.sin(cam.yaw), cp=Math.cos(cam.pitch), sp=Math.sin(cam.pitch), H=1.25, span=Math.max(1,f.W-4);
    const rr=r*.82, oy=cy+rr*.12;
    const proj=(u,v,h)=>{const x=u*cy2+v*sy, zz=-u*sy+v*cy2, y=(h-.5)*H;return [cx+rr*x,oy-rr*(y*cp-zz*sp),y*sp+zz*cp];};
    const own=S.slice==='arriving'?reachAt(R,t):Math.min(t,f.W)-4, lo=proj(0,0,0), hi=proj(0,0,1), now=proj(0,0,Math.max(0,Math.min(1,own/span))), tris=[];
    if(tone) for(let i=0;i<n;i++){
      if(tone.rad[i]<0||R.far[i]) continue;
      const h=tone.rad[i]/span, a=proj(R.Q[6*i],R.Q[6*i+1],h), b=proj(R.Q[6*i+2],R.Q[6*i+3],h), c=proj(R.Q[6*i+4],R.Q[6*i+5],h);
      tris.push([a[2]+b[2]+c[2],colourOf(i),a[0],a[1],b[0],b[1],c[0],c[1],i]);
    }
    tris.sort((p,q)=>p[0]-q[0]);
    ctx.strokeStyle='rgba(128,231,238,.45)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(lo[0],lo[1]);ctx.lineTo(hi[0],hi[1]);ctx.stroke();
    // every winding the observer can work out so far, at its place and version
    const name=detector(), reach=t<4?-1:S.slice==='version'?Infinity:reachAt(R,t), newest=new Set(marks);
    const dot=(e,big)=>{
      const a=f.site[2*e[0]], k=f.site[2*e[0]+1];
      if(R.far[a]) return;
      const p=proj(R.Q[6*a+2*k],R.Q[6*a+2*k+1],e[1]/span);
      ctx.fillStyle=e[2]>0?PLUS:MINUS;ctx.beginPath();ctx.arc(p[0],p[1],big?5:2.4,0,2*Math.PI);ctx.fill();
      if(big){ctx.strokeStyle='#061012';ctx.lineWidth=1.2;ctx.stroke();}
    };
    if(name&&t>=4){
      ctx.globalAlpha=.8;
      for(const e of f.events[name]){if(e[3]>reach) break;if(S.slice==='version'&&e[1]>t-4) continue;if(!newest.has(e)) dot(e,false);}
      ctx.globalAlpha=1;
    }
    paint(ctx,tris,false,.88);
    for(const e of marks) dot(e,true);
    ctx.fillStyle='#c5ffff';ctx.beginPath();ctx.arc(now[0],now[1],3.5,0,2*Math.PI);ctx.fill();
    ctx.font='11px "IBM Plex Mono",ui-monospace,Menlo,monospace';ctx.fillStyle='#9ab4b5';ctx.textAlign='left';ctx.textBaseline='middle';
    ctx.fillText(`version ${fmt(f.W)}`,hi[0]+8,hi[1]);ctx.fillText('version 4',lo[0]+8,lo[1]+10);
    return;
  }
  const place=cells(R,G,colourOf);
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
  tags(R,G);
}

function drawOrder(R,G){
  const ctx=G.ctx, width=G.width, height=G.height;
  const E=eventOrder(R), t=S.t, n=E.n, L=46, Rt=14, T0=58, B=74;
  const colW=(width-L-Rt)/n, rowH=(height-T0-B)/Math.max(1,R.W-1), rad=n<=20?4.2:2.4;
  const X=h=>L+(E.colOf[h]+.5)*colW, Y=v=>height-B-(v-1)*rowH;
  const me=t>=1?E.id.get(E.key(E.obs,Math.min(t,R.W))):-1;
  const mine=i=>me>=0&&(i===me||((E.past[me*E.words+(i>>>5)]>>>(i&31))&1));
  ctx.lineWidth=1;
  for(const bright of [false,true]){
    ctx.strokeStyle=bright?'rgba(128,231,238,.5)':'rgba(128,160,170,.12)';
    ctx.beginPath();
    E.ev.forEach((e,i)=>{
      if(!!mine(i)!==bright) return;
      for(const p of e.pre){const s=E.ev[p];ctx.moveTo(X(s.h),Y(s.v));ctx.lineTo(X(e.h),Y(e.v));}
    });
    ctx.stroke();
  }
  E.ev.forEach((e,i)=>{
    const own=mine(i);
    ctx.fillStyle=i===me?'#ffffff':own?(e.v<=3?'#ffc57c':e.v===4?'#3fd1b1':'#80e7ee'):e.v<=t?'#3b6166':'#22393c';
    ctx.beginPath();ctx.arc(X(e.h),Y(e.v),i===me?rad+2:rad,0,2*Math.PI);ctx.fill();
  });
  ctx.font='10.5px "IBM Plex Mono",ui-monospace,Menlo,monospace';ctx.fillStyle='#9ab4b5';ctx.textBaseline='middle';ctx.textAlign='right';
  for(let v=1;v<=R.W;v++) if(R.W<=12||v%2===1||v===R.W) ctx.fillText(String(v),L-12,Y(v));
  ctx.save();ctx.translate(12,height/2);ctx.rotate(-Math.PI/2);ctx.textAlign='center';ctx.fillText('version of each home',0,0);ctx.restore();
  ctx.textAlign='center';
  for(let d=0;d<=E.rings;d++){
    const hs=[];for(let h=0;h<n;h++) if(E.dist[h]===d) hs.push(X(h));
    const a=Math.min(...hs), b=Math.max(...hs);
    ctx.strokeStyle='#34575b';ctx.beginPath();ctx.moveTo(a-colW*.35,height-B+12);ctx.lineTo(b+colW*.35,height-B+12);ctx.stroke();
    ctx.fillText(String(d),(a+b)/2,height-B+23);
  }
  ctx.textAlign='right';ctx.fillText(`contacts from ${R.meta.observer.label}`,width-Rt,height-B+38);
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
  const swatch=(c,text,ring)=>`<span><i style="background:${css(c)}${ring?';outline:1px solid #34575b':''}"></i>${text}</span>`;
  let legend, caption;
  if(!R.every) legend=swatch(arrivalColour(4,R.W),`every seal of the cell reached ${esc(who)}, early`)+swatch(arrivalColour(R.W,R.W),'late')+swatch(PART,'some seals of the cell')+swatch(QUIET,'written, not received');
  else if(S.left==='held') legend=swatch(QUIET,'holds few seals')+swatch([63,209,177],'holds most')+swatch([214,255,250],'holds every seal')+swatch(FRESH,`reached ${esc(who)} at this version`);
  else if(S.left==='arrival') legend=swatch(arrivalColour(4,R.W),`reached ${esc(who)} early`)+swatch(arrivalColour(R.W,R.W),'late')+swatch(FRESH,'at this version')+swatch(QUIET,'written, not received');
  else legend=SUM_RGB.map((c,k)=>swatch(c,SUM_TEXT[k])).join('')+swatch(FRESH,`reached ${esc(who)} at this version`)+swatch(mix(UNKNOWN,SUM_RGB[3],.3),'dim: not received');
  caption=`Every home takes the same version at once: one legal order of the law's moves, and every legal order leaves the same records. A seal travels one contact per version. Bright: the seals ${esc(who)} holds.`+(R.every?'':` Each drawn cell stands for ${fmt(4**m.mesh.shift)} homes.`);
  if(S.pick>=0&&R.every){
    const i=S.pick, f=R.first[i], k=Math.min(t,3);
    caption=`${nameOf(R,i)} at its version ${fmt(t)} · ${k?sealText(R,i,k):'nothing written'}${t>=4?` · ${f&&f<=t?`${esc(who)} holds its seal since version ${fmt(f)}`:`${esc(who)} does not hold its seal`}`:''}`;
  }
  by('stage-label').textContent=label;
  by('legend').innerHTML=legend;
  by('caption').innerHTML=caption;
  // right: what the observer reads
  by('view-title').textContent=S.view==='order'?'The order of the events':`What ${who} reads`;
  let vlabel='', vlegend='', vcaption='';
  if(S.view==='order'){
    const E=eventOrder(R), me=t>=1?E.id.get(E.key(E.obs,own)):-1;
    let before=0;
    if(me>=0) for(let w=0;w<E.words;w++){let x=E.past[me*E.words+w];while(x){x&=x-1;before++;}}
    vlabel=`${Who} at its version ${fmt(own)} · ${fmt(before)} of ${fmt(E.ev.length)} events precede it`;
    vlegend=`<span><i style="background:#ffc57c"></i>reply</span><span><i style="background:#3fd1b1"></i>seal</span><span><i style="background:#80e7ee"></i>collection</span><span><i style="background:#3b6166"></i>written, not before this version of ${esc(who)}</span>`;
    vcaption=`Every reply, seal and collection of the ${fmt(E.n)} homes, one column per home, with the arrows of dependence. ${fmt(E.ordered)} pairs of events have an order and ${fmt(E.unordered)} have none. Bright: what precedes the chosen version of ${esc(who)}.`;
  }else if(S.view==='field'){
    const f=R.field;
    if(!fieldReady(R)) vlabel=f?.state==='failed'?`The field could not be worked out: ${f.error}`:`Working out the field from the seals… ${Math.round(100*(f?.progress||0))}%`;
    else{
      const marks=marksAt(R,t), plus=marks.filter(e=>e[2]>0).length, minus=marks.length-plus, name=detector();
      const far=f.plan.radius>=0&&own-4>f.plan.radius?` · worked out here to ${fmt(f.plan.radius)} contacts`:'';
      if(t<4) vlabel=`${Who} at its version ${t} · it holds no seal yet`;
      else if(S.slice==='arriving') vlabel=`${Who} at its version ${fmt(own)} · ${(reach*TICK).toFixed(3)} on its modular hand since its seal · seals from ${fmt(reach)} contacts${far}`+(name?` · windings + ${plus} − ${minus}`:'');
      else vlabel=`Every home at its own version ${fmt(t)} · ${((t-4)*TICK).toFixed(3)} on its modular hand since its seal`+(name?` · windings + ${plus} − ${minus}`:'');
      const wheel=text=>`<span><i style="width:4.4rem;border-radius:2px;background:${WHEEL}"></i>${text}</span>`;
      const dark=text=>`<span><i style="background:${css(phase(0,0,[]))};outline:1px solid #34575b"></i>${text}</span>`;
      const turn=`<span><i style="background:#061012;outline:1.5px solid ${PLUS}"></i>turns once, +</span><span><i style="background:#061012;outline:1.5px solid ${MINUS}"></i>−</span>`;
      const none=swatch(UNKNOWN,S.slice==='arriving'?'no seal yet':'not worked out',true);
      const what=S.field==='projected'?`Colour: the direction of Z = (|A|² − |B|², 2A·B), where A and B add a home's two reported signs along their ports. Marked: corners that Z turns around once.`
        :S.field==='sums'?`Colour: the direction of (X, Y), the sums of a home's two reported signs. Marked: corners that (X, Y) turns around once.`
        :`Colour: U, the sum of the decisions a home holds. One number has no direction, so nothing turns around a corner.`;
      vlegend=(S.field==='projected'?wheel('direction of Z')+dark('A and B equal, at right angles')+turn:S.field==='sums'?wheel('direction of (X, Y)')+dark('both small')+turn
        :swatch(SUM_RGB[0],'more differences')+swatch(SUM_RGB[3],'more agreements'))+none;
      const how=S.slice==='arriving'?`What ${esc(who)} can work out from the seals it holds: a home d contacts away at its version ${fmt(own)} − d.`
        :`Every home at one version, worked out from the seals ${esc(who)} holds ${f.plan.radius<0?'at its last version':`within ${fmt(f.plan.radius)} contacts`}.`;
      vcaption=`${how} ${what}`+(S.layout==='history'?` Upward: the version of each home. Dots: windings found so far.`:'');
      if(S.pick>=0&&t>=4){
        const q=readingOf(R,S.pick,radiusOf(R,S.pick,t));
        vcaption=q?`${nameOf(R,S.pick)} at its version ${fmt(q.version)}, ${fmt(q.seals)} seals · |A| ${q.a.toFixed(2)} · |B| ${q.b.toFixed(2)} · angle between them ${Number.isFinite(q.angle)?q.angle.toFixed(0)+'°':'·'} · X ${signed(q.x)} · Y ${signed(q.y)} · U ${signed(q.u)}`
          :`${nameOf(R,S.pick)}: ${esc(who)} cannot work out a reading of this home at its version ${fmt(own)}.`;
      }else if(name) vcaption+=` <span class="status">The detector and the filling between homes are choices of this reader. A winding is no charge and no particle.</span>`;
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
  by('run-info').innerHTML=`<b>Janus v1</b>, the repair law · ${where} · seed ${m.seed} · ${homes} · ${esc(o.label)} · versions 1 to ${fmt(m.last_version)} · ${state}${src}`;
}

function instruments(R){
  const host=by('traces'), m=R.meta, cursors=[], W=lastFrame(R);
  host.textContent='';
  const onScrub=t=>{stop();S.t=t;paintAll();};
  const add=o=>cursors.push(trace(host,{W,P:W,onScrub,...o}));
  const section=text=>{const p=document.createElement('p');p.className='trace-section';p.textContent=text;host.append(p);};
  const ink='#a9c6c8', cool='#80e7ee', warm='#ffc57c';
  if(S.view==='order') return ()=>{};
  if(S.view==='field'){
    if(!fieldReady(R)) return ()=>{};
    const f=R.field, me=R.ownRow, top=f.W, at=t=>t<4||t>top?null:readingOf(R,me,Math.min(t,R.W)-4);
    const count=(name,sgn)=>t=>t<4||t>top?NaN:sgn*f.wind[Math.min(t-4,f.wind.length-1)][name][sgn>0?'positive':'negative'].length;
    const text=name=>t=>{if(t<4||t>top) return '·';const w=f.wind[Math.min(t-4,f.wind.length-1)][name];return `+ ${w.positive.length} &nbsp;− ${w.negative.length}${w.open.length?` <small>${w.open.length} undefined</small>`:''}${w.certified?.length?` <small>${w.certified.length} with A and B at right angles</small>`:''}`;};
    const legend=`<span><i style="border-color:${PLUS}"></i>corners turned around once, +</span><span><i style="border-color:${MINUS}"></i>−, drawn downward</span>`;
    section(`Windings · every home at one version${f.plan.radius<0?'':`, within ${fmt(f.plan.radius)} contacts`}`);
    add({title:'Z of the two vectors A and B',kind:'step',legend,series:[{get:count('projected',1),from:4,to:W,color:PLUS},{get:count('projected',-1),from:4,to:W,color:MINUS}],readout:text('projected')});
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
    const note=document.createElement('p');note.className='status';note.style.margin='.8rem 0 0';
    note.textContent=`One version is ${TICK.toFixed(4)} on a home's modular hand, π / (6 ln 3). The same version of two homes is no common moment.`;
    host.append(note);
    return t=>{for(const c of cursors) c(t);};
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
  const note=document.createElement('p');note.className='status';note.style.margin='.8rem 0 0';
  note.textContent=`A version counts the observer's own commitments. One version is ${TICK.toFixed(4)} on its modular hand.`;
  host.append(note);
  return t=>{for(const c of cursors) c(t);};
}

const canOrder=R=>R.meta.kind==='sphere'&&R.meta.screen_homes<=80&&R.meta.settled&&R.meta.mesh.complete;
const can=(R,kind)=>kind==='records'||(kind==='order'?canOrder(R):!!fieldPlan(R));
// the same from a line of the list, before the replay is read
const lineCan=(e,kind)=>kind==='records'||(kind==='order'?e.kind==='sphere'&&e.settled&&e.screen_homes<=80&&e.mesh.complete:e.mesh.shift===0);
const sameJournal=(a,b)=>screenKey(a)===screenKey(b)&&a.seed===b.seed&&a.observer.name===b.observer.name;
function fill(select,kinds,text,value){
  select.textContent='';
  for(const k of kinds) select.append(new Option(text[k],k));
  select.value=value;
}
function setKind(kind,repaint=true){
  const R=S.R;
  if(R&&!can(R,kind)) kind=kind==='order'&&fieldPlan(R)?'projected':'records';
  S.view=FIELDS.includes(kind)?'field':kind;
  if(S.view==='field') S.field=kind;
  for(const b of document.querySelectorAll('#layouts button')) b.setAttribute('aria-pressed',String(b.dataset.layout===S.layout));
  by('field-controls').hidden=S.view!=='field';
  by('view-canvas').hidden=S.view==='records';
  fill(by('field-slice'),SLICES,SLICE_TEXT,S.slice);
  fill(by('experiment'),KINDS,KIND_TEXT,kind);
  if(!R) return;
  for(const o of by('experiment').options) o.disabled=!can(R,o.value)&&!(!R.item.local&&S.list.some(e=>sameJournal(e,R.item)&&lineCan(e,o.value)));
  const whole=fieldPlan(R)?.radius<0, left=LEFT.filter(k=>k!=='held'||whole);
  if(!left.includes(S.left)) S.left='decisions';
  fill(by('colour'),left,LEFT_TEXT,S.left);
  by('colour-box').hidden=!R.every;
  by('layouts').querySelector('[data-layout=screen]').textContent=R.flat?'Screen':'Sphere';
  if(fieldPlan(R)&&!R.field) buildField(R);
  S.cursor=instruments(R);
  if(repaint) paintAll();
}

function saveState(){
  if(!S.R||S.playing||S.R.item.local) return;
  const q=new URLSearchParams();
  q.set('run',S.R.item.id);
  if(kindNow()!==KINDS[0]) q.set('view',kindNow());
  if(S.view==='field'){
    if(S.layout!=='screen') q.set('layout',S.layout);
    if(S.slice!==SLICES[0]) q.set('homes',S.slice);
  }
  if(S.left!==LEFT[0]) q.set('left',S.left);
  if(S.t) q.set('t',S.t);
  const url=new URL(location.href);
  url.pathname=url.pathname.replace(/^\/{2,}/,'/');
  url.search=q.toString();
  if(url.href===location.href) return;
  try{history.replaceState(null,'',url);}catch(e){if(e.name!=='SecurityError') throw e;}
}

async function show(R,first){
  S.R=R;S.pick=-1;
  const plan=fieldPlan(R);
  const t=first&&params.has('t')?Number(params.get('t')):NaN;
  S.t=Number.isFinite(t)&&t>=0?t:plan?4+Math.round(.6*(plan.last-4)):Math.min(R.W,4+Math.round(.4*(R.W-4)));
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
by('field-slice').addEventListener('change',e=>{S.slice=e.target.value;paintAll();});
for(const b of document.querySelectorAll('#layouts button')) b.addEventListener('click',()=>{S.layout=b.dataset.layout;setKind(kindNow());});
by('experiment').addEventListener('change',e=>{
  const R=S.R, kind=S.want=e.target.value;
  // a field needs every home drawn: the other drawing of the same journal has them
  const other=R&&!can(R,kind)&&!R.item.local&&S.list.find(x=>sameJournal(x,R.item)&&lineCan(x,kind));
  if(other) choose(other.id);else setKind(kind);
});
document.addEventListener('keydown',e=>{
  if(e.target.closest('input,select,textarea,summary')||(e.key===' '&&e.target.closest('button'))) return;
  if(e.key===' '){e.preventDefault();by('play').click();}
  if(e.key==='ArrowRight') by('next').click();
  if(e.key==='ArrowLeft') by('prev').click();
});

// Drag turns the sphere on both sides together; in the 2+1D drawing it turns that drawing.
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
pointer(VIEW_G,()=>S.view==='field',()=>S.layout==='history',()=>S.view==='field'&&S.layout==='screen');

// ---- the list of experiments: screen, seed, observer and which homes are drawn
const screenKey=e=>`${e.kind}/${e.level}/${e.radius??'all'}`;
const screenText=e=>e.kind==='slice'?`Level ${e.level} slice · seals from ${fmt(e.radius)} contacts`
  :`${fmt(e.screen_homes)} homes`+(e.settled?'':` · seals from ${fmt(e.radius)} contacts`);
const drawnText=e=>e.mesh.shift?`Cells of ${fmt(4**e.mesh.shift)} homes · the whole journal`:e.mesh.near?`Every home within ${fmt(e.mesh.near)} contacts`:'Every home';
function chooser(item){
  const where=by('where'), seed=by('seed'), observer=by('observer'), drawn=by('drawn');
  if(item.local){where.value='';seed.textContent='';observer.textContent='';by('drawn-box').hidden=true;return;}
  const same=S.list.filter(e=>screenKey(e)===screenKey(item)), ofSeed=same.filter(e=>e.seed===item.seed);
  where.value=screenKey(item);
  seed.textContent='';
  for(const v of new Set(same.map(e=>e.seed))) seed.append(new Option(String(v),String(v)));
  seed.value=String(item.seed);
  observer.textContent='';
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
const chosen=()=>nearest(by('where').value,Number(by('seed').value),by('observer').value);
for(const id of ['where','seed','observer']) by(id).addEventListener('change',()=>{const e=chosen();if(e) choose(e.id);});
by('drawn').addEventListener('change',e=>choose(e.target.value));
by('open-local').addEventListener('click',()=>by('local').click());
by('local').addEventListener('change',e=>{if(e.target.files.length) openLocal(e.target.files);e.target.value='';});
Promise.all([fetchOnce('data/janus/screen.json','json'),fetch('data/janus/index.json',{cache:'no-cache'}).then(r=>{if(!r.ok) throw Error('Could not read the list of experiments.');return r.json();})]).then(([T,index])=>{
  S.T=T;S.list=index.experiments;
  const where=by('where'), seen=new Set();
  const groups=[['Settled spheres',e=>e.kind==='sphere'&&e.settled],['Level 202 slice',e=>e.kind==='slice'],['Larger spheres, named observers',e=>e.kind==='sphere'&&!e.settled]];
  for(const [name,test] of groups){
    const g=document.createElement('optgroup');g.label=name;
    for(const e of S.list.filter(test)){const k=screenKey(e);if(!seen.has(k)){seen.add(k);g.append(new Option(screenText(e),k));}}
    if(g.children.length) where.append(g);
  }
  const start=S.list.find(e=>e.id===params.get('run'))||S.list.find(e=>e.kind==='sphere'&&e.level===1&&e.seed===20261224&&e.observer.name==='last')||S.list[0];
  if(start) choose(start.id,true);else message('No experiment is stored yet.');
}).catch(e=>message(e.message));
setKind(S.want,false);
