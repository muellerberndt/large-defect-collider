// The masthead, the story bar, the archive line and the head block of every page, and the
// entry page at the root address, as HTML. tools/site-pages.mjs writes them into the pages
// from the law register, so a page shows its navigation before any script runs. Pure
// functions: Node and browser.
import {CURRENT_LAW,LAWS,PAGES,SECTIONS,SITE,LAW_ALIASES,LANDING,PAGE_SECTION,counterpart,landingHref,pageFile,pageHref} from './laws.js';

const esc = text => String(text).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const aliasOf = law => Object.keys(LAW_ALIASES).find(alias => LAW_ALIASES[alias] === law.id) ?? '';
const archived = law => law.id !== CURRENT_LAW;
const SITE_URL = 'https://ldc.floatingpragma.ai/';

const BRAND = '<svg viewBox="0 0 15 14" aria-hidden="true" fill="currentColor" shape-rendering="crispEdges"><path d="M6 0h3v2H6z M5 2h5v2H5z M4 4h3v2H4z M8 4h3v2H8z M3 6h3v2H3z M9 6h3v2H9z M2 8h3v2H2z M10 8h3v2h-3z M1 10h3v2H1z M11 10h3v2h-3z M0 12h3v2H0z M12 12h3v2h-3z"/></svg>';

// The head block: the page's own law, the site stylesheet and the law gate. An archived page
// also carries noindex and a link to its counterpart under every other law, so that a link
// published with ?law= or with the parameters of a replay reaches the page that holds it.
// On a player, data-replays names the parameters that open a replay of each law. A page of
// the current law names no other law.
export function headBlock(law, page) {
  const up = SITE[law.id].folder ? '../' : '';
  const player = (page || 'index.html') === 'index.html';
  const replays = other => player ? ` data-replays="${SITE[other.id].replays.join(' ')}"` : '';
  const alternates = archived(law) ? LAWS.filter(other => other !== law).map(other =>
    `<link rel="alternate" href="${pageHref(law, other, counterpart(page, other))}" data-law="${other.id}" data-alias="${aliasOf(other)}"${replays(other)} title="${esc(other.label)}">`) : [];
  return '<!-- site:head -->'
    + `<meta name="ldc-law" content="${law.id}" data-alias="${aliasOf(law)}"${replays(law)}>`
    + (archived(law) ? '<meta name="robots" content="noindex">' : '')
    + alternates.join('')
    + `<link rel="stylesheet" href="${up}LSS/site.css"><script src="${up}LSS/law-gate.js"></script>`
    + '<!-- /site:head -->';
}

// The masthead of `page` under `law`: brand and the sections of that law.
export function masthead(law, page) {
  const site = SITE[law.id];
  const here = PAGE_SECTION[page];
  const nav = SECTIONS.filter(section => site.sections.includes(section.id)).map(section => {
    const current = section.id === here ? (section.page === page ? ' aria-current="page"' : ' aria-current="true"') : '';
    return `<a href="${pageHref(law, law, section.page)}" data-help="${esc(site.help?.[section.id] ?? section.help)}"${current}>${section.label}</a>`;
  });
  return `<header class="mast" data-site="masthead"><a class="brand" href="${landingHref(law)}">${BRAND}<span class="brand-maker">Pragma Research</span><span class="brand-name">Large Defect Collider</span></a>`
    + `<nav aria-label="Main navigation">${nav.join('')}</nav><div class="mast-tools"></div></header>`;
}

