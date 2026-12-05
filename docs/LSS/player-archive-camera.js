import {archiveRoot,release,runs,supplementaryRuns} from './electric-archive.js';
import {wholeSpherePorts} from './whole-sphere.js';
import {sphereFrame} from './sphere-frame.js';
import {decodeCamera} from './player-camera.js';
import {loadMaterialPortChart} from './material-ports.js';

const layouts={'keys.u64':8,'neighbors.u32':12,'reverse.u8':3,'ports.u8':3,'rows.u8':48,'electric.i8':8,'core-mask.u8':1};
const upperBound=(sorted,n)=>{
  let lo=0,hi=sorted.length;
  while(lo<hi){const mid=(lo+hi)>>>1;if(BigInt(sorted[mid])<=n)lo=mid+1;else hi=mid;}
  return lo;
};
function neighborhood(base,center,radius){
  const distance=new Map([[center,0]]);let layer=[center];
  for(let ring=1;ring<=radius;ring++){
    const next=[];
    for(const suffix of layer)for(const peer of wholeSpherePorts('l202',base+BigInt(suffix))){
      const p=Number(BigInt(peer.offset)-base);
      if(p<0||p>=4**sphereFrame.boards.l202.depth||distance.has(p))continue;
      distance.set(p,ring);next.push(p);
    }
    layer=next;
  }
  return distance;
}
async function readPage(run,page,index,{base,signal,load}){
  const lo=page*index.owners_per_page,hi=Math.min(lo+index.owners_per_page,index.owners);
  const results=await Promise.all(Object.entries(layouts).map(async ([name,width])=>{
    const first=lo*width,last=hi*width-1;
    const response=await load(new URL(run+'/material/'+name,base),{signal,headers:{Range:'bytes='+first+'-'+last}});
    if(response.status!==206)throw Error('Archive did not return the requested camera range for '+name+'.');
    if(!response.headers.get('Content-Range')?.startsWith('bytes '+first+'-'+last+'/'))throw Error('Archive returned the wrong page for '+name+'.');
    const bytes=await response.arrayBuffer();
    if(bytes.byteLength!==(hi-lo)*width)throw Error('Truncated camera page for '+name+'.');
    return [name,new DataView(bytes)];
  }));
  return {lo,hi,parts:Object.fromEntries(results)};
}

