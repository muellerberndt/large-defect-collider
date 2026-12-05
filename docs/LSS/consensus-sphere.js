// Consensus on a complete sphere: the history that all observers of one enrolled component agree on, and
// descriptions of that history as events of flat spacetime.
//
// Input. Only the enrolled gateways enter, rebuilt from the seed: a gateway is enrolled when both of its
// observers offer it. The journal rule runs on those gateways. The outcome of the primary repair plays no part.
//
// What an observer holds. Every observer writes one record per version, from its home record to its last
// productive version. A version counts that observer's own records and is no elapsed time.
//
// What two observers compare. Each first holds the other's home record at the same version of its own journal.
// That version is the separation of the pair, the number of enrolled gateways between them. Under the reading
// that links every consultation, the record of p at its version u has been read into the record of q at its
// version v exactly when v - u is at least their separation. Every observer whose history holds both records
// holds that order, because a history is a part of it. The agreement follows from the journal rule, which
// copies records. It is a property of the replay and no independent measurement. The reader compiles the
// separations of all pairs into one table. No single observer holds that table.
//
// Descriptions. A chart gives every record a time and a place in flat spacetime. It predicts the version at
// which each observer first holds each other observer's home record, and for every pair of records whether
// one has been read into the other. It is scored on those predictions. A chart is an auxiliary description:
// its time is no clock, its distances are no measured ranges and the number of its directions is no measured
// dimension.
//   The sphere chart holds the records of all observers in flat spacetime with three directions of space. It
//   places every observer at a direction n on a unit sphere and gives the record of version v the conformal
//   time eta = (v - D/2) / kappa, the place n / cos(eta) and the time tan(eta), where kappa = (D + 1) / pi
//   gateways per radian and D is the greatest separation. No value is fitted. The chart time is a function of
//   the version and no multiple of it. The chart orders the record of p at u below the record of q at v
//   exactly when v - u >= kappa * angle(p, q). The Lorentz transformations of that spacetime turn the chart
//   into charts that order every pair of records alike: a rotation brings any observer to the pole, and a
//   boost gives the records of one version different chart times.
//   Each observer also has a flat chart of its own with two directions of space, in which it rests at the
//   centre. It is the conformal image of the sphere chart around that observer and holds the records inside
//   the observer's diamond. Two observers' own charts order every pair of records inside both alike.
// The directions n come from the agreed separations by classical scaling.
import {enrolledSphere,enrolledBall} from './native-preparation.js';
import {refinedFace} from './sphere-geometry.js';

// Lengths use sqrt of sums of squares: those operations give the same bits on every platform.
const NONE=-1;
export const consensusLevels=[1,2,3,4];

// The observers of one enrolled component of a wiring, their separations and their last productive versions.
// `closed` says that no gateway of the component leads outside the wiring, so every journal closes.
export function consensusFromWiring(wiring,observer){
  const {peers,offsets,open}=wiring,n=wiring.size,root=wiring.index.get(observer);
  if(root==null)throw Error('The observer has no record in this wiring.');
  const reach=source=>{
    const d=new Int16Array(n).fill(NONE),queue=new Int32Array(n);let head=0,tail=0;
    d[source]=0;queue[tail++]=source;
    while(head<tail){
      const a=queue[head++];
      for(let s=0;s<3;s++){const b=peers[3*a+s];if(b===NONE||d[b]!==NONE)continue;d[b]=d[a]+1;queue[tail++]=b;}
    }
    return d;
  };
  const first=reach(root),owners=[];
  for(let i=0;i<n;i++)if(first[i]!==NONE)owners.push(i);
  const m=owners.length,separation=new Int16Array(m*m),last=new Int16Array(m);
  owners.forEach((owner,a)=>{
    const d=reach(owner);let far=0;
    for(let b=0;b<m;b++){const x=d[owners[b]];separation[a*m+b]=x;if(x>far)far=x;}
    last[a]=far;
  });
  let antipodal=0,records=0;
  for(let a=0;a<m;a++){if(last[a]>antipodal)antipodal=last[a];records+=last[a]+1;}
  return {observers:m,keys:owners.map(i=>offsets[i]),separation,last,antipodal,records,closed:!owners.some(i=>open[i]),
    gatewaysPerRadian:(antipodal+1)/Math.PI};
}

