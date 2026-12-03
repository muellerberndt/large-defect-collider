import {mount} from './campaign-volume-engine.js';
import {screenPlot,volumePlot} from './campaign-volume-plots.js';
import {pairTrial} from './campaign-volume-pair-core.js';
import {sha256} from './digest.js';

const $=s=>document.getElementById(s),params=new URLSearchParams(location.search),fmt=new Intl.NumberFormat('en-US'),n=(v,p=3)=>Number(v).toFixed(p);
const interval=(v,p=3)=>'['+v.map(d=>n(d,p)).join(', ')+']';
let models,targets,routes,kernel,release,model,trial,variant,epoch,arm,frame,chosen,visible,acquired,cut,fit,mirrorOn,modeArms,clock,yaw=.43,pitch=.32,last;
function field(id,k,v){const d=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;d.append(dt,dd);$(id).append(d);}
function row(cells){const r=document.createElement('tr');for(const c of cells){const td=document.createElement('td');td.textContent=c;r.append(td);}$('records').tBodies[0].append(r);}
function paint(){if(!frame)return;
  screenPlot($('screen'),model,{mode:'paired',frame:{...chosen,records:visible},cut,station:model.aperture.center_index});
  volumePlot($('sky'),{mode:'paired',yaw,pitch,pair:{sources:chosen.sources,showSources:$('truth').checked,result:fit,
    discriminated:!!fit&&epoch===2&&!mirrorOn&&acquired.some(r=>r.id==='Q')&&frame.distinguishing.at(-1).distinguishes}});
}
function update(){
  if(!trial)return;
  arm=Number($('arm').value);epoch=Number($('epoch').value);frame=trial.frames[epoch];
  $('mirror-control').hidden=epoch!==2;mirrorOn=epoch===2&&$('mirror').checked;$('tilt-control').hidden=!mirrorOn;
  modeArms=mirrorOn?trial.mirror.arms:frame.arms;chosen=modeArms[arm];
  $('cut').max=frame.end;cut=Number($('cut').value);
  visible=chosen.records.filter(r=>(!r.id.includes('·')||$('second').checked)&&(r.id!=='Q'||$('quadrupole').checked||mirrorOn)&&(r.id!=='Q′'||$('tilt').checked));
  acquired=visible.filter(r=>r.arrival<=cut);
  const needed=visible.filter(r=>!r.id.startsWith('Q'));
  fit=needed.every(r=>r.arrival<=cut)?(mirrorOn?chosen.baseline:$('second').checked?chosen.fit:chosen.baseline):null;
  const tilted=mirrorOn&&!!fit&&acquired.some(r=>r.id==='Q′')&&acquired.some(r=>r.id==='Q');
  if(tilted){const plane=chosen.fit;fit={...fit,status:'unordered source pair recovered in surveyed plane',solutions:plane.estimated.map(d=>({direction:d,halfAngle:plane.halfAngle,range:chosen.baseline.near})),plane};}
  $('etime').textContent=epoch+' / 4';$('rtime').textContent=cut+' / '+frame.end;
  $('positions').replaceChildren();$('comparison').replaceChildren();$('records').tBodies[0].replaceChildren();
  field('positions','Local journals received',acquired.length+' / '+visible.length);
  field('positions','Fit from returned data',fit?.status??'Waiting for native receipts');
  if(fit)for(const [label,r] of [['Near',fit.near],['Far',fit.far]]){
    field('positions',label+' range',n(r.value)+' '+interval(r.bounds)+' guide units');
  }
  if(fit?.solutions)for(const [i,v] of fit.solutions.entries()){
    field('positions',(fit.plane?'Ray '+(i+1):i?'Far':'Near')+' direction',v.direction.map(x=>n(x,2)).join(', ')+' · cone ≤ '+n(v.halfAngle,1)+'°');
  }
  if(fit)field('positions','Held and consistency checks',fit.checks.filter(c=>c.passed).length+' / '+fit.checks.length);
  if(fit?.plane)field('positions','Transverse axis azimuth',n(fit.plane.azimuth,2)+'° ± '+n(fit.plane.halfAngle,2)+'° · modulo 180°');
  $('scope').textContent=mirrorOn?'The standard transverse ruler sees identical reflected skies. The 45° ruler supplies the off-diagonal angular product. The measured axis locates an unordered pair in the registered 60° cone.':epoch===2?'When both sources occupy the same radial shell, the second angular harmonic vanishes on the calibrated guide. The range pair loses its separate angular assignments.':fit?.solutions?
    'The contours bound the two bearing directions. The colored segments give their radial intervals. The guide is ten units long.':
    'The ordinary angular survey receives the same count histories when the two depths exchange bearings.';
  const same=acquired.filter(r=>(mirrorOn?trial.mirror.common:frame.common).includes(r.id));
  field('comparison','Identical count streams and timings',same.length+' / '+acquired.length+' returned reader channels');
  const candidates=mirrorOn?[{reader:'Q′',distinguishes:trial.mirror.separated}]:frame.distinguishing;
  const distinct=candidates.filter(r=>acquired.some(s=>s.id===r.reader)&&r.distinguishes);
  field('comparison','Separating detector intervals',distinct.length?distinct.map(d=>d.reader).join(', '):'None returned');
  const intervalRow=trial.speedIntervals.find(r=>r.arm===arm&&r.frames[1]===epoch);
  if(fit?.solutions&&intervalRow)field('comparison','Near range change · epochs '+intervalRow.frames.join('–'),interval(intervalRow.orderedRangeRates[0].bounds)+' guide units / epoch');
  $('contrast').textContent=mirrorOn?'These preparations lie on transverse axes at +45° and −45°. They give identical returned detector words even at the first transverse ruler. Activating the separately surveyed tilted ruler distinguishes them.':epoch===2?'The prepared skies have distinct two-source orientations and the same radial and dipole projections. The optional transverse pair reader separates this nominated pair of skies. Unique continuous tracking through this frame requires another distinguishing record.':
    'Both arms use the same two tagged native mounts and the same relay schedule. Independent gain and lamp surveys calibrate both harmonics. A range-weighted angular channel distinguishes which ray occupies the near shell.';
  for(const r of visible){
    const i=chosen.records.indexOf(r),v=modeArms.map(a=>a.records[i]);
    row([r.id,fmt.format(model.nodes[r.station].offset),r.arrival+' · '+(r.ingress==='self'?'local':'slot '+r.ingress),...v.map(x=>x.arrival<=cut?fmt.format(x.count):'In transit'),fmt.format(r.shots)]);
  }
  const u=new URL(location.href);u.search='';
  if(params.has('dataBase'))u.searchParams.set('dataBase',params.get('dataBase'));
  for(const [k,v] of Object.entries({board:model.name,variant,epoch,arm,cut,second:+$('second').checked,quadrupole:+$('quadrupole').checked,truth:+$('truth').checked,mirror:+mirrorOn,tilt:+$('tilt').checked}))u.searchParams.set(k,v);
  history.replaceState(null,'',u);$('link').href=u;
  $('cmd').textContent='node tools/volume-pair.mjs --board '+model.name+' --variant '+variant+' --frame '+epoch;
  paint();
}
function stop(){clearInterval(clock);clock=null;$('play').textContent='Play epochs';}
function configure(){
  stop();const k=$('board').value,v=Number($('variant').value);
  if(!trial||model.name!==k||variant!==v){model=models[k];trial=pairTrial(model,targets[k],routes[k],v,kernel);variant=v;}
  $('source').textContent=model.nodes.length+' stations';$('status').textContent='Mounted the two source heads at native observers '+trial.launchOffsets.map(x=>fmt.format(x)).join(' and ')+'.';
  $('counts').textContent=release.configurations+' configurations · '+fmt.format(release.exposures)+' pointer exposures. '+fmt.format(release.bearingsAndRangesCovered)+' / '+fmt.format(release.assignedBearings)+' reconstructed bearings and ranges covered their independent preparations.';
  $('play').disabled=false;update();
}
function fail(e){$('status').textContent=e.message;}
$('config').onsubmit=e=>{e.preventDefault();try{configure();}catch(e){fail(e);}};
$('board').onchange=()=>{try{configure();}catch(e){fail(e);}};
for(const id of ['arm','epoch','cut','second','quadrupole','mirror','tilt','truth'])$(id).oninput=()=>{stop();update();};
$('play').onclick=()=>{if(clock){stop();return;}if(Number($('epoch').value)===4)$('epoch').value=0;$('cut').value=frame.end;update();$('play').textContent='Pause';
  clock=setInterval(()=>{if(Number($('epoch').value)===4){stop();return;}$('epoch').value=Number($('epoch').value)+1;update();},750);};
