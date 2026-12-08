import {icosahedron} from './sphere-geometry.js';
import {internalSeams,projectedMaterialPorts} from './slice-view.js';
import {drawTag,tagStyles} from './player-tags.js';
import {drawStocks} from './player-gas.js';
import {canvasHelp} from './player-help.js';
import {screenMarkReading,screenSummary} from './player-screen-help.js';
const TAU=Math.PI*2;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));

function prepareMesh(scene) {
  const byOffset=new Map(scene.cells.map(c=>[c.offset,c]));
  const gaps=scene.gateways.map(e=>distance(byOffset.get(e.a).tangent,byOffset.get(e.b).tangent)).sort((a,b)=>a-b);
  const radius=(gaps[Math.floor(gaps.length/2)]??1)*.355;
  const cells=scene.cells.map(cell=>({cell,vertices:projectedMaterialPorts(cell,scene.geometry,radius,p=>p)}));
  const extent=Math.max(radius*2,...scene.cells.map(c=>Math.hypot(...c.tangent)+radius));
  return {cells,extent,radius};
}

function line(ctx,a,b) {ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);}
function dot(ctx,p,r,color) {
  if(!p||!Number.isFinite(r)||r<=0)return;
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(p.x,p.y,r,0,TAU);ctx.fill();
}
function halo(ctx,p,r,color) {
  const glow=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
  glow.addColorStop(0,color);glow.addColorStop(1,'rgba(9,86,45,0)');
  ctx.fillStyle=glow;ctx.fillRect(p.x-r,p.y-r,2*r,2*r);
}
function face(ctx,points,indices,color) {
  ctx.beginPath();ctx.moveTo(points[indices[0]].x,points[indices[0]].y);
  for(const i of indices.slice(1))ctx.lineTo(points[i].x,points[i].y);
  ctx.closePath();ctx.fillStyle=color;ctx.fill();
}

function drawCell(ctx,node) {
  // Port labels use the native incidence matrix. Depth controls only ink and
  // occlusion, with no effect on a gate's membership or intensity reading.
  const {ports,position,cell,projectedRadius:r}=node;
  const fillOrder=icosahedron.faces.map(f=>[f,(ports[f[0]].z+ports[f[1]].z+ports[f[2]].z)/3-position.z]).sort((a,b)=>a[1]-b[1]);
  const maxDepth=Math.max(...ports.map(p=>p.z-position.z),.001);
  for (const [f,z] of fillOrder) {
    const level=clamp(z/maxDepth,0,1);
    // Keeping the rear faces dark preserves the body silhouette.
    if(z>0)face(ctx,ports,f,'rgba('+Math.round(3+6*level)+','+Math.round(17+25*level)+','+Math.round(13+14*level)+',.88)');
  }
  const layers=[[],[],[]];
  for (const [a,b] of internalSeams) {
    const z=((ports[a].z+ports[b].z)/2-position.z)/maxDepth;
    layers[z<-.2?0:z<.30?1:2].push([a,b]);
  }
  const colors=['rgba(26,126,79,.36)','rgba(39,171,101,.72)','rgba(100,240,152,.90)'];
  for(let j=0;j<layers.length;j++) {
    ctx.lineWidth=(j===2?.91:.67)*clamp(r/10,.72,1.4);
    ctx.strokeStyle=colors[j];ctx.beginPath();
    for (const [a,b] of layers[j])line(ctx,ports[a],ports[b]);
    ctx.stroke();
  }
  for (const port of cell.mouths)dot(ctx,ports[port],Math.max(1,r*.085),'#83d6a1');
}

function strokeCell(ctx,node,color,width) {
  if(!node.ports){dot(ctx,node.position,Math.max(1,node.projectedRadius),color);return;}
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
  for(const [a,b] of internalSeams) line(ctx,node.ports[a],node.ports[b]);
  ctx.stroke();
}

function gatewayEnds(nodes,edge) {
  const left=nodes.get(edge.a),right=nodes.get(edge.b);
  if(!left||!right)return null;
  return [left.ports?.[edge.port_a??edge.ports?.[0]??left.cell.mouths?.[edge.slot_a]]??left.position,
          right.ports?.[edge.port_b??edge.ports?.[1]??right.cell.mouths?.[edge.slot_b]]??right.position];
}

// A tip indicates the recorded direction of a transfer. Its position along
// the drawn wire is a diagram convention, independent of physical flight time.
function arrowTip(ctx,a,b,at,color) {
  const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
  if(length<4)return;
  const h=Math.min(length*.40,7),ux=dx/length,uy=dy/length;
  const x=a.x+at*dx,y=a.y+at*dy;
  ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(x,y);
  ctx.lineTo(x-h*ux+.50*h*uy,y-h*uy-.50*h*ux);
  ctx.lineTo(x-h*ux-.50*h*uy,y-h*uy+.50*h*ux);ctx.closePath();ctx.fill();
}

function incomingLoadGlyphs(ctx,source,destination) {
  const dx=destination.x-source.x,dy=destination.y-source.y,length=Math.hypot(dx,dy);
  if(length<14)return;
  const nx=-dy/length,ny=dx/length;
  // These marks encode the witnessed inputs to a strict repair: two at the
  // source mouth and a vacancy at its peer. After the service each reads one.
  dot(ctx,{x:source.x+2.5*nx,y:source.y+2.5*ny},1.9,'#f0ffd3');
  dot(ctx,{x:source.x-2.5*nx,y:source.y-2.5*ny},1.9,'#f0ffd3');
  ctx.fillStyle='#09160c';ctx.strokeStyle='#f0ffd3';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.arc(destination.x,destination.y,3.35,0,TAU);ctx.fill();ctx.stroke();
}

