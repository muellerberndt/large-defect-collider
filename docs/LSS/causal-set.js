// The causal set of one observer's recorded history on a verified native cut.
//
// An event is one owner's home record or one of its productive journal versions.
// A direct link runs to an event from its owner's previous version and from each
// neighbour version that the Reciprocal Seam journal rule credits with a new origin.
// The order is the transitive closure of those links. Journal versions count one
// owner's own records. Nothing here assigns a shared clock, a distance or a duration.
const NONE=-1;
export const rules=['credited','consultations'];
// Up to relationLimit events the statistics retain the whole order, which `related`
// and the chart comparison read. Up to spectrumLimit they also take the interval census.
export const relationLimit=20000;
export const spectrumLimit=2500;

// Owners in native address order. Decimal strings stand for addresses beyond 2^53.
const addressKey=v=>typeof v==='string'&&/^\d+$/.test(v)?BigInt(v):v;
function makeWiring(offsets,peers,open){
  const n=offsets.length,index=new Map(offsets.map((v,i)=>[v,i]));
  if(!n||index.size!==n)throw Error('The cut needs distinct native owners.');
  for(let i=0;i<n;i++)for(let s=0;s<3;s++){
    const j=peers[3*i+s];
    if(j===NONE)continue;
    if(j===i||j<0||j>=n||peers[3*j]!==i&&peers[3*j+1]!==i&&peers[3*j+2]!==i)throw Error('One-ended enrollment at '+offsets[i]+'/'+s+'.');
    // Three gateways of one owner lead to three different owners.
    if(peers[3*i+(s+1)%3]===j||peers[3*i+(s+2)%3]===j)throw Error('Two gateways of '+offsets[i]+' lead to one owner.');
  }
  const keys=offsets.map(addressKey),sorted=Array.from(offsets.keys()).sort((a,b)=>keys[a]<keys[b]?-1:1),rank=new Int32Array(n);
  sorted.forEach((i,position)=>{rank[i]=position;});
  return {size:n,offsets,index,peers,open,rank,
    scratch:{seen:new Int32Array(n),depth:new Int32Array(n),slot:new Uint8Array(n),queue:new Int32Array(n),stamp:0}};
}

// Mutually enrolled gateways of every owner in a decoded camera cut. An owner is
// open when one of its enrolled gateways leads to an owner outside the cut.
export function enrolledWiring(cut){
  const cells=cut.cells,n=cells.length,index=new Map(cells.map((c,i)=>[c.offset,i]));
  const peers=new Int32Array(3*n).fill(NONE),open=new Uint8Array(n);
  cells.forEach((cell,i)=>{
    for(const port of cell.neighbors){
      if(!port.enrolled)continue;
      if(!Number.isInteger(port.slot)||port.slot<0||port.slot>2)throw Error('Invalid gateway slot at '+cell.offset+'.');
      const j=index.get(port.offset);
      if(j==null)open[i]=1;else peers[3*i+port.slot]=j;
    }
  });
  return makeWiring(cells.map(c=>c.offset),peers,open);
}

// The same wiring from plain data: {owners:[label…], ports:[[[slot,peer label]…]…], open:[label…]}.
// `ports[i]` lists the mutually enrolled gateways of owners[i]. Owners default to 0…n−1.
// `open` names owners with an enrolled gateway that leaves the supplied graph.
export function wiringFromPorts({owners,ports,open=[]}){
  if(!Array.isArray(ports))throw Error('Supply the enrolled ports of every owner.');
  const labels=owners??ports.map((_,i)=>i),n=labels.length,index=new Map(labels.map((v,i)=>[v,i]));
  if(ports.length!==n)throw Error('Supply one port list per owner.');
  const peers=new Int32Array(3*n).fill(NONE),leaves=new Uint8Array(n);
  ports.forEach((row,i)=>{
    for(const [slot,peer] of row){
      const j=index.get(peer);
      if(!Number.isInteger(slot)||slot<0||slot>2||peers[3*i+slot]!==NONE||j==null)throw Error('Invalid enrolled port at owner '+labels[i]+'.');
      peers[3*i+slot]=j;
    }
  });
  for(const label of open){
    if(!index.has(label))throw Error('Unknown open owner '+label+'.');
    leaves[index.get(label)]=1;
  }
  return makeWiring(labels,peers,leaves);
}

