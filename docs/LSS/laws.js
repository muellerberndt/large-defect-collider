// The repair laws the collider can name. Pages, the player and the command-line
// tools read the selected law here and show only the data recorded under it.
// A law with no kernel runs nothing and shows no reading of another law. command names
// the command line that runs a law; a tool refuses a law it cannot run and points there.

export const DEFAULT_LAW = 'reciprocal_seam';

// The law of the site. DEFAULT_LAW is the command-line default of the archived readers. The
// pages of every other law are an archive: they keep their addresses, carry noindex and one
// line that leads here, and no page of the current law links them.
export const CURRENT_LAW = 'reciprocal_seam_v5';
// Where a visitor lands: the root address and the masthead brand open this view.
export const LANDING = Object.freeze({law: CURRENT_LAW, page: 'index.html', query: '?mode=world'});

// Each kind of data a page can show. A law lists the kinds it has.
export const DATASETS = Object.freeze({
  replays: 'replays for the player',
  spheres: 'runs on complete smaller spheres',
  slice: 'records of the Level 202 slice',
  catalogue: 'excitation catalogue of the Level 202 slice',
  particles: 'Standard Model candidates',
  instruments: 'kernel for the browser instruments',
  journal: 'experiment journal',
  evidence: 'evidence catalogue',
});

// The data each page shows. A page missing here needs no law-specific data.
export const PAGES = Object.freeze({
  '': 'replays', 'index.html': 'replays', 'archived-player.html': 'replays',
  'spheres.html': 'spheres',
  'native-inspection.html': 'slice', 'slices.html': 'slice', 'face-defect.html': 'slice', 'observer-records.html': 'slice',
  'catalogue.html': 'catalogue',
  'standard-model.html': 'particles', 'particle-guide.html': 'particles', 'particles-leptons.html': 'particles',
  'particles-quarks.html': 'particles', 'particles-bosons.html': 'particles', 'reciprocal-seam-particle-catalogue.html': 'particles',
  'instruments.html': 'instruments', 'propagation.html': 'instruments', 'ensembles.html': 'instruments',
  'journal.html': 'journal',
  'help.html': 'evidence',
  'evidence.html': 'evidence',
});

export const LAWS = Object.freeze([
  Object.freeze({
    id: 'reciprocal_seam',
    title: 'Reciprocal Seam v3',
    label: 'Archived experiments (v3)',
    version: 'v3',
    status: 'archived',
    summary: 'The law of the electric-seam release, with its replays, catalogue and particle candidates.',
    rer: Object.freeze({
      name: 'reciprocal_seam',
      role: 'main',
      source: 'model/candidate_laws/reciprocal_seam/',
      pin: '161baf823dbdb809627b254cf5c2020964460dc2',
    }),
    release: '20261203-electric-seams-v1',
    campaign: null,
    kernel: 'engine/lss.wasm',
    datasets: Object.freeze(Object.keys(DATASETS)),
    command: 'the readers in tools/ and target/release/lss',
  }),
  Object.freeze({
    id: 'reciprocal_seam_v4',
    title: 'Reciprocal Seam v4',
    label: 'Archived experiments (v4)',
    version: 'v4',
    status: 'archived',
    summary: 'The v3 repair with a coherent exchange between settled neighbours.',
    rer: Object.freeze({
      name: 'reciprocal_seam_v4',
      role: 'experimental',
      source: 'model/candidate_laws/reciprocal_seam_v4/',
      pin: 'e6fc51467d67b4af51a95116e3d1652b271af96c',
    }),
    // The v4 campaign shares the primary settlement of this release; the prepared releases
    // after it run the v4 exchange.
    release: '20261203-electric-seams-v1',
    campaign: '20261213-v4-r13952-01',
    // The browser kernel of the prepared releases, relative to docs/LSS/.
    kernel: 'v4-player-kernel.js',
    datasets: Object.freeze(['replays', 'spheres', 'slice', 'catalogue', 'particles', 'journal', 'evidence']),
    command: 'node tools/v4.mjs',
  }),
  Object.freeze({
    id: 'reciprocal_seam_v5',
    title: 'The reciprocal seam law',
    label: 'The reciprocal seam law',
    version: 'v5',
    status: 'current',
    summary: 'A full cell that meets an empty neighbour ends with one unit each. Two neighbours that differ by one unit let a fair record in their seam decide who holds it.',
    rer: Object.freeze({
      name: 'reciprocal_seam_v5',
      role: 'experimental',
      source: 'model/candidate_laws/reciprocal_seam_v5/',
      pin: 'd12df9b21a8ae3a76217a7d9336cfb73547bc762',
    }),
    release: '20261216-recorded-seam-v5',
    campaign: '20261216-v5-r13952-02',
    kernel: 'v5-kernel.js',
    datasets: Object.freeze(['replays', 'spheres', 'slice', 'catalogue', 'instruments', 'journal', 'evidence']),
    command: 'node tools/v5.mjs',
  }),
]);

