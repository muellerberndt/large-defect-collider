import {dataDirectory} from './asset-directory.js';
import {sha256} from './digest.js';
import {prepareSwap,acquireSwap,sourceAt,stats,modes,modeLabels,unpackReceipt,names} from './encounter-swap-core.js';
import {SwapView} from './encounter-swap-view.js';
import {EncounterWorkView} from './encounter-work-view.js';
const el=id=>document.getElementById(id),picker=el('picker'),params=new URLSearchParams(location.search),data=dataDirectory(params.get('dataBase'));
if(!data.pathname.endsWith('/'))data.pathname+='/';
const number=new Intl.NumberFormat('en-US',{maximumFractionDigits:4}),fmt=x=>x==null?'Unresolved':number.format(x);
const roles=['Remote A′','Facing A','Facing B','Remote B′'];
const stages=['Joined strict births','First local route seam','Second local route seam','Facing exchange receipt','Remote analyzer readings','Joined records'];
let manifest,source,operators,calibration,routeAudit,routeJournals,routeVersion=0,arms,trial,joined,acquisition,stage=0,shot=0,station=1,filter=1,serial=0,timer,menuVersion=0;
const archives=new Map(),visual=new SwapView(el('native-graph'),i=>{station=i;el('station').value=i;render();});
function tag(t,s){const e=document.createElement(t);e.textContent=s;return e;}
function details(node,rows){node.replaceChildren(...rows.map(([label,value])=>{const b=tag('div','');b.append(tag('dt',label),tag('dd',String(value)));return b;}));}
function table(headers,rows){
  const t=tag('table',''),head=tag('thead',''),line=tag('tr',''),body=tag('tbody','');
  for(const label of headers){const h=tag('th',label);h.scope='col';line.append(h);}head.append(line);
  for(const row of rows){const tr=tag('tr','');for(const cell of row)tr.append(tag('td',cell));body.append(tr);}
  t.append(head,body);return t;
}
async function bytes(url){const r=await fetch(url);if(!r.ok)throw Error('HTTP '+r.status+' reading '+url.pathname);return r.arrayBuffer();}
async function verified(url,hash){const b=await bytes(url),actual=[...new Uint8Array(await sha256(b))].map(k=>k.toString(16).padStart(2,'0')).join('');if(actual!==hash)throw Error('Release checksum differs for '+url.pathname);return b;}
const decode=b=>JSON.parse(new TextDecoder().decode(b));
const unzip=b=>new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
async function board(id){
  if(!archives.has(id))archives.set(id,(async()=>{
    const input=source.boards[id],book=manifest.ledgers[id],raw=await Promise.all([verified(new URL(input.file,data),input.sha256),verified(new URL(book.file,data),book.sha256)]);
    const [roster,ledger]=await Promise.all(raw.map(unzip)),byOrdinal=new Map();
    for(const t of ledger){if(!byOrdinal.has(t.ordinal))byOrdinal.set(t.ordinal,[]);byOrdinal.get(t.ordinal).push(t);}
    return {roster,ledger,byOrdinal,source:input};
  })());return archives.get(id);
}
function setStatus(message,error=false){el('status').textContent=message;el('status').dataset.error=error;}
function stop(){clearInterval(timer);timer=null;el('play').textContent='Play exposure';}
function link(){const url=new URL(location.href);url.searchParams.set('trial',trial.id);url.searchParams.set('shot',shot+1);url.searchParams.set('stage',stage);
  if(el('route-panel').open){url.searchParams.set('route',el('route-plan').value);url.searchParams.set('rshot',el('route-shot').value);}
  else{url.searchParams.delete('route');url.searchParams.delete('rshot');} workView.parameters(url);return url.href;}
