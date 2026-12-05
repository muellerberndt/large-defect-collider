// Consensus on a complete sphere, checked against a literal replay of the journal rule, the engine's canonical
// order, the sphere study, a second solver for the scaling, and the geometry of the charts.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {consensusSphere,consensusPatch,consensusGrowth,extremeDirections,separationSpectrum,directionsFromSeparations,charts,shuffled,scoreChart,placelessFloor,
  scoreChartOnOrder,closedSphereObstruction,spherePoint,boosted,flatChart,scoreFlatChart,flatChartsCompared} from '../docs/LSS/consensus-sphere.js';
import {wiringFromPorts,canonicalSet,causalSet,scopeEvents,orderStatistics} from '../docs/LSS/causal-set.js';
import {nativeRegion,settle} from '../docs/LSS/native-settlement.js';

const deep=process.argv.includes('--deep'),near=(a,b,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<=tolerance,a+' is not '+b);
const study=JSON.parse(readFileSync(new URL('../docs/LSS/data/causal/sphere-study.json',import.meta.url))).levels;
// Pinned readings. counts: observers, records, greatest separation, the version from which every pair shares an
// origin, the version from which every observer holds every origin, records in every history at closure.
// A chart row: pairs of records keeping their order, first receipts predicted exactly, within one version, the
// widest error and the summed error in versions. The row without places starts with its one first receipt.
// An own chart: observer, records inside, pairs inside, pairs inside keeping their order, pairs kept with the
// other records at its edge.
const pins={
  1:{counts:[80,978,13,7,13,90],floor:[6,389001,414,1218,7,6720],shuffled:[354668,270,848,13,10647],sphere:[430672,394,1660,4,4673],screen:[421702,234,1337,7,5358],
    still:[443783,927,2820,5,2616],own:[[0,814,330891,300213,425244],[52,813,330078,297857,425569]],both:210276,
    chords:[.356178,.329506,.291124,.0694224,-.0578388],raw:[.425259,.380976,.335795,.064515,-.112252],
    patch:[8,86,20,16],patchChords:[.477349,.210651,.135795,.0700667,-.0166989],patchRaw:[.625525,.212938,.126714,.0455319,-.0357025],
    four:[[0,30,52,78],[11,11],[6,5,6,5],200,122],credited:.90193259,ordered:[159908,151223]},
  2:{counts:[317,7852,28,14,28,496],floor:[13,25284381,3301,9861,15,217961],shuffled:[23015930,2236,6628,28,346889],sphere:[28512433,3795,13967,8,126887],
    screen:[28088842,2981,11311,12,142587],still:[29277121,10917,32119,9,64783],own:[[0,6585,21677820,20183915,28193278],[161,6647,22087981,20547023,28195062]],both:14501805,
    chords:[.363038,.331381,.293955,.0359359,-.0309194],raw:[.432319,.389419,.3435,.0439378,-.0770789],
    patch:[16,344,40,32],patchChords:[.412305,.352238,.0814608,.0669836,-.0115093],patchRaw:[.531458,.425331,.0384437,.0274352,-.0279377],
    four:[[0,154,161,114],[24,24],[13,11,17,12],1058,723],credited:.91131413,ordered:[9438322,8507580]},
  3:{counts:[1278,59796,50,25,50,1928],floor:[24,1472319162,28012,83889,26,6797996],shuffled:[1346308960,20534,61622,50,9960811],sphere:[1725736434,102705,322289,10,1745251],
    screen:[1714637281,80825,270223,18,1965463],still:[1711984987,141159,384448,17,2116488],
    ...(deep?{own:[[0,49696,1234821360,1195815882,1694660449],[768,49820,1240991290,1201591969,1696095257]],both:789017950}:{}),
    chords:[.330982,.323959,.319708,.0206805,-.0186403],raw:[.40453,.396658,.390233,.0307149,-.0699162],
    patch:[31,1319,73,62],patchChords:[.402849,.351505,.0756799,.0707449,-.00890805],patchRaw:[.514397,.437789,.0282303,.0268433,-.0184979],
    four:[[0,1130,768,378],[48,46],[25,23,25,23],4234,2308]},
  ...(deep?{4:{counts:[5113,463147,99,50,99,8259],floor:[47,88241524904,225835,677278,52,214436698],shuffled:[80763952472,168240,504497,98,313171898],
    sphere:[104225825824,962471,3066939,17,48344420],screen:[104024622731,858082,2773862,24,50207561],still:[103364876923,1618238,4525859,35,61515230],
    chords:[.335238,.332373,.329203,.0113424,-.0139199],raw:[.407268,.403643,.40105,.0296518,-.0695138],
    patch:[61,5241,145,122],patchChords:[.396239,.381435,.0703133,.0680624,-.00794837],patchRaw:[.50318,.477132,.0223841,.0192803,-.0216954],
    four:[[0,1790,2560,4860],[95,89],[42,53,44,53],16580,9318]}}:{})};