// The bar under the masthead. An archived page says so in one line and links the current
// Collider. A page of the current law other than the player says in two sentences what the
// Collider shows and links the five parts of the story; the player tells them itself.
export function banner(law, page) {
  const bar = inner => `<div class="law-bar" data-site="law-bar" role="note"><p class="law-bar-text">${inner}</p></div>`;
  if (archived(law)) return bar(`Archived page of an earlier experiment. The current Collider is <a href="${landingHref(law)}">here</a>.`);
  if (page === 'index.html') return '';
  return bar(`${esc(SITE[law.id].banner)} <a href="${landingHref(law)}#about">What am I looking at?</a>`);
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
  const canonical = `${SITE_URL}${SITE[law.id].folder}${page === 'index.html' ? '' : page}`;
  const description = archived(law) ? `${title}. Archived page of an earlier experiment in the Large Defect Collider.`
    : `${page === 'index.html' ? '' : title + ' of the Large Defect Collider. '}${SITE[law.id].banner}`;
  return `<!doctype html>
<html lang="en" data-law="${law.id}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#060a08"><title>${esc(title)} · ${archived(law) ? esc(law.label) + ' · ' : ''}Large Defect Collider</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
<link rel="icon" href="../favicon.ico?v=8" sizes="16x16 32x32 48x48"><link rel="icon" href="../favicon.svg?v=8" type="image/svg+xml" sizes="any">
<link rel="stylesheet" href="../LSS/player.css">
${(frame?.css ?? []).map(href => `<link rel="stylesheet" href="../${href}">\n`).join('')}${headBlock(law, page)}
<script type="module" src="../LSS/site-law.js"></script>
</head><body class="law-page${frame?.body ? ' ' + frame.body : ''}">
${[masthead(law, page), banner(law, page)].filter(Boolean).join('\n')}
<main class="${layout ? layout + ' ' : ''}law-main${frame ? ' law-frame' : ''}${frame?.className ? ' ' + frame.className : ''}" id="law-main" data-law="${law.id}" data-section="${section}" data-page="${page}" aria-busy="true">${frame ? frame.html : `<p class="law-loading" role="status">Loading the records…</p>`}</main>
</body></html>
`;
}

// The entry page at the root address. It loads no player: its one script opens the landing
// before the body is parsed. An address published for an archived replay or with ?law=NAME
// goes to the page that holds it, with its other parameters and its hash.
export function entryPage() {
  const landing = landingHref(null);
  const routes = LAWS.map(law => ({
    names: [law.id, aliasOf(law)], replays: SITE[law.id].replays, camera: SITE[law.id].camera ?? [],
    to: SITE[law.id].folder + (pageFile(law, 'index.html') === 'index.html' ? '' : pageFile(law, 'index.html')),
  }));
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<script>(function () {
  var landing = ${JSON.stringify(landing)}, routes = ${JSON.stringify(routes)};
  var params = new URLSearchParams(location.search), law = params.get('law');
  function find(test) { for (var i = 0; i < routes.length; i++) if (test(routes[i])) return routes[i]; }
  function has(key) { return params.has(key); }
  var route = find(function (r) { return r.replays.some(has); })
    || find(function (r) { return r.names.indexOf(law) >= 0; })
    || find(function (r) { return r.camera.some(has); });
  params.delete('law');
  var query = params.toString(), target = landing;
  if (route && (query || location.hash || landing.indexOf(route.to) !== 0)) target = route.to + (query ? '?' + query : '') + location.hash;
  location.replace(new URL(target, location.href).href);
})();</script>
<meta name="theme-color" content="#060a08"><title>Large Defect Collider</title>
<meta name="description" content="${esc(SITE[LANDING.law].banner)}">
<link rel="canonical" href="${SITE_URL}${SITE[LANDING.law].folder}">
<link rel="icon" href="favicon.ico?v=8" sizes="16x16 32x32 48x48"><link rel="icon" href="favicon.svg?v=8" type="image/svg+xml" sizes="any">
<noscript><meta http-equiv="refresh" content="0; url=${landing}"></noscript>
<style>html{background:#060a08}body{margin:0;padding:12vh 8vw;color:#dee9e0;font:1.05rem/1.6 system-ui,sans-serif}a{color:#73e3eb}</style>
</head><body><h1>Large Defect Collider</h1><p>${esc(SITE[LANDING.law].banner)}</p><p><a href="${landing}">Open Holographic world</a></p></body></html>
`;
}
