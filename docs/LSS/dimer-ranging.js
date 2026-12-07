// row_26/mass_gravity/stress/strain/ranging.json, complete Level 2 camera.
import {ElectricField, rational} from './electric-field.js';

const common = [81,83,82,94,95,92];
const reference = [21,29,26,81,92,86];
const taps = [[82,83],[94,95]];
const stations = [[81,92],[89,306]];
const loops = [
  [82,83,81,26,29,31,30,25,27,24,36,148,312,315,313],
  [94,89,91,88,244,164,167,165,246,247,245,253,250,85,87,86,92,95],
];

const edgesOf = loop => loop.map((u,i) => [u,loop[(i+1)%loop.length]]);
const keyOf = (a,b) => a < b ? a+','+b : b+','+a;
const show = r => r.d===1n ? String(r.n) : r.n+'/'+r.d;
const add = (a,b) => rational(a.n*b.d+b.n*a.d,a.d*b.d);
const times = (a,b) => rational(a.n*b.n,a.d*b.d);
const quotient = (a,b) => rational(a.n*b.d,a.d*b.n);

function prepareField(links, faces, patterns) {
  const field = new ElectricField(links,faces);
  for (const [loop, charge] of patterns) {
    for (const [a,b] of edgesOf(loop)) field.write(a,b,add(field.read(a,b),rational(charge)));
  }
  return field;
}

function pulse(kernel, links, faces, sender, sense = 1, runningField = null) {
  const [anchor,spare] = stations[sender];
  const loop = loops[sender];
  const k = loop.indexOf(anchor);
  const fromAnchor = [...loop.slice(k),...loop.slice(0,k)];
  const tour = edgesOf(sense===1 ? fromAnchor : [anchor,...fromAnchor.slice(1).reverse()]);
  const field = runningField ?? new ElectricField(links,faces);
  const priorFlux = tour.map(([a,b]) => field.read(a,b));
  const priorSpare = field.read(anchor,spare);
  const stocks = new Map(loop.map(u => [BigInt(u),4]));
  stocks.set(BigInt(spare),1);
  const prior = new Map(stocks);
  const swap = (a,b) => field.compare(kernel,'exchange',stocks,a,b,0);
  for (const [a,b] of tour) swap(a,b);
  swap(anchor,spare);
  for (const [a,b] of [...tour].reverse()) swap(b,a);
  swap(anchor,spare);
  if ([...prior].some(([u,s]) => stocks.get(u)!==s) ||
      tour.some(([a,b],i) => show(field.read(a,b))!==show(add(priorFlux[i],rational(1)))) ||
      show(field.read(anchor,spare))!==show(priorSpare)) {
    throw Error('Private transmitter failed to restore pilot and stocks');
  }
  return field;
}

function localHand(links, owner) {
  const sign = owner===0 ? 1 : -1;
  const field = prepareField(links,[common,reference],[[common,1],[reference,sign]]);
  const gain = field.read(...taps[owner]);
  const coefficient = rational(owner===0 ? 13 : 11,9);
  let previous = rational(1), now = rational(1);
  const landmarks = new Map();
  const pairs = [];
  for (let mark=0; mark<=8; mark++) {
    const sensed = quotient(field.read(...taps[owner]),gain);
    if (show(sensed)!==show(now)) throw Error('Local mode lost its phase calibration');
    const pair = show(previous)+' · '+show(sensed);
    if (landmarks.has(pair)) throw Error('Ambiguous local clock');
    landmarks.set(pair,mark);
    pairs.push(pair);
    const next = add(times(coefficient,now),rational(-previous.n,previous.d));
    previous = now;
    now = next;
    field.step();
  }
  return {at: i => landmarks.get(pairs[i]), pairs};
}

function trial(kernel, links, faces, clocks, sender, wait) {
  const receiver = 1-sender;
  const outward = pulse(kernel,links,faces,sender);
  const returned = pulse(kernel,links,faces,receiver,-1);
  if (outward.read(...taps[receiver]).n!==0n || returned.read(...taps[sender]).n!==0n) {
    throw Error('A private tap observed a mark at launch');
  }
  let arrival = null, turn = null;
  for (let n=0; n<=8; n++) {
    const reading = outward.read(...taps[receiver]);
    if (arrival===null && reading.n!==0n) arrival = clocks[receiver].at(n);
    if (turn===null && arrival!==null && clocks[receiver].at(n)===arrival+wait) turn=clocks[receiver].at(n);
    if (turn!==null && returned.read(...taps[sender]).n!==0n) {
      const duration = clocks[sender].at(n)-clocks[sender].at(0);
      return {duration,range:duration/2,corrected:(duration-turn+arrival)/2};
    }
    outward.step();
    if (turn!==null) returned.step();
  }
  return null;
}

