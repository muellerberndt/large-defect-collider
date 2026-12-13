// Causal set replays of Reciprocal Seam v4. Every record, link, count and score comes from the v4 reader
// (v4-causal-set.js), which executes the transactions of the protected journal. The diagram is the shared causal
// view, which draws the order it is given. The sphere chart is fitted to the separations in the v4 records by
// the shared classical scaling (consensus-sphere.js), a description method that reads no record.
import {sphereWiring,cameraWiring,runJournals,causalOrder,downSet,closure} from './v4-causal-set.js';
import {directionsFromSeparations,spherePoint,flatChart,flatChartsCompared} from './consensus-sphere.js';
import {prepareScene} from './causal-view.js';

const number=new Intl.NumberFormat('en-US'),count=(n,word,many=word+'s')=>number.format(n)+' '+(n===1?word:many);
const list=items=>items.length<2?items.join(''):items.slice(0,-1).join(', ')+' and '+items.at(-1);
const sentence=text=>text[0].toUpperCase()+text.slice(1);
const NEVER=0x7fffffff;
export const v4CausalLimits={interval:32,past:24};

const nameOf=camera=>key=>camera.board==='l202'?key===camera.center?'observer 0':'observer …'+String(key).slice(-4):'observer '+key;
const recordName=(set,x)=>set.seal[x]?'seal':'version '+set.version[x];
const summary='Each dot is one record of one observer: its home record, a version or its seal. Height is that observer’s own count of comparisons. A line joins a record to an earlier record it read: its own previous record, or a neighbour’s record under the chosen reading. The two horizontal directions place each observer over its cell of the screen. They are no measured distance. Drag to turn, scroll to zoom, select a dot to see what lies below and above it.';

// Display placement of the owners around the observer, in units of the typical spacing of one enrolled gateway.
// A slice uses its screen chart. A complete sphere is unrolled around the observer with the angle as radius.
function placement(camera,observer,hops){
  const cells=new Map(camera.cells.map(c=>[c.offset,c])),home=cells.get(observer),flat=camera.board==='l202',points=new Map();
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n);};
  const up=flat?null:unit(home.world),seed=flat?null:Math.abs(up[2])<.9?[0,0,1]:[1,0,0];
  const east=flat?null:unit(seed.map((v,i)=>v-dot(seed,up)*up[i]));
  const north=flat?null:[up[1]*east[2]-up[2]*east[1],up[2]*east[0]-up[0]*east[2],up[0]*east[1]-up[1]*east[0]];
  const ratios=[];
  for(const [key,hop] of hops){
    const cell=cells.get(key);let x,y;
    if(flat){x=cell.tangent[0]-home.tangent[0];y=cell.tangent[1]-home.tangent[1];}
    else{
      const w=unit(cell.world),angle=Math.acos(Math.max(-1,Math.min(1,dot(w,up)))),side=w.map((v,i)=>v-dot(w,up)*up[i]),length=Math.hypot(...side)||1;
      x=angle*dot(side,east)/length;y=angle*dot(side,north)/length;
    }
    points.set(key,[x,y]);
    if(hop>0&&hop<NEVER)ratios.push(Math.hypot(x,y)/hop);
  }
  ratios.sort((a,b)=>a-b);
  const spacing=ratios[ratios.length>>1]||1;
  for(const p of points.values()){p[0]/=spacing;p[1]/=spacing;}
  return points;
}

// The first version of the observer whose past holds each record, or NEVER.
function firstTips(set,observer,tip){
  const first=new Int32Array(set.size).fill(NEVER),stack=[];
  for(let k=0;k<=tip;k++){
    const x=set.id(observer,k);
    if(x<0)break;
    stack.push(x);
    while(stack.length){
      const y=stack.pop();
      if(first[y]!==NEVER)continue;
      first[y]=k;
      for(let q=set.parentStart[y];q<set.parentStart[y+1];q++)if(first[set.parents[q]]===NEVER)stack.push(set.parents[q]);
    }
  }
  return first;
}

