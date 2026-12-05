#!/usr/bin/env node
/** Consensus on a complete sphere: the history its observers agree on, and descriptions of it in flat spacetime. */
import {writeFileSync,accessSync,constants} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {readOptions} from './options.mjs';
import {consensusSphere,consensusPatch,consensusGrowth,separationSpectrum,directionsFromSeparations,charts,shuffled,scoreChart,placelessFloor,
  closedSphereObstruction,flatChart,scoreFlatChart,flatChartsCompared,consensusLevels} from '../docs/LSS/consensus-sphere.js';

const usage=`node tools/consensus.mjs [--levels 1-3] [--growth] [--output FILE]

Rebuilds the enrolled gateways of each complete sphere from the registered seed and reads the records of all
observers of observer 0's enrolled component, under the reading that links every consultation:
  agreement    From which version of each observer every pair shares an origin, from which version every
               observer holds every origin, how many records lie in every history and in the joint history.
  separations  The separation of two observers is the version at which each first holds the other's home
               record. Classical scaling shows the shape of all separations: the four greatest directions and
               the least, as shares of the trace, with the separations read as chords of a sphere and as they
               are. A control reads a patch of the Level 202 slice with at least as many observers. Four
               observers show that no chart with one place for each observer and the version as chart time
               keeps every pair, in any number of directions.
  charts       A chart describes the agreed records as events of flat spacetime. It predicts the version of
               every first receipt and the order of every pair of records, and both are scored: for a sphere
               in flat spacetime with three directions of space, whose chart time is a function of the
               version, for a sphere of one size with the version as chart time, for the own flat charts of
               two observers, each with two directions of space and its observer at rest in the centre, and
               for three controls.
  --levels A-B   Levels 1 to 4 (default 1-3). Level 4 compares 13 million pairs of observers in about two
                 minutes and leaves out the scores of the own charts, which compare 107 billion pairs of records.
  --growth       Adds one row per version to the agreement.
  --output FILE  Write the result there. Without it the result is printed.

Only the gateway offers enter. The outcome of the primary repair plays no part. The agreement of the observers
follows from the journal rule, which copies records. It is a property of the replay and no independent
measurement. A version counts one observer's own records, and a row "at version k" compares the observers at
equal counts. The reader compiles the separations of all pairs, and no single observer holds that table. A
chart is an auxiliary description of the agreed records. Its time is no clock, its distances are no measured
ranges and the number of its directions is no measured dimension.`;
const {values:v}=readOptions({options:{help:{type:'boolean'},levels:{type:'string',default:'1-3'},growth:{type:'boolean'},output:{type:'string'}}});
if(v.help){console.log(usage);process.exit(0);}
const fail=message=>{console.error(message+' Use --help.');process.exit(2);};
if(!/^\d+(-\d+)?$/.test(v.levels))fail('--levels is one level or a range such as 1-3.');
const [low,high=low]=v.levels.split('-').map(Number);
if(high<low||!consensusLevels.includes(low)||!consensusLevels.includes(high))fail('--levels names complete spheres of level 1 to 4, lowest first.');
if(v.output)try{accessSync(dirname(resolve(v.output)),constants.W_OK);}catch{fail('Cannot write '+v.output+'.');}
const round=(x,digits=6)=>Number(x.toPrecision(digits));
const shape=spectrum=>Object.fromEntries(Object.entries(spectrum).map(([name,s])=>[name==='chords'?'read_as_chords_of_a_sphere':'as_they_are',
  {four_greatest_directions_as_shares_of_the_trace:s.leading.map(x=>round(x)),least_direction:round(s.least)}]));
const order=s=>({pairs_of_records:s.pairs,pairs_keeping_their_order:s.kept,fraction:round(s.fraction,8)});
const score=s=>({first_receipts:{pairs_of_observers:s.observer_pairs,predicted_exactly:s.exact,predicted_within_one_version:s.within_one,
  mean_error_in_versions:round(s.mean_error),widest_error_in_versions:s.widest_error},order:order(s)});
const result={schema:'ldc.consensus-sphere.v1',
  source:{release:'20261203-electric-seams-v1',seed:null,native_kernel_sha256:'18e3153e4cdb4ee1e436a6807e6e43aa17cc34e5f7e7bee6fe30abab2518ebc1',
    preparation:'Enrolled gateways rebuilt from the registered seed. Only the gateway offers enter. The outcome of the primary repair plays no part.'},
  rule:'consultations',levels:[],
  reading:'Records of the observers of one enrolled component of a complete sphere, under the reading that links every consultation. Each observer counts its own records by version. Two observers agree on the version at which each first holds the other’s home record, their separation, and on the order of every pair of records that both hold. The agreement follows from the journal rule, which copies records, and is no independent measurement. The reader compiles the separations of all pairs, and no single observer holds that table. A share of the trace is no fraction of a whole: the directions after the third carry positive and negative shares that nearly cancel. A chart describes the agreed records as events of flat spacetime. It predicts the version of every first receipt and the order of every pair of records and is scored on both. One chart with three directions of space holds the records of all observers, and its Lorentz transformations give charts that order every pair alike. Each observer also has a flat chart of its own with two directions of space, in which it rests at the centre. A chart time is no clock, a chart distance is no measured range and the number of chart directions is no measured dimension. What observers measure with clocks, ranges and signals is a separate reading, which this reader does not replay.'};
