// Independent exact finite-graph calorimeter and dilute plasma equilibrium audit.
import {createEngine} from './engine/engine.js';

function check(ok,message){if(!ok)throw Error(message);}
export const comparisonModes=['tracer','plasma'];
export const metricKeys=['diagnosticEnergy','oppositeEdges','likeEdges','meanUnlikeDistance'];

export function extractGraph(parent,shape,id) {
  check(['cycle','bypass','disk'].includes(shape),'Unknown native graph shape.');
  const loop=parent.path.slice(0,-1),loopSet=new Set(loop);
  let side=null;
  const chosen=shape==='disk'?new Set(parent.nodes.filter(n=>n.ring<=2).map(n=>n.offset)):new Set(loop);
  if(shape==='bypass'){
    const incident=new Map();
    for(const [a,b] of parent.edges){
      if(loopSet.has(a)===loopSet.has(b))continue;
      const outer=loopSet.has(a)?b:a;incident.set(outer,(incident.get(outer)??0)+1);
    }
    side=[...incident].filter(([,count])=>count===1).map(([offset])=>offset).sort((a,b)=>a-b)[0];
    check(side!==undefined,'Could not identify an archived degree-one attachment to the cycle.');
    chosen.add(side);
  }
  const nodes=parent.nodes.filter(n=>chosen.has(n.offset)),edges=[],gatewayFacts=[];
  parent.edges.forEach(([a,b],i)=>{
    if(chosen.has(a)&&chosen.has(b)){edges.push([a,b]);gatewayFacts.push(parent.gatewayFacts[i]);}
  });
  if(shape==='cycle')check(nodes.length===6&&edges.length===6,'Expected an archived six-port-cycle.');
  if(shape==='bypass')check(nodes.length===7&&edges.length===7,'Expected exactly one archived side gate on the cycle.');
  if(shape==='disk')check(nodes.length===10&&edges.length===9,'Expected a complete ten-station degree-three disk.');
  return {id,board:parent.board,sourcePatch:parent.id,shape,center:parent.center,formation:parent.formation,
    nodes,edges,gatewayFacts,cycle:shape==='disk'?[]:loop,side,path:[],geometry:'native archive',
    boundary:'Reflecting, graph field solved on these gateways.'};
}

function det(input) {
  const n=input.length;
  if(!n)return 1n;
  const matrix=input.map(row=>row.slice());
  let sign=1n,previous=1n;
  for(let k=0;k<n-1;k++){
    if(matrix[k][k]===0n){
      const pivot=matrix.findIndex((row,i)=>i>k&&row[k]!==0n);
      if(pivot<0)return 0n;
      [matrix[k],matrix[pivot]]=[matrix[pivot],matrix[k]];sign=-sign;
    }
    const term=matrix[k][k];
    for(let i=k+1;i<n;i++)for(let j=k+1;j<n;j++){
      const value=matrix[i][j]*term-matrix[i][k]*matrix[k][j];
      check(value%previous===0n,'Bareiss increment lost its exact factor.');
      matrix[i][j]=value/previous;
    }
    previous=term;
  }
  return sign*matrix[n-1][n-1];
}
function without(matrix,row,column){return matrix.filter((_,i)=>i!==row).map(r=>r.filter((_,j)=>j!==column));}
function groundedGreen(n,edges) {
  const m=n-1,laplacian=Array.from({length:m},()=>new Array(m).fill(0n));
  for(const [a,b] of edges){
    if(a)laplacian[a-1][a-1]+=1n;
    if(b)laplacian[b-1][b-1]+=1n;
    if(a&&b){laplacian[a-1][b-1]-=1n;laplacian[b-1][a-1]-=1n;}
  }
  const denom=det(laplacian);check(denom>0n,'The reflecting patch is disconnected.');
  const numer=Array.from({length:m},(_,i)=>Array.from({length:m},(_,j)=>det(without(laplacian,j,i))*(((j+i)%2)?-1n:1n)));
  for(let i=0;i<m;i++)for(let j=0;j<m;j++){
    const dot=laplacian[i].reduce((s,x,k)=>s+x*numer[k][j],0n);
    check(dot===(i===j?denom:0n),'Exact inverse disagrees with the grounded Laplacian.');
  }
  // On these graphs the complete integers and their products are well below 2^53.
  check(denom<=BigInt(Number.MAX_SAFE_INTEGER)&&numer.flat().every(x=>x>=-1000000n&&x<=1000000n),'Graph exceeds exact numeric export budget.');
  return {denom:Number(denom),numer:numer.map(row=>row.map(Number))};
}
function geometricDistances(n,edges){
  const adjacency=Array.from({length:n},()=>[]);
  for(const [a,b] of edges){adjacency[a].push(b);adjacency[b].push(a);}
  return adjacency.map((_,origin)=>{
    const distances=new Array(n).fill(-1),queue=[origin];distances[origin]=0;
    for(const site of queue)for(const peer of adjacency[site])if(distances[peer]<0){
      queue.push(peer);distances[peer]=distances[site]+1;
    }
    return distances;
  });
}
function words(n,pairs) {
  const word=new Array(n),result=[];
  function visit(i,plus,minus){
    if(i===n){if(!plus&&!minus)result.push(word.slice());return;}
    if(n-i>plus+minus){word[i]=0;visit(i+1,plus,minus);}
    if(plus){word[i]=1;visit(i+1,plus-1,minus);}
    if(minus){word[i]=-1;visit(i+1,plus,minus-1);}
  }
  visit(0,pairs,pairs);return result;
}
export const keyOf=word=>word.reduce((key,q)=>3*key+q+1,0);

