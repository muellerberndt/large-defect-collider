// The causal set of Reciprocal Seam v4, read from the records that its specification protects and adds.
//
// Protected records. The v4 specification keeps the versioned home journal of the parent law unchanged
// (reciprocal_seam_v4/SPEC.md, "Protected records"; reciprocal_seam/experiments/causal_order/VERSIONED_REPAIR.md).
// Version zero of an owner holds its own tagged home reading. To make version r, an unsealed owner reads its own
// version r - 1 and version r - 1 of each mutually enrolled neighbour. A neighbour that has sealed supplies its
// last version on the strength of its seal. The owner appends each origin it has not yet seen, once, and records
// the lowest gateway slot that supplies it as its supplier. If nothing is new it writes a seal that records its
// closing version. One commit writes one version or one seal. While an unsealed owner remains, one with least
// current version can advance; the specification proves that every allowed dispatch order writes the same records.
//
// This reader executes those transactions. It computes no distance and assumes no shell. Each record is one event:
// a home record, a version or a seal. A link joins a record to a record it read, under one of two readings:
//   credited        a version links to its own previous version and to the version of each neighbour that the
//                   record names as the supplier of a new origin. A seal links to its own last version.
//   consultations   a version or a seal links to its own previous record and to every neighbour record it read:
//                   version r - 1, or the neighbour's seal where the neighbour has sealed before it.
// The order is the transitive closure of the links. A version counts one owner's own records and is no elapsed
// time. A seal sits one comparison after its owner's last version.
//
// Release records. A release acts on copies of a chosen preparation (SPEC, "Which clock and which order"). Each
// participant appends a release record and then one continuing record per layer of the repeated priority order:
// a comparison with its partner, or a wait while its neighbour is busy. A comparison reads both participants'
// previous records; a wait reads only the waiting participant's own. The counts run from release, are no clock and
// extend no sealed home journal.
const NONE=-1,UNSEEN=-1;
export const rules=['credited','consultations'];

// Owners in native address order. Decimal strings stand for addresses beyond 2^53.
const addressKey=v=>typeof v==='string'&&/^\d+$/.test(v)?BigInt(v):v;

function makeWiring(keys,peers,open){
  const n=keys.length,index=new Map(keys.map((v,i)=>[v,i]));
  if(!n||index.size!==n)throw Error('The wiring needs distinct owners.');
  for(let i=0;i<n;i++)for(let s=0;s<3;s++){
    const j=peers[3*i+s];
    if(j===NONE)continue;
    if(j===i||j<0||j>=n||![0,1,2].some(t=>peers[3*j+t]===i))throw Error('One-ended enrollment at '+keys[i]+'/'+s+'.');
  }
  const order=Array.from(keys.keys()).sort((a,b)=>{const x=addressKey(keys[a]),y=addressKey(keys[b]);return x<y?-1:x>y?1:0;});
  return {size:n,keys,index,peers,open,order};
}

// The mutually enrolled gateways of a settled sphere: a gateway is enrolled when both of its owners offer it.
export function sphereWiring(sphere){
  const n=sphere.owners,peers=new Int32Array(3*n).fill(NONE);
  for(let a=0;a<n;a++)for(let s=0;s<3;s++){
    const b=sphere.peers[3*a+s];
    if(b>=0&&(sphere.offered[a]>>s&1)&&(sphere.offered[b]>>sphere.back[3*a+s]&1))peers[3*a+s]=b;
  }
  return makeWiring(Array.from({length:n},(_,i)=>i),peers,new Uint8Array(n));
}

// The enrolled gateways of a decoded camera cut. An owner is open when an enrolled gateway leaves the cut.
export function cameraWiring(camera){
  const cells=camera.cells,n=cells.length,index=new Map(cells.map((c,i)=>[c.offset,i]));
  const peers=new Int32Array(3*n).fill(NONE),open=new Uint8Array(n);
  cells.forEach((cell,i)=>{
    for(const port of cell.neighbors){
      if(!port.enrolled)continue;
      const j=index.get(port.offset);
      if(j==null)open[i]=1;else peers[3*i+port.slot]=j;
    }
  });
  return makeWiring(cells.map(c=>c.offset),peers,open);
}

