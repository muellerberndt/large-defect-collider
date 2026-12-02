import {programs,guideLength,frameCount,caseKey,identify,mount,runVolumeCase,decode,shadowTrial,orientationTrial} from './campaign-volume-engine.js';
import {screenPlot,volumePlot} from './campaign-volume-plots.js';

const $=id=>document.getElementById(id), params=new URLSearchParams(location.search);
const format=new Intl.NumberFormat('en-US'),num=(x,d=3)=>Number.isFinite(x)?x.toFixed(d):'—';
const bounds=(v,d=2)=>'['+v.map(x=>num(x,d)).join(', ')+']';
let boards,campaign,observer,wasm,model,trial,shadow,orientation,activeMode,selected,screenPoints=[],timer,drag;
let yaw=-.82,pitch=.40;
const statusName={'waiting':'Awaiting independent readings','range-only':'Range shell acquired','awaiting-check':'Bearing and range fitted, check pending',
  'localized':'Single source compatible','wide-bearing':'Wide or unresolved bearing','incompatible':'Single source rejected',
  'pair-compatible':'Symmetric two-depth fit passed','no-resolved-signal':'No resolved source'};
const readLabels={'R3':'Third radial mode · one depth','A4':'Fourth bearing reader','R5':'Fifth radial mode · symmetric pair','unit-bearing':'Angular magnitude'};
const description={
  parked:'Fresh source at fixed bearing and depth. The Level 202 reference variant uses the station that formed archived footprint 4791452431.',
  radial:'One source changes depth at fixed bearing between prepared acquisition epochs.',
  turn:'One source changes its angular mounting station at fixed depth between prepared epochs.',
  depths:'Two equal-brightness sources share a bearing at complementary depths. The central observer fits one depth, then tests a symmetric pair.',
  bearings:'Two roughly opposing bearings share a single depth. Three angular amplitudes test whether one source can account for their vector magnitude.',
  split:'The controller increases the depth separation of two equal-brightness sources and preserves their summed brightness. Read when the central instrument resolves two depths.',
  merge:'The controller brings two equal-brightness depths together. Read when a single depth becomes compatible with the held-out counters.',
  blank:'Every station receives the normal trigger and an empty preparation. The local counters measure baseline and statistical noise.',
};
const text=(id,value)=>{$(id).textContent=value;};
function field(target,name,value) {
  const row=document.createElement('div'),term=document.createElement('dt'),answer=document.createElement('dd');
  term.textContent=name;answer.textContent=value;row.append(term,answer);target.append(row);
}
function tableRow(body,values){
  const tr=document.createElement('tr');
  for(const value of values){const td=document.createElement('td');if(value instanceof Node)td.append(value);else td.textContent=value;tr.append(td);}
  body.append(tr);return tr;
}
function freshUrl() {const u=new URL(location.href);u.search='';if(params.has('dataBase'))u.searchParams.set('dataBase',params.get('dataBase'));return u;}
function href(path,options={}) {
  const u=new URL(path,location.href);
  for(const [k,v] of Object.entries(options))u.searchParams.set(k,String(v));
  if(params.has('dataBase'))u.searchParams.set('dataBase',params.get('dataBase'));
  return u.href;
}
function archiveMode(){return ['archive','charts','field'].includes(activeMode);}
function localState() {
  const cut=Number($('cut').value),epoch=Number($('epoch').value);
  const frame=trial?.frames[epoch];
  const result=frame?decode(model,frame.records,trial.calibrations,cut):null;
  return {cut,epoch,frame,result};
}
function setUrl(replace=true) {
  const u=freshUrl(),{cut,epoch}=localState();
  if(trial){u.searchParams.set('case',trial.key);u.searchParams.set('frame',String(epoch));}
  else{u.searchParams.set('board',model.name);u.searchParams.set('view',activeMode);}
  if(shadow){u.searchParams.set('variant',String(shadow.variant));if($('quadrupole').checked)u.searchParams.set('q','1');}
  if(orientation){u.searchParams.set('variant',String(orientation.variant));if($('quadrupole').checked)u.searchParams.set('third','1');}
  if(activeMode!=='field')u.searchParams.set('cut',String(cut));
  if(activeMode==='charts')u.searchParams.set('placement',$('placement').value);
  if($('truth').checked && trial)u.searchParams.set('truth','1');
  $('permalink').href=u.href;if(replace)history.replaceState(null,'',u);
}
function paint() {
  if(!model)return;
  const {frame,result,cut}=localState();
  screenPoints=screenPlot($('screen'),model,{mode:activeMode,frame,cut,station:selected,metric:observer.metric_witness,field:observer.field_witness,shadow,orientation,quadrupole:$('quadrupole').checked});
  volumePlot($('sky'),{mode:activeMode,frame,result,cut,metric:observer.metric_witness,placement:$('placement').value,
    truth:$('truth').checked,yaw,pitch,shadow,orientation});
}
function stop(){clearInterval(timer);timer=null;$('play').textContent='Play';}
function setCut(value) {
  const maximum=orientation?Math.max(...orientation.records.map(r=>r.data[0].record.arrival)):
    shadow?Math.max(...shadow.pairs.map(p=>p.channel[0].central.arrival)):trial?trial.frames[Number($('epoch').value)].end:
    activeMode==='charts'?observer.metric_witness.tip_version:Math.max(...model.nodes.map(n=>n.report?.[0]??0));
  $('cut').max=maximum;$('cut').value=Math.min(maximum,Math.max(0,value??maximum));
}
function stationFields(state) {
  const data=$('station-data'),n=model.nodes[selected];data.replaceChildren();
  $('station').value=String(selected);
  const tag=model.aperture.tag;
  const role=tag?(selected===tag.sender_index?'Forming source':selected===tag.receiver_index?'Original partner and booked receiver':null):null;
  const record=state.frame?.records.find(r=>r.station===selected);
  field(data,'Local station offset',format.format(n.offset));
  field(data,'Native gateways in aperture',model.neighbors[selected].length);
  const visibleReport=n.report&&(activeMode!=='archive'||state.cut>=n.report[0]);
  field(data,'Archived initial load in central journal',visibleReport?'v'+n.report[0]+' · load '+n.report[2]:activeMode==='archive'?'Not acquired in this cut':'Outside the selected prefix');
  field(data,'Archived central ingress',visibleReport?(n.report[1]===3?'Local preparation':'Gateway '+n.report[1]):'—');
  if(shadow) {
    const comparison=shadow.pairs.find(p=>p.station===selected&&(p.id!=='Q'||$('quadrupole').checked));
    if(comparison){
      field(data,'Mounted comparison reader',comparison.id);
      field(data,'Matched local counters',state.cut<shadow.wait?'Waiting for scheduled integration':
        comparison.channel.map(ch=>format.format(ch.central.count)).join(' / '));
      field(data,'Delivery to central station','Round '+comparison.channel[0].central.arrival);
    }
    for(const [i,arm] of shadow.signals.entries()){
      const emitter=arm.find(s=>s.station===selected);
      if(emitter)field(data,'Preparation controller in arm '+(i?'B':'A'),'Brightness '+num(emitter.brightness)+' at depth '+num(emitter.range,2));
    }
  }
  if(orientation) {
    const axis=orientation.axisReadings.find(row=>row.station===selected),lamp=orientation.refs.indexOf(selected);
    if(axis){field(data,'Angular reader',axis.reader);field(data,'Fitted axis',axis.fit.map(v=>num(v)).join(' / '));
      field(data,'Calibration half-angle',num(axis.halfAngle,2)+'°');field(data,'Fourth test lamp',axis.held.compatible?'Compatible':'Rejected');}
    if(lamp>=0)field(data,'Known bearing reference',lamp===3?'Fourth, held out':'Signed reference '+(lamp+1));
  }
  if(record) {
    field(data,'Mounted comparison reader',record.id);
    field(data,'Local positive pointer readings',state.cut>=record.trigger+1?format.format(record.count)+' / '+format.format(record.shots):'Waiting for integration');
    field(data,'Receiver record',state.cut>=record.arrival?'At central relay round '+record.arrival:'Due at round '+record.arrival);
    const path=record.relay;
    if(path.length>1) {
      const ingress=model.neighbors[model.aperture.center_index].find(e=>e.peer===path.at(-2));
      field(data,'Fresh central ingress','Gateway '+ingress.slot);
    }
  }
  if(role)field(data,'Archived footprint '+tag.component,role);
  const tagged=Boolean(role);$('tag-link').hidden=!tagged;
  if(tagged)$('tag-link').href=href('./',{board:model.name,id:tag.component,observer:role==='Forming source'?'source':'receiver',stage:'delivery'});
  let note='';
  if(role)note='The partner’s formation receipt is '+tag.forming_receipt+' at rank '+tag.rank+'. Its later booked inbox contains byte '+tag.terminal_inbox+'. Observer 0’s origin report carries the initial sharp load.';
  else if(record)note='The signed meter is added to this station for the controlled trial. The archived journal and the newly returned detector counts use separate instruments.';
  else if(shadow)note='Preparation addresses belong to the controller. The central observer receives the scheduled meter counts and reciprocal relay records.';
  else if(orientation)note='The bearing survey uses signed lamps in a specified mounting frame. Its held fourth direction tests the calibration against independent counts.';
  else if(activeMode==='archive')note=n.report&&state.cut>=n.report[0]?'Observer 0 has this origin’s initial load by the selected version.':'The displayed journal has not yet acquired this station’s initial-load report at this cut.';
  else note='The native address identifies a real station. Its angular mounting direction belongs to the added aperture apparatus.';
  text('station-note',note);
}
function centralFields(state){
  const out=$('metrics');out.replaceChildren();
  const {result,frame,cut}=state;
  field(out,'Central station offset',format.format(model.nodes[model.aperture.center_index].offset));
  if(activeMode==='archive'){
    const reached=model.nodes.filter(n=>n.report&&n.report[0]<=cut),arrived=reached.filter(n=>n.report[0]===cut);
    field(out,'Aperture origins received',reached.length+' / '+model.nodes.length);
    field(out,'New at version '+cut,arrived.length);
    field(out,'New load counts 0 / 1 / 2',[0,1,2].map(load=>arrived.filter(n=>n.report[2]===load).length).join(' / '));
    field(out,'Bulk location','Unresolved');
    text('limits','These are authenticated reports from the selected circle of screen stations. The chart address localizes an origin on the substrate. Its first journal version orders a readout. Neither record assigns a sky bearing or guide depth.');
  }else if(activeMode==='charts'){
    const w=observer.metric_witness,visible=w.events.some(e=>e.owner_offset===w.target_offset&&e.version<=cut);
    field(out,'Acquired spacetime witness events',w.events.filter(e=>e.version<=cut).length+' / '+w.events.length);
    field(out,'Full-interval causal comparisons',w.ordered+' ordered · '+w.incomparable+' incomparable');
    field(out,'Landmark range in planar placement',visible?w.range_flat+' auxiliary chart units':'Awaiting landmark');
    field(out,'Landmark range in lifted placement',visible?w.range_lifted+' auxiliary chart units':'Awaiting landmark');
    text('limits','Both placements satisfy all 171 causal comparisons from the same 19 events. In a separate held-out test a fixed fifth landmark favors the 85-unit placement. Shifting that landmark by four chart units also admits the 75-unit fit.');
  }else if(activeMode==='field'){
    const w=observer.field_witness;
    field(out,'Identical central records',format.format(observer.boards.l202.totals.origins)+' certified origin receipts and the local material row');
    field(out,'Changed emitter setting',w.source_trials.join(' / '));
    field(out,'Booked peer',format.format(w.booked_peer_offset));
    field(out,'Positive outcomes at the peer',w.click_counts.map(v=>format.format(v)).join(' / ')+' of '+format.format(w.copies_per_arm)+' per arm');
    field(out,'Conditional click probabilities',w.remote_probabilities.map(v=>num(v,6)).join(' / '));
    field(out,'Minimum worst-arm prediction error',num(w.worst_case_decoder_error,6));
    text('limits','The same complete central input forces a central-only decoder to predict one value for both arms. The peer measures a different probability in each arm. Signed range and bearing readers were absent from this run.');
  }else if(orientation){
    const original=orientation.records.filter(r=>r.id[0]==='R'||r.id==='A1'||r.id==='A2');
    const third=orientation.records.find(r=>r.id==='A3'),seen=$('quadrupole').checked&&third.data[0].record.arrival<=cut;
    field(out,'Verified independent angular rank',orientation.invertible?'3 · determinant '+bounds(orientation.determinant):'Unresolved');
    field(out,'Fourth calibration lamp',orientation.allHeld?'Passed at all four readers':'Some axes failed');
    field(out,'Shared records at partial aperture',original.filter(r=>r.data[0].record.arrival<=cut).length+' / 7');
    field(out,'Mirror separation',num(orientation.mirrorAngle,2)+'° · same range');
    field(out,'Third signed bearing channel',seen?'Acquired':$('quadrupole').checked?'In flight':'Closed');
    if(seen)field(out,'Opposite-ray readings',orientation.compared.map(v=>num(v.value)+' '+bounds(v.bounds)).join(' / '));
    text('limits',seen?'The restored, independently calibrated third direction distinguishes the two preparations. All seven original channels retain identical final counts, clocks and bit streams.':
      'Five radial modes and two signed angular readers see the same binary records for rays reflected across the gray plane. Their distinct hemispheres become measurable when a third signed bearing reader returns its count.');
  }else if(shadow){
    const base=shadow.pairs.slice(0,-1).filter(p=>p.channel[0].central.arrival<=cut),q=shadow.pairs.at(-1);
    const seen=$('quadrupole').checked && q.channel[0].central.arrival<=cut;
    field(out,'Identical returned central channels',base.length+' / 9');
    field(out,'Prepared sources per sky','4 · disjoint native stations');
    field(out,'Shared guide depth',num(shadow.range)+' units');
    field(out,'Additional quadrupole',seen?'Acquired':$('quadrupole').checked?'In flight':'Closed');
    if(seen){
      field(out,'Quadrupole counts A / B',q.channel.map(c=>format.format(c.central.count)).join(' / ')+' of '+format.format(q.channel[0].central.shots));
      field(out,'Signed readings A / B',q.channel.map(c=>num(c.corrected.value)).join(' / '));
    }
    text('limits',seen?'The additional reader distinguishes the two preparations within joint counting and calibration bounds. The nine original readers retain identical records.':
      'Both illustrated skies give identical signed probabilities at all nine original readers. On matched draws, every returned bit, count, ingress and arrival round is the same. This is an exact limit on the declared central interface.');
  }else{
    field(out,'Central inference',statusName[result.status]);
    field(out,'Detector reports received',result.received+' / '+model.sensors.length);
    if(result.status==='pair-compatible'){
      field(out,'Near depth',num(result.pair.near.value)+' '+bounds(result.pair.near.bounds));
      field(out,'Far depth',num(result.pair.far.value)+' '+bounds(result.pair.far.bounds));
    }else if(result.depth)field(out,result.status==='incompatible'?'Failed one-source depth':'One-source depth',num(result.depth.value)+' '+bounds(result.depth.bounds));
    if(result.bearing)field(out,'Bearing half-angle at joint 99%',num(result.bearing.halfAngle,1)+'°');
    if(result.volumeFraction!=null)field(out,'Compatible fraction of chart ball',num(100*result.volumeFraction,2)+'%');
    const measured=frame.records.filter(r=>r.arrival<=cut);
    if(measured.length) {
      const entropy=measured.reduce((sum,r)=>{const p=r.count/r.shots;return sum+(p===0||p===1?0:-p*Math.log2(p)-(1-p)*Math.log2(1-p));},0)/measured.length;
      field(out,'Mean empirical pointer entropy',num(entropy,4)+' bits per shot');
    }
    if(trial.radialRate && state.epoch===frameCount-1 && cut===frame.end)field(out,'End-to-end radial change / epoch',num(trial.radialRate.value)+' '+bounds(trial.radialRate.bounds));
    const copy={
      waiting:'Observer 0 can compare only counts that have actually reached it. Advance the relay round to acquire more comparisons.',
      'no-resolved-signal':'The first-mode interval includes zero. A range estimate would divide by an unresolved signal.',
      'range-only':'Two returned radial counts constrain depth. Independent angular readers are still in flight.',
      localized:'The inferred position combines three bearing readers and two radial modes. Independent held-out comparisons agree within joint bounds for this preparation.',
      'awaiting-check':'The fit is provisional until the withheld measurements reach the central station.',
      'wide-bearing':'Angular uncertainty spans a broad set of directions. A point placement would overstate this observation.',
      incompatible:'At least one independent reading is incompatible with a single source. The dashed one-source fit fails as an interpretation of this trial.',
      'pair-compatible':'The single-depth prediction failed. The equal-brightness complementary pair fits two depths and predicts an independent fifth radial reading. The interpretation is conditional on that pair preparation.',
    };text('limits',copy[result.status]);
  }
}
function verificationTable(state) {
  const body=$('checks').tBodies[0];body.replaceChildren();
  const receipts=$('receipts').tBodies[0];receipts.replaceChildren();
  $('trial-details').hidden=!trial&&!shadow&&!orientation;
  const head=$('checks').tHead.rows[0].cells;
  head[1].textContent=shadow?'Arm A signed reading':orientation?'Predicted held lamp':'Predicted signed reading';
  head[2].textContent=shadow?'Arm B signed reading':orientation?'Observed held lamp':'Observed';
  if(orientation) {
    text('checks-note','Three independently mounted reference directions, pulsed with both signs, fit each reader’s axis. The fourth known direction supplies a held-out test. The trial also sends two mirror-related rays to a partially opened aperture.');
    for(const a of orientation.axisReadings) {
      const row=tableRow(body,[a.reader+' axis',num(a.held.prediction)+' '+bounds(a.held.bounds),num(a.held.observed.value)+' '+bounds(a.held.observed.bounds),
        a.held.compatible?'Compatible · ±'+num(a.halfAngle,1)+'°':'Rejected']);row.lastChild.className=a.held.compatible?'ok':'flag';
    }
    const available=orientation.records.filter(r=>r.id[0]==='R'||['A1','A2'].includes(r.id)||r.id==='A3'&&$('quadrupole').checked);
    for(const r of available){const [a,b]=r.data.map(v=>v.record),arrived=a.arrival<=state.cut;
      tableRow(receipts,[r.id,a.station,arrived?a.count+' / '+b.count+' of '+a.shots:'Pending',a.arrival,arrived?a.firstBits+' / '+b.firstBits:'—','Independent lamp calibration']);}
    return;
  }
  if(shadow){
    const armed=shadow.pairs.filter(p=>p.id!=='Q'||$('quadrupole').checked);
    text('checks-note','Both sky preparations go through the same calibrated readers and share the same seed and scheduled return. The added quadrupole tests angular structure hidden from the original counters.');
    for(const pair of armed) {
      const [a,b]=pair.channel,arrived=a.central.arrival<=state.cut;
      if(arrived){
        const row=tableRow(body,[pair.id,num(a.corrected.value)+' '+bounds(a.corrected.bounds),num(b.corrected.value)+' '+bounds(b.corrected.bounds),
          pair.identical?'Identical':shadow.quadrupoleDistinguishes?'Distinguished':'Unresolved']);
        row.lastChild.className=pair.identical?'ok':'flag';
      }
      tableRow(receipts,[pair.id,model.nodes[pair.station].offset,
        arrived?a.central.count+' / '+b.central.count+' of '+a.central.shots:'Pending',
        a.central.arrival,arrived?a.central.firstBits+' / '+b.central.firstBits:'—',num(pair.calibration.gain)]);
    }
    return;
  }
  if(!trial)return;
  let list=state.result.checks;
  if(state.result.pair)list=[...list,state.result.pair.heldFifth];
  text('checks-note',list.length?'Predictions use only the fit readers. Intervals carry the signed calibration and binary counting uncertainty through the stated preparation model.':'Held-out comparisons appear when their records reach Observer 0.');
  for(const check of list) {
    const row=tableRow(body,[readLabels[check.id]??check.id,num(check.predicted)+' '+bounds(check.expected),
      num(check.observed)+' '+bounds(check.bounds),check.passed?'Compatible':'Rejected']);
    row.lastChild.className=check.passed?'ok':'flag';
  }
  for(const record of state.frame.records) {
    const seen=record.arrival<=state.cut;
    tableRow(receipts,[record.id,model.nodes[record.station].offset,seen?format.format(record.count)+' / '+format.format(record.shots):'Pending',
      record.arrival,seen?record.firstBits:'—',num(trial.calibrations[record.id].gain)]);
  }
}
function update() {
  const state=localState();
  text('epoch-label',state.epoch+' / '+(frameCount-1));text('cut-label',state.cut+' / '+$('cut').max);
  centralFields(state);stationFields(state);verificationTable(state);paint();setUrl();
  text('command',trial?'node tools/volume-campaign.mjs --case '+trial.key+' --frame '+state.epoch+' --cut '+state.cut:
    orientation?'node tools/volume-campaign.mjs --orientation '+model.name+' --variant '+orientation.variant:
    shadow?'node tools/volume-campaign.mjs --shadow '+model.name+' --variant '+shadow.variant:
    'node tools/volume-campaign.mjs --archive '+model.name+' --view '+activeMode+(activeMode==='field'?'':' --cut '+state.cut));
}
function redrawCampaign() {
  const panel=campaign.boards[model.name],body=$('campaign').tBodies[0];body.replaceChildren();
  text('campaign-summary',format.format(campaign.trials)+' trajectory preparations, '+format.format(campaign.shadowComparisons.trials)+
    ' matched skies and '+format.format(campaign.orientationComparisons.trials)+' bearing surveys on both screens. '+
    format.format(panel.frames)+' trajectory acquisition epochs use this aperture.');
  for(const p of Object.keys(programs)){
    const row=panel.categories[p];if(!row)continue;
    const a=document.createElement('a');a.textContent=programs[p];a.href=href('campaign-volume.html',{case:row.representative,frame:p==='split'?4:0});
    tableRow(body,[a,row.trials,row.frames,(row.statuses.localized??0)+' / '+(row.statuses['pair-compatible']??0),row.rejectedR3]);
  }
  const a=document.createElement('a');a.textContent='Two skies, identical records';
  a.href=href('campaign-volume.html',{board:model.name,view:'shadows',variant:0});
  tableRow(body,[a,campaign.shadowComparisons.trialsByBoard[model.name]+' matched pairs','1 each','Blind 9 readers','Quadrupole resolves both']);
  const compass=document.createElement('a');compass.textContent='Measured bearing axes and mirror ambiguity';
  compass.href=href('campaign-volume.html',{board:model.name,view:'orientation',variant:0});
  tableRow(body,[compass,campaign.orientationComparisons.trialsByBoard[model.name]+' surveys','1 each','Four held lamp tests','Third bearing resolves mirror']);
  $('case-data').href=new URL('volume-cases.jsonl.gz',dataBase()).href;
  $('shadow-data').href=new URL('volume-shadow-cases.jsonl.gz',dataBase()).href;
  $('orientation-data').href=new URL('volume-orientation-cases.jsonl.gz',dataBase()).href;
}
function dataBase(){return window.catalogueDataBase??new URL('data/',location.href).href;}
function configure({epoch=0,cut=null}={}) {
  stop();model=boards[$('board').value];activeMode=$('program').value;
  for(const item of ['charts','field'])$('program').querySelector('[value='+item+']').disabled=model.name!=='l202';
  if(['charts','field'].includes(activeMode)&&model.name!=='l202'){activeMode='archive';$('program').value=activeMode;}
  selected=model.aperture.center_index;
  const variant=Number($('variant').value);
  if(!Number.isInteger(variant)||variant<0||variant>999)throw Error('Enter a trial variant from 0 to 999.');
  shadow=activeMode==='shadows'?shadowTrial(model,variant,wasm):null;
  orientation=activeMode==='orientation'?orientationTrial(model,variant,wasm):null;
  trial=archiveMode()||shadow||orientation?null:runVolumeCase(model,caseKey(model.name,activeMode,variant),wasm);
  $('variant-wrap').hidden=archiveMode();$('frame-wrap').hidden=!trial;$('truth-wrap').hidden=!trial;$('quadrupole-wrap').hidden=!shadow&&!orientation;
  text('extra-label',orientation?'Restore third bearing reader':'Add independent quadrupole reader');
  $('placement-wrap').hidden=activeMode!=='charts';
  $('play').hidden=$('cut-wrap').hidden=activeMode==='field';
  $('epoch').value=Math.min(frameCount-1,Math.max(0,Number(epoch)||0));setCut(cut);
  text('cut-title',archiveMode()?'Journal version':'Relay round');
  text('sky-key',['archive','field'].includes(activeMode)?'No spatial detector in this archive':activeMode==='charts'?'Alternative auxiliary charts':shadow||orientation?'A · mint   B · amber':'Guide radius '+guideLength);
  text('patch-size',model.nodes.length+' observers · '+model.aperture.edges.length+' gateways');
  text('status',activeMode==='archive'?'Archived native origin reports from the circular aperture.':activeMode==='charts'?'Archived causal-order comparison at Level 202.':
    activeMode==='field'?'Both independently prepared arms produce identical complete central journals and different corrected-bit readings at the booked peer.':
    orientation?'Calibrate the signed sky axes with four known lamps. Open a third bearing reader to resolve a mirror ambiguity.':
    shadow?'Two distinct sky illuminations share the original detector records. Open the independent angular quadrupole reader to distinguish the two.':description[activeMode]);
  text('readout-title',archiveMode()?'Central journal':'Central reconstruction');
  $('station').replaceChildren(...model.nodes.map((n,i)=>{
    const sensor=model.sensors.find(s=>s.station===i);return new Option(String(n.offset)+(i===model.aperture.center_index?' · Observer 0':'')+
      (sensor&&trial?' · '+sensor.id:'')+(model.aperture.tag?.sender_index===i?' · archived source':''),String(i));
  }));
  redrawCampaign();update();$('play').disabled=false;
}
$('settings').onsubmit=e=>{e.preventDefault();try{configure();}catch(err){text('status',err.message);}};
$('board').onchange=()=>configure();$('program').onchange=()=>configure();
$('epoch').oninput=()=>{stop();setCut(null);update();};
$('cut').oninput=()=>{stop();update();};$('placement').onchange=update;
$('truth').onchange=update;$('station').onchange=()=>{selected=Number($('station').value);stationFields(localState());paint();};
$('quadrupole').onchange=update;
$('play').onclick=()=>{
  if(timer){stop();return;}
  if(Number($('cut').value)>=Number($('cut').max)){
    if(trial&&Number($('epoch').value)>=frameCount-1)$('epoch').value=0;setCut(0);update();
  }
  $('play').textContent='Pause';
  timer=setInterval(()=>{
    if(Number($('cut').value)<Number($('cut').max))$('cut').value=Number($('cut').value)+1;
    else if(trial&&Number($('epoch').value)<frameCount-1){$('epoch').value=Number($('epoch').value)+1;setCut(0);}
    else {stop();return;}update();
  },260);
};
$('download').onclick=()=>{
  const state=localState(),a=document.createElement('a');
  const payload=trial?{trial:trial.key,seed:trial.seed,epoch:state.epoch,relay_cut:state.cut,observer:model.aperture.center_address,
    calibrations:trial.calibrations,received:state.frame.records.filter(r=>r.arrival<=state.cut).map(r=>({id:r.id,station:model.nodes[r.station].offset,
      count:r.count,shots:r.shots,stream:r.stream,firstBits:r.firstBits,arrival:r.arrival,relay:r.relay.map(j=>model.nodes[j].offset)})),fit:state.result}:
    orientation?{board:model.name,variant:orientation.variant,cut:state.cut,center:model.aperture.center_address,
      bearing_calibration:orientation.axisReadings.map(a=>({id:a.reader,site:model.nodes[a.station].offset,fit:a.fit,bounds:a.box,
        held:a.held.compatible})),matched:orientation.records.filter(r=>(r.id[0]==='R'||['A1','A2'].includes(r.id)||r.id==='A3'&&$('quadrupole').checked)&&r.data[0].record.arrival<=state.cut)
        .map(r=>({reader:r.id,A:r.data[0].record,B:r.data[1].record}))}:
    shadow?{board:model.name,variant:shadow.variant,cut:state.cut,center:model.aperture.center_address,
      matched:shadow.pairs.filter(p=>(p.id!=='Q'||$('quadrupole').checked)&&p.channel[0].central.arrival<=state.cut)
        .map(p=>({id:p.id,armA:p.channel[0].central,armB:p.channel[1].central}))}:
    activeMode==='field'?{board:model.name,witness:observer.field_witness,certifiedOrigins:observer.boards.l202.totals.origins,journalSha256:model.aperture.journal_sha256}:
    activeMode==='charts'?{board:model.name,archive:observer.metric_witness,cut:state.cut}:{board:model.name,center:model.aperture.center_address,
    cut:state.cut,sha256:model.aperture.journal_sha256,origins:model.nodes.filter(n=>n.report?.[0]<=state.cut).map(n=>({offset:n.offset,version:n.report[0],ingress:n.report[1],load:n.report[2]}))};
  const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)+'\n'],{type:'application/json'}));a.href=url;
  a.download=(trial?.key??model.name+'-'+activeMode)+'-cut-'+state.cut+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),500);
};
$('screen').onclick=e=>{
  const box=$('screen').getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
  let best=12,index=selected;screenPoints.forEach((p,i)=>{const d=Math.hypot(p[0]-x,p[1]-y);if(d<best){best=d;index=i;}});
  selected=index;stationFields(localState());paint();
};
$('sky').onpointerdown=e=>{drag=[e.clientX,e.clientY];$('sky').setPointerCapture(e.pointerId);};
$('sky').onpointermove=e=>{if(!drag)return;yaw+=(e.clientX-drag[0])*.014;pitch=Math.max(-1.54,Math.min(1.54,pitch+(e.clientY-drag[1])*.012));drag=[e.clientX,e.clientY];paint();};
$('sky').onpointerup=$('sky').onpointercancel=()=>{drag=null;};
$('sky').onkeydown=e=>{const d={ArrowLeft:[-.16,0],ArrowRight:[.16,0],ArrowUp:[0,-.16],ArrowDown:[0,.16]}[e.key];if(d){e.preventDefault();yaw+=d[0];pitch=Math.max(-1.54,Math.min(1.54,pitch+d[1]));paint();}};
$('reset-orbit').onclick=()=>{yaw=-.82;pitch=.40;paint();};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
new ResizeObserver(()=>paint()).observe($('screen'));
async function asset(name,base=dataBase()) {
  const url=new URL(name,base),res=await fetch(url);
  if(!res.ok)throw Error('Could not load '+name+' (HTTP '+res.status+').');
  return res.arrayBuffer();
}
async function checked(data,expected,name){
  if(!window.crypto.subtle)return;
  const result=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
  const hex=Array.from(result,b=>b.toString(16).padStart(2,'0')).join('');
  if(hex!==expected)throw Error('The '+name+' differs from the registered volume campaign.');
}
async function init() {
  const [rawAperture,rawJournal,rawSummary,kernel,reader]=await Promise.all([asset('volume-apertures.json'),asset('observer-volume.json'),
    asset('volume-campaign.json'),asset('engine/aperture-pointer.wasm',import.meta.url),asset('campaign-volume-engine.js',import.meta.url)]);
  const parse=raw=>JSON.parse(new TextDecoder().decode(raw)),release=parse(rawAperture);
  campaign=parse(rawSummary);
  await Promise.all([checked(rawAperture,campaign.inputs.aperture_sha256,'screen aperture'),checked(kernel,campaign.inputs.kernel_sha256,'pointer kernel'),
    checked(rawJournal,release.observer_volume_sha256,'native archive'),checked(reader,campaign.inputs.reader_sha256,'reader program')]);
  observer=parse(rawJournal);wasm=(await WebAssembly.instantiate(kernel)).instance.exports;
  boards=Object.fromEntries(Object.entries(release.boards).map(([b,v])=>[b,mount(b,v)]));
  for(const p of Object.keys(programs))$('program-list').append(new Option(programs[p],p));
  if(params.has('case')){
    const c=identify(params.get('case'));$('board').value=c.board;$('program').value=c.program;$('variant').value=c.variant;
  }else{
    $('board').value=params.get('board')==='l13'?'l13':'l202';
    $('program').value=['archive','charts','field','shadows','orientation'].includes(params.get('view'))?params.get('view'):'split';
    if(params.has('variant'))$('variant').value=params.get('variant');
  }
  $('truth').checked=params.get('truth')==='1';
  $('quadrupole').checked=params.get('q')==='1'||params.get('third')==='1';
  if(['flat','lifted','both'].includes(params.get('placement')))$('placement').value=params.get('placement');
  if(params.has('dataBase'))for(const a of document.querySelectorAll('a[href]'))if(new URL(a.href).origin===location.origin)a.href=href(a.href);
  configure({epoch:params.get('frame')??(params.has('case')?0:3),cut:params.has('cut')?Number(params.get('cut')):null});
}
init().catch(err=>{text('status',err.message);});