function drawProtectedEndpoints(ctx,nodes,measurement) {
  // Every crossing tick belongs to a measured gateway between the included
  // and excluded regions. A cut need not trace a polygon through cell centers.
  for(const cut of measurement.cuts){
    ctx.lineWidth=cut.parity?1.7:1;ctx.strokeStyle=cut.parity?'#a6e8c3':'#5d9881';
    ctx.beginPath();
    for(const gate of cut.gates){
      const ends=gatewayEnds(nodes,gate);
      if(!ends)continue;
      const [a,b]=ends,dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
      if(len<.25)continue;
      const nx=-dy/len,ny=dx/len,r=clamp(len*.18,1.5,5);
      const x=(a.x+b.x)/2,y=(a.y+b.y)/2;
      const shift=cut.radius===2?Math.min(len*.16,2.3):0;
      for(const s of shift?[-shift,shift]:[0]){
        const cx=x+s*dx/len,cy=y+s*dy/len;
        ctx.moveTo(cx-r*nx,cy-r*ny);ctx.lineTo(cx+r*nx,cy+r*ny);
      }
    }
    ctx.stroke();
  }
  ctx.lineWidth=2.1;ctx.strokeStyle='#c1ff9d';ctx.beginPath();
  for(const gate of measurement.activeGates){
    const ends=gatewayEnds(nodes,gate);
    if(ends)line(ctx,...ends);
  }
  ctx.stroke();
  if(measurement.changedGate){
    const ends=gatewayEnds(nodes,measurement.changedGate);
    if(ends){
      const [a,b]=ends,p={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
      ctx.strokeStyle='#efffcc';ctx.lineWidth=1.6;ctx.beginPath();
      ctx.moveTo(p.x,p.y-4.5);ctx.lineTo(p.x+4.5,p.y);ctx.lineTo(p.x,p.y+4.5);
      ctx.lineTo(p.x-4.5,p.y);ctx.closePath();ctx.stroke();
    }
  }
  ctx.strokeStyle='#d1ffab';ctx.lineWidth=1.8;
  for(const offset of measurement.endpoints){
    const node=nodes.get(offset);
    if(!node)continue;
    const radius=clamp(node.projectedRadius*1.15,4,70);
    ctx.beginPath();ctx.arc(node.position.x,node.position.y,radius,0,TAU);ctx.stroke();
  }
}

function drawTaggedExcitation(ctx,nodes,tag){
  // The circle identifies the declared holder at this cut. The square keeps
  // the original comparing partner visible across the terminal handoff.
  const holder=nodes.get(tag.holder),partner=nodes.get(tag.partner);
  if(partner){
    const r=clamp(partner.projectedRadius*1.12,3.6,70);
    ctx.strokeStyle=tagStyles.C;ctx.lineWidth=1.45;
    ctx.strokeRect(partner.position.x-r,partner.position.y-r,2*r,2*r);
  }
  if(holder){
    const r=clamp(holder.projectedRadius*1.15,4,70);
    ctx.strokeStyle=tagStyles.A;ctx.lineWidth=1.8;ctx.beginPath();
    ctx.arc(holder.position.x,holder.position.y,r,0,TAU);ctx.stroke();
  }
  if(tag.stage==='delivery' && tag.route){
    const ends=gatewayEnds(nodes,tag.route);
    if(ends){
      ctx.strokeStyle=tagStyles.A;ctx.lineWidth=2.3;ctx.beginPath();line(ctx,...ends);ctx.stroke();
      arrowTip(ctx,...ends,.84,tagStyles.A);
    }
  }
}

function drawObserverTags(ctx,render,tags){
  const positions=[];
  render.tagBounds=[];
  for(const tag of tags){
    const node=render.byOffset.get(tag.offset);
    if(!node)continue;
    const {x,y}=node.position,r=node.projectedRadius;
    if(x<0||y<0||x>render.w||y>render.h)continue;
    // At overview scale both homes may project to adjacent pixels. Place
    // the second label below its home so the two names remain legible.
    let labelY=clamp(y-r-10,10,render.h-10);
    if(positions.some(p=>Math.abs(p.x-x)<40 && Math.abs(p.y-labelY)<20))
      labelY=clamp(y+r+10,10,render.h-10);
    positions.push({x,y:labelY});
    strokeCell(ctx,node,tagStyles[tag.key],1.6);
    dot(ctx,node.position,clamp(r*.12,1.8,3.2),tagStyles[tag.key]);
    const box=drawTag(ctx,x,labelY,tag);
    if(box)render.tagBounds.push({tag,box});
  }
}

function tagsAt(frame,track){
  if(frame.observerTags)return frame.observerTags;
  if(frame.taggedExcitation)return [
    {key:'A',label:'A',offset:frame.taggedExcitation.holder},
    {key:'C',label:'P',offset:frame.taggedExcitation.partner}
  ];
  if(track && reached(track,frame))return [
    {key:'A',label:'A₁',offset:track.birth.a},
    {key:'A',label:'A₂',offset:track.birth.b}
  ];
  return [];
}

function screenReading(frame,track) {
  const parts=[frame.label,frame.reading];
  if(frame.taggedExcitation){
    const {holder,partner}=frame.taggedExcitation;
    parts.push('A marks station '+holder+'. P marks its original comparing partner at '+partner+'.');
  } else if(track && reached(track,frame)){
    parts.push('Selected repair homes A₁ at '+track.birth.a+' and A₂ at '+track.birth.b+'.');
    if(track.contacts.some(edge=>edge.rank===frame.rank))parts.push('A later quiet comparison is highlighted.');
  } else if(frame.observerTags?.length){
    parts.push(frame.observerTags.map(tag=>tag.label+' at station '+tag.offset).join(', ')+'.');
  }
  return parts.filter(Boolean).join('. ');
}

function chartCamera(mesh,w,h,yaw,tilt,zoom,focus) {
  const cy=Math.cos(yaw),sy=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
  const lens=mesh.extent*5.7/Math.min(1,zoom);
  function rotated(p,origin) {
    const u=p[0]-origin[0],v=p[1]-origin[1],x=cy*u-sy*v,y0=sy*u+cy*v;
    const z=st*y0+ct*p[2],perspective=lens/(lens-z);
    return {x:x*perspective,y:(st*p[2]-ct*y0)*perspective,z,perspective};
  }
  // Fit once to the experiment's original cut. Additional archive cells must
  // not change the scale or steal focus as their tiles finish downloading.
  const zero=[0,0];
  let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
  for(const c of mesh.cells)for(const v of c.vertices){
    const p=rotated(v,zero);
    xmin=Math.min(xmin,p.x);xmax=Math.max(xmax,p.x);ymin=Math.min(ymin,p.y);ymax=Math.max(ymax,p.y);
  }
  const scale=zoom*Math.min(.91*w/Math.max(.01,xmax-xmin),.81*h/Math.max(.01,ymax-ymin));
  const x0=w*.5-(xmin+xmax)*scale*.5,y0=h*.51-(ymin+ymax)*scale*.5;
  function project(p) {
    const v=rotated(p,focus);
    return {x:x0+scale*v.x,y:y0+scale*v.y,z:v.z,depthScale:v.perspective};
  }
  function unproject(x,y) {
    const u=(x-x0)/scale,v=-(y-y0)/scale;
    const denominator=ct+st*v/lens;
    const yTangent=v/(Math.abs(denominator)<1e-6?(denominator<0?-1e-6:1e-6):denominator);
    const xTangent=u*(1-st*yTangent/lens);
    return [focus[0]+cy*xTangent+sy*yTangent,focus[1]-sy*xTangent+cy*yTangent];
  }
  return {scale,project,unproject,lens};
}

function prepareContext(context,mesh) {
  if(!context?.cells?.length)return null;
  const baseOffsets=new Set(mesh.cells.map(c=>c.cell.offset));
  const extra=context.cells.filter(c=>!baseOffsets.has(c.offset));
  const gates=context.gateways.filter(e=>!baseOffsets.has(e.a)||!baseOffsets.has(e.b));
  const byRank=new Map();
  for(const gate of gates) {
    if(gate.rank==null)continue;
    if(!byRank.has(gate.rank))byRank.set(gate.rank,[]);
    byRank.get(gate.rank).push(gate);
  }
  return {extra,gates,byRank,vertices:new Map(),geometry:context.geometry,coreCount:mesh.cells.length};
}

function baseFrame(canvas,mesh,scene,context,yaw,tilt,zoom,focus) {
  const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
  const dpr=Math.min(globalThis.devicePixelRatio||1,2);
  const width=Math.round(w*dpr),height=Math.round(h*dpr);
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  const buffer=document.createElement('canvas');buffer.width=width;buffer.height=height;
  const g=buffer.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);
  const camera=chartCamera(mesh,w,h,yaw,tilt,zoom,focus);
  const {project,scale}=camera,byOffset=new Map(),core=[],coarse=[],detailed=[];
  let visibleCount=0;
  function insert(cell,coreVertices) {
    const position=project(cell.tangent);
    const r=Math.max(.35,mesh.radius*scale*position.depthScale);
    if(position.depthScale<=0||position.depthScale>4.1||position.x< -r||position.x>w+r||position.y< -r||position.y>h+r)return;
    let vertices=coreVertices;
    if(!vertices&&r>=3.5&&cell.mouths){
      vertices=context.vertices.get(cell.offset);
      if(!vertices){
        vertices=projectedMaterialPorts(cell,context.geometry??scene.geometry,mesh.radius,p=>p);
        context.vertices.set(cell.offset,vertices);
      }
    }
    const ports=r>=2.6&&vertices?vertices.map(project):null;
    const node={cell,position,ports,projectedRadius:r};
    if(ports)node.projectedRadius=Math.max(...ports.map(p=>Math.hypot(p.x-position.x,p.y-position.y)));
    byOffset.set(cell.offset,node);
    if(position.x>=0&&position.x<=w&&position.y>=0&&position.y<=h)visibleCount++;
    if(coreVertices)core.push(node);else (ports?detailed:coarse).push(node);
  }
  for(const c of mesh.cells)insert(c.cell,c.vertices);
  if(context)for(const c of context.extra)insert(c,null);
  const origin=project([0,0,0]);
  // Ambient illumination records no measured quantity.
  const gx=clamp(origin.x,-w,2*w),gy=clamp(origin.y,-h,2*h);
  const ambience=g.createRadialGradient(gx,gy,0,gx,gy,Math.max(w,h)*.64);
  ambience.addColorStop(0,'#06160f');ambience.addColorStop(.56,'#040d0a');ambience.addColorStop(1,'#020705');
  g.fillStyle=ambience;g.fillRect(0,0,w,h);

  const readableGates=[];
  function ends(e) {
    const a=byOffset.get(e.a),b=byOffset.get(e.b);
    if(!a||!b)return null;
    const ends=[a.ports?.[e.port_a]??a.position,b.ports?.[e.port_b]??b.position];
    if(Math.hypot(ends[1].x-ends[0].x,ends[1].y-ends[0].y)>8)readableGates.push(e);
    return ends;
  }
  // At low magnification each station becomes a single junction. The edge
  // list still has exactly the native incidences; glyph size changes only.
  if(context) {
    // Keep the surrounding wiring readable at close range without giving it
    // the intensity of the cells enrolled in the replay.
    const fade=clamp(.25+Math.max(0,1-zoom)*2.4,.25,1);
    g.globalAlpha=fade;g.beginPath();g.strokeStyle='#22653f';g.lineWidth=Math.min(.98,Math.max(.52,scale*mesh.radius*.32));
    for(const e of context.gates){const pts=ends(e);if(pts)line(g,...pts);}
    g.stroke();g.fillStyle='#41a65f';g.beginPath();
    for(const n of coarse){const r=clamp(n.projectedRadius*.61,.5,1.65);g.rect(n.position.x-r,n.position.y-r,2*r,2*r);}
    g.fill();
    detailed.sort((a,b)=>a.position.z-b.position.z);
    // Near enough to resolve the port graph. At intermediate scales batch
    // fine seams instead of tessellating 20 shaded facets at each station.
    g.strokeStyle='#338454';g.lineWidth=.66;g.beginPath();
    for(const n of detailed)if(n.projectedRadius<6)for(const [a,b] of internalSeams)line(g,n.ports[a],n.ports[b]);
    g.stroke();g.globalAlpha=.67*fade;
    for(const n of detailed)if(n.projectedRadius>=6)drawCell(g,n);
    g.globalAlpha=1;
  }

  const objects=[];
  for(const e of scene.gateways){
    const points=ends(e);if(points)objects.push({points,depth:(points[0].z+points[1].z)/2});
  }
  for(const node of core)objects.push({node,depth:node.position.z});
  objects.sort((a,b)=>a.depth-b.depth);
  for(const object of objects){
    g.globalAlpha=clamp(.88+.22*object.depth/mesh.extent,.64,1);
    if(object.node){
      const n=object.node;
      if(n.ports)drawCell(g,n);else dot(g,n.position,Math.max(.84,n.projectedRadius*.68),'#73d98c');
      continue;
    }
    if(zoom>.3){g.lineWidth=2.9;g.strokeStyle='rgba(29,179,93,.13)';g.beginPath();line(g,...object.points);g.stroke();}
    g.lineWidth=zoom>.35?1.15:.8;g.strokeStyle='#398259';g.beginPath();line(g,...object.points);g.stroke();
  }
  g.globalAlpha=1;
  // The reticle always belongs to the central reader, including when panning.
  const central=byOffset.get(scene.center);
  if(central){
    const center=central.position,cr=central.projectedRadius;
    const arm=clamp(cr*.42,2,9),gap=Math.max(2.2,cr*1.08);
    g.strokeStyle='#87f6af';g.lineWidth=1.1;g.beginPath();
    for(let i=0;i<4;i++){
      const dx=Math.cos(Math.PI*.25+i*Math.PI/2),dy=Math.sin(Math.PI*.25+i*Math.PI/2);
      g.moveTo(center.x+dx*gap,center.y+dy*gap);
      g.lineTo(center.x+dx*(gap+arm),center.y+dy*(gap+arm));
    }
    g.stroke();
  }
  const surveyRanks=scene.wideServiceRanks && (zoom<.991 || Math.hypot(...focus)>mesh.extent*.14);
  return {buffer,byOffset,dpr,w,h,camera,scale,visibleCount,readableGates,wideRanks:surveyRanks?context?.byRank:null};
}


