// Wider instrument context has the same central observer and native coordinate
// frame as the booked experiment. Loading it cannot enlarge the spatial aperture.
import {generateNativeSlice} from './native-slice.js';
import {loadMaterialPortChart} from './material-ports.js';
import {screenPoint} from './replay-data.js';
import {sha256} from './digest.js';
const manifestPin='bffee74965406405b271d85405a950a0387c9df0a5f18ebac5b236bc790c3363';
const defaultData=new URL('data/',import.meta.url);
const countMax=16381;
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
function normalHeight(x,y,unit) {
  const q=x*x+y*y;
  return -unit*q/(1+Math.sqrt(Math.max(0,1-unit*unit*q)));
}
async function bytes(url,pin,signal) {
  const response=await fetch(url,{signal});
  if(!response.ok)throw Error('Could not load native context '+url.pathname+' ('+response.status+').');
  let blob=new Uint8Array(await response.arrayBuffer());
  if(blob[0]===31 && blob[1]===139) {
    blob=new Uint8Array(await new Response(new Blob([blob]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  }
  const actual=Array.from(new Uint8Array(await sha256(blob)),v=>v.toString(16).padStart(2,'0')).join('');
  if(actual!==pin)throw Error('The wider screen recording differs from the registered bytes.');
  signal?.throwIfAborted();
  return blob;
}
function unpack(raw,entry,board) {
  const data=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
  const n=data.getUint32(4,true),m=data.getUint32(8,true);
  if(data.getUint32(0)!==0x4c444331 || n!==entry.cells || m!==entry.gateways || data.getUint32(12,true)!==entry.center ||
      raw.length!==16+26*n+9*m)throw Error('Incomplete or mismatched native cut.');
  const geometry=entry.geometry, scale=geometry.local_scale, cells=[],gates=[],adjacency=Array.from({length:n},()=>[]),byOffset=new Map();
  let at=16;
  for(let i=0;i<n;i++) {
    const offset=data.getUint32(at,true),ring=data.getUint16(at+4,true),mouth=data.getUint16(at+6,true),load=data.getUint8(at+8);
    const u=data.getFloat64(at+10,true),v=data.getFloat64(at+18,true),w=normalHeight(u,v,scale);
    const world=board==='l202' ? geometry.world_anchor :
      geometry.world_anchor.map((x,j)=>x*(1+w*scale)+scale*(u*geometry.basis_x[j]+v*geometry.basis_y[j]));
    cells.push({offset,ring,mouths:[mouth&15,(mouth>>4)&15,mouth>>8],initial_load:load&3,settled_load:load>>2,
      coverage:data.getUint8(at+9)?'core':'halo',tangent:[u,v,w],world});
    byOffset.set(offset,i);at+=26;
  }
  for(let i=0;i<m;i++) {
    const left=data.getUint16(at,true),right=data.getUint16(at+2,true),slots=data.getUint8(at+4),sa=slots&3,sb=slots>>2;
    const rank=data.getUint16(at+5,true)||null,wa=data.getUint8(at+7),wb=data.getUint8(at+8);
    const a=cells[left],b=cells[right];
    const rec=wa===255||wb===255?null:[wa,wb];
    gates.push({a:a.offset,b:b.offset,slot_a:sa,slot_b:sb,port_a:a.mouths[sa],port_b:b.mouths[sb],
      rank,receipts:rec,strict:rank!=null && wa>>4===1});
    adjacency[left].push(right);adjacency[right].push(left);at+=9;
  }
  return {cells,gates,adjacency,byOffset};
}
function centralSelection(whole,entry,scene,target) {
  const start=whole.byOffset.get(scene.center);
  if(start==null)return null;
  const rings=new Map([[start,0]]);
  let frontier=[start],ring=0,clipped=false;
  while(rings.size<target && frontier.length) {
    ring++;
    const next=[];
    for(const i of frontier) {
      if(whole.adjacency[i].length!==3)clipped=true;
      for(const j of whole.adjacency[i])if(!rings.has(j)) {
        rings.set(j,ring);next.push(j);
      }
    }
    frontier=next;
  }
  const home=whole.cells[start],source=entry.geometry,frame=scene.geometry;
  const original=[source.basis_x,source.basis_y,source.world_anchor],destination=[frame.basis_x,frame.basis_y,frame.world_anchor];
  const factor=source.local_scale/frame.local_scale;
  const map=destination.map(axis=>original.map(v=>factor*dot(axis,v)));
  const cells=[...rings].map(([i,hops])=>{
    const n=whole.cells[i],delta=n.tangent.map((v,j)=>v-home.tangent[j]);
    const u=dot(delta,map[0]),v=dot(delta,map[1]);
    return {...n,ring:hops,tangent:[u,v,normalHeight(u,v,frame.local_scale)]};
  });
  const selected=new Set(cells.map(n=>n.offset));
  const gateways=whole.gates.filter(e=>selected.has(e.a)&&selected.has(e.b));
  return {board:scene.board,center:scene.center,cells,gateways,geometry:frame,radius:ring,
    clipped:clipped || cells.length<target,scope:'Registered native material cut',source:'player-context/'+entry.file};
}
const nearCentral=(board,center,entry)=>{
  if(board==='l13')return center<32768 || center>=4**10;
  const a=screenPoint(board,center),b=screenPoint(board,entry.center);
  return Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))<=82;
};
async function measuredCut(scene,target,base,signal) {
  if(scene.board==='l13'&&scene.center>=4**10)return null;
  const radius=Math.ceil(Math.sqrt(target/1.5))+15;
  const patch=await generateNativeSlice({board:scene.board,station_offset:scene.center,radius,
    budget:Math.min(65536,Math.ceil(target*1.11)+256)},{base,signal});
  const chart=await loadMaterialPortChart(scene.board,{base,signal});
  const nodes=[...patch.nodes].sort((a,b)=>a.ring-b.ring),end=nodes[Math.min(target,nodes.length)-1].ring;
  const source=patch.geometry,geo=scene.geometry,ratio=source.local_scale/geo.local_scale;
  const axes=[source.basis_x,source.basis_y,source.world_anchor];
  const projection=[geo.basis_x,geo.basis_y].map(v=>axes.map(axis=>ratio*dot(v,axis)));
  const native=nodes.filter(n=>n.ring<=end),byOffset=new Map(native.map(n=>[n.offset,n])),gateways=[];
  const cells=native.map(n=>{
    const u=dot(n.tangent,projection[0]),v=dot(n.tangent,projection[1]);
    n.mouths=chart(n);
    if(!n.mouths)throw Error('Native context has an unmeasured material mouth.');
    return {offset:n.offset,ring:n.ring,mouths:n.mouths,initial_load:n.initial_load,settled_load:n.settled_load,
      coverage:n.coverage,tangent:[u,v,normalHeight(u,v,geo.local_scale)],world:n.world};
  });
  for(const a of native)for(const p of a.neighbors) {
    const b=byOffset.get(p.offset);
    if(!b||!p.verified||a.offset>=b.offset)continue;
    const q=b.neighbors[p.reverse_slot];
    if(!q.verified||q.offset!==a.offset||q.reverse_slot!==p.slot||p.service_rank!==q.service_rank)
      throw Error('Wide native gateway observations disagree.');
    const rank=p.service_rank,wa=p.service_receipt,wb=q.service_receipt;
    if(rank!=null && (!p.enrolled||!q.enrolled||wa==null||wb==null||((wa&240)|(wa&3)<<2|(wa>>2&3))!==wb))
      throw Error('Wide native service words disagree.');
    gateways.push({a:a.offset,b:b.offset,port_a:a.mouths[p.slot],port_b:b.mouths[p.reverse_slot],
      slot_a:p.slot,slot_b:p.reverse_slot,rank,receipts:wa==null||wb==null?null:[wa,wb],strict:rank!=null&&wa>>4===1});
  }
  return {board:scene.board,center:scene.center,geometry:geo,cells,gateways,radius:end,
    clipped:patch.completed_radius<end || cells.length<target,scope:'Certified archive coverage',source:'native-wiring/'};
}

export async function readScreenContext(scene,{base,targetCells,signal}) {
  const directory=new URL('player-context/',base);
  const manifest=JSON.parse(new TextDecoder().decode(await bytes(new URL('manifest.json',directory),manifestPin,signal)));
  const entry=manifest.boards[scene.board];
  if(!entry)throw Error('Unknown native level.');
  let partial;
  if(nearCentral(scene.board,scene.center,entry)) {
    const stream=await bytes(new URL(entry.file,directory),entry.sha256,signal);
    const graph=unpack(stream,entry,scene.board);
    partial=centralSelection(graph,entry,scene,targetCells);
    if(partial&&!partial.clipped)return partial;
  }
  const measured=await measuredCut(scene,targetCells,base,signal);
  if(partial && (!measured || partial.cells.length>=measured.cells.length))return partial;
  return measured;
}
function checkOverlay(scene,context) {
  if(!context)return null;
  const known=new Map(context.cells.map(c=>[c.offset,c]));
  if(!known.has(scene.center))throw Error('Native wide view lost its replay observer.');
  for(const local of scene.cells) {
    const wider=known.get(local.offset);
    if(!wider)continue;
    if(local.mouths?.some((v,i)=>v!==wider.mouths[i]) ||
       (local.initial_load!=null && local.initial_load!==wider.initial_load) ||
       Math.hypot(...local.tangent.map((v,i)=>v-wider.tangent[i]))>5e-6)
      throw Error('The wider cut disagrees with the booked screen geometry or material readings.');
  }
  return context;
}
function threaded(scene,options,signal) {
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./player-context-worker.js',import.meta.url),{type:'module'});
    const finish=()=>{signal?.removeEventListener('abort',cancel);worker.terminate();};
    const cancel=()=>{finish();reject(signal.reason || new DOMException('Aborted','AbortError'));};
    worker.onmessage=({data})=>{finish();if(data.error)reject(Error(data.error));else resolve(data.context);};
    worker.onerror=event=>{finish();reject(Error(event.message||'The native context reader failed.'));};
    signal?.addEventListener('abort',cancel,{once:true});
    if(signal?.aborted){cancel();return;}
    worker.postMessage({scene,options});
  });
}

// Keep one finished visual neighborhood per level. Never reuse an experiment's
// active marks or observer records. An aborted acquisition is never cached.
const cached=new Map();
export async function loadScreenContext(scene,{base=defaultData,signal,targetCells,zoom}={}) {
  signal?.throwIfAborted();
  const target=Number(targetCells??(zoom>=100?zoom:10000));
  if(!Number.isInteger(target)||target<1||target>countMax)throw Error('Choose a native context of 1 to '+countMax+' observers.');
  const folder=new URL(base,import.meta.url);if(!folder.pathname.endsWith('/'))folder.pathname+='/';
  const spec={board:scene.board,center:scene.center,geometry:scene.geometry};
  const options={base:folder.href,targetCells:target};
  const key=JSON.stringify([scene.center,scene.geometry.basis_x,scene.geometry.local_scale,options]);
  const previous=cached.get(scene.board);
  if(previous?.key===key)return checkOverlay(scene,previous.context);
  const context=typeof Worker==='function'? await threaded(spec,options,signal) : await readScreenContext(spec,{...options,signal});
  signal?.throwIfAborted();
  checkOverlay(scene,context);
  cached.set(scene.board,{key,context});
  return context;
}
