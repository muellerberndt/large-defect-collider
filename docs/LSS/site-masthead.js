// The masthead, the law switch, the law banner and the head block of every page, as HTML.
// tools/site-pages.mjs writes them into the pages from the law register, so a page shows
// its navigation and its law before any script runs. Pure functions: Node and browser.
import {DEFAULT_LAW,LAWS,PAGES,SECTIONS,SITE,LAW_ALIASES,PAGE_SECTION,counterpart,lawById,pageHref} from './laws.js';

const esc = text => String(text).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const aliasOf = law => Object.keys(LAW_ALIASES).find(alias => LAW_ALIASES[alias] === law.id) ?? '';
const short = law => law.version ?? law.id;

const BRAND = '<svg viewBox="0 0 15 14" aria-hidden="true" fill="currentColor" shape-rendering="crispEdges"><path d="M6 0h3v2H6z M5 2h5v2H5z M4 4h3v2H4z M8 4h3v2H8z M3 6h3v2H3z M9 6h3v2H9z M2 8h3v2H2z M10 8h3v2h-3z M1 10h3v2H1z M11 10h3v2h-3z M0 12h3v2H0z M12 12h3v2h-3z"/></svg>';

// The head block: the page's own law, a link to its counterpart under every other law,
// the site stylesheet and the law gate. The gate reads the first two before the body exists.
// On a player, data-replays names the parameters that open a replay of each law, so that
// a replay link reaches the player of the law that recorded it.
export function headBlock(law, page) {
  const up = SITE[law.id].folder ? '../' : '';
  const player = (page || 'index.html') === 'index.html';
  const replays = other => player ? ` data-replays="${SITE[other.id].replays.join(' ')}"` : '';
  const alternates = LAWS.filter(other => other !== law).map(other =>
    `<link rel="alternate" href="${pageHref(law, other, counterpart(page, other))}" data-law="${other.id}" data-alias="${aliasOf(other)}"${replays(other)} title="${esc(other.label)}">`);
  return '<!-- site:head -->'
    + `<meta name="ldc-law" content="${law.id}" data-alias="${aliasOf(law)}"${replays(law)}>`
    + alternates.join('')
    + `<link rel="stylesheet" href="${up}LSS/site.css"><script src="${up}LSS/law-gate.js"></script>`
    + '<!-- /site:head -->';
}

function lawSwitch(law, page) {
  const links = LAWS.map(other => {
    const current = other === law ? ' aria-current="true"' : '';
    const status = other.status === 'development' ? '<span class="law-switch-status">dev</span>' : '';
    const title = `${other.label}${other.status === 'development' ? ' · in development' : ''}. ${other.summary}`;
    return `<a href="${pageHref(law, other, counterpart(page, other))}" data-law="${other.id}"${current} title="${esc(title)}">${short(other)}${status}</a>`;
  });
  return `<div class="law-switch" role="group" aria-label="Repair law"><span class="law-switch-name">${esc(lawById(DEFAULT_LAW).title)}</span>${links.join('')}</div>`;
}

// The masthead of `page` under `law`: brand, the sections of that law and the law switch.
export function masthead(law, page) {
  const site = SITE[law.id];
  const here = PAGE_SECTION[page];
  const nav = SECTIONS.filter(section => site.sections.includes(section.id)).map(section => {
    const current = section.id === here ? (section.page === page ? ' aria-current="page"' : ' aria-current="true"') : '';
    return `<a href="${pageHref(law, law, section.page)}" data-help="${esc(site.help?.[section.id] ?? section.help)}"${current}>${section.label}</a>`;
  });
  return `<header class="mast" data-site="masthead"><a class="brand" href="${pageHref(law, law, 'index.html')}">${BRAND}<span>Pragma Research</span></a>`
    + lawSwitch(law, page)
    + `<nav aria-label="Main navigation">${nav.join('')}</nav><div class="mast-tools"></div></header>`;
}

// The banner under the masthead of a law other than the default.
export function banner(law, page) {
  const text = SITE[law.id].banner;
  if (!text) return '';
  const reference = lawById(DEFAULT_LAW);
  return `<div class="law-bar" data-site="law-bar" role="note"><p class="law-bar-name">${esc(law.label)} <span>${law.status === 'development' ? 'In development' : esc(law.status)}</span></p>`
    + `<p class="law-bar-text">${esc(text)}</p>`
    + `<a href="${pageHref(law, reference, counterpart(page, reference))}">Published ${short(reference)} results</a></div>`;
}

// A complete page of a law that has its own folder. The shell mounts the law's view of
// the page's data, as PAGES names it, into <main>. The player keeps the player layout.
// frame, if given, is the page's static layout from the law's frames module: {html, css,
// className, body, layout}, css as paths below docs/, className added to <main>, body to
// <body>, and layout, when not null, in place of the ledger or player class of <main>.
export function lawPage(law, page, frame = null) {
  const title = SITE[law.id].pages[page];
  const section = PAGES[page];
  const layout = frame?.layout ?? (section === 'replays' ? 'player' : 'ledger');
  const canonical = `https://ldc.floatingpragma.ai/${SITE[law.id].folder}${page === 'index.html' ? '' : page}`;
  return `<!doctype html>
<html lang="en" data-law="${law.id}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#060a08"><title>${esc(title)} · ${esc(law.label)} · Large Defect Collider</title>
<meta name="description" content="${esc(`${title} of the Large Defect Collider under ${law.label}, the repair law in development. ${SITE[law.id].banner}`)}">
<link rel="canonical" href="${canonical}">
<link rel="icon" href="../favicon.ico?v=8" sizes="16x16 32x32 48x48"><link rel="icon" href="../favicon.svg?v=8" type="image/svg+xml" sizes="any">
<link rel="stylesheet" href="../LSS/player.css">
${(frame?.css ?? []).map(href => `<link rel="stylesheet" href="../${href}">\n`).join('')}${headBlock(law, page)}
<script type="module" src="../LSS/site-law.js"></script>
</head><body class="law-page${frame?.body ? ' ' + frame.body : ''}">
${masthead(law, page)}
${banner(law, page)}
<main class="${layout ? layout + ' ' : ''}law-main${frame ? ' law-frame' : ''}${frame?.className ? ' ' + frame.className : ''}" id="law-main" data-law="${law.id}" data-section="${section}" data-page="${page}" aria-busy="true">${frame ? frame.html : `<p class="law-loading" role="status">Loading the ${esc(short(law))} records…</p>`}</main>
</body></html>
`;
}
