import {createDetector} from './observer-detector.js';
const el=id=>document.getElementById(id), number=new Intl.NumberFormat('en-US');
const canvas=el('volume'), params=new URLSearchParams(location.search), chartMode=()=>el('view').value==='charts';
let release,detector,board,record,trial=0,clicks=0,latest=null,copy=null;
let yaw=.42,pitch=-.33,scale=1,drag=null;
const text=(id,v)=>{el(id).textContent=v;};
function field(name,value){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=name;dd.textContent=value;el('readings').append(dt,dd);}
function setting(){return {preparation:el('prep').value,reader:el('det-reader').value,open:el('shutter').value==='open'};}
function updateMeter(){
  const p=detector.probability(setting());text('prediction',Math.round(100*p)+'%');text('counts',number.format(clicks)+' / '+number.format(trial));
  text('latest',latest?(latest.recorded_bit?'Click · 1':'Null · 0'):'Unexposed');
  el('relay').disabled=!latest||!!copy;text('journal',latest?JSON.stringify({local:latest,relayed:copy},null,2):'No acquisition yet.');
  text('delivery',copy?'Supplier acknowledged the copied trial and bit.':'The supplier comparison register is ready to receive a copy.');
}
function resetMeter(){trial=clicks=0;latest=copy=null;if(detector)updateMeter();}
function acquire(count){
  if(!el('det-form').reportValidity() || trial+count>0xffffffff)return;
  const peer=(BigInt(record.address_base)+BigInt(record.suppliers[0])).toString();
  for(let i=0;i<count;i++){
    latest=detector.acquire(setting(),board,record.observer_address,peer,Number(el('seed').value),trial++);
    clicks+=latest.recorded_bit;
  }
  copy=null;updateMeter();
}
function ctxFor(){
  const rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);
  const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);
  const r=Math.min(rect.width*.39,rect.height*.39)*scale;
  function project(x,y,z){
    const u=x*Math.cos(yaw)+z*Math.sin(yaw),v=z*Math.cos(yaw)-x*Math.sin(yaw);
    const h=y*Math.cos(pitch)-v*Math.sin(pitch),depth=y*Math.sin(pitch)+v*Math.cos(pitch);
    return [rect.width/2+r*u,rect.height/2-r*h,depth];
  }
  function curve(fn,stroke,width=1) {
    ctx.beginPath();ctx.strokeStyle=stroke;ctx.lineWidth=width;
    for(let j=0;j<=80;j++){const a=j*2*Math.PI/80,point=project(...fn(a));if(j===0)ctx.moveTo(point[0],point[1]);else ctx.lineTo(point[0],point[1]);}ctx.stroke();
  }
  function sphere(radius,active){
    const color=active?'#49aa72':'#234335';
    for(const a of [-.7,0,.7])curve(t=>[radius*Math.cos(a)*Math.cos(t),radius*Math.sin(a),radius*Math.cos(a)*Math.sin(t)],color);
    for(let k=0;k<4;k++){const a=k*Math.PI/4;curve(t=>[radius*Math.cos(a)*Math.cos(t),radius*Math.sin(t),radius*Math.sin(a)*Math.cos(t)],color);}
  }
  function dot(coords,label,color,radius=4){
    const [x,y]=project(...coords);ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();
    if(label){ctx.font='13px ui-monospace,monospace';ctx.fillText(label,x+9,y-9);}
  }
  function line(a,b,color){
    ctx.strokeStyle=color;ctx.lineWidth=1.4;ctx.beginPath();const start=project(...a),end=project(...b);ctx.moveTo(start[0],start[1]);ctx.lineTo(end[0],end[1]);ctx.stroke();
  }
  return {project,sphere,dot,line};
}
function shellVersion(){return record.shells[Number(el('version').value)];}
function draw() {
  if(!release)return;
  const {sphere,dot,line,project}=ctxFor();
  if(!chartMode()) {
    const selected=shellVersion(),v=selected.version;
    if(v>0){
      const candidates=record.shells.filter(s=>s.version>0&&s.version<v);
      const inner=new Set([.33,.66].map(f=>candidates.reduce((r,s)=>!r||Math.abs(s.version-f*v)<Math.abs(r.version-f*v)?s:r,null)).filter(Boolean));
      for(const s of inner)sphere(s.version/v,false);
      sphere(1,true);
    }
    dot([0,0,0],'Observer 0','#b2f8bd',5);
  } else {
    const w=release.metric_witness,version=Number(el('version').value),placement=el('placement').value;
    const rows=w.events.filter(row=>row.version<=version);
    // A single station can supply several events. At each cut show its latest event.
    const unique=new Map(rows.map(row=>[row.owner_offset,row]));
    const max=Math.max(...w.events.map(row=>Math.hypot(...row.lifted.slice(1))));
    const position=row=>row[placement].slice(1).map(x=>x/max);
    sphere(1,false);
    for(const row of [...unique.values()].sort((a,b)=>project(...position(a))[2]-project(...position(b))[2])){
      const p=position(row),home=String(row.owner_offset)===String(w.observer_offset),target=String(row.owner_offset)===String(w.target_offset);
      if(target)line([0,0,0],p,'#8cc69d');
      dot(p,home?'Observer 0':target?'Landmark':'',target?'#efffc2':home?'#73fc91':'#84b89a',home?5:4);
    }
  }
}
function readings(){
  el('readings').replaceChildren();const slider=el('version'),mode=chartMode();el('chart-control').hidden=!mode;
  if(mode){
    const w=release.metric_witness,v=Number(slider.value),lift=el('placement').value==='lifted';
    field('Events through selected version',w.events.filter(e=>e.version<=v).length+' of '+w.events.length);
    field('Ordered / incomparable pairs, full v0–4 interval',w.ordered+' / '+w.incomparable);
    const targetVisible=w.events.some(e=>e.version<=v && String(e.owner_offset)===String(w.target_offset));
    field('Landmark distance in this placement',targetVisible?(lift?w.range_lifted:w.range_flat)+' chart units':'Landmark has not entered this cut');
    text('record-title','Order comparison');text('plot-title',lift?'Lifted placement':'Planar placement');
    text('plot-note','Spatial projection of one admissible spacetime chart, cut at journal version '+v+'. Dots are station events. Range is in auxiliary chart units.');
    text('coverage','Both placements reproduce the 171 comparisons on this interval. Further independent landmark readings can discriminate between them.');
    text('v-label',v);
  } else {
    const s=shellVersion();
    text('record-title','Central journal');text('plot-title','Received-report shells');text('v-label',number.format(s.version));
    field('New origins at this version',number.format(s.count));field('Initial loads 0 / 1 / 2',s.loads.map(v=>number.format(v)).join(' / '));
    field('Ingress slots 0 / 1 / 2',s.slots.slice(0,3).map(v=>number.format(v)).join(' / '));field('Origins in certified journal',number.format(record.totals.origins));
    text('plot-note','Ring radius represents journal handoffs. The bright shell is version '+s.version+'. Angular grid lines guide the eye. Bearings, distances in metres and field amplitudes require additional readings.');
    text('coverage',(record.closure_certified?'Closed journal':'Certified journal prefix')+' through version '+number.format(record.complete_through_version)+'. Slider stops are selected exact versions.');
  }
  draw();
}
function configureView(){
  const mode=chartMode(),s=el('version');
  if(mode){s.min=0;s.max=release.metric_witness.tip_version;s.value=s.max;}
  else {s.min=0;s.max=record.shells.length-1;s.value=Math.min(4,Number(s.max));}
  readings();
}
function tagged(){
  el('tags').replaceChildren();
  for(const tag of record.tags){
    const b=document.createElement('button');b.className='tag';b.textContent=tag.station_offset+' · '+tag.role.replaceAll('_',' ')+' · v'+tag.first_version;
    b.title='Select the exact receiving shell for this report';b.onclick=()=>{
      el('view').value='shells';configureView();
      const index=record.shells.findIndex(r=>r.version===tag.first_version);
      if(index>=0){el('version').value=index;readings();}
      text('tag-note','Station '+tag.station_offset+' supplied an initial sharp load of '+tag.initial_load+'. Observer 0 first received the report at version '+tag.first_version+' through slot '+tag.ingress_slot+'. Its bulk position is unresolved.');
      const a=document.createElement('a'),url=new URL('../reciprocal-seam-particle-catalogue.html',location.href);
      url.searchParams.set('board',board);url.searchParams.set('id',tag.component_id);
      if(params.has('dataBase'))url.searchParams.set('dataBase',params.get('dataBase'));
      a.href=url;a.textContent='Open formation '+tag.component_id;el('tag-note').append(' ',a);
    };el('tags').append(b);
  }
  text('tag-note','Select a tagged station to inspect the report that reached Observer 0. The weak-branch detector reading belongs to the booked receiving station.');
}
function selectBoard(){
  board=el('board').value;record=release.boards[board];el('view').options[1].disabled=board!=='l202';
  if(board==='l13')el('view').value='shells';
  text('address',record.observer_address);tagged();configureView();resetMeter();
}
async function main(){
  const response=await fetch(new URL('observer-volume.json',window.catalogueDataBase));if(!response.ok)throw Error('Could not load the observer journal.');
  release=await response.json();detector=await createDetector();
  if(params.get('board')==='l13')el('board').value='l13';
  if(params.get('view')==='charts'&&el('board').value==='l202')el('view').value='charts';
  selectBoard();text('status','');
  const witness=release.field_witness;
  text('field-finding','In two Level 202 preparations, the recorded inputs available to Observer 0 were identical. The remote peer’s corrected detector nevertheless had click probabilities '+witness.remote_probabilities.map(x=>(100*x).toFixed(2)+'%').join(' and ')+'. The central journal alone underdetermines even this one detector probability.');
  const guide=release.modal_control.tests[0];
  text('guide-finding','An added guide on the 80-station control shows what an independent depth reading can contribute. Source '+guide.source+' to observer '+guide.receiver+' gave '+guide.inferred_range_in_seam_units.toFixed(3)+' guide seam units from two measured amplitudes. This calibration belongs to that guide and preparation.');
  el('acquire').disabled=el('batch').disabled=false;
}
el('board').onchange=selectBoard;el('view').onchange=configureView;el('placement').onchange=readings;el('version').oninput=readings;
el('reset-view').onclick=()=>{yaw=.42;pitch=-.33;scale=1;draw();};
el('acquire').onclick=()=>acquire(1);el('batch').onclick=()=>acquire(1024);el('reset-meter').onclick=resetMeter;el('det-form').onsubmit=e=>e.preventDefault();
el('det-form').oninput=resetMeter;el('relay').onclick=()=>{if(!latest)return;copy={recipient:latest.peer_address,acknowledged_record:{...latest}};updateMeter();};
canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);};
canvas.onpointermove=e=>{if(!drag)return;yaw+=(e.clientX-drag[0])*.012;pitch=Math.max(-1.52,Math.min(1.52,pitch+(e.clientY-drag[1])*.01));drag=[e.clientX,e.clientY];draw();};
canvas.onpointerup=canvas.onpointercancel=()=>{drag=null;};window.addEventListener('resize',draw);
if(params.has('dataBase'))for(const a of document.querySelectorAll('a[href]')){const url=new URL(a.href);url.searchParams.set('dataBase',params.get('dataBase'));a.href=url.href;}
main().catch(err=>text('status',err.message));
