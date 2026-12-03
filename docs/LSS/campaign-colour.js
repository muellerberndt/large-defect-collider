import {dataDirectory} from './asset-directory.js';
import {colourMenu,colourTrial} from './colour-exchange.js';
import {MaterialLoopView} from './material-loop-view.js';
import {sha256} from './digest.js';
const by=id=>document.getElementById(id),params=new URLSearchParams(location.search),site=new URL('./',location.href);
const base=dataDirectory(params.get('dataBase'));if(!base.pathname.endsWith('/'))base.pathname+='/';
const fmt=new Intl.NumberFormat('en-US',{maximumFractionDigits:5}),f=x=>fmt.format(x);
let menu,routes,original,api,manifest,digests,cfg,result,graph,selected=0,timer=0,version=0;
function link(p,q={}){const v=new URL(p,site);for(const [k,b] of Object.entries(q))v.searchParams.set(k,b);if(params.has('dataBase'))v.searchParams.set('dataBase',base.href);return v.href;}
const view=new MaterialLoopView(by('frame'),i=>{selected=i;by('port').value=String(i);showFrame();});
function stop(){clearInterval(timer);timer=0;by('play').textContent='Play';}
function plot(){
 if(!result||!cfg)return;const canvas=by('meters'),w=canvas.clientWidth,h=canvas.clientHeight;
 if(w<1||h<1)return;const dpr=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
 const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#040a05';ctx.fillRect(0,0,w,h);
 const strokes=[['compact','#9af5a7'],['freeCompact','#deb780']];
 const max=Math.max(.055,...result.frames.flatMap(a=>[a.compact,a.freeCompact]),result.reading.observed_adjacent_links[2]/cfg.shots,result.reading.independent_compact_clicks/cfg.shots);
 const x=t=>35+t/cfg.t*(w-58),y=p=>h-23-p/max*(h-43);
 ctx.font='10px ui-monospace,monospace';ctx.fillStyle='#a4b6a8';ctx.fillText(f(max),3,17);ctx.fillText('0',16,h-20);ctx.fillText('exposure',w-72,h-5);
 for(const [k,ink] of strokes){
  ctx.beginPath();ctx.strokeStyle=ink;ctx.lineWidth=k==='compact'?2.5:1.5;ctx.setLineDash(k==='compact'?[]:[5,4]);
  result.frames.forEach((a,i)=>i?ctx.lineTo(x(a.time),y(a[k])):ctx.moveTo(x(a.time),y(a[k])));ctx.stroke();
 }
 ctx.setLineDash([]);for(const [hits,ink,r] of [[result.reading.observed_adjacent_links[2],'#9af5a7',4.5],[result.reading.independent_compact_clicks,'#deb780',7.5]]){
  ctx.beginPath();ctx.arc(x(cfg.t),y(hits/cfg.shots),r,0,2*Math.PI);ctx.strokeStyle=ink;ctx.stroke();
 }
}
function showFrame(){if(!result)return;const cut=result.frames[Number(by('tick').value)],s=graph.sites[selected];if(!s||!cut)return;
 by('clock').textContent=f(cut.time);view.read(cut.port,selected);
 by('local').textContent='Observer '+s.station+', material port '+s.port+' · '+(s.slot==null?'internal contact':'gateway slot '+s.slot)+
 '. Predicted colour occupancy '+f(cut.port[selected])+'. Final pointer '+f(result.reading.observed_ports[selected])+' / '+f(cfg.shots)+'.';
}
function item(k,v){const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;div.append(dt,dd);by('readings').append(div);}
async function select(c){
 if(!c)throw Error('Unknown colour comparison.');
 const v=++version;stop();cfg=c;const route=routes.routes.find(r=>r.fixture===c.fixture&&r.length===c.n);
 graph={sites:route.sites,ring:c.n,edges:route.sites.map((_,i)=>[i,(i+1)%c.n])};
 for(const [k,a] of [['fixture',c.fixture],['flavor',c.flavor],['length',c.n],['prep',c.prep],['exposure',c.t]])by(k).value=String(a);
 result=colourTrial(c,api,true);
 by('port').replaceChildren(...route.sites.map((s,i)=>new Option(s.station+' ∕ '+s.port,i)));selected=Math.min(selected,c.n-1);by('port').value=String(selected);
 by('tick').max=result.frames.length-1;by('tick').value=by('tick').max;by('experiment').hidden=false;
 by('board').textContent=c.board.toUpperCase()+' · '+c.n+' material ports';
 view.load(original.rings.find(a=>a.id===c.fixture),graph);showFrame();plot();by('readings').replaceChildren();
 const m=result.reading,iv=a=>a.map(f).join(', ');
 item('Exchange energy from seam counters',f(m.observed_contact_energy)+' ['+iv(m.contact_interval)+']');
 item('Compact triple · native / independent free',f(m.observed_adjacent_links[2])+' / '+f(m.independent_compact_clicks)+' of '+f(c.shots));
 item('Colour at first occupied port · R / G / B',m.first_occupied_port_colours.map(f).join(' / '));
 if(m.clock_energy){item('Measured excitation frequency',f(m.clock_energy.energy)+' ['+iv(m.clock_energy.interval)+']');item('Sum of three separately measured frequencies',f(result.freeSum));item('Free minus native frequency',['[',iv(m.binding_interval),']'].join(''));}
 item('Full position probability distance',f(m.full_positional_total_variation));
 by('comparison').textContent=c.flavor==='singlet'?'The positional comparison uses every possible occupied triple. A frequency reading is available for the three distinct input modes.':'Exchanging two colours leaves this preparation symmetric. Both colour words start with the same distribution of occupied ports and the same single-port colour entropy.';
 by('legend').textContent='Solid green shows native exchange. Dashed amber shows the independent three-orbital comparison. The two circles are the terminal pointer readings. Overlapping lines have the same predicted compact-triple probability.';
 const opposite=menu.find(a=>a.fixture===c.fixture&&a.prep===c.prep&&a.n===c.n&&a.t===c.t&&a.flavor!==c.flavor);
 by('match').href=link('campaign-colour.html',{trial:opposite.id});by('tag').href=link('./',{board:c.board,id:c.fixture});
 by('share').href=link('campaign-colour.html',{trial:c.id});history.replaceState(null,'',by('share').href);
 by('command').textContent='node tools/colour-exchange.mjs --trial '+c.id+' --detail';
 const bytes=new Uint8Array(await sha256(new TextEncoder().encode(JSON.stringify(m))));
 if(v===version){const off=menu.indexOf(c)*32;by('status').textContent=bytes.every((k,i)=>k===digests[off+i])?'Local colour readings match the campaign receipt.':'Local readings differ from the campaign receipt.';}
}
by('settings').onsubmit=e=>e.preventDefault();by('settings').onchange=()=>select(menu.find(c=>c.fixture===Number(by('fixture').value)&&c.flavor===by('flavor').value&&c.prep===by('prep').value&&c.n===Number(by('length').value)&&c.t===Number(by('exposure').value))).catch(e=>by('status').textContent=e.message);
by('port').onchange=()=>{selected=Number(by('port').value);showFrame();};by('tick').oninput=()=>{stop();showFrame();};
by('play').onclick=()=>{if(timer){stop();return;}if(by('tick').value===by('tick').max)by('tick').value='0';showFrame();by('play').textContent='Pause';timer=setInterval(()=>{by('tick').value=String(Number(by('tick').value)+1);showFrame();if(by('tick').value===by('tick').max)stop();},180);};
new ResizeObserver(plot).observe(by('meters'));document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
async function fetchData(p,k='json'){const r=await fetch(p);if(!r.ok)throw Error('Missing '+p.pathname);return r[k]();}
(async()=>{const [a,b,c,d,e]=await Promise.all([fetchData(new URL('colour-routes.json',base)),fetchData(new URL('exchange-rings.json',base)),fetchData(new URL('colour-exchange.json',base)),fetchData(new URL('colour-exchange-receipts.bin',base),'arrayBuffer'),fetchData(new URL('engine/colour.wasm',import.meta.url),'arrayBuffer')]);
 routes=a;original=b;manifest=c;digests=new Uint8Array(d);api=(await WebAssembly.instantiate(e)).instance.exports;menu=colourMenu(a);
 if(digests.length!==32*menu.length)throw Error('Incomplete colour campaign release.');
 for(const r of b.rings)by('fixture').add(new Option(r.board.toUpperCase()+' · '+r.id,r.id));
 if(params.has('dataBase'))for(const a of document.querySelectorAll('header a[href]'))a.href=link(a.getAttribute('href'));
 await select(menu.find(x=>x.id===(params.get('trial')||manifest.examples.compact)));
})().catch(e=>by('status').textContent=e.message);
