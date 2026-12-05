// Read the sharp electric shot and its paired load receipts on the same Level 202 cut.
import {materialTerms} from './electric-field.js';

const donorOffset = 1569394661, partnerOffset = 1569394682, receiverOffset = 1569394663;
const vacancy = 0, upper = 4, lower = 5, double = 6;
const requireRead = (ok, message) => { if (!ok) throw new Error(message); };

function loadAt(cell, rank = null) {
  const services = cell.neighbors.filter(p => p.enrolled).sort((a, b) => a.service_rank - b.service_rank);
  if (rank !== null) {
    if (!services.length) return null;
    if (services.some(p => p.service_rank < rank && p.service_receipt >> 4 === 1)) return 1;
    return services[0].service_receipt & 3;
  }
  const last = services.at(-1);
  if (!last) return null;
  return last.service_receipt >> 4 === 1 ? 1 : last.service_receipt & 3;
}

function stockCodes(load, charge) {
  if (load === 0 && charge === 0) return [vacancy];
  if (load === 1 && charge === 0) return [upper];
  if (load === 1 && charge === -3) return [lower];
  if (load === 1 && charge === 1) return [1, 2, 3];  // Colour is unresolved by this meter.
  if (load === 2 && charge === -3) return [double];
  throw new Error('Load and sharp electric stock are incompatible.');
}

function checkBooking(kernel, cell, peer, localCode) {
  const slot = cell.electric[7], port = cell.neighbors[slot];
  requireRead(port.verified && peer.electric[7] === port.reverse_slot, 'Book both ends of the same gateway.');
  const prior = cell.electric[slot], peerPrior = peer.electric[port.reverse_slot];
  const peerCodes = stockCodes(loadAt(peer), peer.electric[6]);
  for (const code of peerCodes) {
    const [out] = materialTerms(kernel, 'exchange', localCode, code);
    const [back] = materialTerms(kernel, 'exchange', out.left, out.right);
    requireRead(out.right === localCode && back.left === localCode && back.right === code &&
      prior + out.changeThirds === cell.electric[3] && peerPrior - out.changeThirds === peer.electric[3] &&
      cell.electric[3] + back.changeThirds === cell.electric[4] &&
      peer.electric[3] - back.changeThirds === peer.electric[4],
    'WASM exchange, inverse or reciprocal electric receipt disagrees.');
  }
  return peerCodes;
}

function strictFraction(kernel, code) {
  return materialTerms(kernel, 'repair', code, double)
    .filter(t => t.collar !== null).reduce((sum, t) => sum + t.amplitudeHalves ** 2 / 4, 0);
}

// The two registered reversible weights couple to local loads or to mutually
// enrolled double/vacancy bonds. All other terms cancel between the two readings.
function workHalfUnits(cells, sites, before, after, rank = null) {
  const bonds = new Map();
  for (const offset of sites) {
    for (const p of cells.get(offset).neighbors.filter(p => p.enrolled)) {
      requireRead(p.verified, 'Work comparison requires every enrolled incident bond.');
      const edge = [offset,p.offset].sort((a,b) => a-b);
      bonds.set(edge.join(','), edge);
    }
  }
  function read(loads) {
    const assigned = new Map(sites.map((site, i) => [site,loads[i]]));
    const site = loads.reduce((total, q) => total + (q-1)**2, 0);
    let bond = 0;
    for (const [a,b] of bonds.values()) {
      const pair = [a,b].map(x => assigned.get(x) ?? loadAt(cells.get(x), rank));
      requireRead(pair.every(q => Number.isInteger(q)), 'Missing external load for work comparison.');
      if (pair.includes(0) && pair.includes(2)) bond++;
    }
    return {site,bond};
  }
  const from = read(before), to = read(after);
  return {site:from.site-to.site, bond:from.bond-to.bond};
}

