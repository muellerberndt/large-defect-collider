/** The native and browser runners share the Rust engine. Each instance owns one experiment. */
const protocols=['travel','park','sustain','split','fuse','decay'];
const kinds=['initial','create','move','hold','split','fuse','decay','close'];
let compiled;
async function loadModule() {
  if (!compiled) compiled=(async()=>{
    const r=await fetch(new URL('lss.wasm',import.meta.url));
    if(!r.ok)throw new Error('Could not load the Rust simulation engine.');
    return WebAssembly.compile(await r.arrayBuffer());
  })().catch(err=>{compiled=undefined;throw err;});
  return compiled;
}
function checked(n, operation) {
  if(n<0)throw new Error('Invalid '+operation+' in the supplied native graph.');
  return n;
}
export function bondKey(a,b) {
  const first = typeof a === 'string' || typeof b === 'string' ? BigInt(a) < BigInt(b) : a < b;
  return first ? a+'/'+b : b+'/'+a;
}
export async function createEngine(patch,{mode='travel',holds=3,module}={}) {
  const {exports:w}=await WebAssembly.instantiate(module||await loadModule());
  if(w.abi_version()!==1)throw new Error('Incompatible collider engine version.');
  const offsets=patch.nodes.map(n=>n.offset), index=new Map(offsets.map((n,i)=>[n,i]));
  if(index.size!==offsets.length)throw new Error('Duplicate station address.');
  const idx=offset=>{if(!index.has(offset))throw new Error('Unknown native station.');return index.get(offset);};
  checked(w.reset_graph(offsets.length),'station count');
  for(const [i,[a,b]] of patch.edges.entries()) if(w.add_edge(idx(a),idx(b))!==i) throw new Error('Inconsistent reciprocal edge order.');
  for(const n of patch.path) checked(w.path_push(idx(n)),'route station');
  function select(protocol,holdSteps=3) {
    if(!protocols.includes(protocol)||!Number.isInteger(holdSteps)||holdSteps<0)throw new Error('Invalid protocol settings.');
    return checked(w.select_protocol(protocols.indexOf(protocol),holdSteps),'protocol');
  }
  if (mode !== null) select(mode,holds);
  let gatewayLedger=false;
  return {
    nodeOffsets:offsets,select,
    get stepCount(){return w.step_count();},
    seek(target){
      if(!Number.isInteger(target)||target<0||target>w.step_count())throw new Error('Unknown simulation step.');
      if(target<w.step_no())checked(w.restart(),'restart');
      while(w.step_no()<target)checked(w.step(),'step');
      return this.snapshot();
    },
    snapshot(){
      const endpoints=new Set(offsets.filter((_,i)=>w.q(i)===1));
      const bonds=new Set(patch.edges.flatMap(([a,b],i)=>w.edge_active(i)===1?[bondKey(a,b)]:[]));
      return {step:w.step_no(),kind:kinds[w.event_kind()],edge:patch.edges[w.event_edge()]||null,bonds,endpoints,flips:w.flip_count()};
    },
    driveBond(edgeIndex){
      if(!Number.isInteger(edgeIndex)||edgeIndex<0||edgeIndex>=patch.edges.length)throw new Error('Unknown driven gateway.');
      checked(w.flip_edge(edgeIndex),'driven bond');
      return this.snapshot();
    },
    hold(){checked(w.hold(),'hold');return this.snapshot();},
    survey(region){
      w.region_clear();
      for(const offset of region)checked(w.region_set(idx(offset),1),'enclosure');
      return {cutParity:w.cut_parity(),enclosedParity:w.enclosed_parity(),activeCrossings:w.cut_count(),enclosedCount:w.enclosed_count()};
    },
    startEnsemble(type,seed,pairs,{closedEdges=[],gatewayReadings=false,inverseTemperature}={}){
      if(!['gas','plasma','tracer'].includes(type)||!Number.isInteger(seed)||seed<0||seed>2147483647||!Number.isInteger(pairs)||pairs<1)throw new Error('Invalid ensemble settings.');
      if(!Array.isArray(closedEdges)||closedEdges.some(i=>!Number.isInteger(i)||i<0||i>=patch.edges.length))throw new Error('Invalid closed gateway.');
      checked(w.ensemble_init(['gas','plasma','tracer'].indexOf(type),seed,pairs),'ensemble preparation');
      if(inverseTemperature!==undefined){
        if(type!=='plasma'||!Number.isFinite(inverseTemperature)||inverseTemperature<0)throw new Error('Invalid plasma inverse temperature.');
        checked(w.ensemble_set_inverse_temperature(inverseTemperature),'plasma thermostat');
      }
      for(const edge of closedEdges)checked(w.ensemble_close_edge(edge),'gateway closure');
      gatewayLedger=gatewayReadings;
      return this.ensembleSnapshot();
    },
    sweep(){checked(w.ensemble_step(),'ensemble sweep');return this.ensembleSnapshot();},
    ensembleSnapshot(){
      const result={step:w.ensemble_sweep(),occupied:offsets.map((_,i)=>w.ensemble_cell(i)),potential:offsets.map((_,i)=>w.ensemble_potential(i)),
        count:w.ensemble_count(),net:w.ensemble_net_charge(),energy:w.ensemble_energy(),residual:w.ensemble_residual(),
        bathReceived:w.ensemble_bath_received(),bathSupplied:w.ensemble_bath_supplied(),
        attempts:w.ensemble_attempts(),accepted:w.ensemble_accepted(),blocked:w.ensemble_blocked(),idle:w.ensemble_idle(),rejected:w.ensemble_rejected(),closedProposals:w.ensemble_closed_proposals(),
        from:offsets[w.ensemble_last_from()]??null,to:offsets[w.ensemble_last_to()]??null,status:w.ensemble_last_status()};
      if(gatewayLedger){
        result.crossings=patch.edges.map((_,i)=>w.ensemble_crossings(i));
        result.populationFlow=patch.edges.map((_,i)=>Number(w.ensemble_population_flow(i)));
        result.chargeFlow=patch.edges.map((_,i)=>Number(w.ensemble_charge_flow(i)));
      }
      return result;
    }
  };
}
