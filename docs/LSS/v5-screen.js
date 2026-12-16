// Camera of the surface wiring. Orthographic on complete spheres. The local
// presentation of Level 202 uses the fixed-point angular chart of whole-sphere.
import {refinedFace} from './sphere-geometry.js';
import {placeWholeSphere} from './whole-sphere.js';
import {chart} from './native-preparation.js';
import {loadOf,chargeOf} from './v5-contacts.js';

const plus=(a,b)=>a.map((x,i)=>x+b[i]), unit=a=>a.map(x=>x/(Math.hypot(...a)||1));
const palette={load:{0:'#8190af',1:'#56d1b5',2:'#f1ac57'},charge:{'-3':'#f9a65d',0:'#8190af',1:'#7ce7ee'}};
const inks=['#83f0ff','#ffc078'];
const current=f=>f>0?'#7ce7ee':f<0?'#ffb063':'#527e7b';
const dim='#4a656c';
const level202Base=chart({level:202}).base;
const legend={
  load:[['vacant',palette.load[0]],['single',palette.load[1]],['double',palette.load[2]]],
  charge:[['−3',palette.charge[-3]],['0',palette.charge[0]],['+1',palette.charge[1]]],
  flux:[['negative',current(-1)],['zero',current(0)],['positive',current(1)]],
};
function geometry(trial) {
  if (trial.level===202) {
    const cells=trial.keys.map(key=>({offset:level202Base+BigInt(key)}));
    placeWholeSphere('l202',level202Base+BigInt(trial.focus),cells);
    const radius=Math.max(1,...cells.map(c=>Math.hypot(...c.tangent)));
    return cells.map((c,i)=>({key:trial.keys[i],point:[c.tangent[0]/radius,c.tangent[1]/radius,1]}));
  }
  return trial.keys.map(key=>{
    let index=key;
    const digits=[];
    for(let i=0;i<trial.level;i++) { digits.unshift(index%4); index=Math.floor(index/4); }
    const face=refinedFace(index,digits);
    return {key,point:unit(face.reduce(plus)),face};
  });
}

