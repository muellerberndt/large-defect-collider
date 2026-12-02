import {screenPoint} from './replay-data.js';
import {wiringWindow} from './wiring-data.js';

function pairKey(a,b) {return Math.min(a,b)+'/'+Math.max(a,b);}

// Inspect every native appointment in the chart, carrying only the sharp-load
// difference. Each unchanged outside participant supplies its witnessed incoming
// stock. A changed stock crossing the displayed chart forces a larger read.
function holdInWindow(wire,seam,law) {
  const home=new Map(wire.nodes.map(n=>[n.offset,n]));
  const changed=new Map(),events=[],trace=[];
  const source=seam.source_offset,partner=seam.partner_offset;
  const heldKey=pairKey(source,partner);
  let foundSeed=false,needsLargerWindow=false,exterior=false,halo=false;
  const inspectFuture=(station,rank)=>{
    const node=home.get(station);
    if(!node){needsLargerWindow=true;return;}
    halo ||=node.coverage==='halo';
    for(const g of node.neighbors) {
      if(!g.enrolled||g.peer_enrolled===false)continue;
      if(!g.verified&&(g.service_rank==null||g.service_rank>rank))exterior=true;
      if(g.verified&&(g.service_rank==null||g.service_receipt==null)&&g.peer_enrolled)exterior=true;
      if(g.service_rank>rank&&g.verified&&!home.has(g.offset))needsLargerWindow=true;
    }
  };
  function update(station,value,original,rank) {
    if(value===original)changed.delete(station);
    else {
      if(!changed.has(station))inspectFuture(station,rank);
      changed.set(station,value);
    }
  }
  for(const n of wire.nodes) for(const g of n.neighbors) {
    if(g.service_rank==null||g.service_receipt==null)continue;
    if(g.verified&&home.has(g.offset)&&g.offset<n.offset)continue;
    events.push({rank:g.service_rank,a:n.offset,b:g.offset,slot:g.slot,back:g.reverse_slot,word:g.service_receipt,verified:g.verified});
  }
  events.sort((a,b)=>a.rank-b.rank||a.a-b.a||a.slot-b.slot);
  let removed=0,added=0;
  for(const e of events) {
    const x=e.word&3,y=(e.word>>2)&3,base=law.native_service_kind(x,y,1);
    if(base!==1+(e.word>>4))throw Error('The archived receipt differs from the native sharp-load rule.');
    const cx=changed.get(e.a)??x,cy=changed.get(e.b)??y;
    const held=e.verified&&pairKey(e.a,e.b)===heldKey;
    if(!held&&cx===x&&cy===y)continue;
    if(held){
      if(foundSeed||e.rank!==seam.formation_rank||base!==2)throw Error('The selected birth disagrees with its recorded gateway.');
      foundSeed=true;
    }
    if(!e.verified){exterior=true;continue;}
    if(!home.has(e.b)){needsLargerWindow=true;continue;}
    const peer=home.get(e.b).service_receipts[e.back];
    if(peer!==((e.word&0xf0)|(x<<2)|y))throw Error('Native reciprocal receipts disagree.');
    const kind=held?0:law.native_service_kind(cx,cy,1);
    const after=[cx,cy].map((value,side)=>held?value:law.native_service_after(cx,cy,1,side));
    removed+=Number(base===2&&kind!==2);added+=Number(base!==2&&kind===2);
    trace.push({rank:e.rank,a:e.a,b:e.b,slot_a:e.slot,slot_b:e.back,native_receipts:[e.word,peer],
                control_incoming:[cx,cy],control_service:['withheld','quiet','strict'][kind],control_outgoing:after});
    update(e.a,after[0],law.native_service_after(x,y,1,0),e.rank);
    update(e.b,after[1],law.native_service_after(x,y,1,1),e.rank);
  }
  if(!foundSeed)throw Error('This chart does not contain the tagged native formation.');
  const final=[],examined=new Set();
  const counts=[0,0,0];let bond=0;
  for(const [station,control] of changed) {
    const own=home.get(station);
    if(!own){needsLargerWindow=true;continue;}
    const archived=own.settled_load;
    if(archived===control)throw Error('The final changed-load register disagrees with the native settlement.');
    counts[control]++;counts[archived]--;
    final.push({station,archived,withheld:control});
    for(const g of own.neighbors) {
      if(!g.enrolled||g.peer_enrolled===false)continue;
      if(!g.verified){exterior=true;continue;}
      const p=home.get(g.offset);
      if(!p){needsLargerWindow=true;continue;}
      const key=pairKey(station,g.offset);
      if(examined.has(key))continue;
      examined.add(key);
      const original=p.settled_load,alternate=changed.get(p.offset)??original;
      bond+=Number(Math.abs(archived-original)===2)-Number(Math.abs(control-alternate)===2);
    }
  }
  if(exterior)return {exterior:true};
  if(needsLargerWindow)return {clipped:true};
  if(counts[0]+counts[1]+counts[2]!==0||counts[1]+2*counts[2]!==0||added-removed!==-counts[2])
    throw Error('Settled observer counts and the signed repair-work receipt differ.');
  return {source,partner,formation_rank:seam.formation_rank,events:trace,settled_observers:final,
    readings:{changed_appointments:trace.length,added_strict:added,removed_strict:removed,
              changed_settled_observers:final.length,settled_vacancies_delta:counts[0],
              settled_singles_delta:counts[1],settled_doubles_delta:counts[2],
              bond_work_delta_half_gaps:bond,censored:0,touched_halo:Number(halo)}};
}

export async function withholdFormation(board,seam,law,{base,signal,load}={}) {
  const center=screenPoint(board,seam.source_offset);
  for(const radius of [12,24,48,96,180]) {
    signal?.throwIfAborted();
    const native=await wiringWindow({board,center,radius},{base,signal,load});
    if(native.detail!=='native')throw Error('The archive reader could not supply this native chart.');
    const result=holdInWindow(native,seam,law);
    if(result.exterior)throw Error('This controlled preparation reaches an unresolved enrolled exterior gateway. Its settlement comparison is censored.');
    if(!result.clipped)return result;
  }
  throw Error('The changed history exceeded the browser chart budget before settlement could be verified.');
}