// Run the transactions. `owners` lists the owners that write (default: all) and `cap[i]` the last version that
// owner i writes in a bounded run (default: none, so every journal ends in its seal). A record that would read an
// owner outside the run, or through a gateway that leaves the cut, is refused. `dispatch` chooses the order of the
// commits: 'rounds' (least current version, then native address), 'reverse' (least current version, then
// descending address) or 'any' (a seeded choice among all enabled owners). `literal` scans each neighbour's whole
// version instead of the origins it added last; both give the same records, which the tests check.
export function runJournals(wiring,{owners,cap,dispatch='rounds',literal=false,seed=1}={}){
  const {peers,open,order}=wiring,chosen=owners?new Set(owners):null,run=Int32Array.from(chosen?order.filter(u=>chosen.has(u)):order),m=run.length;
  const local=new Int32Array(wiring.size).fill(NONE);
  run.forEach((u,i)=>{local[u]=i;});
  const limit=i=>cap?cap[run[i]]:Infinity;
  const first=new Int16Array(m*m).fill(UNSEEN),supplier=new Int8Array(m*m).fill(NONE);
  // Origins of each owner in the order of receipt, and where each version starts in that list.
  const received=Array.from({length:m},()=>[]),starts=Array.from({length:m},()=>[0,1]);
  const current=new Int32Array(m),sealed=new Uint8Array(m),reads=Array.from({length:m},()=>[[]]),sealReads=new Array(m),credited=Array.from({length:m},()=>[0]);
  for(let i=0;i<m;i++){first[i*m+i]=0;supplier[i*m+i]=3;received[i].push(i);}
  const neighbours=i=>{
    const u=run[i],out=[];
    for(let s=0;s<3;s++){
      const p=peers[3*u+s];
      if(p===NONE)continue;
      if(open[u])throw Error('Owner '+wiring.keys[u]+' reads through a gateway that leaves the cut.');
      if(local[p]===NONE)throw Error('Owner '+wiring.keys[u]+' reads owner '+wiring.keys[p]+', which is outside this run.');
      out.push([s,local[p]]);
    }
    return out;
  };
  const wanted=new Array(m);
  for(let i=0;i<m;i++)wanted[i]=null;
  const links=i=>wanted[i]??=neighbours(i);
  // An unsealed owner can make version r when each neighbour has version r - 1 or has sealed.
  const enabled=i=>{
    if(sealed[i]||current[i]>=limit(i))return false;
    const r=current[i]+1;
    for(const [,j] of links(i))if(!sealed[j]&&current[j]<r-1)return false;
    return true;
  };
  function commit(i){
    const r=current[i]+1,row=i*m,seen=[],read=[];let mask=0;
    for(const [s,j] of links(i)){
      // A sealed neighbour supplies its last version; the read rests on its seal.
      const viaSeal=sealed[j]&&current[j]<r-1,v=viaSeal?current[j]:r-1;
      read.push([s,j,v,viaSeal]);
      const list=received[j],from=literal?0:starts[j][v],to=starts[j][v+1];
      for(let q=from;q<to;q++){
        const o=list[q];
        if(first[row+o]!==UNSEEN)continue;
        first[row+o]=r;supplier[row+o]=s;seen.push(o);mask|=1<<s;
      }
    }
    if(!seen.length){sealed[i]=1;sealReads[i]=read;return;}
    for(const o of seen)received[i].push(o);
    starts[i].push(received[i].length);
    current[i]=r;reads[i].push(read);credited[i].push(mask);
  }
  let commits=0;
  if(dispatch==='any'){
    let state=seed>>>0||1;
    const next=()=>(state=Math.imul(state^state>>>15,2246822519)+0x9e3779b9|0,(state>>>0)/2**32);
    for(;;){
      const ready=[];for(let i=0;i<m;i++)if(enabled(i))ready.push(i);
      if(!ready.length)break;
      commit(ready[Math.floor(next()*ready.length)]);commits++;
    }
  }else{
    const sequence=Array.from({length:m},(_,i)=>i);
    if(dispatch==='reverse')sequence.reverse();
    else if(dispatch!=='rounds')throw Error('Choose rounds, reverse or any as the dispatch order.');
    for(let r=1,moved=true;moved;r++){
      moved=false;
      for(const i of sequence)if(current[i]===r-1&&enabled(i)){commit(i);commits++;moved=true;}
    }
  }
  for(let i=0;i<m;i++)if(!sealed[i]&&current[i]<limit(i))throw Error('Owner '+wiring.keys[run[i]]+' stopped before its seal.');
  return {wiring,run,local,size:m,first,supplier,last:current,sealed,reads,sealReads,credited,commits,
    keyOf:i=>wiring.keys[run[i]],
    // The version at which owner i first holds the home record of owner o, or -1.
    held:(i,o)=>first[i*m+o]};
}

