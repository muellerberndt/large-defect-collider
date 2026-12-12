// Signed charge, probe loads and compensated transfers on enrolled three-face neighbourhoods.
// All owner numbers in this instrument are safe integer offsets in the named observation.
import {ElectricField, materialTerms, rational, showFraction} from './electric-field.js';

const V=0, U=4, L=5, D=6;
const load=s=>Number(s!==V)+Number(s===D);
const check=(x,why)=>{if(!x)throw Error('Three gateways: '+why);};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const key=(i,j)=>i<j?i+'_'+j:j+'_'+i;
const sub=(a,b)=>rational(a.n*b.d-b.n*a.d,a.d*b.d);
const value=x=>Number(x.n)/Number(x.d);
const ringEdges=r=>r.map((a,i)=>[a,r[(i+1)%r.length]]);
const cut=s=>[...s.leaves,...s.arms.flat()];
const radial=(x,s)=>s.leaves.map(i=>x.f.read(i,s.o));

function checkSurvey(level) {
  const survey=new Map(level.records.map(([u,,row])=>[u,new Map(row.map(([s,...v])=>[s,v]))]));
  const edges=new Map();
  for(const [u,row] of survey) for(const [s,[v,t,rank,current]] of row){
    if(!survey.has(v))continue;
    const [a,b,r,c]=survey.get(v).get(t);
    check(a===u&&b===s&&rank>0&&r===rank&&current===-c,'reciprocity');
    if(u<v)edges.set(key(u,v),[u,v]);
  }
  const used=new Set();
  for(const z of level.stations){
    const w=survey.get(z.o), order=[...w.keys()].sort((a,b)=>w.get(a)[2]-w.get(b)[2]);
    check(order.length===3&&eq(order,z.slots)&&eq(order.map(k=>w.get(k)[0]),z.leaves)&&
      eq(order.map(k=>w.get(k)[2]),z.ranks)&&z.ranks[0]<z.ranks[1]&&z.ranks[1]<z.ranks[2],'appointments');
    const all=new Set([...z.rings.flat(),...z.tips]);
    check(all.size===16&&z.owners.length===16&&z.owners.every(i=>all.has(i)&&!used.has(i)),'disjoint supports');
    for(const i of all)used.add(i);
    z.rings.forEach((ring,k)=>{
      const n=(k+1)%3;
      check(ring.length===6&&ring[0]===z.o&&ring[1]===z.leaves[k]&&ring[5]===z.leaves[n]&&
        ring[2]===z.arms[k][1]&&ring[4]===z.arms[n][0]&&edges.has(key(z.tips[k],ring[3])),'face');
      const turns=ring.map((v,i)=>{
        const row=survey.get(v);
        const slot=a=>[...row].find(([,entry])=>entry[0]===a)?.[0];
        return (slot(ring[(i+1)%6])-slot(ring[(i+5)%6])+3)%3;
      });
      check(turns[0]!==0&&turns.every(t=>t===turns[0]),'face orientation');
    });
  }
  return [...edges.values()];
}

