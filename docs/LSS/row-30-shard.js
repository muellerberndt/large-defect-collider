import {materialTerms} from './electric-field.js';
import {measureRow30Collar} from './row-30-collar.js';

const load = stock => stock === 6 ? 2 : Number(stock !== 0);
const railSign = (left,right) => left === 2 && right === 0 ? 1 : left === 0 && right === 2 ? -1 : 0;

// This is the entry test for the orientation meter in the Interval Echo prism.
// A zero is an explicit third outcome: the two rails have left its binary code.
function compareService(kernel,operation,stocks) {
  const outcomes = {leftDouble:0,rightDouble:0,outside:0};
  let amountTwo = 0;
  for (const term of materialTerms(kernel,operation,...stocks)) {
    const left = load(term.left), right = load(term.right);
    const weight = term.amplitudeHalves ** 2;
    const sign = railSign(left,right);
    outcomes[sign === 1 ? 'leftDouble' : sign === -1 ? 'rightDouble' : 'outside'] += weight;
    if (left + right === 2) amountTwo += weight;
  }
  if (Object.values(outcomes).reduce((s,n)=>s+n,0) !== 4) throw Error('Non-normalized rail comparison.');
  return {...outcomes, amountTwo}; // numerators over four
}

function readBirth(gate,incident) {
  const endpoints = [gate.a,gate.b];
  const loads = gate.receipts.map(word => word & 3);
  if (!railSign(...loads) || gate.receipts.some(w=>(w>>4)!==1) || ![0,3,-3].includes(gate.outward)) {
    throw Error('A registered birth lacks the two reciprocal sharp orientations or its electric record.');
  }
  const later = [];
  for (const [endIndex,end] of endpoints.entries()) {
    for (const event of incident.get(end)) {
      if (event.rank === null || event.rank <= gate.rank) continue;
      const endRead = event.receipts[event.a === end ? 0 : 1];
      if ((endRead>>4)!==0 || (endRead&3)!==1 || event.outward!==0) {
        throw Error('A later receiver at a measured birth changed the single-load preparation.');
      }
      later.push({endpoint:endIndex, peer:event.a === end ? event.b : event.a, rank:event.rank});
    }
  }
  return {ends:endpoints,loads,slots:[gate.slot_a,gate.slot_b],ports:[gate.port_a,gate.port_b],
    archiveRows:gate.archiveRows, rank:gate.rank, signedThirds:gate.outward,
    later:later.sort((a,b)=>a.rank-b.rank || a.endpoint-b.endpoint)};
}

export function measureRow30Shard(kernel,camera) {
  if (kernel.electric_abi_version()!==1 || camera.board!=='l202' || camera.center!==1597173463) {
    throw Error('This dimer comparison requires the registered Level 202 face camera and material kernel.');
  }
  const complete = new Set(camera.cells.filter(c=>c.neighbors.every(p=>p.verified || !p.enrolled)).map(c=>c.offset));
  const incident = new Map(camera.cells.map(c=>[c.offset,[]]));
  for (const g of camera.gateways) {
    incident.get(g.a).push(g);
    incident.get(g.b).push(g);
  }
  const births = camera.gateways.filter(g=>g.strict && complete.has(g.a) && complete.has(g.b));
  const observed = births.map(g=>readBirth(g,incident));
  const examples = [[1597173462,1597173463],[1597173417,1597173422]].map(([a,b])=>{
    const read = observed.find(v=>v.ends[0]===a && v.ends[1]===b);
    if (!read) throw Error('Named birth missing from the archived face.');
    return read;
  });
  const fresh = ['withhold','exchange','repair'].map(operation=>({operation,
    fromLeft:compareService(kernel,operation,[6,0]), fromRight:compareService(kernel,operation,[0,6])}));
  // Both sharp input orientations can still be recovered from the retained collar.
  const collars = [[6,0],[0,6]].map(pair=>[...new Set(materialTerms(kernel,'repair',...pair).map(t=>t.collar))]);
  const laterContacts = new Set(observed.flatMap(b=>b.later.map(next=>
    [b.ends[next.endpoint],next.peer].sort((a,b)=>a-b).join('/'))));
  return {completeBirths:observed.length, laterEndpointReads:observed.reduce((n,b)=>n+b.later.length,0),
    distinctLaterContacts:laterContacts.size, examples, fresh, collars,
    collarTransfer:measureRow30Collar(kernel,camera)};
}

