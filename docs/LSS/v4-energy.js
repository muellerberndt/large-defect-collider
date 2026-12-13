// Relative readings on isolated replicas. No fitted change to the archived pair.
import {checked, files, pin} from './v4-archive.js';
import {beatDigest} from './v4-gap.js';
import {receiptDigest} from './v4-arrivals.js';
import {more, table} from './catalogue-readings.js';

const hashes = {
  action: '79462698ff233b9b87841ae9d6c3215a2839272efdd18ea348eb07f0c0b74b77',
  index: 'f03216855d00dced0e2d637e95d991e4eb291bc70132589d116fdcbc8f301eef',
  study: 'ecc1a29162387a7330aec060055aeeb60d207bacccd8fb48ebb801b9f159ee9d'
};
const guide = 'https://github.com/FloatingPragma/observer-patch-holography/blob/fc085f07d5b4ac7c0c0f4adf4e438a97999e6bd1/model/candidate_laws/reciprocal_seam_v4/openwave/rest_reference/energy_index.md';
const check = (ok) => { if (!ok) throw Error('Mismatched v4 energy comparison'); };
async function json(name, hash) {
  const bytes = await checked(await fetch(new URL(name, files)), hash);
  return JSON.parse(new TextDecoder().decode(bytes));
}
let bank, bits;
export async function loadEnergy() {
  if (bank) return bank;
  const [index, study, action] = await Promise.all([
    json('energy_index.json', hashes.index), json('lapse.json', hashes.study), json('three_way.json', hashes.action)
  ]);
  check(index.manifest_sha256 === pin && study.level_202_manifest === pin &&
    index.files['beat.json'] === beatDigest && index.files['arrivals.json'] === receiptDigest &&
    study.inputs['energy_index.json'] === hashes.index);
  check(action.manifest_sha256 === pin && action.inputs['lapse.json'] === hashes.study &&
    action.matched_counts_per_sweep === 2 && action.issuers === index.statistics.releases &&
    action.absolute_rest_energy === null);
  return bank = {index, study, action};
}

export function energyPanel({index, study, action}, id) {
  const s = study.panels[id];
  const p = index.groups['release/' + Math.floor(Number(id.slice(6))/2)]?.panels[id];
  check(s && p && s.lift_minimum.every((x,i) => x === p.minimum_mean_interval[i]));
  const c = s.closure, bounded_sweep = {};
  for (const label of ['sharp', 'plus', 'minus']) {
    const trial = action.panels[id][label];
    bounded_sweep[label] = {excess_interval: trial.sweep_excess, lower_at_A_count_10: trial.lower_A_10,
      observed_fraction: trial.yes_A_10 / action.trials, frequency_radius: action.frequency_radius};
  }
  return {...p, bounded_sweep, conserved_duration_excess_interval: s.excess_per_sweep,
    sweep_generator_distance_lower: s.any_log_distance_lower,
    return_probability: {lower_home_count_2: c.home, lower_home_radius: c.home_radius,
      full_arrangement_count_18: c.sharp_9, full_arrangement_radius: c.sharp_9_radius}};
}

export function footprint(index, bytes, group, entry) {
  const g = index.groups[group];
  check(group.startsWith('shape/') && g && Number.isInteger(entry) && entry >= 1 && entry <= g.count);
  const pos = (entry - 1) * g.size;
  const offset = g.byte_offset + Math.floor(pos/8);
  check(bytes.length === index.bytes && offset < bytes.length);
  const mask = ((bytes[offset] | ((bytes[offset+1] || 0) << 8)) >> (pos%8));
  const outcomes = Array.from({length:g.size}, (_,i) => mask & (1 << i) ? 'UL' : 'LU');
  const moved = outcomes.filter(x => x === 'UL').length;
  return {group, entry, outcomes, separate_tests:index.profiles[g.size+'/'+moved]};
}

const rate = Math.PI/4;
export function isolated(r, booked = false) {
  if (r.group === 'boundary') return {reason:'Only one reporting home.'};
  if (r.group === 'abstained') return {reason:'The observers abstained.'};
  let {a, b} = r;
  if (booked ? b.issuer : a.row > b.row) [a,b] = [b,a];
  if (a.settled === 2 || b.settled === 2) return {reason:'The isolated test requires vacancies or singles.'};
  const strict = !booked && r.group.startsWith('strict/');
  if (strict && a.home !== 2) [a,b] = [b,a];
  const delta = b.charges[1] - a.charges[1];
  const order = [a.offset,b.offset];
  if (delta === 0 && a.settled === b.settled) {
    if (a.charges[1] === 1) return {order, alternatives:[0,rate],
      reason:'These readings leave equal and distinct colours possible. The two sharp preparations give 0 or π/4 radians above minimum.'};
    return {order, one_word_excess:0, reason:'The two labels are identical. The only placement gives zero excess.'};
  }
  const moved = strict && a.charges[1] === 0;
  const settings = [0,-1].map(field => {
    // On a strict opening the field is read before the repair, oriented from the former double.
    const d = strict ? (moved ? -1 : 1)*(6*field+9)/216 : delta*(2*field+delta)/216;
    const w = Math.hypot(rate,d);
    return {field, excess:w-d, gap:2*w, p1:(rate*Math.sin(w)/w)**2, p2:(rate*Math.sin(2*w)/w)**2};
  });
  return {order, reader:delta ? 'charge' : 'load', field_at:strict ? 'before repair' : 'release',
    launch:strict ? (moved ? 'UL' : 'LU') : undefined, sharp_sd:rate, settings};
}