function portRoute(start,axis){
  let current=start;const result=[start];
  for(const p of axis.ports){result.push(...source.materialRoutes[current][p].slice(1));current=p;}
  return result;
}
function formatWord(w){return (w&3)+' / '+((w>>2)&3);}
function branchName(b){
  const p=b.pointer===1?'Antisymmetric · energy 1':b.pointer===0?'Symmetric · energy 0':'No booked facing bit';
  return b.mark==='unmarked'||b.mark==='parked'||b.mark==='unread'?p:p+' · '+b.mark;
}
function sample(){return unpackReceipt(acquisition.receipt[shot]);}
function context(){
  const s=sample(),bench=arms[trial.mode],b=bench.branches[s.branch],axes=source.axes[trial.reference],ids=bench[trial.reference+'/'+trial.protocol].labels[s.setting];
  const selected=ids.map(k=>axes[k]),routes=[portRoute(joined.gateA[1][1],selected[0]),portRoute(joined.gateB[1][1],selected[1])];
  return {s,b,ids,selected,routes};
}
function render(){
  if(!trial||!joined||!acquisition)return;
  const {s,b,ids,selected,routes}=context(),reads=names[s.outcome].split(''),addresses=[joined.remoteA,joined.faceA,joined.faceB,joined.remoteB];
  visual.read({stage,shot:{branchLabel:b.pointer===1?'1':b.pointer===0?'0':'—'},chosen:station,remoteRoutes:routes,remoteSigns:reads,parked:b.pointer===-1&&trial.mode==='parked'});
  const side=station>=2?'B':'A',remote=station===0||station===3,g=side==='A'?joined.gateA:joined.gateB,contact=side==='A'?joined.gateContact[0]:joined.gateContact[1];
  const formationFace=g[remote?1:0],aidx=Number(side==='B');
  const local=[['Owner',roles[station]+' · '+addresses[station]],['Original birth rank',side==='A'?joined.rankA:joined.rankB],
    ['Birth slot / material port',formationFace[0]+' / '+formationFace[1]],['Own / peer sharp loads',formatWord(formationFace[3])]];
  if(remote){
    local.push(['Local analyzer route',stage>=4?routes[aidx].join(' → '):'Awaiting remote booking'],
      ['Analyzer / signed reading',stage>=4?ids[aidx]+' / '+reads[aidx]:'Awaiting exposure']);
  }else{
    local.push(['Facing slot / material port',contact[0]+' / '+contact[1]],
      ['Internal material route',(side==='A'?joined.routeA:joined.routeB).join(' → ')],
      ['Facing quiet rank',joined.rankContact],['Facing receipt',stage>=3?branchName(b):'Awaiting exposure']);
  }
  details(el('local'),local);details(el('joined'),[['Exposure',fmt(shot+1)+' / '+fmt(trial.exposures)],
    ['Facing exchange pointer',stage>=3?branchName(b):'Awaiting readout'],
    ['A′ / B′ independently booked axes',stage>=4?ids.join(' / '):'Awaiting bookings'],
    ['A′ / B′ recorded signs',stage>=4?reads.join(' / '):'Awaiting readout']]);
  el('stage').textContent=stages[stage];el('timeline').value=stage;el('exposure').value=shot+1;
  el('prev').disabled=!stage;el('next').disabled=stage===5;el('share').href=link();
  const stories=['Both facing stations and both original partners report strict reciprocal birth words.',
    'The facing observers transport each original weak half across the first verified internal seam.',
    'The second internal seam delivers each weak half to its owner’s facing material port.',
    trial.mode==='parked'?'The local exchange pointer is parked. The quiet meeting retains both original pairs.':
    'The added facing instrument records '+branchName(b).toLowerCase()+'.',
    'The two original partners separately record '+reads.join(' and ')+' on the booked local analyzers.',
    'Observers can join this facing receipt and the two separately recorded signs under the same exposure identifier.'];
  el('record').textContent=stories[stage];
  el('next-herald').disabled=!acquisition.receipt.slice(shot+1).some(v=>arms[trial.mode].branches[(v>>2)&7].pointer===1);
}
function compare(){
  const bench=arms[trial.mode],basis=bench[trial.reference+'/'+trial.protocol],cohort=manifest.groups.find(g=>g.board===trial.board&&g.tier===trial.tier&&g.mode===trial.mode&&g.reference===trial.reference&&g.protocol===trial.protocol);
  const condition=filter===1?'antisymmetric':filter===0?'symmetric':'unconditional',p=bench.panels[condition];
  const measured=stats(bench.branches,trial.counts,filter),pooled=cohort[condition],prediction=cohort.predicted[condition];
  el('group-caption').textContent='The selected preparation contributes '+fmt(trial.exposures)+' complete exposures. This '+trial.tier+' cohort combines '+fmt(cohort.trials)+' registered source preparations on Level '+trial.board.slice(1)+'.';
  const controls=tag('div','');controls.className='examples';
  for(const [name,value] of [['Antisymmetric receipts',1],['Symmetric receipts',0],['All records','all']]){
    const button=tag('button',name);button.setAttribute('aria-pressed',String(filter===value));button.onclick=()=>{filter=value;compare();};controls.append(button);
  }
  el('summary').replaceChildren(controls,table(['Axes at A′ / B′','Selected records','This exposure set E','Cohort E','Finite E'],
    basis.labels.map((axes,i)=>[axes.join(' / '),fmt(measured.correlations[i].total),fmt(measured.correlations[i].expectation),fmt(pooled.correlations[i].expectation),fmt(prediction.correlations[i].expectation)])));
  const metrics=[['Selected facing frequency',fmt(measured.rate)],['Cohort frequency / finite prediction',fmt(pooled.rate)+' / '+fmt(prediction.rate)],
    ['Conditional singlet fidelity',p?.singletFidelity??'No such receipt'],['Conditional negativity',p?.negativity??'No such receipt'],['Entropy of the conditional remote density',p?fmt(p.vonNeumannBits)+' bits':'No such receipt']];
  if(trial.protocol==='chsh')metrics.push(['This preparation CHSH',fmt(measured.score)+(measured.scoreSE==null?'':' ± '+fmt(measured.scoreSE))],
    ['Cohort CHSH ± one SE',fmt(pooled.score)+(pooled.scoreSE==null?'':' ± '+fmt(pooled.scoreSE))],['Finite CHSH',fmt(prediction.score)]);
  if(trial.protocol==='chsh'&&filter===1&&['coherent','erased'].includes(trial.mode)){
    const tom=calibration.settings[trial.reference];metrics.push(['Singlet CHSH from independently fitted analyzers',fmt(tom.fittedSingletCHSH)+' ± '+fmt(tom.fittedCHSHSE)],
      ['Largest held-out analyzer discrepancy',fmt(tom.worstHeldAbsoluteZ)+' standard errors']);
  }
  const qinfo=cohort.tagInformation[0],pinfo=cohort.predictedInformation[0];
  metrics.push(['Facing pointer / joined remote bits at '+basis.labels[0].join('/'),fmt(qinfo.pointerJointBits)+' bits · finite '+fmt(pinfo.pointerJointBits)],
    ['Facing pointer / A′ alone at the same booking',fmt(qinfo.pointerLeftBits)+' bits · finite '+fmt(pinfo.pointerLeftBits)]);
  details(el('quantum'),metrics);
  const totals=bench.branches.map((_,j)=>trial.counts.reduce((total,plane)=>total+plane[j].reduce((a,b)=>a+b,0),0));
  el('branches').replaceChildren(table(['Facing record','Count','Finite probability'],bench.branches.map((v,j)=>[branchName(v),fmt(totals[j]),fmt(v.frequency)])));
}
async function menus(id,ordinal,preferred){
  const gen=++menuVersion,b=await board(id);if(gen!==menuVersion)return;
  const idx=Math.max(0,Math.min(b.roster.rows.length-1,Math.floor(Number(ordinal)||0)));
  picker.board.value=id;picker.ordinal.value=idx;picker.ordinal.max=b.roster.rows.length-1;
  picker.trial.replaceChildren(...b.byOrdinal.get(idx).map(t=>new Option(modeLabels[t.mode]+' · '+t.reference+' · '+t.protocol.toUpperCase()+' · '+fmt(t.exposures)+' exposures',t.id)));
  if(preferred)picker.trial.value=preferred;
}
async function replay(id,startShot=1,startStage=0){
  stop();const ticket=++serial,name=id.split('-')[0],list=await board(name);
  const entry=list.ledger.find(r=>r.id===id);if(!entry)throw Error('Unknown encounter trial.');
  setStatus('Checking native strict words, physical ports and every exchange-detector receipt…');
  const row=sourceAt(list.roster,entry.ordinal),[rec,g]=await Promise.all([acquireSwap(arms,entry,true),visual.prepare(row,name,data)]);
  if(rec.digest!==entry.digest||JSON.stringify(rec.counts)!==JSON.stringify(entry.counts))throw Error('Acquisition journal differs from the release.');
  if(ticket!==serial)return;visual.load(g);trial=entry;joined=row;acquisition=rec;station=1;el('station').value=station;
  stage=Math.min(5,Math.max(0,Math.floor(Number(startStage)||0)));shot=Math.min(entry.exposures-1,Math.max(0,(Math.floor(Number(startShot))||1)-1));
  filter=benchHasTag(entry.mode)?1:'all';el('experiment').hidden=false;el('exposure').max=entry.exposures;
  el('graph-name').textContent='Level '+name.slice(1)+' · '+modeLabels[entry.mode];el('download').href=new URL(list.source.file,data).href;
  await menus(name,entry.ordinal,entry.id);
  const src=source.boards[name];details(el('provenance'),[
    ['Source ordinal / footprint relation',row.ordinal+' / '+row.kind],['A and B footprint IDs',(row.componentA??'Censored')+' / '+(row.componentB??'Censored')],
    ['All four owners in reporting core',row.allCore?'Yes':'Includes observed buffer'],['A and B signed collar contrasts',(2*(row.gateA[0][3]&3)-2)+' / '+(2*(row.gateB[0][3]&3)-2)],
    ['Birth ranks / facing quiet rank',row.rankA+' and '+row.rankB+' / '+row.rankContact],['Complete source rows on this board',fmt(src.eligibility.both_footprints_complete)],
    ['Distinct strict sources with four owners',fmt(src.eligibility.four_disjoint)],['Trial seed',entry.seed],['Complete exposure journal SHA-256',entry.digest],
    ['Joined-source board SHA-256',list.source.sha256],['Separate local analyzer calibration',fmt(calibration.preparations)+' preparations · '+fmt(calibration.exposures)+' exposures'],
    ['Exact four-stock operators SHA-256',manifest.operatorSHA256],['Rust/Wasm SHA-256',manifest.engineSHA256]]);
  render();compare();if(el('route-panel').open)await routeRead();if(el('work-panel').open)await workView.read();history.replaceState(null,'',link());setStatus('Verified '+fmt(entry.exposures)+' facing and remote acquisitions on the named four owners.');
}
function benchHasTag(mode){return arms[mode].branches.some(b=>b.pointer===1&&b.frequency>0);}
function fail(e){setStatus(e.message,true);}
picker.board.onchange=()=>menus(picker.board.value,0).catch(fail);
picker.ordinal.onchange=()=>menus(picker.board.value,picker.ordinal.value).catch(fail);
picker.onsubmit=e=>{e.preventDefault();replay(picker.trial.value).catch(fail);};
el('lookup').onsubmit=async e=>{
  e.preventDefault();try{
    const q=el('lookup').address.value.trim();if(!/^\d+$/.test(q))throw Error('Enter a native station or footprint number.');
    const id=picker.board.value,b=await board(id),value=Number(q);
    const i=b.roster.rows.findIndex(row=>row.slice(1,7).some(n=>n===value));
    if(i<0)throw Error('No joined source contains that address on the selected board.');
    await menus(id,i);await replay(picker.trial.value);
  }catch(err){fail(err);}
};
el('station').onchange=()=>{station=Number(el('station').value);render();};
el('timeline').oninput=()=>{stop();stage=Number(el('timeline').value);render();};
el('prev').onclick=()=>{stop();stage=Math.max(0,stage-1);render();};el('next').onclick=()=>{stop();stage=Math.min(5,stage+1);render();};
el('play').onclick=()=>{if(timer){stop();return;}if(stage===5)stage=0;render();el('play').textContent='Pause';
  timer=setInterval(()=>{stage++;render();if(stage===5)stop();},650);};
