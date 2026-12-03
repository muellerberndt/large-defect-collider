import {dataDirectory} from './asset-directory.js';
import {ObserverCellView,internalSeams} from './slice-view.js';
import {sha256} from './digest.js';

const q=new URLSearchParams(location.search),base=dataDirectory(q.get('dataBase'));
if(!base.pathname.endsWith('/'))base.pathname+='/';
const el=id=>document.getElementById(id),fmt=new Intl.NumberFormat('en-US'),num=n=>Number(n.toFixed(5)).toString();
const preps={'compact-visible-inside':'Compact · visible at interior port 4','orthogonal-compact':'Compact · orthogonal partner','same-mouth-plus':'Bright + compact','same-mouth-minus':'Bright − compact'};
let packet,certificate,run,records;
const view=new ObserverCellView(el('cell'),port=>{
 const mouths=certificate?.frames[run?.frame]?.mouths_by_slot;
 if(mouths?.includes(port)){el('port').value=String(port);choosePort();}
});
function url(params){
 const u=new URL(location.href);
 for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
 return u.href;
}
async function verified(name,pin){
 const res=await fetch(new URL(name,base));if(!res.ok)throw Error('Unavailable detector file '+name);
 const bytes=await res.arrayBuffer(),hash=Array.from(new Uint8Array(await sha256(bytes)),v=>v.toString(16).padStart(2,'0')).join('');
 if(hash!==pin)throw Error('Detector file differs from the verified release.');
 return JSON.parse(new TextDecoder().decode(bytes));
}
function paint(){
 if(!records?.length)return;
 const row=records[Number(el('time').value)],shots=packet.shots_per_setting;
 el('reading').textContent=num(row.time)+' · '+(row.bank==='training'?'training':'held out');
 for(const [field,axis] of [['x_plus','x'],['y_plus','y']])el(axis).textContent=fmt.format(row[field])+' / '+fmt.format(shots);
 const cv=el('plot'),w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
 const dp=Math.min(2,devicePixelRatio||1);cv.width=Math.round(w*dp);cv.height=Math.round(h*dp);
 const ctx=cv.getContext('2d');ctx.setTransform(dp,0,0,dp,0,0);ctx.fillStyle='#020703';ctx.fillRect(0,0,w,h);
 const left=42,right=w-18,top=18,bottom=h-30,x=t=>left+(right-left)*t/5;
 const measures=r=>[2*r.x_plus/shots-1,2*r.y_plus/shots-1];
 const bound=Math.max(.05,...records.flatMap(r=>measures(r).map(v=>Math.abs(v)+.024)));
 const y=v=>top+(bottom-top)*(.5-v/(2*bound));
 ctx.font='10px ui-monospace, monospace';ctx.fillStyle='#b2c3b5';
 for(const amp of [-bound,0,bound]){
  ctx.strokeStyle='#294534';ctx.beginPath();ctx.moveTo(left,y(amp));ctx.lineTo(right,y(amp));ctx.stroke();
  ctx.fillText(amp.toFixed(2),3,y(amp)+4);
 }
 for(let t=0;t<=5;t++)ctx.fillText(t,x(t),bottom+17);
 ctx.strokeStyle='#73917c';ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(x(row.time),top);ctx.lineTo(x(row.time),bottom);ctx.stroke();ctx.setLineDash([]);
 for(const [j,color] of ['#9aefae','#deb680'].entries()){
  ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=1.4;ctx.beginPath();
  records.forEach((r,i)=>{const xp=x(r.time),yp=y(measures(r)[j]);if(i)ctx.lineTo(xp,yp);else ctx.moveTo(xp,yp);});ctx.stroke();
  for(const r of records){ctx.beginPath();ctx.arc(x(r.time),y(measures(r)[j]),3.5,0,2*Math.PI);ctx.fillStyle=r.bank==='training'?color:'#020703';ctx.fill();ctx.stroke();}
 }
}
function choosePort(){
 const port=Number(el('port').value);records=run.records.filter(r=>r.port===port).sort((a,b)=>a.time-b.time);
 view.select(port,certificate.frames[run.frame].mouths_by_slot);history.replaceState(null,'',url({board:run.board,frame:run.frame,prep:run.preparation,port}));paint();
}
function choose(){
 run=packet.runs.find(r=>r.board===el('board').value&&r.frame===Number(el('frame').value)&&r.preparation===el('prep').value);
 const frame=certificate.frames[run.frame],old=Number(el('port').value);
 el('port').replaceChildren(...frame.mouths_by_slot.map((p,i)=>new Option('Slot '+i+' · port '+p,p)));
 if(frame.mouths_by_slot.includes(old))el('port').value=String(old);
 el('source').textContent='Observer '+run.station+' · six-frame certified archive · isolated exchange exposure';
 el('ports').textContent='Mouths '+frame.mouths_by_slot.join(', ')+' · drag to turn the cell or select a mouth.';
 el('residual').textContent=num(run.held_out_mouth_residual);
 el('inside').hidden=!run.interior_clicks;
 if(run.interior_clicks){
  const c=run.interior_clicks,clock=run.interior_clock,other=run.preparation==='compact-visible-inside'?'orthogonal-compact':'compact-visible-inside';
  el('click').textContent='Port '+c.port+' observed '+fmt.format(c.clicks)+' clicks in '+fmt.format(c.trials)+' separate preparations. Its calibrated probability is '+num(c.target_probability)+'.';
  el('frequency').textContent=clock?'Nine local X/Y exposure pairs measured '+num(clock.frequency)+' radians per exchange time. The simultaneous 99% interval is ['+clock.simultaneous_interval.map(num).join(', ')+'].':'The calibrated port-4 amplitude vanishes on this preparation. Its local phase is unresolved.';
  el('companion').href=url({board:run.board,frame:run.frame,prep:other,port:el('port').value});
 }
 el('uncertainty').textContent='Across all '+fmt.format(packet.settings)+' acquisition settings, the simultaneous 99% half-width of each signed quadrature is '+num(packet.simultaneous_99_halfwidth_per_quadrature)+'. This held-out amplitude residual was '+num(run.held_out_mouth_residual)+' against the propagated bound '+num(run.held_out_bound)+'.';
 el('headless').textContent='Reproduce the archived readouts with python3 science/compact_mouth_readings.py --verify. Preparation seed '+run.seed_uint64+'.';
 choosePort();
}
async function main(){
 packet=await verified('compact-mouth-readings.json','5ba872e64de38d62c5f1cf9781ee5bbb61240fee7240432049e5b3e935783139');
 certificate=await verified('compact-exchange-audit.json',packet.compact_certificate_sha256);
 const edges=new Set(internalSeams.map(e=>e.join(',')));
 if(edges.size!==30||certificate.edges.some(e=>!edges.has(e.join(','))))throw Error('Native seam coordinates differ.');
 el('frame').replaceChildren(...certificate.frames.map(f=>new Option(String(f.frame),String(f.frame))));
 const names=[...Object.keys(preps),...Array.from({length:12},(_,i)=>'port-'+i)];
 el('prep').replaceChildren(...names.map(n=>new Option(preps[n]||'Point source · port '+n.slice(5),n)));
 el('board').value=q.get('board')==='l13'?'l13':'l202';
 el('frame').value=/^[0-5]$/.test(q.get('frame'))?q.get('frame'):'0';
 el('prep').value=names.includes(q.get('prep'))?q.get('prep'):'compact-visible-inside';
 el('raw').href=new URL('compact-mouth-readings.json',base);
 for(const a of document.querySelectorAll('[data-local]'))if(q.has('dataBase')){const u=new URL(a.href);u.searchParams.set('dataBase',base.href);a.href=u.href;}
 el('bench').hidden=false;choose();
 if(certificate.frames[run.frame].mouths_by_slot.includes(Number(q.get('port')))){el('port').value=String(Number(q.get('port')));choosePort();}
 for(const id of ['board','prep','frame'])el(id).addEventListener('change',choose);
 el('port').addEventListener('change',choosePort);el('time').addEventListener('input',paint);
 new ResizeObserver(paint).observe(el('plot'));
 el('status').textContent=fmt.format(packet.calibrated_preparations)+' checksum-verified digital preparations · '+fmt.format(packet.pointer_outcomes)+' recorded binary outcomes';
}
main().catch(e=>{el('status').textContent=e.message;el('status').dataset.error=true;});
