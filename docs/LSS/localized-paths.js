import archive from './data/localized-paths.json' with {type:'json'};
import {ElectricField,materialTerms,rational,showFraction} from './electric-field.js';

const seam=(a,b)=>a<b?[a,b]:[b,a];
const assert=(pass,message)=>{if(!pass)throw Error(message);};

function apparatus(data) {
  const faces=data.faces;
  const edges=new Map();
  for(const f of data.faces) for(let i=0;i<f.length;i++){
    const pair=seam(f[i],f[(i+1)%f.length]);
    edges.set(pair.join(),pair);
  }
  return new ElectricField([...edges.values()],faces);
}

function bearings(kernel,data) {
  const patterns=[], sentinels=[], first=[];
  for(let j=0;j<3;j++) {
    const beam=apparatus(data), head=data.heads[j];
    const stocks=new Map(head.map((u,i)=>[BigInt(u),data.inputs[j][i]]));
    beam.compare(kernel,'exchange',stocks,...head,0);
    let angular,adjacent;
    for(let t=0;t<=6;t++){
      const panel=data.ports.map(p=>beam.read(...p));
      if(!angular && panel.some(v=>v.n))angular=panel.map(v=>Number(v.n!==0n)).join('');
      if(j && adjacent===undefined && beam.read(...data.heads[0]).n)adjacent=t;
      if(j===0) for(const [pair,k,unit] of data.expectedSentinels){
        if(t===k){
          const read=beam.read(...pair);
          // Original-stock pilot has current −1 relative to the source receipt's +1 calibration.
          const oriented=showFraction({n:-read.n,d:read.d});
          assert(oriented===unit,'The independent in-flight monitor missed its signed mark.');
          sentinels.push(oriented);
        } else if(t<k)assert(!beam.read(...pair).n,'Monitor saw an early pilot.');
      }
      beam.step();
    }
    if(j){patterns.push(angular); first.push(adjacent);}
  }
  assert(patterns.join()==='110,011' && first.join()==='6,3','Private contacts or angular calibration changed.');
  return {patterns,first,sentinels};
}

function materialShot(kernel,data,stock,launch,branch,lag) {
  const beam=apparatus(data);
  const [from,offer]=data.launch, [guard,shared]=data.guard;
  assert(shared===offer,'The emitted material tag cannot enter the registered gate.');
  const stocks=new Map([[BigInt(from),6],[BigInt(offer),4],[BigInt(guard),stock]]);
  if(launch)beam.compare(kernel,'exchange',stocks,from,offer,0);
  let far,angular,change;
  for(let t=0;t<=6;t++){
    if(t===lag){
      const result=beam.compare(kernel,'repair',stocks,...data.guard,branch);
      change=result.term.changeThirds;
    }
    const z=beam.read(...data.heads[2]);
    if(far===undefined && (z.n<0n?-z.n:z.n)*3000n>=z.d)far=t;
    const panel=data.ports.map(p=>beam.read(...p));
    if(!angular && panel.some(v=>v.n))angular=panel.map(v=>Number(v.n!==0n)).join('');
    beam.step();
  }
  return {far,angular,change};
}

function elapsed(counts,n) {
  const result=[];
  for(const [x,y] of counts) {
    const raw=Math.atan2(y/n-1/6,x/n-1/6);
    const last=result.at(-1);
    const next=last===undefined?raw:raw+2*Math.PI*Math.round((last-raw)/(2*Math.PI));
    if(last!==undefined)assert(next>last && next-last<Math.PI,'The far hand is unresolved.');
    result.push(next);
  }
  const gain=(5-Math.sqrt(5))/2 * Math.PI/6;
  return result.map(x=>(x-result[0])/gain);
}

export function localizedPaths(kernel,data=archive) {
  const {patterns,first}=bearings(kernel,data);
  for(const stock of [0,4]){
    const blank=materialShot(kernel,data,stock,false,0,0);
    assert(!blank.angular && blank.far===undefined && blank.change===0,'A launch-withheld arm lit the receiver.');
  }
  const direct=materialShot(kernel,data,4,true,0,0), terms=materialTerms(kernel,'repair',0,6);
  let earlyWeight=0,bright,late;
  for(const [branch,term] of terms.entries()) {
    const shot=materialShot(kernel,data,0,true,branch,0);
    if(shot.far<direct.far){bright=shot;earlyWeight+=term.amplitudeHalves**2;}
    if(shot.change)late=materialShot(kernel,data,0,true,branch,1);
  }
  assert(earlyWeight===2 && bright.angular==='101' && direct.angular==='110' &&
    direct.far===4 && bright.far===3 && late.far===4 && late.angular===direct.angular,
    'Material-conversion control failed.');
  // The first three absolute F readings identify a blank reference locally.
  // No microscopic birth label or remote source reading enters this test.
  const blankByPrefix=new Map(data.absoluteFar.blank.map(word=>[word.slice(0,3).join(),word]));
  assert(blankByPrefix.size===4,'Far receiver lost its local reference templates.');
  for(const [name,hit] of [['direct',direct.far],['converted',bright.far]]){
    for(const word of data.absoluteFar[name]){
      const blank=blankByPrefix.get(word.slice(0,3).join());
      assert(blank && word.findIndex((x,i)=>x!==blank[i])===hit,'Absolute local records cannot identify the arriving mark.');
    }
  }
  const phases=elapsed(data.clock,data.shots);
  return {title:'Time a signal that scatters at the source',offCut:true,activeOffsets:[],
    description:'Three separate Level 202 contacts compare marked signals. Injecting a compensated double opens a local conversion only beside the vacancy. The far clock and two different direction records identify the resulting advance. The source and probe interact at the booked contact. The proper metric interpretation remains open.',
    rows:[
      ['Near / far first private return legs',first.join(' / ')+' updates'],
      ['Port energy supports for two original-stock replies',patterns.join(' / ')],
      ['Far first mark, ordinary / converted',[direct.far,bright.far].join(' / ')+' updates'],
      ['Chance of early receipt, reference / vacancy','0 / '+showFraction(rational(earlyWeight,4))],
      ['Far clock, converted / ordinary',phases[bright.far].toFixed(3)+' / '+phases[direct.far].toFixed(3)+' local pulse units'],
      ['First port energy supports, ordinary / converted',direct.angular+' / '+bright.angular],
      ['Withheld launch / one-update conversion hold','dark / '+late.far+' updates'],
    ]};
}
