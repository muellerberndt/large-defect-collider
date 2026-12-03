import {mount} from './campaign-volume-engine.js';
import {pairTrial} from './campaign-volume-pair-core.js';
import {coincidenceTrial,oneCoincidence,preparations} from './campaign-volume-coincidence-core.js';
import {screenPlot,volumePlot} from './campaign-volume-plots.js';
import {sha256} from './digest.js';
const $=s=>document.getElementById(s),par=new URLSearchParams(location.search),fmt=new Intl.NumberFormat('en-US'),n=v=>Number(v).toFixed(3),band=v=>'['+v.map(n).join(', ')+']';
const labels={idle:'Idle · X/X',weak:'One native turn · X/X',quarter:'Three turns · X/X',strong:'Six turns · X/X',copied:'Durable local Z copy · X/X',idleZ:'Idle · Z/Z',strongZ:'Six turns · Z/Z',copiedZ:'Durable local Z copy · Z/Z'};
let models,targets,routes,wm,registry,model,prior,trial,variant,mode,ordinal,cut,shot,yaw=.4,timer,shown;
const field=(id,key,value)=>{const group=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=key;dd.textContent=value;group.append(dt,dd);$(id).append(group);};
const row=(id,val)=>{const r=document.createElement('tr');for(const x of val){const td=document.createElement('td');td.textContent=x;r.append(td);}$(id).tBodies[0].append(r);};
function paint(){if(!prior||!shot)return;
 const f=prior.frames[0].arms[0],w=f.records.filter(r=>r.id==='A2'||r.id==='A3').map(r=>({...r,trigger:trial.wait-1,arrival:trial.wait+r.relay.length-1}));
 screenPlot($('screen'),model,{mode:'paired',frame:{sources:f.sources.filter((_,i)=>shot.emit[i]),records:w},cut,station:model.aperture.center_index});
 volumePlot($('sky'),{mode:'paired',yaw,pitch:.32,pair:{sources:f.sources,showSources:false,result:f.fit}});
}
function update(){
 if(!trial)return;ordinal=Number($('shot').value);mode=$('mode').value;shot=oneCoincidence(trial,mode,ordinal,wm,model);$('cut').max=trial.centralRound;cut=Number($('cut').value);
 $('cutout').textContent=cut+' / '+trial.centralRound;const done=cut>=trial.centralRound,r=trial.results[mode].reading;
 $('meter').replaceChildren();$('stock').replaceChildren();$('journal').tBodies[0].replaceChildren();$('summary').tBodies[0].replaceChildren();
 field('meter','Current exposure',done?'Near '+shot.click[0]+' · far '+shot.click[1]+' · coincidence '+(shot.click[0]*shot.click[1]):'Window reports in flight');
 field('meter','Completed ensemble · coincident clicks',Math.round(r.joint*trial.shots)+' / '+fmt.format(trial.shots));
 field('meter','Normalized coincidence g⁽²⁾',n(r.g2)+' '+band(r.g2Bounds));
 field('meter','Parked windows after changing the two range assignments',trial.spatial.alternativeSingles.map(n).join(' / ')+' · six-turn control');
 field('stock','Native endpoint addresses',trial.source.map(i=>fmt.format(i)).join(' / '));
 field('stock','Independently compared local sign product',n(r.directSignProduct));
 field('stock','Inferred from optical window records',n(r.inferredSignProduct)+' '+band(r.inferredBounds));
 field('stock','Current local comparison at Observer 0',done?'Sign product '+(shot.emit[0]===shot.emit[1]?'+1':'−1'):'Waiting for both local gate reports');
 shown=shot.rows.filter(q=>q.round<=cut);
 for(const q of shown)row('journal',[q.round,fmt.format(q.observer),q.read,q.signProduct!=null?'sign product '+q.signProduct+' · coincidence '+q.coincidence:q.shutter!=null?'click '+q.bit+' · gate '+q.shutter:String(q.bit)]);
 for(const [m,o] of Object.entries(trial.results)){const z=o.reading;row('summary',[labels[m],...z.targets.map(n),n(z.joint),n(z.g2),band(z.inferredBounds)]);}
 const u=new URL(location.href);u.search='';if(par.has('dataBase'))u.searchParams.set('dataBase',par.get('dataBase'));for(const [a,b] of Object.entries({board:model.name,variant,mode,shot:ordinal,cut}))u.searchParams.set(a,b);
 history.replaceState(null,'',u);$('permalink').href=u;$('cmd').textContent='node tools/volume-coincidence.mjs --board '+model.name+' --variant '+variant+' --mode '+mode+' --shot '+ordinal;paint();
}
function stop(){clearInterval(timer);timer=null;$('play').textContent='Play receipt';}
function configure(){stop();const b=$('board').value;const max=b==='l202'?15:7;$('variant').max=max;const v=Number($('variant').value);if(!Number.isInteger(v)||v<0||v>max)throw Error('Select a registered variant from zero to '+max);
 if(!trial||b!==model.name||v!==variant){model=models[b];variant=v;prior=pairTrial(model,targets[b],routes[b],variant,wm);trial=coincidenceTrial(b,targets[b],routes[b],prior,variant,wm);}
 $('patch').textContent='Window receivers '+trial.windows.map(w=>fmt.format(w.station)).join(' / ');$('status').textContent='Acquired the native weak gates and located both spatial windows in the registered chart.';$('play').disabled=false;
 $('counts').textContent=registry.configurations+' registered configurations · '+fmt.format(registry.exposures)+' target and calibration exposures · '+registry.independentEndpointAgreements+' direct local and inferred pair comparisons passed.';update();}
