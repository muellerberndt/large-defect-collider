import {settle} from './kernel.js';
import {sha256Hex} from '../sha256.js';

export const inputDigest='e81778cfbc5019da62d996c343b4d609eacc77dd2edeef329b6c7bce02408d07';
export const law='level_indexed_repair/0.1';
const gates=[0,1,7], grants={single:1,double:2,blank:0};
export const experiments={
  flight:{key:'receipt',title:'Free flight · 202',question:'Can two observers follow one release?',grants:true},
  sphere:{key:'deadline',title:'Free flight · Level 4',question:'Does the test work on a whole sphere?',grants:true},
  neighbours:{key:'neighbours',title:'Two neighbours',question:'How do Ada and Bea come to agree?',pair:[1,4],index:6},
  deadline:{key:'deadline',title:'The tick 80 test',question:'Does Ada have confirmation by tick 80?',pair:[0,1],index:0},
  boundary:{key:'receipt',title:'Move the boundary',question:'When can the observer tell the patches apart?',pair:[0,4],index:3},
  receipt:{key:'receipt',title:'Two first reports',question:'Did Bea keep the same original as Ada?',pair:[0,4],index:3}
};
export const arms=id=>id==='boundary'?['ordinary','wide']:id==='flight'?[...Object.keys(grants),'remote']:experiments[id].grants?Object.keys(grants):['ordinary','control'];
function check(ok,reason){if(!ok) throw Error(reason);}
export function decodeInputs(bytes){
  check(sha256Hex(bytes)===inputDigest,'Opening or reference data have changed.');
  const data=JSON.parse(new TextDecoder().decode(bytes));
  check(data.law===law,'Wrong law');
  return data;
}
export function address(a,h){return h==null?null:[a.names[h>>1],h&1];}
function unpack(w){return w?{writer:Number(w&0xffffffffn)-1,credit:Number(w>>32n)}:null;}

export function verifyResult(a,x,ref){
  check(x.payments===ref.payments,'Payment total differs from the native run');
  for(const [i,h] of [0,a.bea].entries()) check(Number(x.credit[h])===ref.credits[i],'Credit mismatch');
  check(ref.ack.every((j,i)=>Number(x.ack[i])===j),'Confirmation mismatch');
  for(const [field,expected] of Object.entries(ref.hashes)){
    const v=x[field], bytes=new Uint8Array(v.buffer,v.byteOffset,v.byteLength);
    check(sha256Hex(bytes)===expected,'Native comparison failed for '+field);
  }
}

// A receipt is indexed by priority slot. Recover both physical doors from the contact map.
function journal(a,x,opts,h){
  const sink=a.hand.length-1;
  let tick=0,hand=a.hand[h],balance=opts.stock+(h===0?opts.grant:Number(h===opts.remote));
  let labels=a.sources.reduce((m,r,k)=>h===r && !(k===4&&opts.mute)?m|(1<<k):m,0);
  const sent=[0,0,0],received=[0,0,0];
  const book=[{register:h,version:0,tick,hand,balance,labels,kind:'opening',from:null,to:null}];
  for(let i=x.start[h];i<x.start[h+1];i++){
    const code=x.tape[i]&7, packet=x.tape[i]>>3, debit=code<3;
    const from=debit?h:x.priority[h*3+code-3];
    const peer=debit?a.near[h*3+code]:h, to=peer===sink?null:peer;
    const side=debit?code:a.near.slice(from*3,from*3+3).indexOf(h);
    const door=debit?code:a.near.slice(h*3,h*3+3).indexOf(from);
    check(door>=0 && side>=0 && from>=0,'Unpaired gateway');
    if(debit){
      check(hand===door && balance>1 && labels===packet,'Invalid local debit');
      hand=(hand+1)%3; balance--;
    } else {tick++;balance++;labels|=packet;}
    const ordinal=debit?++sent[side]:++received[door];
    const latest=tick && (h===0||h===a.bea) ? Number(x.front[(h===0?0:x.front.length/2)+tick-1]):0;
    book.push({version:book.length,kind:debit?'debit':'credit',tick,balance,hand,labels,packet,
      from,to,side,ordinal,gateway:gates[door],door,latest});
  }
  check(tick===Number(x.credit[h]) && balance===x.stock[h] && labels===x.mask[h],'Journal mismatch');
  return book;
}