const row=s=>[s.kept,s.exact,s.within_one,s.widest_error,s.total_error],shares=s=>[...s.leading,s.least];
const close=(found,pinned,tolerance=2e-6)=>found.forEach((x,k)=>near(x,pinned[k],tolerance*Math.max(1,Math.abs(pinned[k])/1e-2)));

// The journal rule, executed literally: at each version an observer joins its catalogue with the catalogues its
// enrolled neighbours held one version before. Returns, for every observer, the version at which each origin
// first entered its catalogue and its last productive version.
function journal(ports){
  const n=ports.length,words=Math.ceil(n/32);
  let held=Array.from({length:n},(_,a)=>{const set=new Uint32Array(words);set[a>>5]|=1<<(a&31);return set;});
  const first=Array.from({length:n},(_,a)=>{const f=new Int16Array(n).fill(-1);f[a]=0;return f;}),last=new Int16Array(n);
  for(let version=1;;version++){
    const next=held.map(set=>set.slice());let grew=false;
    for(let a=0;a<n;a++)for(const [,peer] of ports[a])for(let w=0;w<words;w++)next[a][w]|=held[peer][w];
    for(let a=0;a<n;a++)for(let w=0;w<words;w++){
      let fresh=(next[a][w]&~held[a][w])>>>0;
      while(fresh){const bit=31-Math.clz32(fresh);fresh=(fresh&~(1<<bit))>>>0;first[a][32*w+bit]=version;last[a]=version;grew=true;}
    }
    if(!grew)return {first,last};
    held=next;
  }
}
// The symmetric matrix that the scaling turns onto its axes, and a plain Jacobi solver for it.
function centred(model,squared){
  const {observers:m,separation}=model,b=Array.from({length:m},(_,i)=>Float64Array.from({length:m},(_,j)=>squared(separation[i*m+j])));
  const rows=b.map(r=>r.reduce((x,y)=>x+y)/m),all=rows.reduce((x,y)=>x+y)/m;
  for(let i=0;i<m;i++)for(let j=0;j<m;j++)b[i][j]=-(b[i][j]-rows[i]-rows[j]+all)/2;
  return b;
}
function axes(b){
  const n=b.length,t=b.map(r=>Float64Array.from(r));
  for(let sweep=0;sweep<60;sweep++){
    let off=0;
    for(let p=0;p<n;p++)for(let q=p+1;q<n;q++){
      const x=t[p][q];off+=x*x;if(Math.abs(x)<1e-300)continue;
      const theta=.5*Math.atan2(2*x,t[p][p]-t[q][q]),c=Math.cos(theta),s=Math.sin(theta);
      for(let k=0;k<n;k++){const u=t[k][p],v=t[k][q];t[k][p]=c*u+s*v;t[k][q]=-s*u+c*v;}
      for(let k=0;k<n;k++){const u=t[p][k],v=t[q][k];t[p][k]=c*u+s*v;t[q][k]=-s*u+c*v;}
    }
    if(off<1e-24)break;
  }
  return t.map((r,i)=>r[i]).sort((x,y)=>y-x);
}