el('exposure').onchange=()=>{stop();shot=Math.max(0,Math.min(trial.exposures-1,Math.floor(Number(el('exposure').value)||1)-1));render();};
el('next-herald').onclick=()=>{const idx=acquisition.receipt.findIndex((v,i)=>i>shot&&arms[trial.mode].branches[(v>>2)&7].pointer===1);
  if(idx>=0){stop();shot=idx;stage=5;render();}};
function localMaterialStock(side,skip){
  const path=side==='A'?joined.routeA:joined.routeB;
  const occupants=Array.from({length:12},(_,i)=>i);
  for(let i=1;i<path.length;i++){
    const [a,b]=[path[i-1],path[i]];
    if(source.materialRoutes[a][b].length!==2)throw Error('The routing plan left its local material seams.');
    if(i!==skip)[occupants[a],occupants[b]]=[occupants[b],occupants[a]];
  }
  const born=path[0],mouth=path.at(-1),current=occupants.indexOf(born),delivered=occupants[mouth];
  return ['Facing '+side+' mouth '+mouth,'Original at '+current+' · '+(delivered===born?'delivered':'spare from '+delivered)];
}
async function routeRead(){
  if(!trial||!el('route-panel').open)return;
  const ticket=++routeVersion,plan=el('route-plan').value,held=routeAudit.plans[plan],board=trial.board,ref=trial.reference;
  const sides=['A','B'].map((side,i)=>localMaterialStock(side,held[i]));
  const witness=source.boards[board].orientationExamples[[joined.gateA[0][3]&3,joined.gateB[0][3]&3].join(',')];
  const t=routeAudit.records.find(t=>t.board===board&&t.ordinal===witness&&t.plan===plan&&t.reference===ref);
  if(!t)throw Error('Missing independent six-stock trajectory.');
  if(!routeJournals)routeJournals=verified(new URL(routeAudit.journalFile,data),routeAudit.journalSHA256).then(a=>new Uint8Array(a));
  const bytes=await routeJournals,receipt=bytes.subarray(t.journalOffset,t.journalOffset+t.shots);
  const signature=[...new Uint8Array(await sha256(receipt))].map(k=>k.toString(16).padStart(2,'0')).join('');
  if(signature!==t.journalSHA256)throw Error('Local stock route acquisition differs.');
  const counted=Array.from({length:32},()=>0);for(const b of receipt){if(b>=32)throw Error('Invalid six-stock receipt.');counted[b]++;}
  if(JSON.stringify(counted)!==JSON.stringify(t.counts.flat(2)))throw Error('Local stock route histogram differs.');
  if(ticket!==routeVersion||!el('route-panel').open)return;
  const shot=Math.max(1,Math.min(t.shots,Math.floor(Number(el('route-shot').value)||1)));
  el('route-shot').max=t.shots;el('route-shot').value=shot;
  const v=receipt[shot-1],axis=v>>3,tag=(v>>2)&1,out=v&3,group=routeAudit.groups[board][ref][plan];
  const measuredOrdinal=t.ordinal===joined.ordinal?'Selected source '+t.ordinal:'Orientation-matched reference source '+t.ordinal;
  const rows=[...sides,['Scope of the sampled exposures',measuredOrdinal+' · '+t.shots+' acquisitions'],
    ['This facing receipt',tag?'Antisymmetric · energy 1':'Symmetric · energy 0'],
    ['Remote booking and signs','A'+(axis>>1)+' / B'+(axis&1)+' · '+names[out]],
    ['All four orientation references · herald rate',fmt(group.heraldRate)+' · finite 0.25'],
    ['Conditional CHSH across those references',fmt(group.chsh)+' ± '+fmt(group.chshSE)],
    ['Finite conditional remote entropy',plan==='delivered'?'0 bits':'2 bits']];
  details(el('route-reads'),rows);el('route-journal').textContent='Verified all '+fmt(t.shots)+' named six-stock acquisitions. The full local routing roster covers '+fmt(routeAudit.structuralAudits[board].sources)+' encounters.';
  el('share').href=link();history.replaceState(null,'',link());
}
el('route-plan').onchange=()=>routeRead().catch(fail);el('route-shot').onchange=()=>routeRead().catch(fail);
el('route-panel').ontoggle=()=>{if(el('route-panel').open)routeRead().catch(fail);else if(trial){el('share').href=link();history.replaceState(null,'',link());}};
const workView=new EncounterWorkView({base:data,context:()=>({manifest,source,trial,joined,arms,geometry:visual.g}),verified,details,fmt,fail,
  sync:()=>{if(trial){el('share').href=link();history.replaceState(null,'',link());}}});
