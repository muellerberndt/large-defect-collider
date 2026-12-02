import {enumerateGraph,keyOf} from './campaign-equilibrium-core.js';
import {historyDigest} from './campaign-dynamics-core.js';

export const chamberProposalsPerSweep=4;
export const warmup=192,firstExposure=256,releaseSweep=320,closeDeadline=448,finalSweep=1344;
export const readings=[0,192,208,256,272,320,328,352,384,448,576,832,1344];
export const diskArms=[
  {id:'hold',label:'Held plasma bath',mode:'plasma',pulse:'hold'},
  {id:'hot-cold',label:'Hot, cold, return',mode:'plasma',pulse:'hot-cold'},
  {id:'cold-hot',label:'Cold, hot, return',mode:'plasma',pulse:'cold-hot'},
  {id:'dye-hold',label:'Passive signed dye, held',mode:'tracer',pulse:'hold'},
  {id:'dye-pulse',label:'Passive signed dye, pulsed',mode:'tracer',pulse:'hot-cold'},
  {id:'unsigned-hold',label:'Unsigned gas, held',mode:'gas',pulse:'hold'},
  {id:'unsigned-pulse',label:'Unsigned gas, pulsed',mode:'gas',pulse:'hot-cold'}
];
export const bypassArms=[
  {id:'closed',label:'Side gate held closed',mode:'plasma',gate:'closed'},
  {id:'open',label:'Side gate held open',mode:'plasma',gate:'open'},
  {id:'pulse',label:'Open gate, then close on return',mode:'plasma',gate:'pulse'},
  {id:'dye-closed',label:'Passive signed dye, gate closed',mode:'tracer',gate:'closed'},
  {id:'dye-pulse',label:'Passive signed dye, gate pulsed',mode:'tracer',gate:'pulse'},
  {id:'unsigned-closed',label:'Unsigned gas, gate closed',mode:'gas',gate:'closed'},
  {id:'unsigned-pulse',label:'Unsigned gas, gate pulsed',mode:'gas',gate:'pulse'}
];
const check=(ok,label)=>{if(!ok)throw Error(label);};
export async function chamber(graph,module){
  const w=(await WebAssembly.instantiate(module)).exports,phase=enumerateGraph(graph,2);
  check(w.chamber_reset(graph.nodes.length)===0,'Invalid native instrument graph.');
  for(const [i,[a,b]] of phase.edgeIndices.entries())check(w.chamber_add(a,b)===i,'Native port ordering differs.');
  const side=graph.nodes.findIndex(n=>n.offset===graph.side),edge=side<0?-1:phase.edgeIndices.findIndex(pair=>pair.includes(side));
  return {w,graph,phase,side,edge};
}
export function seedForBlock(apparatus,block,replica){
  const {w,side}=apparatus,base=31000001+block*1000000+replica*1000;
  if(side<0)return base;
  for(let offset=0;offset<1000;offset++){
    const seed=base+offset;check(w.chamber_start(1,seed,2)===0,'Seed preparation failed.');
    if(w.chamber_cell(side)===0)return seed;
  }
  throw Error('No initially vacant side station found in its registered seed block.');
}
export async function runChamber(apparatus,trial,retain=false) {
  const {w,graph,phase,side,edge}=apparatus,arm=(side<0?diskArms:bypassArms).find(a=>a.id===trial.arm);
  check(arm,'Unknown chamber arm.');
  const mode={gas:0,plasma:1,tracer:2}[arm.mode],charged=arm.mode==='plasma',signed=arm.mode!=='gas';
  check(w.chamber_start(mode,trial.seed,2)===0,'Native preparation failed.');
  const commands=[],receipts=[],frames=[],samples=[],words=[],occupations=[];
  let gate=null,beta=1,actualClosure=null,missedClosure=false,maxBathResidual=0,maxFieldResidual=0,maxPoisson=0;
  let first=null,last=null,previousOrder=null,changes=0,pulseChanges=0,lastCrossings=0;
  function act(sweep,type,value){
    const before=w.chamber_meter(0),crossings=edge<0?null:w.chamber_crossings(edge);
    check((type==='temperature'?w.chamber_temperature(value):w.chamber_gate(edge,Number(value)))===0,'Chamber intervention failed.');
    const after=w.chamber_meter(0);
    check(before===after,'External setting shift changed the current field energy.');
    commands.push({sweep,type,value,fieldBefore:before,fieldAfter:after,edgeCrossings:crossings});
    if(type==='gate')gate=value;else beta=value;
  }
  if(side>=0){check(w.chamber_cell(side)===0,'The side station was occupied at preparation.');act(0,'gate',arm.gate==='open');}
  function acquire(sweep){
    const word=graph.nodes.map((_,i)=>w.chamber_cell(i)),state=signed?phase.states[phase.ids.get(keyOf(word))]:null;
    const energy=w.chamber_meter(0),bathIn=w.chamber_meter(1),bathOut=w.chamber_meter(2),accepted=w.chamber_meter(3),attempts=w.chamber_meter(4);
    const closed=w.chamber_meter(5),idle=w.chamber_meter(6),blocked=w.chamber_meter(7),rejected=w.chamber_meter(8);
    check(word.filter(x=>x!==0).length===4&&w.chamber_meter(9)===0,'Population or inspected physical charge changed.');
    check(accepted+closed+idle+blocked+rejected===attempts&&attempts===sweep*4,'A proposal receipt disappeared.');
    if(signed)check(state,'The signed word is absent from the native enumeration.');
    maxFieldResidual=Math.max(maxFieldResidual,Math.abs(energy-(charged?state.diagnosticEnergy:0)));
    maxBathResidual=Math.max(maxBathResidual,Math.abs(energy-(first?.energy??energy)+bathIn-bathOut));
    maxPoisson=Math.max(maxPoisson,Math.abs(w.chamber_meter(10)));
    const order=state?.order??null,crossings=edge<0?0:w.chamber_crossings(edge);
    if(edge>=0&&gate===false)check(lastCrossings===crossings,'An externally closed gate recorded a crossing.');
    if(order&&previousOrder&&order!==previousOrder){changes++;if(arm.gate==='pulse'&&gate)pulseChanges++;}
    if(order)previousOrder=order;
    const q={sweep,wordKey:keyOf(word),word,energy,diagnosticEnergy:state?.diagnosticEnergy??null,bathNet:bathIn-bathOut,
      accepted,attempts,closed,idle,blocked,rejected,beta,gate,order,changes,crossings};
    if(!first)first=q;last=q;lastCrossings=crossings;
    if(readings.includes(sweep))samples.push({sweep,energy:q.energy,diagnosticEnergy:q.diagnosticEnergy,bathNet:q.bathNet,
      order,sideVacant:side<0?null:word[side]===0,changes,crossings,accepted});
    if(retain)frames.push(q);
    words.push([q.wordKey,accepted,closed,idle,blocked,rejected]);occupations.push([keyOf(word.map(Math.abs)),accepted]);
    receipts.push([q.wordKey,energy,bathIn,bathOut,accepted,closed,idle,blocked,rejected,changes,crossings]);
  }
  acquire(0);
  for(let prior=0;prior<finalSweep;prior++){
    if(side<0&&arm.pulse!=='hold'){
      if(prior===warmup)act(prior,'temperature',arm.pulse==='hot-cold'?.35:2.5);
      if(prior===firstExposure)act(prior,'temperature',arm.pulse==='hot-cold'?2.5:.35);
      if(prior===releaseSweep)act(prior,'temperature',1);
    }
    if(arm.gate==='pulse'){
      if(prior===warmup)act(prior,'gate',true);
      if(prior>=releaseSweep&&prior<=closeDeadline&&gate&&w.chamber_cell(side)===0){
        actualClosure=prior;act(prior,'gate',false);
      }
      if(prior===closeDeadline&&gate)missedClosure=true;
    }
    check(w.chamber_step()===prior+1,'Native sweep clock differs.');
    acquire(prior+1);
  }
  check(maxBathResidual<1e-8&&maxFieldResidual<1e-10&&maxPoisson<1e-8,'Independent thermal chamber meters disagree.');
  if(arm.gate==='closed')check(changes===0&&lastCrossings===0,'A held native loop lost cyclic order.');
  if(actualClosure!=null)check(changes===pulseChanges&&previousOrder===last.order,'A frozen returning order changed.');
  const digest=await historyDigest([commands,receipts]),wordDigest=await historyDigest(words),occupationDigest=await historyDigest(occupations);
  return {digest,wordDigest,occupationDigest,mode:arm.mode,commands,initialWord:first.wordKey,finalWord:last.wordKey,
    initialOrder:first.order,finalOrder:last.order,orderChanged:first.order&&last.order?first.order!==last.order:null,
    changes,pulseChanges,actualClosure,missedClosure,attempts:last.attempts,accepted:last.accepted,finalEnergy:last.energy,
    maxBathResidual,maxFieldResidual,maxPoisson,samples,frames};
}
