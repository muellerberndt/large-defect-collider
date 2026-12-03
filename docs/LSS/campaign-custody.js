import {dataDirectory} from './asset-directory.js';
import {custodyMenu,custodyTrial} from './compact-custody.js';
import {MaterialLoopView} from './material-loop-view.js';
import {sha256} from './digest.js';
const el=k=>document.getElementById(k),q=new URLSearchParams(location.search),root=new URL('./',location.href),base=dataDirectory(q.get('dataBase'));
if(!base.pathname.endsWith('/'))base.pathname+='/';const format=new Intl.NumberFormat('en-US',{maximumFractionDigits:5}),f=x=>format.format(x);
const labels={'stock':'Transfer original stock','both':'Transfer stock and source receipt','report-only':'Relay only the source receipt','measured-code':'Record which mode before transfer','replacement':'Independently replace the delivered stock','wrong-reference':'Use a rotated comparison frame'};
let dataset,api,menu,digests,manifest,c,r,out,timer=0,version=0,selected=0;
function href(path,options={}){const u=new URL(path,root);for(const [k,v] of Object.entries(options))u.searchParams.set(k,v);if(q.has('dataBase'))u.searchParams.set('dataBase',base.href);return u.href;}
const view=new MaterialLoopView(el('frame'),i=>{selected=i;el('station').value=Math.floor(i/12);draw();});
function stop(){clearInterval(timer);timer=0;el('play').textContent='Play';}
function draw(){if(!out)return;const v=out.frames[Number(el('cut').value)],a=v.action;el('clock').textContent=v.cut+' / '+(out.frames.length-1);
 let text='Source charges prepared. The two compact modes share one negative stock and its external reference.';
 const h=r.hops[a.hop];
 if(a.kind==='swap'){const [x,y]=[out.graph.sites[a.a],out.graph.sites[a.b]];
  text=(x.station===y.station?'Local stock exchange':'Intercell stock exchange')+' · '+x.station+' port '+x.port+' ↔ '+y.station+' port '+y.port+'.';}
 if(a.kind==='report'){text='Journal relay '+(a.hop+1)+' · '+h.gateway.from+' → '+h.gateway.to+'. The source outcome and origin are retained.';}
 el('action').textContent=text;const g=Math.floor(selected/12),p=out.graph.sites[selected];
 el('local').textContent='Observer '+p.station+' · predicted charge in this station '+f(v.homes[g])+' · selected material port '+p.port+' has click probability '+f(v.occupancy[selected])+'.';
 const edge=a.kind==='swap'?[a.a,a.b]:a.kind==='report'?[12*a.hop+h.gateway.material_ports[0],12*(a.hop+1)+h.gateway.material_ports[1]]:null;
 view.active=edge;view.activeInk=a.kind==='report'?'#e8bb72':'#a1f6b1';view.read(v.occupancy,selected);
}
function metric(k,v){const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;div.append(dt,dd);el('reads').append(div);}
function routeOptions(route){return menu.filter(a=>a.route===route.id&&a.board===route.board);}
async function select(cfg){
 if(!cfg)throw Error('Unknown custody trial.');
 const nonce=++version;stop();c=cfg;r=dataset.routes.find(a=>a.id===c.route&&a.board===c.board);
 const group=routeOptions(r),ps=[...new Set(group.map(a=>a.protocol))],caps=group.filter(a=>a.protocol===c.protocol).map(a=>a.cap);
 el('route').value=r.board+'/'+r.id;el('protocol').replaceChildren(...ps.map(p=>new Option(labels[p],p)));el('protocol').value=c.protocol;
 el('cap').replaceChildren(...caps.map(v=>new Option(v,v)));el('cap').value=c.cap;
 out=custodyTrial(c,r,dataset,api,true);el('bench').hidden=false;
 el('board').textContent=c.board.toUpperCase()+' · '+r.hops.length+' surveyed hop'+(r.hops.length===1?'':'s');
 el('station').replaceChildren(...r.stations.map((s,i)=>new Option(s.offset+(i===r.stations.length-1&&r.central?' · Observer 0':''),i)));
 selected=12*(r.stations.length-1)+r.hops.at(-1).gateway.material_ports[1];el('station').value=r.stations.length-1;
 el('cut').max=out.frames.length-1;el('cut').value=el('cut').max;view.load(r,out.graph);draw();
 const a=out.reading;el('reads').replaceChildren();
 metric('Fully exposed native swaps',f(a.stock_swaps)+' total · '+a.intercell_swaps+' intercell');
 metric('Received source report',a.destination_has_source_receipt?'Yes · '+a.journal_handoffs+' enrolled handoffs':'No source report in this setting');
 metric('Local charge / compact returns',f(a.terminal_charge_hits)+' / '+f(a.code_hits)+' of '+f(c.shots));
 metric('Reference reunion',f(a.reference_reunion_hits)+' / '+f(c.shots));metric('Receiver exchange energy',f(a.terminal_energy)+' ['+a.energy_interval.map(f).join(', ')+']');
 el('scope').textContent=c.protocol==='report-only'?'Observer 0 receives the source’s shared fact while its own charge and energy detectors remain quiet.':c.protocol==='measured-code'?'The source retained a record of its logical mode. The receiving charge and the reunion with the reference are separate measurements.':'The reunion tests the identity of the transported two-mode stock. All local stock permutations and their native port endpoints are retained in the replay.';
 const jhost=el('journal');jhost.replaceChildren();
 if(!out.receipts.length)jhost.textContent='This preparation sends no journal report.';
 else{
  const table=document.createElement('table'),h=table.createTHead().insertRow();for(const title of ['New relay round','Receiving owner','Reporting owner','Archived service rank']){const th=document.createElement('th');th.textContent=title;h.append(th);}
  const b=table.createTBody();for(const q of out.receipts){const tr=b.insertRow();for(const t of [q.round,q.owner,q.supplier??'source',q.archiveRank??'—'])tr.insertCell().textContent=String(t);}jhost.append(table);
 }
 const other=group.find(x=>x.cap===6&&x.protocol===(r.central?(c.protocol==='report-only'?'both':'report-only'):(c.protocol==='replacement'?'stock':'replacement')));
 el('alternate').href=href('campaign-custody.html',{trial:other.id});el('share').href=href('campaign-custody.html',{trial:c.id});history.replaceState(null,'',el('share').href);
 el('command').textContent='node tools/custody-campaign.mjs --trial '+c.id+' --detail';
 const copy=new Uint8Array(await sha256(new TextEncoder().encode(JSON.stringify(a))));if(nonce!==version)return;
 const offset=menu.indexOf(c)*32;el('status').textContent=copy.every((x,i)=>x===digests[offset+i])?'The local material and journal replays match the campaign receipt.':'Local readings differ from the published receipt.';
}
el('settings').onsubmit=e=>e.preventDefault();el('settings').onchange=()=>{const [board,id]=el('route').value.split('/'),v=menu.filter(x=>x.board===board&&x.route===id),p=v.filter(x=>x.protocol===el('protocol').value);
 select(p.find(x=>x.cap===Number(el('cap').value))||p.at(-1)||v.find(x=>x.protocol==='stock'&&x.cap===6)).catch(e=>el('status').textContent=e.message);};