// A formation is on the screen once its strict service has been shown: at its own stage when every
// comparison has one, otherwise from the stage of its rank.
const reached=(track,frame)=>track.step&&frame.step!=null?track.step<=frame.step:track.birth.rank<=frame.rank;

// Seam comparisons. Each colour states the difference of the two recorded loads: equal, one apart, or a
// double facing a vacancy, which a strict service repairs into two singles.
export const seamTones=['#7fe0a4','#ffc857','#ff7b5c'],repairedTone='#c8ff7c';
const loadTone='#f0ffd3';
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
function loadGlyph(ctx,p,load,r,color){
  if(load===0){ctx.strokeStyle=color;ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(p.x,p.y,r*1.15,0,TAU);ctx.stroke();return;}
  if(load===1){dot(ctx,p,r,color);return;}
  dot(ctx,{x:p.x-r*1.3,y:p.y},r,color);dot(ctx,{x:p.x+r*1.3,y:p.y},r,color);
}
function loadLabel(ctx,p,text,color){
  ctx.font='600 11px ui-monospace,SFMono-Regular,Menlo,monospace';
  const w=ctx.measureText(text).width+10,x=p.x-w/2,y=p.y-8;
  ctx.fillStyle='rgba(5,14,9,.86)';ctx.fillRect(x,y,w,16);
  ctx.strokeStyle=color;ctx.lineWidth=1;ctx.strokeRect(x+.5,y+.5,w-1,15);
  ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,p.x,p.y);
}
function seamMark(ctx,ends,kind,size){
  const [a,b]=ends,dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,x=(a.x+b.x)/2,y=(a.y+b.y)/2;
  if(kind==='repaired'){halo(ctx,{x,y},size*3.2,'rgba(200,255,124,.42)');dot(ctx,{x,y},size,repairedTone);return;}
  // A kept mismatch: a short amber bar across the seam.
  const nx=-dy/len,ny=dx/len,h=size*1.9;
  ctx.strokeStyle=seamTones[1];ctx.lineWidth=Math.max(1.4,size*.75);ctx.beginPath();
  ctx.moveTo(x-h*nx,y-h*ny);ctx.lineTo(x+h*nx,y+h*ny);ctx.stroke();
}
function drawComparisons(ctx,nodes,scene,frame,phase){
  const steps=scene.serviceStep,current=frame.step??0,c=frame.comparison;
  // The current comparison completes in the last quarter of its stage. Earlier ones keep their result.
  const done=c&&phase<.75?current-1:current,now=c?frame.events[0]:null;
  const busy=new Set(now?[now.a,now.b]:[]);
  // An owner reads one after its own strict service. A service inside the cut has its own stage; one across the
  // edge of the cut counts from the next rank, since the services of one rank are unordered.
  const repaired=offset=>{
    const step=scene.repairStep.get(offset);
    if(step!=null)return step<=done;
    const rank=scene.repairRank.get(offset);
    return rank!=null&&rank<(frame.rank??0);
  };
  // Loads of the doubles and vacancies of the cut.
  for(const cell of scene.cells){
    const home=cell.initial_load,node=nodes.get(cell.offset);
    if(!node||home==null||home===1||busy.has(cell.offset))continue;
    const r=clamp(node.projectedRadius*.12,.9,3.1);
    if(repaired(cell.offset))dot(ctx,node.position,r,repairedTone);
    else loadGlyph(ctx,node.position,home,r,loadTone);
  }
  // A repaired seam keeps its mark. A mismatch remains while both ends hold the loads they compared; a later
  // repair of either end clears it.
  for(const gate of scene.serviceSequence){
    const step=steps.get(gate);
    if(step>done||gate===now)continue;
    const kept=!gate.strict&&Math.abs((gate.receipts[0]&3)-((gate.receipts[0]>>2)&3))===1;
    if(!gate.strict&&!(kept&&!repaired(gate.a)&&!repaired(gate.b)))continue;
    const ends=gatewayEnds(nodes,gate);
    if(ends)seamMark(ctx,ends,gate.strict?'repaired':'kept',clamp(nodes.get(gate.a).projectedRadius*.14,1.2,3.4));
  }
  if(!now)return;
  const ends=gatewayEnds(nodes,now),na=nodes.get(now.a),nb=nodes.get(now.b);
  if(!ends||!na||!nb)return;
  const t=clamp(phase,0,1),after=t>=.75,r=na.projectedRadius;
  const tone=after&&c.strict?repairedTone:seamTones[c.difference];
  const mid=mix(ends[0],ends[1],.5),swell=.88+.12*Math.sin(Math.PI*Math.min(1,t/.75)),ring=clamp(r*1.05,7,26)*swell;
  halo(ctx,mid,clamp(r*1.7,12,40)*swell,tone+'8c');
  for(const node of [na,nb])strokeCell(ctx,node,tone,1.25);
  ctx.strokeStyle=tone;ctx.lineWidth=clamp(r*.2,2.2,4.6);ctx.beginPath();line(ctx,ends[0],ends[1]);ctx.stroke();
  // The ring keeps the colour of the difference the two ends recorded, also after a repair.
  ctx.strokeStyle=seamTones[c.difference];ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(mid.x,mid.y,ring,0,TAU);ctx.stroke();
  const sorted=l=>[...l].sort((x,y)=>y-x).join(' | ');
  loadLabel(ctx,{x:mid.x,y:mid.y-ring-9},after&&c.strict?sorted(c.loads)+' → 1 | 1':sorted(c.loads),tone);
  const loads=after?c.after:c.loads,g=clamp(r*.14,2.1,3.6);
  loadGlyph(ctx,na.position,loads[0],g,after&&c.strict?repairedTone:loadTone);
  loadGlyph(ctx,nb.position,loads[1],g,after&&c.strict?repairedTone:loadTone);
  const from=c.strict?nodes.get(c.from).position:null,to=c.strict?nodes.get(c.to).position:null;
  if(t>.25&&t<.75){
    const u=(t-.25)/.5;
    if(c.strict){
      // One load crosses from the double to the vacancy.
      const p=mix(from,to,u);halo(ctx,p,g*5.5,'rgba(240,255,211,.6)');dot(ctx,p,Math.max(3.2,g*1.2),loadTone);
    }else{
      // Both ends read each other's load; nothing crosses.
      const s=Math.sin(Math.PI*u)*.8;
      for(const p of [na.position,nb.position])dot(ctx,mix(p,mid,s),g*.85,tone);
    }
  }
  if(after&&c.strict)arrowTip(ctx,from,to,.62,repairedTone);
  if(after&&!c.strict&&c.difference)seamMark(ctx,ends,'kept',clamp(r*.14,1.2,3.4));
}

