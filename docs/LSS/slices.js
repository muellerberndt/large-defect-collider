import {generateNativeSlice,sliceLimits,fullSphereAddress} from './native-slice.js';
import {sphereAddress} from './sphere-geometry.js';
import {replayWindow,defaultFootprint} from './replay-data.js';
import {discoveryRun,discoveryAssets} from './discovery-source.js';
import {createEngine,bondKey} from './engine/engine.js';
import {SliceVisual,ObserverCellView,materialNeighbors} from './slice-view.js';
import {loadMaterialPortChart} from './material-ports.js';

const el=id=>document.getElementById(id), fmt=new Intl.NumberFormat('en-US');
const form=el('carve'), f=form.elements, query=new URLSearchParams(location.search);
const defaults={l13:'',l202:''}, full={l13:'0',l202:'0'};
function assets(board) { return discoveryAssets(board,query.get('dataBase')); }
const classes={third_in_core:'Distinct third receiver',original_partner:'Original partner receives',unacquired:'Unacquired forming seam',passive_partner:'Passive partner',exterior_participant:'Exterior participant'};
const names={recorded:'Archived preparation',travel:'Travel',park:'Park',sustain:'Sustain',split:'Split',fuse:'Fuse',decay:'Neutral-pair removal',gas:'Exclusion gas',plasma:'Two-charge plasma'};
const nativeStages=['Before strict repair','Formed pair','Receiving readout','Programmed return'];
let patch, byId, inspected, candidates=[], state=null, buildId=0, launchId=0, timer=0, controller;
const view=new SliceVisual(el('globe'),el('patch'),inspect);
const cellView=new ObserverCellView(el('cell'),chooseMaterialPort);
const portSelect=el('material-port');
materialNeighbors.forEach((_,i)=>portSelect.add(new Option(String(i),String(i))));
portSelect.addEventListener('change',()=>chooseMaterialPort(Number(portSelect.value)));
el('face-port').addEventListener('click',()=>cellView.facePort());
let gatewayPorts=null,portRequest=0,chartReady=null,chosenByUser=false;
function chooseMaterialPort(port,manual=true) {
  if(manual)chosenByUser=true;
  portSelect.value=String(port);
  cellView.select(port,gatewayPorts??[]);
  const lines=['Internal seams join port '+port+' to '+materialNeighbors[port].join(', ')+'.'];
  const node=byId?.get(inspected),slot=gatewayPorts?.indexOf(port);
  if(slot>=0&&node) {
    const gate=node.neighbors.find(g=>g.slot===slot);
    if(gate) {
      lines.push('Gateway slot '+slot+' connects here to observer '+native(gate.offset)+'.');
      const word=gate.service_receipt,kind=word==null?null:word>>4;
      if((kind===0||kind===1)&&gate.service_rank!=null)lines.push('At rank '+gate.service_rank+' this observer recorded a '+(kind?'strict repair':'quiet contact')+
        ' (receipt '+word+'). Its own load was '+(word&3)+' and its facing reading was '+((word>>2)&3)+'.');
      else lines.push('This gateway has no completed primary load comparison in the displayed records.');
      if(node.electric?.[slot]!=null&&node.electric[slot]!==-128)lines.push('This endpoint reads an outward change of '+node.electric[slot]+' thirds of e. Its facing observer reads '+(-node.electric[slot])+'.');
    }
  } else if(gatewayPorts) lines.push('This material port has only its five internal connections.');
  else if(node) lines.push('The gateway-to-port assignments need a registered chart for this observer.');
  el('port-reading').textContent=lines.join(' ');
}
function labelGateways(chart) {
  for(const button of el('station-links').querySelectorAll('button[data-slot]')) {
    const slot=Number(button.dataset.slot);
    button.textContent='Gateway '+slot+' · port '+chart[slot]+(button.disabled?' · outside':' →');
    button.title='Material port '+chart[slot]+' · '+button.dataset.peer;
  }
}
function inspectCell(node,arrivalSlot) {
  const request=++portRequest;
  gatewayPorts=null;chosenByUser=false;
  chooseMaterialPort(0,false);
  if(!chartReady)return;
  chartReady.then(resolver=>{
    const chart=resolver?.(node);
    if(request!==portRequest||!chart)return;
    gatewayPorts=chart;
    const representative=node.neighbors.find(p=>p.service_receipt!=null&&(p.service_receipt>>4)===1)
      ??node.neighbors.find(p=>p.service_rank!=null)??node.neighbors[0];
    const slot=arrivalSlot??representative.slot;
    chooseMaterialPort(chosenByUser?Number(portSelect.value):chart[slot],false);
    labelGateways(chart);
  }).catch(()=>{
    if(request===portRequest)el('port-reading').textContent+=' The archived port chart could not be loaded.';
  });
}
function native(v) {return v==null?'Unrecorded':String(v);}
function link(path,params={}) {
  const u=new URL(path,location.href);
  for(const [key,v] of Object.entries(params))if(v!=null)u.searchParams.set(key,v);
  if(query.has('dataBase'))u.searchParams.set('dataBase',query.get('dataBase'));
  if(query.has('run'))u.searchParams.set('run',discoveryRun);
  return u.href;
}
function measurement(list,label,value) {
  const row=document.createElement('div'),key=document.createElement('dt'),v=document.createElement('dd');
  key.textContent=label;v.textContent=value;row.append(key,v);list.append(row);
}
function report(id,text,err=false){const e=el(id);e.textContent=text;e.dataset.error=String(err);}
function address(offset){return patch.mode==='geometry'?fullSphereAddress(patch.board,offset):sphereAddress(patch.board,offset);}
function inspect(offset,arrivalSlot=null) {
  const node=byId?.get(offset);if(!node)return;
  const changed=inspected!==offset||cellView.node!==node;
  inspected=offset;const a=address(offset);
  view.inspect(offset);view.showAddress(a);
  el('root-face').textContent='Root face '+a.root_face+' / 19';
  const l=Number(el('refinement').value);el('refinement-value').textContent='L'+l;
  el('globe-info').textContent='Root face '+a.root_face+(l?' · child path '+a.child_digits.slice(0,l).join(' → '):'')+'. The amber point locates the selected station’s screen direction.';
  const main=el('station-info'),geom=el('geometry-info'),ports=el('station-links');
  main.replaceChildren();geom.replaceChildren();ports.replaceChildren();
  measurement(main,patch.mode==='geometry'?'Native station address':'Station offset',native(offset));
  measurement(main,'Native graph distance',node.ring+' rings');
  measurement(main,'Coverage',node.coverage);
  if(patch.mode==='archive')measurement(main,'Initial / settled load',native(node.initial_load)+' / '+native(node.settled_load));
  if(node.electric){
    measurement(main,'Native storage row',node.archiveRow);
    measurement(main,'Initial / primary charge',node.electric[5]+' / '+node.electric[6]+' thirds of e');
  }
  measurement(main,'Neighbors inside slice',node.neighbors.filter(port=>byId.has(port.offset)).length+' of 3');
  measurement(geom,'Full native address',a.address);
  measurement(geom,'Unit-sphere direction',a.world.map(n=>n.toFixed(8)).join(' / '));
  measurement(geom,'Floating-origin u / v / w',node.tangent.map(n=>n===0?'0':n.toPrecision(5)).join(' / '));
  if(node.x!=null)measurement(geom,'Screen x / y / z',[node.x,node.y,node.z].join(' / '));
  for(const p of node.neighbors) {
    const b=document.createElement('button');b.type='button';b.disabled=!byId.has(p.offset);
    b.textContent='Gateway '+p.slot+(b.disabled?' · outside':' → neighbor');b.dataset.slot=p.slot;
    b.dataset.peer=p.offset==null?'Peer address unavailable':'Observer '+p.offset;b.title=b.dataset.peer;
    b.onclick=()=>inspect(p.offset,p.reverse_slot);ports.append(b);
  }
  if(changed){cellView.node=node;inspectCell(node,arrivalSlot);}
  else if(gatewayPorts)labelGateways(gatewayPorts);
}
function stop(){clearInterval(timer);timer=0;el('play').textContent='Play';}
function clearShot() {
  stop();launchId++;state=null;
  el('stage').textContent='Ready to prepare';
  for(const k of ['phase','previous','next','play'])el(k).disabled=true;
  el('launch-readings').replaceChildren();el('phase').value=0;
  view.highlightRecord([]);
}
function seedForm(preserve=false) {
  const generated=f.mode.value==='geometry', old=preserve?f.key.value:null;
  f.target.replaceChildren(...(generated?[new Option('Full native address','address')]:
      [new Option('Footprint ID','component_id'),new Option('Station offset or address','station_offset')]));
  f.key.value=old??(generated?full[f.board.value]:defaults[f.board.value]);
}
async function findRecords(p,input,signal) {
  if(p.mode==='geometry')return [];
  const byComponent=input.component_id!=null, centered=p.center;
  const search=byComponent?{component_id:input.component_id}:{station_offset:centered};
  const data=await replayWindow({board:p.board,...search,radius:2,limit:200},
    {signal,base:new URL('screen-replay/',assets(p.board))});
  const matches=data.rows.filter(row=>!byComponent||String(row.component_id)===String(input.component_id))
    .flatMap(row=>row.seams.filter(s=>byComponent||[s.source_offset,s.partner_offset,s.receiver_offset].includes(centered))
    .map(s=>({...s,component_id:row.component_id,station_offset:row.station_offset,kind:row.kind})));
  // A censored formation can have two individually catalogued endpoint rows.
  // Prefer the requested station, then the named source for its terminal record.
  matches.sort((a,b)=>Number(b.station_offset===centered)-Number(a.station_offset===centered) ||
    Number(b.station_offset===b.source_offset)-Number(a.station_offset===a.source_offset));
  const unique=new Map();
  for(const record of matches){
    const key=record.source_offset+'/'+record.partner_offset;
    const prior=unique.get(key);
    if(!prior || (prior.disposition==='passive_partner'&&record.disposition!=='passive_partner')){
      unique.set(key,{...record,station_offset:prior?.station_offset??record.station_offset});
    }
  }
  return [...unique.values()];
}
async function build(update=true) {
  const id=++buildId;stop();launchId++;controller?.abort();controller=new AbortController();const signal=controller.signal;
  const target=f.target.value;
  const input={board:f.board.value,mode:f.mode.value,[target]:f.key.value.trim(),radius:Number(f.radius.value),budget:Number(f.budget.value)};
  if(input.board==='l202'&&input.mode==='archive'){
    input.run=discoveryRun;
    if(!update && query.has('station')){
      input.storage_row=query.get('row');input.partner=query.get('partner');
    }
  }
  el('built').hidden=true;report('build-status','Building complete native graph rings…');
  try {
    const carved=await generateNativeSlice(input,{base:assets(input.board),signal});
    if(id!==buildId)return;
    const records=await findRecords(carved,input,signal);
    if(id!==buildId)return;
    patch=carved;candidates=records;byId=new Map(patch.nodes.map(n=>[n.offset,n]));
    if(patch.selected_formation) {
      const nominated=patch.selected_formation;
      candidates.sort((a,b)=>Number(b.source_offset===nominated.source_offset)-Number(a.source_offset===nominated.source_offset));
    }
    el('formation').replaceChildren();
    for(const [i,s] of candidates.entries())el('formation').add(new Option(
      s.source_offset+' / '+(classes[s.disposition]||s.disposition),String(i)));
    if(!candidates.length)el('formation').add(new Option(patch.mode==='geometry'?'Explicit model seed':'No joined formation on this station',''));
    el('formation').disabled=!candidates.length;
    const closed=patch.completed_radius===patch.requested_radius;
    report('build-status','Completed '+fmt.format(patch.completed_radius)+' of '+fmt.format(patch.requested_radius)+' requested rings · '+
      fmt.format(patch.nodes.length)+' of '+fmt.format(patch.budget)+' budgeted stations'+
      (!closed?' · '+(patch.stop_reason==='station_budget'?'next complete ring exceeds budget':'unobserved archive boundary'):'')+'.');
    chartReady=patch.mode==='archive'?(input.run?Promise.resolve(node=>node.mouths):loadMaterialPortChart(patch.board,{base:assets(patch.board)})):null;
    chartReady?.then(resolver=>{if(id===buildId)view.setPortChart(resolver);},()=>{});
    el('built').hidden=false;
    const gateway=!update&&query.has('station')&&/^[0-2]$/.test(query.get('gateway'))?Number(query.get('gateway')):null;
    view.load(patch,address(patch.center));clearShot();inspect(patch.center,gateway);
    if(!update&&location.hash==='#native-cell')el('native-cell').scrollIntoView({block:'start'});
    const maxW=patch.nodes.reduce((max,n)=>Math.max(max,Math.abs(n.tangent[2])),0);
    el('graph-size').textContent=fmt.format(patch.nodes.length)+' stations · '+fmt.format(patch.edges.length)+' gateways';
    el('patch-info').textContent='Each echosahedron is one observer. Its drawn size is illustrative. Links identify neighboring cells. Drag to orbit, or select a cell to read its ports below. One chart unit spans '+
      patch.geometry.local_scale.toExponential(3)+' sphere radii. Maximum normal displacement here is '+maxW.toExponential(3)+' chart units.';
    el('protocol').value=candidates.length?'recorded':'travel';setupLaunch();
    if(update) {
      const url=new URL(location.href);for(const k of ['id','station','address','radius','budget','board','mode','gateway','partner','row','run'])url.searchParams.delete(k);
      if(input.run)url.searchParams.set('run',input.run);
      for(const [k,v] of Object.entries({board:input.board,mode:input.mode,[target==='component_id'?'id':target==='station_offset'?'station':'address']:input[target],radius:input.radius,budget:input.budget}))url.searchParams.set(k,v);
      history.replaceState(null,'',url);
    }
  } catch(e) {if(id===buildId)report('build-status','Slice could not be built. '+e.message,true);}
}
function selectedSeam(){return candidates[Number(el('formation').value)]??null;}
function archivedSteps(seam) {
  const ending=seam.disposition, steps=nativeStages.slice(0,2);
  if(['third_in_core','original_partner'].includes(ending))steps.push(...nativeStages.slice(2));
  else if(ending==='exterior_participant')steps.push('Coverage ends at archive boundary');
  else steps.push(ending==='passive_partner'?'Held partner station':'No acquired receiver');
  return steps;
}
function chosenPath(seam) {
  if(!seam)return patch.path;
  const a=seam.source_offset,b=seam.partner_offset;
  if(!byId.has(a)||!byId.has(b)||!byId.get(a).neighbors.some(n=>n.offset===b&&n.verified))return [];
  if(patch.path[0]===a&&patch.path[1]===b)return patch.path;
  const targets=new Set(byId.get(a).neighbors.filter(p=>p.offset!==b&&byId.has(p.offset)&&p.verified).map(p=>p.offset));
  const queue=[b],previous=new Map([[b,null]]);
  for(const n of queue) {
    if(targets.has(n)) {
      const path=[];for(let v=n;v!=null;v=previous.get(v))path.push(v);
      return [a,...path.reverse(),a];
    }
    for(const p of byId.get(n).neighbors)if(p.verified&&p.offset!==a&&byId.has(p.offset)&&!previous.has(p.offset)){
      previous.set(p.offset,n);queue.push(p.offset);
    }
  }
  return [];
}
function setupLaunch() {
  clearShot();
  const seam=selectedSeam(), mode=el('protocol').value;
  el('launch').disabled=false;
  el('protocol').querySelector('[value=recorded]').disabled=!candidates.length;
  el('ensemble-controls').hidden=!['gas','plasma'].includes(mode);
  el('pairs').max=Math.floor(patch.nodes.length/2);
  if(Number(el('pairs').value)>Number(el('pairs').max))el('pairs').value=el('pairs').max;
  el('protocol-scope').textContent=mode==='recorded'
    ? 'The archive identifies a strict forming service and, when a terminal acquisition occurred, a booked readout. Registered source and receiver addresses locate each stage.'
    : ['gas','plasma'].includes(mode)?'Fresh seeded many-carrier preparation on the current slice. Each step advances one proposal sweep in the Rust comparison model.'
    : 'Fresh Z₂ comparison on the selected native forming seam or generated seed. A prescribed bond flip toggles the parity at its two stations. Each step runs the Rust model.';
  const record=el('seed-record');record.hidden=!seam;
  if(seam)record.href=link('reciprocal-seam-particle-catalogue.html',seam.component_id!=null?{board:patch.board,id:seam.component_id}:{board:patch.board,station_q:seam.station_offset});
  if(seam?.component_id==null&&seam)record.hash='unmapped';
  let reason='';
  if(mode==='recorded'&&!seam)reason='This slice has no joined archived formation for the selected seed.';
  else if(mode==='plasma'&&patch.nodes.length>256)reason='The dense graph-Poisson comparison supports up to 256 stations. Build a smaller slice to run it.';
  else if(['gas','plasma'].includes(mode)&&patch.nodes.length<2)reason='This ensemble needs at least two stations.';
  else if(!['recorded','gas','plasma'].includes(mode)&&chosenPath(seam).length<3)
    reason='The selected seam has no complete loop inside this slice. Increase the radius or budget, or inspect the archived preparation.';
  el('launch').disabled=Boolean(reason);report('launch-status',reason||'');
}
async function launch() {
  stop();const id=++launchId,mode=el('protocol').value,seam=selectedSeam();
  try {
    if(mode==='recorded') {
      if(!seam)throw Error('No archived formation matches this station.');
      const stages=archivedSteps(seam);state={mode,seam,stages,step:0,max:stages.length-1};
    } else if(['gas','plasma'].includes(mode)) {
      const pairs=Number(el('pairs').value),seed=Number(el('random-seed').value);
      if(!Number.isInteger(pairs)||pairs<1||2*pairs>patch.nodes.length)throw Error('Each pair needs two distinct stations.');
      const engine=await createEngine({...patch,path:[]},{mode:null});
      if(id!==launchId)return;
      const current=engine.startEnsemble(mode,seed,pairs);
      state={mode,engine,current,seed,pairs,step:0,max:100,ensemble:true};
    } else {
      const path=chosenPath(seam);
      if(path.length<3)throw Error('No closed native path contains the selected seam.');
      const engine=await createEngine({...patch,path},{mode,holds:3});
      if(id!==launchId)return;
      state={mode,engine,seam,path,step:0,max:engine.stepCount};
    }
    report('launch-status','');el('phase').disabled=false;el('phase').max=state.max;el('play').disabled=false;updateFrame();
  } catch(e) {if(id===launchId)report('launch-status',e.message,true);}
}
function updateFrame() {
  if(!state)return;
  const {mode,step,seam}=state, list=el('launch-readings');list.replaceChildren();
  const points=[],bonds=new Set();let particleCloud=null;
  let title=names[mode], note='';
  if(mode==='recorded') {
    title=state.stages[step];
    const src=seam.source_offset,other=seam.partner_offset,recv=seam.receiver_offset;
    if(step>0){
      bonds.add(bondKey(src,other));points.push(other);
      if(step===2&&['third_in_core','original_partner'].includes(seam.disposition)) {
        if(recv!=null){points.push(recv);bonds.add(bondKey(src,recv));}
      } else points.push(src);
    }
    measurement(list,'Source / original partner',native(src)+' / '+native(other));
    measurement(list,'Formation rank / signed repair',native(seam.formation_rank)+' / '+native(seam.seam_sign));
    measurement(list,'Bond work',seam.bond_work_half_gaps==null?'Unmeasured':(seam.bond_work_half_gaps/2)+' meter gaps');
    if(step>=2) {
      measurement(list,'Terminal disposition',classes[seam.disposition]||seam.disposition);
      measurement(list,'Receiving station',native(recv));
      if(seam.incoming_byte!=null)measurement(list,'Receiving copy',String(seam.incoming_byte));
      if(seam.active_axis!=null)measurement(list,'Active analyzer / corrected bit',seam.active_axis+' / '+native(seam.corrected_active));
      if(seam.partner_axis!=null)measurement(list,'Partner analyzer / corrected bit',seam.partner_axis+' / '+native(seam.corrected_partner));
      if(seam.outbound_clock_steps!=null)measurement(list,'Outbound / roundtrip word counts',seam.outbound_clock_steps+' / '+native(seam.roundtrip_clock_steps));
    }
    if(recv!=null&&!byId.has(recv)&&step>=2)note='The booked receiver lies outside this carved slice. Its native record is retained in the readout.';
    if(seam.kind!=='footprint')note+=(note?' ':'')+'This formed station has incomplete footprint coverage.';
    if(step===state.max&&['third_in_core','original_partner'].includes(seam.disposition))note+=(note?' ':'')+'The final frame illustrates the registered return leg. Intermediate positions and transit time have no independent reading here.';
  } else if(state.ensemble) {
    const {current}=state;title=names[mode]+' sweep '+step;particleCloud=current.occupied;
    measurement(list,'Carriers / net charge',current.count+' / '+current.net);
    measurement(list,'Accepted / attempted hops',current.accepted+' / '+current.attempts);
    if(mode==='plasma') {measurement(list,'Field energy',current.energy.toPrecision(6));measurement(list,'Maximum Poisson residual',current.residual.toExponential(2));}
  } else {
    const r=state.engine.seek(step);
    title=names[mode]+' · '+r.kind;
    view.highlightRecord([...r.endpoints],r.bonds);
    measurement(list,'Model step / driven flips',step+' / '+r.flips);
    measurement(list,'Odd endpoint stations',[...r.endpoints].map(native).join(' / ')||'None');
    measurement(list,'Currently active native bonds',fmt.format(r.bonds.size));
    if(r.edge)measurement(list,'Operated native bond',r.edge.map(native).join(' / '));
    const survey=state.engine.survey(new Set([state.path[1]]));
    measurement(list,'First endpoint enclosure · crossing / endpoint parity',survey.cutParity+' / '+survey.enclosedParity);
  }
  if(mode==='recorded'||state.ensemble)view.highlightRecord(points,bonds,particleCloud);
  el('stage').textContent=title+' · '+step+' / '+state.max;el('phase').value=step;
  el('previous').disabled=step===0;el('next').disabled=step===state.max;
  report('launch-status',note);
}
function seek(target) {
  if(!state)return;const next=Math.min(state.max,Math.max(0,target));
  if(state.ensemble){
    if(next<state.step){state.current=state.engine.startEnsemble(state.mode,state.seed,state.pairs);state.step=0;}
    while(state.step<next){state.current=state.engine.sweep();state.step++;}
  }else state.step=next;
  updateFrame();
}
const restore=()=>{
  f.board.value=['l13','l202'].includes(query.get('board'))?query.get('board'):'l202';
  f.mode.querySelector('[value="archive"]').disabled=f.board.value==='l13';
  f.mode.value=f.board.value==='l13'||query.get('mode')==='geometry'||query.has('address')?'geometry':'archive';
  seedForm();
  if(f.mode.value==='geometry')f.key.value=query.get('address')||full[f.board.value];
  else if(query.has('station')) {f.target.value='station_offset';f.key.value=query.get('station');}
  else if(query.has('id'))f.key.value=query.get('id');
  f.radius.max=sliceLimits.maximumRadius;f.budget.max=sliceLimits.maximumNodes;
  for(const field of ['radius','budget'])if(query.has(field))f[field].value=query.get(field);
};
el('refinement').addEventListener('input',()=>{view.setLevel(Number(el('refinement').value));if(patch)inspect(inspected);});
el('face-reset').addEventListener('click',()=>view.faceFront());
el('zoom-in').addEventListener('click',()=>view.local.magnify(1.2));el('zoom-out').addEventListener('click',()=>view.local.magnify(1/1.2));
el('patch-reset').addEventListener('click',()=>view.resetPatch());
f.mode.addEventListener('change',()=>seedForm());
f.board.addEventListener('change',()=>{
  f.mode.querySelector('[value="archive"]').disabled=f.board.value==='l13';
  if(f.board.value==='l13')f.mode.value='geometry';
  seedForm();
});
f.target.addEventListener('change',async()=>{
  if(f.target.value==='component_id'){
    const board=f.board.value;
    try {
      const id=await defaultFootprint(new URL('screen-replay/',assets(board)),board);
      defaults[board]=String(id);
      if(f.board.value===board&&f.target.value==='component_id')f.key.value=defaults[board];
    }catch(error){report('build-status',error.message,true);}
  }
  if(f.target.value==='station_offset')f.key.value=patch?.mode==='archive'?String(inspected):'';
});
el('formation').addEventListener('change',setupLaunch);el('protocol').addEventListener('change',setupLaunch);
form.addEventListener('submit',e=>{e.preventDefault();build();});
el('launch').addEventListener('click',launch);
el('next').addEventListener('click',()=>{stop();seek(state.step+1);});
el('previous').addEventListener('click',()=>{stop();seek(state.step-1);});
el('phase').addEventListener('input',()=>{stop();seek(Number(el('phase').value));});
el('play').addEventListener('click',()=>{
  if(timer){stop();return;}if(state.step===state.max)seek(0);
  el('play').textContent='Pause';timer=setInterval(()=>{seek(state.step+1);if(state.step===state.max)stop();},420);
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
for(const a of document.querySelectorAll('a[href]'))if(query.has('dataBase'))a.href=link(a.getAttribute('href'));
async function start(){
  const geometry=query.get('mode')==='geometry'||query.has('address');
  if(!geometry && query.get('board')!=='l13'){
    defaults.l202=String(await defaultFootprint(new URL('screen-replay/',assets('l202'))));
  }
  restore();build(false);
}
start().catch(error=>report('build-status',error.message,true));
