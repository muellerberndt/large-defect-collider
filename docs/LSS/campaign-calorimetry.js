import {enumerateGraph,prepareReplay,simulate} from './campaign-equilibrium-core.js';
import {historyDigest} from './campaign-dynamics-core.js';
import {canonical} from './campaign-calorimetry-core.js';

const el=id=>document.getElementById(id),picker=el('picker'),canvas=el('native-graph');
const query=new URLSearchParams(location.search),data=new URL(query.get('dataBase')||'./data/',location.href);
if(!data.pathname.endsWith('/'))data.pathname+='/';
const words={cycle:'Six-station cycle',bypass:'Cycle with a side gate',disk:'Ten-station branched disk'};
const fmt=x=>x==null?'Unresolved':new Intl.NumberFormat('en-US',{maximumFractionDigits:4}).format(x);
const ci=x=>x?.length?x.map(fmt).join(' to '):'Unresolved';
const graphName=g=>'Level '+g.board.slice(1)+' · '+words[g.shape];
let report,rows,module,chosen,group,graph,phase,run,reader=0,at=0,positions=[],timer,serial=0;
function tag(name,text){const node=document.createElement(name);node.textContent=text;return node;}
function pair(dl,items){dl.replaceChildren(...items.map(([k,v])=>{const row=tag('div','');row.append(tag('dt',k),tag('dd',v));return row;}));}
function table(headers,rows){
  const t=tag('table',''),h=tag('thead',''),title=tag('tr',''),body=tag('tbody','');
  for(const heading of headers){const cell=tag('th',heading);cell.scope='col';title.append(cell);}h.append(title);
  for(const fields of rows){const tr=tag('tr','');for(const v of fields)tr.append(tag('td',v));body.append(tr);}t.append(h,body);return t;
}
function permalink(id,sweep){const url=new URL(location.href);url.searchParams.set('trial',id);url.searchParams.set('sweep',sweep);return url.href;}
async function read(url){
  const res=await fetch(url);if(!res.ok)throw Error('HTTP '+res.status+' reading '+url.pathname);return res.arrayBuffer();
}
async function verify(url,digest){
  const bytes=await read(url),hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  if([...hash].map(k=>k.toString(16).padStart(2,'0')).join('')!==digest)throw Error('Checksum mismatch for '+url.pathname);return bytes;
}
function status(message,error=false){el('status').textContent=message;el('status').dataset.error=error;}
function stop(){clearInterval(timer);timer=null;el('run').textContent='Play';}
function menu(id){
  const hit=id&&rows.find(r=>r.id===id);
  if(hit){picker.graph.value=hit.graph;picker.beta.value=hit.beta;}
  const batch=rows.filter(r=>r.graph===picker.graph.value&&r.beta===Number(picker.beta.value));
  picker.trial.replaceChildren(...batch.map((r,i)=>new Option('Preparation '+(i+1)+' · '+r.cohort,r.id)));
  if(hit)picker.trial.value=id;
}
function renderCanvas(c){
  const box=c.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1);
  c.width=Math.round(box.width*dpr);c.height=Math.round(box.height*dpr);
  const ctx=c.getContext('2d');ctx.scale(dpr,dpr);return {ctx,w:box.width,h:box.height};
}
function drawGraph(){
  if(!run)return;
  const {ctx,w,h}=renderCanvas(canvas),q=run.frames[at].word;
  const points=graph.nodes.map(n=>[n.x+n.y*.5,-Math.sqrt(3)*n.y*.5]);
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const scale=Math.min((w-50)/Math.max(1,x1-x0),(h-50)/Math.max(1,y1-y0));
  positions=points.map(([x,y])=>[(x-(x1+x0)/2)*scale+w/2,(y-(y1+y0)/2)*scale+h/2]);
  for(const [i,j] of phase.edgeIndices){
    ctx.strokeStyle=graph.side!=null&&[graph.nodes[i].offset,graph.nodes[j].offset].includes(graph.side)?'#dbbb79':'#4a6650';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(...positions[i]);ctx.lineTo(...positions[j]);ctx.stroke();
  }
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 15px monospace';
  for(const [i,[x,y]] of positions.entries()){
    const signed=q[i];ctx.beginPath();ctx.arc(x,y,signed?12:5,0,2*Math.PI);ctx.fillStyle=signed>0?'#abedb8':signed<0?'#b1cce4':'#526f57';ctx.fill();
    if(signed){ctx.fillStyle='#08140c';ctx.fillText(signed>0?'+':'−',x,y+.5);}
    if(i===reader){ctx.strokeStyle='#efd18b';ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(x,y,16,0,2*Math.PI);ctx.stroke();}
  }
}
function drawThermometer(){
  if(!chosen||!group)return;
  const {ctx,w,h}=renderCanvas(el('thermometer'));
  const arms=report.groups.filter(g=>g.graph===chosen.graph&&g.cohort===chosen.cohort),bins=report.geometry[chosen.graph].bins;
  const left=40,right=w-21,top=20,bottom=h-32;
  const min=Math.min(...arms.map(g=>Math.min(g.measured.terminalEnergy-g.measured.terminalEnergySE,g.stationary.energy)))-.03;
  const max=Math.max(...arms.map(g=>Math.max(g.measured.terminalEnergy+g.measured.terminalEnergySE,g.stationary.energy)))+.03;
  const x=b=>left+(right-left)*b/2,y=e=>bottom-(bottom-top)*(e-min)/(max-min);
  ctx.font='11px monospace';ctx.fillStyle='#adbfaf';ctx.strokeStyle='#324736';ctx.textAlign='right';
  for(let i=0;i<=4;i++){
    const val=min+(max-min)*i/4;ctx.fillText(val.toFixed(2),left-4,y(val)+3);ctx.beginPath();ctx.moveTo(left,y(val));ctx.lineTo(right,y(val));ctx.stroke();
  }
  ctx.strokeStyle='#e3eee5';ctx.lineWidth=2;ctx.beginPath();
  for(let i=0;i<=80;i++){const b=i/40,v=canonical(bins,group.measured.weights,b).energy;i?ctx.lineTo(x(b),y(v)):ctx.moveTo(x(b),y(v));}ctx.stroke();
  for(const g of arms){
    const xx=x(g.beta),e=g.measured.terminalEnergy,se=g.measured.terminalEnergySE,selected=g.beta===chosen.beta;
    ctx.strokeStyle=selected?'#e9c783':'#9ee6af';ctx.fillStyle=ctx.strokeStyle;ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(xx,y(e-se));ctx.lineTo(xx,y(e+se));ctx.stroke();ctx.beginPath();ctx.arc(xx,y(e),selected?4.5:3,0,2*Math.PI);ctx.fill();
    ctx.fillStyle='#b3c4b6';ctx.textAlign='center';ctx.fillText(g.beta.toString(),xx,bottom+14);
  }
  ctx.textAlign='center';ctx.fillText('Thermostat inverse temperature · β',(left+right)/2,h-2);
}
function cohortReadings(){
  const m=group.measured,model=group.stationary;const r=report.responses.find(r=>r.graph===chosen.graph&&r.cohort===chosen.cohort);
  const mid=r.comparisons.find(c=>c.betaLo===.75),wide=r.comparisons.find(c=>c.betaLo===.5);
  pair(el('fit'),[['Single-arm thermostat setting',fmt(chosen.beta)],['Inferred from terminal energies',fmt(m.fit.estimate)],
    ['Conditional 95% interval',ci(m.fit.profile95)],['Fit pooling every sector',fmt(m.unrestrictedFit.estimate)],
    ['Energy mean ± one SE',fmt(m.terminalEnergy)+' ± '+fmt(m.terminalEnergySE)],['Measured preparations',fmt(m.count)]]);
  const cases=report.groups.filter(g=>g.graph===chosen.graph&&g.cohort===chosen.cohort);
  el('summary').replaceChildren(table(['Thermostat β','Inferred β','Energy read','Entropy estimate, bits','Predicted entropy, bits'],
    cases.map(g=>[fmt(g.beta),fmt(g.measured.fit.estimate),fmt(g.measured.terminalEnergy),fmt(g.measured.binEntropyBits),fmt(g.stationary.configurationEntropyBits)])));
  el('temperature-caption').textContent=fmt(m.count)+' independent terminal preparations per thermostat setting in this '+chosen.cohort+
    ' cohort. Native transport sectors contain '+report.geometry[chosen.graph].sectorSizes.join(' and ')+' words. The prepared seed roster contributes '+m.sectorCounts.join(' and ')+' trials to them.';
  el('response').textContent='The heat-capacity meters compare independent terminal fluctuations at β = 1 with matched thermal perturbations on this graph. The entropy ratio samples the wider β = 0.5 to 1.5 range and uses natural logarithms.';
  pair(el('heat'),[['Fluctuation heat capacity at β = 1',fmt(r.fluctuationCapacity)],
    ['Exact differential capacity',fmt(r.exactDifferentialCapacity)],['Perturbation reading, β = 0.75 to 1.25',fmt(mid.capacityFromPerturbation)],
    ['Paired 95% interval',ci(mid.capacityBootstrap95)],['Predicted perturbation reading',fmt(mid.predictedSecantCapacity)],
    ['Observed entropy / energy secant',fmt(wide.entropySlope)+' inverse gaps'],
    ['Paired 95% interval, entropy / energy',ci(wide.entropySlopeBootstrap95)],['Predicted entropy / energy secant',fmt(wide.predictedEntropySlope)+' inverse gaps']]);
  pair(el('methods'),[['Schema',report.schema],['Terminal to accessible equilibrium, TV',group.terminalToSectorTV.toExponential(3)],
    ['Rust midpoint-grid finite-time TV bound',group.gridTVBound.toExponential(3)],['Finite-time energy prediction',fmt(group.finiteEnergy)],
    ['Stationary energy prediction',fmt(model.energy)],['Within-sector energy variance',fmt(model.withinVariance)],['Between-sector energy variance',fmt(model.betweenVariance)],
    ['Trial seed',chosen.seed],['Observer journal SHA-256',chosen.digest],['Native geometry SHA-256',report.geometry[chosen.graph].sha256],['Rust/Wasm SHA-256',report.engineSHA256]]);
  drawThermometer();
}
function render(){
  if(!run)return;const f=run.frames[at],q=f.word[reader],n=graph.nodes[reader];
  const potentials=[0,...phase.green.numer.map(row=>row.reduce((s,g,i)=>s+g*f.word[i+1]/phase.green.denom,0))];
  const ports=[];
  for(const [edge,[a,b]] of phase.edgeIndices.entries()){
    if(reader!==a&&reader!==b)continue;const side=Number(reader===b),peer=side?a:b,g=graph.gatewayFacts[edge];
    ports.push(['Port '+g.ports[side]+' · slot '+g.slots[side],'Δφ '+fmt(potentials[reader]-potentials[peer])]);
  }
  pair(el('local'),[['Native station',n.offset],['Signed occupation',q>0?'+1':q<0?'−1':'Vacant'],['Potential',fmt(potentials[reader])],...ports]);
  el('stage').textContent=at?'Sweep '+at:'Seeded preparation';el('timeline').value=at;el('previous').disabled=at===0;el('next').disabled=at===chosen.sweeps;
  el('trial-energy').textContent='Field survey '+fmt(f.diagnosticEnergy)+' gaps · cumulative bath intake less supply '+fmt(f.bathNet)+' gaps · '+fmt(f.accepted)+' accepted / '+fmt(f.attempts)+' proposed.';
  el('share').href=permalink(chosen.id,at);drawGraph();
}
async function replay(id,sweep=0){
  stop();const version=++serial;const entry=rows.find(r=>r.id===id);if(!entry)throw Error('Unknown calorimeter preparation.');
  status('Verifying native geometry and replaying thermometer history…');
  const info=report.geometry[entry.graph],bytes=await verify(new URL(info.file,data),info.sha256),fixture=JSON.parse(new TextDecoder().decode(bytes));
  const native=enumerateGraph(fixture,2),engine=await prepareReplay(fixture,module);
  const trace=simulate(engine,native,'plasma',entry.seed,entry.sweeps,true,entry.beta);
  if(await historyDigest(trace.journal)!==entry.digest)throw Error('Thermometer history differs from the release.');
  if(version!==serial)return;chosen=entry;graph=fixture;phase=native;run=trace;
  group=report.groups.find(g=>g.graph===entry.graph&&g.beta===entry.beta&&g.cohort===entry.cohort);
  at=Math.max(0,Math.min(entry.sweeps,Number.parseInt(sweep)||0));reader=Math.max(0,graph.nodes.findIndex(n=>n.offset===graph.center));
  el('station').replaceChildren(...graph.nodes.map((n,i)=>new Option(String(n.offset),i)));el('station').value=reader;
  el('timeline').max=entry.sweeps;el('experiment').hidden=false;el('graph-name').textContent=graphName(info);
  el('graph-size').textContent=info.stations+' stations · '+info.gateways+' gateways';
  menu(id);cohortReadings();render();history.replaceState(null,'',permalink(id,at));status('Verified thermometer history across '+fmt(entry.sweeps)+' native sweeps.');
}
function fail(err){status(err.message,true);}
for(const field of [picker.graph,picker.beta])field.onchange=()=>menu(null);
picker.onsubmit=e=>{e.preventDefault();replay(picker.trial.value).catch(fail);};
el('station').onchange=()=>{reader=Number(el('station').value);render();};
canvas.onclick=e=>{
  const box=canvas.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top,d=positions.map(([a,b])=>(a-x)**2+(b-y)**2);
  if(d.length){reader=d.indexOf(Math.min(...d));el('station').value=reader;render();}
};
el('timeline').oninput=()=>{stop();at=Number(el('timeline').value);render();};
el('previous').onclick=()=>{stop();at=Math.max(0,at-1);render();};el('next').onclick=()=>{stop();at=Math.min(chosen.sweeps,at+1);render();};
el('run').onclick=()=>{if(timer){stop();return;}if(at===chosen.sweeps)at=0;el('run').textContent='Pause';
  timer=setInterval(()=>{at++;render();if(at===chosen.sweeps)stop();},80);};
new ResizeObserver(()=>{drawGraph();drawThermometer();}).observe(document.querySelector('main'));
async function init(){
  report=JSON.parse(new TextDecoder().decode(await read(new URL('plasma-calorimetry.json',data))));
  if(report.schema!=='ldc.sector-calorimetry/v1')throw Error('Unsupported calorimeter release.');
  const [w,gz]=await Promise.all([verify(new URL('engine/lss.wasm',location.href),report.engineSHA256),verify(new URL(report.ledger.file,data),report.ledger.sha256)]);
  module=await WebAssembly.compile(w);rows=await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  picker.graph.replaceChildren(...Object.values(report.geometry).map(v=>new Option(graphName(v),v.name)));
  picker.beta.replaceChildren(...report.betas.map(b=>new Option(fmt(b),b)));el('download').href=new URL(report.ledger.file,data).href;
  const captions=['Conserved order','Held-out branched disk','Zero inverse temperature','Level 13 cold disk'];
  report.examples.forEach((id,i)=>{const btn=tag('button',captions[i]);btn.onclick=()=>replay(id,0).catch(fail);el('examples').append(btn);});
  await replay(query.get('trial')||report.examples[0],query.get('sweep'));
}
init().catch(fail);
