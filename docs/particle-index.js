import { mountHeader } from './LSS/player-shell.js';
import { discoveryRun, defaultCut } from './LSS/discovery-source.js';

// Published links also use //standard-model.html. Keep relative links on the canonical path.
if (location.pathname.startsWith('//')) {
  const canonical = new URL(location.href);
  canonical.pathname = '/' + location.pathname.replace(/^\/+/, '');
  history.replaceState(null, '', canonical);
}
mountHeader('Particles');
const find = (selector) => document.querySelector(selector);
const table = find('#guess-table');
const rows = Array.from(table.tBodies);
const tabs = Array.from(document.querySelectorAll('#map-filters button'));
const query = find('#map-search'),
  sort = find('#map-sort');
const familyNames = tabs.map((b) => b.firstChild.nodeValue.trim());
const legacy = {
  'footprint-identity': 'leptons',
  'strict-birth': 'leptons',
  'matched-weak': 'leptons',
  'quark-winding': 'quarks',
  'native-pair-colour': 'quarks',
};
if (discoveryRun !== defaultCut) {
  const context = find('.cut-context');
  context.textContent =
    'Family pages open the selected cut. Each reading below retains its original experiment and cut.';
  context.hidden = false;
}
for (const a of document.querySelectorAll('#particle-map a[href^="particles-"]')) {
  const target = new URL(a.href);
  target.search = location.search;
  a.href = target.href;
}
const norm = (s) =>
  s
    .toLowerCase()
    .normalize('NFKC')
    .replaceAll('−', '-')
    .replaceAll('colour', 'color')
    .replace(/[‐–-](?=[a-z])/g, '')
    .trim();
const lookup = new Map(
  rows.map((r) => {
    const s = r.querySelector('.symbol').textContent;
    const key = (r.querySelector('.overbar') ? 'anti' : '') + s;
    const words = [
      r.dataset.name,
      r.id,
      r.dataset.family,
      key,
      r.querySelector('.map-reading').textContent,
      r.querySelector('.test').textContent,
      r.querySelector('.case > div').textContent,
      r.querySelector('.case > div + div').textContent,
      r.querySelector('.case nav').textContent,
    ];
    return [r, { symbol: norm(key), words: norm(words.join(' ')) }];
  }),
);
let current = 0,
  open;
function filters() {
  const text = norm(query.value);
  const symbol = rows.some((r) => lookup.get(r).symbol === text);
  const byName =
    !symbol && !!text && rows.some((r) => norm(r.dataset.name).includes(text) || norm(r.id) === text);
  let count = 0;
  for (const row of rows) {
    const { words, symbol: key } = lookup.get(row);
    const keep =
      (current === 0 || row.dataset.family === familyNames[current]) &&
      (symbol
        ? key === text
        : byName
          ? norm(row.dataset.name).includes(text) || norm(row.id) === text
          : text.split(/\s+/).every((k) => words.includes(k)));
    row.hidden = !keep;
    count += Number(keep);
  }
  tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(current === i)));
  find('#map-count').textContent = count === rows.length ? '30 entries' : count + ' of 30 entries';
  find('#map-empty').hidden = count !== 0;
  if (open?.hidden) expand(null, true);
}
function expand(row, write = false) {
  if (open) {
    open.classList.remove('shown');
    open.querySelector('.open-entry').setAttribute('aria-expanded', 'false');
  }
  open = row;
  if (row) {
    row.classList.add('shown');
    row.querySelector('.open-entry').setAttribute('aria-expanded', 'true');
  }
  if (write) {
    const url = new URL(location.href);
    url.hash = row?.id || '';
    history.replaceState(null, '', url);
  }
}
function follow() {
  const id = location.hash.slice(1);
  if (Object.hasOwn(legacy, id)) {
    location.replace('particles-' + legacy[id] + '.html' + location.search + location.hash);
    return;
  }
  const item = document.getElementById(id);
  if (item?.tagName === 'DETAILS') item.open = true;
  const row = item?.closest('tbody.map-entry');
  if (row?.hidden) {
    current = 0;
    query.value = '';
    filters();
  }
  expand(row || null);
  if (row) row.scrollIntoView({ block: 'start' });
}
for (const row of rows) {
  row.querySelector('.open-entry').setAttribute('aria-expanded', 'false');
  row.querySelector('.overview').addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    expand(row === open ? null : row, true);
    if (row.getBoundingClientRect().top < 0 || row.getBoundingClientRect().bottom > innerHeight)
      row.scrollIntoView({ block: 'start' });
  });
  row.querySelector('.close-entry').addEventListener('click', (e) => {
    e.preventDefault();
    expand(null, true);
    row.querySelector('.open-entry').focus();
  });
}
tabs.forEach(
  (b, i) =>
    (b.onclick = () => {
      current = i;
      filters();
    }),
);
query.addEventListener('input', filters);
find('#map-empty button').onclick = () => {
  current = 0;
  query.value = '';
  filters();
  query.focus();
};
sort.onchange = () => {
  const items = [...rows];
  if (sort.value === 'name') items.sort((a, b) => a.dataset.name.localeCompare(b.dataset.name, 'en'));
  if (sort.value === 'family')
    items.sort((a, b) => familyNames.indexOf(a.dataset.family) - familyNames.indexOf(b.dataset.family));
  table.append(...items);
};
table.classList.add('enhanced');
find('.map-tools').hidden = false;
addEventListener('hashchange', follow);
filters();
follow();