// One owner's first receipts through `radius` versions. An origin arrives at the
// version equal to its enrolled distance. Equal shortest routes are resolved by the
// lowest gateway slot at the receiver, as in the registered journal rule.
// With `bounded` the replay ends at the last version that the cut certifies.
function replay(w,owner,radius,bounded=false){
  const {peers,open}=w,z=w.scratch,{seen,depth,slot,queue}=z,stamp=++z.stamp;
  const slots=new Uint8Array(radius+1);
  let head=0,tail=0,last=0,complete=true;
  seen[owner]=stamp;depth[owner]=0;slot[owner]=3;queue[tail++]=owner;
  while(head<tail){
    const here=queue[head++],d=depth[here];
    if(d===radius)break;
    if(open[here]){
      complete=false;
      if(bounded){last=Math.min(last,d);slots.fill(0,d+1);break;}
    }
    for(let s=0;s<3;s++){
      const p=peers[3*here+s];
      if(p===NONE||seen[p]===stamp)continue;
      seen[p]=stamp;depth[p]=d+1;slot[p]=d?slot[here]:s;
      slots[d+1]|=1<<slot[p];last=d+1;queue[tail++]=p;
    }
  }
  return {slots,last,complete,reached:tail};
}

export function firstReceipts(wiring,observer,radius){
  const owner=wiring.index.get(observer);
  if(owner==null)throw Error('The observer is outside this cut.');
  const {reached,complete,last}=replay(wiring,owner,radius),{queue,depth,slot}=wiring.scratch;
  return {complete,last,receipts:Array.from({length:reached},(_,i)=>({offset:wiring.offsets[queue[i]],version:depth[queue[i]],slot:slot[queue[i]]}))};
}

// The largest tip whose whole past lies inside the cut, and the last productive
// version when the observer's enrolled component closes inside the cut.
export function certifiedReach(wiring,observer){
  const owner=wiring.index.get(observer);
  if(owner==null)throw Error('The observer is outside this cut.');
  const {reached,last}=replay(wiring,owner,wiring.size),{queue,depth}=wiring.scratch;
  let limit=Infinity;
  for(let i=0;i<reached;i++)if(wiring.open[queue[i]]){limit=depth[queue[i]];break;}
  return {tip:Math.min(limit,last),sealed:limit===Infinity,owners:reached};
}

// Events and direct links of the owners with top[u] >= 0, each through its version top[u].
// Events are listed by version, then by native address, so every link runs forward in the list.
function assemble(wiring,top,tables,rule){
  const n=wiring.size,{peers,offsets}=wiring,credited=rule==='credited',members=[];
  let size=0,span=0;
  for(let i=0;i<n;i++)if(top[i]!==NONE){members.push(i);size+=top[i]+1;span=Math.max(span,top[i]);}
  members.sort((a,b)=>wiring.rank[a]-wiring.rank[b]);
  const owner=new Int32Array(size),version=new Int32Array(size),layer=new Int32Array(span+2),ids=new Array(n);
  for(const i of members)ids[i]=new Int32Array(top[i]+1);
  let e=0;
  for(let k=0;k<=span;k++){
    layer[k]=e;
    for(const i of members)if(top[i]>=k){ids[i][k]=e;owner[e]=i;version[e]=k;e++;}
  }
  layer[span+1]=e;
  const parentStart=new Int32Array(size+1),list=[];
  for(let x=0;x<size;x++){
    parentStart[x]=list.length;
    const u=owner[x],k=version[x];
    if(!k)continue;
    const direct=[ids[u][k-1]];
    for(let s=0;s<3;s++){
      const p=peers[3*u+s];
      if(p===NONE||credited&&!(tables[u].slots[k]>>s&1))continue;
      // A sealed neighbour answers with its final version.
      direct.push(ids[p][Math.min(k-1,top[p])]);
    }
    direct.sort((a,b)=>a-b);
    for(const q of direct)list.push(q);
  }
  parentStart[size]=list.length;
  const parents=Int32Array.from(list),childStart=new Int32Array(size+1);
  for(const q of parents)childStart[q+1]++;
  for(let x=0;x<size;x++)childStart[x+1]+=childStart[x];
  const children=new Int32Array(parents.length),fill=childStart.slice(0,size);
  for(let x=0;x<size;x++)for(let q=parentStart[x];q<parentStart[x+1];q++)children[fill[parents[q]]++]=x;
  return {rule,wiring,size,owners:members.length,span,owner,version,layer,parentStart,parents,childStart,children,
    id:(offset,k)=>{const i=wiring.index.get(offset);return i==null||!ids[i]||!Number.isInteger(k)||k<0||k>top[i]?NONE:ids[i][k];},
    offsetOf:x=>offsets[owner[x]]};
}

function checkRule(rule){if(!rules.includes(rule))throw Error('Choose credited reports or all consultations.');}

