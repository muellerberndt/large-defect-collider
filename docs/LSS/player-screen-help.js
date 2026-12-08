// A help label describes the individual record behind the visible mark.
const number=new Intl.NumberFormat('en-US',{maximumSignificantDigits:4});
const loadName=n=>['empty','single','double'][n]??String(n);
const parity=p=>p?'odd':'even';

export function screenSummary(scene,frame) {
  const layout='Each green cell represents one native observer. Wires connect the ports where neighboring observers compare records.';
  if(frame?.stockReadout)return layout+' A dot means occupied. Arrows count accepted hops during this sweep. The amber bar marks a blocked last attempt.';
  if(frame?.protectedEndpoints)return layout+' Circles enclose endpoints with an odd number of marked bonds. Single and double ticks mark the two surveyed boundaries.';
  if(frame?.taggedExcitation)return layout+' A follows the tagged half through verified readings. P marks the original partner who supplies the comparison.';
  const tags=frame?.observerTags??[];
  if(tags.some(t=>t.label==='N'))return layout+' N and F mark the two window detectors. Pulses show the stations involved in each step of reading and forwarding their signals.';
  if(tags.some(t=>t.role==='receiver'))return layout+' R₁ and R₂ mark the two receiving observers. The experiment compares the electric reading at their seam across the three preparations. It measures no range.';
  if(tags.some(t=>t.label==='A'))return layout+' A marks the prepared emitter. The active stations collect or forward the observations used to estimate its position.';
  if(frame?.events?.some(e=>e.service==='probe'))return layout+' The dashed lanes are the two available probe arms. An arrival at the detector supplies the recorded output.';
  if(frame?.events?.some(e=>e.service==='journal'))return layout+' A solid arrow shows a named report being copied across one gateway. Its direction points from the sending station to the receiving station.';
  if(scene?.serviceSequence)return layout+' Each stage shows one seam comparison. Two dots mark a double and a ring a vacancy. The seam colour gives the difference of the two recorded loads: green equal, amber one apart, red a double facing a vacancy, which a strict repair turns into two singles. A lime mark stays on a repaired seam and an amber bar on a seam whose mismatch remains. The services of one rank are unordered; the stages list them outward from the centre.';
  if(scene?.repairSurvey||scene?.kind==='services')return layout+' A bright seam means a double and a vacancy repaired into two singles. Dim end caps mean the observers compared equal loads and amber ones loads one apart; both keep their loads.';
  if(scene?.kind==='origins'||scene?.wideJournal)return layout+' An origin lights when its initial-load report first reaches Observer 0.';
  return layout+' The four strokes around a cell identify the central observer in this cut.';
}

export function tagReading(tag,frame){
  const id=tag.offset,tagged=frame.taggedExcitation;
  if(tagged && tag.label==='P')return 'P marks the original partner, observer '+id+'. Its held reading lets observers compare the pair after a handoff.';
  if(tagged && tag.label==='A')return 'A marks observer '+id+', the '+tagged.holderRole+'. '+(tagged.stage==='delivery'?'The terminal inbox records the booked handoff.':'The tagged half is traced from this forming seam.');
  if(tag.label==='A₁'||tag.label==='A₂')return tag.label+' marks observer '+id+', one of the two original homes of the selected repair. Later contacts are compared at these same addresses.';
  if(tag.label==='N'||tag.label==='F')return tag.label+' marks the '+(tag.label==='N'?'near':'far')+' detector at observer '+id+'. The same color marks its calibrated window in the volume. Observer 0 learns the outcome when the report arrives.';
  if(tag.role==='receiver')return tag.label+' marks receiving observer '+id+'. Its seam reading is compared across the three preparations. The experiment measures no range.';
  if(tag.label==='A')return 'A marks the prepared emitter at observer '+id+'. When the detector records support a fit, A also marks its measured range in the volume.';
  return tag.label+' identifies the recorded observer at '+id+'.';
}

