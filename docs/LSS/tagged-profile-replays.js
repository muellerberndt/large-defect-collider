// Supplemental stations outside the radius-3000 camera of the original row replays.
import inputs from './data/tagged-profile-inputs.js';
import {materialTerms} from './electric-field.js';

const charge=[0,1,1,1,0,-3,-3];
const offCut={offCut:true,activeOffsets:[]};
function distances(count,edges,start){
  const at=Array(count).fill(Infinity),queue=[start];
  at[start]=0;
  const adj=Array.from({length:count},()=>[]);
  for(const [a,b] of edges){adj[a].push(b);adj[b].push(a);}
  for(let i=0;i<queue.length;i++)for(const peer of adj[queue[i]]){
    if(at[peer]!==Infinity)continue;
    at[peer]=at[queue[i]]+1;queue.push(peer);
  }
  return at;
}
function ratio(n,d){
  const gcd=(a,b)=>b?gcd(b,a%b):a;
  const g=gcd(Math.abs(n),d),sign=n<0?'−':'';
  return sign+Math.abs(n/g)+(d===g?'':'/'+String(d/g));
}

export function profileStage(kernel){
  const stocks=Array(36).fill(0);
  const colours=inputs.pairs.flat();
  for(const i of colours)stocks[12+i]=1;
  for(const i of inputs.weak)stocks[12+i]=5;
  const ranges=Array.from({length:12},(_,i)=>distances(12,inputs.cellEdges,i));
  const seams=[...inputs.gateways,...[0,12,24].flatMap(base=>inputs.cellEdges.map(([a,b])=>[base+a,base+b]))];
  const flow=new Map();
  const key=(a,b)=>Math.min(a,b)+','+Math.max(a,b);
  function write(a,b,value){
    const k=key(a,b);
    flow.set(k,(flow.get(k)??0)+(a<b?value:-value));
  }
  // Start from a balanced tree field. Each new booking changes just the crossed seam.
  const seen=new Set();
  function balance(a){
    seen.add(a);
    let subtree=charge[stocks[a]];
    for(const [u,v] of seams){
      const b=u===a?v:v===a?u:-1;
      if(b<0||seen.has(b))continue;
      const supply=balance(b);
      write(b,a,supply);
      subtree+=supply;
    }
    return subtree;
  }
  if(balance(12)!==0||seen.size!==36)throw Error('The neutral source does not balance on the chamber.');
  function cut(a){
    let total=0;
    for(const [u,v] of seams){
      if(u!==a&&v!==a)continue;
      const peer=u===a?v:u;
      total+=(a<peer?1:-1)*(flow.get(key(a,peer))??0);
    }
    return total;
  }
  function read(base){
    const loads=stocks.slice(base,base+12).map(x=>Number(x!==0));
    const weights=Array(12).fill(0);
    // On the determinant of three antisymmetric colour pairs the swap expectation
    // is -1 within a pair and zero between pairs. All colours have identical charge.
    for(const [a,b] of [...inputs.cellEdges.map(([i,j])=>[base+i,base+j]),...inputs.gateways]){
      const x=stocks[a],y=stocks[b];
      let overlap=Number(x===y);
      if(x===1&&y===1)overlap=inputs.pairs.some(pair=>pair.includes(a-base)&&pair.includes(b-base))?-1:0;
      const energy=8*(Number(x!==0)-Number(y!==0))**2+(1-overlap)/2;
      if(a>=base&&a<base+12)weights[a-base]+=energy/2;
      if(b>=base&&b<base+12)weights[b-base]+=energy/2;
    }
    return [loads,weights].map(w=>{
      const cost=ranges.map(d=>w.reduce((sum,v,i)=>sum+v*d[i]**2,0));
      const centres=cost.map((c,i)=>c===Math.min(...cost)?i:-1).filter(i=>i>=0);
      const shell=[0,0,0,0];
      for(const i of centres)ranges[i].forEach((d,j)=>{shell[d]+=cut(base+j)/centres.length;});
      return {centres,shell,moment:ratio(shell.reduce((sum,q,r)=>sum+q*r*r,0),3)};
    });
  }
  const home=read(12);
  const occupied=[...colours,...inputs.weak];
  let negative=0,positive=0;
  for(let a=0;a<occupied.length;a++)for(let b=a+1;b<occupied.length;b++){
    const signal=home[0].centres.reduce((sum,c)=>sum+occupied.reduce((v,p,i)=>
      v+(i===a||i===b?-3:1)*ranges[c][p]**2,0),0);
    if(signal<0)negative++;
    if(signal>0)positive++;
  }
  for(const [a,b] of inputs.route){
    const [t]=materialTerms(kernel,'exchange',stocks[a],stocks[b]);
    write(a,b,t.changeThirds);
    stocks[a]=t.left;stocks[b]=t.right;
  }
  if(stocks.some((s,i)=>charge[s]!==cut(i)))throw Error('The gateway and material readings disagree.');
  const receiver=read(24);
  const display=s=>s.map(x=>String(x).replace('-','−')).join(' · ');
  return {...offCut,title:'Survey the bound neutral candidate',
    description:'On the separate radius-7,904 three-tag preparation, survey the twelve ports in booked neutral steps. Sum the signed shell charges about a load centre and a contact-energy centre, retaining both equal load minima. Transfer the tagged group with the stored 58-booking schedule and repeat at the receiving owner.',
    rows:[['Home and receiver',inputs.owners.slice(1).join(' · ')],['Home shells, load centre (thirds of e)',display(home[0].shell)],
      ['Home shells, contact-energy centre (thirds of e)',display(home[1].shell)],['Signed second moment at receiver, load · contact',receiver.map(a=>a.moment).join(' · ')+' e × range²'],
      ['Receiver centres, load · contact',receiver.map(a=>a.centres.join(' and ')).join(' · ')],
      ['Load-preserving charge placements, negative · positive moment',[negative,positive].join(' · ')]]};
}

