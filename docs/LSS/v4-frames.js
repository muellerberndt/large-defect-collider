// The static frames of the v4 pages, in the layout of the matching v3 page. The page
// generator (tools/site-pages.mjs) writes a frame into its page so that the first paint
// already shows the layout, and the view module fills it in. Only the generator imports
// this module.
import {playerLayout} from './v4-player-layout.js';
import {catalogueLayout} from './v4-catalogue-layout.js';
import {familyLayout, guideLayout, mapLayout, sourcesLayout} from './v4-particle-layout.js';
import {reports} from './v4-report-layout.js';
import {manual} from './manual.js';

// body adds classes to <body>; layout replaces the ledger or player class of <main>.
const frame = (html, css, className = '', {body = '', layout = null} = {}) =>
  Object.freeze({html, css: Object.freeze(css), className, body, layout});
const particles = ['standard-model.css', 'particle-index.css', 'LSS/v4-particle-pages.css', 'LSS/reading-folds.css'];
const report = ['LSS/v4-report-pages.css', 'LSS/reading-folds.css'];
const lab = ['atlas-theme.css', 'LSS/screen-lab.css', 'LSS/v4-report-pages.css'];
const bench = {body: 'atlas-page lab-page', layout: ''};

// page → {html, css, className, body, layout}: the markup inside <main id="law-main">, the
// style sheets the frame needs at first paint (paths below docs/) and classes for <main>
// and <body>. The benches take the atlas layout of the v3 benches.
export const frames = Object.freeze({
  'help.html': frame(manual, ['LSS/manual.css'], 'manual', {layout: ''}),
  'index.html': frame(playerLayout, ['LSS/v4-player.css']),
  'catalogue.html': frame(catalogueLayout, ['LSS/reading-index.css', 'LSS/v4-catalogue.css']),
  'standard-model.html': frame(mapLayout(), particles, 'particle-map'),
  'particle-guide.html': frame(guideLayout(), particles, 'particle-guide'),
  'particles-leptons.html': frame(familyLayout('Leptons'), particles, 'candidate-ledger'),
  'particles-quarks.html': frame(familyLayout('Quarks'), particles, 'candidate-ledger'),
  'particles-bosons.html': frame(familyLayout('Bosons'), particles, 'candidate-ledger'),
  'reciprocal-seam-particle-catalogue.html': frame(sourcesLayout(), ['atlas-theme.css', ...particles], 'excitation-catalogue', {body: 'atlas-page', layout: ''}),
  'journal.html': frame(reports['journal.html'](), report),
  'evidence.html': frame(reports['evidence.html'](), report),
  'instruments.html': frame(reports['instruments.html'](), report),
  'spheres.html': frame(reports['spheres.html'](), report, 'sphere-study'),
  'observer-records.html': frame(reports['observer-records.html'](), ['LSS/observer-records.css', ...report], 'records'),
  'face-defect.html': frame(reports['face-defect.html'](), report, 'face-ledger'),
  'slices.html': frame(reports['slices.html'](), lab, 'v4-lab', bench),
  'native-inspection.html': frame(reports['native-inspection.html'](), lab, 'v4-lab', bench),
  'propagation.html': frame(reports['propagation.html'](), lab, 'v4-lab', bench),
  'ensembles.html': frame(reports['ensembles.html'](), lab, 'v4-lab', bench),
});
