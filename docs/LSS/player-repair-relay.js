// Replay the native birth first, then the separately clocked optical acquisition.
// An illuminated probe lane identifies an available coherent arm. Only the
// detector and endpoint reports carry measured outcomes for the selected shot.
import {markerTrial,taggedShot} from './campaign-catalogue-marker-core.js';

function witnessedEdge(screen,edge,service) {
  const gate=screen.gateways.find(g=>g.a===Math.min(edge.from,edge.to) && g.b===Math.max(edge.from,edge.to));
  if(!gate?.receipts)throw Error('Replay gateway lacks reciprocal service records.');
  const forward=gate.a===edge.from;
  const slots=forward?[gate.slot_a,gate.slot_b]:[gate.slot_b,gate.slot_a];
  const ports=forward?[gate.port_a,gate.port_b]:[gate.port_b,gate.port_a];
  const receipts=forward?gate.receipts:gate.receipts.slice().reverse();
  if(gate.rank!==edge.native_rank || slots.some((s,i)=>s!==edge.slots[i]) ||
     receipts.some((word,i)=>word!==edge.material_words[i]) ||
     edge.material_ports?.some((port,i)=>port!==ports[i]))
    throw Error('Probe or report path differs from its enrolled native seam.');
  return {a:edge.from,b:edge.to,slot_a:slots[0],slot_b:slots[1],port_a:ports[0],port_b:ports[1],
    receipts,rank:gate.rank,strict:service==='strict',service};
}

function verifyBirth(screen,target,law) {
  const edge=witnessedEdge(screen,target.birth,'strict');
  const [left,right]=edge.receipts;
  const a=left&3,b=(left>>2)&3,kind=law.native_service_kind(a,b,1);
  if(kind!==2 || kind!==1+(left>>4) || right!==((left&240)|(a<<2)|b) ||
     a!==target.stocks_slit_then_source[1] || b!==target.stocks_slit_then_source[0])
    throw Error('Executed repair differs from the two native service words.');
  const offsets=[edge.a,edge.b];
  const output=offsets.map((offset,i)=>{
    const cell=screen.cells.find(c=>c.offset===offset);
    const after=law.native_service_after(a,b,1,i);
    if(!cell || cell.neighbors.some(g=>g.service_rank>edge.rank) || cell.settled_load!==after)
      throw Error('Law output differs from the endpoint at final settlement.');
    return after;
  });
  if(law.native_service_kind(a,b,0)!==0 || law.native_service_after(a,b,0,0)!==a ||
     law.native_service_after(a,b,0,1)!==b)throw Error('Withheld control changed the incoming loads.');
  return {...edge,incoming:[a,b],outgoing:output};
}

