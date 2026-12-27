// CLI-only check of the paid current. The comparison sees the two sets of
// local journals, never the grants. Native digests enter only after reading.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {settle} from '../docs/kernel/level-indexed/kernel.js';
import {address, law} from '../docs/kernel/level-indexed/experiments.js';

// v0.1 experiments/current/{traffic,paths,clocks}.json, dense stock, ordinary
// priority. The changed-site controls use fresh native clocks.contrast runs.
// Each path digest covers the full ordered array of nine-field rows.
const expected = {
  202: {
    key:'receipt',
    histories:[
      '56171ebac86e7a99bd7ad1d63d3214215b310cddb545c73f982a0af6a6a02d3a',
      '21b23c622aecbc948287f56740282b333caa4bfe9453ea603568eb0f4ae22347',
      '7529facd2abc1f6a92234ad2b86aa24db0cb825c763bc486c997b603ce31e781',
    ],
    rows:145,
    trace:'f67c00ebc95cde31eaff4910abdb9834effcdd9c43d5a20bc24fc5eb8d307797',
    direct:[[632,639],[633,640],[634,641]],
    changes:[
      [71,3716,3645,71,'4b998ef55cd46d53fe0f2cd1272f9f699688be75daa4c43329fd97f34e955aef'],
      [360,4132,3772,360,'6712ef12b8d5d63351740261c86ac71824a210b4361fa9439d042fa5befb5823'],
    ],
    stamps:[
      {Ada:[[1915,1894,1894]], Bea:[[1892,1914,1914]]},
      {Ada:[[1914,1894,1894],[1917,1897,1897]], Bea:[[1892,1914,1913],[1895,1917,1916]]},
    ],
  },
  4: {
    key:'deadline',
    histories:[
      '593329dc78781c4b948873abee5b3978971f849a7e719c2d76ef13654a839eab',
      '50bb15caa2863ab5e30358f009f73cb72057004598162a5a449e059ef9695368',
      'c214107751f6f9119f767e904eeb3b336a36eb43d9db17b2b8df79e738f6a2f3',
    ],
    rows:312,
    trace:'85445dc0c52ef6952b0bfa8da389c9267ca43035ecabce571b2821262f0d3a79',
    direct:[[1139,1144],[1139,1145],[1141,1147]],
    changes:[
      [158,5890,5732,158,'a77dae2591d5e563f4b3ae3b3f806a649eb9af490b4b58c73095b87391db2404'],
      [383,7003,6620,383,'1c954f965898402aad464558751ec1d0fe7274734fd83b649777bad944d1a3b8'],
    ],
    stamps:[
      {Ada:[], Bea:[[3415,3429,3429]]},
      {Ada:[[3432,3417,3417],[3435,3420,3420]], Bea:[[3413,3429,3428],[3416,3432,3431],[3419,3435,3434]]},
    ],
  },
};
const digest = rows => createHash('sha256').update(JSON.stringify(rows)).digest('hex');

// engine.Settlement.fingerprint uses little-endian int64 start offsets and
// int32 opening hands. Rebuild only the opening fields absent from the result.
function fingerprint(a,x,grant){
  const n=a.hand.length, stock=new Int32Array(n).fill(a.stock,0,n-1), mask=new Uint8Array(n);
  for(const h of a.inactive) stock[h]=0;
  stock[0]+=grant;
  a.sources.forEach((h,i)=>{mask[h]=1<<i;});
  const hash=createHash('sha256');
  for(const field of [Int32Array.from(a.hand),stock,mask,Int32Array.from(a.near),x.priority,
    BigInt64Array.from(x.start,BigInt),x.stock,x.hand,x.sent,x.credit,x.debit,x.tape,x.mask,
    x.page,x.offer,x.ack,x.known,x.front,x.direct,x.progress,x.first]) hash.update(field);
  return hash.digest('hex');
}

