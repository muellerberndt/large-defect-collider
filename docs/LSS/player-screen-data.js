// A station is a native observer. A line crosses the screen only when both
// stations identify the same gateway. A service and a journal version use
// different clocks, so the player gives them separate replay timelines.
import {generateNativeSlice} from './native-slice.js';
import {nativeOffset,placeSlice} from './sphere-geometry.js';
import {placeWholeSphere,wholeSpherePorts} from './whole-sphere.js';
import {replayWindow,screenPoint} from './replay-data.js';
import {wiringWindow} from './wiring-data.js';
import {loadMaterialPortChart} from './material-ports.js';
import {sha256} from './digest.js';
import {withholdFormation} from './archived-repair.js';
import {wideRepairScene} from './player-repair-law.js';
import {protectedEndpointScene} from './player-protected-endpoint.js';
import {taggedHandoffScene} from './player-tagged-handoff.js';

const defaultBase = new URL('./data/', import.meta.url);
const jsonCache = new Map();
const recordPins = {
  'volume-apertures.json':'26fb800e624bde991b2fe811d335d525a721474262174025e6b43ccc4c6db482',
  'volume-journal-relays.json':'035a7cad3e39e7a9d7b455001d994cafbe8721ad6b13f79ed4cb618bd46c7e40',
  'player-context/l13-origins.json.gz':'ae1280a662128634e577fb354da5b93c67b6892df7a0da6e843bd43af550601c',
  'player-context/l202-origins.json.gz':'5c563453ec525535db173a3d49cf9087b76e40bffc9c740709f9c9bec744508f',
};
const openings = new Set(['level-13-opening','level-202-opening']);
const wideOpenings = new Set(['level-13-wide-opening','level-202-wide-opening']);
const centralOffset = {l202:1597151118,l13:0};

async function json(name, {base,signal}) {
  const url = new URL(name,base).href;
  if (jsonCache.has(url)) return jsonCache.get(url);
  const response = await fetch(url,{signal});
  if (!response.ok) throw Error('Missing replay resource '+name+' ('+response.status+').');
  let bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes[0]===31 && bytes[1]===139) {
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    bytes=new Uint8Array(await new Response(stream).arrayBuffer());
  }
  if (recordPins[name]) {
    const hash = Array.from(new Uint8Array(await sha256(bytes)), b=>b.toString(16).padStart(2,'0')).join('');
    if (hash !== recordPins[name]) throw Error(name+' differs from its registered observer record.');
  }
  const value = JSON.parse(new TextDecoder().decode(bytes));
  jsonCache.set(url,value);
  return value;
}

function checkedGateway(a, slot, b, back) {
  const left = a.neighbors[slot], right = b.neighbors[back];
  if (Number(left.offset)!==b.offset || Number(right.offset)!==a.offset ||
      left.reverse_slot!==back || right.reverse_slot!==slot ||
      !left.verified || !right.verified) throw Error('Native gateway records disagree.');
  const rank = left.service_rank, word = left.service_receipt, peer = right.service_receipt;
  if (rank!=null && (!left.enrolled || !right.enrolled || right.service_rank!==rank || word==null || peer==null ||
      ((word&240)|((word&3)<<2)|((word>>2)&3))!==peer)) throw Error('Native service receipts disagree.');
  return {a:a.offset,b:b.offset,slot_a:slot,slot_b:back,port_a:a.mouths[slot],port_b:b.mouths[back],
    rank,receipts:rank==null?null:[word,peer],strict:rank!=null && (word>>4)===1};
}

