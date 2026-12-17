// Orthographic projection. Drag changes only the view.
const sea='#77eadb', gold='#ffc679', lilac='#bfb1ff', mist='#91afb2';
export function scene(canvas,onPick) {
  const g=canvas.getContext('2d');
  let width,height,yaw=-.62,pitch=.39,zoom=1,drag,hits=[],paint=()=>{};
  const size=()=>{
    const d=Math.min(devicePixelRatio||1,2);
    width=canvas.clientWidth; height=canvas.clientHeight;
    canvas.width=width*d;canvas.height=height*d;
    g.setTransform(d,0,0,d,0,0);
    g.font='12px ui-monospace, monospace';g.textBaseline='middle';hits=[];
    g.fillStyle='#061114';g.fillRect(0,0,width,height);
  };
  const line=(a,b,col,w=1)=>{
    g.beginPath();g.moveTo(...a);g.lineTo(...b);g.lineWidth=w;g.strokeStyle=col;g.stroke();
  };
  const dot=(p,r,col,ring=false)=>{
    g.beginPath();g.arc(p[0],p[1],r,0,2*Math.PI);
    if(ring){g.strokeStyle=col;g.lineWidth=1.5;g.stroke();}
    else {g.fillStyle=col;g.fill();}
  };
  const text=(x,y,s,col=mist,align='left')=>{
    g.fillStyle=col;g.textAlign=align;g.fillText(s,x,y);
  };
  function space({points,path=[],other=[],focus,field,unit='Chart coordinates',links}){
    size();
    if(!points.length)return;
    const low=[Infinity,Infinity,Infinity],hi=low.map(()=>-Infinity);
    for(const {xyz} of points) xyz.forEach((v,k)=>{low[k]=Math.min(low[k],v);hi[k]=Math.max(hi[k],v);});
    const mid=low.map((x,i)=>(x+hi[i])/2),span=Math.max(1,Math.hypot(...hi.map((x,i)=>x-low[i])));
    const project=p=>{
      const [x,y,z]=p.map((v,i)=>v-mid[i]);
      const a=x*Math.cos(yaw)-y*Math.sin(yaw),b=x*Math.sin(yaw)+y*Math.cos(yaw);
      return [a,-z*Math.cos(pitch)+b*Math.sin(pitch)];
    };
    const projected=points.map(p=>project(p.xyz));
    const extent=[0,1].map(j=>{
      const v=projected.map(p=>p[j]);
      const lo=Math.min(...v),hi=Math.max(...v);
      return [(lo+hi)/2,Math.max(hi-lo,.32*span)];
    });
    const s=zoom*Math.min(Math.max(1,width-102)/extent[0][1],Math.max(1,height-148)/extent[1][1]);
    const xy=p=>project(p).map((v,j)=>(j?height:width)/2+(v-extent[j][0])*s);
    const boxes=[];
    const label=(at,name,col,offsets)=>{
      const r=g.measureText(name).width/2+4;
      for(const dy of offsets){
        const x=Math.max(r+6,Math.min(width-6-r,at[0])),y=at[1]+dy;
        if(y<36||y>height-33||at[0]<0||at[0]>width)continue;
        if(boxes.some(b=>Math.abs(x-b.x)<b.r+r&&Math.abs(y-b.y)<17))continue;
        if(field&&projected.some(([a,b])=>Math.abs(width/2+(a-extent[0][0])*s-x)<r+11&&Math.abs(height/2+(b-extent[1][0])*s-y)<18))continue;
        boxes.push({x,y,r});
        if(Math.abs(dy)>32)line(at,[x,y-Math.sign(dy)*9],'#719193');
        g.fillStyle='#061114dc';g.fillRect(x-r,y-8,2*r,16);
        text(x,y,name,col,'center');return;
      }
    };
    const step=10**Math.floor(Math.log10(span/3));
    const grid=span/step>12?5*step:step;
    const d=Math.ceil(span/grid)*grid/2;
    const base=[mid[0],mid[1],low[2]-.10*span];
    const floor=(x,y)=>xy([base[0]+x,base[1]+y,base[2]]);
    for(let v=-d;v<=d;v+=grid){
      line(floor(v,-d),floor(v,d),'#163439');
      line(floor(-d,v),floor(d,v),'#163439');
    }
    text(14,20,unit+'  ·  grid '+grid);
    const origin=xy([0,0,0]);
    if(origin[0]>0&&origin[0]<width&&origin[1]>20&&origin[1]<height){
      dot(origin,10,'#739fa3',true);
    }else text(14,height-40,'Observer beyond frame');
    const trail=(P,col,w)=>{
      for(let i=1;i<P.length;i++)line(xy(P[i-1]),xy(P[i]),col,w);
      if(P.length)dot(xy(P.at(-1)),5,col);
    };
    if(field){
      const edges=links??points.slice(1).map((_,i)=>[i,i+1]);
      for(const [a,b] of edges)line(xy(points[a].xyz),xy(points[b].xyz),'#456c73',1.5);
      g.setLineDash([3,4]);trail(other,lilac,3.8);g.setLineDash([]);trail(path,sea,1.7);
    }
    const groups=new Map();
    for(const p of points){
      if(p.visible===false)continue;
      const at=xy(p.xyz),key=p.xyz.join('/');
      const r=field?4+12*Math.sqrt(Math.max(0,p.value)):1.7;
      const c=field?sea:[mist,sea,gold][p.value];
      if(field){dot(at,r+5,'#68e1cf17');dot(at,r,'#12373d');dot(at,r,c,true);}
      else dot(at,r,c+'90');
      if(!groups.has(key)) groups.set(key,{at,ids:[]});
      groups.get(key).ids.push(p.i);
    }
    for(const {at,ids} of groups.values()){
      hits.push({at,ids});
      if(ids.includes(focus))dot(at,field?23:8,gold,true);
      if(field)label(at,ids.map(i=>'D'+i).join(' / '),ids.includes(focus)?gold:'#e4ffff',[-29,29,-48,48,-67,67]);
    }
    if(origin[1]>20&&origin[1]<height)label(origin,'Observer',mist,[28,-28,47,-47,66]);
    text(14,height-17,field?'Lines join contacts · dots are stations':'Select a point to inspect its reports');
  }
  function order({sky,observer,tick,entry}){
    size();
    const left=48,scale=(width-left-22)/Math.max(...sky.stops);
    text(left,21,'Local record on each receiver');
    const y=i=>52+(height-104)/6*i;
    for(let i=0;i<7;i++) {
      const px=t=>left+t*scale, row=y(i), D=sky.times[observer][i],last=sky.stops[i];
      text(left-12,row,['C','A₀','A₁','A₂','B','B⁻','B⁺'][i],i===observer?gold:mist,'right');
      line([left,row],[px(last),row],'#244548',9);
      if(tick>=D)line([left,row],[px(Math.min(last,tick-D)),row],sea,6);
      if(tick+D<=last)line([px(tick+D),row],[px(last),row],lilac,6);
      const at=[px(entry[2][i]),row];
      dot(at,5,gold);hits.push({at,ids:[i]});
      text(Math.max(left+15,Math.min(width-22,at[0])),row+16,String(entry[2][i]),mist,'center');
    }
    dot([left+tick*scale,y(observer)],10,'#fcffff',true);
    text(left,height-16,'0');text(width-20,height-16,String(Math.max(...sky.stops)),mist,'right');
  }
  function draw(mode,data){
    paint=()=>mode==='order'?order(data):space(data);
    canvas.dataset.mode=mode;paint();
  }
  const watch=new ResizeObserver(()=>paint());watch.observe(canvas);
  canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,a:yaw,b:pitch};canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{
    if(!drag||canvas.dataset.mode==='order')return;
    yaw=drag.a+(e.clientX-drag.x)/125;pitch=drag.b+(e.clientY-drag.y)/125;paint();
  };
  canvas.onpointercancel=()=>{drag=null;};
  canvas.onpointerup=e=>{
    if(!drag)return;
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5){
      const B=canvas.getBoundingClientRect();let best=25,pick;
      for(const h of hits){
        const dist=Math.hypot(e.clientX-B.left-h.at[0],e.clientY-B.top-h.at[1]);
        if(dist<best){best=dist;pick=h.ids;}
      }
      if(pick)onPick(pick);
    }
    drag=null;
  };
  return {draw,view(action){
    if(action==='reset'){yaw=-.62;pitch=.39;zoom=1;}
    if(action==='in'||action==='out')zoom=Math.max(.2,Math.min(9,zoom*(action==='in'?1.4:1/1.4)));
    if(action==='rotate')yaw+=.5;
    paint();
  }};
}
