// The behaviour of the particle table and the particle guide, shared by every law. The
// markup is static (docs/standard-model.html and docs/particle-guide.html for v3, the
// frames of docs/LSS/v4-particle-layout.js for v4); these functions only filter, sort,
// follow links and switch guide panels.

const norm = (s) =>
  s
    .toLowerCase()
    .normalize('NFKC')
    .replaceAll('−', '-')
    .replaceAll('colour', 'color')
    .replace(/[‐–-](?=[a-z])/g, '')
    .trim();

// The Standard Model table: #guess-table with one tbody.map-entry per particle, the
// family buttons in #map-filters, #map-search, #map-sort, #map-count and #map-empty.
// legacy maps old fragment ids to a family page.
export function enhanceMap({legacy = {}} = {}) {
  const find = (selector) => document.querySelector(selector);
  const table = find('#guess-table');
  const rows = Array.from(table.tBodies);
  const tabs = Array.from(document.querySelectorAll('#map-filters button'));
  const query = find('#map-search'),
    sort = find('#map-sort');
  const familyNames = tabs.map((b) => b.firstChild.nodeValue.trim());
  const total = rows.length;
  const order = [...rows];
  const lookup = new Map(
    rows.map((r) => {
      const s = r.querySelector('.symbol').textContent;
      const key = (r.querySelector('.overbar') ? 'anti' : '') + s;
      const words = [r.dataset.name, r.id, r.dataset.family, key, r.querySelector('.map-reading').textContent, r.dataset.terms];
      return [r, {symbol: norm(key), words: norm(words.join(' '))}];
    }),
  );
  let current = 0;
  function filters() {
    const text = norm(query.value);
    const symbol = rows.some((r) => lookup.get(r).symbol === text);
    const byName = !symbol && !!text && rows.some((r) => norm(r.dataset.name).includes(text) || norm(r.id) === text);
    let count = 0;
    for (const row of rows) {
      const {words, symbol: key} = lookup.get(row);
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
    find('#map-count').textContent = count === total ? total + ' entries' : count + ' of ' + total + ' entries';
    find('#map-empty').hidden = count !== 0;
  }
  function follow() {
    const id = location.hash.slice(1);
    if (Object.hasOwn(legacy, id)) {
      location.replace('particles-' + legacy[id] + '.html' + location.search + location.hash);
      return;
    }
    const item = id && document.getElementById(id);
    for (let el = item; el; el = el.parentElement) if (el.tagName === 'DETAILS') el.open = true;
    const row = item?.closest?.('tbody.map-entry');
    if (row?.hidden) {
      current = 0;
      query.value = '';
      filters();
    }
    rows.forEach((r) => r.classList.toggle('shown', r === row));
    if (row) row.scrollIntoView({block: 'start'});
  }
  table.addEventListener('click', (e) => {
    if (e.target.closest('a') || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || getSelection().toString()) return;
    e.target.closest('.overview')?.querySelector('.open-entry').click();
  });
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
    const items = [...order];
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
}

// The particle guide: one article.group-guide per group and the links of #chapters.
// title(heading) names the browser tab for the group shown.
export function enhanceGuide({title = (h) => h + ' · Particle guide · Large Defect Collider'} = {}) {
  const chapters = document.querySelector('#chapters');
  const small = matchMedia('(max-width: 830px)');
  const guides = Array.from(document.querySelectorAll('.group-guide'));
  for (const link of document.querySelectorAll('a[href^="particles-"], a[href^="standard-model.html"]'))
    link.search = location.search;
  function show() {
    const id = location.hash.slice(1);
    const current =
      guides.find((panel) => panel.id === id) ||
      guides.find((panel) => panel.dataset.members?.split(' ').includes(id)) ||
      guides[0];
    guides.forEach((panel) => (panel.hidden = panel !== current));
    for (const a of chapters.querySelectorAll('a')) {
      if (a.hash.slice(1) === current.id) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    chapters.open = !small.matches;
    const heading = current.querySelector('h2');
    document.title = title(heading.textContent);
    heading.focus({preventScroll: true});
    window.scrollTo(0, 0);
  }
  small.addEventListener('change', () => (chapters.open = !small.matches));
  addEventListener('hashchange', show);
  show();
}

// A family page: rows of .candidate-table filtered by #candidate-search, and links to a
// collapsed experiment that open it. Returns render() for callers that change rows later.
export function enhanceFamily() {
  const search = document.getElementById('candidate-search');
  const filters = [...document.querySelectorAll('#family-filter button')];
  const rows = [...document.querySelectorAll('.candidate-table tbody tr')];
  const table = document.getElementById('candidate-results');
  const count = document.getElementById('candidate-count');
  const empty = document.getElementById('candidate-empty');
  let family = 'all';
  function render() {
    const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    let targets = 0,
      matches = 0;
    for (const row of rows) {
      const searchable = [row.textContent, row.dataset.aliases, row.dataset.family].join(' ').toLowerCase();
      row.hidden = (family !== 'all' && row.dataset.family !== family) || !terms.every((term) => searchable.includes(term));
      if (!row.hidden) {
        targets += Number(row.dataset.targets);
        matches++;
      }
    }
    for (const button of filters) button.setAttribute('aria-pressed', String(button.dataset.family === family));
    table.hidden = !matches;
    empty.hidden = !!matches;
    count.textContent = matches ? targets + ' targets in ' + matches + ' candidate rows' : '';
  }
  function revealTarget() {
    const id = decodeURIComponent(location.hash.slice(1));
    const target = id && document.getElementById(id);
    if (!target) return;
    for (let node = target; node; node = node.parentElement) if (node.tagName === 'DETAILS') node.open = true;
    target.scrollIntoView({block: 'start'});
  }
  addEventListener('hashchange', revealTarget);
  revealTarget();
  for (const button of filters)
    button.addEventListener('click', () => {
      family = button.dataset.family;
      render();
    });
  search.addEventListener('input', render);
  addEventListener('hashchange', () => {
    const row = rows.find((item) => '#' + item.id === location.hash);
    if (row?.hidden) {
      family = 'all';
      search.value = '';
      render();
      row.scrollIntoView();
    }
  });
  render();
  return render;
}