function sharedMarks(kernel, links, clocks) {
  const faces = [common,reference];
  function copy(source) {
    const next = new ElectricField(links,faces);
    next.seams = new Map(source.seams);
    for (const [name,face] of next.faces) face.magnetic = source.faces.get(name).magnetic;
    return next;
  }
  const origin = new ElectricField(links,faces);
  const gains = [0,1].map(sender => {
    const field = pulse(kernel,links,faces,sender);
    field.step();
    return field.read(...taps[1-sender]);
  });
  const decode = (observed,baseline,gain) => {
    const d = quotient(add(observed,rational(-baseline.n,baseline.d)),gain);
    return d.n===0n ? 0 : d.n>0n ? 1 : -1;
  };
  let past = [{field:origin,word:''}];
  const counts = [1];
  const ranges = new Set();
  const checkpoints = [];
  for (let depth=0; depth<4; depth++) {
    const src = depth%2, recv = 1-src;
    const next = [];
    for (const {field,word} of past) {
      for (const bit of [-1,1]) {
        const running = copy(field), sham = copy(field);
        pulse(kernel,links,faces,src,bit,running);
        running.step(); sham.step();
        const arrived = decode(running.read(...taps[recv]),sham.read(...taps[recv]),gains[src]);
        const noReply = copy(running);
        pulse(kernel,links,faces,recv,-arrived,running);
        running.step(); noReply.step();
        const acknowledged = -decode(running.read(...taps[src]),noReply.read(...taps[src]),gains[recv]);
        if (arrived!==bit || acknowledged!==arrived) throw Error('The receiver and sender have different records');
        ranges.add((clocks[src].at(2*depth+2)-clocks[src].at(2*depth))/2);
        next.push({field:running,word:word+(acknowledged===1?'+':'−')});
      }
    }
    counts.push(new Set(next.map(x=>x.word)).size);
    if ([1,2,4].includes(depth+1)) {
      checkpoints.push(next.find(x=>'+−−+'.startsWith(x.word)).word);
    }
    past=next;
  }
  if (counts.join()!=='1,2,4,8,16' || ranges.size!==1 || !ranges.has(1)) throw Error('Shared history or ranging changed');
  return {counts, checkpoints, range:[...ranges][0]};
}

function nativeChart(camera) {
  const cells = new Map(camera.cells.map(c => [c.offset,c]));
  const edges = new Map();
  for (const ring of [common,reference,...loops]) {
    for (const [u,v] of edgesOf(ring)) edges.set(keyOf(u,v),[u,v]);
  }
  for (const [u,v] of stations) edges.set(keyOf(u,v),[u,v]);
  const links = [...edges.values()];
  for (const [u,v] of links) {
    if (!cells.get(u)?.neighbors.some(p => p.offset===v && p.enrolled && p.verified)) {
      throw Error('A private radar winding or clock face lacks its enrolled edge');
    }
  }
  return {cells, links, clocks:[localHand(links,0),localHand(links,1)]};
}

function sharedRows(shared) {
  return [
    ['Acknowledged signs on one history',shared.checkpoints.join(' → ')],
    ['Possible shared words after 0, 1, 2, 3, 4 marks',shared.counts.join(' → ')],
    ['Corrected range throughout the shared records',String(shared.range)+' landmark unit'],
  ];
}

export function dimerClockEcho(kernel,camera) {
  const {links,clocks}=nativeChart(camera);
  return [0,1].map(i=>trial(kernel,links,[common,reference],clocks,i,0));
}

export function dimerSharedRecord(kernel,camera) {
  const {links,clocks}=nativeChart(camera);
  return {title:'Acknowledge more signs at the same radar range',activeOffsets:[82,83,94,95],
    description:'Level 2 observers 82 and 94 alternate choices on an evolving electric field. The receiving owner reads each sign, replies, and the sender checks the returned sign. The number of distinguishable shared histories grows while the corrected electric range on this held pair stays fixed.',
    rows:sharedRows(sharedMarks(kernel,links,clocks))};
}

export function dimerRanging(kernel,camera) {
  const {cells,links,clocks}=nativeChart(camera);
  const shared = sharedMarks(kernel,links,clocks);
  const immediate = [0,1].map(i => trial(kernel,links,[common,reference],clocks,i,0));
  const delayed = [0,1].map(i => trial(kernel,links,[common,reference],clocks,i,1));
  const noFace = [0,1].map(i => trial(kernel,links,[reference],clocks,i,0));
  if (immediate.some(r => r?.range!==1) || delayed.some(r => r?.range!==1.5 || r?.corrected!==1) || noFace.some(Boolean)) {
    throw Error('The phase echo or its controls disagree');
  }
  // Right-side material removal does not modify electric enrollment. If that
  // same seam is also removed electrically, A can still reach B but a private
  // divergence-free return at B needs two non-dimer edges.
  const rightGate = keyOf(94,89);
  const surviving = links.filter(([u,v]) => keyOf(u,v)!==rightGate);
  const forward = pulse(kernel,surviving,[common,reference],0);
  forward.step();
  const first = forward.read(...taps[1]);
  const privateDegree = cells.get(94).neighbors.filter(p => p.enrolled && p.verified &&
    p.offset!==82 && keyOf(94,p.offset)!==rightGate).length;
  if (show(first)!=='2/9' || privateDegree!==1) throw Error('The partial electrical withdrawal changed');
  return {
    title:'Range the stationary dimer in both directions',
    activeOffsets:[82,83,94,95,89],
    description:'Observers 82 and 94 read separate electric phase hands and use completed charge windings for the outgoing and returning marks. Both obtain the same echo range across the four tested material-contact settings. Holding the reply one extra landmark lengthens the raw range. The stations then alternate four independently selected signs on a field that keeps evolving. Comparing each tap with a same-history run without the new mark lets both stations agree which sign arrived. Removing an electrical contact can leave a visible outward mark while preventing the return.',
    rows:[
      ['Immediate return, two senders',immediate.map(r=>r.duration).join(' / ')+' phase increments'],
      ['One-landmark wait, raw / corrected range',delayed[0].range+' / '+delayed[0].corrected],
      ['Right contact withdrawn electrically, outward / return',show(first)+' / no private return'],
      ['Shared signal face withdrawn',noFace.every(r=>r===null)?'No return in 8 landmarks':'Return detected'],
      ...sharedRows(shared),
    ],
  };
}