// The sections of the masthead, in order. Each law shows the sections it has pages for.
export const SECTIONS = Object.freeze([
  Object.freeze({id: 'replays', label: 'Player', page: 'index.html', help: 'Watch the native screen and the central observer’s readings on the same replay.'}),
  Object.freeze({id: 'catalogue', label: 'Excitations', page: 'catalogue.html', help: 'Start with a measured signal and inspect compatible preparations, free responses or repair footprints.'}),
  Object.freeze({id: 'particles', label: 'Particles', page: 'standard-model.html', help: 'Compare current candidates for the Standard Model particles and inspect the evidence for each.'}),
  Object.freeze({id: 'instruments', label: 'Instruments', page: 'instruments.html', help: 'Run the work meter, inspect observer records or apply a local seam comparison.'}),
  Object.freeze({id: 'journal', label: 'Journal', page: 'journal.html', help: 'Read what each experiment measured, which preparation was used, and where its records are stored.'}),
  Object.freeze({id: 'evidence', label: 'Evidence', page: 'evidence.html', help: 'Open executable evidence, export instructions, immutable sources and independent finite checks.'}),
]);

// The masthead section each page belongs to. A page missing here highlights none.
export const PAGE_SECTION = Object.freeze({
  'index.html': 'replays',
  'catalogue.html': 'catalogue', 'face-defect.html': 'catalogue', 'observer-records.html': 'catalogue',
  'standard-model.html': 'particles', 'particle-guide.html': 'particles', 'particles-leptons.html': 'particles',
  'particles-quarks.html': 'particles', 'particles-bosons.html': 'particles', 'reciprocal-seam-particle-catalogue.html': 'particles',
  'instruments.html': 'instruments', 'native-inspection.html': 'instruments', 'slices.html': 'instruments',
  'propagation.html': 'instruments', 'ensembles.html': 'instruments',
  'journal.html': 'journal',
  'evidence.html': 'evidence',
});