// A complete sphere of level 1 to 4, read from observer 0's component.
export function consensusSphere({level,seed}={}){
  if(!consensusLevels.includes(level))throw Error('Consensus is read on a complete sphere of level 1 to 4, where every pair of observers is compared.');
  const sphere=enrolledSphere({level,seed}),model=consensusFromWiring(sphere.wiring,0);
  // The centre of each observer's cell on the unit sphere: the screen's own coordinates, kept for comparison.
  const screen=model.keys.map(owner=>{
    const digits=[];let rest=owner;
    for(let i=0;i<level;i++){digits.unshift(rest%4);rest=Math.floor(rest/4);}
    const c=refinedFace(rest,digits),sum=[0,1,2].map(k=>c[0][k]+c[1][k]+c[2][k]),length=Math.sqrt(sum[0]*sum[0]+sum[1]*sum[1]+sum[2]*sum[2]);
    return sum.map(x=>x/length);
  });
  return {...model,level,seed:sphere.seed,owners:sphere.owners,screen};
}

// Control for the separations: the owners of the Level 202 slice within `radius` enrolled gateways of
// observer 0. The patch has a rim and no closure, so only its separations are read, along routes inside it.
export function consensusPatch({radius,seed}={}){
  const ball=enrolledBall({level:202,seed,radius}),model=consensusFromWiring(ball.wiring,ball.observer);
  return {...model,level:202,seed:ball.seed,radius,centre:ball.observer,openOwners:ball.openOwners};
}

// Every observer at its own version k, or at its last version where its journal has sealed. A version counts
// one observer's own records, so a row compares the observers at equal counts and names no common time.
// Each history ends at its own observer's last version, so only records that reached the farthest observer
// before its journal sealed lie in every history.
export function consensusGrowth(model){
  const {observers:m,separation,last,antipodal}=model,rows=[],at=new Int16Array(m);
  for(let k=0;k<=antipodal;k++){
    let complete=0,joint=0,sharing=0,common=0;
    for(let a=0;a<m;a++){at[a]=Math.min(k,last[a]);if(last[a]<=k)complete++;joint+=at[a]+1;}
    for(let a=0;a<m;a++)for(let b=a+1;b<m;b++)if(at[a]+at[b]>=separation[a*m+b])sharing++;
    // A record of b at version u is in the history of every observer when u <= at[a] - separation(a, b) for all a.
    for(let b=0;b<m;b++){
      let least=last[b];
      for(let a=0;a<m&&least>=0;a++){const x=at[a]-separation[a*m+b];if(x<least)least=x;}
      if(least>=0)common+=least+1;
    }
    rows.push({version:k,observers_holding_every_origin:complete,pairs_of_observers_sharing_an_origin:sharing,
      records_in_the_joint_history:joint,records_in_every_history:common});
  }
  return rows;
}

