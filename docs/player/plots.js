// Small traces on one shared version axis. Click or drag a trace to move the playhead; the
// value at the playhead appears in the heading of each trace. And a chart of curves over a
// parameter of an experiment, which has no playhead: its heading shows the values at the
// place the pointer or the arrow keys choose.
const num=v=>Number.isFinite(v)?(v<0?'−':'')+(Number.isInteger(v)?Math.abs(v).toLocaleString('en-US'):Math.abs(v).toFixed(2)):'·';
const NS='http://www.w3.org/2000/svg';
const VB=1000;

function el(tag,attrs={},parent){
  const e=document.createElementNS(NS,tag);
  for(const [k,v] of Object.entries(attrs)) e.setAttribute(k,v);
  if(parent) parent.append(e);
  return e;
}

// A chart of curves over a parameter, all on one vertical axis.
//   x, y      [low, high] of the two axes
//   xticks, yticks   [{at, text}]: a hairline with its label
//   series    [{points: [[x, y], ...], color, width, dash, fill}]; fill shades from the curve to zero
//   samples   the values of x the reading snaps to; readout(i) is the heading at samples[i] and
//             rest the heading before any is chosen. The pointer chooses one, and so do the
//             arrow keys while the chart has the focus.
export function curves(host,{title,height=180,x:[x0,x1],y:[y0,y1],xticks=[],yticks=[],series=[],legend,samples=[],readout,rest='',hint=''}){
  const fig=document.createElement('figure');fig.className='trace curves';
  const cap=document.createElement('figcaption');
  cap.innerHTML=`<span class="t">${title}</span><span class="v"></span>`;
  fig.append(cap);
  if(legend){const l=document.createElement('div');l.className='trace-legend';l.innerHTML=legend;fig.append(l);}
  const box=document.createElement('div');box.className='box';fig.append(box);
  const svg=el('svg',{viewBox:`0 0 ${VB} ${height}`,preserveAspectRatio:'none',height,role:'img','aria-label':title},box);
  const top=8, bottom=height-8;
  const X=v=>VB*(v-x0)/(x1-x0), Y=v=>top+(bottom-top)*(y1-v)/(y1-y0);
  for(const k of xticks) el('line',{x1:X(k.at).toFixed(1),x2:X(k.at).toFixed(1),y1:0,y2:height,class:k.at===0?'zero':'grid'},svg);
  for(const k of yticks) el('line',{x1:0,x2:VB,y1:Y(k.at).toFixed(1),y2:Y(k.at).toFixed(1),class:k.at===0?'zero':'grid'},svg);
  for(const s of series){
    const d=s.points.map(([px,py],i)=>`${i?'L':'M'}${X(px).toFixed(1)},${Y(py).toFixed(1)}`).join('');
    if(s.fill) el('path',{d:`${d}L${X(s.points[s.points.length-1][0]).toFixed(1)},${Y(0).toFixed(1)}L${X(s.points[0][0]).toFixed(1)},${Y(0).toFixed(1)}Z`,fill:s.fill,class:'wash'},svg);
    el('path',{d,stroke:s.color,'stroke-dasharray':s.dash||'',style:`stroke-width:${s.width||2}px`,class:'curve'},svg);
  }
  const cursor=el('line',{x1:0,x2:0,y1:0,y2:height,class:'cursor',visibility:'hidden'},svg);
  // labels of the vertical axis to the left of the box, each at its line; those of the parameter under it
  for(const k of yticks){
    const s=document.createElement('span');
    s.className='ylab';s.textContent=k.text;s.style.top=`${(100*Y(k.at)/height).toFixed(2)}%`;
    box.append(s);
  }
  const axis=document.createElement('div');axis.className='xlabs';
  xticks.forEach((k,i)=>{
    const s=document.createElement('span'), at=100*X(k.at)/VB;
    s.textContent=k.text;s.style.left=`${at.toFixed(2)}%`;
    s.className=at<4?'first':at>96?'last':'';
    axis.append(s);
  });
  fig.append(axis);
  const v=cap.querySelector('.v');
  v.innerHTML=rest;
  let now=-1;
  // the heading as one line of words, for a reader of the screen
  const said=()=>[...v.children].map(e=>e.textContent).join(', ')||v.textContent;
  const choose=i=>{
    now=Math.max(0,Math.min(samples.length-1,i));
    const at=X(samples[now]).toFixed(1);
    cursor.setAttribute('x1',at);cursor.setAttribute('x2',at);cursor.setAttribute('visibility','visible');
    v.innerHTML=readout(now);
    box.setAttribute('aria-valuenow',samples[now]);box.setAttribute('aria-valuetext',said());
  };
  const nearest=e=>{
    const r=box.getBoundingClientRect(), want=x0+(x1-x0)*(e.clientX-r.left)/r.width;
    let best=0;
    for(let i=1;i<samples.length;i++) if(Math.abs(samples[i]-want)<Math.abs(samples[best]-want)) best=i;
    choose(best);
  };
  if(samples.length&&readout){
    // the place of the reading is a slider along the parameter: it starts in the middle
    box.tabIndex=0;
    for(const [k,value] of Object.entries({role:'slider','aria-label':hint,'aria-valuemin':samples[0],'aria-valuemax':samples[samples.length-1],
      'aria-valuenow':samples[samples.length>>1],'aria-valuetext':said()})) box.setAttribute(k,value);
    box.addEventListener('pointermove',nearest);
    box.addEventListener('pointerdown',nearest);
    box.addEventListener('keydown',e=>{
      const step=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
      if(!step) return;
      e.preventDefault();e.stopPropagation();
      choose(now<0?(samples.length>>1)+step:now+step*(e.shiftKey?10:1));
    });
  }
  host.append(fig);
  return fig;
}

