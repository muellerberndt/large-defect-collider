// The two rulers from records, checked against exact chain weights in whole numbers, the engine's own links,
// the consensus reader's separations, charts of known shape and the control with every gateway enrolled.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {rulerSphere,gatewaysFrom,chooseStations,firstReceiptRanges,readChains,chainRangesSquared,flatChart,bearingHarmonics,triangleExcess,screenLayout} from '../docs/LSS/record-rulers.js';
import {enrolledSphere} from '../docs/LSS/native-preparation.js';
import {canonicalSet} from '../docs/LSS/causal-set.js';
import {consensusSphere} from '../docs/LSS/consensus-sphere.js';

const deep=process.argv.includes('--deep'),near=(a,b,tolerance=1e-9)=>assert.ok(Math.abs(a-b)<=tolerance,a+' is not '+b);

// A small case that every method can count: the Level 4 sphere, eight stations, chains of twenty versions.
{
  const level=4,versions=20,reach=10,model=rulerSphere({level}),stations=chooseStations(model,{reach,count:8,apart:3}),m=stations.length;
  const chains=readChains(model,stations,{versions,reach}),{peers,owners:n}=model;
  assert.equal(model.centre,255);assert.equal(stations[0],model.centre);assert.equal(new Set(stations).size,m);
  assert.deepEqual([chains.lastVersionOfTheCentre,chains.span,chains.certifiedThrough],[88,42,46]);
  const gateways=a=>[0,1,2].filter(s=>peers[3*a+s]>=0).length;
  // Exact weights. With every share written over twelve, the weight of the chains from a to q after t versions
  // is a whole number over 12^t. The count runs on every owner of the sphere, with no span.
  const exact=source=>{
    let x=new Array(n).fill(0n);x[source]=1n;
    for(let step=0;step<versions;step++){
      const y=new Array(n).fill(0n);
      for(let p=0;p<n;p++){
        if(x[p]===0n)continue;
        const part=x[p]*BigInt(12/(1+gateways(p)));
        y[p]+=part;for(let s=0;s<3;s++){const q=peers[3*p+s];if(q>=0)y[q]+=part;}
      }
      x=y;
    }
    return x;
  };
  const whole=stations.map(exact),unit=12n**BigInt(versions),ln=big=>{const text=big.toString();return Math.log(Number(text.slice(0,15)))+(text.length-15)*Math.LN10;};
  for(let i=0;i<m;i++){
    // No weight is lost on the whole sphere: the shares of the readers of a record add up to one.
    assert.equal(whole[i].reduce((sum,x)=>sum+x,0n),unit);
    for(let j=0;j<m;j++){
      const a=stations[i],b=stations[j];
      // The same number from both ends, exactly.
      assert.equal(whole[i][b]*BigInt(1+gateways(a)),whole[j][a]*BigInt(1+gateways(b)),'stations '+i+' and '+j);
      if(whole[i][b]===0n){assert.equal(chains.logWeight[i*m+j],-Infinity);continue;}
      near(chains.logWeight[i*m+j],ln(whole[i][b])-ln(unit)-Math.log(1+gateways(b)),1e-10);
    }
  }
  assert.ok(chains.lost<1e-12&&chains.rounding<1e-12);
  // The weight that crosses the rim is summed where it crosses. A narrow span loses weight, and the count shows it.
  const narrow=readChains(model,stations,{versions,reach,spread:1});
  assert.ok(narrow.span===15&&narrow.lost>.01&&narrow.lost<1,'a narrow span loses '+narrow.lost);
  assert.ok(readChains(model,stations,{versions,reach,spread:9}).lost<=chains.lost);
  // The engine's order under the reading that links every consultation. A chain of reads is a chain of its
  // links, every record below version `versions` has one reader more than its observer has enrolled gateways,
  // and the weight of the chains between two records follows from the engine's links alone.
  const wiring=enrolledSphere({level}).wiring,set=canonicalSet(wiring,{rule:'consultations',through:versions});
  assert.ok(wiring.peers.length===peers.length&&wiring.peers.every((x,k)=>x===peers[k]),'the same enrolled gateways');
  const readers=x=>set.childStart[x+1]-set.childStart[x];
  // An observer outside the component of the centre has a journal of its own length and is on no counted chain.
  const reached=gatewaysFrom(model,model.centre);
  for(let x=0;x<set.size;x++)if(set.version[x]<versions&&reached[set.offsetOf(x)]>=0)assert.equal(readers(x),1+gateways(set.offsetOf(x)));
  for(const i of [0,3]){
    const weight=new Float64Array(set.size),order=Array.from({length:set.size},(_,x)=>x).sort((p,q)=>set.version[p]-set.version[q]);
    weight[set.id(stations[i],0)]=1;
    for(const x of order)for(let q=set.parentStart[x];q<set.parentStart[x+1];q++){const parent=set.parents[q];if(weight[parent])weight[x]+=weight[parent]/readers(parent);}
    for(let j=0;j<m;j++){const end=set.id(stations[j],versions);near(Math.log(weight[end]/readers(set.id(stations[j],0))),chains.logWeight[i*m+j],1e-10);}
  }
  // First receipts are the separations of the consensus reader, and each is the same from both ends. The
  // record of a receipt returns after twice that many versions, and every station's journal is that long.
  const first=firstReceiptRanges(model,stations),consensus=consensusSphere({level}),index=new Map(consensus.keys.map((key,k)=>[key,k]));
  for(let i=0;i<m;i++)for(let j=0;j<m;j++){
    assert.equal(first[i*m+j],consensus.separation[index.get(stations[i])*consensus.observers+index.get(stations[j])]);
    assert.equal(first[i*m+j],first[j*m+i]);
    if(i!==j)assert.ok(first[i*m+j]>=3,'stations lie apart');
    assert.ok(2*first[i*m+j]<=consensus.last[index.get(stations[i])],'the echo returns within the sender’s journal');
  }
  // First receipts are a distance: no pair is longer than a detour. A table that is none is found out.
  assert.deepEqual([triangleExcess(Float64Array.from(first,x=>x*x),m).broken,triangleExcess(Float64Array.from(first,x=>x*x),m).worst],[0,0]);
  {const bent=Float64Array.from(first,x=>x*x);bent[1]=bent[m]=4*bent[1];const found=triangleExcess(bent,m);assert.ok(found.broken>0&&found.worst>.2);}
  // Chain ranges are zero to oneself, the same from both ends and positive between two stations.
  const squared=chainRangesSquared(chains.logWeight,m);
  for(let i=0;i<m;i++){assert.equal(squared[i*m+i],0);for(let j=0;j<i;j++){near(squared[i*m+j],squared[j*m+i],1e-12);assert.ok(squared[i*m+j]>0);}}
  // Another draw takes other stations, and the same draw the same.
  assert.notDeepEqual(chooseStations(model,{reach,count:8,apart:3,draw:1}),stations);
  assert.deepEqual(chooseStations(model,{reach,count:8,apart:3}),stations);
  // Refusals.
  assert.throws(()=>readChains(model,stations,{versions:21,reach}),/even number of versions/);
  // No chain of T versions joins two observers more than T gateways apart: the reader refuses and names the pair.
  assert.ok(Math.max(...first)>8);
  assert.throws(()=>readChains(model,stations,{versions:8,reach}),/No chain of 8 versions joins the stations \d+ and \d+\. A chain of T versions joins observers at most T gateways apart\./);
  assert.throws(()=>readChains(model,stations,{versions:20,reach:60}),/The journals around the centre are too short for chains within 92 gateways of it/);
  // A corner of the screen is its own centre, and a face another.
  assert.deepEqual([rulerSphere({level,corner:true}).centre,rulerSphere({level}).centre,rulerSphere({level,corner:true}).corner],[0,255,true]);
  assert.throws(()=>readChains(model,stations,{versions:48,reach}),/Chains of 48 versions within 59 gateways of the centre need journals of that length\. The journals there are certified through version 29\./);
  assert.throws(()=>chooseStations(model,{reach:6,count:40,apart:5}),/stations fit/);
  assert.throws(()=>rulerSphere({level:3}),/level 4 to 8/);assert.throws(()=>rulerSphere({level:9}),/level 4 to 8/);
}
// Charts of known shape. Points of a plane fit a chart with two directions exactly. Points of a cone with
// five sixths of a full turn, the surface around a five-sided face, do not.
{
  const points=Array.from({length:40},(_,k)=>[Math.cos(2.4*k)*(3+k%7),Math.sin(2.4*k)*(3+k%7)]),m=points.length;
  const plane=Float64Array.from({length:m*m},(_,k)=>{const [a,b]=[points[Math.floor(k/m)],points[k%m]];return (a[0]-b[0])**2+(a[1]-b[1])**2;});
  const flat=flatChart(plane,m);
  assert.ok(flat.misfit.mean<1e-9&&flat.misfit.worst<1e-8);near(flat.twoOfAll,1,1e-9);near(flat.shares[0]+flat.shares[1],1,1e-9);
  const polar=points.map(([x,y])=>[Math.sqrt(x*x+y*y),Math.atan2(y,x)]);
  const cone=Float64Array.from({length:m*m},(_,k)=>{
    const [a,b]=[polar[Math.floor(k/m)],polar[k%m]];let turn=Math.abs(a[1]-b[1]);if(turn>Math.PI)turn=2*Math.PI-turn;
    return a[0]*a[0]+b[0]*b[0]-2*a[0]*b[0]*Math.cos(5/6*turn);
  });
  assert.ok(flatChart(cone,m).misfit.mean>.02,'a cone is no flat surface');
  // A ruler whose range per unit of chart distance follows the sixth harmonic of the bearing with amplitude 0.04.
  const ranges=Float64Array.from({length:m*m},(_,k)=>{const [a,b]=[points[Math.floor(k/m)],points[k%m]];
    return Math.sqrt(plane[k])*(1+.04*Math.cos(6*Math.atan2(b[1]-a[1],b[0]-a[0])));});
  const harmonics=bearingHarmonics(flat.coordinates,ranges,m),sixth=harmonics.orders.find(h=>h.order===6);
  near(sixth.amplitude,.04,2e-3);assert.ok(sixth.chance<.01);
  for(const h of harmonics.orders)if(h.order!==6&&h.order!==12)assert.ok(h.amplitude<.01,'order '+h.order);
  assert.equal(harmonics.pairs,m*(m-1)/2);
  // Only even orders are harmonics of an unordered pair, and each order has a chance level of its own stream.
  assert.deepEqual(harmonics.orders.map(h=>h.order),[2,4,6,8,12]);
  assert.throws(()=>bearingHarmonics(flat.coordinates,ranges,m,{orders:[3]}),/even order/);
  assert.equal(bearingHarmonics(flat.coordinates,ranges,m,{orders:[6]}).orders[0].chance,sixth.chance);
  // The crest lies where the planted harmonic has it. The chart of classical scaling is turned and may be mirrored,
  // so the planted bearing is taken in the chart itself.
  const turned=Float64Array.from({length:m*m},(_,k)=>{const i=Math.floor(k/m),j=k%m,dx=flat.coordinates[0][j]-flat.coordinates[0][i],dy=flat.coordinates[1][j]-flat.coordinates[1][i];
    return Math.sqrt(dx*dx+dy*dy)*(1+.04*Math.cos(6*(Math.atan2(dy,dx)-.3)));});
  near(bearingHarmonics(flat.coordinates,turned,m).orders.find(h=>h.order===6).crest,.3*180/Math.PI,.05);
  // Points of a plane are a distance, to rounding.
  assert.ok(triangleExcess(plane,m).broken===0&&triangleExcess(plane,m).worst<1e-9);
  // With a round ruler no harmonic stands out.
  const round=bearingHarmonics(flat.coordinates,Float64Array.from(plane,Math.sqrt),m);
  for(const h of round.orders)assert.ok(h.amplitude<1e-9);
}
// The headless tool on Level 6: the registered sphere, the control with every gateway enrolled, and both around
// a corner of the screen.
const tool=fileURLToPath(new URL('rulers.mjs',import.meta.url)),run=(...args)=>spawnSync(process.execPath,[tool,...args],{encoding:'utf8',maxBuffer:1<<26});
const harmonic=(out,order)=>out.first_receipt_range_by_bearing_in_the_chain_chart.harmonics.find(h=>h.order===order);
{
  const common=['--level','6','--versions','200','--reach','25','--apart','6'],read=(...more)=>JSON.parse(run(...common,...more).stdout);
  const enrolled=read('--stations','48'),complete=read('--stations','48','--complete'),corner=read('--stations','48','--corner'),completeCorner=read('--stations','40','--complete','--corner');
  for(const out of [enrolled,complete,corner,completeCorner]){
    assert.deepEqual([out.schema,out.rule,out.level,out.owners,out.source.release,out.source.seed,out.source.native_kernel_sha256],
      ['ldc.record-rulers.v1','consultations',6,81920,'20261203-electric-seams-v1','2026120113','18e3153e4cdb4ee1e436a6807e6e43aa17cc34e5f7e7bee6fe30abab2518ebc1']);
    assert.deepEqual([out.read_chains.versions,out.read_chains.last_version_of_the_centre-out.read_chains.within_gateways_of_the_centre,out.read_chains.within_gateways_of_the_centre],
      [200,out.read_chains.journals_certified_through_version,124]);
    assert.ok(out.read_chains.greatest_weight_crossing_the_rim>0&&out.read_chains.greatest_weight_crossing_the_rim<1e-12);
    assert.equal(out.stations.observers.length,out.stations.count);assert.equal(out.stations.observers[0],out.centre);
    assert.ok(out.stations.nearest_pair_in_gateways>=6&&out.stations.farthest_pair_in_gateways<=200);
    near(out.stations.farthest_pair_as_a_share_of_the_chain_length,out.stations.farthest_pair_in_gateways/200,1e-4);
    assert.deepEqual(out.first_receipt_range_by_bearing_in_the_chain_chart.harmonics.map(h=>h.order),[2,4,6,8,12]);
    // First receipts are a distance on every sphere.
    assert.deepEqual([out.flat_chart_with_two_directions.first_receipt.share_of_pairs_longer_than_a_detour_by_more_than_one_percent,out.flat_chart_with_two_directions.first_receipt.greatest_excess_over_a_detour],[0,0]);
    assert.match(out.reading,/no independent measurement.*belongs to its chain length.*two ranges to each station and no bearing.*no reading of the dimension of space.*no bearing in space.*identifies no signal and reads no limiting speed/);
  }
  assert.deepEqual([enrolled.centre,corner.centre,enrolled.stations.around,corner.stations.around],[4095,0,'the middle of a large face of the screen','a corner of the screen, where five observers close a ring']);
  assert.match(enrolled.source.preparation,/Only the gateway offers enter/);assert.match(complete.source.preparation,/^Control: every gateway of the screen enrolled/);
  // Pinned readings: mean, median, root mean square and worst misfit and the least direction of each chart,
  // the gateways per unit of chart distance and the sixth harmonic.
  const pin=(out,first,chain,ratio,sixth,last)=>{
    const c=out.flat_chart_with_two_directions,row=x=>[x.mean_relative_misfit,x.median_relative_misfit,x.root_mean_square_misfit,x.worst_misfit,x.least_direction];
    row(c.first_receipt).forEach((x,k)=>near(x,first[k],2e-6*Math.max(1,Math.abs(first[k])/.01)));row(c.read_chains).forEach((x,k)=>near(x,chain[k],2e-6*Math.max(1,Math.abs(chain[k])/.01)));
    near(out.first_receipt_range_by_bearing_in_the_chain_chart.gateways_per_unit_of_chart_distance,ratio,2e-4);near(harmonic(out,6).amplitude,sixth,2e-4);
    assert.equal(out.read_chains.last_version_of_the_centre,last);
  };
  const c=x=>x.flat_chart_with_two_directions,layout=x=>x.diagnostic_against_the_layout_of_the_screen;
  pin(enrolled,[0.0535202,0.0327601,0.0862612,0.566245,-0.0292069],[0.0476392,0.0306074,0.0703153,0.464579,-0.0122898],10.283,.01247,352);
  pin(complete,[0.0424478,0.0374234,0.0522967,0.182596,-0.0560854],[0.00208639,0.00164484,0.00279803,0.0116892,-0.000938196],11.0129,.05721,341);
  assert.deepEqual([enrolled.stations.count,enrolled.stations.farthest_pair_in_gateways,complete.stations.count,complete.stations.farthest_pair_in_gateways],[48,49,48,50]);
  // The control with every gateway enrolled. Read chains fit a flat chart to a fifth of a percent and are a
  // distance to within one percent. Counting gateways on a lattice of triangles gives the sixth and twelfth
  // harmonics 2/35 and 2/143 and 4/π gateways per straight step, with one unit of chain range √(3T/8) steps.
  assert.ok(c(complete).read_chains.mean_relative_misfit<.0025&&c(complete).read_chains.two_directions_of_all_directions>.997&&c(complete).first_receipt.mean_relative_misfit>.04);
  assert.equal(c(complete).read_chains.share_of_pairs_longer_than_a_detour_by_more_than_one_percent,0);
  near(harmonic(complete,6).amplitude,2/35,3e-4);near(harmonic(complete,12).amplitude,2/143,2e-3);
  near(complete.first_receipt_range_by_bearing_in_the_chain_chart.gateways_per_unit_of_chart_distance,4/Math.PI*Math.sqrt(3*200/8),.03);
  assert.ok(harmonic(complete,6).amplitude>10*harmonic(complete,6).with_bearings_drawn_at_random_95th_percentile);
  for(const order of [2,4,8])assert.ok(harmonic(complete,order).amplitude<harmonic(complete,order).with_bearings_drawn_at_random_95th_percentile,'order '+order);
  // Against the layout of the screen the crest of the sixth harmonic lies along the gateways, and read chains carry none.
  assert.ok(Math.abs(layout(complete).sixth_harmonic_of_first_receipts.crest_from_the_gateway_bearing_in_degrees)<1);
  near(layout(complete).sixth_harmonic_of_first_receipts.amplitude,2/35,6e-4);assert.ok(layout(complete).sixth_harmonic_of_read_chains.amplitude<.001);
  // The chain range belongs to its chain length: the same stations, up to 50 gateways apart, at three lengths.
  const short=[60,120].map(T=>JSON.parse(run('--level','6','--versions',String(T),'--reach','25','--apart','6','--stations','48','--complete').stdout));
  assert.deepEqual(short.map(out=>out.stations.observers),[complete.stations.observers,complete.stations.observers]);
  near(c(short[0]).read_chains.mean_relative_misfit,.0313,5e-4);near(c(short[1]).read_chains.mean_relative_misfit,.00600,5e-5);
  assert.ok(c(short[0]).read_chains.mean_relative_misfit>5*c(short[1]).read_chains.mean_relative_misfit&&c(short[1]).read_chains.mean_relative_misfit>2.5*c(complete).read_chains.mean_relative_misfit);
  // Around a corner no flat chart exists. On the control the mean misfit and the least direction show it.
  near(c(completeCorner).read_chains.mean_relative_misfit,.0379,5e-4);near(c(completeCorner).read_chains.least_direction,-.0392,5e-4);
  assert.ok(c(completeCorner).read_chains.mean_relative_misfit>15*c(complete).read_chains.mean_relative_misfit&&harmonic(completeCorner,6).amplitude<.01);
  // On the registered sphere the mean misfit does not tell the corner from the face, and the least direction does.
  near(c(corner).read_chains.mean_relative_misfit,.0453751,2e-6);near(c(corner).read_chains.least_direction,-.029917,2e-6);
  assert.ok(Math.abs(c(corner).read_chains.mean_relative_misfit-c(enrolled).read_chains.mean_relative_misfit)<.005);
  assert.ok(c(corner).read_chains.least_direction<-.02&&c(enrolled).read_chains.least_direction>-.015);
  // The registered sphere: both rulers miss a flat chart by about five percent on these stations, the chain
  // ruler by less, and the chain range is no distance for a sixth of the pairs.
  const e=c(enrolled);
  assert.ok(e.read_chains.mean_relative_misfit<e.first_receipt.mean_relative_misfit&&e.first_receipt.mean_relative_misfit<.06);
  assert.ok(e.read_chains.two_directions_of_all_directions>e.first_receipt.two_directions_of_all_directions);
  near(e.read_chains.share_of_pairs_longer_than_a_detour_by_more_than_one_percent,.1649,2e-4);near(e.read_chains.greatest_excess_over_a_detour,.1066,2e-4);
  near(e.read_chains.share_of_pairs_missing_by_more_than_a_tenth,.1197,2e-4);
  // Refusals of the tool.
  assert.equal(run('--help').status,0);
  for(const [args,message] of [[['--versions','800'],/certified through version 456/],[['--versions','421'],/even number of versions/],[['--level','3'],/level 4 to 8/],[['--level','9'],/level 4 to 8/],
    [['--level','x'],/whole number/],[['--stations','3'],/at least 4/],[['--stations','90'],/stations fit/],[['--output','/nonexistent/x.json'],/Cannot write/],
    [['--versions','40'],/The farthest stations are 88 gateways apart, and no chain of 40 versions joins them\. Use chains of at least 88 versions\./],
    [['--level','4'],/The journals around the centre are too short for chains within 189 gateways of it/]]){
    const r=run(...args);assert.equal(r.status,2,args.join(' '));assert.match(r.stderr,message);assert.equal(r.stdout,'');
  }
  // The defaults run on the registered sphere and on both controls.
  for(const more of [['--complete'],['--corner']])assert.equal(run('--level','7','--versions','100','--reach','20','--apart','8','--stations','12',...more).status,0);
}
if(deep){
  // Level 8, chains of 1,000 versions: the sixth harmonic of the registered sphere stands far above the level of
  // random bearings and lies along the gateways of the screen, as on the control.
  const common=['--level','8','--versions','1000','--reach','90','--apart','14'];
  const enrolled=JSON.parse(run(...common,'--stations','90').stdout),complete=JSON.parse(run(...common,'--stations','70','--complete').stdout);
  const c=x=>x.flat_chart_with_two_directions,layout=x=>x.diagnostic_against_the_layout_of_the_screen;
  assert.ok(harmonic(enrolled,6).amplitude>5*harmonic(enrolled,6).with_bearings_drawn_at_random_95th_percentile);
  assert.ok(harmonic(complete,6).amplitude>2*harmonic(enrolled,6).amplitude);
  assert.ok(c(complete).read_chains.mean_relative_misfit<.002);
  assert.ok(c(enrolled).read_chains.mean_relative_misfit<c(enrolled).first_receipt.mean_relative_misfit);
  assert.ok(Math.abs(layout(enrolled).sixth_harmonic_of_first_receipts.crest_from_the_gateway_bearing_in_degrees)<5&&Math.abs(layout(complete).sixth_harmonic_of_first_receipts.crest_from_the_gateway_bearing_in_degrees)<1);
  assert.ok(layout(enrolled).sixth_harmonic_of_read_chains.amplitude<layout(enrolled).sixth_harmonic_of_read_chains.with_bearings_drawn_at_random_95th_percentile);
  assert.ok(Math.abs(layout(enrolled).sixth_harmonic_of_first_receipts.crest_from_the_gateway_bearing_in_degrees)<1,'the crest lies along the gateways');
  assert.ok(harmonic(enrolled,2).amplitude>1.5*harmonic(enrolled,2).with_bearings_drawn_at_random_95th_percentile&&harmonic(enrolled,2).amplitude<.01);
  near(c(enrolled).read_chains.share_of_pairs_longer_than_a_detour_by_more_than_one_percent,.0422,2e-4);near(c(enrolled).read_chains.least_direction,-.0036,2e-4);
  console.log('deep: Level 8 sixth harmonic '+harmonic(enrolled,6).amplitude+' on the registered sphere and '+harmonic(complete,6).amplitude+' with every gateway enrolled; misfits '+
    JSON.stringify([c(enrolled).first_receipt.mean_relative_misfit,c(enrolled).read_chains.mean_relative_misfit,c(complete).read_chains.mean_relative_misfit]));
}
console.log('Verified the rulers from records: exact chain weights, the engine’s links, first receipts, charts of known shape, the control with every gateway enrolled and the corner of the screen.');
