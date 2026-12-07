import packet from './data/material-balance.json' with {type:'json'};
import {materialTerms} from './electric-field.js';

const need = (condition, message) => {if (!condition) throw Error(message);};
const fixed = v => v.toFixed(4).replace('-', '−');
function display([lo, hi]) {
  return fixed(Math.floor(lo * 10000) / 10000) + ' to ' + fixed(Math.ceil(hi * 10000) / 10000);
}
const overlaps = (a,b) => Math.max(a[0], b[0]) <= Math.min(a[1], b[1]);

function readPanel(panel, shots, error) {
  const matrices = panel.generators;
  const sourceLoad = (matrices.left[1][1] - matrices.left[3][3]) / 2;
  const guideLoad = (matrices.left[2][2] - matrices.left[3][3]) / 2;
  const contact = (matrices.intact[1][1] - matrices.left[1][1]) / 2;
  for (let i=0; i<4; i++) for (let j=0; j<4; j++) {
    const mismatch = i===j && (i===1 || i===2);
    const bare = i===j ? (matrices.left[3][3] + 2*(i<2 ? sourceLoad : 0) +
      2*(i%2===0 ? guideLoad : 0)) : ([1,2].includes(i^j) ? -1 : 0);
    need(matrices.left[i][j]===bare && matrices.intact[i][j]===bare+(mismatch?2*contact:0),
      'Local generators and measured contact do not reconstruct the release.');
  }
  need(contact===8, 'Unexpected shared load.');
  function decode(counts, gain) {
    const diff = k => (counts.upper[k] - counts.lower[k]) / shots;
    const interval = (v,r) => [v-r,v+r];
    const g = guideLoad*diff('guide_inner')-diff('guide_even');
    const s = sourceLoad*diff('source_left')-diff('source_even');
    const b = gain*diff('different_contact_stocks');
    const eg = 2*error*(1+Math.abs(guideLoad)), es = 2*error*(1+Math.abs(sourceLoad)), eb = 2*error*gain;
    const held = interval(s,es), predicted = interval(1-g-b,eg+eb);
    need(overlaps(held,predicted), 'Withheld source calorimeter disagrees with guide and contact.');
    if (gain) need(!overlaps(held,interval(1-g,eg)), 'Missing contact passed the balance.');
    return {guide:interval(g,eg), whole:interval(g+b,eg+eb), held, predicted,
      strained:interval(1-b,eb)};
  }
  const off = decode(panel.counts.contact_off,0);
  need(off.guide[0]<=0 && off.guide[1]>=0 && panel.counts.contact_off.upper.guide_inner>0,
    'The disconnected free guide fails its movement or energy control.');
  return decode(panel.counts.intact,contact);
}

// A second clock times phase changes with the facing source clamped. A fresh
// randomized energy detector reads the switch work on four matched copies.
function contactWork(sample) {
  const work=sample.contact_work, n=work.shots;
  const handAngle=counts=>Math.atan2(counts[1]/n-1/6,counts[0]/n-1/6);
  const time=(handAngle(work.clock_counts[1])-handAngle(work.clock_counts[0]))/((5+Math.sqrt(5))/2);
  const gain=counts=>(Math.asin(2*counts[1]/n-1)-Math.asin(2*counts[0]/n-1))/(2*time);
  const price=gain(work.phase_counts.on)-gain(work.phase_counts.off);
  const panel=sample.panels['level202-r3000'];
  const faces=panel.counts.intact;
  const predicted=price*(faces.upper.different_contact_stocks-faces.lower.different_contact_stocks)/sample.shots;
  const m=panel.generators.left;
  const maxEnergy=2+8+(Math.abs(m[1][1]-m[3][3])+Math.abs(m[2][2]-m[3][3]))/2;
  const sum=values=>values.reduce((a,b)=>a+b,0);
  function released(arm) {
    for(const setting of [arm.on,arm.off]) {
      need(sum(setting.analyzer_bookings)===n,'Work analyzer lost bookings.');
    }
    return maxEnergy*(sum(arm.on.yes)-sum(arm.off.yes))/n;
  }
  const measured=released(work.energy_counts.upper)-released(work.energy_counts.lower);
  const error=4*maxEnergy*Math.sqrt(Math.log(72/.005)/(2*n));
  need(measured>error && Math.abs(measured-predicted)<.001,'Independent clamped work did not match the forecast.');
  return [predicted,measured].map(v=>v.toFixed(5)).join(' / ');
}

export function materialBalance(kernel, sample=packet) {
  const [exchange] = materialTerms(kernel, 'exchange', 0, 4);
  need(exchange.left===4 && exchange.right===0 && exchange.changeThirds===0, 'Wrong neutral guide exchange.');
  const error=Math.sqrt(Math.log(120/.01)/(2*sample.shots));
  const r=Object.fromEntries(Object.entries(sample.panels).map(([key,p])=>[key,readPanel(p,sample.shots,error)]));
  const inner=r['level202-r3000'], outer=r['level202-r7904'], small=r.level2;
  need([inner,outer].every(x=>x.guide[0]>0 && x.whole[0]>0), 'The Level 202 sign is unresolved.');
  need(small.guide[0]>0 && small.whole[1]<0, 'Small-sphere convention control failed.');
  return {title:'Track one material energy unit through a shared contact',offCut:true,activeOffsets:[],
    description:'Release a neutral vacancy beside a pair of material sites prepared one energy unit above its reference. Two guide readings and one stock comparison across the shared contact predict how much energy the source observer still measures. Both Level 202 cuts give the guide a positive share. The small sphere shows why the choice of who counts the contact can matter.',
    rows:[
      ['Cost of switching the contact, forecast / independent reading',contactWork(sample)],
      ['Guide energy, shared contact excluded', display(inner.guide)],
      ['Guide energy, shared contact included', display(inner.whole)],
      ['Predicted remaining source energy difference', display(inner.predicted)],
      ['Independently read source energy difference', display(inner.held)],
      ['Level 2 guide, with the whole contact', display(small.whole)],
      ['Energy plus stress if the contact gain follows the length',display(inner.strained)],
    ]};
}
