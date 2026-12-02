// The player consumes the same acquisition kernels and registered inputs as the
// archived instruments. Only the readout geometry and native-frame projection
// are new. The central decoder never receives the controller's hidden positions.
import { sha256 } from './digest.js';
import { guideLength, mount, runVolumeCase, decode, shadowTrial, orientationTrial } from './campaign-volume-engine.js';
import { pairTrial } from './campaign-volume-pair-core.js';
import { coincidenceTrial, oneCoincidence } from './campaign-volume-coincidence-core.js';
import { boundaryTrial } from './campaign-volume-boundary-core.js';
import { taggedShot } from './campaign-catalogue-marker-core.js';
import { individual } from './campaign-interferometer-core.js';

const pins = {
  'volume-apertures.json': '26fb800e624bde991b2fe811d335d525a721474262174025e6b43ccc4c6db482',
  'observer-volume.json': '4c91145f0e22a865475f9b9dc6ae139c5999faf3cc4791845d1b27d17b05b6b6',
  'volume-marker-native.json': '3dd06cb666ef5ea92a0e36638b187352a8f6683cc73f435ea865b39ffbab1e9d',
  'volume-pair-routes.json': '30ea41c2e7654b8410b79142d32b0c35a66b80f0d7cfbdf82cf1023658ac56b8',
  'volume-boundary-native.json': 'f9ff2d8e62a20b586b06484e11116d47c4346bb1f390d5c8030f3fa139cf808d',
  'volume-interferometer-native.json': '7c4195e63bce993d383be0a260b84a0d2ee8964a90743c208f32d316c40a8056',
  'volume-journal-relays.json': '035a7cad3e39e7a9d7b455001d994cafbe8721ad6b13f79ed4cb618bd46c7e40',
  'engine/aperture-pointer.wasm': '6ce2a2885b5a97c0fb34c99efd7e6589e283968b93004a799244f08bdb1c50e0',
};
const assets = new Map();
async function registered(name, base, signal) {
  const wasm = name.endsWith('.wasm');
  const url = new URL(name, wasm ? import.meta.url : base).href;
  if (assets.has(url)) return assets.get(url);
  const response = await fetch(url, {signal});
  if (!response.ok) throw Error('Could not load ' + name);
  const bytes = await response.arrayBuffer();
  const digest = Array.from(new Uint8Array(await sha256(bytes)), n => n.toString(16).padStart(2,'0')).join('');
  if (digest !== pins[name]) throw Error('Spatial replay input differs from its registered file: ' + name);
  const data = wasm ? (await WebAssembly.instantiate(bytes)).instance.exports : JSON.parse(new TextDecoder().decode(bytes));
  assets.set(url, data);
  return data;
}

const sorted = values => [...new Set(values)].sort((a,b) => a-b);
const scaled = (point, value) => point.map(n => n * value);
function product(label, description, frames) {
  return {
    label, description, frames,
    nativeFrames: frames.map(f => {
      const activeOffsets = [...new Set(f.activeOffsets || [])];
      const local = activeOffsets.length === 1 ? '1 native observer' : activeOffsets.length+' native observers';
      const emitter=f.observerTags?.find(tag=>tag.label==='A');
      const reading=emitter?'Emitter A at '+emitter.offset+' · '+local+' active':local;
      return {label:f.label,activeOffsets,events:[],reading:f.peerReading || reading,observerTags:f.observerTags};
    }),
  };
}
function opening(aperture, screen) {
  const stations = aperture.stations.filter(s => s.report);
  const versions = screen?.frames?.map(f => f.version);
  if (!versions?.length || versions.some(v => !Number.isInteger(v))) throw Error('The opening requires its central journal timeline.');
  if (Number(screen.center) !== aperture.stations[aperture.center_index].offset &&
      Number(screen.center?.offset) !== aperture.stations[aperture.center_index].offset)
    throw Error('The displayed cut and journal have different observers.');
  const shells = sorted(stations.map(s => s.report[0])).map(version => {
    const arrived = stations.filter(s => s.report[0] === version);
    const loads = [0,1,2].map(value => arrived.filter(s => s.report[2] === value).length);
    return {version, radius:version / Math.max(1,versions.at(-1)), count:arrived.length, loads};
  });
  const frames = versions.map(version => {
    const received = shells.filter(s => s.version <= version);
    const count = received.reduce((sum, s) => sum + s.count, 0);
    const batch=received.at(-1);
    return {label:'Journal '+version, shells:received, count,
      reading:'+'+batch.count+(batch.count===1?' report · ':' reports · ')+count+' / '+stations.length+' received',
      loads:batch.loads, centralPulse:batch.count};
  });
  return {
    label:'Receipt shells',
    description:'Observer 0 receives the initial loads of this exact circular cut. Each shell is a first-receipt journal version. Brightness and texture density track new reports. The three load counters encode the new batch. The moving annulus is a visual transition within the acquired receipt depth. Bearings are unresolved. The archive contains no measured plasma density, sky direction or proper radius.',
    frames, center:aperture.stations[aperture.center_index].offset,
  };
}

