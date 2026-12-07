// Verify the coherent work bay: the joined write and its electric lift on all 49 inputs, the canonical echo,
// both readers compiled from one interface, the logged pointer reset, every selective and spectator matrix
// unit, the reserved three-read tree, the seeded shots, the controls, the births it mounts on and the player
// replay. Altered kernels and an altered echo must be refused.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {workBay,certify,allColumns,reservedTree,recordRead,coinCopied,hitProbability,fraction,strictBirths,mountedBirth,
  runWorkBay,treeShots,jointWrite,sectorWrite,nativeStrictWrite,admit,Mat,Num,CODE,kron,flag} from '../docs/LSS/work-bay.js';
import {experiments,runExperiment} from '../docs/LSS/player-experiments.js';
import {decodeCamera} from '../docs/LSS/player-camera.js';

const docs=new URL('../docs/LSS/',import.meta.url);
const kernel=(await WebAssembly.instantiate(readFileSync(new URL('engine/lss.wasm',docs)))).instance.exports;
const ok=(label)=>console.log('ok  '+label);

// 1. Every ordered input of the seven stocks: six total-charge sectors, 49 columns, each lift an isometry.
const columns=allColumns(kernel);
assert.deepEqual(columns.map(c=>[c.totalChargeThirds,c.blank,c.written]),[[-6,4,8],[-3,8,20],[-2,12,24],[0,4,8],[1,12,24],[2,9,18]]);
assert.equal(columns.reduce((s,c)=>s+c.blank,0),49);
ok('49 lifted write columns in six charge sectors, each an isometry');

// 2. The shipped kernel's strict repair equals the joined write's strict column; the full sector agrees with
//    and without the kernel.
for(const [a,b] of [[6,0],[0,6]]){
  assert.equal(nativeStrictWrite(kernel,a,b).length,4);
  assert.ok(sectorWrite([-3,0],kernel).W.equals(sectorWrite([-3,0]).W));
}
ok('the shipped strict repair is the joined write’s strict column');

// 3. Both orientations at three incoming link values: code labels, dimensions and every certificate.
const labels={};
for(const orientation of ['double_to_vacancy','vacancy_to_double'])for(const incomingFlux of [-2,0,4]){
  const bay=workBay({kernel,orientation,incomingFlux}),c=certify(bay);
  assert.deepEqual([bay.dims.blank,bay.dims.written,bay.dims.echo],[8,20,28]);
  assert.deepEqual([c.loggedReads,c.grantOrRefusal,c.selectiveUnits,c.spectatorUnits,c.eigeninputs.length],[2,2,16,64,4]);
  labels[orientation+' '+incomingFlux]=JSON.stringify(bay.labels);
}
assert.deepEqual(labels,{
  'double_to_vacancy -2':'[[5,4,-2],[4,5,1]]','double_to_vacancy 0':'[[5,4,0],[4,5,3]]','double_to_vacancy 4':'[[5,4,4],[4,5,7]]',
  'vacancy_to_double -2':'[[4,5,-2],[5,4,-5]]','vacancy_to_double 0':'[[4,5,0],[5,4,-3]]','vacancy_to_double 4':'[[4,5,4],[5,4,1]]'});
ok('six bays: echo, both readers, logged resets, 16 selective and 64 spectator units, four eigeninputs');

// 4. Single reads, the reserved tree and the private-coin control.
const bay=workBay({kernel});
const reads=s=>recordRead(bay,s,bay.birth).map(b=>fraction(b.probability));
assert.deepEqual([reads('flux'),reads('phase')],[['1/2','1/2'],['1','0']]);
const tree=reservedTree(bay);
assert.deepEqual(tree.leaves.map(l=>[l.outcomes,l.readers,fraction(l.probability)]),[
  ['000','flux · flux · flux','1/2'],['001','flux · flux · flux','0'],['010','flux · flux · flux','0'],['011','flux · flux · flux','0'],
  ['100','flux · phase · flux','1/8'],['101','flux · phase · flux','1/8'],['110','flux · phase · flux','1/8'],['111','flux · phase · flux','1/8']]);
