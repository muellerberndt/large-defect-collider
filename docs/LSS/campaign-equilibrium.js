import {enumerateGraph,prepareReplay,simulate,metricKeys} from './campaign-equilibrium-core.js';
import {historyDigest} from './campaign-dynamics-core.js';

const el=id=>document.getElementById(id),picker=el('picker'),canvas=el('native-graph');
const params=new URLSearchParams(location.search),data=new URL(params.get('dataBase')||'./data/',location.href);
if(!data.pathname.endsWith('/'))data.pathname+='/';
const graphNames={cycle:'Six-station cycle',disk:'Ten-station branched disk',bypass:'Cycle with one side gate'};
const metricNames={diagnosticEnergy:'Surveyed field energy',oppositeEdges:'Adjacent opposite signs',likeEdges:'Adjacent equal signs',meanUnlikeDistance:'Mean unlike distance, gateways'};
const number=new Intl.NumberFormat('en-US',{maximumFractionDigits:4}),fmt=x=>number.format(x);
let report,ledger,module,trial,patch,phase,run,group,cohort,at=0,reader=0,positions=[],timer,generation=0;
function add(tag,text){const node=document.createElement(tag);node.textContent=text;return node;}
function reading(dl,rows){
  dl.replaceChildren(...rows.map(([name,value])=>{const pair=add('div','');pair.append(add('dt',name),add('dd',String(value)));return pair;}));
}
function makeTable(headers,rows){
  const table=add('table',''),head=add('thead',''),title=add('tr',''),body=add('tbody','');
  for(const t of headers){const cell=add('th',t);cell.scope='col';title.append(cell);}
  head.append(title);for(const fields of rows){const row=add('tr','');for(const t of fields)row.append(add('td',t));body.append(row);}
  table.append(head,body);return table;
}
function link(id,sweep=0){const url=new URL(location.href);url.searchParams.set('trial',id);url.searchParams.set('sweep',sweep);return url.href;}
function showStatus(message,error=false){el('status').textContent=message;el('status').dataset.error=error;}
function stop(){clearInterval(timer);timer=undefined;el('run').textContent='Play';}
async function fetchBytes(url){
  const response=await fetch(url);if(!response.ok)throw Error(response.status+' reading '+url.pathname);return response.arrayBuffer();
}
async function verified(url,expected){
  const bytes=await fetchBytes(url),hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  if([...hash].map(x=>x.toString(16).padStart(2,'0')).join('')!==expected)throw Error('Released checksum differs for '+url.pathname);
  return bytes;
}
function graphLabel(info){return 'Level '+info.board.slice(1)+' · '+graphNames[info.shape];}
function option(text,value){return new Option(text,value);}
function menus(id){
  const selected=id?ledger.find(r=>r.id===id):null;
  if(selected){picker.graph.value=selected.graph;picker.mode.value=selected.mode;picker.pairs.value=selected.pairs;}
  const choices=ledger.filter(r=>r.graph===picker.graph.value&&r.mode===picker.mode.value&&r.pairs===Number(picker.pairs.value));
  picker.trial.replaceChildren(...choices.map((r,i)=>option('Trial '+(i+1)+' · '+r.cohort,r.id)));
  if(selected)picker.trial.value=selected.id;
}
function surface(target) {
  const box=target.getBoundingClientRect(),scale=Math.min(2,devicePixelRatio||1);
  target.width=Math.round(box.width*scale);target.height=Math.round(box.height*scale);
  const ctx=target.getContext('2d');ctx.scale(scale,scale);
  return {ctx,w:box.width,h:box.height};
}
function drawGraph(){
  if(!run)return;
  const {ctx,w,h}=surface(canvas),frame=run.frames[at];
  const xy=patch.nodes.map(n=>[n.x+n.y*.5,-Math.sqrt(3)*n.y*.5]);
  const xs=xy.map(v=>v[0]),ys=xy.map(v=>v[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const k=Math.min((w-58)/Math.max(1,x1-x0),(h-55)/Math.max(1,y1-y0));
  positions=xy.map(([x,y])=>[(x-(x0+x1)*.5)*k+w*.5,(y-(y0+y1)*.5)*k+h*.5]);
  ctx.lineWidth=2;
  for(const [i,j] of phase.edgeIndices){
    const [a,b]=[patch.nodes[i].offset,patch.nodes[j].offset],side=patch.side!=null&&[a,b].includes(patch.side);
    ctx.strokeStyle=side?'#e3b56a':'#47624b';ctx.beginPath();ctx.moveTo(...positions[i]);ctx.lineTo(...positions[j]);ctx.stroke();
  }
  ctx.font='600 15px monospace';ctx.textAlign='center';ctx.textBaseline='middle';
  patch.nodes.forEach((node,i)=>{
    const [x,y]=positions[i],q=frame.word[i];ctx.beginPath();ctx.arc(x,y,q?12:6,0,2*Math.PI);
    ctx.fillStyle=q>0?'#9cebb2':q<0?'#a5c5e5':'#49684f';ctx.fill();
    if(q){ctx.fillStyle='#07140c';ctx.fillText(q>0?'+':'−',x,y+.6);}
    if(i===reader){ctx.strokeStyle='#f0ce89';ctx.lineWidth=1.8;ctx.beginPath();ctx.arc(x,y,16,0,2*Math.PI);ctx.stroke();}
  });
}
function drawHistogram(){
  if(!group||!cohort)return;
  const {ctx,w,h}=surface(el('spectrum'));
  const series=[cohort.empirical.fieldHistogram,cohort.exactFinite.fieldHistogram,cohort.globalCanonical.fieldHistogram];
  const keys=Object.keys(series[1]).map(Number).sort((a,b)=>a-b),high=Math.max(.1,...series.flatMap(s=>Object.values(s)));
  const left=42,right=w-20,top=21,bottom=h-36;
  const bin=(right-left)/keys.length,x=i=>left+(i+.5)*bin,y=p=>bottom-(bottom-top)*p/high;
  ctx.font='11px monospace';ctx.textAlign='right';ctx.fillStyle='#a3b5a4';ctx.strokeStyle='#334637';
  for(let i=0;i<=4;i++){
    const p=high*i/4;ctx.beginPath();ctx.moveTo(left,y(p));ctx.lineTo(right,y(p));ctx.stroke();
    ctx.fillText(Math.round(100*p)+'%',left-4,y(p)+4);
  }
  ctx.fillStyle='#588c66';for(const [i,key] of keys.entries()){
    const height=bottom-y(series[0][key]??0);ctx.fillRect(x(i)-bin*.36,bottom-height,bin*.72,height);
  }
  for(const [s,color,dash] of [[series[1],'#e9f2ec',[]],[series[2],'#e3b76a',[4,3]]]){
    ctx.strokeStyle=color;ctx.lineWidth=1.7;ctx.setLineDash(dash);ctx.beginPath();
    keys.forEach((key,i)=>i?ctx.lineTo(x(i),y(s[key]??0)):ctx.moveTo(x(i),y(s[key]??0)));ctx.stroke();
    ctx.fillStyle=color;ctx.setLineDash([]);keys.forEach((key,i)=>{ctx.beginPath();ctx.arc(x(i),y(s[key]??0),2.2,0,2*Math.PI);ctx.fill();});
  }
  ctx.fillStyle='#afc2b3';ctx.textAlign='center';
  const stride=Math.max(1,Math.ceil(keys.length/Math.max(3,(right-left)/50)));
  for(let i=0;i<keys.length;i+=stride)ctx.fillText(fmt(keys[i]/group.energyDenominator),x(i),bottom+14);
  ctx.fillText('Electrostatic diagnostic · graph-energy units',(left+right)/2,h-3);
}
function comparison(){
  const selected=group.cohorts[trial.cohort];cohort=selected;
  el('group-caption').textContent=fmt(selected.trajectories)+' independently seeded terminal records in the '+trial.cohort+' cohort on this graph, each after '+trial.sweeps+' sweeps.';
  const rows=metricKeys.map(key=>[metricNames[key],fmt(selected.empirical.means[key])+' ± '+fmt(selected.measuredSE[key]),
    fmt(selected.exactFinite.means[key]),fmt(selected.globalCanonical.means[key])]);
  rows.push(['Word entropy, bits',fmt(selected.empirical.means.configurationEntropyBits)+' sample',
    fmt(selected.exactFinite.means.configurationEntropyBits),fmt(selected.globalCanonical.means.configurationEntropyBits)]);
  el('summary').replaceChildren(makeTable(['Reading','Observed ± 1 SE','Finite time','Unrestricted'],rows));
  const order=group.orderCertificate;
  el('order-report').textContent=order?(
    order.minimumHops===null?'Four signs on this cycle separate into two classes. Vacant-target hops preserve the circulating sign order.':
    'Opening one archived side gate connects alternating and grouped cyclic orders. Exhaustive enumeration finds a shortest pass of '+order.minimumHops+' directed hops. '+
      fmt(group.reorderedTrajectories)+' of '+fmt(report.seedsPerGroup)+' trials with this preparation recorded a change between two surveys with all four signs on the cycle.'
  ):'Every signed configuration in this selected group is reachable from every other through vacant-target gateway hops.';
  const g=report.graphs[trial.graph];
  reading(el('verification'),[
    ['Catalogued formation',g.componentID],['Reachable class sizes',group.componentSizes.join(', ')],
    ['Prepared terminal counts by class',selected.componentCounts.join(', ')],
    ['Terminal cross-entropy',fmt(selected.crossEntropyBits)+' bits'],['Distinct terminal words observed',fmt(selected.observedSupport)+' / '+fmt(group.states)],
    ['Finite to accessible equilibrium, TV',selected.tvToAccessibleEquilibrium.toExponential(3)],
    ['Finite to unrestricted equilibrium, TV',selected.tvToGlobalCanonical.toExponential(3)],
    ['Analytic detailed-balance residual',group.detailedBalanceResidual.toExponential(3)],
    ['32-bit kernel balance residual',group.gridBalanceResidual.toExponential(3)],['Finite-time midpoint-grid TV bound',group.finiteGridTVBound.toExponential(3)],
    ['Maximum field-energy residual',report.totals.maxEnergyResidual.toExponential(3)],
    ['Maximum bath-closure residual',report.totals.maxBathResidual.toExponential(3)],['Trial seed',trial.seed],
    ['Trial journal SHA-256',trial.digest],['Native graph SHA-256',g.sha256],['Rust/Wasm SHA-256',report.engineSHA256]]);
  drawHistogram();
}
function render(){
  const frame=run?.frames[at];if(!frame)return;
  const node=patch.nodes[reader],q=frame.word[reader],charged=trial.mode==='plasma';
  const green=phase.green,phi=[0,...green.numer.map(row=>row.reduce((sum,x,j)=>sum+x*frame.word[j+1]/green.denom,0))];
  const ports=[];
  phase.edgeIndices.forEach(([i,j],edge)=>{
    const endpoint=reader===i?0:reader===j?1:-1;if(endpoint<0)return;
    const other=endpoint?i:j,g=patch.gatewayFacts[edge];
    ports.push(['Port '+g.ports[endpoint]+' · slot '+g.slots[endpoint],'to '+patch.nodes[other].offset]);
  });
  reading(el('local'),[['Station',node.offset],['Occupation',q===0?'Vacant':(q>0?'Positive':'Negative')+(charged?' charge':' dye')],
    [charged?'Potential, grounded':'Dye potential diagnostic',fmt(phi[reader])],...ports]);
  const reads=[['Accepted / proposed',fmt(frame.accepted)+' / '+fmt(frame.attempts)],['Stored field energy',fmt(frame.energy)],
    ['Bath intake less supply',fmt(frame.bathNet)],['Opposite / equal adjacent pairs',frame.opposite+' / '+frame.like]];
  if(group.orderCertificate)reads.push(['Cyclic order read',frame.order??'Side station occupied'],['Recorded order changes',frame.orderChanges]);
  reading(el('joined'),reads);el('stage').textContent=at?'Sweep '+at:'Seeded preparation';el('timeline').value=at;
  el('previous').disabled=!at;el('next').disabled=at===trial.sweeps;
  const later=run.frames.find((f,i)=>i>at&&f.orderChanges>frame.orderChanges);
  el('pass').hidden=patch.shape!=='bypass'||trial.pairs!==2;el('pass').disabled=!later;
  el('meter-story').textContent=charged?'The field survey reads '+fmt(frame.diagnosticEnergy)+' graph-energy units. The independent thermostat accumulates energy at each accepted transfer.':
    'Neutral dye has zero stored energy and zero thermostat work. Its signed positions allow the same electrostatic survey to be evaluated as a passive diagnostic.';
  el('share').href=link(trial.id,at);el('twin').href=link(trial.id.replace('-'+trial.mode+'-',charged?'-tracer-':'-plasma-'),at);
  el('twin').textContent='Matched '+(charged?'neutral dye gas':'charged plasma');
  drawGraph();
}
async function replay(id,sweep=0){
  stop();const revision=++generation,selected=ledger.find(r=>r.id===id);
  if(!selected)throw Error('Unknown native trial '+id);
  showStatus('Checking the native graph and replaying the observer journal…');
  const info=report.graphs[selected.graph],bytes=await verified(new URL(info.file,data),info.sha256);
  const graph=JSON.parse(new TextDecoder().decode(bytes)),localPhase=enumerateGraph(graph,selected.pairs);
  const engine=await prepareReplay(graph,module);
  const replayed=simulate(engine,localPhase,selected.mode,selected.seed,selected.sweeps,true);
  if(await historyDigest(replayed.journal)!==selected.digest)throw Error('Native replay journal differs from the release.');
  if(revision!==generation)return;
  patch=graph;phase=localPhase;trial=selected;run=replayed;
  group=report.groups.find(g=>g.graph===trial.graph&&g.mode===trial.mode&&g.pairs===trial.pairs);
  at=Math.max(0,Math.min(trial.sweeps,Number.parseInt(sweep)||0));reader=Math.max(0,graph.nodes.findIndex(n=>n.offset===graph.center));
  el('station').replaceChildren(...graph.nodes.map((n,i)=>option(n.offset+(n.offset===graph.side?' · side station':''),i)));
  el('station').value=reader;el('timeline').max=trial.sweeps;el('experiment').hidden=false;
  el('graph-name').textContent=graphLabel(info);el('graph-size').textContent=graph.nodes.length+' stations · '+graph.edges.length+' native gateways';
  el('legend').textContent='Green + and blue − show the signed station readings. '+(graph.side!=null?'Gold marks the archived side gate. ':'')+'Select a station to inspect its gateway ports.';
  menus(id);comparison();render();history.replaceState(null,'',link(id,at));
  showStatus('Reproduced the released journal across '+trial.sweeps+' sweeps.');
}
function fail(error){showStatus(error.message,true);}
canvas.addEventListener('click',ev=>{
  if(!positions.length)return;
  const box=canvas.getBoundingClientRect(),x=ev.clientX-box.left,y=ev.clientY-box.top;
  const distances=positions.map(([a,b])=>(x-a)**2+(y-b)**2);reader=distances.indexOf(Math.min(...distances));
  el('station').value=reader;render();
});
el('station').onchange=()=>{reader=Number(el('station').value);render();};
el('timeline').oninput=()=>{stop();at=Number(el('timeline').value);render();};
el('previous').onclick=()=>{stop();at=Math.max(0,at-1);render();};
el('next').onclick=()=>{stop();at=Math.min(trial.sweeps,at+1);render();};
el('pass').onclick=()=>{stop();const hit=run.frames.find((f,i)=>i>at&&f.orderChanges>run.frames[at].orderChanges);if(hit){at=hit.sweep;render();}};
el('run').onclick=()=>{
  if(timer){stop();return;}if(at===trial.sweeps)at=0;
  el('run').textContent='Pause';timer=setInterval(()=>{at++;render();if(at===trial.sweeps)stop();},100);
};
for(const select of [picker.graph,picker.mode,picker.pairs])select.onchange=()=>menus('');
picker.onsubmit=e=>{e.preventDefault();replay(picker.trial.value).catch(fail);};
new ResizeObserver(()=>{drawGraph();drawHistogram();}).observe(document.querySelector('main'));
async function init(){
  report=JSON.parse(new TextDecoder().decode(await fetchBytes(new URL('plasma-equilibrium.json',data))));
  const [bytes,book]=await Promise.all([verified(new URL('engine/lss.wasm',location.href),report.engineSHA256),verified(new URL(report.ledger.file,data),report.ledger.sha256)]);
  module=await WebAssembly.compile(bytes);ledger=await new Response(new Blob([book]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  const sorted=Object.values(report.graphs).sort((a,b)=>a.board===b.board?['cycle','bypass','disk'].indexOf(a.shape)-['cycle','bypass','disk'].indexOf(b.shape):a.board==='l202'?-1:1);
  picker.graph.replaceChildren(...sorted.map(info=>option(graphLabel(info),info.name)));
  const titles=['Trapped circulating signs','Side-gate passing','Held-out plasma disk','Passive dye control'];
  report.examples.forEach((id,i)=>{const button=add('button',titles[i]??id);button.onclick=()=>replay(id,0).catch(fail);el('examples').append(button);});
  const rows=report.matched.filter(m=>m.cohort==='held-out'&&m.pairs===2).map(m=>[
    graphLabel(report.graphs[m.graph]),'Δ '+fmt(m.contrasts.oppositeEdges.mean)+' ± '+fmt(m.contrasts.oppositeEdges.se),
    'Δ '+fmt(m.contrasts.diagnosticEnergy.mean)+' ± '+fmt(m.contrasts.diagnosticEnergy.se)]);
  el('compare').append(add('p','Charged plasma less passive dye. Each independent seed pairs identical initial signed occupations in both arms. Differences use the terminal sweep and one standard error.'),
    makeTable(['Native graph','Opposite neighbours','Field diagnostic'],rows));
  el('download').href=new URL(report.ledger.file,data).href;await replay(params.get('trial')||report.examples[0],params.get('sweep'));
}
init().catch(fail);
