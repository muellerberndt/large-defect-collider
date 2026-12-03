import {dataDirectory} from './asset-directory.js';
import {Camera,internalSeams,projectedMaterialPorts} from './slice-view.js';
import {sha256} from './digest.js';
const q=new URLSearchParams(location.search),base=dataDirectory(q.get('dataBase'));
if(!base.pathname.endsWith('/'))base.pathname+='/';
const el=id=>document.getElementById(id),fmt=new Intl.NumberFormat('en-US'),num=x=>Number(x.toFixed(5)).toString();
const fields={up:'Sustained +1',down:'Sustained −1','reverse-up':'+1 then −1','reverse-down':'−1 then +1',held:'Held at zero',uniform:'Equal on both cells'};
const kinds={balanced:'Coherent two-cell compact pair','source-compact':'Compact · source only','partner-compact':'Compact · partner only','source-gateway':'Point stock · source mouth'};
let packet,fixtures,trial,fixture,timer;
const camera=new Camera(el('pair'),paintPair);camera.front([.28,-.32,1]);
function url(params,file='campaign-flat.html'){
 const u=new URL(file,location.href);u.search='';for(const [k,v] of Object.entries(params))if(v!=null)u.searchParams.set(k,v);
 if(q.has('dataBase'))u.searchParams.set('dataBase',base.href);return u.href;
}
function settings(change={}){return {board:el('board').value,id:el('fixture').value,field:el('field').value,kind:el('kind').value,time:el('time').value,...change};}
async function load(name,pin){
 const res=await fetch(new URL(name,base));if(!res.ok)throw Error('Native file unavailable.');
 const bytes=await res.arrayBuffer(),hash=Array.from(new Uint8Array(await sha256(bytes)),v=>v.toString(16).padStart(2,'0')).join('');
 if(hash!==pin)throw Error('Checksum differs on '+name+'.');return JSON.parse(new TextDecoder().decode(bytes));
}
function stop(){clearInterval(timer);timer=null;el('play').textContent='Play';}
function paintPair(cam){
 if(!fixture||!trial)return;const i=Number(el('time').value),row=trial.journal[i],ctx=cam.ctx;
 const nodes=[fixture.cells[0],fixture.cells[fixture.partner_cell]],mid=nodes[0].tangent.map((x,j)=>(x+nodes[1].tangent[j])/2);
 const adjusted=nodes.map(n=>({...n,tangent:n.tangent.map((x,j)=>x-mid[j])}));
 const span=Math.hypot(...adjusted[0].tangent)*2,project=cam.projector(.66/span);
 const points=adjusted.map(n=>projectedMaterialPorts(n,fixture.geometry,span*.28,project));
 function path(l,r,c,w){ctx.beginPath();ctx.moveTo(l[0],l[1]);ctx.lineTo(r[0],r[1]);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke();}
 path(points[0][trial.facing_ports[0]],points[1][trial.facing_ports[1]],'#a7c6ad',2);
 for(const k of [0,1]){
  const home=project(adjusted[k].tangent),p=points[k],weight=row[k]/packet.shots_per_setting;
  ctx.beginPath();ctx.arc(home[0],home[1],16+22*Math.sqrt(weight),0,2*Math.PI);ctx.strokeStyle=k?'#ac8d60':'#39794e';ctx.lineWidth=1;ctx.stroke();
  for(const [a,b] of internalSeams)path(p[a],p[b],p[a][2]+p[b][2]>0?'#538260':'#2c5037',1);
  for(const [port,xy] of p.entries()){const gate=port===trial.facing_ports[k];const clicks=gate?row[3+k]/packet.shots_per_setting:0;
   ctx.beginPath();ctx.arc(xy[0],xy[1],gate?4+8*Math.sqrt(clicks):1.9,0,2*Math.PI);ctx.fillStyle=gate?'#efcd99':'#79b18a';ctx.fill();}
  ctx.font='11px ui-monospace,monospace';ctx.textAlign='center';ctx.fillStyle='#d7e3d7';ctx.fillText(k?'B':'A',home[0],home[1]);
 }
}
function paintPlot(){
 if(!trial)return;const i=Number(el('time').value),cv=el('plot'),w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
 const dp=Math.min(2,devicePixelRatio||1);cv.width=Math.round(w*dp);cv.height=Math.round(h*dp);const ctx=cv.getContext('2d');ctx.setTransform(dp,0,0,dp,0,0);ctx.fillStyle='#020703';ctx.fillRect(0,0,w,h);
 const l=34,r=w-14,t=15,b=h-26,x=j=>l+(r-l)*j/32,y=val=>b-(b-t)*val/packet.shots_per_setting;
 ctx.font='10px ui-monospace,monospace';ctx.fillStyle='#b2c3b5';ctx.lineWidth=1;
 for(const a of [0,.5,1]){ctx.beginPath();ctx.moveTo(l,y(a*packet.shots_per_setting));ctx.lineTo(r,y(a*packet.shots_per_setting));ctx.strokeStyle='#26432d';ctx.stroke();ctx.fillText(String(a),4,y(a*packet.shots_per_setting)+3);}
 for(const cut of [0,8,16,24,32])ctx.fillText(String(packet.time[cut]),x(cut),b+16);
 ctx.strokeStyle='#57745e';ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(x(i),t);ctx.lineTo(x(i),b);ctx.stroke();ctx.setLineDash([]);
 const series=trial.kind==='source-gateway'?[[0,'#97e3a5'],[1,'#d1a26c'],[2,'#7f96c4']]:[[1,'#97e3a5'],[5,'#d1a26c'],[6,'#8ea8d2']];
 for(const [k,color] of series){ctx.strokeStyle=ctx.fillStyle=color;ctx.lineWidth=1.6;ctx.beginPath();trial.journal.forEach((row,j)=>{if(j)ctx.lineTo(x(j),y(row[k]));else ctx.moveTo(x(j),y(row[k]));});ctx.stroke();ctx.beginPath();ctx.arc(x(i),y(trial.journal[i][k]),3,0,2*Math.PI);ctx.fill();}
}
function read(){
 const i=Number(el('time').value),row=trial.journal[i];el('clock').textContent=num(packet.time[i]);
 for(const [j,k] of ['a','b','outside'].entries())el(k).textContent=fmt.format(row[j]);
 el('mouth').textContent=fmt.format(row[3])+' / '+fmt.format(row[4]);
 if(trial.phase_segments){const phase=trial.phase_segments.map(m=>num(m.phase_slope)+' ['+m.simultaneous_99_interval.map(num).join(', ')+']');
  el('phase').textContent='Measured phase slopes before and after exposure 4 are '+phase.join(' and ')+'. Accumulated relative phase through exposure 8 is '+num(trial.integrated_phase)+' radians. At this cut, X and Y give '+fmt.format(row[5])+' / '+fmt.format(row[6])+' plus outcomes.';
 }else if(trial.kind==='source-gateway')el('phase').textContent='The separately prepared gateway stock travels under this same graph and field. The observed partner-occupation range across exposures is '+num(trial.observed_partner_fraction_range)+'.';
 else el('phase').textContent='A single occupied compact orbital stays on its original cell. The coherent two-cell comparator has no phase reference between two occupied arms in this preparation.';
 el('control').href=url(settings({kind:trial.kind==='source-gateway'?'balanced':'source-gateway'}));el('control').textContent=trial.kind==='source-gateway'?'Compare the compact preparation':'Compare the gateway source';
 el('reverse').href=url(settings({field:trial.field==='reverse-up'?'up':'reverse-up'}));el('reverse').textContent=trial.field==='reverse-up'?'Compare the sustained impulse':'Compare the reversed impulse';
 history.replaceState(null,'',url(settings()));camera.request();paintPlot();
}
function choose(){
 stop();trial=packet.runs.find(r=>r.board===el('board').value&&r.footprint===Number(el('fixture').value)&&r.kind===el('kind').value&&r.field===el('field').value);
 fixture=fixtures.cases.find(c=>c.id===trial.footprint&&c.board===trial.board);
 el('addresses').textContent='A '+trial.source+' · B '+trial.partner+' · true material ports '+trial.facing_ports.join(' / ')+'. Circle size follows total cell arrivals; the amber mouth uses its own counter. Drag to turn.';
 el('legend').textContent=trial.kind==='source-gateway'?'Green source, amber partner and blue outside are separately resolved by the cell-position detector.':'Green is partner occupancy. Amber X and blue Y show plus fractions of the added exchange comparator.';
 el('tag').href=url({board:trial.board,id:trial.footprint,source:trial.source,stage:'formation'},'./');
 read();
}
function loadBoard(want){const cases=fixtures.cases.filter(c=>c.board===el('board').value);el('fixture').replaceChildren(...cases.map(c=>new Option(String(c.id),String(c.id))));
 if(cases.some(c=>c.id===Number(want)))el('fixture').value=want;choose();
}
async function main(){
 packet=await load('compact-recoil.json','8bd53071dfc8f3a88f2fc410ffeace27a3a84f5d9dc0ae99aa79ed2fb78c6f41');
 fixtures=await load('compact-cells.json',packet.sources['compact-cells.json']);
 for(const [k,n] of Object.entries(fields))el('field').add(new Option(n,k));for(const [k,n] of Object.entries(kinds))el('kind').add(new Option(n,k));
 el('board').value=q.get('board')==='l13'?'l13':'l202';if(Object.hasOwn(fields,q.get('field')))el('field').value=q.get('field');if(Object.hasOwn(kinds,q.get('kind')))el('kind').value=q.get('kind');
 if(q.has('time')&&/^\d+$/.test(q.get('time'))&&Number(q.get('time'))<=32)el('time').value=q.get('time');
 for(const a of document.querySelectorAll('[data-local]'))if(q.has('dataBase')){const u=new URL(a.href);u.searchParams.set('dataBase',base.href);a.href=u.href;}
 el('journal').href=new URL('compact-recoil.json',base);el('bench').hidden=false;loadBoard(q.get('id'));
 el('scope').textContent='Each setting used '+fmt.format(packet.shots_per_setting)+' fresh digital preparations. The simultaneous 99% half-width for every recorded probability is '+num(packet.simultaneous_99_probability_halfwidth)+'.';
 el('board').addEventListener('change',()=>loadBoard(null));for(const k of ['field','kind','fixture'])el(k).addEventListener('change',choose);
 el('time').addEventListener('input',read);el('play').addEventListener('click',()=>{if(timer){stop();return;}if(el('time').value==='32')el('time').value=0;el('play').textContent='Hold';timer=setInterval(()=>{if(el('time').value==='32'){stop();return;}el('time').value=Number(el('time').value)+1;read();},150);});
 new ResizeObserver(paintPlot).observe(el('plot'));el('status').textContent=fmt.format(packet.trials)+' digitized trials · '+packet.fixtures+' native neighbour pairs · 33 exposure cuts';
}
main().catch(e=>{el('status').textContent=e.message;el('status').dataset.error=true;});