assert.deepEqual(tree.reference,['3/4','1/4']);
assert.equal(fraction(hitProbability(bay,'phase',coinCopied(bay))),'1/2');
ok('flux 1/2, phase 1, the eight leaves and the faithful reference (3/4, 1/4); a copied coin gives 1/2');

// 5. Seeded shots: reproducible, seed-dependent, and pinned.
const shots=treeShots(bay,{seed:1,shots:256});
assert.equal(shots.journal.length,256,'Every simulated draw retains its complete journal.');
assert.equal(shots.compiledPrefixes,7,'Compile each exact decision prefix once, not once per simulated shot.');
assert.match(shots.evidence,/simulation/);
assert.deepEqual(shots.counts.map(c=>c.shots),[126,0,0,0,27,30,34,39]);
assert.deepEqual(treeShots(bay,{seed:1,shots:256}),shots);
assert.notDeepEqual(treeShots(bay,{seed:2,shots:256}).counts,shots.counts);
// Each shot has three records in order, and the second read is the phase read exactly after a complement.
assert.ok(shots.journal.every(s=>s.records.length===3&&s.records.every((r,i)=>r.record===i+1&&r.bit>=0&&r.bit<=1)
  &&s.records[1].reader===(s.records[0].bit===0?'phase':'flux')&&s.records[0].reader==='flux'&&s.records[2].reader==='flux'));
// The pointer guard: without the reset every read that hits leaves weight with the pointer set and is refused,
// for the flux read and for the phase read, whose hit vector has entries that sum to zero.
assert.throws(()=>recordRead(bay,'phase',bay.birth,{reset:false}),/did not return to ready/);
assert.throws(()=>recordRead(bay,'flux',bay.birth,{reset:false}),/did not return to ready/);
{
  const one=new Mat(2,1).set(1,0,new Num(1n)),code1=bay.V.mul(one).mul(one.t()).mul(bay.V.t());
  assert.throws(()=>recordRead(bay,'phase',code1,{reset:false}),/did not return to ready/);
  assert.deepEqual(recordRead(bay,'phase',code1).map(b=>fraction(b.probability)),['1/2','1/2']);
}
assert.throws(()=>treeShots(bay,{seed:1,shots:0}),/1 to 4,096 shots/);
ok('256 seeded shots of the tree, every pointer back at ready, every read one journal record');

// 6. Births: the census of the paper's spheres, the Level 2 births against the archived camera, refusals.
assert.deepEqual([1,2,3,4].map(l=>strictBirths(l).length),[3,20,61,218]);
assert.deepEqual(mountedBirth(strictBirths(4)[0]),{owner:0,peer:256,slot:2,peerSlot:0,rank:22,orientation:'vacancy_to_double'});
const level2=decodeCamera(JSON.parse(readFileSync(new URL('data/player-electric/birth-level2.json',docs))));
const cells=new Map(level2.cells.map(c=>[c.offset,c]));
for(const b of strictBirths(2))for(const end of [0,1]){
  const m=mountedBirth(b,end),gate=cells.get(m.owner).neighbors[m.slot];
  assert.equal(gate.offset,m.peer);assert.equal(gate.reverse_slot,m.peerSlot);assert.equal(gate.service_rank,m.rank);
  // The archived service word: own load, the peer's load, status strict.
  assert.equal(gate.service_receipt,(m.orientation==='double_to_vacancy'?2:0)|(m.orientation==='double_to_vacancy'?0:2)<<2|1<<4);
}
assert.throws(()=>mountedBirth(strictBirths(1)[0],2),/end 0 or 1/);
assert.throws(()=>runWorkBay({kernel,level:1,birth:3}),/from 0 to 2/);
ok('3, 20, 61 and 218 strict births on Levels 1 to 4; all 20 Level 2 births match the archived service words');

// 7. Admission: a refused booking runs nothing.
assert.deepEqual(admit({prepared_source:true,booked_operation:true}),{granted:false,refusal:'missing private_collar_custody',
  record:{admission:'refused',missing:['private_collar_custody']}});
