// Two rulers that the observers of a complete sphere hold in their own records, and a flat test of each.
//
// Clock. An observer counts its own records by version. A version is no elapsed time.
//
// First receipt. Two observers each first hold the other's home record at the same version of their own
// journals: the number of enrolled gateways between them. The echo of that receipt returns after twice that
// many versions on the sender's count, so the range is half a round trip on one observer's own clock.
//
// Read chains. Under the reading that links every consultation, a record is read into the next record of its
// own observer and of each enrolled neighbour. Follow a chain of reads from the home record of a for T
// versions and give each of the readers of a record the same weight. p(a, b) is the weight of the chains that
// end in b's record of version T. Divided by the number of readers of a record of b, one more than its
// enrolled gateways, it is the same from both ends, so both observers hold one number k(a, b). The weights
// themselves differ by the quotient of the two numbers of readers. The chain range of the pair at chain length
// T is rho with rho^2 = -ln( k(a, b)^2 / (k(a, a) k(b, b)) ). T is even, which makes rho^2 nonnegative. rho
// has no unit, belongs to its T and is a range only for chains that are long against the separation: no chain
// of T versions joins two observers more than T gateways apart, and the reader refuses stations that far
// apart. A chain of T versions needs journals of T versions: the reader refuses a T that the journals of the
// observers on the counted chains do not reach. On the registered spheres the chain range is no distance: it
// breaks the triangle inequality for some pairs, because the return weight k(a, a) differs between stations.
//
// Both rulers are functions of the agreed order of the records, which follows from the journal rule. They are
// no independent measurement. The reader compiles the tables of all station pairs. An observer holds its own
// row.
//
// Flat test. A ruler measures a flat surface when a chart with two directions predicts every range. The chart
// is fitted by classical scaling of the squared ranges. The stations lie around the middle of one of the
// twenty large faces of the screen, away from its twelve corners, where five observers close a ring and no
// flat chart exists. A control centres the stations on a corner. The two directions describe where the
// records are stored. They are no reading of the dimension of space. A bearing of a chart is no bearing in
// space, and the reader identifies no signal and reads no limiting speed.
import {enrolledSphere} from './native-preparation.js';
import {portAt} from './whole-sphere.js';
import {refinedFace} from './sphere-geometry.js';

const NONE=-1;
export const rulerLevels={min:4,max:8};

// The gateways of a complete sphere. `complete` enrolls every gateway of the screen: a control with no
// refused offer, on which the front of first receipts has the six sides of the regular screen. `corner` puts
// the centre on a corner of the screen, where five observers close a ring: a control on which no flat chart
// exists.
export function rulerSphere({level,seed,complete=false,corner=false}={}){
  if(!Number.isInteger(level)||level<rulerLevels.min||level>rulerLevels.max)throw Error('The rulers are read on a complete sphere of level '+rulerLevels.min+' to '+rulerLevels.max+'.');
  const sphere=enrolledSphere({level,seed}),n=sphere.owners;
  let peers=sphere.wiring.peers;
  if(complete){
    peers=new Int32Array(3*n);
    for(let i=0;i<n;i++)for(let slot=0;slot<3;slot++)peers[3*i+slot]=Number(portAt(level,BigInt(i),slot)[0]);
  }
  // The middle of large face 0: every digit of the address is the middle child. A corner: every digit the first child.
  return {level,seed:sphere.seed,owners:n,peers,complete,corner,centre:corner?0:4**level-1};
}

// Enrolled gateways from one observer to every other, through `limit` gateways. NONE marks an unreached owner.
export function gatewaysFrom(model,source,limit=Infinity){
  const {owners:n,peers}=model,d=new Int32Array(n).fill(NONE),queue=new Int32Array(n);
  let head=0,tail=0;d[source]=0;queue[tail++]=source;
  while(head<tail){
    const a=queue[head++];if(d[a]>=limit)continue;
    for(let slot=0;slot<3;slot++){const b=peers[3*a+slot];if(b!==NONE&&d[b]===NONE){d[b]=d[a]+1;queue[tail++]=b;}}
  }
  return d;
}

