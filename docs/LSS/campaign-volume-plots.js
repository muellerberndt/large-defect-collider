// Native disk coordinates and inferred volume coordinates use separate scales.
const mint='#a5f8b6', amber='#ffd18e', dim='#42684c', ink='#d7e8dc';
function context(canvas) {
  const rect=canvas.getBoundingClientRect();
  const width=rect.width, height=rect.height;
  const dpr=Math.min(window.devicePixelRatio||1,2);
  if (canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)) {
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
  }
  const ctx=canvas.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.fillStyle='#020603';ctx.fillRect(0,0,width,height);
  ctx.font='11px ui-monospace, monospace';ctx.lineCap='round';ctx.lineJoin='round';
  return {ctx,width,height};
}
function path(ctx,points,stroke,width=1,dash=[]) {
  if (points.length<2)return;
  ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.setLineDash(dash);
  ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);
  for(const xy of points.slice(1))ctx.lineTo(xy[0],xy[1]);
  ctx.stroke();ctx.setLineDash([]);
}
function dot(ctx,xy,r,fill,stroke=null) {
  ctx.beginPath();ctx.arc(xy[0],xy[1],r,0,Math.PI*2);
  if(fill){ctx.fillStyle=fill;ctx.fill();}
  if(stroke){ctx.lineWidth=1.4;ctx.strokeStyle=stroke;ctx.stroke();}
}
function label(ctx,xy,text,color,dx=6,dy=-5) {
  ctx.fillStyle=color;ctx.strokeStyle='#040907';ctx.lineWidth=3;
  ctx.strokeText(text,xy[0]+dx,xy[1]+dy);ctx.fillText(text,xy[0]+dx,xy[1]+dy);
}
function vecAdd(a,b,n=1){return a.map((x,i)=>x+n*b[i]);}
function scale(a,n){return a.map(x=>x*n);}
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
function unit(a){const n=Math.hypot(...a);return a.map(x=>x/n);}
function ring(ctx,project,dir,distance,angle,color) {
  const x=unit(cross(dir,Math.abs(dir[2])>.9?[0,1,0]:[0,0,1])),y=cross(dir,x);
  const pts=[];
  for(let k=0;k<=72;k++) {
    const t=2*Math.PI*k/72, v=vecAdd(vecAdd(scale(dir,Math.cos(angle)),x,Math.sin(angle)*Math.cos(t)),y,Math.sin(angle)*Math.sin(t));
    pts.push(project(scale(v,distance)));
  }
  path(ctx,pts,color,1);
}