assert.equal(admit({prepared_source:'false',private_collar_custody:true,booked_operation:true}).granted,false);
const refused=runWorkBay({kernel,level:1,booking:{prepared_source:true,booked_operation:true}});
assert.deepEqual([refused.admission.granted,refused.reads.length,'bay' in refused,refused.journal],
  [false,0,false,[{admission:'refused',missing:['private_collar_custody']}]]);
assert.deepEqual(runWorkBay({kernel,level:1,shots:1}).journal,[{admission:'granted'}]);
assert.equal(runWorkBay({kernel,level:1,shots:1}).schema,'ldc.work-bay.v2');
assert.throws(()=>runWorkBay({kernel,level:9}),/level 1 to 8/);
ok('a refused booking leaves its input and records the refusal');

// 8. Discriminating controls: an altered kernel or echo must be refused.
const altered=(field,change)=>({...kernel,electric_term_value:(op,l,r,b,f)=>{const v=kernel.electric_term_value(op,l,r,b,f);return f===field?change(v,op,b):v;}});
assert.throws(()=>workBay({kernel:altered(2,(v,op)=>op===0?Math.abs(v):v)}),/differs from the joined write/);
assert.throws(()=>workBay({kernel:altered(3,(v,op)=>op===0&&v>=0?0:v)}),/differs from the joined write/);
assert.throws(()=>workBay({}),/shipped kernel/);
assert.throws(()=>workBay({kernel:altered(5,(v,op)=>op===1?v+1:v)}),/wrong charge/);
// An exchange that leaves both stocks and moves no charge: consistent, but the identity on the code.
const fixedExchange={...kernel,electric_term_value:(op,l,r,b,f)=>op===1&&f===0?l:op===1&&f===1?r:op===1&&f===5?0:kernel.electric_term_value(op,l,r,b,f)};
assert.throws(()=>certify(workBay({kernel:fixedExchange})),/exchange is not X/);
{
  const broken=workBay({kernel}),n=broken.dims.blank;
  for(let i=n;i<broken.dims.echo;i++)for(let j=n;j<broken.dims.echo;j++)broken.J.set(i,j,new Num(0n));
  assert.throws(()=>certify(broken),/involution/);
  const leaky=workBay({kernel});leaky.F=Mat.eye(leaky.dims.echo);
  assert.throws(()=>certify(leaky),/unchanged flux/);
}
// Without the echo the blank flag alone never reads the written code: the phase reader needs J.
assert.ok(!flag(bay.blank).equals(flag(bay.Q)));
ok('a sign-stripped or coin-stripped repair, a fixed exchange, an echo without its complement and a constant link test are refused');

// 9. The player replay on the Level 2 camera.
const spec=experiments.find(e=>e.id==='work-bay');
assert.ok(spec,'the player lists the work bay');
const stages=await runExperiment(spec,kernel,{camera:level2});
assert.ok(stages.length>=5);
for(const s of stages){
  assert.ok(s.title&&s.description&&s.rows.length);
  assert.ok(s.offCut?s.activeOffsets.length===0:s.activeOffsets.length&&s.activeOffsets.every(a=>cells.has(a)));
  for(const [label,value] of s.rows){
    assert.equal(typeof value,'string',label);
    assert.ok(!/undefined|NaN|Infinity|(^|[\s(·/,])-\d/.test(label+' '+value),label+': '+value);
  }
}
const row=(title,label)=>stages.find(s=>s.title===title)?.rows.find(r=>r[0]===label)?.[1];
assert.equal(row('Read the link','Hit'),'1/2');
assert.equal(row('Read the phase through the echo','Hit'),'1');
assert.equal(row('Run the reserved three-read tree','Unconditioned reference'),'diag(3/4, 1/4)');
assert.equal(row('Control: copy the private coin first','Hit'),'1/2');
ok('the player replay mounts the bay on a Level 2 birth and states its readings');
