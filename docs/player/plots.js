// The instruments panel: what one named home records, write by write, as small traces on
// one shared write axis, and a census of the whole sphere. Click or drag a trace to move
// the playhead. Values at the playhead appear in each trace's heading.
export const SEAM_COLORS=['#20a9b3','#d08a32','#9576e0'];
const CORNER_DASH=['','5 3','1.5 2.5'];
const CORNER_INK='#a9c6c8';
const LOAD_INK={vacancy:'#8d98c9',double:'#f4a85e'};
const STOP_TEXT=['neither a vacancy nor a double','vacancies only','doubles only','a vacancy and a double remain'];
const fmt=n=>Number(n).toLocaleString('en-US');
const num=v=>Number.isFinite(v)?(v<0?'−':'')+Math.abs(v).toFixed(2):'·';
const NS='http://www.w3.org/2000/svg';
const VB=1000;

function el(tag,attrs={},parent){
  const e=document.createElementNS(NS,tag);
  for(const [k,v] of Object.entries(attrs)) e.setAttribute(k,v);
  if(parent) parent.append(e);
  return e;
}

// One trace. series: [{get(t), from, to, color, dash}], kind 'line' | 'step' | 'ticks'.
function trace(host,{title,height=58,W,P,series=[],kind='line',range,readout,onScrub,bands,legend}){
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

export function instruments(host,R,h,{onScrub}){
  host.textContent='';
  const {P,W,geom}=R;
  const nb=geom.neighbors[h], slots=geom.slots[h], corners=geom.faces[h];
  const at=(arr,col,width,t)=>t>=1&&t<=P&&col>=0?arr[(t-1)*width+col]:NaN;
  const seamOk=slots.every(k=>R.seamCol[k]>=0), cornerOk=corners.every(c=>R.cornerCol[c]>=0), handOk=R.handCol[h]>=0;
  const cursors=[];
  const add=(opts)=>cursors.push(trace(host,{W,P,onScrub,...opts}));
  const section=(text,cls='')=>{const p=document.createElement('p');p.className='trace-section '+cls;p.innerHTML=text;host.append(p);};

  section(`Home ${h} · its own records`);
  const load=t=>R.loads[Math.min(t,P)*R.n+h], loadValue=t=>{const v=load(t);return v<3?v:NaN;};
  add({title:'Load',height:34,kind:'step',range:[-.2,2.2],series:[{get:loadValue,from:0,to:W,color:CORNER_INK}],
    readout:t=>['vacancy','single','double','not held'][load(t)]});
  if(!seamOk||!cornerOk||!handOk){
    section(`The instrument series of this large run are stored for homes ${R.observers.join(', ')}. Pick one of them to see its readings.`,'note');
  }
  if(seamOk){
    nb.forEach((j,s)=>{
      if(j<0) return;
      const k=slots[s], col=R.seamCol[k], ownLo=h<j;
      const own=t=>at(ownLo?R.lo:R.hi,col,R.seamWidth,t), other=t=>at(ownLo?R.hi:R.lo,col,R.seamWidth,t);
      add({title:`Comparators · seam to home ${j}`,
        legend:`<span><i style="border-color:${SEAM_COLORS[s]}"></i>home ${h}</span><span><i class="dash" style="border-color:${SEAM_COLORS[s]}"></i>home ${j}</span>`,
        series:[{get:own,from:1,to:P,color:SEAM_COLORS[s]},{get:other,from:1,to:P,color:SEAM_COLORS[s],dash:'4 3'}],
        readout:t=>t>=1&&t<=P?`${num(own(t))} · ${num(other(t))}${own(t)>other(t)?` <small>home ${h} higher</small>`:` <small>home ${j} higher</small>`}`:'·'});
    });
    add({title:'Closing electric readings',
      legend:nb.map((j,s)=>j<0?'':`<span><i style="border-color:${SEAM_COLORS[s]}"></i>seam to home ${j}</span>`).join('')+'<span class="muted">frame of the lower-numbered home</span>',
      series:nb.map((j,s)=>({get:t=>j<0?NaN:at(R.close,R.seamCol[slots[s]],R.seamWidth,t),from:1,to:P,color:SEAM_COLORS[s]})),
      readout:t=>t>=1&&t<=P?nb.map((j,s)=>j<0?'':num(at(R.close,R.seamCol[slots[s]],R.seamWidth,t))).filter(Boolean).join(' · '):'·'});
  }
  if(cornerOk){
    const names=['Loop reports · triplet trace, real part','Loop reports · triplet trace, imaginary part','Loop reports · doublet trace, real part','Loop reports · doublet trace, imaginary part'];
    const rv=(c,j,t)=>t>=1&&t<=P?R.rate[((t-1)*R.cornerWidth+R.cornerCol[c])*4+j]:NaN;
    names.forEach((title,j)=>add({title,height:50,
      legend:j?'':corners.map((c,k)=>`<span><i class="${['','dash','dot'][k]}" style="border-color:${CORNER_INK}"></i>corner ${c}</span>`).join(''),
      series:corners.map((c,k)=>({get:t=>rv(c,j,t),from:1,to:P,color:CORNER_INK,dash:CORNER_DASH[k]})),
      readout:t=>t>=1&&t<=P?corners.map(c=>num(rv(c,j,t))).join(' · '):'·'}));
  }
  if(handOk){
    const col=R.handCol[h], sign=t=>t>=1&&t<=W?R.hand[(t-1)*R.handWidth+col]:0;
    const seal=R.seal[h];
    const reads=[];for(let t=1;t<=W;t++) if(sign(t)) reads.push(t);
    add({title:`Hand signs · ${fmt(reads.length)} reads, sealed at write ${fmt(seal)}`,height:40,kind:'ticks',
      legend:`<span><i style="border-color:#80e7ee"></i>plus, up</span><span><i style="border-color:#ffc57c"></i>minus, down</span><span class="muted">shaded: delivery after the stop</span>`,
      series:[{get:sign,from:1,to:W,color:'#80e7ee',color2:'#ffc57c'}],
      readout:t=>{const s=sign(t);if(s) return s>0?'plus':'minus';let last=0;for(const r of reads) if(r<=t) last=r;return last?`last read at write ${last}`:'no read yet';}});
  }

  section('Census of the replay · all homes at once, which no single observer holds','census');
  const cen=(t,k)=>R.census[Math.min(t,P)*3+k];
  const bands=[];
  for(let t=0;t<=P;){let u=t;while(u+1<=P&&R.stop[u+1]===R.stop[t]) u++;bands.push({from:t,to:Math.min(W,u+1),color:['#2a3436','#46507a','#7a5530','#2f6b70'][R.stop[t]]});t=u+1;}
  add({title:'Vacancies and doubles',
    legend:`<span><i style="border-color:${LOAD_INK.vacancy}"></i>vacancies</span><span><i style="border-color:${LOAD_INK.double}"></i>doubles</span><span class="muted">strip: stop word</span>`,
    series:[{get:t=>cen(t,0),from:0,to:W,color:LOAD_INK.vacancy},{get:t=>cen(t,2),from:0,to:W,color:LOAD_INK.double}],bands,
    readout:t=>`${fmt(cen(t,0))} · ${fmt(cen(t,2))}`});
  add({title:'Strict repairs done',height:44,
    series:[{get:t=>R.done[Math.min(t,P)],from:0,to:W,color:CORNER_INK}],
    readout:t=>`${fmt(R.done[Math.min(t,P)])} of ${fmt(R.done[P])} · stop word ${R.stop[Math.min(t,P)]}: ${STOP_TEXT[R.stop[Math.min(t,P)]]}`});
  return t=>{for(const c of cursors) c(t);};
}