for(let level=low;level<=high;level++){
  const started=performance.now(),model=consensusSphere({level}),m=model.observers,growth=consensusGrowth(model),places=directionsFromSeparations(model);
  result.source.seed=model.seed;
  // The control: the smallest patch of the Level 202 slice around observer 0 with at least as many observers.
  let radius=Math.max(1,Math.floor(Math.sqrt(m/1.5))),patch=consensusPatch({radius});
  while(patch.observers<m)patch=consensusPatch({radius:++radius});
  // Two own charts: that of observer 0 and that of the observer farthest from it.
  let far=0;for(let b=1;b<m;b++)if(model.separation[b]>model.separation[far])far=b;
  const own=[[0,'observer 0'],[far,'the observer farthest from observer 0']].map(([pole,name])=>({name,pole,chart:flatChart(model,places,{pole})}));
  const floor=placelessFloor(model),sphere=scoreChart(model,charts.sphere(model,places)),scored=level<=3;
  const entry={level,owners:model.owners,observers:m,records:model.records,greatest_separation:model.antipodal,
    agreement:{pairs_of_observers:m*(m-1)/2,
      every_pair_shares_an_origin_from_version:growth.find(r=>r.pairs_of_observers_sharing_an_origin===m*(m-1)/2).version,
      every_observer_holds_every_origin_from_version:growth.find(r=>r.observers_holding_every_origin===m).version,
      records_in_every_history_at_closure:growth.at(-1).records_in_every_history,records_in_the_joint_history_at_closure:growth.at(-1).records_in_the_joint_history,
      ...(v.growth?{each_observer_at_its_own_version:growth}:{})},
    separations:{...shape(separationSpectrum(model)),
      patch_control:{level:202,seed:patch.seed,centre:patch.centre,radius_in_enrolled_gateways:radius,observers:patch.observers,observers_at_the_rim:patch.openOwners,
        greatest_separation:patch.antipodal,...shape(separationSpectrum(patch))},
      four_observers_against_the_version_as_chart_time:closedSphereObstruction(model)},
    charts:{gateways_per_radian:round(model.gatewaysPerRadian),
      sphere_in_three_directions:score(sphere),
      sphere_of_one_size_with_the_version_as_chart_time:score(scoreChart(model,charts.staticSphere(model,places))),
      own_charts_in_two_directions:own.map(({name,pole,chart})=>{
        const s=scored?scoreFlatChart(model,chart):null;
        return {centred_on:name,observer:model.keys[pole],records_inside:chart.inside,
          ...(s?{pairs_of_records_inside:s.pairs_inside,pairs_inside_keeping_their_order:s.kept_inside,fraction_inside:round(s.kept_inside/s.pairs_inside,8),
            with_the_other_records_at_its_edge:order(s)}:{})};
      }),
      the_two_own_charts_compared:scored?(c=>({pairs_of_records_inside_both:c.pairs_inside_both,ordered_alike:c.ordered_alike}))(flatChartsCompared(model,own[0].chart,own[1].chart))
        :{not_computed:'An own chart is scored pair by pair, and Level 4 has 107 billion pairs of records.'},
      controls:{no_places:{one_first_receipt_for_every_pair_in_versions:floor.threshold,...score(floor)},
        places_handed_to_other_observers:score(scoreChart(model,charts.sphere(model,shuffled(places)))),
        places_from_the_layout_of_the_screen:score(scoreChart(model,charts.sphere(model,model.screen)))}}};
  entry.seconds=round((performance.now()-started)/1000,3);
  result.levels.push(entry);
  console.error('level '+level+': '+m+' observers, '+model.records+' records, the sphere chart keeps '+(100*sphere.fraction).toFixed(1)+'% of the pairs of records (no places '+
    (100*floor.fraction).toFixed(1)+'%) and predicts first receipts to '+sphere.mean_error.toFixed(2)+' versions on average, '+entry.seconds+' s');
}
const text=JSON.stringify(result)+'\n';
if(v.output)writeFileSync(v.output,text);else process.stdout.write(text);
