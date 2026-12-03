import {dataDirectory} from './asset-directory.js';
import {birthMenu,compactMenu,compactTrial} from './compact-exchange.js';
import {catalogueCell} from './compact-source.js';
import {MaterialLoopView} from './material-loop-view.js';
import {sha256} from './digest.js';
const el=k=>document.getElementById(k),q=new URLSearchParams(location.search),site=new URL('./',location.href),base=dataDirectory(q.get('dataBase'));
if(!base.pathname.endsWith('/'))base.pathname+='/';
const n=new Intl.NumberFormat('en-US',{maximumFractionDigits:5}),f=x=>n.format(x);
let packet,menu,manifest,api,receipts,cfg,source,run,custom=null,clock=0,version=0,pick=0;
function link(path,opts={}){const u=new URL(path,site);for(const [k,v] of Object.entries(opts))if(v!=null)u.searchParams.set(k,v);if(q.has('dataBase'))u.searchParams.set('dataBase',base.href);return u.href;}
function stop(){clearInterval(clock);clock=0;el('play').textContent='Play';}
const view=new MaterialLoopView(el('frame'),i=>{pick=i;el('port').value=i<12?String(i):'';paint();});
function geometry(){
 if(!run)return;const near=el('view').value==='near',cells=near?run.graph.cells.filter(s=>s.ring<=1):run.graph.cells;
 const count=cells.length*12,g=run.graph,active=g.edges.map(([a,b],i)=>a<count&&b<count?i:-1).filter(i=>i>=0);
 const graph={style:'cell',sites:g.sites.slice(0,count),edges:active.map(i=>g.edges[i]),weights:active.map(i=>g.weights[i]),ring:active.length};
 view.load({stations:cells,geometry:source.geometry},graph);if(pick>=count)pick=0;
}
function paint(){
 if(!run)return;const cut=run.frames[Number(el('tick').value)],s=run.graph.sites[pick];if(!cut||!s)return;
 el('clock').textContent=f(cut.time);view.read(cut.ports,pick);
 el('local').textContent='Observer '+s.station+' · material port '+s.port+' · '+(s.slot==null?'internal port':'gateway slot '+s.slot)+'. Predicted charge click at this cut '+f(cut.ports[pick])+'.';
}
function histogram(){
 if(!run)return;const cv=el('meters'),w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
 const dp=Math.min(2,devicePixelRatio||1);cv.width=Math.round(w*dp);cv.height=Math.round(h*dp);const ctx=cv.getContext('2d');ctx.setTransform(dp,0,0,dp,0,0);
 ctx.fillStyle='#040a05';ctx.fillRect(0,0,w,h);const vals=run.reading.central_port_hits,peak=Math.max(1,...vals);const unit=(w-48)/12;
 ctx.font='10px ui-monospace,monospace';ctx.textAlign='center';
 vals.forEach((v,i)=>{const x=28+unit*i,bar=v/peak*(h-52);ctx.fillStyle=source.cells[0].mouths.includes(i)?'#c5966a':'#84ca93';ctx.fillRect(x+2,h-26-bar,Math.max(3,unit-6),Math.max(1,bar));
  ctx.fillStyle='#cfdbd0';ctx.fillText(String(i),x+unit/2,h-10);if(v&&w>490)ctx.fillText(f(v),x+unit/2,h-30-bar);});
}
function item(k,v){const d=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;d.append(dt,dd);el('reads').append(d);}
function uri(c){
 if(!c.custom)return link('campaign-compact.html',{trial:c.id});
 return link('campaign-compact.html',{board:c.board,id:custom.component,station:custom.station,source:source.formation.source_offset,radius:c.radius,prep:c.prep,pattern:c.pattern,time:c.t});
}
async function select(c){
 if(!c)throw Error('Unknown compact-mode setting.');
 const token=++version;stop();cfg=c;source=c.custom?custom.cell:packet.cases.find(s=>s.id===c.fixture);
 document.querySelector('h1').textContent=c.prep.startsWith('birth-')?'Weigh the pair from a strict repair':'A stationary charge inside one observer';
 document.querySelector('.lab-heading p').textContent=c.prep.startsWith('birth-')?
  'Prepare the weak pair written by the catalogued double–vacancy service. Open the native contacts into a weak-upper neighborhood and compare local gateway energy, total exchange energy and travel.':
  'Open the thirty internal seams and all available native gateways. A signed material-port preparation can retain one weak charge entirely within a single echosahedron, at a measured nonzero exchange frequency.';
 el('fixture').value=c.custom?'custom':String(c.fixture);el('radius').value=c.radius;el('pattern').value=c.pattern;el('prep').value=c.prep;
 const times=c.custom?[1,4,12,60]:menu.filter(x=>x.fixture===c.fixture&&x.radius===c.radius&&x.pattern===c.pattern&&x.prep===c.prep).map(x=>x.t);
 el('exposure').replaceChildren(...times.map(t=>new Option(t,t)));el('exposure').value=c.t;
 run=compactTrial(c,source,packet,api,true);const r=run.reading;
 el('bench').hidden=false;el('port').replaceChildren(...Array.from({length:12},(_,i)=>new Option('Port '+i,i)));
 pick=c.prep==='gateway'?source.source.gateway:source.source.adjacent_sensitive_port;el('port').value=String(pick);
 el('tick').max=run.frames.length-1;el('tick').value=el('tick').max;geometry();paint();histogram();
 el('board').textContent=c.board.toUpperCase()+' · '+r.ports+' material ports';
 const iv=(v,b)=>f(v)+' ['+b.map(f).join(', ')+']';
 el('reads').replaceChildren();item('Source cell and forming mouth',source.cells[0].offset+' ∕ '+r.source_mouth);
 item('Independent exchange-energy sum',iv(r.energy,r.energy_interval));item('Phase frequency per exposure',r.phase_frequency?iv(r.phase_frequency.value,r.phase_frequency.interval):'Superposition or unresolved clock');
 item('Clicks in source / outside',f(r.home_clicks)+' / '+f(r.outside_clicks));
 item('Source compact-mode returns',f(r.center_compact_clicks)+' / '+f(r.shots));
 item('Partner compact-mode returns',f(r.partner_compact_clicks)+' / '+f(r.shots));
 item('Initial / final port-position entropy',f(r.initial_position_entropy_bits)+' / '+f(r.observed_position_entropy_bits)+' bits');
 el('scope').textContent=r.stations+' complete echosahedrons, '+r.internal_seams+' internal seams, '+(r.measured_seams-r.internal_seams)+' reciprocal intercell gateways. '+r.matchings+' disjoint sets of local energy detectors cover every surveyed contact. The outside edge of this finite chart is reflecting.';
 if(c.custom&&custom.cell.completed_radius<c.radius)el('scope').textContent+=' The archive certifies complete rings to '+custom.cell.completed_radius+' hops.';
 el('legend').textContent='Source port numbers 0–11. Amber marks the three actual material mouths. The bars count final charge arrivals in '+f(r.shots)+' preparations; other cells account for '+f(r.outside_clicks)+' arrivals.';
 if(r.forming_singlet_clicks!=null){item('Forming-gateway singlet clicks before travel',f(r.forming_singlet_clicks)+' / '+f(r.shots));item('Final clicks in the two forming cells',f(r.remaining_in_forming_cells)+' / '+f(r.shots));}
 const match=c.prep==='birth-singlet'?'birth-marked':c.prep.startsWith('birth-')?'birth-singlet':c.prep==='gateway'?'internal':c.prep==='internal'?'gateway':c.prep==='compact-a'?'compact-b':'compact-a';
 const matched=c.custom?{...c,prep:match}:menu.find(x=>x.fixture===c.fixture&&x.radius===c.radius&&x.pattern===c.pattern&&x.t===c.t&&x.prep===match);
 el('matched').href=uri(matched??{...c,id:menu.find(x=>x.fixture===c.fixture&&x.radius===c.radius&&x.pattern===c.pattern&&x.t===12&&x.prep===match)?.id});el('share').href=uri(c);history.replaceState(null,'',el('share').href);
 el('tag').href=link('./',{board:c.board,id:source.formation.component_id,station:source.formation.station_offset,source:source.formation.source_offset,stage:'formation'});
 el('command').textContent=c.custom?'node tools/compact-catalogue.mjs --board '+c.board+' --'+(custom.component!=null?'id '+custom.component:'station '+custom.station)+' --source '+source.formation.source_offset+' --radius '+c.radius+' --prep '+c.prep+' --pattern '+c.pattern+' --time '+c.t:'node tools/'+(c.prep.startsWith('birth-')?'birth':'compact')+'-campaign.mjs --trial '+c.id+' --detail';
 const hash=new Uint8Array(await sha256(new TextEncoder().encode(JSON.stringify(r))));
 if(token!==version)return;
 if(c.custom){el('status').textContent='Fresh catalogue acquisition · receipt '+[...hash].map(v=>v.toString(16).padStart(2,'0')).join('').slice(0,16);return;}
 const offset=menu.indexOf(c)*32;el('status').textContent=hash.every((v,i)=>v===receipts[offset+i])?'Local compact-mode readings match the published receipt.':'Local readings differ from the published receipt.';
}
function customConfig(radius,pattern,prep,t){const s=custom.cell;
 return {custom:true,id:[s.board,custom.component==null?'station':'footprint',s.id,s.formation.source_offset,'compact',radius,pattern,prep,t].join('-'),board:s.board,fixture:s.id,radius,pattern,prep,t};}
