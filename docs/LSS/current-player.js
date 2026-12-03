import {observe,runs,release,supplementaryRuns} from './electric-archive.js';
import {materialTerms,ElectricField,rational,showFraction} from './electric-field.js';
const byId=id=>document.getElementById(id);
function option(value,label){const o=document.createElement('option');o.value=value;o.textContent=label;return o;}
function cells(tr,values){for(const v of values){const td=document.createElement('td');td.textContent=v;tr.append(td);}}
const gateway=byId('receipts'),report=byId('report'),status=byId('status');
const stockNames=['Vacancy','Red','Green','Blue','Upper weak','Lower weak','Double'];
function addRun(run){byId('run').append(option(run,run.replace('level','Level ').replace('-',' · ')));}
runs.forEach(addRun);
byId('run').value='level13';
byId('release').textContent=release;
supplementaryRuns().then(registered=>registered.forEach(({run})=>addRun(run)))
  .catch(()=>{ /* The ten base runs and the native simulator load independently. */ });
let request;
byId('archive').addEventListener('submit',async event=>{
  event.preventDefault(); request?.abort();
  request=new AbortController();const signal=request.signal;
  const run=byId('run').value,index=Number(byId('row').value);
  report.hidden=true;status.textContent='Reading both ends of each gateway…';
  try{
    const obs=await observe(run,index,{signal});
    if(signal.aborted)return;
    gateway.replaceChildren();
    for(const r of obs.readings){
      const tr=document.createElement('tr');
      cells(tr,[r.slot,r.peer==null?'Outside cut':r.peer+' / '+r.back,r.primary==null?'No comparison':r.primary,
        r.primary==null?'—':-r.primary,r.booked?.[0]??'—',r.booked?.[1]??'—']);
      gateway.append(tr);
    }
    byId('charge').textContent=obs.charge.map(v=>v??'unread').join(' → ')+' thirds of e';
    byId('source').href=obs.summaryURL;byId('hash').textContent=obs.digest;
    status.textContent=obs.run+' · row '+obs.index.toLocaleString()+' of '+obs.owners.toLocaleString()+
      ' · '+(obs.core?'certified core':'slice halo')+' · sharp shot '+obs.shot;
    report.hidden=false;
  }catch(err){if(!signal.aborted)status.textContent=err.message;}
});
for(const id of ['left','right'])stockNames.forEach((name,i)=>byId(id).append(option(i,name)));
byId('left').value=6;
let law;
function loadKernel(){
  law??=fetch(new URL('./engine/lss.wasm',import.meta.url)).then(async r=>{
    if(!r.ok)throw new Error('Collider engine unavailable.');
    const {instance}=await WebAssembly.instantiate(await r.arrayBuffer());
    if(instance.exports.electric_abi_version()!==1)throw new Error('Collider engine version mismatch.');
    return instance.exports;
  }).catch(e=>{law=undefined;throw e;});
  return law;
}
async function terms(){
  const body=byId('terms');
  body.replaceChildren();
  try{
    const kernel=await loadKernel();
    const l=Number(byId('left').value),r=Number(byId('right').value),op=byId('operation').value;
    const initial=byId('initial').value.trim();
    if(!/^-?\d+(\/\d+)?$/.test(initial))throw new Error('Use an integer or fraction for the incoming flux.');
    const [n,d='1']=initial.split('/');
    const prepared=rational(n,d);
    const rows=materialTerms(kernel,op,l,r).map((t,i)=>{
      const field=new ElectricField([[0,1]],[],[[0,1,prepared]]);
      const read=field.compare(kernel,op,new Map([[0n,l],[1n,r]]),0,1,i);
      const tr=document.createElement('tr');
      cells(tr,[stockNames[t.left]+' / '+stockNames[t.right],t.coin??'—',t.collar??'—',
        t.amplitudeHalves===2?'1':t.amplitudeHalves+'/2',showFraction(read.outward),showFraction(read.peer)]);
      return tr;
    });
    body.replaceChildren(...rows);byId('local-status').textContent='';
  }catch(err){byId('local-status').textContent=err.message;}
}
byId('local').addEventListener('submit',event=>{event.preventDefault();terms();});
terms();

