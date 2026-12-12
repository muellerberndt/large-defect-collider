// Two preparations of the same probe. Calibrate the current by the records
// at both ends, including the outward electric write and the probe's load.
import { ElectricField, materialTerms, rational } from './electric-field.js';

const check = (ok, label) => { if (!ok) throw Error('Signed neutral comparison: '+label); };
const V = 0, U = 4, L = 5, D = 6;
const load = s => Number(s>V) + Number(s===D);
const integer = x => {
  check(x.d===1n, 'fractional reading');
  return Number(x.n);
};
const permutations = [[1,2,3],[1,3,2],[2,1,3],[2,3,1],[3,1,2],[3,2,1]];

// columns comes from twoVertexColumns with zero circulation, on the same kernel.
export function signedNeutral(kernel, track, columns) {
  const {rim, left, right, sibling, parking} = track;
  const [a,b,c,f,e,d] = rim;
  const p = left[0], q = right[0];
  const keys = [...rim,...left,...right,sibling,parking], edges = columns.contacts.map(h=>h.ends);
  const current = s => kernel.electric_charge_thirds(s);
  check(columns.winding===0 && columns.ordered[3]===d && edges[10][1]===q, 'track mismatch');
  let moves = 0;
  const slot = (x,i) => x.stocks.get(BigInt(i));
  const value = (x,i) => integer(x.field.enclosed([i]));
  function verify(x) {
    for (const i of keys) check(value(x,i) === current(slot(x,i)),'Gauss comparison at '+i);
    return x;
  }
  function prepare(stocks, flux) {
    return verify({stocks:new Map(keys.map(i=>[BigInt(i), stocks[i] ?? V])),
      field:new ElectricField(edges,[],edges.map(([i,j],k)=>[i,j,rational(flux[k])]))});
  }
  function copy(x) {
    return prepare(Object.fromEntries(x.stocks),edges.map(([i,j])=>integer(x.field.read(i,j))));
  }
  function send(x,i,j,op='exchange',k=0) {
    const before=integer(x.field.read(i,j));
    const m=x.field.compare(kernel,op,x.stocks,i,j,k);
    check(integer(m.outward)-before===m.term.changeThirds &&
      integer(m.outward)===-integer(m.peer), 'link');
    if (op==='exchange') check(m.term.amplitudeHalves===2, 'swap phase');
    ++moves;
    verify(x);
    return m.term;
  }
  function across(x, path) {
    const prior = path.map(i=>slot(x,i));
    for (let k=1;k<path.length;++k) send(x,path[k-1],path[k]);
    for (let k=path.length-2;k>0;--k) send(x,path[k-1],path[k]);
    check(path.every((v,i)=>slot(x,v)===prior[i===0 ? path.length-1 : i===path.length-1 ? 0 : i]),
      'endpoint');
    return x;
  }
  const common = {};
  for (const arm of [left,right]) arm.slice(1).forEach((id,k)=>common[id]=k+1);
  const ready = (row) => prepare({...common,[parking]:U,[sibling]:U,
    [p]:row.probes[0],[q]:row.probes[1],...Object.fromEntries(columns.ordered.map((i,k)=>[i,row.rim[k]]))},
    row.flux);
  const single = ready(columns.flight.words[3]);
  const missed = ready(columns.flight.words[5]);
  // Prepare the reciprocal pair by the very same exchange. Preparing the
  // charge at a second source could change the reference on another link.
  const commonPair=copy(single), paired=[];
  for (let n=0;n<2;++n) {
    const incoming=[slot(commonPair,d),slot(commonPair,q)];
    const link=integer(commonPair.field.read(d,q));
    const term=send(commonPair,d,q);
    paired.push({incoming,link,term,opposite:integer(commonPair.field.read(q,d))});
  }
  check(keys.every(i=>slot(commonPair,i)===slot(single,i)) &&
    edges.every(([i,j])=>integer(single.field.read(i,j))===integer(commonPair.field.read(i,j))),
    'paired reversal');
  const blank = copy(single);
  blank.stocks.set(BigInt(d), V); // omit only the neutral on a separate preparation
  verify(blank);
  const lower = across(ready(columns.before.words[0]),[a,d]);
  const pairs = [];
  for (let k=0;k<4;++k) {
    const x = prepare({...common,[a]:D,[d]:U,[q]:D},
      [0,0,0,0,0,0,-3,-3,-2,-1,0,-3,-2,-1,0,0]);
    send(x,a,p,'withhold');
    const h = send(x,q,sibling,'repair',k);
    check(Math.abs(h.amplitudeHalves)===1,'herald');
    if (slot(x,q)===U) send(x,q,sibling);
    across(x,[d,e,parking]);
    across(x,[a,d]);
    pairs.push(x);
  }
  check(pairs.every(x=>keys.every(i=>slot(x,i)===slot(pairs[0],i)) &&
    edges.every(([i,j])=>integer(x.field.read(i,j))===integer(pairs[0].field.read(i,j)))), 'double reset');
  function includeTrio(x, order) {
    for (let k=0;k<3;++k) {
      const j=order[k];
      across(x,[...left.slice(0,j+1).reverse(),a,...[b,c,f].slice(0,k+1)]);
    }
    check([b,c,f].every((site,i)=>slot(x,site)===order[i]), 'colour preparation');
    return x;
  }
  const cut = x=>integer(x.field.enclosed(rim));
  const reading = (x,i) => [load(slot(x,i)),value(x,i)];
  function test(sample, probe) {
    const x=copy(sample);
    if (probe===U) send(x,q,sibling);
    check(slot(x,q)===probe, 'probe input');
    const input=reading(x,q), target=reading(x,d);
    const initial=cut(x), spectator=value(x,a);
    const occupancy=rim.reduce((s,i)=>s+load(slot(x,i)),0);
    const transfer = send(x,d,q);
    const final=cut(x), output=reading(x,q), daughter=reading(x,d);
    check(final-initial===transfer.changeThirds && output[1]-input[1]===initial-final,
      'current continuity');
    const sign = input[0]===1 && output[0]===1 && target[0]===1 && daughter[0]===1 &&
      Math.abs(final-initial)===3 ? (final-initial)/3 : 0;
    return {initial,occupancy,spectator,target,input,output,daughter,final,sign};
  }
  const prepareBoth = sample => [test(sample,L),test(sample,U)];
  const controls = {one:prepareBoth(single), vacant:prepareBoth(blank), missed:prepareBoth(missed)};
  for (const [name, opening] of [['compensatedLower',lower],['compensatedDouble',pairs[0]],
    ['spectators',across(copy(single),[p,a])]]) {
    const results=permutations.map(order=>prepareBoth(includeTrio(copy(opening),order)));
    check(results.every(result=>JSON.stringify(result)===JSON.stringify(results[0])), 'colour order');
    controls[name]=results[0];
  }
  for (const readings of Object.values(controls)) check(readings.every(r=>r.initial===0),'opening');
  const samples=[blank,...[1,2,3].map(i=>across(copy(blank),[...left.slice(0,i+1).reverse(),a,d])),
    single,lower,pairs[0]];
  const sharp=[];
  for (const probe of [L,U]) for (let stock=0;stock<7;++stock) {
    const terms=materialTerms(kernel,'exchange',stock,probe);
    const sample=samples[stock];
    check(terms.length===1 && slot(sample,d)===stock, 'sharp comparison');
    sharp.push({probe,stock,term:terms[0],report:test(sample,probe)});
  }
  return {receiver:d,probe:q,rim,controls,sharp,paired,colourOrders:permutations.length,moves};
}
