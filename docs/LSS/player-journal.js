import {assetBase, element, level, mountHeader, replayLink, searchMatches, scientificLink} from './player-shell.js';
import {experiments} from './player-experiments.js';
import {journalText} from './player-glossary.js';
import {whatToWatch} from './player-replay-help.js';

mountHeader('Journal');

const by = id => document.getElementById(id);
const filter = by('filter');
const pageSize = 12;
const experimentById = new Map(experiments.map(e => [e.id, e]));
const notes = [...document.querySelectorAll('[data-journal-notes]')];
const replayGroups = new Map();
let page = 1;

const playLink = e => e.standalone ? scientificLink(e) : replayLink(e.id);

for (const anchor of document.querySelectorAll('[data-related-replay]')) {
  const episode = experimentById.get(anchor.dataset.relatedReplay);
  if (episode) anchor.href = playLink(episode);
}
by('receipts').href = new URL('collider-run-log.json', assetBase);
by('receipts').dataset.help = 'Download the machine-readable record of the published experiment runs.';
filter.dataset.help = 'Search all pages by a measured quantity, footprint ID, sphere level or other words in an observation.';

const noteItems = notes.flatMap(section => {
  const group = section.querySelector('h2').textContent;
  return [...section.querySelectorAll('article.entry')].map(node => ({
    id: node.id, section, group, node,
    search: {id: node.id, category: group, summary: node.textContent},
  }));
});
for (const e of experiments) {
  const group = e.group === 'herald-replication' ? 'Herald replication' : e.category;
  if (!replayGroups.has(group)) replayGroups.set(group, []);
  replayGroups.get(group).push({id: e.id, group, experiment: e, search: e});
}
const journal = [...noteItems, ...[...replayGroups.values()].flat()];

function link(label, href, help) {
  const a = element('a', label);
  a.href = href;
  a.dataset.help = help;
  return a;
}

function article(e) {
  const entry = element('article', null, 'entry');
  entry.id = e.id;
  const label = element('div');
  const board = element('span', level(e.board), 'technical');
  board.dataset.help = 'The sphere refinement level identifies the native network from which this experiment took its slice.';
  board.tabIndex = 0;
  label.append(board, element('h3', e.title), link('Play replay', playLink(e), whatToWatch(e)));
  const body = element('div'), seen = new Set();
  for (const text of e.observations?.length ? e.observations : [e.summary]) {
    const p = element('p', null, 'observation');
    p.append(journalText(text, seen));
    body.append(p);
  }
  if (e.scope) {
    const scope = element('p', null, 'scope');
    scope.append(journalText(e.scope, seen));
    scope.dataset.help = 'These conditions identify the preparation and instrument to which this observation applies.';
    scope.tabIndex = 0;
    body.append(scope);
  }
  const sources = element('div', null, 'sources');
  if (e.href && !e.standalone) sources.append(link('Original instrument', scientificLink(e), 'Open the original experiment with its preparation settings, detector readings and controls.'));
  for (const [i, file] of (e.standalone ? e.suiteFiles : e.suiteFiles.slice(0, 1)).entries()) {
    sources.append(link(i === 0 ? 'Records' : file, new URL(file, assetBase),
      'Open the registered data file for this experiment.'));
  }
  body.append(sources);
  entry.append(label, body);
  return entry;
}

function pager(nav) {
  const previous = element('button', 'Previous');
  const next = element('button', 'Next');
  const select = element('select');
  previous.type = next.type = 'button';
  select.setAttribute('aria-label', 'Journal page');
  previous.onclick = () => go(page - 1);
  next.onclick = () => go(page + 1);
  select.onchange = () => go(Number(select.value));
  nav.append(previous, select, next);
  return {nav, previous, select, next};
}
const pagers = [...document.querySelectorAll('.journal-pages')].map(pager);

function updateURL(method, hash = '') {
  const url = new URL(location.href);
  const query = filter.value.trim();
  if (query) url.searchParams.set('q', query);
  else url.searchParams.delete('q');
  if (page > 1) url.searchParams.set('page', page);
  else url.searchParams.delete('page');
  url.hash = hash;
  if (url.href !== location.href) history[method](null, '', url);
}

