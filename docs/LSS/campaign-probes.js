import {configureGraph,runProbe,trialMenu} from './probe-instruments.js';
const el=id=>document.getElementById(id);
const page=new URL(location.href),query=page.searchParams,site=new URL('./',location.href);
const assets=new URL(query.get('dataBase')||'data/',site);
if(!assets.pathname.endsWith('/'))assets.pathname+='/';
const labels={port:'Native port interferometer',beam:'Flying one-quantum probe',gap:'Rest-gap spectroscopy',recoil:'Recoil and stopping weight',colour:'Three-colour binding'};
const facets={port:['tag','port','sign','word','analyzer','marked'],beam:['ring','direction','word','pickup'],
  gap:['gap','speed','dt','bits'],recoil:['gap','incoming','process','quantum'],colour:['preparation','command','coupling']};
const fieldNames={tag:'Target preparation',port:'Material port',sign:'Pulse sign',word:'Port word',analyzer:'Exit analyzer',
  marked:'Path marker',ring:'Launch ring',direction:'Launch station',pickup:'Target detector',gap:'Reference gap',speed:'Guide speed',dt:'Clock step',
  bits:'Antenna bits',incoming:'Incident energy',process:'Collision setting',quantum:'Meter spacing',preparation:'Colour preparation',
  command:'Colour turn',coupling:'Neighbor coupling'};
let fixtureData,words,kernel,report,hashes,menu,indices,cfg,patch,result,frame=0,timer,nodeRead=-1,generation=0;
const nd=new Intl.NumberFormat('en-US',{maximumFractionDigits:5});
const val=v=>v==null?'Unresolved':typeof v==='number'?nd.format(v):String(v);
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
function appLink(path,parameters={},hash='') {
  const url=new URL(path,site);
  for(const [k,v] of Object.entries(parameters))url.searchParams.set(k,v);
  if(query.has('dataBase'))url.searchParams.set('dataBase',assets.href);
  url.hash=hash;return url.href;
}
function metric(list,key,value) {
  const group=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
  dt.textContent=key;dd.textContent=typeof value==='number'?val(value):value;
  group.append(dt,dd);list.append(group);
}
function table(head,rows) {
  const host=el('table');host.replaceChildren();
  const t=document.createElement('table'),h=t.createTHead().insertRow(),b=t.createTBody();
  for(const label of head){const c=document.createElement('th');c.scope='col';c.textContent=label;h.append(c);}
  for(const data of rows){const row=b.insertRow();for(const v of data){const c=row.insertCell();c.textContent=val(v);}}
  host.append(t);
}
function optionName(k,v){
  if(k==='pickup')return ['Phase only','25% absorption','Fully absorbing'][v];
  if(k==='direction')return v?'Last in ring':'First in ring';
  if(k==='marked')return v?'Recorded':'Unmarked';
  if(k==='word'&&cfg.kind==='beam')return v===0?'Idle':v+' × π/6';
  return String(v);
}
function selectInputs(){
  el('kind').value=cfg.kind;el('fixture').value=String(cfg.fixture);
  const settings=menu.filter(x=>x.fixture===cfg.fixture&&x.kind===cfg.kind),host=el('facets');host.replaceChildren();
  for(const key of facets[cfg.kind]){
    const label=document.createElement('label'),s=document.createElement('select');
    label.textContent=fieldNames[key];s.name=key;
    const opts=[...new Set(settings.map(x=>x[key]))];
    for(const v of opts)s.add(new Option(optionName(key,v),String(v)));
    s.value=String(cfg[key]);label.append(s);host.append(label);
    s.onchange=()=>{const next=settings.find(c=>facets[cfg.kind].every(k=>k===key?String(c[k])===s.value:c[k]===cfg[k]));show(next);};
  }
}
const refs={port:'Port calibration uses the registered weak turn on a separately heralded copy. A coherent bypass and a new exit pointer measure its phase. The original archive has no such path pointer.',
 beam:'A one-quantum comparison walk splits at each native station and crosses one physical gateway per tick. The tagged site conditions a signed antipodal word on the probe path. Absorption writes an instrument quantum to a storage register. The finite patch boundary reflects.',
 gap:'Two nonzero modes determine the intercept and slope of the dispersion curve from quantized local antenna traces. Three other modes, including the uniform mode, were held out. This scalar field and its clock were added to the patch.',
 recoil:'A reference target starts at rest on a one-dimensional optical bench assigned to the forming gateway. Incoming and outgoing light, the target impulse, an internal excitation register and a stopping weight have separate digitized readings.',
 colour:'Three externally prepared colour stocks occupy a connected three-station path. Each adjacent exchange coupling pays −J on the antisymmetric channel. A breakup comparison parks the third stock four rings from the centre and keeps the original pair together.'};
