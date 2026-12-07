import {materialTerms} from './electric-field.js';

// Row 26, common_geometry/matter/probe.json. The held Level 2 bank has
// 16,777,216 independently prepared copies per binary clock or stock reading.
const shots = 2**24;
const port = [
  [[5134123,3425302],[4666653,4333040]],
  [[4195387,4772396],[862903,4249170]],
];
const counts = [126839,87211];
const epsilon = Math.sqrt(Math.log(2*(3*4*2*5+3*2*8)/.01)/(2*shots));

function heldMark() {
  const gaps = [(5-Math.sqrt(5))/2,(5+Math.sqrt(5))/2];
  const phaseError = 2*Math.asin(Math.SQRT2*epsilon*4*Math.sqrt(3));
  const readings = gaps.map((gap,i) => {
    const phi = port.map(mark => {
      const [c,s] = mark[i].map(n => n/shots-1/6);
      return Math.atan2(s,c);
    });
    const step = phi[1]-phi[0];
    if (!(phaseError<step && step+phaseError<Math.PI)) throw Error('Unresolved matter probe clock.');
    return [(step-phaseError)/gap,(step+phaseError)/gap];
  });
  const lo = Math.max(...readings.map(r => r[0])), hi = Math.min(...readings.map(r => r[1]));
  if (lo>=hi) throw Error('The two reference hands disagree.');
  return (lo+hi)/2;
}

function arrive(H, phase, sign) {
  // Scale the exponential into sixteen short free-evolution intervals. Each
  // is evaluated on the same fixed H, without scheduling individual hops.
  let re = [0,Math.SQRT1_2,0,sign*Math.SQRT1_2], im = [0,0,0,0];
  const apply = v => H.map(row => row.reduce((sum,c,j) => sum+c*v[j],0));
  for (let i=0;i<16;i++) {
    let r = re.slice(), s = im.slice();
    for (let n=1;n<=24;n++) {
      [r,s] = [apply(s).map(x => x*phase/(16*n)),apply(r).map(x => -x*phase/(16*n))];
      re = re.map((x,j) => x+r[j]);
      im = im.map((x,j) => x+s[j]);
    }
  }
  const probabilities = re.map((x,i) => x*x+im[i]**2);
  if (Math.abs(probabilities.reduce((a,b)=>a+b,0)-1)>1e-11) throw Error('Matter transport lost probability.');
  return probabilities[0]+probabilities[2];
}

export function freeDimerProbe(kernel,camera) {
  if (camera.run!=='level2' || camera.release!=='20261203-electric-seams-v1') throw Error('Different free matter camera.');
  const cells = new Map(camera.cells.map(c=>[c.offset,c]));
  function peers(u) {
    const result = cells.get(u)?.neighbors.filter(n=>n.enrolled);
    if (!result) throw Error('Missing matter guide station.');
    for (const p of result) {
      const back = cells.get(p.offset)?.neighbors[p.reverse_slot];
      if (!(p.verified && back?.verified && back.enrolled && back.offset===u && back.service_rank===p.service_rank)) {
        throw Error('Unverified free matter contact.');
      }
    }
    return result.map(n=>n.offset);
  }
  const source = [82,94], rail = [83,81];
  const geometry = new Map([...source,...rail].map(u=>[u,peers(u)]));
  if (!geometry.get(82).includes(94) || !geometry.get(83).includes(81)) throw Error('Disconnected matter station.');
  for (const s of source) for (const p of rail) {
    if (geometry.get(s).includes(p)!==(s===82 && p===83)) throw Error('Different source-facing contact.');
  }
  const exchange = materialTerms(kernel,'exchange',0,4);
  const back = materialTerms(kernel,'exchange',4,0);
  if (exchange.length!==1 || exchange[0].left!==4 || exchange[0].right!==0 ||
      back.length!==1 || back[0].left!==0 || back[0].right!==4 ||
      [exchange[0],back[0]].some(t=>t.amplitudeHalves!==2 || t.changeThirds!==0)) throw Error('Neutral probe exchange refused.');
  const hop = -exchange[0].amplitudeHalves/4;
  const phase = heldMark();
  const states = source.flatMap(s=>rail.map(p=>[s,p]));
  function generator(open) {
    // Count all load contrasts. If both vacancies touch, their common edge
    // has identical stocks and contributes zero instead of two edge costs.
    const diagonals = states.map(([s,p]) => {
      const incident = geometry.get(s).length+geometry.get(p).length;
      const cross = s===82 && p===83;
      const load = 8*(incident-2*Number(cross));
      const withdrawn = !open && ((s===82)!==(p===83));
      return load-8*Number(withdrawn);
    });
    return diagonals.map((d,i)=>states.map((_,j)=>
      j===i ? d-diagonals[3] : ([1,2].includes(i^j) ? hop : 0)));
  }
  const live = generator(true);
  const lower = arrive(live,phase,1), upper = arrive(live,phase,-1);
  // When the source is detuned by the withdrawn load, its stationary
  // eigenbasis changes. Factorization gives this null for ANY source state.
  const cut = generator(false);
  if (cut[0][0]-cut[1][1]-cut[2][2]+cut[3][3]!==0 ||
      Math.abs(arrive(cut,phase,1)-arrive(cut,phase,-1))>1e-12) throw Error('Matter guide disconnect control failed.');
  const percentage = p=>(100*p).toFixed(3)+'%';
  return {
    title:'Release a separate matter probe',
    activeOffsets:[82,94,81,83],
    description:'Prepare the source pair with lower or higher exchange energy. Release a second empty place at owner 81 and let it exchange freely with 83. At the same mark of the independent clock, 83 checks whether the probe arrived. The source changes that probability through its neighbouring load contact. Withdrawing that contact makes the probe independent of the source at every mark.',
    rows:[
      ['Later mark on observer 94’s reference clock',phase.toFixed(5)],
      ['Arrival forecast, lower / higher source',percentage(lower)+' / '+percentage(upper)],
      ['Recorded arrivals, lower / higher',counts.map(n=>percentage(n/shots)).join(' / ')],
      ['Source contrast with the load contact withdrawn','0 at every mark'],
      ['Gravity comparison','The two stations give a material arrival probability. A proper radial acceleration needs calibrated ranges.'],
    ],
  };
}