// Classical scaling. `squared(d)` is the squared chart distance assigned to a separation of d gateways. The
// centred matrix of those squares has positive and negative directions when the separations are no flat
// distances. Lanczos steps with full reorthogonalisation find its extreme directions at both ends. The steps
// continue until the four greatest values and the least are settled.
export function extremeDirections(model,squared,{steps=90,most=360,tolerance=1e-9}={}){
  const {observers:m,separation,antipodal}=model,table=Float64Array.from({length:antipodal+1},(_,d)=>squared(d));
  const apply=x=>{
    let mean=0;for(let i=0;i<m;i++)mean+=x[i];mean/=m;
    const y=new Float64Array(m);let total=0;
    for(let i=0;i<m;i++){let s=0;const row=i*m;for(let j=0;j<m;j++)s+=table[separation[row+j]]*(x[j]-mean);y[i]=s;total+=s;}
    total/=m;
    for(let i=0;i<m;i++)y[i]=-(y[i]-total)/2;
    return y;
  };
  // The trace of the centred matrix: the sum of the squares over all ordered pairs, divided by twice the observers.
  let trace=0;for(let i=0;i<m*m;i++)trace+=table[separation[i]];trace/=2*m;
  let state=12345;
  const next=()=>(state=Math.imul(state^state>>>15,2246822519)+0x9e3779b9|0,(state>>>0)/2**32-.5);
  const basis=[],alpha=[],beta=[];
  let v=Float64Array.from({length:m},next),mean=0;
  for(const x of v)mean+=x;mean/=m;
  let norm=0;for(let i=0;i<m;i++){v[i]-=mean;norm+=v[i]*v[i];}
  norm=Math.sqrt(norm);for(let i=0;i<m;i++)v[i]/=norm;
  const solve=()=>{
    // The small tridiagonal matrix of the steps so far, turned onto its axes by Jacobi rotations.
    const n=alpha.length,t=Array.from({length:n},(_,i)=>Float64Array.from({length:n},(_,j)=>i===j?alpha[i]:Math.abs(i-j)===1?beta[Math.min(i,j)]:0));
    const q=Array.from({length:n},(_,i)=>Float64Array.from({length:n},(_,j)=>+(i===j)));
    for(let sweep=0;sweep<200;sweep++){
      let off=0;
      for(let a=0;a<n;a++)for(let b=a+1;b<n;b++){
        const x=t[a][b];if(x===0)continue;off+=x*x;
        const theta=.5*Math.atan2(2*x,t[a][a]-t[b][b]),c=Math.cos(theta),s=Math.sin(theta);
        for(let k=0;k<n;k++){const p=t[k][a],r=t[k][b];t[k][a]=c*p+s*r;t[k][b]=-s*p+c*r;}
        for(let k=0;k<n;k++){const p=t[a][k],r=t[b][k];t[a][k]=c*p+s*r;t[b][k]=-s*p+c*r;}
        for(let k=0;k<n;k++){const p=q[k][a],r=q[k][b];q[k][a]=c*p+s*r;q[k][b]=-s*p+c*r;}
      }
      if(off<1e-30*trace*trace)break;
    }
    const order=Array.from({length:n},(_,k)=>k).sort((a,b)=>t[b][b]-t[a][a]),edge=beta[n-1]??0;
    return {order,q,values:order.map(k=>t[k][k]),residual:order.map(k=>Math.abs(edge*q[n-1][k]))};
  };
  let found;
  for(let goal=Math.min(steps,m-1);;goal=Math.min(goal+45,most,m-1)){
    while(alpha.length<goal){
      basis.push(v);
      const w=apply(v);let a=0;
      for(let i=0;i<m;i++)a+=w[i]*v[i];
      alpha.push(a);
      for(let pass=0;pass<2;pass++)for(const u of basis){let dot=0;for(let i=0;i<m;i++)dot+=w[i]*u[i];for(let i=0;i<m;i++)w[i]-=dot*u[i];}
      norm=0;for(let i=0;i<m;i++)norm+=w[i]*w[i];norm=Math.sqrt(norm);
      beta.push(norm);
      if(norm<1e-12*trace){goal=alpha.length;break;}
      v=w;for(let i=0;i<m;i++)v[i]/=norm;
    }
    found=solve();
    const settled=[0,1,2,3,found.values.length-1].every(k=>found.residual[k]<=tolerance*trace);
    if(settled||goal>=Math.min(most,m-1)||alpha.length<goal)break;
  }
  const vector=k=>{
    const out=new Float64Array(m),column=found.order[k];
    for(let j=0;j<alpha.length;j++){const c=found.q[j][column],u=basis[j];for(let i=0;i<m;i++)out[i]+=c*u[i];}
    return out;
  };
  return {values:found.values,residual:found.residual,vector,trace,steps:alpha.length};
}

// The squared chord of a unit sphere for a separation of d gateways, at kappa gateways per radian.
const chordSquared=kappa=>d=>{const chord=2*Math.sin(d/(2*kappa));return chord*chord;};

// The shape of the separations: the four greatest directions and the least, as shares of the trace, for the
// separations read as chords of a sphere and for the separations as they are. A share is no fraction of a whole:
// the directions after the third carry positive and negative shares that nearly cancel.
export function separationSpectrum(model){
  const kappa=model.gatewaysPerRadian,shares=found=>({leading:found.values.slice(0,4).map(value=>value/found.trace),least:found.values.at(-1)/found.trace,
    settled_to:Math.max(...[0,1,2,3,found.values.length-1].map(k=>found.residual[k]))/found.trace});
  return {chords:shares(extremeDirections(model,chordSquared(kappa))),separations:shares(extremeDirections(model,d=>d*d))};
}

