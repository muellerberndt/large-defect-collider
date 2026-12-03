import {icosahedron,refinedFace} from './sphere-geometry.js';
import {bondKey} from './engine/engine.js';
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const len=Math.hypot(...a)||1;return a.map(i=>i/len);};
// The indexed vertices of the native cell have the CELL_SEAMS incidence.
const internalNeighbors=icosahedron.vertices.map(()=>new Set());
for(const face of icosahedron.faces) {
  for(let i=0;i<3;i++) {
    const a=face[i],b=face[(i+1)%3];
    internalNeighbors[a].add(b);internalNeighbors[b].add(a);
  }
}
export const materialNeighbors=internalNeighbors.map(n=>[...n].sort((a,b)=>a-b));
export const internalSeams=materialNeighbors.flatMap((neighbors,a)=>neighbors.filter(b=>a<b).map(b=>[a,b]));
export function projectedMaterialPorts(node,geometry,cellRadius,project) {
  // Same tangent frame convention as the native carrier port chart.
  const normal=node.world;
  const right=unit(cross(Math.abs(normal[2])>.9?[1,0,0]:[0,0,1],normal));
  const up=cross(normal,right);
  const {basis_x,basis_y,world_anchor}=geometry;
  return icosahedron.vertices.map(([x,y,z])=>{
    const direction=normal.map((axis,j)=>right[j]*x+up[j]*y+axis*z);
    return project([basis_x,basis_y,world_anchor].map((axis,j)=>node.tangent[j]+cellRadius*dot(axis,direction)));
  });
}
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
export class Camera {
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
export class ObserverCellView {
  constructor(canvas,selectPort) {
    this.port=0;
    this.gateways=[];
    this.camera=new Camera(canvas,c=>this.draw(c),(x,y)=>{
      const picks=(this.points||[]).filter(p=>Math.hypot(x-p.xy[0],y-p.xy[1])<11)
        .sort((a,b)=>b.xy[2]-a.xy[2]);
      if(picks.length)selectPort(picks[0].port);
    });
    this.camera.front([.32,.47,1]);
  }
  select(port,gateways) {
    this.port=port;
    this.gateways=gateways;
    this.camera.request();
  }
  facePort() {
    // A slight tilt keeps the opposing port visible behind the highlighted one.
    const v=icosahedron.vertices[this.port],side=unit(cross(v,[0,0,1]));
    this.camera.front(v.map((x,i)=>x+.19*side[i]));
  }
  draw(camera) {
    const ctx=camera.ctx,project=camera.projector(.36);
    const points=icosahedron.vertices.map(project);
    const order=points.map((xy,port)=>({xy,port})).sort((a,b)=>a.xy[2]-b.xy[2]);
    this.points=order;
    // Back seams stay visible, so rotating the cell doesn't silently drop five-port neighbors.
    for(const [a,b] of internalSeams) {
      const from=points[a],to=points[b],selected=a===this.port||b===this.port;
      ctx.beginPath();ctx.moveTo(from[0],from[1]);ctx.lineTo(to[0],to[1]);
      ctx.strokeStyle=selected?'#a9ffb2':from[2]+to[2]>0?'#437f52':'#203c27';
      ctx.lineWidth=selected?2:1;ctx.stroke();
    }
    ctx.font='12px ui-monospace, monospace';
    ctx.textBaseline='middle';ctx.lineWidth=3;
    for(const {xy,port} of order) {
      const chosen=port===this.port;
      const gateway=this.gateways.includes(port);
      disc(ctx,xy,chosen?5.2:gateway?4:3,chosen?'#f4d79f':gateway?'#b5ffbd':'#51865e','#09170f');
      const label=String(port),x=xy[0]+7,y=xy[1]-5;
      ctx.lineWidth=3;ctx.strokeStyle='#020703';ctx.strokeText(label,x,y);
      ctx.fillStyle=chosen?'#ffdfa3':xy[2]>=0?'#c2d8c4':'#889a8b';ctx.fillText(label,x,y);
    }
  }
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
    this.portChart=null;
    this.edges=patch.edges.map(([a,b])=>{
      const i=this.valid.get(a),j=this.valid.get(b);
      const peer=patch.nodes[i]?.neighbors.find(n=>n.offset===b);
      return [i,j,bondKey(a,b),peer?.slot,peer?.reverse_slot];
    });
    if(this.edges.some(e=>e[0]==null||e[1]==null))throw Error('Slice edge refers to a missing station.');
    // The drawn cell size is chosen for visibility relative to its neighbor separation.
    const first=this.edges[0];
    const separation=first?Math.hypot(...patch.nodes[first[0]].tangent.map((v,i)=>v-patch.nodes[first[1]].tangent[i])):1;
    this.cellRadius=.29*separation;
    this.boundary=new Set(patch.boundary||[]);this.highlight=new Set();this.activeBonds=new Set();this.particles=null;
    this.globe.front(address.world);this.resetPatch();
  }
  resetPatch() {this.local.front([-.22,.42,.88]);}
  faceFront(){if(this.address)this.globe.front(this.address.world);}
  showAddress(address){this.address=address;this.globe.request();}
  setLevel(level){this.level=level;this.globe.request();}
  highlightRecord(points,bonds=new Set(),particles=null) {this.highlight=new Set(points);this.activeBonds=bonds;this.particles=particles;this.local.request();}
  inspect(offset){this.selected=offset;this.local.request();}
  setPortChart(resolver){this.portChart=resolver;this.local.request();}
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
    const cellPixels=Math.min(camera.width,camera.height)*.43*camera.zoom*this.cellRadius/this.scale;
    const resolved=cellPixels>=6;
    this.pickRadius=resolved?Math.max(11,cellPixels):11;
    const cells=new Map();
    if(resolved) for(const [i,p] of this.screenPoints.entries()) {
      if(p[0]+cellPixels<0||p[1]+cellPixels<0||p[0]-cellPixels>camera.width||p[1]-cellPixels>camera.height)continue;
      const node=this.patch.nodes[i];
      cells.set(i,{points:projectedMaterialPorts(node,this.patch.geometry,this.cellRadius,project),ports:this.portChart?.(node)});
    }
    function gatewayPoint(cell,slot,center) {
      return cell?.points[cell.ports?.[slot]]??center;
    }
    const layers=[[],[]];
    for(const e of this.edges)layers[Number(this.activeBonds.has(e[2]))].push(e);
    for(const [layer,edges] of layers.entries()) {
      ctx.beginPath();ctx.lineWidth=layer?2.35:dense?.65:1.05;ctx.strokeStyle=layer?'#94ffa1':'#326640';
      for(const [a,b,,aSlot,bSlot] of edges) {
        const p=gatewayPoint(cells.get(a),aSlot,this.screenPoints[a]);
        const q=gatewayPoint(cells.get(b),bSlot,this.screenPoints[b]);
        ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);
      }
      ctx.stroke();
    }
    const radius=dense?1:this.screenPoints.length>750?1.55:2.35;
    const order=this.screenPoints.map((_,i)=>i).sort((a,b)=>this.screenPoints[a][2]-this.screenPoints[b][2]);
    const ink=['#68ab79','#abc9b1','#ffca79','#d8b3fd'];
    const bulk=[[],[],[],[]];
    for(const i of order) {
      const id=this.patch.nodes[i].offset, p=this.screenPoints[i];
      const on=this.highlight.has(id)||(this.particles&&this.particles[i]!==0);
      const channel=on?(this.particles&&this.particles[i]<0?3:2):this.boundary.has(id)?1:0;
      if(resolved) {
        const cell=cells.get(i);
        if(!cell)continue;
        const {points}=cell;
        for(const face of icosahedron.faces) {
          const [a,b,c]=face.map(port=>points[port]);
          if((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])>=0)continue;
          ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.closePath();
          ctx.fillStyle='#09180e';ctx.fill();ctx.strokeStyle=ink[channel];ctx.lineWidth=.75;ctx.stroke();
        }
      } else bulk[channel].push(p);
    }
    for(const [channel,list] of bulk.entries()) {
      ctx.beginPath();const sz=channel>1?radius+2.2:radius;
      for(const p of list) {ctx.moveTo(p[0]+sz,p[1]);ctx.arc(p[0],p[1],sz,0,2*Math.PI);}
      ctx.fillStyle=['#538660','#9bbfa6','#ffca79','#d8b3fd'][channel];ctx.fill();
    }
    const id=this.valid.get(this.selected);
    if(id!=null)disc(ctx,this.screenPoints[id],resolved?cellPixels+3:radius+4.7,null,'#f0fff0');
  }
  pick(x,y) {
    let closest=-1,best=Infinity;
    for(const [i,p] of (this.screenPoints||[]).entries()) {
      const d=(p[0]-x)**2+(p[1]-y)**2;
      if(d<best){best=d;closest=i;}
    }
    if(closest>=0&&best<this.pickRadius**2)this.onPick(this.patch.nodes[closest].offset);
  }
}