export function runRow30Shard(kernel,{camera}) {
  const {completeBirths,laterEndpointReads,distinctLaterContacts,examples,fresh,collars,collarTransfer} = measureRow30Shard(kernel,camera);
  const offsets = examples.flatMap(b=>b.ends);
  const [withheld,booked,strict] = fresh;
  return [
    {title:'Locate the two occupied rails',description:'Two actual birth comparisons on the recorded Level 202 face start with one double and one vacant rail. Gateways at both ends certify the orientation and the service rank.',activeOffsets:offsets,
      rows:examples.map(b=>[`Rank ${b.rank} · ${b.ends.join(' / ')}`,`Loads ${b.loads.join(' / ')} · gateway slots ${b.slots.join(' / ')} · material ports ${b.ports.join(' / ')}`])},
    {title:'Read the material after formation',description:'The later ordinary services read the birth endpoints again. Each recorded endpoint still holds one single load. The two-rail total stays two while the orientation used in the earlier prism has disappeared from the material.',activeOffsets:offsets,
      rows:[['Fully witnessed births in this camera',String(completeBirths)],['Later endpoint readings of one',String(laterEndpointReads)],['Distinct later contacts',String(distinctLaterContacts)],...examples.map(b=>[`Later ranks for birth ${b.rank}`,b.later.map(v=>v.rank).join(' · ') || 'No later service'])]},
    {title:'Calibrate the left and right rail reads',description:'Fresh preparations put a double on the left or the right. The same ternary reader registers the side of the double or the loss of both possible orientations. Probabilities are calculated from all signed WebAssembly branches.',activeOffsets:examples[0].ends,
      rows:[['Withheld comparison keeps the input orientation',`${withheld.fromLeft.leftDouble}/4 left · ${withheld.fromRight.rightDouble}/4 right`],
        ['Booked exchange reverses the orientation',`${booked.fromLeft.rightDouble}/4 right · ${booked.fromRight.leftDouble}/4 left`],
        ['Ordinary primary repair exits the orientation code',`${strict.fromLeft.outside}/4 from left · ${strict.fromRight.outside}/4 from right`],
        ['Total amount two after ordinary repair',`${strict.fromLeft.amountTwo}/4 from left · ${strict.fromRight.amountTwo}/4 from right`],
        ['Signed collar remembers the original orientation',`Left double ${collars[0]} · right double ${collars[1]}`]]},
    {title:'Read opposite collar signs at two births',description:'In fresh preparations the two incoming orientations leave opposite signed collars. Balanced electric references and a common sharp herald give identical outgoing matter and field on both arms. One and four later face updates test whether the stored sign reaches a separate receiving seam.',activeOffsets:[...offsets,...collarTransfer[0].receiverOffsets],
      rows:collarTransfer.map(source=>[`Source of rank ${source.sourceRank} · after four updates`,
        `Sign readback ${source.reads[2].collarReadback.join(' / ')} · receiver ${source.reads[2].receiverElectric.join(' / ')} thirds of e`])},
    {title:'Check that the field detector responds',description:'Add one unit of signed circulation around the face while keeping the collar orientation fixed. Read the magnetic field after one update, then repeat with the curl evolution switched off.',activeOffsets:collarTransfer[0].receiverOffsets,
      rows:[['Pulse minus baseline after one face step',collarTransfer[0].reads[1].pulseMinusBaselineMagnetic+' magnetic units'],
        ['Same pulse with curl off',collarTransfer[0].reads[1].curlOffPulseMinusBaselineMagnetic+' magnetic units'],
        ['Changing just the stored sign','All outgoing matter and field records agree at both sources.']]},
    {title:'Identify the missing wave comparison',description:'Interval Echo evolved the two orientations coherently and restored their material code at whole periods. On these active Reciprocal Seam contacts the primary service consumes the double. A port exposure on a single may read its internal code, but this launch supplies no continuing series of left/right double readings from which to recover its prism frequency.',activeOffsets:offsets,
      rows:[['OpenWave Row 30','The archived births do not realize the earlier prism source.'],['Service ranks','Event order. The archive supplies no elapsed-time comparison between these services.']]},
  ];
}
