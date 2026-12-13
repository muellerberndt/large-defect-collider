// The repair laws the collider can name. Pages, the player and the command-line
// tools read the selected law here and show only the data recorded under it.
// A law with no kernel runs nothing and shows no reading of another law.

export const DEFAULT_LAW = 'reciprocal_seam';

// Each kind of data a page can show. A law lists the kinds it has.
export const DATASETS = Object.freeze({
  replays: 'replays for the player',
  spheres: 'complete settlements of the smaller spheres',
  slice: 'records of the Level 202 slice',
  catalogue: 'excitation catalogue of the Level 202 slice',
  particles: 'Standard Model candidates',
  instruments: 'kernel for the browser instruments',
  journal: 'experiment journal',
  evidence: 'evidence catalogue',
});

// The data each page shows. A page missing here needs no law-specific data.
export const PAGES = Object.freeze({
  '': 'replays', 'index.html': 'replays',
  'spheres.html': 'spheres',
  'native-inspection.html': 'slice', 'slices.html': 'slice', 'face-defect.html': 'slice', 'observer-records.html': 'slice',
  'catalogue.html': 'catalogue',
  'standard-model.html': 'particles', 'particle-guide.html': 'particles', 'particles-leptons.html': 'particles',
  'particles-quarks.html': 'particles', 'particles-bosons.html': 'particles', 'reciprocal-seam-particle-catalogue.html': 'particles',
  'instruments.html': 'instruments', 'propagation.html': 'instruments', 'ensembles.html': 'instruments',
  'journal.html': 'journal',
  'evidence.html': 'evidence',
});

export const LAWS = Object.freeze([
  Object.freeze({
    id: 'reciprocal_seam',
    title: 'Reciprocal Seam',
    label: 'Reciprocal Seam (v3)',
    version: 'v3',
    status: 'reference',
    summary: 'The reference law of the published experiments, catalogue and particle candidates.',
    rer: Object.freeze({
      name: 'reciprocal_seam',
      role: 'main',
      source: 'model/candidate_laws/reciprocal_seam/',
      pin: '161baf823dbdb809627b254cf5c2020964460dc2',
    }),
    release: '20261203-electric-seams-v1',
    kernel: 'engine/lss.wasm',
    datasets: Object.freeze(Object.keys(DATASETS)),
  }),
  Object.freeze({
    id: 'reciprocal_seam_v4',
    title: 'Reciprocal Seam v4',
    label: 'Reciprocal Seam v4',
    version: 'v4',
    status: 'development',
    summary: 'The lead research candidate in RER: the v3 repair with a coherent exchange between settled neighbours.',
    rer: Object.freeze({
      name: 'reciprocal_seam_v4',
      role: 'experimental',
      source: 'model/candidate_laws/reciprocal_seam_v4/',
      pin: null,
    }),
    release: null,
    kernel: null,
    datasets: Object.freeze([]),
  }),
]);

// The runs a law needs before the collider shows its data. They repeat the
// programme recorded for the reference law.
export const PROGRAMME = Object.freeze([
  'Settle the smaller spheres completely and record their journals.',
  'Run a large slice of the Level 202 sphere and catalogue its excitations.',
  'Identify Standard Model candidates in that catalogue.',
]);

export const RER_REPOSITORY = 'https://github.com/FloatingPragma/observer-patch-holography';

export function lawById(id) {
  return LAWS.find(law => law.id === id) ?? null;
}

// An absent name selects the default; an unknown name selects nothing.
export function resolveLaw(id) {
  return id == null || id === '' ? lawById(DEFAULT_LAW) : lawById(id);
}

export function hasDataset(law, dataset) {
  return Boolean(law && law.datasets.includes(dataset));
}

export function lawSourceURL(law) {
  return `${RER_REPOSITORY}/tree/${law.rer.pin ?? 'main'}/${law.rer.source}`;
}

// The law a replay entry was recorded under. Entries without one belong to the default.
export function entryLaw(entry) {
  return entry?.law ?? DEFAULT_LAW;
}
