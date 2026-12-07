import {materialTerms} from './electric-field.js';

// Earlier contacts of the two surviving births, ordered by the archived rank.
const owners=[1597173349,1597173351,1597173354,1597173357,1597173365,1597173370];
const book=[[0,5],[0,3],[0,1],[2,3],[2,4]];
const load=x=>x===0?0:x===6?2:1;
const grid=()=>Array.from({length:3},()=>[0,0,0]);

export function modularGuards(kernel,camera) {
  for(const [k,[a,b]] of book.entries()) {
    const [u,v]=[owners[a],owners[b]].sort((x,y)=>x-y);
    if(!camera.gateways.some(g=>g.a===u&&g.b===v&&g.rank===4+k)) throw Error('Guard booking differs');
  }
  const ordinary=grid(),held=grid();
  function contact(a,b) {
    const [out]=materialTerms(kernel,'exchange',a,b);
    const odd=(out.left===a&&out.right===b&&out.changeThirds===0)?0:0.5;
    return 8*(load(a)-load(b))**2+odd;
  }
  let joined=0,separated=0,returned=0,count=0;
  for(const a of [0,6]) for(const b of [0,6]) for(let g=0;g<7;g++) for(let h=0;h<7;h++) {
    // A designated birth requires an opening double/vacancy in either orientation.
    const stock=[a,6-a,b,g,6-b,h];
    let branches=[{stock,probability:1}];
    for(const [k,[i,j]] of book.entries()) {
      branches=branches.flatMap(branch=>materialTerms(kernel,'repair',branch.stock[i],branch.stock[j])
        .filter(t=>(t.coin!==null)===(k===2||k===4))
        .map(t=>{
          const next=[...branch.stock];
          next[i]=t.left; next[j]=t.right;
          return {stock:next,probability:branch.probability*(t.amplitudeHalves/2)**2};
        }));
      if(!branches.length)break;
    }
    if(!branches.length)continue;
    if(branches.reduce((sum,x)=>sum+x.probability,0)!==1)throw Error('Partial guard-book acceptance');
    const i=load(g),j=load(h);
    count++; ordinary[i][j]++;
    const levels=a===0?[0,4]:[6,5];
    const delta=a===b&&levels.includes(g)&&levels.includes(h)?(g===h?-1:1):0;
    held[i][j]+=1+delta;
    // The hub's other birth endpoint keeps orthogonal records of its branches.
    // The fixed guard in each opening makes its contact reading a product measurement.
    for(const branch of branches) {
      const [hub,,,shared,,privateGuard]=branch.stock;
      const [forward]=materialTerms(kernel,'exchange',hub,privateGuard);
      const [undo]=materialTerms(kernel,'exchange',forward.left,forward.right);
      const weight=delta*branch.probability;
      separated+=weight*contact(hub,shared);
      joined+=weight*contact(forward.left,shared);
      returned+=weight*contact(undo.left,shared);
    }
  }
  let charge=0;
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(ordinary[i][j]) {
    charge-=(held[i][j]-ordinary[i][j])*Math.log(ordinary[i][j]/count)/count;
  }
  return {title:'Read the modular charge of two guards',activeOffsets:[owners[0],owners[3],owners[5]],
    description:'Both births form in these fresh preparations on the archived five contacts. Each guard keeps its own distribution. Comparing their two opening loads gives a positive modular charge at the ordinary reference. One booked exchange puts the guards on the same contact. Returning the guard restores the original material reading.',
    rows:[['Accepted openings',String(count)],['Joint modular change',charge.toFixed(8)+' nats'],
          ['Joined contact energy change',(joined/count).toFixed(8)+' exchange units'],
          ['Separated / returned contact contrast',[separated,returned].map(x=>String(x/count)).join(' / ')]]};
}

