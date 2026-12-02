// Orthographic 3D volume. Fine graticules are coordinate guides; bright shells,
// intervals and cones are drawn exclusively from the selected acquisition.
export { loadVolumeScene } from './player-volume-data.js';

const TAU = Math.PI * 2;
const clamp = (x, lo, hi) => Math.min(hi,Math.max(lo,x));
const rgb = (r,g,b,alpha=1) => 'rgba('+r+','+g+','+b+','+clamp(alpha,0,1)+')';
const lineGreen = alpha => rgb(74,228,133,alpha);
const mint = alpha => rgb(176,255,201,alpha);
const turquoise = alpha => rgb(92,220,202,alpha);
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
  return {cx,cy,radius,project};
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
}
function shell(ctx,cam,record,latest) {
  const {radius,cx,cy,project}=cam, d=record.radius, r=radius*d;
  if(!r) return;
  const power=.24+.74*Math.log1p(record.count)/Math.log(24);
  const a=latest?.67:.13, color=latest?mint:lineGreen;
  if(latest) {
    glow(ctx,cx,cy,r*1.08,[[0,lineGreen(.02*power)],[.54,lineGreen(.035*power)],[.85,lineGreen(.08*power)],
      [.917,lineGreen(.24*power)],[.925,mint(.32*power)],[.96,lineGreen(.11*power)],[1,lineGreen(0)]]);
  }
  circle(ctx,cx,cy,r,color(a*power),true,latest?1.25:.7);
  segmentGrid(ctx,cam,latest?shellGrid:shellGrid.slice(0,1),d,front=>color(power*a*(front?.68:.22)),latest?.86:.60);
  if(latest) {
    ctx.fillStyle = mint(power*.55);
    // Uniform diagram texture: density responds to the count, bearing is free.
    const stride=Math.max(2,Math.round(20/(1+Math.sqrt(record.count))));
    for(let i=0;i<graticule.length;i+=stride) {
      const p=project(graticule[i],d);
      if(p[2]<0)continue;
      const size=Math.max(.66,r/185);
      ctx.fillRect(p[0],p[1],size,size);
    }
  }
}
function readCoordinate(ctx,cam,mark,index) {
  const {project,cx,cy,radius:r}=cam;
  const color=index%2?turquoise:mint;
  if(mark.type==='range') {
    const lo=Math.max(0,mark.bounds[0]),hi=Math.max(0,mark.bounds[1]);
    circle(ctx,cx,cy,lo*r,color(.55),true,.8);circle(ctx,cx,cy,hi*r,color(.65),true,.8);
    segmentGrid(ctx,cam,shellGrid,mark.radius,front=>color(front?.34:.11),.8);
    return;
  }
  if(mark.type==='candidate') {
    const p=project(mark.position), col=mark.arm?turquoise:mint;
    ctx.setLineDash([2,4]);line(ctx,[[cx,cy],p],col(mark.distinguishing?.46:.27),.9);ctx.setLineDash([]);
    circle(ctx,p[0],p[1],4,col(.88),true,1.15);
    if(mark.distinguishing) circle(ctx,p[0],p[1],1.75,col(.86));
    return;
  }
  const dir=mark.direction, tangent=unit(cross(dir,Math.abs(dir[1])<.85?[0,1,0]:[1,0,0])), bitangent=cross(dir,tangent);
  function ring(depth,angle) {
    return angularRing(48,t=>dir.map((v,j)=>depth*(v*Math.cos(angle)+(tangent[j]*Math.cos(t)+bitangent[j]*Math.sin(t))*Math.sin(angle)))).map(v=>project(v));
  }
  const alpha=mark.halfAngle*Math.PI/180;
  const a=project(dir,mark.radius), lo=project(dir,mark.bounds[0]), hi=project(dir,mark.bounds[1]);
  const mid=ring(mark.radius,alpha);
  ctx.beginPath();ctx.moveTo(mid[0][0],mid[0][1]);
  for(const p of mid)ctx.lineTo(p[0],p[1]);
  ctx.closePath();ctx.fillStyle=color(.075);ctx.fill();
  ctx.setLineDash([2,4]);line(ctx,[[cx,cy],a],color(.5),1);ctx.setLineDash([]);
  line(ctx,mid,color(.72),1.15);
  for(const radial of mark.bounds)line(ctx,ring(radial,alpha),color(.24),.8);
  line(ctx,[lo,hi],color(.92),2.2);
  if(!mark.window || mark.click===1) {
    glow(ctx,a[0],a[1],12,[[0,color(.85)],[.22,color(.62)],[1,color(0)]]);
    circle(ctx,a[0],a[1],2.5,color(1));
  } else circle(ctx,a[0],a[1],3.8,color(mark.click===0?.9:.38),true,1);
}

export function createVolumeView(canvas) {
  const ctx=canvas.getContext('2d');
  if(!ctx) throw Error('The observer volume needs a canvas renderer.');
  const offscreen=document.createElement('canvas');
  const grid=offscreen.getContext('2d');
  let yaw=-.82,pitch=.34,lastScene,lastProgress=0,snapshot='',drawnScene,drawnIndex,drag;
  function draw(scene,progress=0) {
    if(!scene)return;
    lastScene=scene; lastProgress=progress;
    const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height;
    if(w<2||h<2)return;
    const dpr=Math.min(window.devicePixelRatio||1,2),width=Math.round(w*dpr),height=Math.round(h*dpr);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    const cam=camera(w,h,yaw,pitch),key=[width,height,yaw,pitch,scene.label].join('/');
    const index=clamp(Math.floor(progress*(scene.frames.length-1)+1e-8),0,scene.frames.length-1);
    if(drawnScene===scene && drawnIndex===index && snapshot===key)return;
    drawnScene=scene; drawnIndex=index;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    if(snapshot!==key){
      offscreen.width=width;offscreen.height=height;grid.setTransform(dpr,0,0,dpr,0,0);
      backdrop(grid,w,h,cam,scene.label==='No volume reading');snapshot=key;
    }
    ctx.clearRect(0,0,w,h);
    ctx.drawImage(offscreen,0,0,w,h);
    const current=scene.frames[index];
    if(!current)return;
    for(const [i,s] of (current.shells||[]).entries())shell(ctx,cam,s,i===current.shells.length-1);
    for(const [i,mark] of (current.marks||[]).entries())readCoordinate(ctx,cam,mark,i);
    const strength=current.central||current.shells?.length?1:.62;
    glow(ctx,cam.cx,cam.cy,13,[[0,mint(strength)],[.15,mint(.75*strength)],[1,lineGreen(0)]]);
    circle(ctx,cam.cx,cam.cy,1.9,mint(.96));
    circle(ctx,cam.cx,cam.cy,5.6,lineGreen(.60),true,.8);
  }
  function down(e) {
    if(e.button!==0||drag)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch};
    canvas.setPointerCapture(e.pointerId);
  }
  function move(e) {
    if(!drag||drag.id!==e.pointerId)return;
    yaw=drag.yaw+(e.clientX-drag.x)*.009;pitch=clamp(drag.pitch+(e.clientY-drag.y)*.008,-1.45,1.45);
    draw(lastScene,lastProgress);
  }
  function up(e) {if(drag?.id===e.pointerId)drag=null;}
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);
  canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('lostpointercapture',up);
  const resize=new ResizeObserver(()=>draw(lastScene,lastProgress));resize.observe(canvas);
  return {draw,destroy(){
    resize.disconnect();canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);
    canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);canvas.removeEventListener('lostpointercapture',up);
  }};
}
