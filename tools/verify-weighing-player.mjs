// Recompute original detector protocols through the public entry point and exercise altered controls.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {experiments,runExperiment} from '../docs/LSS/player-experiments.js';
import {leptonStages,quarkStages} from '../docs/LSS/weighing-experiments.js';

import {candidateMassStages} from '../docs/LSS/candidate-mass-balance.js';
import {readNullWaveMixture} from '../docs/LSS/null-wave-mixture.js';
import {strictLinkEnergy} from '../docs/LSS/strict-link-energy.js';
assert.equal(strictLinkEnergy([],1),null);
assert.equal(strictLinkEnergy([{first_primary_flux_thirds:null,second_primary_flux_thirds:null}],1),null);
assert.equal(strictLinkEnergy([{first_primary_flux_thirds:-3,second_primary_flux_thirds:3}],1),.5);
const base=new URL('../docs/LSS/data/',import.meta.url);
const actualFetch=globalThis.fetch;
try{
  globalThis.fetch=async url=>new Response(await readFile(url));
  async function run(id){
    const spec=experiments.find(e=>e.id===id);
    assert.ok(spec.evidence&&!spec.cut);
    const stages=await runExperiment(spec,null,{base});
    for(const s of stages)assert.ok(s.title&&s.description&&s.rows.every(([k,v])=>k&&typeof v==='string'&&v&&!/NaN|undefined|Infinity/.test(v)));
    return stages[0].receipt;
  }
  const balance=await run('candidate-mass-balance');
  assert.ok(Math.min(...balance.heldReadings)>.84 && Math.max(...balance.heldReadings)<.87);
  assert.ok(Math.abs(balance.heldForecast-.94868535)<1e-7);
  assert.ok(Math.abs(balance.predictedRate-.9938361132)<1e-10);
  for(const cut of balance.sourceRecords.census)assert.equal(Object.values(cut.footprints_by_strict_energy).reduce((a,b)=>a+b,0),cut.footprints);
  assert.deepEqual(balance.leads.map(b=>b.birth),[.5,0,0,.5]);
  assert.deepEqual(balance.leads.map(b=>b.transport),[0,.5,.5,.5]);
  assert.deepEqual(balance.rimEnergy,{internal_lower:0,internal_upper:0,crossing:.5});
  assert.deepEqual(Object.values(balance.budgets),[86,53,86]);
  assert.deepEqual(balance.arrivals,[2,2,4]);
  assert.deepEqual(balance.rimSignals.native_rim,balance.rimSignals.weak_exchange);
  assert.deepEqual(balance.rimSignals.native_rim.delay.map(hit=>hit.mark),[3,4,5]);
  assert.deepEqual(balance.rimSignals.native_rim.shutter,[{mark:1,reading:'1/9'},null,null]);
  const {bystanders,clock,stress,dust,modular}=balance.gravityReadings;
  const routes=balance.sourceRecords;
  assert.ok(bystanders.weights.every((w,i)=>Math.abs(w-[.125,.125,.25,.5][i])<.001));
  assert.ok(bystanders.energy>-8.36&&bystanders.energy<-8.15);
  bystanders.observedMinus.forEach((p,i)=>assert.ok(Math.abs(p-bystanders.predictedMinus[i])<2e-10));
  assert.deepEqual(clock.native,clock.weak_exchange);
  assert.deepEqual(Object.values(clock.native).map(arm=>arm.roundTrip),[4,4,4,6,4,6]);
  assert.deepEqual(stress.energy.map(e=>Math.round(e-stress.energy[0])),[0,-33,0,0]);
  assert.ok(stress.phase.every((v,i)=>Math.abs(v-(i<3?-1:0))<.003));
  for(const [name,value] of Object.entries(modular)){
    value.slopes.forEach((s,i)=>{
      const [lo,hi]=routes.rimReference[name].references[0].phase_resolved_tests[i].measured_modular_slope_99;
      assert.ok(lo<s&&s<hi);
    });
  }
  assert.ok(modular.source.beta>7*modular.echo_outlet.beta);
  const selectorStage = candidateMassStages(routes).find(s => s.title === 'Which preparation bit can the observer read?');
  assert.deepEqual(selectorStage.rows.slice(0,3).map(([, value])=>value),
    ['0.700 / 0.700','0.500 / 0.900','0.40703 nats per unit variation']);

  const echos=routes.bystanders.geometry.by_conformal_parameter;
  assert.ok(echos['-1/16'].decimal_bounds[0]>.0038&&echos['1/16'].decimal_bounds[1]<-.0038);
  for(const [name,areas] of Object.entries(dust)){
    const band=routes.annulus.arms[name].areas;
    assert.ok(band[0]<=areas[0]&&areas[0]<areas[1]&&areas[1]<=band[1]);
  }
  assert.ok(dust.held[1]<dust.ordinary[0]&&dust.ordinary[1]<dust.blank[0]);
  const annulus=routes.annulus;
  assert.equal(annulus.reducedStations.length,13);
  assert.ok(annulus.clockOriginsChecked && annulus.unresolvedStripRejected);
  assert.ok(annulus.arms.held.reducedAreas[1]<annulus.arms.ordinary.reducedAreas[0]);
  assert.ok(annulus.arms.ordinary.reducedAreas[1]<annulus.arms.blank.reducedAreas[0]);
  const badShell=structuredClone(routes);
  badShell.annulus.arms.held.rimRecords[0].reverse.received_bins[1]+=10000;
  assert.throws(()=>candidateMassStages(badShell),/annulus clocks disagree/);
  const badSource=structuredClone(routes);
  badSource.bystanders.held.fifth_order_detector_probabilities_by_arm.fill(
    badSource.bystanders.held.fifth_order_detector_probabilities_by_arm[0]);
  assert.throws(()=>candidateMassStages(badSource),/cannot distinguish/);
  const badReference=structuredClone(routes);
  badReference.rimReference.source.references[0].plus_counts_X_Y_Z.fill(0);
  assert.throws(()=>candidateMassStages(badReference),/full support/);
  const late=structuredClone(routes);
  late.clockSurvey.arms.native.pairs['52->248'].delayed.return_mark+=1;
  assert.throws(()=>candidateMassStages(late),/common round trip/);
  const held=19/33;
  for(const bi of Object.values(balance.opticalMass.held))assert.ok(bi[0]<held&&held<bi[1]);
  assert.ok(balance.opticalMass.held.bearings[1]-balance.opticalMass.held.bearings[0]<.00001);
  assert.deepEqual(balance.panels[1].arms[0].gain,[1,-1]);
  const badFlux=structuredClone(balance.sourceRecords);
  badFlux.catalogue.leads[0].strictLinks[0].second_primary_flux_thirds*=-1;
  assert.throws(()=>candidateMassStages(badFlux),/disagree/);
  const badClock=structuredClone(balance.sourceRecords);
  badClock.dust.exterior.held.forward.received_bins[1]+=99999;
  assert.throws(()=>candidateMassStages(badClock),/clock records disagree/);
  const l=await run('lepton-recoil'),q=await run('quark-weighing');
  assert.equal(l.measurements.length,72);
  const anchor=l.measurements.filter(t=>t.mesh===64&&t.chart==='independent_charts'&&t.winding===1);
  const expected=[.51099895069,105.65337470223233,1776.91554337717,.5110780483831889,105.65335335599275,1776.9155799135938];
  anchor.forEach((t,i)=>assert.ok(Math.abs(t.MeV_c2-expected[i])<1e-7));
  assert.notDeepEqual(l.sourceRecords.clock_words[0],l.sourceRecords.clock_words[1]);
  assert.ok(l.measurements.every(t=>t.propagated_bounds_MeV_c2[0]<=t.MeV_c2&&t.MeV_c2<=t.propagated_bounds_MeV_c2[1]));
  const copy=structuredClone(l.sourceRecords);
  copy.charts.L12[32][0].spectra[0][0].beat[0][1][2]--;
  assert.throws(()=>leptonStages(copy),/lost an outcome/);
  assert.equal(q.energy.vacuum,0);assert.ok(q.zero.interval[0]<0&&q.zero.interval[1]>0);
  assert.ok(Math.abs(q.ratios.singlet.value-.951168118)<1e-8);
  assert.ok(Math.abs(q.ratios.doublet.value-.999831297)<1e-8);
  assert.equal(q.guidedRatio,1220.367);
  assert.deepEqual(q.guidedRatioInterval,[1210.802,1230.084]);
  const broken=structuredClone(q.sourceRecords);
  broken.exposures[2]=broken.exposures[1];
  assert.throws(()=>quarkStages(broken),/must double/);
  const source=await run('source-clock');
  for(const name of ['chamber-reference','neutral-gradient','dust-rest-area','native-pair-release','tagged-scattering-delay','null-wave-mixture']){
    const fullRecord=JSON.parse(await readFile(new URL('weighing/'+name+'.json',base),'utf8'));
    assert.deepEqual(source.followupRecords[name],fullRecord,'Missing source-clock export records for '+name);
  }
  const wave=source.followupRecords['null-wave-mixture'];
  assert.deepEqual(readNullWaveMixture(wave),{ordinaryEnergy:1,lotteryEnergy:1,lotteryShots:[0,0,0,4],
    ordinarySecondMoment:1,lotterySecondMoment:4,chartBoostForward:4,chartBoostReverse:0.25,
    pilot:{seamGainThirds:1,offFaceGainThirds:0,promptRead:1,delayedRead:2},singleFieldMean:'46099201/46099202'});
  assert.equal(wave.normalRange,null);
  const badWave=structuredClone(wave);
  badWave.lottery[3][1].twiceElectric[0][0]*=-1;
  assert.throws(()=>readNullWaveMixture(badWave),/Reciprocal electric/);
  const falseArrival=structuredClone(wave);
  falseArrival.pilot.lateAtOrdinary.after[0][1]++;
  assert.throws(()=>readNullWaveMixture(falseArrival),/delayed launch/);
  const wrongMixture=structuredClone(wave);
  wrongMixture.lottery[0]=wrongMixture.ordinary[0];
  assert.throws(()=>readNullWaveMixture(wrongMixture),/source or direction control/);
  assert.ok(Math.abs(source.holderHistoryEstimate-.004275004069)<1e-11);
  assert.ok(Math.abs(source.equalEntropyEstimate-.003555557)<5e-9);
  for(const t of [120,540]){
    const field=source.scatteredFields[t],bank=source.sourceRecords.scattering.held[t];
    assert.ok(field>=bank.field_from_counts_99[0]&&field<=bank.field_from_counts_99[1]);
    assert.ok(Math.abs(field-bank.decoded_count_contrast*4/9)<1e-10);
  }
  const echo=source.sourceRecords.clocked_echo;
  for(const [name,trial] of Object.entries(echo.cases)){
    for(const [value,limits] of [[source.echoIntervals[name].home,trial.home_elapsed],
      [source.echoIntervals[name].turnaround,trial.receiver_turnaround]]) {
      assert.ok(value>limits[0]&&value<limits[1]);
    }
  }
  assert.ok(echo.cases.turnaround_wait.receiver_turnaround[0]>echo.cases.inbound_hold.receiver_turnaround[1]);
  assert.equal(source.sourceRecords.exterior_stock.field_advances['3'].crossing_coefficient_of_reference_probability_squared_per_energy,'-7/14348907');
  const mount=source.sourceRecords.vacancy_direction.appointments['6']['256'].weighed.simulated_counts;
  assert.ok(Math.abs(source.vacancyContrast-mount.sample_contrast)<1e-14);
  const ports=source.sourceRecords.receiver_ports;
  const xy=pair=>pair.map(r=>{const [a,b=1]=r.split('/');return Number(a)/Number(b);});
  const determinant=(u,v)=>u[0]*v[1]-u[1]*v[0];
  assert.ok(Math.abs(determinant(xy(ports.direct[0]),xy(ports.independent_pilot[0]))-1/81)<1e-13);
  for(const t of [120,540]){
    const value=source.scatteredFields[t]*11/243;
    const [lo,hi]=ports.source_comparisons[t]['3'].transferred_interval_99;
    assert.ok(lo<=value && value<=hi);
  }
  assert.ok(source.scatteredFields[120]>0&&source.scatteredFields[540]<0);
  globalThis.fetch=async()=>new Response('{}');
  await assert.rejects(run('candidate-mass-balance'),/registered acquisition/);
  await assert.rejects(run('lepton-recoil'),/release|registered acquisition/);
  await assert.rejects(run('source-clock'),/registered acquisition/);
  await assert.rejects(run('quark-weighing'),/release|registered acquisition/);
}finally{globalThis.fetch=actualFetch;}
console.log('Verified four-source bystander inversion, coherent work, clock triangles, tidal and equal-volume controls, primary energies, material arrival controls, withheld dust mass and clock ratios, 72 recoil readings, two local clocks, six chamber energies, the two-reading holder and remote scattering controls, four dispersion profiles, phase controls, the face-134 equal-energy light comparison with its pulse and delayed-launch controls, and corrupt-record refusals.');
