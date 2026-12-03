import {dataDirectory} from './asset-directory.js';
import {captureMenu,captureTrial} from './capture-lab.js';
import {MaterialLoopView} from './material-loop-view.js';
import {sha256} from './digest.js';
const el=id=>document.getElementById(id),params=new URLSearchParams(location.search),root=new URL('./',location.href);
const base=dataDirectory(params.get('dataBase'));if(!base.pathname.endsWith('/'))base.pathname+='/';
const ff=new Intl.NumberFormat('en-US',{maximumFractionDigits:5}),f=x=>ff.format(x);
let menu,survey,api,kernel,receipts,cfg,ring,out,choice=0,waiting=0,version=0;
function link(route,opts={}){const url=new URL(route,root);for(const [k,v] of Object.entries(opts))url.searchParams.set(k,v);if(params.has('dataBase'))url.searchParams.set('dataBase',base.href);return url.href;}
const view=new MaterialLoopView(el('frame'),p=>{choice=p;el('port').value=String(p);paint();});
function stop(){clearInterval(waiting);waiting=0;el('play').textContent='Play';}
function paint(){
 const record=out?.frames[Number(el('tick').value)];if(!record)return;
 const s=ring.sites[choice],cut=record.operation??('exposure '+f(record.time));
 el('clock').textContent=cut;el('local').textContent='Observer '+s.station+' · material port '+s.port+' · predicted charge click '+f(record.occupancy[choice])+'.';
 view.read(record.occupancy,choice);
}
function plots(){
 if(!out)return;const canvas=el('meters'),w=canvas.clientWidth,h=canvas.clientHeight;if(w<=0||h<=0)return;
 const dp=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(dp*w);canvas.height=Math.round(dp*h);
 const ctx=canvas.getContext('2d');ctx.setTransform(dp,0,0,dp,0,0);ctx.fillStyle='#040a06';ctx.fillRect(0,0,w,h);
 const peak=Math.max(.05,...out.frames.flatMap(v=>[v.adjacent,v.bound,v.drive]));
 const x=i=>42+i/(out.frames.length-1)*(w-68),y=v=>h-26-(h-50)*v/peak;
 for(const [key,colour,dash] of [['adjacent','#9eedab',[]],['bound','#e3b67b',[4,2]],['drive','#88b8dd',[2,4]]]){
  ctx.beginPath();ctx.strokeStyle=colour;ctx.lineWidth=key==='adjacent'?2.3:1.8;ctx.setLineDash(dash);
  out.frames.forEach((r,i)=>i?ctx.lineTo(x(i),y(r[key])):ctx.moveTo(x(i),y(r[key])));ctx.stroke();
 }
 ctx.setLineDash([]);ctx.fillStyle='#b4c7b9';ctx.font='11px ui-monospace,monospace';ctx.fillText(f(peak),3,19);ctx.fillText('0',20,h-22);ctx.fillText('read',w-46,h-5);
}
function m(k,v){const d=document.createElement('div'),name=document.createElement('dt'),value=document.createElement('dd');name.textContent=k;value.textContent=v;d.append(name,value);el('readings').append(d);}
async function choose(c){
 if(!c)throw Error('Unknown capture setting.');
 const token=++version;stop();cfg=c;ring=survey.rings.find(r=>r.id===cfg.fixture);
 for(const key of ['fixture','source','exposure','kick','sensor','stored'])el(key).value=String(c[key]);
 out=captureTrial(c,ring,kernel,api,true);el('experiment').hidden=false;
 el('board').textContent=c.board.toUpperCase()+' · 18 ports';
 const graph={sites:ring.sites,edges:ring.sites.map((_,i)=>[i,(i+1)%ring.sites.length]),ring:ring.sites.length};
 view.load(ring,graph);el('tick').max=out.frames.length-1;el('tick').value=el('tick').max;
 el('port').replaceChildren(...ring.sites.map((s,i)=>new Option(s.station+' ∕ '+s.port,i)));el('port').value=String(choice);paint();plots();
 const r=out.reading;el('readings').replaceChildren();
 const counts=v=>f(v)+' / '+f(c.shots);
 m('Adjacent arrivals before the applied contact',counts(r.primary_adjacent_before));
 m('Bound-mode returns after the contact',counts(r.bound_return));
 m('Weight changes on the joint reader',counts(r.changed_weight_joint));
 m('Storage / independent downstream high counts',f(r.storage_high)+' / '+f(r.secondary_receiver_high));
 m('Delivered work per preparation',f(r.work_delta)+' exchange units');
 m('Exchange energy before / after the work contact',f(r.initial_contact_energy)+' / '+f(r.final_contact_energy));
 m('Energy balance residual',f(r.combined_energy_residual)+' ± '+f(r.combined_half_width));
 m('Weight bit entropy',f(r.weight_bit_entropy)+' bits');
 el('conditional').textContent='Joint preparations in the order empty/unbound, empty/bound, loaded/unbound, loaded/bound: '+r.joint_storage_bound.map(f).join(' · ')+'.';
 const reverse=menu.find(x=>x.fixture===c.fixture&&x.source===(c.source==='bound-pi'?'d2-pi':c.source==='d2-pi'?'bound-pi':c.source)&&x.exposure===c.exposure&&x.kick===c.kick&&x.sensor===c.sensor&&x.stored!==c.stored);
 el('inverse').href=link('campaign-capture.html',{trial:reverse.id});el('share').href=link('campaign-capture.html',{trial:c.id});history.replaceState(null,'',el('share').href);
 el('command').textContent='node tools/capture-campaign.mjs --trial '+c.id+' --detail';
 const digest=new Uint8Array(await sha256(new TextEncoder().encode(JSON.stringify(r))));
 if(token!==version)return;const offset=menu.indexOf(c)*32;
 el('status').textContent=digest.every((v,i)=>v===receipts[offset+i])?'Local capture and work readings match the published receipt.':'Local readings differ from the published receipt.';
}
el('settings').onsubmit=e=>e.preventDefault();el('settings').onchange=()=>choose(menu.find(x=>['fixture','source','exposure','kick','sensor','stored'].every(k=>String(x[k])===el(k).value))).catch(e=>el('status').textContent=e.message);
el('port').onchange=()=>{choice=Number(el('port').value);paint();};el('tick').oninput=()=>{stop();paint();};
el('play').onclick=()=>{if(waiting){stop();return;}if(el('tick').value===el('tick').max)el('tick').value='0';el('play').textContent='Pause';paint();waiting=setInterval(()=>{el('tick').value=Number(el('tick').value)+1;paint();if(el('tick').value===el('tick').max)stop();},180);};
new ResizeObserver(plots).observe(el('meters'));document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
async function get(p,as){const r=await fetch(p);if(!r.ok)throw Error('Missing '+p.pathname);return r[as]();}
(async()=>{const [s,k,r,w]=await Promise.all([get(new URL('exchange-rings.json',base),'json'),get(new URL('capture-kernel.json',base),'json'),
 get(new URL('capture-receipts.bin',base),'arrayBuffer'),get(new URL('engine/exchange.wasm',import.meta.url),'arrayBuffer')]);
 survey=s;kernel=k;receipts=new Uint8Array(r);api=(await WebAssembly.instantiate(w)).instance.exports;menu=captureMenu(survey);
 if(menu.length*32!==receipts.length)throw Error('Incomplete capture campaign release.');
 for(const r of survey.rings)el('fixture').add(new Option(r.board.toUpperCase()+' · '+r.id,r.id));
 if(params.has('dataBase'))for(const a of document.querySelectorAll('header a[href]'))a.href=link(a.getAttribute('href'));
 await choose(menu.find(c=>c.id===(params.get('trial')||'l202-4293383343-capture-d2-pi-4-hold-current-full-0')));
})().catch(e=>el('status').textContent=e.message);
