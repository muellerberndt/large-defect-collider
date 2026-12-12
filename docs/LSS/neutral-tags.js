// Charged tags on two banks of a hexagon. The kernel supplies one signed column
// at a time. All coherent controls and continuous propagation are separate.
import { ElectricField, materialTerms, rational } from './electric-field.js';

export const neutralTrack = {
  rim: [1569405423, 1569405421, 1569405413, 1569405415, 1569405414, 1569405420],
  left: [1569405422, 1569405410, 1569405329, 1569405340],
  right: [1569405409, 1569405411, 1569405408, 1569405216],
  sibling: 1569405218, parking: 1569405225
};
const check = (ok, message) => { if (!ok) throw Error('Neutral comparison: ' + message); };
const pairs = path => path.slice(1).map((b, i) => [path[i], b]);
const V = 0, U = 4, L = 5, D = 6;
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const integral = q => {
  check(q.d === 1n, 'noninteger sharp transfer');
  return Number(q.n);
};
const charge = (board, region) => integral(board.field.enclosed(region));
const stock = (board, id) => board.stocks.get(BigInt(id));

export function twoVertexColumns(kernel, camera, track = neutralTrack, winding = 0) {
  check(camera.release === '20261203-electric-seams-v1', 'release');
  check(['level1','level202-r3000'].includes(camera.run), 'wrong cut');
  const { rim, left, right, sibling, parking } = track;
  const [a,b,c,f,e,d] = rim;
  const p = left[0], q = right[0], ids = [...rim, ...left, ...right, sibling, parking];
  const S = [a,b,c], R = [d,e,f], ordered = [...S,...R];
  const edges = [...pairs([...rim,a]), ...pairs([a,...left]), ...pairs([d,...right]),
    [q,sibling],[e,parking]];
  const cells = new Map(camera.cells.map(cell => [cell.offset,cell]));
  check(new Set(ids).size === 16 && ids.every(i => cells.has(i)), 'missing owner');
  const contacts = edges.map(([i,j]) => {
    const x = cells.get(i), y = cells.get(j);
    const m = x.neighbors.find(z => z.offset === j);
    const n = y.neighbors.find(z => z.offset === i);
    check(m && n && m.service_rank && m.service_rank === n.service_rank &&
      m.reverse_slot === n.slot && n.reverse_slot === m.slot, 'enrollment');
    const w = m.service_receipt, v = n.service_receipt;
    check(((w & 240) | (w & 3) << 2 | (w & 12) >> 2) === v, 'reciprocal loads');
    check(x.electric[m.slot] === -y.electric[n.slot], 'reciprocal electric');
    return {ends:[i,j], slots:[m.slot,n.slot], ports:[x.mouths[m.slot],y.mouths[n.slot]],
      rank:m.service_rank, receipts:[w,v], fluxChange:x.electric[m.slot],
      settledCharges:[x.electric[6],y.electric[6]]};
  });
  if (camera.run === 'level202-r3000') {
    check(equal(track.rim,neutralTrack.rim) && equal(track.left,neutralTrack.left) &&
      equal(track.right,neutralTrack.right) && sibling === neutralTrack.sibling &&
      parking === neutralTrack.parking, 'wrong Level 202 track');
    for (const [idx,rank,flux,charges] of [[6,8,3,[0,-3]],[14,9,0,[-3,0]]]) {
      const r = contacts[idx];
      check(r.rank === rank && equal(r.receipts,[18,24]) &&
        r.fluxChange === flux && equal(r.settledCharges,charges), 'sharp birth');
    }
    check(contacts[0].rank === 30 && equal(contacts[0].receipts,[1,4]), 'quiet comparison');
  }
  // Other occupied sites are single stocks. Both possible doubles have
  // precisely the three surveyed contacts, so there is no omitted competitor.
  for (const i of [a,q]) {
    check(cells.get(i).neighbors.every(n => !n.service_rank ||
      edges.some(edge => edge.includes(i) && edge.includes(n.offset))), 'double escapes');
  }
  const charges = Array.from({length:7},(_,i)=>kernel.electric_charge_thirds(i));
  check(equal(charges,[0,1,1,1,0,-3,-3]), 'charge calibration');
  const out = {repair:0,exchange:0,withhold:0};
  function audit(x) {
    for (const i of ids) check(charge(x,[i]) === charges[stock(x,i)], 'unbalanced cut at '+i);
    for (const [i,j] of edges) check(x.field.read(i,j).n === -x.field.read(j,i).n, 'peer');
    return x;
  }
  const fluxes = x => edges.map(([i,j]) => integral(x.field.read(i,j)));
  const word = x => [ids.map(i => stock(x,i)),fluxes(x)];
  const copy = x => ({stocks:new Map(x.stocks),field:new ElectricField(edges,[],
    edges.map(([i,j])=>[i,j,x.field.read(i,j)]))});
  function apply(x, [i,j], op='exchange', k=0) {
    const pair = x.field.compare(kernel,op,x.stocks,i,j,k);
    ++out[op];
    check(integral(pair.outward) === -integral(pair.peer), 'signed transfer');
    check(op==='repair' || pair.term.amplitudeHalves===2, 'exchange phase');
    check(integral(pair.outward)-integral(pair.prior) ===
      charges[pair.term.left]-charges[pair.before[0]],'left current');
    check(integral(pair.peer)+integral(pair.prior) ===
      charges[pair.term.right]-charges[pair.before[1]],'right current');
    audit(x);
    return pair.term;
  }
  function transact(input, path) {
    const x = copy(input), walk = pairs(path);
    for (const edge of [...walk,...walk.slice(0,-1).reverse()]) apply(x,edge);
    for (const i of ids) {
      const src = i===path[0] ? path.at(-1) : i===path.at(-1) ? path[0] : i;
      check(stock(x,i) === stock(input,src), 'relay not restored');
    }
    return x;
  }
  const initial = () => {
    const stocks = new Map(ids.map(i=>[BigInt(i),V]));
    stocks.set(BigInt(a),D);
    stocks.set(BigInt(q),D);
    stocks.set(BigInt(d),U);
    for (const arm of [left,right]) arm.slice(1).forEach((id,k)=>stocks.set(BigInt(id),k+1));
    const reference = [...pairs([a,...left]).map(([i,j],k)=>[i,j,rational([-3,-3,-2,-1][k])]),
      ...pairs(right).map(([i,j],k)=>[i,j,rational(k-3)])];
    return audit({stocks,field:new ElectricField(edges,[],reference)});
  };
  const orderedContacts = contacts.slice().sort((x,y)=>x.rank-y.rank);
  const records = [];
  let loaded;
  for (let i=0;i<4;++i) for (let j=0;j<4;++j) {
    let x = initial();
    const heralds = [];
    for (const {ends,rank} of orderedContacts) {
      const [u,v] = ends, first = u===a && v===p, second = u===q && v===sibling;
      const count = materialTerms(kernel,'repair',stock(x,u),stock(x,v)).length;
      check(count === (first || second ? 4 : 1), 'primary competitor');
      const term = apply(x,ends,'repair', first ? i : second ? j : 0);
      if (first || second) {
        check(Math.abs(term.amplitudeHalves)===1 && equal([term.left,term.right].sort(),[U,L]),'singlet inventory');
        heralds.push({rank,...term});
      }
    }
    for (const [i,j] of [[a,p],[q,sibling]]) if (stock(x,i)===U) apply(x,[i,j]);
    x = transact(x,[d,e,parking]);
    check(stock(x,parking)===U && stock(x,a)===L && stock(x,q)===L &&
      stock(x,p)===U && stock(x,sibling)===U && rim.slice(1).every(v=>stock(x,v)===V),'reset');
    if (loaded) check(equal(word(x),word(loaded)), 'which birth survived loading');
    loaded = x;
    records.push(heralds);
  }
  const withheld = initial();
  apply(withheld,[a,p],'withhold');
  check(stock(withheld,a)===D && stock(withheld,p)===V,'withheld birth');
  const circulation = winding < 0 ? [a,...rim.slice(1).reverse(),a] : [...rim,a];
  for (let loop=0;loop<Math.abs(winding);loop++) for (const edge of pairs(circulation)) apply(loaded,edge);
  check(fluxes(loaded).slice(0,6).every(k=>k===3*winding),'winding');
  const locate = (group, board) => {
    const n = group.findIndex(g=>equal(word(g),word(board)));
    check(n>=0,'stock or electric record outside the measured words');
    return n;
  };
  // Direct and inverse probe exchanges. The path flag is never read on
  // coherent signal copies. Sharp calibration copies check every branch.
  const charged = S.map((_,i)=>transact(loaded,S.slice(0,i+1)));
  const neutral = charged.map((x,i)=>transact(x,[p,...S.slice(0,i+1)]));
  const neutralHome = neutral[0];
  for (const site of R) {
    const path = [a,...R.slice(0,R.indexOf(site)+1)];
    neutral.push(transact(neutralHome,path));
  }
  const received = R.map((_,i)=>transact(neutral[i+3],[q,...R.slice(0,i+1)]));
  function vertices(inputs, outputs, bank, probe, wanted) {
    return inputs.map((x,i) => bank.map((_,k) => {
      const y = transact(x,[probe,...bank.slice(0,k+1)]);
      const tag = stock(y,probe);
      const target = tag===wanted ? locate(outputs,y) : null;
      check((i===k && target===i) || (i!==k && tag===V), 'signed occupancy');
      return {input:i,arm:k,probe:tag,cut:charge(y,bank),output:target};
    }));
  }
  const send = vertices(charged,neutral.slice(0,3),S,p,L);
  const receive = vertices(neutral.slice(3),received,R,q,U);
  const absent = R.map((_,k)=>{
    const y=transact(neutralHome,[q,...R.slice(0,k+1)]);
    check(stock(y,q)===V && charge(y,R)===-3,'empty receiver');
    return {probe:stock(y,q),cut:charge(y,R)};
  });
  const reverse = received.map((x,i)=>{
    const y = transact(x,[q,...R.slice(0,i+1)]);
    check(stock(x,q)===U && stock(y,q)===L && charge(y,R)===0,'opposite current');
    return {from:charge(x,[q]),to:charge(y,[q]),target:locate(neutral,y)};
  });
  // An upper exchanged with an upper leaves the detector neutral as well.
  // The receiver must compare both readings of the probe, including its input.
  const wrongSign = R.map((_,i)=>{
    const x=transact(neutral[i+3],[q,sibling]);
    const y=transact(x,[q,...R.slice(0,i+1)]);
    check(stock(x,q)===U && stock(y,q)===U && equal(word(x),word(y)), 'same-sign control');
    return {from:charge(x,[q]),to:charge(y,[q]),cut:charge(y,R)};
  });
  const quiet = R.map((_,k)=>{
    const x=copy(neutral[k+3]);
    apply(x,[q,d],'withhold');
    check(stock(x,q)===L && charge(x,R)===0,'detector withheld');
    return stock(x,q);
  });
  const propagation = (space, paths) => ({
    columns:paths.map(path=>({path, targets:space.map(x=>locate(space,transact(x,path)))})),
    words:space.map(x=>({rim:ordered.map(i=>stock(x,i)),probes:[stock(x,p),stock(x,q)],flux:fluxes(x),
      cuts:[charge(x,S),charge(x,R)], squareSum:fluxes(x).reduce((s,k)=>s+k*k,0)}))
  });
  const before = propagation(charged,pairs(S)), after = propagation(received,pairs(R));
  const flight = propagation(neutral,[...pairs([...rim,a]),[b,a,d,e]]);
  check(flight.words.every(w=>equal(w.flux,flight.words[0].flux)), 'neutral field record');
  check(before.words.every(w=>equal(w.cuts,[-3,0])) && after.words.every(w=>equal(w.cuts,[0,-3])) &&
    flight.words.every(w=>equal(w.cuts,[0,0])), 'charge sequence');
  return {run:camera.run, contacts, winding, records, send, receive, absent, reverse, wrongSign, quiet,
    before, flight, after, ordered, calls:out};
}
