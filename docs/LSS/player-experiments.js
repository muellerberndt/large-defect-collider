import {row9Followup,row30Followup} from './row-wave-followup.js';
import {release} from './electric-archive.js';
import {openWaveReplays,FACE} from './openwave-replays.js';
const records='https://github.com/FloatingPragma/observer-patch-holography/blob/main/model/candidate_laws/reciprocal_seam/openwave/';
// The OpenWave rows in row order, then the other experiments.
export const experiments=[
  {id:'row-9',row:9,title:'Row 9 · Follow the daughter in the Level 202 archive',
   group:'OpenWave rows',category:'Decay records',board:'L202',cut:'row9',archive:true,record:'row_09/README.md',followup:row9Followup,
   notes:'journal.html#row-9-daughter-chamber',
   summary:'Read the original birth, the receiver load and the order of contacts, and compare the named event with the other complete births in the cut. The later stages test a matched receiver with a probe, weigh the formation, check the energy detector on known preparations and read the larger run.',
   scope:'The archived signed charge and load identify the products. Assigning an energy to the neutral product requires an independent energy reading.',
   load:async()=>(await import('./row-09-shard.js')).runRow9Shard},
  {id:'row-30',row:30,title:'Row 30 · Test the matter-wave preparation at birth',
   group:'OpenWave rows',category:'Matter-wave preparation',board:'L202',cut:'face',archive:true,record:'row_30/README.md',followup:row30Followup,
   notes:'journal.html#row-30-collective-response',
   summary:'Follow the two births on the archived face and test whether their material records preserve the dimer orientation used in the dispersion proof. The later stages test an active face, booked exchanges, a driven guide, ordinary repairs and a distant probe.',
   scope:'The sharp archive records establish which loads survived repair. Fresh comparisons test the same detector on known preparations.',
   load:async()=>(await import('./row-30-shard.js')).runRow30Shard},
  {id:'field-tag',label:'Field tag · Neutral, vacant and charged targets',title:'Neutral, vacant and charged targets',
   group:'Experiments',category:'Electric field tag',board:'L202',cut:'face',record:'row_30/FIELD_TAG_CONTROL.md',
   notes:records+'row_30/FIELD_TAG_CONTROL.md',
   summary:'Read the distant electric seam for a vacant, a neutral and a charged target through six face steps. Every arm is a fresh preparation, and the distant receiver stays vacant in all three.',
   scope:'The engine compares material and flux on a registered native face. No distance or flight time is assigned to a step.',
   load:async()=>(await import('./field-tag-experiment.js')).runFieldTag},
].map(e=>({...e,receiptURL:records+e.record}));
experiments.push(...openWaveReplays.map(e=>({...e,receiptURL:e.notes,journal:'openwave-row-replays'})));
experiments.push({id:'work-bay',label:'Unified instrument · Measurements, clock and response',title:'Unified coherent instrument',
  group:'Unified instrument',category:'Shared measurement and exchange',board:'L2',cut:'birth-level2',camera:true,
  status:'Specified coherent apparatus · calculated readings',
  notes:'https://github.com/muellerberndt/large-defect-collider/blob/main/ENGINE.md#coherent-work-bay',
  receiptURL:'https://github.com/muellerberndt/large-defect-collider/blob/main/ENGINE.md#coherent-work-bay',
  summary:'Use one electric write and echo for link and phase measurements, a shared pulse clock and controlled response. Follow all outcome branches and refusal records on a fresh copy of a named birth.',
  scope:'Native repair and exchange supply the source. The private work interface, common exposure and interaction controls are specified apparatus. Exact probabilities and simulated draws are identified; physical clock and stress calibration remain separate.',
  load:async()=>(await import('./work-bay-experiment.js')).runWorkBayReplay});