// The history below one observer's version `tip`: every event whose record reaches that
// version through direct links. It is a past-closed part of the cut's canonical order.
// A tip that the cut does not certify is refused. A journal that seals inside the cut
// ends at its last productive version.
export function causalSet(wiring,observer,{tip,rule='credited'}={}){
  const O=wiring.index.get(observer);
  if(O==null)throw Error('The observer is outside this cut.');
  if(!Number.isInteger(tip)||tip<0)throw Error('Choose a journal version of the observer as the tip.');
  checkRule(rule);
  const reach=certifiedReach(wiring,observer);
  if(tip>reach.tip&&!reach.sealed)throw Error('This cut certifies observer '+observer+' through version '+reach.tip+'. Version '+tip+' needs records outside it.');
  const n=wiring.size,{peers}=wiring,credited=rule==='credited',span=Math.min(tip,reach.tip);
  // top[u] is the latest version of owner u below the tip. Candidates only fall
  // along a link, so each owner is settled the first time its bucket is reached.
  const top=new Int32Array(n).fill(NONE),pending=new Int32Array(n).fill(NONE),tables=new Array(n);
  const buckets=Array.from({length:span+1},()=>[]);
  pending[O]=span;buckets[span].push(O);
  for(let k=span;k>=0;k--)for(const u of buckets[k]){
    if(top[u]!==NONE)continue;
    const t=replay(wiring,u,k);
    if(!t.complete)throw Error('A source of the certified history lies outside the cut.');
    tables[u]=t;top[u]=t.last;
    for(let s=0;s<3;s++){
      const p=peers[3*u+s];
      if(p===NONE)continue;
      let c=NONE;
      if(!credited)c=t.last-1;
      else for(let j=t.last;j>0;j--)if(t.slots[j]>>s&1){c=j-1;break;}
      if(c>pending[p]){pending[p]=c;buckets[c].push(p);}
    }
  }
  const set=assemble(wiring,top,tables,rule),{size,parentStart,parents,childStart,children}=set;
  const home=set.id(observer,0),apex=set.id(observer,span);
  // firstTip[x] is the first version of the observer whose past holds event x.
  const firstTip=new Int32Array(size).fill(NONE),stack=[];
  for(let k=0;k<=span;k++){
    stack.push(set.id(observer,k));
    while(stack.length){
      const x=stack.pop();
      if(firstTip[x]!==NONE)continue;
      firstTip[x]=k;
      for(let q=parentStart[x];q<parentStart[x+1];q++)if(firstTip[parents[q]]===NONE)stack.push(parents[q]);
    }
  }
  if(firstTip.includes(NONE))throw Error('An event lies outside the observer’s past.');
  // since[x] marks the events that descend from the observer's home record.
  const since=new Uint8Array(size);
  since[home]=1;stack.push(home);
  while(stack.length){
    const x=stack.pop();
    for(let q=childStart[x];q<childStart[x+1];q++){const y=children[q];if(!since[y]){since[y]=1;stack.push(y);}}
  }
  return Object.assign(set,{observer,requestedTip:tip,tip:span,certifiedThrough:reach.tip,sealed:reach.sealed,home,apex,firstTip,since});
}

// The canonical order of the cut: every owner's home record and every productive version
// that the cut certifies, with the links each owner's own journal records. No observer is
// singled out. `through` caps the versions that are listed.
export function canonicalSet(wiring,{through=Infinity,rule='credited'}={}){
  checkRule(rule);
  if(through!==Infinity&&(!Number.isInteger(through)||through<0))throw Error('Choose the last version to list.');
  const n=wiring.size,top=new Int32Array(n),tables=new Array(n),cap=Math.min(through,n);
  for(let u=0;u<n;u++){const t=replay(wiring,u,cap,true);top[u]=t.last;tables[u]={slots:t.slots.slice(0,t.last+1)};}
  return assemble(wiring,top,tables,rule);
}

