// Replay the counters after the weighing loader authenticates their acquisition bytes.
import {strictLinkEnergy} from './strict-link-energy.js';
import {readCounts} from './weighing-experiments.js';

const fluxEnergy = thirds => thirds ** 2 / 18;
const sum = values => values.reduce((total,value) => total + value, 0);
const fraction = word => {
  const [numerator,denominator=1] = String(word).split('/').map(Number);
  return numerator/denominator;
};
const format = value => Number(value.toFixed(6)).toString();
const charge = thirds => ({0:'0',1:'+e/3','-1':'−e/3',2:'+2e/3','-3':'−e'})[thirds] ?? thirds+' thirds';
const stage = (title,description,rows) => ({title,description,rows});

function formationRecords(lead) {
  const total = strictLinkEnergy(lead.strictLinks,lead.strictLinks.length);
  const ownLink = lead.strictLinks.filter(link =>
    [link.first_row,link.second_row].includes(lead.source) && [link.first_row,link.second_row].includes(lead.partner));
  const birth = strictLinkEnergy(ownLink,1);
  if (birth === null || total === null) throw Error('The birth energy is unread on this footprint.');
  return {component:lead.component, charge:lead.charge, birth, total, transport:fluxEnergy(lead.gateFlux.exchange)};
}

function collisionGain(arm,shots) {
  return arm.after.map((count,i) => {
    if (![count,arm.before[i]].every(value => Number.isInteger(value) && value >= 0 && value <= shots))
      throw Error('Invalid receiving or source detector count.');
    return (count-arm.before[i])/shots;
  });
}

function dustMass(record,gain) {
  const {forward,reverse} = record;
  const [inner,outer] = forward.radii;
  const radiusRatio = inner/outer;
  if (reverse.radii[0] !== outer || reverse.radii[1] !== inner || !(outer > inner && inner > 0))
    throw Error('The two directions do not share the same surveyed stations.');
  const mass = z => inner*(1-z*z)/(2*(1-radiusRatio*z*z));
  const rate = arm => {
    const [a,b] = arm.emitted_bins, [c,d] = arm.received_bins;
    return [(b-a-2)/(d-c+2),(b-a+2)/(d-c-2)];
  };
  const f = rate(forward), r = rate(reverse);
  const clocks = [Math.max(f[0],1/r[1]),Math.min(f[1],1/r[0])];
  if (clocks[0] > clocks[1]) throw Error('Reciprocal clock records disagree.');
  const angles = [1,-1].map(sign => radiusRatio*Math.sin(reverse.receiver_bearing_radians-sign*1e-8) /
    Math.sin(forward.receiver_bearing_radians+sign*1e-8));
  function bound(ratios) {
    const values=ratios.flatMap(z => gain.map(g => mass(z)/g));
    return [Math.min(...values),Math.max(...values)];
  }
  return {clocks:bound(clocks),bearings:bound(angles)};
}

function determinant3(rows) {
  const [[a,b,c],[d,e,f],[g,h,i]] = rows;
  return a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);
}

function bystanderReadings(record) {
  const {held} = record;
  const p = held.fifth_order_detector_probabilities_by_arm.map(arm => arm.map(fraction));
  const frequencies = held.simulated_receiver_counts.map(count => count/held.shots_per_receiver);
  const gates = [0,1,2];
  const matrix = gates.map(i => p.slice(1).map(arm => arm[i]-p[0][i]));
  const det = determinant3(matrix);
  if (!det) throw Error('Bystander readers cannot distinguish the source preparations.');
  const weights = gates.map(j => determinant3(matrix.map((row,i) =>
    row.map((value,k) => k===j ? frequencies[i]-p[0][i] : value)))/det);
  weights.unshift(1-sum(weights));
  const predictedMinus = [4,5].map(i => sum(weights.map((w,j) => w*p[j][i])));
  const energy = sum(weights.map((w,j) => w*(fraction(record.energy[j])-fraction(record.energy[0]))));
  return {weights,energy,predictedMinus,observedMinus:frequencies.slice(4)};
}