// Resolve full native identities first, then recover only their actual archive
// pages. A missing suffix denotes a clipped backing cut. Its material is unread.
export async function archiveCamera(run,station,{base=archiveRoot,load=fetch,signal,radius=6,row,partner,ports}={}){
  if(!/^level202-r[1-9][0-9]*$/.test(run))throw Error('Choose a registered Level 202 cut.');
  if(!runs.includes(run)&&!(await supplementaryRuns({base,load,signal})).some(x=>x.run===run))
    throw Error('This Level 202 cut has not been published.');
  if(!Number.isInteger(radius)||radius<1||radius>82)throw Error('Select a camera radius between 1 and 82.');
  const response=await load(new URL('api/'+run+'/material-index.json',base),{signal});
  if(!response.ok)throw Error('Native address index is unavailable.');
  const index=await response.json(),nativeBase=BigInt(index.key_offset_base);
  if(nativeBase!==BigInt(sphereFrame.boards.l202.address_base)||!Array.isArray(index.first_keys_by_page)||
    !Number.isSafeInteger(index.owners)||!Number.isSafeInteger(index.owners_per_page)||index.owners_per_page<1||
    index.first_keys_by_page.length!==Math.ceil(index.owners/index.owners_per_page))throw Error('Archive address index is invalid.');
  const offsetOf=value=>{
    if(!/^\d{1,160}$/.test(String(value)))throw Error('Use a decimal native address or chart offset.');
    const v=BigInt(value),offset=v>=nativeBase?v-nativeBase:v;
    if(offset<0n||offset>=BigInt(4**sphereFrame.boards.l202.depth))throw Error('Selected owner is outside the chart.');
    return Number(offset);
  };
  const center=offsetOf(station),distances=neighborhood(nativeBase,center,radius);
  const pages=new Set();
  for(const suffix of distances.keys()){const page=upperBound(index.first_keys_by_page,BigInt(suffix))-1;if(page>=0)pages.add(page);}
  const records=new Map(),ids=new Map(),order=[...pages];
  // Bound concurrent page transfers on wide cuts.
  for(let n=0;n<order.length;n+=4){
    const bundles=await Promise.all(order.slice(n,n+4).map(p=>readPage(run,p,index,{base,load,signal})));
    for(const {lo,hi,parts} of bundles){
      const key=parts['keys.u64'],record=parts['rows.u8'];
      for(let i=0;i<hi-lo;i++){
        const suffix=Number(key.getBigUint64(i*8,true));
        if(!distances.has(suffix)||parts['core-mask.u8'].getUint8(i)!==1)continue;
        const bytes=(name,count,read)=>Array.from({length:count},(_,s)=>read(parts[name],i*layouts[name],s));
        records.set(suffix,{id:lo+i,core:parts['core-mask.u8'].getUint8(i)===1,
          mouths:bytes('ports.u8',3,(v,p,s)=>v.getUint8(p+s)),links:bytes('neighbors.u32',3,(v,p,s)=>v.getUint32(p+4*s,true)),
          reverse:bytes('reverse.u8',3,(v,p,s)=>v.getUint8(p+s)),
          words:[0,1,2].map(s=>record.getUint8(48*i+4+s)),ranks:[0,1,2].map(s=>record.getUint16(48*i+8+2*s,true)),
          electric:bytes('electric.i8',8,(v,p,s)=>v.getInt8(p+s))});
        ids.set(lo+i,suffix);
      }
    }
  }
  const selected=records.get(center);
  if(!selected?.core)throw Error('The selected native station has no calibrated core record in this cut.');
  if(row!=null&&(!/^\d+$/.test(String(row))||Number(row)!==selected.id))throw Error('Catalogue row and native address identify different owners.');
  if(partner!=null&&!selected.links.some(i=>ids.get(i)===offsetOf(partner)))throw Error('Selected partner is not an adjacent registered owner.');
  const nodes=[];
  for(const [suffix,v] of records)nodes.push([suffix,distances.get(suffix),v.id,v.mouths,
    v.links.map(i=>ids.get(i)??null),v.reverse,v.words,v.ranks,v.electric,null]);
  // Range reads carry no digest. The decoder checks every relation of the release rows, and the pinned
  // port chart checks the port labels.
  const camera=decodeCamera({release,run,center,key_offset_base:index.key_offset_base,nodes},{ports:ports??(await loadMaterialPortChart('l202',{signal})).rule});
  camera.run=run;camera.clippedOwners=distances.size-records.size;camera.target=partner==null?null:offsetOf(partner);
  return camera;
}

export async function nativeCameraAddress(run,row,{base=archiveRoot,load=fetch,signal}={}){
  if(!/^level202-r[1-9][0-9]*$/.test(run)||!Number.isSafeInteger(row)||row<0)throw Error('Invalid Level 202 storage row.');
  const first=row*8;
  const [indexResponse,keyResponse]=await Promise.all([
    load(new URL('api/'+run+'/material-index.json',base),{signal}),
    load(new URL(run+'/material/keys.u64',base),{signal,headers:{Range:'bytes='+first+'-'+(first+7)}}),
  ]);
  if(!indexResponse.ok||keyResponse.status!==206)throw Error('Native address unavailable.');
  const [index,bytes]=await Promise.all([indexResponse.json(),keyResponse.arrayBuffer()]);
  if(row>=index.owners||bytes.byteLength!==8||BigInt(index.key_offset_base)!==BigInt(sphereFrame.boards.l202.address_base))throw Error('Wrong native address index.');
  if(!keyResponse.headers.get('Content-Range')?.startsWith('bytes '+first+'-'+(first+7)+'/'))throw Error('Wrong native address range.');
  return (BigInt(index.key_offset_base)+new DataView(bytes).getBigUint64(0,true)).toString();
}
