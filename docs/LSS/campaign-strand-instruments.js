/* Local actuation and measurement of a declared endpoint–link Hamiltonian on native wiring. */
import {bondKey} from './engine/engine.js';

function check(ok,message){if(!ok)throw Error(message);}
function h2(a,b){
  if(!a||!b)return 0;
  const p=a/(a+b);
  return -p*Math.log2(p)-(1-p)*Math.log2(1-p);
}
function generator(seed) {
  let value=seed>>>0;
  function draw(){
    value=(value+0x9e3779b9)>>>0;
    let n=Math.imul(value^(value>>>16),0x21f0aaad);
    n=Math.imul(n^(n>>>15),0x735a2d97);
    return (n^(n>>>15))>>>0;
  }
  return {next:draw,index(n){
    const threshold=4294967296%n;
    let q;do{q=draw();}while(q<threshold);
    return q%n;
  }};
}
function meter(apparatus,endGap,tensions) {
  const {engine,patch,offsets,edgesByKey,region}=apparatus;
  engine.select('park',0);
  let latest=engine.snapshot();
  const initialStore=tensions.reduce((a,b)=>a+b,0)+offsets.length*endGap+1;
  let storage=initialStore,received=0,supplied=0;
  function local(edge) {
    const [a,b]=patch.edges[edge],on=latest.bonds.has(bondKey(a,b));
    return {on,endA:latest.endpoints.has(a),endB:latest.endpoints.has(b),
      cost:(on?-1:1)*tensions[edge]+(Number(!latest.endpoints.has(a))*2-1+Number(!latest.endpoints.has(b))*2-1)*endGap};
  }
  function drive(edge) {
    const observed=local(edge),delta=observed.cost;
    check(storage>=delta,'Work store cannot supply this stroke.');
    latest=engine.driveBond(edge);
    storage-=delta;received+=Math.max(0,-delta);supplied+=Math.max(0,delta);
    return -delta;
  }
  function read() {
    const occupied=offsets.map(o=>Number(latest.endpoints.has(o)));
    const length=latest.bonds.size,links=[...latest.bonds].reduce((e,b)=>e+tensions[edgesByKey.get(b)],0);
    const energy=links+latest.endpoints.size*endGap;
    check(energy+storage===initialStore,'Local weight and whole-network survey disagree.');
    const ones=region.reduce((s,i)=>s+occupied[i],0);
    return {storage,received,supplied,energy,occupied,length,endpoints:latest.endpoints.size,
      bonds:[...latest.bonds],conducted:latest.flips,recordEntropy:h2(ones,region.length-ones)};
  }
  return {initialStore,local,drive,read,get state(){return latest;}};
}
function routeEdges(apparatus) {
  const route=apparatus.patch.path.slice(0,4);
  check(route.length===4&&new Set(route).size===4,'The probe needs four distinct native stations.');
  return route.slice(1).map((b,i)=>apparatus.edgesByKey.get(bondKey(route[i],b)));
}

export function endpointWork(apparatus,trial) {
  const edges=routeEdges(apparatus),frames=[],paid=[];
  const tensions=apparatus.patch.edges.map((_,i)=>i===edges[2]?trial.heldLinkGap:trial.linkGap);
  for(let links=1;links<=3;links++){
    // Each length has an independent reversible preparation and its own zero reading.
    const m=meter(apparatus,trial.endGap,tensions);
    function observe(stage,edge=null,delivered=0){
      frames.push({step:frames.length,stage,arm:links,delivered,command:edge===null?null:apparatus.patch.edges[edge],...m.read()});
    }
    observe('Empty reference · '+links+'-link arm');
    for(let i=0;i<links;i++)observe('Prepare link '+(i+1)+' of '+links,edges[i],m.drive(edges[i]));
    paid.push(m.initialStore-m.read().storage);
    for(let i=links-1;i>=0;i--)observe('Undo link '+(i+1)+' of '+links,edges[i],m.drive(edges[i]));
    check(m.read().storage===m.initialStore && !m.read().endpoints,'Inverse work scan failed its empty reference.');
  }
  const [one,two,three]=paid;
  const linkEstimate=two-one,endpointEstimate=(one-linkEstimate)/2,predictedThree=two+linkEstimate;
  check(endpointEstimate===trial.endGap&&linkEstimate===trial.linkGap,'Two independent calibrated preparations failed to identify the input gaps.');
  check(three-predictedThree===trial.heldLinkGap-trial.linkGap,'The held reading disagrees with the declared third-link calibration.');
  return {frames,readings:{workOne:one,workTwo:two,workThree:three,linkEstimate,endpointEstimate,predictedThree,
    heldError:three-predictedThree,uniform:trial.linkGap===trial.heldLinkGap,inverseBalanceGaps:0}};
}