$('download').onclick=()=>{
  if(!trial)return;const sets=modeArms.map(a=>a.records.filter(r=>visible.some(v=>v.id===r.id)&&r.arrival<=cut));
  const reading={board:model.name,variant,epoch,arm,cut,returnedArmJournals:sets,fit,
    calibratedGains:trial.calibrations,angularSurveys:[trial.firstOrderSurvey,trial.secondOrderSurvey],
    transverseSurvey:trial.quadrupoleSurveys,tiltedSurvey:mirrorOn?trial.mirror.tiltedStandards:null,transverseTensors:mirrorOn?trial.mirror.tensorSurvey:null,nativeRouteReceipts:routes[model.name]};
  if($('truth').checked)reading.preparation=chosen.sources;
  const u=URL.createObjectURL(new Blob([JSON.stringify(reading,null,2)],{type:'application/json'})),a=document.createElement('a');
  a.href=u;a.download=model.name+'-volume-pair-'+variant+'-'+epoch+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),500);
};
$('orbit').onclick=()=>{yaw=.43;pitch=.32;paint();};
const sky=$('sky');sky.style.touchAction='none';
sky.onpointerdown=e=>{last=[e.clientX,e.clientY];sky.setPointerCapture(e.pointerId);};
sky.onpointermove=e=>{if(!last)return;yaw+=(e.clientX-last[0])*.012;pitch=Math.max(-1.5,Math.min(1.5,pitch+(e.clientY-last[1])*.012));last=[e.clientX,e.clientY];paint();};
sky.onpointerup=sky.onpointercancel=()=>{last=null;};
sky.onkeydown=e=>{if(!e.key.startsWith('Arrow'))return;e.preventDefault();yaw+=(e.key==='ArrowRight'?.18:e.key==='ArrowLeft'?-.18:0);pitch=Math.max(-1.5,Math.min(1.5,pitch+(e.key==='ArrowDown'?.16:e.key==='ArrowUp'?-.16:0)));paint();};
new ResizeObserver(paint).observe(sky);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
async function load(url){const r=await fetch(url);if(!r.ok)throw Error('Could not load '+url.pathname);return r.arrayBuffer();}
async function check(b,h){const sum=Array.from(new Uint8Array(await sha256(b)),v=>v.toString(16).padStart(2,'0')).join('');if(sum!==h)throw Error('The paired-volume asset differs from its registered inputs');}
async function init(){
  const base=window.catalogueDataBase??new URL('data/',import.meta.url);
  const [a,t,c,rr,w,reader,orig]=await Promise.all([...['volume-apertures.json','volume-marker-native.json','volume-pair.json','volume-pair-routes.json'].map(v=>new URL(v,base)),
    ...['engine/aperture-pointer.wasm','campaign-volume-pair-core.js','campaign-volume-engine.js'].map(v=>new URL(v,import.meta.url))].map(load));
  const parse=b=>JSON.parse(new TextDecoder().decode(b));release=parse(c);
  await Promise.all([[a,'aperture'],[t,'target'],[w,'kernel'],[reader,'reader'],[orig,'original'],[rr,'routes']].map(([d,n])=>check(d,release.inputs[n])));
  models=Object.fromEntries(Object.entries(parse(a).boards).map(([n,b])=>[n,mount(n,b)]));targets=parse(t).boards;routes=parse(rr).boards;kernel=(await WebAssembly.instantiate(w)).instance.exports;
  $('board').value=params.get('board')==='l13'?'l13':'l202';$('arm').value=params.get('arm')==='1'?'1':'0';$('variant').value=params.get('variant')??0;
  $('epoch').value=params.get('epoch')??0;$('cut').value=params.get('cut')??30;
  $('second').checked=params.get('second')!=='0';$('quadrupole').checked=params.get('quadrupole')==='1';$('truth').checked=params.get('truth')==='1';$('mirror').checked=params.get('mirror')==='1';$('tilt').checked=params.get('tilt')==='1';
  if(params.has('dataBase'))for(const a of document.querySelectorAll('a[href]'))if(new URL(a.href).origin===location.origin){const u=new URL(a.href);u.searchParams.set('dataBase',params.get('dataBase'));a.href=u;}
  configure();
}
init().catch(fail);
