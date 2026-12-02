import {Camera,internalSeams,projectedMaterialPorts} from './slice-view.js';
import {generateNativeSlice} from './native-slice.js';
import {icosahedron} from './sphere-geometry.js';

export class SwapView {
  constructor(canvas,pick){
    this.camera=new Camera(canvas,c=>this.draw(c),(x,y)=>{
      if(!this.centers?.length)return;
      const d=this.centers.map(p=>(p[0]-x)**2+(p[1]-y)**2);
      if(Math.min(...d)<Math.max(18,this.radiusPx)**2)pick(d.indexOf(Math.min(...d)));
    });
    canvas.tabIndex=0;canvas.style.cursor='grab';this.camera.front([-.16,.3,1]);
  }
  async prepare(src,board,base){
    const patch=await generateNativeSlice({board,station_offset:src.faceA,radius:2,budget:16},{base});
    const ids=[src.remoteA,src.faceA,src.faceB,src.remoteB],nodes=ids.map(id=>patch.nodes.find(n=>n.offset===id));
    if(nodes.some(n=>!n))throw Error('Source-owner geometry leaves the archived radius-two graph.');
    const links=[[0,1,src.gateA[1],src.gateA[0]],[1,2,...src.gateContact],[2,3,...src.gateB]];
    for(const [a,b,g,h] of links){
      const p=nodes[a].neighbors.find(k=>k.offset===nodes[b].offset),q=nodes[b].neighbors.find(k=>k.offset===nodes[a].offset);
      if(!p?.verified||!q?.verified||p.slot!==g[0]||q.slot!==h[0]||p.service_rank!==g[2]||q.service_rank!==h[2]||
        p.service_receipt!==g[3]||q.service_receipt!==h[3])throw Error('Browser native service data disagrees with the four-owner provenance.');
    }
    const origin=[0,1,2].map(k=>nodes.reduce((v,n)=>v+n.tangent[k],0)/4);
    const cells=nodes.map(n=>({...n,tangent:n.tangent.map((v,k)=>v-origin[k])}));
    const distance=Math.min(...links.map(([a,b])=>Math.hypot(...cells[a].tangent.map((v,i)=>v-cells[b].tangent[i]))));
    return {cells,links,src,geometry:patch.geometry,size:.3*distance,
      bound:Math.max(...cells.map(n=>Math.hypot(...n.tangent)))+.3*distance};
  }
  load(g){this.g=g;this.camera.front([-.16,.3,1]);}
  read(display){this.display=display;this.camera.request();}
  draw(c){
    if(!this.g||!this.display)return;
    if(this.display.kind==="return-work"){this.drawWork(c);return;}
    const {cells,links,src,geometry,size,bound}=this.g,{stage,shot,chosen,remoteRoutes,remoteSigns,parked}=this.display;
    const ctx=c.ctx,project=c.projector(.42/bound);
    this.centers=cells.map(n=>project(n.tangent));this.radiusPx=Math.min(c.width,c.height)*.42*c.zoom*size/bound;
    const ports=cells.map(n=>projectedMaterialPorts(n,geometry,size,project));
    function line(a,b,color,width){ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
    for(const [j,[a,b,g,h]] of links.entries()){
      const central=j===1,active=central?stage>=3&&!parked:stage===0;
      line(ports[a][g[1]],ports[b][h[1]],active?(central?'#f0c785':'#b6efbd'):'#47684f',active?3.2:1.3);
    }
    const order=cells.map((_,i)=>i).sort((a,b)=>this.centers[a][2]-this.centers[b][2]);
    for(const i of order){
      const ps=ports[i],remote=i===0||i===3;
      for(const [a,b] of internalSeams)line(ps[a],ps[b],'#253b2a',.8);
      for(const face of icosahedron.faces){
        const [a,b,d]=face.map(p=>ps[p]);if((b[0]-a[0])*(d[1]-a[1])-(d[0]-a[0])*(b[1]-a[1])>=0)continue;
        ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(d[0],d[1]);ctx.closePath();
        ctx.fillStyle=remote?'#12261a':'#13301b';ctx.fill();ctx.strokeStyle='#568363';ctx.lineWidth=1.2;ctx.stroke();
      }
      let highlighted=null;
      if(!remote){
        const route=i===1?src.routeA:src.routeB;
        if(stage===1||stage===2)line(ps[route[stage-1]],ps[route[stage]],'#aaffba',3);
        highlighted=route[Math.min(stage,2)];
      }else{
        const route=remoteRoutes[i===0?0:1];
        if(stage>=4)for(let j=1;j<route.length;j++)line(ps[route[j-1]],ps[route[j]],'#a0d7ee',2.6);
        highlighted=stage>=4?route.at(-1):route[0];
      }
      const port=ps[highlighted],center=this.centers[i];ctx.beginPath();ctx.arc(port[0],port[1],4,0,2*Math.PI);
      ctx.fillStyle=remote&&stage>=4?'#a5d7eb':stage>=3&&!parked&&!remote?'#efcc8b':'#a4eab3';ctx.fill();
      if(i===chosen){ctx.strokeStyle='#d3bd88';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(center[0],center[1],this.radiusPx+4,0,2*Math.PI);ctx.stroke();}
      const label=remote&&stage>=4?remoteSigns[i===0?0:1]:['A′','A','B','B′'][i];
      ctx.fillStyle='#f3f8ed';ctx.font='600 15px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,center[0],center[1]);
    }
    if(stage>=3&&!parked){
      const [a,b,g,h]=links[1],u=ports[a][g[1]],v=ports[b][h[1]];
      ctx.fillStyle='#f2d18f';ctx.font='12px monospace';ctx.fillText(shot.branchLabel,(u[0]+v[0])/2,(u[1]+v[1])/2-11);
    }
  }
  drawWork(c){
    const {cells,links,src,geometry,size,bound}=this.g,{stage,actions,high,work,remaining,first,chosen}=this.display;
    const {ctx}=c,project=c.projector(.42/bound),ports=cells.map(n=>projectedMaterialPorts(n,geometry,size,project));
    this.centers=cells.map(n=>project(n.tangent));this.radiusPx=Math.min(c.width,c.height)*.42*c.zoom*size/bound;
    const link=(a,b,col,w)=>{ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke();};
    const dot=(p,color,r)=>{ctx.beginPath();ctx.arc(p[0],p[1],r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();};
    const label=(p,s,color='#e5efe6',shift=0)=>{ctx.font='600 12px monospace';ctx.textAlign='center';ctx.fillStyle=color;ctx.fillText(s,p[0],p[1]+shift);};
    for(const [j,[a,b,g,h]] of links.entries()){
      const returning=j!==1&&actions[j===0?0:1]==='return',bright=j===1?stage>=4:stage===1&&returning;
      link(ports[a][g[1]],ports[b][h[1]],bright?(j===1?'#ffcf8e':'#9fffb6'):'#4c6854',bright?3.2:1.3);
    }
    for(const i of cells.map((_,j)=>j).sort((a,b)=>this.centers[a][2]-this.centers[b][2])){
      const ps=ports[i];for(const [a,b] of internalSeams)link(ps[a],ps[b],'#2c4834',.9);
      for(const face of icosahedron.faces){
        const [a,b,d]=face.map(p=>ps[p]);if((b[0]-a[0])*(d[1]-a[1])-(d[0]-a[0])*(b[1]-a[1])>=0)continue;
        ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(d[0],d[1]);ctx.closePath();
        ctx.fillStyle='#14291a';ctx.fill();ctx.strokeStyle='#57795e';ctx.lineWidth=1;ctx.stroke();
      }
      label(this.centers[i],['A′','A','B','B′'][i]);
      if(i===chosen){ctx.strokeStyle='#dac692';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(...this.centers[i].slice(0,2),this.radiusPx+4,0,2*Math.PI);ctx.stroke();}
    }
    for(let side=0;side<2;side++){
      const f=side?2:1,r=side?3:0,route=side?src.routeB:src.routeA,
        origin=side?src.gateB[1][1]:src.gateA[1][1],action=actions[side],remote=stage===0||action!=='return',
        terminal=stage>=3?2:Math.max(0,stage-1),location=remote?ports[r][origin]:ports[f][route[terminal]];
      if(action!=='park'&&stage>=2)for(let j=1;j<=terminal;j++)link(ports[f][route[j-1]],ports[f][route[j]],action==='miss'?'#beb5a5':'#98eeb0',2.8);
      dot(location,'#9ceeb2',4.5);
      if(action==='miss'&&stage>=1)dot(ports[f][route[terminal]],'#c7bfb2',3.8);
      if(action==='park'||stage===0)dot(ports[f][route[2]],'#e7c288',3.8);
    }
    const pos=links[1],a=ports[1][pos[2][1]],b=ports[2][pos[3][1]],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    if(stage===0)label(mid,first===1?'first 1':first===0?'first 0':'parked','#efc98d',-10);
    if(stage===4)label(mid,'E '+high,'#efc98d',-10);
    if(stage===5)label(mid,'E '+remaining+' · W +'+work,'#efc98d',-10);
  }

}
