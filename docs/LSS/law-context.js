// The repair law of this visit. ?law=NAME selects it; without one the page shows the
// default law. Every page mounts the law switch in its masthead. A page whose data the
// selected law lacks shows a notice in place of its content and no reading of another law.
import {DATASETS,DEFAULT_LAW,LAWS,PAGES,PROGRAMME,hasDataset,lawById,lawSourceURL,resolveLaw} from './laws.js';

const requested = new URLSearchParams(location.search).get('law');
export const lawName = requested || DEFAULT_LAW;
// Null when the link names no registered law.
export const currentLaw = resolveLaw(requested);

const page = location.pathname.split('/').pop();
export const pageData = PAGES[page] ?? null;
// True when the page can show its content under the selected law.
export const lawHasPage = Boolean(currentLaw) && (pageData == null || hasDataset(currentLaw, pageData));

// The same page and parameters under another law. The default law needs no parameter.
export function lawLink(id, href = location.href) {
  const url = new URL(href, location.href);
  if (id === DEFAULT_LAW) url.searchParams.delete('law');
  else url.searchParams.set('law', id);
  return url.href;
}

// A link to another page of the collider keeps the selected law.
export function carryLaw(href) {
  const url = new URL(href, location.href);
  if (requested && url.origin === location.origin && !url.searchParams.has('law') && /(?:\/|\.html)$/.test(url.pathname))
    url.searchParams.set('law', requested);
  return url.href;
}

const style = `
.law-switch{display:inline-flex;align-items:center;gap:.45rem;margin:0 auto 0 1.1rem;font:.78rem var(--mono,ui-monospace,monospace);color:var(--soft,var(--muted,#96ab9b))}
.law-switch select{font:inherit;color:inherit;background:transparent;border:1px solid var(--line,#263b2c);border-radius:3px;padding:.2rem .35rem;max-width:15rem}
.law-switch select option{background:#0b120e;color:#e1e9e3}
.law-chip{font:600 .7rem var(--mono,ui-monospace,monospace);letter-spacing:.04em;text-transform:uppercase;padding:.12rem .4rem;border:1px solid currentColor;border-radius:3px}
.law-chip[hidden]{display:none}
html[data-law-status=development] .law-switch,html[data-law-status=unknown] .law-switch{color:#f2c66d}
html[data-law-status=development] .law-switch select,html[data-law-status=unknown] .law-switch select{border-color:#f2c66d}
.law-empty{max-width:62rem;margin:2.4rem auto;padding:1.6rem clamp(1rem,3vw,2.4rem);border:1px solid #6b5a2c;border-radius:4px;background:#14110a;color:#e9e3d2;font:1rem/1.55 var(--sans,system-ui,sans-serif)}
.law-empty .law-empty-label{margin:0 0 .5rem;color:#f2c66d;font:.78rem var(--mono,ui-monospace,monospace);letter-spacing:.04em;text-transform:uppercase}
.law-empty h1{margin:0 0 .8rem;font-size:clamp(1.4rem,2.6vw,2.1rem);font-weight:540;letter-spacing:-.03em;line-height:1.15}
.law-empty p,.law-empty ol{margin:.6rem 0;max-width:70ch}
.law-empty a{color:#f2c66d}
[data-law-hidden]{display:none!important}
@media(max-width:700px){.law-switch{margin-left:.6rem}.law-switch select{max-width:9.5rem}}
@media(max-width:480px){.law-switch>span:first-child,.law-chip{display:none}.law-switch{gap:.3rem;margin-left:.4rem}.law-switch select{max-width:11rem;font-size:.7rem}}
@media(max-width:360px){.law-switch select{max-width:8.6rem}}
`;

function node(tag, text, attrs = {}) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
}

function masthead() {
  return document.querySelector('header.mast, header.atlas-masthead, body > header');
}