function clockRoundTrips(arm) {
  return Object.fromEntries(Object.entries(arm.pairs).map(([pair,{first,delayed}]) => {
    const roundTrip = first.return_mark-first.send;
    if (roundTrip<=0 || delayed.return_mark-delayed.send!==roundTrip || delayed.send<=first.send)
      throw Error('Delayed echo lost the common round trip on its sender clock.');
    const rate = (delayed.reception-first.reception)/(delayed.send-first.send);
    return [pair,{roundTrip,rate}];
  }));
}

function stressReadings(record) {
  const energy = record.owners.map((_,i) => sum(record.bonds.map(bond =>
    bond.load[i]+fraction(bond.odd[i])+fraction(bond.electric))));
  const phase = record.controls.map(control => {
    const [plus,minus] = control.native_full_release.counts_plus_i_minus_i;
    return -(plus-minus)/(record.copies*fraction(record.exposure));
  });
  return {energy,phase};
}

function modularWork(record) {
  const ref=record.references[0];
  const [x,y,z]=ref.plus_counts_X_Y_Z.map(n=>2*n/record.shots_per_setting-1);
  const length=Math.hypot(x,y,z);
  if (!(length<1)) throw Error('The measured modular reference must have full support.');
  const scale=length ? -2*Math.atanh(length)/length : -2;
  // For a two-word tomography the nonconstant part of -log(rho) points
  // opposite the measured Bloch vector. The contrasts use -Z, X and Y.
  return {slopes:[-z*scale,x*scale,y*scale],beta:ref.beta_per_contact_unit};
}

function shellRimArea(record,inner) {
  const interval = bins => bins[1]-bins[0];
  const {forward,reverse} = record;
  const outerRate = interval(forward.received_bins)/interval(forward.emitted_bins);
  const reverseRate = interval(reverse.emitted_bins)/interval(reverse.received_bins);
  if (![outerRate,reverseRate].every(rate => rate>0) || Math.abs(outerRate/reverseRate-1)>1e-5)
    throw Error('Dust annulus clocks disagree on the same shell.');
  return (inner*outerRate*Math.sin(reverse.receiver_bearing_radians)/Math.sin(forward.receiver_bearing_radians))**2;
}