async function openCustom(opts){
 const token=++version;stop();el('status').textContent='Resolving formation, reciprocal gateways and all thirty internal seams per observer…';
 const cell=await catalogueCell(packet,opts,base);if(token!==version)return;
 custom={...opts,cell};const existing=el('fixture').querySelector('option[value="custom"]');existing?.remove();el('fixture').add(new Option(cell.board.toUpperCase()+' · '+cell.id+' · catalogue','custom'));
 await select(customConfig(opts.radius,opts.pattern||'open',opts.prep||'gateway',opts.t||4));
}
function change(){const radius=Number(el('radius').value),pattern=el('pattern').value,prep=el('prep').value,t=Number(el('exposure').value);
 if(el('fixture').value==='custom'){
  if(!custom)return;
  if(radius>custom.radius)return openCustom({...custom,radius,prep,pattern,t});
  return select(customConfig(radius,pattern,prep,t));
 }
 const group=menu.filter(x=>x.fixture===Number(el('fixture').value)&&x.radius===radius&&x.pattern===pattern&&x.prep===prep);
 return select(group.find(x=>x.t===t)||group.find(x=>x.t===12)||group[0]);}
el('settings').onsubmit=e=>e.preventDefault();el('settings').onchange=()=>change().catch(e=>el('status').textContent=e.message);
el('catalogue').onsubmit=e=>{e.preventDefault();const name=el('lookup-kind').value==='id'?'component':'station';
 openCustom({board:el('lookup-board').value,[name]:Number(el('lookup-id').value),source:el('lookup-source').value?Number(el('lookup-source').value):null,radius:3,prep:'gateway',pattern:'open',t:4}).catch(e=>el('status').textContent=e.message);};