function sceneOf(camera,set,members,options){
  const name=nameOf(camera),observer=options.observer,place=new Float32Array(3*set.size);
  const points=options.points;
  let radius=1,height=1,floor=0;
  for(const x of members){
    const [px,py,pz=set.version[x]]=options.at?options.at(x):points.get(set.offsetOf(x));
    place[3*x]=px;place[3*x+1]=py;place[3*x+2]=pz;
    radius=Math.max(radius,Math.hypot(px,py));floor=Math.min(floor,pz);
  }
  for(const x of members){place[3*x+2]-=floor;height=Math.max(height,place[3*x+2]);}
  const describe=x=>{
    const who=name(set.offsetOf(x)),k=set.version[x];
    if(!k)return sentence(who)+', home record. It holds this owner’s own starting load and no report from another owner.';
    const sources=Array.from(set.parents.subarray(set.parentStart[x],set.parentStart[x+1]),q=>set.offsetOf(q)===set.offsetOf(x)?'its own '+recordName(set,q):(set.seal[q]?'the seal':'version '+set.version[q])+' of '+name(set.offsetOf(q)));
    const what=set.seal[x]?'seal, written after version '+(k-1)+' when a comparison added no origin':'version '+k;
    const entry=options.appear[x]!==NEVER&&set.offsetOf(x)!==observer?' It enters the past of '+name(observer)+' at that observer’s version '+options.appear[x]+'.':'';
    return sentence(who)+', '+what+'. It read '+list(sources)+'.'+entry;
  };
  return prepareScene({set,members,place,radius,height,describe,appear:options.appear,own:options.own,axis:options.axis,
    captions:options.captions,summary:options.summary,legend:options.legend});
}
const ownRecords=(set,first)=>Uint8Array.from({length:set.size},(_,x)=>set.offsetOf(x)===first?1:0);
const ownLine=(set,observer,tip)=>Int32Array.from({length:tip+1},(_,k)=>set.id(observer,k));
function screenOf(camera,owners){
  const inside=new Set(owners);
  return {...camera,cells:camera.cells.filter(c=>inside.has(c.offset)),gateways:camera.gateways.filter(g=>inside.has(g.a)&&inside.has(g.b))};
}

// The owners that can write a record in the past of the observer's version `tip`, and the last version each of
// them needs: an owner that a record reaches after h consultations needs versions through tip - h. The bound only
// limits the run. Every record in it is written by the transactions.
function boundedRun(wiring,observer,tip){
  const start=wiring.index.get(observer);
  if(start==null)throw Error('The observer is outside this cut.');
  const hop=new Int32Array(wiring.size).fill(-1),queue=[start],owners=[];hop[start]=0;
  for(let h=0;h<queue.length;h++){
    const u=queue[h];owners.push(u);
    if(hop[u]===tip)continue;
    for(let s=0;s<3;s++){const p=wiring.peers[3*u+s];if(p>=0&&hop[p]<0){hop[p]=hop[u]+1;queue.push(p);}}
  }
  const cap=new Int32Array(wiring.size);
  for(const u of owners)cap[u]=tip-hop[u];
  return {owners:owners.sort((a,b)=>a-b),cap};
}

