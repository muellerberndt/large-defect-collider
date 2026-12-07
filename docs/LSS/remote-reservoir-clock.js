// Level 2 replay of row_26/mass_gravity/clock/remote.py. Both preparations
// use the same two-vacancy sector and the same commissioned exchanges.
import {materialTerms} from './electric-field.js';

const path = [237, 229, 310, 316, 319];
const pathEdges = [[0,1], [1,2], [2,3], [3,4]];

function matrix(kernel, cells, owners, bookings) {
  for (const [i, j] of bookings) {
    if (!cells.get(owners[i])?.neighbors.some(p => p.offset === owners[j] && p.enrolled && p.verified)) {
      throw Error('Unverified remote clock booking');
    }
  }
  // Each set bit denotes a vacancy in the conserved two-vacancy sector.
  const words = [];
  for (let i = 0; i < owners.length; i++) {
    for (let j = i+1; j < owners.length; j++) words.push((1 << i) | (1 << j));
  }
  const terms = new Map();
  for (const a of [0,4]) {
    for (const b of [0,4]) terms.set(a+','+b, materialTerms(kernel, 'exchange', a, b));
  }
  const H = words.map(() => words.map(() => 0));
  for (const [j, word] of words.entries()) {
    for (const [a,b] of bookings) {
      const s = word & (1<<a) ? 0 : 4;
      const t = word & (1<<b) ? 0 : 4;
      H[j][j] += (s === t ? 0 : 8) + 0.5;
      for (const term of terms.get(s+','+t)) {
        if (term.changeThirds !== 0) throw Error('Neutral clock transported electric charge');
        let target = word & ~((1<<a) | (1<<b));
        if (term.left === 0) target |= 1<<a;
        if (term.right === 0) target |= 1<<b;
        H[words.indexOf(target)][j] -= term.amplitudeHalves/4;
      }
    }
  }
  return {words, H};
}

function compare(kernel, cells, spur, joint, open = true) {
  const owners = [...path, ...spur];
  const bookings = [...pathEdges, ...(open ? [[joint,5]] : []), [5,6]];
  for (const s of spur) {
    if ([path[0],path.at(-1)].some(r => cells.get(r).neighbors.some(p => p.offset === s && p.enrolled))) {
      throw Error('Clock station touches a weighed reservoir');
    }
  }
  const {words,H} = matrix(kernel,cells,owners,bookings);
  const pairs = words.flatMap((word,i) => (word & (1<<5)) && !(word & (1<<6))
    ? [[i, words.indexOf(word ^ (1<<5) ^ (1<<6))]] : []);
  function records(reservoir, symmetric) {
    // Taylor coefficients of exp(-itH) on the preparation. The generator
    // powers already include 1/n!, allowing exact low-order comparisons.
    const left = (1<<reservoir) | (1<<5);
    const right = (1<<reservoir) | (1<<6);
    const powers = [words.map(word => Number(word === left || (symmetric && word === right)))];
    for (let n = 1; n <= 28; n++) {
      const previous = powers.at(-1);
      powers.push(H.map(row => row.reduce((sum,h,j) => sum + h*previous[j], 0)/n));
    }
    const coeff = Array(29).fill(0);
    for (let n = 1; n < coeff.length; n+=2) {
      for (let a = 0; a <= n; a++) {
        const b = n-a;
        const sign = ((a-b)%4+4)%4 === 1 ? 1 : -1;
        const product = pairs.reduce((sum,[l,r]) => sum+powers[a][l]*powers[b][r],0);
        coeff[n] += sign*product*(symmetric ? 1 : 2);
      }
    }
    return coeff;
  }
  return [0,4].map(source => [records(source,false), records(source,true)]);
}

function evaluate(coeff, t) {
  return coeff.reduceRight((sum,c) => c+t*sum, 0);
}

function vacancyCoincidence(kernel, cells) {
  const {words,H} = matrix(kernel,cells,[237,229,231,228],[[0,1],[1,2],[2,3]]);
  // Start occupied by vacancies at 237 and 228. Detect both 231 and 228 vacant.
  let vector = words.map(word => Number(word === 0b1001));
  const target = words.indexOf(0b1100);
  const amplitude = [0,0];
  for (let n = 0; n <= 52; n++) {
    const sign = (n+1)%4 < 2 ? 1 : -1;
    amplitude[n%2] += sign*vector[target];
    vector = H.map(row => row.reduce((sum,h,j) => sum+h*vector[j],0)/(4*(n+1)));
  }
  return amplitude[0]**2+amplitude[1]**2;
}

export function remoteReservoirClock(kernel, camera) {
  const cells = new Map(camera.cells.map(c => [c.offset,c]));
  const [[xA,qA],[xB,qB]] = compare(kernel,cells,[231,228],1);
  const target = evaluate(xA,1/64);
  let lo = 0, hi = 1/32;
  for (let n = 0; n < 46; n++) {
    const mid = (lo+hi)/2;
    if (evaluate(xB,mid) < target) lo=mid;
    else hi=mid;
  }
  const gap = evaluate(qA,1/64)-evaluate(qB,(lo+hi)/2);
  const cubic = (x,q) => q[3]-q[1]*x[3];
  const residual = cubic(xA,qA)-cubic(xB,qB);
  const reference = cells.get(216)?.neighbors.find(p => p.offset === 219 && p.enrolled && p.verified);
  if (!reference) throw Error('Independent phase reference is absent');
  const coincidence = vacancyCoincidence(kernel,cells);
  const controls = [compare(kernel,cells,[311,309],2), compare(kernel,cells,[231,228],1,false)];
  const controlsAgree = controls.every(([a,b]) => a.every((coeff,i) =>
    Math.abs(evaluate(coeff,1/64)-evaluate(b[i],1/64)) < 1e-13));
  if (Math.abs(residual+17/24) > 1e-11 || !controlsAgree || Math.abs(coincidence-0.0000274998506405)>1e-14 || !(gap < -2.69795e-6 && gap > -2.69797e-6)) {
    throw Error('Remote hand calibration or comparison failed');
  }
  const show = (n,k) => n.toFixed(k).replace('-', '−');
  return {
    title:'Read a reservoir from two gateways away',
    activeOffsets:[...path,231,228],
    description:'Prepare the vacancy at 237 or 319. Observers 231 and 228 share a two-site exchange hand. Match its reading on separately prepared copies, then compare their second quadrature. Moving the vacancy changes that reading even at equal hand marks. The remote signal follows the material preparation. A common change of clock rate alone would give zero. In a separate sharp preparation, count how often both hand sites become vacant. An isolated exchange pair at 216 and 219 marks a quarter radian. Only the nearby reservoir can supply the second vacancy through this booked path.',
    rows:[
      ['Matched localized-hand reading',show(target,9)],
      ['Second reading, first minus second preparation',show(gap*1e6,6)+' × 10⁻⁶'],
      ['Cubic coefficient of the difference',show(residual,9)],
      ['Reflect the two arms / disconnect the hand','0 / 0'],
      ['Two vacant sites at reference phase ¼, nearby / other source',show(coincidence,12)+' / 0'],
    ],
  };
}