function failure(e){$('status').textContent=e.message;}
$('config').onsubmit=e=>{e.preventDefault();try{configure();}catch(e){failure(e);}};$('board').onchange=()=>{try{if($('board').value==='l13'&&Number($('variant').value)>7)$('variant').value=7;configure();}catch(e){failure(e);}};
for(const id of ['shot','cut','mode'])$(id).oninput=()=>{stop();try{update();}catch(e){failure(e);}};
$('orbit').onclick=()=>{yaw+=.48;paint();};$('play').onclick=()=>{if(timer){stop();return;}if(cut>=trial.centralRound)$('cut').value=0;update();$('play').textContent='Pause';
 timer=setInterval(()=>{if(cut>=trial.centralRound){stop();return;}$('cut').value=cut+1;update();},280);};
$('download').onclick=()=>{if(!trial)return;const result={board:model.name,variant,mode,ordinal,cut,currentAcquired:shown,completedEnsemble:trial.results[mode],windowCalibration:trial.axes,pairedReferenceShutters:trial.independentReference,spatialReadings:trial.spatial,gatewayReceipts:routes[model.name]};
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));a.href=url;a.download=model.name+'-'+mode+'-coincidence.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),500);};
new ResizeObserver(paint).observe($('sky'));document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
async function load(url){const x=await fetch(url);if(!x.ok)throw Error('Missing '+url.pathname);return x.arrayBuffer();}
async function check(bytes,h){const v=Array.from(new Uint8Array(await sha256(bytes)),x=>x.toString(16).padStart(2,'0')).join('');if(v!==h)throw Error('A coincidence source differs from the registered preparation');}
async function init(){
 const base=window.catalogueDataBase??new URL('data/',import.meta.url),file=n=>new URL(n,base),asset=n=>new URL(n,import.meta.url);
 const [data,t,r,a,p,w,c,pc,engine]=await Promise.all([file('volume-coincidence.json'),file('volume-marker-native.json'),file('volume-pair-routes.json'),file('volume-apertures.json'),file('volume-pair.json'),asset('engine/aperture-pointer.wasm'),asset('campaign-volume-coincidence-core.js'),asset('campaign-volume-pair-core.js'),asset('campaign-volume-engine.js')].map(load));
 const parse=d=>JSON.parse(new TextDecoder().decode(d));registry=parse(data);const chart=parse(p);
 await Promise.all([[t,'target'],[r,'routes'],[a,'aperture'],[w,'kernel'],[c,'reader'],[p,'chart']].map(([v,k])=>check(v,registry.inputs[k])));
 await Promise.all([check(pc,chart.inputs.reader),check(engine,chart.inputs.original)]);
 models=Object.fromEntries(Object.entries(parse(a).boards).map(([n,b])=>[n,mount(n,b)]));targets=parse(t).boards;routes=parse(r).boards;wm=(await WebAssembly.instantiate(w)).instance.exports;
 for(const [k,name] of Object.entries(labels))$('mode').append(new Option(name,k));$('mode').value=Object.hasOwn(preparations,par.get('mode'))?par.get('mode'):'strong';
 $('board').value=par.get('board')==='l13'?'l13':'l202';$('variant').value=par.get('variant')??0;$('shot').value=par.get('shot')??1;$('cut').value=par.get('cut')??40;
 if(par.has('dataBase'))for(const a of document.querySelectorAll('a[href]'))if(new URL(a.href).origin===location.origin){const u=new URL(a.href);u.searchParams.set('dataBase',par.get('dataBase'));a.href=u;}configure();
}
init().catch(failure);
