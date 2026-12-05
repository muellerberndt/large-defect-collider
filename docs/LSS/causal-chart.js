// Search for a flat chart of a causal set. A chart gives every event a place along one to
// sixteen chart directions. Its time is the event's version, counted in chart units. The chart
// therefore supplies one common time to all owners. It is an auxiliary description of the
// order and measures no range and no clock. The chart fits when every direct link stays
// inside the cone and every unordered pair lies outside it. An ordered pair then lies inside
// the cone as well, because it is joined by a chain of links that each advance one version.
// A found chart is rounded to integers and scored pair by pair in exact arithmetic. A search
// that finds no chart proves nothing. A chart with fewer directions is also a chart with more:
// the extra coordinates stay zero. Where an order has a flat chart at all, descriptions with
// two, three or nine directions of space are charts of the same records, and the count of
// directions belongs to the description. A search that finds no chart with fewer directions
// proves nothing, so the count is no reading of the dimension of space. This search asks for a
// fixed margin. A bound on the margin of every chart, over every number of directions, comes
// from the convex method in science/causal_charts/largest_margin.py.
import {chartAgreement} from './causal-set.js';

export const maxDirections=16;

function random(seed){
  let s=seed>>>0||1;
  return ()=>(s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9|0,(s>>>0)/2**32);
}

// `statistics` is orderStatistics(set, members) with the retained order. `start(x)` may give
// an initial place for an event. Returns {found, points, agreement, steps, restart}, where
// points[i] is the integer chart point of members[i]: its time, then one coordinate per chart
// direction, padded with zeros to at least [t,x,y,z].
export function searchChart(set,members,statistics,{space=3,unit=1000,margin=.04,apart=.25,steps=8000,restarts=4,seed=1,start}={}){
  if(!Number.isInteger(space)||space<1||space>maxDirections)throw Error('A flat chart has one to '+maxDirections+' chart directions.');
  if(!statistics.related)throw Error('The scope is too large for a chart search.');
  if(!Number.isInteger(steps)||steps<1||!Number.isInteger(restarts)||restarts<1)throw Error('A chart search takes at least one step and one start.');
  const n=members.length,local=new Map(Array.from(members,(x,i)=>[x,i])),version=Array.from(members,x=>set.version[x]);
  const linked=[],held=[],need=[];
  for(let i=0;i<n;i++)for(let q=set.parentStart[members[i]];q<set.parentStart[members[i]+1];q++){
    const j=local.get(set.parents[q]);
    if(j!=null)linked.push(j,i);
  }
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(!statistics.related(i,j)){
    const gap=version[j]-version[i];
    held.push(i,j);need.push(gap?gap+margin:apart);
  }
  const inside=1-margin,next=random(seed),at=new Float64Array(n*space),slope=new Float64Array(n*space),mean=new Float64Array(n*space),spread=new Float64Array(n*space);
  const points=()=>Array.from({length:n},(_,i)=>Array.from({length:1+Math.max(3,space)},(_,k)=>k?k<=space?Math.round(unit*at[i*space+k-1]):0:unit*version[i]));
  let best=null;
  for(let restart=0;restart<restarts;restart++){
    // Without a guess every record starts near one point, where all links hold, and the
    // unordered pairs push the records apart.
    for(let i=0;i<n;i++){
      const guess=restart<2&&start?start(members[i]):null,wide=guess?.2:.1*(1+restart);
      for(let k=0;k<space;k++)at[i*space+k]=(guess?.[k]??0)*(restart?1.1:1)+wide*(next()-.5);
    }
    mean.fill(0);spread.fill(0);
    for(let step=1;step<=steps;step++){
      slope.fill(0);
      let broken=0;
      const push=(i,j,target,closer)=>{
        let length=0;
        for(let k=0;k<space;k++)length+=(at[j*space+k]-at[i*space+k])**2;
        length=Math.sqrt(length);
        if(closer?length<=target:length>=target)return;
        broken++;
        const pull=2*(length-target)/(length||1);
        for(let k=0;k<space;k++){
          const along=length?at[j*space+k]-at[i*space+k]:next()-.5,force=pull*along;
          slope[j*space+k]+=force;slope[i*space+k]-=force;
        }
      };
      for(let q=0;q<linked.length;q+=2)push(linked[q],linked[q+1],inside,true);
      for(let q=0;q<held.length;q+=2)push(held[q],held[q+1],need[q>>1],false);
      if(!broken){
        const chart=points(),agreement=chartAgreement(members,statistics,i=>chart[local.get(i)]);
        if(agreement.agree===agreement.pairs)return {found:true,space,unit,points:chart,agreement,steps:step,restart};
      }
      // Adam steps on the squared violations.
      const rate=.03/(1+step/2000);
      for(let v=0;v<at.length;v++){
        mean[v]=.9*mean[v]+.1*slope[v];spread[v]=.999*spread[v]+.001*slope[v]*slope[v];
        at[v]-=rate*(mean[v]/(1-.9**step))/(Math.sqrt(spread[v]/(1-.999**step))+1e-9);
      }
      if(step===steps&&(!best||broken<best.broken))best={broken,restart};
    }
  }
  return {found:false,space,unit,brokenConstraints:best.broken,constraints:linked.length/2+need.length,restarts};
}