function gravityStages(input) {
  const tag = bystanderReadings(input.bystanders);
  const clock = Object.fromEntries(Object.entries(input.clockSurvey.arms).map(([name,arm]) =>
    [name,clockRoundTrips(arm)]));
  const stress = stressReadings(input.sourceStress);
  const modular = Object.fromEntries(Object.entries(input.rimReference).map(([name,r])=>[name,modularWork(r)]));
  const sourceReference = input.rimReference.source.references[0];
  const parityRate = sourceReference.plus_counts_X_Y_Z[0] / input.rimReference.source.shots_per_setting;
  // The unchanged sharp opening has P(+X)=1/2. Unconditioned counts mix the two branches equally.
  const turnedParityRate = 2 * parityRate - 0.5;
  const sharpSignMargin = -sourceReference.phase_resolved_tests[0].measured_modular_slope_99[1];
  const dust = Object.fromEntries(Object.entries(input.annulus.arms).map(([name,arm]) => {
    const target = fraction(input.annulus.target);
    if (!(arm.volumes[0][1]<target && target<arm.volumes[1][0])) throw Error('Dust survey failed to bracket the chosen proper volume.');
    return [name,arm.rimRecords.map(row => shellRimArea(row,input.annulus.inner))];
  }));
  const interval = values => values.map(n=>Number(n.toFixed(5))).join(' to ');
  const stages = [
    stage('Weigh the source using only positive-charge bystanders',
      'Three receivers sum the outward electric flux at their own seams. Two count arrivals of positive charge and one donor counts its absence. The player solves the four-preparation mixture from these held simulated counts. The negative stock is independently counted at two other receivers.',
      [['Positive-charge ports',input.bystanders.ports.slice(0,3).join(' / ')],
       ['Weights from the three counts',tag.weights.map(x=>x.toFixed(4)).join(' / ')],
       ['Estimated material change',tag.energy.toFixed(4)+' contact units'],
       ['Simultaneous 99% interval',interval(input.bystanders.held.inferred_material_change)+' contact units'],
       ['Independent material change',input.bystanders.held.independent_work+' contact units'],
       ...input.bystanders.minus.map((owner,i)=>[String(owner)+' · predicted / observed negative-charge frequency',
         tag.predictedMinus[i].toExponential(7)+' / '+tag.observedMinus[i].toExponential(7)])]),
    stage('Read the phase of the neutral partner',
      'The sharp assemblies have the same signed electric budget. The local load and odd-exchange readings recover their energy differences. On coherent preparations two opposite phase pulses reveal additional work at the same birthplace. The distinguished transfers use an independently prepared four-position reference.',
      [['Sharp energy relative to parked',stress.energy.map(e=>format(e-stress.energy[0])).join(' / ')+' contact units'],
       ['Even minus odd · from six phase-pair counts',stress.phase.map(e=>e.toFixed(4)).join(' / ')+' contact units'],
       ['Four-position sharp-reference entropy slope','0 for each tested parity comparison'],
       ['Phase-sensitive reference · first edge entropy slope',interval(input.sourceStress.reference[0].entropy_slope_simultaneous_99)],
       ['Phase-sensitive reference · last side-pair entropy slope',interval(input.sourceStress.reference.at(-1).entropy_slope_simultaneous_99)]]),
    stage('Measure entropy against work on the same weak seam',
      'At rows 52 and 40, observers prepare the lower-field stock order and apply either zero or a calibrated half turn with equal probability. Three local counting bases determine the entropy response to a switch of stock order, a change of exchange parity or an opposite quadrature. The finite two-word identity covers every perturbation on this booked seam. Repeating the same protocol at the echo outlet tests how far its coefficient transfers.',
      [...['Swap stock order','Even minus odd','Opposite quadratures'].map((label,i)=>[label+' · measured slope',
        modular.source.slopes[i].toFixed(5)+' nats · 99% interval '+interval(input.rimReference.source.references[0].phase_resolved_tests[i].measured_modular_slope_99)]),
       ['If the same proper ball preserves volume and generalised entropy is stationary',
        'With the measured entropy slopes on that ball, the exchange variation predicts twice the sharp area slope. The phase quadrature predicts zero.'],
       ['Entropy per work · source / echo outlet',modular.source.beta.toFixed(6)+' / '+modular.echo_outlet.beta.toFixed(6)+' per contact unit'],
       ['Regional gravity premise','The two local coefficients require an independent link to a common regional stress and geometry.']]),
    stage('Which preparation bit can the observer read?',
      'The source uses a fair bit to choose whether to turn the two stocks. The archived parity counts average both choices. Sort fresh parity readings by a bit the regional observer can recover. The two ways of extending the same seam records predict different conditional frequencies.',
      [['Independent bit · predicted positive parity',parityRate.toFixed(3)+' / '+parityRate.toFixed(3)],
       ['Preparation selector · predicted positive parity','0.500 / '+turnedParityRate.toFixed(3)],
       ['Sharp area sign follows if the combined error is below',sharpSignMargin.toFixed(5)+' nats per unit variation'],
       ['Errors to bound','How much the regional entropy slope differs from the seam slope, and how far generalized entropy departs from stationarity at fixed proper volume.']]),
    stage('Survey the rim with three clocks',
      'On the radius-7,904 charged rim, each sender records when its challenge went out and its identified reply came back. Delaying the launch lets two cells compare their own elapsed marks. Both source settings preserve all six two-way timings when the measured electric work changes by half a field unit.',
      [...Object.keys(clock.native).map(pair=>[pair.replace('->',' → ')+' · original / switched',
        clock.native[pair].roundTrip+' / '+clock.weak_exchange[pair].roundTrip+' local marks · rate '+clock.native[pair].rate]),
       ['Fixed-volume control','The three monotone comparison profiles separate with '+input.clockSurvey.shellGrid.find(row=>row[1])[0]+' shell intervals. The native clocks still need a proper-volume calibration.']]),
    stage('Range two freely released reflectors',
      'In three smooth comparisons preserving the enrolled clocks and causal order, the central observer times its own outgoing and returned rays. Two freely released reflectors begin at opposite radar ranges of 1/8. These geometric controls predict how their separation changes after 1/4 of a central clock unit. A native moving-reflector record on the tagged source remains open.',
      Object.values(input.bystanders.geometry.by_conformal_parameter).map(row=>['Central Einstein projection '+row.central_Guu,
        interval(row.decimal_bounds.map(n=>100*n))+'% change in summed ranges'])),
    stage('Match proper volume before comparing dust-shell areas',
      'On the separate spherical Interval Echo dust construction, the inner observer surveys outward from areal radius 8. Reciprocal clock intervals and two local bearings give the area at each rim station. The two stations bracket the same annular proper volume in all three source settings.',
      [['Target annular volume divided by 4π',input.annulus.target],
       ...Object.entries(dust).map(([name,areas])=>[name+' · two bracketing areas divided by 4π',
         areas.map(a=>a.toFixed(5)).join(' / ')+' · certified range '+interval(input.annulus.arms[name].areas)]),
       ['Repeat with '+input.annulus.reducedStations.length+' common stations',Object.entries(input.annulus.arms).map(([name,arm])=>name+' '+interval(arm.reducedAreas)).join(' · ')]])
  ];
  return {stages,tag,clock,stress,dust,modular};
}

