// Small traces on one shared version axis. Click or drag a trace to move the playhead; the
// value at the playhead appears in the heading of each trace.
const num=v=>Number.isFinite(v)?(v<0?'−':'')+(Number.isInteger(v)?Math.abs(v).toLocaleString('en-US'):Math.abs(v).toFixed(2)):'·';
const NS='http://www.w3.org/2000/svg';
const VB=1000;

function el(tag,attrs={},parent){
  const e=document.createElementNS(NS,tag);
  for(const [k,v] of Object.entries(attrs)) e.setAttribute(k,v);
  if(parent) parent.append(e);
  return e;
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
