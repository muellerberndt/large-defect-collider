import {materialTerms} from './electric-field.js';

// Commissioned holdings from row_26/mass_gravity/stress/park.json, Level 2.
// Both copies use the same list. These bonds retain their load-energy readings.
const heldBonds = [
  [82,83], [82,313], [88,91], [88,304], [89,91], [89,94], [90,91], [94,95],
  [164,232], [165,167], [166,167], [166,233], [172,175], [173,175], [232,235],
  [232,304], [234,235], [234,305], [246,247], [246,252], [304,307], [305,307],
  [305,316], [306,307],
];

function facingBond(cells, a, b) {
  const outward = cells.get(a)?.neighbors.find(p => p.offset === b && p.enrolled && p.verified);
  const inward = cells.get(b)?.neighbors.find(p => p.offset === a && p.enrolled && p.verified);
  if (!outward || !inward || outward.slot !== inward.reverse_slot ||
      inward.slot !== outward.reverse_slot || outward.service_rank !== inward.service_rank) {
    throw Error('The two owners do not certify the parked-dimer booking.');
  }
  return outward;
}

export function parkedDimer(kernel, camera) {
  const cells = new Map(camera.cells.map(c => [c.offset, c]));
  const live = facingBond(cells, 82, 94);
  if (camera.run !== 'level2' || camera.release !== '20261203-electric-seams-v1' ||
      live.slot !== 2 || live.reverse_slot !== 0 || live.service_rank !== 14) {
    throw Error('Different parked-dimer station or release.');
  }
  const held = new Set(heldBonds.map(([a,b]) => {
    facingBond(cells, a, b);
    return a+','+b;
  }));
  // The sharp stock reading finds one vacancy among singles. Each live
  // address therefore has a load energy of 8 per incident enrolled bond.
  const loadEnergies = [82,94,304].map(a => {
    const peers = cells.get(a).neighbors.filter(p => p.enrolled);
    for (const {offset:b} of peers) {
      const edge = [Math.min(a,b),Math.max(a,b)].join(',');
      if (edge !== '82,94' && !held.has(edge)) throw Error('Unexpected open vacancy exit.');
    }
    return 8*peers.length;
  });
  if (loadEnergies.some(e => e !== loadEnergies[0])) throw Error('Unequal vacancy load energies.');

  // Basis records at (82,94): vacancy/upper, upper/vacancy, and two uppers.
  const words = [[0,4],[4,0],[4,4]];
  const swap = words.map(() => [0,0,0]);
  for (const [j,[a,b]] of words.entries()) {
    for (const term of materialTerms(kernel,'exchange',a,b)) {
      const i = words.findIndex(([p,q]) => p === term.left && q === term.right);
      if (i < 0 || term.changeThirds !== 0) throw Error('Exchange left the neutral dimer.');
      swap[i][j] += term.amplitudeHalves/2;
    }
  }
  function project(vector, sign) {
    return swap.map((row,i) => (vector[i]+sign*row.reduce((sum,s,j) => sum+s*vector[j],0))/2);
  }
  const norm2 = v => v.reduce((sum,x) => sum+x*x,0);
  // A live exchange has energy 0 on even and 1 on odd; a repeat parity
  // measurement gives zero probability to changing the recorded outcome.
  function read(vector) {
    return [1,-1].map(sign => {
      const channel = project(vector,sign);
      if (norm2(project(channel,-sign)) !== 0) throw Error('Parity reading failed its repeat control.');
      return norm2(channel);
    });
  }
  const blank = read([0,1,0]);
  const guard = read([0,0,1]);
  if (blank[0] !== 0.5 || blank[1] !== 0.5 || guard[0] !== 1 || guard[1] !== 0) {
    throw Error('Exchange kernel failed the distinct-stock or identical-stock control.');
  }
  const material = guard[1]-blank[1];
  const store = blank[1];  // Hypothetical unit store credited only for an odd blank.
  const show = n => String(n).replace('-','−');
  return {
    title:'Weigh a stationary pair',
    activeOffsets:[82,94,304],
    description:'Owners 82 and 94 compare their stocks under exchange. With an empty place at 94 they can record even or odd. With the empty place moved to guard 304 they always record even. The same local holds keep each parity reading stationary. An odd reading carries one extra energy unit. An ideal store inside the enclosure could take up that unit when the material loses it.',
    rows:[
      ['Live station / other exchange settings held','82–94 / '+held.size],
      ['Odd readings, blank / guard',(100*blank[1])+'% / '+(100*guard[1])+'%'],
      ['Material change, even / odd blank',show(guard[1])+' / '+show(guard[1]-1)+' units'],
      ['Mean material change',show(material)+' units'],
      ['Ideal store gain / combined energy change','+'+show(store)+' / '+show(material+store)+' units'],
      ['Exterior gravity','Support stress and physical strain remain unmeasured.'],
    ],
  };
}