function mountSwitch(header) {
  const label = node('label', null, {class: 'law-switch', 'data-help': 'Choose the repair law. Each law shows only the runs, catalogue and candidates recorded under it.'});
  label.append(node('span', 'Law'));
  const select = node('select', null, {'aria-label': 'Repair law'});
  for (const law of LAWS) {
    const option = node('option', law.label, {value: law.id});
    if (law === currentLaw) option.selected = true;
    select.append(option);
  }
  if (!currentLaw) {
    const option = node('option', `Unknown law “${lawName}”`, {value: lawName});
    option.selected = true;
    select.prepend(option);
  }
  select.addEventListener('change', () => { location.href = lawLink(select.value); });
  label.append(select);
  const chip = node('span', currentLaw ? 'in development' : 'unknown', {class: 'law-chip'});
  chip.hidden = currentLaw?.status === 'reference';
  label.append(chip);
  const brand = header.querySelector('.brand, .atlas-brand') ?? header.firstElementChild;
  if (brand && brand.parentElement === header) brand.after(label);
  else header.prepend(label);
}

function notice() {
  const section = node('section', null, {class: 'law-empty', role: 'status', 'aria-live': 'polite'});
  const reference = lawById(DEFAULT_LAW);
  const here = node('a', `Open this page for ${reference.label}`, {href: lawLink(DEFAULT_LAW)});
  if (!currentLaw) {
    section.append(node('p', 'Unknown repair law', {class: 'law-empty-label'}), node('h1', `The collider has no law named “${lawName}”`));
    const list = node('ul');
    for (const law of LAWS) {
      const item = node('li');
      item.append(node('a', law.label, {href: lawLink(law.id)}), document.createTextNode(` · ${law.summary}`));
      list.append(item);
    }
    section.append(node('p', 'It names these laws:'), list);
    return section;
  }
  if (currentLaw.id === 'reciprocal_seam_v4') {
    section.append(node('p', 'Reciprocal Seam v4 · In development', {class: 'law-empty-label'}));
    const records = node('div', 'Loading the published v4 records…', {class: 'v4-reports'});
    section.append(records, here);
    import('./v4-reports.js').then(({show}) => show(records, pageData, node, carryLaw))
      .catch(() => {
        records.replaceChildren(node('a', 'Open the v4 archive and histories', {href: 'https://floatingpragma.ai/experiments/lss202-data.html?law=v4'}));
      });
    return section;
  }
  section.append(
    node('p', `${currentLaw.label} · ${currentLaw.status === 'development' ? 'in development' : currentLaw.status}`, {class: 'law-empty-label'}),
    node('h1', `${currentLaw.title} has no ${DATASETS[pageData]} yet`),
    node('p', `${currentLaw.title} is ${currentLaw.status === 'development' ? 'in development' : 'the ' + currentLaw.status + ' law'}. ${currentLaw.summary} ${currentLaw.kernel ? 'The collider runs its kernel' : 'The collider has no kernel for it'} and holds ${currentLaw.datasets.length ? 'only ' + currentLaw.datasets.map(name => DATASETS[name]).join(', ') : 'no runs'} under it. This page shows no reading of another law in its place.`),
    node('p', `When the law is final, its runs repeat the programme recorded for ${reference.label}:`),
  );
  const steps = node('ol');
  for (const step of PROGRAMME) steps.append(node('li', step));
  const links = node('p');
  links.append(here, document.createTextNode(' · '), node('a', `Read ${currentLaw.title} in RER`, {href: lawSourceURL(currentLaw)}));
  section.append(steps, links);
  return section;
}

// Hide the content beside the masthead and every enclosing element, then place the notice after it.
function replaceContent(header) {
  const keep = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'LINK', 'META']);
  for (let child = header; child && child !== document.body; child = child.parentElement)
    for (const sibling of child.parentElement.children)
      if (sibling !== child && !keep.has(sibling.tagName) && sibling.id !== 'ldc-tooltip') sibling.dataset.lawHidden = '';
  header.after(notice());
}

function propagate(event) {
  const anchor = event.target.closest?.('a[href]');
  if (anchor && !anchor.closest('.law-switch, .law-empty')) anchor.href = carryLaw(anchor.href);
}

if (typeof document !== 'undefined') {
  document.documentElement.dataset.law = currentLaw?.id ?? lawName;
  document.documentElement.dataset.lawStatus = currentLaw?.status ?? 'unknown';
  document.head.append(node('style', style, {id: 'law-context-style'}));
  const header = masthead();
  if (header) mountSwitch(header);
  if (!lawHasPage) {
    if (header) replaceContent(header);
    else document.body.prepend(notice());
  }
  if (requested) for (const type of ['pointerdown', 'focusin', 'click']) document.addEventListener(type, propagate, true);
}