function structuralSurvey(patch,edgesByKey,state,index) {
  // Station endpoints already have independent native incidence readers. This comparison traverses
  // the active gateway receipts to count nonempty connected strands and closed circuits.
  const parent=patch.nodes.map((_,i)=>i),degree=patch.nodes.map(()=>0);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  for(const key of state.bonds){
    const [a,b]=patch.edges[edgesByKey.get(key)].map(v=>index.get(v));
    degree[a]++;degree[b]++;parent[root(a)]=root(b);
  }
  const components=new Set(),open=new Set();
  for(const [i,n] of degree.entries())if(n){
    check(n<=2,'A no-branch strand acquired three active gates at one station.');
    const component=root(i); components.add(component);
    if(n===1)open.add(component);
    check((n===1)===state.endpoints.has(patch.nodes[i].offset),'Local parity and gateway incidence disagree.');
  }
  return {degree,components:components.size,cycles:components.size-open.size};
}
function rule(on,a,b,mobile){
  if(on){
    if(a===2&&b===2)return true;
    return mobile&&((a===1&&b===2)||(a===2&&b===1));
  }
  if(a===1&&b===1)return true;
  return mobile&&((a===1&&b===0)||(a===0&&b===1));
}
function classify(before,after,endpointDelta) {
  const delta=after.components-before.components;
  if(delta===1)return 'fission';
  if(delta===-1)return 'fusion';
  if(endpointDelta===2)return 'open loop';
  if(endpointDelta===-2)return 'close loop';
  return 'move end';
}
function fragmentsAt(step,edges,cost,acceptPerGap) {
  const fwd=Math.min(1,acceptPerGap**cost)/edges,back=Math.min(1,acceptPerGap**(-cost))/edges;
  return fwd/(fwd+back)*(1-(1-fwd-back)**step);
}
export function thermalStrands(apparatus,trial) {
  const {patch,edgesByKey,index,edgeIndices}=apparatus,route=routeEdges(apparatus);
  const high=route[1],tensions=patch.gatewayFacts.map((g,i)=>g.strict||i===high?trial.highGap:trial.lowGap);
  const m=meter(apparatus,trial.endGap,tensions),random=generator(trial.seed),frames=[],events=[];
  for(const e of route)m.drive(e);
  let survey=structuralSurvey(patch,edgesByKey,m.state,index);
  const preparation=m.read();
  let fissions=0,fusions=0,grossOut=0,grossIn=0,thermallyRejected=0,ineligible=0,accepted=0;
  let releasingFission=0,releasingFusion=0,fragmentReadings=0;
  const mobile=trial.access==='mobile';
  const counters=()=>({fissions,fusions,releasingFission,releasingFusion,accepted,thermallyRejected,ineligible,
    netHeat:grossOut-grossIn,grossOut,grossIn});
  function record(proposal,stage,event,edge,delivered,trialCost){
    const snapshot=m.read();
    check(snapshot.energy-preparation.energy+grossOut-grossIn===0,'Thermal history failed its independent energy balance.');
    const details=events.splice(0);
    frames.push({step:frames.length,proposal,stage,event,command:edge===null?null:patch.edges[edge],delivered,trialCost,
      components:survey.components,cycles:survey.cycles,proposalsSinceReading:details,...counters(),...snapshot});
  }
  record(0,'Release the prepared strand','prepared',null,0,null);
  if(!mobile){
    const eligible=edgeIndices.filter(([a,b],i)=>rule(m.local(i).on,survey.degree[a],survey.degree[b],false));
    check(eligible.length===1 && m.local(high).on,'A second gateway would invalidate the two-state control.');
  }
  for(let proposal=1;proposal<=trial.proposals;proposal++){
    const edge=random.index(patch.edges.length),chance=(random.next()+.5)/4294967296;
    const local=m.local(edge),[a,b]=edgeIndices[edge];
    let event='Guard quiet',delivered=0,cost=null;
    if(!rule(local.on,survey.degree[a],survey.degree[b],mobile)){ineligible++;}
    else if(local.cost>0&&chance>=trial.acceptPerGap**local.cost){
      event='Energy hold';cost=local.cost;thermallyRejected++;
    }else{
      cost=local.cost;const original=survey,endBefore=m.state.endpoints.size;
      delivered=m.drive(edge);grossOut+=Math.max(0,delivered);grossIn+=Math.max(0,-delivered);accepted++;
      survey=structuralSurvey(patch,edgesByKey,m.state,index);
      event=classify(original,survey,m.state.endpoints.size-endBefore);
      if(event==='fission'){fissions++;if(delivered>0)releasingFission++;}
      if(event==='fusion'){fusions++;if(delivered>0)releasingFusion++;}
      if(!mobile){
        check(edge===high && ['fission','fusion'].includes(event),'Frozen-end reference left its two-state support.');
      }
    }
    fragmentReadings+=Number(survey.components===2);
    // Retain every struck edge, eligibility and signed outcome. A graphical snapshot is taken
    // on every acceptance and at least every 16 proposals; quiet proposals keep their own rows.
    events.push([edge,event,cost,delivered]);
    if(event!=='Guard quiet'&&event!=='Energy hold'||proposal%16===0||proposal===trial.proposals)
      record(proposal,event+' · proposal '+proposal,event,edge,delivered,cost);
  }
  const delta=2*trial.endGap-trial.highGap;
  const expectedFragments=mobile?null:fragmentsAt(trial.proposals,patch.edges.length,delta,trial.acceptPerGap);
  return {frames,readings:{...counters(),proposals:trial.proposals,finalComponents:survey.components,cycles:survey.cycles,
    fragmentReadings,expectedFinalFragmentProbability:expectedFragments,finalTwoFragments:Number(survey.components===2),
    maxComponents:Math.max(...frames.map(f=>f.components)),preparationWork:preparation.energy,fieldEnergyFinal:m.read().energy,
    balance:m.read().energy-preparation.energy+grossOut-grossIn}};
}
