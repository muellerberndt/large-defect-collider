// Extract complete graph-distance rings on the measured archive, in the browser or Node.
import {replayWindow,screenPoint} from './replay-data.js';
import {wiringWindow} from './wiring-data.js';
import {nativeOffset,placeSlice} from './sphere-geometry.js';
import {fullNativeKey,wholeSpherePorts,placeWholeSphere} from './whole-sphere.js';
import {registeredCuts,discoveryAssets} from './discovery-source.js';
export {fullSphereAddress} from './whole-sphere.js';

const assets=new URL('./data/',import.meta.url);
const defaults={l13:1719147,l202:4293383343};
export const sliceLimits={maximumNodes:65536,defaultNodes:4096,maximumRadius:3000};
function integer(value,lo,hi,label) {
  if (!/^\d+$/.test(String(value))) throw new Error('Invalid '+label+'.');
  const n=Number(value);
  if(!Number.isSafeInteger(n)||n<lo||n>hi)throw new Error(label+' must be between '+lo+' and '+hi+'.');
  return n;
}
function folder(base) {
  const url=new URL(base??assets,globalThis.location?.href||import.meta.url);
  if(!url.pathname.endsWith('/')) url.pathname+='/';
  return url;
}

function cycleFor(nodes,center,preferred) {
  const byId=new Map(nodes.map(n=>[n.offset,n]));
  const origin=byId.get(center), ports=origin.neighbors.filter(p=>byId.has(p.offset)).sort((a,b)=>a.slot-b.slot);
  if(preferred!=null)ports.sort((a,b)=>Number(b.offset===preferred)-Number(a.offset===preferred));
  // Take a path between two neighbors avoiding the origin. Ordered BFS makes
  // the smallest eligible cycle deterministic even around five-valent corners.
  for(const first of ports) {
    const targets=new Set(ports.filter(p=>p!==first).map(p=>p.offset));
    const parent=new Map([[first.offset,null]]),queue=[first.offset];
    for(let i=0;i<queue.length;i++){
      const at=queue[i];
      if(targets.has(at)){
        const interior=[];let p=at;
        while(p!=null){interior.push(p);p=parent.get(p);}
        return [center,...interior.reverse(),center];
      }
      for(const p of byId.get(at).neighbors){
        if(!p.verified||p.offset===center||parent.has(p.offset)||!byId.has(p.offset))continue;
        parent.set(p.offset,at);queue.push(p.offset);
      }
    }
  }
  return [];
}

export async function generateNativeSlice(query={}, {signal,base}={}) {
  const board=query.board||'l202',root=query.run?folder(discoveryAssets(board,base,query.run)):folder(base);
  if(query.run!=null && (board!=='l202'||(!registeredCuts.includes(query.run) && !(base && /^level202-r[1-9]\d*$/.test(query.run)))))throw new Error('Unknown defect discovery run.');
  if(!Object.hasOwn(defaults,board))throw new Error('Choose Level 13 or Level 202.');
  const requested=integer(query.radius??8,0,sliceLimits.maximumRadius,'Graph radius');
  const budget=integer(query.budget??sliceLimits.defaultNodes,1,sliceLimits.maximumNodes,'Station budget');
  if (query.mode==='geometry') return generateWhole(board,query.address,requested,budget,signal);
  if(query.mode!=null&&query.mode!=='archive')throw new Error('Choose archive or whole-sphere geometry mode.');
  if(query.station_offset!=null&&query.component_id!=null)throw new Error('Choose a station or a formation as the center.');
  let center, selected=null;
  if(query.station_offset!=null) center=nativeOffset(board,query.station_offset);
  else {
    const id=query.component_id??(query.run?null:defaults[board]);
    const local=await replayWindow({board,component_id:id,radius:3,limit:1},{signal,base:new URL('screen-replay/',root)});
    const footprint=local.rows[0];
    if(!footprint||id!=null&&footprint.component_id!==Number(id))throw new Error('No matching footprint on this board.');
    const seam=footprint.seams.find(s=>s.disposition==='third_in_core')??footprint.seams[0];
    selected={component_id:footprint.component_id,source_offset:seam.source.offset,partner_offset:seam.partner.offset,
              receiver_offset:seam.receiver?.offset??null,formation_rank:seam.formation_rank,
              bond_work_half_gaps:seam.bond_work_half_gaps,disposition:seam.disposition};
    center=selected.source_offset;
  }
  const point=screenPoint(board,center),known=new Map(),loaded=new Set();
  // Each fetch materializes 48x48 chart units at most. Batch frontier blocks
  // independently, retain only the currently selected slice's decoder cache.
  const blockWidth=48,baseWire=new URL('native-wiring/',root);
  async function materialize(pending) {
    const wanted=new Map();
    for(const p of pending) {
      const bx=Math.floor(p.x/blockWidth),by=Math.floor(p.y/blockWidth),key=bx+','+by;
      if(!loaded.has(key)) wanted.set(key,[bx,by]);
    }
    const blocks=[...wanted];
    for(let i=0;i<blocks.length;i+=6){
      signal?.throwIfAborted();
      await Promise.all(blocks.slice(i,i+6).map(async([key,[bx,by]])=>{
        const x=bx*blockWidth,y=by*blockWidth;
        const wire=await wiringWindow({board,x:x+24,y:y+24,radius:24,bounds:{
          min_x:x,max_x:x+blockWidth-1,min_y:y,max_y:y+blockWidth-1}},{signal,base:baseWire});
        for(const node of wire.nodes)known.set(node.offset,node);
        loaded.add(key);
      }));
    }
  }
  await materialize([point]);
  if(!known.has(center))throw new Error('This station is outside the archived coverage.');
  if(query.run){
    const owner=known.get(center);
    if(owner.run!==query.run || owner.coverage!=='core')throw new Error('Station outside this discovery run’s reporting core.');
    if(query.storage_row!=null && String(owner.archiveRow)!==String(query.storage_row))throw new Error('Station and storage row identify different owners.');
    if(query.partner!=null && !owner.neighbors.some(p=>p.offset===nativeOffset(board,query.partner)))throw new Error('Partner is not a facing native observer.');
  }
  let frontier=[center],completed=0,stop='requested_radius',firstMissing=null,nextRingNodes=null;
  const distance=new Map([[center,0]]);
  for(let hop=1;hop<=requested;hop++){
    signal?.throwIfAborted();
    const next=new Map();
    for(const key of frontier) for(const peer of known.get(key).neighbors) {
      if(!peer.verified){if(firstMissing==null)firstMissing=hop;continue;}
      if(!distance.has(peer.offset))next.set(peer.offset,peer);
    }
    if(distance.size+next.size>budget){stop='station_budget';nextRingNodes=next.size;break;}
    if(!next.size){stop='archive_boundary';break;}
    await materialize(next.values());
    for(const k of next.keys()){
      if(!known.has(k))throw new Error('A verified gateway leads outside the supplied graph data.');
      distance.set(k,hop);
    }
    frontier=[...next.keys()];
    completed=hop;
  }
  if(stop==='requested_radius'&&firstMissing!=null)stop='archive_boundary';
  const nodes=[],edges=[],boundary=[];
  let core=0,halo=0,unknown=0,rangeCuts=0;
  for(const [offset,ring] of [...distance].sort((a,b)=>a[0]-b[0])){
    const n=known.get(offset);
    nodes.push({...n,ring});
    if(n.coverage==='core')core++;else halo++;
    let border=false;
    for(const port of n.neighbors){
      if(!port.verified){unknown++;border=true;continue;}
      if(!distance.has(port.offset)){rangeCuts++;border=true;continue;}
      if(offset<port.offset)edges.push([offset,port.offset]);
    }
    if(border)boundary.push(offset);
  }
  const closed=cycleFor(nodes,center,selected?.partner_offset);
  const geometry=placeSlice(board,center,nodes);
  // complete_radius is guaranteed on the native graph. generated_radius counts
  // available BFS rings, which can be clipped by the external archive edge.
  const completeRadius=firstMissing==null?completed:Math.min(completed,firstMissing-1);
  return {board,mode:'archive',center,nodes,edges,path:closed,selected_formation:selected,
          reference:board+' station '+center+(selected?' from footprint '+selected.component_id:''),
          requested_radius:requested,completed_radius:completeRadius,generated_radius:completed,
          stop_reason:stop,budget,unused_budget:budget-nodes.length,next_ring_nodes:nextRingNodes,boundary,geometry,
          route_status:closed.length?'closed_native_cycle':'no_closed_cycle_at_center',
          coverage:{core_nodes:core,halo_nodes:halo,open_ports:unknown,cut_ports:rangeCuts,
                    complete_ball:completeRadius===requested,first_missing_ring:firstMissing}};
}

