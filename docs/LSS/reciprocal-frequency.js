import readings from './data/reciprocal-frequency.json' with {type:'json'};
import central from './data/central-capacity.json' with {type:'json'};
import {ElectricField,showFraction} from './electric-field.js';

const key=(u,v)=>u<v?u+','+v:v+','+u;
const sides=r=>r.map((u,i)=>[u,r[(i+1)%r.length]]);
function firstReturn(kernel,heads,faces) {
  const edges=[...new Map(faces.flatMap(sides).map(p=>[key(...p),p])).values()];
  const outgoing=new ElectricField(edges,faces),echo=new ElectricField(edges,faces);
  const stocks=()=>new Map(heads.flatMap(([u,v])=>[[BigInt(u),4],[BigInt(v),1]]));
  const launched=stocks(),replied=stocks();
  outgoing.compare(kernel,'exchange',launched,...heads[0],0);
  echo.compare(kernel,'exchange',replied,...heads[0],0);
  let first=null;
  for(let j=0;j<10;j++){
    if(first===j) echo.compare(kernel,'exchange',replied,...heads[1],0);
    outgoing.step();echo.step();
    if(first===null&&outgoing.read(...heads[1]).n!==0n) first=j+1;
    if(showFraction(outgoing.read(...heads[0]))!==showFraction(echo.read(...heads[0]))) return j+1;
  }
  throw Error('No reply from the selected mouth.');
}
function angles(bank,n){
  let last=0;
  return bank.map(([x,y],i)=>{
    let a=Math.atan2(y/n-1/6,x/n-1/6);
    if(i) a+=Math.round((last-a)/(2*Math.PI))*2*Math.PI;
    last=a;return a;
  });
}
const div=(a,b)=>[a[0]/b[1],a[1]/b[0]];
function assay(banks,length){
  const [c,r]=banks.map(b=>angles(b,readings.shots_per_quadrature));
  const [lo,mid,hi]=readings.windows[0]; const delta=2*readings.epsilon_radians+1e-12;
  const span=(h,a,b)=>[h[b]-h[a]-delta,h[b]-h[a]+delta];
  return {half:span(c,0,length).map(v=>v/2),q:div(div(span(c,lo,mid),span(r,lo,mid)),div(span(r,mid,hi),span(c,mid,hi)))};
}
const outward=v=>[(Math.floor(v[0]*1e5)/1e5).toFixed(5),(Math.ceil(v[1]*1e5)/1e5).toFixed(5)].join(' to ');
export function reciprocalFrequency(kernel){
  const a=readings.arms.shared_face,b=readings.arms.separate_ends;
  const trips=[a,b].map(p=>firstReturn(kernel,p.heads,central.faces));
  const near=assay(a.clock_clicks,trips[0]),far=assay(b.clock_clicks,trips[1]);
  const ratio=div(far.q,near.q);
  const changed=div(assay(readings.changed_remote_hand.clock_clicks,trips[1]).q,near.q);
  const excluded=n=>(Math.cosh(n*far.half[0]/1e5)/Math.cosh(n*near.half[1]/1e5))**2>ratio[1];
  let low=0,high=100;while(!excluded(high)){high*=2;if(high>1e8)throw Error('Unresolved cutoff.');}
  while(high-low>1){const m=Math.floor((high+low)/2);if(excluded(m))high=m;else low=m;}
  const cutoff=high/1e5;
  if(cutoff!==readings.first_excluded_grid_rate_per_central_radian[0])throw Error('Curvature grid differs from the exact interval replay.');
  return {title:'Switch the mouths and compare two-way frequencies',offCut:true,activeOffsets:[],
    description:'The same two owners carry the same clock settings. Observer 0 sends a signed field mark; the beacon opens a reply upon first local detection. Compare two enrolled pairs of mouths. Treating both flight times as distinct direct radial ranges would require independent optical evidence. The final control slows only the long-arm receiving hand.',
    rows:[
      ['First round trips, short / long (appointments)',trips.join(' / ')],
      ['Third marked returns on the central record',[a,b].map(p=>p.train.central_receipts.at(-1)[0]).join(' / ')],
      ['Long/short reciprocal spectral quotient',outward(ratio)],
      ['Conditional exclusion from this rate per central radian',cutoff.toFixed(5)],
      ['Only the long remote hand runs at half duty',outward(changed)],
    ]};
}