// Stations: the centre and observers drawn within `reach` gateways of it. A draw is kept when it lies at
// least `apart` gateways from every station kept before. The draw order depends on `draw` alone.
export function chooseStations(model,{reach,count,apart,draw=0}={}){
  for(const [name,value,least] of [['reach',reach,2],['count',count,4],['apart',apart,1],['draw',draw,0]])
    if(!Number.isInteger(value)||value<least)throw Error('Station '+name+' is a whole number of at least '+least+'.');
  const from=gatewaysFrom(model,model.centre,reach),pool=[];
  for(let i=0;i<model.owners;i++)if(from[i]!==NONE)pool.push(i);
  let state=20261205+draw>>>0;
  const next=()=>(state=Math.imul(state^state>>>15,2246822519)+0x9e3779b9|0,(state>>>0)/2**32);
  const stations=[model.centre],near=[gatewaysFrom(model,model.centre,apart)];
  for(let tries=0;stations.length<count&&tries<400*count;tries++){
    const a=pool[Math.floor(next()*pool.length)];
    if(near.some(d=>d[a]!==NONE&&d[a]<apart))continue;
    stations.push(a);near.push(gatewaysFrom(model,a,apart));
  }
  if(stations.length<count)throw Error('Only '+stations.length+' stations fit within '+reach+' gateways at '+apart+' gateways apart.');
  return stations;
}

// First-receipt ranges of all station pairs, in enrolled gateways.
export function firstReceiptRanges(model,stations){
  const m=stations.length,table=new Int32Array(m*m);
  stations.forEach((a,i)=>{const d=gatewaysFrom(model,a);stations.forEach((b,j)=>{if(d[b]===NONE)throw Error('Two stations share no origin.');table[i*m+j]=d[b];});});
  return table;
}

// The logarithm of k(a, b) for all station pairs at chains of `versions` versions. The chains run on the
// observers within `span` gateways of the centre, `spread` times the square root of the chain length beyond
// the stations. Every such observer has a journal of at least the last version of the centre less `span`
// versions, which bounds the admissible chain length. `lost` is the greatest weight, over the stations, of
// the chains that cross the rim of the span, summed step by step. `rounding` is the greatest difference of
// ln k between the two ends of a pair, which the count makes equal.
export function readChains(model,stations,{versions,reach,spread=7}={}){
  if(!Number.isInteger(versions)||versions<2||versions%2)throw Error('A chain has an even number of versions, at least two.');
  const {owners:n,peers,centre}=model,from=gatewaysFrom(model,centre);
  let last=0;for(let i=0;i<n;i++)if(from[i]>last)last=from[i];
  const span=reach+Math.ceil(spread*Math.sqrt(versions));
  if(last-span<2)throw Error('The journals around the centre are too short for chains within '+span+' gateways of it. Use a smaller reach or shorter chains.');
  if(versions>last-span)throw Error('Chains of '+versions+' versions within '+span+' gateways of the centre need journals of that length. The journals there are certified through version '+(last-span)+'.');
  const local=new Int32Array(n).fill(NONE),region=[];
  for(let i=0;i<n;i++)if(from[i]!==NONE&&from[i]<=span){local[i]=region.length;region.push(i);}
  const r=region.length,reader=new Int32Array(3*r).fill(NONE),share=new Float64Array(r),beyond=new Uint8Array(r);
  region.forEach((a,i)=>{
    let gateways=0;
    for(let slot=0;slot<3;slot++){const b=peers[3*a+slot];if(b!==NONE){gateways++;reader[3*i+slot]=local[b];if(local[b]===NONE)beyond[i]++;}}
    share[i]=1/(1+gateways);
  });
  const m=stations.length,logWeight=new Float64Array(m*m);
  let lost=0;
  stations.forEach((a,i)=>{
    if(local[a]===NONE)throw Error('A station lies outside the span of the chains.');
    let x=new Float64Array(r),y=new Float64Array(r),crossed=0;x[local[a]]=1;
    for(let step=0;step<versions;step++){
      // Weight read by observers beyond the rim leaves the count.
      for(let q=0;q<r;q++)if(beyond[q])crossed+=x[q]*share[q]*beyond[q];
      for(let q=0;q<r;q++){
        let weight=x[q]*share[q];
        for(let slot=0;slot<3;slot++){const p=reader[3*q+slot];if(p!==NONE)weight+=x[p]*share[p];}
        y[q]=weight;
      }
      [x,y]=[y,x];
    }
    if(crossed>lost)lost=crossed;
    stations.forEach((b,j)=>{
      const weight=x[local[b]];
      if(!(weight>0))throw Error('No chain of '+versions+' versions joins the stations '+a+' and '+b+'. A chain of T versions joins observers at most T gateways apart.');
      logWeight[i*m+j]=Math.log(weight*share[local[b]]);
    });
  });
  let rounding=0;
  for(let i=0;i<m;i++)for(let j=i+1;j<m;j++){const gap=Math.abs(logWeight[i*m+j]-logWeight[j*m+i]);if(gap>rounding)rounding=gap;}
  return {logWeight,lost,rounding,span,observers:r,certifiedThrough:last-span,lastVersionOfTheCentre:last};
}

