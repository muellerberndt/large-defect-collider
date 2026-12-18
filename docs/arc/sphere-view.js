// A canvas view of the screen: one triangle per home, coloured by what the view shows.
// Drag to turn the sphere, use the buttons or the wheel to zoom, click a home to pick it.
export const COLORS={vacant:[141,152,201],single:[63,209,177],double:[244,168,94],unknown:[17,36,40],
  negative:[128,231,238],positive:[255,197,124],zero:[13,30,33]};
export const LOAD_RGB=[COLORS.vacant,COLORS.single,COLORS.double];

export function createSphereView(canvas,{onPick}={}){
  const ctx=canvas.getContext('2d');
  let geom=null,fill=null,dot=null,marks=[],zoom=1,raf=0,width=0,height=0,dpr=1;
  let R=[1,0,0,0,1,0,0,0,1];
  const mul=(a,b)=>{const o=new Array(9);for(let i=0;i<3;i++)for(let j=0;j<3;j++)o[3*i+j]=a[3*i]*b[j]+a[3*i+1]*b[3+j]+a[3*i+2]*b[6+j];return o;};
  const rx=t=>{const c=Math.cos(t),s=Math.sin(t);return [1,0,0,0,c,-s,0,s,c];};
  const ry=t=>{const c=Math.cos(t),s=Math.sin(t);return [c,0,s,0,1,0,-s,0,c];};
  const turn=v=>[R[0]*v[0]+R[1]*v[1]+R[2]*v[2],R[3]*v[0]+R[4]*v[1]+R[5]*v[2],R[6]*v[0]+R[7]*v[1]+R[8]*v[2]];

  function resize(){
    const r=canvas.getBoundingClientRect();
    dpr=Math.min(2,window.devicePixelRatio||1);
    width=Math.max(1,r.width);height=Math.max(1,r.height);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    request();
  }
  new ResizeObserver(resize).observe(canvas);

  function request(){if(!raf) raf=requestAnimationFrame(()=>{raf=0;draw();});}

  // Turn the sphere so that a point on it faces the viewer.
  function face(point){
    const [x,y,z]=point;
    const yaw=Math.atan2(x,z), pitch=Math.atan2(y,Math.hypot(x,z));
    R=mul(rx(pitch),ry(-yaw));
    request();
  }

  function project(){
    const r=Math.min(width,height)*0.43*zoom, cx=width/2, cy=height/2;
    const P=geom.verts.map(v=>{const p=turn(v);return [cx+r*p[0],cy-r*p[1],p[2]];});
    return {P,r,cx,cy};
  }

  function draw(){
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,width,height);
    if(!geom) return;
    const {P,r,cx,cy}=project();
    // The limb and a light graticule ring, as in the earlier Collider.
    ctx.strokeStyle='rgba(128,231,238,.28)';ctx.lineWidth=1;
    ctx.beginPath();ctx.arc(cx,cy,r*1.035,0,2*Math.PI);ctx.stroke();
    ctx.strokeStyle='rgba(128,231,238,.35)';
    for(let k=0;k<72;k++){
      const a=k*Math.PI/36, inner=r*(k%6?1.045:1.035), outer=r*(k%6?1.06:1.08);
      ctx.beginPath();ctx.moveTo(cx+inner*Math.cos(a),cy+inner*Math.sin(a));ctx.lineTo(cx+outer*Math.cos(a),cy+outer*Math.sin(a));ctx.stroke();
    }
    const n=geom.faces.length, order=[];
    const depth=new Float32Array(n);
    for(let i=0;i<n;i++){
      const z=turn(geom.centres[i])[2];
      depth[i]=z;
      if(z>-0.02) order.push(i);
    }
    order.sort((a,b)=>depth[a]-depth[b]);
    const stroke=geom.level<=3?`rgba(150,225,230,${geom.level<=1?.32:geom.level===2?.22:.13})`:null;
    for(const i of order){
      const [a,b,c]=geom.faces[i], z=depth[i];
      const rgb=fill?fill[i]:COLORS.unknown;
      const shade=0.42+0.58*Math.max(0,z);
      ctx.fillStyle=`rgb(${rgb[0]*shade|0},${rgb[1]*shade|0},${rgb[2]*shade|0})`;
      ctx.beginPath();ctx.moveTo(P[a][0],P[a][1]);ctx.lineTo(P[b][0],P[b][1]);ctx.lineTo(P[c][0],P[c][1]);ctx.closePath();
      ctx.fill();
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.7;ctx.stroke();}
      else{ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.6;ctx.stroke();}
    }
    if(dot && geom.level<=3){
      const size=geom.level<=1?4.2:geom.level===2?3:1.9;
      for(const i of order){
        const p=turn(geom.centres[i]);
        if(p[2]<0.08) continue;
        const rgb=dot[i];
        if(!rgb) continue;
        ctx.fillStyle=`rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
        ctx.beginPath();ctx.arc(cx+r*p[0],cy-r*p[1],size*zoom**.35,0,2*Math.PI);ctx.fill();
      }
    }
    for(const m of marks){
      const p=turn(geom.centres[m.home]);
      const x=cx+r*p[0], y=cy-r*p[1], front=p[2]>0;
      ctx.globalAlpha=front?1:.35;
      ctx.strokeStyle=m.color||'#80e7ee';ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(x,y,7,0,2*Math.PI);ctx.stroke();
      ctx.beginPath();ctx.arc(x,y,11,0,2*Math.PI);ctx.globalAlpha*=.45;ctx.stroke();ctx.globalAlpha=front?1:.35;
      if(m.label){
        ctx.font='600 11px "IBM Plex Mono",ui-monospace,Menlo,monospace';
        const w=ctx.measureText(m.label).width+12, ly=y-(m.below?-18:30);
        ctx.fillStyle='rgba(6,16,18,.88)';ctx.fillRect(x-w/2,ly,w,19);
        ctx.strokeStyle=m.color||'#80e7ee';ctx.lineWidth=1;ctx.strokeRect(x-w/2+.5,ly+.5,w-1,18);
        ctx.fillStyle=m.color||'#80e7ee';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(m.label,x,ly+10);
      }
      ctx.globalAlpha=1;
    }
  }

  // Pointer: drag turns the sphere; a click without movement picks the front home under it.
  let drag=null;
  canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,moved:0};canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{
    if(!drag) return;
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    drag.moved+=Math.abs(dx)+Math.abs(dy);drag.x=e.clientX;drag.y=e.clientY;
    const k=2.2/Math.max(120,Math.min(width,height)*zoom);
    R=mul(mul(ry(dx*k),rx(dy*k)),R);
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
    const {P}=project();
    let best=null,bestZ=-2;
    geom.faces.forEach(([a,b,c],i)=>{
      const z=turn(geom.centres[i])[2];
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
    setGeometry(g){geom=g;fill=null;dot=null;marks=[];request();},
    setColors(f,d){fill=f;dot=d;request();},
    setMarks(m){marks=m;request();},
    face, zoomIn:()=>setZoom(zoom*1.3), zoomOut:()=>setZoom(zoom/1.3), reset:()=>{zoom=1;R=[1,0,0,0,1,0,0,0,1];request();},
    redraw:request
  };
}

// Symmetric logarithmic colour of a reading: cyan below zero, amber above.
export function fieldColor(v,scale){
  const m=Math.min(1,Math.log1p(Math.abs(v))/scale);
  const h=v<0?COLORS.negative:COLORS.positive, z=COLORS.zero;
  return [z[0]+(h[0]-z[0])*m,z[1]+(h[1]-z[1])*m,z[2]+(h[2]-z[2])*m];
}
