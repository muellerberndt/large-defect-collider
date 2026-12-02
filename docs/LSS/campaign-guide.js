import {guideTrial,guideMenu} from './guide-meter.js';
const el=id=>document.getElementById(id),base=new URL('./',location.href),cfgParams=new URLSearchParams(location.search);
const dataBase=new URL(cfgParams.get('dataBase')||'data/',base);
if(!dataBase.pathname.endsWith('/'))dataBase.pathname+='/';
let rings,words,fixtures,api,menu,cfg,patch,ring,out,timer,picked=0,generation=0,hashes,lookup,coords;
const n=x=>x==null?'Unresolved':Number(x).toLocaleString('en-US',{maximumFractionDigits:4});
function link(path,params={}){const u=new URL(path,base);for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);if(cfgParams.has('dataBase'))u.searchParams.set('dataBase',dataBase.href);return u.href;}
function metric(k,v){const g=document.createElement('div'),key=document.createElement('dt'),val=document.createElement('dd');key.textContent=k;val.textContent=v;g.append(key,val);el('readings').append(g);}
function surface(c){const {width:w,height:h}=c.getBoundingClientRect();if(!w||!h)return null;const scale=Math.min(2,devicePixelRatio);
 if(c.width!==Math.round(w*scale)||c.height!==Math.round(h*scale)){c.width=Math.round(w*scale);c.height=Math.round(h*scale);}
 const ctx=c.getContext('2d');ctx.setTransform(scale,0,0,scale,0,0);ctx.fillStyle='#030904';ctx.fillRect(0,0,w,h);return {ctx,w,h};}
function path(ctx,pts,ink,width=1){ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.stroke();}
function dot(ctx,x,y,r,ink){ctx.fillStyle=ink;ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill();}
function plot(){
 if(!out||el('experiment').hidden)return;
 const s=surface(el('frame'));if(!s)return;const {w,h,ctx}=s;
 const frame=out.frames[Number(el('tick').value)],raw=ring.ring_indices.map(i=>patch.positions[i]);
 const span=[0,1].map(j=>[Math.min(...raw.map(p=>p[j])),Math.max(...raw.map(p=>p[j]))]);
 const scale=Math.min((w-90)/(span[0][1]-span[0][0]),(h-92)/(span[1][1]-span[1][0]));
 coords=raw.map(([x,y])=>[w/2+scale*(x-(span[0][0]+span[0][1])/2),h/2-scale*(y-(span[1][0]+span[1][1])/2)]);
 for(let i=0;i<coords.length;i++)path(ctx,[coords[i],coords[(i+1)%coords.length]],'#426b4c',1.7);
 ctx.font='11px ui-monospace,monospace';ctx.textAlign='center';
 coords.forEach(([x,y],i)=>{
   const [right,left]=frame.ports[i];
   dot(ctx,x-3.8,y,2.6+12*Math.sqrt(right),'#95f4a7');dot(ctx,x+3.8,y,2.6+12*Math.sqrt(left),'#ddad74');
   if(i===picked){ctx.strokeStyle='#ecf9e9';ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(x,y,17.5,0,2*Math.PI);ctx.stroke();}
   ctx.fillStyle='#c8decd';ctx.fillText(i===0?'Source':String(i),x,y-21);
 });
 ctx.textAlign='start';el('clock').textContent=String(frame.tick);
 const [a,b]=frame.ports[picked];
 el('local').textContent='Observer '+patch.nodes[ring.ring_indices[picked]]+' · predicted forward / reverse click weights '+n(a)+' / '+n(b)+'. Green is the forward reader and amber the reverse. Select a station to inspect it.';
 const plot=surface(el('meters'));if(!plot)return;
 const cx=plot.ctx,x=k=>38+(k+Math.PI)/(2*Math.PI)*(plot.w-54),y=c=>18+(1-c)/2*(plot.h-43);
 path(cx,[[x(-Math.PI),y(0)],[x(Math.PI),y(0)]],'#3f644a');
 const pts=[];for(let i=0;i<=140;i++){const k=-Math.PI+i*Math.PI/70;pts.push([x(k),y(out.reading.fit_cos*Math.cos(k)+out.reading.fit_sin*Math.sin(k))]);}
 path(cx,pts,'#7bcf8d',1.7);
 for(const state of [...out.fit,out.held.filter(r=>r.t===1)])dot(cx,x(state.k),y(state.value),4,'#edbd74');
 cx.font='11px ui-monospace,monospace';cx.fillStyle='#9cb4a1';cx.fillText('−π',x(-Math.PI),plot.h-5);cx.fillText('0',x(0),plot.h-5);cx.fillText('+π',x(Math.PI)-18,plot.h-5);
 el('legend').textContent='Green · one-step return cosine fitted at two twists. Amber · measured one-step reader values. Four readings at fresh twist or elapsed-time settings test the fit.';
}
function makeTable(){
 const t=document.createElement('table'),hd=t.createTHead().insertRow(),body=t.createTBody();
 for(const label of ['Phase kick','Clocked forward / reverse counts','Signed velocity','Band prediction']){const c=document.createElement('th');c.textContent=label;hd.append(c);}
 for(const c of out.currents){const row=body.insertRow();for(const v of [n(c.delta),c.up+' / '+c.down,n(c.velocity),n(c.idealVelocity)])row.insertCell().textContent=v;}
 el('table').replaceChildren(t);
}
function stop(){clearInterval(timer);timer=null;el('play').textContent='Play';}
async function select(c){
 if(!c)return;stop();cfg=c;patch=fixtures.cases.find(x=>x.id===cfg.fixture);ring=rings.find(x=>x.id===cfg.fixture);
 out=guideTrial(cfg,ring,words,api,true);picked=0;
 const i=++generation,r=out.reading;el('fixture').value=String(cfg.fixture);el('port').value=String(cfg.port);el('sign').value=String(cfg.sign);
 el('word').value=cfg.word;el('rig').value=cfg.register;
 el('board').textContent=(cfg.board==='l202'?'Level 202':'Level 13')+' · '+ring.ring_indices.length+' native stations';
 el('readings').replaceChildren();
 el('rig-note').textContent=cfg.register==='weak'?'This comparison uses upper and lower weak charges as the two propagation directions. The original partner heralds the lower launch.':'This matched comparator drives a separate two-direction register. The original weak charge stays fixed.';
 metric('Fitted rest frequency / guide step',n(r.frequency_gap)+' ['+r.frequency_interval.map(n).join(', ')+']');
 metric('Weak charge flips',r.weak_charge_flips+' / '+cfg.shots);
 metric('Direction flips',r.direct_direction_flips+' / '+cfg.shots);
 metric('Clock-predicted direction-flip probability',r.spectral_direction_flip_interval.map(n).join(' – '));
 metric('Independent direction pointer',r.direction_flip_interval.map(n).join(' – '));
 metric('Held-out clock predictions',r.held_passes+' / '+r.held_trials);
 metric('Finite-kick guide inertia',n(r.velocity_inertia));metric('Band shape',r.band_shape);
 el('command').textContent='node tools/guide-campaign.mjs --trial '+cfg.id+' --detail';
 el('taglink').href=link('./',{board:cfg.board,id:cfg.fixture,observer:'receiver',stage:'delivery'});
 el('paired').href=link('campaign-guide.html',{trial:cfg.id.replace(/-(separate|weak)$/,'-'+(cfg.register==='weak'?'separate':'weak'))});
 el('share').href=link('campaign-guide.html',{trial:cfg.id});history.replaceState(null,'',el('share').href);
 el('experiment').hidden=false;makeTable();plot();
 if(!crypto.subtle){el('status').textContent='Executed locally · digest check requires a secure connection';return;}
 const actual=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(r))));
 if(i!==generation)return;
 const start=lookup.get(c.id)*32,bytes=new Uint8Array(hashes,start,32);
 el('status').textContent=actual.every((v,i)=>v===bytes[i])?'Local spectrum and current replay match the campaign receipt.':'The local readings differ from the campaign receipt.';
}
el('settings').onsubmit=e=>e.preventDefault();
el('settings').onchange=()=>select(menu.find(c=>String(c.fixture)===el('fixture').value&&c.register===el('rig').value&&String(c.port)===el('port').value&&String(c.sign)===el('sign').value&&c.word===el('word').value));
el('tick').oninput=()=>{stop();plot();};el('play').onclick=()=>{if(timer){stop();return;}if(el('tick').value==='18')el('tick').value=0;
 el('play').textContent='Pause';timer=setInterval(()=>{el('tick').value=Number(el('tick').value)+1;plot();if(el('tick').value==='18')stop();},260);};