// Squared chain ranges from the logarithms of k.
export function chainRangesSquared(logWeight,m){
  const squared=new Float64Array(m*m);
  for(let i=0;i<m;i++)for(let j=0;j<m;j++)if(i!==j)squared[i*m+j]=logWeight[i*m+i]+logWeight[j*m+j]-logWeight[i*m+j]-logWeight[j*m+i];
  return squared;
}

// Classical scaling of a table of squared ranges of m stations, and the chart with two directions that it
// gives. `shares` are the four greatest directions as shares of the trace, `twoOfAll` the share of the two
// greatest in the sum of the absolute values of all directions, and the misfit compares every range with the
// chart distance of its pair, relative to the range.
export function flatChart(squared,m){
  const b=Array.from({length:m},(_,i)=>Float64Array.from({length:m},(_,j)=>squared[i*m+j]));
  const rows=b.map(row=>{let s=0;for(const x of row)s+=x;return s/m;});
  let all=0;for(const x of rows)all+=x;all/=m;
  for(let i=0;i<m;i++)for(let j=0;j<m;j++)b[i][j]=-(b[i][j]-rows[i]-rows[j]+all)/2;
  const v=Array.from({length:m},(_,i)=>Float64Array.from({length:m},(_,j)=>+(i===j)));
  let scale=0;for(let i=0;i<m;i++)scale+=Math.abs(b[i][i]);
  for(let sweep=0;sweep<100;sweep++){
    let off=0;
    for(let p=0;p<m;p++)for(let q=p+1;q<m;q++){
      const x=b[p][q];off+=x*x;if(x===0)continue;
      const theta=.5*Math.atan2(2*x,b[p][p]-b[q][q]),c=Math.cos(theta),s=Math.sin(theta);
      for(let k=0;k<m;k++){const u=b[k][p],w=b[k][q];b[k][p]=c*u+s*w;b[k][q]=-s*u+c*w;}
      for(let k=0;k<m;k++){const u=b[p][k],w=b[q][k];b[p][k]=c*u+s*w;b[q][k]=-s*u+c*w;}
      for(let k=0;k<m;k++){const u=v[k][p],w=v[k][q];v[k][p]=c*u+s*w;v[k][q]=-s*u+c*w;}
    }
    if(off<1e-26*scale*scale)break;
  }
  const order=Array.from({length:m},(_,k)=>k).sort((p,q)=>b[q][q]-b[p][p]),values=order.map(k=>b[k][k]);
  let trace=0,absolute=0;for(const x of values){trace+=x;absolute+=Math.abs(x);}
  const coordinates=[0,1].map(k=>Float64Array.from({length:m},(_,i)=>Math.sqrt(Math.max(values[k],0))*v[i][order[k]]));
  let sum=0,squares=0,worst=0,far=0;const errors=[];
  for(let i=0;i<m;i++)for(let j=i+1;j<m;j++){
    const range=Math.sqrt(Math.max(squared[i*m+j],0)),dx=coordinates[0][i]-coordinates[0][j],dy=coordinates[1][i]-coordinates[1][j];
    const error=Math.abs(Math.sqrt(dx*dx+dy*dy)-range)/range;
    sum+=error;squares+=error*error;errors.push(error);if(error>worst)worst=error;if(error>.1)far++;
  }
  errors.sort((p,q)=>p-q);
  const pairs=errors.length;
  return {coordinates,shares:values.slice(0,4).map(x=>x/trace),least:values[m-1]/trace,twoOfAll:(values[0]+values[1])/absolute,
    misfit:{pairs,mean:sum/pairs,median:(errors[Math.floor((pairs-1)/2)]+errors[Math.ceil((pairs-1)/2)])/2,rootMeanSquare:Math.sqrt(squares/pairs),worst,aboveATenth:far/pairs}};
}