export function candidateMassStages(input) {
  const {catalogue,rim,collision,probe,dust} = input;
  const leads = catalogue.leads.map(formationRecords);
  const rimEnergy = Object.fromEntries(Object.entries(rim.links).map(([name,links]) =>
    [name,sum(links.map(l => fluxEnergy(l.first_primary_thirds)))]));
  const panels = collision.cuts.map(cut => ({run:cut.run,enrolled:cut.enrolled,arms:cut.arms.map(arm =>
    ({phase:arm.phase,gain:collisionGain(arm,collision.shots)}))}));
  const budgets = Object.fromEntries(Object.entries(probe.destinations).map(([owner,d]) =>
    [owner, fraction(probe.completeInitial)+fraction(d.local_material_after)-fraction(d.local_material_before)]));
  const [sham,...pulses] = probe.rawTraces;
  const arrivals = pulses.map(trace => trace.findIndex((reading,i) => fraction(reading) !== fraction(sham[i])));
  const opticalMass = Object.fromEntries(Object.entries(dust.exterior).map(([arm,r]) => [arm,dustMass(r,dust.gain)]));
  const gravity = gravityStages(input);
  const controls = catalogue.route.gates;
  const routeEnergy = gate => sum(gate.forward_outward_thirds.map((value,i) => {
    if (value !== -gate.reciprocal_outward_thirds[i]) throw Error('Transport flux fails its reciprocal check.');
    return fluxEnergy(value);
  }));
  const routed = panels.find(cut => cut.run === 'level202-r3000');
  const band = values => values.map(x => x.toFixed(7)).join(' to ');
  const audit = input.census.find(c => c.run === catalogue.run);
  const [a,b] = input.recoil.training;
  const offset = (b*b-4*a*a)/(2*(4*a-b));
  const heldForecast = Math.sqrt(offset**2+9*(a*a+2*offset*a))-offset;
  const heldReadings = Object.values(input.recoil.heldCounts).map(n=>n/input.recoil.shots);
  const landing = Object.entries(input.arrivals.arms).map(([placement,arm]) => {
    if (sum(arm.counts)!==input.arrivals.shots) throw Error('Incomplete material arrival bank.');
    return [placement,arm];
  });
  const [inner,outer]=dust.externalControl.radii;
  const geometricLength=dust.reconstructedLoaded[0]*dust.gainFromIncrement[0];
  const predictedRate=Math.sqrt((1-2*geometricLength/inner)/(1-2*geometricLength/outer));
  const rimSignals = {};
  for (const [source,arm] of Object.entries(input.rimOptics.arms)) {
    rimSignals[source] = {};
    for (const [booking,trace] of Object.entries(arm.traces)) {
      rimSignals[source][booking] = input.rimOptics.receivers.map((_,j) => {
        const mark=trace.findIndex(row=>fraction(row[j])!==0);
        return mark<0 ? null : {mark,reading:trace[mark][j]};
      });
    }
  }
  const rimMarks = booking => rimSignals.native_rim[booking].map(hit=>hit?.mark ?? 'quiet').join(' / ');
  const stages = [
    stage('Look up the measured energy of a formation',
      'Every complete footprint lists both ends of each marked seam. The electric contribution is the sum of squared signed increments divided by 18. Opening a footprint in the catalogue applies that rule to its own links.',
      [['Radius-7,904 formations / reciprocal links',audit.footprints.toLocaleString('en-US')+' / '+audit.reciprocal_strict_links.toLocaleString('en-US')],
       ...Object.entries(audit.footprints_by_strict_energy).sort((a,b)=>fraction(a[0])-fraction(b[0])).map(([energy,n])=>[energy+' field units',n.toLocaleString('en-US')+' footprints']),
       ['Classes spanning multiple measured energies',audit.classes_with_more_than_one_energy+' of '+audit.classCount]]),
    stage('Compare all four tied lower-component sources',
      'Select the four leading Level 202 formations on the radius-7,904 cut. At each actual issuing site compare the sharp charge and both ends of its birth link. Squaring the flux in charge thirds and dividing by 18 gives that link’s electric energy.',
      leads.map(l => [String(l.component),charge(l.charge)+' at issuer · '+l.birth+' on its birth link · '+l.total+' on all strict links'])),
    stage('Compare the static cost of moving one charge',
      'Keeping the native conductances on the surveyed patch fixed, the open and grounded boundary calculations bound the static dipole field energy for every exterior completion. These bounds apply to the measured charge displacement on each source. The largest of the three charged costs is 1.03092 to 1.03295 times the smallest.',
      Object.entries(input.staticField.bounds).map(([name,lim])=>[name.replace('weak-',''),lim.map(x=>fraction(x).toFixed(6)).join(' to ')+' field units (approx.)'])),
    stage('Check the proposed recoil reading at a held setting',
      'An occupation-selective analyzer changes the relative phase on a single exchange. Suppose its three detunings measure three equally spaced momenta and its exchange-odd counts measure kinetic energy. Fit a relativistic mass shell to the first two model readings and compare its third prediction with the held detector counts on seven named gates.',
      [['First two calibrated readings',input.recoil.training.join(' / ')],['Mass-shell prediction',format(heldForecast)],
       ['Held exchange-odd fractions',format(Math.min(...heldReadings))+' to '+format(Math.max(...heldReadings))],
       ['Acquisition',input.recoil.banks+' phase, exchange and ordinary-control banks of '+input.recoil.shots.toLocaleString('en-US')+' copies']]),
    stage('Move the same charge across two initially quiet links',
      'On formation '+catalogue.route.component+' the observers choose to park the carrier, stop after one exchange, or book both. Each receiver records the flux on its gate. The extra cost follows the route of the same −e carrier.',
      [['Park both',format(routeEnergy(controls.both_withheld))+' electric units'],
       ['Stop at the first receiver',format(routeEnergy(controls.park_at_first_receiver))+' electric units'],
       ['Deliver at the second receiver',format(routeEnergy(controls.two_exchanges))+' electric units']]),
    stage('Weigh the two paths on one rim',
      'On footprint '+rim.component+', add the charges at the three stations of each path. A link between paths belongs once in their combined energy. A separate gate can send one member of the lower path to receiver row '+rim.exitReceiver+'.',
      [['Lower / upper charge',[rim.paths.lower,rim.paths.upper].map(p => charge(sum(p.charges_thirds))).join(' / ')],
       ['Internal lower / upper energy',rimEnergy.internal_lower+' / '+rimEnergy.internal_upper+' field units'],
       ['Energy on links crossing between paths',String(rimEnergy.crossing)+' field units'],
       ['Exit link · exchanged / withheld',[rim.exit.exchange,rim.exit.withhold].map(arm => format(fluxEnergy(arm[0].source_to_receiver_field_thirds))).join(' / ')+' field units']]),
    stage('Send the same constituent pulse across three faces',
      'Exchange the two weak ends of the same six-station rim, then release the same +e/3 member to the same exit. The source field work changes from ½ to zero, with unchanged complete material energy. Each of three receivers compares the pulse to a parked copy of its own source. The archived addresses and local clock order are shared by both preparations.',
      [['Receiver rows',input.rimOptics.receivers.join(' / ')],['Native / switched · first pulse readings per receiver',
        Object.values(rimSignals).map(arm=>arm.send.map(hit=>hit.reading).join(', ')).join(' / ')],
       ['First changed local marks',rimMarks('send')],['Delayed launch',rimMarks('delay')],['Close the middle face',rimMarks('shutter')]]),
    stage('Deliver measured contact energy to a second pair',
      'In a fresh coherent preparation on each registered face, four exchanges move the source’s orientation to a matched receiver. Read exchange-odd coincidences before and after. Each difference divided by '+collision.shots.toLocaleString('en-US')+' copies measures the receiver’s gain in contact units.',
      [...routed.arms.map(a => [routed.run+' · '+a.phase.replaceAll('_',' '),format(a.gain[0])+' received · '+format(a.gain[1])+' at source']),
       ['Control on the cut with no connector',format(panels.find(c => !c.enrolled).arms.find(a => a.phase==='odd').gain[0])+' received']]),
    stage('Move the neutral partner and time the same electric pulse',
      'The tagged −e stays at observer '+probe.chargedOwner+'. Move its neutral partner to each enrolled vacancy. The complete contact budget starts at '+probe.completeInitial+'. Receiver '+probe.receiver+' compares the same pulse on its own calibrated circuit marks. Neutral transport preserves the electric readings on these bookings.',
      [...Object.entries(budgets).map(([owner,after]) => [owner+' · final group energy',String(after)+' contact units']),
       ['First changed mark · forward / reversed / delayed',arrivals.join(' / ')],
       ['First forward signal at receiver',pulses[0][arrivals[0]]+' signed field units']]),
    stage('Compare where the charged tag actually goes',
      'On the same four partner placements a material receiver can tell which group lost contact energy. Release the charged tag on a six-contact booking. At exposure 1/4 read arrival counts at '+input.arrivals.order[1]+' and '+input.arrivals.order[2]+'. Each panel has '+input.arrivals.shots.toLocaleString('en-US')+' copies. The receivers compare their own outcomes for each booked preparation.',
      landing.map(([placement,arm])=>[placement==='park'?'Partner parked':'Partner at '+placement,
        arm.counts[1].toLocaleString('en-US')+' / '+arm.counts[2].toLocaleString('en-US')+' arrivals · '+arm.budget+' independently weighed contact units'])),
    stage('Infer a held material-energy change from two arrival readings',
      'Use the original −e birth and the same four partner placements. Read two exit ports after a short native exposure. Their difference relative to their summed probabilities squared separates a common change of timing from the source contrast. For a hidden mixture the inference includes the finite-exposure and counting errors.',
      [['Exposure',input.arrivals.heldRelative.native_exposure],...Object.entries(input.arrivals.heldRelative.receiver_banks).map(([arm,bank])=>[arm+' · two port counts',bank.counts.map(n=>n.toLocaleString('en-US')).join(' / ')]),
       ['Inferred contact-energy change',band(input.arrivals.heldRelative.inferred_work_interval)],
       ['Revealed work change',input.arrivals.heldRelative.complete_work_withheld+' contact units']]),
    ...gravity.stages,
    stage('Weigh the withheld source in a spherical dust geometry',
      'A separate finite Interval Echo dust construction supplies surveyed radii 8 and 12. Two stations record clock intervals and arrival bearings. Recover the enclosed mass with the coupling measured on a separate ordinary source. The two clock bins and bearing errors of 10⁻⁸ radians propagate through each inverse.',
      [['Ordinary mass standard',dust.ordinary+' dust units'],['Held · reciprocal clocks',band(opticalMass.held.clocks)],
       ['Held · ray bearings',band(opticalMass.held.bearings)],['Independent interior shell inverse',band(dust.interior)],
       ['Subsequently revealed held mass',dust.held+' dust units'],
       ['Forward control from counted increment '+dust.increment,'Predicted exterior clock ratio '+predictedRate.toFixed(10)],
       ['Recorded exterior ratio · clocks / bearings',band(dust.externalControl.reciprocal_clock_ratio)+' / '+band(dust.externalControl.two_bearing_ratio)],
       ['Catalogue particle masses','The charged-candidate records still need a free rest-energy and an independently linked gravity reading on the same source.']])
  ];
  stages[0].receipt = {experiment:'candidate-mass-balance',sourceRecords:input,leads,rimEnergy,panels,budgets,arrivals,opticalMass,heldForecast,heldReadings,predictedRate,rimSignals,gravityReadings:{bystanders:gravity.tag,clock:gravity.clock,stress:gravity.stress,dust:gravity.dust,modular:gravity.modular}};
  return stages;
}

export async function runCandidateMassReplay(kernel,options) {
  return candidateMassStages(await readCounts('candidate-mass-balance',options));
}