export function sameContact(a,b){
  return a.kind!==b.kind && a.from===b.from && a.to===b.to &&
    a.side===b.side && a.ordinal===b.ordinal && a.packet===b.packet;
}

// Reconstruct from the books alone. The final collector debit has no matching credit.
export function singlePath(a,x,opts,books){
  const cursors=new Uint32Array(a.hand.length);
  const local=new Map([[0,books[0]],[a.bea,books[1]]]);
  const next=h=>{
    if(!local.has(h)) local.set(h,journal(a,x,opts,h));
    return local.get(h)[++cursors[h]];
  };
  const track=[];
  let h=0;
  while(h!==null){
    const send=next(h);
    check(send?.kind==='debit' && send.balance===1,'An isolated sender must return to one');
    const recv=send.to===null?null:next(send.to);
    if(send.to!==null) check(recv?.kind==='credit' && recv.balance===2 && sameContact(send,recv),'Unmatched receipt');
    track.push({from:h,to:send.to,side:send.side,ordinal:send.ordinal,packet:send.packet,
      senderCredit:send.tick,recipientCredit:recv?.tick??null,versions:[cursors[0],cursors[a.bea]]});
    h=send.to;
  }
  check(track.length===x.payments && cursors.every((k,i)=>k===x.start[i+1]-x.start[i]),'Incomplete path');
  return track;
}

// Every return reports the last directly delivered mark in the opposite direction.
// Match the two local lists by directed ordinal. No common time index is needed.
function echoes(books,h,peer) {
  const outgoing=books[h].filter(e=>e.kind==='debit' && e.to===peer);
  const other=books[1-h], incoming=books[h].filter(e=>e.kind==='credit' && e.from===peer);
  const returns=[];
  let reported=0;
  for(const e of other){
    if(e.kind==='opening') continue;
    if(e.kind==='credit' && e.from===books[h][0].register){
      const sent=outgoing[e.ordinal-1];
      check(sent && sameContact(sent,e),'Missing report');
      reported=sent.tick;
    }
    if(e.kind==='debit' && e.to===books[h][0].register){
      const receipt=incoming[e.ordinal-1];
      check(receipt && sameContact(receipt,e),'Missing return');
      returns.push([receipt.tick,reported]);
    }
  }
  return returns;
}

// Use only the confirmed prefix. The last receipt closes a gap but opens no scored gap.
export function forecast(book,skip,limit){
  const cut=book.findIndex(e=>e.tick===limit);
  check(cut>=0,'Unreachable forecast cut');
  const credits=book.slice(0,cut+1).filter(e=>e.kind==='credit');
  const doors=credits.map(e=>e.gateway);
  const gaps=credits.slice(1).map((e,j)=>e.version-credits[j].version-1);
  const input=doors.slice(skip,skip+2);
  const cycle=new Set(input).size===2?[...input,gates.find(k=>!input.includes(k))]:null;
  const misses=[],overlaps=[];
  for(let i=skip;i<doors.length;i++){
    if(i<gaps.length && gaps[i]!==1) overlaps.push(i+1);
    if((!cycle && i===skip+1) || (cycle && i>=skip+2 && cycle[(i-skip)%3]!==doors[i])) misses.push(i+1);
  }
  const pass=limit>=skip+5 ? !misses.some(i=>i<=skip+5):null;
  const joint=limit>=skip+6 ? pass && !overlaps.some(i=>i<=skip+5):null;
  return {through:limit,gateways:doors,gaps,cycle,tests:Math.max(0,limit-skip-2),misses,overlaps,pass,joint};
}