function wideOpening(screen,board) {
  const journal=screen?.wideJournal;
  if(!journal || screen.board!==board || screen.frames.length!==journal.through+1 ||
     screen.frames.at(-1).received!==journal.reported)throw Error('The wide receipt volume needs its matching screen journal.');
  const checkpoints=[],format=new Intl.NumberFormat('en-US');
  let previous=null,latest=null;
  const frames=screen.frames.map(f=>{
    const count=f.activeOffsets.length;
    if(count) {
      previous=latest;
      latest={version:f.version,radius:f.version/journal.through,count,loads:f.loads};
      if(f.version%8===0)checkpoints.push(latest);
    }
    // Keep eight-version graticules and both latest observed depths. Every
    // batch, including every empty version, remains in the acquisition timeline.
    const shells=checkpoints.filter(shell=>shell!==previous && shell!==latest);
    if(previous)shells.push(previous);
    if(latest)shells.push(latest);
    return {label:f.label,reading:'+'+format.format(count)+(count===1?' report · ':' reports · ')+
      format.format(f.received)+' / '+format.format(journal.cells)+' origins received',
      shells,loads:f.loads,centralPulse:count,retainedShell:count===0,count:f.received};
  });
  return {label:'Receipt shells',frames,center:screen.center,
    description:'Observer 0 receives tagged initial loads from this 104-hop screen cut. Shell radius shows the first-receipt journal version on a scale of 0 to 128. The counters give the three recorded load totals for the current version. The journal supplies no sky bearing or proper radius for these origins.'};
}

