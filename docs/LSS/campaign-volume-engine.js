// Calibrated radial and angular apparatus on a finite native screen aperture.
// Native origin records and fresh binary detector records have separate clocks.

export const programs = {
  parked: 'Parked source',
  radial: 'Radial sweep',
  turn: 'Bearing sweep',
  depths: 'Two depths, one bearing',
  bearings: 'Two bearings, one depth',
  split: 'Command a depth split',
  merge: 'Command a depth reunion',
  blank: 'Empty reference',
};
export const guideLength = 10;
export const frameCount = 5;
export const calibrationSignal = 0.72;
export const confidence = 0.99;
const apertureGain = 0.8;
const radiansToDegrees = 180 / Math.PI;
const norm = vector => Math.hypot(...vector);
const dot = (left, right) => left.reduce((sum, x, i) => sum + x * right[i], 0);
const unit = vector => vector.map(x => x / norm(vector));
const clip = (x, min, max) => Math.max(min, Math.min(max, x));
const angularError = (a, b) => Math.acos(clip(dot(a, b), -1, 1)) * radiansToDegrees;

// Lambert's azimuthal equal-area map sends a unit disk to the whole unit sphere.
// Its azimuth and area scale are part of the *added detector mounting*.
export function skyDirection([x, y]) {
  const rho2 = x*x + y*y;
  if (rho2 > 1.000001) throw new Error('Projection lies beyond the circular aperture.');
  const factor = 2*Math.sqrt(Math.max(0,1-rho2));
  return unit([factor*x, factor*y, 1-2*rho2]);
}

function nearest(items, distance, skipped = new Set()) {
  let best=Infinity, picked=-1;
  for (let i=0; i<items.length; i++) {
    if (skipped.has(i)) continue;
    const candidate=distance(items[i]);
    if (candidate<best) { best=candidate; picked=i; }
  }
  if (picked<0) throw new Error('The requested site is missing from the aperture.');
  return picked;
}

function nativeTree(neighbors, start) {
  const previous=Array(neighbors.length).fill(-1);
  const pending=[start]; previous[start]=start;
  for (let head=0; head<pending.length; head++) {
    const here=pending[head];
    for (const edge of neighbors[here]) {
      if (previous[edge.peer]>=0) continue;
      previous[edge.peer]=here;
      pending.push(edge.peer);
    }
  }
  if (pending.length!==neighbors.length) throw new Error('Aperture has a disconnected site.');
  return previous;
}

function inverse3(M) {
  const [a,b,c]=M[0], [d,e,f]=M[1], [g,h,i]=M[2];
  const determinant=a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);
  if (Math.abs(determinant)<0.2) throw new Error('Mounted bearing readers do not span three directions.');
  return [[e*i-f*h,c*h-b*i,b*f-c*e],[f*g-d*i,a*i-c*g,c*d-a*f],[d*h-e*g,b*g-a*h,a*e-b*d]]
    .map(row=>row.map(value=>value/determinant));
}

export function mount(name, aperture) {
  const nodes=aperture.stations;
  const directions=nodes.map(node=>skyDirection(node.disk));
  const neighbors=nodes.map(()=>[]);
  for (const [a,slotA,b,slotB] of aperture.edges) {
    neighbors[a].push({peer:b,slot:slotA,reverse:slotB});
    neighbors[b].push({peer:a,slot:slotB,reverse:slotA});
  }
  neighbors.forEach(row=>row.sort((a,b)=>a.slot-b.slot));
  const skipped=new Set(), sensors=[];
  function add(id,kind,held,station,order,axis=null) {
    if (skipped.has(station)) throw new Error('Each meter needs a separate station.');
    skipped.add(station);
    sensors.push({id,kind,held,station,order,axis});
  }
  add('R1','radial',false,aperture.center_index,1);
  for (const [order,x,y] of [[2,0.4,-0.1],[3,-0.55,.2]]) {
    const index=nearest(nodes,node=>Math.hypot(node.disk[0]-x,node.disk[1]-y),skipped);
    add('R'+order,'radial',order===3,index,order);
  }
  const tetrahedron=[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].map(unit);
  for (let i=0; i<tetrahedron.length; i++) {
    const index=nearest(directions,v=>1-dot(v,tetrahedron[i]),skipped);
    add('A'+(i+1),'angular',i===3,index,1,directions[index]);
  }
  for (const [order,x,y] of [[4,.3,.65],[5,-.55,-.5]]) {
    const reader=nearest(nodes,node=>Math.hypot(node.disk[0]-x,node.disk[1]-y),skipped);
    add('R'+order,'radial',true,reader,order);
  }
  const trees=new Map();
  function route(from,to) {
    if (!trees.has(from)) trees.set(from,nativeTree(neighbors,from));
    const previous=trees.get(from), path=[to];
    while (path.at(-1)!==from) path.push(previous[path.at(-1)]);
    return path.reverse();
  }
  const inverse=inverse3(sensors.slice(3,6).map(s=>s.axis));
  const qStation=nearest(directions,v=>1-v[2],skipped);
  const quadrupole={id:'Q',kind:'quadrupole',station:qStation,axis:directions[qStation],held:true};
  return {name,aperture,nodes,directions,sensors,quadrupole,neighbors,route,inverse};
}

