import packet from './data/mass-current.json' with {type:'json'};
import {materialTerms} from './electric-field.js';

const need=(v,s)=>{if(!v)throw Error(s);};
function materialFlux(marks,n,eps) {
  function mean(k) {
    const [a,b,other]=marks[k];
    need(a+b+other===n,'Missing an analyzing outcome.');
    return (a-b)/n;
  }
  const x=mean('source_weight_bond_45'),y=mean('source_speed_bond_34');
  const energy=17-3*x,speed=y/2;
  const J=(17*(mean('held_01')+mean('held_12'))-mean('held_02_after_swap'))/4;
  const held=[J-17.5*eps,J+17.5*eps];
  const forecasts=[energy-6*eps,energy+6*eps].flatMap(v=>[speed-eps,speed+eps].map(j=>v*j));
  need(Math.max(...forecasts)>=held[0]&&Math.min(...forecasts)<=held[1],
    'Held energy flow disagrees with weight and circulation.');
  return {energy,held};
}

export function massCurrent(kernel,data=packet) {
  const zero=materialTerms(kernel,'exchange',0,4)[0], pos=materialTerms(kernel,'exchange',1,4)[0];
  need(zero.left===4&&zero.right===0&&zero.changeThirds===0&&Math.abs(pos.changeThirds)===1,
    'Source and calibration charge transfers disagree.');
  const rows=new Map(data.owners),occupied=new Set(data.ring),cuts=[];
  for(let layer=0;layer<3;layer++) {
    const cross=[];
    for(const u of occupied) {
      need(rows.has(u),'Missing one enclosed observer.');
      for(const [v,rank] of rows.get(u))if(rank && !occupied.has(v))cross.push([u,v]);
    }
    cuts.push(cross);for(const [,v] of cross)occupied.add(v);
  }
  function chargedFlux(cut,last) {
    let sum=0;
    for(const [x,y] of cut)for(let j=0;j<last;j++) {
      const [a,b]=data.chargedRoute.slice(j,j+2);
      if(a===x&&b===y)sum+=pos.changeThirds;
      if(b===x&&a===y)sum-=pos.changeThirds;
    }
    return sum;
  }
  const long=cuts.map(c=>chargedFlux(c,3)),short=cuts.map(c=>chargedFlux(c,1));
  need(long.every(v=>v===pos.changeThirds)&&short[0]===pos.changeThirds&&short.slice(1).every(v=>v===0),
    'A changed source route failed the outer flux control.');
  const eps=Math.sqrt(Math.log(2*6*12/.005)/(2*data.shots));
  const arms=Object.fromEntries(Object.entries(data.banks).map(([k,b])=>[k,materialFlux(b,data.shots,eps)]));
  need(arms[1].held[1]<arms[2].held[0]&&arms[-1].held[1]<0&&arms[-2].held[1]<0,
    'Current or reversal is unresolved.');
  const fmt = v=>String(v).replace('-','−');
  const interval=a=>fmt((Math.floor(1000*a[0])/1000).toFixed(3))+' to '+fmt((Math.ceil(1000*a[1])/1000).toFixed(3));
  return {title:'Weigh a circulating source before reading its energy flow',offCut:true,activeOffsets:[],
    description:'Six owners share one neutral vacancy. Two source preparations give the same sequence probabilities to stock counters, even though the independently measured weight and energy flow differ. Three more phase comparisons read that flow. Look at the three enclosing electric meters while moving a known charge through them.',
    rows:[
      ['Held energy flow, first / second wave',interval(arms[1].held)+' / '+interval(arms[2].held)],
      ['Enrolled crossings around the six-owner source',cuts.map(c=>c.length).join(' / ')],
      ['Flux from the neutral source',cuts.map(()=>zero.changeThirds).join(' / ')],
      ['Charged control crossing all three boundaries',long.map(fmt).join(' / ')],
      ['Charged control stopped at first boundary',short.map(fmt).join(' / ')],
    ]};
}