function insideModelFit(result) {
  const marks = [];
  if (!result?.depth || ['incompatible','no-resolved-signal'].includes(result.status)) return marks;
  const ranges = result.status === 'pair-compatible' ? [result.pair.near, result.pair.far] : [result.depth];
  for (const r of ranges) {
    const direction = result.bearing?.direction;
    const cone = result.bearing?.halfAngle;
    if (!direction || cone >= 90) marks.push({type:'range', radius:r.value / guideLength, bounds:scaled(r.bounds,1/guideLength)});
    else marks.push(fitted(direction, r, cone));
  }
  return marks;
}
function fitted(direction, range, angle) {
  return {type:'fit', direction, radius:range.value / guideLength, bounds:scaled(range.bounds,1/guideLength), halfAngle:angle};
}
function nativeReceipts(model, records, cut) {
  const sites = [];
  for (const r of records) {
    for (const path of r.paths || []) if (path[cut] != null) sites.push(model.nodes[path[cut]].offset);
    const step = cut - r.trigger - 1;
    if (r.relay?.[step] != null) sites.push(model.nodes[r.relay[step]].offset);
    if (cut === r.arrival) sites.push(model.nodes[r.station].offset);
  }
  return [...new Set(sites)];
}
function retainEpochFits(frames) {
  let last=null;
  for(const f of frames) {
    if(f.complete) {
      last=f.marks.length?{epoch:f.epoch,marks:f.marks}:null;
    } else if(last && f.epoch!==last.epoch) {
      // A retained earlier fit can identify a current screen source only when
      // that source still has the same registered transmitter address.
      f.marks=last.marks.map(mark=>mark.tag?.offset!=null && !f.observerTags?.some(t=>t.offset===mark.tag.offset)
        ? {...mark,tag:null} : mark);
      f.previousEpoch=last.epoch;
      f.reading='Last measured epoch '+last.epoch+' · acquiring '+f.epoch+' ('+f.receiptCount+'/'+f.totalReceipts+')';
    } else if(!f.marks.length) {
      f.reading='Acquiring range and bearing · '+f.receiptCount+'/'+f.totalReceipts;
    }
  }
}
function ordinary(model, key, wasm) {
  const trial = runVolumeCase(model, key, wasm);
  const singleHead=['parked','turn','radial'].includes(trial.program);
  const frames = trial.frames.flatMap(f=>{
    // A single-source preparation fixes the launch owner. Its address comes
    // from the enrolled routes; the spatial inverse receives only meter data.
    const launch=singleHead?f.records[0].paths[0][0]:null;
    if(singleHead && !f.records.every(r=>r.paths.length===1 && r.paths[0][0]===launch))
      throw Error('Single-head aperture routes disagree on the emitting observer.');
    const source=singleHead?{key:'A',label:'A',offset:model.nodes[launch].offset}:null;
    return sorted([0,...f.records.map(r=>r.trigger),...f.records.map(r=>r.arrival)]).map(cut=>{
      const result=decode(model,f.records,trial.calibrations,cut),complete=cut===f.end;
      const marks=insideModelFit(result);
      if(complete && source && ['localized','wide-bearing'].includes(result.status) && marks.length===1)
        marks[0].tag=source;
      return {epoch:f.epoch,complete,label:'Epoch '+f.epoch+' · relay '+cut,reading:result.received+' / '+f.records.length+' reports',
        centralPulse:f.records.filter(r=>r.arrival===cut).length,receiptCount:result.received,totalReceipts:f.records.length,
        observerTags:source?[source]:undefined,activeOffsets:nativeReceipts(model,f.records,cut),marks};
    });
  });
  retainEpochFits(frames);
  for(const f of frames.filter(f=>f.complete)) {
    const values=f.marks.map(m=>(m.radius*guideLength).toFixed(2));
    const tagged=f.marks.length===1 && f.marks[0].tag?f.marks[0]:null;
    if(tagged){
      const bearing=tagged.type==='range'?'bearing unresolved':'bearing cone '+tagged.halfAngle.toFixed(1)+'° half-angle';
      f.reading=tagged.tag.label+' · range '+tagged.bounds.map(x=>(x*guideLength).toFixed(2)).join('–')+' guide units · '+bearing;
    }else if(values.length)f.reading=(values.length===1?'Range ':'Ranges ')+values.join(' / ')+' guide units';
    else f.reading='Completed aperture · no compatible source fit';
  }
  return product('Calibrated volume', 'Radial intervals and angular cones come from the returned signed pointer counts and the independent lamp survey. Distance is in units of the ten-unit guide. A failed fit draws no source.', frames);
}
function pair(model, prior, query) {
  const arm = Number(query.get('arm') || 0);
  const second = query.get('second') !== '0';
  const mirror = query.get('mirror') === '1';
  const tilt = query.get('tilt') === '1';
  const frames = prior.frames.filter((_,i) => !mirror || i===2).flatMap((f) => {
    const epoch = prior.frames.indexOf(f);
    const chosen = (mirror ? prior.mirror.arms : f.arms)[arm];
    const records = chosen.records.filter(r => (second || !r.id.includes('·')) && (r.id!=='Q′' || tilt) && (r.id!=='Q' || mirror || query.get('quadrupole')==='1'));
    const needed = records.filter(r => !r.id.startsWith('Q'));
    return sorted([0, ...records.map(r => r.trigger), ...records.map(r => r.arrival)]).map(cut => {
      const received = records.filter(r=>r.arrival<=cut);
      let marks = [];
      if (needed.every(r=>r.arrival<=cut)) {
        const fit = mirror || !second ? chosen.baseline : chosen.fit;
        const completedMirror = mirror && received.some(r=>r.id==='Q′') && received.some(r=>r.id==='Q');
        const solutions = completedMirror ? chosen.fit.estimated.map(direction => ({direction, range:chosen.baseline.near,halfAngle:chosen.fit.halfAngle})) : fit.solutions;
        marks = solutions ? solutions.map(x=>fitted(x.direction,x.range,x.halfAngle)) :
          [fit.near,fit.far].map(r=>({type:'range',radius:r.value/guideLength,bounds:scaled(r.bounds,1/guideLength)}));
      }
      return {epoch,complete:received.length===records.length,label:'Epoch '+epoch+' · relay '+cut, reading:received.length+' / '+records.length+' reports',
        centralPulse:records.filter(r=>r.arrival===cut).length, receiptCount:received.length, totalReceipts:records.length,
        activeOffsets:nativeReceipts(model,records,cut),marks};
    });
  });
  retainEpochFits(frames);
  for(const f of frames.filter(f=>f.complete && f.marks.length===2)) {
    const [near,far]=f.marks;
    const overlap=near.bounds[1]>=far.bounds[0] && far.bounds[1]>=near.bounds[0];
    const formatted=f.marks.map(m=>(m.radius*guideLength).toFixed(2)).join(' / ');
    if(f.marks.every(m=>m.type==='range') && overlap)
      f.reading='Overlapping ranges '+formatted+' guide units · bearings unresolved';
    else
      f.reading='Ranges '+formatted+' guide units'+(mirror?' · unordered rays':near.type==='range'?' · bearings unresolved':'');
  }
  return product('Calibrated pair', 'Returned range intervals and bearing cones for the prepared two-source family. At coincident depths the ordinary readings leave angular assignments unresolved. Each epoch uses its own calibrated preparation.',frames);
}
function coincidence(model, target, routes, prior, variant, query, wasm) {
  const trial = coincidenceTrial(model.name,target,routes,prior,variant,wasm);
  const shot = oneCoincidence(trial,query.get('mode')||'strong',Number(query.get('shot')||1),wasm,model);
  const windows = trial.spatial.rangeFit.map(s=>fitted(s.direction,s.range,s.halfAngle));
  // Each commissioned window has one enrolled native counter and its own
  // route to the journal. Either emitter can contribute to either counter.
  const observerTags=trial.windows.map((window,i)=>{
    if(model.nodes[window.center_route[0]].offset!==window.station ||
       model.nodes[window.center_route.at(-1)].offset!==trial.center)
      throw Error('A spatial window and its original receiving observer disagree.');
    return {key:i?'B':'A',label:i?'F':'N',offset:window.station};
  });
  const frames = sorted(shot.rows.map(r=>r.round)).map(round=>{
    const isReceived = trial.windows.map(w => round >= trial.wait+w.center_route.length-1);
    const bits = isReceived.map((known,i) => known ? shot.click[i] : '·');
    let label='Relay '+round,peerReading;
    if(round===-8){label='Forming seam';peerReading='Endpoint owners compare the rank-'+trial.service.native_rank+' forming receipts';}
    else if(round<0){label=round===-1?'Local sign copy':'Prepare emitters';}
    else if(round===0){label='Gate emission';peerReading='Endpoint shutter readings '+shot.emit.join(' / ');}
    else if(round===trial.wait){label='Read windows';peerReading='Local detectors record N '+shot.click[0]+' · F '+shot.click[1];}
    else if(round===trial.centralRound){label='Compare at Observer 0';peerReading='Observer 0 compares both returned detector records';}
    return {label,peerReading,reading:'Near '+bits[0]+' · far '+bits[1],
      centralPulse:shot.rows.filter(r=>r.round===round && r.observer===trial.center).length,
      observerTags,activeOffsets:shot.rows.filter(r=>r.round===round).map(r=>r.observer),
      marks:windows.map((s,i)=>({...s,tag:observerTags[i],window:true,click:isReceived[i]?shot.click[i]:null}))};
  });
  return product('Calibrated windows','N and F identify the near and far installed windows and their corresponding native click counters. Their angular cones and range intervals come from an independent calibration. A window acquires its click or zero at Observer 0 when that counter’s report arrives.',frames);
}
function survey(model, trial, type, query) {
  const shadow = type === 'shadows';
  const third = query.get('third') !== '0';
  const quad = query.get('q') === '1';
  const records = shadow ? trial.pairs.filter(p=>p.id!=='Q'||quad).map(p=>({id:p.id, ...p.channel[0].central, route:p.relay})) :
    trial.records.filter(r=>r.id.startsWith('R')||['A1','A2'].includes(r.id)||(third && r.id==='A3')).map(r=>({...r.data[0].record,route:[...r.route].reverse()}));
  const frames = sorted([0,...records.map(r=>r.arrival)]).map(cut=>{
    const got = records.filter(r=>r.arrival<=cut);
    const distinguishing = got.some(r=>r.id===(shadow?'Q':'A3')) && (shadow?trial.quadrupoleDistinguishes:trial.thirdDistinguishes);
    const marks = shadow ? trial.signals.flatMap((arm,i)=>arm.map(s=>({type:'candidate',position:scaled(s.direction,s.range/guideLength),arm:i,distinguishing}))) :
      trial.rays.map((ray,i)=>({type:'candidate',position:scaled(ray,trial.range/guideLength),arm:i,distinguishing}));
    return {label:'Relay '+cut,reading:distinguishing?'Two preparations distinguished':got.length+' paired records received',
      marks,centralPulse:records.filter(r=>r.arrival===cut).length,receiptCount:got.length,totalReceipts:records.length,activeOffsets:records.flatMap(r=>{
        const step=cut-r.arrival+r.route.length-1;
        return r.route[step] == null ? [] : [model.nodes[r.route[step]].offset];
      })};
  });
  return product(shadow?'Two prepared skies':'Mirror-ray standards',shadow?
    'The two indicated four-source preparations share nine central count streams. The enrolled quadrupole can distinguish this pair. The markers show the prepared alternatives.':
    'Reflections share the first two angular records. The third surveyed direction distinguishes the two known lamp preparations. Markers indicate the prepared rays.',frames);
}
function chartWitness(witness) {
  const scale = Math.max(...witness.events.map(e=>Math.hypot(...e.lifted.slice(1))));
  const frames = Array.from({length:witness.tip_version+1},(_,version)=>{
    const visible = witness.events.filter(e=>e.version<=version);
    const marks = [...new Map(visible.map(e=>[e.owner_offset,e])).values()].flatMap(e=>
      ['flat','lifted'].filter((p,i)=>!i||e.flat.slice(1).some((v,j)=>v!==e.lifted[j+1])).map(p=>({
        type:'candidate',position:scaled(e[p].slice(1),1/scale),arm:p==='lifted'?1:0,distinguishing:false,
      })));
    return {label:'Version '+version,reading:visible.length+' / '+witness.events.length+' events',marks,
      activeOffsets:witness.events.filter(e=>e.version===version).map(e=>e.owner_offset)};
  });
  return product('Compatible charts','Two finite embeddings preserve the same causal comparisons. The landmark has range 75 or 85 auxiliary chart units. Screen and chart projection use the same source interval.',frames);
}
function boundary(model, native, variant, query, wasm) {
  const trial = boundaryTrial(model,native,variant,wasm);
  const loops = query.get('loops') === '1' ? trial.tangentialSurvey.readings : [];
  const frames = sorted([0,...loops.map(r=>r.arrivalRound)]).map(round=>{
    const seen = loops.filter(r=>r.arrivalRound<=round);
    const marks = seen.flatMap(loop=>loop.arms.map(a=>({
      type:'range', radius:a.length.value/(2*Math.PI*guideLength*1.1), bounds:scaled(a.length.bounds,1/(2*Math.PI*guideLength*1.1)),
    })));
    return {label:'Relay '+round,reading:seen.length+' / '+loops.length+' surveyed loops',marks,centralPulse:loops.filter(l=>l.arrivalRound===round).length,
      activeOffsets:loops.map(r=>r.relay[round-r.arrivalRound+r.relay.length-1]).filter(Number.isFinite)};
  });
  return product('Boundary survey','The shells compare the circumference readings of calibrated tangential rulers in three prepared charts. A physical proper-area change of the rank-43 native transfer remains unmeasured.',frames);
}
function localJournal(log, center, last, title) {
  const frames = Array.from({length:last+1},(_,round)=>{
    const local = log.filter(r=>r.round===round);
    const seen = log.filter(r=>r.station===center && r.round<=round);
    return {label:'Relay '+round,reading:seen.length+' central receipts',central:seen.length>0,centralPulse:local.filter(r=>r.station===center).length,
      activeOffsets:local.map(r=>r.station),marks:[]};
  });
  return product(title,'These native apparatus records identify local output or marker bits. The center marker lights on a central receipt. This exposure contains no calibrated spatial range or bearing.',frames);
}