function makeScene(board,center,cells,geometry) {
  const byOffset = new Map(cells.map(c=>[c.offset,c]));
  if (!byOffset.has(center)) throw Error('Cut excludes its central observer.');
  const gateways = [];
  for (const cell of cells) {
    if (!cell.mouths || cell.mouths.length!==3) throw Error('Material mouth chart is missing at '+cell.offset+'.');
    for (const peer of cell.neighbors) {
      const other = byOffset.get(Number(peer.offset));
      if (peer.verified && other && other.offset>cell.offset) gateways.push(checkedGateway(cell,peer.slot,other,peer.reverse_slot));
    }
  }
  return {board,center,cells,gateways,geometry,kind:'instrument',frames:[],
    description:'Each cell is a native observer with twelve material ports and thirty internal seams. Wires join the mutually identified gateway ports. Drag to orbit the cut.'};
}

async function cutAt(board,center,radius,opts) {
  const [patch,chart] = await Promise.all([
    generateNativeSlice({board,station_offset:center,radius,budget:1400},opts),loadMaterialPortChart(board,opts)]);
  return makeScene(board,patch.center,patch.nodes.map(n=>({...n,mouths:chart(n)})),patch.geometry);
}

// The aperture is a geometric disk, not a graph-distance ball. Match by
// address, including the cross-base-face cells in the Level 13 aperture.
async function exactCut(board,center,offsets,opts,rings = new Map()) {
  if (board==='l13' && offsets.some(i=>i>=4**10)) {
    const table = (await json('volume-boundary-l13-complete.json',opts)).slot_to_material_ports;
    const cells = offsets.map(offset=>({offset,ring:rings.get(offset),mouths:table[offset],initial_load:null,
      neighbors:wholeSpherePorts(board,offset)}));
    return makeScene(board,center,cells,placeWholeSphere(board,center,cells));
  }
  const pts = offsets.map(i=>screenPoint(board,i));
  const bounds = {min_x:Math.min(...pts.map(p=>p.x)),max_x:Math.max(...pts.map(p=>p.x)),
    min_y:Math.min(...pts.map(p=>p.y)),max_y:Math.max(...pts.map(p=>p.y))};
  const [wire,chart] = await Promise.all([wiringWindow({board,...screenPoint(board,center),bounds},
    {base:new URL('native-wiring/',opts.base),signal:opts.signal}),loadMaterialPortChart(board,opts)]);
  const wanted = new Set(offsets);
  const cells = wire.nodes.filter(n=>wanted.has(n.offset)).map(n=>({...n,ring:rings.get(n.offset),mouths:chart(n)}));
  if (cells.length!==wanted.size) throw Error('A named station is outside the released wiring cut.');
  return makeScene(board,center,cells,placeSlice(board,center,cells));
}

async function apertureScene(board,opts) {
  const aperture = (await json('volume-apertures.json',opts)).boards[board];
  const center = aperture.stations[aperture.center_index].offset;
  const origins = aperture.stations;
  const scene = await exactCut(board,center,origins.map(s=>s.offset),opts,new Map(origins.map(s=>[s.offset,s.ring])));
  const actual = new Set(scene.gateways.map(e=>[e.a,e.slot_a,e.b,e.slot_b].join('/')));
  if (actual.size!==aperture.edges.length || aperture.edges.some(([a,pa,b,pb])=>!actual.has(
      [origins[a].offset,pa,origins[b].offset,pb].join('/')))) throw Error('Cut differs from the registered circular aperture.');
  const byOffset = new Map(scene.cells.map(c=>[c.offset,c]));
  for (const {offset,report} of origins) {
    if (!report) continue;
    const cell = byOffset.get(offset);
    if (cell.initial_load!=null && cell.initial_load!==report[2]) throw Error('Initial load differs between native and central records.');
    cell.initial_load = report[2]; cell.report = report;
  }
  const last = Math.max(...origins.map(s=>s.report?.[0]??0));
  scene.kind='origins'; scene.aperture=aperture;
  scene.description='Cells light up when Observer 0 first receives their tagged initial loads. The bright ports on the central cell show the registered ingress slots. A cell highlight identifies the origin of a report.';
  scene.frames=Array.from({length:last+1},(_,version)=>{
    const arriving=origins.filter(s=>s.report?.[0]===version);
    return {version,label:'Journal '+version,activeOffsets:arriving.map(s=>s.offset),
      seenOffsets:origins.filter(s=>s.report && s.report[0]<=version).map(s=>s.offset),
      reading:arriving.length+' newly reported '+(arriving.length===1?'origin':'origins'),
      ingress:[...new Set(arriving.map(s=>s.report[1]).filter(s=>s<3))],events:[]};
  });
  return scene;
}

