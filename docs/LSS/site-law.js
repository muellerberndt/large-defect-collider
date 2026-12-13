// The shell of a page in a law's own folder, such as /v4/. The masthead and the banner
// are already in the page. The shell mounts the law's view of the page's section into
// <main id="law-main">.
//
// Integration point: the view module of a law exports
//   mount(root, {section, page})
// with section the data the page shows, as PAGES in laws.js names it ('replays',
// 'spheres', 'slice', 'catalogue', 'particles', 'instruments', 'journal' or 'evidence'),
// and page the file name, such as 'particles-leptons.html'. The view renders no global
// nav. Until a law has a view module, the shell shows its registered reports.
import {mountHelp} from './player-help.js';

const VIEWS = {reciprocal_seam_v4: () => import('./v4-views.js')};
const REPORTS = {reciprocal_seam_v4: () => import('./v4-reports.js')};

const root = document.getElementById('law-main');
const {law, section, page} = root.dataset;

function node(tag, text, attrs = {}) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
}

function failed(error) {
  console.error(error);
  root.replaceChildren(
    node('h1', 'This view did not load'),
    node('p', 'The records of this page could not be shown. Reload the page, or open the archive and its downloads directly.'),
    node('a', 'Open the v4 archive', {href: 'https://floatingpragma.ai/experiments/lss202-data.html?law=v4'}),
  );
}

async function view() {
  try {
    return await VIEWS[law]();
  } catch (error) {
    // No view module yet: show the registered reports of the law.
    console.info('No view module for', law, '; showing its reports.', error);
    const reports = await REPORTS[law]();
    return {mount: (target, {section}) => reports.show(target, section, node, href => new URL(href, location.href).href)};
  }
}

document.documentElement.removeAttribute('data-law-pending');
mountHelp();
try {
  const {mount} = await view();
  await mount(root, {section, page});
} catch (error) {
  failed(error);
} finally {
  root.removeAttribute('aria-busy');
}