el('port').onchange=()=>{pick=Number(el('port').value);paint();};el('view').onchange=()=>{geometry();paint();};el('tick').oninput=()=>{stop();paint();};
el('play').onclick=()=>{if(clock){stop();return;}if(el('tick').value===el('tick').max)el('tick').value='0';paint();el('play').textContent='Pause';clock=setInterval(()=>{el('tick').value=Number(el('tick').value)+1;paint();if(el('tick').value===el('tick').max)stop();},150);};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});new ResizeObserver(histogram).observe(el('meters'));
async function read(url,k){const r=await fetch(url);if(!r.ok)throw Error('Missing '+url.pathname);return r[k]();}
(async()=>{const [r,m,d,w,birthReceipts]=await Promise.all([read(new URL('compact-cells.json',base),'json'),read(new URL('compact-campaign.json',base),'json'),read(new URL('compact-receipts.bin',base),'arrayBuffer'),read(new URL('engine/material-wave.wasm',import.meta.url),'arrayBuffer'),read(new URL('birth-receipts.bin',base),'arrayBuffer')]);
 packet=r;manifest=m;receipts=new Uint8Array(d.byteLength+birthReceipts.byteLength);receipts.set(new Uint8Array(d));receipts.set(new Uint8Array(birthReceipts),d.byteLength);api=(await WebAssembly.instantiate(w)).instance.exports;menu=[...compactMenu(packet),...birthMenu(packet)];
 if(menu.length*32!==receipts.length)throw Error('Incomplete compact-sector release.');
 for(const c of r.cases)el('fixture').add(new Option(c.board.toUpperCase()+' · '+c.id,c.id));
 if(q.has('dataBase'))for(const a of document.querySelectorAll('header a[href]'))a.href=link(a.getAttribute('href'));
 el('bench').hidden=false;
 if(q.has('id')||q.has('station')){const p={board:q.get('board')||'l202',component:q.has('id')?Number(q.get('id')):null,station:q.has('station')?Number(q.get('station')):null,
  source:q.has('source')?Number(q.get('source')):null,radius:Number(q.get('radius')||3),prep:q.get('prep')||'gateway',pattern:q.get('pattern')||'open',t:Number(q.get('time')||4)};
  if(![...el('prep').options].some(x=>x.value===p.prep)||![...el('pattern').options].some(x=>x.value===p.pattern)||![1,4,12,60].includes(p.t))throw Error('Unknown custom instrument setting.');
  return openCustom(p);}
 await select(menu.find(c=>c.id===(q.get('trial')||m.examples.localized)));
})().catch(e=>el('status').textContent=e.message);