function render(target = '') {
  const targets = item => item.id === target || item.section?.id === target;
  let matching = journal.filter(item => searchMatches(item.search, filter.value));
  if (target && journal.some(targets) && !matching.some(targets)) {
    filter.value = '';
    matching = journal;
  }
  const anchor = target ? matching.findIndex(targets) : -1;
  const pageCount = Math.max(1, Math.ceil(matching.length / pageSize));
  page = anchor >= 0 ? Math.floor(anchor / pageSize) + 1 : Math.min(pageCount, Math.max(1, page));
  const first = (page - 1) * pageSize;
  const visible = matching.slice(first, first + pageSize);
  const display = new Set(visible.map(item => item.id));
  for (const item of noteItems) item.node.hidden = !display.has(item.id);
  for (const section of notes) section.hidden = !section.querySelector('article:not([hidden])');

  const sections = new Map();
  for (const {group, experiment} of visible.filter(item => item.experiment)) {
    if (!sections.has(group)) {
      const replicas = group === 'Herald replication';
      const section = element(replicas ? 'details' : 'section', null, 'group');
      if (replicas) section.open = true;
      section.append(element(replicas ? 'summary' : 'h2', group));
      sections.set(group, section);
    }
    sections.get(group).append(article(experiment));
  }
  by('entries').replaceChildren(...sections.values());
  if (!matching.length) by('entries').append(element('p', 'No matching observations.', 'empty'));

  const replayCount = matching.filter(item => item.experiment).length;
  const noteCount = matching.length - replayCount;
  const totals = replayCount + ' searchable replays · ' + noteCount + (noteCount === 1 ? ' research note' : ' research notes');
  by('count').textContent = matching.length
    ? (first + 1) + '–' + (first + visible.length) + ' of ' + matching.length + ' entries · ' + totals
    : 'No matching entries';
  for (const {nav, previous, select, next} of pagers) {
    nav.hidden = pageCount === 1;
    previous.disabled = page === 1;
    next.disabled = page === pageCount;
    if (select.options.length !== pageCount) {
      select.replaceChildren(...Array.from({length: pageCount}, (_, i) => new Option('Page ' + (i + 1) + ' of ' + pageCount, i + 1)));
    }
    select.value = page;
  }
}

function go(nextPage) {
  page = nextPage;
  render();
  updateURL('pushState');
  by('count').scrollIntoView({block: 'start'});
}

function restore() {
  const params = new URLSearchParams(location.search);
  filter.value = params.get('q') || '';
  const requested = Number(params.get('page'));
  page = Number.isSafeInteger(requested) && requested > 0 ? requested : 1;
  const target = location.hash.slice(1);
  render(target);
  updateURL('replaceState', target);
  if (target) document.getElementById(target)?.scrollIntoView({block: 'start'});
}

function textOf(root, selector) {
  return [...root.querySelectorAll(selector)].map(node => node.textContent.trim());
}

function exportItem(item) {
  const {id, group, experiment: e, node, section} = item;
  if (e) return {
    id, group, type: 'experiment', title: e.title, board: e.board, kind: e.kind,
    scope: e.scope || null, summary: e.summary || null, observations: e.observations || [],
    component: e.component, station: e.offset, parameters: e.params,
    links: {
      replay: playLink(e), instrument: scientificLink(e),
      records: e.suiteFiles.map(file => ({file, url: new URL(file, assetBase).href})),
    },
  };
  return {
    id, group, type: 'note', title: node.querySelector('h3').textContent.trim(),
    contributor: section.dataset.credit || null,
    context: textOf(node, '.technical'),
    observations: textOf(node, '.observation'), scope: textOf(node, '.scope'),
    tables: [...node.querySelectorAll('table')].map(table => ({
      label: table.getAttribute('aria-label'),
      columns: table.tHead ? [...table.tHead.rows].map(row => textOf(row, 'th, td')) : [],
      rows: [...table.tBodies].flatMap(body => [...body.rows].map(row => textOf(row, 'th, td'))),
    })),
    links: [...node.querySelectorAll('a')].map(a => ({label: a.textContent.trim(), url: a.href})),
  };
}

const download = by('journal-download');
download.onclick = () => {
  const data = {
    schema: 'oph.ldc.journal.v1',
    title: 'Experimental journal',
    runRegister: by('receipts').href,
    entries: journal.map(exportItem),
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2) + '\n'], {type: 'application/json'}));
  const anchor = element('a');
  anchor.href = url;
  anchor.download = 'ldc-experimental-journal.json';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
download.disabled = false;

filter.oninput = () => {
  page = 1;
  render();
  updateURL('replaceState');
};
restore();
addEventListener('hashchange', restore);
addEventListener('popstate', restore);