function generateWhole(board,addr,requested,budget,signal) {
  const center=fullNativeKey(board,addr).toString(),distance=new Map([[center,0]]),known=new Map();
  let frontier=[center],completed=0,stop='requested_radius',nextRingNodes=null;
  const fill=(key,ring)=>{
    if(!known.has(key)) known.set(key,{offset:key,address:key,x:null,y:null,z:null,ring,coverage:'geometry',
      initial_load:null,settled_load:null,enrollment_mask:null,neighbors:wholeSpherePorts(board,key)});
    return known.get(key);
  };
  for(let ring=1;ring<=requested;ring++){
    signal?.throwIfAborted();
    const next=new Set();
    for(const key of frontier) for(const p of fill(key,ring-1).neighbors) {
      if(!distance.has(p.offset))next.add(p.offset);
    }
    if(distance.size+next.size>budget){stop='station_budget';nextRingNodes=next.size;break;}
    if(!next.size)break;
    for(const k of next)distance.set(k,ring);
    frontier=[...next];completed=ring;
  }
  const nodes=[],edges=[],boundary=[];let clipped=0;
  const compare=(a,b)=>a.length-b.length||(a<b?-1:a>b?1:0);
  for(const k of [...distance.keys()].sort(compare)){
    const node=fill(k,distance.get(k));nodes.push(node);let border=false;
    for(const p of node.neighbors) {
      if(!distance.has(p.offset)){clipped++;border=true;continue;}
      if(compare(k,p.offset)>=0)continue;
      const back=fill(p.offset,distance.get(p.offset)).neighbors[p.reverse_slot];
      if(!back||back.offset!==k||back.reverse_slot!==p.slot)throw new Error('Non-reciprocal carrier topology.');
      edges.push([k,p.offset]);
    }
    if(border)boundary.push(k);
  }
  const path=cycleFor(nodes,center,null),geometry=placeWholeSphere(board,center,nodes);
  return {board,mode:'geometry',center,nodes,edges,path,reference:board+' complete carrier, face '+center,
    selected_formation:null,requested_radius:requested,completed_radius:completed,generated_radius:completed,
    stop_reason:stop,budget,unused_budget:budget-nodes.length,next_ring_nodes:nextRingNodes,boundary,geometry,
    route_status:path.length?'closed_native_cycle':'no_closed_cycle_at_center',
    coverage:{core_nodes:0,halo_nodes:0,geometry_nodes:nodes.length,open_ports:0,cut_ports:clipped,
              complete_ball:completed===requested,first_missing_ring:null}};
}