// Raw pulse intervals at the fixture radii 2, 4, 7 and 12. The inner sender
// emits 100000000 ticks apart in every arm. Data from radial_clock_ruler/receipt.json.
export function shellScaling() {
  const pulses=[[102247472, 103195691, 103718733], [104118720, 105834831, 106776308]];
  const values=pulses.map(gaps=>{
    const [y4,y7,y12]=gaps.map(g=>(g/100000000)**2);
    return {slope:((y7-y4)/3)/((y4-1)/2),predicted:1+(y4-1)*(1/2-1/12)/(1/2-1/4),y12};
  });
  return {title:'Test the inverse-square shell theorem',offCut:true,activeOffsets:[],
    description:'Twice as many radial segments in series and four equal angular channels in parallel halve a shell’s response to the same source. Across twice the distance, the inferred radial gradient falls to one quarter. In the separate spherical-dust fixture the two inner clocks predict the fourth clock’s squared lapse ratio.',
    rows:[['Secant ratio, radii 4 to 7 over 2 to 4',values.map(v=>v.slope.toFixed(6)).join(' / ')],
          ['Spherical prediction','2/7'],['Held source at radius 12, forecast / read',values[1].predicted.toFixed(6)+' / '+values[1].y12.toFixed(6)]]};
}

// Published NGC 3198 rows: radius, observed speed and error, gas, unit-M/L disk.
export function galaxyPopulation() {
  function target([r,v,e,gas,disk]) {
    return [v-e,v,v+e].map(speed=>r*(speed*speed-gas*gas-0.5*disk*disk));
  }
  const inner=target([20.05,154,2,39.83,96.40]);
  const outer=target([40.10,150,2,47.48,64.84]);
  return {title:'Compare the population needed at two galaxy radii',offCut:true,activeOffsets:[],
    description:'SPARC records light from orbiting gas in NGC 3198. Subtract the tabulated baryonic rotation contributions at a disk mass-to-light ratio of 0.5. For an additional spherical source, the unknown gravitational mass of one unit cancels between the two rings. These are astronomical targets for a population model.',
    rows:[['Inner / outer radius','20.05 / 40.10 kpc'],['Required outer / inner excess mass',(outer[1]/inner[1]).toFixed(3)],
          ['Varying the two speeds within quoted errors',(outer[0]/inner[2]).toFixed(3)+' to '+(outer[2]/inner[0]).toFixed(3)],
          ['Constant enclosed source / linear growth','1 / 2']]};
}

// Level 2 signed meter strokes in quarters of a material work unit. Each outward
// book moves a vacancy to 304. Each arm has a different original reservoir.
// Source: reciprocal_seam/openwave/row_26/guard_reconstruction/joint-exterior.json
const workBooks=[
  {route:[304,307,305,316,310,229,237], quarters:[6,11,0,0,0,68,0,0,-1,-12,-6]},
  {route:[304,307,305,316,319], quarters:[6,11,0,34,-1,-12,-6]},
  {route:[304,88,91,89,94], quarters:[0,-2,0,0,-2,2,0]},
];

export function reservoirWork(kernel,camera) {
  const cells=new Map(camera.cells.map(c=>[c.offset,c]));
  const exchange=materialTerms(kernel,'exchange',0,4);
  const diagonal=exchange.filter(t=>t.left===0 && t.right===4 && t.changeThirds===0)
    .reduce((sum,t)=>sum+t.amplitudeHalves/2,0);
  const unlikeOdd=(1-diagonal)/2;
  const closed=workBooks.map(({route,quarters})=>{
    for(let i=1;i<route.length;i++) {
      if(!cells.get(route[i-1]).neighbors.some(p=>p.offset===route[i] && p.enrolled && p.verified))
        throw Error('Different reservoir path');
    }
    const degree=cells.get(route.at(-1)).neighbors.filter(p=>p.enrolled).length;
    const work=quarters.reduce((sum,v)=>sum+v,0)/4;
    if(work!==25-degree*(8+unlikeOdd))throw Error('The reservoir ledger missed a changed contact');
    return work;
  });
  const show=x=>String(x).replace('-','−');
  const [positive,negative]=closed.slice(1);
  const weight=-negative/(positive-negative);
  return {title:'Weigh the same guard with three reservoirs',activeOffsets:[304,237,319,94],
    description:'Three matched preparations put the vacancy at the same guard. The guard gains 25 material units every time. Sum the signed work strokes against each preparation’s own starting reading, then compare with the guard gain minus the energy lost at its reservoir. The last two books can be mixed to give zero mean material work.',
    rows:[['Reservoir 237 / 319 / 94, total work',closed.map(show).join(' / ')],
          ['Second book in a zero-mean mixture',(100*weight).toFixed(3)+'%'],
          ['Mean work of that mixture',show(weight*positive+(1-weight)*negative)],
          ['Exterior gravitational mass from these strokes','Open']]};
}