// Where each law's pages live on the site. Each law has a folder of pages, and the archived
// default law owns the top-level pages. A page shows records of its own law only. `pages`
// gives each page's title; a page shows the data that PAGES names for its file name.
// `player` names the file of a player that is not the index of its folder: the root address
// is the entry of the site, which tools/site-pages.mjs writes from this register.
export const SITE = Object.freeze({
  reciprocal_seam: Object.freeze({
    folder: '',
    sections: Object.freeze(SECTIONS.map(section => section.id)),
    pages: null,
    player: 'archived-player.html',
    // The parameters that name a replay of this law's player, and those that aim its camera.
    replays: Object.freeze(['experiment', 'setup']),
    camera: Object.freeze(['station', 'source', 'row', 'partner', 'id', 'board', 'run', 'dataBase']),
  }),
  reciprocal_seam_v4: Object.freeze({
    folder: 'v4/',
    replays: Object.freeze(['home', 'sourceRow', 'replay']),
    sections: Object.freeze(SECTIONS.map(section => section.id)),
    pages: Object.freeze({
      'index.html': 'Player',
      'spheres.html': 'Complete spheres',
      'native-inspection.html': 'Substrate inspection',
      'slices.html': '3D slice builder',
      'face-defect.html': 'Face defect replay',
      'observer-records.html': 'Observer records',
      'catalogue.html': 'Excitations',
      'standard-model.html': 'Standard Model candidates',
      'particle-guide.html': 'Particle guide',
      'particles-leptons.html': 'Leptons',
      'particles-quarks.html': 'Quarks',
      'particles-bosons.html': 'Bosons',
      'reciprocal-seam-particle-catalogue.html': 'Detailed excitation catalogue',
      'instruments.html': 'Instruments',
      'propagation.html': 'Moving defect',
      'ensembles.html': 'Gas and plasma',
      'journal.html': 'Journal',
      'help.html': 'Manual',
      'evidence.html': 'Evidence',
    }),
  }),
  reciprocal_seam_v5: Object.freeze({
    folder: 'v5/',
    replays: Object.freeze(['pass', 'contact', 'mode']),
    sections: Object.freeze(SECTIONS.map(section => section.id)),
    help: Object.freeze({
      replays: 'Open Holographic world, the world observers reconstruct from their records, or run the repair rule on the native screen.',
      catalogue: 'Find a paired load report and its measured transfer in the Level 202 sample.',
      particles: 'Compare the Level 202 field readings with Standard Model targets.',
      instruments: 'Compare the sharp outcomes at one contact, run two sphere shots or compare two home journals.',
    }),
    pages: Object.freeze({
      'index.html': 'Holographic world',
      'spheres.html': 'Complete spheres',
      'slices.html': 'Compare two journals',
      'native-inspection.html': 'Inspect a native observer',
      'observer-records.html': 'Observer 0',
      'catalogue.html': 'Excitations',
      'standard-model.html': 'Standard Model candidates',
      'particles-leptons.html': 'Leptons',
      'particles-quarks.html': 'Quarks',
      'particles-bosons.html': 'Bosons',
      'instruments.html': 'Contact instrument',
      'propagation.html': 'Prepared release',
      'journal.html': 'Journal',
      'help.html': 'Manual',
      'evidence.html': 'Evidence',
    }),
    banner: 'Native observers run one fixed repair rule, the reciprocal seam law. From their records on the screen, each observer reconstructs a growing ball of space, and together they share one spacetime with gravity.',
  }),
});

// Short names a link may use for a law.
export const LAW_ALIASES = Object.freeze({v3: 'reciprocal_seam', v4: 'reciprocal_seam_v4', v5: 'reciprocal_seam_v5'});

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
  return id == null || id === '' ? lawById(DEFAULT_LAW) : lawById(LAW_ALIASES[id] ?? id);
}

// The file names of the pages a law serves.
export function lawPages(law) {
  const pages = SITE[law.id].pages;
  return pages ? Object.keys(pages) : Object.keys(PAGES).filter(page => page !== '' && page !== SITE[law.id].player);
}

// The file of a page of `law` in its folder. The player of a law is its index.html, except
// where the register names another file.
export function pageFile(law, page) {
  return page === 'index.html' ? SITE[law.id].player ?? page : page;
}

// The page of `law` that stands for `page` of another law: the same file name when the
// law has it, else the law's player.
export function counterpart(page, law) {
  const name = page || 'index.html';
  return lawPages(law).includes(name) ? name : 'index.html';
}

// A relative link from a page of law `from` to the page `page` of law `to`. The player
// of a law is its folder, or the file that the register names for it.
export function pageHref(from, to, page) {
  const up = SITE[from.id].folder ? '../' : '';
  const file = pageFile(to, page);
  return ((from === to ? '' : up + SITE[to.id].folder) + (file === 'index.html' ? '' : file)) || './';
}

// A relative link from a page of law `from`, or from the root address when `from` is null,
// to the landing.
export function landingHref(from) {
  return (from ? pageHref(from, lawById(LANDING.law), LANDING.page) : SITE[LANDING.law].folder) + LANDING.query;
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