export function screenPlot(canvas,model,{mode,frame,cut,station,metric,field,shadow,orientation,quadrupole}) {
  const {ctx,width,height}=context(canvas);
  const size=Math.max(1,Math.min(width,height)*.43),cx=width/2,cy=height/2;
  const at=model.nodes.map(node=>[cx+size*node.disk[0],cy-size*node.disk[1]]);
  dot(ctx,[cx,cy],size,null,'#243a29');
  const affected=new Set(),senders=new Set();
  if (mode==='archive')model.nodes.forEach((n,i)=>{if(n.report?.[0]===cut)affected.add(i);});
  if (mode==='charts')for(const e of metric.events)if(e.version<=cut){
    const index=model.nodes.findIndex(n=>n.offset===e.owner_offset);
    if(index>=0)affected.add(index);
  }
  if (frame) {
    frame.sources.forEach(s=>senders.add(s.station));
    frame.records.filter(r=>r.arrival<=cut).forEach(r=>affected.add(r.station));
  }
  for(const [a,,b] of model.aperture.edges)path(ctx,[at[a],at[b]],'#25472d',1);
  if(frame) for(const r of frame.records) {
    const outward=cut<=r.trigger, arriving=cut>r.trigger && cut<=r.arrival;
    if(outward) for(const route of r.paths) if(cut>0 && cut<route.length)
      path(ctx,[at[route[cut-1]],at[route[cut]]],'#bf8245',1.8);
    if(arriving) {
      const hop=cut-r.trigger-1;
      if(hop>0&&hop<r.relay.length)path(ctx,[at[r.relay[hop-1]],at[r.relay[hop]]],mint,2.3);
    }
  }
  model.nodes.forEach((n,i)=>{
    const initial=n.report?.[1]===3;
    const older=mode==='archive'&&n.report&&n.report[0]<cut;
    dot(ctx,at[i],affected.has(i)?4.6:initial?3.9:2.25,
        affected.has(i)?mint:senders.has(i)?amber:older?'#5d9d6b':dim);
  });
  if(mode==='archive'&&model.aperture.tag) {
    const tag=model.aperture.tag;
    path(ctx,[at[tag.sender_index],at[tag.receiver_index]],amber,2);
    dot(ctx,at[tag.sender_index],4,null,amber);dot(ctx,at[tag.receiver_index],4,null,amber);
  }
  if(mode==='field') {
    for(const [offset,name,color] of [[field.source_offset,'remote emitter',amber],[field.booked_peer_offset,'peer detector',mint]]){
      const index=model.nodes.findIndex(n=>n.offset===offset);
      if(index<0)continue;
      dot(ctx,at[index],5,null,color);label(ctx,at[index],name,color,7,name==='remote emitter'?-7:13);
    }
  }
  if(frame)for(const sensor of model.sensors) {
    const p=at[sensor.station],ready=affected.has(sensor.station);
    dot(ctx,p,4,null,ready?mint:'#718675');
    label(ctx,p,sensor.id,ready?mint:'#9ab09f',4,-6);
  }
  if(shadow){
    for(const [i,arm] of shadow.signals.entries())for(const source of arm){
      const color=i?'#ffcc83':'#a5efed';
      dot(ctx,at[source.station],5,null,color);
      label(ctx,at[source.station],i?'B':'A',color);
    }
    for(const meter of shadow.pairs.filter(r=>r.id!=='Q'||quadrupole)){
      const received=meter.channel[0].central.arrival<=cut;
      dot(ctx,at[meter.station],4,received?mint:'#465e4c');label(ctx,at[meter.station],meter.id,received?mint:'#738c79');
    }
  }
  if(orientation){
    orientation.refs.forEach((index,j)=>{
      dot(ctx,at[index],5,null,j===3?amber:'#ace5ed');label(ctx,at[index],j===3?'held lamp':'lamp '+(j+1),j===3?amber:'#ace5ed',6,12);
    });
    for(const m of model.sensors.filter(m=>m.id==='A1'||m.id==='A2'||quadrupole&&m.id==='A3')){
      dot(ctx,at[m.station],4,mint);label(ctx,at[m.station],m.id,mint);
    }
  }
  for(const i of senders)dot(ctx,at[i],5,null,amber);
  const center=model.aperture.center_index;
  dot(ctx,at[center],6.4,null,'#d8e8d9');
  const show=station!==center?at[station]:at[center];
  dot(ctx,show,8.7,null,'#effef2');
  if(!frame)label(ctx,at[center],'O₀',ink,7,13);
  return at;
}