function fillReadings(){
  const r=result.reading, dl=el('readings');dl.replaceChildren();el('protocol').textContent=refs[cfg.kind];
  const m=(k,v)=>metric(dl,k,v);
  const percent=(a,n)=>(100*a/n).toFixed(2)+'%';
  if(cfg.kind==='port'){
    m('Target · partner',r.source+' · '+r.herald);m('Positive exit readings',r.exit_plus+' / '+r.shots+' ('+percent(r.exit_plus,r.shots)+')');
    m('Stock changed weak branch',r.stock_flip_clicks==null?'Vacancy control':r.stock_flip_clicks+' / '+r.shots);
    const c=report.charge_calibrations.find(x=>x.fixture===cfg.fixture&&x.tag===cfg.tag);
    m('24-word signed charge comparison',val(c.observed)+' ± '+val(c.simultaneous_99_halfwidth)+' (joint 99%)');
    el('inference').textContent='Antipodal words give both weak branches the same phase. One selected word can disturb the internal stock. The signed 24-word comparison resolves the charge channel.';
    table(['Probe exit','Upper / vacancy bucket','Lower stock'],[['Positive',r.joint_exit_stock[0],r.joint_exit_stock[1]],['Negative',r.joint_exit_stock[2],r.joint_exit_stock[3]]]);
  }else if(cfg.kind==='beam'){
    m('Launched copies',r.shots);m('Target / distant detector',r.target_clicks+' / '+r.witness_clicks);m('Survived the exposure',r.no_click);
    m('Energy delivered to weights',r.deposited_quanta+' instrument quanta');m('First target tick / gateway distance',val(r.first_target_tick)+' / '+r.target_distance);
    m('First-record entropy',val(r.first_record_entropy_bits)+' bits');
    el('inference').textContent='Each copy writes at most one click. A dark output in a finite exposure records no click by that deadline. Proving a native photon needs a released electromagnetic response and an independent propagation calibration.';
    table(['Reader','Native observer','First observed tick','Observed clicks','Predicted probability'],
      [['Target',r.target,r.first_target_tick,r.target_clicks,r.expected_target],['Witness',r.witness,r.first_witness_tick,r.witness_clicks,r.expected_witness]]);
  }else if(cfg.kind==='gap'){
    m('Fitted rest angular frequency',val(r.rest_frequency));m('Digitization interval',r.rest_frequency_interval.map(val).join(' – '));
    m('Uniform-mode held reading',r.held_zero_frequency);m('Fitted guide speed',r.speed);m('Held predictions',r.held_passes+' / '+r.held_modes);
    m('Rest energy of the added mode',val(r.control_rest_energy)+' ℏ / clock unit');
    m('E₀ / calibrated c²',val(r.reference_rest_mass)+' guide mass units');
    el('inference').textContent='The graph survey supplies the mode shapes. Two local signed amplitudes per mode constrain its frequency. Identifying any of these modes with the native weak stock would require the same clock, momentum and energy response for that stock.';
    table(['Held mode λ','Observed squared dispersion','Predicted from two other modes','Overlap'],
      result.held.map(c=>[c.lambda,c.observed.map(val).join(' – '),c.predicted.map(val).join(' – '),c.passed?'Yes':'No']));
  }else if(cfg.kind==='recoil'){
    m('Incident / outgoing photon',val(r.incident_energy)+' / '+val(r.outgoing_energy));m('Target impulse × c',r.impulse_c);
    m('Stopping weight · kinetic gain',r.stopping_gain);m('Internal excitation weight',r.internal_gain);
    m('Initial rest energy from meters',val(r.rest_energy));m('Meter interval',r.rest_interval?r.rest_interval.map(val).join(' – '):'Kinetic gain unresolved');
    m('Energy balance residual',r.balance);
    el('inference').textContent='For a positive resolved stopping gain K, the final rest energy is ((cp)² − K²)/(2K). Subtract the internal gain to recover the initial target. Each number here uses the reference bench’s energy unit.';
    table(['Rest estimation','Energy in bench units'],[['Separate stopping and internal meters',r.rest_energy],['Treat all photon loss as kinetic',r.loss_only_estimate],['Catalogue target from native records',null]]);
  }else{
    m('Participating observers',r.held_stations.join(' · '));m('Colour-singlet returns',r.singlet_returns+' / '+r.shots);
    m('One-station colour entropy',r.local_colour_entropy_bits.map(val).join(' / ')+' bits');
    m('Intact exchange energy',r.coupled_energy);m('Dimer + separated stock',r.dimer_plus_spectator_energy);
    m('Work of separation',val(r.separation_work)+' model gaps');
    el('inference').textContent='The colour returns test a finite singlet preparation. Its separation energy belongs to the switchable exchange Hamiltonian. A physical hadron requires a freely formed colour-singlet bound excitation with an independently observed breakup threshold.';
    table(['Local observer','Probabilities for the three colour readings'],r.held_stations.map((n,i)=>[n,result.localColours[i].map(val).join(' / ')]));
  }
  const arch=el('archive-record');arch.replaceChildren();
  for(const [key,value] of Object.entries({'Footprint':patch.id,'Shape':patch.records.shape.replaceAll('_',' '),'Forming source':patch.formation.source_offset,
    'Repair marks':patch.records.edges,'Site / bond work':val(patch.records.site_work_gaps)+' / '+val(patch.records.bond_work_half_gaps/2)+' apparatus gaps',
    'Sharp endpoint entropy change':val(patch.records.endpoint_load_entropy_change_nats)+' nats','Third-receiver lower / upper Z':patch.records.lower_z+' / '+patch.records.upper_z}))metric(arch,key,value);
  el('replay').href=appLink('./',{board:cfg.board,id:cfg.fixture,observer:'receiver',stage:'delivery'});
}
function paper(canvas) {
  const box=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio,2);
  const w=box.width,h=box.height;
  if(!w||!h)return null;
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);}
  const ctx=canvas.getContext('2d');ctx.setTransform(ratio,0,0,ratio,0,0);ctx.fillStyle='#030904';ctx.fillRect(0,0,w,h);
  return {ctx,w,h};
}
const green='#94efaa',amber='#edbd74',muted='#52765a';
function line(ctx,a,b,stroke,width=1){ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
function dot(ctx,p,r,ink){ctx.beginPath();ctx.arc(...p,r,0,2*Math.PI);ctx.fillStyle=ink;ctx.fill();}
let points=[];
function paintGraph(){
  if(!patch||!result)return;
  const scene=paper(el('frame'));if(!scene)return;
  const {ctx,w,h}=scene;
  const ext=[0,1].map(i=>[Math.min(...patch.positions.map(p=>p[i])),Math.max(...patch.positions.map(p=>p[i]))]);
  const scale=Math.min((w-65)/(ext[0][1]-ext[0][0]),(h-60)/(ext[1][1]-ext[1][0]));
  points=patch.positions.map(([x,y])=>[w/2+scale*(x-(ext[0][0]+ext[0][1])/2),h/2-scale*(y-(ext[1][0]+ext[1][1])/2)]);
  for(const [a,,b] of patch.ports)line(ctx,points[a],points[b],'#294b34');
  const r=result.reading,anchors=new Map();
  if(cfg.kind==='beam'){anchors.set(r.emitter,'Emitter');anchors.set(r.target,'Target');anchors.set(r.witness,'Witness');}
  else if(cfg.kind==='gap'){result.surveyed[1].stations.forEach((n,i)=>anchors.set(n,'Antenna '+(i+1)));}
  else if(cfg.kind==='colour'){r.held_stations.forEach((n,i)=>anchors.set(n,'ABC'[i]));anchors.set(r.parked_station,'Parked arm');}
  else {anchors.set(patch.formation.partner_offset,cfg.kind==='recoil'?'Light meter':'Herald');anchors.set(patch.formation.source_offset,'Target');}
  let power=null;
  if(cfg.kind==='beam')power=result.frames[frame].cells;
  patch.nodes.forEach((n,i)=>{
    const value=power?.[i]??0;
    const ink=anchors.has(n)?amber:value>1e-7?green:muted;
    dot(ctx,points[i],anchors.has(n)?4.5:value>1e-7?3+Math.min(12,22*Math.sqrt(value)):2.5,ink);
  });
  ctx.font='11px ui-monospace,monospace';
  const used=[];
  for(const [n,label] of anchors){
    const [x,y]=points[patch.nodes.indexOf(n)];
    let dy=-9;
    if(used.some(([xx,yy])=>Math.abs(xx-x)<53&&Math.abs(yy-y)<18))dy=16;
    ctx.strokeStyle='#030904';ctx.lineWidth=4;ctx.strokeText(label,x+5,y+dy);ctx.fillStyle=amber;ctx.fillText(label,x+5,y+dy);used.push([x,y]);
  }
  if(nodeRead>=0){const [x,y]=points[nodeRead];ctx.beginPath();ctx.arc(x,y,8,0,2*Math.PI);ctx.strokeStyle='#e6ffe8';ctx.lineWidth=1;ctx.stroke();}
  const station=nodeRead>=0?' Selected observer '+patch.nodes[nodeRead]+(power?' · predicted local click weight '+val(power[nodeRead]):'')+'.':'';
  const key=cfg.kind==='beam'?'Green size gives the predicted local click weight on a separate reset copy. The two absorbing stations write the counted clicks.':
    'Green links are reciprocal native gateways. Amber identifies the participating observers. Select any station to read its address.';
  el('plot-key').textContent=key+station;
  el('tick-number').textContent=String(frame);
}
function series(canvas,lines,zero=false){
  const s=paper(canvas);if(!s)return;
  const {ctx,w,h}=s,px=34,py=15;
  const nums=lines.flatMap(l=>l.ys),hi=Math.max(zero?1e-9:0,...nums),lo=Math.min(0,...nums);
  const y=v=>h-py-((h-2*py)*(v-lo)/(hi-lo||1)),x=(i,n)=>px+i*(w-px-13)/(n-1);
  line(ctx,[px,y(0)],[w-12,y(0)],'#43634a');
  ctx.font='10px ui-monospace,monospace';ctx.fillStyle='#9cb8a1';ctx.fillText(val(hi),2,py+3);
  for(const {ys,ink} of lines){
    ctx.beginPath();ys.forEach((v,i)=>{const p=[x(i,ys.length),y(v)];i?ctx.lineTo(...p):ctx.moveTo(...p);});ctx.strokeStyle=ink;ctx.lineWidth=1.7;ctx.stroke();
  }
  if(cfg.kind==='beam'||cfg.kind==='gap'){
    const xx=x(frame,lines[0].ys.length);line(ctx,[xx,py],[xx,h-py],'#c1d2c3');
  }
}
function bars(canvas,names,values){
  const s=paper(canvas);if(!s)return;
  const {ctx,w,h}=s,hi=Math.max(1e-8,...values.map(Math.abs));
  const negative=values.some(v=>v<0),mid=negative?h*.48:h-29,range=negative?h*.35:h-56;
  line(ctx,[8,mid],[w-8,mid],'#486a50');
  values.forEach((v,i)=>{
    const width=(w-20)/values.length,left=10+width*i,vh=range*Math.abs(v)/hi;
    ctx.fillStyle=i%2?amber:green;ctx.fillRect(left+width*.18,v>=0?mid-vh:mid,width*.64,Math.max(.6,vh));
    ctx.fillStyle='#c2d2c5';ctx.font='11px ui-monospace,monospace';ctx.textAlign='center';ctx.fillText(names[i],left+width*.5,h-11,width-3);
  });ctx.textAlign='start';
}
function paintMeters(){
  if(!result)return;
  const r=result.reading,c=el('meters');let text='';
  if(cfg.kind==='beam'){
    series(c,[{ys:result.targets,ink:green},{ys:result.witnesses,ink:amber}]);
    text='Green · target first-click counts. Amber · witness first-click counts. Horizontal axis · instrument ticks.';
  }else if(cfg.kind==='gap'){
    series(c,result.surveyed[1].samples.map((ys,i)=>({ys,ink:i?amber:green})));
    text='Two independently digitized station antennas during the first fitted nonzero mode. Horizontal axis · local clock ticks.';
  }else if(cfg.kind==='recoil'){
    bars(c,['Incoming','Outgoing','Stop','Internal'],[r.incident_energy,r.outgoing_energy,r.stopping_gain,r.internal_gain]);
    text='Energy registers in calibrated comparison gaps. The outgoing photon, stopping weight and internal weight account for the input.';
  }else if(cfg.kind==='colour'){
    bars(c,['Singlet','Pair A–B','Pair B–C'],[r.singlet_returns,...r.pair_antisymmetric].map(n=>n/r.shots));
    text='Fractions of positive readings on separate matched preparations. Each pair reader tests the antisymmetric colour channel.';
  }else{
    bars(c,['+ upper','+ lower','− upper','− lower'],r.joint_exit_stock);
    text='Joint counts for the probe exit and the stock reader. For the vacant control the upper bucket holds the blank register.';
  }
  el('meter-legend').textContent=text;
}
async function show(selected){
  if(!selected)return;
  stop();frame=0;nodeRead=-1;
  cfg=selected;patch=fixtureData.cases.find(p=>p.id===cfg.fixture);configureGraph(kernel,patch);
  result=runProbe(cfg,patch,kernel,true,words);
  const id=++generation;
  selectInputs();fillReadings();
  el('board').textContent=(cfg.board==='l13'?'Level 13':'Level 202')+' · '+patch.nodes.length+' observers';
  el('graph-heading').textContent='Native '+patch.radius+'-ring patch';
  el('reader-controls').hidden=!['gap','beam'].includes(cfg.kind);el('tick').max=cfg.ticks??0;el('tick').value=0;
  el('permalink').href=appLink('campaign-probes.html',{trial:cfg.id});
  history.replaceState(null,'',el('permalink').href);
  el('command').textContent='node tools/probe-campaign.mjs --trial '+cfg.id+' --detail';
  el('loading').hidden=true;el('bench').hidden=false;paintGraph();paintMeters();
  if(!globalThis.crypto?.subtle){el('validation').textContent='Executed locally · digest check requires a secure connection';return;}
  const actual=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(result.reading))));
  if(id!==generation)return;
  const ordinal=indices.get(cfg.id),expected=hex(hashes.slice(32*ordinal,32*(ordinal+1)));
  el('validation').textContent=actual===expected?'Local replay matches the campaign receipt · '+actual.slice(0,12):'Replay differs from the published receipt';
}
function stop(){clearInterval(timer);timer=undefined;el('play').textContent='Play';}
el('settings').onsubmit=e=>e.preventDefault();
el('kind').onchange=()=>show(menu.find(c=>c.fixture===cfg.fixture&&c.kind===el('kind').value));
el('fixture').onchange=()=>show(menu.find(c=>c.fixture===Number(el('fixture').value)&&c.kind===cfg.kind&&facets[cfg.kind].every(k=>c[k]===cfg[k])));
el('tick').oninput=()=>{frame=Number(el('tick').value);stop();paintGraph();paintMeters();};
el('play').onclick=()=>{if(timer){stop();return;}if(frame===cfg.ticks)frame=0;el('play').textContent='Pause';
  timer=setInterval(()=>{frame++;el('tick').value=frame;paintGraph();paintMeters();if(frame>=cfg.ticks)stop();},150);};