function counts(a,x){
  const n=a.hand.length-1, hist=new Int32Array(6*n);
  for(let u=0;u<n;u++){
    for(let j=x.start[u];j<x.start[u+1];j++) hist[6*u+(x.tape[j]&7)]++;
    for(let k=0;k<3;k++){
      const v=x.priority[3*u+k];
      if(v<0) continue;
      const side=a.near.slice(3*v,3*v+3).indexOf(u);
      assert(side>=0);
      assert.equal(hist[6*u+3+k],Number(x.sent[3*v+side]));
    }
  }
  return hist;
}

// Predict the one-grant issue sequence and dates before the live runs.
function forecast(a,ref,hist){
  const used=new Int32Array(a.hand.length), route=[];
  for(let u=0;u!==a.hand.length-1;){
    const i=used[u]++, k=(ref.hand[u]+i)%3;
    route.push([u,k,hist[6*u+k]+1+Math.floor(i/3),Number(ref.credit[u])+i+Number(u!==0)]);
    u=a.near[3*u+k];
  }
  return route;
}

const key = (u,k,n) => u+'/'+k+'/'+n;
function compare(a,ref,hist,live){
  const sink=a.hand.length-1, sent=new Map(), heard=new Map(), next=new Map();
  const changes=[], inferred=[], exits=[], stamps={Ada:[],Bea:[]};
  let marked=0, early=0, missing=0, low=0, high=0, root;
  for(let u=0;u<sink;u++){
    const local=[], seen=[0,0,0,0,0,0];
    const start=live.start[u], len=live.start[u+1]-start;
    let credits=0, balance=0;
    for(let i=0;i<len;i++){
      const octet=live.tape[start+i], op=octet&7, n=++seen[op];
      if(op>=3) credits++;
      if(n<=hist[6*u+op]) continue;
      const receive=op>=3;
      const from=receive?live.priority[3*u+op-3]:u;
      const side=receive?a.near.slice(3*from,3*from+3).indexOf(u):op;
      const id=key(from,side,n), event={id,u,side,n,version:i+1,credits,mask:octet>>3,receive};
      assert(from>=0 && side>=0);
      (receive?heard:sent).set(id,event);
      local.push(event);
      balance+=receive?-1:1;
      if(!receive && a.near[3*u+op]===sink) exits.push(id);
      if(receive && ((from===a.bea && u===0)||(from===0 && u===a.bea))){
        const j=n-hist[6*from+side]-1;
        const predicted=Number(ref.credit[from])+Number(from!==0)+(side+3-ref.hand[from])%3+3*j;
        const delivered=Number(live.front[(u===0?0:live.front.length/2)+credits-1]);
        if(u===a.bea) assert.deepEqual(live.deliveredToBea[n-1],[credits,a.hand[0],delivered]);
        event.delivered=delivered;
        stamps[u===0?'Ada':'Bea'].push([credits,predicted,delivered]);
      }
    }
    for(let i=0;i<6;i++) missing+=Math.max(0,hist[6*u+i]-seen[i]);
    if(balance) inferred.push([u,balance]);
    high=Math.max(high,balance);
    low=Math.min(low,balance);
    let previous=null;
    for(const e of local){
      if(e.receive) previous=e.id;
      else if(balance===1){
        if(previous===null) root=e.id;
        else next.set(previous,e.id);
      }
      balance+=e.receive?1:-1;
      high=Math.max(high,balance);
      low=Math.min(low,balance);
    }
    // Compare all raw local words, including changes outside the selected route.
    const before=ref.start[u], old=ref.start[u+1]-before;
    let j=0;
    while(j<Math.min(old,len) && ref.tape[before+j]===live.tape[start+j]) j++;
    if(j<Math.max(old,len)){
      const first=local[0]?.version??null;
      if(first!==null) {marked++; if(j+1<first) early++;}
      changes.push([u,j+1,first,live.tape[start+j]&7]);
    }
  }
  assert.equal(missing,0,'Reference keys were lost');
  assert.equal(sent.size,heard.size+exits.length);
  for(const [id,q] of heard){
    const p=sent.get(id);
    assert(p && a.near[3*p.u+p.side]===q.u && p.mask===q.mask,'Unmatched selected contact');
    if(q.delivered!==undefined) assert.equal(p.credits,q.delivered,'Direct mark differs from sender');
  }
  const track=[];
  if(high===1 && low===0 && exits.length===1){
    for(let id=root;id;id=next.get(id)){
      const p=sent.get(id), q=heard.get(id);
      track.push([p.u,p.side,p.n,p.version,p.credits,p.mask,q?.u??sink,q?.version??0,q?.credits??0]);
      assert(track.length<=sent.size,'Cyclic current');
    }
  }
  const oneChain=track.length===sent.size && track.at(-1)?.[6]===sink;
  return {track,positive:sent.size,missing,exits:exits.length,oneChain,inferred,
    maxPending:high,minPending:low,stamps,changes:{marked,changed:changes.length,
      elsewhere:changes.length-marked,early,allSHA256:digest(changes)}};
}