function drawRepairTracks(ctx,nodes,survey,frame,selected,individual){
  // Retained midpoint marks describe already recorded formations. The
  // witnesses at a selected formation stay at their two native addresses.
  // With one stage per comparison the repaired seams carry their own marks.
  ctx.fillStyle='rgba(182,228,130,.58)';ctx.beginPath();
  for(const track of individual?[]:survey.tracks){
    if(!reached(track,frame))continue;
    const ends=gatewayEnds(nodes,track.birth);
    if(!ends)continue;
    const [a,b]=ends,r=clamp(nodes.get(track.birth.a).projectedRadius*.15,.75,2.4);
    ctx.rect((a.x+b.x)/2-r,(a.y+b.y)/2-r,2*r,2*r);
  }
  ctx.fill();
  if(!selected || !reached(selected,frame))return;
  for(const offset of [selected.birth.a,selected.birth.b]){
    const node=nodes.get(offset);
    if(!node)continue;
    const p=node.position,r=clamp(node.projectedRadius*1.18,3.2,80);
    ctx.strokeStyle=tagStyles.A;ctx.lineWidth=1.7;ctx.beginPath();
    for(let i=0;i<4;i++){
      const start=i*Math.PI/2+.17;
      ctx.moveTo(p.x+r*Math.cos(start),p.y+r*Math.sin(start));
      ctx.arc(p.x,p.y,r,start,start+.83);
    }
    ctx.stroke();
  }
  const highlight=(edge,color,width)=>{
    const ends=gatewayEnds(nodes,edge);
    if(!ends)return;
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();line(ctx,...ends);ctx.stroke();
  };
  highlight(selected.birth,tagStyles.A,2.05);
  for(const contact of selected.contacts){
    if(frame.comparison?contact===frame.events[0]:contact.rank===frame.rank)highlight(contact,'#a3ffe0',3.2);
  }
}