export function cycleOrder(patch,word){
  if(!patch.cycle?.length)return null;
  const lookup=new Map(patch.nodes.map((n,i)=>[n.offset,i]));
  const ring=patch.cycle.map(offset=>word[lookup.get(offset)]).filter(Boolean);
  if(ring.length!==4)return null;
  return ring.every((value,i)=>value!==ring[(i+1)%4])?'alternating':'grouped';
}

export function orderCertificate(phase) {
  if(phase.pairs!==2||!phase.patch.cycle?.length)return null;
  const order=phase.states.map(state=>cycleOrder(phase.patch,state.q));
  const classes=phase.components.map(group=>Object.fromEntries(['alternating','grouped','sideOccupied']
    .map(word=>[word,group.filter(i=>(order[i]??'sideOccupied')===word).length])));
  // Multi-source BFS finds the smallest number of native vacant-target hops taking
  // any branch-empty alternating arrangement to any branch-empty grouped one.
  const queue=order.flatMap((o,i)=>o==='alternating'?[i]:[]),predecessor=new Int32Array(order.length).fill(-1);
  for(const i of queue)predecessor[i]=i;
  for(const i of queue){
    if(order[i]==='grouped'){
      const route=[i];
      while(predecessor[route.at(-1)]!==route.at(-1))route.push(predecessor[route.at(-1)]);
      route.reverse();check(route.length>=2,'Unchanged cyclic order cannot certify a pass.');
      return {classes,minimumHops:route.length-1,route:route.map(j=>phase.states[j].q)};
    }
    for(const neighbor of phase.neighbors[i])if(predecessor[neighbor]===-1){predecessor[neighbor]=i;queue.push(neighbor);}
  }
  return {classes,minimumHops:null,route:[]};
}

export function enumerateGraph(patch,pairs) {
  const n=patch.nodes.length,index=new Map(patch.nodes.map((v,i)=>[v.offset,i]));
  const edgeIndices=patch.edges.map(([a,b])=>[index.get(a),index.get(b)]);
  const green=groundedGreen(n,edgeIndices),distances=geometricDistances(n,edgeIndices);
  const configs=words(n,pairs),ids=new Map(configs.map((q,i)=>[keyOf(q),i]));
  const states=configs.map(q=>{
    let numerator=0,oppositeEdges=0,likeEdges=0,totalUnlike=0;
    for(let i=1;i<n;i++)for(let j=1;j<n;j++)numerator+=q[i]*green.numer[i-1][j-1]*q[j];
    check(Number.isSafeInteger(numerator),'Energy numerator overflowed.');
    for(const [a,b] of edgeIndices){if(q[a]*q[b]===-1)oppositeEdges++;if(q[a]*q[b]===1)likeEdges++;}
    for(let i=0;i<n;i++)if(q[i]===1)for(let j=0;j<n;j++)if(q[j]===-1)totalUnlike+=distances[i][j];
    return {q,key:keyOf(q),order:pairs===2?cycleOrder(patch,q):null,numerator,diagnosticEnergy:numerator/(2*green.denom),oppositeEdges,likeEdges,meanUnlikeDistance:totalUnlike/(pairs*pairs)};
  });
  const neighbors=states.map(s=>{
    const adjacent=[];
    for(const [i,j] of edgeIndices){
      if((s.q[i]===0)===(s.q[j]===0))continue;
      const next=s.q.slice();[next[i],next[j]]=[next[j],next[i]];
      const id=ids.get(keyOf(next));check(id!==undefined,'Vacant-target hop left the charge sector.');
      adjacent.push(id);
    }
    return adjacent;
  });
  const sectors=new Int32Array(states.length).fill(-1),components=[];
  for(let start=0;start<states.length;start++){
    if(sectors[start]>=0)continue;
    const component=[],queue=[start],label=components.length;sectors[start]=label;
    for(const at of queue){
      component.push(at);
      for(const neighbor of neighbors[at])if(sectors[neighbor]<0){sectors[neighbor]=label;queue.push(neighbor);}
    }
    components.push(component);
  }
  const minEnergy=Math.min(...states.map(s=>s.numerator)),maxEnergy=Math.max(...states.map(s=>s.numerator));
  return {patch,pairs,green,states,ids,neighbors,sectors,components,edgeIndices,minEnergy,maxEnergy};
}

