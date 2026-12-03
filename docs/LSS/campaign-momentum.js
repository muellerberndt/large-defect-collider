import {dataDirectory} from './asset-directory.js';
import {momentumMenu,momentumTrial} from './recoil-spectrum.js';
import {sha256} from './digest.js';
const el=k=>document.getElementById(k),q=new URLSearchParams(location.search),site=new URL('./',location.href),base=dataDirectory(q.get('dataBase'));
if(!base.pathname.endsWith('/'))base.pathname+='/';
const format=new Intl.NumberFormat('en-US',{maximumFractionDigits:4}),f=n=>format.format(n);
let menu,report,digests,api,cfg,coords=[],nonce=0;
function link(o={}){const u=new URL('campaign-momentum.html',site);for(const [k,v] of Object.entries(o))u.searchParams.set(k,v);if(q.has('dataBase'))u.searchParams.set('dataBase',base.href);return u.href;}
function draw(){
 if(!cfg)return;const cv=el('frame'),w=cv.clientWidth,h=cv.clientHeight;if(w<=0||h<=0)return;
 const dp=Math.min(devicePixelRatio||1,2);cv.width=Math.round(dp*w);cv.height=Math.round(dp*h);
 const ctx=cv.getContext('2d');ctx.setTransform(dp,0,0,dp,0,0);ctx.fillStyle='#040a05';ctx.fillRect(0,0,w,h);
 const pts=report.readout_series[[cfg.fixture,cfg.n,cfg.instrument].join('/')];
 const ceiling=2.9,x=v=>38+(v+Math.PI)/(2*Math.PI)*(w-62),y=v=>h-32-(h-55)*v/ceiling;
 ctx.fillStyle='#15271b';ctx.fillRect(x(-Math.PI),y(2),x(Math.PI)-x(-Math.PI),y(1)-y(2));
 ctx.font='11px ui-monospace,monospace';ctx.fillStyle='#c5d8c8';ctx.fillText('1',13,y(1)+3);ctx.fillText('2',13,y(2)+3);ctx.fillText('−π',x(-Math.PI),h-10);ctx.fillText('0',x(0),h-10);ctx.fillText('π',x(Math.PI)-6,h-10);
 coords=[];for(const a of pts){
  const ink=a.interval[1]<1||a.interval[0]>2?'#e4b575':'#91e7a3';ctx.strokeStyle=ink;ctx.lineWidth=1.4;
  ctx.beginPath();ctx.moveTo(x(a.k),y(Math.min(ceiling,a.interval[1])));ctx.lineTo(x(a.k),y(Math.max(0,a.interval[0])));ctx.stroke();
  ctx.beginPath();ctx.arc(x(a.k),y(a.r),a.mode===cfg.mode?6:3,0,2*Math.PI);ctx.fillStyle=ink;ctx.fill();
  if(a.mode===cfg.mode){ctx.beginPath();ctx.arc(x(a.k),y(a.r),9,0,2*Math.PI);ctx.strokeStyle='#eeffef';ctx.stroke();}
  coords.push({x:x(a.k),y:y(a.r),mode:a.mode});
 }
}
el('frame').onclick=e=>{if(!coords.length)return;const b=e.currentTarget.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;
 const best=coords.reduce((z,p)=>(p.x-x)**2+(p.y-y)**2<(z.x-x)**2+(z.y-y)**2?p:z);el('mode').value=String(best.mode);change();};
function item(k,v){const d=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;d.append(dt,dd);el('reads').append(d);}
async function select(c){
 if(!c)throw Error('Unknown momentum comparison.');
 const stamp=++nonce;cfg=c;
 el('fixture').value=c.fixture;el('length').value=c.n;el('instrument').value=c.instrument;
 const group=menu.filter(x=>x.fixture===c.fixture&&x.n===c.n&&x.instrument===c.instrument);
 el('mode').replaceChildren(...group.map(x=>new Option(x.mode,x.mode)));el('mode').value=c.mode;
 const r=momentumTrial(c,api).reading;el('bench').hidden=false;draw();el('reads').replaceChildren();
 const iv=(v,a)=>f(v)+' ['+a.map(f).join(', ')+']';
 item('Translation mode and phase',r.translation_mode+' · '+f(r.measured_k)+' rad');item('Signed current',iv(r.current,r.current_interval));item('Kinetic frequency',iv(r.energy,r.energy_interval));
 item('Dimensionless ratio',iv(r.momentum_current_over_energy,r.ratio_interval));
 const m=r.compatible_rest_energy_interval;
 item('Compatible rest energy in apparatus units',m?(f(m[0])+' to '+(m[1]==null?'unbounded':f(m[1]))):'No nonnegative value');
 el('result').textContent=r.positive_relativistic_mass_excluded?'This combination of measured momentum, velocity and energy excludes every nonnegative relativistic rest energy at this mode.':
  c.instrument==='exchange'?'This setting individually admits a relativistic interpretation. The other measured modes test whether one mass works across the band.':'The inferred rest-energy interval contains the independently specified reference value.';
 const p=menu.find(a=>a.fixture===c.fixture&&a.n===c.n&&a.mode===c.mode&&a.instrument===(c.instrument==='exchange'?'dirac-heavy':'exchange'));
 el('paired').href=link({trial:p.id});el('share').href=link({trial:c.id});history.replaceState(null,'',el('share').href);
 el('command').textContent='node tools/momentum-campaign.mjs --trial '+c.id;
 const d=new Uint8Array(await sha256(new TextEncoder().encode(JSON.stringify(r))));if(nonce!==stamp)return;
 const offset=menu.indexOf(c)*32;el('status').textContent=d.every((v,i)=>v===digests[offset+i])?'Local phase, current and energy match the published receipt.':'Local readings differ from the published receipt.';
}
function change(){const g=menu.filter(c=>c.fixture===Number(el('fixture').value)&&c.n===Number(el('length').value)&&c.instrument===el('instrument').value);select(g.find(r=>r.mode===Number(el('mode').value))||g.find(r=>r.mode===1)).catch(e=>el('status').textContent=e.message);}
el('settings').onsubmit=e=>e.preventDefault();el('settings').onchange=change;new ResizeObserver(draw).observe(el('frame'));
async function read(url,k){const r=await fetch(url);if(!r.ok)throw Error('Missing '+url.pathname);return r[k]();}
(async()=>{const [route,m,d,w]=await Promise.all([read(new URL('colour-routes.json',base),'json'),read(new URL('momentum-campaign.json',base),'json'),read(new URL('momentum-receipts.bin',base),'arrayBuffer'),read(new URL('engine/exchange.wasm',import.meta.url),'arrayBuffer')]);
 menu=momentumMenu(route);report=m;digests=new Uint8Array(d);api=(await WebAssembly.instantiate(w)).instance.exports;
 if(menu.length*32!==digests.length)throw Error('Incomplete momentum release.');
 for(const r of route.routes.filter(r=>r.length===18))el('fixture').add(new Option(r.board.toUpperCase()+' · '+r.fixture,r.fixture));
 if(q.has('dataBase'))for(const a of document.querySelectorAll('header a[href]')){const u=new URL(a.href);u.searchParams.set('dataBase',base.href);a.href=u.href;}
 await select(menu.find(c=>c.id===(q.get('trial')||m.examples.rejected)));
})().catch(e=>el('status').textContent=e.message);