el('station').onchange=()=>{selected=12*Number(el('station').value);draw();};el('cut').oninput=()=>{stop();draw();};
el('play').onclick=()=>{if(timer){stop();return;}if(el('cut').value===el('cut').max)el('cut').value='0';el('play').textContent='Pause';draw();timer=setInterval(()=>{el('cut').value=Number(el('cut').value)+1;draw();if(el('cut').value===el('cut').max)stop();},125);};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
async function fetchAs(u,k){const p=await fetch(u);if(!p.ok)throw Error('Missing '+u.pathname);return p[k]();}
(async()=>{const [d,m,h,w]=await Promise.all([fetchAs(new URL('compact-custody-routes.json',base),'json'),fetchAs(new URL('compact-custody.json',base),'json'),fetchAs(new URL('custody-receipts.bin',base),'arrayBuffer'),fetchAs(new URL('engine/material-wave.wasm',import.meta.url),'arrayBuffer')]);
 dataset=d;manifest=m;digests=new Uint8Array(h);api=(await WebAssembly.instantiate(w)).instance.exports;menu=custodyMenu(d);
 if(digests.length!==menu.length*32)throw Error('Incomplete custody release.');
 for(const r of [...d.routes].sort((a,b)=>Number(b.central)-Number(a.central)))el('route').add(new Option(r.board.toUpperCase()+' · '+(r.central?'Observer 0 via '+r.hops.length+' hops':r.id),r.board+'/'+r.id));
 if(q.has('dataBase'))for(const a of document.querySelectorAll('header a[href]'))a.href=href(a.getAttribute('href'));
 await select(menu.find(c=>c.id===(q.get('trial')||m.examples.original)));
})().catch(e=>el('status').textContent=e.message);
