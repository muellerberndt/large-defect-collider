import {dataDirectory} from './asset-directory.js';
import {recoilMenu,runBirthKick} from './birth-recoil.js';
import {MaterialLoopView} from './material-loop-view.js';
import {sha256} from './digest.js';
const el=id=>document.getElementById(id),query=new URLSearchParams(location.search);
const root=new URL('./',location.href),base=dataDirectory(query.get('dataBase'));
if(!base.pathname.endsWith('/'))base.pathname+='/';
const f=n=>new Intl.NumberFormat('en-US',{maximumFractionDigits:5}).format(n);
const range=(n,[a,b])=>f(n)+' ['+f(a)+', '+f(b)+']';
let packet,menu,api,receipts,configuration,result,timer,selected=0,revision=0;
const view=new MaterialLoopView(el('frame'),i=>{selected=i;draw();});
function href(path,args){
 const url=new URL(path,root);Object.entries(args).forEach(([k,v])=>url.searchParams.set(k,v));
 if(query.has('dataBase'))url.searchParams.set('dataBase',base.href);
 return url.href;
}
function row(label,text){
 const container=document.createElement('div'),term=document.createElement('dt'),value=document.createElement('dd');
 term.textContent=label;value.textContent=text;container.append(term,value);el('readings').append(container);
}
function stop(){clearInterval(timer);timer=null;el('play').textContent='Play';}
function draw(){
 if(!result)return;
 const frame=Number(el('cut').value),arm=Number(el('arm').value),mass=result.movies[arm][frame],site=result.graph.sites[selected];
 view.read(mass,selected);el('clock').textContent=f(configuration.dwell*frame/16);
 el('port').textContent='Observer '+site.station+' · material port '+site.port+' · predicted click probability '+f(mass[selected])+'.';
}
async function select(cfg){
 if(!cfg)throw Error('Unknown opposed impulse setting.');
 const token=++revision;stop();configuration=cfg;
 const source=packet.cases.find(c=>c.id===cfg.fixture);
 el('source').value=String(cfg.fixture);el('prep').value=cfg.prep;el('gate').value=cfg.gate;
 el('impulse').value=String(cfg.impulse).replace(/^0/,'');el('dwell').value=String(cfg.dwell).replace(/^0/,'');
 result=runBirthKick(cfg,source,packet,api,true);const r=result.reading;
 el('bench').hidden=false;el('board').textContent=cfg.board.toUpperCase()+' · '+result.graph.cells.length+' cells';
 view.load({stations:result.graph.cells,geometry:source.geometry},result.graph);
 selected=12*source.partner_cell+source.partner.gateway;view.active=[source.source.gateway,selected];
 view.activeInk='#d9b778';el('cut').value='16';draw();
 const [lo,hi]=r.arms;el('readings').replaceChildren();
 row('Measured negative / positive impulse',f(lo.phase)+' / '+f(hi.phase)+' radians');
 row('Negative / positive impulse current',f(lo.current)+' / '+f(hi.current));
 row('Change in native current',range(r.current_difference,r.current_difference_interval));
 row('Differential phase per unit of current',r.response_interval?range(r.differential_phase_per_current,r.response_interval):'Current change consistent with zero');
 row('Later receiving-cell counts',f(lo.receiver_cell_clicks)+' / '+f(hi.receiver_cell_clicks)+' of '+f(r.shots_per_register)+' each');
 row('Later change in receiving probability',range(r.later_receiver_difference,r.later_receiver_interval));
 el('share').href=href('campaign-birth-recoil.html',{trial:cfg.id});history.replaceState(null,'',el('share').href);
 el('weight').href=href('campaign-compact.html',{trial:[cfg.board,cfg.fixture,'birth',3,cfg.gate==='hold'?'external-cut':'open','birth-'+cfg.prep,4].join('-')});
 el('command').textContent='node tools/birth-recoil.mjs --trial '+cfg.id;
 const hash=new Uint8Array(await sha256(new TextEncoder().encode(JSON.stringify(r))));
 if(token===revision){const offset=menu.indexOf(cfg)*32;el('loading').textContent=hash.every((v,i)=>v===receipts[offset+i])?
  'Opposed-impulse measurements match the published receipt.':'A local measurement differs from the published receipt.';}
}
el('settings').onchange=()=>{
 const match=menu.find(c=>c.fixture===Number(el('source').value)&&c.prep===el('prep').value&&c.gate===el('gate').value&&
  c.impulse===Number(el('impulse').value)&&c.dwell===Number(el('dwell').value));
 select(match).catch(e=>el('loading').textContent=e.message);
};
el('settings').onsubmit=e=>e.preventDefault();el('arm').onchange=draw;el('cut').oninput=()=>{stop();draw();};
el('play').onclick=()=>{if(timer){stop();return;}if(el('cut').value==='16')el('cut').value='0';draw();el('play').textContent='Pause';
 timer=setInterval(()=>{el('cut').value=Number(el('cut').value)+1;draw();if(el('cut').value==='16')stop();},120);};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
async function read(u,type){const response=await fetch(u);if(!response.ok)throw Error('Missing '+u.pathname);return response[type]();}
(async()=>{
 const [p,w,b]=await Promise.all([read(new URL('compact-cells.json',base),'json'),read(new URL('engine/material-wave.wasm',import.meta.url),'arrayBuffer'),read(new URL('birth-recoil.bin',base),'arrayBuffer')]);
 packet=p;menu=recoilMenu(packet);api=(await WebAssembly.instantiate(w)).instance.exports;receipts=new Uint8Array(b);
 if(receipts.length!==32*menu.length)throw Error('Incomplete impulse journal.');
 for(const c of p.cases)el('source').add(new Option(c.board.toUpperCase()+' · '+c.id,c.id));
 if(query.has('dataBase'))for(const a of document.querySelectorAll('header a[href]'))a.href=href(a.getAttribute('href'),{});
 await select(menu.find(c=>c.id===(query.get('trial')||'l202-4293383343-birth-kick-singlet-open-0.4-0.25')));
})().catch(e=>el('loading').textContent=e.message);
