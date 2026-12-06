import {ElectricField, materialTerms, rational} from './electric-field.js';
import {materialNeighbors} from './slice-view.js';

function requireRead(ok, message) {
  if (!ok) throw new Error(message);
}

const charge = [0,1,1,1,0,-3,-3];
const upper = 4, lower = 5, double = 6;
const percent = value => (100*value)+'%';

export function birthSigns(kernel, left, right, mode) {
  // The detector compares |upper,lower,flux_U> with |lower,upper,flux_D>.
  // Sharing the collar record is required for interference in every arm.
  const groups = new Map();
  const branches = materialTerms(kernel, 'repair', left, right);
  for (const term of branches) {
    const flux = term.changeThirds;
    requireRead(charge[term.left]-flux === charge[left] && charge[term.right]+flux === charge[right],
      'Birth term leaves its local Gauss sector.');
    const up = term.left === upper && term.right === lower;
    const down = term.left === lower && term.right === upper;
    requireRead(up || down,'Weak sign detector encountered a different sector.');
    const key = [term.coin,term.collar,mode === 'unread' ? flux : 'joint'].join(',');
    const amplitudes = groups.get(key) ?? [0,0];
    const phase = mode === 'reversed' && down ? -1 : 1;
    amplitudes[up ? 0 : 1] += phase*term.amplitudeHalves/2;
    groups.set(key,amplitudes);
  }
  const terms = [...groups.values()];
  const z = terms.reduce((p,[a,b]) => p+a*a+b*b,0);
  // On this two-word support the opposite X and Y projectors are identical.
  const xy = terms.reduce((p,[a,b]) => p+(a-b)**2/2,0);
  requireRead(z === 1 && xy >= 0 && xy <= 1,'Sign probabilities do not resolve the measured support.');
  return {X:xy,Y:xy,Z:z};
}

export function runRow4Controls(kernel, record) {
  const signs = {};
  for (const mode of ['joint','reversed','unread']) {
    signs[mode] = birthSigns(kernel,double,0,mode);
    requireRead(JSON.stringify(signs[mode]) === JSON.stringify(birthSigns(kernel,0,double,mode)),
      'The sign detector disagrees on opposite birth orientations.');
  }
  const entries = Object.entries(signs).map(([mode,reading])=>[
    {joint:'Joint matter–link comparison',reversed:'Reverse the relative sign',unread:'Leave the electric link unread'}[mode],
    [reading.X,reading.Y,reading.Z].map(percent).join(' / ')
  ]);
  return [{title:'Test whether the pair’s phase is readable',
    description:'Fresh exact detector probabilities at a strict birth. Sum the two signed weak amplitudes with the same collar record inside the common Gauss sector. Compare three aligned weak sign measurements, then reverse the relative phase or leave the link unread.',
    rows:[['Detector output','Opposite signs on X / Y / Z'],...entries,
      ['Scope','The joint reader accesses both birth endpoints and their electric seam. Free flight to a distant detector remains open.']] }];
}

const perimeterNames = ['source_owner','deformed_owner_cut','partner_owner','both_owners','bypass'];

