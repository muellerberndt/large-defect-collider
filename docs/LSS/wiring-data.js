import {verifiedChartManifest,reach} from './discovery-source.js';
import {sha256} from './digest.js';
// Native slot order, service decisions and receipt words come from the archived
// station. Screen chart arithmetic only reconstructs an address for the cell.
const DEFAULT = new URL('./data/native-wiring/', import.meta.url);
const manifests = new Map();
const tiles = new Map();

function folder(base) {
  if (!base) return DEFAULT;
  const url = new URL(base, globalThis.location?.href || import.meta.url);
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url;
}

export function stationAt(depth, x, y) {
  // Pull a centroid through the inverse of each ordered native child map.
  let total = 3 * 2 ** depth, a = x, b = y, c = total - x - y, offset = 0;
  if (![a,b,c].every(Number.isInteger) || Math.min(a,b,c) <= 0 ||
      a % 3 === 0 || a % 3 !== b % 3 || a % 3 !== c % 3) return null;
  for (let i=0;i<depth;i++) {
    total /= 2;
    let digit;
    if (a>total) { digit=0; a-=total; }
    else if (b>total) { digit=1; [a,b,c]=[b-total,c,a]; }
    else if (c>total) { digit=2; [a,b,c]=[c-total,a,b]; }
    else { digit=3; [a,b,c]=[total-c,total-a,total-b]; }
    offset = offset*4 + digit;
  }
  return a===1 && b===1 && c===1 ? offset : null;
}

async function getManifest(root, signal, load) {
  const address = new URL('manifest.json', root).href;
  if (manifests.has(address)) return manifests.get(address);
  const resp = await reach(address,{signal},load);
  if (!resp.ok) throw new Error('Native wiring manifest unavailable (HTTP '+resp.status+').');
  const manifest = await verifiedChartManifest(address,resp,'native_wiring',load);
  if (!((manifest.version === 1 && manifest.bytes_per_cell === 9) ||
        (manifest.version === 2 && manifest.bytes_per_cell === 24 && manifest.pack?.name === 'tiles.bin'))) {
    throw new Error('Unrecognized native wiring release.');
  }
  manifests.set(address,manifest);
  return manifest;
}

async function loadTile(root,board,spec,byteLength,signal,load) {
  const offset=spec[5], packed=offset!=null;
  const url=new URL(packed?spec[0]:board+'/'+spec[0],root).href;
  const token=packed?url+'#'+offset:url;
  if (tiles.has(token)) {
    const found=tiles.get(token);
    tiles.delete(token); tiles.set(token,found);
    return found;
  }
  const last=offset+spec[2]-1;
  const resp=await reach(url,{signal, ...(packed?{headers:{Range:'bytes='+offset+'-'+last}}:{})},load);
  if (!resp.ok) throw new Error('Native wiring tile unavailable (HTTP '+resp.status+').');
  if (packed && (resp.status!==206 || !resp.headers.get('Content-Range')?.startsWith('bytes '+offset+'-'+last+'/'))) {
    throw new Error('Native wiring pack returned the wrong range.');
  }
  let raw=new Uint8Array(await resp.arrayBuffer());
  if(packed&&raw.length!==spec[2])throw new Error('Incomplete native wiring range.');
  const compressed=raw[0]===31 && raw[1]===139;
  {
    const digest=await sha256(raw);
    const hex=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
    if (hex!==spec[compressed?3:4]) throw new Error('Native wiring tile digest differs from the release.');
  }
  if (compressed) {
    const stream=new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'));
    raw=new Uint8Array(await new Response(stream).arrayBuffer());
  }
  if (raw.length!==byteLength) throw new Error('Incomplete native wiring tile.');
  signal?.throwIfAborted();
  tiles.set(token,raw);
  if (tiles.size>80) tiles.delete(tiles.keys().next().value);
  return raw;
}

