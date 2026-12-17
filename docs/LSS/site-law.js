// The shell of a page in a law's own folder, such as /v4/. The masthead and the bar
// are already in the page. The shell mounts the law's view of the page's section into
// <main id="law-main">.
//
// Integration point: the view module of a law exports
//   mount(root, {section, page})
// with section the data the page shows, as PAGES in laws.js names it ('replays',
// 'spheres', 'slice', 'catalogue', 'particles', 'instruments', 'journal' or 'evidence'),
// and page the file name, such as 'particles-leptons.html'. The page already holds the
// static frame of its layout; the view fills it in. The view renders no global nav.
import {mountHelp} from './player-help.js';
import {landingHref, lawById, resolveLaw} from './laws.js';

const VIEWS = {
  reciprocal_seam_v4: () => import('./v4-views.js'),
  reciprocal_seam_v5: () => import('./v5-views.js'),
};

const root = document.getElementById('law-main');
const {law, section, page} = root.dataset;

function node(tag, text, attrs = {}) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
}

// A view that fails keeps the static frame and says which records are missing.
function failed(error) {
  console.error(error);
  const notice = node('p', 'Some records of this page could not be loaded. Reload the page, or open the archive and its downloads directly. ', {role: 'alert', class: 'feedback law-failed'});
  const {version} = lawById(law);
  notice.append(node('a', 'Open the archive', {href: 'https://floatingpragma.ai/experiments/lss202-data.html?law=' + version}));
  if (root.querySelector('.law-loading') || !root.firstElementChild) root.replaceChildren(node('h1', 'This view did not load'), notice);
  else root.prepend(notice);
}

document.documentElement.removeAttribute('data-law-pending');
mountHelp();
try {
  const requested = new URLSearchParams(location.search).get('law');
  if (requested && !resolveLaw(requested)) {
    const text = node('p', 'This address names no records. ');
    text.append(node('a', 'Open the Large Defect Collider', {href: landingHref(lawById(law))}));
    root.replaceChildren(node('h1', 'Unknown address'), text);
  } else {
    const {mount} = await VIEWS[law]();
    await mount(root, {section, page});
  }
} catch (error) {
  failed(error);
} finally {
  root.removeAttribute('aria-busy');
}
