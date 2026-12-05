#!/usr/bin/env node
/** Two rulers from the records of a complete sphere: first receipts and read chains, with a flat test of each. */
import {writeFileSync,accessSync,constants} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {readOptions} from './options.mjs';
import {rulerSphere,rulerLevels,chooseStations,firstReceiptRanges,readChains,chainRangesSquared,flatChart,bearingHarmonics,triangleExcess,screenLayout} from '../docs/LSS/record-rulers.js';

const usage=`node tools/rulers.mjs [--level 7] [--versions 420] [--reach 45] [--stations 50] [--apart 10] [--draw 0]
                       [--complete] [--corner] [--output FILE]

Rebuilds the enrolled gateways of a complete sphere from the registered seed, takes stations around the middle
of one large face of the screen and reads two rulers from the agreed order of their records:
  first receipt  The version at which two observers each first hold the other's home record. The record of
                 that receipt returns after twice that many versions, so the range is half a round trip on
                 one observer's own count.
  read chains    The weight of the chains of reads that lead from one observer's home record to the other's
                 record of version T, each reader of a record with equal weight, divided by the number of
                 readers of that record. Both observers hold the same quotient k, and the chain range rho has
                 rho² = −ln( k(a,b)² / (k(a,a) k(b,b)) ). rho belongs to its T and is a range only for
                 chains long against the separation.
A chart with two directions is fitted to each ruler by classical scaling, and every range is compared with
its chart distance. The first-receipt range per unit of the chain ruler's chart distance is then read against
the bearing of the pair in that chart: a ruler with a round front in that chart shows no dependence, a
six-sided front a sixth harmonic.
  --level N      Complete sphere of level ${rulerLevels.min} to ${rulerLevels.max} (default 7; level 8 takes minutes). Levels 4 to 6 need
                 a shorter --versions and a smaller --reach.
  --versions T   Even length of the read chains (default 420). The journals of the observers on the counted
                 chains must reach T, and the tool refuses a longer chain. T is at least the greatest number
                 of gateways between two stations, and the tool refuses a shorter chain.
  --reach R      Stations lie within R enrolled gateways of the centre (default 45).
  --stations M   Number of stations (default 50), each at least --apart gateways from every other (default 10).
  --draw K       Another draw of stations (default 0).
  --complete     Control: every gateway of the screen enrolled. The first-receipt front is then six-sided.
  --corner       Control: stations around a corner of the screen, where five observers close a ring and no
                 flat chart exists.
  --output FILE  Write the result there. Without it the result is printed.

Both rulers are functions of the agreed order of the records under the reading that links every consultation.
The agreement follows from the journal rule and is no independent measurement. A version counts one observer's
own records and is no elapsed time. The reader compiles the tables of all pairs and fits the charts, and an
observer holds its own row: two ranges to each station and no bearing. The two directions of the charts
describe where the records are stored, on the screen. They are no reading of the dimension of space. A bearing
of a chart is no bearing in space. The reader identifies no signal and reads no limiting speed.`;
const {values:v}=readOptions({options:{help:{type:'boolean'},level:{type:'string',default:'7'},versions:{type:'string',default:'420'},reach:{type:'string',default:'45'},
  stations:{type:'string',default:'50'},apart:{type:'string',default:'10'},draw:{type:'string',default:'0'},complete:{type:'boolean'},corner:{type:'boolean'},output:{type:'string'}}});
