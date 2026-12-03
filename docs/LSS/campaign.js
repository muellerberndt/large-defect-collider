import {dataDirectory} from './asset-directory.js';
const byId=id=>document.getElementById(id);
const site=new URL('./',location.href),q=new URLSearchParams(location.search);
const base=dataDirectory(q.get('dataBase'));
if(!base.pathname.endsWith('/'))base.pathname+='/';
const fmt=new Intl.NumberFormat('en-US');
function link(route,opts={}){const u=new URL(route,site);for(const [k,v] of Object.entries(opts))u.searchParams.set(k,v);if(q.has('dataBase'))u.searchParams.set('dataBase',base.href);return u.href;}
const probes='campaign-probes.html',dynamics='campaign-dynamics.html',volume='campaign-volume.html',archive='campaign-archive.html';
const experimentList=[
 ['energy','Form a stationary charge from a catalogued repair','campaign-herald.html',{board:'l202',id:4293383343,operation:'source',herald:'true',branch:0,time:16},'Move one original stock inward through a real internal seam. Read the compact-mode detector and weigh the accepted and rejected preparations separately.','One full internal swap · measured local formation'],
 ['energy','Weigh a charge inside one observer','campaign-compact.html',{trial:'l202-4293383343-compact-5-open-compact-a-60'},'Open all available native seams. Compare a stationary charged mode’s independently counted exchange energy and clocked return.','Full echosahedral contacts · 552 measured ports'],
 ['energy','Weigh the pair written by a strict repair','campaign-compact.html',{trial:'l202-4293383343-birth-5-open-birth-singlet-4'},'Weigh the new weak singlet at its actual forming mouth. Follow both native cells and compare the energy after one endpoint is read.','Matched singlet, measured endpoint and symmetric preparations'],
 ['energy','Kick the pair at its forming seam','campaign-birth-recoil.html',{trial:'l202-4293383343-birth-kick-singlet-open-0.4-0.25'},'Apply opposite phase impulses. Compare the change in signed gateway current with independent charge arrivals in the receiving native cell.','Phase kick · local recoil response'],
 ['energy','Push a confined charge','campaign-flat.html',{board:'l202',id:4293383343,field:'up',kind:'balanced'},'Vary the potential from cell to cell. Compare the accumulated relative phase with a receiving-cell charge survey.','Driven compact doublet · free bright-stock control'],
 ['volume','Resolve two moving sources in a sphere','campaign-volume-pair.html',{board:'l202',epoch:0,second:1},'Acquire their bearings and ranges on the same aperture. Follow the sources through a coincident range and read how a quadrupole can distinguish two compatible skies.','Matched native counters · independent reference lamps'],
 ['archives','Send the original excitation to Observer 0','campaign-custody.html',{trial:'l202-observer0-custody-both-6'},'Compare receiving the original charged mode with receiving only its journal entry. An untouched reference distinguishes original, inspected and replacement stocks.','Three Level 202 native handoffs · eight on Level 13'],
 ['energy','Listen to an exceptional native cell','campaign-gaps.html',{station:67108867,line:2,channel:0,port:4},'The three service mouths include two opposite ports. Read two frequency components beating at an interior detector while all three gateway counters stay quiet.','Level 13 · native occupation clocks'],
 ['volume','Let a forming pair gate two spatial detectors','campaign-volume-coincidence.html',{board:'l202',mode:'strong',variant:0},'Use the two original endpoint signs to enable independent emissions. Compare separately reported single clicks with coincidences that reach the central journal.','Matched near and far windows · native tagged readout'],
 ['volume','Mark one path with a strict forming pair','campaign-catalogue-marker.html',{board:'l202',turns:6,basis:'ZZ'},'Couple the aperture to a freshly prepared replica of the recorded rank-43 pair. Read the two marker endpoints and compare their common path report.','Source, marker and receiver · two-path measurement'],
 ['energy','Weigh the returned collision partners','campaign-swap.html',{trial:'l202-s2-coherent-held-chsh-reference',work:'return-both',load:'resonant',wshot:2},'Bring the original remote partners to a calibrated exchange weight. Read whether it rises following the first singlet or symmetric tag.','Tagged stock custody · reversible gap transfer'],
 ['archives','Ask an enclosing shell where the charge is','campaign-enclosure.html',{board:'l202',id:4293383343},'Compare every shell port and both directions of every crossing current with the charge prepared inside or outside. An independent interior count distinguishes the preparations.','Passive native enclosure · inward and outward controls'],
 ['archives','Read what the three gateways can detect','campaign-mouth.html',{board:'l202',frame:0,prep:'compact-visible-inside'},'Compare the three mouth journals with a new detector inside the native cell. The additional detector can read a component invisible at every gateway.','Held-out local tomography · signed material-port preparations'],
 ['archives','Search every forming source','campaign-index.html',{board:'l202',category:'two_rim'},'Filter the complete per-source intervention records. Open the exact replay of a transported load, hidden repair or separately calibrated recoil probe.','621,942 forming sources · searchable column shards'],
 ['interactions','Bind two charges and collect the work','campaign-capture.html',{trial:'l202-4293383343-capture-d2-pi-4-hold-current-full-0'},'Resolve the energy-lowering component of the native current. The added work receiver stores a gap when the separated pair binds.','Matched fission and fusion · conserved charge and energy'],
 ['energy','Test a relativistic mass assignment','campaign-momentum.html',{trial:'l202-4293383343-momentum-18-exchange-8'},'Compare the momentum phase, oriented current and kinetic frequency of the same stock with a finite mass identity.','Independent impulse and energy comparisons · Dirac controls'],
 ['interactions','Read the remote partners after a collision','campaign-swap.html',{trial:'l202-s2-coherent-held-chsh-reference',shot:6,stage:5},'Read the local exchange of two meeting stocks. Compare the remaining partners after their own observers receive the local result.','Disjoint archived strict births · four-stock comparison'],
 ['volume','Record a two-path interference experiment','campaign-interferometer.html',{board:'l202',mode:'erase'},'The native observers at the two paths can mark the passage. Compare local clicks, erased or durable records, and the final Observer 0 reception.','Two mutually enrolled native routes · actual terminal pointers'],
 ['archives','Withhold a strict write',archive,{},'Follow the two changed loads through subsequent gateway appointments and compare the repairs, work and settled records.','Complete catalogues · paired interventions'],
 ['volume','Measure a fixed-volume boundary','campaign-volume-boundary.html',{board:'l202',radius:2,loops:1},'Withhold the only stock-changing service in a ten-observer ball. Compare the complete regional word, the separate work receivers and a tangential survey.','Level 202 rank 43 · fixed-volume chart controls'],
 ['interactions','Monitor a bath change','campaign-chamber.html',{trial:'l202-bypass-wall-pulse-b1-r1',sweep:333},'Follow the same preparation across a timed intervention. Measure charge order, seam crossings and energy exchange after the side gate closes.','Successive acquisition blocks · durable receipts'],
 ['energy','Weigh a bound pair','campaign-exchange.html',{trial:'l202-4293383343-exchange-ring-paired-9-6'},'Compare the joint clock and contact energy against two independently weighed stocks at the same total translation phase.','Eighteen surveyed material ports · closed coherent exchange'],
 ['energy','Kick one fixed charge','campaign-exchange.html',{trial:'l202-4293383343-exchange-ring-single-1-3'},'Read the translation phase and current separately. The same single charge has a uniform preparation with zero exchange frequency.','Original stocks · opposed momentum settings'],
 ['interactions','Test three-colour binding','campaign-colour.html',{trial:'l202-4293383343-colour-exchange-18-singlet-packed-3'},'Exchange three distinct colours on the surveyed material loop and compare all occupied triples with the free orbital prediction.','Antisymmetric singlet · symmetric control'],
 ['archives','Inspect fixed outer journals',archive,{board:'l202',case:'fixed:identical_remote_motion'},'Change a central formation and read every entry at two fixed remote groups. Both entire journals can agree even while an interior load moves.','Complete remote journals · matched schedules'],
 ['archives','Follow a signed load difference',archive,{board:'l202',case:'rim:two_rims_follow'},'Compare two enclosing gateway surveys before and after the signed discrepancy moves to its next native observer.','Independent boundary currents · unchanged partner'],
 ['energy','Read a plasma thermometer','campaign-calorimetry.html',{trial:'l202-disk-heat-b100-r193'},'Infer the bath setting from held-out field energies and compare fluctuation and finite heat-capacity readings.','Accessible sectors · independent terminal spectra'],
 ['archives','Change both sides of an encounter',archive,{board:'l202',case:'enc:activated_contact',arm:'2'},'Withhold each forming write separately, then withhold both. Read whether the same later contact stays quiet or books a strict repair.','Four matched schedules · two forming sources'],
 ['energy','Compare a spectral gap with charge', 'campaign-guide.html',{trial:'l202-4293383343-guide-p0-1-triple-weak'},'Measure the turn with two independent clock settings. Compare the moving direction with the independently read weak charge.','Six reciprocal gateways · controlled coherent walk'],
 ['interactions','Open a passing place','campaign-equilibrium.html',{trial:'l202-bypass-plasma-p2-r193'},'Follow charged stocks along an archived loop. Opening one side gateway lets them exchange cyclic order.','Exact finite ensemble · surveyed bypass'],
 ['energy','Measure fission and fusion',dynamics,{trial:'l202-p01-fission-m1-b4'},'Watch a link split. Compare the weight delivered to storage with a matched hold and the inverse fusion.','Two-station gauges · controlled strands'],
 ['interactions','Follow a plasma',dynamics,{trial:'l202-p01-plasma-d3-r1-e'},'Read accepted hops, signed flux, electric potential and energy deposited in the bath. Compare with the exclusion gas at the same seed.','Native gateway graph · many-body comparison'],
 ['interactions','Collide two facing halves',dynamics,{trial:'l202-p05-collision-strict_control-facing-ZZ'},'Compare a parked encounter, an ordinary service, and a fresh strict preparation at facing stations.','Archive encounter · controlled replicas'],
 ['interactions','Send an optical probe',probes,{trial:'l202-4293383343-beam-2_0_3_0'},'Launch one quantum into the native wiring and read first clicks at the target and witness. Turn the target’s phase word off to compare.','Added optical guide · two counters'],
 ['energy','Read a rest-frequency gap',probes,{trial:'l202-4293383343-gap-0.5_0.95_0.2_15'},'Fit two moving modes using local antennas. Test the predicted rest frequency against a separate uniform-mode reading.','Controlled scalar field · held-out spectra'],
 ['energy','Weigh a recoiling target',probes,{trial:'l202-4293383343-recoil-1_0.4_excite_0.00001'},'Measure the impulse, light energy, and stopping weight independently. Compare the estimate with a target that also retained internal energy.','Relativistic calibration · positive and null controls'],
 ['interactions','Prepare three colour stocks',probes,{trial:'l202-4293383343-colour-singlet_common_1'},'Compare singlet returns and the work to separate one stock. A symmetric preparation has the same one-site colour entropy.','Supplied triplet registers · exchange benchmark'],
 ['archives','Probe a tagged weak stock',probes,{trial:'l202-4293383343-port-lower_p0_1_antipodal_Y_open'},'The source receives a signed material-port word on one interferometer path. Compare its exit readings with the vacant and marked arms.','Registered weak turns · added local probe'],
 ['volume','Reconstruct a spherical volume',volume,{case:'l202-depths-000',frame:2},'Decode measured direction and depth from a central circular aperture. An additional radial reading tests whether one source could explain the echoes.','Calibrated aperture · 3D time series'],
 ['volume','Resolve two different skies',volume,{board:'l202',view:'shadows',variant:0,q:1},'Two disjoint four-source skies give the same nine measured moments. Read the extra quadrupole pointer to distinguish them.','Matched full records · signed quadrupole'],
 ['volume','Survey the bearing reference',volume,{board:'l202',view:'orientation',variant:0,third:1},'Read the calibration lamps and compare directions that coincide on a two-bearing aperture.','Three-dimensional orientation · held-out lamp'],
 ['volume','Compare two compatible charts',volume,{board:'l202',view:'charts'},'The same central causal records permit two different ranges for one landmark. Inspect both placements.','Archived central journal · 19 events']
];
function updateList(){
 const filter=byId('filter').value,host=byId('experiments');host.replaceChildren();
 for(const [kind,title,path,opts,desc,scope] of experimentList){
  if(filter!=='all'&&filter!==kind)continue;
  const card=document.createElement('article');card.className='experiment-card';
  const a=document.createElement('a');a.href=link(path,opts);a.textContent=title;
  const p=document.createElement('p');p.textContent=desc;
  const meta=document.createElement('span');meta.className='run-meta';meta.textContent=scope;card.append(a,p,meta);host.append(card);
 }
}
updateList();byId('filter').onchange=updateList;
for(const a of document.querySelectorAll('header a,.run-reading a[href^="campaign-"]'))if(q.has('dataBase'))a.href=link(a.getAttribute('href'));
async function json(name){const r=await fetch(new URL(name,base));if(!r.ok)throw Error('Missing '+name);return r.json();}
function appendSource(row) {
 const li=document.createElement('li'), a=document.createElement('a'), code=document.createElement('code');
 a.href=new URL(row.file,base);a.textContent=row.name;
 code.textContent=row.producer;
 li.append(a,' · '+fmt.format(row.configurations)+' · ',code);
 byId('repro').append(li);
}
(async()=>{
 const report=await json('collider-run-log.json');
 byId('footprint-count').textContent=fmt.format(report.archive.total);
 byId('intervention-count').textContent=fmt.format(report.archive_interventions.configurations);
 byId('trial-count').textContent=fmt.format(report.instrument_trials.configurations);
 byId('total').textContent=fmt.format(report.all_completed.configurations)+' completed configurations. Level 202 contributed '+fmt.format(report.all_completed.by_board.l202)+' and Level 13 contributed '+fmt.format(report.all_completed.by_board.l13)+'.';
 byId('register').href=new URL('collider-run-log.json',base);
 report.suites.forEach(appendSource);
 const pairs=report.archive.examples;
 for(const twin of [pairs.first,pairs.second]){
  const a=document.createElement('a');
  a.href=link('./',{board:'l202',id:twin.component,source:twin.source,observer:twin.receiver,stage:'delivery'});
  const s=document.createElement('strong');s.textContent='Corrected Z = '+twin.corrected_z;
  const n=document.createElement('small');n.textContent='Receiver '+twin.receiver;
  const f=document.createElement('small');f.textContent='Footprint '+twin.component+' ↗';
  a.append(n,s,f);byId('twins').append(a);
 }
 byId('status').textContent='Acquisition register loaded. The paced chamber completed '+report.chamber.completed_blocks+' of '+report.chamber.planned_blocks+' blocks.';
})().catch(e=>byId('status').textContent=e.message);

let sourceStudy;
byId('stratified').addEventListener('toggle',async()=>{
 if(!byId('stratified').open||sourceStudy)return;
 try{
  sourceStudy=await json('birth-herald-strata.json');const select=byId('sample-source');
  sourceStudy.cases.forEach((r,i)=>select.add(new Option(r.board.toUpperCase()+' · '+r.stratum.split('/')[0].replaceAll('_',' ')+' · '+r.source,i)));
  function update(){
   const r=sourceStudy.cases[Number(select.value)],receipt=r.records.find(v=>v.operation==='source'&&v.herald);
   const replay=new URL(r.replay,site);
   byId('sample-replay').href=link(replay.pathname.split('/').at(-1),Object.fromEntries(replay.searchParams));
   byId('sample-reading').textContent='Rank '+r.rank+' · '+fmt.format(receipt.cohort[0])+' of '+fmt.format(receipt.cohort.reduce((a,b)=>a+b))+' births accepted at the source · measured energy '+receipt.branch_readings[0].energy.toFixed(4)+' exchange units.';
  }
  select.value=String(sourceStudy.cases.findIndex(r=>r.board==='l202'));select.onchange=update;update();
 }catch(e){sourceStudy=null;byId('sample-reading').textContent=e.message;}
});