// Two runs wrote the same records when every version holds the same origins with the same suppliers and every
// owner sealed at the same version.
export function sameRecords(a,b){
  if(a.size!==b.size||a.run.some((u,i)=>u!==b.run[i]))return false;
  for(let i=0;i<a.size;i++)if(a.last[i]!==b.last[i]||a.sealed[i]!==b.sealed[i])return false;
  for(let k=0;k<a.first.length;k++)if(a.first[k]!==b.first[k]||a.supplier[k]!==b.supplier[k])return false;
  return true;
}

// The events and direct links of the journals under one reading. Events are listed by height (the version, or the
// last version plus one for a seal), then by native address, so every link runs forward in the list.
export function causalOrder(journals,{rule='credited'}={}){
  if(!rules.includes(rule))throw Error('Choose credited reports or all consultations.');
  const {size:m,last,sealed,reads,sealReads,credited,run,wiring}=journals,consult=rule==='consultations';
  const rank=new Int32Array(m);
  {const byAddress=Array.from({length:m},(_,i)=>i).sort((a,b)=>{const x=addressKey(journals.keyOf(a)),y=addressKey(journals.keyOf(b));return x<y?-1:x>y?1:0;});byAddress.forEach((i,p)=>{rank[i]=p;});}
  const top=Int32Array.from({length:m},(_,i)=>last[i]+sealed[i]);
  let size=0,span=0;
  for(let i=0;i<m;i++){size+=top[i]+1;span=Math.max(span,top[i]);}
  const owners=Array.from({length:m},(_,i)=>i).sort((a,b)=>rank[a]-rank[b]);
  const owner=new Int32Array(size),height=new Int32Array(size),seal=new Uint8Array(size),ids=owners.map(()=>null);
  for(const i of owners)ids[i]=new Int32Array(top[i]+1);
  let e=0;
  for(let k=0;k<=span;k++)for(const i of owners)if(top[i]>=k){ids[i][k]=e;owner[e]=i;height[e]=k;seal[e]=sealed[i]&&k===top[i]?1:0;e++;}
  const parentStart=new Int32Array(size+1),list=[];
  const target=(j,v,viaSeal)=>viaSeal?ids[j][top[j]]:ids[j][v];
  for(let x=0;x<size;x++){
    parentStart[x]=list.length;
    const i=owner[x],k=height[x];
    if(!k)continue;
    const direct=[ids[i][k-1]];
    if(seal[x]){if(consult)for(const [,j,v,viaSeal] of sealReads[i])direct.push(target(j,v,viaSeal));}
    else for(const [s,j,v,viaSeal] of reads[i][k]){
      if(consult||credited[i][k]>>s&1)direct.push(target(j,v,viaSeal));
    }
    direct.sort((a,b)=>a-b);
    for(let q=0;q<direct.length;q++)if(!q||direct[q]!==direct[q-1])list.push(direct[q]);
  }
  parentStart[size]=list.length;
  const parents=Int32Array.from(list),childStart=new Int32Array(size+1);
  for(const q of parents)childStart[q+1]++;
  for(let x=0;x<size;x++)childStart[x+1]+=childStart[x];
  const children=new Int32Array(parents.length),fill=childStart.slice(0,size);
  for(let x=0;x<size;x++)for(let q=parentStart[x];q<parentStart[x+1];q++)children[fill[parents[q]]++]=x;
  const at=new Map(Array.from(run,(u,i)=>[wiring.keys[u],i]));
  return {rule,journals,size,owner,version:height,seal,parentStart,parents,childStart,children,top,
    // id(key, k): the record of that owner at height k (its seal at its last version plus one), or -1.
    id:(key,k)=>{const i=at.get(key);return i==null||!Number.isInteger(k)||k<0||k>top[i]?NONE:ids[i][k];},
    offsetOf:x=>journals.keyOf(owner[x]),
    indexOf:key=>at.get(key)??NONE};
}