function summary(a,x,grant){
  const beaSide=a.near.slice(3*a.bea,3*a.bea+3).indexOf(0);
  const directReceipts={Ada:Number(x.sent[3*a.bea+beaSide]), Bea:Number(x.sent[1])};
  assert.equal(directReceipts.Bea,x.deliveredToBea.length);
  return {payments:x.payments,credits:{Ada:Number(x.credit[0]),Bea:Number(x.credit[a.bea])},
    directReceipts,history:fingerprint(a,x,grant)};
}

export function verifyCurrent(result){
  const target=expected[result.level];
  const runs=[result.reference,result.one,result.two];
  assert.deepEqual(runs.map(x=>x.history),target.histories,'Native settlement mismatch');
  assert.deepEqual(runs.map(x=>[x.directReceipts.Ada,x.directReceipts.Bea]),target.direct);
  assert.equal(result.track.length,target.rows);
  assert.equal(digest(result.track),target.trace,'Native path mismatch');
  for(const [i,x] of [result.one,result.two].entries()){
    const {marked,changed,elsewhere,early,allSHA256}=x.changes;
    assert.deepEqual([marked,changed,elsewhere,early,allSHA256],target.changes[i],'Changed journals mismatch');
    assert.equal(x.positive,x.payments-result.reference.payments);
    assert.deepEqual(x.stamps,target.stamps[i]);
    assert.deepEqual(x.inferred,[[0,i+1]]);
    assert.equal(x.oneChain,i===0);
    assert.equal(x.exits,i+1);
    for(const who of ['Ada','Bea']){
      assert.equal(x.directReceipts[who]-result.reference.directReceipts[who],x.stamps[who].length);
    }
  }
}

export function current(data,level=202){
  if(level!==202 && level!==4) throw Error('Expected --level 202 or 4');
  const a=data.openings[expected[level].key];
  assert.deepEqual([data.law,a.level,a.stock,a.placement,a.seed],[law,level,4,1,1477]);
  const ref=settle(a), hist=counts(a,ref);
  const predicted=forecast(a,ref,hist);
  const result={law,level,domain:level===202?'bounded patch, radius 50':'whole sphere',
    placement:a.placement,seed:a.seed,stock:a.stock,readers:{Ada:address(a,0),Bea:address(a,a.bea)},
    reference:summary(a,ref,0)};
  for(const grant of [1,2]){
    const live=settle(a,{grant});
    const {track,...reading}=compare(a,ref,hist,live);
    if(grant===1){
      assert.deepEqual(track.map(([u,k,n,,j])=>[u,k,n,j]),predicted);
      for(const [u,,,v,j] of track) assert.equal(a.stock+Number(u===0)+2*j-v,1);
      result.track=track;
      reading.trace=digest(track);
    }
    result[grant===1?'one':'two']={...summary(a,live,grant),...reading};
  }
  verifyCurrent(result);
  return result;
}

