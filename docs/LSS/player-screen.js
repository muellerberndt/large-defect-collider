import {icosahedron} from './sphere-geometry.js';
import {internalSeams,projectedMaterialPorts} from './slice-view.js';
export {loadScreenScene} from './player-screen-data.js';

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

  function ends(e) {
    const a=byOffset.get(e.a),b=byOffset.get(e.b);
    if(!a||!b)return null;
    return [a.ports?.[e.port_a]??a.position,b.ports?.[e.port_b]??b.position];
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
  return {buffer,byOffset,dpr,w,h,camera,scale,visibleCount,wideRanks:surveyRanks?context?.byRank:null};
}


function overlays(ctx,render,scene,frame,phase) {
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
  const active=frame.activeOffsets??(!frame.portWeights&&!frame.cellWeights?scene.readers:[])??[];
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
  for(const event of events) {
    const na=nodes.get(Number(event.a)),nb=nodes.get(Number(event.b));
    if(!na||!nb)continue;
    const a=na.ports?.[event.port_a??na.cell.mouths?.[event.slot_a]]??na.position,
          b=nb.ports?.[event.port_b??nb.cell.mouths?.[event.slot_b]]??nb.position;
    const small=na.projectedRadius<3.5;
    if(event.service==='journal'){
      ctx.strokeStyle='#8dfbd4';ctx.lineWidth=small?1.6:2.2;ctx.beginPath();line(ctx,a,b);ctx.stroke();
      const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
      if(length>4){
        const h=Math.min(length*.42,6),ux=dx/length,uy=dy/length;
        ctx.fillStyle='#c2ffdc';ctx.beginPath();ctx.moveTo(b.x,b.y);
        ctx.lineTo(b.x-h*ux+.48*h*uy,b.y-h*uy-.48*h*ux);
        ctx.lineTo(b.x-h*ux-.48*h*uy,b.y-h*uy+.48*h*ux);ctx.closePath();ctx.fill();
      }
      dot(ctx,a,small?1:2.1,'#8be6b7');halo(ctx,b,small?4:12,'rgba(122,255,177,.6)');dot(ctx,b,small?1.55:3.0,'#e6ffef');
      continue;
    }
    ctx.lineWidth=small?(event.strict?1.45:.85):(event.strict?3:2);
    ctx.strokeStyle=event.service==='withheld'?'#8bb7a9':event.strict?'#b9ff8e':'#8ef4dd';
    ctx.setLineDash(event.service==='withheld'?[2,3]:[]);
    ctx.beginPath();line(ctx,a,b);ctx.stroke();ctx.setLineDash([]);
    const radius=small?.94:(event.strict?3.3:2.5)*(1+.18*Math.sin(Math.PI*phase));
    for(const p of [a,b]){if(!small)halo(ctx,p,3.5*radius,'rgba(98,255,144,.65)');dot(ctx,p,radius,'#efffe9');}
  }
}

