// Orthographic 3D volume. Fine graticules are coordinate guides; bright shells,
// intervals and cones are drawn exclusively from the selected acquisition.
export { loadVolumeScene } from './player-volume-data.js';
import {tagStyles,drawTag} from './player-tags.js';
import {canvasHelp} from './player-help.js';
import {volumeTargets,volumeSummary,shellExplanation,localExplanation,centerExplanation,coordinateExplanation,guideGrid} from './player-volume-help.js';

const TAU = Math.PI * 2;
const clamp = (x, lo, hi) => Math.min(hi,Math.max(lo,x));
const rgb = (r,g,b,alpha=1) => 'rgba('+r+','+g+','+b+','+clamp(alpha,0,1)+')';
const lineGreen = alpha => rgb(74,228,133,alpha);
const mint = alpha => rgb(176,255,201,alpha);
const turquoise = alpha => rgb(92,220,202,alpha);
const tagColors=Object.fromEntries(Object.entries(tagStyles).map(([key,hex])=>{
  const channels=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  return [key,alpha=>rgb(...channels,alpha)];
}));
const scale = (p,n) => p.map(v=>v*n);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit = a => scale(a,1/Math.hypot(...a));
const angularRing = (steps,point) => Array.from({length:steps+1},(_,i)=>point(TAU*i/steps));
const meridian = (a,steps) => angularRing(steps,t=>[Math.cos(t)*Math.cos(a),Math.sin(t),Math.cos(t)*Math.sin(a)]);
const parallel = (h,steps) => angularRing(steps,t=>[Math.sqrt(1-h*h)*Math.cos(t),h,Math.sqrt(1-h*h)*Math.sin(t)]);

// Every latitude is sampled with equal arc spacing. The point lattice always
// fills the sphere uniformly, even when the source file lacks sky positions.
const parallels = Array.from({length:15},(_,i)=>parallel((i-7)/8,96));
const meridians = Array.from({length:12},(_,i)=>meridian(i*Math.PI/12,96));
const shellGrid = [parallels[7],parallels[3],parallels[11],meridians[0],meridians[4],meridians[8]];
const graticule = [];
for (let row=1;row<70;row++) {
  const a=Math.PI*row/70, r=Math.sin(a), n=Math.max(4,Math.round(144*r));
  for (let i=0;i<n;i++) {
    const az=TAU*(i+(row%2)*.5)/n;
    graticule.push([r*Math.cos(az),Math.cos(a),r*Math.sin(az)]);
  }
}