function serviceReading(edge){
  const name=edge.a+' and '+edge.b+(edge.outward==null?'':' (outward change '+edge.outward+' / '+(-edge.outward)+' thirds of e)');
  if(edge.service==='withheld')return 'Withheld service. The control leaves the scheduled comparison between '+name+' inactive.';
  if(edge.service==='probe')return 'Probe arm from '+edge.a+' to '+edge.b+'. The dashed arrow shows one path available to the two-arm probe. A later detector supplies the observed outcome.';
  if(edge.service==='journal'){
    const data=edge.payloadLabel??(edge.load==null?'its report':'initial load '+edge.load);
    return 'Journal copy. Observer '+edge.a+' forwards '+data+' from origin '+edge.origin+' to observer '+edge.b+'. The square marks the sender and the arrow points to the receiver.';
  }
  const order=edge.rank==null?'':' at service rank '+edge.rank;
  if(edge.strict)return 'Strict repair'+order+'. A double load and a vacancy became two singles at observers '+name+'. Two dots and an open circle mark the incoming loads in close-up.';
  const words=edge.originalStrict==null&&edge.receipts;
  const inputs=words?' The incoming loads were '+loadName(words[0]&3)+' and '+loadName(words[1]&3)+'.':'';
  return 'Quiet comparison'+order+'. Observers '+name+' compared their loads and kept them.'+inputs;
}

function separation(point,a,b) {
  const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
  const t=len?Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy)/len)):0;
  return Math.hypot(point.x-a.x-t*dx,point.y-a.y-t*dy);
}
function nearestEdge(point,items,ends) {
  let best=null,gap=Infinity;
  for(const e of items??[]){
    const pair=ends(e);
    if(!pair)continue;
    const [a,b]=pair,d=separation(point,a,b);
    if(d<=Math.min(6,Math.max(2,Math.hypot(a.x-b.x,a.y-b.y)/4)) && d<gap){best=e;gap=d;}
  }
  return best;
}

function gateReading(point,render,frame,ends) {
  const tagged=frame.taggedExcitation;
  if(tagged?.route && nearestEdge(point,[tagged.route],ends))return 'Booked handoff. The gold arrow joins the forming source '+tagged.source+' to receiver '+tagged.holder+'. The receiver confirmed the tagged reading in its local inbox.';
  const stock=frame.stockReadout;
  if(stock){
    if(stock.lastBlock && nearestEdge(point,[stock.lastBlock],ends))return 'Blocked hop. The amber bar marks the last attempted crossing of this sweep. The destination was occupied, so it accepted no carrier on that attempt.';
    const flow=nearestEdge(point,stock.gateMovements,ends);
    if(flow)return 'Accepted crossings this sweep. '+flow.a+' to '+flow.b+' recorded '+flow.forward+'. The reverse direction recorded '+flow.backward+'. The arrows count traffic over this gateway.';
  }
  const protection=frame.protectedEndpoints;
  if(protection){
    const change=protection.changedGate;
    if(change && nearestEdge(point,[change],ends))return 'Bond flip. The diamond marks the gateway between '+change.a+' and '+change.b+' whose binary register was toggled in this step.';
    for(const cut of protection.cuts){
      if(nearestEdge(point,cut.gates,ends))return (cut.radius===1?'Inner boundary. One tick':'Outer boundary. Two ticks')+' marks a gateway crossing the surveyed boundary. The moving arm counted '+cut.activeCrossings+' marked crossings ('+parity(cut.parity)+'). The parked control read '+parity(cut.heldParity)+'.';
    }
    if(nearestEdge(point,protection.activeGates,ends))return 'Marked bond. The added binary register on this gateway currently reads one. Its two ends contribute to the local parity surveys.';
  }
  const service=nearestEdge(point,render.activeEdges,ends);
  if(service)return serviceReading(service);
  const g=nearestEdge(point,render.readableGates,ends);
  if(g)return 'Native gateway. Material port '+g.port_a+' on observer '+g.a+' connects to port '+g.port_b+' on '+g.b+'. Both observers identify this wire.';
  return null;
}

