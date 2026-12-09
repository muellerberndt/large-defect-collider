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

export function sourceClockStages(record) {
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
    chargedClockEstimate:estimate,outerHolderEstimate:energies[0]-energies[1],
    holderHistoryEstimate:holderEstimate,equalEntropyEstimate:mixedEnergy,scatteredFields:fields};
  return stages;
}

export async function runSourceClock(kernel,options) {
  return sourceClockStages(await readCounts('source-clock',options));
}
