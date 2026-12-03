import {mountHeader,localLink} from './player-shell.js';
import {wholeSpherePorts} from './whole-sphere.js';

mountHeader('Excitations');
const by=id=>document.getElementById(id);
const canvas=by('face-map'),ctx=canvas.getContext('2d');
const fmt=value=>value==null?'Unread':value>0?'+'+value:String(value);
const option=(value,text)=>Object.assign(document.createElement('option'),{value,textContent:text});
let product,record,route,position=0,timer=null,centres=[];
function verify(face){
  const forward=face.forward,reverse=face.reverse;
  if(![5,6].includes(forward.steps.length)||forward.steps.length!==reverse.steps.length)throw Error('Incomplete native face.');
  for(const arm of [forward,reverse]){
    let collar=0,flux=0,read=true;
    for(const [i,s] of arm.steps.entries()){
      const neighbour=wholeSpherePorts('l202',s.address)[s.slot];
      const next=arm.steps[(i+1)%arm.steps.length],opposite=reverse.steps.find(g=>g.row===s.peer_row&&g.peer_row===s.row)??forward.steps.find(g=>g.row===s.peer_row&&g.peer_row===s.row);
      if(neighbour.offset!==s.peer_address||neighbour.reverse_slot!==s.reverse_slot||s.peer_row!==next.row||s.peer_address!==next.address||
        !opposite||opposite.slot!==s.reverse_slot||opposite.first_primary_flux_thirds!==s.second_primary_flux_thirds||
        (s.first_primary_flux_thirds==null?s.second_primary_flux_thirds!=null:s.second_primary_flux_thirds!==-s.first_primary_flux_thirds))
        throw Error('The two native records disagree on a face link.');
      collar+=s.collar_increment;
      if(s.first_primary_flux_thirds==null)read=false;else flux+=s.first_primary_flux_thirds;
    }
    if(collar!==arm.collar_sum||(read?flux:null)!==arm.electric_circulation_thirds)throw Error('Closed readings disagree with the face receipt.');
  }
  if(forward.collar_sum!==-reverse.collar_sum||
    (forward.electric_circulation_thirds==null?reverse.electric_circulation_thirds!=null:forward.electric_circulation_thirds!==-reverse.electric_circulation_thirds))
    throw Error('Opposite loop orientations disagree.');
}
function pause(){
  clearInterval(timer);timer=null;by('play').textContent='Play';by('play').setAttribute('aria-pressed','false');
}
function draw(){
  const W=canvas.width,H=canvas.height,N=record.forward.steps.length;
  const angle=i=>-Math.PI/2+2*Math.PI*i/N;
  const points=new Map(record.forward.steps.map((s,i)=>[s.row,{x:W/2+W*.31*Math.cos(angle(i)),y:H/2+H*.34*Math.sin(angle(i))}]));
  ctx.fillStyle='#06100a';ctx.fillRect(0,0,W,H);ctx.textAlign='center';ctx.textBaseline='middle';
  centres=[];
  for(const [i,s] of route.steps.entries()){
    const a=points.get(s.row),b=points.get(s.peer_row),active=i===position,field=by('phase').value;
    const value=field==='electric'?s.first_primary_flux_thirds:field==='collar'?s.collar_increment:s.guard==='abstained'?null:s.rank;
    const x=(a.x+b.x)/2,y=(a.y+b.y)/2;
    ctx.strokeStyle=active?'#c8ff83':value==null?'#7c8682':'#3f8961';ctx.lineWidth=active?5:2;ctx.setLineDash(value==null?[6,5]:[]);
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.setLineDash([]);
    const d=Math.hypot(b.x-a.x,b.y-a.y),vx=(b.x-a.x)/d,vy=(b.y-a.y)/d;
    ctx.fillStyle=ctx.strokeStyle;ctx.beginPath();ctx.moveTo(x+14*vx,y+14*vy);
    ctx.lineTo(x+3*vx-4*vy,y+3*vy+4*vx);ctx.lineTo(x+3*vx+4*vy,y+3*vy-4*vx);ctx.closePath();ctx.fill();
    ctx.font='15px ui-monospace,monospace';ctx.fillStyle='#d4edd9';ctx.fillText(value==null?'?':field==='rank'?String(value):fmt(value),x-17*vy,y+17*vx);
    centres.push({x,y});
  }
  for(const [i,s] of record.forward.steps.entries()){
    const a=points.get(s.row),active=route.steps[position].row===s.row;
    ctx.fillStyle=active?'#193c23':'#0d2116';ctx.strokeStyle=active?'#b7ff9b':'#6aac80';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(a.x,a.y,11,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.font='13px ui-monospace,monospace';ctx.fillStyle='#b7d2bc';
    ctx.fillText(String(s.offset),a.x+26*Math.cos(angle(i)),a.y+24*Math.sin(angle(i)));
  }
}
function paint(){
  route=record[by('launch').value];const s=route.steps[position],last=route.steps.length-1;
  by('exposure').max=last;by('exposure').value=position;by('read').disabled=position===last;
  by('chart-reading').textContent='Gateway '+(position+1)+' of '+(last+1)+' · '+s.guard+
    (s.guard==='abstained'?' · no primary acquisition':' · service rank '+s.rank);
  by('endpoints').textContent='Observers '+s.offset+' and '+s.peer_offset;
  const fields=[['Storage row',s.row,s.peer_row],['Gateway slot',s.slot,s.reverse_slot],['Material port',s.mouth,s.peer_mouth],
    ['Incoming load',s.before_load,s.peer_before_load],['Gateway word',s.gateway_byte,s.opposite_gateway_byte],
    ['Outward flux change (e/3)',fmt(s.first_primary_flux_thirds),fmt(s.second_primary_flux_thirds)],
    ['Collar increment',fmt(s.collar_increment),fmt(-s.collar_increment)]];
  by('records').replaceChildren(...fields.map(([name,a,b])=>{
    const row=document.createElement('tr');
    for(const [tag,text] of [['th',name],['td',a],['td',b]]){const t=document.createElement(tag);t.textContent=text;row.append(t);}
    return row;
  }));
  by('native-owner').href=localLink('./',{board:'l202',run:product.run,station:s.address,row:s.row,partner:s.peer_address});
  by('face-footprint').href=localLink('catalogue.html',{board:'l202',run:product.run,id:record.component_id});
  by('loop-reading').textContent='Collar sum '+fmt(route.collar_sum)+' · Electric circulation '+
    (route.electric_circulation_thirds==null?'unread ('+route.steps.filter(x=>x.first_primary_flux_thirds==null).length+' abstained)':fmt(route.electric_circulation_thirds)+' thirds of e')+'.';
  draw();
}
function step(index){pause();position=Math.max(0,Math.min(route.steps.length-1,index));paint();}
function select(){
  pause();record=product.faces[Number(by('arm').value)];position=0;paint();
  const url=new URL(location.href);url.searchParams.set('component',record.component_id);url.searchParams.set('face',record.face_id);
  url.searchParams.set('direction',by('launch').value);history.replaceState(null,'',url);
}
by('arm').onchange=by('launch').onchange=select;by('phase').onchange=paint;
by('exposure').oninput=()=>step(Number(by('exposure').value));by('reset').onclick=()=>step(0);by('read').onclick=()=>step(position+1);
by('read-series').onclick=()=>step(route.steps.length-1);
by('play').onclick=()=>{
  if(timer){pause();return;}if(position===route.steps.length-1)position=0;paint();
  by('play').textContent='Pause';by('play').setAttribute('aria-pressed','true');
  timer=setInterval(()=>{position++;paint();if(position===route.steps.length-1)pause();},850);
};
canvas.onclick=e=>{
  const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*canvas.width/r.width,y=(e.clientY-r.top)*canvas.height/r.height;
  const distances=centres.map(p=>Math.hypot(p.x-x,p.y-y));step(distances.indexOf(Math.min(...distances)));
};
canvas.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(position+(e.key==='ArrowRight'?1:-1));}};
window.addEventListener('pagehide',pause);
try{
  product=await window.catalogueRequest('/api/bench-faces');
  for(const [i,face] of product.faces.entries()){verify(face);by('arm').append(option(i,face.label+' · '+face.face_id));}
  if(!product.faces.length)throw Error('No certified native face in this registration.');
  const p=new URLSearchParams(location.search);
  const match=product.faces.findIndex(f=>String(f.face_id)===p.get('face')&&(!p.get('component')||String(f.component_id)===p.get('component')));
  by('arm').value=Math.max(0,match);by('launch').value=p.get('direction')==='reverse'?'reverse':'forward';
  by('source-data').href=product.url;by('source-manifest').href=product.manifest;by('face-replay').hidden=false;by('load-status').textContent='';
  select();
}catch(error){pause();by('face-replay').hidden=true;by('load-status').textContent=error.message;}
