// Reacquire the field on a regular face through the existing LDC sphere instrument.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {sphereChart,chartDigest,faceCycle,SphereField} from '../../docs/LSS/sphere-field.js';
import {rational} from '../../docs/LSS/electric-field.js';

const face=134;
const chart=sphereChart({level:4,full:true});
const chartHash=chartDigest(chart).sha256;
assert.equal(chartHash,'9b102c5a64c68f7c3ab1a02eba4c081f2441a8fcf903e6ba31bee82d3b364b81');
const wireHash=createHash('sha256').update(JSON.stringify({owners:chart.sphereOwners,
  peers:Array.from(chart.peers),back:Array.from(chart.back)})).digest('hex');
assert.equal(wireHash,'e71cf385fecd6a9b3b5458e4d24c762734d5368fea4e3b6303e41964a02085eb');

const cycle=faceCycle(chart,face);
assert.equal(cycle.length,6);
const ports=cycle.map((from,j)=>{
  const to=cycle[(j+1)%cycle.length];
  const slot=Array.from(chart.peers.slice(3*from,3*from+3)).indexOf(to);
  const seam=chart.seamOfDart[3*from+slot];
  return {from,to,slot,returnSlot:chart.back[3*from+slot],seam,
    neighbour:chart.left[seam]+chart.right[seam]-face};
});
// The outward normal pointing to the lowest-numbered neighbouring face defines +s.
const axis=ports.findIndex(p=>p.neighbour===Math.min(...ports.map(p=>p.neighbour)));
const projections=[2,1,-1,-2,-1,1]; // twice the projection of the unit E_y on each oriented seam
ports.forEach((p,j)=>{p.twiceProjection=projections[(j-axis+6)%6];});

function asInteger(x,scale=1n){
  assert.equal(x.n*scale%x.d,0n);
  return Number(x.n*scale/x.d);
}

const first=ports[0];
const outsidePeer=Array.from(chart.peers.slice(3*first.from,3*first.from+3)).find(peer=>!cycle.includes(peer));
const pilotPorts=[...ports,{from:first.from,to:outsidePeer}];

function tangentialPilot(magnetic,electric,late){
  const tagged=magnetic.clone();
  if(!late) tagged.kickFace(face,rational(1));
  function read(){
    return pilotPorts.map(({from,to})=>[
      asInteger(magnetic.read(from,to),3n),asInteger(tagged.read(from,to),3n),
      asInteger(electric.read(from,to),2n)]);
  }
  // The tag adds a rational unit. The sqrt(2/3) coefficient is common and cancels in the difference.
  const before=read();
  for(const field of [magnetic,tagged,electric]) field.step();
  const after=read();
  if(!late) return {before,after};
  tagged.kickFace(face,rational(1));
  for(const field of [magnetic,tagged,electric]) field.step();
  // After the next step only the tag-minus-blank is integral in third-units.
  const nextDifference=pilotPorts.map(({from,to})=>{
    const a=tagged.read(from,to),b=magnetic.read(from,to);
    return asInteger(rational(a.n*b.d-b.n*a.d,a.d*b.d),3n);
  });
  return {before,after,nextDifference};
}

function acquire(amplitude,magneticSign=1,mode=null){
  // The native update is rational linear. Propagate separately the two coefficients of
  // 1 and sqrt(2/3), then read their exact superposition. Both undergo both native half steps.
  const magnetic=new SphereField(chart), electric=new SphereField(chart);
  const potential=new Map();
  let twicePhi=0;
  for(const port of ports){
    potential.set(port.from,twicePhi);
    twicePhi+=amplitude*port.twiceProjection;
  }
  assert.equal(twicePhi,0);
  const initialE=Array.from(chart.seamA,(a,s)=>rational(
    (potential.get(chart.seamB[s])??0)-(potential.get(a)??0),2));
  const initialB=[];
  for(const f of [face,...ports.map(p=>p.neighbour)]) initialB[f]=rational(amplitude*magneticSign);
  if(mode==='rational'){
    // One ordinary rational instrument, with no algebraic extension or irrational input.
    const source=new SphereField(chart).load(initialE.map(q=>rational(q.n*3920n,q.d*4801n)),initialB);
    const marks=[];
    for(let n=0;n<2;n++){
      const before=source.face(face);
      const scaledElectric=ports.map(({from,to})=>[asInteger(source.read(from,to),9602n),asInteger(source.read(to,from),9602n)]);
      source.magneticKick();
      marks.push({scaledElectric,magnetic:[asInteger(before),asInteger(source.face(face))]});
      if(n===0) source.electricDrift();
    }
    return marks;
  }
  electric.load(initialE);
  magnetic.load([],initialB);
  if(mode) return tangentialPilot(magnetic,electric,mode==='late');
  const marks=[];
  for(let n=0;n<2;n++){
    const before=magnetic.face(face);
    assert.equal(electric.face(face).n,0n);
    const twiceElectric=ports.map(({from,to})=>{
      assert.equal(magnetic.read(from,to).n,0n);
      return [asInteger(electric.read(from,to),2n),asInteger(electric.read(to,from),2n)];
    });
    for(const field of [magnetic,electric]) field.magneticKick();
    assert.equal(electric.face(face).n,0n);
    marks.push({twiceElectric,magnetic:[asInteger(before),asInteger(magnetic.face(face))]});
    if(n===0) for(const field of [magnetic,electric]) field.electricDrift();
  }
  return marks;
}

const data={schema:'ldc.null-wave-mixture.v1',level:4,chart:'full enrollment',face,chartHash,
  source:{nativeWiringSha256:wireHash,archiveSha256:'02ca8adcc87de7aa1a4329709b0942ac782b2c0ab65c4474338eef70b4e40140',
    archive:'https://github.com/muellerberndt/cqg-paper/blob/13799ac1f0cad726fed20e8021732465eeb12e58/research/hostile_response/reproduction_native_inputs.json.gz',
    registeredSeed:'2026120113 (full wiring is seed independent)'},
  ports,axisNeighbour:ports[axis].neighbour,
  units:'twiceElectric stores the signed reciprocal reads in units sqrt(2/3)/2. Magnetic entries bracket each electric appointment on shared face 134. Appointments order the reads. No elapsed proper time is used.',
  ordinary:[acquire(1)],lottery:[acquire(0),acquire(0),acquire(0),acquire(2)],reverse:acquire(1,-1),
  pilot:{preparations:[0,1,2],ports:pilotPorts.map(({from,to})=>[from,to]),
    units:'Each entry gives three times the ordinary and tagged rational seam reading, then twice their common coefficient of sqrt(2/3). The last port is an adjacent off-face control.',
    traces:[0,1,2].map(amplitude=>acquire(amplitude,1,true)),lateAtOrdinary:acquire(1,1,'late')},
  singleRational:{gain:[3920,4801],electricDenominator:9602,
    ordinary:[acquire(1,1,'rational')],lottery:[0,0,0,2].map(a=>acquire(a,1,'rational'))},
  normalRange:null,movingReceiverClock:null};
const file=new URL('../../docs/LSS/data/weighing/null-wave-mixture.json',import.meta.url);
const bytes=JSON.stringify(data,null,2)+'\n';
if(process.argv[2]==='--write') await writeFile(file,bytes);
else assert.equal(await readFile(file,'utf8'),bytes,'Bounded native reacquisition disagrees with the registered readings');
console.log('Reacquired two free field appointments per trial on Level 4 face 134; wiring, port directions and both rational sectors checked.');
