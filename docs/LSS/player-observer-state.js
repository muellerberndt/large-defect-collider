import {createDetector} from './observer-detector.js';
import {pointerId,preparationNames,preparationDensity,observerFrame,recombine} from './observer-state-model.js';
import {element,localLink} from './player-shell.js';

export {pointerId};
const seed=87;
const formatPercent=new Intl.NumberFormat('en-US',{style:'percent',maximumFractionDigits:0});
const percent=p=>formatPercent.format(p);
const stageLabels=['Prepared','Detector booked','Pointer read','Bit shared'];

export async function loadObserverState(scene) {
  const detector=await createDetector();
  const center=scene.center, peer=scene.cells.find(cell=>cell.offset===center).neighbors[0].offset;
  const base=BigInt(scene.addressBase);
  // Cross-check the independent Hilbert calculation against the registered
  // detector's predictions on the entire released detector menu used here.
  for(const [prep,rho] of Object.entries(preparationDensity)){
    for(const reader of ['local','recombined']){
      const want=reader==='local'?rho[0]:recombine(rho)[0];
      if (detector.probability({preparation:prep,reader,open:true})!==want)
        throw Error('Hilbert prediction disagrees with the published detector.');
    }
  }
  return {detector,center,peer,observerAddress:(base+BigInt(center)).toString(),
    peerAddress:(base+BigInt(peer)).toString()};
}

export function prepareObserverScreen(scene,data) {
  const gate=scene.gateways.find(g=>[g.a,g.b].includes(data.center)&&[g.a,g.b].includes(data.peer));
  if (scene.center!==data.center || !gate || gate.rank==null) throw Error('The commissioned pointer has no matching native enrolled seam.');
  data.gate=gate;
  scene.description='Native Level 202 wiring around Observer 0. The marks follow the added pointer and its reply, not a material trajectory or a concurrent archive repair.';
  scene.readers=[data.center,data.peer];
}

export function observerScreenFrames(data,reader) {
  const {center,peer,gate}=data;
  const forward=gate.a===center;
  const relay={a:center,b:peer,slot_a:gate[forward?'slot_a':'slot_b'],slot_b:gate[forward?'slot_b':'slot_a'],
    port_a:gate[forward?'port_a':'port_b'],port_b:gate[forward?'port_b':'port_a'],service:'journal'};
  const book=reader==='local'?'Direct position-mode detector booked':'Two paths recombined before reading the output mode';
  return [
    {label:stageLabels[0],reading:'Commissioned preparation · two registered detector modes',activeOffsets:[center,peer],events:[]},
    {label:stageLabels[1],reading:book,activeOffsets:reader==='local'?[center]:[center,peer],events:[]},
    {label:stageLabels[2],reading:'Observer 0 records one local pointer bit',activeOffsets:[center],events:[]},
    {label:stageLabels[3],reading:'The supplier receives a copy of the bit',activeOffsets:[center,peer],
      events:[relay]},
  ];
}

const matrixNumber=x=>x===null?'—':x===0?'0':x===1?'1':x===.5?'+½':x===-.5?'−½':String(x);
export function createObserverStateView(panel,{onSettings,onRead,onShare,onFresh,onPerspective}) {
  const by=id=>panel.querySelector('[id="'+id+'"]');
  const prep=by('state-preparation'),reader=by('state-reader'),viewer=by('state-viewer');
  const fallback=by('state-unavailable'),supported=by('state-supported');
  panel.querySelector('#state-pilot-link').href=localLink('./',{setup:pointerId,view:'state'});
  by('state-pair-link').href=localLink('./',{setup:'observer-journal'});
  for(const [value,label] of Object.entries(preparationNames)){
    const o=element('option',label);o.value=value;prep.append(o);
  }
  const settings=()=>({preparation:prep.value,reader:reader.value});
  let model=null,trial=-1,record=null,stage=-1,seenViewer=null,seenRecord=null;
  function acquire(){
    if (!model) return;
    const {detector,observerAddress,peerAddress}=model;
    record=detector.acquire({...settings(),open:true},'l202',observerAddress,peerAddress,seed,++trial);
    stage=-1;
  }
  prep.onchange=reader.onchange=()=>{acquire();onSettings(reader.value);};
  viewer.onchange=()=>onPerspective();
  by('state-read').onclick=()=>onRead();
  by('state-share').onclick=()=>onShare();
  by('state-fresh').onclick=()=>{acquire();onFresh(reader.value);};
  function start(data){
    model=data;
    trial=-1;record=null;stage=-1;seenRecord=null;seenViewer=null;
    supported.hidden=!data;fallback.hidden=!!data;
    if (data){
      prep.value='plus';reader.value='local';viewer.value='central';
      viewer.options[1].textContent='Supplier '+data.peer.toLocaleString('en-US');
      acquire();
    }
  }
  function draw(index){
    if(!model || !record || index===stage && seenViewer===viewer.value && seenRecord===record)return;
    stage=index;seenViewer=viewer.value;seenRecord=record;
    const f=observerFrame(prep.value,reader.value,index,viewer.value,record);
    panel.dataset.observer=viewer.value;
    by('state-record').textContent=index<2?'No pointer bit yet':!f.outcomeKnown?'Bit not yet received here':
      f.bit?'Click · bit 1': 'Null · bit 0';
    by('state-update').textContent=index===0?'The known preparation supplies the starting model.':
      index===1?(f.outputBasis?'Recombination converts relative phase into detector probabilities.':'The direct detector tests the central mode without recombining the paths.'):
      !f.outcomeKnown?'Without the bit, the supplier uses the average over both outcomes.':
      f.bit?'The central '+(f.outputBasis?'output':'mode')+' was detected. The model assigns that mode probability 1.':
      'No central click. With exactly one excitation and an ideal detector, the other '+(f.outputBasis?'output':'mode')+' is inferred.';
    const values=[f.populations[0],f.coherence,f.coherence,f.populations[1]];
    for(const [i,v] of values.entries()){
      const cell=by('state-matrix-'+i);cell.textContent=matrixNumber(v);
      cell.dataset.tone=v===null?'unknown':v<0?'negative':v>0?'positive':'zero';
      if(i===0||i===3)cell.textContent=v===.5?'½':String(v);
    }
    by('state-basis').textContent=f.outputBasis?'C and S are the detector’s output modes after recombination.':
      'C is the central mode. S is the supplier mode.';
    by('state-local-label').textContent=viewer.value==='central'?'Direct click at Observer 0':'Local occupancy at the supplier';
    for(const [id,p] of [['local',f.localClick],['phase',f.recombinedClick]]){
      by('state-'+id+'-prediction').textContent=p===null?'Not accessible':percent(p);
      by('state-'+id+'-bar').style.width=(p===null?0:100*p)+'%';
      by('state-'+id+'-bar').parentElement.dataset.unknown=String(p===null);
    }
    by('state-phase-caption').textContent=f.coherence===null?'The supplier can read its local mode, not the joint phase.':
      'For this ideal model, recombination reads the coherence between C and S.';
    by('state-copy').textContent='Copy '+(record.fresh_copy+1)+' · '+stageLabels[index];
    by('state-read').disabled=index>=2;
    by('state-share').disabled=index!==2;
  }
  return {start,draw};
}
