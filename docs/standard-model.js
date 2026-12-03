import {element,level,localLink,mountHeader} from './LSS/player-shell.js';

mountHeader('Particles');

const search = document.getElementById('candidate-search');
const filters = Array.from(document.querySelectorAll('#family-filter button'));
const rows = Array.from(document.querySelectorAll('.candidate-table tbody tr'));
const count = document.getElementById('candidate-count');
const table = document.getElementById('candidate-results');
const empty = document.getElementById('candidate-empty');
let family = 'all';

for (const link of document.querySelectorAll('[data-catalogue]')) {
  link.href = localLink(link.getAttribute('href'));
}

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

function studyLink(label, href) {
  const link = element('a', label);
  link.href = localLink(href);
  return link;
}

function footprintLink(label, board, footprint) {
  const link = element('a', label);
  link.href = localLink('catalogue.html', {board, id:footprint});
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
