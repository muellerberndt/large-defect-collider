// catalogue.html opens either on the observer readings or on the footprint index.
// Both page scripts take that choice from here before either of them reads any data.
import {defaultCut} from './discovery-source.js';

// The query parameters of the footprint index. An address with one of them opens the index.
const footprintParams = ['id', 'station', 'class_id', 'shape', 'energy', 'seams', 'q', 'receiver', 'kind',
  'candidate', 'sort', 'order', 'page'];

// The parts of an address hash, each decoded. A malformed part stays as written.
export const hashParts = (hash = location.hash) =>
  hash.slice(1).split('/').map((part) => {
    try {
      return decodeURIComponent(part);
    } catch {
      return part;
    }
  });

// The view an address shows: the key of an observer reading, or 'formations' for the footprint index.
// A hash that names no reading, such as #cut-audit, belongs to the index.
export function catalogueView(url = new URL(location.href)) {
  const key = hashParts(url.hash)[0];
  const readings = [...document.querySelectorAll('#instruments a')].map((a) => a.hash.slice(1));
  if (key) return readings.includes(key) ? key : 'formations';
  const params = url.searchParams;
  return footprintParams.some((k) => params.has(k)) || (params.has('run') && params.get('run') !== defaultCut)
    ? 'formations'
    : 'primary';
}

// Runs `start` once, when the footprint index is first shown. A page without the index starts at once.
export function whenFootprintsShown(start) {
  const section = document.getElementById('formations');
  if (!section || catalogueView() === 'formations') {
    start();
    return;
  }
  const shown = new MutationObserver(() => {
    if (section.hidden) return;
    shown.disconnect();
    start();
  });
  shown.observe(section, { attributes: true, attributeFilter: ['hidden'] });
}