// Any order given as plain data, such as an export of this reader or of the research
// repository. `events` are [owner, version] pairs and `links` are [earlier, later] index
// pairs. The events are relisted so that every link runs forward. A cycle is refused,
// because a causal set has none.
export function orderFromLinks(events,links){
  const n=events.length,sources=Array.from({length:n},()=>[]),readers=Array.from({length:n},()=>[]),waiting=new Int32Array(n),depth=new Int32Array(n);
  for(const [a,b] of links){
    if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<0||a>=n||b>=n||a===b)throw Error('A link names two different listed events.');
    sources[b].push(a);readers[a].push(b);waiting[b]++;
  }
  const ready=[];
  for(let x=0;x<n;x++)if(!waiting[x])ready.push(x);
  let sorted=0;
  while(ready.length){
    const x=ready.pop();sorted++;
    for(const y of readers[x]){depth[y]=Math.max(depth[y],depth[x]+1);if(!--waiting[y])ready.push(y);}
  }
  if(sorted!==n)throw Error('The links close a cycle. A causal set has none.');
  const listed=Array.from({length:n},(_,x)=>x).sort((a,b)=>depth[a]-depth[b]||a-b),position=new Int32Array(n);
  listed.forEach((x,i)=>{position[x]=i;});
  const labels=[],known=new Map(),owner=new Int32Array(n),version=new Int32Array(n),named=new Map(),parentStart=new Int32Array(n+1),list=[];
  listed.forEach((x,i)=>{
    const [who,k]=events[x];
    if(!known.has(who)){known.set(who,labels.length);labels.push(who);}
    owner[i]=known.get(who);version[i]=Number(k);
    if(named.has(who+'/'+k))throw Error('Event '+who+'/'+k+' is listed twice.');
    named.set(who+'/'+k,i);
    parentStart[i]=list.length;
    for(const q of [...new Set(sources[x].map(a=>position[a]))].sort((a,b)=>a-b))list.push(q);
  });
  parentStart[n]=list.length;
  const parents=Int32Array.from(list),childStart=new Int32Array(n+1);
  for(const q of parents)childStart[q+1]++;
  for(let x=0;x<n;x++)childStart[x+1]+=childStart[x];
  const children=new Int32Array(parents.length),fill=childStart.slice(0,n);
  for(let x=0;x<n;x++)for(let q=parentStart[x];q<parentStart[x+1];q++)children[fill[parents[q]]++]=x;
  return {rule:'supplied',size:n,owners:labels.length,owner,version,parentStart,parents,childStart,children,
    id:(who,k)=>named.get(who+'/'+k)??NONE,offsetOf:x=>labels[owner[x]]};
}

// Events of the observer's past at one of its versions, or of the closed interval
// between its home record and that version. Both scopes are nested as the tip advances.
export function scopeEvents(set,{tip=set.tip,scope='interval'}={}){
  if(!Number.isInteger(tip)||tip<0||tip>set.tip)throw Error('The tip lies outside the computed history.');
  if(!['interval','interior','past'].includes(scope))throw Error('Unknown scope.');
  const members=[],last=set.id(set.observer,tip);
  for(let x=0;x<set.size;x++){
    if(set.firstTip[x]>tip||scope!=='past'&&!set.since[x])continue;
    if(scope==='interior'&&(x===set.home||x===last))continue;
    members.push(x);
  }
  return Int32Array.from(members);
}

function sweep(set,from,start,list){
  const seen=new Uint8Array(set.size),stack=[from],found=[];
  seen[from]=1;
  while(stack.length){
    const x=stack.pop();
    for(let q=start[x];q<start[x+1];q++){const y=list[q];if(!seen[y]){seen[y]=1;found.push(y);stack.push(y);}}
  }
  return {seen,found};
}
export const pastOf=(set,x)=>sweep(set,x,set.parentStart,set.parents);
export const futureOf=(set,x)=>sweep(set,x,set.childStart,set.children);
// The closed interval between two events of the set. It is empty unless a precedes b.
export function between(set,a,b){
  const up=futureOf(set,a).seen,down=pastOf(set,b).seen,members=[];
  for(let x=0;x<set.size;x++)if(up[x]&&down[x])members.push(x);
  return Int32Array.from(members);
}
// An event together with everything below it.
export function downSet(set,x){
  const {seen}=pastOf(set,x),members=[];
  for(let y=0;y<set.size;y++)if(seen[y])members.push(y);
  return Int32Array.from(members);
}

// Compare two certified histories of one settlement event by event. An event is named by
// its owner and version. When every shared event has the same sources in both, the shared
// events are closed under sources in both and carry one and the same order. Histories read
// under different rules are different orders and are refused. With no shared event there
// is nothing to compare, and `sameSources` is null.
export function agreement(a,b){
  if(a.rule!==b.rule)throw Error('The two histories follow different reading rules.');
  const name=(set,x)=>set.offsetOf(x)+'/'+set.version[x],second=new Map();
  for(let y=0;y<b.size;y++)second.set(name(b,y),y);
  const first=[],other=[];
  let sharedLinks=0,same=true;
  for(let x=0;x<a.size;x++){
    const y=second.get(name(a,x));
    if(y==null)continue;
    first.push(x);other.push(y);
    const count=a.parentStart[x+1]-a.parentStart[x];
    if(count!==b.parentStart[y+1]-b.parentStart[y])same=false;
    else for(let q=0;q<count;q++)if(name(a,a.parents[a.parentStart[x]+q])!==name(b,b.parents[b.parentStart[y]+q]))same=false;
    sharedLinks+=count;
  }
  const comparable=first.length>0;
  return {rule:a.rule,comparable,shared:first.length,onlyFirst:a.size-first.length,onlySecond:b.size-first.length,
    sharedLinks,sameSources:comparable?same:null,first:Int32Array.from(first),second:Int32Array.from(other)};
}

