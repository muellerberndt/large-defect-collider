import {readCounts} from './weighing-experiments.js';

const format = value => Number(value.toFixed(8)).toString();
const band = limits => limits.map(format).join(' to ');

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
    chargedClockEstimate:estimate,outerHolderEstimate:energies[0]-energies[1]};
  return stages;
}

export async function runSourceClock(kernel,options) {
  return sourceClockStages(await readCounts('source-clock',options));
}
