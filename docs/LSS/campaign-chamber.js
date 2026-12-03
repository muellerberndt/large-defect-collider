import {dataDirectory} from './asset-directory.js';
import {sha256} from './digest.js';
import {chamber,runChamber,diskArms,bypassArms,warmup,firstExposure,releaseSweep,finalSweep} from './thermal-chamber-core.js';
import {NativeThermalView} from './native-thermal-view.js';

const el=id=>document.getElementById(id),picker=el('picker'),params=new URLSearchParams(location.search),data=dataDirectory(params.get('dataBase'));
if(!data.pathname.endsWith('/'))data.pathname+='/';
const fmt=x=>x==null?'Unresolved':new Intl.NumberFormat('en-US',{maximumFractionDigits:4}).format(x);
const stamp=s=>new Date(s).toISOString().slice(11,19)+' UTC';
const scope=id=>id.endsWith('disk')?'Ten-station branched disk':'Cycle with one side gate';
const toURI=(id,sweep)=>{const url=new URL(location.href);url.searchParams.set('trial',id);url.searchParams.set('sweep',sweep);return url.href;};
let manifest,analysis,nativeAudit,wasm,trial,graph,result,arm,receipt,reader=0,at=0,timer,armGeneration=0,lastSeries=[];
const blocks=new Map();
function status(message,error=false){el('status').textContent=message;el('status').dataset.error=error;}
function fail(e){status(e.message,true);}
function tag(t,s){const n=document.createElement(t);n.textContent=s;return n;}
function dl(node,pairs){node.replaceChildren(...pairs.map(([k,v])=>{const row=tag('div','');row.append(tag('dt',k),tag('dd',v));return row;}));}
async function bytes(url,fresh=false){const r=await fetch(url,fresh?{cache:'no-store'}:{});if(!r.ok)throw Error('HTTP '+r.status+' reading '+url.pathname);return r.arrayBuffer();}
async function verified(url,hash){
  const b=await bytes(url),digest=new Uint8Array(await sha256(b));
  if([...digest].map(v=>v.toString(16).padStart(2,'0')).join('')!==hash)throw Error('Checksum mismatch for '+url.pathname);return b;
}
const screen=new NativeThermalView(el('native-graph'),i=>{reader=i;el('station').value=reader;render();});
function stop(){clearInterval(timer);timer=null;el('run').textContent='Play';}
function go(sweep){stop();at=Math.min(Math.max(0,sweep),finalSweep);render();}
async function block(number){
  const info=manifest.receipts.find(r=>r.block===number);
  if(!info)throw Error('Wall block '+number+' has not completed.');
  if(!blocks.has(info.sha256))blocks.set(info.sha256,(async()=>{
    const gz=await verified(new URL(info.file,data),info.sha256);
    const raw=await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
    if(raw.block!==number||raw.previousSHA256!==info.previousSHA256)throw Error('Durable UTC receipt chain differs.');
    return raw;
  })());return [info,await blocks.get(info.sha256)];
}
function updateArms(graphID){
  const list=graphID.endsWith('disk')?diskArms:bypassArms;
  picker.arm.replaceChildren(...list.map(a=>new Option(a.label,a.id)));
}
function updateCapture(){
  const first=manifest.receipts[0],last=manifest.receipts.at(-1);
  el('capture').textContent=last?fmt(manifest.receipts.length)+' of '+manifest.plannedBlocks+' UTC blocks recorded between '+stamp(first.started)+' and '+stamp(last.completed)+
    '. The ledger holds '+fmt(manifest.totals.trials)+' arm and seed preparations. Blocks are scheduled '+fmt(manifest.intervalWallMilliseconds/60000)+' minutes apart. Each model trajectory runs '+fmt(manifest.modelSweepsPerTrial)+' sweeps.':'Waiting for the first completed acquisition block.';
  if(nativeAudit?.throughBlock&&nativeAudit.blocks?.at(-1)?.sha256===manifest.receipts[nativeAudit.throughBlock-1]?.sha256)
    el('capture').textContent+=' An independent CPU receiver has verified '+fmt(nativeAudit.matchedSweepSnapshots)+' sweep snapshots through block '+nativeAudit.throughBlock+'.';
}
function drawMomentum(){
  if(!lastSeries.length)return;
  const c=el('response-chart'),box=c.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1),w=box.width,h=box.height;c.width=w*d;c.height=h*d;
  const ctx=c.getContext('2d');ctx.scale(d,d);
  const vals=lastSeries.flatMap(v=>[v.measured,v.predicted,v.lo,v.hi]).filter(Number.isFinite);
  const min=Math.min(0,...vals),upper=Math.max(.02,...vals),pad=(upper-min)*.08;
  const left=40,right=w-18,top=17,bottom=h-32,x=t=>left+(right-left)*t/finalSweep,y=p=>bottom-(bottom-top)*(p-(min-pad))/(upper-min+2*pad);
  ctx.font='11px monospace';ctx.textAlign='right';ctx.fillStyle='#b1c4b5';ctx.strokeStyle='#344c38';
  for(let i=0;i<=4;i++){const v=min+(upper-min)*i/4;ctx.beginPath();ctx.moveTo(left,y(v));ctx.lineTo(right,y(v));ctx.stroke();ctx.fillText(v.toFixed(2),left-3,y(v)+3);}
  for(const m of [warmup,firstExposure,releaseSweep]){ctx.strokeStyle='#8b7245';ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(x(m),top);ctx.lineTo(x(m),bottom);ctx.stroke();}
  ctx.setLineDash([]);ctx.lineWidth=1.8;ctx.strokeStyle='#e4f1e7';ctx.beginPath();
  lastSeries.forEach((v,i)=>i?ctx.lineTo(x(v.sweep),y(v.predicted)):ctx.moveTo(x(v.sweep),y(v.predicted)));ctx.stroke();
  lastSeries.forEach(v=>{ctx.strokeStyle='#a1e4b1';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x(v.sweep),y(v.lo));ctx.lineTo(x(v.sweep),y(v.hi));ctx.stroke();
    ctx.fillStyle='#9cddb0';ctx.beginPath();ctx.arc(x(v.sweep),y(v.measured),2.8,0,2*Math.PI);ctx.fill();});
  ctx.strokeStyle='#687b6a';ctx.setLineDash([2,4]);ctx.beginPath();ctx.moveTo(x(at),top);ctx.lineTo(x(at),bottom);ctx.stroke();ctx.setLineDash([]);
  ctx.textAlign='center';ctx.fillStyle='#b3c4b6';for(const t of [0,320,832,1344])ctx.fillText(String(t),x(t),bottom+13);ctx.fillText('Native sweep',(right+left)/2,h-2);
}
function displayReceipt(){
  if(!trial||!receipt||!result)return;
  const native=nativeAudit?.blocks.find(b=>b.block===receipt.block&&b.sha256===receipt.sha256);
  dl(el('receipt'),[['Booked UTC start',receipt.scheduled],['Observed UTC start',receipt.started],['Start delay in wall seconds',fmt((Date.parse(receipt.started)-Date.parse(receipt.scheduled))/1000)],['Observed UTC completion',receipt.completed],['Preparation seed',trial.seed],['Native sweep clock',fmt(finalSweep)],
    ['Native CPU block comparison',native?fmt(native.matchedSweepSnapshots)+' matching sweep snapshots':'Independent native audit pending'],
    ['Maximum field closure residual',result.maxFieldResidual.toExponential(3)],['Maximum bath closure residual',result.maxBathResidual.toExponential(3)],
    ['Run SHA-256',trial.digest],['Block SHA-256',receipt.sha256],['Prior block',receipt.previousSHA256??'First acquisition'],['Chamber Wasm SHA-256',manifest.engineSHA256]]);
}
async function readOptional(file){
  try{return JSON.parse(new TextDecoder().decode(await bytes(new URL(file,data),true)));}catch(_){return null;}
}
function cohort(){
  if(!analysis||analysis.headSHA256!==manifest.receipts.at(-1)?.sha256){
    lastSeries=[];el('comparison-caption').textContent='The finite forecast will appear when the current completed block has been verified.';el('comparison').replaceChildren();return;
  }
  const graphID=trial.graph,id=trial.arm,selected=analysis.throughBlock;
  if(graphID.endsWith('disk')){
    if(arm.mode!=='plasma'){
      lastSeries=analysis.disk.moment.map(v=>({sweep:v.sweep,measured:0,predicted:0,lo:0,hi:0}));
      el('comparison-caption').textContent='Across '+analysis.disk.seeds+' matched seeds, passive carriers show the same complete occupancy and proposal histories with a pulsed or held thermostat.';
      dl(el('comparison'),[['Measured signed-dye pulse/hold pairs',fmt(analysis.disk.neutralMatched)],['Measured unsigned pulse/hold pairs',fmt(analysis.disk.unsignedMatched)],['Compared checkpoints',fmt(analysis.disk.moment.length)]]);
    }else{
      const key=id==='hold'?'orientation':id==='hot-cold'?'hot-minus-hold':'cold-minus-hold';
      lastSeries=analysis.disk.moment.map(v=>{const c=v.contrasts[key];return {sweep:v.sweep,measured:c.mean,predicted:c.predicted,lo:c.mean-c.se,hi:c.mean+c.se};});
      const end=lastSeries.at(-1),reset=lastSeries.find(v=>v.sweep===320);
      el('comparison-caption').textContent=fmt(analysis.disk.seeds)+' matched seed pairs through UTC block '+selected+'. '+(id==='hold'?'Energy of hot→cold preparations less cold→hot.':'Pulsed field energy less its matched held-bath preparation.')+' Error bars are one paired standard error.';
      dl(el('comparison'),[['Difference on return to β = 1',fmt(reset.measured)+' ± '+fmt(reset.hi-reset.measured)],['Exact return difference',fmt(reset.predicted)],
        ['Difference 1,024 sweeps after return',fmt(end.measured)+' ± '+fmt(end.hi-end.measured)],['Exact finite residual after 1,024 sweeps',end.predicted.toExponential(3)]]);
    }
  }else{
    const unsigned=arm.mode==='gas',requested=unsigned?id.replace('unsigned-','dye-'):id,series=analysis.bypass[requested];
    lastSeries=series.timeline.map(v=>({sweep:v.sweep,measured:v.probability,predicted:v.predicted,lo:v.interval95[0],hi:v.interval95[1]}));
    const end=series.timeline.at(-1);el('comparison-caption').textContent=(unsigned?'Matched passive signed-dye reference. ':'')+
      fmt(series.count)+' independent preparations started with an empty side station. The plot counts records that display four signs in a different cyclic order from their own initial reading. Error bars are Wilson 95% intervals.';
    dl(el('comparison'),[['Visible final four-sign records',fmt(end.visible)],['Final order differs from initial',fmt(end.changed)+' / '+fmt(series.count)],
      ['Observed / predicted fraction',fmt(end.probability)+' / '+fmt(end.predicted)],['Observer-confirmed closures',fmt(series.actualClosures)],['Unclosed at the deadline',fmt(series.closureTimeouts)]]);
  }
  drawMomentum();
}
function render(){
  if(!result)return;const f=result.frames[at],q=f.word[reader],n=graph.nodes[reader],links=[];
  graph.edges.forEach(([a,b],i)=>{if(n.offset!==a&&n.offset!==b)return;const side=Number(n.offset===b);links.push(['Gate '+graph.gatewayFacts[i].slots[side]+' · port '+graph.gatewayFacts[i].ports[side],String(side?a:b)]);});
  dl(el('local'),[['Station',n.offset],['Local occupation',q===0?'Vacant':arm.mode==='gas'?'Unsigned carrier':q>0?'+1':'−1'],...links]);
  const summary=[['Accepted / proposed',fmt(f.accepted)+' / '+fmt(f.attempts)],['Field energy',fmt(f.energy)+' graph units'],['Bath intake less supply',fmt(f.bathNet)+' graph units']];
  if(arm.pulse)summary.push(['Programmed bath β',fmt(f.beta)]);
  if(arm.gate)summary.push(['Side-gate access',f.gate?'Open':'Closed'],['Recorded side crossings',fmt(f.crossings)],
    ['Four-sign cyclic order',arm.mode==='gas'?'Unsigned carrier':f.order??'Side station occupied'],['Order changes observed',arm.mode==='gas'?'Unsigned carrier':fmt(f.changes)]);
  dl(el('joined'),summary);el('stage').textContent=at?'Sweep '+at:'Seeded preparation';el('timeline').value=at;el('previous').disabled=!at;el('next').disabled=at===finalSweep;
  const cmd=result.commands.filter(c=>c.sweep<at||at===0&&c.sweep===0).at(-1);
  el('command').textContent=cmd?'Last setting change after sweep '+cmd.sweep+' · '+(cmd.type==='gate'?'side gate '+(cmd.value?'opened':'closed'):'thermostat β = '+fmt(cmd.value))+
    ' · before and after field surveys both read '+fmt(cmd.fieldBefore)+'.':'The original preparation is being held.';
  el('share').href=toURI(trial.id,at);screen.read(f.word,reader,f.gate);drawMomentum();
}
async function replay(id,sweep=0){
  stop();const ticket=++armGeneration,match=id.match(/-b(\d+)-r\d+$/);
  if(!match)throw Error('Unknown chamber preparation.');status('Checking the durable receipt and rerunning the native chamber…');
  const [r,book]=await block(Number(match[1])),row=book.trials.find(a=>a.id===id);if(!row)throw Error('Unregistered preparation.');
  const info=manifest.graphs[row.graph],payload=await verified(new URL(info.file,data),info.sha256),native=JSON.parse(new TextDecoder().decode(payload));
  const apparatus=await chamber(native,wasm),trace=await runChamber(apparatus,row,true);
  if(trace.digest!==row.digest)throw Error('Native chamber replay differs from the UTC block receipt.');
  if(ticket!==armGeneration)return;await screen.load(native,info.sha256,data);if(ticket!==armGeneration)return;
  trial=row;result=trace;receipt=r;graph=native;arm=(trial.graph.endsWith('disk')?diskArms:bypassArms).find(a=>a.id===trial.arm);at=Math.min(finalSweep,Math.max(0,Number.parseInt(sweep)||0));
  reader=Math.max(0,graph.nodes.findIndex(n=>n.offset===graph.center));el('station').replaceChildren(...graph.nodes.map((n,i)=>new Option(n.offset+(n.offset===graph.side?' · side station':''),i)));el('station').value=reader;
  picker.graph.value=row.graph;updateArms(row.graph);picker.arm.value=row.arm;picker.block.value=row.block;picker.replica.value=row.replica;
  el('graph-name').textContent='Level 202 · '+scope(row.graph);el('graph-size').textContent=info.stations+' icosahedra · '+info.gateways+' native gateways';
  el('download').href=new URL(receipt.file,data).href;el('experiment').hidden=false;
  const jump=el('jumps');jump.replaceChildren();
  const stops=arm.pulse?[[192,'End warm-up'],[257,'Second bath'],[321,'Return to β = 1'],[1344,'Final reading']]:
    [[193,'Gate-pulse onset'],[trace.actualClosure==null?321:trace.actualClosure+1,trace.actualClosure==null?'Return window':'Observed closure'],[1344,'Final reading']];
  for(const [t,caption] of stops){const b=tag('button',caption);b.onclick=()=>go(t);jump.append(b);}
  const firstSwitch=trace.frames.find(f=>f.order&&trace.initialOrder&&f.order!==trace.initialOrder);
  if(firstSwitch){const b=tag('button','First changed sign order');b.onclick=()=>go(firstSwitch.sweep);jump.append(b);}
  displayReceipt();
  cohort();render();history.replaceState(null,'',toURI(id,at));status('Verified against wall block '+r.block+' · '+stamp(r.completed));
}
picker.graph.onchange=()=>updateArms(picker.graph.value);
picker.onsubmit=e=>{e.preventDefault();replay(picker.graph.value+'-wall-'+picker.arm.value+'-b'+picker.block.value+'-r'+picker.replica.value).catch(fail);};
el('station').onchange=()=>{reader=Number(el('station').value);render();};el('timeline').oninput=()=>go(Number(el('timeline').value));el('previous').onclick=()=>go(at-1);el('next').onclick=()=>go(at+1);
el('run').onclick=()=>{if(timer){stop();return;}if(at===finalSweep)at=0;el('run').textContent='Pause';timer=setInterval(()=>{at++;render();if(at===finalSweep)stop();},80);};
new ResizeObserver(()=>drawMomentum()).observe(document.querySelector('main'));
async function refreshCapture(){
  const newer=JSON.parse(new TextDecoder().decode(await bytes(new URL('thermal-chamber.json',data),true)));
  if(newer.schema!==manifest.schema||newer.engineSHA256!==manifest.engineSHA256)throw Error('The chamber capture was replaced. Reload to inspect it.');
  if(newer.receipts.length>=manifest.receipts.length){
    const active=picker.block.value;manifest=newer;
    picker.block.replaceChildren(...manifest.receipts.map(r=>new Option(r.block+' · '+stamp(r.started),r.block)));
    if(active)picker.block.value=active;
    [analysis,nativeAudit]=await Promise.all([readOptional('thermal-chamber-analysis.json'),readOptional('thermal-chamber-native-audit.json')]);
    updateCapture();if(trial){cohort();displayReceipt();}
  }
  if(manifest.status!=='complete'||analysis?.headSHA256!==manifest.receipts.at(-1)?.sha256||nativeAudit?.throughBlock!==manifest.receipts.length)
    setTimeout(()=>refreshCapture().catch(fail),30000);
}
async function init(){
  manifest=JSON.parse(new TextDecoder().decode(await bytes(new URL('thermal-chamber.json',data),true)));if(manifest.schema!=='ldc.live-thermal-chamber/v1')throw Error('Unknown live chamber schema.');
  const w=await verified(new URL('engine/thermal-chamber.wasm',import.meta.url),manifest.engineSHA256);wasm=await WebAssembly.compile(w);
  [analysis,nativeAudit]=await Promise.all([readOptional('thermal-chamber-analysis.json'),readOptional('thermal-chamber-native-audit.json')]);
  updateCapture();picker.graph.replaceChildren(...Object.keys(manifest.graphs).map(k=>new Option('Level 202 · '+scope(k),k)));
  picker.block.replaceChildren(...manifest.receipts.map(r=>new Option(r.block+' · '+stamp(r.started),r.block)));
  picker.replica.replaceChildren(...Array.from({length:manifest.seedsPerBlockGraph},(_,i)=>new Option(String(i+1),i+1)));
  const cases=[['l202-bypass-wall-pulse-b1-r1',333,'Freeze a changed sign order'],['l202-disk-wall-hot-cold-b1-r1',321,'Reverse a bath pulse'],['l202-disk-wall-cold-hot-b1-r1',321,'Reverse pulse order'],['l202-disk-wall-unsigned-pulse-b1-r1',321,'Unsigned control']];
  for(const [id,t,name] of cases){const b=tag('button',name);b.onclick=()=>replay(id,t).catch(fail);el('examples').append(b);}
  if(manifest.receipts.length)await replay(params.get('trial')||cases[0][0],params.get('sweep')??cases[0][1]);
  if(manifest.status!=='complete'||nativeAudit?.throughBlock!==manifest.receipts.length)setTimeout(()=>refreshCapture().catch(fail),30000);
}
init().catch(fail);