// Two certified histories of one cut as a single order: every event of either, with the
// sources its owner recorded. `appear` and `appearSecond` give the version of each observer
// at which an event enters its past, or NEVER. The histories must agree on shared events.
export const NEVER=0x7fffffff;
export function joinHistories(a,b){
  if(a.wiring!==b.wiring)throw Error('Join histories read on the same cut.');
  const check=agreement(a,b);
  if(check.sameSources===false)throw Error('The two histories differ on a shared event.');
  const {wiring}=a,span=Math.max(a.tip,b.tip)+1,key=(set,x)=>set.owner[x]*span+set.version[x],taken=new Map();
  for(const set of [a,b])for(let x=0;x<set.size;x++)if(!taken.has(key(set,x)))taken.set(key(set,x),[set,x]);
  const listed=[...taken.keys()].sort((p,q)=>p%span-q%span||wiring.rank[Math.floor(p/span)]-wiring.rank[Math.floor(q/span)]);
  const size=listed.length,index=new Map(listed.map((k,i)=>[k,i])),owner=new Int32Array(size),version=new Int32Array(size);
  const parentStart=new Int32Array(size+1),list=[],appear=new Int32Array(size).fill(NEVER),appearSecond=new Int32Array(size).fill(NEVER);
  listed.forEach((k,i)=>{
    const [set,x]=taken.get(k);
    owner[i]=set.owner[x];version[i]=set.version[x];parentStart[i]=list.length;
    for(let q=set.parentStart[x];q<set.parentStart[x+1];q++)list.push(index.get(key(set,set.parents[q])));
  });
  parentStart[size]=list.length;
  for(let x=0;x<a.size;x++)appear[index.get(key(a,x))]=a.firstTip[x];
  for(let x=0;x<b.size;x++)appearSecond[index.get(key(b,x))]=b.firstTip[x];
  const parents=Int32Array.from(list),childStart=new Int32Array(size+1);
  for(const q of parents)childStart[q+1]++;
  for(let x=0;x<size;x++)childStart[x+1]+=childStart[x];
  const children=new Int32Array(parents.length),fill=childStart.slice(0,size);
  for(let x=0;x<size;x++)for(let q=parentStart[x];q<parentStart[x+1];q++)children[fill[parents[q]]++]=x;
  return {rule:a.rule,wiring,size,owner,version,parentStart,parents,childStart,children,appear,appearSecond,shared:check.shared,sharedLinks:check.sharedLinks,
    id:(offset,k)=>{const i=wiring.index.get(offset);return i==null||!Number.isInteger(k)||k<0||k>=span?NONE:index.get(i*span+k)??NONE;},offsetOf:x=>wiring.offsets[owner[x]]};
}

// The rules of a causal set, checked apart from the counting in orderStatistics. A sort
// that removes events whose sources are gone shows that no chain of links closes on itself.
// A separate search then collects each event's past. The past of every source must lie
// inside the past of its reader, which makes the order transitive. No event may lie in its
// own past, and no two events may lie in each other's past. The scope is finite, so every
// interval is finite. `largestPast` bounds the size of any interval.
export function orderAxioms(set,members=Int32Array.from({length:set.size},(_,x)=>x),{pairwise=members.length<=4000}={}){
  const n=members.length,{parentStart,parents}=set,local=new Int32Array(set.size).fill(NONE);
  members.forEach((x,i)=>{local[x]=i;});
  const start=new Int32Array(n+1),list=[];
  for(let i=0;i<n;i++){
    start[i]=list.length;
    for(let q=parentStart[members[i]];q<parentStart[members[i]+1];q++){const j=local[parents[q]];if(j!==NONE)list.push(j);}
  }
  start[n]=list.length;
  const readerStart=new Int32Array(n+1),waiting=new Int32Array(n);
  for(const j of list)readerStart[j+1]++;
  for(let i=0;i<n;i++){readerStart[i+1]+=readerStart[i];waiting[i]=start[i+1]-start[i];}
  const readers=new Int32Array(list.length),fill=readerStart.slice(0,n),ready=[];
  for(let i=0;i<n;i++){for(let q=start[i];q<start[i+1];q++)readers[fill[list[q]]++]=i;if(!waiting[i])ready.push(i);}
  let sorted=0;
  while(ready.length){
    const i=ready.pop();sorted++;
    for(let q=readerStart[i];q<readerStart[i+1];q++)if(!--waiting[readers[q]])ready.push(readers[q]);
  }
  const report={events:n,directLinks:list.length,acyclic:sorted===n,locallyFinite:true};
  if(n>relationLimit)return report;
  const W=n+31>>>5,rows=new Array(n),stack=[];
  let orderedPairs=0,largestPast=0,irreflexive=true,antisymmetric=true,transitive=true;
  for(let i=0;i<n;i++){
    const row=rows[i]=new Uint32Array(W);
    for(let q=start[i];q<start[i+1];q++)stack.push(list[q]);
    while(stack.length){
      const j=stack.pop();
      if(row[j>>>5]>>>(j&31)&1)continue;
      row[j>>>5]|=1<<(j&31);
      for(let q=start[j];q<start[j+1];q++)stack.push(list[q]);
    }
    if(row[i>>>5]>>>(i&31)&1)irreflexive=false;
  }
  const inside=(small,large)=>{for(let w=0;w<W;w++)if(small[w]&~large[w])return false;return true;};
  for(let i=0;i<n;i++){
    const row=rows[i];
    let count=0;
    for(let q=start[i];q<start[i+1];q++){const j=list[q];if(!(row[j>>>5]>>>(j&31)&1)||!inside(rows[j],row))transitive=false;}
    for(let w=0;w<W;w++){
      let word=row[w];
      while(word){
        const j=(w<<5)+31-Math.clz32(word&-word);word&=word-1;count++;
        if(rows[j][i>>>5]>>>(i&31)&1)antisymmetric=false;
        if(pairwise&&!inside(rows[j],row))transitive=false;
      }
    }
    orderedPairs+=count;largestPast=Math.max(largestPast,count+1);
  }
  return Object.assign(report,{irreflexive,antisymmetric,transitive,orderedPairs,largestPast,pairwise});
}

