import {row9Followup,row30Followup} from './row-wave-followup.js';
const records='https://github.com/FloatingPragma/observer-patch-holography/blob/main/model/candidate_laws/reciprocal_seam/openwave/';
export const experiments=[
  {id:'row-9',label:'Row 9 · Follow the daughter in the Level 202 archive',title:'Follow the daughter in the Level 202 archive',
   group:'Recorded experiments',category:'Decay records',board:'L202',cut:'row9',archive:true,record:'row_09/README.md',followup:row9Followup,
   summary:'Read the original birth, the receiver load and the order of contacts. Compare the named event with the other complete births in the cut.',
   scope:'The archived signed charge and load identify the products. Assigning an energy to the neutral product requires an independent energy reading.',
   load:async()=>(await import('./row-09-shard.js')).runRow9Shard},
  {id:'row-30',label:'Row 30 · Test the matter-wave preparation at birth',title:'Test the matter-wave preparation at birth',
   group:'Recorded experiments',category:'Matter-wave preparation',board:'L202',cut:'face',archive:true,record:'row_30/README.md',followup:row30Followup,
   summary:'Follow the two births on the archived face and test whether their material records preserve the dimer orientation used in the dispersion proof.',
   scope:'The sharp archive records establish which loads survived repair. Fresh comparisons test the same detector on known preparations.',
   load:async()=>(await import('./row-30-shard.js')).runRow30Shard},
  {id:'field-tag',label:'Field tag · Neutral, vacant and charged receivers',title:'Neutral, vacant and charged receivers',
   group:'Recorded experiments',category:'Electric field tag',board:'L202',cut:'face',record:'row_30/FIELD_TAG_CONTROL.md',
   summary:'Read the distant electric seam in three preparations through six face steps.',
   scope:'The engine compares material and flux on a registered native face. No distance or flight time is assigned to a step.',
   load:async()=>(await import('./field-tag-experiment.js')).runFieldTag},
].map(e=>({...e,receiptURL:records+e.record}));
// The player lists experiments that were replayed on the substrate. A table of readings copied from a research
// receipt is no replay and has no substrate view, so the row records of ./openwave-row-evidence.js are not listed.

export async function runExperiment(spec,kernel,options) {
  const run=await spec.load();
  if(!spec.archive)return run(kernel);
  const camera=options.camera??await (await import('./player-camera.js')).loadCamera(spec.cut,options);
  const stages=run(kernel,{camera});
  return spec.followup?[...stages,...await spec.followup(options)]:stages;
}

export const setups=[
  {id:'central-journal',title:'The first records on Level 202',group:'Settled records',board:'L202',category:'Settled journal',cut:'journal',
    summary:'Each shell counts the first arrival of reports retained by the central observer on the current electric settlement.'},
  {id:'observer-journal',title:'Observer 0’s journal through version 3,000',group:'Settled records',board:'L202',category:'Settled journal',cut:'journal',wide:true,
    summary:'Follow the certified journal of the central observer in bins of its own versions, up to 13,113,716 origins. The camera lights the origins it holds and says when reports come from beyond it.'},
  {id:'native-repairs',title:'Track a reciprocal seam repair',group:'Settled records',board:'L202',category:'Settled gateways',cut:'journal',
    summary:'At each native service rank compare the original two load words, shared electric transfer and later quiet contacts.'},
  {id:'observer-state-pointer',title:'Two-path position readout',group:'Detector',board:'L202',category:'Detector setup',cut:'journal',
    summary:'Select a detector basis, read a fresh local pointer and share its bit with the supplier on verified wiring.'},
  {id:'causal-growth',title:'Grow observer 0’s causal set',board:'L202',group:'Causal set',category:'Causal set',cut:'journal',causal:{kind:'growth',tip:16},
    summary:'Step through the versions of observer 0. Each step adds the records that reach it, joined to the records they built on.'},
  {id:'causal-readings',title:'Two readings of one link',board:'L202',group:'Causal set',category:'Causal set',cut:'journal',causal:{kind:'readings',tip:6},
    summary:'Compare what each receiver recorded with what each link could carry, at the first version where the two orders differ.'},
  {id:'causal-agreement',title:'Two observers, one order',board:'L202',group:'Causal set',category:'Causal set',cut:'journal',causal:{kind:'agreement',second:1597151106,tip:8},
    summary:'Draw the histories of observer 0 and a neighbour as one order and count the records they share.'},
  {id:'causal-sphere',title:'A whole settled sphere',board:'L2',group:'Causal set',category:'Causal set',cut:'birth-level2',causal:{kind:'growth',observer:0,tip:24},
    summary:'Follow observer 0 on the complete Level 2 sphere through the last version of its journal that adds a report.'},
  {id:'causal-charts',title:'One order, two flat charts',board:'L202',group:'Causal set',category:'Causal set',cut:'journal',causal:{kind:'chart'},
    summary:'Place the 19 records of observer 0’s first four versions in two saved flat charts and check every pair.'},
  {id:'causal-flat-chart-58',title:'A flat chart of 58 records with three chart directions',board:'L202',group:'Causal set',category:'Causal set',cut:'journal',causal:{kind:'saved',file:'causal/chart-credited-7.json'},
    summary:'A saved search: an exact flat chart with three chart directions for observer 0’s first seven versions, where the searches with two found none. The chart gives every observer one common chart time and measures no range or clock.'},
  {id:'causal-flat-chart-four',title:'One version later the chart takes four directions',board:'L202',group:'Causal set',category:'Causal set',cut:'journal',causal:{kind:'saved',file:'causal/chart-credited-8.json'},
    summary:'A saved search on observer 0’s first eight versions: the searches with three chart directions found no flat chart and four directions fit all 78 records. The number of directions grows with the interval, so it is no reading of the dimension of space.'},
  {id:'causal-flat-chart-78',title:'A flat chart of 78 records under all consultations',board:'L202',group:'Causal set',category:'Causal set',cut:'journal',causal:{kind:'saved',file:'causal/chart-consultations-8.json'},
    summary:'A saved search on the reading that links every consultation: an exact flat chart with three chart directions for observer 0’s first eight versions, where the searches with two found none.'},
  {id:'causal-flat-chart-98',title:'A flat chart of 98 records with five chart directions',board:'L202',group:'Causal set',category:'Causal set',cut:'journal',causal:{kind:'saved',file:'causal/chart-consultations-9.json'},
    summary:'The largest-margin method on observer 0’s first nine versions under all consultations: an exact flat chart with five chart directions. Its margin is the largest that any chart of these records can have, in any number of directions, and it is small.'},
];

// The order of the groups in the finder and in the index under the player.
export const groups=['Settled records','Recorded experiments','Detector','Causal set'];
// Every entry above plays in the player. These earlier entries opened separate pages. Their links still resolve.
export const pages={'observer-volume':'./?setup=observer-journal','complete-spheres':'spheres.html','electric-instruments':'instruments.html',
  'work-meter':'instruments.html#work-meter','native-slices':'slices.html','ensembles':'ensembles.html','propagation':'propagation.html'};
