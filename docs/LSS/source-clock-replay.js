import {nullWaveStage} from './null-wave-mixture.js';
import {readCounts} from './weighing-experiments.js';

const format = value => Number(value.toFixed(8)).toString();
const band = limits => limits.map(format).join(' to ');

function fraction(value) {
  const [a,b='1']=value.split('/');
  return Number(a)/Number(b);
}

function readScatteredField(record,t) {
  const trial=record.held[t];
  let countDifference=0;
  for(const [source,sourceSign] of [['higher',1],['reference',-1]]) {
    for(const [tag,name] of [[0,'blank'],[1,'tag']]) {
      const pairs=trial['flux_pairs_'+tag];
      const counts=trial[source+'_'+name];
      if(counts.length!==pairs.length || counts.reduce((a,b)=>a+b,0)!==record.copies_per_bank)
        throw Error('The separate receiver is missing readings.');
      for(let i=0;i<pairs.length;i++) {
        const [before,after]=pairs[i].map(fraction);
        const score=after-3*before-tag*314/729;
        if(score>2/9) countDifference+=sourceSign*(2*tag-1)*counts[i];
      }
    }
  }
  return fraction(record.contact_to_next_far_gain)*countDifference/record.copies_per_bank;
}

function echoIntervals(record) {
  const intervals={};
  for(const [name,trial] of Object.entries(record.cases)) {
    const phases=trial.counts.map(n=>2*Math.asin(Math.sqrt(n/record.shots_per_phase)));
    intervals[name]={home:phases[1]-phases[0],turnaround:phases[3]-phases[2]};
  }
  return intervals;
}

function vacancyContrast(bank) {
  const orderMean=arm=>arm.reduce((value,counts)=>{
    const total=counts.reduce((sum,n)=>sum+n,0);
    if(total!==bank.N_per_order_per_arm)throw Error('Incomplete vacancy detector counts.');
    return value+(counts[0]-counts[1])/(arm.length*total);
  },0);
  return orderMean(bank.counts[0])-orderMean(bank.counts[1]);
}