const research='https://github.com/FloatingPragma/observer-patch-holography/blob/main/model/';
experiments.push(
  {id:'source-clock',title:'Weigh a chamber with one observer’s material clock',group:'Experiments',
   category:'Source energy and gravitational controls',board:'Reciprocal Seam and Interval Echo dust',evidence:true,
   status:'Simulated stock counts, six local wave readers and separate spherical-dust records',
   summary:'Weigh a chamber, time an echo and compare two light preparations of equal mean energy. In the separate dust construction, use clocks to predict twelve free-fall ranges.',
   scope:'The chamber clock measures energy in contact units. On fully enrolled Level 4 face 134, a surface pulse has the same first response on all three intensities. A normal free-fall range on this source remains open. The dust model supplies its exterior metric and gravitational strength.',
   notes:'journal.html#null-wave-mixture',receiptURL:'LSS/data/weighing/source-clock.json',
   load:async()=>(await import('./source-clock-replay.js')).runSourceClock},
  {id:'candidate-mass-balance',title:'Weigh a charged formation and compare its clock signals',group:'Experiments',
   category:'Candidate energy and gravitational weighing',board:'Level 202 and Interval Echo dust',evidence:true,
   status:'Registered formations, commissioned detector replays and a separate dust construction',
   summary:'Read four issuing charges, move one across two gates, compare a shared quark rim and recover the transfer of exchange energy. Time a source change and read a separate gravitational balance.',
   scope:'Energy units belong to each named instrument. The spherical dust source has an independently calibrated gravitational balance. A physical rest mass and gravitational mass for the catalogue entries remain open.',
   notes:research+'candidate_laws/reciprocal_seam/openwave/row_26/tagged_mass_response/README.md',
   receiptURL:'LSS/data/weighing/candidate-mass-balance.json',program:'particles-leptons.html#candidate-mass-balance',
   load:async()=>(await import('./candidate-mass-balance.js')).runCandidateMassReplay},
  {id:'lepton-recoil',title:'Weigh three lepton roles against the electron',group:'Experiments',
   category:'Charged-lepton recoil',board:'Mamenas–Visser',evidence:true,
   status:'Independent simulated station readings · detector-count replay',
   summary:'Replay two laboratories’ daughter, ruler and recoil readings with one electron anchor. Compare both kicks and the fixed and independently oriented charts.',
   scope:'A supplied guide, charged spinor and neutral-pair bath define the experiment. The independent light-role reading is a consistency test. Physical species identification and free-sphere mass require additional evidence.',
   notes:research+'experiments/mamenas_visser_family_measurements/electron_prediction/cyclic_service/README.md',
   receiptURL:'LSS/data/weighing/lepton-recoil.json',program:'particles-leptons.html#charged-lepton-weighing',
   load:async()=>(await import('./weighing-experiments.js')).runLeptonReplay},
  {id:'quark-weighing',title:'Weigh quark-candidate assemblies on a twelve-port ring',group:'Experiments',
   category:'Common spectator and guided dispersion',board:'L202',evidence:true,
   status:'Archived Reciprocal Seam chamber · simulated detector counts',
   summary:'Compare whole colour singlets with one common spectator, read opposite guided momentum gaps, and check the zero-phase and single-spectator controls.',
   scope:'The historical Level 202 fixture fixes the geometry. The commissioned chamber uses fresh simulation copies, ideal mode preparation and held links. Whole-assembly energy and inverse dispersion are chamber readings. Repeating the measurement on the later electric release requires new flux-carrying detector records.',
   notes:research+'candidate_laws/reciprocal_seam/particles/standard_model/QUARK_SPECTROSCOPY.md',
   receiptURL:'LSS/data/weighing/quark-weighing.json',program:'particles-quarks.html#quark-spectroscopy',
   load:async()=>(await import('./weighing-experiments.js')).runQuarkReplay}
);
experiments.sort((a,b)=>(a.row??99)-(b.row??99));
// A native replay displays its registered substrate. Detector-count replays run the published reading
// rules on original outcome banks and use the record view. Summary-only row tables have no player entry.

export async function runExperiment(spec,kernel,options) {
  const run=await spec.load();
  if(!spec.archive&&!spec.camera)return run(kernel,options);
  const camera=options.camera??await (await import('./player-camera.js')).loadCamera(spec.cut,options);
  if(spec.openwave){
    const wholeSphere=spec.cut==='birth-level2';
    const correct=wholeSphere
      ? camera.run==='level2' && camera.cells.length===320
      : camera.run==='level202-r3000' && camera.center===FACE[4];
    if(camera.release!==release||!correct)throw Error('This row requires its registered '+spec.cut+' camera and release.');
  }
  const stages=run(kernel,{...options,camera});
  return spec.followup?[...stages,...await spec.followup(options)]:stages;
}

