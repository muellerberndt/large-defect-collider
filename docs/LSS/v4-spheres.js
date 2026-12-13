// Complete spheres of the v4 campaign 20261213-v4-r13952-01, settled again from their seed.
//
// v4 keeps the primary repair and the versioned home journal of v3. A complete sphere is therefore settled by the
// shared native settlement (native-settlement.js), and observer 0's journal is the first receipt of every origin
// over the mutually enrolled gateways. The two digests below restate what the v4 archive holds, so a page can
// require that its own settlement equals the recorded run:
//   primary  per owner: home load, settled load, the three gateway words, their three ranks (little endian)
//   journal  per owner: observer 0's first receipt as version << 4 | home load << 2 | ingress slot, or 65535
//            where the report never arrives. Slot 3 is observer 0's own home record.
// science/reciprocal_seam_v4/player.py writes the same digests from the archived arrays.
import {nativeRegion,settle} from './native-settlement.js';
import {refinedFace} from './sphere-geometry.js';
import {sha256} from './digest.js';

export const NEVER=65535;
const hex=bytes=>Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');

export function settleSphere(level,seed){
  if(!Number.isInteger(level)||level<1||level>8)throw Error('Settle a complete sphere of level 1 to 8.');
  const region=nativeRegion({level,seed}),settled=settle(region);
  return {level,seed,owners:region.owners,peers:region.peers,back:region.back,...settled};
}

// Observer 0's journal: the version at which each origin's home report first arrives, its home load and the
// lowest ingress slot that carries it. A report crosses one mutually enrolled gateway per version.
export function observerJournal(sphere,observer=0){
  const {owners:n,peers,back,offered,home}=sphere;
  const version=new Int32Array(n).fill(-1),slot=new Uint8Array(n),queue=new Int32Array(n);
  version[observer]=0;slot[observer]=3;queue[0]=observer;
  let head=0,tail=1;
  while(head<tail){
    const a=queue[head++];
    for(let s=0;s<3;s++){
      const b=peers[3*a+s];
      if(b<0||!(offered[a]>>s&1)||!(offered[b]>>back[3*a+s]&1))continue;
      const via=a===observer?s:slot[a];
      if(version[b]<0){version[b]=version[a]+1;slot[b]=via;queue[tail++]=b;}
      else if(version[b]===version[a]+1&&via<slot[b])slot[b]=via;
    }
  }
  const words=new Uint16Array(n).fill(NEVER);
  let last=0;
  for(let i=0;i<tail;i++){const o=queue[i];words[o]=version[o]<<4|home[o]<<2|slot[o];if(version[o]>last)last=version[o];}
  return {words,origins:tail,last,order:queue.subarray(0,tail),version};
}

// The number of new reports per version of observer 0's journal and home load: counts[3*version+load].
export function journalCounts(sphere,journal){
  const counts=new Uint32Array(3*(journal.last+1));
  for(const o of journal.order)counts[3*journal.version[o]+sphere.home[o]]++;
  return counts;
}

// The counts in bins of `width` versions, in the shape of the journal record of a slice.
export function journalBins(counts,last,width=32){
  const bins=[];
  for(let first=0;first<=last;first+=width){
    const end=Math.min(last,first+width-1),loads=[0,0,0];
    for(let v=first;v<=end;v++)for(let k=0;k<3;k++)loads[k]+=counts[3*v+k];
    bins.push({first_version:first,last_version:end,count:loads[0]+loads[1]+loads[2],loads});
  }
  return bins;
}

export async function sphereDigests(sphere,journal){
  const n=sphere.owners,primary=new Uint8Array(11*n),words=new Uint8Array(2*n),view=new DataView(words.buffer);
  for(let i=0;i<n;i++){
    const row=primary.subarray(11*i,11*i+11);
    row[0]=sphere.home[i];row[1]=sphere.load[i];
    for(let s=0;s<3;s++){row[2+s]=sphere.words[3*i+s];row[5+2*s]=sphere.ranks[3*i+s]&255;row[6+2*s]=sphere.ranks[3*i+s]>>8;}
    view.setUint16(2*i,journal.words[i],true);
  }
  return {primary:hex(await sha256(primary)),journal:hex(await sha256(words))};
}

// The cell of owner `key` on the complete sphere of this level, from the native subdivision.
function corners(level,key){
  const digits=[];let rest=key;
  for(let i=0;i<level;i++){digits.unshift(rest%4);rest=Math.floor(rest/4);}
  return refinedFace(rest,digits);
}
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

// Screen positions in the frame of whole-sphere.js: the centre's cell at the origin, one unit a third of its
// AB chord, and the third axis along the centre's outward direction, so the far side of the sphere stays behind.
export function placeSphere(level,center,cells){
  const origin=corners(level,center),anchor=unit(add(add(origin[0],origin[1]),origin[2]));
  const ab=sub(origin[1],origin[0]),scale=Math.hypot(...ab)/3;
  const x=unit(sub(ab,anchor.map(v=>v*dot(ab,anchor)))),y=cross(anchor,x);
  for(const cell of cells){
    const c=corners(level,cell.offset),t=unit(add(add(c[0],c[1]),c[2])),d=sub(t,anchor).map(v=>v/scale);
    cell.world=t;cell.tangent=[dot(d,x),dot(d,y),dot(d,anchor)];
  }
  return {world_anchor:anchor,basis_x:x,basis_y:y,local_scale:scale,chart_mode:'unit_sphere',
    position_scope:'Native outward icosahedron with normalized edge-midpoint subdivision.'};
}

// A camera in the shape that player-camera.js decodes, for the owners `keys` of a settled sphere. `mouths` and
// `readings` give each owner's three material ports and three gateway readings, in the order of `keys`.
export function sphereCamera(sphere,journal,{keys,mouths,readings,center=0}){
  const inside=new Map(keys.map((key,i)=>[key,i])),cells=[],gateways=[];
  keys.forEach((o,i)=>{
    const neighbors=[0,1,2].map(s=>{
      const word=sphere.words[3*o+s],status=word>>4;
      return {slot:s,offset:sphere.peers[3*o+s],reverse_slot:sphere.back[3*o+s],verified:inside.has(sphere.peers[3*o+s]),
        enrolled:status!==3,service_rank:status!==3?sphere.ranks[3*o+s]:null,service_receipt:word};
    });
    const w=journal.words[o];
    cells.push({offset:o,mouths:mouths.slice(3*i,3*i+3),neighbors,initial_load:sphere.home[o],
      arrival:w===NEVER?null:[w>>4,w&3,w>>2&3],archiveRow:o});
    for(let s=0;s<3;s++){
      const b=sphere.peers[3*o+s],t=sphere.back[3*o+s];
      if(!(o<b)||!inside.has(b))continue;
      const word=sphere.words[3*o+s],status=word>>4,reading=readings[3*i+s];
      gateways.push({a:o,b,slot_a:s,slot_b:t,port_a:mouths[3*i+s],port_b:mouths[3*inside.get(b)+t],
        rank:status!==3?sphere.ranks[3*o+s]:null,receipts:[word,sphere.words[3*b+t]],strict:status===1,
        outward:reading===-128?null:reading,archiveRows:[o,b]});
    }
  });
  const geometry=placeSphere(sphere.level,center,cells);
  return {board:'l'+sphere.level,run:'level'+sphere.level,center,cells,gateways,geometry};
}
