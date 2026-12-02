import {followFormation} from './material-follow.js';
import {observerStage} from './native-observer.js';

function orientedGate(scene,from,to) {
  const gate=scene.gateways.find(g=>g.a===Math.min(from,to) && g.b===Math.max(from,to));
  if(!gate || gate.a===from)return gate;
  return {...gate,a:from,b:to,slot_a:gate.slot_b,slot_b:gate.slot_a,
    port_a:gate.port_b,port_b:gate.port_a,receipts:gate.receipts?.slice().reverse()};
}

function witnessedService(scene,record,law) {
  const edge=orientedGate(scene,record.endpoint_offset,record.peer_offset);
  if(!record.reciprocal || !edge)return null;
  const {endpoint_load:a,peer_load:b,receipt,peer_receipt,rank}=record;
  const kind=law.native_service_kind(a,b,1);
  const left=law.native_service_after(a,b,1,0),right=law.native_service_after(a,b,1,1);
  if(edge.rank!==rank || edge.receipts?.[0]!==receipt || edge.receipts?.[1]!==peer_receipt ||
     kind!==1+(receipt>>4) || (kind===2?(left!==1 || right!==1):(kind!==1 || left!==a || right!==b)))
    throw Error('The forming pair history disagrees with the reciprocal service or its registered law.');
  return {...edge,strict:kind===2,service:record.outcome};
}

export async function taggedHandoffScene(experiment,board,opts,nativeFootprint,cutAt,repairKernel) {
  const spec=experiment.screenSpec??{},component=Number(spec.componentId??experiment.component??experiment.params?.id);
  const record=await nativeFootprint(board,component,opts);
  const chosen=spec.centerOffset??experiment.offset??experiment.params?.source;
  const seam=chosen!=null ? record.seams.find(s=>s.source_offset===Number(chosen)) :
    record.seams.find(s=>s.disposition==='third_in_core'&&s.active_axis==='Z')??
    record.seams.find(s=>s.disposition==='third_in_core')??record.seams[0];
  if(!seam)throw Error('There is no matching forming source in this catalogue footprint.');
  const {source_offset:source,partner_offset:partner,receiver_offset:receiver}=seam;
  const [scene,follow,law]=await Promise.all([
    cutAt(board,source,3,opts),followFormation(board,seam,{base:new URL('native-wiring/',opts.base),signal:opts.signal}),
    repairKernel(opts)
  ]);
  const track=(holder,stage,route=null)=>({source,partner,holder,stage,route,
    holderRole:stage==='delivery'?'terminal receiver':'forming source'});
  const frames=[];
  scene.kind='instrument';
  scene.frames=frames;
  scene.taggedFormation={board,component,source,partner,receiver};
  scene.description='The active half and its original partner are identified by the two forming receipts. A completed quiet service restores their correlations under the registered repair law. The terminal gateway joins the source’s active detector bit to the receiver’s own recorded copy.';
  function stop(reading){
    frames.push({label:'Tracking ends',events:[],activeOffsets:[],reading});
    return scene;
  }
  if(!follow.formation.reciprocal)return stop('Tracking ends before a reciprocal forming receipt is available.');
  const birth=witnessedService(scene,follow.formation.endpoint_records[0],law);
  if(!birth)return stop('The forming seam lies outside the displayed reciprocal gateway records.');
  frames.push({label:'Formation · rank '+birth.rank,rank:birth.rank,events:[birth],activeOffsets:[],
    reading:'Strict repair · bytes '+birth.receipts.join(' / ')+' · original pair '+source+' / '+partner,
    taggedExcitation:track(source,'formation')});
  if(follow.coverage!=='complete' || !follow.expected_endpoint_readings)
    return stop('Later services have incomplete reciprocal coverage. Tracking ends at formation.');

  // Services with a shared dependency rank belong to one simultaneous comparison.
  const ranks=new Map();
  for(const contact of follow.later){
    const edge=witnessedService(scene,contact,law);
    if(!edge)return stop('An ordinary contact lacks a displayed reciprocal receipt. Tracking ends here.');
    if(!ranks.has(edge.rank))ranks.set(edge.rank,[]);
    ranks.get(edge.rank).push(edge);
  }
  for(const [rank,events] of ranks){
    const words=events.map(e=>e.receipts.join(' / ')).join(', ');
    frames.push({label:'Quiet · rank '+rank,rank,events,activeOffsets:[],
      reading:'Reciprocal bytes '+words+' · active half retained at '+source+' · partner '+partner,
      taggedExcitation:track(source,'quiet')});
  }
  if(!['third_in_core','original_partner'].includes(seam.disposition))
    return stop('Tracking ends at primary settlement. No fully recorded terminal handoff on this seam.');
  const route=orientedGate(scene,source,receiver);
  if(!follow.route || !route || route.slot_a!==follow.route.source_slot || route.slot_b!==follow.route.receiver_slot)
    return stop('Tracking ends at primary settlement. The booked receiver lacks a corroborated route here.');
  const view=which=>observerStage(seam,follow,which,'delivery');
  const joint=view(source).local.find(row=>row.kind==='terminal_joint');
  const held=view(partner).local.find(row=>row.kind==='held_partner_register');
  const inbox=view(receiver).local.find(row=>row.kind==='terminal_inbox');
  if(!joint || !held || !inbox)return stop('The source, receiver and original partner lack a complete terminal comparison.');
  if(joint.raw_active!==inbox.raw || joint.corrected_active!==inbox.corrected ||
     joint.raw_held!==held.raw || joint.corrected_held!==held.corrected || held.axis!==joint.held_axis ||
     inbox.gateway_slot!==route.slot_b || inbox.peer_offset!==source)
    throw Error('Terminal source, original partner and receiving registers disagree.');
  const outcome=joint.active_axis==='Z'?(inbox.corrected?'upper Z':'lower Z'):joint.active_axis+' '+inbox.corrected;
  frames.push({label:'Booked acquisition',events:[],activeOffsets:[],taggedExcitation:track(receiver,'delivery',route),
    reading:'Receiver '+receiver+' · byte '+inbox.byte+' · '+outcome+' · held '+held.axis+' '+held.corrected+' · last tagged read'});
  return scene;
}