const popcount=v=>{v-=v>>>1&0x55555555;v=(v&0x33333333)+(v>>>2&0x33333333);return (v+(v>>>4)&0x0f0f0f0f)*0x01010101>>>24;};

// An exact sum of non-negative integers held as doubles. Totals beyond 2^53 are returned as decimal strings.
function total(values,from=0,to=values.length){
  let big=0n,carry=0;
  for(let i=from;i<to;i++){carry+=values[i];if(carry>2**50){big+=BigInt(carry);carry=0;}}
  big+=BigInt(carry);
  return big<=BigInt(Number.MAX_SAFE_INTEGER)?Number(big):big.toString();
}

// Counts on a scope returned by scopeEvents. Those scopes are convex, so the order
// between two of their events never passes through an event outside them.
// `pairs` adds the ordered-pair, link and chain counts. `keep` retains every event's
// set of earlier events for `related` and the interval census. Without it a set is
// released once the last event that reads it has been counted.
export function orderStatistics(set,members,{pairs=true,keep=members.length<=relationLimit,spectrum=keep&&members.length<=spectrumLimit}={}){
  const n=members.length,{parentStart,parents}=set,local=new Int32Array(set.size).fill(NONE);
  members.forEach((x,i)=>{local[x]=i;});
  const height=new Int32Array(n),readers=new Int32Array(n),sources=new Uint32Array(n),owners=new Set(),layers=[];
  let directLinks=0,longest=0;
  for(let i=0;i<n;i++){
    const x=members[i];
    owners.add(set.owner[x]);layers[set.version[x]]=(layers[set.version[x]]??0)+1;
    let h=1;
    for(let q=parentStart[x];q<parentStart[x+1];q++){
      const j=local[parents[q]];
      if(j===NONE)continue;
      directLinks++;sources[i]++;readers[j]++;h=Math.max(h,height[j]+1);
    }
    height[i]=h;longest=Math.max(longest,h);
  }
  const result={events:n,owners:owners.size,eventsPerVersion:Array.from(layers,v=>v??0),directLinks,longestChain:longest,perEvent:{height,sources}};
  if(!pairs||n<2)return result;
  if(spectrum&&!keep)throw Error('The interval census needs the retained order.');
  // rows[i] holds the events below event i as bits. An event only has earlier
  // events below it, so its row ends at its own word.
  // below[i] counts the events under event i. ending3[i] and ending4[i] count the
  // chains of three and four events whose latest event is i.
  const rows=new Array(n),below=new Float64Array(n),ending3=new Float64Array(n),ending4=new Float64Array(n),linksInto=new Uint32Array(n),mine=[];
  for(let i=0;i<n;i++){
    const x=members[i],row=new Uint32Array((i>>>5)+1);
    mine.length=0;
    for(let q=parentStart[x];q<parentStart[x+1];q++){
      const j=local[parents[q]];
      if(j===NONE)continue;
      mine.push(j);
      const from=rows[j];
      for(let w=0;w<from.length;w++)row[w]|=from[w];
    }
    // A direct link is a link of the order unless another source of the same event lies above it.
    for(const j of mine)if(!mine.some(k=>k>j&&rows[k][j>>>5]>>>(j&31)&1))linksInto[i]++;
    let count=0,three=0,four=0;
    for(let w=0;w<row.length;w++){
      let word=row[w];
      while(word){
        const j=(w<<5)+31-Math.clz32(word&-word);
        word&=word-1;count++;three+=below[j];four+=ending3[j];
      }
    }
    below[i]=count;ending3[i]=three;ending4[i]=four;
    row[i>>>5]|=1<<(i&31);
    if(keep||readers[i])rows[i]=row;
    if(!keep)for(const j of mine)if(!--readers[j])rows[j]=null;
  }
  const ordered=total(below),links=linksInto.reduce((sum,v)=>sum+v,0),all=n*(n-1)/2;
  Object.assign(result,{ordered,unordered:all-ordered,orderingFraction:ordered/all,links,
    chains:[n,ordered,total(ending3),total(ending4)]});
  Object.assign(result.perEvent,{below,ending3,ending4,linksInto});
  if(!keep)return result;
  result.related=(i,j)=>i===j||(i<j?rows[j][i>>>5]>>>(i&31)&1:rows[i][j>>>5]>>>(j&31)&1)===1;
  if(spectrum){
    // intervals[m] counts the ordered pairs with exactly m events strictly between them.
    const W=n+31>>>5,up=new Uint32Array(n*W),intervals=[];
    for(let i=0;i<n;i++)for(let w=0;w<rows[i].length;w++){
      let word=rows[i][w];
      while(word){const j=(w<<5)+31-Math.clz32(word&-word);word&=word-1;up[j*W+(i>>>5)]|=1<<(i&31);}
    }
    for(let i=0;i<n;i++)for(let w=0;w<rows[i].length;w++){
      let word=rows[i][w];
      while(word){
        const j=(w<<5)+31-Math.clz32(word&-word);word&=word-1;
        if(j===i)continue;
        let between=-2;
        for(let v=j>>>5;v<rows[i].length;v++)between+=popcount(rows[i][v]&up[j*W+v]);
        intervals[between]=(intervals[between]??0)+1;
      }
    }
    result.intervals=Array.from(intervals,v=>v??0);
  }
  return result;
}