export function readRow9Shard(kernel, camera) {
  requireRead(camera.board === 'l202' && camera.center === donorOffset, 'Use the registered Level 202 birth camera.');
  const cells = new Map(camera.cells.map(c => [c.offset, c]));
  const result = {owners: cells.size, gateways: camera.gateways.length, births: 0, neutralAtDonor: 0,
    neutralAtPartner: 0, laterQuiet: 0, laterQuietPaired: 0, noBooking: 0, samePartner: 0, outside: 0,
    third: {vacancy: 0, upper: 0, lower: 0, colour: 0, double: 0}};
  const labels = ['vacancy', 'colour', 'colour', 'colour', 'upper', 'lower', 'double'];
  const matchedRoutes = [];
  let named, laterVacancies = 0;
  for (const gate of camera.gateways.filter(g => g.strict)) {
    const donorFirst = gate.receipts[0] === 18;
    const donor = cells.get(donorFirst ? gate.a : gate.b), partner = cells.get(donorFirst ? gate.b : gate.a);
    const dSlot = donorFirst ? gate.slot_a : gate.slot_b, pSlot = donorFirst ? gate.slot_b : gate.slot_a;
    requireRead(donor.neighbors[dSlot].service_receipt === 18 && partner.neighbors[pSlot].service_receipt === 24 &&
      donor.electric[5] === -3 && partner.electric[5] === 0 && loadAt(donor) === 1 && loadAt(partner) === 1,
    'Birth needs a paired double/vacancy receipt and two settled one-load endpoints.');
    const left = stockCodes(1, donor.electric[6])[0], right = stockCodes(1, partner.electric[6])[0];
    const allowed = materialTerms(kernel, 'repair', double, vacancy)
      .filter(t => t.left === left && t.right === right && t.changeThirds === donor.electric[dSlot] &&
        -t.changeThirds === partner.electric[pSlot]);
    requireRead(allowed.length === 2 && allowed[0].coin !== allowed[1].coin,
      'Sharp birth is missing on one of the two unobserved collar coins.');
    result.births++;
    const neutral = left === upper ? donor : partner;
    if (neutral === donor) result.neutralAtDonor++; else result.neutralAtPartner++;
    for (const port of neutral.neighbors.filter(p => p.enrolled && p.service_rank > gate.rank)) {
      requireRead(port.service_receipt >> 4 === 0 && (port.service_receipt & 3) === 1 && neutral.electric[port.slot] === 0,
        'Later ordinary service changed the neutral endpoint.');
      result.laterQuiet++;
      if (!port.verified) continue;
      result.laterQuietPaired++;
      const remote = cells.get(port.offset);
      if (loadAt(remote) !== 0 || remote.electric[6] !== 0) continue;
      requireRead(((port.service_receipt >> 2) & 3) === 0, 'Later receiver was occupied at this contact.');
      laterVacancies++;
      for (const probePort of remote.neighbors.filter(p => p.verified)) {
        const probe = cells.get(probePort.offset);
        if (probe === donor || probe === partner || loadAt(probe) !== 2 || probe.electric[6] !== -3) continue;
        const offsets = [donor.offset, partner.offset, neutral.offset, remote.offset, probe.offset];
        matchedRoutes.push({offsets, birthRank:gate.rank, receiverRank:port.service_rank,
          archivedProbeEnrolled:probePort.enrolled});
      }
    }
    const slot = neutral.electric[7];
    if (slot < 0) result.noBooking++;
    else {
      const remote = cells.get(neutral.neighbors[slot].offset);
      if (!remote) result.outside++;
      else {
        const codes = checkBooking(kernel, neutral, remote, upper);
        if (remote === donor || remote === partner) result.samePartner++;
        else result.third[labels[codes[0]]]++;
      }
    }
    if (donor.offset === donorOffset && partner.offset === partnerOffset) {
      const receiver = cells.get(receiverOffset), booking = donor.neighbors[donor.electric[7]];
      requireRead(booking.offset === receiverOffset, 'Named booked receiver changed.');
      const [receiverBefore] = checkBooking(kernel, donor, receiver, left);
      named = {birthRank: gate.rank, receiverRank: booking.service_rank, neutral: neutral.offset,
        receiverBefore, received: left, sourceFlux: donor.electric.slice(3,5),
        receiverFlux: receiver.electric.slice(3,5)};
    }
  }
  requireRead(named, 'Named birth missing from this cut.');
  requireRead(matchedRoutes.length === 1, 'Expected one complete receiver and separate archived double on this cut.');
  const matched = matchedRoutes[0], arms = {};
  for (const operation of ['repair','exchange']) {
    const [onward] = materialTerms(kernel, operation, upper, vacancy);
    requireRead(onward.changeThirds === 0, 'Neutral and vacancy must agree on the electric transfer.');
    arms[operation] = {receiverCode:onward.right, onwardFlux:onward.changeThirds,
      probeStrict:strictFraction(kernel, onward.right)};
  }
  const [withheldProbe] = materialTerms(kernel, 'withhold', arms.repair.receiverCode, double);
  requireRead(withheldProbe.collar === null, 'Withheld detector wrote a strict receipt.');
  result.matched = {laterVacancies, ...matched, arms, withheldProbeStrict:false};
  const [source, partner, neutral, receiver] = matched.offsets;
  result.workHalfUnits = {
    formation:workHalfUnits(cells,[source,partner],[2,0],[1,1],matched.birthRank),
    transfer:workHalfUnits(cells,[neutral,receiver],[1,0],[0,1]),
    empty:workHalfUnits(cells,[neutral,receiver],[0,0],[0,0])
  };
  result.probeStrictProbability = {neutral:strictFraction(kernel, upper), vacancy:strictFraction(kernel, vacancy),
    charged:strictFraction(kernel, lower)};
  result.named = named;
  return result;
}