function overlays(ctx,render,scene,frame,selectedTrack,phase=1) {
  if(!frame)return;
  const nodes=render.byOffset;
  if(scene.wideJournal && Number.isInteger(frame.version)) {
    // A soft center mark records Observer 0's accumulated receipts. Batch
    // the visible origins so distant cells need no additional port strokes.
    ctx.fillStyle='rgba(157,232,174,.48)';ctx.beginPath();
    for(const node of nodes.values()) {
      const receipt=scene.wideJournal.byOffset.get(node.cell.offset);
      if(!receipt||receipt[0]>frame.version)continue;
      const r=clamp(node.projectedRadius*.20,.52,2);
      ctx.rect(node.position.x-r,node.position.y-r,2*r,2*r);
    }
    ctx.fill();
  }else{
    for(const offset of frame.seenOffsets??[]) {
      const node=nodes.get(offset);
      if (node)strokeCell(ctx,node,'rgba(109,255,160,.37)',.8);
    }
  }
  const active=scene.kind==='services' && frame.events?.length ? [] :
    frame.activeOffsets??(!frame.portWeights&&!frame.cellWeights?scene.readers:[])??[];
  for(const offset of active) {
    const node=nodes.get(offset);if(!node)continue;
    const intensity=scene.kind==='origins'?(node.cell.initial_load??1)+1:2;
    halo(ctx,node.position,node.projectedRadius*2.15,'rgba(45,251,117,'+(.16+.035*intensity)+')');
    strokeCell(ctx,node,'rgba(153,255,185,.94)',1.05);
  }
  for(const [offset,amount] of frame.cellWeights??[]) {
    const node=nodes.get(Number(offset));
    if (!node||!Number.isFinite(amount)||amount===0)continue;
    const sign=amount<0?'105,218,218':'127,248,118',magnitude=Math.min(1,Math.abs(amount));
    halo(ctx,node.position,node.projectedRadius*(1.8+.5*magnitude),'rgba('+sign+','+(.24*magnitude)+')');
    strokeCell(ctx,node,'rgba('+sign+','+(.32+.66*magnitude)+')',.9+.55*magnitude);
  }
  if(frame.stockReadout)drawStocks(ctx,nodes,frame.stockReadout);
  for(const [offset,port,amount] of frame.portWeights??[]) {
    const node=nodes.get(Number(offset)),p=node?.ports?.[port]??node?.position;
    if(!p||!Number.isFinite(amount)||amount===0)continue;
    const size=clamp(Math.sqrt(Math.abs(amount))*node.projectedRadius*.58,1.55,8);
    halo(ctx,p,size*3,'rgba(102,255,136,.57)');dot(ctx,p,size,amount<0?'#99f8ee':'#d0ffd1');
  }
  const central=nodes.get(scene.center);
  if(central)for(const slot of frame.ingress??[]) {
    const p=central.ports?.[central.cell.mouths[slot]]??central.position;
    halo(ctx,p,Math.max(2,central.projectedRadius*.86),'rgba(120,255,165,.65)');dot(ctx,p,2.4,'#dbffe4');
  }
  const expanded=render.wideRanks?.get(frame.rank)??[];
  const events=expanded.length?[...(frame.events??[]),...expanded]:(frame.events??[]);
  render.activeEdges=events;
  // Thousands of simultaneous service records have subpixel mouths in the
  // wide view. Batch quiet and strict wires and keep the strict midpoint bright.
  const batch=events.length>96 ? {quiet:new Path2D(),kept:new Path2D(),strict:new Path2D(),spots:new Path2D()} : null;
  // On a modified preparation the archived words only attest the baseline, so only native receipts are read.
  const differs=e=>!e.strict&&e.originalStrict==null&&e.receipts!=null&&Math.abs((e.receipts[0]&3)-((e.receipts[0]>>2)&3))===1;
  const individual=!!scene.serviceSequence;
  if(individual)drawComparisons(ctx,nodes,scene,frame,phase);
  for(const event of events) {
    if(individual&&frame.comparison)continue;
    const ends=gatewayEnds(nodes,event);
    if(!ends)continue;
    const [a,b]=ends,small=nodes.get(event.a).projectedRadius<3.5;
    if(event.service==='journal'||event.service==='probe'){
      const probe=event.service==='probe',color=probe?'#9cdcae':'#83f0df';
      ctx.strokeStyle=color;ctx.lineWidth=small?1.55:2.1;ctx.setLineDash(probe?[4,3]:[]);
      ctx.beginPath();line(ctx,a,b);ctx.stroke();ctx.setLineDash([]);
      arrowTip(ctx,a,b,.84,color);
      if(probe||small)dot(ctx,a,small?1:1.9,color);
      else {ctx.strokeStyle=color;ctx.lineWidth=1.35;ctx.strokeRect(a.x-2.45,a.y-2.45,4.9,4.9);}
      if(!small)halo(ctx,b,11,probe?'rgba(155,240,163,.52)':'rgba(117,242,217,.59)');
      dot(ctx,b,small?1.55:2.7,color);
      continue;
    }
    const withheld=event.service==='withheld';
    if(batch && small && !withheld){
      line(event.strict?batch.strict:differs(event)?batch.kept:batch.quiet,a,b);
      if(event.strict)batch.spots.rect((a.x+b.x)/2-1,(a.y+b.y)/2-1,2,2);
      continue;
    }
    if(!event.strict||withheld){
      ctx.strokeStyle=withheld?'#9cafab':differs(event)?seamTones[1]:'#64b895';ctx.lineWidth=small?.8:1.35;
      ctx.setLineDash(withheld?[2,3]:[]);ctx.beginPath();line(ctx,a,b);ctx.stroke();ctx.setLineDash([]);
      if(!withheld && !small){
        const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
        if(len>6){
          const nx=-2.4*dy/len,ny=2.4*dx/len;
          ctx.beginPath();
          for(const p of ends){ctx.moveTo(p.x-nx,p.y-ny);ctx.lineTo(p.x+nx,p.y+ny);}
          ctx.stroke();
        }
      }
      continue;
    }
    const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
    if(!small)halo(ctx,mid,13,'rgba(181,255,106,.65)');
    ctx.lineWidth=small?1.6:3;ctx.strokeStyle='#bfff7e';ctx.beginPath();line(ctx,a,b);ctx.stroke();
    // On a modified preparation the archived words only attest the baseline.
    const leftLoad=event.incoming?.[0] ??
      (event.originalStrict==null && event.receipts?.[0]>>4===1 ? event.receipts[0]&3 : null);
    if(leftLoad===2||leftLoad===0){
      const from=leftLoad===2?a:b,to=leftLoad===2?b:a;
      arrowTip(ctx,from,to,.70,'#f3ffd7');
      if(!small)incomingLoadGlyphs(ctx,from,to);
    }
    if(small || leftLoad==null || Math.hypot(a.x-b.x,a.y-b.y)<14)
      for(const p of ends)dot(ctx,p,small?1.2:2.6,'#edffd0');
  }
  if(batch){
    ctx.strokeStyle='#68af93';ctx.lineWidth=.85;ctx.stroke(batch.quiet);
    ctx.strokeStyle=seamTones[1];ctx.lineWidth=.95;ctx.stroke(batch.kept);
    ctx.strokeStyle='#bfff7e';ctx.lineWidth=1.65;ctx.stroke(batch.strict);
    ctx.fillStyle='#eaffc8';ctx.fill(batch.spots);
  }
  if(frame.protectedEndpoints)drawProtectedEndpoints(ctx,nodes,frame.protectedEndpoints);
  if(frame.taggedExcitation)drawTaggedExcitation(ctx,nodes,frame.taggedExcitation);
  if(scene.repairSurvey)drawRepairTracks(ctx,nodes,scene.repairSurvey,frame,selectedTrack,individual);
  drawObserverTags(ctx,render,tagsAt(frame,selectedTrack));
}