export function createScreenView(canvas,{onZoom,onViewport}={}) {
  const ctx=canvas.getContext('2d'),pointers=new Map(),handlers=new AbortController();
  let scene,mesh,render,rawContext,context,progress=0,lastFrame=null,redraw=0;
  let yaw=-.36,tilt=.60,zoom=1,focus=[0,0];
  const on=(event,callback,opts={})=>canvas.addEventListener(event,callback,{signal:handlers.signal,...opts});
  function draw(next,at=0) {
    if(!next?.cells?.length)return;
    if(next!==scene){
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
    const frame=scene.frames[index],phase=elapsed-index;
    if(lastFrame===frame && (!frame?.events?.length||render.wideRanks))return;
    ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(render.buffer,0,0);
    ctx.setTransform(render.dpr,0,0,render.dpr,0,0);
    overlays(ctx,render,scene,frame,phase);lastFrame=frame;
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
  function tooltip(point){
    if(!render)return;
    let nearest=null,nearestDistance=Infinity;
    for(const node of render.byOffset.values()){
      const d=Math.hypot(node.position.x-point.x,node.position.y-point.y);
      if(d<nearestDistance&&d<=Math.max(3,node.projectedRadius*1.25)){nearest=node;nearestDistance=d;}
    }
    if(!nearest){canvas.title='Drag to orbit · Shift-drag to pan · scroll to zoom';return;}
    const c=nearest.cell,frame=scene.frames[Math.floor(progress*Math.max(0,scene.frames.length-1)+1e-8)];
    const match=e=>e.a===c.offset||e.b===c.offset;
    const e=frame?.events?.find(match)??render.wideRanks?.get(frame?.rank)?.find(match);
    let reading='';
    if(e?.service==='journal'){
      const sending=c.offset===e.a;
      reading=' · tagged origin '+e.origin+' · '+(sending?'sends at slot '+e.slot_a:'receives at slot '+e.slot_b)+' · relay '+frame.version;
    }else if(e?.receipts){
      const word=e.receipts[Number(e.b===c.offset)];
      reading=' · rank '+e.rank+' · local/peer incoming loads '+(word&3)+'/'+((word>>2)&3);
    }else if(c.report && !scene.wideJournal)reading=' · journal '+c.report[0]+' · initial load '+c.report[2];
    else if(c.initial_load!=null)reading=' · initial load '+c.initial_load;
    if(scene.wideJournal && frame){
      const arrival=scene.wideJournal.byOffset.get(c.offset);
      reading=arrival && frame.version>=arrival[0]
        ? ' · Observer 0 first recorded this origin at journal version '+arrival[0]+' · initial load '+arrival[2]
        : ' · No central receipt for this origin through journal version '+frame.version;
    }
    const mouths=c.mouths?' · gateway slots 0, 1, 2 → material ports '+c.mouths.join(', '):' · native gateway geometry';
    canvas.title='Station '+c.offset+mouths+reading;
  }
  const resize=new ResizeObserver(repaint);resize.observe(canvas);
  on('contextmenu',e=>e.preventDefault());
  on('pointerdown',e=>{
    if(!scene||pointers.size>=2)return;
    pointers.set(e.pointerId,{...local(e),pan:e.shiftKey||e.button===1||e.button===2});
    canvas.setPointerCapture(e.pointerId);
  });
  on('pointermove',e=>{
    const point=local(e),old=pointers.get(e.pointerId);
    if(!old){tooltip(point);return;}
    const before=pair();
    pointers.set(e.pointerId,{...point,pan:old.pan});
    const after=pair();
    if(before&&after&&before.span>2&&after.span>2){zoomAround(zoom*after.span/before.span,before,after);return;}
    if(old.pan||e.shiftKey){pan(old,point);return;}
    yaw+=(point.x-old.x)*.009;tilt=clamp(tilt+(point.y-old.y)*.008,-1.22,1.22);repaint();
  });
  const release=e=>pointers.delete(e.pointerId);
  on('pointerup',release);on('pointercancel',release);on('lostpointercapture',release);
  on('dblclick',resetCamera);
  on('wheel',e=>{
    e.preventDefault();
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);
    zoomAround(zoom*Math.exp(-.002*delta),local(e));
  },{passive:false});
  on('keydown',e=>{
    const shifts={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if(Object.hasOwn(shifts,e.key)){
      e.preventDefault();const [x,y]=shifts[e.key];
      if(e.shiftKey){const p={x:canvas.clientWidth/2,y:canvas.clientHeight/2};pan(p,{x:p.x-x*36,y:p.y-y*36});}
      else{yaw+=x*.12;tilt=clamp(tilt+y*.1,-1.22,1.22);repaint();}
    } else if(['+','=','-','Home'].includes(e.key)){
      e.preventDefault();if(e.key==='Home')resetCamera();else setZoom(zoom*(e.key==='-'?1/1.25:1.25));
    }
  });
  return {draw,setContext,setZoom,getZoom:()=>zoom,resetCamera,destroy(){
    cancelAnimationFrame(redraw);resize.disconnect();handlers.abort();pointers.clear();
    render=null;mesh=null;scene=null;context=null;rawContext=null;
  }};
}
