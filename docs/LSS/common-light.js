import archive from './data/common-light.json' with {type:'json'};
import {ElectricField, materialTerms, rational, showFraction} from './electric-field.js';

const ensure=(good,reason)=>{if(!good)throw new Error(reason);};
const pairs=face=>face.map((a,i)=>[a,face[(i+1)%face.length]]);
const minus=(x,y)=>rational(x.n*y.d-y.n*x.d,x.d*y.d);
const key=(a,b)=>a<b?a+','+b:b+','+a;
const scaled=(x,n)=>rational(x.n*BigInt(n),x.d);

function meter(kernel,data) {
  const edges=new Map();
  for(const face of data.faces)for(const [a,b] of pairs(face))edges.set(key(a,b),[a,b]);
  function copy(stock,guard){
    const beam=new ElectricField([...edges.values()],data.faces), owner=new Map();
    for(const [u,v] of edges.values()){owner.set(BigInt(u),4);owner.set(BigInt(v),4);}
    for(const [u,v] of [data.clock_tether,data.pilot_tether]){owner.set(BigInt(u),1);owner.set(BigInt(v),4);}
    owner.set(BigInt(data.heads[0][0]),stock);owner.set(BigInt(data.guard[0]),guard);
    const exchange=(a,b)=>beam.compare(kernel,'exchange',owner,a,b,0);
    // The full native tour, side swap, reverse tour and side swap restore
    // the stocks while leaving oriented circulation on this face.
    function wind(face,tether,sign){
      const original=new Map(owner), prior=beam.read(...pairs(face)[0]);
      const run=sense=>{
        const ring=sense>0?face:[...face].reverse(),ix=ring.indexOf(tether[0]);
        const steps=pairs([...ring.slice(ix),...ring.slice(0,ix)]);
        for(const [a,b] of [...steps,tether,...steps.toReversed(),tether])exchange(a,b);
      };
      run(1);
      const diff=minus(beam.read(...pairs(face)[0]),prior);
      ensure(diff.d===1n && (diff.n===1n||diff.n===-1n),'Stock tour is electrically silent.');
      if(Number(diff.n)!==sign){run(-1);run(-1);}
      ensure(minus(beam.read(...pairs(face)[0]),prior).n===BigInt(sign) &&
        [...original].every(([u,s])=>owner.get(u)===s),'Oriented pilot failed to restore material.');
    }
    function convert(z){
      const [a,b]=data.guard;
      const terms=materialTerms(kernel,'repair',owner.get(BigInt(a)),owner.get(BigInt(b)));
      const branch=terms.findIndex(term=>term.changeThirds===z);
      ensure(branch>=0,'Native source has no such conversion.');
      beam.compare(kernel,'repair',owner,a,b,branch);
    }
    return {beam,exchange,wind,convert};
  }
  function series(index,stock,z,ring=0,clock=false,inject=true){
    const c=copy(stock,z===-3?0:4);
    if(clock)c.wind(data.receiver_face,data.clock_tether,1);
    if(ring)c.wind(data.source_face,data.pilot_tether,ring);
    if(inject){
      c.exchange(...data.heads[index]);
      if(index===0)c.convert(z);
    }
    const records=[];
    for(let t=0;t<=7;t++){
      records.push(data.heads.map(h=>c.beam.read(...h)));
      c.beam.step();
    }
    return records;
  }
  return series;
}

function phaseHand(face,head,numerator,denominator) {
  const edges=pairs(face),h=rational(numerator,denominator);
  const beam=new ElectricField(edges,[face],edges.map(([a,b])=>[a,b,rational(1)]));
  const start=beam.read(...head), cosine=1-face.length*(numerator/denominator)**2/2;
  const theta=Math.acos(cosine),phase=[],flux=[];
  let previous=1;
  for(let t=0;t<=14;t++){
    const read=beam.read(...head),value=Number(read.n*start.d)/Number(read.d*start.n);
    const raw=Math.atan2((previous-cosine*value)/Math.sin(theta),value);
    const last=phase.at(-1);
    phase.push(last===undefined?raw:raw+2*Math.PI*Math.round((last-raw)/(2*Math.PI)));
    flux.push(value);previous=value;beam.step(h);
  }
  return {flux,phase:phase.map(x=>x-phase[0]),theta};
}