export function createScreenView(canvas,{onZoom,onViewport,onTrack}={}) {
  const ctx=canvas.getContext('2d'),pointers=new Map(),handlers=new AbortController();
  const help=canvasHelp(canvas);
  let hover=null;
  const baseLabel=canvas.getAttribute('aria-label')||'Native screen substrate';
  let scene,mesh,render,rawContext,context,progress=0,lastFrame=null,lastPhase=1,phase=1,redraw=0;
  let yaw=-.36,tilt=.60,zoom=1,focus=[0,0],selectedTrack=null;
  const on=(event,callback,opts={})=>canvas.addEventListener(event,callback,{signal:handlers.signal,...opts});
  function draw(next,at=0,within) {
    if(within!==undefined)phase=clamp(Number(within)||0,0,1);
    if(!next?.cells?.length)return;
    const clearTrack=next!==scene && selectedTrack!=null;
    if(next!==scene){
      selectedTrack=null;
      hover=null;help.setText(null);
      scene=next;mesh=prepareMesh(scene);render=null;lastFrame=null;
      if(rawContext?.board!==scene.board||rawContext?.center!==scene.center)rawContext=null;
      context=prepareContext(rawContext,mesh);
    }
    progress=clamp(Number(at)||0,0,1);
    if(!render||render.w!==canvas.clientWidth||render.h!==canvas.clientHeight){
      render=baseFrame(canvas,mesh,scene,context,yaw,tilt,zoom,focus);lastFrame=null;
      onViewport?.({cells:render.visibleCount,zoom});
    }
    const elapsed=progress*Math.max(0,scene.frames.length-1);
    const index=clamp(Math.floor(elapsed+1e-8),0,Math.max(0,scene.frames.length-1));
    const frame=scene.frames[index];
    // Only a stage with one comparison animates; a quarter step of the phase is enough for its marks.
    const shownPhase=frame?.comparison?Math.round(phase*48)/48:1;
    if(lastFrame===frame&&lastPhase===shownPhase)return;
    ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(render.buffer,0,0);
    ctx.setTransform(render.dpr,0,0,render.dpr,0,0);
    overlays(ctx,render,scene,frame,selectedTrack,shownPhase);lastFrame=frame;lastPhase=shownPhase;
    const accessible=frame?baseLabel+' '+screenReading(frame,selectedTrack):baseLabel;
    if(canvas.getAttribute('aria-label')!==accessible)canvas.setAttribute('aria-label',accessible);
    help.setSummary(screenSummary(scene,frame));
    if(hover && !pointers.size)tooltip(hover);
    if(clearTrack)onTrack?.(null);
  }
  function repaint(){
    render=null;
    if(!redraw)redraw=requestAnimationFrame(()=>{redraw=0;draw(scene,progress);});
  }
  function currentCamera() {
    return render?.camera??(mesh?chartCamera(mesh,canvas.clientWidth,canvas.clientHeight,yaw,tilt,zoom,focus):null);
  }
  function keepAnchor(anchor,pixel) {
    if(!anchor||!mesh)return;
    const location=currentCamera().unproject(pixel.x,pixel.y);
    focus=[focus[0]+anchor[0]-location[0],focus[1]+anchor[1]-location[1]];
  }
  function zoomAround(value,oldPixel,newPixel=oldPixel){
    const next=clamp(Number(value),.022,9.5);
    if(!Number.isFinite(next))return;
    const anchor=oldPixel?currentCamera()?.unproject(oldPixel.x,oldPixel.y):null;
    const previous=zoom;
    zoom=next;render=null;
    if(anchor)keepAnchor(anchor,newPixel);
    repaint();
    if(next!==previous)onZoom?.(next);
  }
  function setZoom(value){zoomAround(value);}
  function resetCamera(){
    yaw=-.36;tilt=.60;focus=[0,0];const previous=zoom;zoom=1;repaint();
    if(previous!==zoom)onZoom?.(zoom);
  }
  function setContext(value){
    if(value && scene && (value.board!==scene.board||value.center!==scene.center))return;
    rawContext=value;context=mesh?prepareContext(value,mesh):null;repaint();
  }
  function local(e) {
    const rect=canvas.getBoundingClientRect();
    return {x:e.clientX-rect.left,y:e.clientY-rect.top};
  }
  function pair(){
    const [a,b]=pointers.values();
    if(!b)return null;
    return {x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,span:Math.hypot(a.x-b.x,a.y-b.y)};
  }
  function pan(from,to) {
    const anchor=currentCamera()?.unproject(from.x,from.y);
    if(!anchor)return;
    keepAnchor(anchor,to);repaint();
  }
  function nearestBirth(point) {
    if(!render || !scene?.repairSurvey || !lastFrame)return null;
    let result=null,best=Infinity;
    for(const track of scene.repairSurvey.tracks){
      if(!reached(track,lastFrame))continue;
      const ends=gatewayEnds(render.byOffset,track.birth);
      if(!ends)continue;
      const [a,b]=ends,len=Math.hypot(b.x-a.x,b.y-a.y);
      const distance=Math.hypot(point.x-(a.x+b.x)/2,point.y-(a.y+b.y)/2);
      if(distance<best && distance<=clamp(len*.33,3.6,16)){result=track;best=distance;}
    }
    return result;
  }
  function setTrack(track){
    if(track!==null && !scene?.repairSurvey?.tracks.includes(track))return;
    if(selectedTrack===track)return;
    selectedTrack=track;lastFrame=null;draw(scene,progress);onTrack?.(track);
  }
  // Centre the view on some owners. With fit, zoom out until all of them are in view.
  function focusOffsets(offsets,{fit=false}={}){
    const cells=rawContext?.cells??scene.cells,wanted=new Set(offsets);
    const selected=cells.filter(c=>wanted.has(c.offset));
    if(!selected.length)return false;
    const midpoint=[0,1].map(axis=>selected.reduce((sum,c)=>sum+c.tangent[axis],0)/selected.length);
    const spread=fit&&mesh?Math.max(...selected.map(c=>Math.hypot(c.tangent[0]-midpoint[0],c.tangent[1]-midpoint[1])))+2*mesh.radius:0;
    const previous=zoom;zoom=spread?clamp(mesh.extent/spread,.022,1):1;render=null;
    keepAnchor(midpoint,{x:canvas.clientWidth*.5,y:canvas.clientHeight*.5});
    repaint();
    if(previous!==zoom)onZoom?.(zoom);
    return true;
  }
  function focusTrack(track){
    return scene?.repairSurvey?.tracks.includes(track)&&focusOffsets([track.birth.a,track.birth.b]);
  }
  function tooltip(client){
    if(!render || !lastFrame)return;
    const point=local(client),hit=nearestBirth(point);
    canvas.style.cursor=hit?'pointer':'';
    const tags=tagsAt(lastFrame,selectedTrack);
    const text=screenMarkReading(point,render,scene,lastFrame,tags,hit,selectedTrack,
      edge=>gatewayEnds(render.byOffset,edge));
    help.setText(text,{x:client.clientX,y:client.clientY});
  }
  const resize=new ResizeObserver(repaint);resize.observe(canvas);
  on('contextmenu',e=>e.preventDefault());
  on('pointerdown',e=>{
    if(!scene||pointers.size>=2)return;
    const start=local(e),pan=e.shiftKey||e.button===1||e.button===2;
    for(const other of pointers.values())other.tap=false;
    pointers.set(e.pointerId,{...start,start,pan,tap:!pan && pointers.size===0 && e.button===0});
    canvas.setPointerCapture(e.pointerId);
  });
  on('pointermove',e=>{
    const point=local(e),old=pointers.get(e.pointerId);
    if(!old){
      hover={clientX:e.clientX,clientY:e.clientY};tooltip(hover);return;
    }
    hover=null;
    const before=pair();
    pointers.set(e.pointerId,{...old,...point,tap:old.tap && Math.hypot(point.x-old.start.x,point.y-old.start.y)<5});
    const after=pair();
    if(before&&after&&before.span>2&&after.span>2){zoomAround(zoom*after.span/before.span,before,after);return;}
    if(old.pan||e.shiftKey){pan(old,point);return;}
    yaw+=(point.x-old.x)*.009;tilt=clamp(tilt+(point.y-old.y)*.008,-1.22,1.22);repaint();
  });
  const release=e=>pointers.delete(e.pointerId);
  on('pointerup',e=>{
    const point=local(e),pointer=pointers.get(e.pointerId);
    if(pointer?.tap && Math.hypot(point.x-pointer.start.x,point.y-pointer.start.y)<5){
      const hit=nearestBirth(point);
      if(hit && !help.inspecting)setTrack(hit===selectedTrack?null:hit);
      hover={clientX:e.clientX,clientY:e.clientY};tooltip(hover);
    }
    release(e);
  });on('pointercancel',release);on('lostpointercapture',release);
  on('pointerleave',e=>{if(e.pointerType!=='touch')hover=null;canvas.style.cursor='';});
  on('blur',()=>{hover=null;});
  on('dblclick',()=>{if(!help.inspecting)resetCamera();});
  on('wheel',e=>{
    e.preventDefault();
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);
    zoomAround(zoom*Math.exp(-.002*delta),local(e));
  },{passive:false});
  on('keydown',e=>{
    if(e.key==='Escape' && selectedTrack){e.preventDefault();setTrack(null);return;}
    const shifts={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if(Object.hasOwn(shifts,e.key)){
      e.preventDefault();const [x,y]=shifts[e.key];
      if(e.shiftKey){const p={x:canvas.clientWidth/2,y:canvas.clientHeight/2};pan(p,{x:p.x-x*36,y:p.y-y*36});}
      else{yaw+=x*.12;tilt=clamp(tilt+y*.1,-1.22,1.22);repaint();}
    } else if(['+','=','-','Home'].includes(e.key)){
      e.preventDefault();if(e.key==='Home')resetCamera();else setZoom(zoom*(e.key==='-'?1/1.25:1.25));
    }
  });
  return {draw,setContext,setZoom,setTrack,focusTrack,focusOffsets,getZoom:()=>zoom,resetCamera,destroy(){
    cancelAnimationFrame(redraw);resize.disconnect();handlers.abort();pointers.clear();
    render=null;mesh=null;scene=null;context=null;rawContext=null;
  }};
}