el('frame').onclick=e=>{const rect=e.currentTarget.getBoundingClientRect();let best=16**2,pick=-1;
  points.forEach(([x,y],i)=>{const d=(x-e.clientX+rect.left)**2+(y-e.clientY+rect.top)**2;if(d<best){pick=i;best=d;}});nodeRead=pick;paintGraph();};
new ResizeObserver(()=>{paintGraph();paintMeters();}).observe(el('bench'));
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
async function load(url,format){const response=await fetch(url);if(!response.ok)throw Error('Unable to load '+url.pathname);return response[format]();}
(async()=>{
  [fixtureData,words,report,hashes,kernel]=await Promise.all([
    load(new URL('probe-fixtures.json',assets),'json'),load(new URL('probe-port-words.json',assets),'json'),
    load(new URL('probe-campaign.json',assets),'json'),load(new URL('probe-receipts.bin',assets),'arrayBuffer'),
    load(new URL('engine/instruments.wasm',site),'arrayBuffer').then(bytes=>WebAssembly.instantiate(bytes)).then(m=>m.instance.exports)]);
  menu=trialMenu(fixtureData);indices=new Map(menu.map((c,i)=>[c.id,i]));
  if(menu.length!==report.completed||hashes.byteLength!==menu.length*32)throw Error('Campaign inputs and receipts have different release lengths.');
  for(const [key,name] of Object.entries(labels))el('kind').add(new Option(name,key));
  for(const p of fixtureData.cases)el('fixture').add(new Option((p.board==='l202'?'L202':'L13')+' · '+p.id,p.id));
  const id=query.get('trial')||'l202-4293383343-gap-0.5_0.95_0.2_15';
  if(!indices.has(id))throw Error('Unknown trial identifier. Open a trial from the Run log.');
  for(const a of document.querySelectorAll('header a[href]'))if(query.has('dataBase'))a.href=appLink(a.getAttribute('href'));
  await show(menu[indices.get(id)]);
})().catch(e=>{el('loading').hidden=false;el('loading').textContent=e.message;});