// The records below x, x included, as a list.
export function downSet(set,x){
  const seen=new Uint8Array(set.size),out=[],stack=[x];seen[x]=1;
  while(stack.length){
    const y=stack.pop();out.push(y);
    for(let q=set.parentStart[y];q<set.parentStart[y+1];q++){const p=set.parents[q];if(!seen[p]){seen[p]=1;stack.push(p);}}
  }
  return out.sort((a,b)=>a-b);
}

// Reachability among `members` (sorted, past-closed or not) as bit rows: row i holds the members below member i.
// The rows follow the order of `members`, and every link runs forward in it.
export function closure(set,members){
  const n=members.length,words=(n+31)>>>5,rows=new Uint32Array(n*words),at=new Int32Array(set.size).fill(NONE);
  members.forEach((x,i)=>{at[x]=i;});
  for(let i=0;i<n;i++){
    const x=members[i],row=i*words;
    for(let q=set.parentStart[x];q<set.parentStart[x+1];q++){
      const j=at[set.parents[q]];
      if(j===NONE)continue;
      rows[row+(j>>>5)]|=1<<(j&31);
      const other=j*words;
      for(let w=0;w<words;w++)rows[row+w]|=rows[other+w];
    }
  }
  const popcount=v=>{v-=v>>>1&0x55555555;v=(v&0x33333333)+(v>>>2&0x33333333);return((v+(v>>>4)&0xF0F0F0F)*0x1010101)>>>24;};
  let ordered=0;
  for(let k=0;k<rows.length;k++)ordered+=popcount(rows[k]);
  return {members,words,rows,ordered,at,below:(i,j)=>(rows[j*words+(i>>>5)]>>>(i&31)&1)===1};
}

// The release records of one triple from local count `from` through `through`. `contacts[k]` names the pair that
// compares at count k + 1 by the indices of its two participants among A, H and B, and the order repeats. Links to
// records before `from` lie outside the window and are left out.
export function releaseOrder(contacts,through,from=0){
  if(!Array.isArray(contacts)||!contacts.length||contacts.some(([a,b])=>a===b))throw Error('Supply the layers of the repeated priority order.');
  if(!Number.isInteger(from)||!Number.isInteger(through)||from<0||through<from)throw Error('Choose a window of local counts.');
  const size=3*(through-from+1),owner=new Int32Array(size),version=new Int32Array(size),parentStart=new Int32Array(size+1),list=[],kinds=new Uint8Array(size);
  const id=(p,k)=>k<from||k>through?NONE:3*(k-from)+p;
  for(let k=from;k<=through;k++)for(let p=0;p<3;p++){
    const x=id(p,k);owner[x]=p;version[x]=k;parentStart[x]=list.length;
    if(!k)continue;
    const [a,b]=contacts[(k-1)%contacts.length],compared=p===a||p===b;
    kinds[x]=compared?1:2;
    if(k>from)list.push(...(compared?[id(a,k-1),id(b,k-1)].sort((u,v)=>u-v):[id(p,k-1)]));
  }
  parentStart[size]=list.length;
  const parents=Int32Array.from(list),childStart=new Int32Array(size+1);
  for(const q of parents)childStart[q+1]++;
  for(let x=0;x<size;x++)childStart[x+1]+=childStart[x];
  const children=new Int32Array(parents.length),fill=childStart.slice(0,size);
  for(let x=0;x<size;x++)for(let q=parentStart[x];q<parentStart[x+1];q++)children[fill[parents[q]]++]=x;
  // kinds: 0 release record, 1 comparison, 2 wait.
  return {size,owner,version,kinds,contacts,from,through,parentStart,parents,childStart,children,id,offsetOf:x=>owner[x]};
}
