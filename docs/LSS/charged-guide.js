import data from './data/charged-guide.json' with {type:'json'};
import {ElectricField,showFraction} from './electric-field.js';

const sides=face=>face.map((u,i)=>[u,face[(i+1)%face.length]]);
const key=(u,v)=>[Math.min(u,v),Math.max(u,v)].join(':');
const percent=x=>(100*x).toFixed(3)+'%';
const signed=x=>x.toFixed(5).replace('-','−');
const jointError=Math.sqrt(Math.log(2*192/0.01)/(2*data.shots));

function clock(panel) {
  const halfAngle=2*Math.asin(Math.SQRT2*jointError*4*Math.sqrt(3));
  const boxes=[(5-Math.sqrt(5))/2,(5+Math.sqrt(5))/2].map((gap,i)=>{
    const phase=panel.map(row=>Math.atan2(row[i][1]/data.shots-1/6,row[i][0]/data.shots-1/6));
    const advance=(phase[1]-phase[0]+2*Math.PI)%(2*Math.PI);
    if(advance<halfAngle || advance+halfAngle>Math.PI) throw Error('Unresolved port clock.');
    return [(advance-halfAngle)/gap,(advance+halfAngle)/gap];
  });
  return [Math.max(...boxes.map(b=>b[0])),Math.min(...boxes.map(b=>b[1]))];
}

export function chargedGuide(kernel,camera) {
  if(camera.run!=='level2'||camera.release!=='20261203-electric-seams-v1') throw Error('Wrong charged guide camera.');
  const [inner,outer]=data.guide;
  const cells=new Map(camera.cells.map(c=>[c.offset,c]));
  const edges=[...new Map(data.faces.flatMap(sides).map(e=>[key(...e),e])).values()];
  for(const [a,b] of [...edges,data.dimer]) {
    const p=cells.get(a)?.neighbors.find(n=>n.offset===b&&n.enrolled&&n.verified);
    const back=cells.get(b)?.neighbors[p?.reverse_slot];
    if(!p || !back?.verified || back.offset!==a || back.service_rank!==p.service_rank) throw Error('Unverified charged guide bond.');
  }
  function read(tag) {
    const field=new ElectricField(edges,data.faces);
    const stocks=new Map([[BigInt(inner),4],[BigInt(outer),tag]]);
    const hop=field.compare(kernel,'exchange',stocks,inner,outer,0);
    if(hop.term.left!==tag||hop.term.right!==4) throw Error('Tag failed the reciprocal exchange.');
    field.step();
    return {q:hop.term.changeThirds,mark:field.read(...data.inner_tap)};
  }
  const tagged=read(1),quiet=read(4);
  if(quiet.mark.n!==0n || tagged.q!==1 || !tagged.mark.n) throw Error('Unresolved electric mark.');
  const intervals=Object.fromEntries(Object.entries(data.clock_counts).map(([k,p])=>[k,clock(p)]));
  const t=intervals.release.reduce((a,b)=>a+b)/2;
  const predicted=[-1,1].map(f=>{
    const delta=((f+tagged.q)**2-f**2)/2;
    const w=Math.sqrt(1+delta**2);
    return Math.sin(w*t/2)**2/w**2;
  });
  const currents=data.direction_counts.map(([a,b])=>(a-b)/(2*data.shots));
  const ratios=['even','odd'].map(k=>{
    const inner=intervals[k+'_inner'],outer=intervals[k+'_outer'];
    const lo=inner[0]/outer[1],hi=inner[1]/outer[0];
    if(lo>1||hi<1) throw Error('Stationary clock controls differ from their reference.');
    return lo.toFixed(4)+' to '+hi.toFixed(4);
  });
  return {title:'Read a moving charge beside the weighed source',activeOffsets:[...new Set([...data.guide,...data.dimer,...data.inner_tap])],
    description:'An existing red single is released from observer 81 towards 83. After the free dwell another electric seam tells whether it arrived. Changing a signed winding changes that chance. Switching the neighbouring pair between two energy levels leaves the forecast unchanged. Two matched phase controls keep the terminal electric reading identical and reverse the material current.',
    rows:[
      ['Private electric step for inner charge / no charge',showFraction(tagged.mark)+' / '+showFraction(quiet.mark)],
      ['Clock forecast at reversed windings',predicted.map(percent).join(' / ')],
      ['Recorded electric hits, lower source level',data.charged_counts[0].map(n=>percent(n/data.shots)).join(' / ')],
      ['Recorded electric hits, higher source level',data.charged_counts[1].map(n=>percent(n/data.shots)).join(' / ')],
      ['Inward current at identical endpoint records',currents.map(signed).join(' / ')],
      ['Inner / outer clock intervals, lower and higher source levels',ratios.join(' · ')],
    ]};
}