export function repairRelay(screen,target,relay,law,optics) {
  const {route}=target,center=screen.center,slit=route.slits[0],source=route.source;
  if(screen.board!=='l202' || route.receiver!==center || relay.center!==center || relay.source!==source ||
     relay.partner!==slit || target.original_target.component!==4791453344)
    throw Error('The registered repair, optical receiver and report relays have different preparations.');
  const birth=verifyBirth(screen,target,law);
  const probeArms=route.gateway_receipts.map((lane,i)=>lane.map((edge,j)=>{
    if(edge.from!==route.lanes[i][j] || edge.to!==route.lanes[i][j+1])
      throw Error('Probe arm has a discontinuous gateway.');
    return witnessedEdge(screen,edge,'probe');
  }));
  const shot=taggedShot(target,relay,0,6,'formed-slit','ZZ',0,11,optics);
  const local=shot.journal.filter(row=>row.station===center);
  const [output,first,comparison]=local;
  if(local.length!==3 || output.round!==3 || first.round!==6 || comparison.round!==7 ||
     first.sign!==comparison.pair[0] || output.bit!==comparison.port)
    throw Error('The central detector and tagged endpoint receipts disagree.');
  const routes=[relay.partner_path,relay.source_path].map((path,i)=>{
    const origin=i===0?slit:source,sign=comparison.pair[i];
    if(path.offsets[0]!==origin || path.offsets.at(-1)!==center || path.edges.length!==2+i ||
       !shot.journal.some(row=>row.round===4 && row.station===origin && row.sign===sign))
      throw Error('A sign report lacks its originating endpoint or complete path.');
    return path.edges.map((edge,j)=>{
      if(edge.from!==path.offsets[j] || edge.to!==path.offsets[j+1])
        throw Error('Endpoint sign relay has a discontinuous gateway.');
      return {...witnessedEdge(screen,edge,'journal'),origin,payloadLabel:'Z sign '+sign};
    });
  });
  const frames=[],nativeFrames=[];
  function cut(label,reading,events,active,centralReading,pointer={},round) {
    const activeOffsets=[...new Set([...active,...events.flatMap(e=>[e.a,e.b])])];
    nativeFrames.push({label,round,reading,events,activeOffsets});
    frames.push({label,reading:centralReading,marks:[],...pointer});
  }
  const waiting='Awaiting the central detector';
  const signal={central:true,totalReceipts:3,receiptCount:1};
  cut('Native rank '+birth.rank,'Strict repair · '+birth.incoming.join(' / ')+' → '+birth.outgoing.join(' / ')+
    ' · reciprocal words '+birth.receipts.join(' / '),[birth],[],waiting);
  cut('Probe round 0','Prepare the two-path probe',[],[source],waiting,{},0);
  for(let round=1;round<=3;round++){
    const events=probeArms.map(lane=>lane[round-1]);
    const coupled=round===1?' · six weak-port pulses at the marked slit':'';
    cut('Probe round '+round,'Two coherent probe arms · gateway '+round+' of 3'+coupled,events,[],
      round===3?'Output bit '+output.bit+' · exposure '+shot.ordinal:waiting,
      round===3?{...signal,centralPulse:1}:{},round);
  }
  cut('Probe round 4','Endpoint owners record Z signs '+comparison.pair[0]+' and '+comparison.pair[1],[],[slit,source],
    'Output bit '+output.bit+' held',signal,4);
  for(let round=5;round<=7;round++){
    const events=routes.flatMap(path=>path[round-5]?[path[round-5]]:[]);
    const n=round-4, fresh=round>=6;
    const reading=round===5?'Output bit '+output.bit+' held':round===6?'First endpoint sign '+first.sign:
      'Output bit '+comparison.port+' · compared Z signs '+comparison.pair;
    cut('Relay round '+round,'Copy the signed endpoint '+(events.length===1?'report':'reports')+' across enrolled gateways',
      events,[],reading,{central:true,totalReceipts:3,receiptCount:n,centralPulse:Number(fresh)},round);
  }
  const assays=markerTrial(target,0,optics).experiments[6].panels;
  function fraction(arm,basis){return assays[arm][basis].rows[0].detector;}
  const before=fraction('before-slit','sharp'),formed=fraction('formed-slit','ZZ');
  const beforeCommon=fraction('before-common','sharp'),formedCommon=fraction('formed-common','ZZ');
  if([before,formed,beforeCommon,formedCommon].some(row=>row.total!==4096) || beforeCommon.plus!==formedCommon.plus)
    throw Error('The matched central control exposures differ.');
  function countFrame(label,row,detail) {
    cut(label,detail,[],[center],row.plus.toLocaleString('en-US')+' / '+row.total.toLocaleString('en-US')+' positive central outputs',
      {central:true,centralPulse:1,local:{value:row.plus/row.total,min:0,max:1,kind:'probability',source:'detector',sampled:true}});
  }
  countFrame('Before repair',before,'Matched preparations · one-end drive on the incoming stocks');
  countFrame('After repair',formed,'Matched preparations · same one-end drive on the formed pair');
  countFrame('Aligned control',formedCommon,'Drive both ends · '+beforeCommon.plus+' positive before and '+formedCommon.plus+' after the repair');
  return {label:'Central repair probe',center,localOnly:true,frames,nativeFrames,
    description:'The archived strict appointment reruns on the native sharp-load law. A separately commissioned two-arm probe detects the formed pair at Observer 0. Two reports subsequently identify the recorded endpoint signs. The final three comparisons use repeated detector preparations.'};
}