// One row per version of the observer: its closed interval from the home record, or its
// whole past, at that tip. A pair, a link or a chain enters a scope together with its
// latest event, so one pass at the last tip serves every row.
export function growth(set,{scope='interval',pairs=true}={}){
  if(scope!=='interval'&&scope!=='past')throw Error('Growth is counted on the interval or on the past.');
  const members=scopeEvents(set,{scope}),counted=orderStatistics(set,members,{pairs,keep:false}),{perEvent}=counted;
  const span=set.tip+1,bucket=()=>new Float64Array(span),sum={events:bucket(),owners:bucket(),directLinks:bucket(),ordered:bucket(),links:bucket(),chains3:bucket()};
  const four=Array.from({length:span},()=>0n),tallest=new Int32Array(span),entered=new Map();
  members.forEach((x,i)=>{
    const k=set.firstTip[x],owner=set.owner[x];
    sum.events[k]++;sum.directLinks[k]+=perEvent.sources[i];tallest[k]=Math.max(tallest[k],perEvent.height[i]);
    if(!entered.has(owner)||entered.get(owner)>k)entered.set(owner,k);
    if(!perEvent.below)return;
    sum.ordered[k]+=perEvent.below[i];sum.links[k]+=perEvent.linksInto[i];sum.chains3[k]+=perEvent.ending3[i];four[k]+=BigInt(perEvent.ending4[i]);
  });
  for(const k of entered.values())sum.owners[k]++;
  const rows=[],run={events:0,owners:0,directLinks:0,ordered:0,links:0,chains3:0};
  let chains4=0n,longest=0;
  for(let version=0;version<span;version++){
    const added=sum.events[version];
    for(const name of Object.keys(run))run[name]+=sum[name][version];
    chains4+=four[version];longest=Math.max(longest,tallest[version]);
    const row={version,events:run.events,added,owners:run.owners,directLinks:run.directLinks,longestChain:longest};
    if(perEvent.below||run.events<2){
      const n=run.events,all=n*(n-1)/2;
      Object.assign(row,{ordered:run.ordered,orderingFraction:all?run.ordered/all:null,links:run.links,
        chains:[n,run.ordered,run.chains3,chains4<=BigInt(Number.MAX_SAFE_INTEGER)?Number(chains4):chains4.toString()]});
      // Every other event of the closed interval lies between its two ends.
      if(scope==='interval'&&n>3){
        const inside=n-2,between=run.ordered-2*inside-1;
        Object.assign(row,{interiorEvents:inside,interiorOrdered:between,interiorFraction:between/(inside*(inside-1)/2)});
      }
    }
    rows.push(row);
  }
  return rows;
}