export function mixedPairStage(kernel,meter){
  // Each of twelve equiprobable mouth orientations. A single colour-site
  // marginal is proportional to the three-colour identity on the singlet.
  const counts=(weak,red)=>[6-weak,red?6:2,red?0:2,red?0:2,0,weak];
  function saved(a,b){
    let total=0;
    a.forEach((x,i)=>b.forEach((y,j)=>{
      total+=x*y*(meter(kernel,i,0)+meter(kernel,0,j)-meter(kernel,i,j));
    }));
    return total;
  }
  const p=counts(1,false),n=counts(2,false),pp=saved(p,p),pn=saved(p,n),nn=saved(n,n);
  return {...offCut,title:'Compare mixed and like tagged pairs',
    description:'At one gateway of two tagged cell preparations, weigh each mouth against vacancy and then join the mouths. Retain every independent orientation. The all-red control has the same occupied ports and electric charges. Each reading is the mean saving on this one contact, in exchange units.',
    rows:[['Charged pair · mixed pair · neutral pair',[pp,pn,nn].map(v=>ratio(Math.round(2*v),288)).join(' · ')],
      ['Twice mixed minus both like pairs',ratio(Math.round(2*(2*pn-pp-nn)),288)],
      ['All-red mixed control',ratio(Math.round(2*saved(counts(1,true),counts(2,true))),288)]]};
}

export function collarStage(){
  const stocks=inputs.settledStocks;
  const banks=[7,12,19].map(size=>({size,count:0,six:[0,0,0],tags:new Map()}));
  for(let home=0;home<stocks.length;home++){
    const d=distances(stocks.length,inputs.sphereEdges,home);
    const ordered=d.map((v,i)=>i).filter(i=>Number.isFinite(d[i])).sort((a,b)=>d[a]-d[b]||a-b);
    for(const bank of banks){
      if(ordered.length<bank.size)continue;
      const marks=ordered.slice(0,bank.size).filter(i=>stocks[i]>=1&&stocks[i]<=3);
      if(marks.length!==3)continue;
      const k=new Set(marks.map(i=>stocks[i])).size;
      const word=k===3?[1,4,1]:k===2?[0,4,2]:[0,0,6];
      bank.count++;
      word.forEach((v,i)=>{bank.six[i]+=v;});
      bank.tags.set(home,marks.join(','));
    }
  }
  const passes=weight=>banks.map(bank=>{
    const [a,b,c]=bank.six;
    return weight**2*a*c===10*b*b?'Pass':'Fail';
  }).join(' · ');
  const planted=[1,16/2,10/4];
  const plantedRatio=(planted[1]/16)/planted[0];
  if((planted[1]/16)**2!==planted[0]*planted[2]/10)throw Error('The calibrated heat-law control failed.');
  const held=banks[0];
  const common=other=>[...held.tags].filter(([h,t])=>other.tags.get(h)===t).length;
  return {...offCut,title:'Read three colour sectors on the complete sphere',
    description:'On settled Level 2 shot zero, each owner surveys its nearest 7, 12 and 19 owners. Keep collars with exactly three colours. Compute the singlet, octet and decuplet probabilities for each sharp colour word. A common heat parameter imposes a relation between all three probabilities before a coupling can be assigned.',
    rows:[['Accepted collars, 7 · 12 · 19 owners',banks.map(b=>b.count).join(' · ')],['Common-parameter test, one octet weight',passes(8)],
      ['Common-parameter test, two octet weights',passes(16)],['Recovered planted adjacent-gap ratio',String(plantedRatio)],['Same three colours, 7–12 · 7–19 owners',[common(banks[1]),common(banks[2])].join(' · ')]]};
}