export const setups=[
  {id:'central-journal',title:'The first records on Level 202',group:'Settled records',board:'L202',category:'Settled journal',cut:'journal',
    notes:'https://github.com/muellerberndt/large-defect-collider/blob/main/ENGINE.md#causal-set-of-an-observers-records',
    summary:'Each shell counts the first arrival of reports retained by the central observer on the current electric settlement.'},
  {id:'observer-journal',title:'Observer 0’s journal through version 3,000',group:'Settled records',board:'L202',category:'Settled journal',cut:'journal',wide:true,
    notes:'journal.html#level202-isolated-sharp-record',
    summary:'Follow the certified journal of the central observer in bins of its own versions, up to 13,113,716 origins. The screen lights the origins of each bin that the cut holds, and observer 0 where the origins lie beyond it.'},
  {id:'native-repairs',title:'Track a reciprocal seam repair',group:'Settled records',board:'L202',category:'Settled gateways',cut:'journal',
    notes:'https://github.com/muellerberndt/large-defect-collider/blob/main/ENGINE.md#primary-settlement-from-the-seed',
    summary:'At each native service rank compare the original two load words, shared electric transfer and later quiet contacts.'},
  {id:'observer-state-pointer',title:'Two-path position readout',group:'Detector',board:'L202',category:'Detector setup',cut:'journal',
    notes:'https://github.com/muellerberndt/large-defect-collider/blob/main/ENGINE.md#native-readout-checks-and-webassembly',
    summary:'Select a detector basis, read a fresh local pointer and share its bit with the supplier on verified wiring.'},
  {id:'causal-growth',title:'Grow observer 0’s causal set',board:'L202',group:'Causal set',category:'Causal set',cut:'journal',causal:{kind:'growth',tip:16},
    notes:'journal.html#causal-set-charts',
    summary:'Step through the versions of observer 0. Each step adds the records that reach it, joined to the records they built on.'},
  {id:'causal-readings',title:'Two readings of one link',board:'L202',group:'Causal set',category:'Causal set',cut:'journal',causal:{kind:'readings',tip:6},
    notes:'journal.html#causal-reading-comparison',
    summary:'Compare what each receiver recorded with what each link could carry, at the first version where the two orders differ.'},
  {id:'causal-agreement',title:'Two observers, one order',board:'L202',group:'Causal set',category:'Causal set',cut:'journal',causal:{kind:'agreement',second:1597151106,tip:8},
    notes:'journal.html#causal-set-charts',
    summary:'Draw the histories of observer 0 and a neighbour as one order and count the records they share.'},
  {id:'causal-sphere',title:'A whole settled sphere',board:'L2',group:'Causal set',category:'Causal set',cut:'birth-level2',causal:{kind:'growth',observer:0,tip:24},
    notes:'journal.html#complete-spheres',
    summary:'Follow observer 0 on the complete Level 2 sphere through the last version of its journal that adds a report.'},
  {id:'causal-consensus',title:'One history for all observers of a sphere',board:'L2',group:'Causal set',category:'Causal set',cut:'birth-level2',causal:{kind:'consensus',observer:0},
    notes:'https://github.com/muellerberndt/large-defect-collider/blob/main/ENGINE.md#consensus-on-a-complete-sphere',
    summary:'Step every observer of the complete Level 2 sphere through its own versions, count what all of them come to hold in common, and place the agreed records in a chart with three directions of space.'},
  {id:'causal-charts',title:'One order, two flat charts',board:'L202',group:'Causal set',category:'Causal set',cut:'journal',causal:{kind:'chart'},
    notes:'journal.html#causal-set-charts',
    summary:'Place the 19 records of observer 0’s first four versions in two saved flat charts and check every pair.'},
  {id:'causal-flat-chart-58',notes:'journal.html#causal-set-charts',title:'A flat chart of 58 records with three chart directions',board:'L202',group:'Causal set',category:'Causal set',cut:'journal',causal:{kind:'saved',file:'causal/chart-credited-7.json'},
    summary:'A saved search: an exact flat chart with three chart directions for observer 0’s first seven versions, where the searches with two found none. The chart gives every observer one common chart time and measures no range or clock.'},
  {id:'causal-flat-chart-four',notes:'journal.html#causal-set-charts',title:'One version later the chart takes four directions',board:'L202',group:'Causal set',category:'Causal set',cut:'journal',causal:{kind:'saved',file:'causal/chart-credited-8.json'},
    summary:'A saved search on observer 0’s first eight versions: the searches with three chart directions found no flat chart and four directions fit all 78 records. The number of directions belongs to the chart and is no reading of the dimension of space.'},
  {id:'causal-flat-chart-78',notes:'journal.html#causal-set-charts',title:'A flat chart of 78 records under all consultations',board:'L202',group:'Causal set',category:'Causal set',cut:'journal',causal:{kind:'saved',file:'causal/chart-consultations-8.json'},
    summary:'A saved search on the reading that links every consultation: an exact flat chart with three chart directions for observer 0’s first eight versions, where the searches with two found none.'},
  {id:'causal-flat-chart-98',notes:'journal.html#causal-set-charts',title:'A flat chart of 98 records with five chart directions',board:'L202',group:'Causal set',category:'Causal set',cut:'journal',causal:{kind:'saved',file:'causal/chart-consultations-9.json'},
    summary:'The largest-margin method on observer 0’s first nine versions under all consultations: an exact flat chart with five chart directions and a margin of 0.0169 squared version units. Saved weights prove that no chart of these records has a margin above 0.0171, in any number of directions.'},
];

// The order of the groups in the finder and in the index under the player.
export const groups=['Unified instrument','Settled records','OpenWave rows','Experiments','Detector','Causal set'];
// Every entry above plays in the player. These earlier entries opened separate pages. Their links still resolve.
export const pages={'observer-volume':'./?setup=observer-journal','complete-spheres':'spheres.html','electric-instruments':'instruments.html',
  'work-meter':'instruments.html#work-meter','native-slices':'slices.html','ensembles':'ensembles.html','propagation':'propagation.html'};