export function caseKey(board, program, variant) {
  if (!['l13','l202'].includes(board)||!Object.hasOwn(programs,program)||
      !Number.isInteger(variant)||variant<0||variant>999) throw new Error('Invalid volume case.');
  return board+'-'+program+'-'+String(variant).padStart(3,'0');
}
export function identify(key) {
  const match=/^(l13|l202)-([a-z]+)-(\d{1,3})$/.exec(key);
  if (!match||!Object.hasOwn(programs,match[2])) throw new Error('Unknown volume case.');
  return {board:match[1],program:match[2],variant:Number(match[3])};
}
function seedOf(text) {
  let h=2166136261;
  for (const ch of text) h=Math.imul(h^ch.charCodeAt(0),16777619);
  return h>>>0;
}
export function campaignKeys() {
  const keys=[];
  for (const board of ['l202','l13']) for (const program of Object.keys(programs)) {
    const extra=program==='split'||program==='merge';
    const variants=board==='l202'?(extra?48:128):(extra?16:48);
    for (let variant=0; variant<variants; variant++) keys.push(caseKey(board,program,variant));
  }
  return keys;
}

function preparedSources(model, program, variant, frame) {
  if (program==='blank') return [];
  const phi=2*Math.PI*((variant*0.61803398875 + .11) % 1);
  const rho=.34+.45*((variant*0.41421356237 + .17) % 1);
  const siteAt=(theta,radi=rho)=>nearest(model.nodes,n=>Math.hypot(n.disk[0]-radi*Math.cos(theta),n.disk[1]-radi*Math.sin(theta)));
  const sourceSite=(variant===0 && program==='parked' && model.aperture.tag)
    ? model.aperture.tag.sender_index : siteAt(phi);
  const brightness=.62+.12*((variant*0.754877666+.2)%1);
  const parked=guideLength*(.31+.32*((variant*.271828+.2)%1));
  function source(station, range, amplitude) {
    return {station,range,brightness:amplitude,direction:model.directions[station]};
  }
  if (program==='parked') return [source(sourceSite,parked,brightness)];
  if (program==='turn') return [source(siteAt(phi+frame*.42),parked,brightness)];
  if (program==='radial') return [source(sourceSite,guideLength*(.20+.14*frame+.04*(variant%4)/3),brightness)];
  if (program==='depths') {
    const shift=.025*Math.sin(phi+.4*frame);
    return [source(sourceSite,guideLength*(.23+shift),brightness/2),
            source(sourceSite,guideLength*(.77-shift),brightness/2)];
  }
  if (program==='split'||program==='merge') {
    const spread=(program==='split'?frame:frameCount-1-frame)*(.075+.006*Math.cos(phi));
    if (spread===0) return [source(sourceSite,guideLength/2,brightness)];
    return [source(sourceSite,guideLength*(.5-spread),brightness/2),
            source(sourceSite,guideLength*(.5+spread),brightness/2)];
  }
  // Matched-depth, roughly opposite bearing sources. Their angular moments can cancel.
  const opposite=nearest(model.directions,d=>1+dot(d,model.directions[sourceSite]));
  return [source(sourceSite,parked,brightness/2),source(opposite,parked,brightness/2)];
}

