import {dataDirectory} from './asset-directory.js';
import {sha256} from './digest.js';
import {exchangeMenu,exchangeTrial} from './exchange-lab.js';
import {MaterialLoopView} from './material-loop-view.js';
const el=id=>document.getElementById(id),query=new URLSearchParams(location.search);
const site=new URL('./',location.href),assets=dataDirectory(query.get('dataBase'));
if(!assets.pathname.endsWith('/'))assets.pathname+='/';
const fmt=new Intl.NumberFormat('en-US',{maximumFractionDigits:4}),n=v=>fmt.format(v);
let menu,ring,api,survey,summary,digests,cfg,res,selected=0,timer=0,request=0;
function link(path,options={}){const url=new URL(path,site);
 for(const [k,v] of Object.entries(options))url.searchParams.set(k,v);
 if(query.has('dataBase'))url.searchParams.set('dataBase',assets.href);return url.href;}
const view=new MaterialLoopView(el('frame'),i=>{selected=i;el('port').value=String(i);frame();});
function stop(){clearInterval(timer);timer=0;el('play').textContent='Play';}
function frame(){
 if(!res)return;
 const f=res.frames[Number(el('tick').value)],p=res.graph.sites[selected];
 if(!f||!p)return;
 el('clock').textContent=n(f.time);
 const clicks=res.reading.observed_port_hits[selected];
 el('local').textContent='Observer '+p.station+' · material port '+p.port+' · '+(p.slot==null?'internal contact':'gateway slot '+p.slot)+
 '. Predicted click probability at this cut '+n(f.occupancy[selected])+'. Final measured clicks '+n(clicks)+' / '+n(cfg.shots)+'.';
 view.read(f.occupancy,selected);
}
function metric(name,value){const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
 dt.textContent=name;dd.textContent=value;div.append(dt,dd);el('readings').append(div);}