// Unit directions of the observers from their agreed separations, read as chords of a sphere.
export function directionsFromSeparations(model){
  const found=extremeDirections(model,chordSquared(model.gatewaysPerRadian)),axes=[0,1,2].map(k=>found.vector(k));
  return Array.from({length:model.observers},(_,i)=>{
    const p=axes.map((axis,k)=>Math.sqrt(Math.max(found.values[k],0))*axis[i]),length=Math.sqrt(p[0]*p[0]+p[1]*p[1]+p[2]*p[2])||1;
    return p.map(x=>x/length);
  });
}

const angle=(p,q)=>Math.acos(Math.max(-1,Math.min(1,p[0]*q[0]+p[1]*q[1]+p[2]*q[2])));
// A chart decides an order by comparing two computed numbers. Where the two are equal in exact arithmetic, as
// for two observers at opposite places, rounding would decide, and the rounding of a sine or a tangent differs
// from one processor to the next. Every such comparison therefore treats two numbers within one part in a
// billion as equal, and a pair of records on the cone of a chart counts as ordered.
const TIE=1e-9;
const wholeAtLeast=x=>Math.ceil(x-TIE);
// The least version difference at which a chart orders a record of a below a record of b.
export const charts={
  sphere:(model,places)=>(a,b)=>Math.max(1,wholeAtLeast(model.gatewaysPerRadian*angle(places[a],places[b]))),
  // The same sphere held at one size, with the version as chart time: the cone reaches along the chord.
  staticSphere:(model,places)=>(a,b)=>Math.max(1,wholeAtLeast(model.gatewaysPerRadian*2*Math.sin(angle(places[a],places[b])/2))),
  // No places at all: one threshold for every pair of observers.
  placeless:threshold=>()=>threshold,
};
// Places handed to other observers by a fixed permutation: a chart that keeps the sphere and loses who is where.
export function shuffled(places,seed=7){
  let state=seed>>>0||1;
  const next=()=>(state=Math.imul(state^state>>>15,2246822519)+0x9e3779b9|0,(state>>>0)/2**32),order=places.map((_,i)=>i);
  for(let i=order.length-1;i>0;i--){const j=Math.floor(next()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
  return order.map(i=>places[i]);
}

// Score a chart on its two predictions. `threshold(a, b)` is the version at which the chart has each of the
// observers a and b first hold the other's home record. The records give their separation d. The first score
// compares the two for every pair of observers. The second counts the pairs of records whose order the chart
// keeps. Two records of one observer are ordered by the records and by every chart. For two observers the
// records order a pair exactly when its version difference reaches d, and the chart when it reaches its own
// version c, so the pairs between d and c are lost.
export function scoreChart(model,threshold){
  const {observers:m,separation,last,records}=model;
  // Pairs (u, v) with 0 <= u <= lastA, 0 <= v <= lastB and v - u = difference.
  const count=(lastA,lastB,difference)=>Math.max(0,Math.min(lastA,lastB-difference)+1);
  let lost=0,exact=0,close=0,widest=0,total=0;
  for(let a=0;a<m;a++)for(let b=a+1;b<m;b++){
    const d=separation[a*m+b],c=threshold(a,b),error=Math.abs(c-d);
    if(error===0)exact++;
    if(error<=1)close++;
    if(error>widest)widest=error;
    total+=error;
    for(let difference=Math.min(c,d);difference<Math.max(c,d);difference++)lost+=count(last[a],last[b],difference)+count(last[b],last[a],difference);
  }
  const pairs=records*(records-1)/2,observerPairs=m*(m-1)/2;
  return {pairs,kept:pairs-lost,fraction:(pairs-lost)/pairs,observer_pairs:observerPairs,exact,within_one:close,total_error:total,mean_error:total/observerPairs,widest_error:widest};
}

// Four observers that no chart with one place for each observer and the version as chart time can hold, in
// any number of directions. Such a chart keeps every pair of records of two observers only when their chart
// distance is above their separation less one and at most their separation. In flat space the squares of the
// two diagonals of four points never exceed the squares of the four sides. The search takes observer 0, the
// observer farthest from it, and the pair of one observer and its farthest that crosses them best.
export function closedSphereObstruction(model){
  const {observers:m,separation,keys}=model,d=(a,b)=>separation[a*m+b],farthest=a=>{let best=0;for(let b=1;b<m;b++)if(d(a,b)>d(a,best))best=b;return best;};
  const a=0,c=farthest(a);let found=null;
  for(let b=0;b<m;b++){
    const e=farthest(b),diagonals=(d(a,c)-1)*(d(a,c)-1)+(d(b,e)-1)*(d(b,e)-1),sides=d(a,b)*d(a,b)+d(b,c)*d(b,c)+d(c,e)*d(c,e)+d(e,a)*d(e,a);
    if(!found||diagonals-sides>found.squares_of_the_diagonals_less_one-found.squares_of_the_sides)
      found={observers:[a,b,c,e].map(i=>keys[i]),diagonals:[d(a,c),d(b,e)],sides:[d(a,b),d(b,c),d(c,e),d(e,a)],squares_of_the_diagonals_less_one:diagonals,squares_of_the_sides:sides};
  }
  return {...found,excluded:found.squares_of_the_diagonals_less_one>=found.squares_of_the_sides};
}

// The chart with no places that keeps the most pairs: the floor that any chart with places has to beat.
export function placelessFloor(model){
  let best=null;
  for(let threshold=1;threshold<=model.antipodal+1;threshold++){
    const score=scoreChart(model,charts.placeless(threshold));
    if(!best||score.kept>best.kept)best={threshold,...score};
  }
  return best;
}

// The same score against an explicit order of the records, for a reading whose order has no closed form.
// `events[i]` is [observer index, version] and `related(i, j)` says whether record i lies below record j.
export function scoreChartOnOrder(model,threshold,events,related){
  let kept=0,pairs=0;
  for(let i=0;i<events.length;i++)for(let j=i+1;j<events.length;j++){
    const [a,u]=events[i],[b,v]=events[j],difference=v-u,below=difference>0?related(i,j):difference<0?related(j,i):false;
    const charted=a===b?difference!==0:Math.abs(difference)>=threshold(Math.min(a,b),Math.max(a,b));
    pairs++;if(below===charted)kept++;
  }
  return {pairs,kept,fraction:kept/pairs};
}

const conformalTime=(model,version)=>(version-model.antipodal/2)/model.gatewaysPerRadian;
// Time and place of a record in flat spacetime with three directions of space: the sphere chart.
export function spherePoint(model,place,version){
  const eta=conformalTime(model,version),radius=1/Math.cos(eta);
  return [Math.tan(eta),place[0]*radius,place[1]*radius,place[2]*radius];
}

// A Lorentz boost of a point [time, x, y, z] with the given rapidity along the unit direction `axis`. A boost
// keeps every cone, so the boosted chart orders every pair of records as the chart does. It gives the records
// of one version different chart times: the observers share no time in the description, as they share no
// clock in their records.
export function boosted(point,rapidity,axis){
  const along=point[1]*axis[0]+point[2]*axis[1]+point[3]*axis[2],c=Math.cosh(rapidity),s=Math.sinh(rapidity),shift=(c-1)*along+s*point[0];
  return [c*point[0]+s*along,point[1]+shift*axis[0],point[2]+shift*axis[1],point[3]+shift*axis[2]];
}

// An observer's own flat chart with two directions of space: the observer `pole` rests at the centre. A record
// at conformal time eta and at the angle r from the pole lies in the chart's diamond when |eta| + r < pi.
// There the chart is the conformal image of the sphere chart and orders the records as it does. Its
// coordinates grow without bound towards the boundary of the diamond, so the chart holds the records that lie
// more than `edge` radians inside. Any other record has no image. It is put at that edge, so that the chart
// can also be asked about every pair. Returns one row [time, x, y] per record, in the order of the observers
// and their versions, the number of records inside, and for every record whether it lies inside.
export function flatChart(model,places,{pole=0,edge=.02}={}){
  const {observers:m,last,records}=model,p=places[pole],points=new Float64Array(3*records);
  const ahead=Math.abs(p[2])<.9?[0,0,1]:[1,0,0],dot=ahead[0]*p[0]+ahead[1]*p[1]+ahead[2]*p[2];
  const e1=ahead.map((x,k)=>x-dot*p[k]),scale=Math.sqrt(e1[0]*e1[0]+e1[1]*e1[1]+e1[2]*e1[2]);
  for(let k=0;k<3;k++)e1[k]/=scale;
  const e2=[p[1]*e1[2]-p[2]*e1[1],p[2]*e1[0]-p[0]*e1[2],p[0]*e1[1]-p[1]*e1[0]];
  const within=new Uint8Array(records);
  let at=0,inside=0;
  for(let a=0;a<m;a++){
    const n=places[a],r=angle(n,p),phi=Math.atan2(n[0]*e2[0]+n[1]*e2[1]+n[2]*e2[2],n[0]*e1[0]+n[1]*e1[1]+n[2]*e1[2]);
    for(let version=0;version<=last[a];version++){
      const eta=conformalTime(model,version),room=Math.PI-Math.abs(eta);
      const holds=r<room-edge,held=holds?r:room-edge,early=Math.tan((eta-held)/2),late=Math.tan((eta+held)/2),radius=(late-early)/2;
      if(holds){inside++;within[at/3]=1;}
      points[at++]=(late+early)/2;points[at++]=radius*Math.cos(phi);points[at++]=radius*Math.sin(phi);
    }
  }
  return {points,inside,within};
}

// The order of two points [time, x, y] of a flat chart: 1 when the second lies in or on the future cone of
// the first, -1 when in or on its past cone, 0 when outside both. Two observers with the same separations to
// all others get one place from the scaling, so their records of one version share a point, which a chart does
// not order. Two records of one observer that are put at the edge of a chart lie on each other's cone exactly.
const coneOrder=(points,i,j)=>{
  const dt=points[3*j]-points[3*i],dx=points[3*j+1]-points[3*i+1],dy=points[3*j+2]-points[3*i+2],space=dx*dx+dy*dy;
  return dt*dt<space*(1-TIE)||dt*dt+space<1e-18?0:dt>0?1:-1;
};

// Score an observer's own flat chart on the pairs of records: a pair is kept when the cone order of its two
// points is the order of the records. The score counts the pairs of records inside the chart apart from the
// pairs that include a record put at its edge.
export function scoreFlatChart(model,chart){
  const {observers:m,separation,last,records}=model,{points,within}=chart,owner=new Int32Array(records),version=new Int16Array(records);
  let at=0;
  for(let a=0;a<m;a++)for(let u=0;u<=last[a];u++){owner[at]=a;version[at++]=u;}
  let kept=0,inside=0,keptInside=0;
  for(let i=0;i<records;i++){
    const a=owner[i],u=version[i],row=a*m;
    for(let j=i+1;j<records;j++){
      const b=owner[j],difference=version[j]-u,below=a===b||Math.abs(difference)>=separation[row+b];
      // Inside the cone the later chart time must belong to the later record.
      const order=coneOrder(points,i,j),same=below?order!==0&&(order>0)===(difference>0):order===0;
      if(same)kept++;
      if(within[i]&&within[j]){inside++;if(same)keptInside++;}
    }
  }
  const pairs=records*(records-1)/2;
  return {pairs,kept,fraction:kept/pairs,pairs_inside:inside,kept_inside:keptInside};
}

// Two observers' own charts, compared on every pair of records that lies inside both.
export function flatChartsCompared(model,first,second){
  const {records}=model;let both=0,alike=0;
  for(let i=0;i<records;i++){
    if(!first.within[i]||!second.within[i])continue;
    for(let j=i+1;j<records;j++){
      if(!first.within[j]||!second.within[j])continue;
      both++;
      if(coneOrder(first.points,i,j)===coneOrder(second.points,i,j))alike++;
    }
  }
  return {pairs_inside_both:both,ordered_alike:alike};
}