function response(sensor, sources) {
  let total=0;
  for (const source of sources) {
    const phase=Math.PI*source.range/guideLength;
    if (sensor.kind==='radial') total+=source.brightness*Math.sin(sensor.order*phase);
    else total+=apertureGain*source.brightness*Math.sin(phase)*dot(sensor.axis,source.direction);
  }
  return total;
}
function hardware(sensor, model) {
  const idx=model.sensors.indexOf(sensor), slot=model.nodes[sensor.station].offset;
  return {bias:(slot%7-3)*0.008, gain:0.82+((slot%5+idx)%5)*0.023};
}
function probability(hardware,signedSignal) {
  const p=(1+hardware.bias+hardware.gain*signedSignal)/2;
  if (!(p>=0&&p<=1)) throw new Error('Linear detector response is outside its calibrated domain.');
  return p;
}
function pointer(wasm, seed, stream, n, p) {
  const count=wasm.volume_pointer_count(seed,stream,n,p);
  if (count<0 || count>n) throw new Error('Pointer acquisition failed.');
  return {count,shots:n,stream};
}
function mean(record) {return 2*record.count/record.shots-1;}
function errorBound(n) {
  // Nine count readers, plus a separate 4-axis reference run with two gain
  // arms, three pairs of signed lamps, and an unused fourth-direction check.
  const comparisons=9*(2+frameCount)+4*(2+6+1);
  return Math.sqrt(2*Math.log(2*comparisons/(1-confidence))/n);
}
const interval=(center,half)=>[center-half,center+half];
const overlaps=(a,b)=>a[1]>=b[0]&&b[1]>=a[0];
function dividePositive(numerator,denominator) {
  if (denominator[0]<=0) throw new Error('An interval divider has no positive calibration.');
  const corners=numerator.flatMap(a=>denominator.map(b=>a/b));
  return [Math.min(...corners),Math.max(...corners)];
}
function squared(bounds) {
  const ends=bounds.map(v=>v*v);
  return [bounds[0]<=0 && bounds[1]>=0 ? 0:Math.min(...ends), Math.max(...ends)];
}
function linearBounds(weights,bounds) {
  let min=0,max=0;
  for (let i=0;i<weights.length;i++) {
    const [a,b]=bounds[i].map(x=>x*weights[i]);
    min+=Math.min(a,b); max+=Math.max(a,b);
  }
  return [min,max];
}
function coneHalfAngle(vector,box) {
  const magnitude=norm(vector),direction=unit(vector);
  const delta=norm(box.map(([lo,hi],i)=>Math.max(Math.abs(lo-vector[i]),Math.abs(hi-vector[i]))));
  let radians=delta<magnitude?Math.asin(delta/magnitude):Math.PI;
  const corners=box[0].flatMap(x=>box[1].flatMap(y=>box[2].map(z=>[x,y,z])));
  // A cone of half-angle <= π/2 is convex. If it contains all eight corners,
  // it contains the whole uncertainty box, even when its circumsphere is wide.
  if(corners.every(c=>norm(c)>0&&dot(c,direction)>0)) {
    const cornerAngle=Math.max(...corners.map(c=>Math.acos(clip(dot(unit(c),direction),-1,1))));
    radians=Math.min(radians,cornerAngle);
  }
  return radians;
}
function correct(count,cal) {
  const signed=mean(count), value=(signed-cal.bias)/cal.gain;
  const evidence=interval(signed-cal.bias,errorBound(count.shots)+cal.biasHalf);
  const bounds=dividePositive(evidence,interval(cal.gain,cal.gainHalf));
  return {value,bounds};
}

// A second reader model for two positive sources at r and L-r with equal
// brightness and one shared bearing. It consumes R3 and reserves R5 for testing.
// U2(cos x)=z-1 and U4(cos x)=z²-3z+1, where z=(2 cos x)².
function symmetricDepths(readings,checkBearing) {
  const r1=readings.get('R1'),r2=readings.get('R2'),r3=readings.get('R3');
  const r4=readings.get('R4'),r5=readings.get('R5');
  if(!r1||!r3||r1.bounds[0]<=0||!r2||!r4||!r5||!checkBearing) return null;
  if(![r2,r4].every(r=>r.bounds[0]<=0 && r.bounds[1]>=0))return null;
  const z=1+r3.value/r1.value,ratio=dividePositive(r3.bounds,r1.bounds).map(x=>x+1);
  if(ratio[1]<0||ratio[0]>4)return null;
  const intervalZ=[clip(ratio[0],0,4),clip(ratio[1],0,4)];
  const near=x=>guideLength*Math.acos(Math.sqrt(clip(x,0,4))/2)/Math.PI;
  const nearValue=near(z),nearBounds=[near(intervalZ[1]),near(intervalZ[0])];
  const u4=x=>x*x-3*x+1;
  const polynomial=intervalZ.map(u4);
  if(intervalZ[0]<=1.5&&intervalZ[1]>=1.5)polynomial.push(u4(1.5));
  const ends=[Math.min(...polynomial),Math.max(...polynomial)].flatMap(a=>r1.bounds.map(b=>a*b));
  const expected=[Math.min(...ends),Math.max(...ends)];
  return {near:{value:nearValue,bounds:nearBounds},
    far:{value:guideLength-nearValue,bounds:[guideLength-nearBounds[1],guideLength-nearBounds[0]]},
    heldFifth:{id:'R5',predicted:r1.value*u4(z),expected,observed:r5.value,bounds:r5.bounds,passed:overlaps(expected,r5.bounds)}};
}

