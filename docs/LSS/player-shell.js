import {dataDirectory} from './asset-directory.js';
import {mountHelp} from './player-help.js';
import {currentLaw,lawHasPage} from './law-context.js';
export {currentLaw,lawHasPage};

const params = new URLSearchParams(location.search);
export const assetBase = dataDirectory(params.get('dataBase'));
if (!assetBase.pathname.endsWith('/')) assetBase.pathname += '/';

export function localLink(page, values = {}) {
  const url = new URL(page, location.href);
  for (const [key, value] of Object.entries(values)) if (value != null) url.searchParams.set(key, value);
  if (params.has('dataBase')) url.searchParams.set('dataBase', assetBase.href);
  if (params.has('law') && !url.searchParams.has('law')) url.searchParams.set('law', params.get('law'));
  if (!url.searchParams.has('run') && /^level202-r[1-9]\d*$/.test(params.get('run')) && /(?:catalogue|standard-model|face-defect|native-inspection|slices)\.html$/.test(url.pathname)) url.searchParams.set('run',params.get('run'));
  return url.href;
}

export function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}
export function mountHeader(current) {
  const nav = document.querySelector('.mast nav');
  for (const [label, path, help] of [
    ['Player','./','Watch the native screen and the central observer’s readings on the same replay.'],
    ['Excitations','catalogue.html','Start with a measured signal and inspect compatible preparations, free responses or repair footprints.'],
    ['Particles','standard-model.html','Compare current candidates for the Standard Model particles and inspect the evidence for each.'],
    ['Instruments','instruments.html','Run the work meter, inspect observer records or apply a local seam comparison.'],
    ['Journal','journal.html','Read what each experiment measured, which preparation was used, and where its records are stored.'],
    ['Evidence','evidence.html','Open executable evidence, export instructions, immutable sources and independent finite checks.'],
  ]) {
    const a = element('a', label);
    a.href = localLink(path);
    a.dataset.help=help;
    if (label === current) a.setAttribute('aria-current','page');
    nav.append(a);
  }
  document.querySelector('.brand').href = localLink('./');
  mountHelp();
}
export function level(board) {
  return {L202:'Level 202', L13:'Level 13', L2:'Level 2', l202:'Level 202', l13:'Level 13', l2:'Level 2'}[board] || board;
}
export function replayLink(id) { return localLink('./', {experiment:id}); }
export function scientificLink(experiment) {
  const dest = new URL(experiment.href || './', location.href);
  if (dest.pathname === new URL('./', location.href).pathname || dest.pathname === new URL('index.html', location.href).pathname)
    dest.pathname = new URL('native-inspection.html', location.href).pathname;
  return localLink(dest);
}
export function searchMatches(exp, q) {
  const corpus = [exp.title,exp.id,exp.group,exp.category,exp.scope,exp.board,level(exp.board),exp.summary].join(' ').toLowerCase();
  return q.toLowerCase().trim().split(/\s+/).every(part=>corpus.includes(part));
}