export function weakStar(kernel,level) {
  const edges=checkSurvey(level), owners=level.records.map(r=>r[0]);
  const charge=i=>kernel.electric_charge_thirds(i);
  const stock=(x,i)=>x.m.get(BigInt(i));
  const count={exchange:0,repair:0,step:0};
  const place=(x,i,v)=>x.m.set(BigInt(i),v);
  const snapshot=x=>[owners.map(i=>stock(x,i)),edges.map(e=>showFraction(x.f.read(...e)))];
  const verify=x=>{
    const gauss=new Map(owners.map(i=>[i,0]));
    for(const [i,j] of edges){
      const v=x.f.read(i,j);
      check(v.n===-x.f.read(j,i).n,'signed peers');
      gauss.set(i,gauss.get(i)+value(v));
      gauss.set(j,gauss.get(j)-value(v));
    }
    for (const i of owners)check(Math.abs(gauss.get(i)-charge(stock(x,i)))<1e-12,'balance at '+i);
    return x;
  };
  function send(x,i,j,op='exchange',k=0) {
    const y=x.f.compare(kernel,op,x.m,i,j,k);
    count[op]++;
    check(y.outward.n===-y.peer.n&&y.outward.d===y.peer.d&&
      showFraction(sub(y.outward,y.prior))===String(y.term.changeThirds),'link current');
    check(op!=='exchange'||(y.term.amplitudeHalves===2&&
      y.term.left===y.before[1]&&y.term.right===y.before[0]),'coherent exchange');
    return y.term;
  }
  function across(x,path){
    check(new Set(path).size===path.length&&path.length>1,'simple path');
    const prior=path.map(u=>stock(x,u));
    for(let i=1;i<path.length;++i)send(x,path[i-1],path[i]);
    for(let i=path.length-2;i>0;--i)send(x,path[i-1],path[i]);
    check(path.every((u,i)=>stock(x,u)===prior[i===0?path.length-1:i===path.length-1?0:i]),'restore relays');
  }
  // Word -2 is the strict opening, -1 the empty receiving bank, 0..2 the unique single.
  function prepare(settings=[],faces=[]) {
    const x={m:new Map(owners.map(i=>[BigInt(i),U])),f:new ElectricField(edges,faces)};
    for(const [s,j,neutral] of settings){
      const blank=j===-1;
      place(x,s.o,j===-2?V:(neutral||blank)?L:U);
      s.leaves.forEach((a,k)=>{
        place(x,a,blank?U:k===j?(neutral?U:L):D);
        x.f.write(a,s.o,rational(blank?1:k===j&&neutral?3:0));
        for(const u of s.arms[k]){
          place(x,u,blank?U:k+1);
          x.f.write(a,u,rational(blank?-1:-3,2));
        }
        const ring=s.rings[k], tip=ring[3], extra=s.tips[k];
        for(const u of [ring[2],ring[4]])x.f.write(u,tip,rational(-1,2));
        place(x,extra,k+1);
        x.f.write(tip,extra,rational(-1));
      });
    }
    return verify(x);
  }
  const obs=(x,s)=>{
    const inside=cut(s),p=stock(x,s.o);
    const loadSum=inside.reduce((n,i)=>n+load(stock(x,i)),0);
    let contrast=0;
    for(const v of s.leaves) for(const [a,b] of edges)if(v===a||v===b)
      contrast+=(load(stock(x,a))-load(stock(x,b)))**2;
    return [load(p),charge(p),value(x.f.enclosed(inside)),loadSum,contrast];
  };
  function station(s) {
    const ready=[0,1,2].map(j=>snapshot(prepare([[s,j,false]])));
    const neutral=[0,1,2].map(j=>snapshot(prepare([[s,j,true]])));
    const births=[];
    const first=s.leaves[0];
    check(materialTerms(kernel,'repair',D,V).length===4,'birth multiplicity');
    for(let k=0;k<4;k++){
      const x=prepare([[s,-2,false]]);
      const birth=send(x,first,s.o,'repair',k);
      if(stock(x,s.o)===L)send(x,first,s.o);
      for(const other of s.leaves.slice(1)) {
        const q=send(x,other,s.o,'repair');
        check(q.changeThirds===0&&q.amplitudeHalves===2,'quiet successor');
      }
      check(eq(snapshot(verify(x)),ready[0]),'birth correction');
      births.push(birth);
    }
    const vertex=[],permutations=[];
    for(const n of [false,true]) for(const j of [0,1,2]){
      const words=n?neutral:ready,targets=n?ready:neutral;
      const steps=[];
      for(const k of [0,1,2]){
        const x=prepare([[s,j,n]]),prior=obs(x,s);
        const term=send(x,s.leaves[k],s.o), post=obs(verify(x),s);
        const pass=post[0]===1&&post[1]===(n?0:-3);
        const target=targets.findIndex(w=>eq(w,snapshot(x)));
        check((j===k)===pass && target===(pass?j:-1),'signed vertex');
        if(pass)check(term.changeThirds===(n?-3:3),'probe current');
        steps.push({prior,post,target,write:term.changeThirds});
      }
      vertex.push(steps);
      const pairs=[[0,1],[1,2],[2,0]],line=[];
      for (const [a,b] of pairs) {
        const x=prepare([[s,j,n]]);
        across(x,[s.leaves[a],s.o,s.leaves[b]]);
        const to=words.findIndex(w=>eq(w,snapshot(verify(x))));
        check(to===(j===a?b:j===b?a:j),'exchange on dressed word');
        line.push(to);
      }
      permutations.push(line);
    }
    const empty=prepare([[s,-1]]),wrong=obs(empty,s);
    send(empty,first,s.o);
    const falsePositive=obs(verify(empty),s);
    check(falsePositive[0]===1&&falsePositive[1]===0&&wrong[3]===9,'empty control');
    // One short swap to the upper tip, or one swap by the other five edges.
    // Composing the two gives a circuit with no changed stock.
    const pulse=(x,k,sign)=>{
      const [o,a,r,t,b,c]=s.rings[k], short=[b,t],long=[b,c,o,a,r,t];
      if(sign)for(const path of sign>0?[long,short]:[short,long])across(x,path);
    };
    const writes=[],probes=[];
    for(const k of [0,1,2]){
      const base=prepare([[s,0,false]]), x=prepare([[s,0,false]]);
      pulse(x,k,1);
      check(eq(snapshot(verify(x))[0],ready[0][0]),'loop stock');
      const g=edges.map(e=>value(sub(x.f.read(...e), base.f.read(...e))));
      check(g.reduce((n,a)=>n+a*a,0)===6,'tour shift');
      for(let n=0;n<2;n++)pulse(x,k,1);
      check(g.every((a,i)=>value(sub(x.f.read(...edges[i]),base.f.read(...edges[i])))===3*a),'triple');
      for(let n=0;n<3;n++)pulse(x,k,-1);
      check(eq(snapshot(verify(x)),ready[0]),'tour inverse');
      writes.push(g);
      for(const kick of [0,1])for(const sign of [-1,0,1]){
        const y=prepare([[s,0,false]],s.rings);
        const r=s.rings[k], shot=[r[4],r[3]];
        if(kick)across(y,shot);
        y.f.step(); count.step++;
        if(kick)across(y,shot);
        pulse(y,k,sign);
        const shifts=radial(verify(y),s).map((v,i)=>showFraction(sub(v,radial(base,s)[i])));
        check(eq(snapshot(y)[0],ready[0][0]),'background correction');
        probes.push({face:k,kick,sign,shifts});
      }
    }
    const gram=writes.map(g=>writes.map(v=>g.reduce((n,x,i)=>n+x*v[i],0)));
    return {observer:s.o,births,vertex,permutations,wrong,falsePositive,probes,gram};
  }
  function delivery(path){
    const p=level.stations.find(s=>s.o===path[0]), q=level.stations.find(s=>s.o===path.at(-1));
    const ruler=prepare(),before=snapshot(ruler);
    for(const i of path.slice(1))place(ruler,i,V);
    const ping=[];
    for(const leg of [path,[...path].reverse()]){
      let ticks=0;
      for(let i=1;i<leg.length;i++){
        const r=send(ruler,leg[i-1],leg[i]); ticks++;
        check(r.changeThirds===0&&r.left===V&&r.right===U,'ranging signal');
      }
      ping.push(ticks);
    }
    for(const i of path.slice(1))place(ruler,i,U);
    check(eq(snapshot(verify(ruler)),before),'ranging reversal');
    const transfer=(x,length)=>{
      const limbs=s=>[...s.leaves.map(v=>[s.o,v]),...s.arms.flatMap((pair,k)=>pair.map(i=>[s.o,s.leaves[k],i]))];
      const out=limbs(p),back=limbs(q);
      for(let i=0;i<length;i++){
        // Macro transpositions preserve all interior sites even where their paths overlap.
        for(const leg of [out[i],path,back[i],path,out[i]])across(x,leg);
      }
    };
    const delivered=[0,1,2].map(j=>snapshot(prepare([[p,-1],[q,j,true]])));
    const accepted=[],incomplete=[];
    for(let j=0;j<3;j++){
      const x=prepare([[p,j,true],[q,-1]]),start=snapshot(x), n=count.exchange;
      const a=obs(x,p),b=obs(x,q);
      transfer(x,9);
      const target=delivered.findIndex(w=>eq(w,snapshot(verify(x))));
      check(target===j,'transfer must also close every field coordinate');
      const end=obs(x,q),left=obs(x,p);
      check(eq(a,end)&&eq(b,left)&&end[2]===0,'receiver cut');
      accepted.push({j,target,a,b,end,left,moves:count.exchange-n});
      transfer(x,9);
      check(eq(start,snapshot(verify(x))),'return');
      const y=prepare([[p,j,true],[q,-1]]);
      transfer(y,8);
      const partial=obs(verify(y),q);
      check(partial[2]!==0,'missing colour');
      incomplete.push(partial);
    }
    return {ends:[p.o,q.o],ping,accepted,incomplete};
  }
  const columns=level.stations.map(station), links=level.paths.map(delivery);
  return {columns,links,count};
}