export function decode(model,records,calibrations,cut) {
  // Truth, emitter addresses and outgoing launch times are deliberately absent
  // from this interface. It accepts only returned reader counts and calibration.
  const readings=new Map(records.filter(r=>r.arrival<=cut).map(r=>[r.id,correct(r,calibrations[r.id])]));
  const base={status:'waiting',received:readings.size,depth:null,bearing:null,pair:null,volumeFraction:null,checks:[]};
  const first=readings.get('R1'),second=readings.get('R2');
  if (!first||!second) return base;
  if (first.bounds[0]<=0) return {...base,status:'no-resolved-signal'};
  const ratio=dividePositive(second.bounds,first.bounds).map(x=>x/2);
  if (ratio[0]>1||ratio[1]<-1) return {...base,status:'incompatible'};
  const angleDepth=x=>guideLength*Math.acos(clip(x,-1,1))/Math.PI;
  const depth={value:angleDepth(second.value/(2*first.value)),bounds:[angleDepth(ratio[1]),angleDepth(ratio[0])]};
  const result={...base,depth,status:'range-only'};
  const third=readings.get('R3');
  if (third) {
    const q=dividePositive(squared(second.bounds),first.bounds);
    const predicted=second.value**2/first.value-first.value;
    const expected=[q[0]-first.bounds[1],q[1]-first.bounds[0]];
    result.checks.push({id:'R3',predicted,expected,observed:third.value,bounds:third.bounds,passed:overlaps(expected,third.bounds)});
  }
  const angular=['A1','A2','A3'].map(k=>readings.get(k));
  if (angular.some(a=>!a)) {
    if (result.checks.some(c=>!c.passed)) result.status='incompatible';
    return result;
  }
  const values=angular.map(a=>a.value/apertureGain);
  const axisRows=['A1','A2','A3'].map(id=>calibrations[id].bearing);
  const inverse=inverse3(axisRows.map(r=>r.fit));
  // For positive sources, |sum w_i direction_i| <= sum w_i = b1.
  // The axis calibration box therefore bounds the unknown angular-row error
  // even before the dipole being reconstructed is known.
  const maxAmplitude=Math.min(1,first.bounds[1]);
  const axisError=r=>norm(r.box.map(([lo,hi],j)=>Math.max(Math.abs(lo-r.fit[j]),Math.abs(hi-r.fit[j]))))*maxAmplitude;
  const bounds=angular.map((a,i)=>{
    const err=axisError(axisRows[i]);return [a.bounds[0]/apertureGain-err,a.bounds[1]/apertureGain+err];
  });
  const vector=inverse.map(row=>dot(row,values));
  const box=inverse.map(row=>linearBounds(row,bounds));
  const lengths=box.map(squared);
  const possible=[0,1].map(i=>Math.sqrt(lengths.reduce((sum,axis)=>sum+axis[i],0)));
  const magnitude=norm(vector);
  result.checks.push({id:'unit-bearing',predicted:first.value,expected:first.bounds,
    observed:magnitude,bounds:possible,passed:overlaps(possible,first.bounds)});
  const held=readings.get('A4');
  if (held) {
    const heldAxis=calibrations.A4.bearing,direction=heldAxis.fit,delta=axisError(heldAxis);
    const measuredAxisFit=linearBounds(direction,box);
    const expected=[(measuredAxisFit[0]-delta)*apertureGain,(measuredAxisFit[1]+delta)*apertureGain];
    result.checks.push({id:'A4',predicted:apertureGain*dot(direction,vector),expected,
      observed:held.value,bounds:held.bounds,passed:overlaps(expected,held.bounds)});
  }
  if (magnitude>0) {
    const radians=coneHalfAngle(vector,box);
    result.bearing={direction:unit(vector),halfAngle:radians*radiansToDegrees};
    result.volumeFraction=(1-Math.cos(radians))/2*(depth.bounds[1]**3-depth.bounds[0]**3)/guideLength**3;
  }
  const failed=result.checks.some(c=>!c.passed);
  result.status=failed?'incompatible':result.checks.length<3?'awaiting-check':result.bearing?.halfAngle<90?'localized':'wide-bearing';
  if (failed) {
    result.volumeFraction=null;
    const radial=result.checks.find(c=>c.id==='R3');
    if(radial && !radial.passed && result.checks.filter(c=>c.id!=='R3').length===2 &&
        result.checks.filter(c=>c.id!=='R3').every(c=>c.passed)) {
      result.pair=symmetricDepths(readings,true);
      if(result.pair?.heldFifth.passed) result.status='pair-compatible';
    }
  }
  return result;
}

