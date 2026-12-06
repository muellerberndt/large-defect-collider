import {mountHeader} from './LSS/player-shell.js';
import {discoveryRun, defaultCut} from './LSS/discovery-source.js';

mountHeader('Particles');
for (const link of document.querySelectorAll('tbody a[href^="particles-"]')) {
  const target = new URL(link.href);
  target.search = location.search;
  link.href = target.href;
}
if (discoveryRun !== defaultCut) {
  document.querySelector('caption').textContent += ' · family links open the selected cut';
}
const evidencePages = {
  'footprint-identity': 'leptons', 'strict-birth': 'leptons',
  'matched-weak': 'leptons', 'quark-winding': 'quarks',
  'native-pair-colour': 'quarks',
};
const family = evidencePages[location.hash.slice(1)];
if (family) location.replace('particles-' + family + '.html' + location.search + location.hash);
