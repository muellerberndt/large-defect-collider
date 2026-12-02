import {Camera,internalSeams,projectedMaterialPorts} from './slice-view.js';
/** Display every physical echosahedron contributing seams to a tested material loop. */
export class MaterialLoopView {
 constructor(canvas,onPick){
  this.camera=new Camera(canvas,c=>this.draw(c),(x,y)=>{
   let best=24**2,selected=null;
   for(const [i,p] of (this.points||[]).entries()){
    const d=(x-p[0])**2+(y-p[1])**2;
    if(d<best){best=d;selected=i;}
   }
   if(selected!==null)onPick(selected);
  });
  this.camera.front([.14,-.32,1]);
 }
 load(ring,graph){
  this.graph=graph;this.geometry=ring.geometry;
  const center=[0,1,2].map(k=>ring.stations.reduce((s,n)=>s+n.tangent[k],0)/ring.stations.length);
  this.cells=ring.stations.map(n=>({...n,tangent:n.tangent.map((v,k)=>v-center[k])}));
  const lengths=this.cells.flatMap((a,i)=>this.cells.slice(i+1).map(b=>Math.hypot(...a.tangent.map((v,k)=>v-b.tangent[k]))));
  this.size=Math.min(...lengths)*.31;
  this.bound=Math.max(...this.cells.map(s=>Math.hypot(...s.tangent)))+this.size;
  this.camera.request();
 }
 read(weights,selected){this.weights=weights;this.selected=selected;this.camera.request();}
 draw(c){
  if(!this.graph||!this.weights)return;
  const ctx=c.ctx,project=c.projector(.435/this.bound);
  const ports=new Map();
  function segment(a,b,ink,width){
   ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.stroke();
  }
  for(const cell of this.cells){
   const points=projectedMaterialPorts(cell,this.geometry,this.size,project);
   for(const [a,b] of internalSeams)segment(points[a],points[b],'#294335',1);
   ports.set(cell.offset,points);
  }
  this.points=this.graph.sites.map(s=>ports.get(s.station)[s.port]);
  this.graph.edges.forEach(([a,b],i)=>{
   if(this.graph.style==='cell'){
    const outer=this.graph.sites[a].station!==this.graph.sites[b].station;
    const changed=this.graph.weights?.[i]<1;
    segment(this.points[a],this.points[b],changed?'#bf8e67':outer?'#76ad83':'#36543f',changed?2.2:outer?1.8:.8);
   }else segment(this.points[a],this.points[b],i>=this.graph.ring?'#c89a66':'#7bc58e',i>=this.graph.ring?1.8:2.25);
  });
  if(this.active&&this.active.every(i=>this.points[i])){
   const [a,b]=this.active;segment(this.points[a],this.points[b],this.activeInk||'#aeffbd',4);
  }
  this.points.forEach((p,i)=>{
   const value=this.weights[i]||0;
   ctx.beginPath();ctx.arc(p[0],p[1],(this.graph.style==='cell'?1.2:2.5)+10*Math.sqrt(Math.min(1,value)),0,2*Math.PI);
   ctx.fillStyle=this.weights[i]>0.001?'#a5f8b9':'#3d7450';ctx.fill();
   if(this.selected===i){ctx.beginPath();ctx.arc(p[0],p[1],14,0,2*Math.PI);ctx.strokeStyle='#f3f7dd';ctx.lineWidth=1.5;ctx.stroke();}
  });
 }
}
