import {ElectricField,materialTerms,rational,showFraction} from './electric-field.js';

// This fresh two-source comparison uses the enrolled face and reference links
// in the registered radius-82 camera. All sharp stocks and absolute fields
// are independently prepared. Camera ranks certify the source geometry.
const donor=1597173463n;
const face=[1597173462n,1597173417n,1597173422n,1597173410n,1597173457n,1597173468n];
const [red,green,blue]=[1597173460n,1597173461n,1597173416n];
const rim=face.map((a,i)=>[a,face[(i+1)%face.length]]);
const edges=[...rim,[donor,face[0]],[donor,red],[donor,green],[red,blue]];
const sites=[...new Set(edges.flat())];
const receiver=rim[3];
const plus=(x,n)=>rational(x.n+BigInt(n)*x.d,x.d);
const minus=(x,y)=>rational(x.n*y.d-y.n*x.d,x.d*y.d);

function checkCharge(kernel,{stocks,field}) {
  for (const site of sites) {
    const value=field.enclosed([site]);
    if (value.n!==value.d*BigInt(kernel.electric_charge_thirds(stocks.get(site)))) {
      throw Error('Unbalanced preparation in signed-collar comparison.');
    }
  }
}

function prepare(kernel,[a,b],leftDouble,pulse) {
  const field=new ElectricField(edges,[face],[[donor,red,rational(-2)],
    [donor,green,rational(-1)],[red,blue,rational(-1)]]);
  function addLink(x,y,n) {field.write(x,y,plus(field.read(x,y),n));}
  // Construct one common outgoing field with the negative charge at b.
  if (b!==donor) {
    const end=face.indexOf(b);
    if (end<0) throw Error('Unknown second source rail.');
    addLink(donor,face[0],3);
    for (let i=0;i<end;i++) addLink(face[i],face[i+1],3);
  }
  // Move the charge reference to a in the left-double launch. Its chosen
  // strictly positive transfer then restores exactly the common outgoing field.
  if (leftDouble) addLink(a,b,-3);
  if (pulse) for (const [x,y] of rim) addLink(x,y,1);
  const stocks=new Map(sites.map(site=>[site,0]));
  for (const [site,stock] of [[red,1],[green,2],[blue,3],[leftDouble?a:b,6]]) stocks.set(site,stock);
  const arm={field,stocks};
  checkCharge(kernel,arm);
  const branch=materialTerms(kernel,'repair',stocks.get(a),stocks.get(b)).findIndex(t=>
    t.left===4 && t.right===5 && t.coin===0);
  const birth=field.compare(kernel,'repair',stocks,a,b,branch);
  if (birth.term.amplitudeHalves!==1 || birth.term.collar!==(leftDouble?2:-2)) {
    throw Error('The matched strict exit and signed readback failed.');
  }
  checkCharge(kernel,arm);
  return {...arm,birth};
}

function snapshot({stocks,field,birth}) {
  const magnetic=field.faces.values().next().value.magnetic;
  return {sign:birth.term.collar, magnetic, electric:field.read(...receiver),
    word:[...sites.map(s=>String(stocks.get(s))),...edges.map(([a,b])=>showFraction(field.read(a,b))),showFraction(magnetic)]};
}

function advance(kernel,arm,step) {
  for (const [a,b] of edges) {
    const {term,before}=arm.field.compare(kernel,'repair',arm.stocks,a,b,0);
    if (term.left!==before[0] || term.right!==before[1] || term.amplitudeHalves!==2 ||
        term.coin!==null || term.collar!==null || term.changeThirds!==0) throw Error('Unexpected new material write.');
  }
  arm.field.step(step);
  checkCharge(kernel,arm);
}

export function measureRow30Collar(kernel,camera) {
  for (const [x,y] of edges) {
    if (!camera.gateways.some(g=>g.rank!==null && ((g.a===Number(x)&&g.b===Number(y)) || (g.a===Number(y)&&g.b===Number(x))))) {
      throw Error('The matched collar test requires every enrolled chart edge.');
    }
  }
  return [[face[0],donor],[face[1],face[2]]].map(pair=>{
    const arms=[prepare(kernel,pair,true,false),prepare(kernel,pair,false,false),
      prepare(kernel,pair,true,true),prepare(kernel,pair,true,false),prepare(kernel,pair,true,true)];
    const reads=[];
    for (let lag=0;lag<=4;lag++) {
      const [left,right,pulse,off,offPulse]=arms.map(snapshot);
      if (left.word.some((val,i)=>val!==right.word[i])) throw Error('Opposite collars left distinguishable outgoing matter or field.');
      if (lag===0 || lag===1 || lag===4) reads.push({lag,collarReadback:[left.sign,right.sign],
        completeMaterialAndFieldWordsEqual:true,receiverElectric:[showFraction(left.electric),showFraction(right.electric)],
        faceMagnetic:[showFraction(left.magnetic),showFraction(right.magnetic)],
        pulseMinusBaselineMagnetic:showFraction(minus(pulse.magnetic,left.magnetic)),
        pulseMinusBaselineElectric:showFraction(minus(pulse.electric,left.electric)),
        curlOffPulseMinusBaselineMagnetic:showFraction(minus(offPulse.magnetic,off.magnetic))});
      if (lag<4) arms.forEach((arm,i)=>advance(kernel,arm,i>=3?rational(0):rational(1,3)));
    }
    const gate=camera.gateways.find(g=>g.a===Number(pair[0]) && g.b===Number(pair[1]));
    if (!gate?.strict) throw Error('The comparison source is not a registered strict seam.');
    return {sourceOffsets:pair.map(Number),sourceRank:gate.rank,receiverOffsets:receiver.map(Number),
      heraldProbability:'1/4 in either preparation',reads};
  });
}