function replayPair(kernel, record, firstColours, mode) {
  const p = record.preparation, perimeters = record.perimeters;
  const edges = new Map();
  function include(a,b) {
    const sorted = [a,b].sort((x,y)=>x-y);
    edges.set(sorted.join(','),sorted);
  }
  for (const name of perimeterNames) {
    const entries = perimeters[name];
    requireRead(Array.isArray(entries) && entries.length > 0,'Missing source perimeter '+name);
    entries.forEach(([a,b]) => include(a,b));
  }
  function includeMaterialMove(a,b) {
    const edge = [a,b].sort((x,y)=>x-y).join(',');
    const connected = Math.floor(a/12) === Math.floor(b/12) ?
      materialNeighbors[a%12].includes(b%12) : edges.has(edge);
    requireRead(connected,'Booked route leaves the native port chart.');
    include(a,b);
  }
  for (const path of p.booked_routes) path.slice(1).forEach((b,i)=>includeMaterialMove(path[i],b));
  const colours = p.neutral_reference_colours, lowerSite = p.neutral_reference_lower_weak;
  const reference = colours.map(a=>[a,lowerSite,rational(1)]);
  for (const [a,b] of reference) includeMaterialMove(a,b);
  // The other chart edges have zero flux throughout these exchanges. Include
  // every edge touched by matter, by the calibrated reference or by a reader.
  const field = new ElectricField([...edges.values()],[],reference);
  const stocks = new Map([...new Set([...edges.values()].flat())].map(a=>[BigInt(a),0]));
  stocks.set(BigInt(lowerSite),lower);
  colours.forEach((a,i)=>stocks.set(BigInt(a),i===2?3:firstColours[i]));
  const initial = new Map(stocks);
  function rim(name) {
    const measured = field.boundary(p.region_ports[name]);
    const known = new Map(measured.map(([a,b,val])=>[[a,b].join(','),val]));
    const published = perimeters[name];
    requireRead(known.size === published.length,'Incomplete physical perimeter '+name);
    return published.map(([a,b])=>{
      const val = known.get([a,b].join(','));
      requireRead(val?.d === 1n && field.read(b,a).n === -val.n,'Mismatched physical pointers on '+name);
      return Number(val.n);
    });
  }
  const readings = () => Object.fromEntries(perimeterNames.map(name=>[name,rim(name)]));
  function exchange(a,b) {
    const x=BigInt(a),y=BigInt(b);
    if (mode === 'disconnected') {
      const [term] = materialTerms(kernel,'exchange',stocks.get(x),stocks.get(y));
      stocks.set(x,term.left); stocks.set(y,term.right);
    } else field.compare(kernel,mode,stocks,a,b,0);
  }
  const stages = [readings()];
  for (const path of p.booked_routes) {
    path.slice(1).forEach((b,i)=>exchange(path[i],b));
    stages.push(readings());
  }
  const delivered = p.target_ports.map(a=>stocks.get(BigInt(a)));
  requireRead(delivered.every((code,i)=>code === (mode==='withhold'?0:firstColours[i])),'Unexpected delivered colour.');
  for (const path of [...p.booked_routes].reverse()) {
    const reverse = [...path].reverse();
    reverse.slice(1).forEach((b,i)=>exchange(reverse[i],b));
  }
  requireRead([...initial].every(([site,code])=>stocks.get(site)===code) &&
    JSON.stringify(readings())===JSON.stringify(stages[0]),'Return exchange failed.');
  return stages;
}

export function runRow12Controls(kernel, record) {
  requireRead(record.preparation?.booked_routes?.length === 2,'Missing two source separation routes.');
  const stages = replayPair(kernel, record, [1,2], 'exchange');
  const reversed = replayPair(kernel, record, [2,1], 'exchange');
  requireRead(JSON.stringify(reversed) === JSON.stringify(stages),'Electric fields distinguish the two colour orderings.');
  const withdrawn = replayPair(kernel, record, [1,2], 'withhold');
  const disconnected = replayPair(kernel, record, [1,2], 'disconnected');
  const sum = values => values.reduce((a,b)=>a+b,0);
  const turns = thirds => thirds % 3 === 0 ? String(thirds/3) : thirds+'/3';
  for (const name of perimeterNames) {
    requireRead(stages[2][name].every((flux,i)=>
      String(flux)===String(record.perimeters[name][i][2]) && String(-flux)===String(record.perimeters[name][i][3])),
    'A calculated perimeter disagrees with the two published pointers.');
    requireRead([...disconnected,...withdrawn].every(stage=>stage[name].every(flux=>flux===0)),
      'An unpowered or disconnected control acquired a boundary flux.');
  }
  return [{title:'Deliver the pair and read both sides of the string endpoint',
    description:'Fresh native exchanges follow both published Level 202 port paths. Three colours and a charged lower component start as an electrically balanced reference. Each cut sums the actual outward gateway readings. Reversing the direction of a gateway reverses its sign.',
    rows:[['Destination turn · before / first / second colour',stages.map(stage=>turns(sum(stage.source_owner))).join(' / ')],
      ['Enlarged cut · compensating owner · joint cut · bypass',
        ['deformed_owner_cut','partner_owner','both_owners','bypass'].map(name=>turns(sum(stages[2][name]))).join(' / ')],
      ['Withhold bookings · disconnect electric writes','0 / 0 on every outer perimeter'],
      ['Calibration','One electric pointer unit is e/3. Both colour orderings give the same field. The pair and its separation are prepared.']]}];
}
