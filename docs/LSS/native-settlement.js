// The primary settlement of a native region, replayed from the seed.
//
// Every owner starts with a sharp home load and three gateway offers drawn from its key.
// Gateways are served in ballot order. A gateway that both owners offer is compared: a
// double facing a vacancy forms two singles, any other pair stays as it is. The outcome
// at a gateway depends only on gateways served before it at its two owners, so a region
// with a wide enough rim reproduces the settled records of its interior exactly. No port
// frame enters this stage. Electric readings and terminal detector records are separate.
import {portAt} from './whole-sphere.js';
import {sphereFrame} from './sphere-frame.js';
import {chart,ballot,offers,homeLoad,level202Centre} from './native-preparation.js';

const NONE=-1;
// The peer across a gateway and the peer's slot, in whole numbers. `roots` supplies the 20
// faces of a complete sphere. Without it the keys count inside a slice chart, and a gateway
// that leaves the chart has no peer.
function port(depth,key,slot,roots){
  if(!depth)return roots?roots[3*key+slot]:null;
  const prefix=Math.floor(key/4),child=key-4*prefix;
  if(child===3)return [4*prefix+(slot+1)%3,1];
  if(slot===1)return [4*prefix+3,(child+2)%3];
  const up=port(depth-1,prefix,slot?(child+2)%3:child,roots);
  return up&&[4*up[0]+(slot?up[1]:(up[1]+1)%3),slot?0:2];
}
const rootPorts=Array.from({length:60},(_,i)=>{const [peer,back]=portAt(0,BigInt(Math.floor(i/3)),i%3);return [Number(peer),back];});

// A table from key to position for regions of millions of owners.
function keyTable(capacity){
  let bits=4;
  while(2**bits<2.2*capacity)bits++;
  const mask=2**bits-1,keys=new Float64Array(2**bits).fill(NONE),values=new Int32Array(2**bits);
  const home=key=>(Math.imul(key>>>0,0x9e3779b1)^Math.imul(Math.floor(key/2**32)+1,0x85ebca6b))>>>32-bits;
  return {get(key){for(let i=home(key);;i=i+1&mask){if(keys[i]===key)return values[i];if(keys[i]===NONE)return NONE;}},
    set(key,value){let i=home(key);while(keys[i]!==NONE)i=i+1&mask;keys[i]=key;values[i]=value;}};
}

// Every owner within `radius` native gateways of the centre, enrolled or not, with its three
// neighbours. On a complete sphere of level 1 to 13 the region is the whole sphere.
export function nativeRegion({level,seed,center,radius}={}){
  const frame=chart({level,seed}),slice=level===202,depth=slice?sphereFrame.boards.l202.depth:level;
  if(!slice){
    const n=frame.owners,keys=Float64Array.from({length:n},(_,i)=>i),peers=new Int32Array(3*n),back=new Uint8Array(3*n);
    for(let i=0;i<n;i++)for(let s=0;s<3;s++){const [peer,slot]=port(depth,i,s,rootPorts);peers[3*i+s]=peer;back[3*i+s]=slot;}
    return {level,seed:frame.seed,owners:n,keys,peers,back,ring:null,radius:null};
  }
  if(!Number.isInteger(radius)||radius<0)throw Error('Choose the radius of the region in native gateways.');
  const start=center??level202Centre,limit=1+1.5*radius*(radius+1),table=keyTable(limit);
  if(!Number.isSafeInteger(start))throw Error('Name the centre by its whole-number key in the Level 202 chart.');
  frame.keyOf(frame.base+BigInt(start));
  const keys=new Float64Array(limit),ring=new Uint16Array(limit);
  let n=0;
  keys[n]=start;table.set(start,n++);
  for(let head=0;head<n&&ring[head]<radius;head++)for(let s=0;s<3;s++){
    const peer=port(depth,keys[head],s);
    if(!peer)throw Error('The region leaves the registered Level 202 chart.');
    if(table.get(peer[0])===NONE){keys[n]=peer[0];ring[n]=ring[head]+1;table.set(peer[0],n++);}
  }
  const peers=new Int32Array(3*n),back=new Uint8Array(3*n);
  // A rim owner may face the border of the chart. That gateway has no peer in the region.
  for(let i=0;i<n;i++)for(let s=0;s<3;s++){const there=port(depth,keys[i],s);peers[3*i+s]=there?table.get(there[0]):NONE;back[3*i+s]=there?there[1]:255;}
  return {level,seed:frame.seed,owners:n,keys:keys.subarray(0,n),peers,back,ring:ring.subarray(0,n),radius,find:key=>table.get(key)};
}

