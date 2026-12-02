import {localLink,mountHeader} from './player-shell.js';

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