export function commonLight(kernel,data=archive) {
  const pulse=meter(kernel,data), quiet=pulse(0,5,0);
  const double=pulse(0,6,0), converted=pulse(0,6,-3);
  ensure(double.every((row,i)=>row.every((v,j)=>showFraction(v)===showFraction(quiet[i][j]))),
    'Equal-charge launches no longer share a direct wave.');
  const relays=[quiet,pulse(1,6,0),pulse(2,6,0)];
  function navigate(first,order,hold=0){
    let home=0,prior=first;
    for(const station of order){
      const delta=prior.findIndex(row=>{
        const q=row[station];
        return (q.n<0n?-q.n:q.n)*2000000n>=q.d;
      });
      ensure(delta>=0,'A registered station missed its private return.');
      home+=delta+(station===1?hold:0);prior=relays[station];
    }
    return home;
  }
  const directions=[[1,2,0],[2,1,0]];
  const ordinary=directions.map(order=>navigate(quiet,order));
  const bright=directions.map(order=>navigate(converted,order));
  const held=directions.map(order=>navigate(converted,order,1));
  ensure(ordinary.join()==='13,13' && bright.join()==='8,12' && held.join()==='9,13',
    'Reversed circuit or wait differs from the measured return.');
  const sender=phaseHand(data.source_face,data.heads[0],1,3);
  const receiver=phaseHand(data.receiver_face,data.heads[2],1,3);
  const slower=phaseHand(data.receiver_face,data.heads[2],1,4);
  const decode=t=>Math.round(sender.phase[t]/sender.theta);
  for(const t of [...ordinary,...bright,...held])ensure(decode(t)===t,'Source clock lost its local phase.');
  const noMark=pulse(0,6,0,0,true,false), codes=[];
  for(const z of [0,-3]){
    for(const sign of [-1,0,1]){
      const live=pulse(0,6,z,sign,true);
      const code=scaled(minus(live[3][2],noMark[3][2]),-729);
      ensure(code.n===BigInt(sign+(z===-3?3:0)) && code.d===1n,'The far clock cannot read its independent signed pilot.');
      codes.push(Number(code.n));
    }
  }
  const secondEmission=sender.flux.findIndex(x=>x<0);
  const pilotPlus=pulse(0,6,-3,1,true), pilotMinus=pulse(0,6,-3,-1,true);
  // Integrate the measured signed winding twice. The oriented injection
  // seam borders just this one live face. The wave's two known boundary
  // values at emission start the causal reconstruction at each receiver.
  const reconstructed=[quiet[0]];
  let preceding=reconstructed[0];
  for(let t=0;t<quiet.length-1;t++){
    const next=reconstructed.at(-1).map((entry,j)=>{
      const twiceW=minus(pilotPlus[t][j],pilotMinus[t][j]);
      const delta=minus(scaled(entry,2),preceding[j]);
      return rational(delta.n*6n*twiceW.d+twiceW.n*delta.d,delta.d*6n*twiceW.d);
    });
    preceding=reconstructed.at(-1);reconstructed.push(next);
  }
  ensure(reconstructed.every((row,t)=>row.every((v,j)=>showFraction(v)===showFraction(quiet[t][j]))),
    'The measured winding cannot predict the independent direct transfer.');
  const pilotLoop=directions.map(order=>navigate(reconstructed,order));
  const firstReceipt=pilotPlus.findIndex((row,t)=>minus(row[2],pilotMinus[t][2]).n!==0n);
  const secondReceipt=firstReceipt+secondEmission;
  const sourceInterval=sender.phase[secondEmission]-sender.phase[0];
  const frequency=[receiver,slower].map(x=>(x.phase[secondReceipt]-x.phase[firstReceipt])/sourceInterval);
  ensure(firstReceipt===3 && secondEmission===2 && secondReceipt===5,'Two signed marks missed their clock windows.');
  const weight=materialTerms(kernel,'repair',0,6).reduce((n,t)=>n+(t.changeThirds===-3?t.amplitudeHalves**2:0),0)/4;
  const mean=ordinary.map((x,i)=>x*(1-weight)+bright[i]*weight);
  return {title:'Reverse a clocked signal circuit',offCut:true,activeOffsets:[],
    description:'One source clock times the same three stations in both directions. Two tags launch the same electric current. Only the double can convert at a vacancy. On the same source, the distant receiver decodes an independent signed wave along with the conversion. Stationary reciprocal light travel predicts equal totals after reversing a circuit.',
    rows:[
      ['Ordinary return in the two directions',ordinary.join(' / ')+' clock landmarks'],
      ['Converted return in the two directions',bright.join(' / ')+' clock landmarks'],
      ['Vacancy average, keeping every launch',mean.join(' / ')+' clock landmarks'],
      ['Extra stop at the same station',held.join(' / ')+' clock landmarks'],
      ['Distinct joint readings at the far clock',String(new Set(codes).size)],
      ['Received / emitted phase spacing, ordinary / slower clock',frequency.map(x=>x.toFixed(5)).join(' / ')],
      ['Independent recovered pilot on the converting source',pilotLoop.join(' / ')+' clock landmarks'],
    ]};
}