// A footprint query also selects one anchor pair. Its numbers describe separate experiments.
export async function compareEnergy(record, request, census) {
  const data = await loadEnergy();
  const {index} = data;
  check(index.directory_sha256 === census.index_sha256 && record.manifest_sha256 === pin);
  const booked = !!record.route && request.group === record.route+'/'+record.issuerDelta;
  const result = {source:guide, hashes, units:index.units, scope:index.scope, absolute_rest_energy:null,
    isolated:isolated(record, booked)};
  if (request.group?.startsWith('shape/')) {
    if (!bits) bits = new Uint8Array(await checked(await fetch(new URL('energy_index.bin',files)), index.sha256));
    result.footprint = footprint(index, bits, request.group, request.number);
    check(result.footprint.outcomes[0] === result.isolated.launch);
  }
  if (request.group?.startsWith('release/')) {
    const group = index.groups[request.group];
    check(group && record.preparation?.owners[0] === record.a.offset &&
      result.isolated.launch === (group.write_AH ? 'UL' : 'LU') &&
      record.preparation.panels.every(id => Object.hasOwn(group.panels,id)));
  }
  if (record.preparation) {
    result.two_link = Object.fromEntries(record.preparation.panels.map(id => [id, energyPanel(data,id)]));
    result.two_link_scope = 'Two choices of A–B field. Excess response and minimum over sweep generators are distinct. Return radii assume calibrated visits.';
  }
  return result;
}

const fixed = x => x.toFixed(6);
const interval = ([a,b]) => (Math.floor(a*1e6)/1e6).toFixed(6)+' – '+(Math.ceil(b*1e6)/1e6).toFixed(6);
const probability = (p,r) => (100*p).toFixed(2)+'% ± '+(Math.ceil(10000*r+0.5)/100).toFixed(2)+' pp';
export function sweepTable(rows) {
  return more('What changes when the same three labels are combined with different phases?',
    '<p>On a fresh copy, keep the original arrangement (sharp) or combine it with a rotation of all three labels. Move B’s label to A, A’s to H and H’s to B. Add the rotated alternative with a positive or negative quarter turn. The individual contacts give identical prices for these two signs at launch. After ten counts, A can distinguish them by asking whether it holds the negative charge.</p>' +
    '<p>The price interval uses the whole sweep and the range allowed by the two calibrated visit prices, in radians per two counts above the lowest mode. The last column gives a separate simulated frequency with its sampling allowance in percentage points. The 99% sampling budget covers this experiment under the stated calibration.</p>' +
    table(['Release','A–B field','Preparation','Sweep excess','Lower at A · prediction','Lower at A · 10 counts'],
      rows.flatMap(([name,p]) => Object.entries(p.bounded_sweep).map(([label,w]) =>
        [name, String(p.gate_reference), label, interval(w.excess_interval),
          (100*w.lower_at_A_count_10).toFixed(2)+'%', probability(w.observed_fraction,w.frequency_radius)]))) +
    '<p>These comparisons price the whole preparation. An absolute mass still needs a physical reference. <a href="'+
    guide.replace('rest_reference/energy_index.md', 'consensus/three_way.md')+'">See how the holders compare the two signs</a>.</p>');
}
export function energyReading(e) {
  const pair = e.isolated;
  let html = '<h3>What the same launch predicts</h3><p>Simulated follow-ups on fresh, isolated copies. Energy is measured above the lowest accessible mode.</p>';
  if (e.footprint) {
    const f = e.footprint, s = f.separate_tests;
    html += '<p><b>Whole footprint · '+f.outcomes.join(' · ')+'</b>. From the former double to the former vacancy, L means lower and U means upper. The sum over separate member tests is '+fixed(s.separate_sharp_means_sum[0])+' radians per visit at incoming field 0 and '+fixed(s.separate_sharp_means_sum[-1])+' at −1. '+
      (s.same_integer_field_infimum ? 'A shared integer field gives a lower bound of '+fixed(Math.floor(s.same_integer_field_infimum*1e6)/1e6)+'.' : 'The sum can approach zero as the shared field changes.')+
      ' Independent fields allow the sum to approach zero. This sum excludes interactions between members.</p>';
  }
  if (pair.reason) html += '<p>'+pair.reason+'</p>';
  else {
    html += '<p><b>Isolated '+(e.footprint ? 'anchor ' : '')+'pair</b> · field '+pair.field_at+' measured from '+pair.order.join(' toward ')+'. Gap and excess in radians per visit. Transfer is the chance of exchanging '+pair.reader+' after one or two visits.</p>'+
      table(['Field','Excess','Gap','1 visit','2 visits'],pair.settings.map(s=>[String(s.field),fixed(s.excess),fixed(s.gap),(100*s.p1).toFixed(4)+'%',(100*s.p2).toFixed(4)+'%']));
  }
  if (e.two_link) {
    html += '<h3>Three homes after release</h3><p>Both contacts act once per sweep of two local counts. The first interval measures the conserved response to longer visits. The second bounds the smallest mean excitation compatible with repeating the sweep under a constant generator. Both use radians per sweep.</p>'+
      table(['A–B field','Duration excess','Minimum mean','Lower home · 2 counts','All home · 18 counts'],Object.values(e.two_link).map(p=>{
        const r = p.return_probability;
        return [String(p.gate_reference),interval(p.conserved_duration_excess_interval),interval(p.minimum_mean_interval),
          probability(r.lower_home_count_2,r.lower_home_radius),probability(r.full_arrangement_count_18,r.full_arrangement_radius)];
      }))+'<p class="note">The two return tests include the calibrated phase of each visit. Allowances in percentage points (pp) cover simulation sampling and filtering under that calibration. The two sampling budgets give at least 98% joint coverage.</p>' +
      sweepTable(Object.values(e.two_link).map(p => ['Selected',p]));
  }
  return html+'<p><a href="#rest">Compare all settings</a> · <a href="'+guide+'">Assumptions and controls</a></p>';
}
export {interval, probability, guide};
