// A canvas view of the screen: one triangle per home, coloured by what the view shows.
// Drag to turn the sphere, use the buttons or the wheel to zoom, click a home to pick it.
// The continuum is drawn on a finer skin of triangles over the same sphere. A flat
// geometry (a slice: corners with z = 0 in a unit disk) is drawn face on and drags pan it.
export const COLORS={vacant:[141,152,201],single:[63,209,177],double:[244,168,94],unknown:[17,36,40]};
export const LOAD_RGB=[COLORS.vacant,COLORS.single,COLORS.double,COLORS.unknown];
// Diverging scale of the continuum: cool below the centre, warm above, neutral grey between.
const COOL=[88,182,226], WARM=[240,160,80], MID=[52,62,64];
export function divergingColor(v){
  const m=Math.max(-1,Math.min(1,v)), h=m<0?COOL:WARM, a=Math.abs(m);
  return [MID[0]+(h[0]-MID[0])*a,MID[1]+(h[1]-MID[1])*a,MID[2]+(h[2]-MID[2])*a];
}
export const COOL_CSS=`rgb(${COOL})`, WARM_CSS=`rgb(${WARM})`, MID_CSS=`rgb(${MID})`;

export function createSphereView(canvas,{onPick}={}){
  const ctx=canvas.getContext('2d');
  let geom=null,skin=null,fill=null,dot=null,marks=[],trail=[],zoom=1,raf=0,width=0,height=0,dpr=1,pan=[0,0];
  let R=[1,0,0,0,1,0,0,0,1];
  const mul=(a,b)=>{const o=new Array(9);for(let i=0;i<3;i++)for(let j=0;j<3;j++)o[3*i+j]=a[3*i]*b[j]+a[3*i+1]*b[3+j]+a[3*i+2]*b[6+j];return o;};
  const rx=t=>{const c=Math.cos(t),s=Math.sin(t);return [1,0,0,0,c,-s,0,s,c];};
  const ry=t=>{const c=Math.cos(t),s=Math.sin(t);return [c,0,s,0,1,0,-s,0,c];};
  const flat=()=>!!geom?.flat;
  const turn=v=>flat()?v:[R[0]*v[0]+R[1]*v[1]+R[2]*v[2],R[3]*v[0]+R[4]*v[1]+R[5]*v[2],R[6]*v[0]+R[7]*v[1]+R[8]*v[2]];

  function resize(){
    const r=canvas.getBoundingClientRect();
    dpr=Math.min(2,window.devicePixelRatio||1);
    width=Math.max(1,r.width);height=Math.max(1,r.height);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    request();
  }
  new ResizeObserver(resize).observe(canvas);
  function request(){if(!raf) raf=requestAnimationFrame(()=>{raf=0;draw();});}

  function face(point){
    if(flat()) return;
    const [x,y,z]=point;
    const yaw=Math.atan2(x,z), pitch=Math.atan2(y,Math.hypot(x,z));
    R=mul(rx(pitch),ry(-yaw));
    request();
  }

  function frame(){
    const r=Math.min(width,height)*0.43*zoom, cx=width/2+pan[0], cy=height/2+pan[1];
    return {r,cx,cy,P:g=>g.verts.map(v=>{const p=turn(v);return [cx+r*p[0],cy-r*p[1],p[2]];})};
  }

  function drawFaces(g,P,colors,stroke){
    const n=g.faces.length, order=[], depth=new Float32Array(n);
    for(let i=0;i<n;i++){
      const z=flat()?1:turn(g.centres[i])[2];
      depth[i]=z;
      if(z>-0.02) order.push(i);
    }
    if(!flat()) order.sort((a,b)=>depth[a]-depth[b]);
    for(const i of order){
      const [a,b,c]=g.faces[i];
      const rgb=colors?colors[i]:COLORS.unknown;
      const shade=flat()?1:0.42+0.58*Math.max(0,depth[i]);
      ctx.fillStyle=`rgb(${rgb[0]*shade|0},${rgb[1]*shade|0},${rgb[2]*shade|0})`;
      ctx.beginPath();ctx.moveTo(P[a][0],P[a][1]);ctx.lineTo(P[b][0],P[b][1]);ctx.lineTo(P[c][0],P[c][1]);ctx.closePath();
      ctx.fill();
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.7;ctx.stroke();}
      else{ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.6;ctx.stroke();}
    }
    return order;
  }

  function draw(){
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,width,height);
    if(!geom) return;
    const {r,cx,cy,P}=frame();
    if(!flat()){
      ctx.strokeStyle='rgba(128,231,238,.28)';ctx.lineWidth=1;
      ctx.beginPath();ctx.arc(cx,cy,r*1.035,0,2*Math.PI);ctx.stroke();
      ctx.strokeStyle='rgba(128,231,238,.35)';
      for(let k=0;k<72;k++){
        const a=k*Math.PI/36, inner=r*(k%6?1.045:1.035), outer=r*(k%6?1.06:1.08);
        ctx.beginPath();ctx.moveTo(cx+inner*Math.cos(a),cy+inner*Math.sin(a));ctx.lineTo(cx+outer*Math.cos(a),cy+outer*Math.sin(a));ctx.stroke();
      }
    }
    // Outline and dot sizes follow the number of homes, so a slice draws like a sphere of its size.
    const tier=geom.homes<=80?1:geom.homes<=320?2:geom.homes<=1280?3:4;
    const lines=tier<=3?`rgba(150,225,230,${tier===1?.32:tier===2?.22:.13})`:null;
    const PG=P(geom);
    let order;
    if(skin){
      drawFaces(skin,P(skin),fill,null);
      // Home outlines over the continuum, so the homes stay in view.
      if(lines){
        ctx.strokeStyle='rgba(6,16,18,.35)';ctx.lineWidth=.6;
        for(let i=0;i<geom.faces.length;i++){
          if(!flat()&&turn(geom.centres[i])[2]<=0) continue;
          const [a,b,c]=geom.faces[i];
          ctx.beginPath();ctx.moveTo(PG[a][0],PG[a][1]);ctx.lineTo(PG[b][0],PG[b][1]);ctx.lineTo(PG[c][0],PG[c][1]);ctx.closePath();ctx.stroke();
        }
      }
    }else order=drawFaces(geom,PG,fill,lines);
    if(dot&&!skin&&tier<=3){
      const size=tier===1?4.2:tier===2?3:1.9;
      for(const i of order){
        const p=turn(geom.centres[i]);
        if(!flat()&&p[2]<0.08) continue;
        const rgb=dot[i];
        if(!rgb) continue;
        ctx.fillStyle=`rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
        ctx.beginPath();ctx.arc(cx+r*p[0],cy-r*p[1],size*zoom**.35,0,2*Math.PI);ctx.fill();
      }
    }
    if(trail.length>1){
      // Centres are a drawing aid. Clip the line when it crosses the limb.
      const route=trail.map(h=>turn(geom.centres[h]));
      ctx.beginPath();
      for(let i=1;i<route.length;i++){
        const a=route[i-1], b=route[i];
        if(a[2]<=0 || b[2]<=0) continue;
        ctx.moveTo(cx+r*a[0],cy-r*a[1]);ctx.lineTo(cx+r*b[0],cy-r*b[1]);
      }
      ctx.save();ctx.lineCap='round';ctx.lineWidth=4;ctx.strokeStyle='rgba(5,15,20,.76)';ctx.stroke();
      ctx.lineWidth=1.8;ctx.strokeStyle='#c5ffff';ctx.stroke();ctx.restore();
    }
    for(const m of marks){
      const p=turn(geom.centres[m.home]);
      const x=cx+r*p[0], y=cy-r*p[1], front=flat()||p[2]>0;
      const rad=m.small?4.5:7;
      ctx.globalAlpha=front?1:.35;
      ctx.strokeStyle=m.color||'#80e7ee';ctx.lineWidth=m.small?1.6:2;
      ctx.beginPath();ctx.arc(x,y,rad,0,2*Math.PI);ctx.stroke();
      if(!m.small){ctx.beginPath();ctx.arc(x,y,11,0,2*Math.PI);ctx.globalAlpha*=.45;ctx.stroke();ctx.globalAlpha=front?1:.35;}
      if(m.label){
        ctx.font='600 11px "IBM Plex Mono",ui-monospace,Menlo,monospace';
        const w=ctx.measureText(m.label).width+12, ly=y-30;
        ctx.fillStyle='rgba(6,16,18,.88)';ctx.fillRect(x-w/2,ly,w,19);
        ctx.strokeStyle=m.color||'#80e7ee';ctx.lineWidth=1;ctx.strokeRect(x-w/2+.5,ly+.5,w-1,18);
        ctx.fillStyle=m.color||'#80e7ee';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(m.label,x,ly+10);
      }
      ctx.globalAlpha=1;
    }
  }

  let drag=null;
  canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,moved:0};canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{
    if(!drag) return;
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    drag.moved+=Math.abs(dx)+Math.abs(dy);drag.x=e.clientX;drag.y=e.clientY;
    if(flat()){pan=[pan[0]+dx,pan[1]+dy];}
    else{const k=2.2/Math.max(120,Math.min(width,height)*zoom);R=mul(mul(ry(dx*k),rx(dy*k)),R);}
    request();
  });
  canvas.addEventListener('pointerup',e=>{
    const d=drag;drag=null;
    if(!d||d.moved>4||!geom||!onPick) return;
    const rect=canvas.getBoundingClientRect();
    const home=pick(e.clientX-rect.left,e.clientY-rect.top);
    if(home!=null) onPick(home);
  });
  canvas.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*0.0015));},{passive:false});

  function pick(x,y){
    const P=frame().P(geom);
    let best=null,bestZ=-2;
    geom.faces.forEach(([a,b,c],i)=>{
      const z=flat()?1:turn(geom.centres[i])[2];
      if(z<=0||z<bestZ) return;
      const s=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
      const pt=[x,y], d1=s(P[a],P[b],pt), d2=s(P[b],P[c],pt), d3=s(P[c],P[a],pt);
      const neg=d1<0||d2<0||d3<0, pos=d1>0||d2>0||d3>0;
      if(!(neg&&pos)){best=i;bestZ=z;}
    });
    return best;
  }
  function setZoom(z){zoom=Math.min(9,Math.max(.6,z));request();}
  return {
    setGeometry(g){geom=g;skin=null;fill=null;dot=null;marks=[];trail=[];pan=[0,0];request();},
    setColors(f,d,s=null){fill=f;dot=d;skin=s;request();},
    setTrail(homes){trail=homes;request();},
    follow(home){if(turn(geom.centres[home])[2]<.6) face(geom.centres[home]);},
    setMarks(m){marks=m;request();},
    face, zoomIn:()=>setZoom(zoom*1.3), zoomOut:()=>setZoom(zoom/1.3),
    reset:()=>{zoom=1;pan=[0,0];R=[1,0,0,0,1,0,0,0,1];request();},
    redraw:request
  };
}