export function runExperiment(data,id,arm,seed=1477){
  check(Object.hasOwn(experiments,id),'Unknown experiment');
  const exp=experiments[id],key=exp.key;
  check(seed===1477 || (id==='flight' && Number.isInteger(seed) && Object.hasOwn(data.held,seed)),'Unsupported opening seed');
  const held=data.held[seed];
  const a=arm==='wide'?data.openings.wide:held?{...data.openings[key],hand:held.hand,seed}:data.openings[key];
  check(arms(id).includes(arm),'Unknown preparation');
  const opts={stock:exp.grants?1:a.stock,grant:arm==='remote'?1:exp.grants?grants[arm]:0,
    remote:arm==='remote'?a.hand.findLastIndex((_,h)=>h<a.hand.length-1 && h%2===0 && !a.inactive.includes(h)):null,
    mute:arm==='control'&&id!=='deadline',reverse:arm==='control'&&id==='deadline',pairIndex:exp.index??0};
  check(a,'Missing extended opening');
  const x=settle(a,opts);
  // Reference results never enter settle(). Compare only after the last payment.
  const ref=exp.grants?(held?.refs??data.flightReferences[key])[arm==='remote'?arm:opts.grant]:a.reference[arm==='wide'?'ordinary':arm];
  verifyResult(a,x,ref);
  const books=[0,a.bea].map(h=>journal(a,x,opts,h));
  const readers=books.map((book,i)=>{
    const h=i?a.bea:0,confirmed=Number(x.direct[2+i]);
    const returns=echoes(books,i,i?0:a.bea);
    check((returns.at(-1)?.[1]??0)===confirmed,'Echo disagrees with native direct mark');
    const info={register:h,address:address(a,h),credits:Number(x.credit[h]),confirmed,returns};
    if(exp.grants) info.forecast=forecast(book,i,confirmed);
    else {
      info.first=x.firstHeld[i]||null;
      info.page=unpack(x.page[10*h+exp.index]);
      check(!!info.page===!!info.first,'Missing first receipt');
    }
    return info;
  });
  const track=arm==='single'?singlePath(a,x,opts,books):[];
  const summary={law,inputDigest,experiment:id,arm,level:a.level,placement:a.placement,seed:a.seed,
    homes:a.names.length,domain:arm==='wide'?'bounded radius 150':a.level===202?'bounded radius 50':'whole sphere',...opts,
    payments:x.payments,readers,tapeSHA256:ref.hashes.tape,doorSHA256:ref.hashes.sent};
  if(exp.grants){
    summary.beaDirect=x.deliveredToBea.map(([tick,firstSide,received],i)=>{
      const expected=(4-firstSide)%3+3*i;
      return {tick,firstPort:gates[firstSide],received,expected,match:received===expected};
    });
    for(const [i,row] of summary.beaDirect.entries()){
      const debit=books[0].find(e=>e.to===a.bea && e.ordinal===i+1);
      check(debit.tick===row.received && debit.side===1 && row.firstPort===books[0][1].gateway,'Bad direct frame');
    }
    summary.matched=track.length?track.length-1:null;
    summary.visited=track.length?new Set(track.map(e=>e.from)).size:null;
  } else {
    if(id==='boundary') summary.comparison=books.map((b,i)=>b.find(e=>e.tick===(i?899:906)));
    if(arm==='wide') summary.extendedDigest=extendedDigest;
    summary.pair=exp.pair;
    summary.ack=Number(x.ack[exp.index])||null;
  }
  return {summary,books,track};
}

// Import always re-executes locally. Never trust a saved reading or playhead.
export function makeReplay(summary,observer=0,frame=0){
  return {format:'ldc-level-indexed-1',summary,observer,frame};
}
export function checkReplay(replay,run){
  const {summary,books,track}=run;
  const {format,observer,frame}=replay;
  check(format==='ldc-level-indexed-1' && [0,1].includes(observer) && Number.isSafeInteger(frame) &&
    frame>=0 && frame<=(track.length||books[observer].length-1),'Invalid replay position');
  check(JSON.stringify(summary)===JSON.stringify(replay.summary),'Saved readings disagree with the new run');
}

export const extendedDigest='9ba31c092c335f6fa05549216f5670eb9d59e3141f03248974d6a0a2a89b1ade';
export function attachExtended(data,bytes){
  check(sha256Hex(bytes)===extendedDigest,'Extended opening has changed.');
  const {opening,law:version}=JSON.parse(new TextDecoder().decode(bytes));
  check(version===law && opening.names.length===28426,'Unknown extended screen');
  data.openings.wide=opening;
}