// Observer 0's records on a cut, version by version, with every record that reaches them.
export function growthReplay(camera,{observer=camera.center,tip=16,scope='interval',rule='credited'}={}){
  tip=Math.max(1,Math.min(tip,v4CausalLimits[scope]??16));
  const wiring=cameraWiring(camera),bounded=boundedRun(wiring,observer,tip);
  const journals=runJournals(wiring,bounded),set=causalOrder(journals,{rule}),name=nameOf(camera),who=name(observer);
  if(set.id(observer,tip)<0)throw Error('The records of '+who+' end before version '+tip+'.');
  const home=set.id(observer,0),apex=set.id(observer,tip);
  // The interval holds the records above the observer's home record and below its tip.
  const above=new Uint8Array(set.size);
  if(scope==='interval'){
    const stack=[home];above[home]=1;
    while(stack.length){const y=stack.pop();for(let q=set.childStart[y];q<set.childStart[y+1];q++){const c=set.children[q];if(!above[c]){above[c]=1;stack.push(c);}}}
  }
  const inScope=x=>scope==='past'||above[x]===1;
  const members=Int32Array.from(downSet(set,apex).filter(inScope)),order=closure(set,members),appear=firstTips(set,observer,tip);
  // Every owner with a record in view, at the version of the observer that first holds its home record.
  const hops=new Map();
  for(const x of members){const key=set.offsetOf(x);if(!hops.has(key))hops.set(key,appear[set.id(key,0)]);}
  const scene=sceneOf(camera,set,members,{observer,appear,own:ownRecords(set,observer),axis:ownLine(set,observer,tip),summary,points:placement(camera,observer,hops),
    captions:[[home,'home record'],[apex,'version '+tip]]});
  const frames=[];let before=0;
  for(let k=0;k<=tip;k++){
    const inside=[];
    for(let i=0;i<members.length;i++)if(appear[members[i]]<=k)inside.push(i);
    const mask=new Uint32Array(order.words);
    for(const i of inside)mask[i>>>5]|=1<<(i&31);
    let ordered=0,links=0;
    for(const i of inside){
      const row=i*order.words;
      for(let w=0;w<order.words;w++){let v=order.rows[row+w]&mask[w];v-=v>>>1&0x55555555;v=(v&0x33333333)+(v>>>2&0x33333333);ordered+=((v+(v>>>4)&0xF0F0F0F)*0x1010101)>>>24;}
      const x=members[i];
      for(let q=set.parentStart[x];q<set.parentStart[x+1];q++){const j=order.at[set.parents[q]];if(j>=0&&appear[set.parents[q]]<=k)links++;}
    }
    const events=inside.length,added=events-before;before=events;
    const where=scope==='past'?count(events,'record')+' lie below it':count(events,'record')+' lie between its home record and this one';
    frames.push({scene:0,step:k,label:'Version '+k,
      screen:k?'+'+count(added,'record')+' · '+number.format(events)+' in '+(scope==='past'?'the past':'the interval'):'Home record of '+who,
      reading:k?sentence(who)+', version '+k+'. '+sentence(where)+', joined by '+count(links,'link')+'. '+count(ordered,'pair is','pairs are')+' ordered and '+number.format(events*(events-1)/2-ordered)+' are unordered.'
        :sentence(who)+' starts with its home record. Each later version adds the records that reach it.',
      activeOffsets:[...new Set(Array.from(members).filter(x=>appear[x]===k).map(x=>set.offsetOf(x)))]});
  }
  return {scenes:[scene],frames,screen:screenOf(camera,[...hops.keys()]),scope,rule,set,journals,members,
    meta:(scope==='past'?'Whole past':'Between two records')+' · '+(rule==='credited'?'credited reports':'all consultations')+' · v4 reader',
    description:'The order of '+who+'’s records through its version '+tip+', read by the v4 reader from '+count(journals.commits,'transaction')+' of '+count(journals.size,'owner')+' on this cut.'};
}

// Scores of the sphere chart and of the best chart without places on every pair of versioned records of the
// component, against the order that the reader returns. latest[x * m + b] is the latest version of b below or at
// record x, or -1. A chart orders two records of different observers when their versions differ by at least its
// threshold. Two records of one observer are always ordered.
export function chartScores(set,members,component,keys,index,last,threshold,antipodal){
  const m=component.length,local=new Int32Array(set.size).fill(-1),latest=new Int16Array(set.size*m).fill(-1);
  for(const x of members)local[x]=index.get(set.offsetOf(x));
  let pairs=0,same=0;
  // Members are listed by height, so every parent comes first. A seal carries what it read.
  for(const x of members){
    const row=x*m;
    for(let q=set.parentStart[x];q<set.parentStart[x+1];q++){
      const p=set.parents[q],from=p*m;
      for(let b=0;b<m;b++)if(latest[from+b]>latest[row+b])latest[row+b]=latest[from+b];
    }
    if(!set.seal[x])latest[row+local[x]]=set.version[x];
  }
  const versioned=Array.from(members).filter(x=>!set.seal[x]);
  for(let a=0;a<m;a++)same+=(last[a]+1)*last[a]/2;
  let total=0;for(let a=0;a<m;a++)total+=last[a]+1;
  pairs=total*(total-1)/2;
  // missed[t]: pairs that a chart without places at threshold t gets wrong. Every pair counts once, at its later record.
  const missed=new Float64Array(antipodal+3);let sphereMissed=0;
  for(const x of versioned){
    const a=local[x],u=set.version[x],row=x*m;
    for(let b=0;b<m;b++){
      if(b===a)continue;
      const below=latest[row+b]+1,cap=last[b]+1,c=Math.max(0,Math.min(cap,u-threshold[a*m+b]+1));
      sphereMissed+=Math.abs(below-c);
      for(let t=1;t<=antipodal+1;t++)missed[t]+=Math.abs(below-Math.max(0,Math.min(cap,u-t+1)));
    }
  }
  let placeless=0;for(let t=1;t<=antipodal+1;t++)placeless=Math.max(placeless,pairs-missed[t]);
  return {pairs,sphere:pairs-sphereMissed,placeless,same};
}