// How one ruler's range per unit of a chart's distance depends on the bearing of the pair in that chart. A
// ruler whose front is round in the chart has no such dependence. The bearing of an unordered pair is fixed
// up to half a turn, so only even orders are harmonics of it. `amplitude` is the size of the harmonic of each
// order relative to the mean, `crest` the bearing in degrees at which the ratio is greatest, between zero and
// a full turn over the order, and `chance` the 95th percentile of the amplitude when the same ratios are given
// bearings drawn at random, `resamples` times, on a stream of its own for each order.
export function bearingHarmonics(coordinates,ranges,m,{orders=[2,4,6,8,12],resamples=200,seed=99}={}){
  if(orders.some(order=>!Number.isInteger(order)||order<2||order%2))throw Error('A harmonic of an unordered pair has an even order.');
  const [x,y]=coordinates,rows=[];
  for(let i=0;i<m;i++)for(let j=i+1;j<m;j++){
    const dx=x[j]-x[i],dy=y[j]-y[i];
    rows.push([Math.atan2(dy,dx),ranges[i*m+j]/Math.sqrt(dx*dx+dy*dy)]);
  }
  let mean=0;for(const row of rows)mean+=row[1];mean/=rows.length;
  const parts=(order,bearing)=>{
    let c=0,s=0;
    for(const row of rows){const t=bearing(row);c+=(row[1]/mean-1)*Math.cos(order*t);s+=(row[1]/mean-1)*Math.sin(order*t);}
    return [2*c/rows.length,2*s/rows.length];
  };
  return {pairs:rows.length,meanRatio:mean,orders:orders.map(order=>{
    let state=seed+7919*order>>>0;
    const next=()=>(state=Math.imul(state^state>>>15,2246822519)+0x9e3779b9|0,(state>>>0)/2**32);
    const chance=Array.from({length:resamples},()=>{const [c,s]=parts(order,()=>2*Math.PI*next());return Math.sqrt(c*c+s*s);}).sort((p,q)=>p-q);
    const [c,s]=parts(order,row=>row[0]),turn=360/order;
    return {order,amplitude:Math.sqrt(c*c+s*s),crest:((Math.atan2(s,c)*180/Math.PI/order)%turn+turn)%turn,chance:chance[Math.ceil(.95*resamples)-1]};
  })};
}

// The share of the station pairs whose range exceeds the sum of the two ranges through a third station by
// more than one percent of the range, and the greatest such excess relative to the range. A distance has none.
export function triangleExcess(squared,m){
  const range=Float64Array.from(squared,x=>Math.sqrt(Math.max(x,0)));
  let broken=0,worst=0,pairs=0;
  for(let i=0;i<m;i++)for(let j=i+1;j<m;j++){
    let least=Infinity;
    for(let k=0;k<m;k++)if(k!==i&&k!==j){const detour=range[i*m+k]+range[k*m+j];if(detour<least)least=detour;}
    pairs++;
    const excess=(range[i*m+j]-least)/range[i*m+j];
    if(excess>worst)worst=excess;
    if(excess>.01)broken++;
  }
  return {pairs,broken:broken/pairs,worst:Math.max(worst,0)};
}

// Diagnostic against the layout of the screen: the places of the stations in the plane that touches the
// screen at the centre, and the bearing in that plane of the gateways of the centre's cell, in degrees between
// 0 and 60. The layout is hardware of the computation. It serves to say where on the screen a harmonic of a
// chart lies, and no observer reads it.
export function screenLayout(model,stations){
  const {level,centre}=model,place=key=>{
    const digits=[];let rest=key;
    for(let i=0;i<level;i++){digits.unshift(rest%4);rest=Math.floor(rest/4);}
    const c=refinedFace(rest,digits),sum=[0,1,2].map(k=>c[0][k]+c[1][k]+c[2][k]),length=Math.sqrt(sum[0]*sum[0]+sum[1]*sum[1]+sum[2]*sum[2]);
    return sum.map(v=>v/length);
  };
  const p=place(centre),ahead=Math.abs(p[2])<.9?[0,0,1]:[1,0,0],along=ahead[0]*p[0]+ahead[1]*p[1]+ahead[2]*p[2];
  const east=ahead.map((v,k)=>v-along*p[k]),scale=Math.sqrt(east[0]*east[0]+east[1]*east[1]+east[2]*east[2]);
  for(let k=0;k<3;k++)east[k]/=scale;
  const north=[p[1]*east[2]-p[2]*east[1],p[2]*east[0]-p[0]*east[2],p[0]*east[1]-p[1]*east[0]];
  const flat=q=>{const d=q[0]*p[0]+q[1]*p[1]+q[2]*p[2];return [(q[0]*east[0]+q[1]*east[1]+q[2]*east[2])/d,(q[0]*north[0]+q[1]*north[1]+q[2]*north[2])/d];};
  const spots=stations.map(key=>flat(place(key))),coordinates=[Float64Array.from(spots,q=>q[0]),Float64Array.from(spots,q=>q[1])];
  const [gx,gy]=flat(place(Number(portAt(level,BigInt(centre),0)[0])));
  return {coordinates,gatewayBearing:((Math.atan2(gy,gx)*180/Math.PI)%60+60)%60};
}
