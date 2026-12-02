import {rowsFor,selectedPhases,renderLedger} from './substrate-ledger.js';
import {renderObserverJournal} from './observer-journal-view.js';
const el = id => document.getElementById(id);
const locator = el('locator');
const collisionForm = el('collision-settings');
const fmt = new Intl.NumberFormat('en-US', {maximumFractionDigits: 3});
const native = n => n == null ? 'Unrecorded' : String(n);
const pretty = value => String(value ?? 'Unrecorded').replaceAll('_', ' ');
const names = {l13:'Level 13 patch', l202:'Level 202 slice'};
const defaults = {l13:'1719147', l202:'4293383343'};
const sqrt3over2 = Math.sqrt(3)/2;
const query = new URLSearchParams(location.search);
let currentBoard = query.get('board') in names ? query.get('board') : 'l202';
let wireData, wireLayer, wireLayerKey, wireLoading = 0, wireRequestKey;
let tracedSeam, traceDetail, traceMaterial, materialAbort, detailAbort;
let observerOffset, requestedObserver = query.get('observer'), requestedStage = query.get('stage');
let requestedSource = query.get('source'), requestedEncounter = query.get('encounter');
let chartData, selected, index = 0, playing = false, stamp = 0, phases = [], frameTime = 0;
let animation = 0, replayReq = 0, collisionReq = 0, collisionOffset = 0, collisionTotal = 0, lastLocation;
let miningLoaded = false, miningPending = false, panDrag = null, hitTargets = [];
const canvas = el('chart');
const ctx = canvas.getContext('2d');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function element(tag, text, cls) {
  const result = document.createElement(tag);
  if (text !== undefined && text !== null) result.textContent = text;
  if (cls) result.className = cls;
  return result;
}
function status(id, text = '', error = false) {
  const output = el(id);
  output.textContent = text;
  output.dataset.error = String(error);
}
function href(path, pairs, hash = '') {
  const url = new URL(path, location.href);
  url.search = '';
  for (const [key, value] of Object.entries(pairs)) if (value != null) url.searchParams.set(key, value);
  if (query.has('dataBase')) url.searchParams.set('dataBase', query.get('dataBase'));
  url.hash = hash;
  return url.href;
}
function catalogueLink(board, row) {
  if (row.component_id != null) return href('../reciprocal-seam-particle-catalogue.html', {board,id:row.component_id});
  return href('../reciprocal-seam-particle-catalogue.html', {board,station_q:row.station_offset}, 'unmapped');
}
function field(list, key, value) {
  const entry = element('div');
  entry.append(element('dt', key), element('dd', value));
  list.append(entry);
}
function rowKey(row) {
  return row.component_id != null ? 'f' + row.component_id : 's' + row.station_offset;
}
function unitPoint(point) {
  return point && Number.isFinite(point.x) && Number.isFinite(point.y);
}
function chartBounds() {
  const width = canvas.clientWidth, height = canvas.clientHeight;
  const radius = chartData ? chartData.radius : 24;
  const scale = Math.min((width - 35)/(2.65*radius), (height - 35)/(1.8*radius));
  return {width,height,scale:Math.max(.1, scale),ox:width/2,oy:height/2};
}
function project(x,y) {
  const b = chartBounds();
  const dx = x - chartData.center.x, dy = y - chartData.center.y;
  return [b.ox+b.scale*(dx+.5*dy), b.oy-b.scale*sqrt3over2*dy];
}
function line(a,b,stroke,width,dash = []) {
  ctx.beginPath(); ctx.setLineDash(dash); ctx.strokeStyle = stroke; ctx.lineWidth = width;
  ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); ctx.setLineDash([]);
}
function viewportBounds() {
  const b=chartBounds(),xs=[],ys=[];
  for(const px of [0,b.width]) for(const py of [0,b.height]) {
    const dy=(b.oy-py)/(sqrt3over2*b.scale);
    xs.push(chartData.center.x+(px-b.ox)/b.scale-.5*dy);
    ys.push(chartData.center.y+dy);
  }
  return {min_x:Math.floor(Math.min(...xs)),max_x:Math.ceil(Math.max(...xs)),
          min_y:Math.floor(Math.min(...ys)),max_y:Math.ceil(Math.max(...ys))};
}
async function loadWiring() {
  if (!chartData || !canvas.clientWidth) return;
  const p={board:chartData.board,x:chartData.center.x,y:chartData.center.y,radius:chartData.radius,bounds:viewportBounds()};
  const key=JSON.stringify(p);
  if(key===wireRequestKey)return;
  wireRequestKey=key; wireData=null; wireLayer=null;wireLayerKey=''; const request=++wireLoading;
  el('wiring-status').textContent='Loading native gateways…';draw();
  try {
    const {wiringWindow}=await import('./wiring-data.js');
    const data=await wiringWindow(p,query.has('dataBase')?{base:new URL('native-wiring/',window.catalogueDataBase)}:{});
    if(request!==wireLoading)return;
    data.byOffset=new Map(data.nodes.map(n=>[n.offset,n]));
    wireData=data;
    if (requestedObserver!=null && /^\d+$/.test(requestedObserver)) {
      const offset = Number(requestedObserver);
      if (tracedSeam && data.byOffset.has(offset)) observerOffset=offset;
      requestedObserver=null;
    }
    el('wiring-status').textContent=data.detail==='zoom_in'?'Zoom in to inspect the native gateways within this window.':fmt.format(data.nodes.length)+' stations · '+fmt.format(data.edges.length)+' verified native gateways';
    ledger();draw();
  } catch(err) {
    if(request!==wireLoading)return;
    wireRequestKey=null;
    el('wiring-status').textContent='Native wiring unavailable. Showing confirmed formation and delivery links. '+err.message;
    draw();
  }
}
function drawWiring() {
  if(!wireData)return;
  const {width,height,scale}=chartBounds(), ratio=Math.min(2,window.devicePixelRatio||1);
  const key=[wireRequestKey,width,height,ratio].join(':');
  if(wireLayerKey!==key) {
    wireLayer=document.createElement('canvas');wireLayer.width=Math.round(width*ratio);wireLayer.height=Math.round(height*ratio);
    const g=wireLayer.getContext('2d');g.setTransform(ratio,0,0,ratio,0,0);
    const coords=new Map(wireData.nodes.map(n=>[n.offset,project(n.x,n.y)]));
    const categories=[[],[],[]];
    for(const edge of wireData.edges) {
      const a=coords.get(edge.a),b=coords.get(edge.b);if(!a||!b)continue;
      const tier=edge.coverage_a==='halo'||edge.coverage_b==='halo'?0:edge.mutual?2:1;
      categories[tier].push([a,b]);
    }
    const colors=['#172c1d','#213c29','#326c40'];
    for(let i=0;i<categories.length;i++) {
      g.beginPath();g.strokeStyle=colors[i];g.lineWidth=i===2?1.15:.8;
      g.setLineDash(i===0?[3,3]:[]);
      for(const [a,b] of categories[i]) {g.moveTo(...a);g.lineTo(...b);}
      g.stroke();
    }
    g.setLineDash([]);g.fillStyle='#569068';g.beginPath();
    const r=Math.min(1.9,Math.max(.55,scale*.14));
    for(const n of wireData.nodes) {const [x,y]=coords.get(n.offset); g.moveTo(x+r,y);g.arc(x,y,r,0,Math.PI*2);}
    g.fill();wireLayerKey=key;
  }
  ctx.drawImage(wireLayer,0,0,wireLayer.width,wireLayer.height,0,0,width,height);
}
function circle(pos, radius, fill, stroke) {
  ctx.beginPath(); ctx.arc(...pos,radius,0,Math.PI*2);
  if (fill) {ctx.fillStyle=fill; ctx.fill();}
  if (stroke) {ctx.strokeStyle=stroke; ctx.lineWidth=1.4; ctx.stroke();}
}
function matchPhase(seam, phase) {
  if (!phase || phase.type==='initial') return false;
  if (phase.type==='rank') return seam.formation_rank != null && seam.formation_rank <= phase.rank;
  return true;
}
function issued(seam) {
  return unitPoint(seam.source) && unitPoint(seam.receiver) && ['third_in_core','original_partner'].includes(seam.disposition);
}
function draw() {
  const {width,height,scale} = chartBounds();
  if (!width || !height) return;
  const pixelRatio=Math.min(2,window.devicePixelRatio||1);
  if (canvas.width!==Math.round(width*pixelRatio) || canvas.height!==Math.round(height*pixelRatio)) {
    canvas.width=Math.round(width*pixelRatio); canvas.height=Math.round(height*pixelRatio);
  }
  ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);
  ctx.fillStyle='#030704'; ctx.fillRect(0,0,width,height);
  hitTargets=[];
  if (!chartData) return;
  drawWiring();
  const phase=phases[index], selectedOnly=el('trace-scope').value==='selected'&&tracedSeam;
  const rows = [...chartData.rows];
  if (selected) rows.sort((a,b) => Number(a===selected)-Number(b===selected));
  for (const row of rows) {
    const highlight = row === selected, incomplete = row.component_id == null;
    for (const seam of row.seams || []) {
      const traced=selectedOnly && seam===tracedSeam;
      const formed = selectedOnly?true:matchPhase(seam,phase);
      const stroke = incomplete ? '#b7b1c2' : traced ? '#d6ffcd' : highlight ? '#78b983' : selectedOnly ? '#477f52' : '#53d479';
      if (formed) {
        for(const node of [seam.source,seam.partner]) if(unitPoint(node))
          circle(project(node.x,node.y),Math.max(1.9,Math.min(highlight?5:3.5,scale*.53)),stroke,null);
        if (unitPoint(seam.source)&&unitPoint(seam.partner)) line(project(seam.source.x,seam.source.y),project(seam.partner.x,seam.partner.y),stroke,highlight?2:1.2);
      }
      if (highlight && !selectedOnly && unitPoint(seam.source)) {
        const center = project(seam.source.x,seam.source.y);
        circle(center, Math.max(5, Math.min(12,scale*1.7)),null,'#e9fff6');
      }
      for (const point of [seam.source,seam.partner]) if (unitPoint(point) && (formed||highlight)) {
        hitTargets.push({row,at:project(point.x,point.y)});
      }
      if (phase?.type==='terminal' && issued(seam) && (!selectedOnly||traced)) {
        const a=project(seam.source.x,seam.source.y), b=project(seam.receiver.x,seam.receiver.y);
        line(a,b,highlight?'#ffc779':'#b88753', highlight?2.6:1.5,[2,2]);
        const progress = phase.fraction <= .5 ? 2*phase.fraction : 2*(1-phase.fraction);
        const receiverRead=Number.isInteger(seam.incoming_byte)&&seam.incoming_byte>=16&&seam.incoming_byte<=19;
        if (phase.fraction >= .5 && (!selectedOnly || receiverRead)) circle(b,highlight?6:4,null,'#ffc779');
        if (selectedOnly && phase.fraction===.5 && receiverRead) circle(b,4.8,'#ffc779','#fff2c8');
        if (selectedOnly && phase.fraction===1 && Number.isInteger(seam.roundtrip_clock_steps)) circle(a,4.8,'#ffc779','#fff2c8');
        if (!selectedOnly) circle([a[0]+(b[0]-a[0])*progress,a[1]+(b[1]-a[1])*progress],highlight?4.8:3,'#ffc779',highlight?'#fff2c8':null);
        hitTargets.push({row,at:b});
      }
    }
  }
  if (selectedOnly && phase?.type==='source-formation') {
    for(const point of [tracedSeam.source,tracedSeam.partner]) if(unitPoint(point))
      circle(project(point.x,point.y),4.2,'#ffca76','#fff3ce');
  }
  if (selectedOnly && phase?.type==='quiet-contact') {
    const origin=phase.contact.end==='source'?tracedSeam.source:tracedSeam.partner;
    const peer=wireData?.byOffset.get(phase.contact.peer);
    if(unitPoint(origin)&&unitPoint(peer)) {
      const a=project(origin.x,origin.y),b=project(peer.x,peer.y);
      line(a,b,'#ffca76',2.4,[3,2]);circle(a,5,'#ffca76','#fff3ce');circle(b,5,null,'#ffca76');
    }
  }
  if (selected && el('show-faces').checked && (selectedOnly || phase?.type==='settled' || phase?.type==='terminal')) {
    const faces = new Map();
    for (const seam of selected.seams || []) {
      const a=seam.left_face, b=seam.right_face;
      if (unitPoint(a) && unitPoint(b)) line(project(a.x,a.y),project(b.x,b.y),'#c6b1e2',1.15,[2,2]);
      for (const face of [a,b]) if (unitPoint(face)) faces.set(face.face_id,face);
    }
    for (const face of faces.values()) {
      const at=project(face.x,face.y), r=Math.min(10,Math.max(4,scale*.7));
      circle(at,r,'#211b2b','#d7b7ec');
      ctx.fillStyle='#f7e7ff'; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.font='600 '+Math.max(8,Math.min(13,1.75*r))+'px ui-monospace,monospace';
      ctx.fillText(face.curl>0?'+'+face.curl:String(face.curl).replace('-','−'),...at);
      ctx.textAlign='start';ctx.textBaseline='alphabetic';
    }
  }
  if (selectedOnly) {
    const observer = wireData?.byOffset.get(observerOffset) ?? [tracedSeam.source,tracedSeam.partner,tracedSeam.receiver].find(n=>n?.offset===observerOffset);
    if (unitPoint(observer)) {
      const at = project(observer.x,observer.y);
      for (const port of observer.neighbors ?? []) {
        if (port.verified && unitPoint(port)) line(at,project(port.x,port.y),'#8de39b',1.3);
      }
      circle(at,Math.max(6,Math.min(10,scale*.9)),null,'#dcffd5');
      circle(at,2.3,'#dcffd5',null);
    }
  }
  if (chartData.rows.length === 0) { ctx.fillStyle='#aac4c7'; ctx.textAlign='center';ctx.font='15px ui-monospace,monospace';ctx.fillText('No catalogued anchors in this window',width/2,height/2); ctx.textAlign='start'; }
}
function replayPhases(data) {
  const ranks = [...new Set(data.rows.flatMap(row=>(row.seams||[]).map(s=>s.formation_rank)).filter(Number.isFinite))].sort((a,b)=>a-b);
  const terminal = data.rows.some(row=>row.seams.some(issued));
  return [{type:'initial'},...ranks.map(rank=>({type:'rank',rank})),{type:'settled'},
          ...(terminal ? Array.from({length:reduced?2:12},(_,i)=>({type:'terminal',fraction:(i+1)/(reduced?2:12)})):[])];
}
function stageLabel(phase) {
  if (!phase) return 'Waiting for records';
  if (phase.type==='source-formation')return 'Forming service · rank '+native(tracedSeam?.formation_rank);
  if (phase.type==='quiet-contact')return 'Quiet '+phase.contact.end+' contact · rank '+phase.contact.rank;
  if (phase.type==='quiet-count')return 'Ordinary quiet contacts';
  if (phase.type==='unacquired')return tracedSeam?.disposition==='unacquired'?'No booked receiver':'Terminal coverage';
  if (phase.type === 'initial') return 'Before formation';
  if (phase.type === 'settled') return 'Settled repair records';
  if (phase.type === 'rank') return 'Service rank ' + phase.rank;
  if (phase.fraction === 1) return 'Roundtrip comparison';
  if (phase.fraction === .5) return 'Receiver readout';
  return phase.fraction < .5 ? 'Booked outbound transfer' : 'Programmed return';
}
function stageDisplay() {
  const phase = phases[index];
  el('timeline').value = index;
  el('timeline').setAttribute('aria-valuetext', stageLabel(phase));
  el('stage-value').textContent = stageLabel(phase);
  el('step-back').disabled = !phase || index===0;
  el('step-next').disabled = !phase || index===phases.length-1;
  el('stage-note').textContent = phase?.type === 'terminal'
    ? el('trace-scope').value==='selected'
      ? 'The dashed gateway connects the booked endpoints. Amber marks the receiver’s readout or the source’s roundtrip comparison when that record is reached.'
      : 'The amber marker illustrates the booked outward and return legs. The open ring marks the receiving record. The endpoints and word counts are archived. Intermediate positions use display interpolation.'
    : el('trace-scope').value==='selected'
      ? (phase?.type==='quiet-contact'?'The highlighted reciprocal service leaves the half at its named endpoint. The original partner is retained.':
        phase?.type==='unacquired'?'This history has no complete booked third-receiver readout for this seam.':
        'Neighboring formations show the settled screen context. Replay stages follow the chosen source seam and its original partner.')
      : 'Formation frames group local appointment ranks. Each colored seam stays at its forming stations after settlement. Playback speed sets display time.';
  for(const row of el('trace-rows').rows)row.dataset.current=String(phase?.group===row.dataset.key);
  showJournal();
  draw();
}
function showJournal() {
  const scoped = el('trace-scope').value === 'selected' && Boolean(tracedSeam);
  const disposition=traceDetail?.dispositions?.find(row=>row.source_offset===tracedSeam?.source_offset);
  const gateway=renderObserverJournal({seam:tracedSeam,follow:traceMaterial,disposition,wiring:wireData,phases,index,scoped,offset:observerOffset,choose:chooseObserver,label:stageLabel});
  const model = el('observer-model');
  if (scoped && Number.isSafeInteger(observerOffset)) model.href = href('slices.html', {board:currentBoard,station:observerOffset,radius:1,gateway},'native-cell');
  const faces=el('face-reading');
  faces.hidden=!el('show-faces').checked || !selected;
  if (!faces.hidden) {
    const source=tracedSeam?.source_star_sum, receiver=tracedSeam?.receiver_star_sum;
    const reading=scoped && Number.isInteger(source) && Number.isInteger(receiver)?' The enclosing perimeter reads '+source+' around the source and '+receiver+' around the receiver.':'';
    faces.textContent='Each violet number adds signed repair receipts around a closed face.'+reading+' A fixed loop of these settled receipts gives the same reading if the terminal transfer is withheld.';
  }
}
function chooseObserver(offset) {
  if (!Number.isSafeInteger(offset)) return;
  observerOffset = offset;
  showJournal();draw();
}
el('observer-select').addEventListener('change', event=>chooseObserver(Number(event.target.value)));
el('next-local').addEventListener('click', event=>{
  const next = Number(event.currentTarget.dataset.index);
  if (next>index && next<phases.length) {halt();index=next;stageDisplay();}
});
function halt() { cancelAnimationFrame(animation); playing=false; stamp=0; el('play').textContent='Play replay'; }
function animate(now) {
  if (!playing) return;
  if (!stamp) stamp=now;
  frameTime+=now-stamp; stamp=now;
  const interval=(el('trace-scope').value==='selected'?950:(phases[index]?.type==='terminal'?95:300))/Number(el('speed').value);
  if (frameTime>=interval) {
    frameTime=0; index=Math.min(index+1,phases.length-1); stageDisplay();
    if (index===phases.length-1) { halt(); return; }
  }
  animation=requestAnimationFrame(animate);
}
function ledger() {
  const tag=tracedSeam;
  el('trace-id').textContent=tag?'Station '+tag.source_offset+' with original partner '+tag.partner_offset:'Select a footprint to read its observer ledger';
  const rows=tag?rowsFor(tag,traceDetail,wireData,traceMaterial):[];
  renderLedger(rows,key=>{
    halt();
    if(el('trace-scope').value!=='selected'){el('trace-scope').value='selected';resetTrace();}
    const found=phases.findIndex(p=>p.group===key && (key==='delivery'?p.fraction==null||p.fraction===.5:key==='return'?p.fraction===1:true));
    if(found>=0){index=found;stageDisplay();}
  });
  const group=phases[index]?.group;
  for(const row of el('trace-rows').rows) row.dataset.current=String(group===row.dataset.key);
  showJournal();
}
function resetTrace(preserve=false) {
  const scoped=el('trace-scope').value==='selected'&&tracedSeam;
  const old=preserve?phases[index]:null;
  phases=scoped?selectedPhases(tracedSeam,traceDetail,traceMaterial):chartData?replayPhases(chartData):[];
  index=Math.max(0,old?phases.findIndex(p=>p.type===old.type && (p.fraction===old.fraction) &&
    (p.contact ? p.contact.rank===old.contact?.rank&&p.contact.end===old.contact?.end : true)):scoped?0:phases.findIndex(p=>p.type==='settled'));
  if (scoped && requestedStage) {
    const at = phases.findIndex(p=>p.group===requestedStage && (p.type!=='terminal' || p.fraction===.5 || p.fraction===1));
    if (at>=0) {index=at;requestedStage=null;}
  }
  el('timeline').max=Math.max(phases.length-1,0);el('trace-source-label').hidden=el('trace-scope').value!=='selected'||!tracedSeam;
  ledger();stageDisplay();
}
async function loadMaterial(seam) {
  materialAbort?.abort();materialAbort=new AbortController();const signal=materialAbort.signal;
  traceMaterial=null;
  if(!seam)return;
  try{
    const {followFormation}=await import('./material-follow.js');
    const data=await followFormation(currentBoard,seam,{base:new URL('native-wiring/',window.catalogueDataBase),signal});
    if(!signal.aborted && tracedSeam===seam){traceMaterial=data;resetTrace(true);}
  } catch(err) { if(!signal.aborted && tracedSeam===seam){ledger();} }
}
function selectSeam(seam){
  halt();tracedSeam=seam;traceMaterial=null;
  observerOffset = seam?.source_offset;
  if (seam && requestedObserver != null) {
    if (['source','partner','receiver'].includes(requestedObserver)) {
      observerOffset = seam[requestedObserver+'_offset'] ?? observerOffset;
      requestedObserver = null;
    } else if ([seam.source_offset,seam.partner_offset,seam.receiver_offset].includes(Number(requestedObserver))) {
      observerOffset=Number(requestedObserver);requestedObserver=null;
    }
  }
  resetTrace();loadMaterial(seam);
}
function chooseTrace(row) {
  detailAbort?.abort();detailAbort=new AbortController();const signal=detailAbort.signal;
  traceDetail=null;
  const sel=el('trace-source');sel.replaceChildren();
  for(const [i,seam] of (row?.seams||[]).entries()) sel.add(new Option(String(seam.source_offset)+' · '+pretty(seam.disposition),String(i)));
  const seams=row?.seams||[];
  const requested=seams.findIndex(s=>String(s.source_offset)===requestedSource);
  if (requested>=0) requestedSource=null;
  const choice=requested>=0?requested:seams.findIndex(s=>s.disposition==='third_in_core');
  sel.selectedIndex=Math.max(choice,0);
  selectSeam(row?.seams?.[sel.selectedIndex]||null);
  if(row?.component_id!=null) {
    window.catalogueRequest('/api/footprints/'+currentBoard+'/'+row.component_id,{signal}).then(data=>{
      if(!signal.aborted&&selected===row){traceDetail=data;resetTrace(true);}
    }).catch(()=>{});
  }
}
el('trace-source').addEventListener('change',()=>selectSeam(selected?.seams?.[Number(el('trace-source').value)]));
el('trace-scope').addEventListener('change',()=>{
  halt();el('selected-record-details').open=el('trace-scope').value==='window'||!tracedSeam;resetTrace();
});
function chooseRow(row, redraw = true) {
  selected=row;chooseTrace(row);
  el('selected-record-details').open=!tracedSeam || el('trace-scope').value==='window';
  el('inspect-title').textContent='Footprint details';
  const panel=el('inspector'); panel.replaceChildren();
  if (!row) {panel.append(element('p','Pan or locate an identifier to inspect a formation.')); return;}
  panel.append(element('h4', row.component_id!=null ? 'Footprint '+row.component_id : 'Station '+row.station_offset));
  panel.append(element('p',row.shape ? pretty(row.shape) : 'Repair-formed half outside a complete footprint','caption'));
  const dl=element('dl'), seams=row.seams||[], booked=seams.filter(s=>s.receiver!=null);
  if (row.class_id != null) field(dl,'Signed class',row.class_id);
  field(dl,'Forming seams',fmt.format(seams.length));
  if (booked.length) field(dl,'Booked terminal reads',fmt.format(booked.length));
  const ranks=seams.map(s=>s.formation_rank).filter(Number.isFinite);
  if (ranks.length) field(dl,'Formation ranks',Math.min(...ranks)===Math.max(...ranks)?Math.min(...ranks):Math.min(...ranks)+' – '+Math.max(...ranks));
  const payouts=seams.map(s=>s.bond_work_half_gaps);
  if (payouts.length&&payouts.every(Number.isFinite)) field(dl,'Bond work',fmt.format(payouts.reduce((a,b)=>a+b)/2)+' gaps');
  if (unitPoint(row.anchor)) field(dl,'Screen x / y / z',[row.anchor.x,row.anchor.y,row.anchor.z].join(' / '));
  const laterContacts=seams.flatMap(s=>[s.first_later_quiet_contacts,s.second_later_quiet_contacts]);
  if (laterContacts.length && laterContacts.every(Number.isFinite))
    field(dl,'Later quiet endpoint readings',fmt.format(laterContacts.reduce((a,b)=>a+b,0)));
  panel.append(dl);
  if (row.component_id != null) {
    const registers=element('details');
    registers.append(element('summary','Work, entropy and class information'));
    registers.addEventListener('toggle', async () => {
      if (!registers.open || registers.dataset.loaded) return;
      registers.dataset.loaded='loading';
      const message=element('p','Loading metered records…','caption');registers.append(message);
      try {
        const data=await window.catalogueRequest('/api/footprints/'+currentBoard+'/'+row.component_id);
        const r=data.footprint, values=element('dl');
        const measurements=[['Site work',r.site_work_gaps,'gaps'],
          ['Endpoint load ΔH',r.endpoint_load_entropy_change_nats,'nats'],
          ['Ordered seam load ΔH',r.ordered_seam_load_entropy_change_nats,'nats'],
          ['Empirical weak-Z entropy',r.empirical_signed_entropy_nats,'nats'],
          ['Signed class information',r.information_bits,'bits']];
        for (const [name,val,units] of measurements) field(values,name,val==null?'Unmeasured':fmt.format(val)+' '+units);
        message.replaceWith(values); registers.dataset.loaded='yes';
      } catch(err) {message.textContent='Metered records could not be loaded. '+err.message; delete registers.dataset.loaded;}
    });
    panel.append(registers);
  }
  const link=element('a',row.component_id!=null?'Open catalogue record':'Open station inventory'); link.href=catalogueLink(currentBoard,row);panel.append(link);
  const routeBox=element('div',null,'selection-list');
  for (const seam of seams) {
    const details=element('details');
    details.open=seams.length===1;
    details.append(element('summary','Formation at '+native(seam.source?.offset)));
    const text=element('div',null,'route');
    text.textContent = 'Source '+native(seam.source?.offset)+' · partner '+native(seam.partner?.offset)+(seam.receiver?' · receiver '+native(seam.receiver.offset):'');
    details.append(text);
    const meter=element('dl');
    field(meter,'Terminal record',pretty(seam.disposition));
    if (seam.first_later_quiet_contacts != null && seam.second_later_quiet_contacts != null)
      field(meter,'Later quiet contacts (ends)',seam.first_later_quiet_contacts+' / '+seam.second_later_quiet_contacts);
    if (seam.source_star_sum != null || seam.receiver_star_sum != null)
      field(meter,'Source / receiver sum', native(seam.source_star_sum)+' / '+native(seam.receiver_star_sum));
    if (seam.outbound_clock_steps != null) field(meter,'Outbound / roundtrip word steps',native(seam.outbound_clock_steps)+' / '+native(seam.roundtrip_clock_steps));
    if (seam.active_axis) field(meter,'Axis / corrected bit',seam.active_axis+' / '+native(seam.corrected_active));
    const hold=element('a','Withhold this write and replay its repair history');
    hold.href=href('campaign-archive.html',{board:currentBoard,case:'custom',id:row.component_id,station:row.station_offset,source:seam.source_offset},'trial-title');
    const compact=element('a','Measure the material modes at this formation');
    compact.href=href('campaign-compact.html',{board:currentBoard,id:row.component_id,station:row.station_offset,source:seam.source_offset,radius:3,prep:'gateway',time:4});
    details.append(meter,hold,document.createElement('br'),compact); routeBox.append(details);
  }
  panel.append(routeBox);
  for (const btn of el('record-list').querySelectorAll('button')) btn.setAttribute('aria-pressed', String(btn.dataset.key===rowKey(row)));
  if (redraw) draw();
}
function inspectStation(station) {
  const panel=el('inspector');panel.replaceChildren();
  selected=null;chooseTrace(null);
  el('selected-record-details').open=true;el('inspect-title').textContent='Station records';
  for(const btn of el('record-list').querySelectorAll('button'))btn.setAttribute('aria-pressed','false');
  panel.append(element('h4','Station '+station.offset));
  const dl=element('dl');
  field(dl,'Coverage',pretty(station.coverage));
  field(dl,'Initial / settled load',native(station.initial_load)+' / '+native(station.settled_load));
  field(dl,'Screen x / y / z',[station.x,station.y,station.z].join(' / '));
  panel.append(dl,element('h3','Reciprocal contacts'));
  for(const port of station.neighbors||[]) {
    const link=element('button','Gateway '+port.slot+' · '+native(port.offset));
    link.type='button'; link.disabled=!wireData.byOffset.has(port.offset);
    link.addEventListener('click',()=>{const peer=wireData.byOffset.get(port.offset);if(peer)inspectStation(peer);});
    panel.append(link,element('p',(port.verified?'Reciprocal slot '+native(port.reverse_slot):'Exterior slot')+
       (port.enrolled && port.peer_enrolled?' · mutually enrolled':'')+
       (port.service_rank!=null?' · service rank '+port.service_rank:'')+(port.service_receipt!=null?' · receipt byte '+port.service_receipt:''),'caption'));
  }
  draw();circle(project(station.x,station.y),8,null,'#dcffd5');
}
function listRecords() {
  const list=el('record-list'); list.replaceChildren();
  const {rows,total,offset,limit}=chartData;
  for (const row of rows) {
    const btn=element('button',row.component_id!=null?String(row.component_id):'Station '+row.station_offset);
    btn.type='button'; btn.dataset.key=rowKey(row);
    btn.addEventListener('click',()=>chooseRow(row)); list.append(btn);
  }
  el('window-summary').textContent='Window records · '+fmt.format(total);
  el('range').textContent=total ? 'Showing '+fmt.format(offset+1)+'–'+fmt.format(Math.min(total,offset+rows.length))+' of '+fmt.format(total) : 'No records in window';
  el('prev-page').disabled=offset<=0; el('next-page').disabled=offset+limit>=total;
}
async function readReplay(params, options = {}) {
  const request=++replayReq;
  halt();
  status('screen-status','Loading screen measurements…');
  try {
    const data = await replayRequest(params);
    if (request!==replayReq) return;
    if (wireData && wireData.board!==data.board) {wireData=null;wireRequestKey=null;}
    chartData=data; currentBoard=data.board; lastLocation={...params}; collisionForm.elements.board.value=data.board;
    el('plot-board').textContent=names[data.board];
    el('plot-center').textContent='Screen chart center '+[data.center.x,data.center.y,data.center.z].join(' / ');
    const selectedKey=params.component_id!=null?'f'+params.component_id:params.station_offset!=null?'s'+params.station_offset:null;
    listRecords(); chooseRow(data.rows.find(r=>rowKey(r)===selectedKey) || data.rows[0] || null,false);
    el('timeline').max=phases.length-1; el('timeline').disabled=!data.rows.length; el('play').disabled=!data.rows.length;
    stageDisplay();loadWiring();
    status('screen-status',data.total>data.rows.length?'Only the displayed page is animated. Use the window pages to replay the rest.':'');
    if (options.update) persistLocation(params);
  } catch (err) {
    if (request!==replayReq) return;
    status('screen-status','Screen data could not be loaded. '+err.message,true);
    el('stage-value').textContent=chartData?stageLabel(phases[index]):'No replay loaded';
    if (!chartData) el('inspector').replaceChildren(element('p','Choose a valid native identifier or check the static data location.'));
  }
}
function persistLocation(params) {
  const url=new URL(location.href);
  for (const key of ['board','id','station','x','y','radius','offset']) url.searchParams.delete(key);
  const names={component_id:'id',station_offset:'station'};
  for (const [key,value] of Object.entries(params)) if (value!=null&&key!=='limit') url.searchParams.set(names[key]||key,value);
  history.replaceState(null,'',url);
}
function initialParams() {
  const params={board:currentBoard,radius:24,limit:150,offset:0};
  if ([12,24,48,96].includes(Number(query.get('radius')))) params.radius=Number(query.get('radius'));
  if (query.has('offset')&&/^\d+$/.test(query.get('offset'))) params.offset=Number(query.get('offset'));
  if (query.has('station')) params.station_offset=query.get('station');
  else if (query.has('id')) params.component_id=query.get('id');
  else if (query.has('x')&&query.has('y')) {params.x=Number(query.get('x'));params.y=Number(query.get('y'));}
  else params.component_id=defaults[currentBoard];
  locator.elements.board.value=currentBoard;locator.elements.radius.value=params.radius;
  locator.elements.target.value=params.station_offset!=null?'station_offset':'component_id';
  locator.elements.key.value=params.station_offset??params.component_id??defaults[currentBoard];
  return params;
}
function pan(dx,dy,radius=chartData?.radius) {
  if (!chartData) return;
  const {center,board}=chartData, denominator=center.x+center.y+center.z;
  let x=Math.max(0,Math.min(denominator,Math.round(center.x+dx)));
  let y=Math.max(0,Math.min(denominator,Math.round(center.y+dy)));
  if (x+y>denominator) {const ratio=denominator/(x+y);x=Math.round(x*ratio);y=denominator-x;}
  readReplay({board,x,y,radius,offset:0,limit:150},{update:true});
}
function zoom(direction) {
  const select=locator.elements.radius;
  const index=Math.max(0,Math.min(select.options.length-1,select.selectedIndex+direction));
  if (index===select.selectedIndex) return;
  select.selectedIndex=index; pan(0,0,Number(select.value));
}

