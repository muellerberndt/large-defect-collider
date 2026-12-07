import {ElectricField,rational,showFraction} from './electric-field.js';
import receipt from './data/central-capacity.json' with {type:'json'};
import material from './data/source-front.json' with {type:'json'};

const sides=ring=>ring.map((u,i)=>[u,ring[(i+1)%ring.length]]);
const key=(u,v)=>u<v?u+','+v:v+','+u;
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
const mv=(a,v)=>a.map(row=>dot(row,v));
const fraction=s=>{const [a,b=1]=s.split('/').map(Number);return a/b;};

function solve(matrix,values) {
  const rows=matrix.map((r,i)=>[...r,values[i]]);
  for (let i=0;i<rows.length;i++) {
    let pivot=i;
    for(let j=i+1;j<rows.length;j++) if(Math.abs(rows[j][i])>Math.abs(rows[pivot][i])) pivot=j;
    if(Math.abs(rows[pivot][i])<1e-9) throw Error('The local clock window has lost a mode.');
    [rows[i],rows[pivot]]=[rows[pivot],rows[i]];
    const gain=rows[i][i];
    rows[i]=rows[i].map(x=>x/gain);
    for(let j=0;j<rows.length;j++) if(j!==i) {
      const weight=rows[j][i]; rows[j]=rows[j].map((x,k)=>x-weight*rows[i][k]);
    }
  }
  return rows.map(r=>r.at(-1));
}

function outsideReadings(control) {
  const slots=new Map(material.sampled.map(([u,,links])=>[u,new Map(links)]));
  const cycles=new Map();
  for(const [home,ports] of slots) for(const [slot] of ports){
    let u=home,s=slot;
    const face=[];
    while(!face.includes(u)&&slots.get(u)?.has(s)){
      const v=slots.get(u).get(s);
      const back=[...slots.get(v)??[]].find(([,peer])=>peer===u);
      if(!back) break;
      face.push(u); u=v; s=(back[0]+1)%3;
    }
    if(u!==home||s!==slot||face.length<3) continue;
    const j=face.indexOf(Math.min(...face));
    const ring=[...face.slice(j),...face.slice(0,j)];
    cycles.set(ring.join(','),ring);
  }
  const faces=[...cycles.values()];
  const seams=new Map(faces.flatMap(sides).map(p=>[key(...p),p]));
  const wind=sides(control.ring).map(([u,v])=>[u,v,rational(3)]);
  const field=new ElectricField([...seams.values()],faces,wind);
  const local=[],changed=new Set();
  for(let i=0;i<control.appointments;i++){
    local.push(showFraction(field.read(control.ring[0],control.ring[1])));
    control.all_monitored_ports.forEach(([u,v],k)=>{if(field.read(u,v).n!==0n) changed.add(k);});
    field.step();
  }
  if(local.join(',')!==control.own_readings.join(',')) throw Error('Exterior control disagrees with its local readings.');
  return {local,changed:changed.size};
}

export function centralCapacity() {
  const faces=receipt.faces, ports=new Map(material.sampled.map(([u,,peers])=>[u,new Set(peers.map(x=>x[1]))]));
  const faceSides=faces.map(sides);
  for(const ring of faceSides) for(const [u,v] of ring)
    if(!ports.get(u)?.has(v)||!ports.get(v)?.has(u)) throw Error('Unenrolled source face.');
  const seamKeys=new Set(faceSides.flat().map(([u,v])=>key(u,v)));
  const incidence=(u,v)=>faceSides.map(f=>f.reduce((a,[x,y])=>a+(x===u&&y===v?1:(x===v&&y===u?-1:0)),0));
  const rows=[...seamKeys].map(s=>incidence(...s.split(',').map(Number)));
  const M=faces.map((_,i)=>faces.map((__,j)=>(i===j?2:0)-rows.reduce((s,r)=>s+r[i]*r[j],0)/9));
  const histories=receipt.reader_seams.map(([u,v])=>{
    const tap=incidence(u,v);
    return Array.from({length:6},(_,j)=>{
      let first=Array.from({length:3},(_,k)=>+(j===k));
      let second=Array.from({length:3},(_,k)=>+(j===k+3));
      const samples=[];
      for(let i=0;i<6;i++){
        samples.push(dot(tap,first)/3);
        [first,second]=[second,mv(M,second).map((x,k)=>x-first[k])];
      }
      return samples;
    });
  });
  const classes=new Set(), work=new Set(), first=[new Set(),new Set()];
  for(const word of receipt.words){
    const labels=histories.map((columns,i)=>{
      const trace=word.first_six[i];
      first[i].add(trace.join(','));
      const z=solve(columns.map((_,j)=>columns.map(col=>col[j])),trace.map(fraction));
      const x=z.slice(0,3),y=z.slice(3),u=(x[0]-x[2])/2,v=(y[0]-y[2])/2;
      const total=dot(x,x)+dot(y,y)-dot(x,mv(M,y));
      const anti=2*(u*u+v*v-4*u*v/3);
      return [Math.round((total-anti)/19),Math.round(anti/18)].join(',');
    });
    if(labels[0]!==labels[1]||labels[0]!==word.energies.join(',')) throw Error('Two local power readings disagree.');
    classes.add(labels[0]); work.add(+word.work);
  }
  const outside=receipt.outside_control;
  if(outside.all_monitored_ports.some(([u,v])=>!seamKeys.has(key(u,v))) ||
     sides(outside.ring).some(([u,v])=>seamKeys.has(key(u,v)))) throw Error('Outer face enters the receivers’ aperture.');
  const remote=outsideReadings(outside);
  const packing=receipt.area_scaling_control, cells=20n*4n**202n;
  if(String(cells)!==packing.cells) throw Error('Level-202 count changed.');
  const budget=cells*BigInt(packing.work_per_cell), [num,den]=packing.unit_error.split('/').map(BigInt);
  let radius=1n<<BigInt(Math.ceil(budget.toString(2).length/2));
  for(let next=(radius+budget/radius)/2n;next<radius;next=(radius+budget/radius)/2n) radius=next;
  if(radius*radius<budget) radius++;
  const bins=1n+(8n*radius*den+3n*num-1n)/(3n*num);
  const bitBound=(bins**3n).toString(2).length;
  if(String(bins)!==packing.bins_per_launch_direction||bitBound!==packing.public_information_strict_upper_bits)
    throw Error('Central capacity packing bound changed.');
  return {title:'Read two independent windings without a launch clock',offCut:true,activeOffsets:[],
    description:'Observer 0 and its beacon each read six signed electric increments on one enrolled seam. Two separate material writers restore their stocks after winding. Compare the recovered records when the launch appointment is announced and when it can be arbitrarily old. A further equal-work write on a disjoint face reaches its own reader. A separate bound grants 54 work units per screen cell and error of one part in 100 million in each signed increment.',
    rows:[
      ['Source work levels in this preparation',[...work].sort((a,b)=>a-b).join(', ')],
      ['Words at a known first appointment / robust words at unknown age',first[0].size+' / '+classes.size],
      ['Aligned / delayed maximum difference for opposite writes',receipt.opposite_writes.aligned_max_difference.toFixed(3)+' / '+receipt.opposite_writes.delayed_max_difference.toFixed(3)],
      ['Outer writer’s first two readings / central port orientations affected',remote.local.slice(0,2).join(' → ')+' / '+remote.changed],
      ['One free launch at fixed precision, Level 202 budget','fewer than '+bitBound+' bits'],
    ]};
}