export function runRow9Shard(kernel, {camera}) {
  const r = readRow9Shard(kernel, camera);
  const {named,third} = r, sites = [donorOffset, partnerOffset, receiverOffset];
  const receiverGate = camera.gateways.find(g => [g.a,g.b].includes(donorOffset) && [g.a,g.b].includes(receiverOffset));
  const sourceGate = camera.gateways.find(g => [g.a,g.b].includes(donorOffset) && [g.a,g.b].includes(partnerOffset));
  // Role tags on the screen: S the source of the birth, P its original partner, R the third receiver.
  const tag={S:{offset:donorOffset,key:'A',label:'S',role:'source'},P:{offset:partnerOffset,key:'C',label:'P',role:'original partner'},R:{offset:receiverOffset,key:'B',label:'R',role:'receiver'}};
  return [
    {title:'Read the third receiver before birth', activeOffsets:[donorOffset,receiverOffset], events:[receiverGate], observerTags:[tag.S,tag.R],
      description:'The original electrical settlement records the ordinary comparison on the named receiver gateway before formation. The earlier player control prepares this receiver vacant.',
      rows:[['Service rank',String(named.receiverRank)],['Receiver load and settled charge','One occupied load · 0 thirds of e']]},
    {title:'Read both daughter endpoints', activeOffsets:[donorOffset,partnerOffset], events:[sourceGate], observerTags:[tag.S,tag.P],
      description:'Read the two reciprocal load words and the sharp electric branch from this shot. The observer at the former vacancy holds the neutral daughter on the named birth.',
      rows:[['Birth rank',String(named.birthRank)],['Former double','One charged lower · −e'],
        ['Former vacancy','One neutral upper · 0'],['Across the complete birth pairs',
        r.neutralAtDonor+' neutral at former double · '+r.neutralAtPartner+' at former vacancy']]},
    {title:'Replay the recorded booking', activeOffsets:sites, events:[receiverGate], observerTags:[tag.S,tag.P,tag.R],
      description:'On the separate booked exchange after settlement, the named source sends its charged lower component to the occupied third receiver. WebAssembly checks the forward and inverse against both archived electric receipts.',
      rows:[['Receiver during exchange and return',named.receiverFlux.join(' → ')+' thirds of e'],
        ['Neutral daughter on this comparison','Holds at '+named.neutral],['Prepared-vacancy control','Different receiver preparation and birth branch']]},
    {title:'Follow every neutral birth in the cut', activeOffsets:[...new Set(camera.gateways.filter(g=>g.strict).flatMap(g=>[g.a,g.b]))],
      events:camera.gateways.filter(g=>g.strict),
      description:'Read every strict edge whose two ends are inside the registered camera. Classify the neutral endpoint’s booking and retain absent and out-of-cut records.',
      rows:[['Owners · complete birth pairs',r.owners.toLocaleString('en-US')+' · '+r.births],
        ['Later ordinary receipts at neutral',''+r.laterQuiet+' quiet · '+r.laterQuietPaired+' paired inside cut'],
        ['No booking · original partner · outside cut',[r.noBooking,r.samePartner,r.outside].join(' · ')],
        ['Distinct third receivers','Vacant '+third.vacancy+' · upper '+third.upper+' · lower '+third.lower+' · colour '+third.colour+' · double '+third.double]]},
    {title:'Test the matched receiver with a double', activeOffsets:[...new Set(r.matched.offsets)],
      description:'A second archived birth has a later ordinary comparison with a genuinely vacant receiver and a separate adjacent double. Fresh replicas keep these measured preparations. Compare ordinary service with a booked exchange and then enroll the double as a probe.',
      rows:[['Eligible neutral-to-vacancy routes · with neighbouring double',r.matched.laterVacancies+' · 1'],
        ['Source · receiver · probe',r.matched.offsets.slice(2).join(' · ')],
        ['Ordinary service · electric transfer · strict probe',r.matched.arms.repair.onwardFlux+' · '+r.matched.arms.repair.probeStrict*100+'%'],
        ['Booked transfer · electric transfer · strict probe',r.matched.arms.exchange.onwardFlux+' · '+r.matched.arms.exchange.probeStrict*100+'%'],
        ['Strict receipt · charged single',r.probeStrictProbability.charged*100+'% · electric charge −e'],
        ['Probe withheld','No detector comparison']]},
    {title:'Weigh the same formation and transfer', activeOffsets:[...new Set(r.matched.offsets.slice(0,4))],
      description:'Apply the published site and enrolled-bond work meters to the same corrected source and vacant receiver. The reversible weight has a two-half-unit calibration gap. It measures work available in the specified operation.',
      rows:[['Formation · site / bond',r.workHalfUnits.formation.site+' / '+r.workHalfUnits.formation.bond+' half-units'],
        ['Neutral relocation · site / bond',r.workHalfUnits.transfer.site+' / '+r.workHalfUnits.transfer.bond+' half-units'],
        ['Vacant sham · site / bond',r.workHalfUnits.empty.site+' / '+r.workHalfUnits.empty.bond+' half-units'],
        ['Daughter rest energy','A uniform energy per upper component cancels from all these work differences.']]}
  ];
}
