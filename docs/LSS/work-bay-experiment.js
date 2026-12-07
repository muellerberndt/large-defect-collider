// One source-bound player receipt for the unified instrument. The archived camera
// identifies a booked birth; all new reads use a fresh private preparation.
import {strictBirths,mountedBirth,runWorkBay} from './work-bay.js';
import {release} from './electric-archive.js';

const minus=value=>String(value).replaceAll('-','−');
const number=(value,digits=7)=>{
  if(typeof value!=='number'||!Number.isFinite(value))throw Error('The instrument returned a nonfinite reading.');
  return minus(Number(value.toPrecision(digits)));
};
const ket=word=>'|'+word.left+', '+word.right+', link '+minus(word.linkThirds)+'⟩';
const pair=row=>row.map(value=>number(value)).join(' / ');

export function runWorkBayReplay(kernel,{camera,pulses=43,exposure=4,coupling=1,steps=512}={}){
  if(camera?.release!==release||camera.run!=='level2'||camera.cells?.length!==320)
    throw Error('The work bay replay needs the registered complete Level 2 camera and release.');
  const cells=new Map(camera.cells.map(cell=>[cell.offset,cell]));
  if(cells.size!==320)throw Error('The work bay camera repeats an observer.');
  const births=strictBirths(2),birth=births[0],end=birth.loads[0]===2?0:1,mount=mountedBirth(birth,end);
  const own=cells.get(mount.owner),peer=cells.get(mount.peer);
  const gate=own?.neighbors[mount.slot],back=peer?.neighbors[mount.peerSlot];
  if(!gate||!back||gate.offset!==mount.peer||back.offset!==mount.owner||
     gate.reverse_slot!==mount.peerSlot||back.reverse_slot!==mount.slot||
     gate.service_rank!==mount.rank||back.service_rank!==mount.rank||
     gate.service_receipt!==18||back.service_receipt!==24)
    throw Error('The archived camera does not hold both reciprocal records of this birth.');

  // Compile, check and execute once. Every panel and the download use this same receipt.
  const result=runWorkBay({kernel,level:2,birth:0,end,pulses,exposure,coupling,steps});
  const refused=runWorkBay({kernel,level:2,birth:0,end,
    booking:{prepared_source:true,booked_operation:true}});
  if(refused.admission.granted||refused.reads.length||'bay' in refused)
    throw Error('A refused booking ran the work bay.');
  const unified=result.unified;
  if(!unified)throw Error('This replay requires the unified instrument runtime.');
  const owners=[mount.owner,mount.peer],owner='owner '+mount.owner;
  const certificate=result.bay.certificate,clock=unified.clock,response=unified.response;
  const zeroRefusals=unified.allBranches.filter(branch=>branch.outcomes.includes('refused'));
  const snapshot=(cell,slot)=>({owner:cell.offset,nativeAddress:cell.address,slot,
    materialPort:cell.mouths[slot],peer:cell.neighbors[slot].offset,
    peerSlot:cell.neighbors[slot].reverse_slot,serviceRank:cell.neighbors[slot].service_rank,
    serviceWord:cell.neighbors[slot].service_receipt});
  const receipt={...result,player:{id:'work-bay',
    source:{run:camera.run,release:camera.release,camera_sha256:camera.cameraSha256??null,
      preparation:'Fresh private copy of the recorded strict birth; incoming flux is a supplied setting.'},
    endpointRecords:[snapshot(own,mount.slot),snapshot(peer,mount.peerSlot)]},
    refusalControl:refused};
  const stage=(title,description,rows,extra={})=>({title,description,rows,activeOffsets:owners,...extra});
  const stages=[
    stage('Mount the bay on a recorded birth',
      'Both observers retain the same strict event at opposite ends of a native gateway. The camera fixes its address and service word. The instrument below reads fresh private copies with declared incoming flux zero; its new probabilities and simulated draws belong to this replay.',
      [['Evidence','Native birth records + exact compiler + specified coherent controls'],
       ['Birth','owners '+mount.owner+' and '+mount.peer+', gateway slots '+mount.slot+' and '+mount.peerSlot],
       ['Service rank',String(mount.rank)],
       ['Material ports',owner+' port '+own.mouths[mount.slot]+', owner '+mount.peer+' port '+peer.mouths[mount.peerSlot]],
       ['Reciprocal service words','18 / 24: double–vacancy and vacancy–double, strict'],
       ['Reading owner',owner],['Code',result.bay.code.map(ket).join(' and ')],
       ['Admission','granted: prepared source, private collar custody, booked operation']],{receipt}),
    stage('One write and its echo',
      'The electric joined write and its self-inverse echo supply both readers. The phase reader reuses the native coarse contrast query. A separate staging collar returns blank; the coherent work collar and neutral pointer are restored for reuse.',
      [['Lifted write columns',result.bay.columns.reduce((sum,column)=>sum+column.blank,0)+' in '+result.bay.columns.length+' charge sectors, each an isometry'],
       ['Strict sector',result.bay.blankInputs+' blank inputs, '+result.bay.writtenOutputs+' written outputs'],
       ['Echo','self-adjoint; squares to identity on '+result.bay.echo+' states'],
       ['Shared phase route','echo · coarse contrast query · echo'],
       ['Private apparatus','work collar restored; staging collar blank; pointer ready'],
       ['Booked exchange on the code','X, checked against the shipped kernel']]),
    stage('Read the link',
      'The flux reader flags whether the forming link kept its prepared value. A projector hit is journal label 0 and physical pointer bit 1. The complement is label 1 and bit 0. Each retained branch records its absolute weight, and the pointer returns ready.',
      [['Hit',result.singleReads.flux.hit],['Complement',result.singleReads.flux.complement],
       ['Refusal branch','retained with weight 0 on this admitted preparation'],
       ['Private work collar',certificate.eigeninputs.filter(input=>input.reader==='flux'&&input.collarRestored).length+' of 2 eigeninput checks restore it'],
       ['Bay journal','one immutable record per selective read']]),
    stage('Read the phase through the echo',
      'Echo, the existing absolute material-contrast query, and echo again compile the singlet flag on the prepared pair/link code. The query uses its own blank staging collar. The earlier blank-collar flag is retained as a checked code-level control.',
      [['Hit',result.singleReads.phase.hit],['Complement',result.singleReads.phase.complement],
       ['Compiled flag','J G J V = V E; G asks whether the material contrast has magnitude 2'],
       ['Selective matrix units',String(certificate.selectiveUnits)],
       ['With an entangled spectator',String(certificate.spectatorUnits)]]),
    stage('Run the reserved three-read tree',
      'Read the link, choose the second reader from that recorded label, then read the link. The eight binary histories below and every zero-weight refusal history remain in the complete output. The exported record retains all branches and all of their journals.',
      [...result.reservedTree.leaves.map(leaf=>['Outcomes '+leaf.outcomes+' ('+leaf.readers+')',leaf.probability]),
       ['Unconditioned reference','diag('+result.reservedTree.reference.join(', ')+')'],
       ['Complete branches',String(unified.allBranches.length)],
       ['Refusal histories',zeroRefusals.length+' retained; total weight '+number(zeroRefusals.reduce((sum,b)=>sum+b.probability,0))],
       ['Total absolute weight',number(unified.totalWeight)]]),
    stage('Compare exact probabilities with simulated draws',
      'A seeded pseudorandom draw samples the calculated conditional probabilities of the same three-read tree. These are simulated cohorts. Every draw keeps its three records, while the exact branch table remains available separately.',
      [['Evidence','Seeded simulation; no archived detector shots'],
       ['Seed / draws',result.shots.seed+' / '+result.shots.shots],
       ...result.shots.counts.map(count=>['Outcomes '+count.outcomes,String(count.shots)]),
       ['Recorded draw histories',String(result.shots.journal.length)]]),
    stage('Read the shared pulse clock',
      'The pair phase and the existing slow neutral hand receive one specified exposure. Four matched cohorts supply two quadratures for each hand. The finite decoder resolves the booked pulse count; it requires no new fast-mode preparation. A cohort begins with preparation and ends with its read.',
      [['Booked pulses',String(clock.pulses)],['Pair cosine / sine',pair(clock.probabilities[0])],
       ['Slow hand cosine / sine',pair(clock.probabilities[1])],
       ['Decoded count',clock.decodedPulses+' in [0, '+clock.horizon+']'],
       ['Absolute probability allowance',number(clock.error)+' for each probability'],
       ['Modular parameter u',number(clock.modularU)],
       ['Clock support','pair and neutral-hand matched cohorts; common exposure specified'],
       ['Physical calibration','commit trigger, simultaneous custody and proper time remain separate']]),
    stage('Compile the controlled response',
      'The same unrecorded flag applies phase, then uncomputes. Alternating exchange and electric phase implements the specified coupled circuit. Both returns use the same code and reader. Its complete controller ledger is exported in the declared energy unit.',
      [['Specified exposure / coupling',number(response.exposure)+' / '+number(response.coupling)],
       ['Symmetric compiler steps',String(response.steps)],
       ['Free return probability',number(response.freeReturn)],
       ['Compiled coupled return',number(response.coupledReturn)],
       ['Exact specified coupled return',number(response.exactCoupledReturn)],
       ['Complete-record error bound',number(response.recordErrorBound)],
       ['Controller pulses retained',String(response.controllerBudget.pulses)],
       ['Net / absolute controller work',number(response.controllerBudget.netWork)+' / '+number(response.controllerBudget.absoluteWork)],
       ['Identification','programmed coherent response; autonomous coupling and physical stress remain uncalibrated']]),
    stage('Control: copy the private coin first',
      'Copying the private collar coin into an outside register removes its coherence. The same singlet preparation then gives a different phase comparison. The published birth record is never erased to prepare this private collar.',
      [['Hit',result.controls.coinCopiedPhaseHit],['Intact collar',result.controls.intactPhaseHit]]),
    stage('Control: publish the phase flag first',
      'A fresh flag may be phased and uncomputed before it is recorded. Reading it first changes the interference. An older retained journal can remain present; its recorded bit is never treated as an unrecorded coherent flag.',
      [['Unrecorded phase return',number(unified.controls.coherentPhaseReturn)],
       ['Read-first phase return',number(unified.controls.prematureReadPhaseReturn)]]),
    stage('Control: reverse without erasing the journal',
      'After a selective link read, apply a coherent phase and its inverse. The prepared branch returns within the numerical tolerance and its already recorded history remains unchanged. A command reversal does not delete an observer record.',
      [['Retained journal unchanged',unified.controls.inversePreservesJournal?'yes':'no'],
       ['Inverse residual',number(unified.controls.inverseResidual)],
       ['Numerical tolerance',number(unified.numericalTolerance)]]),
    stage('Control: refuse the booking',
      'Admission is a classical booking and custody decision. Without the private collar, the quantum appointment runs nothing. The refusal is retained, and the incoming preparation is left in place.',
      [['Admission','refused: '+refused.admission.refusal.replace('missing ','no ').replaceAll('_',' ')],
       ['Reads run',String(refused.reads.length)],
       ['Bay journal',refused.journal.map(record=>record.admission+(record.missing?' ('+record.missing.join(', ').replaceAll('_',' ')+')':'')).join('; ')]]),
    stage('What these records establish',
      'This runnable completion uses a common source-derived instrument for selective measurements, a bounded pulse decoder and a controlled response. The archived release retains its original operations and observations. Commissioning and physical calibration remain attached to the new apparatus.',
      [['Runtime',unified.version+' · '+unified.backend],
       ['Complete record export','branches, journals, simulated draws, controller pulses and source camera'],
       ['Physical clock','a common booked exposure is specified; proper-time calibration remains required'],
       ['Field and geometry','autonomous interaction, stress and a shared physical region remain independent inputs']]),
  ];
  if(clock.aliasControl){
    const alias=clock.aliasControl;
    stages.splice(7,0,stage('Resolve a pair-only clock alias',
      'Zero and twelve pulses have the same pair phase. The existing slow hand supplies the distinguishing quadratures, so the combined finite decoder resolves this alias.',
      [['Compared pulse counts','0 / 12'],['Pair phase alone','same quadrature probabilities'],
       ['Slow hand at 0',pair(alias.zero[1])],['Slow hand at 12',pair(alias.twelve[1])],
       ['Combined decoded counts',alias.decoded.join(' / ')]]));
  }
  return stages;
}