export function screen(canvas,inspect) {
  const ctx=canvas.getContext('2d');
  const by=id=>document.getElementById('v5-'+id);
  let trial,cells,lookup,flat,angle=0,pitch=0,zoom=1,step=0,mode='load',drag,positions=[];
  const center=()=>{
    if (!trial) return;
    const row=trial.records[step];
    const [a,b]=row?.owners ?? [trial.keys[0],trial.keys[0]];
    const [x,y,z]=unit(plus(lookup.get(a).point,lookup.get(b).point));
    angle=flat?0:Math.atan2(-x,z);
    pitch=flat?0:Math.asin(Math.min(1,Math.max(-1,y)));
    zoom=1;
    draw();
  };
  const scale=f=>{zoom=Math.max(.55,Math.min(4,zoom*f));draw();};
  by('plus').onclick=()=>scale(1.25);
  by('minus').onclick=()=>scale(.8);
  by('reset').onclick=center;
  canvas.addEventListener('pointerdown',e=>{
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,angle,pitch};
  });
  canvas.addEventListener('pointermove',e=>{
    if (!drag || flat) return;
    angle=drag.angle+(e.clientX-drag.x)*.009;
    pitch=drag.pitch+(e.clientY-drag.y)*.009;
    draw();
  });
  canvas.addEventListener('pointercancel',()=>{drag=null;});
  canvas.addEventListener('pointerup',e=>{
    if (drag && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6) {
      const {left,top}=canvas.getBoundingClientRect();
      let best=22,key;
      for(const [k,[x,y,z]] of positions){
        const d=Math.hypot(x-e.clientX+left,y-e.clientY+top);
        if (d<best && z>=0) {key=k; best=d;}
      }
      if (key!=null) inspect(key);
    }
    drag=null;
  });
  new ResizeObserver(()=>draw()).observe(canvas);
  function draw() {
    if (!trial) return;
    const width=canvas.clientWidth,height=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
    if (!width || !height) return;
    canvas.width=Math.round(width*dpr);
    canvas.height=Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const x0=width/2,y0=height/2,rad=Math.min(width*.415,height*.39)*zoom;
    const ca=Math.cos(angle),sa=Math.sin(angle),cp=Math.cos(pitch),sp=Math.sin(pitch);
    function project([x,y,z]) {
      const z1=ca*z-sa*x;
      return [x0+rad*(ca*x+sa*z),y0-rad*(cp*y-sp*z1),cp*z1+sp*y];
    }
    const dot=([x,y],r,colour,edge=false)=>{
      ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);
      if (edge) {ctx.lineWidth=1;ctx.strokeStyle=colour;ctx.stroke();}
      else {ctx.fillStyle=colour;ctx.fill();}
    };
    const path=(a,b,w,c)=>{
      ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);
      ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke();
    };
    const base=ctx.createRadialGradient(x0,y0,0,x0,y0,Math.max(80,rad*1.4));
    base.addColorStop(0,'#13312f');base.addColorStop(1,'#061012');
    ctx.fillStyle=base;ctx.fillRect(0,0,width,height);
    for(let i=x0%26;i<width;i+=26)for(let j=y0%26;j<height;j+=26)dot([i,j],.85,'#284245');
    if (!flat) {
      dot([x0,y0],rad,'#081c1e');
      dot([x0,y0],rad+1,'#427879',true);
      dot([x0,y0],rad+9,'#203f43',true);
      for(let i=0;i<72;i++) {
        const a=i*Math.PI/36,f=n=>[x0+n*Math.cos(a),y0+n*Math.sin(a)];
        path(f(rad+9),f(rad+(i%6?12:16)),1,i%6?'#275151':'#73a4a4');
      }
    }
    positions=new Map(cells.map(c=>[c.key,project(c.point)]));
    const values=new Map();
    if (!flat) trial.initial.forEach((l,i)=>values.set(trial.keys[i],mode==='charge'?chargeOf[l]:loadOf[l]));
    for(let i=0;i<=step;i++) {
      const row=trial.records[i];
      if (!row) continue;
      row.owners.forEach((k,j)=>values.set(k,mode==='charge'?row.charges_out[j]:row.outgoing[j]));
    }
    const tone=key=>palette[mode]?.[values.get(key)]??dim;
    if(!flat) for (const cell of cells) {
      if(positions.get(cell.key)[2]<0)continue;
      const points=cell.face.map(project);
      ctx.beginPath();
      for(const [x,y] of points)ctx.lineTo(x,y);
      ctx.closePath();
      ctx.fillStyle=tone(cell.key)+'21';ctx.fill();
      ctx.strokeStyle='#2c5256';ctx.lineWidth=.7;ctx.stroke();
    }
    const active=trial.records[step];
    for (let i=0;i<trial.records.length;i++) {
      const r=trial.records[i], [a,b]=r.owners.map(key=>positions.get(key));
      if (a[2]<0 && b[2]<0) continue;
      path(a,b,flat?2:1.2,i<=step ? (mode==='flux'?current(r.flux):'#559e96') : '#30585d');
    }
    const r=flat?5:Math.min(5,Math.max(1.1,rad/Math.sqrt(cells.length)*.28));
    for (const [key,p] of positions) if(p[2]>=0) {
      dot(p,r+1.4,'#09191c');dot(p,r,tone(key));
      if(flat && key===trial.focus)dot(p,r+5,'#c3f5e9',true);
    }
    if (active) {
      const ends=active.owners.map(k=>positions.get(k));
      const [a,b]=ends;
      path(a,b,7,'#081719');
      path(a,b,3,mode==='flux'?current(active.flux):'#edfff6');
      ends.forEach((point,i)=>{
        const [x,y]=point, ink=inks[i];
        dot(point,13,ink+'3d');
        dot(point,9,ink,true);
        dot(point,6,ink);
        const key=active.owners[i];
        const caption=(i?'B  ':'A  ')+key;
        ctx.font='600 12px ui-monospace,monospace';
        const w=ctx.measureText(caption).width+16;
        const top=i===Number(a[1]>b[1]);
        const u=Math.max(8,Math.min(width-w-8,x-w/2));
        const v=top?Math.max(38,Math.min(height-102,y-51)):Math.max(68,Math.min(height-72,y+27));
        path(point,[u+w/2,v+12],1,ink);
        ctx.fillStyle='#07181c';ctx.fillRect(u,v,w,24);
        ctx.strokeStyle=ink;ctx.strokeRect(u,v,w,24);
        ctx.fillStyle=ink;ctx.fillText(caption,u+8,v+16);
      });
    }
    by('map-label').textContent=flat?'Level 202  /  native patch':`Level ${trial.level}  /  ${cells.length.toLocaleString('en-US')} owners${active && active.owners.some(k=>positions.get(k)[2]<0)?'  /  rear highlight':''}`;
    by('legend').innerHTML=legend[mode].map(([label,col])=>`<span><i style="background:${col}"></i>${label}</span>`).join('');
  }
  return (data,index,view)=>{
    step=index; mode=view;
    if (trial!==data) {
      trial=data;cells=geometry(trial);lookup=new Map(cells.map(c=>[c.key,c]));
      flat=trial.level===202;
      center();
    } else draw();
  };
}