export function transition(phase,mode,inverseTemperature=1) {
  check(comparisonModes.includes(mode),'Unknown ensemble law.');
  check(Number.isFinite(inverseTemperature)&&inverseTemperature>=0,'Invalid charged inverse temperature.');
  const beta=mode==='plasma'?inverseTemperature:0,n=phase.states.length,links=phase.edgeIndices.length;
  const weight=phase.states.map(s=>Math.exp(-beta*s.diagnosticEnergy));
  const total=weight.reduce((a,b)=>a+b,0),canonical=Float64Array.from(weight,x=>x/total);
  const offsets=new Int32Array(n+1),targets=[],probabilities=[],self=new Float64Array(n);
  let residual=0,maxGridRowDifference=0,gridBalanceResidual=0;
  const roundAcceptance=p=>Math.ceil(p*4294967296-.5)/4294967296;
  for(const [i,state] of phase.states.entries()){
    let moved=0,gridDifference=0;
    offsets[i]=targets.length;
    for(const next of phase.neighbors[i]){
      check(phase.neighbors[next].includes(i),'Native move lacks an inverse.');
      const d=phase.states[next].diagnosticEnergy-state.diagnosticEnergy;
      const p=Math.exp(-beta*Math.max(0,d))/(2*links),reverse=Math.exp(-beta*Math.max(0,-d))/(2*links);
      residual=Math.max(residual,Math.abs(canonical[i]*p-canonical[next]*reverse));
      const gridForward=roundAcceptance(p*2*links)/(2*links),gridReverse=roundAcceptance(reverse*2*links)/(2*links);
      gridBalanceResidual=Math.max(gridBalanceResidual,Math.abs(canonical[i]*gridForward-canonical[next]*gridReverse));
      gridDifference+=Math.abs(gridForward-p);
      targets.push(next);probabilities.push(p);moved+=p;
    }
    maxGridRowDifference=Math.max(maxGridRowDifference,gridDifference);
    self[i]=1-moved;check(self[i]>=.5-1e-13,'Uniform directed proposals lost their lazy self-loop.');
  }
  offsets[n]=targets.length;
  const mass=phase.components.map(group=>group.reduce((s,i)=>s+weight[i],0));
  const componentStationary=Float64Array.from(weight,(w,i)=>w/mass[phase.sectors[i]]);
  return {mode,canonical,componentStationary,offsets,targets:Int32Array.from(targets),
    probabilities:Float64Array.from(probabilities),self,detailedBalanceResidual:residual,gridBalanceResidual,maxGridRowDifference};
}