async function replayRequest(params) {
  const {replayWindow} = await import('./replay-data.js');
  return replayWindow(params, query.has('dataBase') ? {base:new URL('screen-replay/',window.catalogueDataBase)} : {});
}
function boardReading(root, datum, unit) {
  const pair=element('dl',null,'mining-values');
  for(const board of ['l13','l202']) {
    const entry=element('div'), data=datum[board];
    entry.append(element('dt',names[board]));
    const reading=data?.value;
    entry.append(element('dd',reading==null?'Unmeasured':fmt.format(reading)+(unit==='%'?'%':unit?' '+unit:'')));
    if (data?.numerator!=null && data?.denominator!=null) entry.append(element('small',fmt.format(data.numerator)+' / '+fmt.format(data.denominator)));
    pair.append(entry);
  }
  root.append(pair);
}
async function loadMining() {
  if(miningLoaded || miningPending) return;
  miningPending=true;
  const target=el('mining-content');
  try {
    const res=await fetch(new URL('mining-results.json',window.catalogueDataBase || new URL('./data/',location.href)));
    if(!res.ok) throw Error('HTTP '+res.status);
    const data=await res.json();
    if(!Array.isArray(data.findings)) throw Error('Invalid findings index.');
    const grid=element('div',null,'mining-grid');
    for(const finding of data.findings) {
      const card=element('article',null,'mining-card');
      card.append(element('h3',finding.title),element('p',finding.reading));
      boardReading(card,finding.boards,finding.unit);
      if(finding.comparison) {
        const details=element('details');
        details.append(element('summary',finding.comparison_label || 'Comparison group'));
        boardReading(details,finding.comparison,finding.unit);
        card.append(details);
      }
      if(finding.interpretation) card.append(element('p',finding.interpretation,'caption'));
      const links=element('nav');links.setAttribute('aria-label',finding.title+' examples');
      for(const board of ['l13','l202']) {
        const id=finding.subjects?.[board]?.component_id;
        if(id!=null) {const link=element('a','Replay Level '+board.slice(1)+' example');link.href=href('index.html',{board,id},'screen');links.append(link);}
      }
      if(links.children.length) card.append(links);grid.append(card);
    }
    target.replaceChildren();
    if(typeof data.scope==='string') target.append(element('p',data.scope,'caption mining-scope'));
    target.append(grid);miningLoaded=true;
  } catch(err) { target.replaceChildren(element('p','The static mining results could not be loaded. '+err.message,'notice')); }
  finally {miningPending=false;}
}
function diagram(record, mode, measuredPair) {
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 540 176');svg.setAttribute('class','encounter-diagram');
  svg.setAttribute('role','img');svg.setAttribute('aria-label',mode==='strict_control'?'Two facing sites prepared as a fresh double and vacancy':'Two formed pairs with their active halves facing on one contact');
  function create(tag,attrs,content) {
    const e=document.createElementNS(ns,tag);
    for(const [key,value] of Object.entries(attrs)) e.setAttribute(key,value);
    if(content!=null)e.textContent=content;
    svg.append(e);return e;
  }
  const y=75, points=[77,203,337,463];
  const labels=mode==='strict_control'?['Spectator A′','Facing A','Facing B','Spectator B′']:['Partner A','Facing A','Facing B','Partner B'];
  const offsets=[record.a.partner,record.a.offset,record.b.offset,record.b.partner];
  const selectedIndices=measuredPair==='original'?[0,1]:[1,2];
  if(mode!=='strict_control') for(const [a,b] of [[0,1],[2,3]]) create('line',{x1:points[a],y1:y,x2:points[b],y2:y,stroke:'#61c7c4','stroke-width':2.2});
  const [a,b]=[points[1],points[2]];
  create('line',{x1:a,y1:y,x2:b,y2:y,stroke:mode==='withhold'?'#72878e':'#ffc779','stroke-width':3,'stroke-dasharray':mode==='withhold'?'3 6':'7 3'});
  create('text',{x:(a+b)/2,y:y-30,'text-anchor':'middle'},mode==='withhold'?'Withheld':mode==='strict_control'?'Strict repair':'Quiet service');
  points.forEach((x,i)=>{
    const active=selectedIndices.includes(i);
    create('circle',{cx:x,cy:y,r:12,fill:active?'#f2c177':'#173b41',stroke:active?'#ffe5af':'#76dedb','stroke-width':'2'});
    create('text',{x,y:y+34,'text-anchor':'middle'},labels[i]);create('text',{x,y:y+52,'text-anchor':'middle'},String(offsets[i]??''));
  });
  create('text',{x:20,y:160,fill:'#9cb6b9'},'Amber stations carry the selected analyzers');
  return svg;
}
function showCollision(data) {
  const results=el('collision-results'); results.replaceChildren();
  collisionTotal=data.total;
  el('prev-encounter').disabled=collisionOffset<=0;
  el('next-encounter').disabled=collisionOffset+1>=data.total;
  if(!data.record||!data.total) {status('collision-status','No recorded encounter matches these selections.');return;}
  status('collision-status','Encounter '+fmt.format(collisionOffset+1)+' of '+fmt.format(data.total)+' · '+pretty(data.record.kind));
  const grid=element('div',null,'encounter-grid'), record=data.record, sim=data.simulation;
  const geometry=element('article',null,'encounter-panel'), readings=element('article',null,'encounter-panel');
  geometry.append(element('h3',data.mode==='service'?'Recorded contact':'Controlled replica'),diagram(record,data.mode,data.pair));
  const meter=element('dl');
  field(meter,'Local contact rank',native(record.contact_rank));
  field(meter,'Forming ranks A / B',native(record.a.rank)+' / '+native(record.b.rank));
  field(meter,'Service outcome',pretty(sim.service_outcome));
  if(sim.incoming&&sim.outgoing) field(meter,'Incoming / outgoing loads',sim.incoming.join(', ')+' / '+sim.outgoing.join(', '));
  if(sim.sharp_site_work_gaps!=null) field(meter,'Sharp site work',fmt.format(sim.sharp_site_work_gaps)+' gaps');
  geometry.append(meter);
  const footprints=new Map([[record.a.component_id,record.a],[record.b.component_id,record.b]]);
  const links=element('nav');links.setAttribute('aria-label','Encounter sources');
  for(const [id,source] of footprints) {
    const link=element('a',id==null?'Locate station '+source.offset:'Locate '+id);
    link.href=href('index.html',id==null?{board:collisionForm.elements.board.value,station:source.offset}:{board:collisionForm.elements.board.value,id},'screen');links.append(link);
  }
  geometry.append(links);
  readings.append(element('h3','Joint analyzer probabilities'),element('p',data.axis_a+' × '+data.axis_b+' · '+(data.mode==='strict_control'?(data.pair==='original'?'facing A and independent old partner A′':'newly formed A–B pair'):(data.pair==='original'?'facing A and its original partner':'two facing halves')),'caption'));
  for(const row of sim.probabilities||[]) {
    const plot=element('div',null,'plot-probability');
    const track=element('span',null,'track'), bar=element('i');
    const percent=Math.min(100,Math.max(0,Number(row.p)*100));
    bar.style.width=percent+'%';track.append(bar);
    plot.append(element('span',row.outcome),track,element('strong',fmt.format(percent)+'%')); readings.append(plot);
  }
  if(sim.description) readings.append(element('p',sim.description));
  grid.append(geometry,readings);results.append(grid);
}
async function loadCollision(reset=false) {
  const request=++collisionReq;
  if(reset) {
    collisionOffset=requestedEncounter!=null && /^\d{1,5}$/.test(requestedEncounter)?Number(requestedEncounter):0;
    requestedEncounter=null;
  }
  const params = new URLSearchParams(new FormData(collisionForm));
  params.set('offset',String(collisionOffset));
  if(!params.has('pair')) params.set('pair',collisionForm.elements.pair.value);
  const eligible=selected?.component_id!=null && collisionForm.elements.board.value===currentBoard;
  el('only-selected').disabled=!eligible;
  if(!eligible)el('only-selected').checked=false;
  if(el('only-selected').checked) params.set('component_id',selected.component_id);
  status('collision-status','Loading encounter…');
  try {
    const data=await window.catalogueRequest('/api/collisions?'+params);
    if(request===collisionReq) showCollision(data);
  } catch(err) {
    if(request!==collisionReq)return;
    status('collision-status','Encounter could not be loaded. '+err.message,true);
    el('collision-results').replaceChildren();el('next-encounter').disabled=true;el('prev-encounter').disabled=true;
  }
}
function showTab() {
  const tab=['mining','collisions'].includes(location.hash.slice(1))?location.hash.slice(1):'screen';
  for(const section of document.querySelectorAll('.view')) section.hidden=section.id!==tab;
  for(const link of document.querySelectorAll('.lab-tabs a')) {
    if(link.hash===('#'+tab))link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
  }
  if(tab!=='screen') halt();
  if(tab==='mining')loadMining();
  else if(tab==='collisions')loadCollision(true);
  else if(chartData) requestAnimationFrame(draw);
}
locator.addEventListener('submit',event=>{
  event.preventDefault();const f=locator.elements;
  readReplay({board:f.board.value,[f.target.value]:f.key.value.trim(),radius:Number(f.radius.value),offset:0,limit:150},{update:true});
});
locator.elements.board.addEventListener('change',()=>{
  const board=locator.elements.board.value;
  locator.elements.key.value=defaults[board];locator.elements.target.value='component_id';
  locator.requestSubmit();
});
locator.elements.radius.addEventListener('change',()=>{
  if(chartData) pan(0,0,Number(locator.elements.radius.value));
});
el('play').addEventListener('click',()=>{
  if(playing) return halt();
  if(index>=phases.length-1||phases[index]?.type==='settled') index=0;
  playing=true;stamp=0;frameTime=0;el('play').textContent='Pause';
  stageDisplay();animation=requestAnimationFrame(animate);
});
el('step-back').addEventListener('click',()=>{halt();index=Math.max(0,index-1);stageDisplay();});
el('step-next').addEventListener('click',()=>{halt();index=Math.min(phases.length-1,index+1);stageDisplay();});
el('timeline').addEventListener('input',e=>{halt();index=Number(e.target.value);stageDisplay();});
el('zoom-in').addEventListener('click',()=>zoom(-1));el('zoom-out').addEventListener('click',()=>zoom(1));
for(const btn of document.querySelectorAll('[data-pan]')) btn.addEventListener('click',()=>{
  if(!chartData)return;const [dx,dy]=btn.dataset.pan.split(',').map(Number);pan(dx*chartData.radius,dy*chartData.radius);
});
for(const [id,dir] of [['prev-page',-1],['next-page',1]])el(id).addEventListener('click',()=>{
  if(chartData)readReplay({...lastLocation,offset:Math.max(0,chartData.offset+dir*chartData.limit)},{update:true});
});
canvas.addEventListener('pointerdown',e=>{
  if(!chartData||e.button!==0)return;
  panDrag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointercancel',()=>{panDrag=null;});
canvas.addEventListener('pointerup',e=>{
  if(!panDrag || panDrag.id!==e.pointerId)return;
  const dx=e.clientX-panDrag.x, dy=e.clientY-panDrag.y;panDrag=null;
  const {scale}=chartBounds();
  if(Math.hypot(dx,dy)>6) {
    const y=dy/(sqrt3over2*scale),x=-dx/scale-.5*y;
    pan(x,y);
  } else {
    const box=canvas.getBoundingClientRect(),px=e.clientX-box.left,py=e.clientY-box.top;
    let nearest=null,d=Infinity;
    for(const target of hitTargets) {const distance=Math.hypot(px-target.at[0],py-target.at[1]);if(distance<d){nearest=target;d=distance;}}
    let closest=null, best=Infinity;
    if(wireData) {
      for(const station of wireData.nodes) {
        const [x,y]=project(station.x,station.y),distance=Math.hypot(x-px,y-py);
        if(distance<best){best=distance;closest=station;}
      }
    }
    const onStation=closest && best<=Math.max(5,Math.min(11,scale*.82));
    if (tracedSeam && el('trace-scope').value==='selected' && onStation) chooseObserver(closest.offset);
    else if (nearest && d<Math.max(3.5,Math.min(8,scale*.7))) chooseRow(nearest.row);
    else if (onStation) inspectStation(closest);
  }
});
collisionForm.addEventListener('change',()=>loadCollision(true));
el('only-selected').addEventListener('change',()=>loadCollision(true));
el('prev-encounter').addEventListener('click',()=>{if(collisionOffset>0){collisionOffset--;loadCollision();}});
el('next-encounter').addEventListener('click',()=>{if(collisionOffset+1<collisionTotal){collisionOffset++;loadCollision();}});
el('trace-equal').href=href('index.html',{board:'l202',id:'4293383343'},'screen');
el('trace-quiet').href=href('index.html',{board:'l202',id:'4290841757'},'screen');
window.addEventListener('hashchange',showTab);
el('show-faces').addEventListener('change',()=>{showJournal();draw();});
new ResizeObserver(()=>{draw();loadWiring();}).observe(canvas);
if(query.has('dataBase')) {
  document.querySelector('.atlas-masthead nav a[href*="particle-catalogue"]').href=href('../reciprocal-seam-particle-catalogue.html',{});
  el('propagation-link').href=href('propagation.html',{});
  el('ensemble-link').href=href('ensembles.html',{});
  el('slice-link').href=href('slices.html',{});
  el('campaign-link').href=href('campaign.html',{});
}
el('offline').hidden=location.protocol!=='file:';
const start=initialParams();collisionForm.elements.board.value=start.board;
showTab();readReplay(start);

if(query.has('dataBase')){const a=document.getElementById('observer-link');if(a){const u=new URL(a.href);u.searchParams.set('dataBase',query.get('dataBase'));a.href=u.href;}}
