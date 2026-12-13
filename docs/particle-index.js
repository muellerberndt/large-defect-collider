import { mountHeader } from './LSS/player-shell.js';
import { discoveryRun, defaultCut } from './LSS/discovery-source.js';
import { enhanceMap } from './LSS/particle-map.js';

// Published links also use //standard-model.html. Keep relative links on the canonical path.
if (location.pathname.startsWith('//')) {
  const canonical = new URL(location.href);
  canonical.pathname = '/' + location.pathname.replace(/^\/+/, '');
  history.replaceState(null, '', canonical);
}
mountHeader();
const legacy = {
  'footprint-identity': 'leptons',
  'strict-birth': 'leptons',
  'matched-weak': 'leptons',
  'quark-winding': 'quarks',
  'native-pair-colour': 'quarks',
};
if (discoveryRun !== defaultCut) {
  const context = document.querySelector('.cut-context');
  context.textContent =
    'Family pages open the selected cut. Each reading below retains its original experiment and cut.';
  context.hidden = false;
}
for (const a of document.querySelectorAll('#particle-map a[href^="particle"]')) {
  const target = new URL(a.href);
  target.search = location.search;
  a.href = target.href;
}
enhanceMap({ legacy });
