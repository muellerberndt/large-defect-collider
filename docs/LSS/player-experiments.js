const records='https://github.com/FloatingPragma/observer-patch-holography/blob/main/model/candidate_laws/reciprocal_seam/openwave/';
export const experiments=[
  {id:'row-9',label:'Row 9 · Neutral daughter from a material repair',title:'Neutral daughter from a material repair',
   category:'Matter production',board:'L202',cut:'row9',record:'row_09/README.md',
   summary:'Compare a witnessed occupied neutral daughter with a vacant receiver, an ordinary quiet service and a booked transfer.',
   scope:'The Level 2 birth was measured in the settlement. The onward comparisons use fresh preparations on Level 202 wiring.',
   load:async()=>(await import('./row-09-experiment.js')).runRow9},
  {id:'row-30',label:'Row 30 · Matter phase after release',title:'Matter phase after release',
   category:'Material phase',board:'L202',cut:'face',record:'row_30/README.md',
   summary:'Compare the complete field after translation, free evolution and reversal on the same six-station face.',
   scope:'The phase values are predictions for a commissioned coherent analyzer. The simulator independently reads the terminal electric field.',
   load:async()=>(await import('./row-30-experiment.js')).runRow30},
  {id:'field-tag',label:'Field tag · Neutral, vacant and charged receivers',title:'Neutral, vacant and charged receivers',
   category:'Electric field tag',board:'L202',cut:'face',record:'row_30/FIELD_TAG_CONTROL.md',
   summary:'Read the distant electric seam in three preparations through six face steps.',
   scope:'The engine compares material and flux on a registered native face. No distance or flight time is assigned to a step.',
   load:async()=>(await import('./field-tag-experiment.js')).runFieldTag},
].map(e=>({...e,receiptURL:records+e.record}));

export const setups=[
  {id:'central-journal',title:'The first records on Level 202',board:'L202',category:'Settled journal',cut:'journal',
    summary:'Each shell counts the first arrival of reports retained by the central observer on the current electric settlement.'},
  {id:'native-repairs',title:'Track a reciprocal seam repair',board:'L202',category:'Settled gateways',cut:'journal',
    summary:'At each native service rank compare the original two load words, shared electric transfer and later quiet contacts.'},
  {id:'observer-state-pointer',title:'Two-path position readout',board:'L202',category:'Detector setup',cut:'journal',
    summary:'Select a detector basis, read a fresh local pointer and share its bit with the supplier on verified wiring.'},
  {id:'electric-instruments',title:'Settled records and electric instruments',category:'Native instruments',board:'',href:'instruments.html',
    summary:'Look up a stored row or prepare a local repair, booked exchange or withheld comparison.'},
  {id:'native-slices',title:'Build a native slice',category:'Slice builder',board:'',href:'slices.html',summary:'Select a native station or catalogue footprint, adjust the radius and inspect its gateways.'},
  {id:'observer-volume',title:'Explore the observer volume',category:'Observer tools',board:'',href:'observer-volume.html',summary:'Examine the registered records and reconstructions at a central observer.'},
  {id:'ensembles',title:'Prepare an observer ensemble',category:'Ensemble setup',board:'',href:'ensembles.html',summary:'Set up a native comparison and inspect its ensemble readings.'},
  {id:'propagation',title:'Follow propagation',category:'Propagation setup',board:'',href:'propagation.html',summary:'Compare the propagation runs and native routes.'},
];