// Serve every gateway of the region in ballot order. Returns the record bytes of the
// native row that this stage writes: home load, settled load, the formed mark and partner
// slot, the three gateway words and their ranks, and the offers.
export function settle(region){
  const {owners:n,keys,peers,back,seed}=region;
  const home=new Uint8Array(n),load=new Uint8Array(n),formed=new Uint8Array(n),partner=new Uint8Array(n).fill(255),offered=new Uint8Array(n);
  const words=new Uint8Array(3*n).fill(255),ranks=new Uint16Array(3*n).fill(65535),high=new Float64Array(n),low=new Uint16Array(n),last=new Uint16Array(n);
  for(let i=0;i<n;i++){
    const b=ballot(seed,keys[i]);
    high[i]=Number(b>>11n);low[i]=Number(b&2047n);
    home[i]=load[i]=homeLoad(seed,keys[i]);formed[i]=load[i]===1?1:0;offered[i]=offers(seed,keys[i]);
  }
  const above=(a,b)=>high[a]>high[b]||high[a]===high[b]&&low[a]>low[b];
  const order=Uint32Array.from({length:n},(_,i)=>i).sort((a,b)=>high[b]-high[a]||low[b]-low[a]);
  const count={strict:0,quiet:0,abstained:0,maxDepth:0},slots=[0,1,2];
  for(const a of order){
    slots.sort((i,j)=>{const u=peers[3*a+i],v=peers[3*a+j];return u===NONE?v===NONE?0:1:v===NONE||above(u,v)?-1:1;});
    for(const s of slots){
      const b=peers[3*a+s];
      if(b===NONE||!above(a,b))continue;
      const t=back[3*a+s],before=load[a],other=load[b];
      let status=0;
      if(!(offered[a]>>s&1)||!(offered[b]>>t&1)){status=3;count.abstained++;ranks[3*a+s]=ranks[3*b+t]=0;}
      else{
        // The rank of a service is one more than the latest rank at its two owners and their neighbours.
        let depth=Math.max(last[a],last[b]);
        for(let k=0;k<3;k++){const p=peers[3*a+k],q=peers[3*b+k];if(p!==NONE&&last[p]>depth)depth=last[p];if(q!==NONE&&last[q]>depth)depth=last[q];}
        depth++;
        if(depth>=65535)throw Error('A service rank exceeds the width of the native record.');
        last[a]=last[b]=depth;
        for(let k=0;k<3;k++){const p=peers[3*a+k],q=peers[3*b+k];if(p!==NONE)last[p]=depth;if(q!==NONE)last[q]=depth;}
        ranks[3*a+s]=ranks[3*b+t]=depth;if(depth>count.maxDepth)count.maxDepth=depth;
        if(before===2&&other===0||before===0&&other===2){
          status=1;count.strict++;load[a]=load[b]=1;formed[a]=formed[b]=2;partner[a]=s;partner[b]=t;
        }else count.quiet++;
      }
      words[3*a+s]=before|other<<2|status<<4;words[3*b+t]=other|before<<2|status<<4;
    }
  }
  return {home,load,formed,partner,words,ranks,offered,...count,served:count.strict+count.quiet,gateways:count.strict+count.quiet+count.abstained};
}