const recordBase='https://github.com/FloatingPragma/observer-patch-holography/blob/main/model/candidate_laws/reciprocal_seam/openwave/';
const experiments=new Map([
  ['row-9',{label:'Row 9 · Neutral daughter from a material repair',record:'row_09/README.md',
    load:async()=>(await import('./row-09-experiment.js')).runRow9}],
  ['row-30',{label:'Row 30 · Matter phase after release',record:'row_30/README.md',
    load:async()=>(await import('./row-30-experiment.js')).runRow30}],
  ['field-tag',{label:'Field tag · Neutral, vacant and charged receivers',record:'row_30/FIELD_TAG_CONTROL.md',
    load:async()=>(await import('./field-tag-experiment.js')).runFieldTag}],
]);
const experimentSelect=byId('experiment');
for(const [id,experiment] of experiments)experimentSelect.append(option(id,experiment.label));
const play=byId('stage-play');
let stages=[],step=0,timer=null,loadNumber=0;

function stopPlaying(){
  clearInterval(timer);
  timer=null;
  play.textContent='Play';
}

function showStep(index){
  step=index;
  const current=stages[step];
  byId('stage-title').textContent=current.title;
  byId('stage-description').textContent=current.description;
  const rows=current.rows.map(([label,value])=>{
    const row=document.createElement('tr');
    const name=document.createElement('th');
    name.scope='row';
    name.textContent=label;
    row.append(name);
    cells(row,[value]);
    return row;
  });
  byId('stage-readings').replaceChildren(...rows);
  const last=index===stages.length-1;
  if(last)stopPlaying();
  byId('stage-number').textContent=`Step ${index+1} of ${stages.length}`;
  byId('stage-back').disabled=index===0;
  byId('stage-reset').disabled=index===0 && timer===null;
  byId('stage-next').disabled=last;
  play.disabled=last;
}

async function selectExperiment(id){
  stopPlaying();
  const generation=++loadNumber;
  const spec=experiments.get(id)??experiments.get('row-9');
  experimentSelect.value=experiments.has(id)?id:'row-9';
  byId('experiment-method').href=recordBase+spec.record;
  byId('experiment-result').hidden=true;
  byId('experiment-status').textContent='Running the replay…';
  try{
    const [run,kernel]=await Promise.all([spec.load(),loadKernel()]);
    if(generation!==loadNumber)return;
    stages=run(kernel);
    showStep(0);
    byId('experiment-result').hidden=false;
    byId('experiment-status').textContent='';
  }catch(err){
    if(generation===loadNumber)byId('experiment-status').textContent='Replay unavailable. '+err.message;
  }
}

experimentSelect.addEventListener('change',()=>{
  const url=new URL(window.location.href);
  url.searchParams.set('experiment',experimentSelect.value);
  url.hash='experiment-player';
  history.pushState(null,'',url);
  selectExperiment(experimentSelect.value);
});
const selectFromUrl=()=>selectExperiment(new URL(window.location.href).searchParams.get('experiment'));
window.addEventListener('popstate',selectFromUrl);
byId('stage-back').addEventListener('click',()=>{stopPlaying();showStep(step-1);});
byId('stage-next').addEventListener('click',()=>{stopPlaying();showStep(step+1);});
byId('stage-reset').addEventListener('click',()=>{stopPlaying();showStep(0);});
play.addEventListener('click',()=>{
  if(timer!==null){stopPlaying();showStep(step);return;}
  play.textContent='Pause';
  byId('stage-reset').disabled=false;
  timer=setInterval(()=>showStep(step+1),2800);
});
selectFromUrl();