// Ordering fraction of points sprinkled uniformly into a causal interval of flat
// d-dimensional spacetime, counted as ordered pairs over all pairs (Meyer 1988).
const lanczos=[0.99999999999980993,676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61502916214059,12.507343278686905,-0.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7];
function logGamma(x){
  if(x<.5)return Math.log(Math.PI/Math.sin(Math.PI*x))-logGamma(1-x);
  x-=1;
  let a=lanczos[0];
  for(let i=1;i<9;i++)a+=lanczos[i]/(x+i);
  return .5*Math.log(2*Math.PI)+(x+.5)*Math.log(x+7.5)-(x+7.5)+Math.log(a);
}
export const flatOrderingFraction=d=>Math.exp(logGamma(d+1)+logGamma(d/2)-logGamma(1.5*d))/2;
// The flat dimension whose sprinkled interval has this ordering fraction.
export function myrheimMeyer(fraction){
  if(!(fraction>0&&fraction<=1))return null;
  let lo=1,hi=64;
  if(fraction<flatOrderingFraction(hi))return null;
  for(let i=0;i<80;i++){const mid=(lo+hi)/2;if(flatOrderingFraction(mid)>fraction)lo=mid;else hi=mid;}
  return (lo+hi)/2;
}

// Compare the recorded order with the cones of a supplied flat chart. `point(x)` gives
// integer coordinates [t,x,y,z] as safe integers, BigInts or decimal strings. The sign of
// every separation is decided in exact integer arithmetic. A chart agrees on a pair when a
// recorded order runs forward inside the cone, or when an unordered pair lies outside it.
// Pairs on the light cone are counted apart, by whether the record orders them.
const exact=v=>{
  if(typeof v==='bigint')return v;
  if(typeof v==='number'&&Number.isSafeInteger(v)||typeof v==='string'&&/^-?\d+$/.test(v))return BigInt(v);
  throw Error('Chart coordinates must be integers. Scale the chart to integer units.');
};
export function chartAgreement(members,statistics,point){
  if(!statistics.related)throw Error('This scope is counted without the retained order. Choose a smaller scope for a chart comparison.');
  const at=Array.from(members,x=>Array.from(point(x),exact)),width=at[0]?.length??2;
  if(width<2||at.some(p=>p.length!==width))throw Error('Every chart point has a time and the same number of chart coordinates.');
  // Below 2^22 every difference, square and sum over up to sixteen directions stays an exact double. Larger
  // coordinates are scored in whole-number arithmetic of any size.
  const small=at.every(p=>p.every(v=>v>-(2n**22n)&&v<2n**22n)),zero=small?0:0n,rows=small?at.map(p=>p.map(Number)):at;
  const result={pairs:0,agree:0,timelikeOrdered:0,spacelikeUnordered:0,lightlikeOrdered:0,lightlikeUnordered:0,misses:0};
  for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
    const a=rows[i],b=rows[j],t=b[0]-a[0];
    let interval=t*t;
    for(let k=1;k<width;k++){const x=b[k]-a[k];interval-=x*x;}
    // Events are listed by version, so a recorded order always runs from i to j.
    const ordered=statistics.related(i,j);
    result.pairs++;
    if(interval>zero){if(ordered&&t>zero)result.timelikeOrdered++;else result.misses++;}
    else if(interval<zero){if(ordered)result.misses++;else result.spacelikeUnordered++;}
    else if(!ordered&&t!==zero)result.lightlikeUnordered++;
    else if(ordered&&t>zero)result.lightlikeOrdered++;
    else result.misses++;
  }
  result.agree=result.timelikeOrdered+result.spacelikeUnordered;
  return result;
}

// The order as plain data. Field names follow the research repository's export. The record
// states its reading rule, the requested and the last certified version, and the cut it was
// read on, so a certified part of an open cut cannot pass for a settled run. `source` names
// the release, run and manifest digest of the records behind the cut.
export function orderRecord(set,members,{addressBase,scope,tip=set.tip,source}={}){
  if(!source||typeof source!=='object')throw Error('Name the release, run and manifest digest of the records.');
  const local=new Int32Array(set.size).fill(NONE),covers=[],{wiring}=set;
  members.forEach((x,i)=>{local[x]=i;});
  members.forEach((x,i)=>{
    for(let q=set.parentStart[x];q<set.parentStart[x+1];q++){const j=local[set.parents[q]];if(j!==NONE)covers.push([j,i]);}
  });
  const observer=set.observer==null?{}:{center_offset:set.observer,tip_version:tip,requested_tip_version:set.requestedTip,
    last_certified_version:set.certifiedThrough,journal_sealed:set.sealed};
  return {schema:'ldc.observer-causal-set.v2',source,key_offset_base:addressBase==null?null:String(addressBase),rule:set.rule,scope,...observer,
    cut_owners:wiring.size,cut_open_owners:wiring.open.reduce((sum,v)=>sum+v,0),
    events_owner_offset_and_version:Array.from(members,x=>[set.offsetOf(x),set.version[x]]),
    covers_earlier_later_indices:covers};
}