function limits(query, denominator) {
  const center=query.center || query;
  const x=Number(center.x), y=Number(center.y), radius=Number(query.radius ?? 24);
  if (![x,y,radius].every(Number.isFinite) || radius<1 || radius>240)
    throw new Error('Invalid native screen window.');
  const bounds=query.bounds || {min_x:x-radius,max_x:x+radius,min_y:y-radius,max_y:y+radius};
  if (![bounds.min_x,bounds.min_y,bounds.max_x,bounds.max_y].every(Number.isFinite) ||
      bounds.max_x<bounds.min_x || bounds.max_y<bounds.min_y) throw new Error('Invalid screen bounds.');
  return {center:{x,y,z:denominator-x-y},radius,bounds:{
    min_x:Math.max(0,Math.floor(bounds.min_x)), max_x:Math.min(denominator,Math.ceil(bounds.max_x)),
    min_y:Math.max(0,Math.floor(bounds.min_y)), max_y:Math.min(denominator,Math.ceil(bounds.max_y))}};
}

function neighborCoords(node,dir) {
  const sign=node.x%3===1 ? 1 : -1;
  return {x:node.x + (dir===1?-2:1)*sign, y:node.y + (dir===2?-2:1)*sign};
}

export async function wiringWindow(query, {base,signal,load=fetch}={}) {
  const board=query.board || 'l202', root=folder(base), manifest=await getManifest(root,signal,load);
  if (!Object.hasOwn(manifest.boards,board)) throw new Error('Unknown native wiring board.');
  const meta=manifest.boards[board], depth=meta.depth, denominator=meta.denominator;
  const {center,radius,bounds}=limits(query,denominator);
  const {min_x:x0,max_x:x1,min_y:y0,max_y:y1}=bounds;
  const budget=Math.max(0,x1-x0+1)*Math.max(0,y1-y0+1)*2/9;
  const shell=2, width=manifest.tile_width, side=manifest.cells_per_side, cells=2*side*side;
  const ids=new Map();
  const nodes=[], edges=[];
  const summary={core_nodes:0,halo_nodes:0,verified_edges:0,mutual_edges:0,clipped_half_edges:0,
                 unobserved_exterior_slots:0};
  const output={board,center,radius,bounds,detail:'native',nodes,edges,summary,tile_count:0};
  if (budget>60000) return {...output,detail:'zoom_in',estimated_max_nodes:Math.ceil(budget)};
  const requests=[];
  for (let tx=Math.floor((x0-shell)/width); tx<=Math.floor((x1+shell)/width); tx++) {
    for (let ty=Math.floor((y0-shell)/width); ty<=Math.floor((y1+shell)/width); ty++) {
      const spec=meta.tiles[tx+','+ty];
      if (spec) requests.push(loadTile(root,board,spec,manifest.bytes_per_cell*cells,signal,load)
                               .then(bytes=>({tx,ty,bytes})));
    }
  }
  output.tile_count=requests.length;
  for (const {tx,ty,bytes} of await Promise.all(requests)) {
    const minX=Math.max(0,Math.floor((x0-shell-tx*width)/3));
    const maxX=Math.min(side-1,Math.floor((x1+shell-tx*width)/3));
    const minY=Math.max(0,Math.floor((y0-shell-ty*width)/3));
    const maxY=Math.min(side-1,Math.floor((y1+shell-ty*width)/3));
    for (let vy=minY;vy<=maxY;vy++) for (let vx=minX;vx<=maxX;vx++) for (let parity=0;parity<2;parity++) {
      const k=2*(vy*side+vx)+parity, flags=bytes[k];
      if (!(flags&128)) continue;
      const x=tx*width+3*vx+parity+1, y=ty*width+3*vy+parity+1, z=denominator-x-y;
      if (x<x0-shell || x>x1+shell || y<y0-shell || y>y1+shell) continue;
      const offset=stationAt(depth,x,y);
      if (offset==null) throw new Error('Stored station lies outside the native ancestor chart.');
      const visible=x>=x0 && x<=x1 && y>=y0 && y<=y1;
      const node={offset,x,y,z,coverage:flags&64?'core':'halo',enrollment_mask:flags&7,native_flags:flags,
                  initial_load:bytes[cells+k]&3,settled_load:bytes[cells+k]>>2,
                  slot_directions:bytes[2*cells+k],service_ranks:[],service_receipts:[],neighbors:[],visible};
      if(manifest.version===2){
        const signed=new Int8Array(bytes.buffer,bytes.byteOffset,bytes.length);
        node.electric=Array.from({length:8},(_,i)=>signed[(9+i)*cells+k]);
        node.mouths=Array.from({length:3},(_,i)=>bytes[(17+i)*cells+k]);
        node.archiveRow=Array.from({length:4},(_,i)=>bytes[(20+i)*cells+k]*256**i).reduce((a,b)=>a+b);
        node.address=(BigInt(manifest.key_offset_base)+BigInt(offset)).toString();
        node.run=manifest.run;
        if(node.electric.slice(0,3).reduce((a,b)=>a+(b===-128?0:b),0)!==node.electric[6]-node.electric[5]){
          throw new Error('Charge and the native seam readings disagree.');
        }
      }
      for(let s=0;s<3;s++) {
        const rank=bytes[(3+s)*cells+k], code=bytes[(6+s)*cells+k];
        node.service_ranks.push(rank===255||rank===0 ? null : rank);
        node.service_receipts.push(code===255?null:code);
      }
      ids.set(x*262144+y,node);
      if (visible) {
        nodes.push(node);
        summary[node.coverage==='core'?'core_nodes':'halo_nodes']++;
      }
    }
  }
  for (const node of nodes) {
    for(let slot=0;slot<3;slot++) {
      const dir=(node.slot_directions >>> (2*slot)) & 3;
      const enrolled=Boolean((node.enrollment_mask>>>slot)&1);
      const common={slot,enrolled,service_rank:node.service_ranks[slot],service_receipt:node.service_receipts[slot]};
      if (dir===3) {
        summary.unobserved_exterior_slots++;
        node.neighbors.push({...common, offset:meta.exterior_offsets[String(3*node.offset+slot)]??null,
                            reverse_slot:null, verified:false, peer_enrolled:null,coverage:'outside', x:null,y:null,z:null});
        continue;
      }
      const {x,y}=neighborCoords(node,dir);
      const peer=ids.get(x*262144+y);
      if (!peer) throw new Error('Native gateway is missing its corroborating station.');
      const back=[0,1,2].find(s=> ((peer.slot_directions>>>(s*2))&3)===dir);
      if (back==null) throw new Error('Native gateway lacks its reciprocal slot.');
      if(node.electric && (node.electric[slot]===-128 ? peer.electric[back]!==-128 : peer.electric[back]!==-node.electric[slot])){
        throw new Error('Facing observers disagree on the electric transfer.');
      }
      const peerEnrolled=Boolean((peer.enrollment_mask>>>back)&1);
      node.neighbors.push({...common, offset:peer.offset,reverse_slot:back,verified:true,peer_enrolled:peerEnrolled,
                           coverage:peer.coverage,x,y,z:peer.z});
      if (!peer.visible) {summary.clipped_half_edges++;continue;}
      if (peer.offset<=node.offset) continue;
      edges.push({a:node.offset,b:peer.offset,slot_a:slot,slot_b:back,enrolled_a:enrolled,enrolled_b:peerEnrolled,
                  mutual:enrolled && peerEnrolled,coverage_a:node.coverage,coverage_b:peer.coverage,
                  service_rank:node.service_ranks[slot],receipt_a:node.service_receipts[slot],
                  receipt_b:peer.service_receipts[back]});
      if(enrolled && peerEnrolled) summary.mutual_edges++;
    }
  }
  summary.verified_edges=edges.length;
  return output;
}