async function wideOpening(board,opts) {
  const [scene,record]=await Promise.all([apertureScene(board,opts),json('player-context/'+board+'-origins.json.gz',opts)]);
  if(record.format!==1 || record.board!==board || record.center!==scene.center || record.through!==128 ||
     record.radius!==104 || record.inputs?.central_journal!==scene.aperture.journal_sha256 ||
     !Number.isInteger(record.cells) || record.reported!==record.origins.length ||
     record.reported>record.cells)throw Error('The wider central journal and its registered cut disagree.');
  const byOffset=new Map(), frames=Array.from({length:record.through+1},(_,version)=>({
    version,label:'Journal '+version,activeOffsets:[],ingress:[],loads:[0,0,0],events:[]
  }));
  let previous=-1;
  for(const [offset,version,slot,load] of record.origins) {
    if(!Number.isSafeInteger(offset) || offset<=previous || !Number.isInteger(version) || version<0 ||
       version>record.through || ![0,1,2,3].includes(slot) || ![0,1,2].includes(load) ||
       (version===0)!==(offset===scene.center) || (version===0)!==(slot===3))
      throw Error('Invalid central receipt for native observer '+offset+'.');
    previous=offset;
    byOffset.set(offset,[version,slot,load]);
    const frame=frames[version];
    frame.activeOffsets.push(offset);
    frame.loads[load]++;
    if(slot<3 && !frame.ingress.includes(slot))frame.ingress.push(slot);
  }
  for(const station of scene.aperture.stations) {
    const receipt=byOffset.get(station.offset);
    if(station.report && (!receipt || !station.report.every((value,i)=>value===receipt[i])))
      throw Error('A wide journal receipt disagrees with the calibrated central aperture.');
  }
  let cumulative=0;
  for(const frame of frames) {
    cumulative+=frame.activeOffsets.length;
    frame.received=cumulative;
    frame.ingress.sort();
    const count=frame.activeOffsets.length;
    frame.reading=count+' newly reported '+(count===1?'origin':'origins');
  }
  scene.frames=frames;
  scene.contextTarget=record.cells;
  scene.wideJournal={cells:record.cells,reported:record.reported,radius:record.radius,through:record.through,byOffset};
  scene.description='A native observer lights up at the first journal version when Observer 0 received its initial load. The 104-hop screen cut is fixed throughout the replay. Cells without a recorded receipt by version 128 remain visible as wiring.';
  return scene;
}