// One trace. series: [{get(t), from, to, color, dash}], kind 'line' | 'step' | 'ticks'.
export function trace(host,{title,height=58,W,P,series=[],kind='line',range,readout,onScrub,bands,legend}){
  const fig=document.createElement('figure');fig.className='trace';
  const cap=document.createElement('figcaption');
  cap.innerHTML=`<span class="t">${title}</span><span class="v"></span>`;
  fig.append(cap);
  if(legend){const l=document.createElement('div');l.className='trace-legend';l.innerHTML=legend;fig.append(l);}
  const box=document.createElement('div');box.className='box';fig.append(box);
  const svg=el('svg',{viewBox:`0 0 ${VB} ${height}`,preserveAspectRatio:'none',height,role:'img','aria-label':title},box);
  const x=t=>(VB*t/Math.max(1,W)).toFixed(1);
  if(P<W) el('rect',{x:x(P),y:0,width:(VB-Number(x(P))).toFixed(1),height,class:'after'},svg);
  let lo=Infinity,hi=-Infinity;
  if(range){[lo,hi]=range;}
  else for(const s of series) for(let t=s.from;t<=s.to;t++){const v=s.get(t);if(Number.isFinite(v)){if(v<lo)lo=v;if(v>hi)hi=v;}}
  if(!Number.isFinite(lo)){lo=-1;hi=1;}
  if(hi===lo){hi+=1;lo-=1;}
  const pad=range?0:(hi-lo)*.06, top=4, bottom=height-4;
  const y=v=>(bottom-(bottom-top)*(v-(lo-pad))/((hi+pad)-(lo-pad))).toFixed(1);
  if(bands) for(const b of bands) el('rect',{x:x(b.from),y:height-5,width:Math.max(.5,Number(x(b.to))-Number(x(b.from))).toFixed(1),height:5,fill:b.color},svg);
  if(!range&&lo<0&&hi>0) el('line',{x1:0,x2:VB,y1:y(0),y2:y(0),class:'zero'},svg);
  for(const s of series){
    if(kind==='ticks'){
      let up='',down='';
      const mid=(top+bottom)/2;
      for(let t=s.from;t<=s.to;t++){const v=s.get(t);if(v>0)up+=`M${x(t)},${mid}V${top}`;else if(v<0)down+=`M${x(t)},${mid}V${bottom}`;}
      el('line',{x1:0,x2:VB,y1:mid,y2:mid,class:'zero'},svg);
      if(up) el('path',{d:up,stroke:s.color,class:'tick'},svg);
      if(down) el('path',{d:down,stroke:s.color2||s.color,class:'tick'},svg);
      continue;
    }
    let d='',pen=false;
    for(let t=s.from;t<=s.to;t++){
      const v=s.get(t);
      if(!Number.isFinite(v)){pen=false;continue;}
      if(kind==='step'&&pen) d+=`H${x(t)}`;
      d+=`${pen?'L':'M'}${x(t)},${y(v)}`;pen=true;
    }
    if(kind==='step'&&pen) d+=`H${x(s.to+1>W?W:s.to+1)}`;
    if(d) el('path',{d,stroke:s.color,'stroke-dasharray':s.dash||'',class:'line'},svg);
  }
  const cursor=el('line',{x1:0,x2:0,y1:0,y2:height,class:'cursor'},svg);
  const axis=!range&&kind!=='ticks';
  const ymax=document.createElement('span');ymax.className='ymax';ymax.textContent=axis?num(hi):'';
  const ymin=document.createElement('span');ymin.className='ymin';ymin.textContent=axis?num(lo):'';
  box.append(ymax,ymin);
  const scrub=e=>{const r=box.getBoundingClientRect();onScrub(Math.max(0,Math.min(W,Math.round(W*(e.clientX-r.left)/r.width))));};
  box.addEventListener('pointerdown',e=>{box.setPointerCapture(e.pointerId);scrub(e);});
  box.addEventListener('pointermove',e=>{if(box.hasPointerCapture(e.pointerId)) scrub(e);});
  host.append(fig);
  const v=cap.querySelector('.v');
  return t=>{cursor.setAttribute('x1',x(t));cursor.setAttribute('x2',x(t));v.innerHTML=readout?readout(t):'';};
}
