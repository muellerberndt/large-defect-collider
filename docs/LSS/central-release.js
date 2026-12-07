import material from './data/source-front.json' with {type:'json'};
import sample from './data/central-release.json' with {type:'json'};
import {ElectricField,materialTerms,rational,showFraction} from './electric-field.js';

const outer=1597151118,inner=1597151106,source=[1597150796,1597150790];
const require=(ok,msg)=>{if(!ok) throw Error(msg);};
const bounds=(a,b)=>[Math.floor(a*1e7)/1e7,Math.ceil(b*1e7)/1e7];
const sides=face=>face.map((u,i)=>[u,face[(i+1)%face.length]]);
const key=(u,v)=>u<v?u+','+v:v+','+u;
const signed=(x,i)=>((i?Math.ceil:Math.floor)(x*1e5)/1e5).toFixed(5).replace('-','−');
const difference=(a,b)=>rational(a.n*b.d-b.n*a.d,a.d*b.d);
const report=(interval,format)=>interval.map(format).join(' to ');

function sourcePulse(kernel,rows) {
  const ports=new Map(rows.map(([u,,links])=>[u,new Map(links)]));
  const loops=[];
  for(const [from,to] of [source,source.slice().reverse()]){
    let u=from,v=to;const loop=[];
    while(!loop.includes(u)){
      loop.push(u);
      const incoming=[...ports.get(v)??[]].find(([,peer])=>peer===u)?.[0];
      if(incoming===undefined) break;
      [u,v]=[v,ports.get(v).get((incoming+1)%3)];
      if(v===undefined) break;
    }
    if(u===from&&v===to) loops.push(loop);
  }
  const common=loops.filter(f=>sides(f).some(([a,b])=>key(a,b)===key(outer,inner)));
  require(common.length===1,'The switched seam and guide lack their common face.');
  const edges=new Map(loops.flatMap(sides).map(e=>[key(...e),e]));
  // In the prepared charge-balanced optical reference this seam carries +1.
  // The changed field on the test rail after one update depends only on the
  // faces reached from the changed source. Other initial fields cancel.
  function run(switched){
    const field=new ElectricField([...edges.values()],loops,[[...source,rational(1)]]);
    const stocks=new Map([[BigInt(source[0]),1],[BigInt(source[1]),4]]);
    if(switched) field.compare(kernel,'exchange',stocks,...source,0);
    const paid=field.read(...source);
    field.step();
    return {paid,rail:field.read(inner,outer)};
  }
  const off=run(false),on=run(true);
  require(off.paid.d===1n && on.paid.d===1n,'Unexpected sharp source reading.');
  return {work:rational(on.paid.n**2n-off.paid.n**2n,2),field:difference(on.rail,off.rail)};
}

function clock(counts,n,error) {
  const bands=[(5-Math.sqrt(5))/2,(5+Math.sqrt(5))/2].map((gap,i)=>{
    const z=counts.map(mark=>mark[i].map(x=>x/n-1/6));
    const [[x,y],[u,v]]=z;
    const phase=Math.atan2(v*x-u*y,u*x+v*y);
    const margin=z.reduce((s,w)=>s+Math.asin(Math.SQRT2*error/Math.hypot(...w)),0);
    require(phase>margin&&phase+margin<Math.PI,'Unresolved port clock.');
    return [(phase-margin)/gap,(phase+margin)/gap];
  });
  return bounds(Math.max(...bands.map(b=>b[0])),Math.min(...bands.map(b=>b[1])));
}

function omega(interval){
  return [Math.sqrt(1+(interval[0]*interval[1]<=0?0:Math.min(...interval.map(Math.abs)))**2),
    Math.sqrt(1+Math.max(...interval.map(Math.abs))**2)];
}

export function centralRelease(kernel,packet=sample){
  const {shots,means}=packet;
  require(shots>0&&means===56,'Missing calibrated sampling design.');
  const error=Math.sqrt(Math.log(2*means/.01)/(2*shots));
  const sourceRead=sourcePulse(kernel,material.sampled);
  const clocks=Object.fromEntries(Object.entries(packet.clocks).map(([arm,bank])=>[arm,bank.map(k=>clock(k,shots,error))]));
  const data={};
  for(const [label,p] of Object.entries(packet.panels)){
    const term=materialTerms(kernel,'exchange',4,p.stock)[0];
    require(term.left===p.stock&&term.right===4,'Changed guide exchange.');
    const arms={};
    for(const [name,[Y,Z,N]] of Object.entries(p.arms)){
      const y=2*Y/shots-1,z=2*Z/shots-1;
      require(z+2*error<0,'Lost the signed kinetic reference.');
      const ys=[y-2*error,y+2*error],zs=[z-2*error,z+2*error];
      const ds=ys.flatMap(h=>zs.map(k=>-h/k));
      const d=bounds(Math.min(...ds),Math.max(...ds)),[w0,w1]=omega(d),[lo,hi]=clocks[name][0];
      const j=bounds(Math.asin(-zs[1]*w0)/(hi*w1),Math.asin(-zs[0]*w1)/(lo*w0));
      arms[name]={d,j,hit:bounds(N/shots-error,N/shots+error)};
    }
    const a=arms.reference.d,b=arms.switched.d;
    const contrast=bounds(b[0]-a[1],b[1]-a[0]);
    const predicted=term.changeThirds*Number(sourceRead.field.n)/Number(sourceRead.field.d);
    require(contrast[0]<=predicted&&predicted<=contrast[1],'Charge, force and signed counts disagree.');
    data[label]={arms,contrast};
  }
  const common=bounds(...[0,1].map(i=>(3*data.red.contrast[i]+data.lower.contrast[i])/4));
  const ref=data.vacancy.arms.reference;
  const [w0,w1]=omega(bounds(...[0,1].map(i=>ref.d[i]+common[i])));
  const [t0,t1]=clocks.switched[1];
  require(w1*t1*ref.j[1]<Math.PI,'Held release outside its phase interval.');
  const forecast=bounds((Math.sin(w0*t0*ref.j[0]/2)/w1)**2,(Math.sin(w1*t1*ref.j[1]/2)/w0)**2);
  const held=data.vacancy.arms.switched.hit;
  require(Math.max(forecast[0],held[0])<=Math.min(forecast[1],held[1]),'Neutral count fails the held prediction.');
  const percent=(x,i)=>((i?Math.ceil:Math.floor)(x*1e6)/1e4).toFixed(4)+'%';
  return {title:'Separate electric and common forces on observer 0’s guide',offCut:true,activeOffsets:[],
    description:'A remote exchange releases half a unit of stored electric energy. A positive tag and a negative tag then move on the guide from observer 0 to its neighbour. Their calibrated responses point in opposite directions. Cancelling the electric response predicts the chance that a separately released neutral tag reaches the neighbour at its later local clock reading.',
    rows:[
      ['Source work / field change on the central guide',showFraction(sourceRead.work).replace('-','−')+' / '+showFraction(sourceRead.field).replace('-','−')],
      ['Measured guide contrast, positive / negative tag',report(data.red.contrast,signed)+' / '+report(data.lower.contrast,signed)],
      ['Common contribution after cancelling charge',report(common,signed)+' guide units'],
      ['Forecast for the held neutral arrival',report(forecast,percent)],
      ['Measured held neutral arrival',report(held,percent)],
    ]};
}