function line(ctx, points, color, width=1) {
  if(points.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(points[0][0],points[0][1]);
  for(let i=1;i<points.length;i++) ctx.lineTo(points[i][0],points[i][1]);
  ctx.lineWidth=width;
  ctx.strokeStyle=color;
  ctx.stroke();
}
function circle(ctx,x,y,r,color,stroke=false,width=1) {
  if(r<=0) return;
  ctx.beginPath(); ctx.arc(x,y,r,0,TAU);
  if(stroke){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
  else{ctx.fillStyle=color;ctx.fill();}
}
function glow(ctx,x,y,r,stops) {
  if(r <= 0) return;
  const fill=ctx.createRadialGradient(x,y,0,x,y,r);
  for(const [position,color] of stops)fill.addColorStop(position,color);
  circle(ctx,x,y,r,fill);
}
function camera(width,height,yaw,pitch) {
  const radius=Math.min(width*.412,height*.390),cx=width*.5,cy=height*.505;
  const c=Math.cos(yaw),s=Math.sin(yaw),t=Math.cos(pitch),u=Math.sin(pitch);
  function project(v,r=1) {
    const dx=v[0]*c+v[2]*s, z=-v[0]*s+v[2]*c;
    return [cx+radius*r*dx,cy-radius*r*(v[1]*t-z*u),r*(v[1]*u+z*t)];
  }
  return {cx,cy,radius,project,height};
}
function segmentGrid(ctx, camera, mesh, radius, color, width=1) {
  const {project} = camera;
  for(const path of mesh){
    const points=path.map(v=>project(v,radius));
    let start=0;
    for(let i=1;i<points.length;i++) {
      if((points[i][2]>0) === (points[start][2]>0) && i<points.length-1)continue;
      line(ctx,points.slice(start,i+1),color(points[start][2]>0),width);
      start=i;
    }
  }
}
function backdrop(ctx,w,h,cam,empty) {
  const {cx,cy,radius:r,project}=cam;
  ctx.clearRect(0,0,w,h);
  ctx.save();ctx.globalAlpha=empty?.38:.49;
  glow(ctx,cx,cy,r*1.2,[[0,rgb(11,57,35,.20)],[.67,rgb(9,47,29,.18)],[.82,rgb(14,61,36,.3)],[1,lineGreen(0)]]);
  const shine=ctx.createRadialGradient(cx-r*.25,cy-r*.32,r*.06,cx,cy,r);
  shine.addColorStop(0,rgb(4,20,14,.38));
  shine.addColorStop(.70,rgb(5,24,16,.58));
  shine.addColorStop(.98,rgb(25,65,38,.58));
  shine.addColorStop(1,rgb(55,136,80,.56));
  circle(ctx,cx,cy,r,shine);

  const latticeColors=[lineGreen(empty?.07:.095),lineGreen(empty?.13:.22),lineGreen(empty?.21:.32),mint(empty?.29:.44)];
  const pointBuckets=[[],[],[],[]];
  for(const point of graticule) {
    const p=project(point);
    if (p[2] < -.25)continue;
    const rim=Math.pow(1-Math.abs(p[2]),2), facing=Math.max(0,p[2]);
    const band=Math.floor(clamp((rim*.68+facing*.16+(point[1]+1)*.08)*4,0,3));
    pointBuckets[band].push(p);
  }
  const weight=clamp(r/180,.65,1.35);
  pointBuckets.forEach((bucket,i)=>{
    ctx.fillStyle=latticeColors[i];
    const size=(i===3?1.03:.78)*weight;
    for(const p of bucket)ctx.fillRect(p[0],p[1],size,size);
  });
  segmentGrid(ctx,cam,parallels,1,front=>lineGreen(front?.23:.065),.66);
  segmentGrid(ctx,cam,meridians,1,front=>lineGreen(front?.22:.06),.62);
  segmentGrid(ctx,cam,[parallels[7],meridians[2]],1,front=>lineGreen(front?.56:.13),.86);
  circle(ctx,cx,cy,r,lineGreen(.42),true,.8);
  circle(ctx,cx,cy,r+2.5,lineGreen(.105),true,.7);

  // Front and back of the equatorial scale project onto different arcs.
  for(let i=0;i<144;i++) {
    const a=TAU*i/144, v=[Math.cos(a),0,Math.sin(a)];
    const p=project(v),tick=i%12===0?.055:i%3===0?.025:.011;
    line(ctx,[p,project(v,1+tick)],lineGreen(p[2]>0?.6:.16),i%12===0?1.1:.66);
  }
  ctx.restore();
}
// Load classes share an angularly uniform shell. The histogram below the sphere
// carries the actual class counts. No point in the texture is a localized origin.
const loadPalette=[[177,250,93],[44,251,127],[79,248,229]];
const sampleColors=[(a)=>rgb(177,250,93,a),lineGreen,turquoise];
function shell(ctx,cam,record,latest,phase,previous) {
  const {radius,cx,cy,project}=cam, d=record.radius, r=radius*d;
  if(!r)return;
  const loads=record.loads;
  const hue=loads ? [0,1,2].map(j=>Math.round(loads.reduce((sum,n,i)=>sum+n*loadPalette[i][j],0)/record.count)) : [73,253,157];
  const col=a=>rgb(...hue,a), intensity=Math.min(1,.48+.55*Math.log1p(record.count)/Math.log(24));
  if(!latest) {
    circle(ctx,cx,cy,r,col(.27*intensity),true,.8);
    segmentGrid(ctx,cam,[parallels[7]],d,front=>col(front?.17:.06),.7);
    return;
  }
  // The luminous layer fills the spherical cross-section. Its geometric radius
  // is entirely determined by the observed version, even on a paused frame.
  glow(ctx,cx,cy,r*1.08,[[0,col(.09*intensity)],[.43,col(.16*intensity)],[.77,col(.38*intensity)],
    [.87,col(.53*intensity)],[.92,col(.76*intensity)],[.93,mint(.69*intensity)],[.97,col(.18*intensity)],[1,col(0)]]);
  circle(ctx,cx,cy,r,mint(.81),true,1.6);
  segmentGrid(ctx,cam,shellGrid,d,front=>col(front?.61:.18),1);
  // A sweep inside the newly attested layer marks its acquisition. It never
  // crosses the actual receipt boundary or anticipates an unreceived report.
  const inner=Math.max(0,previous || 0), sweep=(inner+(d-inner)*(.17+.83*phase))*radius;
  circle(ctx,cx,cy,sweep,col(.67-.39*phase),true,Math.max(1,radius*.013*(1-phase)));
  const stride=Math.max(2,Math.round(24/(1+Math.sqrt(record.count))));
  for(let i=0;i<graticule.length;i+=stride) {
    const pt=project(graticule[i],d), facing=pt[2]/d;
    if(facing<-.30)continue;
    const size=Math.max(.7,r/175)*(1+.48*(1-Math.abs(facing)));
    ctx.fillStyle=mint(.20+.48*(1-Math.abs(facing)));
    ctx.fillRect(pt[0],pt[1],size,size);
  }
}
function ringGauge(ctx,x,y,r,value,col,width=3) {
  const start=-Math.PI/2;
  circle(ctx,x,y,r,lineGreen(.24),true,width);
  if(value<=0)return;
  ctx.beginPath();ctx.arc(x,y,r,start,start+TAU*clamp(value,0,1));
  ctx.lineWidth=width;ctx.strokeStyle=col;ctx.stroke();
}
function localSignal(ctx, cam, current, phase,targets,scene) {
  const {cx,cy,radius:r}=cam;
  const fresh=!!current.centralPulse,local=current.local;
  const actual=Number.isFinite(local?.value), span=actual?local.max-local.min:0;
  const normalized=actual && span>0?clamp((local.value-local.min)/span,0,1):0;
  const hasLocal=current.central || actual || current.count>0;
  const predicted=local?.sampled===false||local?.source==='prediction';
  const pulse=fresh?.64+.36*(1-phase):actual?.45+.45*normalized:hasLocal?.28:0;
  if(pulse>0) {
    const size=r*(fresh?.39+.10*phase:actual?.18+.26*normalized:.16);
    const shade=predicted || local?.kind==='signed' && local.value<0 ? turquoise : mint;
    glow(ctx,cx,cy,size,[[0,shade(.96)],[.075,shade(.9)],[.22,lineGreen(.70*pulse)],
      [.48,lineGreen(.33*pulse)],[.81,lineGreen(.10*pulse)],[1,lineGreen(0)]]);
    if(fresh) {
      const front=r*(.07+.17*phase);
      circle(ctx,cx,cy,front,mint(.8-.36*phase),true,r*.012);
      circle(ctx,cx,cy,front*1.11,lineGreen(.42-.17*phase),true,1);
    }
  }
  circle(ctx,cx,cy,hasLocal?3.7:2,hasLocal?mint(1):lineGreen(.65));
  circle(ctx,cx,cy,hasLocal?9:5.3,lineGreen(hasLocal?.8:.45),true,hasLocal?1.45:.8);
  targets.disc(cx,cy,hasLocal?12:9,centerExplanation(scene,current));
  if(local) {
    const radius=clamp(r*.30,24,72),shade=predicted || local.kind==='signed' && local.value<0 ? turquoise:mint;
    targets.disc(cx,cy,radius+10,localExplanation(scene,local));
    if(normalized>0) {
      ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,radius,-Math.PI/2,-Math.PI/2+TAU*normalized);ctx.closePath();
      ctx.fillStyle=shade(.16+.14*normalized);ctx.fill();
    }
    ringGauge(ctx,cx,cy,radius,normalized,shade(.97),Math.max(2,r*.028));
    for(let i=0;i<24;i++) {
      const angle=-Math.PI/2+i*TAU/24,v=[Math.cos(angle),Math.sin(angle)];
      line(ctx,[[cx+v[0]*(radius+6),cy+v[1]*(radius+6)],[cx+v[0]*(radius+9),cy+v[1]*(radius+9)]],lineGreen(.48),1);
    }
    if(local.ports?.length) {
      const barWidth=Math.min(9,r*.064),count=local.ports.length;
      const left=cx-count*barWidth*.5,hi=Math.max(...local.ports.map(p=>Math.abs(p.value)),1e-12);
      for(const [i,port] of local.ports.entries()) {
        const base=cy+radius+23,height=12*clamp(Math.abs(port.value)/hi,0,1);
        ctx.fillStyle=lineGreen(.26);ctx.fillRect(left+barWidth*i,base-12,barWidth-1,12);
        ctx.fillStyle=predicted?turquoise(.84):mint(.89);ctx.fillRect(left+barWidth*i,base-height,barWidth-1,height);
        const quantity=predicted?'predicted occupation':'measured positive fraction';
        targets.box(left+barWidth*i,base-15,barWidth,19,'Native port '+port.port+' at Observer 0 has '+quantity+' '+Number(port.value.toPrecision(4))+'. The bars compare this station’s instrument channels.');
      }
    }
  }
}
function readoutMeter(ctx,cam,frame,targets,scene) {
  const {cx,cy,radius:r}=cam;
  const w=clamp(r*1.12,96,236),y=Math.min(cy+r*1.07,cam.height-76);
  if(frame.loads) {
    const width=Math.min(cx*1.86,clamp(r*1.5,216,306)),block=width/3;
    const table=frame.loads,limit=Math.max(1,...table),names=['Empty','Single','Double'];
    ctx.save();ctx.font='11px ui-monospace, monospace';ctx.textBaseline='alphabetic';ctx.textAlign='center';
    ctx.fillStyle='rgba(5,13,8,.88)';ctx.fillRect(cx-width/2-4,y-29,width+8,39);
    ctx.fillStyle=mint(.8);ctx.fillText('New reports by initial load',cx,y-15);
    targets.box(cx-width/2-4,y-29,width+8,39,'These three bars sort this step’s newly arrived reports by the load that the sending station recorded at initialization.');
    for(const [i,n] of table.entries()){
      const x=cx-width/2+i*block;
      ctx.fillStyle=sampleColors[i](.95);ctx.fillText(names[i]+' '+n,x+block/2,y);
      ctx.fillStyle=sampleColors[i](.20);ctx.fillRect(x+4,y+4,block-8,2.5);
      if(n){ctx.fillStyle=sampleColors[i](.93);ctx.fillRect(x+4,y+4,(block-8)*n/limit,2.5);}
      targets.box(x,y-12,block,22,names[i]+' means initial load '+i+'. Observer 0 has just received '+n.toLocaleString('en-US')+' '+(n===1?'report':'reports')+' in this class.');
    }
    ctx.restore();
  } else if(frame.slotRegister) {
    const bw=clamp(r*.14,13,30),gap=5,x0=cx-(bw*3+gap*2)/2,y0=cy+clamp(r*.27,28,64);
    ctx.save();ctx.font='11px ui-monospace, monospace';ctx.textAlign='center';ctx.fillStyle=mint(.86);
    ctx.fillText('Gateway slots',cx,y0-5);
    targets.box(x0-7,y0-20,3*bw+2*gap+14,36,'Observer 0 has three local gateway slots. A bright box marks a new comparison. A dim filled box retains an earlier receipt.');
    for(const {acquired,fresh,slot} of frame.slotRegister) {
      const x=x0+slot*(bw+gap);
      ctx.fillStyle=lineGreen(fresh?.8:acquired?.31:.06);ctx.fillRect(x, y0,bw,16);
      ctx.strokeStyle=lineGreen(acquired?.96:.34);ctx.lineWidth=1;ctx.strokeRect(x+.5,y0+.5,bw-1,15);
      ctx.fillStyle=fresh?'#041a0d':mint(acquired?.94:.38);ctx.fillText(String(slot),x+bw/2,y0+12);
      const status=fresh?'Observer 0 just compared its word with its neighbor’s word.':acquired?'Observer 0 retains an earlier comparison here.':'Observer 0 is awaiting its first comparison here.';
      let reading='Gateway slot '+slot+'. '+status;
      if(frame.localReceipt?.slot===slot){
        const receipt=frame.localReceipt;
        reading+=' At service rank '+receipt.rank+', the local word was '+receipt.localWord+' and the word from station '+receipt.peer+' was '+receipt.peerWord+'.';
      }
      targets.box(x,y0,bw,17,reading);
    }
    ctx.restore();
  } else if(frame.totalReceipts>0) {
    const width=Math.min(w,frame.totalReceipts*11),cellWidth=width/frame.totalReceipts;
    ctx.save();ctx.font='11px ui-monospace, monospace';ctx.textAlign='center';ctx.fillStyle=mint(.82);
    ctx.fillText('Records received · '+frame.receiptCount+' / '+frame.totalReceipts,cx,y-5);
    const recordGuide=scene.label==='Central repair probe'?'The three bars count the probe output and the two endpoint sign reports.':'Each filled bar counts one arrival.';
    targets.box(cx-Math.max(width,164)/2,y-20,Math.max(width,164),29,'Observer 0 has received '+frame.receiptCount+' of the '+frame.totalReceipts+' expected records in this acquisition. '+recordGuide);
    for(let i=0;i<frame.totalReceipts;i++) {
      ctx.fillStyle=i<frame.receiptCount?mint(.85):lineGreen(.18);
      ctx.fillRect(cx-width/2+i*cellWidth,y,Math.max(1,cellWidth-2),3);
    }
    ctx.restore();
  }
}
function readCoordinate(ctx,cam,mark,index,phase,retained,targets,helpText) {
  const {project,cx,cy,radius:r}=cam, color=tagColors[mark.tag?.key]??mint;
  const gain=retained?.65:1;
  function label(x,y){
    const b=drawTag(ctx,x,y,mark.tag);
    if(b)targets.box(b.left-2,b.top-2,b.width+4,b.height+4,helpText);
  }
  if(mark.type==='range') {
    const lo=Math.max(0,mark.bounds[0]),hi=Math.max(0,mark.bounds[1]);
    const radius=mark.radius*r;
    glow(ctx,cx,cy,radius*1.1,[[0,color(.025*gain)],[.6,color(.055*gain)],[.84,color(.20*gain)],
      [.90,color(.34*gain)],[.925,color(.47*gain)],[1,color(0)]]);
    circle(ctx,cx,cy,lo*r,color(.82*gain),true,1.25);circle(ctx,cx,cy,hi*r,color(.88*gain),true,1.25);
    segmentGrid(ctx,cam,shellGrid,mark.radius,front=>color((front?.46:.18)*gain),1);
    targets.ring(cx,cy,lo*r-5,hi*r+5,helpText);
    if(mark.tag)label(cx+(index%2?-1:1)*radius*.85,cy-radius*.50);
    return;
  }
  if(mark.type==='candidate') {
    const p=project(mark.position), col=tagColors[mark.tag?.key]??(mark.arm?turquoise:mint), size=Math.max(7,r*.052);
    ctx.setLineDash([2,4]);line(ctx,[[cx,cy],p],col(mark.distinguishing?.68:.43),1);ctx.setLineDash([]);
    glow(ctx,p[0],p[1],size*1.5,[[0,col(mark.distinguishing?.8:.48)],[.30,col(.38)],[1,col(0)]]);
    circle(ctx,p[0],p[1],size*.55,col(.92),true,1.5);
    if(mark.distinguishing)circle(ctx,p[0],p[1],2.5,col(1));
    targets.segment(cx,cy,p[0],p[1],helpText);
    targets.disc(p[0],p[1],Math.max(10,size),helpText);
    if(mark.tag)label(p[0],p[1]-size-8);
    return;
  }
  const dir=mark.direction, tangent=unit(cross(dir,Math.abs(dir[1])<.85?[0,1,0]:[1,0,0])), bitangent=cross(dir,tangent);
  function ring(depth,angle) {
    return angularRing(56,t=>dir.map((v,j)=>depth*(v*Math.cos(angle)+(tangent[j]*Math.cos(t)+bitangent[j]*Math.sin(t))*Math.sin(angle)))).map(v=>project(v));
  }
  const alpha=mark.halfAngle*Math.PI/180,a=project(dir,mark.radius),lo=project(dir,mark.bounds[0]),hi=project(dir,mark.bounds[1]);
  const mid=ring(mark.radius,alpha), outer=ring(mark.bounds[1],alpha), clippedWindow=mark.window && mark.click!==1;
  targets.cone(ctx,cx,cy,outer,helpText);
  targets.disc(a[0],a[1],Math.max(10,r*.06),helpText);
  // A cone is a bound on bearing, not a connection traced by a particle. The
  // two closed curves delimit the registered radial interval on that cone.
  ctx.save();ctx.globalAlpha=gain;
  for(let i=0;i<outer.length-1;i++) {
    ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(outer[i][0],outer[i][1]);ctx.lineTo(outer[i+1][0],outer[i+1][1]);ctx.closePath();
    ctx.fillStyle=color(clippedWindow?.055:.13);ctx.fill();
  }
  ctx.beginPath();ctx.moveTo(mid[0][0],mid[0][1]);for(const p of mid)ctx.lineTo(p[0],p[1]);
  ctx.closePath();ctx.fillStyle=color(clippedWindow?.09:.29);ctx.fill();
  for(const radial of mark.bounds)line(ctx,ring(radial,alpha),color(.43),1);
  for(const i of [0,14,28,42])line(ctx,[[cx,cy],outer[i]],color(.35),.85);
  line(ctx,[[cx,cy],a],color(.6),1.2);line(ctx,mid,color(.94),1.6);line(ctx,[lo,hi],color(.97),3.5);
  if(mark.tag && !mark.window){
    // Uniform sampling on the fitted range shell outlines the measured cone.
    // The small open ring identifies the fit axis within that interval.
    const threshold=Math.cos(alpha);
    targets.cap(cam,mark,threshold,helpText);
    ctx.fillStyle=color(.55);
    for(const point of graticule){
      if(point[0]*dir[0]+point[1]*dir[1]+point[2]*dir[2]<threshold)continue;
      const p=project(point,mark.radius);
      ctx.fillRect(p[0],p[1],1,1);
    }
    circle(ctx,a[0],a[1],4,color(.98),true,1.5);
  } else if(!clippedWindow) {
    const size=r*(mark.window?.235:.133),core=Math.max(3,r*.021);
    glow(ctx,a[0],a[1],size,[[0,color(1)],[.16,color(.92)],[.42,color(mark.window?.61:.47)],[.75,color(.12)],[1,color(0)]]);
    circle(ctx,a[0],a[1],core,color(1));
    if(mark.window)circle(ctx,a[0],a[1],size*(.32+.20*phase),color(.77),true,1.5);
  } else {
    circle(ctx,a[0],a[1],Math.max(4,r*.034),color(mark.click===0?.95:.57),true,1.45);
  }
  ctx.restore();
  if(mark.tag)label(a[0],a[1]+(index%2?18:-18));
}

export function createVolumeView(canvas) {
  const ctx=canvas.getContext('2d');
  if(!ctx) throw Error('The observer volume needs a canvas renderer.');
  const help=canvasHelp(canvas);
  const offscreen=document.createElement('canvas');
  const grid=offscreen.getContext('2d');
  let yaw=-.82,pitch=.34,lastScene,lastProgress=0,snapshot='',drawnScene,drawnIndex,drawnPhase,drag;
  let targets=volumeTargets(),pointer=null,keyboardIndex=-1;
  function pointHelp() {
    if(!pointer)return;
    const box=canvas.getBoundingClientRect();
    help.setText(targets.at(pointer.x-box.left,pointer.y-box.top),pointer);
  }
  function draw(scene,progress=0) {
    if(!scene)return;
    lastScene=scene; lastProgress=progress;
    const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height;
    if(w<2||h<2)return;
    const dpr=Math.min(window.devicePixelRatio||1,2),width=Math.round(w*dpr),height=Math.round(h*dpr);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    const cam=camera(w,h,yaw,pitch),key=[width,height,yaw,pitch,scene.label].join('/');
    const exact=clamp(progress,0,1)*(scene.frames.length-1),index=clamp(Math.floor(exact+1e-8),0,scene.frames.length-1);
    const current=scene.frames[index];
    if(!current)return;
    const animated=!current.retainedShell &&
      (current.centralPulse>0 || current.shells?.length || current.marks?.some(m=>m.window && m.click===1));
    const phase=animated && index<scene.frames.length-1?Math.floor(clamp(exact-index,0,1)*18)/18:1;
    if(drawnScene===scene && drawnIndex===index && drawnPhase===phase && snapshot===key)return;
    drawnScene=scene; drawnIndex=index; drawnPhase=phase;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    if(snapshot!==key){
      offscreen.width=width;offscreen.height=height;grid.setTransform(dpr,0,0,dpr,0,0);
      backdrop(grid,w,h,cam,scene.label==='No volume reading');snapshot=key;
    }
    ctx.clearRect(0,0,w,h);
    ctx.drawImage(offscreen,0,0,w,h);
    targets=volumeTargets();
    targets.disc(cam.cx,cam.cy,cam.radius+5,guideGrid);
    const summary=volumeSummary(scene,current);
    const shells=current.shells||[];
    const latest=shells.at(-1);
    if(latest)targets.disc(cam.cx,cam.cy,cam.radius*latest.radius,shellExplanation(latest));
    for(const [i,rec] of shells.entries()) {
      shell(ctx,cam,rec,i===shells.length-1,phase,shells[i-1]?.radius);
      const radius=rec.radius*cam.radius;
      if(radius>0)targets.ring(cam.cx,cam.cy,radius-4,radius+4,shellExplanation(rec));
    }
    for(const [i,mark] of (current.marks||[]).entries()){
      const message=coordinateExplanation(scene,mark,current.previousEpoch);
      readCoordinate(ctx,cam,mark,i,phase,current.previousEpoch!=null,targets,message);
    }
    localSignal(ctx,cam,current,phase,targets,scene);
    readoutMeter(ctx,cam,current,targets,scene);
    help.setSummary(summary);
    if(keyboardIndex!==-1){
      keyboardIndex=Math.min(keyboardIndex,targets.readings.length-1);
      help.setText(targets.readings[keyboardIndex]);
    }else if(!drag)pointHelp();
  }
  function down(e) {
    if(e.button!==0||drag)return;
    pointer={x:e.clientX,y:e.clientY};keyboardIndex=-1;pointHelp();
    if(help.inspecting)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch};
    canvas.setPointerCapture(e.pointerId);
  }
  function move(e) {
    pointer={x:e.clientX,y:e.clientY};keyboardIndex=-1;
    if(!drag){pointHelp();return;}
    if(drag.id!==e.pointerId)return;
    yaw=drag.yaw+(e.clientX-drag.x)*.009;pitch=clamp(drag.pitch+(e.clientY-drag.y)*.008,-1.45,1.45);
    draw(lastScene,lastProgress);
  }
  function up(e) {
    if(drag?.id===e.pointerId)drag=null;
    if(e.type==='pointerup'){pointer={x:e.clientX,y:e.clientY};pointHelp();}
  }
  function clearHelp() {pointer=null;keyboardIndex=-1;help.setText(null);}
  function key(e) {
    if(!['ArrowLeft','ArrowRight'].includes(e.key)||!targets.readings.length)return;
    e.preventDefault();pointer=null;
    const n=targets.readings.length,delta=e.key==='ArrowRight'?1:-1;
    keyboardIndex=keyboardIndex<0?(delta===1?0:n-1):(keyboardIndex+delta+n)%n;
    help.setText(targets.readings[keyboardIndex]);
  }
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);
  canvas.addEventListener('pointerleave',clearHelp);canvas.addEventListener('blur',clearHelp);canvas.addEventListener('keydown',key);
  canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('lostpointercapture',up);
  const resize=new ResizeObserver(()=>draw(lastScene,lastProgress));resize.observe(canvas);
  return {draw,destroy(){
    resize.disconnect();canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);
    canvas.removeEventListener('pointerleave',clearHelp);canvas.removeEventListener('blur',clearHelp);canvas.removeEventListener('keydown',key);
    canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);canvas.removeEventListener('lostpointercapture',up);
  }};
}
