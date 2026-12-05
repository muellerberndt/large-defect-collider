// Rebuild the enrolled wiring of a registered Reciprocal Seam preparation from its seed.
//
// The native preparation draws each owner's home load and its three gateway offers from
// a seeded word that depends on the owner's native key alone. A gateway is enrolled when
// both of its owners offer it. The journal order needs nothing else, so the wiring of a
// complete sphere or of a slice of any radius follows from the level, the seed and the
// native geometry. Material repair, electric readings and clocks are separate records
// and come from the archive.
import {portAt} from './whole-sphere.js';
import {sphereFrame} from './sphere-frame.js';
import {wiringFromPorts} from './causal-set.js';

// Seeds of the registered runs of release 20261203-electric-seams-v1, and the chart key of
// the central receiver of the Level 202 slices, observer 0.
export const registeredSeeds={sphere:'2026120113',level202:'2026120202'};
export const level202Centre=1597151118;
export const sphereLevels={min:1,max:13};
const WORD=(1n<<64n)-1n;
const mix=x=>{
  x=(x^x>>30n)*0xbf58476d1ce4e5b9n&WORD;
  x=(x^x>>27n)*0x94d049bb133111ebn&WORD;
  return x^x>>31n;
};
const streamWord=stream=>mix(stream+0xd1b54a32d192ed03n&WORD);
const offerStreams=[2n,3n,4n].map(streamWord);
// Exact rejection sampling of a number below `bound` from the owner's word on this stream.
function choice(seed,id,stream,bound){
  const floor=(WORD+1n-bound)%bound,owner=mix(id+0x9e3779b97f4a7c15n&WORD);
  for(let k=0n;;k++){
    const word=mix(seed^owner^streamWord(stream+k*4096n));
    if(word>=floor)return Number(word%bound);
  }
}
function seedOf(seed){
  if(typeof seed!=='bigint'&&!/^\d+$/.test(String(seed)))throw Error('The seed is an unsigned 64-bit integer.');
  const value=BigInt(seed);
  if(value>WORD)throw Error('The seed is an unsigned 64-bit integer.');
  return value;
}
// The owner's ballot. A gateway is served before another when its higher ballot is higher, then its lower one.
export const ballot=(seed,key)=>mix(BigInt(key)+seedOf(seed)&WORD);
// The sharp home load of an owner: 0, 1 or 2 with odds 1, 5 and 1.
export function homeLoad(seed,key){
  const basis=choice(seedOf(seed),BigInt(key),1n,7n);
  return basis===0?0:basis===6?2:1;
}
// The three gateway offers of an owner as a bit mask. Each is made with odds 15 in 16.
// Sixteen divides the word range, so the first draw always stands.
export function offers(seed,key){
  const owner=mix(BigInt(key)+0x9e3779b97f4a7c15n&WORD),s=seedOf(seed);
  let mask=0;
  for(let slot=0;slot<3;slot++)if(mix(s^owner^offerStreams[slot])&15n)mask|=1<<slot;
  return mask;
}

// A chart names the level, the seed and the key of an owner. Complete spheres of levels
// 1 to 13 use the face address itself. Level 202 uses the registered slice chart, whose
// keys count from its address base.
export function chart({level,seed}={}){
  if(level===202){
    const base=BigInt(sphereFrame.boards.l202.address_base),width=4n**BigInt(sphereFrame.boards.l202.depth);
    return {level,seed:seedOf(seed??registeredSeeds.level202),base,width,owners:null,
      keyOf:address=>{const key=address-base;if(key<0n||key>=width)throw Error('The address lies outside the registered Level 202 chart.');return key;}};
  }
  if(!Number.isInteger(level)||level<sphereLevels.min||level>sphereLevels.max)throw Error('Choose a complete sphere of level 1 to 13, or Level 202.');
  const owners=20n*4n**BigInt(level);
  return {level,seed:seedOf(seed??registeredSeeds.sphere),base:0n,width:owners,owners:Number(owners),
    keyOf:address=>{if(address<0n||address>=owners)throw Error('The address lies outside the Level '+level+' sphere.');return address;}};
}
// An owner named by its full native address or by its key in the chart.
export function addressOf(frame,value){
  if(typeof value!=='bigint'&&!/^\d{1,160}$/.test(String(value)))throw Error('Name the observer by a decimal native address or chart key.');
  const number=BigInt(value);
  return frame.base&&number<frame.width?number+frame.base:number;
}
const label=key=>key<=BigInt(Number.MAX_SAFE_INTEGER)?Number(key):key.toString();

// Every owner within `radius` enrolled gateways of the observer. An owner at the rim is
// open when one of its enrolled gateways leads further out. With no radius the search
// runs until the observer's enrolled component is exhausted.
export function enrolledBall({level,seed,observer,radius=Infinity}={}){
  const frame=chart({level,seed});
  if(radius!==Infinity&&(!Number.isInteger(radius)||radius<0))throw Error('Choose a whole number of gateways as the radius.');
  const start=addressOf(frame,observer??(level===202?level202Centre:0));
  frame.keyOf(start);
  const mask=new Map(),offered=address=>{
    let m=mask.get(address);
    if(m==null){m=offers(frame.seed,frame.keyOf(address));mask.set(address,m);}
    return m;
  };
  const depth=new Map([[start,0]]),order=[start],ports=[],open=[];
  for(let head=0;head<order.length;head++){
    const address=order[head],d=depth.get(address),row=[],mine=offered(address);
    let leaves=false;
    for(let slot=0;slot<3;slot++){
      if(!(mine>>slot&1))continue;
      const [peer,back]=portAt(level,address,slot);
      if(!(offered(peer)>>back&1))continue;
      if(!depth.has(peer)){
        if(d===radius){leaves=true;continue;}
        depth.set(peer,d+1);order.push(peer);
      }
      row.push([slot,peer]);
    }
    ports.push(row);
    if(leaves)open.push(address);
  }
  const name=new Map(order.map(address=>[address,label(frame.keyOf(address))]));
  const wiring=wiringFromPorts({owners:order.map(a=>name.get(a)),ports:ports.map(row=>row.map(([slot,peer])=>[slot,name.get(peer)])),open:open.map(a=>name.get(a))});
  return {wiring,observer:name.get(start),level,seed:frame.seed.toString(),addressBase:frame.base.toString(),
    radius,owners:order.length,openOwners:open.length};
}

// The enrolled wiring of a complete sphere, every component included.
export function enrolledSphere({level,seed}={}){
  const frame=chart({level,seed});
  if(!frame.owners)throw Error('A complete sphere has level 1 to 13.');
  const n=frame.owners,masks=new Uint8Array(n),ports=new Array(n);
  for(let i=0;i<n;i++)masks[i]=offers(frame.seed,i);
  for(let i=0;i<n;i++){
    const row=[];
    for(let slot=0;slot<3;slot++){
      if(!(masks[i]>>slot&1))continue;
      const [peer,back]=portAt(level,BigInt(i),slot),j=Number(peer);
      if(masks[j]>>back&1)row.push([slot,j]);
    }
    ports[i]=row;
  }
  return {wiring:wiringFromPorts({ports}),level,seed:frame.seed.toString(),addressBase:'0',owners:n,openOwners:0};
}