// The history that all observers of a complete sphere agree on, read from every journal of the sphere, and the
// versioned records in the sphere chart with three directions of space.
export function consensusReplay(camera,sphere,{observer=0}={}){
  const wiring=sphereWiring(sphere),journals=runJournals(wiring),set=causalOrder(journals,{rule:'consultations'}),name=nameOf(camera),who=name(observer);
  const root=journals.local[wiring.index.get(observer)],m0=journals.size;
  // The component of the observer: the owners whose home record its journal holds.
  const component=[];for(let o=0;o<m0;o++)if(journals.held(root,o)>=0)component.push(o);
  const m=component.length,inComponent=new Uint8Array(m0);component.forEach(o=>{inComponent[o]=1;});
  for(const a of component)for(const b of component)if(journals.held(a,b)<0)throw Error('Two observers of one component do not hold each other’s home records.');
  // Separations: the version at which each observer of a pair first holds the other's home record.
  const separation=new Int16Array(m*m),last=new Int16Array(m);
  component.forEach((a,i)=>{component.forEach((b,j)=>{separation[i*m+j]=journals.held(a,b);});last[i]=journals.last[a];});
  for(let i=0;i<m;i++)for(let j=0;j<m;j++)if(separation[i*m+j]!==separation[j*m+i])throw Error('Two observers first hold each other’s home records at different versions.');
  let antipodal=0,versioned=0;for(let i=0;i<m;i++){antipodal=Math.max(antipodal,last[i]);versioned+=last[i]+1;}
  const keys=component.map(o=>journals.keyOf(o)),model={observers:m,keys,separation,last,antipodal,records:versioned,gatewaysPerRadian:(antipodal+1)/Math.PI};
  const members=Int32Array.from({length:set.size},(_,x)=>x).filter(x=>inComponent[set.owner[x]]),order=closure(set,members),R=members.length;
  const seals=members.filter(x=>set.seal[x]).length;
  // Each observer's latest record at its own count k: its version k, or its seal once it has sealed.
  const latest=(o,k)=>set.id(journals.keyOf(o),Math.min(k,set.top[o]));
  const share=new Int16Array(m*m);
  for(let i=0;i<m;i++)for(let j=i+1;j<m;j++){
    let best=NEVER;const a=component[i],b=component[j];
    for(const o of component){const v=Math.max(journals.held(a,o),journals.held(b,o));if(v<best)best=v;}
    share[i*m+j]=best;
  }
  const rows=[],common=new Uint32Array(order.words),maxTop=Math.max(...component.map(o=>set.top[o]));
  for(let k=0;k<=maxTop;k++){
    let complete=0,sharing=0,joint=0,every=0;
    for(let i=0;i<m;i++){const a=component[i];joint+=Math.min(k,set.top[a])+1;let full=true;for(const o of component)if(journals.held(a,o)>k){full=false;break;}if(full)complete++;}
    for(let i=0;i<m;i++)for(let j=i+1;j<m;j++)if(share[i*m+j]<=k)sharing++;
    common.fill(0xffffffff);
    for(const a of component){
      const x=order.at[latest(a,k)],row=x*order.words,own=new Uint32Array(order.words);
      own.set(order.rows.subarray(row,row+order.words));own[x>>>5]|=1<<(x&31);
      for(let w=0;w<order.words;w++)common[w]&=own[w];
    }
    for(let w=0;w<order.words;w++){let v=common[w];if(w===order.words-1&&R%32)v&=(1<<(R%32))-1>>>0;v-=v>>>1&0x55555555;v=(v&0x33333333)+(v>>>2&0x33333333);every+=((v+(v>>>4)&0xF0F0F0F)*0x1010101)>>>24;}
    rows.push({version:k,complete,sharing,joint,every});
  }
  const places=directionsFromSeparations(model),index=new Map(keys.map((key,i)=>[key,i])),home=index.get(observer);
  // The sphere unrolled around the observer from the places that the separations give.
  const p=places[home],ahead=Math.abs(p[2])<.9?[0,0,1]:[1,0,0],along=ahead[0]*p[0]+ahead[1]*p[1]+ahead[2]*p[2];
  const east=ahead.map((v,k)=>v-along*p[k]),length=Math.hypot(...east);for(let k=0;k<3;k++)east[k]/=length;
  const north=[p[1]*east[2]-p[2]*east[1],p[2]*east[0]-p[0]*east[2],p[0]*east[1]-p[1]*east[0]],points=new Map();
  keys.forEach((key,i)=>{
    const n=places[i],angle=Math.acos(Math.max(-1,Math.min(1,n[0]*p[0]+n[1]*p[1]+n[2]*p[2]))),turn=Math.atan2(n[0]*north[0]+n[1]*north[1]+n[2]*north[2],n[0]*east[0]+n[1]*east[1]+n[2]*east[2]);
    points.set(key,[model.gatewaysPerRadian*angle*Math.cos(turn),model.gatewaysPerRadian*angle*Math.sin(turn)]);
  });
  const appear=Int32Array.from(set.version),own=ownRecords(set,observer),axis=ownLine(set,observer,set.top[journals.local[wiring.index.get(observer)]]);
  const drawing='Each dot is one record of one observer: its home record, a version or its seal. A line joins a record to the records it read: its own previous record and the records of its enrolled neighbours, or a neighbour’s seal where that neighbour has closed. Drag to turn, scroll to zoom, select a dot to see what lies below and above it.';
  const orderScene=sceneOf(camera,set,members,{observer,appear,own,axis,points,captions:[[set.id(observer,0),who]],
    summary:drawing+' Height is each observer’s own count of comparisons. The two horizontal directions unroll the sphere around '+who+': the distance from its line is the angle between two places, which the chart fits to the separations of all pairs. It is no measured range.'});
  const charted=members.filter(x=>!set.seal[x]);
  const chartScene=sceneOf(camera,set,charted,{observer,appear,own,points,captions:[[set.id(observer,0),who]],
    at:x=>spherePoint(model,places[index.get(set.offsetOf(x))],set.version[x]).slice(1),
    summary:drawing.replace(', a version or its seal',' or a version')+' The three directions are the space directions of the sphere chart, which places the versioned records. Every observer stays on one direction from the centre, and the records of one version lie on one sphere. A chart time is no clock, a chart distance is no measured range and the number of chart directions is no measured dimension.'});
  const writing=k=>keys.filter((_,i)=>set.top[component[i]]>=k),pairs=m*(m-1)/2;
  const frames=rows.map(row=>{
    const k=row.version,closing=component.filter(o=>set.seal[latest(o,k)]&&set.top[o]===k).length;
    return {scene:0,step:k,label:'Each observer at its own count '+k,
      screen:number.format(row.sharing)+' of '+number.format(pairs)+' pairs share an origin',
      reading:'Every observer at its own count '+k+'. A count is one observer’s own comparisons, and the row names no common time. '+
        count(row.sharing,'pair')+' of observers share an origin, of '+number.format(pairs)+'. '+
        (row.complete?count(row.complete,'observer holds','observers hold')+' every origin of the sphere. ':'')+
        (closing?count(closing,'observer writes its seal','observers write their seals')+' at this count: '+(closing===1?'its':'their')+' comparison added no origin. ':'')+
        'The joint history holds '+count(row.joint,'record')+', and '+number.format(row.every)+' of them lie in every history.'+
        (k===maxTop?' Every journal has sealed. The histories form one order, of which each is a past-closed part. The agreement follows from the journal rule, which copies records, and is no independent measurement.':''),
      activeOffsets:writing(k)};
  });
  // Scores of the charts, against the order of the versioned records that the v4 reader returns.
  const chartIndex=new Int32Array(set.size).fill(-1);charted.forEach((x,i)=>{chartIndex[x]=i;});
  const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,a[0]*b[0]+a[1]*b[1]+a[2]*b[2])));
  const threshold=new Int16Array(m*m);
  for(let i=0;i<m;i++)for(let j=0;j<m;j++)threshold[i*m+j]=i===j?0:Math.max(1,Math.ceil(model.gatewaysPerRadian*angle(places[i],places[j])-1e-9));
  // On one observer's chain the records below any record form a prefix of its versions, because each version
  // reads its own previous one. So a pair of versioned records of observers a and b is scored through the latest
  // version of b below each record of a, which one pass over the order gives.
  const {sphere:keptSphere,placeless:floorBest,pairs:totalPairs}=chartScores(set,members,component,keys,index,last,threshold,antipodal);
  let error=0;for(let i=0;i<m;i++)for(let j=i+1;j<m;j++)error+=Math.abs(threshold[i*m+j]-separation[i*m+j]);
  // The observer's own flat chart with two directions of space, scored on the pairs of records inside it.
  let far=0;for(let b=1;b<m;b++)if(separation[home*m+b]>separation[home*m+far])far=b;
  const mine=flatChart(model,places,{pole:home}),other=flatChart(model,places,{pole:far}),compared=flatChartsCompared(model,mine,other);
  if(compared.ordered_alike!==compared.pairs_inside_both)throw Error('Two observers’ own charts order a pair of records differently.');
  // flatChart lists the records observer by observer and version by version.
  const rowOf=[];for(let i=0;i<m;i++)for(let v=0;v<=last[i];v++)rowOf.push(set.id(keys[i],v));
  let inside=0,keptInside=0;
  const held=[],{rows:bits,words}=order;for(let i=0;i<rowOf.length;i++)if(mine.within[i])held.push(i);
  const pts=mine.points;
  for(let p=0;p<held.length;p++){
    const i=held[p],xi=order.at[rowOf[i]],rowI=xi*words,ti=pts[3*i],xi1=pts[3*i+1],yi=pts[3*i+2];
    for(let q=p+1;q<held.length;q++){
      const j=held[q],xj=order.at[rowOf[j]];
      const forward=bits[xj*words+(xi>>>5)]>>>(xi&31)&1,backward=bits[rowI+(xj>>>5)]>>>(xj&31)&1;
      const dt=pts[3*j]-ti,dx=pts[3*j+1]-xi1,dy=pts[3*j+2]-yi,space=dx*dx+dy*dy;
      const o=dt*dt<space*(1-1e-9)||dt*dt+space<1e-18?0:dt>0?1:-1;
      if(forward?o>0:backward?o<0:o===0)keptInside++;
      inside++;
    }
  }
  const percent=v=>(100*v).toFixed(1)+' percent';
  for(let k=0;k<=antipodal;k++){
    const radius=1/Math.cos((k-antipodal/2)/model.gatewaysPerRadian);
    frames.push({scene:1,step:k,label:'Sphere chart at the records of version '+k,screen:'Three directions of space · sphere of radius '+radius.toFixed(2),activeOffsets:writing(k),
      reading:'The agreed versioned records as events of flat spacetime with three directions of space. Every observer stays on one direction, fitted to the separations in the v4 records. The records of version '+k+' lie on a sphere of radius '+radius.toFixed(2)+
        ', which shrinks through the first half of the versions and grows through the second. The chart time is a function of the version and no multiple of it.'});
  }
  frames.push({scene:1,step:antipodal,label:'What the charts predict',screen:'Sphere chart keeps '+percent(keptSphere/totalPairs)+' of the pairs',activeOffsets:[observer,keys[far]],
    reading:'A chart predicts, for every pair of versioned records, whether one has been read into the other. Scored against the order that the v4 reader returns, the sphere chart keeps '+number.format(keptSphere)+' of '+number.format(totalPairs)+' pairs, '+percent(keptSphere/totalPairs)+
      ', and predicts the version of a first receipt to '+(error/pairs).toFixed(1)+' versions on average. A chart without places keeps '+percent(floorBest/totalPairs)+'. Neither keeps every pair: the gateways between two observers are a count and no round distance. '+
      'Each observer also has a flat chart of its own with two directions of space, in which it rests at the centre. That of '+who+' holds '+number.format(mine.inside)+' of the '+number.format(versioned)+' versioned records and keeps '+
      percent(keptInside/inside)+' of the pairs inside. It and the chart of '+name(keys[far])+', the farthest observer, order all '+number.format(compared.pairs_inside_both)+
      ' pairs of records inside both alike. The '+count(seals,'seal')+' stay out of the charts: a seal records that a comparison added nothing and has no version. A chart time is no clock, a chart distance is no measured range and the number of chart directions is no measured dimension.'});
  return {scenes:[orderScene,chartScene],frames,screen:screenOf(camera,keys),set,journals,
    meta:'All '+number.format(m)+' observers · all consultations · v4 reader',
    scores:{pairs:totalPairs,sphere_kept:keptSphere,placeless_kept:floorBest,mean_error:error/pairs,own_chart_inside:inside,own_chart_kept:keptInside,seals,records:R,versioned},
    description:'The history that the '+number.format(m)+' observers of the enrolled component of '+who+' agree on, read by the v4 reader from '+count(journals.commits,'transaction')+': '+number.format(versioned)+' versions and '+count(seals,'seal')+', and the versioned records in a chart with three directions of space.'};
}
