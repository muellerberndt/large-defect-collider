// Rotatable diagram of a causal set. Every dot is one record of one owner. Every line joins
// a record to an earlier record it built on. Which records are joined, and which lie below or above a
// selected one, is taken from the recorded order. The positions are a display placement
// supplied with the scene. They carry no measured distance or duration.
import {canvasHelp} from './player-help.js';
import {pastOf,futureOf} from './causal-set.js';

const TAU=Math.PI*2,NEVER=0x7fffffff;
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const rgb=(r,g,b,a=1)=>'rgba('+r+','+g+','+b+','+clamp(a,0,1)+')';
const tone={link:[74,228,133],event:[176,255,201],first:[255,200,87],second:[121,202,255],fresh:[244,255,247],below:[92,220,202],above:[239,164,236],mark:[255,255,255]};
const paint=(name,a)=>rgb(...tone[name],a);

// A scene holds `set` (the order), `members` (the events drawn), `place` (three display
// coordinates per event of the set), `appear` (the replay step at which an event enters) and
// optionally `appearSecond` for a second observer, `own` (1 or 2 on an observer's own
// records), `axis` (the observer's own records by version), `marks` ({links,events} drawn
// with emphasis), `captions`, `plane` (a view in space with a chart plane), `legend`,
// `radius`, `height` and `describe`.
export function prepareScene(scene){
  const {set,members}=scene,inside=new Uint8Array(set.size),links=[];
  for(const x of members)inside[x]=1;
  for(const x of members)for(let q=set.parentStart[x];q<set.parentStart[x+1];q++)if(inside[set.parents[q]])links.push(set.parents[q],x);
  scene.inside=inside;scene.links=Int32Array.from(links);
  scene.enter=Int32Array.from({length:set.size},(_,x)=>Math.min(scene.appear[x],scene.appearSecond?scene.appearSecond[x]:NEVER));
  return scene;
}