function bitEntropy(record) {
  const p=record.count/record.shots;
  return p===0||p===1?0:-p*Math.log2(p)-(1-p)*Math.log2(1-p);
}
export function runVolumeCase(model,key,wasm) {
  const {board,program,variant}=identify(key);
  if (model.name!==board) throw new Error('Requested case and aperture belong to different boards.');
  const seed=seedOf(caseKey(board,program,variant));
  const n=[4096,8192,16384][variant%3],calShots=32768;
  const calibrations={};
  // A separately seeded reference tray is retained across the campaign. The
  // direction estimates, their errors and the held lamp survive into each fit.
  if(!model.referenceCalibration)model.referenceCalibration=orientationTrial(model,0,wasm);
  const positionSurvey=model.referenceCalibration;
  if(!positionSurvey.allHeld||!positionSurvey.invertible)throw Error('The bearing reference does not certify a full-rank mounting.');
  model.sensors.forEach((sensor,j)=>{
    const raw=hardware(sensor,model);
    const minus=pointer(wasm,seed,j*2,calShots,probability(raw,-calibrationSignal));
    const plus=pointer(wasm,seed,j*2+1,calShots,probability(raw,calibrationSignal));
    const gain=(mean(plus)-mean(minus))/(2*calibrationSignal),bias=(mean(plus)+mean(minus))/2;
    const half=errorBound(calShots);
    if(gain<=half/calibrationSignal)throw Error('Signed calibration did not resolve positive gain.');
    calibrations[sensor.id]={plus,minus,gain,bias,gainHalf:half/calibrationSignal,biasHalf:half};
    if(sensor.kind==='angular'){
      const row=positionSurvey.axisReadings.find(r=>r.reader===sensor.id);
      calibrations[sensor.id].bearing={fit:row.fit,box:row.box,maximumAngle:row.halfAngle,
        referenceSeed:positionSurvey.seed,heldCompatible:row.held.compatible};
    }
  });
  const frames=[];
  for (let epoch=0;epoch<frameCount;epoch++) {
    const sources=preparedSources(model,program,variant,epoch);
    const stations=sources.length?[...new Set(sources.map(source=>source.station))]:[model.aperture.center_index];
    const records=model.sensors.map((sensor,j)=>{
      const signal=response(sensor,sources);
      const p=probability(hardware(sensor,model),signal);
      const paths=stations.map(site=>model.route(site,sensor.station));
      const trigger=Math.max(...paths.map(path=>path.length-1));
      const relay=model.route(sensor.station,model.aperture.center_index);
      const record=pointer(wasm,seed,32+epoch*16+j,n,p);
      return {id:sensor.id,station:sensor.station,...record,trigger,arrival:trigger+1+relay.length-1,paths,relay,
        firstBits:Array.from({length:8},(_,i)=>wasm.volume_pointer_bit(seed,record.stream,i,p)).join('')};
    });
    const end=Math.max(...records.map(r=>r.arrival));
    const result=decode(model,records,calibrations,end);
    const expected= sources.length===1?'localized':sources.length>1&&program==='bearings'?'incompatible':
      sources.length>1?'pair-or-resolution-limit':'no-resolved-signal';
    const actual=sources.length===1?sources[0]:null;
    const errors=actual && result.bearing&&result.depth?{
      range:Math.abs(actual.range-result.depth.value),angle:angularError(actual.direction,result.bearing.direction),
      covered:result.depth.bounds[0]<=actual.range && actual.range<=result.depth.bounds[1] &&
        angularError(actual.direction,result.bearing.direction)<=result.bearing.halfAngle,
    }:null;
    const pairErrors=result.status==='pair-compatible'&&sources.length===2 ? {
      maximumRange:Math.max(...[result.pair.near,result.pair.far].map((v,i)=>Math.abs(v.value-sources[i].range))),
      covered:[result.pair.near,result.pair.far].every((v,i)=>v.bounds[0]<=sources[i].range&&sources[i].range<=v.bounds[1]),
    }:null;
    frames.push({epoch,end,sources,records,result,expected,errors,pairErrors,
      recordEntropy:records.reduce((sum,r)=>sum+bitEntropy(r),0)/records.length});
  }
  const first=frames[0].result,last=frames.at(-1).result,elapsed=frameCount-1;
  let radialRate=null;
  if(first.status==='localized' && last.status==='localized') {
    radialRate={value:(last.depth.value-first.depth.value)/elapsed,
      bounds:[(last.depth.bounds[0]-first.depth.bounds[1])/elapsed,(last.depth.bounds[1]-first.depth.bounds[0])/elapsed]};
  }
  return {key:caseKey(board,program,variant),board,program,variant,seed,shotsPerCount:n,calShots,calibrations,frames,radialRate,
    exposures:model.sensors.length*(2*calShots+frameCount*n)};
}