// Only the service at a mouth of this very observer changes its local ledger.
// The foreign receipt is compared to the word held at the enrolled local mouth.
function centralServices(screen) {
  const center=screen.center, central=screen.cells.find(n=>n.offset===center);
  const gateways=screen.repairSurvey?.centralGateways??screen.gateways;
  const services=gateways.filter(e=>e.rank!=null && (e.a===center || e.b===center)).map(e=>{
    const reverse=e.b===center, localWord=e.receipts?.[reverse?1:0], peerWord=e.receipts?.[reverse?0:1];
    if(localWord==null || peerWord==null || ((localWord&240)|((localWord&3)<<2)|((localWord>>2)&3))!==peerWord)
      throw Error('The central service lacks reciprocal material words.');
    return {rank:e.rank,slot:reverse?e.slot_b:e.slot_a,peer:reverse?e.a:e.b,localWord,peerWord};
  }).sort((a,b)=>a.rank-b.rank || a.slot-b.slot);
  if(!central || screen.kind!=='services' || !screen.frames.every(f=>Number.isInteger(f.rank)) ||
      services.some(s=>!screen.frames.some(f=>f.rank===s.rank)))
    throw Error('A central receipt does not belong to the native service timeline.');
  const frames=screen.frames.map(f=>{
    const acquired=services.filter(s=>s.rank<=f.rank), fresh=acquired.filter(s=>s.rank===f.rank);
    const last=acquired.at(-1);
    const reading=fresh.length?'Slot '+last.slot+' · local '+last.localWord+' / peer '+last.peerWord:
      acquired.length===0?'Awaiting first central service':
      acquired.length+' / '+services.length+' booked receipts · last slot '+last.slot;
    return {label:f.label,reading,central:!!last,centralPulse:fresh.length,
      slotRegister:[0,1,2].map(slot=>({slot,acquired:acquired.some(s=>s.slot===slot),fresh:fresh.some(s=>s.slot===slot)})),
      localReceipt:last||null,marks:[]};
  });
  return {label:'Central gateway receipts',center,frames,description:'Observer 0 compares the enrolled material words at its own three gateways. The local meter lights the receiving slot at its service rank. A pulse marks an update to this register. The meter has no sky bearing or spatial range.'};
}

