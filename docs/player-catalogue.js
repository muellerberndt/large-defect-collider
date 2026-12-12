import {strictLinkEnergy} from './LSS/strict-link-energy.js';
import {mountDiscoverySelector} from './LSS/discovery-select.js';
import {profiles} from './LSS/formation-profiles.js';
import {mountMap,peers} from './LSS/formation-map.js';
import {discoveryRun,registeredCuts} from './LSS/discovery-source.js';
// A Level 202 footprint ID starts with the radius of its cut, followed by ten digits, as selectCut reads it.
const cutForId=id=>registeredCuts.find(run=>id.length>10&&id.slice(0,-10)===run.split('-r')[1]);
import {whenFootprintsShown} from './LSS/catalogue-view.js';
mountDiscoverySelector();
import {catalogueCameraParams} from './LSS/catalogue-camera-link.js';
import {element,level,localLink,mountHeader} from './LSS/player-shell.js';
mountHeader('Excitations');
function revealAudit(){
  if(location.hash==='#cut-audit'){
    const section=document.getElementById('cut-audit');
    section.open=true;
    section.scrollIntoView();
  }
}
window.addEventListener('hashchange',revealAudit);
revealAudit();
const by=id=>document.getElementById(id),size=24,format=new Intl.NumberFormat('en-US',{maximumFractionDigits:5});
const params=new URLSearchParams(location.search),shapes={single_seam_dipole:'Single seam dipole',extended_balanced_path:'Balanced path',path_with_internal_face_sum:'Interior-mark path',branched_component:'Branched component',cycle:'Loop'};
let map,profile;
const receivers={no_third_receipt:'No delivery',other_axes_only:'Other axes',lower_only:'Lower',upper_only:'Upper',both:'Both signs'};
let board='l202',kind=params.has('station')?'unmapped':'footprints',page=0,sort='component_id',order='asc',serial=0,detailSerial=0,timer;
const number=n=>n==null?'—':format.format(n);
const human=s=>shapes[s]||String(s??'—').replaceAll('_',' ');
const idFor=row=>kind==='footprints'?row.component_id:row.station_offset;
// These are the two footprint groups identified in the Reciprocal Seam defect census.
const leptonCandidates=new Map([
  ['lower_only',{label:'Lower weak-component footprint',branch:'lower',codeCharge:'−1'}],
  ['upper_only',{label:'Upper weak-component footprint',branch:'upper',codeCharge:'0'}]
]);
const measurements={
  component_id:'ID of this connected group of recorded repair seams on the selected sphere level.',
  board:'The sphere refinement used for this run. Each level has its own screen addresses and recorded region.',
  shape:'How the faces touching repaired seams connect, and where a walk around a face gives a nonzero signed sum.',
  edges:'Number of seams in this footprint where both ends recorded a strict repair. A double and a vacancy became two singles.',
  class_id:'Signed class of the initial load marks around the faces in this cut.',
  nonzero_faces:'Faces with a nonzero signed sum of initial load marks, out of all faces in the footprint.',
  readout_group:'Weak Z readings of the third receivers. Other axes means that deliveries exist but none measured Z.',
  energy:'U is the zero-reference energy of the electric changes. The second line counts transferring seams out of all strict seams. Whole-excitation rest mass remains unmeasured.',
  per_seam:'Zero-reference U divided by the number of strict seams in this footprint.',
  site_work_gaps:'Value of the registered site-work assignment on the observed sharp load change at each marked seam. A gap is one step of this meter. Particle rest energy needs its own measurement.',
  information_bits:'How rare this signed pattern is among complete footprints on its own level. Each halving of its frequency adds one bit.',
  station_offset:'The recorded address of one native observer, written as an offset within the archived region.',
  formation_rank:'The repair’s place in the service order. Equal ranks allow independent appointments to happen together.',
  partner_offset:'The other native observer whose reciprocal receipt corroborates the forming repair.',
  disposition:'What the terminal records say happened to the two halves created in this repair.',
  third_receipts:'Number of recorded deliveries to a third observer, corroborated by that receiver and the original forming pair.',
  bond_work_half_gaps:'Value of the registered bond-work assignment reconstructed from neighboring loads at the formation rank. Two half-gaps equal one apparatus gap.',
  endpoint_load_entropy_change_nats:'Change in uncertainty about a randomly chosen endpoint’s load. Before repair, empty and double were equally frequent. Afterwards every endpoint was single. Nats use natural logarithms.',
  topology_status:'Coverage of the signed loop readings around a source and a booked receiver. Establishing a travelling defect requires an enclosing signal that follows the tag.',
  coordinates:'Three integer coordinates locate the footprint’s reference station in its triangle on the native screen. A position in the observer’s effective volume needs a separate spatial readout.'
};
const shapeHelp={
  single_seam_dipole:'One repaired seam joins two faces with equal and opposite signed sums.',
  extended_balanced_path:'A chain of repaired seams has opposite signed sums at its ends and zero sums on the interior faces.',
  path_with_internal_face_sum:'The repairs form a chain. At least one face inside the chain has a nonzero signed sum.',
  branched_component:'At least three marked seams meet the same face, so the connected footprint branches.',
  cycle:'The repaired seams form a closed path through the joined faces.'
};
const dispositionHelp={
  outside_complete_footprint:'The cut omits part of the footprint. This entry identifies one reporting endpoint.',
  receiver_in_halo:'The receiving station lies in the surrounding buffer.',
  no_terminal_acquisition:'No terminal acquisition was recorded on this seam.',
  unacquired:'This source retained its half through the archived terminal stage without a booked acquisition.',
  passive_partner:'This station held the other half of the original pair. The active source owns the booking record.',
  original_partner:'The booking sent the active half to its original forming partner.',
  third_in_core:'A third observer in the recorded region corroborated receipt of the active half.',
  exterior_participant:'The booking involved a participant outside the reporting region. The archive preserves the available local record.'
};
const comparisonHelp={
  no_delivery:'This footprint has no linked delivery to a third observer at which to compare enclosing readings.',
  coverage_partial:'A third-observer delivery is linked, but none has a complete survey of the three receiver faces.',
  screen_compared:'At least one delivery has complete readings on all three receiver faces. This status reports coverage, whether the signed readings match or differ.'
};
function valueHelp(key,value){
  if(key==='shape')return shapeHelp[value]??measurements.shape;
  if(key==='disposition')return dispositionHelp[value]??measurements.disposition;
  if(key==='topology_status')return comparisonHelp[value]??measurements.topology_status;
  return measurements[key];
}
function candidateHelp(candidate){
  return 'At least one tagged receiver read the '+candidate.branch+' weak component on the Z setting, and every resolved Z reading here agreed. This counts one footprint. Spin and lepton species are still open.';
}
const buttons=(host,options,current,change)=>{
  host.replaceChildren(...options.map(([value,label,help])=>{const b=element('button',label);b.dataset.help=help;b.setAttribute('aria-pressed',String(value===current));b.onclick=()=>change(value);return b;}));
};
function controls(){
  const checkbox=by('candidates');
  checkbox.disabled=kind!=='footprints';
  const explanation=checkbox.disabled
    ? 'The weak-component filter applies to complete footprints.'
    : 'Select footprints for which every recorded weak Z reading chose the same branch. A branch selects a comparison class. Its material Z sign and its sharp electric reading come from their named cohorts.';
  by('candidate-filter').dataset.help=checkbox.dataset.help=explanation;
  by('query').dataset.help='Enter a '+(kind==='footprints'?'footprint ID':'station offset or full station address')+', or search for words in a local name, note or tag.';
  buttons(by('boards'),[
    ['l202','Level 202','Show persistent reciprocal formations in the reporting core of the selected electric acquisition.']
  ],board,v=>{board=v;page=0;load();});
  buttons(by('kinds'),[
    ['footprints','Footprints','Browse connected repair patterns whose complete geometry lies inside the reporting region.'],
    ['unmapped','Additional stations','Browse observers that recorded a formed half where the region’s edge cut through the footprint.']
  ],kind,v=>{kind=v;page=0;sort='component_id';order='asc';load();});
}
function columns(){
  if(kind==='footprints' && map) return [
    ['component_id','Footprint'],['energy','U (field)'],['shape','Shape'],['per_seam','U / seam'],
    ['edges','Seams'],['nonzero_faces','Marked faces'],['class_id','Class'],['third_receipts','Deliveries'],
    ['readout_group','Weak Z'],['site_work_gaps','Site gaps'],['bond_work_half_gaps','Bond ½-gaps'],['information_bits','Class rarity (bits)']
  ];
  return kind==='footprints'?[['component_id','Footprint'],['shape','Shape'],['edges','Seams'],['site_work_gaps','Site work (gaps)'],['information_bits','Information (bits)']]:[['station_offset','Station'],['disposition','Disposition'],['partner_offset','Partner'],['formation_rank','Service rank']];
}
function headers(){
  const tr=element('tr');
  for(const [key,label] of columns()){
    const h=element('th');h.scope='col';
    if(kind==='footprints'){
      const btn=element('button',label+(key===sort?(order==='asc'?' ↑':' ↓'):''));
      btn.dataset.help=measurements[key]+' Select to sort.';
      btn.onclick=()=>{order=key===sort&&order==='asc'?'desc':'asc';sort=key;page=0;load();};h.append(btn);
      if(key===sort)h.setAttribute('aria-sort',order==='asc'?'ascending':'descending');
    }else{h.textContent=label;h.dataset.help=measurements[key];h.tabIndex=0;}tr.append(h);
  }by('columns').replaceChildren(tr);
}
function draw(row){
  const tr=element('tr'),candidate=leptonCandidates.get(row.readout_group);
  if(candidate)tr.classList.add('candidate-row');
  for(const [i,[key]] of columns().entries()){
    const td=element('td'),value=row[key];
    if(!i){const b=element('button',row.name||row.annotation?.name||String(value),'row-link');b.onclick=()=>inspect(row);b.dataset.help=measurements[key]+' Open its measurements and local notes.';td.append(b);
      if(candidate){
        const badge=element('span',candidate.label,'candidate-label');badge.dataset.help=candidateHelp(candidate);badge.tabIndex=0;td.append(badge);
      }
    }
    else if(key==='energy'){
      td.className='energy-cell';
      td.append(number(value),element('span',row.moving_primary_seams+' / '+row.edges+' transfer'));
      td.dataset.help=measurements.energy;
    }else if(key==='readout_group'||key==='nonzero_faces'){
      td.textContent=key==='readout_group'?receivers[value]:value+' / '+row.faces;
      td.dataset.help=measurements[key];
    }else{
      td.textContent=key==='board'?level(value):key==='shape'||key==='disposition'?human(value):key.endsWith('_offset')?String(value??'—'):number(value);
      td.dataset.help=valueHelp(key,value);
    }
    tr.append(td);
  }
  return tr;
}
async function load(){
  clearTimeout(timer);const id=++serial;controls();headers();by('prev').disabled=true;by('next').disabled=true;
  const comparing=kind==='footprints' && map;
  by('formation-map').hidden=!comparing;
  by('incomplete').hidden=kind!=='unmapped';
  if(comparing) map.draw();
  const candidates=kind==='footprints'&&by('candidates').checked;
  by('candidate-scope').hidden=!candidates;
  const q=by('query').value.trim(),p=new URLSearchParams({limit:size,offset:page*size});
  if(board)p.set('board',board);if(q)p.set('q',q);
  if(candidates)p.set('candidate','sm');
  if(kind==='footprints'){p.set('sort',sort);p.set('order',order);}
  const url=new URL(location.href);
  if(map) for(const [key,val] of Object.entries(map.filters)){
    if(comparing && val){p.set(key,val);url.searchParams.set(key,val);}
    else url.searchParams.delete(key);
  }
  for(const [k,v] of Object.entries({board,q,candidate:candidates?'sm':'',kind:kind==='footprints'?'':kind,sort:sort==='component_id'?'':sort,order:order==='asc'?'':order,page:page?String(page+1):''})){
    if(v)url.searchParams.set(k,v);else url.searchParams.delete(k);
  }
  history.replaceState(null,'',url);by('count').textContent='Reading catalogue…';
  by('rows').replaceChildren();by('page').textContent='';
  try{
    const data=await window.catalogueRequest('/api/'+(comparing?'formation-profiles':kind)+'?'+p);if(id!==serial)return;
    if(page>0 && page*size>=data.total){page=0;return load();}
    by('rows').replaceChildren(...data.rows.map(draw));
    const record=candidates?'candidate footprint':kind==='footprints'?'complete footprint':'additional station record';
    by('count').textContent=number(data.total)+' '+record+(data.total===1?'':'s');
    by('page').textContent=data.total?number(page*size+1)+'–'+number(Math.min((page+1)*size,data.total)):'No matches';
    by('prev').disabled=page===0;by('next').disabled=(page+1)*size>=data.total;
  }catch(err){if(id===serial){by('count').textContent=err.message;by('rows').replaceChildren();by('page').textContent='';}}
}
const dialog=by('detail');
by('detail').querySelector('.close').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>{detailSerial++;const u=new URL(location.href);u.searchParams.delete('id');u.searchParams.delete('station');if(board)u.searchParams.set('board',board);else u.searchParams.delete('board');history.replaceState(null,'',u);});
function fieldList(fields){
  const dl=element('dl',null,'details');
  for(const [label,reading,help] of fields){
    const term=element('dt',label),value=element('dd',reading);
    term.dataset.help=help;term.tabIndex=0;value.dataset.help=help;dl.append(term,value);
  }
  return dl;
}
async function inspect(row){
  const mode=kind,ref=idFor(row),id=++detailSerial,path='/api/'+mode+'/'+row.board+'/'+ref;
  const url=new URL(location.href);url.searchParams.set('board',row.board);url.searchParams.set(mode==='footprints'?'id':'station',ref);
  history.replaceState(null,'',url);
  by('detail-level').textContent=level(row.board);by('detail-title').textContent=(mode==='footprints'?'Footprint ':'Station ')+ref;
  by('detail-body').replaceChildren();by('detail-status').textContent='Reading record…';if(!dialog.open)dialog.showModal();
  try{
    const detail=mode==='footprints'?await window.catalogueRequest(path):null;
    if(id!==detailSerial)return;
    const item=detail?.footprint||row;
    const u=detail?strictLinkEnergy(detail.seams,item.edges):null;
    if(detail && row.energy!=null && u!==row.energy) throw Error('The reciprocal endpoints disagree with the index.');
    let note=detail?.annotation||item.annotation||{name:null,tags:[],note:'',version:0};
    const body=by('detail-body');by('detail-status').textContent='';
    const cells=mode==='footprints'?[
      ['Tagged deliveries',number(item.third_receipts),measurements.third_receipts],
      ['Zero-reference U (field units)',number(u),'Square one end’s flux change per link and divide the sum by 18. The opening flux is unspecified.'],
      ['U per strict seam',number(u===null?null:u/item.edges),measurements.per_seam],
      ['Whole-excitation rest mass','Unmeasured','The complete excitation needs a calibrated rest-frame measurement.'],
      ['Active gravitational mass','Unmeasured','This formation has no same-source gravitational weighing.'],
      ['Shape',human(item.shape),valueHelp('shape',item.shape)],
      ['Signed class',number(item.class_id),measurements.class_id],
      ['Marked / connected faces',number(item.nonzero_faces)+' / '+number(item.faces),measurements.nonzero_faces],
      ['Site work (gaps)',number(item.site_work_gaps),measurements.site_work_gaps],
      ['Bond work (half-gaps)',number(item.bond_work_half_gaps),measurements.bond_work_half_gaps],
      ['Endpoint load ΔH (nats)',number(item.endpoint_load_entropy_change_nats),measurements.endpoint_load_entropy_change_nats],
      ['Signed-class rarity (bits)',number(item.information_bits),measurements.information_bits],
      ['Enclosing comparison',human(item.topology_status),valueHelp('topology_status',item.topology_status)],
      ['Screen x / y / z',[item.x,item.y,item.z].map(number).join(' / '),measurements.coordinates]
    ]:[
      ['Disposition',human(item.disposition),valueHelp('disposition',item.disposition)],
      ['Station offset',String(ref),measurements.station_offset],
      ['Partner',String(item.partner_offset??'—'),measurements.partner_offset],
      ['Formation rank',number(item.formation_rank),measurements.formation_rank]
    ];
    const candidate=leptonCandidates.get(item.readout_group);
    if(candidate){
      const heading=element('h3',candidate.label,'candidate-title');heading.dataset.help=candidateHelp(candidate);heading.tabIndex=0;body.append(heading);
      const count=item.lower_z+item.upper_z;
      const evidence=count===1?'The tagged receiver recorded the '+candidate.branch+' weak component.':
        'All '+number(count)+' resolved weak-component readings selected the '+candidate.branch+' branch.';
      const explanation=element('p',evidence+' The separate sharp charge cohort reports its own initial and settled charge at each native end. A spin-zero excitation can share the weak material readings.','candidate-evidence');
      const spin=element('span',' A whole-excitation rotation tests physical spin.');
      spin.dataset.help='Rotate the same tagged excitation relative to calibrated spatial axes, control its orbital motion, and compare the interference with an unrotated reference. Turning only the internal weak readout probes a different property.';
      const color=element('span',' Color requires a separate gauge-response measurement.');
      color.dataset.help='This run records weak-component and seam readings. Colour requires a calibrated colour response on the same tagged excitation.';
      color.tabIndex=0;spin.tabIndex=0;explanation.append(spin,color,document.createTextNode(' Rest energy or a decay signature could distinguish generations.'));
      body.append(explanation);
    }
    if (mode === 'footprints' && String(ref) === '79044096602096') {
      const note = element('p', 'On this footprint the opposite signed transfers orient three positions. On fresh copies observers can ');
      const label = element('a', 'compare labels at two detectors');
      label.href = 'particles-leptons.html#lepton-registration';
      note.append(label, document.createTextNode('. The catalogue itself records no rest masses.'));
      body.append(note);
    }
    if(discoveryRun==='level202-r7904' && detail && u!==null && item.readout_group){
      const inverse=element('a','Which other shapes fit these readings?');
      inverse.href='catalogue.html#pattern/'+u+'/'+item.readout_group;
      body.append(inverse);
    }
    body.append(fieldList(cells));
    if(profile && detail && u!==null) body.append(peers(profile,detail,u));
    if(mode==='footprints'){
      const weighing=element('section',null,'observer-weighing');
      const title=element('h3','What the observer weighed');
      const records=element('div');
      title.id='footprint-weighing-title';
      weighing.setAttribute('aria-labelledby',title.id);
      weighing.append(title,records);
      body.append(weighing);
      if(window.defectWeighing)window.defectWeighing.mount(records,detail);
      else records.textContent='Weighing data could not be loaded.';
    }
    const source=detail?.dispositions?.[0]?.source_offset??detail?.deliveries?.[0]?.source_offset??item.anchor_offset??ref;
    const target=catalogueCameraParams(item,detail)??{board:row.board,...(mode==='footprints'?{id:ref}:{station:ref}),source};
    const replay=element('a','Play native repair');replay.href=localLink('./',target);
    const slice=element('a','Build a 3D slice');slice.href=localLink('slices.html',target);
    replay.dataset.help='Watch the recorded native seam comparisons at this location in service order.';
    const original=element('a','Full measurement record');
    original.dataset.help='Inspect the forming seams, named participants and recorded measurements in the detailed Atlas catalogue.';
    original.href=localLink('reciprocal-seam-particle-catalogue.html',{run:discoveryRun,board:row.board,...(mode==='footprints'?{id:ref}:{station_q:ref})})+(mode==='unmapped'?'#unmapped':'');
    const actions=element('div',null,'sources');
    const delivery=detail?.deliveries?.find(d=>d.active_axis==='Z')??detail?.deliveries?.[0];
    if(delivery){
      const follow=element('a','Follow tagged excitation');
      follow.href=localLink('./',catalogueCameraParams(item,detail,delivery)??{board:row.board,id:ref,source:delivery.source_offset,track:'tag'});
      follow.dataset.help='Watch the active half and its original partner. The active tag reaches a new observer when the receiving register corroborates the delivery.';
      actions.append(follow);
    }
    actions.append(replay,slice,original);body.append(actions);
    const form=element('form'),inputs={};
    for(const [key,caption] of [['name','Local name'],['tags','Tags, separated by commas'],['note','Observer note']]){
      const label=element('label',caption);const input=element(key==='note'?'textarea':'input');input.value=key==='tags'?note.tags.join(', '):(note[key]||'');input.maxLength=key==='note'?12000:key==='name'?160:2600;
      input.dataset.help={name:'Your searchable name for this one record in this browser.',tags:'Add searchable labels for this record. Separate labels with commas.',note:'Write your own observation for this record. It is stored in this browser.'}[key];
      label.append(input);form.append(label);inputs[key]=input;
    }
    const save=element('button','Save in this browser');save.type='submit';form.append(save);body.append(form);
    form.onsubmit=async event=>{
      event.preventDefault();save.disabled=true;by('detail-status').textContent='';
      try{
        const updated=await window.catalogueRequest(path+'/annotation',{method:'PUT',body:JSON.stringify({version:note.version,name:inputs.name.value||null,tags:inputs.tags.value.split(',').map(s=>s.trim()).filter(Boolean),note:inputs.note.value})});
        if(id!==detailSerial)return;
        note=updated;by('detail-status').textContent='Saved in this browser.';load();
      }catch(err){if(id===detailSerial)by('detail-status').textContent=err.message;}
      finally{save.disabled=false;}
    };
  }catch(err){
    if(id!==detailSerial)return;
    // The ID of a footprint in another released cut names no record of this one. Link to its own cut.
    const owner=mode==='footprints'&&row.board==='l202'?cutForId(String(ref)):undefined;
    if(owner&&owner!==discoveryRun){
      const there=element('a','Open it in that cut');there.href=localLink('catalogue.html',{run:owner,board:'l202',id:ref});
      by('detail-status').replaceChildren('Footprint '+ref+' belongs to the cut of radius '+Number(owner.split('-r')[1]).toLocaleString('en-US')+'. ',there);
    }else by('detail-status').textContent=err.message;
  }
}
async function start(){
  by('query').value=params.get('q')||'';
  by('candidates').checked=params.get('candidate')==='sm';
  by('candidates').onchange=()=>{page=0;load();};
  if(params.get('kind')==='unmapped')kind='unmapped';
  if(registeredCuts.includes(discoveryRun)) {
    try {
      profile=await profiles(discoveryRun);
      map=mountMap(profile,params,shapes,shapeHelp,()=>{page=0;load();});
    }catch(err){
      by('map-error').hidden=false;
      by('map-error').textContent=err.message+' Showing the original catalogue columns.';
    }
  }
  if(kind==='footprints'&&columns().some(c=>c[0]===params.get('sort')))sort=params.get('sort');
  if(params.get('order')==='desc')order='desc';
  page=Math.max(0,Math.min(2147483647,Number.parseInt(params.get('page'),10)||1)-1);
  by('query').oninput=()=>{clearTimeout(timer);page=0;timer=setTimeout(load,200);};by('prev').onclick=()=>{if(page>0)page--;load();};by('next').onclick=()=>{page++;load();};
  load();
  if(params.has('id')&&board)inspect({board,component_id:params.get('id')});
  if(params.has('station')&&board){const result=await window.catalogueRequest('/api/unmapped?board='+board+'&q='+encodeURIComponent(params.get('station')));if(result.rows[0])inspect(result.rows[0]);}
}
// The footprint index reads its profiles and opens the catalogue worker only once it is shown.
whenFootprintsShown(start);
