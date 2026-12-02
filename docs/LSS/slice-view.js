import {icosahedron,refinedFace} from './sphere-geometry.js';
import {bondKey} from './engine/engine.js';
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const len=Math.hypot(...a)||1;return a.map(i=>i/len);};
const mesh=[0,1,2,3,4].map((depth)=>{
  const faces=[];
  for(let root=0;root<icosahedron.faces.length;root++) {
    for(let index=0;index<4**depth;index++) {
      const digits=Array.from({length:depth},(_,i)=>(index>>2*(depth-1-i))&3);
      faces.push({root,index,v:refinedFace(root,digits)});
    }
  }
  return faces;
});
class Camera {
  constructor(canvas,paint,pick) {
    this.canvas=canvas;this.paint=paint;this.pick=pick;this.zoom=1;
    this.ctx=canvas.getContext('2d');this.front([0,0,1]);
    let press=null;
    canvas.addEventListener('pointerdown',e=>{
      if(e.button!==0)return; canvas.setPointerCapture(e.pointerId);
      press={id:e.pointerId,startX:e.clientX,startY:e.clientY,lastX:e.clientX,lastY:e.clientY,drag:false};
    });
    canvas.addEventListener('pointermove',e=>{
      if(!press||e.pointerId!==press.id)return;
      if(Math.hypot(e.clientX-press.startX,e.clientY-press.startY)>4)press.drag=true;
      if(press.drag)this.turn((e.clientX-press.lastX)*.009,(e.clientY-press.lastY)*.009);
      press.lastX=e.clientX;press.lastY=e.clientY;
    });
    canvas.addEventListener('pointerup',e=>{
      if(!press||e.pointerId!==press.id)return;
      if(!press.drag&&this.pick) {
        const r=canvas.getBoundingClientRect();this.pick(e.clientX-r.left,e.clientY-r.top);
      }
      press=null;
    });
    canvas.addEventListener('pointercancel',()=>{press=null;});
    canvas.addEventListener('wheel',e=>{
      if(!e.ctrlKey&&!e.metaKey&&document.activeElement!==canvas)return;
      e.preventDefault();this.magnify(e.deltaY>0?.86:1.16);
    },{passive:false});
    canvas.addEventListener('keydown',e=>{
      const directions={ArrowLeft:[-.13,0],ArrowRight:[.13,0],ArrowUp:[0,-.13],ArrowDown:[0,.13]};
      if(directions[e.key]) {e.preventDefault();this.turn(...directions[e.key]);}
      if(['+','=','-'].includes(e.key)) {e.preventDefault();this.magnify(e.key==='-'?.85:1.17);}
    });
    new ResizeObserver(()=>this.request()).observe(canvas);
  }
  front(direction) {
    this.ez=unit(direction);
    this.ex=unit(cross(Math.abs(this.ez[1])<.94?[0,1,0]:[0,0,1],this.ez));
    this.ey=unit(cross(this.ez,this.ex));this.zoom=1;this.request();
  }
  turn(yaw,pitch) {
    const {ex,ey,ez}=this, cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    this.ex=unit(ex.map((v,i)=>cy*v+sy*ez[i]));
    const interim=ez.map((v,i)=>cy*v-sy*ex[i]);
    this.ey=unit(ey.map((v,i)=>cp*v-sp*interim[i]));
    this.ez=unit(cross(this.ex,this.ey));this.request();
  }
  magnify(change){this.zoom=Math.max(.4,Math.min(12,this.zoom*change));this.request();}
  request() {
    if(this.frame)return;this.frame=requestAnimationFrame(()=>{this.frame=0;this.begin();});
  }
  begin() {
    const r=this.canvas.getBoundingClientRect();if(r.width<1||r.height<1)return;
    this.width=r.width;this.height=r.height;
    const dpr=Math.min(2,devicePixelRatio||1);
    if(this.canvas.width!==Math.round(r.width*dpr)||this.canvas.height!==Math.round(r.height*dpr)) {
      this.canvas.width=Math.round(r.width*dpr);this.canvas.height=Math.round(r.height*dpr);
    }
    this.ctx.setTransform(dpr,0,0,dpr,0,0);this.ctx.fillStyle='#020703';this.ctx.fillRect(0,0,r.width,r.height);
    this.paint(this);
  }
  projector(scale) {
    const {ex,ey,ez,width,height,zoom}=this;const factor=Math.min(width,height)*scale*zoom;
    return point=>[width/2+factor*dot(ex,point),height/2-factor*dot(ey,point),dot(ez,point)];
  }
}
function disc(ctx,pt,size,fill,stroke) {
  ctx.beginPath();ctx.arc(pt[0],pt[1],size,0,2*Math.PI);
  if(fill){ctx.fillStyle=fill;ctx.fill();}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.4;ctx.stroke();}
}
export class SliceVisual {
  constructor(globe,region,onPick) {
    this.level=1;this.onPick=onPick;
    this.globe=new Camera(globe,view=>this.drawGlobe(view));
    this.local=new Camera(region,view=>this.drawPatch(view),(x,y)=>this.pick(x,y));
    this.highlight=new Set();this.activeBonds=new Set();
  }
  load(patch,address) {
    this.patch=patch;this.address=address;this.selected=patch.center;
    this.scale=patch.nodes.reduce((maximum,n)=>Math.max(maximum,Math.hypot(...n.tangent)),1);
    this.valid=new Map(patch.nodes.map((n,i)=>[n.offset,i]));
    this.edges=patch.edges.map(([a,b])=>[this.valid.get(a),this.valid.get(b),bondKey(a,b)]);
    if(this.edges.some(e=>e[0]==null||e[1]==null))throw Error('Slice edge refers to a missing station.');
    this.boundary=new Set(patch.boundary||[]);this.highlight=new Set();this.activeBonds=new Set();this.particles=null;
    this.globe.front(address.world);this.resetPatch();
  }
  resetPatch() {this.local.front([-.22,.42,.88]);}
  faceFront(){if(this.address)this.globe.front(this.address.world);}
  showAddress(address){this.address=address;this.globe.request();}
  setLevel(level){this.level=level;this.globe.request();}
  highlightRecord(points,bonds=new Set(),particles=null) {this.highlight=new Set(points);this.activeBonds=bonds;this.particles=particles;this.local.request();}
  inspect(offset){this.selected=offset;this.local.request();}
  drawGlobe(camera) {
    if(!this.address)return;
    const project=camera.projector(.43), depth=this.level;
    const chosen=this.address.child_digits.slice(0,depth).reduce((index,d)=>index*4+d,0);
    const faces=mesh[depth].map(f=>({f,points:f.v.map(project)}));
    faces.sort((a,b)=>a.points[0][2]+a.points[1][2]+a.points[2][2]-b.points[0][2]-b.points[1][2]-b.points[2][2]);
    const ctx=camera.ctx;
    for(const {f,points} of faces) {
      const facing=dot(cross(f.v[1].map((v,i)=>v-f.v[0][i]),f.v[2].map((v,i)=>v-f.v[0][i])),camera.ez);
      if(facing<=0)continue;
      const selected=f.root===this.address.root_face&&f.index===chosen;
      ctx.fillStyle=selected?'#4c9b5f':f.root===this.address.root_face?'#12271a':'#0b1710';
      ctx.strokeStyle=selected?'#d1ffd1':f.root===this.address.root_face?'#45794e':'#29442e';
      ctx.lineWidth=selected?1.8:depth>2?.65:1;
      ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);ctx.lineTo(points[1][0],points[1][1]);
      ctx.lineTo(points[2][0],points[2][1]);ctx.closePath();ctx.fill();ctx.stroke();
    }
    const pt=project(this.address.world);
    if(pt[2]>0)disc(ctx,pt,3,'#ffc66e','#f7f7d1');
  }
  drawPatch(camera) {
    if(!this.patch)return;
    const ctx=camera.ctx,project=camera.projector(.43/this.scale);
    this.screenPoints=this.patch.nodes.map(n=>project(n.tangent));
    const dense=this.screenPoints.length>3400;
    const layers=[[],[]];
    for(const e of this.edges)layers[Number(this.activeBonds.has(e[2]))].push(e);
    for(const [layer,edges] of layers.entries()) {
      ctx.beginPath();ctx.lineWidth=layer?2.35:dense?.65:1.05;ctx.strokeStyle=layer?'#94ffa1':'#326640';
      for(const [a,b] of edges) {
        const p=this.screenPoints[a],q=this.screenPoints[b];
        ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);
      }
      ctx.stroke();
    }
    const radius=dense?1:this.screenPoints.length>750?1.55:2.35;
    const order=this.screenPoints.map((_,i)=>i).sort((a,b)=>this.screenPoints[a][2]-this.screenPoints[b][2]);
    const bulk=[[],[],[],[]];
    for(const i of order) {
      const id=this.patch.nodes[i].offset, p=this.screenPoints[i];
      const on=this.highlight.has(id)||(this.particles&&this.particles[i]!==0);
      const channel=on?(this.particles&&this.particles[i]<0?3:2):this.boundary.has(id)?1:0;
      bulk[channel].push(p);
    }
    for(const [channel,list] of bulk.entries()) {
      ctx.beginPath();const sz=channel>1?radius+2.2:radius;
      for(const p of list) {ctx.moveTo(p[0]+sz,p[1]);ctx.arc(p[0],p[1],sz,0,2*Math.PI);}
      ctx.fillStyle=['#538660','#9bbfa6','#ffca79','#d8b3fd'][channel];ctx.fill();
    }
    const id=this.valid.get(this.selected);
    if(id!=null)disc(ctx,this.screenPoints[id],radius+4.7,null,'#f0fff0');
  }
  pick(x,y) {
    let closest=-1,best=Infinity;
    for(const [i,p] of (this.screenPoints||[]).entries()) {
      const d=(p[0]-x)**2+(p[1]-y)**2;
      if(d<best){best=d;closest=i;}
    }
    if(closest>=0&&best<115)this.onPick(this.patch.nodes[closest].offset);
  }
}