export async function loadVolumeScene(experiment, {base,signal,screen}={}) {
  const root = new URL(base || './data/',import.meta.url);
  const href = new URL(experiment.href || experiment.path || './',import.meta.url);
  const path = href.pathname.split('/').at(-1);
  const query = href.searchParams;
  const board = String(experiment.board || query.get('board') || 'l202').toLowerCase();
  const get = name => registered(name, root, signal);
  const getBoard = async name => (await get(name)).boards[board];
  if(experiment.id==='repair-to-observer-0'){
    const [{repairRelay},{repairKernel},target,relay,optics]=await Promise.all([
      import('./player-repair-relay.js'),import('./player-screen-data.js'),getBoard('volume-marker-native.json'),
      getBoard('volume-journal-relays.json'),get('engine/aperture-pointer.wasm')
    ]);
    const law=await repairKernel({base:root,signal});
    return repairRelay(screen,target,relay,law,optics);
  }
  if (experiment.id === 'level-202-wide-opening' || experiment.id === 'level-13-wide-opening') return wideOpening(screen,board);
  if (experiment.id === 'level-202-repairs' || experiment.id==='level-'+board.slice(1)+'-wide-repairs') return centralServices(screen);
  if (experiment.id === 'three-hop-report') {
    const [relay,aperture] = await Promise.all([getBoard('volume-journal-relays.json'),getBoard('volume-apertures.json')]);
    const path = relay.source_path, source = aperture.stations.find(s=>s.offset===relay.source);
    const [arrival, ingress, load] = source.report;
    if (board!=='l202' || screen?.center!==relay.center || path.offsets[0]!==source.offset ||
        path.offsets.at(-1)!==relay.center || arrival!==path.enrolled_hops ||
        ingress!==path.central_ingress || screen.frames.length!==arrival+1 || screen.frames.some((f,i)=>f.version!==i) ||
        path.central_origin_words[0].some((v,i)=>v!==source.report[i]))
      throw Error('The tagged native relay and its central acquisition disagree.');
    const frames=screen.frames.map((f,i)=>({label:f.label,central:i===arrival,centralPulse:i===arrival?1:0,
      reading:i===arrival?'Load '+load+' received · slot '+ingress:'Awaiting tagged origin',
      shells:i===arrival?[{radius:1,count:1,version:arrival}]:[]}));
    return {label:'Tagged receipt',description:'Observer 0 first records this source’s initial load at journal version '+arrival+' through ingress slot '+ingress+'. The shell labels receipt depth only. No sky direction is measured.',frames,center:relay.center};
  }
  if (experiment.id === 'level-202-opening' || experiment.id === 'level-13-opening') {
    return opening(await getBoard('volume-apertures.json'),screen);
  }
  if (!['campaign-volume.html','campaign-volume-pair.html','campaign-volume-coincidence.html','campaign-volume-boundary.html','campaign-catalogue-marker.html','campaign-interferometer.html'].includes(path)) {
    return {label:'No volume reading', description:'The replay has native records. This preparation has no calibrated bulk bearing or range readout at the central observer.',frames:[{label:'',reading:'',marks:[]}]};
  }
  const aperture = await getBoard('volume-apertures.json');
  const model = mount(board,aperture), variant = Number(query.get('variant')||0);
  if (path === 'campaign-volume.html' && query.get('view')==='field') {
    if (board!=='l202') throw Error('The matched field witness belongs to Level 202.');
    const archive = await get('observer-volume.json'), witness=archive.field_witness;
    const frames = witness.source_trials.map((arm,i)=>({
      label:'Source '+arm,reading:'Same central journal',central:true,marks:[],
      activeOffsets:[witness.source_offset,witness.booked_peer_offset],
      peerReading:'Peer '+witness.booked_peer_offset+' · '+witness.click_counts[i]+' / '+witness.copies_per_arm+' positive',
    }));
    return product('Matched central journal','Both preparations give Observer 0 the same complete origin journal and local material row. The booked peer counts different positive outcomes. A central-only observer has no discriminating field reading.',frames);
  }
  if (path === 'campaign-volume.html' && query.get('view')==='archive') {
    if (screen?.frames?.every(f=>Number.isInteger(f.version))) return opening(aperture,screen);
    throw Error('The selected journal requires a matching native timeline.');
  }
  if (path === 'campaign-volume.html' && query.get('view')==='charts') {
    if (board!=='l202') throw Error('The chart witness belongs to the Level 202 central interval.');
    return chartWitness((await get('observer-volume.json')).metric_witness);
  }
  const wasm = await get('engine/aperture-pointer.wasm');
  if (path === 'campaign-volume.html') {
    const view = query.get('view');
    if (view==='shadows'||view==='orientation') {
      return survey(model,(view==='shadows'?shadowTrial:orientationTrial)(model,variant,wasm),view,query);
    }
    return ordinary(model,query.get('case')||board+'-parked-000',wasm);
  }
  if (path === 'campaign-volume-boundary.html') return boundary(model,await get('volume-boundary-native.json'),variant,query,wasm);
  if (path === 'campaign-interferometer.html') {
    const native = await getBoard('volume-interferometer-native.json');
    const shot = individual(native,variant,Number(query.get('efficiency')||.75),query.get('mode')||'erase',Number(query.get('phase')||0),Number(query.get('shot')||11),wasm);
    return localJournal(shot.journal,native.center,6,'Detector journal');
  }
  const target = await getBoard('volume-marker-native.json');
  if (path === 'campaign-catalogue-marker.html') {
    const relay = await getBoard('volume-journal-relays.json');
    const shot = taggedShot(target,relay,variant,Number(query.get('turns')||6),query.get('panel')||'formed-slit',query.get('basis')||'ZZ',Number(query.get('phase')||0),Number(query.get('shot')||11),wasm);
    return localJournal(shot.journal,relay.center,shot.centralAcquisitionRound,'Comparator journal');
  }
  const routes = await getBoard('volume-pair-routes.json');
  const prior = pairTrial(model,target,routes,variant,wasm);
  return path === 'campaign-volume-coincidence.html' ? coincidence(model,target,routes,prior,variant,query,wasm) : pair(model,prior,query);
}