if(v.help){console.log(usage);process.exit(0);}
const fail=message=>{console.error(message+' Use --help.');process.exit(2);};
const whole=name=>{if(!/^\d+$/.test(v[name]))fail('--'+name+' is a whole number.');return Number(v[name]);};
const level=whole('level'),versions=whole('versions'),reach=whole('reach'),count=whole('stations'),apart=whole('apart'),draw=whole('draw');
if(v.output)try{accessSync(dirname(resolve(v.output)),constants.W_OK);}catch{fail('Cannot write '+v.output+'.');}
const round=(x,digits=6)=>Number(x.toPrecision(digits)),started=performance.now();
let model,stations,first,chains;
try{
  model=rulerSphere({level,complete:Boolean(v.complete),corner:Boolean(v.corner)});
  stations=chooseStations(model,{reach,count,apart,draw});
  first=firstReceiptRanges(model,stations);
  let farthest=0;for(const d of first)if(d>farthest)farthest=d;
  if(farthest>versions)throw Error('The farthest stations are '+farthest+' gateways apart, and no chain of '+versions+' versions joins them. Use chains of at least '+(farthest+farthest%2)+' versions.');
  chains=readChains(model,stations,{versions,reach});
}catch(error){fail(error.message);}
const m=stations.length,firstSquared=Float64Array.from(first,x=>x*x),chainSquared=chainRangesSquared(chains.logWeight,m);
const chart=(fit,squared)=>{
  const triangle=triangleExcess(squared,m);
  return {leading_directions_as_shares_of_the_trace:fit.shares.map(x=>round(x)),least_direction:round(fit.least),
    two_directions_of_all_directions:round(fit.twoOfAll),pairs_of_stations:fit.misfit.pairs,mean_relative_misfit:round(fit.misfit.mean),median_relative_misfit:round(fit.misfit.median),
    root_mean_square_misfit:round(fit.misfit.rootMeanSquare),worst_misfit:round(fit.misfit.worst),share_of_pairs_missing_by_more_than_a_tenth:round(fit.misfit.aboveATenth,4),
    share_of_pairs_longer_than_a_detour_by_more_than_one_percent:round(triangle.broken,4),greatest_excess_over_a_detour:round(triangle.worst,4)};
};
// The frame of a chart from classical scaling is free up to a turn and a reflection, so a crest is given against the layout only.
const harmonics=h=>h.orders.map(o=>({order:o.order,amplitude:round(o.amplitude,4),with_bearings_drawn_at_random_95th_percentile:round(o.chance,4)}));
const firstChart=flatChart(firstSquared,m),chainChart=flatChart(chainSquared,m),bearings=bearingHarmonics(chainChart.coordinates,first,m);
const layout=screenLayout(model,stations),onLayout=ranges=>bearingHarmonics(layout.coordinates,ranges,m,{orders:[6]}).orders[0],laidFirst=onLayout(first),laidChain=onLayout(Float64Array.from(chainSquared,Math.sqrt));
const offset=crest=>{const d=((crest-layout.gatewayBearing)%60+90)%60-30;return round(d,3);};
let nearest=Infinity,farthest=0;
for(let i=0;i<m;i++)for(let j=i+1;j<m;j++){const d=first[i*m+j];if(d<nearest)nearest=d;if(d>farthest)farthest=d;}
const sixth=bearings.orders.find(o=>o.order===6);
const result={schema:'ldc.record-rulers.v1',
  source:{release:'20261203-electric-seams-v1',seed:model.seed,native_kernel_sha256:'18e3153e4cdb4ee1e436a6807e6e43aa17cc34e5f7e7bee6fe30abab2518ebc1',
    preparation:v.complete?'Control: every gateway of the screen enrolled. No offer of the registered preparation enters.'
      :'Enrolled gateways rebuilt from the registered seed. Only the gateway offers enter. The outcome of the primary repair plays no part.'},
  rule:'consultations',level,owners:model.owners,centre:model.centre,
  stations:{count:m,around:v.corner?'a corner of the screen, where five observers close a ring':'the middle of a large face of the screen',
    within_gateways_of_the_centre:reach,least_gateways_apart:apart,draw,nearest_pair_in_gateways:nearest,farthest_pair_in_gateways:farthest,
    farthest_pair_as_a_share_of_the_chain_length:round(farthest/versions,4),observers:stations},
  read_chains:{versions,observers_on_the_counted_chains:chains.observers,within_gateways_of_the_centre:chains.span,journals_certified_through_version:chains.certifiedThrough,
    last_version_of_the_centre:chains.lastVersionOfTheCentre,greatest_weight_crossing_the_rim:chains.lost},
  flat_chart_with_two_directions:{first_receipt:chart(firstChart,firstSquared),read_chains:chart(chainChart,chainSquared)},
  first_receipt_range_by_bearing_in_the_chain_chart:{pairs_of_stations:bearings.pairs,gateways_per_unit_of_chart_distance:round(bearings.meanRatio),harmonics:harmonics(bearings)},
  diagnostic_against_the_layout_of_the_screen:{bearing_of_the_gateways_in_degrees_of_sixty:round(layout.gatewayBearing,5),
    sixth_harmonic_of_first_receipts:{amplitude:round(laidFirst.amplitude,4),crest_from_the_gateway_bearing_in_degrees:offset(laidFirst.crest),with_bearings_drawn_at_random_95th_percentile:round(laidFirst.chance,4)},
    sixth_harmonic_of_read_chains:{amplitude:round(laidChain.amplitude,4),with_bearings_drawn_at_random_95th_percentile:round(laidChain.chance,4)}},
  seconds:round((performance.now()-started)/1000,3),
  reading:'Records of the observers of one enrolled component of a complete sphere, under the reading that links every consultation. Each observer counts its own records by version, and a version is no elapsed time. Two observers agree on the version at which each first holds the other’s home record and on the weight of the chains of reads between their records divided by the number of readers of the record the chains end in. Both follow from the journal rule and are no independent measurement. The chain range belongs to its chain length and is a range only for chains long against the separation. The reader compiles the tables of all pairs of stations and fits the charts, and an observer holds its own row: two ranges to each station and no bearing. A chart with two directions describes where the records are stored, on the screen. It is no reading of the dimension of space. The harmonics compare the two rulers: a sixth harmonic above the level of random bearings says that first receipts cross a different number of gateways per unit of chain range in different bearings of the chain chart. A bearing of the chart is no bearing in space. The layout of the screen is hardware of the computation, and the diagnostic against it says where on the screen a harmonic lies. The reader identifies no signal and reads no limiting speed.'};
console.error('level '+level+(v.complete?' with every gateway enrolled':'')+(v.corner?' around a corner':'')+': '+m+' stations '+nearest+' to '+farthest+' gateways apart, chains of '+versions+
  ' versions; a chart with two directions misses first receipts by '+(100*firstChart.misfit.mean).toFixed(2)+'% and read chains by '+(100*chainChart.misfit.mean).toFixed(2)+'% on average, least direction of the chain chart '+
  chainChart.least.toFixed(4)+'; sixth harmonic '+(100*sixth.amplitude).toFixed(2)+'%, '+result.seconds+' s');
const text=JSON.stringify(result)+'\n';
if(v.output)writeFileSync(v.output,text);else process.stdout.write(text);
