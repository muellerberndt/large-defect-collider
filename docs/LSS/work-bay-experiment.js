// Player replay of the coherent work bay on a recorded strict birth of the complete Level 2 sphere.
// The archived camera names the two owners, their gateway slots and material ports and the service word.
// The bay reads a fresh private copy of that birth; its readings belong to the replay.
import {workBay,certify,allColumns,recordRead,reservedTree,treeShots,coinCopied,hitProbability,fraction,strictBirths,
  mountedBirth,runWorkBay,STOCK_NAMES} from './work-bay.js';
import {STRICT_REMAINING} from './bay-census.js';

const minus=x=>String(x).replace('-','−');
const ket=([l,r,f])=>'|'+STOCK_NAMES[l]+', '+STOCK_NAMES[r]+', link '+minus(f)+'⟩';

export function runWorkBayReplay(kernel,{camera}){
  if(camera?.run!=='level2'||camera.cells.length!==320)throw Error('The work bay replay needs the complete Level 2 camera.');
  const cells=new Map(camera.cells.map(c=>[c.offset,c]));
  // The first strict birth of the sphere, read from the end that held the double.
  const births=strictBirths(2),birth=births[0],end=birth.loads[0]===2?0:1,m=mountedBirth(birth,end);
  const own=cells.get(m.owner),peer=cells.get(m.peer),gate=own.neighbors[m.slot];
  if(gate.offset!==m.peer||gate.service_rank!==m.rank||gate.service_receipt!==(2|0<<2|1<<4))
    throw Error('The archived camera does not hold this birth.');
  const owners=[m.owner,m.peer],bay=workBay({kernel,orientation:m.orientation}),cert=certify(bay),columns=allColumns(kernel);
  const flux=recordRead(bay,'flux',bay.birth),phase=recordRead(bay,'phase',bay.birth),tree=reservedTree(bay);
  const shots=treeShots(bay,{seed:1,shots:256}),copied=hitProbability(bay,'phase',coinCopied(bay));
  const refused=runWorkBay({kernel,level:2,birth:0,end,booking:{prepared_source:true,booked_operation:true}});
  if(refused.admission.granted||refused.reads.length||'bay' in refused)throw Error('A refused booking ran the bay.');
  const strictSector=bay.dims.blank+' blank inputs, '+bay.dims.written+' written outputs';
  const owner='owner '+m.owner;
  return [
    {title:'Mount the bay on a recorded birth',activeOffsets:owners,
     description:'The settlement of the Level 2 sphere from the registered seed has '+births.length+' strict births. The archived camera holds the same service word at birth 0. The bay reads a fresh private copy of that birth at '+owner+', which held the double. The incoming link value is declared 0.',
     rows:[['Birth','owners '+m.owner+' and '+m.peer+', gateway slots '+m.slot+' and '+m.peerSlot],
       ['Service rank',String(m.rank)],
       ['Material ports',owner+' port '+own.mouths[m.slot]+', owner '+m.peer+' port '+peer.mouths[m.peerSlot]],
       ['Archived service word','18: double, vacancy, strict'],
       ['Reading owner',owner],
       ['Code',ket(bay.labels[0])+' and '+ket(bay.labels[1])],
       ['Admission','granted: prepared source, private collar custody, booked operation']]},
    {title:'One write and its echo',activeOffsets:owners,
     description:'The joined write acts on every ordered pair of the seven stocks. Each output fixes its link value from the charges it moves, so the write stays an isometry without a flux cutoff. Its canonical echo undoes it and is its own inverse.',
     rows:[['Lifted write columns',columns.reduce((s,c)=>s+c.blank,0)+' in '+columns.length+' charge sectors, each an isometry'],
       ['Strict sector',strictSector],
       ['Strict column','equal to the shipped kernel’s strict repair'],
       ['Echo','self-adjoint, squares to the identity on '+bay.dims.echo+' states'],
       ['Booked exchange on the code','X, from the shipped kernel']]},
    {title:'Read the link',activeOffsets:owners,
     description:'The flux reader flags whether the seam link kept its prepared value. The pointer bit is copied into '+owner+'’s bay journal and the pointer is reset from that record.',
     rows:[['Hit',fraction(flux[0].probability)],['Complement',fraction(flux[1].probability)],
       ['Pointer after the record','ready; a read that leaves it set is refused'],['Private work collar',cert.eigeninputs.filter(e=>e.reader==='flux'&&e.collarRestored).length+' of 2 branches restore it'],['Bay journal','one record per read']]},
    {title:'Read the phase through the echo',activeOffsets:owners,
     description:'The phase reader runs the echo, flags a blank input and runs the echo again. That compiles the singlet flag from the same write, with the same pointer and journal as the link reader.',
     rows:[['Hit',fraction(phase[0].probability)],['Complement',fraction(phase[1].probability)],
       ['Compiled flag','echo · blank flag · echo = singlet flag'],
       ['Selective matrix units',String(cert.selectiveUnits)],['With an entangled spectator',String(cert.spectatorUnits)]]},
    {title:'Run the reserved three-read tree',activeOffsets:owners,
     description:'Read the link. After a hit read the link again, after the complement read the phase. Then read the link. Every outcome is kept. Each read adds one record to the bay journal.',
     rows:[...tree.leaves.map(l=>['Outcomes '+l.outcomes+' ('+l.readers+')',fraction(l.probability)]),
       ['Unconditioned reference','diag(3/4, 1/4)'],
       ['Seeded shots, seed 1',shots.counts.map(c=>c.outcomes+': '+c.shots).join(', ')]]},
    {title:'Control: copy the private coin first',activeOffsets:owners,
     description:'Copying the collar coin into an outside register before the phase read removes its coherence. The incoming pair is the same singlet, and the blank flag now hits half the time.',
     rows:[['Hit',fraction(copied)],['Intact collar',fraction(phase[0].probability)]]},
    {title:'Control: refuse the booking',activeOffsets:owners,
     description:'Admission is a classical record of the booking. Without collar custody the bay runs nothing and leaves its input in place.',
     rows:[['Admission','refused: '+refused.admission.refusal.replace('missing ','no ').replaceAll('_',' ')],['Reads run',String(refused.reads.length)],['Bay journal',refused.journal.map(r=>r.admission+(r.missing?' ('+r.missing.join(', ').replaceAll('_',' ')+')':'')).join('; ')]]},
    {title:'What the bay leaves open',activeOffsets:owners,
     description:'The release runs the strict repair and the booked exchange. The bay census certifies both readers on every strict birth from the strict column and its adjoint on five words. The release does not run the echo of the strict column, keep a private collar or commission the flags, so three conditions remain with the reader. The bay journal orders the reads and assigns them no duration.',
     rows:STRICT_REMAINING.map((text,i)=>['Interface condition '+(i+1),text])},
  ];
}
