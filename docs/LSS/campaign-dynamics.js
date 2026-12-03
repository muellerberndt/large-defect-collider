import {dataDirectory} from './asset-directory.js';
import {NativeThermalView} from './native-thermal-view.js';
import {sha256} from './digest.js';
import {instrument,runTrial,historyDigest,ensembleModes,strandModes,jointOutcomes} from './campaign-dynamics-core.js';
import {bondKey} from './engine/engine.js';

const byId=id=>document.getElementById(id),picker=byId('picker'),canvas=byId('native-graph');
const params=new URLSearchParams(location.search),dataBase=dataDirectory(params.get('dataBase'));
if(!dataBase.pathname.endsWith('/'))dataBase.pathname+='/';
const names={gas:'Exclusion gas',plasma:'Two-charge plasma',fission:'Strand fission',fusion:'Strand fusion',
  decay:'Pair removal',sustain:'Held strand',collision:'Facing-stock collision',endpoint_work:'Endpoint work scan',
  thermal_strand:'Thermal strand network'};
const tags={all:'All gateways',enrolled:'Mutually enrolled gateways'};
const format=new Intl.NumberFormat('en-US',{maximumFractionDigits:4});
const fmt=n=>typeof n==='number'?format.format(n):String(n);
const signed=n=>(n>0?'+':'')+fmt(n);
const $=selector=>document.querySelector(selector);
const option=(text,value)=>new Option(text,value);
let module,release,rows,patch,trial,frames,station,stage=0,timer,version=0,positions=[],showMaterial=true;
const material=new NativeThermalView(byId('material-graph'),index=>{station=patch.nodes[index].offset;byId('station').value=station;render();});
function textNode(tag,text){const el=document.createElement(tag);el.textContent=text;return el;}
function grouped(dl,pairs) {
  dl.replaceChildren();
  for(const [key,val] of pairs){
    const wrap=document.createElement('div');
    wrap.append(textNode('dt',key),textNode('dd',val));dl.append(wrap);
  }
}
function link(path,args={}) {
  const url=new URL(path,location.href);
  for(const [key,value] of Object.entries(args))url.searchParams.set(key,value);
  if(params.has('dataBase'))url.searchParams.set('dataBase',dataBase.href);
  return url.href;
}
async function get(url){
  const response=await fetch(url);
  if(!response.ok)throw Error('HTTP '+response.status+' reading '+new URL(url).pathname);
  return response;
}
async function verified(url,digest){
  const bytes=await(await get(url)).arrayBuffer();
  const hash=new Uint8Array(await sha256(bytes));
  if([...hash].map(x=>x.toString(16).padStart(2,'0')).join('')!==digest)throw Error('Input checksum differs from the campaign.');
  return bytes;
}
async function ledger(){
  const bytes=await verified(new URL(release.ledger.file,dataBase),release.ledger.sha256);
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).json();
}
function stop(){clearInterval(timer);timer=undefined;byId('run').textContent='Play';}
function trialLabel(row){
  if(ensembleModes.includes(row.category))return row.patch+' · '+row.pairs+' pairs · seed '+row.seed+' · '+tags[row.gatePolicy];
  if(strandModes.includes(row.category))return row.patch+' · endpoint '+row.endGap+' / middle link '+row.linkGap+(row.holds?' · '+row.holds+' holds':'');
  if(row.category==='endpoint_work')return row.patch+' · endpoint '+row.endGap+' / link '+row.linkGap+' / held '+row.heldLinkGap;
  if(row.category==='thermal_strand')return row.patch+' · '+row.access+' ends · one-gap acceptance '+row.acceptPerGap+' · seed '+row.seed;
  return row.patch+' · '+row.mode.replace('_',' ')+' · '+row.pair+' pair · '+row.axes.join('/');
}
function selectedMenu(id){
  const chosen=rows.find(r=>r.id===id);
  if(chosen){picker.board.value=chosen.board;picker.category.value=chosen.category;}
  const subset=rows.filter(row=>row.board===picker.board.value&&row.category===picker.category.value);
  picker.trial.replaceChildren(...subset.map(row=>option(trialLabel(row),row.id)));
  if(chosen)picker.trial.value=chosen.id;
}
function setStatus(message,error=false){byId('status').textContent=message;byId('status').dataset.error=error;}
function current(){return frames?.[stage];}
function localPorts(offset){
  const ports=[];
  patch.edges.forEach(([a,b],i)=>{
    const j=a===offset?0:b===offset?1:-1;
    if(j>=0)ports.push({i,peer:j? a:b,slot:patch.gatewayFacts[i].slots[j],port:patch.gatewayFacts[i].ports[j],side:j? -1:1});
  });
  return ports.sort((a,b)=>a.slot-b.slot);
}
function draw(){
  if(!patch||!frames)return;
  const frame=current(),before=stage?frames[stage-1]:null,active=new Set(frame.bonds??[]),hit=patch.encounter;
  const held=trial.category==='collision'?(trial.pair==='facing'?[hit.offset_a,hit.offset_b]:[hit.offset_a,hit.partner_a]):[];
  const links=patch.edges.map(([a,b],i)=>{
    const key=bondKey(a,b),g=patch.gatewayFacts[i];
    if(frame.command&&key===bondKey(...frame.command))return 'command';
    if(active.has(key)||frame.crossings?.[i]>(before?.crossings?.[i]??0))return 'active';
    if(trial.category==='collision'){
      if(key===bondKey(hit.offset_a,hit.offset_b))return 'active';
      if([bondKey(hit.offset_a,hit.partner_a),bondKey(hit.offset_b,hit.partner_b)].includes(key))return 'source';
    }
    return ensembleModes.includes(trial.category)&&trial.gatePolicy==='enrolled'&&!g.mutual?'closed':'quiet';
  });
  if(showMaterial){
    const word=frame.occupied??patch.nodes.map(n=>Number(held.includes(n.offset)));
    material.read(word,patch.nodes.findIndex(n=>n.offset===station),null,{edges:links,symbols:trial.category==='plasma'});
    return;
  }
  const box=canvas.getBoundingClientRect(),scale=Math.min(devicePixelRatio||1,2);
  if(!box.width||!box.height)return;
  canvas.width=Math.round(box.width*scale);canvas.height=Math.round(box.height*scale);
  const ctx=canvas.getContext('2d');ctx.scale(scale,scale);
  const xy=patch.nodes.map(n=>[n.x+.5*n.y,-Math.sqrt(3)/2*n.y]);
  const xs=xy.map(n=>n[0]),ys=xy.map(n=>n[1]);
  const xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
  const k=Math.min((box.width-60)/Math.max(1,xmax-xmin),(box.height-55)/Math.max(1,ymax-ymin));
  positions=xy.map(([x,y])=>[(x-.5*(xmin+xmax))*k+.5*box.width,(y-.5*(ymin+ymax))*k+.5*box.height]);
  const ids=new Map(patch.nodes.map((n,i)=>[n.offset,i]));
  const observed=patch.nodes.find(n=>n.offset===station);
  if(observed){
    const [x,y]=positions[ids.get(station)];ctx.strokeStyle='#9bb89d';ctx.lineWidth=1;
    ctx.beginPath();ctx.arc(x,y,11,0,Math.PI*2);ctx.stroke();
  }
  for(const [i,[a,b]] of patch.edges.entries()){
    const kind=links[i],ink={command:'#f3c27a',active:'#94edaa',source:'#74aa7c',closed:'#4e5351',quiet:'#283d2d'};
    ctx.strokeStyle=ink[kind];ctx.lineWidth=kind==='command'?3:kind==='active'?2.4:1;ctx.setLineDash(kind==='closed'?[3,4]:[]);
    ctx.beginPath();ctx.moveTo(...positions[ids.get(a)]);ctx.lineTo(...positions[ids.get(b)]);ctx.stroke();
  }
  ctx.setLineDash([]);ctx.font='600 11px monospace';ctx.textAlign='center';ctx.textBaseline='middle';
  for(const [i,node] of patch.nodes.entries()){
    const [x,y]=positions[i],v=frame.occupied?.[i]??0,isReader=held.includes(node.offset);
    const identified=hit&&[hit.offset_a,hit.offset_b,hit.partner_a,hit.partner_b].includes(node.offset);
    ctx.beginPath();ctx.arc(x,y,v||isReader?6.1:identified&&trial.category==='collision'?4.2:node.ring<=2?3.2:2.2,0,2*Math.PI);
    ctx.fillStyle=v<0?'#bed4ef':v||isReader?'#99efad':node.ring<=2?'#66876c':'#425647';ctx.fill();
    if(trial.category==='plasma'&&v){ctx.fillStyle='#0a170f';ctx.fillText(v>0?'+':'−',x,y);}
    if(node.offset===station){
      ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.strokeStyle='#f2d59a';ctx.lineWidth=1.5;ctx.stroke();
    }
  }
}
function render() {
  const f=current();if(!f)return;
  byId('stage').textContent=f.stage;byId('timeline').value=stage;
  byId('previous').disabled=stage===0;byId('next').disabled=stage===frames.length-1;
  const local=[['Station offset',String(station)]],joined=[];
  const index=patch.nodes.findIndex(n=>n.offset===station),ports=localPorts(station);
  byId('share').href=link('campaign-dynamics.html',{trial:trial.id,frame:stage});
  const thermal=trial.category==='thermal_strand';
  byId('jumps').hidden=!thermal;
  if(thermal){
    for(const kind of ['fission','fusion'])byId('next-'+kind).disabled=!frames.some((frame,i)=>i>stage&&frame.event===kind&&frame.delivered>0);
  }
  let focus,caption,legend,scope;
  if(ensembleModes.includes(trial.category)){
    const charged=trial.category==='plasma';
    local.push(['Occupation read',f.occupied[index]===0?'Vacant':charged?signed(f.occupied[index]):'One neutral carrier']);
    if(charged)local.push(['Potential',fmt(f.potential[index])+' graph units']);
    for(const g of ports){
      const flow=f.populationFlow[g.i]*g.side;
      local.push(['Gate '+g.slot+' · port '+g.port,fmt(f.crossings[g.i])+' hops · net out '+signed(flow)]);
    }
    joined.push(['Accepted / proposed hops',fmt(f.accepted)+' / '+fmt(f.proposals)],
      ['Closed / occupied / empty',fmt(f.closedProposals)+' / '+fmt(f.blocked)+' / '+fmt(f.idle)],
      ['Interior carriers',fmt(f.regionOccupied)],['Interior reading entropy',fmt(f.recordEntropy)+' bits']);
    if(charged)joined.push(['Field on edges / charges',fmt(f.energyOnLinks)+' / '+fmt(f.energyOnCharges)],
      ['Bath received / supplied',fmt(f.bathReceived)+' / '+fmt(f.bathSupplied)],['Energy-rejected hops',fmt(f.rejected)]);
    focus=charged?'Accepted hops transferred '+signed(f.bathReceived-f.bathSupplied)+' graph-energy units to the bath.':
      fmt(f.accepted)+' accepted neutral-carrier hops.';
    caption='The two-ring interior contains '+patch.nodes.filter(n=>n.ring<=2).length+' observers. Entropy samples one of those observers uniformly at this sweep.';
    legend='Green links carried a hop in the current sweep. Dashed gates are closed to hopping. Select an observer to read its three counters.';
    scope=charged?'Fresh balanced charges move on the native slice. The field solves the finite graph Poisson equation with a no-flux exterior. Observers independently sum squared potential drops and charge times potential. The thermostat records accepted local energy differences. Energies are in the model’s graph units.':
      'Fresh neutral carriers occupy the native slice. A directed proposal uses one reciprocal gateway. The source must be occupied, the target empty and the gateway open. A site-count survey and the summed gateway currents independently read the change in population.';
  }else if(strandModes.includes(trial.category)||trial.category==='endpoint_work'||thermal){
    local.push(['Incident-bond parity',String(f.occupied[index])]);
    for(const port of ports)local.push(['Gate '+port.slot+' · port '+port.port,
      f.bonds.includes(bondKey(station,port.peer))?'Active bond':'Quiet bond']);
    joined.push(['Odd endpoints',fmt(f.endpoints)],['Accepted flips incl. setup',fmt(f.conducted)],['Stored gaps',fmt(f.storage)],
      ['Strand energy',fmt(f.energy)+' gaps'],['Pointer change this step',signed(f.delivered)+' gaps'],['Interior reading entropy',fmt(f.recordEntropy)+' bits']);
    if(f.enclosed!=null)joined.push(['Enclosed / crossing count',fmt(f.enclosed)+' / '+fmt(f.crossings)]);
    focus=f.delivered>0?'The local stroke delivered '+fmt(f.delivered)+' gap units to storage.':f.delivered<0?
      'The local stroke drew '+fmt(-f.delivered)+' gap units from storage.':'The storage pointer is unchanged.';
    caption='Both endpoint changes and the operated seam are read locally. The independent whole-slice survey reads every active link and odd endpoint.';
    legend='Bright link · active strand. Bright station · odd endpoint. Amber link · commanded gateway.';
    if(thermal){
      joined.push(['Strands / closed circuits',f.components+' / '+f.cycles],['Fissions / fusions',f.fissions+' / '+f.fusions],
        ['Released / absorbed heat',f.grossOut+' / '+f.grossIn+' gaps'],['Eligible but rejected',fmt(f.thermallyRejected)]);
      focus=f.event==='fission'||f.event==='fusion'?'Observed '+f.event+' · '+signed(f.delivered)+' gaps delivered to the bath.':
        f.stage+' · '+fmt(f.components)+' connected strand'+(f.components===1?'':'s')+'.';
      caption='Every accepted change receives a snapshot. Quiet intervals are surveyed every 16 proposals. A connected-component comparison identifies a split or join.';
      scope='The prepared strand is released into a fresh stochastic bond model. Each proposal strikes one uniformly drawn native gateway. '+(trial.access==='fixed'?
        'The local guard permits breaking an interior link or joining two endpoints. The finite graph leaves exactly two accessible configurations.':
        'The local guard also permits an end to extend or retract, provided all station degrees stay at most two.')+
        ' Downhill proposals pass. For an uphill cost of one gap the acceptance probability is '+trial.acceptPerGap+
        ', compounded for larger costs. The middle link and links selected by archived strict receipts are assigned four model gaps, other links one. These are imposed spring calibrations.';
    }else if(trial.category==='endpoint_work'){
      const r=trial.readings;joined.push(['Arm length',fmt(f.arm)],['Initial two-arm link estimate',fmt(r.linkEstimate)+' gaps'],
        ['Initial two-arm endpoint estimate',fmt(r.endpointEstimate)+' gaps'],['Third arm prediction / read',r.predictedThree+' / '+r.workThree+' gaps']);
      focus='Arm '+f.arm+' · '+f.stage+'.';
      caption='Three fresh empty arms have distinct reversible preparations of one, two and three links. Each weight is read before and after preparation, then returned.';
      scope='For two stationary odd endpoints on a uniform strand, measured work has the form W(L) = 2m + L·t. The one- and two-link arms give t = W(2) − W(1) and m = [2W(1) − W(2)] / 2. The third arm independently tests the same tension assumption. Here m measures a comparator energy above the empty reference in gap units. A rest mass needs an independent inertial or dispersion comparison.';
    }else scope='Controlled parity-string experiment. The apparatus assigns '+trial.endGap+' model gap'+(trial.endGap===1?'':'s')+
      ' to each odd endpoint, '+trial.linkGap+' to the middle link and one to each other active link. Empty and held controls have zero transfer. The reverse stroke restores the pointer. A physical rest energy needs an independently calibrated energy and motion on the tagged excitation.';
  }else{
    const c=patch.encounter,pair=trial.pair==='facing'?[c.offset_a,c.offset_b]:[c.offset_a,c.partner_a];
    const facing=station===c.offset_a?0:station===c.offset_b?1:null;
    if(facing!=null)local.push(['Archived quiet word',String(c.ordinary.words[facing])],['Dependency rank',String(c.contact_rank)],
      ['Own gateway / material port',c.ordinary.slots[facing]+' / '+c.ordinary.ports[facing]],
      ['Prepared / after service load',f.loads[facing]+' / '+f.after[facing]]);
    const reader=pair.indexOf(station);
    if(reader>=0){
      const plus=reader===0?f.counts[0]+f.counts[1]:f.counts[0]+f.counts[2];
      local.push(['Axis',trial.axes[reader]],['Positive / negative',plus+' / '+(f.shots-plus)]);
    }else local.push(['Pair detector','Elsewhere in this setting']);
    joined.push(['Measured shots',fmt(f.shots)],...jointOutcomes.map((symbol,i)=>[symbol+' counts',fmt(f.counts[i])]),
      ['Joint reading entropy',fmt(f.recordEntropy)+' bits'],['Facing stations',c.offset_a+' / '+c.offset_b]);
    focus=fmt(f.counts[1]+f.counts[2])+' opposite outcomes in '+fmt(f.shots)+' fresh exposures.';
    caption='Expected joint probabilities '+f.expected.join(' / ')+'. Each exposure prepares a fresh copy and records two sharp outcomes.';
    legend='Bright gate · archived facing contact. Two highlighted stations · chosen pair of readers. Select one to compare local counts.';
    scope='Two independent strict births supplied the facing halves. Their archived primary contact was quiet at rank '+c.contact_rank+
      '. The replica applies '+trial.mode.replace('_',' ')+' and compares the '+trial.pair+' pair on '+trial.axes.join('/')+
      '. A strict control supplies a fresh double and vacancy at the two facing stations. The 256 seeded sharp acquisitions are new simulated readings.';
  }
  grouped(byId('local'),local);grouped(byId('joined'),joined);
  byId('record-focus').textContent=focus;byId('frame-caption').textContent=caption;byId('legend').textContent=legend+(showMaterial?' Drag to rotate the native icosahedra.':'');byId('scope').textContent=scope;draw();
}