export function volumePlot(canvas,{mode,frame,result,cut,metric,placement,truth,yaw,pitch,shadow,orientation,pair}) {
  const {ctx,width,height}=context(canvas);
  const radius=Math.min(width,height)*.405,cx=width/2,cy=height/2;
  const cos=Math.cos(yaw),sin=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  function project(p) {
    const x=p[0]*cos-p[1]*sin,y=p[0]*sin+p[1]*cos,z=p[2];
    return [cx+radius*x,cy-radius*(y*sp+z*cp),y*cp-z*sp];
  }
  // The true circular silhouette stays fixed under an orthographic camera.
  dot(ctx,[cx,cy],radius,null,'#3f6849');
  for(const latitude of [-.65,0,.65]) {
    const r=Math.sqrt(1-latitude**2), pts=[];
    for(let i=0;i<=80;i++){const t=i*2*Math.PI/80;pts.push(project([r*Math.cos(t),r*Math.sin(t),latitude]));}
    path(ctx,pts,'#203b28',1);
  }
  for(const longitude of [0,Math.PI/3,2*Math.PI/3]){
    const pts=[];
    for(let i=0;i<=80;i++){const t=i*2*Math.PI/80;pts.push(project([Math.cos(t)*Math.cos(longitude),Math.cos(t)*Math.sin(longitude),Math.sin(t)]));}
    path(ctx,pts,'#203b28',1);
  }
  const center=project([0,0,0]);dot(ctx,center,3,mint);
  if(mode==='paired'){
    if(!pair)return;
    if(pair.showSources)for(const [j,s] of pair.sources.entries()){
      const where=project(scale(s.direction,s.range/10));dot(ctx,where,6.5,null,amber);
      label(ctx,where,'prepared '+(j+1),amber,7,13);
    }
    const result=pair.result;if(!result)return;
    if(!result.solutions){
      for(const r of [result.near,result.far])dot(ctx,[cx,cy],radius*r.value/10,null,'#476a50');
      if(pair.discriminated){ctx.fillStyle='#a5f8b6';ctx.textAlign='center';ctx.fillText('Quadrupole distinguishes the two booked skies',cx,height-8);ctx.textAlign='left';}
      return;
    }
    for(const [i,v] of result.solutions.entries()){
      const colour=i?'#93d9e1':mint,point=project(scale(v.direction,v.range.value/10));
      path(ctx,[center,point],colour,1,[2,4]);path(ctx,[project(scale(v.direction,v.range.bounds[0]/10)),project(scale(v.direction,v.range.bounds[1]/10))],colour,4);
      ring(ctx,project,v.direction,v.range.value/10,Math.min(90,v.halfAngle)*Math.PI/180,colour);
      dot(ctx,point,4.1,colour);label(ctx,point,result.plane?'ray '+(i+1):i?'far':'near',colour,9,-6);
    }
    return;
  }
  if (mode==='archive'||mode==='field') {
    label(ctx,center,'O₀',mint,6,-7);
    ctx.fillStyle='#9eb2a2';ctx.textAlign='center';ctx.fillText(mode==='field'?'Both arms return the same central journal':'Bearing and range unmeasured',cx,height-10);ctx.textAlign='left';
    return;
  }
  if(mode==='charts') {
    const latest=new Map(metric.events.filter(e=>e.version<=cut).map(e=>[e.owner_offset,e]));
    const worldScale=Math.max(...metric.events.map(e=>Math.hypot(...e.lifted.slice(1))));
    for(const chart of placement==='both'?['flat','lifted']:[placement]) {
      for(const e of latest.values()) {
        const location=project(e[chart].slice(1).map(x=>x/worldScale));
        const highlight=e.owner_offset===metric.target_offset;
        const colour=chart==='flat'?amber:mint;
        if(highlight) {path(ctx,[center,location],colour,1.5);label(ctx,location,chart==='flat'?'75':'85',colour,7,chart==='flat'?13:-7);}
        dot(ctx,location,highlight?5:2.5,highlight?colour:'#627d68');
      }
    }
    return;
  }
  if(mode==='shadows'&&shadow){
    for (const [arm,sources] of shadow.signals.entries()) {
      const colour=arm?'#ffcc83':'#a5efed';
      for(const source of sources){
        const point=project(scale(source.direction,source.range/10));
        path(ctx,[center,point],colour,1,[2,5]);
        dot(ctx,point,2.3+11*source.brightness,colour);
        label(ctx,point,arm?'B':'A',colour);
      }
    }
    return;
  }
  if(mode==='orientation'&&orientation){
    ring(ctx,project,orientation.normal,.85,Math.PI/2,'#71816d');
    orientation.rays.forEach((ray,j)=>{
      const colour=j?amber:'#a5efed',point=project(scale(ray,orientation.range/10));
      path(ctx,[center,point],colour,1.3);dot(ctx,point,4.5,colour);label(ctx,point,'ray '+(j?'B':'A'),colour,7,12*j-6);
    });
    return;
  }
  if(!frame||!result)return;
  if(truth)for(const [i,source] of frame.sources.entries()) {
    const p=project(scale(source.direction,source.range/10));
    dot(ctx,p,7,null,amber);label(ctx,p,frame.sources.length>1?'source '+(i+1):'source',amber,8,-9);
  }
  if(result.depth&&!result.bearing) {
    dot(ctx,[cx,cy],radius*result.depth.bounds[0]/10,null,'#4c7857');
    dot(ctx,[cx,cy],radius*result.depth.bounds[1]/10,null,'#4c7857');
    return;
  }
  if(!result.bearing||!result.depth)return;
  const dir=result.bearing.direction;
  if(result.status==='incompatible') {
    path(ctx,[center,project(scale(dir,result.depth.value/10))],'#b49364',1,[3,4]);
    label(ctx,project(scale(dir,result.depth.value/10)),'failed fit',amber);
    return;
  }
  if(result.status==='wide-bearing'){
    dot(ctx,[cx,cy],radius*result.depth.value/10,null,'#3f6048');return;
  }
  const depths=result.status==='pair-compatible'?[result.pair.near,result.pair.far]:[result.depth];
  if(result.bearing.halfAngle>=90){
    for(const [i,r] of depths.entries()){
      dot(ctx,[cx,cy],radius*r.value/10,null,'#5d966d');
      label(ctx,[cx+radius*r.value/10,cy],depths.length>1?'shell '+(i+1):'shell',mint,4,-5);
    }
    return;
  }
  for(const [i,r] of depths.entries()){
    const point=project(scale(dir,r.value/10)),lo=project(scale(dir,r.bounds[0]/10)),hi=project(scale(dir,r.bounds[1]/10));
    const half=result.bearing.halfAngle*Math.PI/180;
    path(ctx,[center,point],'#4c8059',1,[3,3]);path(ctx,[lo,hi],mint,3);
    ring(ctx,project,dir,r.value/10,half,'#365940');
    dot(ctx,point,4.4,mint);label(ctx,point,depths.length>1?'depth '+(i+1):'fit',mint,7,i===0?-5:12);
  }
}