export function caseSummary(trial) {
  return {key:trial.key,board:trial.board,program:trial.program,seed:trial.seed,exposures:trial.exposures,
    shotsPerCount:trial.shotsPerCount,statuses:trial.frames.map(f=>f.result.status),
    maxRangeError:maxOrNull(trial.frames.map(f=>f.errors?.range)),maxAngleError:maxOrNull(trial.frames.map(f=>f.errors?.angle)),
    simultaneousCoverage:trial.frames.some(f=>f.errors)?trial.frames.filter(f=>f.errors).every(f=>f.errors.covered):null,
    pairFrames:trial.frames.filter(f=>f.pairErrors).length,pairFramesCovered:trial.frames.filter(f=>f.pairErrors?.covered).length,
    maximumPairRangeError:maxOrNull(trial.frames.map(f=>f.pairErrors?.maximumRange)),
    largestVolumeFraction:maxOrNull(trial.frames.map(f=>f.result.volumeFraction)),radialRate:trial.radialRate,
    heldRadialRejections:trial.frames.filter(f=>f.result.checks.some(c=>c.id==='R3'&&!c.passed)).length,
    normRejections:trial.frames.filter(f=>f.result.checks.some(c=>c.id==='unit-bearing'&&!c.passed)).length,
    heldAngularRejections:trial.frames.filter(f=>f.result.checks.some(c=>c.id==='A4'&&!c.passed)).length,
    averagePointerEntropy:trial.frames.reduce((sum,f)=>sum+f.recordEntropy,0)/trial.frames.length};
}
function maxOrNull(values) {
  const measured=values.filter(Number.isFinite);
  return measured.length?Math.max(...measured):null;
}

