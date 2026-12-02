import {loadScreenContext} from './player-context.js';

// Reconstruct the primary sharp-load history on a finite, open cut. The
// recorded schedule is an input. An exterior appointment can reach an edge
// station between two visible services, so use that station's own witnessed
// incoming load. Interior stations evolve continuously from initialization.
export function evolveRepairCut(context,law) {
  const degree=new Map(context.cells.map(cell=>[cell.offset,0]));
  const loads=new Map(context.cells.map(cell=>[cell.offset,cell.initial_load]));
  const byRank=new Map();
  for(const edge of context.gateways){
    degree.set(edge.a,degree.get(edge.a)+1);
    degree.set(edge.b,degree.get(edge.b)+1);
    if(edge.rank==null)continue;
    if(!byRank.has(edge.rank))byRank.set(edge.rank,[]);
    byRank.get(edge.rank).push(edge);
  }
  const frames=[{label:'Initial loads',rank:0,events:[],reading:'Initialized from the native load records'}];
  const tracks=[],formedAt=new Map();
  let strictTotal=0,quietTotal=0;
  for(const [rank,edges] of [...byRank].sort((a,b)=>a[0]-b[0])){
    const occupied=new Set(),events=[];
    let strict=0;
    for(const edge of edges){
      if(occupied.has(edge.a)||occupied.has(edge.b))throw Error('Conflicting services at rank '+rank+'.');
      occupied.add(edge.a);occupied.add(edge.b);
      const [left,right]=edge.receipts??[];
      if(!Number.isInteger(left)||!Number.isInteger(right))throw Error('Missing paired seam receipts.');
      const a=degree.get(edge.a)===3?loads.get(edge.a):left&3;
      const b=degree.get(edge.b)===3?loads.get(edge.b):right&3;
      const kind=law.native_service_kind(a,b,1);
      const leftWord=((kind-1)<<4)|(b<<2)|a;
      const rightWord=((kind-1)<<4)|(a<<2)|b;
      if((kind!==1&&kind!==2)||leftWord!==left||rightWord!==right)
        throw Error('Evolved loads disagree with the seam receipts at rank '+rank+'.');
      loads.set(edge.a,law.native_service_after(a,b,1,0));
      loads.set(edge.b,law.native_service_after(a,b,1,1));
      const event={...edge,strict:kind===2};
      events.push(event);
      if(event.strict){
        strict++;
        // Both homes must have complete appointments for the rest of primary
        // service. Missing boundary contacts terminate a custody claim.
        if(degree.get(edge.a)===3 && degree.get(edge.b)===3){
          const track={birth:event,contacts:[]};
          tracks.push(track);
          formedAt.set(edge.a,track);
          formedAt.set(edge.b,track);
        }
      }else{
        const atA=formedAt.get(edge.a),atB=formedAt.get(edge.b);
        if(atA)atA.contacts.push(event);
        if(atB && atB!==atA)atB.contacts.push(event);
      }
    }
    strictTotal+=strict;quietTotal+=edges.length-strict;
    frames.push({label:'Service rank '+rank,rank,events,
      reading:strict+' strict repairs · '+(edges.length-strict)+' quiet comparisons'});
  }
  let interior=0;
  for(const cell of context.cells){
    if(degree.get(cell.offset)!==3)continue;
    if(loads.get(cell.offset)!==cell.settled_load)throw Error('Evolved final load differs at station '+cell.offset+'.');
    interior++;
  }
  return {frames,interior,strictTotal,quietTotal,tracks};
}

export async function wideRepairScene(board,opts,scene,law) {
  const target=board==='l202'?16381:13729;
  const context=await loadScreenContext(scene,{...opts,targetCells:target});
  if(context?.cells.length!==target || context.radius!==104)throw Error('The complete 104-hop repair cut is unavailable.');
  const survey=evolveRepairCut(context,law);
  scene.frames=survey.frames;
  scene.contextTarget=target;
  scene.preloadedContext=context;
  scene.repairSurvey={interior:survey.interior,strict:survey.strictTotal,quiet:survey.quietTotal,tracks:survey.tracks,
    centralGateways:context.gateways.filter(e=>e.a===scene.center||e.b===scene.center)};
  scene.kind='services';
  scene.description='The native sharp-load law runs from initial loads on the recorded appointments. Edge stations supply measured incoming boundary loads. Bright seams repaired a double and a vacancy into two singles. Quiet comparisons restore the inputs.';
  return scene;
}
