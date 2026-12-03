import {element,level,localLink,mountHeader} from './LSS/player-shell.js';

mountHeader('Particles');

const search = document.getElementById('candidate-search');
const filters = Array.from(document.querySelectorAll('#family-filter button'));
const rows = Array.from(document.querySelectorAll('.candidate-table tbody tr'));
const count = document.getElementById('candidate-count');
const table = document.getElementById('candidate-results');
const empty = document.getElementById('candidate-empty');
let family = 'all';

function render() {
  const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  let targets = 0;
  let comparisons = 0;
  for (const row of rows) {
    const text = [row.textContent, row.dataset.aliases, row.dataset.family].join(' ').toLowerCase();
    row.hidden = (family !== 'all' && row.dataset.family !== family) ||
      !terms.every(term => text.includes(term));
    if (!row.hidden) {
      targets += Number(row.dataset.targets);
      comparisons++;
    }
  }
  for (const button of filters) button.setAttribute('aria-pressed', String(button.dataset.family === family));
  table.hidden = comparisons === 0;
  empty.hidden = comparisons !== 0;
  count.textContent = comparisons ? targets + ' targets in ' + comparisons + ' candidate rows' : '';
}

const catalogueSources = {
  'https://floatingpragma.ai/experiments/reciprocal-seam-row-2.html#native-energy': 'https://github.com/muellerberndt/experiments/blob/2186e942cc1e18f4b2638700732638d61b007f31/reciprocal-seam-row-2.html#L85',
  'journal.html#quark-spectroscopy': 'https://github.com/muellerberndt/large-defect-collider/blob/65227738cf94125d9d795f996941efe260d80925/docs/journal.html#L128',
  'journal.html#electron-source-records': 'https://github.com/muellerberndt/large-defect-collider/blob/65227738cf94125d9d795f996941efe260d80925/docs/journal.html#L174',
  'journal.html#opposite-charge-transport': 'https://github.com/muellerberndt/large-defect-collider/blob/65227738cf94125d9d795f996941efe260d80925/docs/journal.html#L188',
  'journal.html#colour-resonance-gate': 'LSS/data/colour-resonance-gate.json',
  'journal.html#colour-link-custody': 'LSS/data/colour-link-custody.json',
  'journal.html#colour-singlet-scattering': 'LSS/data/colour-singlet-scattering.json',
  './?experiment=pair-gated-emission': 'https://github.com/muellerberndt/large-defect-collider/blob/65227738cf94125d9d795f996941efe260d80925/docs/LSS/player-experiments.js#L429',
};

const privateReceipts = new Set([
  'LSS/data/colour-resonance-gate.json', 'LSS/data/colour-link-custody.json',
  'LSS/data/colour-singlet-scattering.json', 'LSS/data/transported-tag-exchange-panel.json',
  'LSS/data/collar-exchange-echo.json', 'LSS/data/receiving-mark-gate.json',
]);

function studyLink(label, href) {
  const link = element('a', label);
  let source = catalogueSources[href] || href;
  if (privateReceipts.has(source)) {
    const citation = element('span', label+' (archived receipt)');
    citation.title = 'The original dated receipt is retained in the private research archive.';
    return citation;
  }
  if (source.startsWith('LSS/data/')) {
    source = 'https://github.com/muellerberndt/large-defect-collider/blob/65227738cf94125d9d795f996941efe260d80925/docs/'+source;
  }
  link.href = /^https?:/.test(source) ? source : localLink(source);
  return link;
}

const originalFootprintLines = {
  7796: 53,
  11631: 139,
  18110: 65,
  61464: 151,
  128787: 163,
  1268796: 175,
  1719147: 77,
  4290795087: 187,
  4290827250: 89,
  4290841757: 101,
  4293383343: 113,
  4293609368: 199,
  4391485517: 125,
  4645980392: 211,
  4648674870: 223,
  4826270652: 235,
};

function footprintLink(label, board, footprint) {
  const link = element('a', label);
  link.href = 'https://github.com/muellerberndt/large-defect-collider/blob/65227738cf94125d9d795f996941efe260d80925/docs/data/top-candidates.json#L'+originalFootprintLines[footprint];
  return link;
}

function showStudy(row, study, alternatives) {
  const candidate = row.cells[1], tests = row.cells[2];
  const links = element('div', null, 'candidate-evidence');
  if (study.archive) {
    const {board, footprint} = study.archive;
    const anchor = study.status.startsWith('Archived') ? 'Catalogue footprint ' : 'Prepared on footprint ';
    links.append(footprintLink(anchor + footprint, board, footprint));
  }
  for (const source of study.sources) links.append(studyLink(source.label, source.href));
  candidate.replaceChildren(
    element('span', study.status, 'candidate-standing'),
    element('strong', study.choice + '.'),
    document.createTextNode(' ' + study.reason),
    links,
  );
  const controls = element('details', null, 'candidate-comparison');
  controls.append(element('summary', 'Controls and alternatives'), element('p', study.control));
  if (alternatives?.length) {
    const other = element('div', null, 'candidate-evidence');
    for (const {board, footprint} of alternatives) {
      if (footprint !== study.archive.footprint) {
        other.append(footprintLink(level(board) + ' · ' + footprint, board, footprint));
      }
    }
    controls.append(other);
  }
  tests.replaceChildren(element('p', study.discriminator), controls);
}

async function loadStudies() {
  const response = await fetch(new URL('./data/top-candidates.json', import.meta.url));
  if (!response.ok) throw Error('Catalogue audit unavailable');
  const {studies, retained_branch_tags: tags} = await response.json();
  if (rows.some(row => !studies[row.id])) throw Error('Candidate rows differ from the catalogue audit');
  for (const row of rows) {
    const alternatives = row.id === 'charged-leptons' ? tags.lower : row.id === 'neutrinos' ? tags.upper : null;
    showStudy(row, studies[row.id], alternatives?.filter(tag => tag.board === 'l202'));
  }
  render();
}

for (const button of filters) {
  button.addEventListener('click', () => {
    family = button.dataset.family;
    render();
  });
}
search.addEventListener('input', render);

addEventListener('hashchange', () => {
  const row = rows.find(item => '#' + item.id === location.hash);
  if (row?.hidden) {
    search.value = '';
    family = 'all';
    render();
    row.scrollIntoView();
  }
});
render();
loadStudies().catch(() => {
  const notice = element('p', 'The detailed catalogue audit could not be loaded.', 'candidate-status');
  table.before(notice);
});