export function sourceClockStages(record, reference, neutral, dustArea, pair, optical, wave) {
  const clock = record.clock;
  const [high, low] = clock.two_arm_counts;
  const changes = high.map((count,i) => (count-low[i])/clock.copies_per_binary_bank);
  const estimate = changes.reduce((sum,difference,i) => sum+clock.coefficients[i]*difference,0);
  const holders = record.holders;
  const energies = holders.counts.map(bank => bank.reduce((sum,count,i) =>
    sum+count*holders.squared_fluxes[i]/(18*holders.copies),0));
  const stages = [
    {title:'Count stock changes at observer 203', description:'On fresh copies, 203 lets its charged stock exchange with 200. Each count records how often its local weak stock becomes a colour single. Both source arms use the same booking.',
     rows:clock.dwell_actions.map((t,i) => [t+' units of contact action', high[i]+' and '+low[i]+' stock changes in '+clock.copies_per_binary_bank+' copies per arm'])},
    {title:'Compare the charged and neutral clocks',description:'Two calibrated weights turn the changes in probability into the original energy contrast of this prepared family. A second contact at the same observer supplies a neutral exchange clock. The charged clock’s electric response changes its spectrum.',
     rows:[['Energy inferred from the counts',format(estimate)+' contact units'],['Source prediction',format(clock.expected)+' contact units'],['99% interval',band(clock.interval_99)],['Neutral 203–202 clock gap',record.neutral_frequency+' in contact units']]},
    {title:'Open two sources with identical joint holder readings',description:'Four boundary holders can match every instantaneous joint reading while the interior energy differs. Observer 203 weighs that difference on fresh copies. A sharp stock measurement inside reverses the energy contrast.',
     rows:[['Four holder addresses',holders.holder_owners.join(', ')],['Exterior estimate from the bins',format(energies[0]-energies[1])+' contact units'],['Original interior energy difference',format(holders.original)],['After the sharp stock reading',format(holders.after_sharp)]]},
  ];
  const history=record.holder_history;
  const [h0,h1]=history.changed_in_parity_arms;
  const holderEstimate=(h0-h1)/(history.holders.length*history.shots_per_spoke_per_arm_per_setting)
    /fraction(history.parity_flip_per_energy);
  const entropy=record.region_entropy;
  const mix=entropy.mixed_source_receiver;
  const mixedEnergy=mix.squared_flux_scores.reduce((value,score,i)=>
    value+score*(mix.mixed_and_minus_counts[0][i]-mix.mixed_and_minus_counts[1][i]),0)/(18*mix.draws_per_arm);
  stages.push({title:'Ask a holder to read twice',description:'A randomly selected boundary holder reads its stock before and after an exchange-parity measurement. The change frequency weighs a difference hidden from every instantaneous joint reading of the four holders.',
    rows:[['Energy from the counted changes',format(holderEstimate)+' contact units'],
      ['Source prediction',format(history.source_energy)+' contact units'],
      ['99% interval',band(history.energy_from_parity_interval_99)]]});
  stages.push({title:'Compare source energy at equal chamber entropy',description:'Mix the calibrated sources. The computed chamber entropy returns to its starting value at an intermediate mixture. On a nearby finite mixture, observer 203 independently weighs an energy increase.',
    rows:[['Higher-source mixing fraction at equal entropy',band(entropy.second_equal_entropy_plus_weight)],
      ['Energy increase at equal entropy',band(entropy.energy_gap_at_equal_entropy_contact_units)+' contact units'],
      ['Energy from the finite mixture’s counts',format(mixedEnergy)+' contact units'],
      ['Simulated 99% interval',band(mix.interval_99)]]});
  const scatter=record.scattering;
  const fields=Object.fromEntries(scatter.dwells.map(t=>[t,readScatteredField(scatter,t)]));
  stages.push({title:'Receive the scattered tag at observer 249',description:'Observer 248 sends a marked field toward the charged 203–200 contact. After the contact acts, 249 reads two local fluxes. Subtracting a blank in each source arm reveals a change in the transmitted signal. The first arrival stays fixed.',
    rows:scatter.dwells.map(t=>['Contact action '+t,
      format(fields[t])+' charge-thirds, 99% interval '+band(scatter.held[t].field_from_counts_99)])});
  stages.push({title:'Change the launch and test what causes the response',description:'Launch early, launch one booking later, or omit the tag. Their combination relates source energy exactly to the sixth local-action derivative of the field at 249. A parked contact eliminates the changed transmission. At one dwell, different sources of equal energy can still scatter differently.',
    rows:[['Incoming tag increments',scatter.source_to_propagation.tag_flux_increments.join(', ')+' charge-thirds'],
      ['Response per energy in calibrated units',scatter.source_to_propagation.source_to_far_sixth_divided_per_energy],
      ['Equal-energy control, action 120',band(scatter.equal_energy_controls['120'].far_field_contrast)+' charge-thirds'],
      ['First tag on both source arms',scatter.first_local_tag_increment+' charge-thirds on the same local read']]});
  const ports=record.receiver_ports;
  const factor=fraction(ports.determinant_to_original_flux[1]);
  stages.push({title:'Open a second receiving direction',description:'A fourth enrolled face at 249 lets the observer distinguish two independent tag directions. The first arrival repeats on both sources. After scattering, the two ports respond in different proportions. Their signed comparison follows from the charged current and changes sign with dwell. A gravitational interpretation would also require a calibrated sky angle and proper delay or clock shift.',
    rows:[['Incoming taps',ports.incoming_taps.map(p=>p.join(' to ')).join(' and ')],
      ['First-arrival source comparison','0 on the two-port detector'],
      ...scatter.dwells.map(t=>['First post-contact comparison, action '+t,
        format(factor*fields[t])+' squared charge-thirds from the transferred count estimate'])]});
  const echo=record.clocked_echo;
  const elapsed=echoIntervals(echo);
  const stock=record.exterior_stock;
  const crossing=stock.long_dwell_at_sixth_advance;
  const directions=record.vacancy_direction.appointments['6']['256'];
  const vacancy=vacancyContrast(directions.weighed.simulated_counts);
  stages.push({title:'Time the tagged reply with two material clocks',description:'After one exchange installs a neutral clock at 249, observer 53 launches a mark and 249 answers when its two local ports identify it. Select a preparation under Inspect detector records to compare the two independent waiting-time controls.',
    rows:[['Higher source, elapsed at 53',format(elapsed.higher.home)+' exchange radians'],
      ['Reference source, elapsed at 53',format(elapsed.reference.home)+' exchange radians'],
      ['Wait before replying, turnaround at 249',band(echo.cases.turnaround_wait.receiver_turnaround)+' radians, simultaneous 99% interval'],
      ['Hold return propagation, turnaround at 249',band(echo.cases.inbound_hold.receiver_turnaround)+' radians, simultaneous 99% interval']]});
  stages.push({title:'Compare motion on the original charged contact',description:'On fresh copies, 249 retains its colour charge and 254 its vacancy. The neutral contact on a separate preparation supplies the reference crossing probability u. At the third field advance the leading change in charged crossing probability is proportional to the independently weighed energy. Reversing the dressed release gives the same crossing probability.',
    rows:[['Coefficient of u² per source energy',stock.field_advances['3'].crossing_coefficient_of_reference_probability_squared_per_energy],
      ['Sixth advance, 256 calibrated quarter-turns',format(Number(crossing.held_crossing_difference[0]))+' predicted change in crossing probability'],
      ['Equal-energy control at the same setting',format(Number(crossing.equal_energy_crossing_difference[0]))+' predicted change']]});
  stages.push({title:'Offer the vacancy two directions',description:'At 254, offer contacts with 249 and 242 in both orders on fresh copies. Keep the first crossing. Comparing the two orders removes the booking preference. The direction changes with the incident electric field and also changes on an equal-energy control.',
    rows:[['Sixth advance, 256 quarter-turns',format(vacancy)+' measured change in preference for 249 over 242'],
      ['Simulated joint 99% interval',band(directions.weighed.simulated_counts.simultaneous_99_interval)],
      ['Equal-energy control',format(Number(directions.equal_energy.signed_direction_change[0]))+' predicted change in preference']]});
  if(reference && neutral) {
    if(reference.manifest_sha256!==record.manifest_sha256 || neutral.manifest_sha256!==record.manifest_sha256)
      throw Error('The chamber, clock and neutral guide refer to different releases.');
    const detector=reference.receiver;
    const scores=detector.scores.map(fraction);
    const estimate=trial=>{
      const averages=trial.counts.map(bank=>{
        if(bank.length!==scores.length || bank.reduce((sum,n)=>sum+n,0)!==detector.virtual_copies_per_arm)
          throw Error('Incomplete local flux counts at observer 203.');
        return bank.reduce((sum,n,i)=>sum+n*scores[i],0)/detector.virtual_copies_per_arm;
      });
      return averages[0]-averages[1];
    };
    const weighed=detector.comparisons.weighed;
    const energy=estimate(weighed);
    const sameEnergy=estimate(detector.comparisons.equal_energy);
    stages.push({title:'Compare two entropy references on the weighed source',
      description:'Observer 203 reads its local electric flux at its fifth mark. Calibrated weights turn its two simulated count banks into a chamber energy contrast. For each prepared thermal reference, the finite first law multiplies that energy by the chosen inverse temperature. The corresponding slope describes this chamber.',
      rows:[['Energy from 203’s counts',format(energy)+' contact units'],
        ['Simultaneous 99% interval',band(weighed.simultaneous_99)+' contact units'],
        ['Energy-matched control',format(sameEnergy)+' contact units'],
        ...Object.keys(reference.references).map(beta=>['Ideal reference slope from the count estimate, β = '+beta,
          format(fraction(beta)*energy)+' nats per unit change in mixture'])]});
    const controls=neutral.normalized_parity_scores_by_half_endpoint_drop;
    stages.push({title:'Offer a neutral probe the same source',
      description:'Observers 249 and 242 compare which endpoint is empty after release from 254. The two signs of exchange parity reveal a deliberately imposed energy difference. The registered neutral guide predicts identical direction probabilities for the two source openings at every exposure.',
      rows:[['Source words / distinct incident flux values',neutral.source_words+' / '+neutral.distinct_incident_flux_values],
        ['Native source-induced directional difference',neutral.native_directional_contrast],
        ['Imposed −1 / +1 half-drop at exposure '+neutral.control_exposure,
          format(controls['-1'])+' / '+format(controls['1'])+' (predicted normalized score)']]});
  }
  if(dustArea && pair && optical) {
    const compareArea=arm=>{
      const forecast=arm.area_from_ordinary_clock_and_source_count_at_1_8;
      const observed=arm.radii['8'].area_contrast_over_4pi_ell4;
      return forecast[0]<=observed[1] && observed[0]<=forecast[1]?'overlap':'disjoint';
    };
    stages.push({title:'Predict boundary area around a held dust source',
      description:'In the homogeneous spherical-dust construction a central falling observer fixes a ball’s proper volume. Its ordinary clock and a count of matter forecast the normalized boundary-area change. Compare the independent clock calculation at size 1/8, a retrospective target. Existing rod readings test three smaller sizes.',
      rows:[['Ordinary source, area forecast',band(dustArea.arms.ordinary.area_from_ordinary_clock_and_source_count_at_1_8)],
        ['Held source, area forecast',band(dustArea.arms.held.area_from_ordinary_clock_and_source_count_at_1_8)],
        ['Held clock / halved collar response / collar omitted',
          ['held','half_collar_force','blind_collar_work'].map(k=>compareArea(dustArea.arms[k])).join(' / ')]]});
    stages.push({title:'Release two neutral vacancies on a nine-owner ring',
      description:'Level 2 Reciprocal Seam observers compare the two vacant addresses after releasing both defects. Separating neighbours costs local disagreement energy. Remove that energy while preserving the allowed hops to test the cause of the binding.',
      rows:[['Adjacency probability at first half-transfer',format(pair.first_half_transfer.native.adjacent)],
        ['Same release with contact energy removed',format(pair.first_half_transfer.no_contact.adjacent)],
        ['Minimum adjacency at every exposure',pair.all_exposure_adjacent_floor],
        ['Energy increments for increasing hop separation',pair.signed_range_scores.native.exact.join(', ')+' contact units']]});
    if(optical.manifest_sha256!==record.manifest_sha256)throw Error('Wrong source aperture for the optical control.');
    stages.push({title:'Compare a pulse’s phase with its first arrival',
      description:'On the weighed Level 202 chamber, 249 reads its two incoming ports on the same marked exchanges. Opposite signs of the calculated group delay at two frequencies come from a second current at observer 203. Adding a passive tap at 248 separates the launch and scattering times.',
      rows:Object.entries(optical.spectra).map(([key,r])=>[
        key==='weighed'?'Weighed source':'Equal-energy control',
        Object.values(r.source_difference_group_delay_samples).map(interval=>format((interval[0]+interval[1])/2)).join(' / ')+' local sample intervals at π/2 and arccos(3/5)']).concat([
        ['Earliest marked change at 249','Read 3 on both openings'],
        ['Two-station recovery',optical.reconstruction_latency_local_readings+' reads after the event']])});
  }
  if(wave) stages.push(nullWaveStage(wave));
  const arms=record.dust.results;
  const fit=[];
  for(const key of ['ordinary','held']) {
    for(const [mass,paths] of Object.entries(arms[key].releases)) {
      for(const [time,sample] of Object.entries(paths)) {
        const [lo,hi]=sample.forecast_radius;
        fit.push([key+' source, test mass '+mass+', time '+time,
          lo<=sample.measured_radius[0]&&sample.measured_radius[1]<=hi?'Recorded radius inside forecast':'Outside forecast']);
      }
    }
  }
  stages.push({title:'Test the clock prediction on released bodies',description:'In the separate spherical dust control, two distant clocks determine an exterior mass range. The forecast uses that range and the specified vacuum geodesic law; the comparison uses independent finite-resolution release records.',rows:fit});
  const changed=arms.light_alone_collar_blind;
  stages.push({title:'Make the clocks and released masses respond differently',description:'Here the light reader misses an added source contribution that the released bodies respond to. The two allowed mass ranges separate. The common-geometry test detects the discrepancy.',rows:[
    ['Exterior mass from light and clocks',band(changed.mass_from_clock_transfer)],
    ['Exterior mass from release, proper time 1/32',band(changed.releases['1']['1/32'].mass_from_release)]]});
  stages[0].receipt={experiment:'source-clock',sourceRecords:record,
    followupRecords:{'chamber-reference':reference,'neutral-gradient':neutral,'dust-rest-area':dustArea,
      'native-pair-release':pair,'tagged-scattering-delay':optical,'null-wave-mixture':wave},
    chargedClockEstimate:estimate,outerHolderEstimate:energies[0]-energies[1],
    holderHistoryEstimate:holderEstimate,equalEntropyEstimate:mixedEnergy,scatteredFields:fields,echoIntervals:elapsed,vacancyContrast:vacancy};
  return stages;
}

export async function runSourceClock(kernel,options) {
  const records=await Promise.all(['source-clock','chamber-reference','neutral-gradient','dust-rest-area','native-pair-release','tagged-scattering-delay','null-wave-mixture'].map(id=>readCounts(id,options)));
  return sourceClockStages(...records);
}