async function journalRelay(board,opts) {
  if(board!=='l202')throw Error('The three-hop report is registered on Level 202.');
  const [scene,release]=await Promise.all([apertureScene(board,opts),json('volume-journal-relays.json',opts)]);
  const route=release.boards[board].source_path,stations=new Map(scene.cells.map(n=>[n.offset,n]));
  const [origin]=route.offsets,word=stations.get(origin)?.report;
  if(route.enrolled_hops!==3||route.offsets.at(-1)!==scene.center||!word||
     word[0]!==3||word[1]!==route.central_ingress||word[2]!==0||
     release.boards[board].central_journal_sha256!==scene.aperture.journal_sha256)
    throw Error('The relay and central journal disagree about their tagged origin.');
  scene.kind='journal';scene.frames=[{label:'Origin record',version:0,activeOffsets:[origin],events:[],
    reading:'Origin '+origin+' · load '+word[2]}];
  for(const [index,edge] of route.edges.entries()){
    const gate=scene.gateways.find(e=>e.a===Math.min(edge.from,edge.to)&&e.b===Math.max(edge.from,edge.to));
    if(!gate)throw Error('A certified relay leaves the native cut.');
    const forward=gate.a===edge.from,slots=forward?[gate.slot_a,gate.slot_b]:[gate.slot_b,gate.slot_a],
          ports=forward?[gate.port_a,gate.port_b]:[gate.port_b,gate.port_a];
    const receipts=forward?gate.receipts:gate.receipts?.slice().reverse();
    if(edge.from!==route.offsets[index]||edge.to!==route.offsets[index+1]||!receipts||
       gate.rank!==edge.native_rank||ports.some((p,i)=>p!==edge.material_ports[i])||
       slots.some((p,i)=>p!==edge.slots[i])||receipts.some((p,i)=>p!==edge.material_words[i]))
      throw Error('The enrolled relay differs from its native gateway witnesses.');
    const version=index+1;
    const event={a:edge.from,b:edge.to,slot_a:slots[0],slot_b:slots[1],port_a:ports[0],port_b:ports[1],
      origin,load:word[2],service:'journal',strict:false};
    const receipt=version===word[0];
    scene.frames.push({label:receipt?'Journal '+version:'Relay '+version,version,events:[event],
      activeOffsets:[edge.from,edge.to],ingress:receipt?[route.central_ingress]:[],
      reading:receipt?edge.from+' slot '+slots[0]+' → Observer 0 slot '+slots[1]+' · version '+version:
        edge.from+' slot '+slots[0]+' → '+edge.to+' slot '+slots[1]});
  }
  scene.description='The named origin retains its load-zero report as observers copy it across three enrolled gateways. Intermediate steps follow one certified shortest path. Observer 0 recorded the source at version 3 through slot 1.';
  return scene;
}

function frameForRank(rank,events) {
  const strict=events.filter(e=>e.strict).length;
  const held=events.filter(e=>e.service==='withheld').length;
  const quiet=events.length-strict-held;
  const readings=[strict+' strict',quiet+' quiet'];
  if(held)readings.push(held+' withheld');
  return {label:'Service rank '+rank,rank,events,reading:readings.join(' · '),
    activeOffsets:[...new Set(events.flatMap(e=>[e.a,e.b]))]};
}

function serviceFrames(scene,subset = scene.gateways) {
  const grouped = new Map();
  for (const e of subset) {
    if (e.rank==null) continue;
    if (!grouped.has(e.rank)) grouped.set(e.rank,[]);
    grouped.get(e.rank).push(e);
  }
  return [{label:'Initial loads',rank:0,events:[],activeOffsets:[],reading:'Recorded initial station loads'},
    ...[...grouped].sort((a,b)=>a[0]-b[0]).map(([rank,edges])=>frameForRank(rank,edges))];
}

async function nativeFootprint(board,component,opts) {
  const release=await replayWindow({board,component_id:component,radius:3,limit:1},
    {base:new URL('screen-replay/',opts.base),signal:opts.signal});
  const record=release.rows[0];
  if (record.component_id!==component) throw Error('Footprint differs from the selected catalogue record.');
  return record;
}

function archiveFrames(scene,row) {
  if (row.cuts) {
    const frames=row.cuts.map(c=>({label:'Service rank '+c.rank,rank:c.rank,events:[],
      activeOffsets:[c.positive,c.negative].filter(i=>i!=null),
      cellWeights:[[c.negative,-1],[c.positive,1]].filter(([i])=>i!=null),
      reading:c.rims?'Signed contrast at '+c.rims.length+' enclosing surveys':'Signed home-load contrast'}));
    const fixed=row.fixed_apertures?.at(-1);
    if(fixed)frames.push({label:'Outer journal survey',events:[],
      activeOffsets:fixed.shell_records[0].map(r=>r[0]).filter(Number.isSafeInteger),
      reading:fixed.changed_shell_words+' changed outer journal words · radius '+fixed.radius});
    return [{label:'Original preparation',events:[],activeOffsets:[]},...frames];
  }
  const events = row.events??[];
  const lookup = new Map(scene.gateways.map(e=>[[e.a,e.b].join('/'),e]));
  return serviceFrames(scene,events.map(e=>{
    const key = [Math.min(e.a,e.b),Math.max(e.a,e.b)].join('/');
    const original = lookup.get(key);
    if (!original || original.rank!==e.rank) throw Error('The intervention record lies beyond its native cut.');
    return {...original,strict:e.control_service==='strict',service:e.control_service,
      originalStrict:original.strict};
  }));
}