// Distinct nonnegative sky illuminations with the very same monopole and all
// three dipole components. The extra quadrupole is an independent instrument.
function crossProduct(a,b) {return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
function rotateBase(axis,phase) {
  const first=unit(crossProduct(axis,Math.abs(axis[2])<.8?[0,0,1]:[0,1,0]));
  const second=crossProduct(axis,first);
  return first.map((n,i)=>n*Math.cos(phase)+second[i]*Math.sin(phase));
}
function balancedSky(model,axis,phase,blocked,range,brightness) {
  const x=rotateBase(axis,phase),y=crossProduct(axis,x),opening=.49;
  const targets=[[x,1,1],[x,-1,1],[y,1,-1],[y,-1,-1]].map(([tangent,side,pole])=>
    axis.map((value,i)=>pole*Math.cos(opening)*value+side*Math.sin(opening)*tangent[i]));
  const stations=targets.map(target=>{
    const j=nearest(model.directions,v=>1-dot(v,target),blocked);blocked.add(j);return j;
  });
  const dirs=stations.map(j=>model.directions[j]);
  const matrix=[0,1,2].map(row=>[0,1,2].map(col=>dirs[col][row]-dirs[3][row]));
  const weights=inverse3(matrix).map(row=>-dot(row,dirs[3]));
  weights.push(1-weights.reduce((a,b)=>a+b,0));
  if(weights.some(v=>v<=0||v>=1))throw Error('The chosen native stations do not enclose the origin.');
  return stations.map((station,j)=>({station,direction:model.directions[station],range,brightness:weights[j]*brightness}));
}
function quantized(x) {return Math.round(x*2**22)/2**22;}
function shadowResponse(sensor,sources) {
  if(sensor.kind!=='quadrupole')return quantized(response(sensor,sources));
  return quantized(sources.reduce((sum,s)=>sum+s.brightness*Math.sin(Math.PI*s.range/guideLength)*
    (dot(s.direction,sensor.axis)**2-1/3),0));
}
export function shadowTrial(model,variant,wasm) {
  if(!Number.isInteger(variant)||variant<0||variant>999)throw Error('Invalid shadow variant.');
  const seed=seedOf(model.name+'-matched-sky-'+variant),angle=2*Math.PI*(variant*.61803398875%1);
  const range=guideLength*(.40+.12*Math.cos(angle)),brightness=.72;
  const blocked=new Set();
  const signalA=balancedSky(model,model.quadrupole.axis,angle,blocked,range,brightness);
  const crossAxis=rotateBase(model.quadrupole.axis,angle);
  const signalB=balancedSky(model,crossAxis,angle+.56,blocked,range,brightness);
  // Both preparations are hidden from the central reader. All meters wait
  // for the same integration slot before returning their buckets to the center.
  const meters=[...model.sensors,model.quadrupole],signals=[signalA,signalB],n=8192;
  const wait=1+Math.max(...signals.flatMap(arm=>arm.flatMap(s=>meters.map(m=>model.route(s.station,m.station).length-1))));
  const pairs=[];
  let dipoleResidual=0;
  for (const sources of signals) {
    const dipole=[0,1,2].map(i=>sources.reduce((a,s)=>a+s.brightness*s.direction[i],0));
    dipoleResidual=Math.max(dipoleResidual,norm(dipole));
  }
  if(dipoleResidual>1e-12)throw Error('The constructed balanced sky has a nonzero dipole.');
  for(const [i,meter] of meters.entries()){
    const h=hardware(meter,model),minus=pointer(wasm,seed,i*2,32768,probability(h,-calibrationSignal));
    const plus=pointer(wasm,seed,i*2+1,32768,probability(h,calibrationSignal));
    const cal={bias:(mean(plus)+mean(minus))/2,gain:(mean(plus)-mean(minus))/(2*calibrationSignal),
      gainHalf:errorBound(32768)/calibrationSignal,biasHalf:errorBound(32768)};
    const relay=model.route(meter.station,model.aperture.center_index);
    const channel=signals.map(arm=>{
      const signed=shadowResponse(meter,arm),p=probability(h,signed);
      const rec=pointer(wasm,seed,32+i,n,p);
      const bits=Array.from({length:12},(_,j)=>wasm.volume_pointer_bit(seed,rec.stream,j,p)).join('');
      const central={id:meter.id,station:model.nodes[meter.station].offset,arrival:wait+relay.length-1,
        seed,stream:rec.stream,count:rec.count,shots:rec.shots,firstBits:bits,
        ingress:relay.length===1?'self':model.neighbors[model.aperture.center_index].find(v=>v.peer===relay.at(-2)).slot};
      return {signed,probability:p,central,corrected:correct(rec,cal)};
    });
    const identical=channel[0].probability===channel[1].probability &&
      JSON.stringify(channel[0].central)===JSON.stringify(channel[1].central);
    if(meter.kind!=='quadrupole'&&!identical)throw Error('Matched central detector channel differs.');
    pairs.push({id:meter.id,station:meter.station,identical,channel,calibration:{plus,minus,...cal},relay});
  }
  const q=pairs.at(-1),[a,b]=q.channel;
  return {board:model.name,variant,seed,range,brightness,wait,signals,pairs,dipoleResidual,
    equalBaseChannels:pairs.slice(0,-1).filter(p=>p.identical).length,
    quadrupoleDistinguishes:!overlaps(a.corrected.bounds,b.corrected.bounds),
    heldDifference:a.corrected.value-b.corrected.value,
    pointerExposures:meters.length*(2*32768+2*n)};
}

// Signed reference lamps measure the bearing axes relative to a specified
// mounting frame. Their held fourth direction never enters the three-axis fit.
function determinantBounds(rows) {
  const permutations=[[0,1,2,1],[1,2,0,1],[2,0,1,1],[2,1,0,-1],[0,2,1,-1],[1,0,2,-1]];
  const range=[0,0];
  for(const [a,b,c,sign] of permutations){
    const values=rows[0][a].flatMap(x=>rows[1][b].flatMap(y=>rows[2][c].map(z=>sign*x*y*z)));
    range[0]+=Math.min(...values);range[1]+=Math.max(...values);
  }
  return range;
}
export function orientationTrial(model,variant,wasm) {
  if(!Number.isInteger(variant)||variant<0||variant>999)throw Error('Invalid orientation variant.');
  const seed=seedOf(model.name+'-bearing-calibration-'+variant),n=65536,heldShots=16384,lampBrightness=.90;
  const phase=2*Math.PI*((variant*.61803398875+.18)%1),c=Math.cos(phase),s=Math.sin(phase);
  const refs=[[c,s,0],[-s,c,0],[0,0,1],unit([-c+.3*s,-s-.3*c,-1])].map(target=>
    nearest(model.directions,d=>1-dot(d,target)));
  if(new Set(refs).size!==4)throw Error('Angular calibration references coincide.');
  const referenceDirections=refs.map(i=>model.directions[i]),inverse=inverse3(referenceDirections.slice(0,3));
  const angularReaders=model.sensors.filter(s=>s.kind==='angular');
  const axisReadings=angularReaders.map((meter,index)=>{
    const h=hardware(meter,model),stream=index*16;
    const minus=pointer(wasm,seed,stream,n,probability(h,-calibrationSignal));
    const plus=pointer(wasm,seed,stream+1,n,probability(h,calibrationSignal));
    const cal={bias:(mean(plus)+mean(minus))/2,gain:(mean(plus)-mean(minus))/(2*calibrationSignal),
      gainHalf:errorBound(n)/calibrationSignal,biasHalf:errorBound(n)};
    const amplitudes=refs.slice(0,3).map((site,j)=>{
      const expected=apertureGain*lampBrightness*dot(meter.axis,model.directions[site]);
      const neg=pointer(wasm,seed,stream+2+j*2,n,probability(h,-expected));
      const pos=pointer(wasm,seed,stream+3+j*2,n,probability(h,expected));
      const contrast=(mean(pos)-mean(neg))/2, divisor=apertureGain*lampBrightness;
      const projection=contrast/(divisor*cal.gain);
      const projectedBand=dividePositive(interval(contrast,errorBound(n)),interval(cal.gain,cal.gainHalf)).map(x=>x/divisor);
      return {site,neg,pos,projection,bounds:projectedBand};
    });
    const fitted=inverse.map(row=>dot(row,amplitudes.map(v=>v.projection)));
    const box=inverse.map(row=>linearBounds(row,amplitudes.map(v=>v.bounds)));
    const uncertainty=norm(box.map(([lo,hi],i)=>Math.max(Math.abs(lo-fitted[i]),Math.abs(hi-fitted[i]))));
    const halfAngle=uncertainty<norm(fitted)?Math.asin(uncertainty/norm(fitted))*radiansToDegrees:180;
    const target=referenceDirections[3],gain=apertureGain*lampBrightness;
    const held=pointer(wasm,seed,stream+8,heldShots,probability(h,gain*dot(meter.axis,target)));
    const observed=correct(held,cal);
    const expected=linearBounds(target,box).map(x=>x*gain);
    return {reader:meter.id,station:meter.station,fit:fitted,box,halfAngle,calibration:{minus,plus,...cal},amplitudes,
      angularError:angularError(unit(fitted),meter.axis),
      held:{site:refs[3],...held,observed,prediction:gain*dot(target,fitted),bounds:expected,compatible:overlaps(expected,observed.bounds)}};
  });
  const det=determinantBounds(axisReadings.slice(0,3).map(r=>r.box));
  // The two candidate rays are reflections across the actual first two reader
  // directions. The controller can inject either signed modal vector at the same
  // native station. Its relay timing then carries no parity information.
  let normal=unit(crossProduct(angularReaders[0].axis,angularReaders[1].axis));
  if(dot(normal,angularReaders[2].axis)<0)normal=normal.map(x=>-x);
  const first=angularReaders[0].axis,second=unit(crossProduct(normal,first));
  const base=first.map((v,i)=>v*c+second[i]*s),cosine=.65,sine=Math.sqrt(1-cosine**2);
  const rays=[1,-1].map(sign=>base.map((v,i)=>v*cosine+sign*sine*normal[i]));
  const launch=model.aperture.center_index,range=4.8,brightness=.68;
  const records=model.sensors.map((meter,i)=>{
    const h=hardware(meter,model),route=model.route(launch,meter.station);
    const data=rays.map(dir=>{
      const signal=quantized(response(meter,[{direction:dir,range,brightness}]));
      const p=probability(h,signal),r=pointer(wasm,seed,128+i,heldShots,p);
      return {signal,p,record:{...r,arrival:2*(route.length-1)+1,id:meter.id,
        station:model.nodes[meter.station].offset,
        firstBits:Array.from({length:12},(_,j)=>wasm.volume_pointer_bit(seed,r.stream,j,p)).join('')}};
    });
    const identical=data[0].p===data[1].p&&JSON.stringify(data[0].record)===JSON.stringify(data[1].record);
    if((meter.kind==='radial'||meter.id==='A1'||meter.id==='A2')&&!identical)
      throw Error('Two-reader reflection changed an accessible clock or count.');
    return {id:meter.id,station:meter.station,route,data,identical};
  });
  const third=records.find(r=>r.id==='A3'),cal=axisReadings[2].calibration;
  const compared=third.data.map(d=>correct(d.record,cal));
  return {board:model.name,variant,seed,refs,referenceDirections,axisReadings,determinant:det,
    invertible:det[0]>0||det[1]<0,allHeld:axisReadings.every(r=>r.held.compatible),
    rays,range,normal,records,launch,compared,thirdDistinguishes:!overlaps(compared[0].bounds,compared[1].bounds),
    mirrorAngle:angularError(rays[0],rays[1]),identicalAccessible:records.filter(r=>(r.id==='A1'||r.id==='A2'||r.id[0]==='R')&&r.identical).length,
    exposures:axisReadings.length*(8*n+heldShots)+2*model.sensors.length*heldShots};
}
