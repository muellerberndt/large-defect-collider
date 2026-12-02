import {sha256} from './digest.js';
import {Camera,projectedMaterialPorts,internalSeams} from './slice-view.js';
import {icosahedron} from './sphere-geometry.js';

const chartSHA256={thermal:'b776e84738cf761572c2dc49bef40bc4a606e7ff2a00031bfa86224423a0eefa',
  dynamics:'ebb12f672a81b8bccbe898eaae3f84f215968fbfa75dfbae34bdccaa24bd9285'};
const bank=new Map();
async function charts(base,bankName){
  const url=new URL(bankName+'-geometry.json',base);
  if(!bank.has(url.href))bank.set(url.href,(async()=>{
    const res=await fetch(url);if(!res.ok)throw Error('Missing registered three-dimensional native chart.');
    const bytes=await res.arrayBuffer(),hash=new Uint8Array(await sha256(bytes));
    if([...hash].map(x=>x.toString(16).padStart(2,'0')).join('')!==chartSHA256[bankName])throw Error('Native 3D chart checksum differs.');
    return JSON.parse(new TextDecoder().decode(bytes)).views;
  })());
  return bank.get(url.href);
}
export class NativeThermalView {
  constructor(canvas,onPick){
    this.camera=new Camera(canvas,c=>this.draw(c),(x,y)=>{
      if(!this.points?.length)return;
      const squared=this.points.map(p=>(p[0]-x)**2+(p[1]-y)**2);
      if(Math.min(...squared)<=Math.max(16,this.screenRadius)**2)onPick(squared.indexOf(Math.min(...squared)));
    });
    canvas.tabIndex=0;canvas.style.cursor='grab';this.camera.front([-.18,.34,1]);
  }
  async load(patch,sourceSHA256,base,bankName='thermal') {
    const entries=await charts(base,bankName),entry=entries[patch.id];if(entry?.sourceSHA256!==sourceSHA256)throw Error('Three-dimensional wiring differs from the selected fixture.');
    if(entry.cells.length!==patch.nodes.length||entry.cells.some((n,i)=>n.offset!==patch.nodes[i].offset))throw Error('Native 3D station ordering differs.');
    const center=[0,1,2].map(k=>entry.cells.reduce((s,c)=>s+c.tangent[k],0)/entry.cells.length);
    this.cells=entry.cells.map(n=>({...n,tangent:n.tangent.map((x,k)=>x-center[k])}));
    this.geometry=entry.geometry;this.patch=patch;
    const idx=new Map(this.cells.map((c,i)=>[c.offset,i]));
    this.edges=patch.edges.map(([a,b],i)=>({a:idx.get(a),b:idx.get(b),ports:patch.gatewayFacts[i].ports,side:patch.side!=null&&[a,b].includes(patch.side)}));
    const separation=Math.min(...this.edges.map(e=>Math.hypot(...this.cells[e.a].tangent.map((v,k)=>v-this.cells[e.b].tangent[k]))));
    this.size=separation*.27;this.bound=Math.max(...this.cells.map(c=>Math.hypot(...c.tangent)))+this.size;
    this.word=null;this.camera.front([-.18,.34,1]);
  }
  read(word,station,gate=null,marks=null){this.word=word;this.selected=station;this.gate=gate;this.marks=marks;this.camera.request();}
  draw(c) {
    if(!this.cells||!this.word)return;
    const ctx=c.ctx,project=c.projector(.44/this.bound);
    this.screenRadius=Math.min(c.width,c.height)*.44*c.zoom*this.size/this.bound;
    this.points=this.cells.map(cell=>project(cell.tangent));
    const ports=this.cells.map(cell=>projectedMaterialPorts(cell,this.geometry,this.size,project));
    const edgeLine=(u,v,color,width)=>{ctx.beginPath();ctx.moveTo(u[0],u[1]);ctx.lineTo(v[0],v[1]);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();};
    for(const [i,e] of this.edges.entries()){
      const kind=this.marks?.edges[i],closed=kind==='closed'||e.side&&this.gate===false;
      const inks={command:'#f4c17b',active:'#a5f4b5',source:'#72ab7c',closed:'#636657',quiet:'#36543e'};
      const ink=inks[kind]??(e.side?(closed?'#b3996c':'#e7be78'):'#79ad85');
      const width=kind==='command'?3.4:kind==='active'?2.8:e.side?2.4:1.6;
      ctx.setLineDash(closed?[5,3]:[]);
      edgeLine(ports[e.a][e.ports[0]],ports[e.b][e.ports[1]],ink,width);
    }
    ctx.setLineDash([]);
    const order=this.points.map((_,i)=>i).sort((a,b)=>this.points[a][2]-this.points[b][2]);
    for(const i of order){
      const ps=ports[i],sign=this.word[i],ink=sign>0?'#a6edb5':sign<0?'#a9cde9':'#477350';
      const base=sign>0?'#183d23':sign<0?'#17313d':'#09180d';
      for(const [a,b] of internalSeams)edgeLine(ps[a],ps[b],'#273c2b',.65);
      for(const face of icosahedron.faces){
        const [a,b,d]=face.map(p=>ps[p]);
        if((b[0]-a[0])*(d[1]-a[1])-(d[0]-a[0])*(b[1]-a[1])>=0)continue;
        ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(d[0],d[1]);ctx.closePath();
        ctx.fillStyle=base;ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=1;ctx.stroke();
      }
      for(const e of this.edges)if(e.a===i||e.b===i){
        const port=e.a===i?e.ports[0]:e.ports[1],p=ps[port];ctx.beginPath();ctx.arc(p[0],p[1],2.3,0,2*Math.PI);
        ctx.fillStyle=e.side?'#dfa95f':'#9edaac';ctx.fill();
      }
      const p=this.points[i];
      if(sign){ctx.fillStyle='#eef9f0';ctx.font='600 13px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(this.marks?.symbols===false?'•':sign>0?'+':'−',p[0],p[1]);}
      if(i===this.selected){ctx.beginPath();ctx.arc(p[0],p[1],this.screenRadius+3,0,2*Math.PI);ctx.strokeStyle='#e9cb85';ctx.lineWidth=1.3;ctx.stroke();}
    }
  }
}