function stationReading(node,point,scene,frame,tags){
  const c=node.cell,offset=c.offset;
  const tag=tags.find(t=>t.offset===offset);
  if(tag)return tagReading(tag,frame);
  const center=(offset===scene.center?'Central observer ':'Observer ')+offset+'. '+(c.address?'Native address '+c.address+'. ':'');
  const port=node.ports?.findIndex(p=>Math.hypot(p.x-point.x,p.y-point.y)<=Math.min(4.5,node.projectedRadius*.22));
  if(port>=0){
    const slot=c.mouths?.indexOf(port),weight=frame.portWeights?.find(w=>Number(w[0])===offset&&w[1]===port);
    const head=center+'Material port '+port+'. ';
    if(slot>=0 && offset===scene.center && frame.ingress?.includes(slot))return head+'New origin reports arrived at Observer 0 through local gateway slot '+slot+' in this journal entry.';
    if(weight)return head+(scene.readingQuantity?.label??'Displayed port weight')+' is '+number.format(weight[2])+'.';
    if(slot>=0)return head+'This vertex serves local gateway slot '+slot+' for comparisons with the neighboring observer.';
    return head+'This is one of twelve vertices joined by the cell’s internal seams.';
  }
  const stock=frame.stockReadout;
  if(stock && frame.coverage?.cellOffsets.includes(offset)){
    const occupant=stock.occupied.find(row=>row[0]===offset);
    return center+(occupant?'The local meter records '+(stock.signed?(occupant[1]>0?'positive':'negative')+' charge.':'one carrier.'):'The local occupation meter reads empty.')+' The gas instrument checks each destination before a hop.';
  }
  if(frame.protectedEndpoints && scene.cells.some(h=>h.offset===offset)){
    const p=frame.protectedEndpoints;
    return center+'The added bond registers give '+(p.endpoints.includes(offset)?'odd incident parity here. The circle marks this endpoint.':'even incident parity here.')+
      (offset===p.surveyCenter?' The two enclosing surveys are centered here.':'');
  }
  if((scene.kind==='origins'||scene.wideJournal) && Number.isInteger(frame.version)){
    const arrival=scene.wideJournal?.byOffset.get(offset)??c.report;
    if(!arrival||frame.version<arrival[0])return center+'Observer 0 has no report from this origin through journal entry '+frame.version+'.';
    return center+'Observer 0 first recorded this origin’s '+loadName(arrival[2])+' initial load at journal entry '+arrival[0]+'.';
  }
  const event=frame.events?.find(e=>e.a===offset||e.b===offset);
  if(event)return center+serviceReading(event);
  const weight=frame.cellWeights?.find(row=>Number(row[0])===offset);
  if(weight)return center+(scene.readingQuantity?.label??'Displayed cell weight')+' is '+number.format(weight[1])+'. Brightness follows its absolute size.';
  if(frame.activeOffsets?.includes(offset))return center+'This station is active in the current replay frame. '+(frame.reading||frame.label)+'.';
  if(c.initial_load!=null)return center+'The recorded initial load was '+loadName(c.initial_load)+' ('+c.initial_load+'). Three gateway slots connect this cell to its neighbors.';
  return center+'Each cell has twelve material ports. Three of its ports serve numbered gateways for comparisons with its neighbors.';
}

export function screenMarkReading(point,render,scene,frame,tags,nearestBirth,selectedTrack,ends) {
  for(const {tag,box} of render.tagBounds??[]){
    if(point.x>=box.left && point.x<=box.left+box.width && point.y>=box.top && point.y<=box.top+box.height)return tagReading(tag,frame);
  }
  if(nearestBirth){
    const e=nearestBirth.birth;
    return 'Recorded formation at service rank '+e.rank+'. '+e.a+' and '+e.b+' repaired a double and a vacancy into two singles. '+(nearestBirth===selectedTrack?'Select again to clear the track.':'Select to follow their later comparisons.');
  }
  let nearest=null,near=Infinity;
  for(const node of render.byOffset.values()){
    const d=Math.hypot(node.position.x-point.x,node.position.y-point.y);
    if(d<near && d<=Math.max(2.5,node.projectedRadius*1.12)){nearest=node;near=d;}
  }
  // At a wire mouth the station and gateway share ink. The center of a cell
  // takes priority, then the active wire, then the rest of the cell geometry.
  if(nearest && near<Math.max(1.6,nearest.projectedRadius*.57))return stationReading(nearest,point,scene,frame,tags);
  const wire=gateReading(point,render,frame,ends);
  if(wire)return wire;
  return nearest?stationReading(nearest,point,scene,frame,tags):null;
}