function render(){
 const r=res.reading;
 el('board').textContent=cfg.board.toUpperCase()+' · '+r.ports+' ports';
 el('readings').replaceChildren();
 const interval=(v,i)=>n(v)+' ['+i.map(n).join(', ')+']';
 metric('Total charge recorded',r.fixed_charge_in_e+' e in '+n(r.observed_charge_totals[-r.fixed_charge_in_e])+' / '+n(cfg.shots)+' surveys');
 metric('Exchange energy',interval(r.observed_exchange_energy,r.exchange_energy_interval));
 metric('Net current around the loop',interval(r.measured_ring_current,r.current_interval));
 metric('Modes compatible with the translation read',r.translation_matching_modes.length?r.translation_matching_modes.join(', '):'No sharp mode fits both readings');
 if(r.neighbor_clicks!==null)metric('Two charges on a common open seam',n(r.neighbor_clicks)+' / '+n(cfg.shots));
 if(r.clock_pass!==null)metric('Independent clock comparison',r.clock_pass?'Both quadratures agree':'Outside interval');
 const read=summary.signed_kick_pairs.find(f=>f.fixture===cfg.fixture&&f.t===cfg.exposure);
 const pair=summary.pair_against_separated_reference.find(f=>f.fixture===cfg.fixture&&f.t===cfg.exposure);
 if(cfg.geometry==='ring'&&cfg.prep==='single'&&Math.abs(cfg.mode)===1){
  metric('Paired kick response · phase / current',interval(read.measured_inertia,read.interval));
  el('comparison').textContent='The −1 and +1 preparations have opposite translation records and opposite currents. The zero-mode preparation measures the rest frequency against the same exchange clock.';
 }else if(cfg.geometry==='ring'&&cfg.prep==='paired'&&cfg.mode===9){
  const sep=pair.free[0];metric('Two independent stocks minus the pair',interval(sep.separation_energy,sep.interval));
  el('comparison').textContent='The two independent stocks carry total translation mode 9. Each of the four tested momentum partitions gives a positive separation energy. The matched comparison shows two separated stocks on the same loop.';
 }else{
  el('comparison').textContent=cfg.geometry==='ring'?'The input and output use the same closed geometry and the same weak-charge axis.':'The added contacts are surveyed seams of the same echosahedrons, opened during the exposure. The closed-loop translation symmetry changes.';
 }
 const table=document.createElement('table'),head=table.createTHead().insertRow();
 for(const name of ['Material seam','Singlet clicks','Positive current','Negative current']){const th=document.createElement('th');th.textContent=name;head.append(th);}
 const body=table.createTBody();
 const lab=s=>s.station+' ∕ '+s.port;
 for(const [e,[a,b]] of res.graph.edges.entries()){
  const tr=body.insertRow();[lab(res.graph.sites[a])+' → '+lab(res.graph.sites[b]),res.energy[e].value,res.flux[e].pos,res.flux[e].neg].forEach(v=>tr.insertCell().textContent=typeof v==='number'?n(v):v);
 }
 el('table').replaceChildren(table);
}
async function choose(c){
 if(!c)throw Error('Unknown material exchange setting.');
 const epoch=++request;stop();cfg=c;ring=survey.rings.find(r=>r.id===c.fixture);
 for(const key of ['fixture','geometry','prep','exposure'])el(key).value=String(c[key]);
 const modes=menu.filter(x=>x.fixture===c.fixture&&x.geometry===c.geometry&&x.prep===c.prep&&x.exposure===c.exposure).map(x=>x.mode);
 el('mode').replaceChildren(...modes.map(m=>new Option(String(m),m)));el('mode').value=String(c.mode);
 res=exchangeTrial(c,ring,api,true);
 el('port').replaceChildren(...res.graph.sites.map((s,i)=>new Option(s.station+' ∕ '+s.port,i)));
 selected=Math.min(selected,res.graph.sites.length-1);el('port').value=String(selected);
 el('tick').max=String(res.frames.length-1);el('tick').value=el('tick').max;
 render();el('experiment').hidden=false;view.load(ring,res.graph);frame();
 const match=c.geometry!=='ring'?{...c,geometry:'ring'}:c.prep==='paired'?{...c,prep:'apart'}:c.prep==='single'?{...c,mode:c.mode===0?1:-c.mode}:{...c,prep:'paired'};
 const counterpart=menu.find(x=>x.fixture===match.fixture&&x.geometry===match.geometry&&x.prep===match.prep&&x.exposure===match.exposure&&x.mode===match.mode)||menu.find(x=>x.fixture===c.fixture&&x.prep==='single'&&x.geometry==='ring'&&x.mode===0&&x.exposure===c.exposure);
 el('counter').href=link('campaign-exchange.html',{trial:counterpart.id});el('tag').href=link('./',{board:c.board,id:c.fixture});
 el('share').href=link('campaign-exchange.html',{trial:c.id});history.replaceState(null,'',el('share').href);
 el('command').textContent='node tools/exchange-campaign.mjs --trial '+c.id+' --detail';
 const checksum=new Uint8Array(await sha256(new TextEncoder().encode(JSON.stringify(res.reading))));
 if(epoch!==request)return;
 const start=menu.indexOf(c)*32;
 el('status').textContent=checksum.every((v,i)=>v===digests[start+i])?'Local material-port readings match the published receipt.':'Local material-port readings differ from the receipt.';
}
el('settings').onsubmit=e=>e.preventDefault();
el('settings').onchange=()=>{
 const options=menu.filter(c=>['fixture','geometry','prep','exposure'].every(key=>String(c[key])===el(key).value));
 choose(options.find(c=>String(c.mode)===el('mode').value)||options.find(c=>c.mode===0)||options[0]).catch(e=>el('status').textContent=e.message);
};
el('port').onchange=()=>{selected=Number(el('port').value);frame();};el('tick').oninput=()=>{stop();frame();};
el('play').onclick=()=>{if(timer){stop();return;}if(el('tick').value===el('tick').max)el('tick').value='0';
 el('play').textContent='Pause';frame();timer=setInterval(()=>{el('tick').value=String(Number(el('tick').value)+1);frame();if(el('tick').value===el('tick').max)stop();},180);};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
async function load(url,kind){const r=await fetch(url);if(!r.ok)throw Error('Missing '+url.pathname);return r[kind]();}
(async()=>{
 const [a,b,c,d]=await Promise.all([load(new URL('exchange-rings.json',assets),'json'),load(new URL('exchange-campaign.json',assets),'json'),
  load(new URL('exchange-receipts.bin',assets),'arrayBuffer'),load(new URL('engine/exchange.wasm',import.meta.url),'arrayBuffer')]);
 survey=a;summary=b;digests=new Uint8Array(c);api=(await WebAssembly.instantiate(d)).instance.exports;menu=exchangeMenu(survey);
 if(digests.length!==32*menu.length)throw Error('Mismatched exchange campaign release.');
 for(const r of survey.rings)el('fixture').add(new Option(r.board.toUpperCase()+' · '+r.id,r.id));
 if(query.has('dataBase'))for(const a of document.querySelectorAll('header a[href]'))a.href=link(a.getAttribute('href'));
 await choose(menu.find(r=>r.id===(query.get('trial')||summary.examples.bound)));
})().catch(e=>el('status').textContent=e.message);
