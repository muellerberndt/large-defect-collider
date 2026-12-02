import {bondKey,createEngine} from './engine/engine.js';
import {sha256} from './digest.js';

const graphPin='d77591c20f1d29a9536b8cb9283026955587f187fda808a155320f19326de1f3';
const enginePin='9bb6c04ed9a3c2f65eec5300dc0c0195048677e7f7f751825df8c67b9df1b99e';

async function pinned(url,expected,signal) {
  const response=await fetch(url,{signal});
  if(!response.ok)throw Error('Could not load the bond-register instrument ('+response.status+').');
  const bytes=await response.arrayBuffer();
  const digest=Array.from(new Uint8Array(await sha256(bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  if(digest!==expected)throw Error('The bond-register instrument differs from its registered input.');
  return bytes;
}

function distances(graph,center) {
  const result=new Map([[center,0]]),queue=[center];
  for(const node of queue)for(const neighbour of graph.get(node)){
    if(result.has(neighbour))continue;
    result.set(neighbour,result.get(node)+1);
    queue.push(neighbour);
  }
  return result;
}

function closedCuts(patch,gates) {
  const graph=new Map(patch.nodes.map(n=>[n.offset,[]]));
  for(const [a,b] of patch.edges){graph.get(a).push(b);graph.get(b).push(a);}
  const fromSource=distances(graph,patch.center);
  const surveyCenter=patch.path.find(offset=>fromSource.get(offset)===patch.maximum_path_distance_from_source);
  if(surveyCenter==null)throw Error('The registered endpoint route has no survey apex.');
  const fromApex=distances(graph,surveyCenter);
  const cuts=[1,2].map(radius=>{
    const inside=new Set([...fromApex].filter(([,d])=>d<=radius).map(([offset])=>offset));
    if([...inside].some(offset=>graph.get(offset).length!==3))throw Error('The endpoint enclosure has an unsurveyed gateway.');
    return {radius,inside,gates:[...gates.values()].filter(g=>inside.has(g.a)!==inside.has(g.b))};
  });
  return {surveyCenter,cuts};
}

function sameEndpoints(observed,registered) {
  return observed.size===registered.length && registered.every(offset=>observed.has(offset));
}

function readCut(cut,engine,snapshot) {
  const reading=engine.survey(cut.inside);
  const crossings=cut.gates.filter(g=>snapshot.bonds.has(bondKey(g.a,g.b))).length;
  const insideCount=[...snapshot.endpoints].filter(offset=>cut.inside.has(offset)).length;
  if(reading.activeCrossings!==crossings || reading.enclosedCount!==insideCount ||
     reading.cutParity!==(crossings%2) || reading.enclosedParity!==(insideCount%2) ||
     reading.cutParity!==reading.enclosedParity)throw Error('Independent boundary and endpoint surveys disagree.');
  return reading;
}

// The archive supplies reciprocal wiring. The two replay arms operate the
// commissioned binary bond registers, on an instrument clock of their own.
export async function protectedEndpointScene(board,opts,exactCut) {
  const wasmURL=import.meta.url.startsWith('file:')?new URL('../engine/lss.wasm',opts.base):new URL('engine/lss.wasm',import.meta.url);
  const [graphBytes,wasmBytes]=await Promise.all([
    pinned(new URL('propagation-patches.json',opts.base),graphPin,opts.signal),
    pinned(wasmURL,enginePin,opts.signal)
  ]);
  const patch=JSON.parse(new TextDecoder().decode(graphBytes)).boards[board];
  const module=await WebAssembly.compile(wasmBytes);
  const [scene,moving,parked]=await Promise.all([
    exactCut(board,patch.center,patch.nodes.map(n=>n.offset),opts),
    createEngine(patch,{mode:'travel',module}),
    createEngine(patch,{mode:'park',module})
  ]);
  const gates=new Map(scene.gateways.map(g=>[bondKey(g.a,g.b),g]));
  if(gates.size!==patch.edges.length || patch.edges.some(([a,b])=>!gates.has(bondKey(a,b))))
    throw Error('The reciprocal screen cut differs from the endpoint instrument wiring.');
  const {surveyCenter,cuts}=closedCuts(patch,gates);
  const records=patch.validation.endpoints_by_phase;
  if(records.length!==moving.stepCount+1 || moving.stepCount!==parked.stepCount)
    throw Error('The matched endpoint preparations have different clocks.');
  scene.kind='instrument';
  scene.description='The added bond registers toggle on real reciprocal gateways. One tick marks the inner survey cut and two mark the outer cut. The highlighted seam is the current command. Reticles identify stations with odd incident bond parity.';
  scene.frames=records.map((record,step)=>{
    const move=moving.seek(step),hold=parked.seek(step);
    if(!sameEndpoints(move.endpoints,record.active_endpoints) || !sameEndpoints(hold.endpoints,record.parked_endpoints) ||
       move.flips!==record.bond_flips)throw Error('The endpoint readings differ from their registered comparison.');
    const compared=cuts.map(cut=>{
      const movingRead=readCut(cut,moving,move),heldRead=readCut(cut,parked,hold);
      return {radius:cut.radius,gates:cut.gates,parity:movingRead.cutParity,heldParity:heldRead.cutParity,
        activeCrossings:movingRead.activeCrossings,enclosedCount:movingRead.enclosedCount};
    });
    const anchor=patch.center,endpoints=[...move.endpoints];
    const event={initial:'Blank registers',create:'Create two endpoints',move:'Move endpoint',close:'Close the route'}[move.kind];
    const formatParity=p=>p?'odd':'even';
    const arm=key=>compared.map(cut=>formatParity(cut[key])).join(' / ');
    return {label:'Step '+step+' · '+event,events:[],activeOffsets:[],
      reading:'Inner / outer · moving '+arm('parity')+' · parked '+arm('heldParity'),
      protectedEndpoints:{anchor,surveyCenter,endpoints:move.endpoints.has(anchor)?[anchor,...endpoints.filter(n=>n!==anchor)]:endpoints,
        activeGates:[...move.bonds].map(id=>gates.get(id)),changedGate:move.edge?gates.get(bondKey(...move.edge)):null,cuts:compared}};
  });
  return scene;
}