async function start(id,updateURL,initialFrame=0) {
  const next=rows.find(r=>r.id===id);if(!next)throw Error('Unknown campaign trial '+id+'.');
  stop();const generation=++version;setStatus('Replaying the measured preparation…');
  const spec=release.patches[next.patch],bytes=await verified(new URL(spec.file,dataBase),spec.sha256);
  const geometry=JSON.parse(new TextDecoder().decode(bytes)),lab=await instrument(geometry,module),result=runTrial(lab,next);
  const hash=await historyDigest(result.frames);
  if(hash!==next.digest)throw Error('Recorded and recomputed observation histories differ.');
  if(version!==generation)return;
  await material.load(geometry,spec.sha256,dataBase,'dynamics');if(generation!==version)return;
  trial=next;patch=geometry;frames=result.frames;stage=Number.isSafeInteger(initialFrame)?Math.min(Math.max(initialFrame,0),frames.length-1):0;station=geometry.center;
  byId('station').replaceChildren(...patch.nodes.map(n=>option(String(n.offset)+(n.offset===patch.center?' · center':''),String(n.offset))));
  byId('station').value=station;byId('timeline').max=frames.length-1;
  byId('archive-link').href=link('./',{board:trial.board,id:patch.formation.component_id});
  byId('slice-link').href=link('slices.html',{board:trial.board,station:patch.center,radius:patch.radius});
  byId('share').href=link('campaign-dynamics.html',{trial:id});
  if(updateURL)history.replaceState(null,'',byId('share').href);
  byId('graph-name').textContent=(next.board==='l202'?'Level 202':'Level 13')+' · '+names[next.category];
  byId('graph-size').textContent=patch.nodes.length+' stations · '+patch.edges.length+' native gateways';
  const controls=ensembleModes.includes(next.category)?[['Carriers',2*next.pairs],['Seed',next.seed],['Gateway access',tags[next.gatePolicy]],['Sweeps',next.sweeps]]:
    strandModes.includes(next.category)?[['Endpoint / middle-link gaps',next.endGap+' / '+next.linkGap],['Blank / held release','0 / 0 gaps']]:
    next.category==='endpoint_work'?[['Endpoint / fitted-link gaps',next.endGap+' / '+next.linkGap],['Third-link calibration',next.heldLinkGap+' gaps']]:
    next.category==='thermal_strand'?[['End motion',next.access],['Seed',next.seed],['One-gap acceptance',next.acceptPerGap],['Proposals',next.proposals]]:
    [['Reader pair',next.pair],['Axes',next.axes.join('/')],['Mode',next.mode],['Shot seed',next.seed]];
  grouped(byId('protocol'),[['Trial ID',id],['Archive formation',patch.formation.component_id],['Source / partner',patch.formation.source_offset+' / '+patch.formation.partner_offset],
    ['Prior mutually enrolled / strict gateways',spec.enrolled+' / '+spec.strict],...controls,['Observation history SHA-256',hash],['Patch SHA-256',spec.sha256]]);
  byId('provenance').textContent='Complete archived native ball of '+patch.radius+' rings. The Rust/WebAssembly replay reproduced the stored observation signature at eight decimal places.';
  for(const button of byId('examples').querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.id===id));
  byId('experiment').hidden=false;setStatus('Verified observation history · '+next.id);
  render();
}
function seek(s){if(!frames)return;stage=Math.min(Math.max(s,0),frames.length-1);render();}
function toggle(){
  if(timer){stop();return;}
  if(stage===frames.length-1)seek(0);
  byId('run').textContent='Pause';
  timer=setInterval(()=>{seek(stage+1);if(stage===frames.length-1)stop();},300);
}
function onError(e){setStatus(e.message,true);}
function changeView(useMaterial){
  showMaterial=useMaterial;
  byId('view-material').setAttribute('aria-pressed',String(useMaterial));byId('view-diagram').setAttribute('aria-pressed',String(!useMaterial));
  byId('material-graph').hidden=!useMaterial;canvas.hidden=useMaterial;
  for(const id of ['magnify','minify','home-camera'])byId(id).hidden=!useMaterial;
  render();
}
byId('view-material').onclick=()=>changeView(true);byId('view-diagram').onclick=()=>changeView(false);
byId('magnify').onclick=()=>material.camera.magnify(1.25);byId('minify').onclick=()=>material.camera.magnify(.8);
byId('home-camera').onclick=()=>material.camera.front([-.18,.34,1]);
canvas.addEventListener('pointerup',event=>{
  const box=canvas.getBoundingClientRect(),x=event.clientX-box.left,y=event.clientY-box.top;
  let closest=-1,min=15*15;
  positions.forEach(([a,b],i)=>{const d=(a-x)**2+(b-y)**2;if(d<min){min=d;closest=i;}});
  if(closest>=0){station=patch.nodes[closest].offset;byId('station').value=station;render();}
});
byId('station').onchange=event=>{station=Number(event.target.value);render();};
byId('timeline').oninput=event=>{stop();seek(Number(event.target.value));};
byId('run').onclick=toggle;byId('previous').onclick=()=>{stop();seek(stage-1);};byId('next').onclick=()=>{stop();seek(stage+1);};
byId('reset').onclick=()=>{stop();seek(0);};window.addEventListener('resize',draw);
for(const kind of ['fission','fusion'])byId('next-'+kind).onclick=()=>{
  const i=frames.findIndex((f,t)=>t>stage&&f.event===kind&&f.delivered>0);if(i>=0){stop();seek(i);}
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
picker.onsubmit=event=>{event.preventDefault();start(picker.trial.value,true).catch(onError);};
picker.board.onchange=()=>selectedMenu();picker.category.onchange=()=>selectedMenu();

function summary() {
  const box=byId('summary'),counts=release.counts,t=release.totals;
  box.append(textNode('p',fmt(counts.all)+' distinct configurations on '+Object.keys(release.patches).length+
    ' catalogue-centred patches. '+fmt(counts.boards.l202)+' ran on Level 202 and '+fmt(counts.boards.l13)+' on Level 13.'));
  const table=document.createElement('table');
  const head=document.createElement('thead'),tr=document.createElement('tr');
  for(const label of ['Driven stroke','Trials','Pays storage','Draws storage','Zero transfer'])tr.append(textNode('th',label));
  head.append(tr);table.append(head);
  const body=document.createElement('tbody');
  for(const [key,meter] of Object.entries(t.reactions)){
    const row=document.createElement('tr');for(const value of [names[key],counts.categories[key],meter.delivered,meter.absorbed,meter.zero])row.append(textNode('td',fmt(value)));
    body.append(row);
  }
  table.append(body);box.append(table);
  box.append(textNode('p',fmt(t.acceptedHops)+' accepted hops in '+fmt(t.directedProposals)+' directed gas and plasma proposals. The energy balance closed within '+t.maxEnergyClosure.toExponential(2)+' model units across all plasma snapshots. The collision replicas logged '+fmt(t.collisionAcquisitions)+' joint acquisitions.'));
  const therm=release.thermalEvents;
  box.append(textNode('p',fmt(therm.fissions)+' strand splittings and '+fmt(therm.fusions)+' joinings were detected after release under the thermal bond rule. '+fmt(therm.sameHistoryReleases)+' histories delivered heat in both kinds of event on the same fixed gap calibration.'));
  const blind=release.matchedEffects.find(r=>r.board==='l202'&&r.cohort==='held-out'&&r.contrast==='plasma-minus-gas');
  box.append(textNode('p','On '+blind.pairs+' held-out Level 202 seed pairs at three-fifths filling, the plasma carried '+fmt(-100*blind.meanRateDifference)+
    ' fewer hops per 100 proposals than its matched gas. The two preparations shared initial occupations, gateways and proposal draws.'));
  const held=byId('heldout');
  held.append(textNode('p','Each patch has eight independent seed pairs in discovery and eight fresh seed pairs in the held-out block. Differences below give percentage points of accepted hops per proposal. The 95% percentile interval resamples intact seed pairs within each fixed patch, with equal patch weight (4,096 bootstrap replicas).'));
  for(const r of release.matchedEffects.filter(x=>x.board==='l202'&&x.cohort==='held-out')){
    const line=textNode('p',r.contrast.replaceAll('-',' ')+' · '+signed(100*r.meanRateDifference)+' points ['+r.bootstrap95.map(x=>signed(100*x)).join(', ')+']; '+
      r.negative+' negative, '+r.positive+' positive, '+r.tied+' tied matched differences.');
    held.append(line);
  }
  const fixed=byId('fixed-control');
  fixed.append(textNode('p','With fixed ends, a random strike can change only the middle link. The forward and inverse transition probabilities give an exact finite-time prediction for the number of fragmented preparations at proposal 512. The interval is the central 95% Poisson-binomial prediction across independent registered simulation seeds.'));
  for(const r of release.fixedReference.filter(x=>x.board==='l202'))fixed.append(textNode('p','One-gap acceptance '+fmt(r.acceptPerGap)+' · '+r.observedFinalFragments+' fragmented of '+r.trials+
    ' · expectation '+fmt(r.expectedFinalFragments)+' · interval ['+r.predictive95.join(', ')+'].'));
  byId('download').href=new URL(release.ledger.file,dataBase).href;byId('download').download='dynamics-ledger.json.gz';
}
async function load() {
  setStatus('Loading the campaign ledger…');
  release=await(await get(new URL('dynamics-campaign.json',dataBase))).json();
  const wasm=new URL('engine/lss.wasm',import.meta.url);
  [module,rows]=await Promise.all([verified(wasm,release.engineSHA256).then(bytes=>WebAssembly.compile(bytes)),ledger()]);
  picker.category.replaceChildren(...Object.entries(names).map(([k,n])=>option(n,k)));
  for(const featured of release.examples){
    const button=textNode('button',featured.title);button.type='button';button.dataset.id=featured.id;
    button.onclick=()=>{selectedMenu(featured.id);start(featured.id,true).catch(onError);};
    byId('examples').append(button);
  }
  const initial=params.get('trial')||release.examples[0].id;
  selectedMenu(initial);summary();await start(initial,false,Number(params.get('frame')||0));
}
load().catch(onError);