export function createCausalView(canvas,{onSelect}={}){
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('The causal set view needs a canvas renderer.');
  const help=canvasHelp(canvas);
  let yaw=-.62,pitch=.36,zoom=1,scene,step=0,phase=1,selected=-1,cones,drag,pointer,hits={x:new Float32Array(0),y:new Float32Array(0),id:new Int32Array(0),count:0};
  function frame(){
    const box=canvas.getBoundingClientRect(),w=box.width,h=box.height,dpr=Math.min(window.devicePixelRatio||1,2);
    if(w<2||h<2)return null;
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
    ctx.setTransform(dpr,0,0,dpr,0,0);
    return {w,h};
  }
  function draw(next=scene,at=step,fade=phase){
    if(next!==scene){scene=next;selected=-1;cones=null;}
    step=at;phase=fade;
    if(!scene)return;
    const size=frame();
    if(!size)return;
    const {w,h}=size,{set,members,place,enter,links,own}=scene;
    // Fit the whole diagram at the resting tilt, so turning it does not change its size.
    const mid=scene.height/2,scale=Math.min(.45*w/scene.radius,.36*h/(mid*Math.cos(.36)+scene.radius*Math.sin(.36)))*zoom;
    const cy=h*.5,cx=w*.5,c=Math.cos(yaw),s=Math.sin(yaw),t=Math.cos(pitch),u=Math.sin(pitch);
    const n=set.size,sx=new Float32Array(n),sy=new Float32Array(n),sz=new Float32Array(n);
    for(const x of members){
      const px=place[3*x],py=place[3*x+1],pz=place[3*x+2]-mid,ax=px*c-py*s,depth=px*s+py*c;
      sx[x]=cx+scale*ax;sy[x]=cy-scale*(pz*t+depth*u);sz[x]=depth*t-pz*u;
    }
    ctx.clearRect(0,0,w,h);
    // The observer's own line of records and a scale of versions beside it.
    if(scene.axis){
      const low=scene.axis[0],high=scene.axis[Math.min(step,scene.axis.length-1)];
      ctx.strokeStyle=paint('first',.28);ctx.lineWidth=1;ctx.setLineDash([3,5]);
      ctx.beginPath();ctx.moveTo(sx[low],sy[low]);ctx.lineTo(sx[high],sy[high]);ctx.stroke();ctx.setLineDash([]);
    }
    if(scene.plane){
      // A space view: a ring marks the chart plane, and a stem drops from each record to it.
      ctx.strokeStyle=paint('link',.22);ctx.lineWidth=1;ctx.beginPath();
      for(let i=0;i<=72;i++){
        const a=TAU*i/72,px=scene.radius*Math.cos(a),py=scene.radius*Math.sin(a),X=cx+scale*(px*c-py*s),Y=cy-scale*(-mid*t+(px*s+py*c)*u);
        if(i)ctx.lineTo(X,Y);else ctx.moveTo(X,Y);
      }
      ctx.stroke();
      ctx.setLineDash([2,4]);ctx.strokeStyle=paint('event',.4);ctx.beginPath();
      for(const x of members){
        if(!place[3*x+2])continue;
        const px=place[3*x],py=place[3*x+1];
        ctx.moveTo(sx[x],sy[x]);ctx.lineTo(cx+scale*(px*c-py*s),cy-scale*(-mid*t+(px*s+py*c)*u));
      }
      ctx.stroke();ctx.setLineDash([]);
    }
    const dense=members.length>5000,choose=selected>=0&&cones;
    const quiet=new Path2D(),fresh=new Path2D(),marked=new Path2D();
    for(let i=0;i<links.length;i+=2){
      const a=links[i],b=links[i+1];
      if(enter[b]>step)continue;
      const path=choose&&(b===selected||cones.below[b]&&cones.below[a]||a===selected||cones.above[a]&&cones.above[b])?marked:enter[b]===step?fresh:quiet;
      path.moveTo(sx[a],sy[a]);path.lineTo(sx[b],sy[b]);
    }
    ctx.lineWidth=dense?.5:.8;ctx.strokeStyle=paint('link',choose?.1:dense?.16:.26);ctx.stroke(quiet);
    ctx.lineWidth=dense?.7:1.1;ctx.strokeStyle=paint('link',choose?.12:.2+.5*phase);ctx.stroke(fresh);
    if(choose){ctx.lineWidth=1.2;ctx.strokeStyle=paint('mark',.42);ctx.stroke(marked);}
    for(const [a,b] of scene.marks?.links??[]){
      if(enter[a]>step||enter[b]>step)continue;
      ctx.lineWidth=2.4;ctx.strokeStyle=paint('first',.95);ctx.beginPath();ctx.moveTo(sx[a],sy[a]);ctx.lineTo(sx[b],sy[b]);ctx.stroke();
    }
    // Far records are drawn first.
    const shown=[];
    for(const x of members)if(enter[x]<=step)shown.push(x);
    shown.sort((a,b)=>sz[a]-sz[b]);
    if(hits.x.length<shown.length)hits={x:new Float32Array(shown.length),y:new Float32Array(shown.length),id:new Int32Array(shown.length),count:0};
    hits.count=shown.length;
    const base=dense?1.1:clamp(scale*.11,1.6,4.2),second=scene.appearSecond;
    // Near records are drawn larger and brighter than far ones.
    const far=shown.length?sz[shown[0]]:0,near=shown.length?sz[shown.at(-1)]:1,span=near-far||1;
    shown.forEach((x,i)=>{
      hits.x[i]=sx[x];hits.y[i]=sy[x];hits.id[i]=x;
      const isNew=enter[x]===step,mine=own?.[x]??0,close=(sz[x]-far)/span;
      let name='event',alpha=.5+.4*close,r=base*(.8+.4*close);
      if(second){
        const a=scene.appear[x]<=step,b=second[x]<=step;
        name=a&&b?'event':a?'first':'second';alpha=a&&b?.9:.78;
      }
      if(mine){name=mine===1?'first':'second';r=base*1.35;alpha=1;}
      if(isNew&&!mine&&!second){
        name='fresh';r=base*(1+.5*phase);alpha=.55+.45*phase;
        if(!dense&&!choose){ctx.fillStyle=paint('fresh',.1+.08*phase);ctx.beginPath();ctx.arc(sx[x],sy[x],r*2.6,0,TAU);ctx.fill();}
      }
      if(choose){
        if(x===selected){name='mark';r=base*1.9;alpha=1;}
        else if(cones.below[x]){name='below';alpha=.95;}
        else if(cones.above[x]){name='above';alpha=.95;}
        else alpha=.16;
      }
      ctx.fillStyle=paint(name,alpha);
      if(dense&&!mine&&x!==selected)ctx.fillRect(sx[x]-r,sy[x]-r,2*r,2*r);
      else{ctx.beginPath();ctx.arc(sx[x],sy[x],r,0,TAU);ctx.fill();}
    });
    for(const x of scene.marks?.events??[]){
      if(enter[x]>step)continue;
      ctx.strokeStyle=paint('first',1);ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(sx[x],sy[x],base*2.4,0,TAU);ctx.stroke();
    }
    if(selected>=0&&enter[selected]<=step){
      ctx.strokeStyle=paint('mark',.95);ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(sx[selected],sy[selected],base*2.6,0,TAU);ctx.stroke();
    }
    ctx.font='11px ui-monospace, monospace';ctx.textBaseline='middle';
    for(const [x,text,name='first'] of scene.captions??[]){
      if(enter[x]>step)continue;
      // The second observer's caption sits to the left of its record.
      ctx.textAlign=name==='second'?'right':'left';
      ctx.fillStyle=paint(name,.95);ctx.fillText(text,sx[x]+(name==='second'?-13:13),sy[x]);
    }
    help.setSummary(scene.summary??'');
    if(!drag)hover();
  }
  function nearest(px,py){
    let best=-1,gap=121;
    for(let i=0;i<hits.count;i++){const d=(hits.x[i]-px)**2+(hits.y[i]-py)**2;if(d<=gap){gap=d;best=hits.id[i];}}
    return best;
  }
  function hover(){
    if(!pointer||!scene)return;
    const box=canvas.getBoundingClientRect(),x=nearest(pointer.x-box.left,pointer.y-box.top);
    help.setText(x<0?null:scene.describe(x),pointer);
  }
  function select(x){
    selected=x;
    cones=x<0?null:{below:pastOf(scene.set,x).seen,above:futureOf(scene.set,x).seen};
    if(cones){cones.below[x]=0;cones.above[x]=0;}
    onSelect?.(x<0?null:x,cones);
    draw();
  }
  function down(e){
    if(e.button!==0||drag)return;
    pointer={x:e.clientX,y:e.clientY};
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch,moved:false};
    canvas.setPointerCapture(e.pointerId);
  }
  function move(e){
    pointer={x:e.clientX,y:e.clientY};
    if(!drag){hover();return;}
    if(drag.id!==e.pointerId||help.inspecting)return;
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>4)drag.moved=true;
    yaw=drag.yaw+(e.clientX-drag.x)*.009;pitch=clamp(drag.pitch+(e.clientY-drag.y)*.008,-1.5,1.5);
    draw();
  }
  function up(e){
    if(drag?.id!==e.pointerId)return;
    const clicked=!drag.moved&&e.type==='pointerup';
    drag=null;
    if(clicked&&scene&&!help.inspecting){
      const box=canvas.getBoundingClientRect(),x=nearest(e.clientX-box.left,e.clientY-box.top);
      select(x===selected?-1:x);
    }
  }
  function wheel(e){
    e.preventDefault();
    zoom=clamp(zoom*Math.exp(-e.deltaY*.0015),.4,12);draw();
  }
  function key(e){
    const turn={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,-.1],ArrowDown:[0,.1]}[e.key];
    if(turn){e.preventDefault();yaw+=turn[0];pitch=clamp(pitch+turn[1],-1.5,1.5);draw();}
    if(e.key==='Escape'&&selected>=0)select(-1);
  }
  const leave=()=>{pointer=null;help.setText(null);};
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);
  canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('lostpointercapture',up);
  canvas.addEventListener('pointerleave',leave);canvas.addEventListener('wheel',wheel,{passive:false});canvas.addEventListener('keydown',key);
  canvas.addEventListener('dblclick',()=>{yaw=-.62;pitch=.36;zoom=1;draw();});
  const resize=new ResizeObserver(()=>draw());resize.observe(canvas);
  return {draw,select,get selected(){return selected;},
    // Turn the diagram slowly while a replay runs. A drag takes over.
    turn(angle){if(!drag)yaw+=angle;},
    reset(){yaw=-.62;pitch=.36;zoom=1;draw();},
    view(angles){if(angles){yaw=angles.yaw??yaw;pitch=angles.pitch??pitch;zoom=angles.zoom??zoom;draw();}return {yaw,pitch,zoom};}};
}