function normalized(counts){
  const n=counts.reduce((sum,k)=>sum+k,0);check(n>0,'No prepared histories.');
  return Float64Array.from(counts,x=>x/n);
}
function totalVariation(a,b){let sum=0;for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i]);return sum/2;}
function bits(p){let h=0;for(const v of p)if(v>0)h-=v*Math.log2(v);return h;}
export function survey(phase,p) {
  const results={},fieldHistogram={};
  for(const key of metricKeys)results[key]=phase.states.reduce((s,c,i)=>s+p[i]*c[key],0);
  for(const [i,state] of phase.states.entries())fieldHistogram[state.numerator]=(fieldHistogram[state.numerator]??0)+p[i];
  results.configurationEntropyBits=bits(p);
  return {means:results,fieldHistogram};
}
export function predict(phase,kernel,initialCounts,sweeps) {
  const weights=normalized(initialCounts),groupWeights=phase.components.map(group=>group.reduce((x,i)=>x+weights[i],0));
  const limit=Float64Array.from(kernel.componentStationary,(p,i)=>p*groupWeights[phase.sectors[i]]);
  const initial=survey(phase,weights),targets=kernel.targets,prob=kernel.probabilities,off=kernel.offsets;
  let current=weights.slice(),next=new Float64Array(weights.length);
  const checkpoints=[],steps=sweeps*2*phase.pairs;
  for(let step=1;step<=steps;step++){
    next.fill(0);
    for(let i=0;i<current.length;i++){
      const mass=current[i];next[i]+=mass*kernel.self[i];
      for(let a=off[i];a<off[i+1];a++)next[targets[a]]+=mass*prob[a];
    }
    [current,next]=[next,current];
    if(step%(2*phase.pairs)===0&&[1,8,32,128,sweeps].includes(step/(2*phase.pairs)))
      checkpoints.push({sweep:step/(2*phase.pairs),tvToSectorLimit:totalVariation(current,limit)});
  }
  check(Math.abs(current.reduce((a,b)=>a+b,0)-1)<1e-10,'Finite-time transition lost probability mass.');
  return {distribution:current,groupWeights,initial,finite:survey(phase,current),stationary:survey(phase,limit),
    global:survey(phase,kernel.canonical),tvToSectorLimit:totalVariation(current,limit),tvToGlobal:totalVariation(current,kernel.canonical),checkpoints};
}

export async function prepareReplay(patch,module){
  return createEngine(patch,{mode:null,module});
}
export function simulate(engine,phase,mode,seed,sweeps,retain,inverseTemperature){
  const first=engine.startEnsemble(mode,seed,phase.pairs,{inverseTemperature});
  const origin=phase.ids.get(keyOf(first.occupied)),sector=phase.sectors[origin],frames=[],journal=[];
  check(origin!==undefined,'Unregistered initial stock word.');
  let previous=first,ending=origin,maxEnergyResidual=0,maxBathResidual=0;
  const initialEnergy=first.energy;
  let lastOrder=null,orderChanges=0,firstOrderChange=null;
  function read(state){
    const id=phase.ids.get(keyOf(state.occupied));
    check(id!==undefined&&phase.sectors[id]===sector,'The Rust trajectory left its communicating class.');
    const exact=phase.states[id];
    maxEnergyResidual=Math.max(maxEnergyResidual,Math.abs(state.energy-(mode==='plasma'?exact.diagnosticEnergy:0)));
    maxBathResidual=Math.max(maxBathResidual,Math.abs(state.energy+state.bathReceived-state.bathSupplied-initialEnergy));
    check(state.count===phase.pairs*2&&state.net===0,'Charge or occupancy changed.');
    const order=exact.order;
    if(order&&lastOrder&&order!==lastOrder){orderChanges++;firstOrderChange??=state.step;}
    if(order)lastOrder=order;
    journal.push([exact.key,state.attempts,state.accepted,state.idle,state.blocked,state.rejected,
      state.energy,state.bathReceived,state.bathSupplied,state.from,state.to,state.status]);
    if(retain)frames.push({sweep:state.step,key:exact.key,word:state.occupied,energy:state.energy,diagnosticEnergy:exact.diagnosticEnergy,
      opposite:exact.oppositeEdges,like:exact.likeEdges,distance:exact.meanUnlikeDistance,
      order,orderChanges,accepted:state.accepted,attempts:state.attempts,bathNet:state.bathReceived-state.bathSupplied});
    return id;
  }
  read(first);
  for(let s=1;s<=sweeps;s++){previous=engine.sweep();ending=read(previous);}
  check(maxEnergyResidual<1e-10&&maxBathResidual<1e-8,'Local thermal meter disagrees with exact finite field calibration.');
  return {initial:origin,terminal:ending,sector,accepted:previous.accepted,attempts:previous.attempts,
    bathNet:previous.bathReceived-previous.bathSupplied,orderChanges,firstOrderChange,maxEnergyResidual,maxBathResidual,frames,journal};
}