async function init(){
  manifest=decode(await bytes(new URL('encounter-swap.json',data)));if(manifest.schema!=='ldc.local-exchange/v1')throw Error('Unsupported four-stock release.');
  const [s,o,w,cal,r]=await Promise.all([verified(new URL('encounter-swap-sources.json',data),manifest.sourceSHA256),verified(new URL('encounter-swap-operators.json',data),manifest.operatorSHA256),verified(new URL('engine/encounter-swap.wasm',import.meta.url),manifest.engineSHA256),verified(new URL('encounter-swap-analyzers.json',data),manifest.analyzerSHA256),verified(new URL('encounter-swap-routes.json',data),manifest.routeSHA256)]);
  source=decode(s);operators=decode(o);calibration=decode(cal);routeAudit=decode(r);if(routeAudit.sourceSHA256!==manifest.sourceSHA256)throw Error('Material route archive differs.');arms=await prepareSwap(await WebAssembly.compile(w),source,operators);
  for(const id of manifest.examples){const m=id.split('-')[2],btn=tag('button',modeLabels[m]);btn.onclick=()=>replay(id,1,0).catch(fail);el('examples').append(btn);}
  if(params.has('work')){
    for(const [key,id] of [['work','work-plan'],['load','work-coupling'],['first','work-mode']]){
      if([...el(id).options].some(o=>o.value===params.get(key)))el(id).value=params.get(key);
    }
    el('work-shot').value=params.get('wshot')||1;el('work-panel').open=true;
  }
  if(params.has('route')&&Object.hasOwn(routeAudit.plans,params.get('route'))){el('route-plan').value=params.get('route');el('route-shot').value=params.get('rshot')||1;el('route-panel').open=true;}
  await replay(params.get('trial')||manifest.examples[0],params.get('shot')||1,params.get('stage')||0);
}
init().catch(fail);