el('frame').onclick=e=>{const box=e.currentTarget.getBoundingClientRect();let nearest=28**2;
 coords.forEach(([x,y],i)=>{const d=(x-e.clientX+box.left)**2+(y-e.clientY+box.top)**2;if(d<nearest){nearest=d;picked=i;}});plot();};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
new ResizeObserver(plot).observe(el('experiment'));
async function fetchAs(url,method){const r=await fetch(url);if(!r.ok)throw Error('Missing '+url.pathname);return r[method]();}
(async()=>{
 [rings,words,fixtures,hashes,api]=await Promise.all([
  ...['guide-rings.json','probe-port-words.json','probe-fixtures.json'].map(p=>fetchAs(new URL(p,dataBase),'json')),
  fetchAs(new URL('guide-receipts.bin',dataBase),'arrayBuffer'),fetchAs(new URL('engine/guide.wasm',base),'arrayBuffer').then(b=>WebAssembly.instantiate(b)).then(m=>m.instance.exports)]);
 menu=guideMenu(rings);lookup=new Map(menu.map((s,i)=>[s.id,i]));if(menu.length*32!==hashes.byteLength)throw Error('Guide release inputs differ.');
 for(const p of rings)el('fixture').add(new Option(p.board.toUpperCase()+' · '+p.id,p.id));
 for(let i=0;i<12;i++)el('port').add(new Option(String(i),i));
 for(const t of [...new Set(menu.map(s=>s.word))])el('word').add(new Option(t.replaceAll('_',' '),t));
 for(const a of document.querySelectorAll('header a[href]'))if(cfgParams.has('dataBase'))a.href=link(a.getAttribute('href'));
 const requested=cfgParams.get('trial')||'l202-4293383343-guide-p0-1-triple-weak';
 if(!lookup.has(requested))throw Error('Unknown guide trial.');
 await select(menu[lookup.get(requested)]);
})().catch(e=>el('status').textContent=e.message);