const kernels=new Map();
export async function repairKernel(opts) {
  const url=import.meta.url.startsWith('file:')?new URL('../engine/lss.wasm',opts.base):new URL('engine/lss.wasm',import.meta.url);
  if(kernels.has(url.href))return kernels.get(url.href);
  const response=await fetch(url,{signal:opts.signal});
  if(!response.ok)throw Error('Native intervention engine is unavailable.');
  const bytes=await response.arrayBuffer();
  const hash=Array.from(new Uint8Array(await sha256(bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  if(hash!=='9bb6c04ed9a3c2f65eec5300dc0c0195048677e7f7f751825df8c67b9df1b99e')throw Error('Repair kernel differs from the archived campaign.');
  const kernel=(await WebAssembly.instantiate(bytes)).instance.exports;
  kernels.set(url.href,kernel);return kernel;
}

async function intervention(board,experiment,opts) {
  const params=experiment.params??{};
  const key=params.case??'two_replacements';
  let row,center;
  if(key==='custom'){
    const formation={source_offset:experiment.offset??Number(params.source),
      partner_offset:experiment.partner,formation_rank:experiment.rank};
    if(!Number.isSafeInteger(formation.partner_offset)||!Number.isSafeInteger(formation.formation_rank)){
      const footprint=await nativeFootprint(board,Number(params.id),opts);
      const seam=footprint.seams.find(s=>s.source_offset===formation.source_offset);
      if(!seam)throw Error('The selected intervention source is absent from the footprint.');
      formation.partner_offset=seam.partner_offset;formation.formation_rank=seam.formation_rank;
    }
    row=await withholdFormation(board,formation,await repairKernel(opts),{base:new URL('native-wiring/',opts.base),signal:opts.signal});
    center=formation.source_offset;
  }else {
    const [prefix,name]=key.split(':');
    const files={enc:'encounter-interventions',rim:'enclosing-currents',fixed:'fixed-apertures'};
    const selected=(await json((files[prefix]??'repair-interventions')+'.json',opts)).boards[board].cases[name??prefix];
    if(!selected)throw Error('Named intervention is absent from its measurement register.');
    row=prefix==='enc'?selected.arms[Math.max(0,Math.min(2,Number(params.arm??2)))]:selected;
    center=selected.source??selected.offset_a;
  }
  const offsets=[center,...(row.events??[]).flatMap(e=>[e.a,e.b]),...(row.cuts??[]).flatMap(c=>[c.negative,c.positive]),
    ...(row.fixed_apertures?.at(-1)?.shell_records?.[0]??[]).map(r=>r[0])].filter(Number.isSafeInteger);
  let scene=await cutAt(board,center,5,opts);
  const present=new Set(scene.cells.map(n=>n.offset));
  if(offsets.some(i=>!present.has(i)))scene=await exactCut(board,center,[...new Set([...present,...offsets])],opts);
  scene.kind='intervention';scene.frames=archiveFrames(scene,row);
  scene.description='Replay of the matched intervention. The highlighted cells and reciprocal gate belong to this recorded comparison. A dashed gate marks a withheld service.';
  if(row.settled_observers)scene.frames.push({label:'Settled comparison',events:[],
    activeOffsets:row.settled_observers.map(s=>s.station),cellWeights:row.settled_observers.map(s=>[s.station,s.withheld-s.archived]),
    reading:row.settled_observers.length+' stations with changed final loads'});
  return scene;
}

const spatialRoutes = new Set(['campaign-interferometer.html','campaign-catalogue-marker.html','campaign-volume.html',
  'campaign-volume-boundary.html','campaign-volume-pair.html','campaign-volume-coincidence.html']);

export async function loadScreenScene(experiment,{base=defaultBase,signal}={}) {
  const folder = new URL(base??defaultBase,globalThis.location?.href??import.meta.url);
  if (!folder.pathname.endsWith('/')) folder.pathname+='/';
  const opts = {base:folder,signal};
  const board = String(experiment.board??'l202').toLowerCase();
  if (!Object.hasOwn(centralOffset,board)) throw Error('Unknown screen board '+board+'.');
  const spec=experiment.screenSpec??{}, params=experiment.params??{};
  const path=experiment.path??'', trial=params.trial??'';
  if(experiment.id==='level-'+board.slice(1)+'-protected-endpoint')return protectedEndpointScene(board,opts,exactCut);
  if(experiment.id==='tagged-charge-handoff'||spec.trackTag)return taggedHandoffScene(experiment,board,opts,nativeFootprint,cutAt,repairKernel);
  if(experiment.id==='level-'+board.slice(1)+'-wide-repairs'){
    const [scene,law]=await Promise.all([apertureScene(board,opts),repairKernel(opts)]);
    return wideRepairScene(board,opts,scene,law);
  }
  if(wideOpenings.has(experiment.id))return wideOpening(board,opts);
  if(experiment.id==='three-hop-report')return journalRelay(board,opts);
  if(experiment.id==='level-202-repairs'){
    const scene=await apertureScene(board,opts);
    scene.kind='services';scene.wideServiceRanks=true;
    scene.frames=serviceFrames(scene).map(f=>({...f,reading:'Central cut · '+f.reading}));
    scene.description='The same 126 native observers and 173 reciprocal gates appear in the Level 202 opening. Here a gate lights at its recorded service rank, a clock independent of the first-receipt journal version.';
    return scene;
  }
  if(path==='campaign-gaps.html'){
    const target=Number(params.station??experiment.offset);
    const aperture=await apertureScene(board,opts);
    const covered=new Map(aperture.cells.map(c=>[c.offset,c]));
    if(!covered.has(target))throw Error('The exceptional station lies outside the certified native mouth table.');
    const rings=new Map([[target,0]]);
    let frontier=[target];
    for(let ring=1;ring<=3;ring++){
      const next=[];
      for(const offset of frontier)for(const link of covered.get(offset).neighbors){
        const peer=Number(link.offset);
        if(!link.verified||!covered.has(peer)||rings.has(peer))continue;
        rings.set(peer,ring);next.push(peer);
      }
      frontier=next;
    }
    const scene=await exactCut(board,target,[...rings.keys()],opts,rings);
    scene.readers=[target];scene.frames=[{label:'Registered station',activeOffsets:[target],events:[]}];
    return scene;
  }
  if (openings.has(experiment.id) || spatialRoutes.has(path) ||
      (path==='campaign-custody.html' && trial.includes('observer0'))) {
    const scene=await apertureScene(board,opts);
    if(!openings.has(experiment.id)) {
      scene.kind='instrument'; scene.description='Native cells and reciprocal gateways in the registered circular aperture; the central reticle marks Observer 0.'; scene.frames=[{label:'Native aperture',activeOffsets:[],events:[]}];
    }
    return scene;
  }
  if (path==='campaign-archive.html') return intervention(board,experiment,opts);
  if (path==='campaign-index.html') return intervention(board,{params:{case:'rim:two_rims_follow'}},opts);

  let offsets = spec.offsets, center=spec.centerOffset??experiment.offset??params.source;
  if(path==='campaign-mouth.html'){
    const packet=await json('compact-mouth-readings.json',opts);
    const run=packet.runs.find(r=>r.board===board&&r.frame===Number(params.frame??0)&&r.preparation===(params.prep??'compact-visible-inside'));
    if(!run)throw Error('Selected mouth measurement is missing.');
    center=run.station;
  }
  const dynamics=path==='campaign-dynamics.html';
  if (dynamics || ['campaign-chamber.html','campaign-equilibrium.html','campaign-calorimetry.html'].includes(path)) {
    const id = trial.match(dynamics?/^l(?:202|13)-p\d+/:/^l(?:202|13)-(?:disk|cycle|bypass)/)?.[0];
    const fixture=(await json(dynamics?'dynamics-geometry.json':'thermal-geometry.json',opts)).views[id];
    if (!fixture) throw Error('Named native chamber geometry is missing.');
    offsets=fixture.cells.map(c=>c.offset);
    center=fixture.cells.reduce((c,n)=>Math.hypot(...n.tangent)<Math.hypot(...c.tangent)?n:c).offset;
  }
  if(path==='campaign-swap.html') {
    const ordinal=Number(trial.match(/-s(\d+)-/)?.[1]);
    const record=(await json('encounter-swap-routes.json',opts)).records.find(r=>r.board===board&&r.ordinal===ordinal);
    if(!record) throw Error('Selected encounter is missing from the native routing ledger.');
    center=record.owners[1];
  }

  const rawId=spec.componentId??experiment.component??params.id??trial.match(/^l(?:202|13)-(\d+)-/)?.[1];
  const component=rawId==null?null:Number(rawId);
  const footprint=component!=null?await nativeFootprint(board,component,opts):null;
  const selected=footprint?.seams.find(s=>s.disposition==='third_in_core')??footprint?.seams[0];
  center=center??selected?.source_offset??centralOffset[board];
  center=nativeOffset(board,center);
  let scene=offsets?await exactCut(board,center,offsets,opts):await cutAt(board,center,spec.radius??5,opts);
  scene.readers=[center];
  if (spec.archive || experiment.id==='level-202-repairs' || experiment.id==='level-13-repairs' || experiment.kind==='archive'&&footprint && !path.startsWith('campaign-')) {
    scene.kind='services';
    if (footprint) {
      const explicit=spec.centerOffset??experiment.offset??params.source;
      const seams=explicit==null?footprint.seams:footprint.seams.filter(s=>s.source_offset===center);
      const named=seams.flatMap(s=>[s.source_offset,s.partner_offset,...(s.disposition==='third_in_core'?[s.receiver_offset]:[])]);
      const present=new Set(scene.cells.map(c=>c.offset));
      if(named.some(i=>i!=null&&!present.has(i)))scene=await exactCut(board,center,[...new Set([...present,...named.filter(i=>i!=null)])],opts);
      scene.kind='services';
      const edges=scene.gateways.filter(e=>seams.some(s=>s.formation_rank===e.rank &&
        (s.source_offset===e.a&&s.partner_offset===e.b || s.source_offset===e.b&&s.partner_offset===e.a)));
      if (!edges.length) throw Error('The selected footprint has no matching native forming receipt on this cut.');
      scene.frames=serviceFrames(scene,edges);
      const acquired=seams.filter(s=>s.receiver_offset!=null&&s.disposition==='third_in_core');
      if(acquired.length)scene.frames.push({label:'Terminal register',events:[],
        reading:'Booked receiver reading · separate from the service-rank clock',activeOffsets:acquired.map(s=>s.receiver_offset)});
      scene.footprint=footprint;
    } else scene.frames=serviceFrames(scene);
    scene.description='Quiet and strict services replay at their native dependency rank. A bright wire joins the two material mouths that gave reciprocal receipts. Hover a cell to read its initial load or the active pair of incoming loads.';
  } else scene.frames=spec.frames??[{label:'Native preparation',events:[],activeOffsets:footprint?[center]:[]}];
  return scene;
}
