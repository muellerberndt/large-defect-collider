// No grant, journal or clock data. Just the two hand tables, oriented contacts
// and the assumption of at most two outstanding units.
import {simulateHands} from './hands.js';
import {sha256Hex} from '../sha256.js';

function demand(ok,text){ if(!ok) throw Error(text); }
export function locate(near, hands, end){
  const sink=hands.length-1, q=new Int32Array(sink+1), turns=new Int32Array(sink);
  const queue=[], sent=new Int32Array(3*sink);
  for(let u=0;u<sink;u++){
    const r=(end[u]-hands[u]+3)%3;
    q[u]+=r;
    for(let i=0;i<r;i++){
      const j=3*u+(hands[u]+i)%3;
      sent[j]++; q[near[j]]--;
    }
  }
  for(let u=0;u<sink;u++) if(q[u]<0) queue.push(u);
  for(let t=0;t<queue.length;t++){
    const u=queue[t];
    if(q[u]>=0) continue;
    turns[u]++;
    q[u]+=3;
    if(q[u]<0) queue.push(u);
    for(let k=0;k<3;k++){
      const j=3*u+k,v=near[j];
      sent[j]++;
      if(--q[v]===-1 && v!==sink) queue.push(v);
    }
  }
  const units=[];
  for(let u=0;u<sink;u++) for(let k=0;k<q[u];k++) units.push(u);
  return {units,sent,completeTurns:turns.reduce((a,b)=>a+b,0)};
}

export const handArms=['joint','first','second','blank','three','spread'];

export function handStudy(data,level,arm){
  const {opening:a,x,grants}=simulateHands(data,level,arm);
  const sink=a.hand.length-1, total=sink-a.inactive.length;
  const digest=sha256Hex(new Uint8Array(x.hand.buffer,x.hand.byteOffset,x.hand.byteLength));
  const routes=a.donors.map(u=>{
    const path=[u];
    for(let j=0;j<4;j++){
      u=a.near[3*u+a.hand[u]];
      path.push(u);
    }
    demand(u===0,'Approach misses Ada');
    return path;
  });
  const result={law:data.law,level,arm,grants,donors:a.donors,bea:a.bea,routes,total,
    payments:x.payments,digest,credits:[Number(x.credit[0]),Number(x.credit[a.bea])],frames:[]};
  if(grants.length>2){
    const other=arm==='three'?'spread':'three';
    const rival=simulateHands(data,level,other);
    demand(x.hand.every((k,i)=>k===rival.x.hand[i]),'Hands should coincide');
    demand(x.payments-rival.x.payments===(arm==='three'?3:-3),'Missing turn');
    result.control={grants:rival.grants,payments:rival.x.payments};
    return result;
  }
  const cur=Int32Array.from(a.hand), cursor=x.start.slice(), issued=new Int32Array(3*sink);
  const ticks=new Uint32Array(sink), balance=new Uint8Array(sink);
  for(const h of grants) balance[h]++;
  function capture(title,links){
    const {units,sent,completeTurns}=locate(a.near,cur,x.hand);
    const observed=[];
    for(let i=0;i<sink;i++) for(let j=0;j<balance[i];j++) observed.push(i);
    demand(units.toString()===observed.toString(),'Detector differs from the books');
    let paymentsLeft=0;
    for(let j=0;j<sent.length;j++){
      demand(sent[j]+issued[j]===Number(x.sent[j]),'Door count failed');
      paymentsLeft+=sent[j];
    }
    result.frames.push({title,units,links,paymentsLeft,completeTurns,
      ticks:[ticks[0],ticks[a.bea]],changed:cur.filter((h,i)=>h!==x.hand[i]).length});
  }
  capture('Opening',[]);
  // Select nested groups of complete contacts. Every local book must be a prefix.
  for(let step=1;step<=5 && grants.length;step++){
    const inbox=new Map(),links=[];
    for(let u=0;u<sink;u++) while(balance[u]){
      const w=x.tape[cursor[u]++], k=w&7, j=3*u+k, v=a.near[j];
      demand(k<3 && k===cur[u] && v!==sink,'Missing forward contact');
      cur[u]=(k+1)%3; balance[u]--; issued[j]++;
      const slot=x.priority.subarray(3*v,3*v+3).indexOf(u);
      const box=inbox.get(v)??[];
      box.push({u,v,slot,ordinal:issued[j],packet:w>>3});
      inbox.set(v,box);
    }
    for(const [v,box] of inbox) for(const link of box.sort((a,b)=>a.slot-b.slot)){
      const w=x.tape[cursor[v]++];
      demand(link.slot>=0 && (w&7)===3+link.slot && (w>>3)===link.packet,'Unmatched receipt');
      link.credit=++ticks[v]; balance[v]++; links.push(link);
    }
    capture(step===4?'At Ada':step===5?'After Ada':'Approach '+step,links);
  }
  cur.set(x.hand);
  balance.fill(0);
  for(let j=0;j<issued.length;j++) issued[j]=Number(x.sent[j]);
  ticks[0]=Number(x.credit[0]); ticks[a.bea]=Number(x.credit[a.bea]);
  capture('Settled',[]);
  return result;
}