for(const [name,pin] of Object.entries(pins)){
  const level=Number(name),model=consensusSphere({level}),m=model.observers,{separation,last}=model,d=(a,b)=>separation[a*m+b];
  const growth=consensusGrowth(model),pairs=m*(m-1)/2;
  assert.deepEqual([m,model.records,model.antipodal,growth.find(r=>r.pairs_of_observers_sharing_an_origin===pairs).version,
    growth.find(r=>r.observers_holding_every_origin===m).version,growth.at(-1).records_in_every_history],pin.counts,'level '+level);
  near(model.gatewaysPerRadian,(pin.counts[2]+1)/Math.PI,1e-12);
  // Separations: zero to itself, the same from both ends, never longer than a detour, and the last productive
  // version of an observer is its greatest separation. Observer 0's is that of the sphere study.
  for(let a=0;a<m;a++){
    assert.equal(d(a,a),0);let far=0;
    for(let b=0;b<m;b++){assert.equal(d(a,b),d(b,a));assert.ok(a===b||d(a,b)>0);far=Math.max(far,d(a,b));}
    assert.equal(last[a],far);
  }
  for(let k=0;k<2000;k++){const a=k*7%m,b=k*13%m,c=k*29%m;assert.ok(d(a,b)<=d(a,c)+d(c,b));}
  assert.equal(model.keys[0],0);assert.equal(last[0],study[level-1].observer_0.last_productive_version);
  assert.equal(m,study[level-1].observer_0.origins_in_its_component);
  // Agreement: nothing shared at version 0, everything at closure, and never less from one version to the next.
  assert.deepEqual([growth[0].pairs_of_observers_sharing_an_origin,growth[0].observers_holding_every_origin,growth[0].records_in_every_history,growth[0].records_in_the_joint_history],[0,0,0,m]);
  assert.deepEqual([growth.at(-1).pairs_of_observers_sharing_an_origin,growth.at(-1).observers_holding_every_origin,growth.at(-1).records_in_the_joint_history],[pairs,m,model.records]);
  for(let k=1;k<growth.length;k++)for(const key of Object.keys(growth[0]))assert.ok(growth[k][key]>=growth[k-1][key],key);
  assert.equal(growth.length,model.antipodal+1);

  // The shape of the separations, on the sphere and on the patch control.
  const spectrum=separationSpectrum(model);
  close(shares(spectrum.chords),pin.chords);close(shares(spectrum.separations),pin.raw);
  assert.ok(spectrum.chords.settled_to<1e-8&&spectrum.separations.settled_to<1e-8,'the scaling settles');
  if(level<=3||deep){
    const patch=consensusPatch({radius:pin.patch[0]}),smaller=level>1?consensusPatch({radius:pin.patch[0]-1}):null,flat=separationSpectrum(patch);
    assert.deepEqual([patch.observers,patch.openOwners,patch.antipodal,patch.centre,patch.closed],[...pin.patch.slice(1),1597151118,false]);
    // The control is the smallest patch with at least as many observers.
    assert.ok(patch.observers>=m&&(!smaller||smaller.observers<m));
    close(shares(flat.chords),pin.patchChords);close(shares(flat.separations),pin.patchRaw);
    if(level>1)assert.ok(spectrum.chords.leading[2]>.29&&flat.chords.leading[2]<.09,'three directions on the closed sphere, two on the patch');
  }
  assert.equal(model.closed,true);

  // The charts. Each place is a unit direction.
  const places=directionsFromSeparations(model),floor=placelessFloor(model);
  for(const p of places)near(Math.sqrt(p[0]*p[0]+p[1]*p[1]+p[2]*p[2]),1,1e-12);
  const scored={floor,shuffled:scoreChart(model,charts.sphere(model,shuffled(places))),sphere:scoreChart(model,charts.sphere(model,places)),
    screen:scoreChart(model,charts.sphere(model,model.screen)),still:scoreChart(model,charts.staticSphere(model,places))};
  for(const [key,score] of Object.entries(scored)){
    const found=key==='floor'?[score.threshold,...row(score)]:row(score),pinned=pin[key];
    assert.deepEqual(found,pinned,'level '+level+' '+key);
    assert.deepEqual([score.pairs,score.observer_pairs],[model.records*(model.records-1)/2,pairs]);
    near(score.mean_error,score.total_error/pairs,1e-12);near(score.fraction,score.kept/score.pairs,1e-15);
  }
  // No chart without places does better than the floor, and the charts with places beat it.
  for(let threshold=1;threshold<=model.antipodal+1;threshold++)assert.ok(scoreChart(model,charts.placeless(threshold)).kept<=floor.kept);
  assert.ok(scored.shuffled.kept<floor.kept&&floor.kept<Math.min(scored.sphere.kept,scored.still.kept,scored.screen.kept));
  // Four observers that no chart with one place each and the version as chart time can hold.
  if(pin.four){
    const four=closedSphereObstruction(model),[a,b,c,e]=four.observers.map(key=>model.keys.indexOf(key));
    assert.deepEqual([four.observers,four.diagonals,four.sides,four.squares_of_the_diagonals_less_one,four.squares_of_the_sides,four.excluded],[...pin.four,true]);
    assert.deepEqual([[d(a,c),d(b,e)],[d(a,b),d(b,c),d(c,e),d(e,a)]],[four.diagonals,four.sides]);
    assert.equal((d(a,c)-1)**2+(d(b,e)-1)**2,four.squares_of_the_diagonals_less_one);
    assert.equal(four.sides.reduce((sum,x)=>sum+x*x,0),four.squares_of_the_sides);
    // The sphere of one size is such a chart, so it misses the first receipt of at least one of these pairs.
    const still=charts.staticSphere(model,places);
    assert.ok([[a,b],[b,c],[c,e],[e,a],[a,c],[b,e]].some(([x,y])=>still(Math.min(x,y),Math.max(x,y))!==d(x,y)));
  }
  if(level>3)continue;

  // The same enrolled gateways from the settlement replay, and the journal rule executed on them.
  const region=nativeRegion({level}),rows=settle(region),n=region.owners;
  const ports=Array.from({length:n},(_,a)=>[0,1,2].filter(s=>rows.offered[a]>>s&1&&rows.offered[region.peers[3*a+s]]>>region.back[3*a+s]&1).map(s=>[s,region.peers[3*a+s]]));
  {
    const replay=journal(ports);let reached=0;
    for(let a=0;a<m;a++){
      const key=model.keys[a];
      // Each observer first holds the other's home record at the same version of its own journal.
      for(let b=0;b<m;b++){assert.equal(replay.first[key][model.keys[b]],d(a,b));assert.equal(replay.first[model.keys[b]][key],d(a,b));}
      assert.equal(replay.last[key],last[a]);
      reached+=replay.first[key].reduce((count,x)=>count+(x>=0),0);
    }
    // An observer holds no origin from outside its component.
    assert.equal(reached,m*m);
  }
  // Own charts: the observer rests at the centre, and inside, the chart orders the records as the sphere chart does.
  if(pin.own){
    let far=0;for(let b=1;b<m;b++)if(d(0,b)>d(0,far))far=b;
    const own=[0,far].map(pole=>flatChart(model,places,{pole})),threshold=charts.sphere(model,places);
    own.forEach((chart,k)=>{
      const score=scoreFlatChart(model,chart),pole=[0,far][k];
      assert.deepEqual([model.keys[pole],chart.inside,score.pairs_inside,score.kept_inside,score.kept],pin.own[k],'own chart '+k);
      assert.equal(chart.inside,chart.within.reduce((x,y)=>x+y,0));
      let at=0;
      for(let a=0;a<m;a++)for(let u=0;u<=last[a];u++,at++)if(a===pole){
        assert.equal(chart.within[at],1,'an observer’s own records lie inside its chart');
        assert.ok(Math.abs(chart.points[3*at+1])<1e-7&&Math.abs(chart.points[3*at+2])<1e-7,'the observer rests at the centre');
        if(u)assert.ok(chart.points[3*at]>chart.points[3*at-3],'its chart time rises with its version');
      }
      if(level>2)return;
      const owner=[],version=[];for(let a=0;a<m;a++)for(let u=0;u<=last[a];u++){owner.push(a);version.push(u);}
      for(let i=0;i<model.records;i++)if(chart.within[i])for(let j=i+1;j<model.records;j++)if(chart.within[j]){
        const dt=chart.points[3*j]-chart.points[3*i],dx=chart.points[3*j+1]-chart.points[3*i+1],dy=chart.points[3*j+2]-chart.points[3*i+2],cone=dt*dt>=dx*dx+dy*dy;
        const difference=version[j]-version[i],ordered=owner[i]===owner[j]||Math.abs(difference)>=threshold(Math.min(owner[i],owner[j]),Math.max(owner[i],owner[j]));
        assert.equal(cone,ordered,'records '+i+' and '+j);
        if(cone)assert.equal(dt>0,difference>0);
      }
    });
    const compared=flatChartsCompared(model,own[0],own[1]);
    assert.deepEqual([compared.pairs_inside_both,compared.ordered_alike],[pin.both,pin.both],'two observers’ own charts order every pair inside both alike');
    // A record outside a chart's diamond is put at its edge and flagged.
    assert.ok(own[0].inside<model.records&&own[0].within.includes(0));
    if(level===1){
      // A chart read backwards in time loses the pairs that the records order, and a chart with one record
      // moved far into its future no longer orders every pair as the other observer's chart does.
      const backwards={points:own[0].points.map((x,k)=>k%3?x:-x),within:own[0].within},forwards=scoreFlatChart(model,own[0]);
      assert.ok(scoreFlatChart(model,backwards).kept_inside<forwards.kept_inside-50000);
      const moved={points:Float64Array.from(own[1].points),within:own[1].within},at=own[0].within.findIndex((x,i)=>x&&own[1].within[i]);
      moved.points[3*at]+=1e6;
      const changed=flatChartsCompared(model,own[0],moved);
      assert.ok(changed.pairs_inside_both===pin.both&&changed.ordered_alike<pin.both);
    }
  }
  if(level>2)continue;

  // The scaling against a plain Jacobi solver of the whole matrix: the four greatest values and the least.
  {
    const kappa=model.gatewaysPerRadian,chord=x=>{const c=2*Math.sin(x/(2*kappa));return c*c;};
    for(const squared of [chord,x=>x*x]){
      const found=extremeDirections(model,squared),all=axes(centred(model,squared)),trace=all.reduce((x,y)=>x+y);
      near(found.trace,trace,1e-9*trace);
      [0,1,2,3].forEach(k=>near(found.values[k],all[k],1e-7*trace));near(found.values.at(-1),all.at(-1),1e-7*trace);
      // The third direction and the fourth are no rounding of one another, and the remainder nearly cancels.
      const positive=all.slice(3).filter(x=>x>0).reduce((x,y)=>x+y,0)/trace,negative=all.filter(x=>x<0).reduce((x,y)=>x+y,0)/trace;
      if(squared===chord)assert.ok(positive>.3&&negative<-.28,'shares of the trace are no fractions of a whole');
    }
  }
  // The engine's canonical order of the same sphere. Under all consultations it is the closed form used here,
  // on every pair of records. Under credited reports it is a part of it.
  const wiring=wiringFromPorts({ports}),index=new Map(model.keys.map((key,i)=>[key,i])),threshold=charts.sphere(model,places);
  for(const [rule,ordered] of [['consultations',pin.ordered[0]],['credited',pin.ordered[1]]]){
    const set=canonicalSet(wiring,{rule}),members=[];
    for(let x=0;x<set.size;x++)if(index.has(set.offsetOf(x)))members.push(x);
    assert.equal(members.length,model.records);
    const closed=orderStatistics(set,Int32Array.from(members)),events=members.map(x=>[index.get(set.offsetOf(x)),set.version[x]]);
    let count=0,outside=0;
    for(let i=0;i<events.length;i++)for(let j=i+1;j<events.length;j++){
      const [a,u]=events[i],[b,v]=events[j],difference=v-u,below=difference>0?closed.related(i,j):false;
      assert.ok(difference>=0,'records are listed by version');
      const form=difference>0&&difference>=d(a,b);
      if(below)count++;
      if(below&&!form)outside++;
      if(rule==='consultations')assert.equal(below,form,'records '+i+' and '+j);
    }
    assert.deepEqual([count,outside],[ordered,0],rule);
    // The closed-form score equals the score on the engine's explicit order.
    const explicit=scoreChartOnOrder(model,threshold,events,(i,j)=>closed.related(i,j));
    if(rule==='consultations')assert.deepEqual([explicit.pairs,explicit.kept],[scored.sphere.pairs,scored.sphere.kept]);
    else near(explicit.fraction,pin.credited,2e-8);
  }
  if(level>1)continue;

  // Pairs sharing an origin, counted from the catalogues themselves: an origin within reach of both.
  for(const k of [0,3,7,13]){
    let sharing=0;
    for(let a=0;a<m;a++)for(let b=a+1;b<m;b++){
      let common=false;
      for(let o=0;o<m&&!common;o++)common=d(a,o)<=Math.min(k,last[a])&&d(b,o)<=Math.min(k,last[b]);
      sharing+=common;
    }
    assert.equal(sharing,growth[k].pairs_of_observers_sharing_an_origin,'version '+k);
  }
  // Records in every history, counted from the engine's own histories of all 80 observers. Any two histories
  // carry the same order on the records they share, because each is a past-closed part of the canonical order.
  for(const k of [5,13]){
    let common=null;
    for(let a=0;a<m;a++){
      const set=causalSet(wiring,model.keys[a],{tip:Math.min(k,last[a]),rule:'consultations'}),mine=new Set(Array.from(scopeEvents(set,{scope:'past'}),x=>set.offsetOf(x)+'/'+set.version[x]));
      for(const text of mine){const [key,version]=text.split('/').map(Number);assert.ok(Math.min(k,last[a])-version>=d(a,index.get(key)),'a history holds what has been read into its tip');}
      common=common?new Set([...common].filter(x=>mine.has(x))):mine;
    }
    assert.equal(common.size,growth[k].records_in_every_history,'version '+k);
  }
  // The sphere chart as points of flat spacetime with three directions of space. Every record lies on one
  // surface, a record lies in the cone of another exactly when the version difference reaches the chart's
  // first receipt, and the chart time is a function of the version and no multiple of it.
  const points=[];
  for(let a=0;a<m;a++)for(let u=0;u<=last[a];u++)points.push([a,u,spherePoint(model,places[a],u)]);
  const interval=(p,q)=>(q[0]-p[0])**2-(q[1]-p[1])**2-(q[2]-p[2])**2-(q[3]-p[3])**2;
  for(const [,,p] of points)near(p[1]*p[1]+p[2]*p[2]+p[3]*p[3]-p[0]*p[0],1,1e-9);
  {
    const steps=[0,1,2,3,4,5,6].map(u=>spherePoint(model,places[0],u+1)[0]-spherePoint(model,places[0],u)[0]);
    assert.ok(steps[0]>1.5*steps[5]&&steps.every(x=>x>0),'equal steps of version are unequal steps of chart time');
  }
  const order=(set,i,j)=>{const x=interval(set[i][2],set[j][2]);return x>1e-9?(set[j][2][0]>set[i][2][0]?1:-1):x<-1e-9?0:null;};
  for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
    const [a,u]=points[i],[b,v]=points[j];if(a===b)continue;
    const found=order(points,i,j);if(found===null)continue;
    assert.equal(found!==0,Math.abs(v-u)>=threshold(a,b),'records '+i+' and '+j);
    if(found)assert.equal(found>0,v>u);
  }
  // Lorentz boosts of the chart. Each keeps the order of every pair of records and leaves the records on the
  // surface. It gives the records of one version different chart times.
  for(const [rapidity,axis] of [[.7,places[0]],[-1.1,[.6,0,.8]]]){
    const moved=points.map(([a,u,p])=>[a,u,boosted(p,rapidity,axis)]);
    for(const [,,p] of moved)near((p[1]*p[1]+p[2]*p[2]+p[3]*p[3]-p[0]*p[0])/(1+p[0]*p[0]),1/(1+p[0]*p[0]),1e-9);
    let compared=0;
    for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
      const before=order(points,i,j),after=order(moved,i,j);if(before===null||after===null)continue;
      assert.equal(after,before,'a boost keeps the order of records '+i+' and '+j);compared++;
    }
    assert.equal(compared,model.records*(model.records-1)/2,'no pair lies on the cone');
    const times=version=>new Set(moved.filter(([,u])=>u===version).map(([,,p])=>p[0].toFixed(9))),still=version=>new Set(points.filter(([,u])=>u===version).map(([,,p])=>p[0].toFixed(9)));
    assert.equal(still(5).size,1);assert.ok(times(5).size>60,'a boost gives the records of one version different chart times');
  }
}
// The headless tool prints the same readings and refuses what it cannot read.
{
  const tool=fileURLToPath(new URL('consensus.mjs',import.meta.url)),run=(...args)=>spawnSync(process.execPath,[tool,...args],{encoding:'utf8',maxBuffer:1<<26});
  const out=JSON.parse(run('--levels','1-2','--growth').stdout);
  assert.deepEqual([out.schema,out.rule,out.source.release,out.source.seed,out.source.native_kernel_sha256,out.levels.length],
    ['ldc.consensus-sphere.v1','consultations','20261203-electric-seams-v1','2026120113','18e3153e4cdb4ee1e436a6807e6e43aa17cc34e5f7e7bee6fe30abab2518ebc1',2]);
  for(const entry of out.levels){
    const pin=pins[entry.level],a=entry.agreement,c=entry.charts,pairs=pin.counts[0]*(pin.counts[0]-1)/2,records=pin.counts[1]*(pin.counts[1]-1)/2;
    assert.deepEqual([entry.observers,entry.records,entry.greatest_separation,a.every_pair_shares_an_origin_from_version,a.every_observer_holds_every_origin_from_version,
      a.records_in_every_history_at_closure],pin.counts);
    assert.deepEqual([entry.owners,a.pairs_of_observers,a.records_in_the_joint_history_at_closure,a.each_observer_at_its_own_version.length],[20*4**entry.level,pairs,pin.counts[1],pin.counts[2]+1]);
    near(c.gateways_per_radian,(pin.counts[2]+1)/Math.PI,1e-4);
    const printed=s=>[s.order.pairs_keeping_their_order,s.first_receipts.predicted_exactly,s.first_receipts.predicted_within_one_version,s.first_receipts.widest_error_in_versions];
    for(const [key,score] of [['sphere',c.sphere_in_three_directions],['still',c.sphere_of_one_size_with_the_version_as_chart_time],['floor',c.controls.no_places],
      ['shuffled',c.controls.places_handed_to_other_observers],['screen',c.controls.places_from_the_layout_of_the_screen]]){
      const pinned=key==='floor'?pin.floor.slice(1):pin[key];
      assert.deepEqual(printed(score),pinned.slice(0,4),'tool '+key);
      near(score.first_receipts.mean_error_in_versions,pinned[4]/pairs,1e-5*pinned[4]/pairs);near(score.order.fraction,pinned[0]/records,1e-8);
      assert.deepEqual([score.first_receipts.pairs_of_observers,score.order.pairs_of_records],[pairs,records]);
    }
    assert.equal(c.controls.no_places.one_first_receipt_for_every_pair_in_versions,pin.floor[0]);
    c.own_charts_in_two_directions.forEach((own,k)=>{
      assert.deepEqual([own.observer,own.records_inside,own.pairs_of_records_inside,own.pairs_inside_keeping_their_order,own.with_the_other_records_at_its_edge.pairs_keeping_their_order],pin.own[k]);
      near(own.fraction_inside,pin.own[k][3]/pin.own[k][2],1e-8);
    });
    assert.deepEqual(c.own_charts_in_two_directions.map(own=>own.centred_on),['observer 0','the observer farthest from observer 0']);
    assert.deepEqual(c.the_two_own_charts_compared,{pairs_of_records_inside_both:pin.both,ordered_alike:pin.both});
    const s=entry.separations,printedShares=x=>[...x.four_greatest_directions_as_shares_of_the_trace,x.least_direction];
    close(printedShares(s.read_as_chords_of_a_sphere),pin.chords);close(printedShares(s.as_they_are),pin.raw);
    close(printedShares(s.patch_control.read_as_chords_of_a_sphere),pin.patchChords);close(printedShares(s.patch_control.as_they_are),pin.patchRaw);
    assert.deepEqual([s.patch_control.radius_in_enrolled_gateways,s.patch_control.observers,s.patch_control.observers_at_the_rim,s.patch_control.greatest_separation,
      s.patch_control.level,s.patch_control.seed,s.patch_control.centre],[...pin.patch,202,'2026120202',1597151118]);
    const four=s.four_observers_against_the_version_as_chart_time;
    assert.deepEqual([four.observers,four.diagonals,four.sides,four.squares_of_the_diagonals_less_one,four.squares_of_the_sides,four.excluded],[...pin.four,true]);
  }
  assert.match(out.reading,/no independent measurement.*no single observer holds that table.*A chart time is no clock, a chart distance is no measured range and the number of chart directions is no measured dimension/);
  assert.equal(run('--help').status,0);
  for(const [args,message] of [[['--levels','5'],/level 1 to 4/],[['--levels','2-1'],/level 1 to 4/],[['--levels','x'],/one level or a range/],[['--levels','1','--output','/nonexistent/x.json'],/Cannot write/]]){
    const r=run(...args);assert.equal(r.status,2);assert.match(r.stderr,message);
  }
  assert.throws(()=>consensusSphere({level:5}),/level 1 to 4/);
}
console.log('Verified consensus on complete spheres of level '+Object.keys(pins).join(', ')+': the journal rule, the engine’s order, the agreed separations, the charts and their boosts.');
